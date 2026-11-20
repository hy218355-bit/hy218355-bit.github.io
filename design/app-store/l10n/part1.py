# 1.1 のストア文（英語・フランス語・ドイツ語・スペイン語）。build.py で localizations-1.1.json にまとめる
L = {}
CREDIT_EN = "Instrument samples: VSCO 2 Community Edition, VCSL and Bear Sax (CC0); Weresax (CC BY 3.0); and University of Iowa Musical Instrument Samples. Full credits are included in the app."
L['en-US'] = dict(
 name="School Band Story", subtitle="Grow a band. Hear the change.",
 keywords="music,orchestra,conductor,brass,wind,instrument,training,management,offline,concert,simulation",
 promo="Start with five beginners. Choose their practice, hear their progress, and guide your school band from its first rehearsal to the concert stage.",
 desc="""Five first-year students walk into an empty music room. Your school band begins here.

In School Band Story, you guide a Japanese high school wind band through practice, performances and graduation. The music changes as your players improve: uncertain tuning, uneven rhythm and hesitant tone gradually become a sound you can be proud of.

HEAR EVERY PLAYER
The band plays using recorded instrument sounds, with each member's skills shaping the performance. Listen to the whole ensemble, one section or a single player. Compare an early recording with today's sound and hear how far they have come.

BUILD YOUR BAND
Choose weekly practice for each member, pick a focus for the week, balance fundamentals with rehearsals, and give tired players time to rest. Every new piece takes time to learn. A growing reputation brings more students to your door, filling up to 39 seats.

MAKE THE LINEUP
Listen before auditions and choose who will take the stage. Stable players add depth to the sound; an unsteady performance can affect the whole ensemble.

TAKE THE PODIUM
Let the band perform on its own, or tap the beat to conduct. Where you tap controls the volume, and the players follow your tempo. Their preparation still matters.

A SCHOOL YEAR OF STORIES
Welcome new members, prepare for summer competitions, play at the school festival and send older students off at graduation. Assistant advisor Ms. Asano helps you find your next step.

KEEP THE MEMORIES
Save and share performance audio, then return to the recordings as your band grows.

17 CLASSICAL PIECES
Play wind-band arrangements including Can-Can, Pomp and Circumstance, Ode to Joy, Jupiter, Pachelbel's Canon, Spring from The Four Seasons, Bizet's Menuet and Gluck's Dance of the Blessed Spirits.

Play offline. No ads, in-app purchases or account registration. Switch between Japanese and English in the Journal settings.

""" + CREDIT_EN,
 whats="""• Two new pieces featuring the flute: Bizet's Menuet and Gluck's Dance of the Blessed Spirits
• Performances now shape each phrase, and tone color changes with dynamics
• Choose one focus for each week's practice
• Compare your band's sound with last year's band (from year two)
• After events, chats and outings, see what changed at a glance
• A short guide for your first time conducting
• One set piece and one free piece per year; the annual concert features this year's pieces
• Buttons and screen changes now have motion
• Screens after a performance now start from the top, plus other small fixes""")
gb = {k: v.replace('tone color', 'tone colour') for k, v in L['en-US'].items()}
for loc in ['en-GB', 'en-AU', 'en-CA']: L[loc] = dict(gb) if loc != 'en-CA' else dict(L['en-US'])

