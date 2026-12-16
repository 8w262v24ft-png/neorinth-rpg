# Chroniken von Neorinth

Multiplayer-Rollenspiel im Stil klassischer SNES-RPGs mit Keplr-Login und Belohnungen auf der Neorinth-Chain.

## Start
- Build: `npm install`
- Start: `npm start`

## Helden
- Nach dem Keplr-Login wählt man einen Helden oder erschafft einen neuen: Name, Klasse (Krieger, Magier, Priester, Schurke) und Held oder Heldin.
- Bis zu 6 Helden pro Wallet. Jeder Name existiert nur einmal im ganzen Spiel. Helden lassen sich löschen (offene Beute wird vorher ausgezahlt) und im Menü wechseln.
- Helden werden dauerhaft in einer Postgres-Datenbank gespeichert, sobald `DATABASE_URL` gesetzt ist (z. B. kostenlos bei Neon). Ohne sie landen sie in einer Datei, die auf dem kostenlosen Render-Plan bei jedem Neustart verloren geht.

## NEORINTH als Spielwährung
- Das Geld liegt immer in der Wallet des Spielers. Das Spiel zeigt den Kontostand direkt von der Chain an.
- **Kaufen** (Händler, Schmied, Gasthaus): Der Preis inklusive Gebühr wird genau angezeigt. Der Spieler bestätigt die Überweisung an die Spiel-Wallet in Keplr, der Server sendet sie ab und gibt den Gegenstand erst nach Bestätigung auf der Chain heraus.
- **Beute**: Monster lassen NEORINTH fallen. Die Beute ist sofort im Spiel sichtbar (grün oben rechts) und wird gebündelt ausgezahlt, sobald der Spieler einen Händler, den Schmied oder das Gasthaus anspricht oder das Spiel verlässt.
- Keine Belohnungen für Level-Aufstiege. 1 Münze im Spiel = 0,001 NEORINTH.
- Ohne dauerhaften Speicher geht bei einem Neustart nur noch nicht ausgezahlte Beute verloren (plus Spielstände).

## Umgebungsvariablen
| Name | Bedeutung | Standard |
|---|---|---|
| `MNEMONIC` | Wörter der Spiel-Wallet (geheim) | – |
| `DATABASE_URL` | Postgres-Verbindung für dauerhafte Spielstände (geheim) | – |
| `DATA_FILE` | Spielstände auf einem Persistent Disk, z. B. `/data/data.json` | `./data.json` |
| `EARN_CAP_DAY` | Monster-Beute pro Wallet und Tag in Münzen | `1000` |
| `LOOT_MIN` | Beute ab dieser Menge auszahlen (Münzen) | `1` |
| `BUY_GAS` | Gas-Limit für Käufe | `150000` |
| `MAX_DAILY` | Beute-Auszahlungen pro Tag (alle Spieler) | `1000` |
| `CHAIN_ID` | Chain-ID | `neorinth-1` |
| `RPC` / `REST` | Endpunkte der Chain | `https://rpc.neorinth.io` / `https://api.neorinth.io` |
| `DENOM` / `DECIMALS` / `TOKEN_NAME` | Token | `uneorinth` / `18` / `NEORINTH` |
| `PREFIX` | Adress-Präfix | `cosmos` |
| `GAS_PRICE` | Mindest-Gaspreis | `0.025` |
