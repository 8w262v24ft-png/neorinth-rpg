# Hinweise für Claude (Wartung von „Chroniken von Neorinth“)

## Überblick
- `server.js`: Spielserver (Node, eigener WebSocket ohne Zusatzpaket), Keplr-Login (ADR-36), Helden pro Wallet, Käufe per Keplr-Signatur (Amino), Beute-Auszahlung, Speicherung in Postgres (`DATABASE_URL`) oder Datei.
- `public/shared.js`: gemeinsame Spiellogik für Server und Browser (Karten, Klassen, Monster, Kampf, Handel, Duelle). Die Offline-Vorschau nutzt dieselbe Engine im Browser.
- `public/index.html`: Client (Canvas-Grafik mit Platzhaltern, Lufia-artige Fenster, Steuerkreuz).

## Chain-Besonderheiten (neorinth-1)
- 18 Nachkommastellen, Denom `uneorinth`, Prefix `cosmos`, Gaspreis 0.025.
- Kontonummern und Stimmkraft sind größer als 2^53: niemals als JS-Number lesen (BigInt/String). cosmjs-RPC-Client (`connectWithSigner`) scheitert daran, deshalb wird offline signiert und per REST gesendet.
- Käufe: Server baut das Amino-SignDoc selbst (account_number als String), Spieler signiert mit `keplr.signAmino`, Server baut TxRaw mit SIGN_MODE_LEGACY_AMINO_JSON und sendet per REST.
- Keplr gibt das signierte Doc mit alphabetisch sortierten Feldern zurück: immer reihenfolgeunabhängig vergleichen (`canon`). Kauf mit Keplr ist am 16.12.2026 erfolgreich getestet.

## Deploy
- Render-Service `neorinth-rpg` (ID `srv-dchckk5g1s2s73c27aug`, Workspace `tea-dch7bqmtlv9c7388ekig`, Region Frankfurt).
- Auto-Deploy greift bei Pushes nicht zuverlässig: nach jedem Push `trigger_deploy` ausführen und danach die Logs prüfen.
- Geheime Variablen (`MNEMONIC`, `DATABASE_URL`) setzt der Besitzer selbst im Render-Dashboard, nie im Chat.

## Testen
- Lokal: `INSECURE_TEST_LOGIN=1 PORT=3911 DATA_FILE=/tmp/data.json node server.js` (Test-Login nur lokal, auf Render deaktiviert).
- Engine-Tests in Node: `await import('./public/shared.js'); const S = globalThis.NEO;`