L['fr-FR'] = dict(
 name="School Band Story", subtitle="Faites progresser l'orchestre",
 keywords="musique,orchestre,harmonie,fanfare,chef,instruments,lycée,concert,simulation,club,cuivres",
 promo="Commencez avec cinq débutants. Choisissez leurs exercices, écoutez-les progresser et menez l'orchestre de votre lycée de la première répétition à la scène.",
 desc="""Cinq élèves de première année poussent la porte d'une salle de musique vide. Votre orchestre commence ici.

Dans School Band Story, vous dirigez l'orchestre d'harmonie d'un lycée japonais au fil des répétitions, des concerts et de la remise des diplômes. La musique évolue avec vos élèves : une justesse hésitante, un rythme inégal et un son timide deviennent peu à peu un son dont vous pouvez être fier.

ÉCOUTEZ CHAQUE MUSICIEN
L'orchestre joue avec des enregistrements de vrais instruments, et les compétences de chaque membre façonnent l'interprétation. Écoutez l'ensemble, un pupitre ou un seul musicien. Comparez un ancien enregistrement avec le son d'aujourd'hui pour mesurer le chemin parcouru.

CONSTRUISEZ VOTRE ORCHESTRE
Choisissez chaque semaine les exercices de chaque membre et un point à travailler en priorité, équilibrez technique et répétitions, et laissez souffler les élèves fatigués. Chaque nouveau morceau demande du temps. Votre réputation grandit et de nouveaux élèves arrivent, jusqu'à remplir 39 places.

CHOISISSEZ QUI MONTE SUR SCÈNE
Écoutez chacun avant les auditions et décidez qui jouera. Des musiciens solides donnent de l'ampleur au son ; un jeu instable peut déstabiliser tout l'ensemble.

MONTEZ AU PUPITRE
Laissez l'orchestre jouer seul, ou battez la mesure en touchant l'écran. Touchez plus haut pour jouer fort, plus bas pour jouer doucement : les musiciens suivent votre tempo. Leur préparation reste pourtant décisive.

UNE ANNÉE SCOLAIRE PLEINE D'HISTOIRES
Accueillez les nouveaux, préparez les concours d'été, jouez à la fête du lycée et dites au revoir aux aînés lors de la remise des diplômes. Mme Asano, professeure adjointe, vous aide à trouver la prochaine étape.

GARDEZ LES SOUVENIRS
Enregistrez et partagez l'audio des concerts, puis réécoutez-les à mesure que votre orchestre progresse.

17 ŒUVRES CLASSIQUES
Jouez des arrangements pour orchestre d'harmonie, dont le French cancan, Pomp and Circumstance, l'Hymne à la joie, Jupiter, le Canon de Pachelbel, Le Printemps des Quatre Saisons, le Menuet de L'Arlésienne de Bizet et la Danse des esprits bienheureux de Gluck.

Jouable hors ligne. Sans publicité, sans achat intégré, sans création de compte. Le jeu est disponible en japonais et en anglais (réglage dans Journal).

Échantillons d'instruments : VSCO 2 Community Edition, VCSL et Bear Sax (CC0) ; Weresax (CC BY 3.0) ; University of Iowa Musical Instrument Samples. Les crédits complets figurent dans l'application.""",
 whats="""• Deux nouveaux morceaux avec la flûte en vedette : le Menuet de Bizet et la Danse des esprits bienheureux de Gluck
• L'orchestre façonne désormais chaque phrase, et le timbre change avec les nuances
• Choisissez un point prioritaire pour l'entraînement de chaque semaine
• Comparez le son de votre orchestre avec celui de l'an dernier (dès la 2e année)
• Après un événement, une discussion ou une sortie, voyez d'un coup d'œil ce qui a changé
• Un court guide pour votre première direction
• Un morceau imposé et un morceau libre par an ; le concert annuel reprend les morceaux de l'année
• Les boutons et les changements d'écran s'animent
• Après un concert, l'écran suivant s'affiche depuis le haut, et autres petites corrections""")
L['fr-CA'] = dict(L['fr-FR'])

