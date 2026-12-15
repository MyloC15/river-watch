// ===== The RiverWatch chat bot =====
// Not a real AI. It fixes your spelling, works out which language you are using,
// scores every topic it knows, and gives the best answer written below.
// What you type stays on your device. The chat is saved only in your own browser.

// CHANGE THE BOT'S NAME HERE:
var BOT_NAME = "Squawky Bot";

function makeBot(api) {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var LANGS = ["en", "es", "fr", "de"], VOICE = { en: "en-US", es: "es-CR", fr: "fr-FR", de: "de-DE" };

  /* ---------- What it knows ---------- */
  // k: words that point to the topic (number = how strongly). a: [answer, "tell me more"]
  var T = {
    works: { go: "map", k: { en: "riverwatch:1.6 works:1.6 work:1.6 explain:1.5 project:1", es: "funciona:1.8 funcionar:1.5 explica:1.5 proyecto:1", fr: "fonctionne:1.8 marche:1.5 explique:1.5 projet:1", de: "funktioniert:1.8 funktionieren:1.5 erkläre:1.5 projekt:1" }, a: {
      en: ["RiverWatch warns swimmers about flash floods. A sensor upriver sees the water rise, sends a radio message, and the Squawky sounds at the swimming spot before the water gets there.", "There are three parts: the sensor, the radio and the Squawky. There's also a website that shows the water level live."],
      es: ["RiverWatch avisa a los nadadores de las crecidas. Un sensor río arriba ve subir el agua, manda un mensaje por radio y el Squawky suena donde se nada antes de que llegue el agua.", "Tiene tres partes: el sensor, la radio y el Squawky. También hay una página web que muestra el nivel del agua en vivo."],
      fr: ["RiverWatch avertit les baigneurs des crues soudaines. Un capteur en amont voit l'eau monter, envoie un message radio, et le Squawky sonne au lieu de baignade avant l'arrivée de l'eau.", "Il y a trois parties : le capteur, la radio et le Squawky. Un site web montre aussi le niveau de l'eau en direct."],
      de: ["RiverWatch warnt Schwimmer vor Sturzfluten. Ein Sensor flussaufwärts sieht das Wasser steigen, sendet eine Funknachricht, und der Squawky heult an der Badestelle, bevor das Wasser dort ankommt.", "Es gibt drei Teile: den Sensor, den Funk und den Squawky. Eine Webseite zeigt außerdem den Wasserstand live."] } },
    sensor: { go: "stageS", k: { en: "sensor:2.2 ultrasonic:3 measure:2 echo:3 detect:2 board:1.5 arduino:2.5 esp32:2.5", es: "sensor:2.2 ultrasónico:3 medir:2 mide:2 eco:3 detecta:2 placa:2", fr: "capteur:3 ultrason:3 mesure:2 écho:3 détecte:2 carte:1.5", de: "sensor:2.2 ultraschall:3 messen:2 misst:2 echo:3 erkennt:2 platine:2" }, a: {
      en: ["The sensor hangs above the river. It sends out sound too high for you to hear and times the echo, about 15 times a second. That tells it how high the water is.", "It's an ultrasonic sensor on an ESP32 board. It never touches the water, so logs and rocks can't hit it as easily."],
      es: ["El sensor cuelga encima del río. Manda un sonido tan agudo que no lo oyes y mide el eco, unas 15 veces por segundo. Así sabe a qué altura está el agua.", "Es un sensor ultrasónico en una placa ESP32. Nunca toca el agua, así que es más difícil que le den troncos y piedras."],
      fr: ["Le capteur est suspendu au-dessus de la rivière. Il envoie un son trop aigu pour toi et mesure l'écho, environ 15 fois par seconde. Il sait ainsi à quelle hauteur est l'eau.", "C'est un capteur à ultrasons sur une carte ESP32. Il ne touche jamais l'eau."],
      de: ["Der Sensor hängt über dem Fluss. Er sendet Töne, die zu hoch für dich sind, und misst das Echo, etwa 15-mal pro Sekunde. So weiß er, wie hoch das Wasser steht.", "Es ist ein Ultraschallsensor auf einer ESP32-Platine. Er berührt das Wasser nie."] } },
    squawky: { go: "squawkPhoto", k: { en: "squawky:2.5 siren:3 alarm:2 loud:2.5 horn:3 noise:2", es: "squawky:2.5 sirena:3 alarma:2 fuerte:2 bocina:3 ruido:2 suena:2", fr: "squawky:2.5 sirène:3 alarme:2 bruit:2 klaxon:3 sonne:2", de: "squawky:2.5 sirene:3 alarm:2 laut:2.5 hupe:3 lärm:2" }, a: {
      en: ["The Squawky is a loud siren at the swimming spot. It plays for at least 20 seconds and keeps going until the water is back to normal.", "Its sound sweeps up and down, so it stands out from the noise of the river. Type \"squawk\" to hear it!"],
      es: ["El Squawky es una sirena fuerte donde la gente nada. Suena al menos 20 segundos y sigue hasta que el agua vuelve a lo normal.", "Su sonido sube y baja para que se distinga del ruido del río. ¡Escribe \"squawk\" para oírlo!"],
      fr: ["Le Squawky est une sirène puissante au lieu de baignade. Elle sonne au moins 20 secondes et continue jusqu'à ce que l'eau redevienne normale.", "Le son monte et descend pour se distinguer du bruit de la rivière. Écris « squawk » pour l'entendre !"],
      de: ["Der Squawky ist eine laute Sirene an der Badestelle. Er heult mindestens 20 Sekunden und hört erst auf, wenn das Wasser wieder normal ist.", "Der Ton geht rauf und runter, damit man ihn neben dem Fluss hört. Schreib „squawk“, um ihn zu hören!"] } },
    radio: { k: { en: "radio:3 wifi:3 internet:3 signal:2.5 range:2.5 far:2.5 reach:2 wireless:3 bluetooth:3", es: "radio:3 wifi:3 internet:3 señal:2.5 alcance:3 lejos:2.5 llega:1.5", fr: "radio:3 wifi:3 internet:3 réseau:2.5 portée:3 loin:2.5", de: "funk:3 wlan:3 internet:3 signal:2.5 reichweite:3 weit:2.5" }, a: {
      en: ["The two boards talk straight to each other by radio (ESP-NOW), so they need no Wi-Fi and no phone signal. It should reach hundreds of metres, but the full range hasn't been measured yet.", "To go further, relay boards could pass the message along the river."],
      es: ["Las dos placas hablan directamente por radio (ESP-NOW), sin wifi ni señal de teléfono. Debería llegar a cientos de metros, pero aún no se ha medido el alcance completo.", "Para llegar más lejos, unas placas repetidoras podrían pasar el mensaje por el río."],
      fr: ["Les deux cartes se parlent directement par radio (ESP-NOW), sans wifi ni réseau de téléphone. La portée devrait être de centaines de mètres, mais elle n'a pas encore été mesurée.", "Pour aller plus loin, des cartes relais pourraient passer le message le long de la rivière."],
      de: ["Die zwei Platinen sprechen direkt per Funk (ESP-NOW), ganz ohne WLAN und Handynetz. Es sollte Hunderte Meter weit reichen, aber die volle Reichweite wurde noch nicht gemessen.", "Für mehr Reichweite könnten Zwischenstationen die Nachricht weitergeben."] } },
    breaks: { k: { en: "break:3 breaks:3 broken:3 fail:3 fails:3 heartbeat:3 disconnected:2.5 crash:2.5", es: "rompe:3 roto:3 falla:3 latido:3 desconecta:2.5 estropea:3", fr: "casse:3 cassé:3 panne:3 battement:3", de: "kaputt:3 bricht:2.5 ausfall:3 herzschlag:3 defekt:3" }, a: {
      en: ["The sensor says \"I'm alive\" every 2 seconds. If that stops, the Squawky beeps and the website shows LINK LOST. A broken sensor never looks safe.", "If the sensor stops getting echoes, the website says SENSOR FAULT. You can try it in the flood simulator: press \"Break the radio\"."],
      es: ["El sensor dice \"estoy vivo\" cada 2 segundos. Si se calla, el Squawky pita y la web muestra LINK LOST. Un sensor roto nunca parece seguro.", "Si el sensor deja de recibir ecos, la web dice SENSOR FAULT. Pruébalo en el simulador: pulsa \"Romper la radio\"."],
      fr: ["Le capteur dit « je suis vivant » toutes les 2 secondes. S'il se tait, le Squawky bipe et le site affiche LINK LOST. Un capteur cassé n'a jamais l'air sûr.", "Si le capteur ne reçoit plus d'écho, le site affiche SENSOR FAULT."],
      de: ["Der Sensor sagt alle 2 Sekunden „Ich lebe“. Wenn das aufhört, piept der Squawky und die Webseite zeigt LINK LOST. Ein kaputter Sensor sieht nie sicher aus.", "Wenn der Sensor kein Echo mehr bekommt, zeigt die Webseite SENSOR FAULT."] } },
    splash: { go: "games", k: { en: "splash:3 fish:3 leaf:2.5 log:2.5 false:2.5 bird:2 wave:2", es: "salpicadura:3 pez:3 hoja:2.5 tronco:2.5 falsa:2.5 pájaro:2", fr: "éclaboussure:3 poisson:3 feuille:2.5 fausse:2.5 oiseau:2", de: "spritzer:3 fisch:3 blatt:2.5 fehlalarm:3 vogel:2" }, a: {
      en: ["One splash can't set it off. The water has to stay high for several readings in a row.", "It also throws away the strangest readings before it decides. Try it yourself in the \"Be the sensor\" game!"],
      es: ["Una salpicadura no la activa. El agua tiene que seguir alta varias lecturas seguidas.", "También descarta las lecturas más raras antes de decidir. ¡Pruébalo en el juego \"Sé el sensor\"!"],
      fr: ["Une éclaboussure ne suffit pas. L'eau doit rester haute pendant plusieurs mesures de suite.", "Il jette aussi les mesures les plus bizarres avant de décider. Essaie le jeu « Be the sensor » !"],
      de: ["Ein Spritzer reicht nicht. Das Wasser muss mehrere Messungen hintereinander hoch bleiben.", "Er wirft auch die seltsamsten Messungen weg, bevor er entscheidet. Probier das Spiel „Be the sensor“!"] } },
    power: { k: { en: "battery:3 batteries:3 power:2.5 powered:2.5 powers:3 solar:3 electricity:3 charge:2.5", es: "batería:3 baterías:3 energía:2.5 solar:3 electricidad:3 pilas:3", fr: "batterie:3 énergie:2.5 solaire:3 électricité:3 pile:2.5", de: "batterie:3 strom:3 energie:2.5 solar:3 akku:3" }, a: {
      en: ["For now the laptop powers it, because the battery tests weren't reliable. The next step is batteries with solar power.", ""],
      es: ["Por ahora lo alimenta la laptop, porque las pruebas con baterías no fueron fiables. Lo siguiente son baterías con energía solar.", ""],
      fr: ["Pour l'instant, c'est l'ordinateur qui l'alimente, car les essais avec des batteries n'étaient pas fiables. La prochaine étape : des batteries solaires.", ""],
      de: ["Im Moment kommt der Strom vom Laptop, weil die Tests mit Batterien nicht zuverlässig waren. Der nächste Schritt sind Batterien mit Solarstrom.", ""] } },
    cost: { k: { en: "cost:3 costs:3 price:3 expensive:3 cheap:3 money:2.5 dollars:2.5 buy:2.5", es: "cuesta:3 precio:3 caro:3 barato:3 dinero:2.5 comprar:2.5", fr: "coûte:3 prix:3 cher:3 argent:2.5 acheter:2.5", de: "kostet:3 kosten:3 preis:3 teuer:3 billig:3 geld:2.5 kaufen:2.5" }, a: {
      en: ["About $20 in parts for one set: the sensor and the Squawky.", "You can't buy it in a shop, but all the code is free on GitHub, so you could build your own."],
      es: ["Unos $20 en piezas por equipo: el sensor y el Squawky.", "No se vende en tiendas, pero todo el código está gratis en GitHub, así que podrías hacer el tuyo."],
      fr: ["Environ 20 $ de pièces pour un ensemble : le capteur et le Squawky.", "On ne peut pas l'acheter, mais tout le code est gratuit sur GitHub."],
      de: ["Etwa 20 $ für die Teile: der Sensor und der Squawky.", "Man kann es nicht kaufen, aber der ganze Code ist kostenlos auf GitHub."] } },
    tested: { k: { en: "tested:3 test:2.5 tried:2.5 real:1.2", es: "probado:3 probar:2.5 prueba:2.5 pruebas:2.5", fr: "testé:3 tester:2.5 essayé:2.5", de: "getestet:3 testen:2.5 ausprobiert:2.5" }, a: {
      en: ["Mylo's family and his mentor Matthias tried it, and the code was improved after that. It hasn't been tested on a real river yet.", ""],
      es: ["La familia de Mylo y su mentor Matthias lo probaron, y después se mejoró el código. Todavía no se ha probado en un río de verdad.", ""],
      fr: ["La famille de Mylo et son mentor Matthias l'ont essayé, puis le code a été amélioré. Il n'a pas encore été testé sur une vraie rivière.", ""],
      de: ["Mylos Familie und sein Mentor Matthias haben es ausprobiert, danach wurde der Code verbessert. An einem echten Fluss wurde es noch nicht getestet.", ""] } },
    next: { k: { en: "next:2.5 future:3 plans:2.5 improve:2.5 later:1.5", es: "futuro:3 sigue:2 siguiente:2.5 planes:2.5 mejorar:2.5", fr: "futur:3 prochain:2.5 prochaine:2.5 améliorer:2.5", de: "zukunft:3 nächstes:2.5 pläne:2.5 verbessern:2.5" }, a: {
      en: ["Next: solar batteries, live river data on the website, weatherproof cases, and flashing lights for people who can't hear the alarm.", ""],
      es: ["Lo siguiente: baterías solares, datos del río en vivo, cajas a prueba de agua y luces para quien no oye la alarma.", ""],
      fr: ["La suite : des batteries solaires, les données de la rivière en direct, des boîtes étanches et des lumières pour les gens qui n'entendent pas l'alarme.", ""],
      de: ["Als Nächstes: Solarbatterien, Flussdaten live auf der Webseite, wetterfeste Gehäuse und Blinklichter für Menschen, die den Alarm nicht hören.", ""] } },
    story: { go: "story", k: { en: "why:1.6 story:3 idea:2.5 reason:2.5 cal:3 augustina:3 friends:2.5 inspired:3", es: "porque:1.6 historia:3 idea:2.5 razón:2.5 cal:3 augustina:3 amigos:2.5", fr: "pourquoi:1.6 histoire:3 idée:2.5 raison:2.5 amis:2.5", de: "warum:1.6 geschichte:3 idee:2.5 grund:2.5 freunde:2.5" }, a: {
      en: ["Mylo's friends Cal and Augustina were caught in a flash flood with only seconds of warning. RiverWatch is meant to give people minutes.", "Near Uvita the sky can be clear where you swim while it rains hard upstream. A search party found Cal and Augustina. They were very lucky."],
      es: ["A Cal y Augustina, amigos de Mylo, los sorprendió una crecida con solo segundos de aviso. RiverWatch quiere darle a la gente minutos.", "Cerca de Uvita el cielo puede estar despejado donde nadas mientras llueve fuerte río arriba. Un grupo de búsqueda los encontró. Tuvieron mucha suerte."],
      fr: ["Cal et Augustina, des amis de Mylo, ont été surpris par une crue avec seulement quelques secondes d'avertissement. RiverWatch veut donner des minutes.", "Près d'Uvita, le ciel peut être clair là où tu nages alors qu'il pleut fort en amont. Une équipe de recherche les a retrouvés."],
      de: ["Cal und Augustina, Freunde von Mylo, wurden von einer Sturzflut überrascht und hatten nur Sekunden Vorwarnung. RiverWatch soll den Menschen Minuten geben.", "Bei Uvita kann der Himmel klar sein, während es flussaufwärts stark regnet. Ein Suchtrupp hat die beiden gefunden."] } },
    maker: { k: { en: "who:1.6 mylo:1.4 made:1.4 maker:3 mentor:3 matthias:3 inventor:3 invented:2.5 created:2", es: "quién:1.6 mylo:1.4 hizo:1.4 creador:3 mentor:3 matthias:3 inventó:2.5", fr: "qui:1.2 mylo:1.4 créateur:3 inventé:2.5 fabriqué:2", de: "wer:1.6 mylo:1.4 erfinder:3 erfunden:2.5 gebaut:1.6" }, a: {
      en: ["Mylo made RiverWatch, with his mentor Matthias. It was his first physical build!", "Once the AI got the code wrong, and it took an hour to fix. Building things is like that."],
      es: ["Mylo hizo RiverWatch, con su mentor Matthias. ¡Fue su primera construcción física!", "Una vez la IA se equivocó en el código y tardó una hora en arreglarlo. Construir cosas es así."],
      fr: ["Mylo a créé RiverWatch, avec son mentor Matthias. C'était sa première construction physique !", "Une fois, l'IA s'est trompée dans le code et il a fallu une heure pour le réparer."],
      de: ["Mylo hat RiverWatch gebaut, mit seinem Mentor Matthias. Es war sein erstes Bauprojekt!", "Einmal hat die KI den Code falsch gemacht, und es dauerte eine Stunde, ihn zu reparieren."] } },
    win: { k: { en: "win:3 won:3 winner:3 prize:3 hackathon:3 hecho:2.5 osa:2.5 competition:3", es: "ganó:3 ganar:3 ganador:3 premio:3 concurso:3", fr: "gagné:3 gagner:3 gagnant:3 concours:3", de: "gewonnen:3 gewinnen:3 sieger:3 gewinner:3 wettbewerb:3" }, a: {
      en: ["Yes! RiverWatch won at Hecho en Osa 2026. 🏆", "Hecho en Osa is a hackathon in Uvita, Costa Rica. Type \"confetti\" to celebrate!"],
      es: ["¡Sí! RiverWatch ganó en Hecho en Osa 2026. 🏆", "Hecho en Osa es un hackathon en Uvita, Costa Rica. ¡Escribe \"confeti\" para celebrar!"],
      fr: ["Oui ! RiverWatch a gagné à Hecho en Osa 2026. 🏆", "Hecho en Osa est un hackathon à Uvita, au Costa Rica. Écris « confetti » pour fêter ça !"],
      de: ["Ja! RiverWatch hat bei Hecho en Osa 2026 gewonnen. 🏆", "Hecho en Osa ist ein Hackathon in Uvita, Costa Rica. Schreib „konfetti“ zum Feiern!"] } },
    minutes: { go: "map", k: { en: "minutes:2.5 warning:2.5 upriver:3 upstream:3 distance:2.5 early:2.5 time:1.2", es: "minutos:2.5 aviso:2.5 distancia:2.5 arriba:1.5 tiempo:1.5", fr: "minutes:2.5 avertissement:2.5 amont:3 distance:2.5 temps:1.5", de: "minuten:2.5 vorwarnung:3 flussaufwärts:3 entfernung:2.5 zeit:1.5" }, a: {
      en: ["The further upriver the sensor is, the more warning you get. With the sensor 1 km away and a flood moving 3 metres a second, it's about 5 and a half minutes.", "Give me a distance and I'll work it out. Try \"2 km\"."],
      es: ["Cuanto más río arriba esté el sensor, más aviso tienes. Con el sensor a 1 km y una crecida a 3 metros por segundo, son unos 5 minutos y medio.", "Dime una distancia y lo calculo. Prueba \"2 km\"."],
      fr: ["Plus le capteur est en amont, plus tu as de temps. Avec un capteur à 1 km et une crue à 3 mètres par seconde, c'est environ 5 minutes et demie.", "Donne-moi une distance et je calcule. Essaie « 2 km »."],
      de: ["Je weiter flussaufwärts der Sensor hängt, desto mehr Zeit hast du. Bei 1 km und einer Flut mit 3 Metern pro Sekunde sind es etwa 5,5 Minuten.", "Nenn mir eine Entfernung und ich rechne. Probier „2 km“."] } },
    calib: { k: { en: "calibrate:3 calibration:3 normal:2 level:2", es: "calibrar:3 calibración:3 normal:2 nivel:2", fr: "calibrer:3 calibration:3 normal:2 niveau:2", de: "kalibrieren:3 kalibrierung:3 normal:2 pegel:2.5" }, a: {
      en: ["Press CALIBRATE and the sensor watches the river for about 4 seconds. It learns the normal level and how much the water wobbles by itself.", ""],
      es: ["Pulsa CALIBRATE y el sensor mira el río unos 4 segundos. Aprende el nivel normal y cuánto se mueve el agua sola.", ""],
      fr: ["Appuie sur CALIBRATE et le capteur observe la rivière environ 4 secondes. Il apprend le niveau normal et combien l'eau bouge toute seule.", ""],
      de: ["Drück CALIBRATE, dann beobachtet der Sensor den Fluss etwa 4 Sekunden. Er lernt den normalen Wasserstand und wie stark das Wasser schwankt.", ""] } },
    ai: { k: { en: "robot:2.5 bot:2.5 claude:3 code:2.5 ai:3 chatgpt:3 program:2", es: "robot:2.5 bot:2.5 claude:3 código:2.5 ia:3 programa:2", fr: "robot:2.5 bot:2.5 claude:3 code:2.5 programme:2", de: "roboter:2.5 bot:2.5 claude:3 code:2.5 ki:3 programm:2" }, a: {
      en: ["I'm a small bot, not a real AI. I fix your spelling, look for words I know, and pick the answer that fits best. RiverWatch's code was made with Claude.", "Our chat is saved only in this browser. Type \"forget me\" and I'll delete it."],
      es: ["Soy un bot pequeño, no una IA de verdad. Corrijo tu ortografía, busco palabras que conozco y elijo la respuesta que mejor encaja. El código de RiverWatch se hizo con Claude.", "Nuestro chat solo se guarda en este navegador. Escribe \"olvídame\" y lo borro."],
      fr: ["Je suis un petit bot, pas une vraie IA. Je corrige ton orthographe, je cherche des mots que je connais et je choisis la meilleure réponse. Le code de RiverWatch a été fait avec Claude.", "Notre discussion est gardée seulement dans ce navigateur. Écris « oublie-moi » et je l'efface."],
      de: ["Ich bin ein kleiner Bot, keine echte KI. Ich korrigiere deine Rechtschreibung, suche bekannte Wörter und wähle die beste Antwort. Der Code von RiverWatch entstand mit Claude.", "Unser Chat wird nur in diesem Browser gespeichert. Schreib „vergiss mich“ und ich lösche ihn."] } },
    games: { go: "games", k: { en: "game:3 games:3 play:2.5", es: "juego:3 juegos:3 jugar:2.5", fr: "jeu:3 jeux:3 jouer:2.5", de: "spiel:3 spiele:3 spielen:2.5" }, a: {
      en: ["There are four games on this page, and I can do a quiz too. Type \"quiz\" to start!", "Type \"best score\" to see your records."],
      es: ["Hay cuatro juegos en esta página, y yo también tengo un quiz. ¡Escribe \"quiz\" para empezar!", "Escribe \"récord\" para ver tus puntos."],
      fr: ["Il y a quatre jeux sur cette page, et j'ai aussi un quiz. Écris « quiz » pour commencer !", "Écris « record » pour voir tes scores."],
      de: ["Auf dieser Seite gibt es vier Spiele, und ich habe auch ein Quiz. Schreib „quiz“, um zu starten!", "Schreib „rekord“, um deine Punkte zu sehen."] } }
  };

  // Whole phrases (spelling already fixed, accents removed) that make a topic more likely
  var PHRASES = [
    [/how (does|do|did) (it|this|riverwatch) work|what (is|does) (it|this|riverwatch)|como funciona|que (es|hace) (esto|riverwatch|eso)|que es$|comment ca marche|c est quoi|wie funktioniert|was ist (das|riverwatch)/, "works", 3],
    [/how (loud|long does (it|the))/, "squawky", 1.5], [/how far|que tan lejos|hasta donde|jusqu ou|wie weit/, "radio", 1.5],
    [/stops? working|goes wrong|(if|when) .*(breaks?|fails?|broken)\b|si .*(rompe|falla)|deja de funcionar|ne marche plus|geht nicht/, "breaks", 4], [/how much (is|does|money)|cuanto (cuesta|vale)|combien|wie viel/, "cost", 2],
    [/real river|rio de verdad|vraie riviere|echten? fluss/, "tested", 3], [/what s next|what comes next|que sigue|et apres|was kommt/, "next", 2],
    [/\bwhy (did|was|is)|por que (lo )?(hi|cre)|pourquoi (il |mylo )?a|warum hat/, "story", 3.5], [/who (made|built|is|did)|quien (lo )?(hizo|es)|qui a|wer hat/, "maker", 2],
    [/how old|cuantos anos|quel age|wie alt/, "maker", 2], [/how (much|many) (time|minutes|warning)|cuanto (tiempo|aviso)/, "minutes", 3], [/are you (a |an )?(real|human|ai|robot|person)|eres (una|un|real)|es tu (un|une|reel)|bist du/, "ai", 3]
  ];

  /* ---------- What it can do ---------- */
  var DO = [
    ["hurt", /kill myself|want to die|hurt myself|suicid|quiero morir|matarme|me faire du mal|veux mourir|umbringen|will sterben/],
    ["danger", /\b(is|are) (it|the river|the water) safe|safe to (swim|cross|go)|(can|should) (i|we) (swim|cross|get out)|(river|water) is (rising|getting higher|going up)|(esta subiendo|sube) el (rio|agua)|el (rio|agua) (esta subiendo|sube)|flood(ing)? (right )?now|there is a flood|emergency|help me|es seguro|puedo nadar|emergencia|auxilio|socorro|est ce (que c est )?sur|puis je nager|urgence|au secours|ist es sicher|kann ich schwimmen|notfall|hilfe$/],
    ["private", /phone number|\baddress\b|where (does|do) (mylo|he) live|(what|which) school|\bemail\b|surname|last name|numero de telefono|direccion|donde vive|apellido|correo|numero de telephone|adresse|ou habite|nom de famille|telefonnummer|wo wohnt|nachname/],
    ["forget", /forget (me|everything|it all|this chat)|(clear|delete|erase) (the |this |my |our )?(chat|history|memory)|olvidame|borra(r)? (el |todo|mi )?|oublie moi|efface|vergiss mich|losch/],
    ["whoami", /what (is|s) my name|who am i|do you (know|remember) (me|my name)|como me llamo|quien soy|comment je m appelle|qui suis je|wie heisse ich|wer bin ich/],
    ["more", /^(tell me |say )?more( please| about (it|that))?$|^(go on|continue|and)$|^(dime |cuentame )?mas( por favor)?$|^sigue$|^(dis m en )?plus$|^(erzahl )?mehr$|^weiter$/],
    ["quiz", /\bquiz\b|test me|trivia|examen/], ["joke", /\bjoke|funny|\bchiste|gracioso|blague|drole|\bwitz\b|lustig/],
    ["fact", /\bfacts?\b|something (cool|interesting)|dato curioso|\bdato\b|curiosidad|anecdote|\bfakt\b|wusstest/],
    ["confetti", /confett?i|konfetti|celebrate|celebra|\bparty\b|fiesta|\bfete\b|feiern/],
    ["squawk", /^squawk$|make (a )?(noise|sound)|(do|play|hear) (a |the )?(squawk|siren|alarm)|haz ruido|toca la sirena|fais du bruit|mach (einen )?larm/],
    ["flood", /make (it rain|a flood|me a flood)|start (a |the )?flood|simulat|haz (una crecida|que llueva)|simulador|fais (pleuvoir|une crue)|mach (eine )?flut/],
    ["best", /best score|high ?score|my (score|record)|\brecords?\b|\brekord\b|mis puntos|meilleur score/],
    ["playgame", /^(play|jugar|jouer|spielen)$|(play|start|open) (a |the |some )?games?|quiero jugar|je veux jouer|ich will spielen/],
    ["light", /light mode|modo claro|mode clair|heller? modus/], ["dark", /dark mode|night mode|modo oscuro|mode sombre|dunkler? modus/],
    ["toES", /(speak|in|talk|to) spanish|en espanol|habla espanol/], ["toEN", /(speak|in|talk|to) english|en ingles|en anglais|auf englisch/],
    ["toFR", /(speak|in|talk|to) french|en francais|en frances|auf franzosisch/], ["toDE", /(speak|in|talk|to) german|auf deutsch|en aleman|en allemand/],
    ["help", /what can you do|^help$|^menu$|commands|que puedes hacer|^ayuda$|que sais tu faire|^aide$|was kannst du/],
    ["howru", /how are you|how r you|que tal|como estas|comment (ca va|vas tu)|^ca va$|wie geht/],
    ["rude", /\b(stupid|dumb|idiot|shut up|hate you|tonto|estupido|callate|bete|tais toi|dumm|blod)\b/],
    ["thanks", /\b(thanks?|thank you|thx|ty|gracias|merci|danke)\b/], ["bye", /\b(bye|goodbye|adios|chao|au revoir|tschuss)\b/],
    ["hi", /^(hi|hey|hello|yo|hola|buenas|salut|bonjour|hallo|moin)\b.{0,14}$/]
  ];

  var S = {   // the bot's own words
    en: { sub: "Ask me about RiverWatch", ph: "Type or talk…", hi: "Squawk! I'm {b}. Ask me about RiverWatch. My spelling is good, so yours doesn't have to be!", back: "Welcome back{n}! I remember our chat.", backT: " Last time you asked: “{t}”", dunno: "I don't know that one yet. Maybe one of these?", mean: "Did you mean one of these?", read: "I read that as: ", show: "👀 Show me", more: "Tell me more", nomore: "That's all I know about that! Ask me something else.", hurt: "I'm really sorry you feel that way. I'm only a small bot, but you matter. Please talk to a grown-up you trust right now. In an emergency in Costa Rica, call 911.", danger: "I can't see any real river, so I can't tell you if it's safe. If the water rises, gets muddy or sounds louder, get out and go to high ground straight away. In an emergency in Costa Rica, call 911.", priv: "That's private! I only talk about RiverWatch.", forgot: "Done. I've forgotten everything. Nice to meet you!", name: "Nice to meet you, {n}! I'll remember that.", iam: "You're {n}!", noname: "You haven't told me. Say \"my name is…\"", help: "I can answer questions, do a quiz, tell jokes and facts, work out warning times (try \"2 km\"), make a flood, squawk, throw confetti and change the colours. I speak English, Spanish, French and German.", howru: "I'm watching the river, so I'm happy. How are you?", rude: "Ouch! I'm only small. Want to hear a joke instead?", thanks: "You're welcome{n}! 👁️", bye: "Bye{n}! Stay safe in the river.", hey: "Hello{n}! What do you want to know?", done: "Done! ✨", best: "Your best scores: ", calc: "With the sensor {d} upriver and a flood moving at {v}, you'd get about {t} of warning. That's an example: real floods can be faster or slower.", mic: "Listening… talk now!", micNote: "Your browser turns your voice into text. Some browsers send the sound to a company like Google or Apple to do that.", retry: "Try again", micNo: "I can't use the microphone. Press Allow when it asks, or turn the microphone on for this site in your browser's settings.", micOld: "This browser can't listen for me. Try the 🎤 on your phone's keyboard instead!", micGone: "I can't find a microphone on this device.", micNet: "Listening needs the internet, and I couldn't reach it.", micNone: "I didn't hear anything. Try again?", right: "Correct! 🎉", wrong: "Not quite. It's: ", qend: "Quiz finished! You got {s} out of {m}.", again: "Play again", clearQ: "Delete our chat?", min: "minutes", sec: "seconds" },
    es: { sub: "Pregúntame sobre RiverWatch", ph: "Escribe o habla…", hi: "¡Squawk! Soy {b}. Pregúntame sobre RiverWatch. Si escribes con errores, ¡igual te entiendo!", back: "¡Qué bueno verte otra vez{n}! Recuerdo nuestro chat.", backT: " La última vez preguntaste: “{t}”", dunno: "Esa todavía no me la sé. ¿Quizás una de estas?", mean: "¿Querías decir una de estas?", read: "Entendí: ", show: "👀 Muéstrame", more: "Cuéntame más", nomore: "¡Eso es todo lo que sé de eso! Pregúntame otra cosa.", hurt: "Siento mucho que te sientas así. Solo soy un bot pequeño, pero tú importas. Por favor, habla ahora con un adulto de confianza. En una emergencia en Costa Rica, llama al 911.", danger: "No puedo ver ningún río de verdad, así que no sé si es seguro. Si el agua sube, se pone turbia o suena más fuerte, sal y ve a un lugar alto enseguida. En una emergencia en Costa Rica, llama al 911.", priv: "¡Eso es privado! Solo hablo de RiverWatch.", forgot: "Listo. Olvidé todo. ¡Mucho gusto!", name: "¡Mucho gusto, {n}! Lo recordaré.", iam: "¡Eres {n}!", noname: "No me lo has dicho. Di \"me llamo…\"", help: "Puedo responder preguntas, hacer un quiz, contar chistes y datos, calcular el tiempo de aviso (prueba \"2 km\"), hacer una crecida, gritar, lanzar confeti y cambiar los colores. Hablo español, inglés, francés y alemán.", howru: "Estoy vigilando el río, así que estoy feliz. ¿Y tú?", rude: "¡Ay! Solo soy pequeño. ¿Mejor un chiste?", thanks: "¡De nada{n}! 👁️", bye: "¡Adiós{n}! Ten cuidado en el río.", hey: "¡Hola{n}! ¿Qué quieres saber?", done: "¡Listo! ✨", best: "Tus récords: ", calc: "Con el sensor {d} río arriba y una crecida a {v}, tendrías unos {t} de aviso. Es un ejemplo: una crecida real puede ir más rápido o más lento.", mic: "Te escucho… ¡habla!", micNote: "Tu navegador convierte tu voz en texto. Algunos navegadores mandan el sonido a una empresa como Google o Apple para hacerlo.", retry: "Otra vez", micNo: "No puedo usar el micrófono. Pulsa Permitir cuando te pregunte, o actívalo para esta página en los ajustes del navegador.", micOld: "Este navegador no puede escucharte. ¡Prueba el 🎤 del teclado de tu teléfono!", micGone: "No encuentro un micrófono en este aparato.", micNet: "Para escucharte necesito internet, y no pude conectarme.", micNone: "No oí nada. ¿Otra vez?", right: "¡Correcto! 🎉", wrong: "Casi. Es: ", qend: "¡Fin del quiz! Acertaste {s} de {m}.", again: "Otra vez", clearQ: "¿Borrar nuestro chat?", min: "minutos", sec: "segundos" },
    fr: { sub: "Pose-moi une question", ph: "Écris ou parle…", hi: "Squawk ! Je suis {b}. Pose-moi des questions sur RiverWatch. Même avec des fautes, je comprends !", back: "Content de te revoir{n} ! Je me souviens de notre discussion.", backT: " La dernière fois : « {t} »", dunno: "Ça, je ne sais pas encore. Peut-être une de celles-ci ?", mean: "Tu voulais dire une de celles-ci ?", read: "J'ai compris : ", show: "👀 Montre-moi", more: "Dis-m'en plus", nomore: "C'est tout ce que je sais là-dessus ! Pose-moi une autre question.", hurt: "Je suis vraiment désolé que tu te sentes comme ça. Je ne suis qu'un petit bot, mais tu comptes. Parle tout de suite à un adulte de confiance. En cas d'urgence au Costa Rica, appelle le 911.", danger: "Je ne vois aucune vraie rivière, donc je ne peux pas te dire si c'est sûr. Si l'eau monte, devient boueuse ou fait plus de bruit, sors et va tout de suite en hauteur. En cas d'urgence au Costa Rica, appelle le 911.", priv: "C'est privé ! Je parle seulement de RiverWatch.", forgot: "C'est fait. J'ai tout oublié. Enchanté !", name: "Enchanté, {n} ! Je m'en souviendrai.", iam: "Tu es {n} !", noname: "Tu ne me l'as pas dit. Écris « je m'appelle… »", help: "Je réponds aux questions, je fais un quiz, je raconte des blagues, je calcule le temps d'avertissement (essaie « 2 km »), je crie et je lance des confettis. Je parle français, anglais, espagnol et allemand.", howru: "Je surveille la rivière, donc je suis content. Et toi ?", rude: "Aïe ! Je suis tout petit. Plutôt une blague ?", thanks: "De rien{n} ! 👁️", bye: "Au revoir{n} ! Fais attention dans la rivière.", hey: "Bonjour{n} ! Que veux-tu savoir ?", done: "C'est fait ! ✨", best: "Tes meilleurs scores : ", calc: "Avec le capteur à {d} en amont et une crue à {v}, tu aurais environ {t} d'avertissement. C'est un exemple : une vraie crue peut être plus rapide ou plus lente.", mic: "J'écoute… parle !", micNote: "Ton navigateur transforme ta voix en texte. Certains navigateurs envoient le son à une entreprise comme Google ou Apple pour le faire.", retry: "Réessayer", micNo: "Je ne peux pas utiliser le micro. Appuie sur Autoriser quand on te le demande, ou active-le pour ce site dans les réglages du navigateur.", micOld: "Ce navigateur ne peut pas t'écouter. Essaie le 🎤 du clavier de ton téléphone !", micGone: "Je ne trouve pas de micro sur cet appareil.", micNet: "Il faut internet pour t'écouter, et je n'ai pas pu me connecter.", micNone: "Je n'ai rien entendu. On réessaie ?", right: "Correct ! 🎉", wrong: "Pas tout à fait. C'est : ", qend: "Quiz terminé ! Tu as {s} sur {m}.", again: "Rejouer", clearQ: "Effacer notre discussion ?", min: "minutes", sec: "secondes" },
    de: { sub: "Frag mich etwas über RiverWatch", ph: "Schreib oder sprich…", hi: "Squawk! Ich bin {b}. Frag mich etwas über RiverWatch. Auch mit Tippfehlern verstehe ich dich!", back: "Schön, dich wiederzusehen{n}! Ich erinnere mich an unseren Chat.", backT: " Letztes Mal ging es um: „{t}“", dunno: "Das weiß ich noch nicht. Vielleicht eine von diesen?", mean: "Meintest du eine von diesen?", read: "Ich habe gelesen: ", show: "👀 Zeig mir", more: "Erzähl mir mehr", nomore: "Mehr weiß ich darüber nicht! Frag mich etwas anderes.", hurt: "Es tut mir sehr leid, dass du dich so fühlst. Ich bin nur ein kleiner Bot, aber du bist wichtig. Bitte sprich jetzt mit einem Erwachsenen, dem du vertraust. Im Notfall in Costa Rica: 911.", danger: "Ich sehe keinen echten Fluss, also weiß ich nicht, ob es sicher ist. Wenn das Wasser steigt, trüb wird oder lauter klingt, geh sofort raus und nach oben. Im Notfall in Costa Rica: 911.", priv: "Das ist privat! Ich rede nur über RiverWatch.", forgot: "Fertig. Ich habe alles vergessen. Schön, dich kennenzulernen!", name: "Schön, dich kennenzulernen, {n}! Das merke ich mir.", iam: "Du bist {n}!", noname: "Das hast du mir nicht gesagt. Schreib „ich heiße…“", help: "Ich beantworte Fragen, mache ein Quiz, erzähle Witze, berechne die Vorwarnzeit (probier „2 km“), heule und werfe Konfetti. Ich spreche Deutsch, Englisch, Spanisch und Französisch.", howru: "Ich beobachte den Fluss, also geht es mir gut. Und dir?", rude: "Aua! Ich bin doch nur klein. Lieber einen Witz?", thanks: "Gern geschehen{n}! 👁️", bye: "Tschüss{n}! Pass am Fluss auf dich auf.", hey: "Hallo{n}! Was möchtest du wissen?", done: "Fertig! ✨", best: "Deine Rekorde: ", calc: "Mit dem Sensor {d} flussaufwärts und einer Flut mit {v} hättest du etwa {t} Vorwarnung. Das ist ein Beispiel: Eine echte Flut kann schneller oder langsamer sein.", mic: "Ich höre zu… sprich jetzt!", micNote: "Dein Browser macht aus deiner Stimme Text. Manche Browser schicken den Ton dafür an eine Firma wie Google oder Apple.", retry: "Nochmal", micNo: "Ich kann das Mikrofon nicht benutzen. Tippe auf Erlauben, wenn du gefragt wirst, oder schalte es für diese Seite in den Browser-Einstellungen ein.", micOld: "Dieser Browser kann nicht zuhören. Probier das 🎤 auf deiner Handytastatur!", micGone: "Ich finde kein Mikrofon an diesem Gerät.", micNet: "Zum Zuhören brauche ich Internet und konnte es nicht erreichen.", micNone: "Ich habe nichts gehört. Nochmal?", right: "Richtig! 🎉", wrong: "Nicht ganz. Es ist: ", qend: "Quiz fertig! Du hast {s} von {m}.", again: "Nochmal", clearQ: "Unseren Chat löschen?", min: "Minuten", sec: "Sekunden" }
  };

  // One good question per topic: used for the buttons and to finish your sentences
  var Q = {
    en: { works: "How does it work?", win: "Did it win?", breaks: "What happens if it breaks?", story: "Why did Mylo build it?", cost: "How much does it cost?", sensor: "How does the sensor measure the water?", squawky: "How loud is the Squawky?", radio: "How far does the radio reach?", splash: "Can a splash set it off?", power: "What powers it?", tested: "Was it tested on a real river?", next: "What comes next?", maker: "Who made it?", minutes: "How many minutes of warning?", calib: "What does calibrate do?", ai: "Are you a real AI?", games: "What games are there?", _quiz: "Start a quiz", _joke: "Tell me a joke", _fact: "Tell me a fact", _flood: "Make a flood", _help: "What can you do?" },
    es: { works: "¿Cómo funciona?", win: "¿Ganó?", breaks: "¿Qué pasa si se rompe?", story: "¿Por qué lo hizo Mylo?", cost: "¿Cuánto cuesta?", sensor: "¿Cómo mide el agua el sensor?", squawky: "¿Suena fuerte el Squawky?", radio: "¿Qué alcance tiene la radio?", splash: "¿Una salpicadura la activa?", power: "¿Usa baterías?", tested: "¿Lo han probado en un río de verdad?", next: "¿Qué sigue en el futuro?", maker: "¿Quién lo hizo?", minutes: "¿Cuántos minutos de aviso da?", calib: "¿Para qué sirve calibrar?", ai: "¿Eres una IA?", games: "¿Qué juegos hay?", _quiz: "Empezar un quiz", _joke: "Cuéntame un chiste", _fact: "Dime un dato curioso", _flood: "Haz una crecida", _help: "¿Qué puedes hacer?" },
    fr: { works: "Comment ça marche ?", win: "Il a gagné ?", breaks: "Et s'il tombe en panne ?", story: "Pourquoi Mylo a fait ça ?", cost: "Combien ça coûte ?", sensor: "Comment le capteur mesure l'eau ?", squawky: "La sirène fait beaucoup de bruit ?", radio: "Quelle est la portée de la radio ?", power: "Il marche avec une batterie ?", tested: "Testé sur une vraie rivière ?", next: "Quels plans pour le futur ?", maker: "Qui a créé RiverWatch ?", minutes: "Combien de minutes d'avertissement ?", ai: "Es-tu une vraie IA ?", games: "Quels jeux y a-t-il ?", _quiz: "Commencer un quiz", _joke: "Raconte une blague", _help: "Que sais-tu faire ?" },
    de: { works: "Wie funktioniert es?", win: "Hat es gewonnen?", breaks: "Was, wenn es kaputt ist?", story: "Warum hat Mylo es gebaut?", cost: "Wie viel kostet es?", sensor: "Wie misst der Sensor das Wasser?", squawky: "Wie laut ist die Sirene?", radio: "Wie weit reicht der Funk?", power: "Hat es eine Batterie?", tested: "Wurde es am echten Fluss getestet?", next: "Welche Pläne für die Zukunft?", maker: "Wer hat RiverWatch erfunden?", minutes: "Wie viele Minuten Vorwarnung?", ai: "Bist du eine echte KI?", games: "Welche Spiele gibt es?", _quiz: "Quiz starten", _joke: "Erzähl einen Witz", _help: "Was kannst du?" }
  };
  var JOKES = {
    en: ["Why did the river break up with the rock? It took everything for granite.", "What runs all day but never gets tired? A river!", "Why is the Squawky bad at secrets? It tells everybody. Loudly."],
    es: ["¿Qué corre todo el día y nunca se cansa? ¡El río!", "¿Por qué el Squawky no sabe guardar secretos? Porque se los grita a todos.", "¿Qué le dijo el río a la piedra? ¡Nada!"],
    fr: ["Qu'est-ce qui court toute la journée sans être fatigué ? La rivière !", "Pourquoi le Squawky ne garde-t-il jamais un secret ? Parce qu'il le crie à tout le monde."],
    de: ["Was läuft den ganzen Tag und wird nie müde? Der Fluss!", "Warum kann der Squawky kein Geheimnis behalten? Weil er es allen laut erzählt."]
  };
  var FACTS = {
    en: ["Sound travels about 343 metres in one second. That's how the sensor turns an echo into a distance.", "Fast water only as deep as your knees can knock you over.", "It can flood where you are even when the sky above you is blue, because the rain fell upstream.", "Bats and dolphins use echoes too, just like the sensor."],
    es: ["El sonido viaja unos 343 metros en un segundo. Así el sensor convierte un eco en una distancia.", "El agua rápida que te llega solo a las rodillas puede tumbarte.", "Puede haber una crecida aunque el cielo esté azul, porque la lluvia cayó río arriba.", "Los murciélagos y los delfines también usan ecos, como el sensor."],
    fr: ["Le son parcourt environ 343 mètres en une seconde. C'est ainsi que le capteur calcule la distance.", "De l'eau rapide qui t'arrive aux genoux peut te faire tomber.", "Les chauves-souris et les dauphins utilisent aussi l'écho."],
    de: ["Schall legt etwa 343 Meter pro Sekunde zurück. So macht der Sensor aus einem Echo eine Entfernung.", "Schnelles Wasser, das dir nur bis zu den Knien reicht, kann dich umwerfen.", "Fledermäuse und Delfine nutzen auch Echos, genau wie der Sensor."]
  };
  // [question, right answer, wrong, wrong]
  var QUIZ = {
    en: [["How does the sensor measure the water?", "With sound", "With a ruler", "With a camera"], ["Where does the sensor go?", "Upriver", "At the swimming spot", "In the sea"], ["How often does the sensor say \"I'm alive\"?", "Every 2 seconds", "Every hour", "Once a day"], ["Does one splash set off the alarm?", "No", "Yes", "Only on Mondays"], ["The river suddenly goes muddy and louder. What do you do?", "Get out and go high up", "Keep swimming", "Take a photo"]],
    es: [["¿Cómo mide el agua el sensor?", "Con sonido", "Con una regla", "Con una cámara"], ["¿Dónde va el sensor?", "Río arriba", "Donde se nada", "En el mar"], ["¿Cada cuánto dice el sensor \"estoy vivo\"?", "Cada 2 segundos", "Cada hora", "Una vez al día"], ["¿Una salpicadura activa la alarma?", "No", "Sí", "Solo los lunes"], ["El río se pone turbio y suena más fuerte. ¿Qué haces?", "Salir e ir a un lugar alto", "Seguir nadando", "Sacar una foto"]],
    fr: [["Comment le capteur mesure-t-il l'eau ?", "Avec du son", "Avec une règle", "Avec une caméra"], ["Où est le capteur ?", "En amont", "Au lieu de baignade", "Dans la mer"], ["Une éclaboussure déclenche l'alarme ?", "Non", "Oui", "Seulement le lundi"], ["La rivière devient boueuse et plus bruyante. Que fais-tu ?", "Je sors et je monte", "Je continue à nager", "Je prends une photo"]],
    de: [["Wie misst der Sensor das Wasser?", "Mit Schall", "Mit einem Lineal", "Mit einer Kamera"], ["Wo hängt der Sensor?", "Flussaufwärts", "An der Badestelle", "Im Meer"], ["Löst ein Spritzer den Alarm aus?", "Nein", "Ja", "Nur montags"], ["Der Fluss wird plötzlich trüb und lauter. Was tust du?", "Raus und nach oben gehen", "Weiterschwimmen", "Ein Foto machen"]]
  };

  /* ---------- Understanding messy writing ---------- */
  function norm(s) { return s.toLowerCase().replace(/ß/g, "ss").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9.,\s]/g, " ").replace(/[.,](?!\d)/g, " ").replace(/\s+/g, " ").trim(); }
  // Common little words. They show which language it is, and are never "corrected".
  var SMALL = {
    en: "the a an is are was were do does did how what when where who why which can could will would you your it its this that they he she we i my me of on in to for with and or if about have has had get got there any some much many set off make made build built real like want know tell say please not no yes water river flood swim swimming people go going happens happen comes start show long old good first be been use used from out up live lives living weather today like love favourite favorite food pizza cat dog car old school phone address rain raining rising rise under over safe should help more about something small big kids kid",
    es: "el la los las un una unos es son era hay como que cuando donde quien por para con y o si de del en al se lo le me mi tu te su ya no hace hacer tiene tienen pasa puede puedes quiero saber dime eso esto ese este muy mas cuanto cuantos cual agua rio nadar gente han sido sobre usa sirve llega vive gusta tiempo clima hoy perro gato comida lluvia llueve sube",
    fr: "le la les un une des est sont etait il elle on je tu vous nous ce ca cette comment quand ou qui pourquoi combien quel quelle quels avec et si de du en au aux pas ne non oui fait faire peut veux dis moi mon ta ton sur dans pour plus eau riviere nager gens y a t s l d j qu",
    de: "der die das ein eine ist sind war wie was wann wo wer warum welche welcher kann du ich er sie es wir mit und oder wenn von zu im am an den dem nicht ja nein mir mich dein mein wird hat haben macht machen auf fur wasser fluss schwimmen leute gibt viel viele passiert"
  };
  var SHORT = { wim: "win", wun: "won", jok: "joke", jks: "jokes", qiz: "quiz", yega: "llega", haser: "hacer", u: "you", r: "are", ur: "your", y: "why", wot: "what", wat: "what", wut: "what", wht: "what", dus: "does", dose: "does", duz: "does", hw: "how", hau: "how", hao: "how", iz: "is", thx: "thanks", pls: "please", plz: "please", cuz: "because", coz: "because", dat: "that", dis: "this", da: "the", teh: "the", hte: "the", woh: "who", hoo: "who", wen: "when", wer: "wer", wrk: "work", wrks: "works", hellow: "hello", helo: "hello", im: "i am", whats: "what is", whos: "who is", hows: "how is", mutch: "much", muhc: "much", mush: "much", meny: "many", bild: "build", bilt: "built", moar: "more", xq: "por que", pq: "por que", porq: "por que", porque: "por que", q: "que", k: "que", ke: "que", komo: "como", kien: "quien", qien: "quien", aser: "hacer", ase: "hace", aze: "hace", izo: "hizo", iso: "hizo", qanto: "cuanto", kuanto: "cuanto", cuanto: "cuanto", asta: "hasta", ola: "hola", pk: "pourquoi", koi: "quoi", cb: "combien", komen: "comment", coman: "comment", vi: "wie", vas: "was" };
  var EXTRA = {
    en: "joke quiz fact confetti squawk dark light mode best score help thanks hello hey hi yo bye goodbye forget spanish french german english play safe emergency name",
    es: "chiste quiz dato curioso confeti claro oscuro modo récord ayuda gracias hola adiós olvídame español francés alemán inglés crecida llamo segura seguro emergencia",
    fr: "blague quiz anecdote confettis clair sombre record aide merci bonjour salut français anglais espagnol appelle raconte commencer urgence",
    de: "witz quiz fakt konfetti rekord hilfe danke hallo tschüss vergiss deutsch englisch spanisch französisch heiße erzähl starten notfall"
  };
  var KEY = {}, known = {}, vocab = [], words = {};   // KEY: word -> topics it points to
  function learn(show, lang, weight) {
    var n = norm(show); if (!known[n]) { known[n] = {}; if (n.length > 3) vocab.push({ n: n, p: sounds(n) }); }
    known[n][lang] = 1; words[lang].push({ n: n, show: show, w: weight });
  }
  // How a word roughly sounds: "skwaky" and "squawky" come out nearly the same
  function sounds(s) { return s.replace(/ph/g, "f").replace(/qu/g, "kw").replace(/ck/g, "k").replace(/c(?=[eiy])/g, "s").replace(/[cq]/g, "k").replace(/z/g, "s").replace(/x/g, "ks").replace(/v/g, "b").replace(/h/g, "").replace(/y/g, "i").replace(/(.)\1+/g, "$1"); }
  LANGS.forEach(function (l) {
    words[l] = [];
    SMALL[l].split(" ").forEach(function (x) { learn(x, l, 0.5); });
    EXTRA[l].split(" ").forEach(function (x) { learn(x, l, 1.5); });
    Object.keys(T).forEach(function (t) { T[t].k[l].split(" ").forEach(function (kw) { var b = kw.split(":"); learn(b[0], l, +b[1]); var n = norm(b[0]); KEY[n] = KEY[n] || {}; KEY[n][t] = Math.max(KEY[n][t] || 0, +b[1]); }); });
    Object.keys(Q[l]).forEach(function (t) { norm(Q[l][t]).split(" ").forEach(function (n) { if (!known[n]) known[n] = {}; known[n][l] = 1; }); });
  });
  // How many typing mistakes apart are two words? (wrong, missing, extra or swapped letters)
  function apart(a, b) {
    if (Math.abs(a.length - b.length) > 3) return 9;
    var d = []; for (var i = 0; i <= a.length; i++) { d[i] = [i]; for (var j = 1; j <= b.length; j++) { if (!i) { d[0][j] = j; continue; }
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1); } }
    return d[a.length][b.length];
  }
  function closest(x) {
    if (x.length < 4 || /\d/.test(x)) return null;
    var px = sounds(x), best = null, lim = x.length < 6 ? 1 : x.length < 9 ? 2 : 3;
    vocab.forEach(function (v) {
      var m = Math.min(apart(x, v.n), apart(px, v.p) + 0.5) + (v.n[0] === x[0] ? 0 : 0.4) + (known[v.n][mem.lang] ? 0 : 0.3);
      if (m <= lim + 0.4 && (!best || m < best.m)) best = { n: v.n, m: m };
    });
    return best;
  }
  // "howdoesitwork" -> "how does it work"
  function split(x) {
    var best = [[]];
    for (var i = 1; i <= x.length; i++) for (var j = Math.max(0, i - 12); j < i; j++) {
      var p = x.slice(j, i); if (best[j] && known[p] && (p.length > 1 || p === "a" || p === "i") && (!best[i] || best[j].length + 1 < best[i].length)) best[i] = best[j].concat(p);
    }
    var r = best[x.length]; return r && r.length > 1 && x.length / r.length >= 2.5 ? r : null;
  }
  function understand(raw) {
    var fixed = false, sure = {}, out = [];
    norm(raw).split(" ").forEach(function (x) {
      if (!x) return;
      if (SHORT[x] && SHORT[x] !== x && !(known[x] && known[x][mem.lang])) { SHORT[x].split(" ").forEach(function (y) { out.push(y); sure[y] = 1; }); if (x !== "porque" && x !== "whats") fixed = true; return; }
      if (known[x] || x.length < 4) { out.push(x); sure[x] = 1; return; }
      var s = x.length > 7 ? split(x) : null; if (s) { s.forEach(function (y) { out.push(y); sure[y] = 1; }); fixed = true; return; }
      var c = closest(x); if (c) { out.push(c.n); if (!sure[c.n]) sure[c.n] = c.m <= 1.5 ? 0.85 : 0.7; fixed = true; } else out.push(x);
    });
    var text = out.join(" "), score = {}, ls = { en: 0, es: 0, fr: 0, de: 0 };
    out.forEach(function (x) {
      if (KEY[x]) for (var t in KEY[x]) score[t] = (score[t] || 0) + KEY[x][t] * (sure[x] || 0.7);
      if (known[x]) { var ks = Object.keys(known[x]); ks.forEach(function (l) { ls[l] += 1 / ks.length; }); }
    });
    if (/[ñ¿¡]/.test(raw)) ls.es += 2; if (/[ßäö]/i.test(raw)) ls.de += 1.5; if (/[çœèêà]/i.test(raw)) ls.fr += 1.5;
    PHRASES.forEach(function (p) { if (p[0].test(text)) score[p[1]] = (score[p[1]] || 0) + p[2]; });
    ls[mem.lang] += 0.35;   // when it could be either, stay in the language we're using
    var lang = LANGS.reduce(function (a, b) { return ls[b] > ls[a] ? b : a; }, mem.lang);
    var rank = Object.keys(score).sort(function (a, b) { return score[b] - score[a]; });
    if (lang !== mem.lang && ls[lang] - ls[mem.lang] < 0.6) lang = mem.lang;   // not sure? don't jump about
    // Safety and commands look at what you really typed as well as the corrected words
    var plain = norm(raw), act = null; DO.forEach(function (d) { if (!act && (d[1].test(text) || d[1].test(plain))) act = d[0]; });
    return { text: text, fixed: fixed, lang: lang, rank: rank, score: score, act: act };
  }

  /* ---------- Memory (only in this browser) ---------- */
  var mem = { log: [], name: "", lang: "en", topic: "", note: false, told: {} };
  try { var old = JSON.parse(localStorage.rwBot || "null"); if (old && Array.isArray(old.log)) for (var key in mem) if (old[key] !== undefined) mem[key] = old[key]; } catch (e) {}
  if (LANGS.indexOf(mem.lang) < 0) mem.lang = "en";
  if (!mem.log.length) mem.lang = api.lang();
  function save() { try { mem.log = mem.log.slice(-80); localStorage.rwBot = JSON.stringify(mem); } catch (e) {} }
  function t(k, v) {
    var s = S[mem.lang][k]; v = v || {};
    return s.replace("{b}", BOT_NAME).replace(/\{(\w)\}/g, function (m, x) { return v[x] !== undefined ? v[x] : x === "n" ? (mem.name ? ", " + mem.name : "") : m; });
  }

  /* ---------- The chat window ---------- */
  var log = $("botLog"), box = $("botIn"), ghost = $("botGhost"), chips = $("botChips"), opened = false, quiz = null;
  $("botName").textContent = BOT_NAME; $("botBtn").setAttribute("aria-label", BOT_NAME); $("bot").setAttribute("aria-label", BOT_NAME);
  function bubble(who, text) { var d = document.createElement("div"); d.className = who; d.textContent = text; log.appendChild(d); log.scrollTop = log.scrollHeight; return d; }
  function add(who, text) { mem.log.push([who, text]); save(); return bubble(who, text); }
  function note(text) { var l = log.lastChild; if (l && l.className === "note") l.remove(); bubble("note", text); }   // small grey message, only one at a time
  function buttons(list) {   // [label, what happens]
    var d = document.createElement("div"); d.className = "opts";
    list.forEach(function (o) { var b = document.createElement("button"); b.type = "button"; b.textContent = o[0]; b.onclick = function () { if (o[2]) d.remove(); o[1](); }; d.appendChild(b); });
    log.appendChild(d); log.scrollTop = log.scrollHeight;
  }
  function asks(ids) { return ids.filter(function (i) { return Q[mem.lang][i]; }).map(function (i) { return [Q[mem.lang][i], function () { ask(Q[mem.lang][i]); }]; }); }
  function pick(a, k) { var i; do i = Math.floor(Math.random() * a.length); while (a.length > 1 && mem.told[k] === i); mem.told[k] = i; return a[i]; }
  function away() { if (innerWidth < 700) show(false); }   // on a phone, get out of the way to show something

  function answer(id, more) {
    var a = T[id].a[mem.lang], text = more ? a[1] || t("nomore") : a[0]; mem.topic = id; add("b", text);
    var b = []; if (!more && a[1]) b.push([t("more"), function () { answer(id, true); }, 1]);
    if (T[id].go) b.push([t("show"), function () { away(); api.go(T[id].go); }]);
    if (b.length) buttons(b);
  }
  function time(sec) { if (sec < 90) return Math.round(sec) + " " + t("sec"); var m = sec / 60; return (m < 10 ? Math.round(m * 2) / 2 : Math.round(m)).toLocaleString(VOICE[mem.lang]) + " " + t("min"); }
  function sums(raw) {
    var s = raw.toLowerCase().replace(/,/g, "."), v = s.match(/(\d+(?:\.\d+)?)\s*(m\/s|km\/h|kmh|kph)/), rest = v ? s.replace(v[0], " ") : s;
    var d = rest.match(/(\d+(?:\.\d+)?)\s*(km|kil[oó]m\w*|m\b|met\w*|mètres?)/);
    if (d) { var m = +d[1] * (/^k/.test(d[2]) ? 1000 : 1), sp = v ? +v[1] * (v[2] === "m/s" ? 1 : 1 / 3.6) : 3; if (m > 0 && sp > 0 && m <= 1e6) return t("calc", { d: d[1] + " " + (/^k/.test(d[2]) ? "km" : "m"), v: v ? v[1] + " " + v[2] : "3 m/s", t: time(m / sp) }); }
    var q = s.match(/^\D{0,12}?(-?\d+(?:\.\d+)?)\s*([+\-*x×\/÷])\s*(\d+(?:\.\d+)?)\s*[=?]*\s*$/);
    if (q) { var a = +q[1], b = +q[3], r = q[2] === "+" ? a + b : q[2] === "-" ? a - b : /[*x×]/.test(q[2]) ? a * b : b ? a / b : NaN; return isFinite(r) ? a + " " + q[2] + " " + b + " = " + Math.round(r * 1000) / 1000 : "🤯"; }
    return null;
  }
  function nextQ() {
    if (!quiz.left.length) { add("b", t("qend", { s: quiz.s, m: quiz.m })); if (quiz.s === quiz.m) api.act("confetti"); quiz = null; buttons([[t("again"), startQuiz, 1]]); return; }
    var q = quiz.left.shift(), right = q[1]; add("b", "❓ " + q[0]);
    buttons(q.slice(1).sort(function () { return Math.random() - 0.5; }).map(function (o) { return [o, function () { add("u", o); if (!quiz) return; if (o === right) quiz.s++; add("b", o === right ? t("right") : t("wrong") + right); setTimeout(function () { if (quiz) nextQ(); }, 900); }, 1]; }));
  }
  function fun(k) { mem.topic = k; add("b", pick((k === "joke" ? JOKES : FACTS)[mem.lang], k)); }
  function startQuiz() { var l = QUIZ[mem.lang].slice().sort(function () { return Math.random() - 0.5; }); quiz = { left: l, s: 0, m: l.length }; nextQ(); }
  function forget() { mem = { log: [], name: "", lang: mem.lang, topic: "", note: mem.note, told: {} }; quiz = null; log.textContent = ""; save(); }

  function reply(raw) {
    var u = understand(raw), act = u.act, nm = raw.match(/(?:my name(?: is|'s)|call me|me llamo|mi nombre es|je m'appelle|je m’appelle|ich hei(?:ß|ss)e|mein name ist)\s+([\p{L}][\p{L}'’-]{0,19})/iu);
    if (u.lang !== mem.lang) setLang(u.lang, true);
    if (act === "hurt" || act === "danger" || act === "private") { add("b", t(act === "private" ? "priv" : act)); return; }
    if (nm) { mem.name = nm[1][0].toUpperCase() + nm[1].slice(1); add("b", t("name", { n: mem.name })); return; }
    var sum = sums(raw); if (sum) { add("b", sum); return; }
    var top = u.rank[0], sc = top ? u.score[top] : 0;
    // A clear question beats small talk ("hello, how does the sensor work?")
    if (act && !(sc >= 2.5 && /^(hi|thanks|bye|rude|howru|help)$/.test(act))) {
      if (act === "forget") { forget(); add("b", t("forgot")); }
      else if (act === "whoami") add("b", mem.name ? t("iam", { n: mem.name }) : t("noname"));
      else if (act === "more") { if (mem.topic === "joke" || mem.topic === "fact") fun(mem.topic); else if (T[mem.topic]) answer(mem.topic, true); else { add("b", t("help")); } }
      else if (act === "quiz") startQuiz();
      else if (act === "joke") fun(act); else if (act === "fact") fun(act);
      else if (act === "best") add("b", t("best") + api.best());
      else if (/^to/.test(act)) { setLang(act.slice(2).toLowerCase(), true); add("b", t("hey")); }
      else if (act === "help") { add("b", t("help")); buttons(asks(["_quiz", "_joke", "_fact", "_flood"])); }
      else if (act === "rude") { add("b", t("rude")); buttons(asks(["_joke"])); }
      else if (/^(confetti|squawk|flood|playgame|light|dark)$/.test(act)) { add("b", t("done")); if (act === "flood" || act === "playgame") away(); api.act(act); }
      else add("b", t(act === "hi" ? "hey" : act));
      return;
    }
    if (sc >= 1.55) { if (u.fixed) { bubble("note", t("read") + u.text); } answer(top); return; }
    add("b", t(sc >= 0.8 ? "mean" : "dunno"));
    buttons(asks(u.rank.slice(0, 3).concat(["works", "story", "_quiz"]).filter(function (x, i, a) { return a.indexOf(x) === i; }).slice(0, 3)));
  }
  function ask(q) {
    q = q.trim().slice(0, 200); if (!q) return;
    quiz = null; add("u", q); box.value = ""; suggest();
    var dots = bubble("b dots", "● ● ●"); api.blink();
    setTimeout(function () { dots.remove(); reply(q); save(); }, 450);
  }

  /* ---------- Guessing the end of your word or sentence ---------- */
  function guess(text) {   // returns full texts you might be typing, best first
    var n = norm(text), out = [], last = (text.match(/[^\s¿¡"']*$/) || [""])[0], ln = norm(last), head = text.slice(0, text.length - last.length);
    if (n.length < 2) return out;
    var order = [mem.lang].concat(LANGS.filter(function (l) { return l !== mem.lang; }));
    order.forEach(function (l) { Object.keys(Q[l]).forEach(function (k) { if (norm(Q[l][k]).indexOf(n) === 0 && norm(Q[l][k]) !== n) out.push({ full: Q[l][k], label: Q[l][k] }); }); });
    if (ln.length >= 2) order.forEach(function (l, li) {
      if (li && out.length) return;
      words[l].filter(function (x) { return x.n.length > ln.length && x.n.indexOf(ln) === 0; }).sort(function (a, b) { return b.w - a.w || a.n.length - b.n.length; }).slice(0, 2).forEach(function (x) { out.push({ full: head + x.show, label: x.show, word: last + x.show.slice(last.length) }); });
    });
    if (!out.length && ln.length >= 4 && !known[ln]) { var c = closest(ln); if (c) out.push({ full: head + c.n, label: "✏️ " + c.n }); }
    var seen = {}; return out.filter(function (o) { var f = norm(o.full); if (seen[f]) return false; return seen[f] = 1; }).slice(0, 4);
  }
  var tip = null;
  function suggest() {
    var v = box.value, g = v ? guess(v) : []; tip = null; ghost.textContent = "";
    // Grey letters after what you typed, if the guess really continues it
    for (var i = 0; i < g.length && !tip; i++) if (norm(g[i].full).indexOf(norm(v)) === 0 && !/\s$/.test(v) && g[i].full.length > v.length - 1) {
      var skip = /^[¿¡]/.test(g[i].full) && !/^[¿¡]/.test(v) ? 1 : 0, rest = g[i].full.slice(v.length + skip);
      if (rest && norm(g[i].full.slice(0, v.length + skip)) === norm(v)) { tip = g[i].full; var a = document.createElement("span"); a.className = "typed"; a.textContent = v; ghost.appendChild(a); ghost.appendChild(document.createTextNode(rest)); }
    }
    ghost.style.visibility = box.scrollLeft > 0 ? "hidden" : "visible";
    chips.textContent = "";
    var list = g.length ? g.map(function (o) { return [o.label, function () { use(o.full); }]; }) : v ? [] : asks(["works", "win", "breaks", "story", "_quiz", "_joke", "cost", "_help"]);
    list.forEach(function (o) { var b = document.createElement("button"); b.type = "button"; b.textContent = o[0]; b.onmousedown = function (e) { e.preventDefault(); }; b.onclick = o[1]; chips.appendChild(b); });
    chips.scrollLeft = 0;
  }
  function use(full) { if (/[?!]\s*$/.test(full) || LANGS.some(function (l) { return Object.keys(Q[l]).some(function (k) { return Q[l][k] === full; }); })) ask(full); else { box.value = full + " "; box.focus(); suggest(); } }
  box.addEventListener("input", suggest); box.addEventListener("scroll", suggest);
  box.addEventListener("keydown", function (e) {
    if (tip && (e.key === "Tab" || (e.key === "ArrowRight" && box.selectionStart === box.value.length))) { e.preventDefault(); box.value = tip; suggest(); }
  });

  /* ---------- Microphone: you talk, the bot writes it down and answers ---------- */
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition, rec = null, hear = null;
  // Names the browser often hears wrong
  function tidy(x) {
    return x.replace(/\briver[\s-]?(watch|wash|what|which)\b/gi, "RiverWatch").replace(/\b(squeaky|squawkie|squarky|squaky|squashy|walkie|skwaki|escuaqui|squawk[ie]y?)\b/gi, "Squawky")
      .replace(/\b(milo|my low|mailo)\b/gi, "Mylo").replace(/\b(sense her|censor|senser)\b/gi, "sensor").replace(/\s+/g, " ").trim();
  }
  // The browser gives a few guesses of what you said. Take the one that makes most sense here.
  function bestHeard(list) {
    var best = "", top = -1;
    list.forEach(function (x, i) { x = tidy(x); if (!x) return; var u = understand(x), sc = (u.act ? 3 : 0) + (u.score[u.rank[0]] || 0) - i * 0.4; if (sc > top || !best) { top = sc; best = x; } });
    return best;
  }
  function listen() {
    if (!SR) { note(t("micOld")); box.focus(); return; }
    if (rec) { finish(true); return; }
    if (!mem.note) { mem.note = true; bubble("note", t("micNote")); save(); }
    var me = new SR(); rec = me; hear = { list: [], text: "", error: "", quiet: 0, end: 0 };
    me.lang = VOICE[mem.lang]; me.interimResults = true; me.continuous = false; me.maxAlternatives = 5;
    me.onresult = function (e) {
      if (rec !== me) return;
      var said = [""];
      for (var i = 0; i < e.results.length; i++) {   // first guess of every piece, plus the other guesses for the last piece
        var r = e.results[i], before = said[0]; said = [];
        for (var j = 0; j < r.length; j++) said.push((before + " " + r[j].transcript).trim());
        if (!said.length) said = [before];
      }
      hear.list = said; hear.text = said[0]; $("botHeard").textContent = tidy(hear.text) || t("mic");
      clearTimeout(hear.quiet); hear.quiet = setTimeout(function () { if (rec === me) finish(true); }, 1800);   // you stopped talking
    };
    me.onerror = function (e) { if (rec === me && e.error !== "aborted") hear.error = e.error; };
    me.onend = function () { if (rec === me) finish(true); };
    hear.quiet = setTimeout(function () { if (rec === me) finish(true); }, 9000);   // nothing said at all
    $("botHeard").textContent = t("mic"); $("botHear").hidden = false; $("botForm").hidden = true; chips.hidden = true; box.blur();
    try { me.start(); } catch (e) { hear.error = "start"; finish(true); }
  }
  function finish(use) {   // use = false throws away what was heard
    var me = rec, h = hear; rec = null; clearTimeout(h.quiet);
    try { if (use) me.stop(); else me.abort(); } catch (e) {}
    $("botHear").hidden = true; $("botForm").hidden = false; chips.hidden = false; suggest();
    if (!use) return;
    var said = bestHeard(h.list); if (said) { ask(said); return; }
    var why = { "not-allowed": "micNo", "service-not-allowed": "micOld", "language-not-supported": "micOld", "audio-capture": "micGone", network: "micNet", start: "micOld" }[h.error] || "micNone";
    note(t(why)); if (why === "micNone" || why === "micNet") { var old = $("botRetry"); if (old) old.remove(); buttons([["🎤 " + t("retry"), listen, 1]]); log.lastChild.id = "botRetry"; }
  }
  $("botMic").onclick = listen;
  $("botStop").onclick = function () { if (rec) finish(true); };
  $("botCancel").onclick = function () { if (rec) finish(false); };

  /* ---------- Buttons at the top ---------- */
  function face() { $("botLang").textContent = mem.lang.toUpperCase(); $("botSub").textContent = S[mem.lang].sub; box.placeholder = t("ph"); $("bot").lang = mem.lang; suggest(); }
  function setLang(l, quiet) { mem.lang = l; save(); face(); if (!quiet) note(t("hey")); }
  $("botLang").onclick = function () { setLang(LANGS[(LANGS.indexOf(mem.lang) + 1) % LANGS.length]); };
  $("botClear").onclick = function () { if (confirm(t("clearQ"))) { forget(); add("b", t("hi")); } };
  function show(yes) {
    $("bot").hidden = !yes; if (!yes) { if (rec) finish(false); return; }
    if (!opened) {
      opened = true; mem.log.forEach(function (m) { if (Array.isArray(m)) bubble(m[0] === "u" ? "u" : "b", String(m[1])); });
      if (!mem.log.length) add("b", t("hi"));
      else if (mem.log.some(function (m) { return m[0] === "u"; })) bubble("b", t("back") + (T[mem.topic] ? t("backT", { t: Q[mem.lang][mem.topic] || Q.en[mem.topic] }) : ""));
    }
    log.scrollTop = log.scrollHeight; if (api.mouse) box.focus();
  }
  $("botBtn").onclick = function () { show($("bot").hidden); };
  $("botX").onclick = function () { show(false); $("botBtn").focus(); };
  $("bot").addEventListener("keydown", function (e) { if (e.key === "Escape") { show(false); $("botBtn").focus(); } });
  $("botForm").onsubmit = function (e) { e.preventDefault(); ask(box.value); };
  if (window.visualViewport) {
    var fit = function () {
      var v = visualViewport, kb = innerWidth < 700 && v.scale < 1.05 && innerHeight - v.height > 120, b = $("bot").style;
      b.top = kb ? v.offsetTop + 8 + "px" : ""; b.bottom = kb ? "auto" : ""; b.height = kb ? v.height - 16 + "px" : ""; if (kb) log.scrollTop = log.scrollHeight;
    };
    visualViewport.addEventListener("resize", fit); visualViewport.addEventListener("scroll", fit);
  }
  face();
  return { understand: understand, guess: guess, ask: ask, pageLang: function (l) { if (l !== mem.lang) setLang(l, true); } };
}
