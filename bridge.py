#!/usr/bin/env python3
"""RiverWatch bridge.

Reads the RiverWatch boards over USB cable and streams their readings
to the website at http://localhost:8765 (no extra installs needed).

Run:  python3 bridge.py
Optional: python3 bridge.py /dev/cu.usbserial-120 /dev/cu.usbserial-110
"""
import glob, json, os, queue, re, select, sys, termios, threading, time
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler

PORT = 8765
BAUD = termios.B115200
HERE = os.path.dirname(os.path.abspath(__file__))
# Matches lines like "86.0 cm  normal 85.7  ok" or "86.4 cm  ALARM".
# The "-?" lets through -1.0, which the boards print when there's no echo
# (sensor) or while they're still learning the normal level.
# It must start the line, so messages like "Normal level learned: 65.5 cm"
# aren't mistaken for readings.
LINE = re.compile(r"^(-?[\d.]+)\s*cm(?:\s+normal\s+(-?[\d.]+))?\s+(\w+)", re.I)
# Radio link lines from the Squawky board: "HEARTBEAT 123", "LINK LOST",
# "LINK OK", "RANGE TEST ON" / "RANGE TEST OFF".
LINK = re.compile(r"^(HEARTBEAT|LINK LOST|LINK OK|RANGE TEST ON|RANGE TEST OFF)\b")

clients, clients_lock = [], threading.Lock()


def broadcast(msg):
    data = json.dumps(msg)
    with clients_lock:
        for q in clients:
            q.put(data)


def open_port(path):
    # Read AND write: the website's CALIBRATE button is sent down the cable.
    fd = os.open(path, os.O_RDWR | os.O_NOCTTY | os.O_NONBLOCK)
    a = termios.tcgetattr(fd)
    a[0] = 0; a[1] = 0; a[3] = 0
    a[2] = termios.CS8 | termios.CREAD | termios.CLOCAL
    a[4] = a[5] = BAUD
    termios.tcsetattr(fd, termios.TCSANOW, a)
    return fd


active, active_lock = set(), threading.Lock()
open_fds, fds_lock = {}, threading.Lock()  # port path -> open file


def send_to_boards(text):
    # Only the sensor board listens; Squawky ignores it. Returns how many got it.
    sent = 0
    with fds_lock:
        for fd in open_fds.values():
            try:
                os.write(fd, text.encode())
                sent += 1
            except OSError:
                pass
    return sent


def read_board(path):
    # e.g. "120" from /dev/cu.usbserial-120, "1101" from /dev/cu.usbmodem1101
    m = re.search(r"(\d+)$", path)
    name = m.group(1) if m else os.path.basename(path)
    while True:
        fd = None
        try:
            fd = open_port(path)
            with fds_lock:
                open_fds[path] = fd
            broadcast({"type": "status", "board": name, "connected": True})
            buf = b""
            while True:
                r, _, _ = select.select([fd], [], [], 2)
                if not r:
                    continue
                chunk = os.read(fd, 4096)
                if not chunk:
                    raise OSError("unplugged")
                buf += chunk
                *lines, buf = buf.split(b"\n")
                for raw in lines:
                    text = raw.decode("ascii", "ignore").strip()
                    k = LINK.match(text)
                    if k:
                        broadcast({"type": "link", "board": name, "t": time.time(),
                                   "event": k.group(1), "raw": text})
                        continue
                    m = LINE.match(text)  # only lines that start with a reading
                    if m:
                        broadcast({
                            "type": "reading", "board": name, "t": time.time(),
                            "distance": float(m.group(1)),
                            "normal": float(m.group(2)) if m.group(2) else None,
                            "state": "fault" if "SENSOR FAULT" in text else m.group(3).lower(),
                            "raw": text,
                        })
        except OSError:
            broadcast({"type": "status", "board": name, "connected": False})
            with fds_lock:
                open_fds.pop(path, None)
            if fd is not None:
                os.close(fd)
            if not os.path.exists(path):  # unplugged: the watcher restarts us when it's back
                with active_lock:
                    active.discard(path)
                return
            time.sleep(2)  # wait and try again


def start(path):
    with active_lock:
        if path in active:
            return
        active.add(path)
    print("Listening to", path)
    threading.Thread(target=read_board, args=(path,), daemon=True).start()


def watch_ports():
    # Boards plugged in after the bridge started, or re-plugged on a new
    # port name, are picked up within 2 seconds.
    while True:
        for p in glob.glob("/dev/cu.usbserial-*") + glob.glob("/dev/cu.usbmodem*"):
            start(p)
        time.sleep(2)


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=HERE, **kw)

    def log_message(self, *a):
        pass

    def end_headers(self):
        # Always send the newest website, never an old copy the browser kept.
        if self.path != "/events":
            self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def do_POST(self):
        if self.path != "/calibrate":
            self.send_error(404)
            return
        sent = send_to_boards("CAL\n")
        body = json.dumps({"sent": sent}).encode()
        self.send_response(200 if sent else 503)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path != "/events":
            return super().do_GET()
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.send_header("Cache-Control", "no-cache")
        self.end_headers()
        q = queue.Queue()
        with clients_lock:
            clients.append(q)
        try:
            while True:
                try:
                    msg = q.get(timeout=10)
                    self.wfile.write(f"data: {msg}\n\n".encode())
                except queue.Empty:
                    self.wfile.write(b": ping\n\n")
                self.wfile.flush()
        except (BrokenPipeError, ConnectionResetError):
            pass
        finally:
            with clients_lock:
                clients.remove(q)


if __name__ == "__main__":
    if sys.argv[1:]:
        for p in sys.argv[1:]:
            start(p)
    else:
        if not glob.glob("/dev/cu.usbserial-*") + glob.glob("/dev/cu.usbmodem*"):
            print("No RiverWatch boards found yet. Plug one in by USB; it will be picked up.")
        threading.Thread(target=watch_ports, daemon=True).start()
    try:
        server = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    except OSError:
        sys.exit(f"Port {PORT} is busy: the bridge is probably already running. "
                 f"Open http://localhost:{PORT}")
    print(f"RiverWatch running at http://localhost:{PORT}")
    server.serve_forever()
