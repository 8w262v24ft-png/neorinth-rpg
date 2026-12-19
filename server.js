// Chroniken von Neorinth – Spielserver (ohne Express/ws, nur Node + cosmjs für Login & Auszahlung)
import http from 'http';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import zlib from 'zlib';
import { fileURLToPath } from 'url';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const PUB = path.join(DIR, 'public');
await import('./public/shared.js');
const S = globalThis.NEO;

const E = process.env;
const PORT = +(E.PORT || 3000);
const CHAIN_ID = E.CHAIN_ID || 'neorinth-1';
const RPC = E.RPC || 'https://rpc.neorinth.io';
const REST = E.REST || 'https://api.neorinth.io';
const DENOM = E.DENOM || 'uneorinth', PREFIX = E.PREFIX || 'cosmos';
const DECIMALS = +(E.DECIMALS || 18), TOKEN = E.TOKEN_NAME || 'NEORINTH';
const GAS = 250000, GAS_PRICE = parseFloat(E.GAS_PRICE || '0.025');
const FEE = { amount: [{ denom: DENOM, amount: String(Math.ceil(GAS * GAS_PRICE)) }], gas: String(GAS) };
const MAXD = +(E.MAX_DAILY || 1000);                       // Beute-Auszahlungen pro Tag (alle Spieler zusammen)
// Spielwährung: 1 Münze im Spiel = 0,001 NEORINTH. Das Geld liegt immer in der Wallet des Spielers.
const COIN = 10n ** BigInt(DECIMALS - 3);
const EARN_CAP = +(E.EARN_CAP_DAY || 1000);                // 1 NEORINTH Monster-Beute pro Wallet und Tag
const LOOT_MIN = +(E.LOOT_MIN || 1);                       // ab 0,001 NEORINTH wird Beute ausgezahlt
const BUY_GAS = +(E.BUY_GAS || 150000);
const BUY_FEE = BigInt(Math.ceil(BUY_GAS * GAS_PRICE));    // Gebühr, die der Spieler beim Kauf zahlt
const FILE = E.DATA_FILE || path.join(DIR, 'data.json');
const TEST_LOGIN = E.INSECURE_TEST_LOGIN === '1' && !E.RENDER;     // nur für lokale Tests, auf Render immer aus
if (TEST_LOGIN) console.warn('!!! INSECURE_TEST_LOGIN aktiv – nur lokal verwenden !!!');

// ---------------- Speicher ----------------
// Mit DATABASE_URL (z. B. kostenlose Postgres-Datenbank bei Neon) bleibt alles über Neustarts erhalten,
// sonst wird in eine Datei geschrieben (auf dem kostenlosen Render-Plan nicht dauerhaft).
let db = { acc: {}, day: { d: '', n: 0 } }, pool = null;
if (E.DATABASE_URL) {
  try {
    const { default: pg } = await import('pg');
    pool = new pg.Pool({ connectionString: E.DATABASE_URL, max: 3, ssl: E.DATABASE_URL.includes('localhost') ? false : { rejectUnauthorized: true } });
    await pool.query('CREATE TABLE IF NOT EXISTS neo_state (id text PRIMARY KEY, data jsonb NOT NULL, updated timestamptz NOT NULL DEFAULT now())');
    const r = await pool.query('SELECT data FROM neo_state WHERE id = $1', ['main']);
    if (r.rows[0]) db = r.rows[0].data;
    console.log('Datenbank verbunden, ' + Object.keys(db.heroes || {}).length + ' Helden geladen');
  } catch (e) {
    // lieber abbrechen als mit leeren Daten weiterzumachen und gespeicherte Helden zu überschreiben
    console.error('Datenbank nicht erreichbar:', e.message); process.exit(1);
  }
} else {
  try { db = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { /* neuer Start */ }
  console.log('Kein DATABASE_URL gesetzt: Spielstände liegen in ' + FILE);
}
db.day = db.day || { d: '', n: 0 }; db.heroes = db.heroes || {}; db.wallets = db.wallets || {};
if (!db.tutMig) { for (const h of Object.values(db.heroes)) h.tut = 1; db.tutMig = 1; }   // bestehende Helden kennen die Steuerung schon (19.12.2026)
const MAX_HEROES = 6;
// Umstellung: früher ein Held pro Wallet (db.acc) – jetzt bis zu 6 Helden pro Wallet
for (const [addr, a] of Object.entries(db.acc || {})) {
  if (!a.name) continue;
  if (a.v !== 3) { a.gold = 0; delete a.paid; a.v = 3; a.hist = []; }
  const id = crypto.randomBytes(6).toString('hex'); a.owner = addr; a.cls = a.cls || 'krieger'; a.sex = a.sex || 'm';
  db.heroes[id] = a; (db.wallets[addr] = db.wallets[addr] || { list: [], active: null }).list.push(id);
}
delete db.acc;
const cur = addr => { const w = db.wallets[addr]; return w && w.active ? db.heroes[w.active] : null; };   // aktiver Held einer Wallet
let dirty = false, saving = null;
function save() {
  if (!dirty) return saving;
  if (pool) {
    if (saving) return saving;                     // läuft schon, nächster Durchgang speichert den Rest
    dirty = false;
    const snap = JSON.stringify(db);
    saving = pool.query('INSERT INTO neo_state (id, data, updated) VALUES ($1, $2, now()) ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated = now()', ['main', snap])
      .catch(e => { dirty = true; console.error('Speichern fehlgeschlagen:', e.message); })
      .finally(() => { saving = null; });
    return saving;
  }
  dirty = false;
  try { fs.writeFileSync(FILE + '.tmp', JSON.stringify(db)); fs.renameSync(FILE + '.tmp', FILE); }
  catch (e) { dirty = true; console.error('Speichern fehlgeschlagen:', e.message); }
}
setInterval(save, 5000);
for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, async () => { try { await saving; dirty = true; await save(); } catch { } process.exit(0); });

// ---------------- Engine ----------------
const engine = new S.Engine({
  accounts: () => Object.values(db.heroes),
  log: e => console.error(e),
  earnCap: p => p.acc.guest ? Infinity : EARN_CAP,
  noTradeGold: true,
  charge: (p, req) => startCharge(p, req).then(ok => { if (!ok) engine.refund(p.acc, req); }),   // Brief: reservierte Gegenstände zurück, wenn keine Zahlung zustande kommt
  onEvent: (k, p) => {
    if (!p || !p.acc || p.acc.guest) return;
    dirty = true;
    if (k === 'shop') payLoot(p.id);            // Beute wird ausgezahlt, sobald NEORINTH gebraucht wird
  },
});

// ---------------- Keplr-Login (ADR-36) ----------------
let cos = null;
async function cosmjs() {
  if (!cos) {
    const [amino, crypt, enc] = await Promise.all([import('@cosmjs/amino'), import('@cosmjs/crypto'), import('@cosmjs/encoding')]);
    cos = { ...amino, ...crypt, ...enc };
  }
  return cos;
}
async function verifyADR36(address, message, pubKeyB64, sigB64) {
  const c = await cosmjs(), pub = c.fromBase64(pubKeyB64);
  if (c.toBech32(PREFIX, c.rawSecp256k1PubkeyToRawAddress(pub)) !== address) return false;
  const doc = { chain_id: '', account_number: '0', sequence: '0', fee: { gas: '0', amount: [] },
    msgs: [{ type: 'sign/MsgSignData', value: { signer: address, data: c.toBase64(c.toUtf8(message)) } }], memo: '' };
  return c.Secp256k1.verifySignature(c.Secp256k1Signature.fromFixedLength(c.fromBase64(sigB64)), c.sha256(c.serializeSignDoc(doc)), pub);
}
const nonces = new Map(), sessions = new Map();
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of nonces) if (v < now) nonces.delete(k);
  for (const [k, v] of sessions) if (v.exp < now) sessions.delete(k);
}, 60000);
function newSession(addr) {
  const token = crypto.randomBytes(24).toString('hex');
  sessions.set(token, { addr, exp: Date.now() + 12 * 3600e3 });
  if (!db.wallets[addr]) { db.wallets[addr] = { list: [], active: null }; dirty = true; }
  return { token };
}

