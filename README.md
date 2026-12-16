# Chroniken von Neorinth

Multiplayer-Rollenspiel im Stil klassischer SNES-RPGs mit Keplr-Login und Belohnungen auf der Neorinth-Chain.

## Start
- Build: `npm install`
- Start: `npm start`

## NEORINTH als Spielwährung
- Monster lassen NEORINTH fallen, Händler, Schmied und Gasthaus verlangen NEORINTH. 1 Münze im Spiel = 0,001 NEORINTH.
- Es gibt keine Belohnungen mehr für Level-Aufstiege.
- **Einzahlen:** Spieler senden NEORINTH von ihrer verbundenen Wallet an die Adresse der Spiel-Wallet. Der Server prüft alle 30 Sekunden und schreibt es dem Absender gut.
- **Auszahlen:** im Spiel unter Menü → Wallet. Der Server sendet von der Spiel-Wallet.
- Ein- und Auszahlungen sind nur aktiv, wenn `MNEMONIC` **und** `DATA_FILE` (dauerhafter Speicher) gesetzt sind. Ohne dauerhaften Speicher wären Guthaben nach jedem Neustart weg.

## Umgebungsvariablen
| Name | Bedeutung | Standard |
|---|---|---|
| `MNEMONIC` | Wörter der Spiel-Wallet (geheim) | – |
| `DATA_FILE` | Spielstände auf einem Persistent Disk, z. B. `/data/data.json` | `./data.json` |
| `MIN_WITHDRAW` | Mindest-Auszahlung in Münzen (1 = 0,001 NEORINTH) | `100` |
| `MAX_WITHDRAW_DAY` | Auszahlung pro Wallet und Tag in Münzen | `2000` |
| `EARN_CAP_DAY` | Monster-Beute pro Wallet und Tag in Münzen | `1000` |
| `MAX_DAILY` | Auszahlungs-Transaktionen pro Tag (alle Spieler) | `100` |
| `DEPOSIT_IGNORE` | Adressen, deren Überweisungen nicht gutgeschrieben werden (z. B. deine Nachfüll-Wallet), mit Komma getrennt | – |
| `ECONOMY_TEST` | `1` erlaubt Ein- und Auszahlungen ohne `DATA_FILE` (nur zum Testen!) | – |
| `CHAIN_ID` | Chain-ID | `neorinth-1` |
| `RPC` / `REST` | Endpunkte der Chain | `https://rpc.neorinth.io` / `https://api.neorinth.io` |
| `DENOM` / `DECIMALS` / `TOKEN_NAME` | Token | `uneorinth` / `18` / `NEORINTH` |
| `PREFIX` | Adress-Präfix | `cosmos` |
| `GAS_PRICE` | Mindest-Gaspreis | `0.025` |
