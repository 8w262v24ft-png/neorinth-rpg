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