// ---------------- Auszahlungen (eine Warteschlange, damit die Sequenz stimmt) ----------------
let signer = null;
const jget = async u => { const r = await fetch(u); if (!r.ok) throw new Error(`REST ${r.status} bei ${u.replace(REST, '')}`); return r.json(); };
async function pay(to, amount, initOnly) {
  if (!E.MNEMONIC) throw new Error('Keine Spiel-Wallet konfiguriert');
  if (!signer) {
    const { DirectSecp256k1HdWallet } = await import('@cosmjs/proto-signing');
    const { SigningStargateClient } = await import('@cosmjs/stargate');
    const { TxRaw } = await import('cosmjs-types/cosmos/tx/v1beta1/tx.js');
    const w = await DirectSecp256k1HdWallet.fromMnemonic(E.MNEMONIC, { prefix: PREFIX });
    signer = { from: (await w.getAccounts())[0].address, client: await SigningStargateClient.offline(w), TxRaw };
  }
  if (initOnly) return null;
  const { from, client, TxRaw } = signer;
  if (to === from) throw new Error('Du spielst mit der Belohnungs-Wallet selbst.');
  const acc = (await jget(`${REST}/cosmos/auth/v1beta1/accounts/${from}`)).account;
  const base = acc.base_account || acc;
  const msg = { typeUrl: '/cosmos.bank.v1beta1.MsgSend', value: { fromAddress: from, toAddress: to, amount: [{ denom: DENOM, amount }] } };
  // Kontonummer kann größer als 2^53 sein, darum BigInt
  const raw = await client.sign(from, [msg], FEE, '', { accountNumber: BigInt(base.account_number), sequence: +base.sequence, chainId: CHAIN_ID });
  return broadcast(TxRaw.encode(raw).finish());
}
async function broadcast(bytes) {
  const res = await fetch(`${REST}/cosmos/tx/v1beta1/txs`, { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ tx_bytes: Buffer.from(bytes).toString('base64'), mode: 'BROADCAST_MODE_SYNC' }) });
  const b = (await res.json()).tx_response;
  if (!b || b.code) throw new Error((b && b.raw_log) || 'Broadcast fehlgeschlagen');
  let ok = false;
  for (let i = 0; i < 40 && !ok; i++) {
    await new Promise(r => setTimeout(r, 1500));
    const r = await fetch(`${REST}/cosmos/tx/v1beta1/txs/${b.txhash}`);
    if (r.ok) { const t = (await r.json()).tx_response; if (t.code) throw new Error(t.raw_log); ok = true; }
  }
  return { hash: b.txhash, ok };
}
const fmtC = n => (n / 1000).toFixed(3).replace('.', ',') + ' ' + TOKEN;
async function gameAddress() {
  if (!E.MNEMONIC) return null;
  if (!signer) { try { await pay(null, null, true); } catch (e) { console.error('Spiel-Wallet:', e.message); return null; } }
  return signer.from;
}
let queue = Promise.resolve();
const today = () => new Date().toISOString().slice(0, 10);
function hist(acc, h) { acc.hist = acc.hist || []; acc.hist.push({ ...h, ts: Date.now() }); if (acc.hist.length > 20) acc.hist.shift(); }

// ---- Kontostand direkt von der Chain ----
async function chainBal(addr) {
  const j = await jget(`${REST}/cosmos/bank/v1beta1/balances/${addr}/by_denom?denom=${encodeURIComponent(DENOM)}`);
  return BigInt((j.balance && j.balance.amount) || '0');
}
async function pushBal(addr) {
  try { const b = await chainBal(addr); const p = engine.P.get(addr); if (p) engine.tx(p, { t: 'bal', amount: b.toString() }); return b; }
  catch (e) { console.error('Kontostand', addr, e.message); return null; }
}
setInterval(() => { for (const id of byId.keys()) if (!id.startsWith('g:')) pushBal(id); }, 60000);

// ---- Beute: wird gesammelt und gebündelt in Elmsfeld ausgezahlt ----
const lootBusy = new Map();
function payLoot(addr, acc = cur(addr)) {
  if (lootBusy.has(addr)) return lootBusy.get(addr);
  if (!acc || acc.guest || !E.MNEMONIC || acc.gold < LOOT_MIN) return Promise.resolve();
  const n = acc.gold; acc.gold = 0; dirty = true; save();
  const note = m => { const p = engine.P.get(addr); if (p) { engine.tx(p, { t: 'me', me: engine.me(p) }); if (m) engine.tx(p, m); } };
  note({ t: 'loot', ok: true, sending: true, n, amount: fmtC(n) });
  const job = queue = queue.then(async () => {
    if (db.day.d !== today()) db.day = { d: today(), n: 0 };
    let m;
    if (db.day.n >= MAXD) { acc.gold += n; m = { t: 'loot', ok: false, err: 'Tageslimit des Servers erreicht. Deine Beute bleibt gespeichert.' }; }
    else {
      db.day.n++;
      try { const r = await pay(addr, (BigInt(n) * COIN).toString()); hist(acc, { k: 'loot', n, tx: r.hash }); m = { t: 'loot', ok: true, n, amount: fmtC(n), tx: r.hash, pending: !r.ok }; }
      catch (e) { db.day.n--; acc.gold += n; m = { t: 'loot', ok: false, err: String(e.message || e).slice(0, 160) }; console.error('Beute', addr, e.message); }
    }
    lootBusy.delete(addr); dirty = true; save(); note(m);
    if (m.ok) await pushBal(addr);
  });
  lootBusy.set(addr, job);
  return job;
}

