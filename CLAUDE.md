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
- Ausnahme Magierin (Wunsch des Besitzers): Originalgrafik + Haarmaske der ersten Version (Maske auf dem Original-Sheet, aus Commit 8cd7361), Flag `orig: true` im HD-Eintrag → Originalfarbe Violett = unverändertes Bild, Augen bleiben violett. Alle anderen Figuren: Magenta-Atlas. Maske bereinigt (17.12.): nur Pixel nahe echter Magenta-Haare der KI-Vorlage, kleine Inseln auf Hut/Kugel/Kleid entfernt, Augen entfernt (in Frontbildern per Gesichtsabgleich aus sauberen Bildern übertragen).
- Haarmasken bereinigt (17.12.2026, Skript-Logik): Inseln ausserhalb des Haupthaars werden entfernt, wenn sie von Haut umgeben sind (Augen), deutlich blasser/blaustichiger als das Haar sind (violette Kleidung, v. a. Magier) oder > 22 px vom Haar entfernt liegen; schwache Restwerte (Schimmer) nur direkt am Haar erlaubt. Prüfen immer mit kontrastreicher Farbe (Grün und Schwarz) über alle Frames.
- Startbildschirm (17.12.2026): Hintergrund `sprites/start_handy.jpg` (Hochformat) bzw. `start_pc.jpg` (Breitbild), vom Besitzer geliefert; das neue Logo `sprites/logo.webp` wird separat auf dem Canvas genau über das eingebrannte alte gezeichnet, etwas grösser, damit es dieses ganz verdeckt (`START` in `drawTitle`, Position und Breite in Bildpixeln; auf schmalen Handys dürfen die Logospitzen am Rand abgeschnitten werden). Nur innerhalb der Logo-Umrisse (Lücken zwischen Buchstaben) ist der Hintergrund aufgefüllt, ausserhalb bleibt das Originalbild scharf. Figur in der Erstellung steht zwischen Logo und Fenster (Handy) bzw. links auf dem Platz (PC, Fenster unten rechts).
