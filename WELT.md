# Reiseplan: Kontinent Aurevar (Mythrandia)

Karte: `public/sprites/weltkarte.webp` (Original `/home/claude/mage/welt/aurevar.png`). Im Spiel: Menü »Weltkarte« oder Taste M.
Gebiete auf dem Kartenbild stehen in `WREG` (index.html), Zuordnung Karte → Gebiet in `S.REGION` (shared.js).

| # | Gebiet | Stufe | Inhalt | Stand |
|---|--------|-------|--------|-------|
| 1 | Hirschental (Elmsfeld) | 1–6 | Startdorf, Gasthaus, Laden, Schmiede, Ebene mit Schleim/Wolf/Hornisse | fertig |
| 1a | Moosgrotte (Rand Ewigenhain) | 5–9 | erster Dungeon, Grottenwächter | fertig |
| 2 | Smaragdhain | 6–10 | Wald westlich, Bach, 3 Truhen, Pilzling/Moosspinne/Würgeranke | fertig (19.12.2026) |
| 3 | Ewigenhain | 9–13 | Weltenbaum, Elfenruinen, Waldtempel als Dungeon | geplant |
| 4 | Floriath | – | Hauptstadt: grosser Markt, Gilde, Bank, zweites Gasthaus, Hafen | geplant |
| 5 | Bernsteinwald | 12–16 | Herbstwald, Burgruine (Dungeon) | geplant |
| 6 | Sonnenödnis | 15–20 | Wüste, Felsbogen, Wüstenfestung | geplant |
| 7 | Dämmerbruch | 18–23 | Sumpf, Pfahldörfer, Hexenhütte | geplant |
| 8 | Nebelmark | 22–27 | Nebelwald, Wachturm | geplant |
| 9 | Frostwacht | 26–31 | Schneeberge, Eisburg | geplant |
| 10 | Sturmklippen | 30–35 | Klippenfestung | geplant |
| 11 | Ascheninseln | 35–40 | Vulkan, nur per Schiff ab Floriath, Endgegner | geplant |

Je neues Gebiet braucht: Karte (Wald/Ebene generiert oder Raumbild), 3–4 Monster (Werte in `S.MON`, Bild in `drawMon` oder später Bilder),
Begegnungstabelle `S.ENC`, Truhen `S.CHESTS`, Eintrag in `S.REGION`/`REGION_NAME`, Fläche in `WREG`, Standort-Umrechnung in `wmPos`.
Grafik-KI pro Stadt: Stadtbild-Häuser (wie gasthaus/haendler/schmiede), Innenräume (Raster-Vorlage wie beim Gasthaus), NPC-Sheets 4x4 auf Grün.