// ---- Kaufen: Spieler unterschreibt eine Überweisung an die Spiel-Wallet in Keplr ----
const pendingSign = new Map();
function dropSign(addr) {   // offene Zahlung verwerfen; bei Briefen die reservierten Gegenstände zurückgeben
  const ps = pendingSign.get(addr); if (!ps) return;
  pendingSign.delete(addr); if (ps.req.kind === 'mail') engine.refund(db.heroes[ps.hero], ps.req);
}
setInterval(() => { const now = Date.now(); for (const [a, ps] of pendingSign) if (ps.exp < now) dropSign(a); }, 30000);
setInterval(() => engine.catTick(), 620);   // Katze in Elmsfeld
setInterval(() => engine.postSweep(), 3600e3); setTimeout(() => engine.postSweep(), 10e3);   // Briefe nach 30 Tagen zurück
async function startCharge(p, req) {
  const addr = p.id, toast = text => engine.tx(p, { t: 'toast', text });
  if (!E.MNEMONIC) return toast('Die Spiel-Wallet ist noch nicht eingerichtet.');
  const ps = pendingSign.get(addr);
  if (ps && ps.exp > Date.now()) return toast('Ein Kauf wartet noch auf Bestätigung.');
  if (ps) dropSign(addr);
  try {
    const game = await gameAddress(); if (!game) throw new Error('Spiel-Wallet nicht erreichbar');
    const price = BigInt(req.price) * COIN, total = price + BUY_FEE;
    await payLoot(addr);                          // offene Beute zuerst auszahlen, damit sie im Kontostand steckt
    const bal = await chainBal(addr);
    engine.tx(p, { t: 'bal', amount: bal.toString() });
    if (bal < total) return toast('Nicht genug ' + TOKEN + ' in deiner Wallet.');
    const a = (await jget(`${REST}/cosmos/auth/v1beta1/accounts/${addr}`)).account, base = a.base_account || a;
    const id = crypto.randomBytes(6).toString('hex');
    const doc = { chain_id: CHAIN_ID, account_number: String(base.account_number), sequence: String(base.sequence || '0'),
      fee: { amount: [{ denom: DENOM, amount: BUY_FEE.toString() }], gas: String(BUY_GAS) },
      msgs: [{ type: 'cosmos-sdk/MsgSend', value: { from_address: addr, to_address: game, amount: [{ denom: DENOM, amount: price.toString() }] } }],
      memo: 'Neorinth: ' + req.label };
    pendingSign.set(addr, { id, req, doc, hero: db.wallets[addr].active, exp: Date.now() + 180e3 });
    engine.tx(p, { t: 'sign', id, doc, label: req.label, price: price.toString(), fee: BUY_FEE.toString(), total: total.toString() });
    return true;
  } catch (e) { toast('Kauf nicht möglich: ' + String(e.message || e).slice(0, 120)); }
}
const canon = v => Array.isArray(v) ? '[' + v.map(canon).join(',') + ']' : v && typeof v === 'object' ? '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}' : JSON.stringify(v);
let ab = null;
async function aminoKit() {
  if (!ab) {
    const [ps, sg, am, en, sm, tx] = await Promise.all([import('@cosmjs/proto-signing'), import('@cosmjs/stargate'), import('@cosmjs/amino'),
      import('@cosmjs/encoding'), import('cosmjs-types/cosmos/tx/signing/v1beta1/signing.js'), import('cosmjs-types/cosmos/tx/v1beta1/tx.js')]);
    ab = { ps, am, en, SignMode: sm.SignMode, TxRaw: tx.TxRaw, registry: new ps.Registry(sg.defaultRegistryTypes), amino: new sg.AminoTypes(sg.createBankAminoConverters()) };
  }
  return ab;
}
async function buildAminoTx(s, sig) {
  const k = await aminoKit();
  const body = k.registry.encode({ typeUrl: '/cosmos.tx.v1beta1.TxBody', value: { messages: s.msgs.map(x => k.amino.fromAmino(x)), memo: s.memo } });
  const pk = k.ps.encodePubkey(k.am.encodeSecp256k1Pubkey(k.en.fromBase64(sig.pub_key.value)));
  const auth = k.ps.makeAuthInfoBytes([{ pubkey: pk, sequence: BigInt(s.sequence) }], s.fee.amount, Number(s.fee.gas), s.fee.granter, s.fee.payer, k.SignMode.SIGN_MODE_LEGACY_AMINO_JSON);
  return k.TxRaw.encode(k.TxRaw.fromPartial({ bodyBytes: body, authInfoBytes: auth, signatures: [k.en.fromBase64(sig.signature)] })).finish();
}
async function finishSign(c, m) {
  const addr = c.id, ps = pendingSign.get(addr);
  if (!ps || ps.id !== m.id) return;
  pendingSign.delete(addr);
  const back = () => { if (ps.req.kind === 'mail') engine.refund(db.heroes[ps.hero], ps.req); };
  if (m.cancel) { back(); return c.send({ t: 'buy_res', ok: false, err: ps.req.kind === 'mail' ? 'Brief nicht verschickt.' : 'Kauf abgebrochen.' }); }
  let sent = false;
  const s = m.signed, sig = m.sig, d = ps.doc;
  try {
    // Keplr liefert die Felder sortiert zurück – deshalb unabhängig von der Reihenfolge vergleichen
    const bad = !s || !sig || !sig.pub_key ? 'Signatur fehlt'
      : canon(s.msgs) !== canon(d.msgs) ? 'msgs' : String(s.chain_id) !== d.chain_id ? 'chain_id'
      : String(s.account_number) !== d.account_number ? 'account_number' : String(s.sequence) !== d.sequence ? 'sequence'
      : (s.memo || '') !== d.memo ? 'memo' : null;
    if (bad) { console.error('Kauf: Abweichung bei', bad, JSON.stringify({ erwartet: bad === 'msgs' ? d.msgs : d[bad], erhalten: s && (bad === 'msgs' ? s.msgs : s[bad]) }).slice(0, 600)); throw new Error('Die unterschriebenen Daten passen nicht zum Kauf (' + bad + ').'); }
    c.send({ t: 'toast', text: 'Zahlung wird bestätigt …' });
    const r = await broadcast(await buildAminoTx(s, sig)); sent = true;
    if (!r.ok && ps.req.kind === 'mail') { engine.mailDone(db.heroes[ps.hero], ps.req); dirty = true; throw new Error('Brief verschickt, die Zahlung ist aber noch nicht bestätigt (Tx ' + r.hash.slice(0, 10) + '…).'); }
    if (!r.ok) throw new Error('Die Zahlung ist noch nicht bestätigt (Tx ' + r.hash.slice(0, 10) + '…). Prüfe später deine Wallet.');
    const fee = (s.fee.amount || []).filter(x => x.denom === DENOM).reduce((t, x) => t + BigInt(x.amount), 0n);
    const hero = db.heroes[ps.hero];
    if (hero) hist(hero, { k: 'buy', label: ps.req.label, total: (BigInt(d.msgs[0].value.amount[0].amount) + fee).toString(), tx: r.hash });
    const p = engine.P.get(addr);
    if (p && p.acc === hero) engine.grant(p, ps.req);
    else if (hero && ps.req.kind === 'mail') engine.mailDone(hero, ps.req);
    else if (hero && ps.req.kind === 'buy') hero.inv[ps.req.i] = (hero.inv[ps.req.i] || 0) + 1;
    else if (hero && ps.req.kind === 'inn') hero.inn = { at: ps.req.at || 'hirsch', slept: 0 };   // bezahlte Nacht bleibt am Helden, auch wenn er inzwischen offline ist
    dirty = true; save();
    c.send({ t: 'buy_res', ok: true, label: ps.req.label, tx: r.hash });
  } catch (e) { if (!sent) back(); c.send({ t: 'buy_res', ok: false, err: String(e.message || e).slice(0, 160) }); console.error('Kauf', addr, e.message); }
  pushBal(addr);
}
async function walletInfo(c) {
  const acc = cur(c.id);
  if (!acc || acc.guest) return c.send({ t: 'wallet', guest: true });
  const bal = await pushBal(c.id);
  c.send({ t: 'wallet', bal: bal === null ? null : bal.toString(), loot: acc.gold, earnLeft: Math.max(0, EARN_CAP - ((acc.earn && acc.earn.d === today()) ? acc.earn.n : 0)),
    hist: (acc.hist || []).slice().reverse(), ready: !!E.MNEMONIC, game: await gameAddress() });
}