L['de-DE'] = dict(
 name="School Band Story", subtitle="Hör deine Schulband wachsen",
 keywords="Musik,Orchester,Blasorchester,Dirigent,Blechbläser,Instrumente,Schule,Konzert,Simulation,Band",
 promo="Beginne mit fünf Anfängern. Wähle ihr Training, höre ihre Fortschritte und führe deine Schulband von der ersten Probe bis auf die Konzertbühne.",
 desc="""Fünf Neulinge betreten einen leeren Musikraum. Hier beginnt deine Schulband.

In School Band Story leitest du das Blasorchester einer japanischen Oberschule durch Proben, Auftritte und den Schulabschluss. Die Musik verändert sich mit deinen Spielern: unsichere Intonation, holpriger Rhythmus und zaghafter Ton werden nach und nach zu einem Klang, auf den du stolz sein kannst.

JEDEN EINZELNEN HÖREN
Die Band spielt mit aufgenommenen Instrumentenklängen, und die Fähigkeiten jedes Mitglieds prägen das Spiel. Höre das ganze Ensemble, ein Register oder einen einzelnen Spieler. Vergleiche eine frühe Aufnahme mit dem heutigen Klang und höre, wie weit sie gekommen sind.

DEINE BAND AUFBAUEN
Lege für jedes Mitglied das Wochentraining fest, wähle einen Schwerpunkt für die Woche, halte Grundlagen und Proben im Gleichgewicht und gönne müden Spielern eine Pause. Jedes neue Stück braucht Zeit. Ein wachsender Ruf lockt mehr Schüler an, bis alle 39 Plätze besetzt sind.

DIE BESETZUNG WÄHLEN
Hör dir alle vor dem Vorspiel an und entscheide, wer auf die Bühne darf. Sichere Spieler geben dem Klang Tiefe; ein wackliger Auftritt kann das ganze Ensemble beeinflussen.

ANS DIRIGENTENPULT
Lass die Band allein spielen oder tippe den Takt, um zu dirigieren. Weiter oben getippt wird es lauter, weiter unten leiser, und die Spieler folgen deinem Tempo. Auf ihre Vorbereitung kommt es trotzdem an.

EIN SCHULJAHR VOLLER GESCHICHTEN
Begrüße neue Mitglieder, bereite dich auf die Sommerwettbewerbe vor, spiele beim Schulfest und verabschiede die Älteren bei der Abschlussfeier. Co-Betreuerin Frau Asano hilft dir, den nächsten Schritt zu finden.

ERINNERUNGEN BEWAHREN
Speichere und teile Konzertaufnahmen und höre sie wieder an, während deine Band wächst.

17 KLASSISCHE STÜCKE
Spiele Arrangements für Blasorchester, darunter den Cancan, Pomp and Circumstance, die Ode an die Freude, Jupiter, Pachelbels Kanon, den Frühling aus den Vier Jahreszeiten, das Menuett aus Bizets L'Arlésienne und Glucks Reigen seliger Geister.

Offline spielbar. Keine Werbung, keine In-App-Käufe, keine Registrierung. Das Spiel gibt es auf Japanisch und Englisch (umstellbar unter Journal in den Einstellungen).

Instrumentensamples: VSCO 2 Community Edition, VCSL und Bear Sax (CC0); Weresax (CC BY 3.0); University of Iowa Musical Instrument Samples. Alle Credits findest du in der App.""",
 whats="""• Zwei neue Stücke mit der Flöte im Mittelpunkt: Bizets Menuett und Glucks Reigen seliger Geister
• Die Band formt jetzt jede Phrase, und die Klangfarbe ändert sich mit der Lautstärke
• Wähle für jede Trainingswoche einen Schwerpunkt
• Vergleiche den Klang deiner Band mit dem des Vorjahres (ab dem zweiten Jahr)
• Nach Ereignissen, Gesprächen und Ausflügen siehst du auf einen Blick, was sich verändert hat
• Eine kurze Anleitung für dein erstes Dirigat
• Ein Pflichtstück und ein Selbstwahlstück pro Jahr; beim Jahreskonzert erklingen die Stücke des Jahres
• Schaltflächen und Bildschirmwechsel sind jetzt animiert
• Nach einem Auftritt beginnt der nächste Bildschirm oben, dazu weitere kleine Verbesserungen""")

