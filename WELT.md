# Reiseplan: Kontinent Aurevar (Mythrandia)

Karte: `public/sprites/weltkarte.webp` (Original `/home/claude/mage/welt/aurevar_karte_elmsfeld.png`, Landkarte, Dorf als „Elmsfeld“ beschriftet mit 24 Gebieten). Im Spiel: Menü »Weltkarte« oder Taste M.
Drei Ebenen: Kontinent → Gebiet (Antippen eines entdeckten Gebiets) → Ortskarte (aktuelle Spielkarte).
Erkundung: Bitfeld `acc.fog` (16-px-Zellen), Orte `acc.places` (`S.PLACES`, sichtbar ab 30 px Nähe), Gebietsnamen `acc.seen` (`S.REGION_LABEL`).
Umrechnung Spielkarte → Kartenbild: `S.wmPos` (shared.js), Gebiete in `WREG` (index.html).

| # | Gebiet | Stufe | Inhalt | Stand |
|---|--------|-------|--------|-------|
| 1 | Hirschental (Dorf Elmsfeld) | 1–6 | Startdorf, Gasthaus, Laden, Schmiede, Ebene mit Schleim/Wolf/Hornisse; Orte Hohenfurt, Goldweide, Mühlenfeld | fertig (Dorf Elmsfeld) |
| 1a | Wurzelhöhlen (Osten Hirschental) | 5–9 | erster Dungeon, Wurzelwächter | fertig |
| 1b | Hirschkrypta (Süden Hirschental) | 8–12 | zweiter Dungeon | geplant |
| 2 | Smaragdforst | 6–10 | Wald westlich, Bach, 3 Truhen, Pilzling/Moosspinne/Würgeranke; Orte Quellhain, Eichenheim, Grünwacht (Festung), Farnfurt | Wald fertig |
| 3 | Silberauen / Ewigenhain | 9–13 | Flussland, Florias Tempel (Heiligtum), Lebensbaum (Verlies) | geplant |
| 4 | Kronenland | – | Hauptstadt Floriath, Kronenhafen, Königswacht | geplant |
| 5 | Falkengrat, Kristallgrat, Bernsteinwald | 12–18 | Hochpass, Glanzmine, Bernsteinburg, Eulengrat | geplant |
| 6 | Dornwald, Saphirküste, Dämmerland, Mondmark | 16–24 | Dornfeste, Schwarzpfad, Schattenpass, Saphirkai | geplant |
| 7 | Rabenmark, Sonnensteppe, Kupferwüste, Dämmerbruch | 22–30 | Sonnenruine, Karawanenrast, Alter Tempel | geplant |
| 8 | Nordmark, Eisenkrone, Frostwacht, Sturmklippen | 28–36 | Tiefenschacht, Gletschersee, Rabenkliff | geplant |
| 9 | Nachtmoor, Salzmark, Sterninseln | 32–38 | Moderwacht, Sternwarte, Polarhafen | geplant |
| 10 | Ascheninseln | 36–40 | Lavahöhle, Feuergrat, per Schiff | geplant |

Je neues Gebiet: Karte, 3–4 Monster (`S.MON`, `drawMon` oder Bilder), `S.ENC`, Truhen, `S.REGION`/`REGION_NAME`/`REGION_LABEL`, Orte in `S.PLACES`,
Umrechnung in `S.wmPos`, Fläche in `WREG`. Grafik-KI: Häuser, Innenräume (Raster-Vorlage), NPC-Sheets 4x4 auf Grün.

## Später: Welt Mythrandia
Weltkarte aller Kontinente (Original `/home/claude/mage/welt/mythrandia_weltkarte.png`, 1536x1024): Aurevar (Nordwesten), Thaleryn (Norden),
Lunareth (Osten), Kharuven (Süden), Veyrath (Südwesten), Inselgruppe Seleneis (Mitte); Meere: Meer der Ewigkeit, Westmeer, Sternenozean, Südmeer.
Idee für später: als oberste Ebene der Weltkarte (Welt → Kontinent → Gebiet → Ortskarte), unentdeckte Kontinente im Nebel. Reisen per Schiff (Häfen, feste Routen) oder Flugtier (frei zu bereits entdeckten Orten, z. B. Greif aus Greifenwacht im Falkengrat).