// ---------------- Admin / Gamemaster ----------------
// Rechte hängen an der Keplr-Adresse. BESITZER (Umgebungsvariable, kommagetrennt; alter Name ADMINS gilt weiter) = Besitzer, im Spiel nicht änderbar.
// db.roles: { adresse: 'admin' | 'gm' }, db.bans: { adresse: { by, at, why } }, db.audit: letzte 300 Aktionen.
db.roles = db.roles || {}; db.bans = db.bans || {}; db.audit = db.audit || [];
const OWNERS = [...new Set(((E.BESITZER || '') + ',' + (E.ADMINS || '')).split(',').map(x => x.trim()).filter(Boolean))];
const LV = { owner: 3, admin: 2, gm: 1 };
const roleOf = addr => !addr || addr.startsWith('g:') ? null : OWNERS.includes(addr) ? 'owner' : db.roles[addr] || null;
const lvOf = addr => LV[roleOf(addr)] || 0;
const ROLE_NAME = { owner: 'Besitzer', admin: 'Admin', gm: 'Gamemaster' };
const heroNames = addr => ((db.wallets[addr] && db.wallets[addr].list) || []).map(id => db.heroes[id] && db.heroes[id].name).filter(Boolean);
function addrOf(x) {   // Adresse aus Adresse oder Heldenname
  x = String(x || '').trim(); if (/^cosmos1[0-9a-z]{20,90}$/.test(x) || db.wallets[x] || db.roles[x] || db.bans[x]) return x;
  const low = x.toLowerCase();
  for (const [a, w] of Object.entries(db.wallets)) if ((w.list || []).some(id => db.heroes[id] && db.heroes[id].name.toLowerCase() === low)) return a;
  return null;
}
const findP = name => { const low = String(name || '').trim().toLowerCase(); for (const q of engine.P.values()) if (q.in && q.acc.name.toLowerCase() === low) return q; return null; };
// Heldennamen dürfen Leerzeichen haben: längsten passenden Anfang als Ziel nehmen, Rest = weitere Angaben
function splitT(a, find) { const w = a.split(/\s+/).filter(Boolean); for (let k = w.length; k > 0; k--) { const t = find(w.slice(0, k).join(' ')); if (t) return [t, w.slice(k)]; } return [null, w.slice(1)]; }
function audit(by, cmd, args, res) { db.audit.push({ at: Date.now(), by, byName: heroNames(by)[0] || by.slice(0, 14), cmd, args: String(args || '').slice(0, 120), ok: !!res.ok }); if (db.audit.length > 300) db.audit.splice(0, db.audit.length - 300); dirty = true; }
function sendRole(c) { if (c && c.id) c.send({ t: 'role', role: roleOf(c.id), name: ROLE_NAME[roleOf(c.id)] || '' }); }
function notifyRole(addr) { const c = byId.get(addr), p = engine.P.get(addr); if (p) p.staff = !!lvOf(addr); if (c) sendRole(c); }
const GM_HELP = {
  gm: ['/wer – Spieler online', '/hin Name – zu Spieler reisen', '/her Name – Spieler herholen', '/gehe karte x y – zu Ort reisen', '/heilen [Name]',
    '/stumm Name Minuten', '/laut Name', '/kick Name', '/ansage Text'],
  admin: ['/geben Name Gegenstand [Anzahl]', '/sperren Name|Adresse [Grund]', '/entsperren Adresse', '/rolle Name|Adresse gm|admin|keine'],
};
function gmExec(actor, cmd, args) {   // actor = Adresse; Ergebnis { ok, text }
  const lv = lvOf(actor), me = byId.get(actor) && engine.P.get(actor), a = String(args || '').trim(), parts = a.split(/\s+/).filter(Boolean);
  const need = n => lv >= n;
  const outrank = addr => lv === 3 || lvOf(addr) < lv;
  if (!need(1)) return { ok: false, text: 'Keine Berechtigung.' };
  switch (cmd) {
    case 'hilfe': return { ok: true, text: 'Befehle: ' + GM_HELP.gm.concat(need(2) ? GM_HELP.admin : []).join(' · ') };
    case 'wer': { const L = [...engine.P.values()].filter(q => q.in).map(q => q.acc.name + ' (Lv ' + q.acc.lv + ', ' + S.mapName(q.map) + ')'); return { ok: true, text: L.length + ' online: ' + L.join(', ') }; }
    case 'hin': { const q = findP(a); if (!me || !q) return { ok: false, text: 'Spieler nicht gefunden.' };
      if (engine.busy(me)) return { ok: false, text: 'Du bist gerade beschäftigt.' };
      engine.changeMap(me, { m: q.map, x: q.x, y: q.y, d: 'd' }); return { ok: true, text: 'Du bist bei ' + q.acc.name + '.' }; }
    case 'her': { const q = findP(a); if (!me || !q) return { ok: false, text: 'Spieler nicht gefunden.' };
      if (engine.busy(q)) return { ok: false, text: q.acc.name + ' ist gerade beschäftigt.' };
      if (S.isHome(me.map)) q.gmVisit = me.map;   // darf im Zimmer bleiben, auch ohne Einladung
      engine.changeMap(q, { m: me.map, x: me.x, y: me.y, d: 'd' }); engine.tx(q, { t: 'toast', text: 'Ein Gamemaster hat dich zu sich geholt.' }); return { ok: true, text: q.acc.name + ' ist bei dir.' }; }
    case 'gehe': { const [m, x, y] = parts; if (!me || !m || !S.MAPS[m]) return { ok: false, text: 'Unbekannte Karte. Karten: ' + ['town', 'over', 'hain', 'dun', 'inn', 'inn2', 'shop', 'smith', 'house'].join(', ') + ', Zimmer: room#hirsch#Heldenname' };
      const R = S.MAPS[m].rows; let tx = +x, ty = +y;
      if (!(tx >= 0 && ty >= 0 && R[ty] && S.walk(m, tx, ty, me.acc.flags))) {   // nächstes begehbares Feld
        const cx = isFinite(tx) ? tx : R[0].length >> 1, cy = isFinite(ty) ? ty : R.length >> 1; let best = 1e9;
        for (let yy = 0; yy < R.length; yy++) for (let xx = 0; xx < R[0].length; xx++) { const d = (xx - cx) ** 2 + (yy - cy) ** 2; if (d < best && S.walk(m, xx, yy, me.acc.flags)) { best = d; tx = xx; ty = yy; } } }
      if (engine.busy(me)) return { ok: false, text: 'Du bist gerade beschäftigt.' };
      engine.changeMap(me, { m, x: tx, y: ty, d: 'd' }); return { ok: true, text: 'Gereist nach ' + S.mapName(m) + ' (' + tx + ', ' + ty + ').' }; }
    case 'heilen': { const q = a ? findP(a) : me; if (!q) return { ok: false, text: 'Spieler nicht gefunden.' };
      const st = S.stats(q.acc); q.acc.hp = st.mhp; q.acc.mp = st.mmp; engine.tx(q, { t: 'me', me: engine.me(q) }); engine.dirty(q); return { ok: true, text: q.acc.name + ' ist geheilt.' }; }
    case 'stumm': { const [q, r] = splitT(a, findP); const min = Math.max(1, Math.min(10080, +r[0] || 10)); if (!q) return { ok: false, text: 'Spieler nicht gefunden.' };
      if (!outrank(q.id)) return { ok: false, text: 'Das darfst du bei dieser Person nicht.' };
      q.acc.mute = Date.now() + min * 60e3; engine.dirty(q); engine.tx(q, { t: 'toast', text: 'Du wurdest für ' + min + ' Minuten stummgeschaltet.' }); return { ok: true, text: q.acc.name + ' ist ' + min + ' Minuten stumm.' }; }
    case 'laut': { const q = findP(a); if (!q) return { ok: false, text: 'Spieler nicht gefunden.' }; q.acc.mute = 0; engine.dirty(q); engine.tx(q, { t: 'toast', text: 'Du darfst wieder schreiben.' }); return { ok: true, text: q.acc.name + ' darf wieder schreiben.' }; }
    case 'kick': { const q = findP(a); if (!q) return { ok: false, text: 'Spieler nicht gefunden.' }; if (!outrank(q.id)) return { ok: false, text: 'Das darfst du bei dieser Person nicht.' };
      const c = byId.get(q.id); if (c) { c.send({ t: 'kicked', text: 'Du wurdest von einem Gamemaster vom Server getrennt.' }); c.close(); } return { ok: true, text: q.acc.name + ' wurde getrennt.' }; }
    case 'ansage': { if (!a) return { ok: false, text: 'Text fehlt.' }; engine.ball({ t: 'announce', text: a.slice(0, 200), by: ROLE_NAME[roleOf(actor)] }); return { ok: true, text: 'Ansage gesendet.' }; }
    case 'geben': { if (!need(2)) return { ok: false, text: 'Nur für Admins.' }; const [q, r] = splitT(a, findP); const it = r[0], n = Math.max(1, Math.min(99, +r[1] || 1));
      if (!q) return { ok: false, text: 'Spieler nicht gefunden.' }; if (!S.ITEMS[it]) return { ok: false, text: 'Unbekannter Gegenstand. Gegenstände: ' + Object.keys(S.ITEMS).join(', ') };
      q.acc.inv[it] = (q.acc.inv[it] || 0) + n; engine.tx(q, { t: 'me', me: engine.me(q) }); engine.tx(q, { t: 'toast', text: 'Du hast ' + n + '× ' + S.ITEMS[it].n + ' erhalten.' }); engine.dirty(q);
      return { ok: true, text: q.acc.name + ' erhält ' + n + '× ' + S.ITEMS[it].n + '.' }; }
    case 'sperren': { if (!need(2)) return { ok: false, text: 'Nur für Admins.' }; const [ad, r] = splitT(a, addrOf); if (!ad) return { ok: false, text: 'Adresse oder Held nicht gefunden.' };
      if (ad === actor || !outrank(ad) || OWNERS.includes(ad)) return { ok: false, text: 'Das darfst du bei dieser Person nicht.' };
      db.bans[ad] = { by: actor, at: Date.now(), why: r.join(' ').slice(0, 120) }; dirty = true;
      const c = byId.get(ad); if (c) { c.send({ t: 'fatal', text: 'Diese Wallet wurde gesperrt.' }); c.close(); }
      return { ok: true, text: 'Gesperrt: ' + (heroNames(ad).join(', ') || ad) }; }
    case 'entsperren': { if (!need(2)) return { ok: false, text: 'Nur für Admins.' }; const ad = addrOf(a); if (!ad || !db.bans[ad]) return { ok: false, text: 'Keine Sperre gefunden.' };
      delete db.bans[ad]; dirty = true; return { ok: true, text: 'Entsperrt: ' + (heroNames(ad).join(', ') || ad) }; }
    case 'rolle': { if (!need(2)) return { ok: false, text: 'Nur für Admins.' }; const [ad, rr] = splitT(a, addrOf), r = ({ gm: 'gm', admin: 'admin', keine: null, none: null })[rr[0]];
      if (!ad) return { ok: false, text: 'Adresse oder Held nicht gefunden.' }; if (r === undefined) return { ok: false, text: 'Rolle: gm, admin oder keine.' };
      if (OWNERS.includes(ad)) return { ok: false, text: 'Besitzer-Rechte werden nur in den Server-Einstellungen geändert.' };
      if ((r === 'admin' || db.roles[ad] === 'admin') && lv < 3) return { ok: false, text: 'Admins ernennen oder entfernen kann nur der Besitzer.' };
      if (ad === actor) return { ok: false, text: 'Die eigene Rolle kannst du nicht ändern.' };
      if (r) db.roles[ad] = r; else delete db.roles[ad]; dirty = true; notifyRole(ad);
      return { ok: true, text: (heroNames(ad).join(', ') || ad) + ': ' + (r ? ROLE_NAME[r] : 'keine Rolle') }; }
  }
  return { ok: false, text: 'Unbekannter Befehl. /hilfe zeigt alle Befehle.' };
}
// ---------------- Tickets (Hilfe-Anfragen an Gamemaster/Admins) ----------------
// db.tickets: [{ id, addr, hero, cat, subj, st: 'open'|'work'|'done', by, at, upd, where, msgs: [{ s: 0|1, n, t, at }], uP, uS }]
// uP = ungelesen für den Spieler (Antwort vom Team), uS = ungelesen fürs Team. Erledigte werden nach 30 Tagen gelöscht.
db.tickets = db.tickets || []; db.tkSeq = db.tkSeq || 0;
// einmalig (19.12.2026): Test-Tickets des Besitzers aus der Einführung entfernen
if (!db.tkPurge1) { const n = db.tickets.length; db.tickets = []; db.tkSeq = 0; db.tkPurge1 = 1; dirty = true; console.log('Test-Tickets entfernt: ' + n); }
const TK_CAT = { bug: 'Fehler im Spiel', pay: 'Wallet / Zahlung', player: 'Spieler melden', acct: 'Konto / Held', ask: 'Frage', other: 'Sonstiges' };
const TK_ST = { open: 'offen', work: 'in Bearbeitung', done: 'erledigt' };
const tkClean = (t, n) => String(t || '').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').trim().slice(0, n);
const tkLast = new Map();
const heroOf = addr => { const w = db.wallets[addr], h = w && w.active && db.heroes[w.active]; return h ? h.name : (heroNames(addr)[0] || addr.slice(0, 12) + '…'); };
function tkView(t, staff) {
  const o = { id: t.id, cat: TK_CAT[t.cat] || t.cat, subj: t.subj, st: t.st, stn: TK_ST[t.st], at: t.at, upd: t.upd, u: staff ? t.uS : t.uP,
    msgs: t.msgs.map(m => ({ s: m.s, n: staff || !m.s ? m.n : 'Team' + (m.r ? ' (' + m.r + ')' : ''), t: m.t, at: m.at })) };
  if (staff) Object.assign(o, { hero: t.hero, addr: t.addr, where: t.where, by: t.by ? heroOf(t.by) : '', online: !!byId.get(t.addr) });
  return o;
}
const tkHead = (t, staff) => { const v = tkView(t, staff); delete v.msgs; v.n = t.msgs.length; return v; };
function tkStaffNotify(text, except) { for (const [addr, c] of byId) if (lvOf(addr) && addr !== except) { c.send({ t: 'toast', text }); c.send({ t: 'tkcount', open: tkOpenCount() }); } }
const tkOpenCount = () => db.tickets.filter(t => t.st !== 'done').length;
function tkPlayerPush(t) { const c = byId.get(t.addr); if (c) c.send({ t: 'tkmine', list: db.tickets.filter(x => x.addr === t.addr).map(x => tkHead(x, false)).reverse(), unread: tkUnread(t.addr) }); }
const tkUnread = addr => db.tickets.filter(t => t.addr === addr && t.uP).length;
function tkSweep() { const lim = Date.now() - 30 * 864e5, n = db.tickets.length; db.tickets = db.tickets.filter(t => t.st !== 'done' || t.upd > lim); if (db.tickets.length !== n) dirty = true; }
setInterval(tkSweep, 3600e3);
// Spieler (eigene Tickets) und Team (alle) – dieselbe Funktion für Spiel und Verwaltungsseite
function tkDo(actor, m) {
  const staff = lvOf(actor) > 0, now = Date.now(), find = id => db.tickets.find(t => t.id === +id);
  const isGuest = !actor || actor.startsWith('g:');
  switch (m.a) {
    case 'mine': return { ok: true, list: db.tickets.filter(t => t.addr === actor).map(t => tkHead(t, false)).reverse() };
    case 'new': {
      if (isGuest) return { ok: false, text: 'Tickets gibt es nur mit verbundener Wallet.' };
      const subj = tkClean(m.subj, 60), text = tkClean(m.text, 1000), cat = TK_CAT[m.cat] ? m.cat : 'other';
      if (subj.length < 3 || text.length < 5) return { ok: false, text: 'Bitte Betreff und eine kurze Beschreibung angeben.' };
      if (db.tickets.filter(t => t.addr === actor && t.st !== 'done').length >= 3) return { ok: false, text: 'Du hast schon 3 offene Tickets. Bitte warte auf eine Antwort.' };
      if (now - (tkLast.get(actor) || 0) < 60e3) return { ok: false, text: 'Bitte warte eine Minute bis zum nächsten Ticket.' };
      tkLast.set(actor, now);
      const p = engine.P.get(actor), hero = heroOf(actor);
      const t = { id: ++db.tkSeq, addr: actor, hero, cat, subj, st: 'open', by: null, at: now, upd: now, where: p ? S.mapName(p.map) + ' (' + p.x + ', ' + p.y + ')' : '', msgs: [{ s: 0, n: hero, t: text, at: now }], uP: 0, uS: 1 };
      db.tickets.push(t); if (db.tickets.length > 1000) db.tickets.shift(); dirty = true; save();
      tkStaffNotify('🎫 Neues Ticket #' + t.id + ' von ' + hero + ': ' + subj, actor);
      return { ok: true, text: 'Ticket #' + t.id + ' wurde gesendet. Das Team meldet sich hier.', cur: tkView(t, false) };
    }
    case 'get': { const t = find(m.id); if (!t || (t.addr !== actor && !staff)) return { ok: false, text: 'Ticket nicht gefunden.' };
      const asStaff = staff && (t.addr !== actor || m.staff);
      if (asStaff) { if (t.uS) { t.uS = 0; dirty = true; } } else if (t.uP) { t.uP = 0; dirty = true; tkPlayerPush(t); }
      return { ok: true, cur: tkView(t, asStaff) }; }
    case 'reply': { const t = find(m.id); if (!t || (t.addr !== actor && !staff)) return { ok: false, text: 'Ticket nicht gefunden.' };
      const text = tkClean(m.text, 1000); if (text.length < 1) return { ok: false, text: 'Bitte eine Nachricht eingeben.' };
      if (t.msgs.length >= 100) return { ok: false, text: 'Dieses Ticket ist voll. Bitte ein neues eröffnen.' };
      const asStaff = staff && (t.addr !== actor || m.staff);
      if (asStaff) {
        t.msgs.push({ s: 1, n: heroOf(actor), r: ROLE_NAME[roleOf(actor)], t: text, at: now }); t.uP = 1; t.uS = 0; if (t.st === 'open') t.st = 'work'; if (!t.by) t.by = actor;
        const c = byId.get(t.addr); if (c) c.send({ t: 'toast', text: '🎫 Antwort vom Team zu deinem Ticket #' + t.id + '.' }); tkPlayerPush(t);
      } else {
        if (now - (tkLast.get(actor + ':r') || 0) < 5e3) return { ok: false, text: 'Bitte kurz warten.' }; tkLast.set(actor + ':r', now);
        t.msgs.push({ s: 0, n: t.hero, t: text, at: now }); t.uS = 1; if (t.st === 'done') t.st = 'open';
        tkStaffNotify('🎫 Neue Nachricht in Ticket #' + t.id + ' (' + t.hero + ')', actor);
      }
      t.upd = now; dirty = true; save(); return { ok: true, cur: tkView(t, asStaff) }; }
    case 'close': { const t = find(m.id); if (!t || t.addr !== actor) return { ok: false, text: 'Ticket nicht gefunden.' };
      t.st = 'done'; t.upd = now; t.uS = 0; dirty = true; tkStaffNotify('🎫 Ticket #' + t.id + ' wurde von ' + t.hero + ' geschlossen.', actor); return { ok: true, text: 'Ticket geschlossen.', cur: tkView(t, false) }; }
    // nur Team
    case 'all': if (!staff) break;
      return { ok: true, list: db.tickets.filter(t => m.f === 'all' || t.st !== 'done').map(t => tkHead(t, true)).sort((a, b) => (b.u - a.u) || (a.st === 'done') - (b.st === 'done') || b.upd - a.upd), open: tkOpenCount() };
    case 'status': { if (!staff) break; const t = find(m.id); if (!t || !TK_ST[m.st]) return { ok: false, text: 'Ticket nicht gefunden.' };
      t.st = m.st; t.upd = now; if (m.st === 'work' && !t.by) t.by = actor; if (m.st === 'done') t.uS = 0; dirty = true;
      audit(actor, 'ticket', '#' + t.id + ' ' + TK_ST[m.st], { ok: true });
      const c = byId.get(t.addr); if (c && m.st === 'done') c.send({ t: 'toast', text: '🎫 Dein Ticket #' + t.id + ' wurde als erledigt markiert.' }); tkPlayerPush(t);
      for (const [a2, c2] of byId) if (lvOf(a2)) c2.send({ t: 'tkcount', open: tkOpenCount() });
      return { ok: true, text: 'Ticket #' + t.id + ': ' + TK_ST[m.st], cur: tkView(t, true) }; }
    case 'del': { if (lvOf(actor) < 2) return { ok: false, text: 'Löschen dürfen nur Admins.' }; const i = db.tickets.findIndex(t => t.id === +m.id); if (i < 0) return { ok: false, text: 'Ticket nicht gefunden.' };
      const t = db.tickets[i]; db.tickets.splice(i, 1); dirty = true; save(); audit(actor, 'ticket', '#' + t.id + ' gelöscht', { ok: true }); tkPlayerPush(t);
      for (const [a2, c2] of byId) if (lvOf(a2)) c2.send({ t: 'tkcount', open: tkOpenCount() });
      return { ok: true, text: 'Ticket #' + t.id + ' gelöscht.', deleted: 1 }; }
    case 'take': { if (!staff) break; const t = find(m.id); if (!t) return { ok: false, text: 'Ticket nicht gefunden.' };
      t.by = actor; if (t.st === 'open') t.st = 'work'; t.upd = now; dirty = true; return { ok: true, text: 'Du bearbeitest Ticket #' + t.id + '.', cur: tkView(t, true) }; }
  }
  return { ok: false, text: 'Keine Berechtigung.' };
}

