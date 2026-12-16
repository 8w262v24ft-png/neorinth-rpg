# Chroniken von Neorinth

Multiplayer-Rollenspiel im Stil klassischer SNES-RPGs mit Keplr-Login und Belohnungen auf der Neorinth-Chain.

## Start
- Build: `npm install`
- Start: `npm start`

## Umgebungsvariablen
| Name | Bedeutung | Standard |
|---|---|---|
| `MNEMONIC` | Wörter der Belohnungs-Wallet (geheim) | – |
| `DATA_FILE` | Speicherort der Spielstände (Persistent Disk, z. B. `/data/data.json`) | `./data.json` |
| `CHAIN_ID` | Chain-ID | `neorinth-1` |
| `RPC` / `REST` | Endpunkte der Chain | `https://rpc.neorinth.io` / `https://api.neorinth.io` |
| `DENOM` / `DECIMALS` / `TOKEN_NAME` | Token | `uneorinth` / `18` / `NEORINTH` |
| `PREFIX` | Adress-Präfix | `cosmos` |
| `GAS_PRICE` | Mindest-Gaspreis | `0.025` |
| `REWARD_PER_LV` | Belohnung pro Levelstufe (Basiseinheiten) | `50000000000000000` |
| `BOSS_REWARD` | Belohnung für den ersten Boss-Sieg | `500000000000000000` |
| `MAX_DAILY` | Auszahlungen pro Tag (alle Spieler) | `50` |