## Grafik (Stand 17.12.2026)
- Figuren: hochauflösende Atlanten in `public/sprites/` (magierin.png, magier.png, schurke.png, schurkin.png, kriegerin.png, krieger.png, priester.png, priesterin.png – alle Klassen in beiden Varianten; `fx_slash` = Hieb beim Angriff), Metadaten (Frames, Fusspunkte, Animationen) inline in `index.html` (`const HD`). Pro Figur `H` = Höhe in Spielpixeln, so gewählt, dass die Augen aller Figuren auf 18,6 px über dem Fuss liegen (neue Figur: Augenhöhe messen und H anpassen). Bilder werden erst bei Bedarf geladen (`hdLoad`). Klassen ohne Atlas nutzen die alte Pixelfigur.
- Vorlagen vom Besitzer: Sheets 4x4 auf Grün (#00FF00) – Laufen (unten, oben, rechts, Stehen) und Kampf (Angriff, Zaubern, Treffer+Erholen, Tod), Effekte auf Schwarz (werden additiv gezeichnet). Freistellen per Farbabstand zum Grün, Standlinie je Reihe gemeinsam.
- Kampf: eigene Figur unten links nur für Klassen mit Atlas (`drawHero`, `heroAct`), rein visuell.
- Canvas zeichnet in Bildschirmauflösung (`SC` dynamisch in `fit()`).
- Stadt: Häuser sind Bilder (gasthaus, haendler, schmiede, wohnhaus, haeuschen), Lage fest in `BLD_TOWN` (Breite, Tür). Sperrfelder `H` in `TOWN` folgen der Bildform (Deckung je Feld > 42 %), erzeugt mit einem Python-Skript; bei neuen Häusern Tabelle und Karte gemeinsam ändern. Tür = Ziffer in der untersten Reihe.
- Statische Dateien mit ETag (304), Cache-Control no-cache.
- Startdorf-Boden in HD (`dorf.png`, Metadaten `DORF.m` inline): Gras (4 Varianten, zufällig gespiegelt), Wege aus Viertelstücken (Erde, Rand, Innenecke, Aussenecke `pi` – synthetisch), Platz mit Randsteinen aus `pb`. Stadtkarte wird mit Faktor `K` (bis 6) zwischengespeichert, andere Karten mit 1.
- Objekte nach Tiefe sortiert (`dorfProps`): Bäume auf jedem `T` (Zufallsmix), Zäune auf `F` (Anfangs-/Folgestück), Brunnen über zusammenhängenden `~`-Feldern (4x3).
- Haarfarben (seit 17.12.2026): Figuren-Atlanten sind aus den Magenta-Sheets des Besitzers gebaut (Haare magenta). Jede Haarfarbe, auch die Originalfarbe, wird im Browser aus Magenta umgefärbt (`hdHair`), Maske `public/sprites/<figur>_haar.png` (nur Pixel, die die KI magenta gemacht hat, inkl. Linien). Held speichert `hair` (Schlüssel aus `S.HAIR`; Original je Klasse `S.HAIR_ORIG`; ohne Feld = Original). Erster Versuch (Masken auf Original-Sheets) wurde zurückgenommen, weil Strähnen in Originalfarbe sichtbar blieben.
- Magierin neu (18.12.2026): von Grund auf neu erstellt, nur aus Magenta-Vorlagen (Referenz, Lauf-, Kampf-Sheet in `/home/claude/mage/v3`), kein `orig`-Flag mehr. Skripte: `build_v3.py` (Atlas, Fusspunkt = Rumpfmitte ohne Stab und Haar), `clean_v3.py` (Maske: nur zusammenhängende Magenta-Flächen, Kantensäume weg). H = 23.8 (Augen 18,6 px). Effekte vorerst aus dem alten Atlas übernommen. Neue Figuren nach den KI-Texten mit derselben Methode einbauen (`tools/build_v3.py <ordner> <ordner> <figur>`, `tools/clean_v3.py <ordner> <figur>`; im Ordner ref/walk/battle.png, old_<figur>.png und old_meta.json für die Effekte). Magier neu (18.12.): H = 22.4. Priesterin neu (18.12.): H = 22.6. Priester neu (18.12.): H = 21.4. Kriegerin neu (18.12.): H = 22.8. Krieger neu (18.12.): H = 21.9. Schurkin neu (18.12.): H = 23.1. Schurke neu (18.12.): H = 22.2. Damit sind alle 8 Figuren neu (nur Magenta-Vorlagen).
- Haarmasken bereinigt (17.12.2026, Skript-Logik): Inseln ausserhalb des Haupthaars werden entfernt, wenn sie von Haut umgeben sind (Augen), deutlich blasser/blaustichiger als das Haar sind (violette Kleidung, v. a. Magier) oder > 22 px vom Haar entfernt liegen; schwache Restwerte (Schimmer) nur direkt am Haar erlaubt. Prüfen immer mit kontrastreicher Farbe (Grün und Schwarz) über alle Frames.
- Startbildschirm (18.12.2026): Hintergründe ohne Logo vom Besitzer, `sprites/start_handy.jpg` (Hochformat) bzw. `start_pc.jpg` (Breitbild), unverändert. Logo `sprites/logo.webp` wird separat auf dem Canvas gezeichnet (`START` in `drawTitle`, Mitte und Breite in Bildpixeln, höchstens Bildschirmbreite). Figur in der Erstellung steht zwischen Logo und Fenster (Handy) bzw. links auf dem Platz (PC, Fenster unten rechts).
- Schmiede innen (18.12.2026): ganzes Raumbild `sprites/schmiede_innen.jpg` statt Kacheln (`ROOMS` in index.html, `mapLayer` zeichnet es auf die Kartengrösse 11x10), Theke als Vordergrund `schmiede_theke.png` (verdeckt den Schmied unten). Karte `SMITH` in shared.js passt zum Bild (Essen, Ambosse, Theke Reihe 3, Regale, Ausgang unten Mitte); Eingang aus dem Dorf auf (5,8). Schmied `W` als HD-Figur `schmied` (Atlas ohne Haarmaske, `nomask`), steht leicht nach hinten versetzt; winkt beim Öffnen des Ladens, hebt den Hammer beim Kauf (`smithAct`, nur Anzeige). Skript `tools/build_npc.py`. Raumbild und Schmied werden beim Betreten der Welt vorgeladen; solange sie laden, bleibt der Raum schwarz (nie alte Kacheln oder alte Figur).
- Neue Effekte (18.12.2026): 16-Bild-Sheets auf Schwarz vom Besitzer (`/home/claude/mage/fx`): Magie blau → `fx_burst` der Magier, Heilig gold → `fx_burst` der Priester, blaues X → `fx_slash` der Schurken, goldener Bogen → `fx_slash` der Krieger. Alte 4-Bild-Effekte (Kreis, Geschoss, bei Schurken auch Einschlag) passend blau/gold umgefärbt. Skript `tools/add_fx.py` (gemeinsamer Ausschnitt aller 16 Bilder, Anker = Zellmitte). Im Kampf: Bildzahl je Effekt aus dem Atlas, 16er-Effekte länger (520–700 ms) und 2,1-fach gross.
- Schurken im Kampf (18.12.2026): normaler Angriff = Messerwurf (Wurf-Pose `cast`, Dolch `sprites/dolch.png` fliegt im Bogen zum Gegner, dann blaues X); Treffer und weisser Strich kommen erst nach dem Flug (460 ms). Zauber/Spezialangriff der Schurken = Dolchstoss (`attack`), Heilen = Wurf-Pose.