function gmState(actor) {   // Daten für Verwaltung (im Spiel und Admin-Seite)
  const lv = lvOf(actor);
  const online = [...engine.P.values()].filter(q => q.in).map(q => ({ name: q.acc.name, lv: q.acc.lv, map: S.mapName(q.map), guest: !!q.acc.guest, role: roleOf(q.id), muted: q.acc.mute > Date.now() }));
  const out = { me: { addr: actor, role: roleOf(actor), names: heroNames(actor) }, online, tkOpen: tkOpenCount() };
  if (lv >= 2) {
    out.roles = OWNERS.map(a => ({ addr: a, role: 'owner', names: heroNames(a) })).concat(Object.entries(db.roles).filter(([a]) => !OWNERS.includes(a)).map(([a, r]) => ({ addr: a, role: r, names: heroNames(a) })));
    out.bans = Object.entries(db.bans).map(([a, b]) => ({ addr: a, names: heroNames(a), at: b.at, why: b.why }));
    out.audit = db.audit.slice(-80).reverse();
    out.items = Object.entries(S.ITEMS).map(([k, v]) => [k, v.n]);
  }
  return out;
}

// ---------------- HTTP ----------------
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff': 'font/woff', '.txt': 'text/plain; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.css': 'text/css' };
// Versions-Kennungen: Inhalt-Hash je Datei. Mit ?v=… darf der Browser die Datei ein Jahr behalten (immutable),
// index.html bleibt no-cache und bekommt die aktuellen Kennungen eingesetzt. Text wird gzip-komprimiert.
const hash8 = b => crypto.createHash('sha1').update(b).digest('hex').slice(0, 8);
const ASSET = (() => {
  const av = {}, dir = path.join(PUB, 'sprites');
  for (const f of fs.readdirSync(dir)) if (f.endsWith('.webp')) av[f.slice(0, -5)] = hash8(fs.readFileSync(path.join(dir, f)));
  const sj = hash8(fs.readFileSync(path.join(PUB, 'shared.js')));
  const html = fs.readFileSync(path.join(PUB, 'index.html'), 'utf8')
    .replace('<script src="/shared.js"></script>', '<script>window.AV=' + JSON.stringify(av) + '</script><script src="/shared.js?v=' + sj + '"></script>');
  const buf = Buffer.from(html);
  return { html: buf, htmlGz: zlib.gzipSync(buf, { level: 9 }), htmlTag: '"' + hash8(buf) + '"' };
})();
const GZ = new Map();   // gzip-Cache für Textdateien (Pfad+ETag)
function json(res, code, o) { res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(o)); }
function body(req) {
  return new Promise((ok, no) => {
    let s = ''; req.on('data', c => { s += c; if (s.length > 8192) { no(new Error('zu groß')); req.destroy(); } });
    req.on('end', () => { try { ok(JSON.parse(s || '{}')); } catch (e) { no(e); } });
  });
}
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  try {
    if (url.pathname === '/api/config') return json(res, 200, { chainId: CHAIN_ID, rpc: RPC, rest: REST, denom: DENOM, decimals: DECIMALS, token: TOKEN, prefix: PREFIX, coin: COIN.toString(), buyFee: BUY_FEE.toString() });
    if (url.pathname === '/api/nonce') {
      const n = crypto.randomBytes(16).toString('hex'); nonces.set(n, Date.now() + 300e3);
      return json(res, 200, { nonce: n });
    }
    if (url.pathname === '/api/login' && req.method === 'POST') {
      const { address, pubKey, signature, nonce } = await body(req);
      if (typeof address !== 'string' || !(nonces.get(nonce) > Date.now())) return json(res, 401, { error: 'Anmeldung abgelaufen. Bitte noch einmal.' });
      nonces.delete(nonce);
      if (!(await verifyADR36(address, 'Neorinth Login ' + nonce, pubKey, signature))) return json(res, 401, { error: 'Signatur ungültig.' });
      return json(res, 200, newSession(address));
    }
    if (url.pathname.startsWith('/api/admin/')) {
      const tok = String(req.headers.authorization || '').replace(/^Bearer /, ''), ses = sessions.get(tok);
      if (!ses || ses.exp < Date.now()) return json(res, 401, { error: 'Bitte mit Keplr anmelden.' });
      if (!lvOf(ses.addr)) return json(res, 403, { error: 'Diese Wallet hat keine Admin- oder Gamemaster-Rechte.' });
      if (url.pathname === '/api/admin/state') return json(res, 200, gmState(ses.addr));
      if (url.pathname === '/api/admin/tk' && req.method === 'POST') { const m = await body(req); return json(res, 200, tkDo(ses.addr, { ...m, staff: true })); }
      if (url.pathname === '/api/admin/do' && req.method === 'POST') {
        const { cmd, args } = await body(req); const c = String(cmd || '');
        if (['hin', 'her', 'gehe'].includes(c)) return json(res, 400, { error: 'Diese Befehle gehen nur im Spiel.' });
        const r = gmExec(ses.addr, c, args); audit(ses.addr, c, args, r); save(); return json(res, 200, { ...r, state: gmState(ses.addr) });
      }
      return json(res, 404, { error: 'Unbekannt.' });
    }
    if (TEST_LOGIN && url.pathname === '/api/testlogin' && req.method === 'POST') {
      const { address } = await body(req); return json(res, 200, newSession(String(address)));
    }
    let f = url.pathname === '/' ? '/index.html' : url.pathname === '/admin' ? '/admin.html' : url.pathname;
    const gzOk = /\bgzip\b/.test(req.headers['accept-encoding'] || '');
    if (f === '/index.html') {   // mit eingesetzten Versions-Kennungen
      const head = { 'content-type': TYPES['.html'], 'cache-control': 'no-cache', etag: ASSET.htmlTag, vary: 'Accept-Encoding' };
      if (req.headers['if-none-match'] === ASSET.htmlTag) { res.writeHead(304, head); return res.end(); }
      if (gzOk) head['content-encoding'] = 'gzip';
      res.writeHead(200, head); return res.end(gzOk ? ASSET.htmlGz : ASSET.html);
    }
    const fp = path.join(PUB, path.normalize(decodeURIComponent(f)));
    if (!fp.startsWith(PUB + path.sep) || !fs.existsSync(fp) || !fs.statSync(fp).isFile()) { res.writeHead(404); return res.end('Nicht gefunden'); }
    const st = fs.statSync(fp), etag = '"' + st.size.toString(36) + '-' + Math.floor(st.mtimeMs).toString(36) + '"';
    const ext = path.extname(fp), head = { 'content-type': TYPES[ext] || 'application/octet-stream', etag,
      'cache-control': url.searchParams.has('v') ? 'public, max-age=31536000, immutable' : 'no-cache' };
    if (req.headers['if-none-match'] === etag) { res.writeHead(304, head); return res.end(); }   // unverändert: Browser nimmt seine Kopie
    if (gzOk && (ext === '.js' || ext === '.json' || ext === '.css')) {
      const k = fp + etag; let z = GZ.get(k); if (!z) { z = zlib.gzipSync(fs.readFileSync(fp), { level: 9 }); GZ.set(k, z); }
      head['content-encoding'] = 'gzip'; head.vary = 'Accept-Encoding'; res.writeHead(200, head); return res.end(z);
    }
    res.writeHead(200, head);
    fs.createReadStream(fp).pipe(res);
  } catch (e) { json(res, 400, { error: 'Fehlerhafte Anfrage.' }); }
});