ES_DESC = """Cinco alumnos de primer curso entran en un aula de música vacía. Aquí empieza tu banda.

En School Band Story diriges la banda de un instituto japonés a lo largo de ensayos, actuaciones y graduaciones. La música cambia a medida que tus músicos mejoran: una afinación insegura, un ritmo irregular y un sonido tímido se convierten poco a poco en un sonido del que sentirte orgulloso.

ESCUCHA A CADA MÚSICO
La banda suena con grabaciones de instrumentos reales, y las habilidades de cada miembro dan forma a la interpretación. Escucha al conjunto, a una sección o a un solo músico. Compara una grabación de los inicios con el sonido de hoy y descubre cuánto han avanzado.

FORMA TU BANDA
Elige cada semana la práctica de cada miembro y un objetivo para la semana, equilibra técnica y ensayos, y deja descansar a quien esté cansado. Cada obra nueva requiere tiempo. Tu reputación atrae a más alumnos, hasta llenar 39 puestos.

ELIGE QUIÉN SALE AL ESCENARIO
Escucha a todos antes de las audiciones y decide quién toca. Los músicos seguros dan cuerpo al sonido; una interpretación inestable puede afectar a todo el conjunto.

SUBE AL PODIO
Deja que la banda toque sola o marca el compás tocando la pantalla. Toca más arriba para que suene fuerte y más abajo para que suene suave: los músicos siguen tu tempo. Aun así, lo que cuenta es su preparación.

UN CURSO LLENO DE HISTORIAS
Da la bienvenida a los nuevos, prepara los concursos de verano, toca en la fiesta del instituto y despide a los mayores en la graduación. La profesora Asano, asesora adjunta, te ayuda a encontrar el siguiente paso.

GUARDA LOS RECUERDOS
Guarda y comparte el audio de las actuaciones, y vuelve a escucharlo a medida que tu banda crece.

17 OBRAS CLÁSICAS
Toca arreglos para banda como el Cancán, Pompa y circunstancia, el Himno de la alegría, Júpiter, el Canon de Pachelbel, La primavera de Las cuatro estaciones, el Minueto de La arlesiana de Bizet y la Danza de los espíritus bienaventurados de Gluck.

Juega sin conexión. Sin anuncios, sin compras dentro de la app y sin registro. El juego está disponible en japonés e inglés (se cambia en los ajustes de Journal).

Muestras de instrumentos: VSCO 2 Community Edition, VCSL y Bear Sax (CC0); Weresax (CC BY 3.0); University of Iowa Musical Instrument Samples. Los créditos completos están en la app."""
ES_WHATS = """• Dos obras nuevas con la flauta como protagonista: el Minueto de Bizet y la Danza de los espíritus bienaventurados de Gluck
• Las interpretaciones ahora dan forma a cada frase, y el timbre cambia con la intensidad
• Elige un objetivo para la práctica de cada semana
• Compara el sonido de tu banda con el del año anterior (desde el segundo año)
• Tras eventos, charlas y salidas, ve de un vistazo qué ha cambiado
• Una breve guía para tu primera vez dirigiendo
• Una obra obligatoria y una libre por año; el concierto anual incluye las obras del año
• Los botones y los cambios de pantalla ahora tienen animación
• Tras una actuación, la siguiente pantalla empieza desde arriba, y otras mejoras menores"""
L['es-ES'] = dict(name="School Band Story", subtitle="Haz crecer tu banda escolar",
 keywords="música,banda,orquesta,director,instrumentos,viento,metales,instituto,concierto,simulación",
 promo="Empieza con cinco principiantes. Elige sus ensayos, escucha cómo mejoran y lleva la banda de tu instituto desde el primer ensayo hasta el escenario.",
 desc=ES_DESC, whats=ES_WHATS)
MX = [("Cinco alumnos de primer curso", "Cinco estudiantes de primer año"), ("la banda de un instituto japonés", "la banda de una preparatoria japonesa"),
      ("más alumnos", "más estudiantes"), ("UN CURSO LLENO DE HISTORIAS", "UN AÑO ESCOLAR LLENO DE HISTORIAS"),
      ("la fiesta del instituto", "el festival de la escuela"), ("en los ajustes de Journal", "en la configuración de Journal"),
      ("Tras eventos", "Después de eventos"), ("Tras una actuación", "Después de una presentación"), ("actuaciones", "presentaciones")]
mx = dict(L['es-ES'], keywords="música,banda,orquesta,director,instrumentos,viento,metales,preparatoria,concierto,simulación",
 promo="Empieza con cinco principiantes. Elige sus prácticas, escucha cómo mejoran y lleva la banda de tu escuela desde el primer ensayo hasta el escenario.")
for a, b in MX:
  mx['desc'] = mx['desc'].replace(a, b); mx['whats'] = mx['whats'].replace(a, b)
L['es-MX'] = mx