// ---------------- WebSocket (RFC 6455, ohne Zusatzpaket) ----------------
const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
function frame(op, payload) {
  const n = payload.length; let h;
  if (n < 126) h = Buffer.from([0x80 | op, n]);
  else if (n < 65536) { h = Buffer.alloc(4); h[0] = 0x80 | op; h[1] = 126; h.writeUInt16BE(n, 2); }
  else { h = Buffer.alloc(10); h[0] = 0x80 | op; h[1] = 127; h.writeBigUInt64BE(BigInt(n), 2); }
  return Buffer.concat([h, payload]);
}
class Conn {
  constructor(sock) {
    this.sock = sock; this.buf = Buffer.alloc(0); this.frag = null; this.open = true; this.id = null;
    this.win = Date.now(); this.cnt = 0; this.alive = true;
    sock.on('data', d => this.data(d));
    sock.on('close', () => this.closed());
    sock.on('error', () => this.closed());
  }
  send(o) { if (this.open) try { this.sock.write(frame(1, Buffer.from(JSON.stringify(o)))); } catch { this.closed(); } }
  close() { if (this.open) { try { this.sock.write(frame(8, Buffer.alloc(0))); } catch { } this.sock.end(); } this.closed(); }
  data(d) {
    this.buf = Buffer.concat([this.buf, d]);
    while (this.buf.length >= 2) {
      const b0 = this.buf[0], b1 = this.buf[1], op = b0 & 15, fin = b0 & 128;
      let len = b1 & 127, off = 2;
      if (!(b1 & 128)) return this.close();
      if (len === 126) { if (this.buf.length < 4) return; len = this.buf.readUInt16BE(2); off = 4; }
      else if (len === 127) { if (this.buf.length < 10) return; const L = this.buf.readBigUInt64BE(2); if (L > 16384n) return this.close(); len = Number(L); off = 10; }
      if (len > 16384) return this.close();
      if (this.buf.length < off + 4 + len) return;
      const mask = this.buf.subarray(off, off + 4), pl = Buffer.from(this.buf.subarray(off + 4, off + 4 + len));
      for (let i = 0; i < pl.length; i++) pl[i] ^= mask[i & 3];
      this.buf = this.buf.subarray(off + 4 + len);
      if (op === 8) return this.close();
      if (op === 9) { try { this.sock.write(frame(10, pl)); } catch { } continue; }
      if (op === 10) { this.alive = true; continue; }
      if (op === 1 || op === 0) {
        this.frag = this.frag ? Buffer.concat([this.frag, pl]) : pl;
        if (this.frag.length > 16384) return this.close();
        if (fin) { const t = this.frag.toString('utf8'); this.frag = null; this.msg(t); }
      }
    }
  }
  msg(t) {
    const now = Date.now();
    if (now - this.win > 1000) { this.win = now; this.cnt = 0; }
    if (++this.cnt > 30) return this.close();
    let m; try { m = JSON.parse(t); } catch { return; }
    if (!m || typeof m !== 'object') return;
    if (this.id && m.t === 'wallet') return walletInfo(this);
    if (this.id && m.t === 'signed') return finishSign(this, m);
    if (this.id && m.t === 'switch') return switchHero(this);
    if (this.id && m.t === 'gm') { const r = gmExec(this.id, String(m.cmd || ''), m.args); if (lvOf(this.id) && m.cmd !== 'hilfe' && m.cmd !== 'wer') audit(this.id, String(m.cmd || ''), m.args, r); return this.send({ t: 'gmres', ...r }); }
    if (this.id && m.t === 'gm_state') return lvOf(this.id) ? this.send({ t: 'gmstate', s: gmState(this.id) }) : null;
    if (this.id && m.t === 'tk') { const r = tkDo(this.id, m); return this.send({ t: 'tkres', a: m.a, ...r }); }
    if (this.id) return engine.handle(this.id, m);
    hello(this, m);
  }
  closed() {
    if (!this.open) return; this.open = false; conns.delete(this);
    if (this.id && byId.get(this.id) === this) { byId.delete(this.id); engine.leave(this.id); dropSign(this.id); payLoot(this.id); save(); }
  }
}
const conns = new Set(), byId = new Map();
const NAME_RE = /^[A-Za-zÄÖÜäöüß0-9 _-]{3,14}$/;
function enter(c, id, acc) {
  const old = byId.get(id);
  if (old && old !== c) { old.send({ t: 'kicked', text: 'Du hast dich an einem anderen Gerät angemeldet.' }); old.id = null; old.close(); engine.leave(id); }
  c.id = id; byId.set(id, c);
  const p = engine.join(id, acc, m => c.send(m));
  if (p) p.staff = !!lvOf(id);
  sendRole(c);
  if (!acc.guest) { const u = tkUnread(id); if (u) setTimeout(() => c.send({ t: 'toast', text: '🎫 Du hast ' + (u > 1 ? u + ' Antworten' : 'eine Antwort') + ' vom Team (Menü → Hilfe-Tickets).' }), 2500);
    if (lvOf(id)) { c.send({ t: 'tkcount', open: tkOpenCount() }); const o = tkOpenCount(); if (o) setTimeout(() => c.send({ t: 'toast', text: '🎫 ' + o + ' offene Tickets.' }), 4000); } }
  if (!acc.guest) pushBal(id);
}
function heroList(addr) {
  return db.wallets[addr].list.map(id => { const h = db.heroes[id]; return { id, name: h.name, cls: h.cls, sex: h.sex, hair: h.hair, lv: h.lv, place: S.mapName(h.pos.m) }; });
}
function sendHeroes(c, extra) { c.send({ t: 'heroes', list: heroList(c.addr), max: MAX_HEROES, ...extra }); }
function switchHero(c) {
  const addr = c.id; if (!addr || addr.startsWith('g:')) return;
  byId.delete(addr); engine.leave(addr); dropSign(addr); payLoot(addr); save();
  c.id = null; sendHeroes(c);
}
function hello(c, m) {
  if (m.t === 'hello' && m.guest) {
    let guests = 0; for (const x of byId.keys()) if (x.startsWith('g:')) guests++;
    if (guests >= 60) { c.send({ t: 'fatal', text: 'Zu viele Gäste online. Verbinde deine Wallet.' }); return c.close(); }
    const id = 'g:' + crypto.randomBytes(6).toString('hex');
    let gn; do gn = 'Gast-' + (1000 + crypto.randomInt(9000)); while (engine.byName(gn));   // Namen sind eindeutig (Zimmer, Post)
    const ga = S.newAcc(gn, true, m.cls, m.sex, m.hair); ga.pos.x = 9 + crypto.randomInt(7);
    return enter(c, id, ga);
  }
  if (m.t === 'hello') {
    const s = sessions.get(m.token);
    if (!s || s.exp < Date.now()) { c.send({ t: 'fatal', text: 'Anmeldung abgelaufen. Bitte neu verbinden.' }); return c.close(); }
    if (db.bans[s.addr]) { c.send({ t: 'fatal', text: 'Diese Wallet wurde gesperrt.' + (db.bans[s.addr].why ? ' Grund: ' + db.bans[s.addr].why : '') }); return c.close(); }
    c.addr = s.addr; db.wallets[c.addr] = db.wallets[c.addr] || { list: [], active: null };
    return sendHeroes(c);
  }
  if (!c.addr) return;
  const w = db.wallets[c.addr];
  if (m.t === 'create') {
    if (w.list.length >= MAX_HEROES) return sendHeroes(c, { err: 'Du hast schon ' + MAX_HEROES + ' Helden. Lösche zuerst einen.' });
    const name = typeof m.name === 'string' ? m.name.trim().replace(/\s+/g, ' ') : '';
    if (!NAME_RE.test(name) || /^gast/i.test(name)) return sendHeroes(c, { err: 'Name: 3 bis 14 Zeichen, Buchstaben, Zahlen, Leerzeichen, _ oder -.' });
    if (!S.CLS[m.cls] || (m.sex !== 'm' && m.sex !== 'w')) return sendHeroes(c, { err: 'Bitte Klasse und Geschlecht wählen.' });
    const low = name.toLowerCase();
    if (Object.values(db.heroes).some(h => h.name.toLowerCase() === low)) return sendHeroes(c, { err: 'Der Name »' + name + '« ist schon vergeben.' });
    const h = S.newAcc(name, false, m.cls, m.sex, m.hair); h.pos.x = 9 + crypto.randomInt(7); h.gold = 0; h.v = 3; h.hist = []; h.owner = c.addr;
    const st = S.stats(h); h.hp = st.mhp; h.mp = st.mmp;
    const id = crypto.randomBytes(6).toString('hex');
    db.heroes[id] = h; w.list.push(id); dirty = true; save();
    return sendHeroes(c, { created: id });
  }
  if (m.t === 'delete') {
    const k = w.list.indexOf(m.id); if (k < 0) return;
    const h = db.heroes[m.id];
    payLoot(c.addr, h);                                  // offene Beute vorher auszahlen
    w.list.splice(k, 1); delete db.heroes[m.id];
    for (const o of Object.values(db.heroes)) for (const f of ['friends', 'freqIn', 'freqOut']) if (Array.isArray(o[f])) o[f] = o[f].filter(n => n !== h.name);   // Name wird frei: aus allen Freundeslisten nehmen
    if (w.active === m.id) w.active = null;
    dirty = true; save();
    return sendHeroes(c, { info: h.name + ' wurde gelöscht.' });
  }
  if (m.t === 'play') {
    if (!w.list.includes(m.id)) return sendHeroes(c);
    w.active = m.id; dirty = true;
    return enter(c, c.addr, db.heroes[m.id]);
  }
}
server.on('upgrade', (req, sock) => {
  const key = req.headers['sec-websocket-key'];
  if (new URL(req.url, 'http://x').pathname !== '/ws' || !key || conns.size > 500) return sock.destroy();
  const acc = crypto.createHash('sha1').update(key + GUID).digest('base64');
  sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + acc + '\r\n\r\n');
  sock.setNoDelay(true);
  conns.add(new Conn(sock));
});
setInterval(() => {
  for (const c of conns) {
    if (!c.alive) { c.close(); continue; }
    c.alive = false; try { c.sock.write(frame(9, Buffer.alloc(0))); } catch { c.closed(); }
  }
}, 25000);

server.listen(PORT, () => console.log('Chroniken von Neorinth läuft auf Port ' + PORT));
