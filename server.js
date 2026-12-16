// Chroniken von Neorinth – Spielserver (ohne Express/ws, nur Node + cosmjs für Login & Auszahlung)
import http from 'http';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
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
const MAXD = +(E.MAX_DAILY || 100);                        // Auszahlungen pro Tag (alle Spieler zusammen)
// Spielwährung: 1 Münze im Spiel = 0,001 NEORINTH
const COIN = 10n ** BigInt(DECIMALS - 3);
const MIN_W = +(E.MIN_WITHDRAW || 100);                    // 0,1 NEORINTH
const MAX_W_DAY = +(E.MAX_WITHDRAW_DAY || 2000);           // 2 NEORINTH pro Wallet und Tag
const EARN_CAP = +(E.EARN_CAP_DAY || 1000);                // 1 NEORINTH Monster-Beute pro Wallet und Tag
const DEP_IGNORE = new Set((E.DEPOSIT_IGNORE || '').split(',').map(s => s.trim()).filter(Boolean));
// Echtes Geld nur mit dauerhaftem Speicher – sonst wären Guthaben nach einem Neustart weg
const ECON = !!E.MNEMONIC && (!!E.DATA_FILE || E.ECONOMY_TEST === '1');
const FILE = E.DATA_FILE || path.join(DIR, 'data.json');
const TEST_LOGIN = E.INSECURE_TEST_LOGIN === '1' && !E.RENDER;     // nur für lokale Tests, auf Render immer aus
if (TEST_LOGIN) console.warn('!!! INSECURE_TEST_LOGIN aktiv – nur lokal verwenden !!!');

// ---------------- Speicher ----------------
let db = { acc: {}, day: { d: '', n: 0 } };
try { db = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { /* neuer Start */ }
db.acc = db.acc || {}; db.day = db.day || { d: '', n: 0 }; db.pend = db.pend || {}; db.seen = db.seen || [];
for (const a of Object.values(db.acc)) if (!a.v2) { a.gold = 0; delete a.paid; a.v2 = 1; a.hist = []; }   // Umstellung auf NEORINTH-Guthaben
let dirty = false;
function save() {
  if (!dirty) return; dirty = false;
  try { fs.writeFileSync(FILE + '.tmp', JSON.stringify(db)); fs.renameSync(FILE + '.tmp', FILE); }
  catch (e) { dirty = true; console.error('Speichern fehlgeschlagen:', e.message); }
}
setInterval(save, 5000);
for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => { save(); process.exit(0); });

// ---------------- Engine ----------------
const engine = new S.Engine({
  accounts: () => Object.values(db.acc),
  log: e => console.error(e),
  earnCap: p => p.acc.guest ? Infinity : EARN_CAP,
  onEvent: (k, p) => { if (p && !p.acc.guest) dirty = true; },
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
  if (!db.acc[addr]) {
    const a = db.acc[addr] = S.newAcc(null, false); a.pos.x = 9 + crypto.randomInt(7); a.gold = 0; a.v2 = 1; a.hist = []; dirty = true;
    if (db.pend[addr]) { credit(addr, BigInt(db.pend[addr]), null); delete db.pend[addr]; }
  }
  return { token, needName: !db.acc[addr].name };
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
  const res = await fetch(`${REST}/cosmos/tx/v1beta1/txs`, { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ tx_bytes: Buffer.from(TxRaw.encode(raw).finish()).toString('base64'), mode: 'BROADCAST_MODE_SYNC' }) });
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
function wDay(acc) { if (!acc.wd || acc.wd.d !== today()) acc.wd = { d: today(), n: 0 }; return acc.wd; }
function hist(acc, h) { acc.hist = acc.hist || []; acc.hist.push({ ...h, ts: Date.now() }); if (acc.hist.length > 20) acc.hist.shift(); }
async function walletInfo(c) {
  const acc = db.acc[c.id], addr = await gameAddress();
  const reason = !acc || acc.guest ? 'Gäste haben kein Wallet-Guthaben. Verbinde deine Keplr-Wallet.'
    : !E.MNEMONIC ? 'Die Spiel-Wallet ist noch nicht eingerichtet.'
    : !ECON ? 'Ein- und Auszahlungen sind deaktiviert, bis der Server einen dauerhaften Speicher hat (DATA_FILE).'
    : !addr ? 'Die Spiel-Wallet ist gerade nicht erreichbar. Versuche es später.' : null;
  c.send({ t: 'wallet', ok: !reason, reason, addr, bal: acc ? acc.gold : 0, min: MIN_W, left: acc && !acc.guest ? Math.max(0, MAX_W_DAY - wDay(acc).n) : 0,
    earnLeft: acc && !acc.guest ? Math.max(0, EARN_CAP - ((acc.earn && acc.earn.d === today()) ? acc.earn.n : 0)) : 0, hist: (acc && acc.hist || []).slice().reverse() });
}
function withdraw(c, m) {
  const acc = db.acc[c.id], p = engine.P.get(c.id);
  const no = text => c.send({ t: 'wtx', ok: false, err: text });
  if (!acc || acc.guest || !p) return no('Nur mit verbundener Wallet.');
  if (!ECON) return no('Auszahlungen sind gerade deaktiviert.');
  if (engine.busy(p)) return no('Beende zuerst Kampf oder Handel.');
  const n = m.n;
  if (!Number.isInteger(n) || n < MIN_W) return no('Mindestens ' + fmtC(MIN_W) + '.');
  if (n > acc.gold) return no('So viel Guthaben hast du nicht.');
  const wd = wDay(acc); if (wd.n + n > MAX_W_DAY) return no('Tageslimit: heute noch ' + fmtC(Math.max(0, MAX_W_DAY - wd.n)) + '.');
  acc.gold -= n; wd.n += n; dirty = true; save();                 // sofort abziehen und sichern
  engine.tx(p, { t: 'me', me: engine.me(p) });
  c.send({ t: 'toast', text: 'Auszahlung von ' + fmtC(n) + ' wird gesendet …' });
  queue = queue.then(async () => {
    if (db.day.d !== today()) db.day = { d: today(), n: 0 };
    let res;
    if (db.day.n >= MAXD) res = { ok: false, err: 'Das Tageslimit des Servers ist erreicht. Versuche es morgen.' };
    else {
      db.day.n++;
      try { const r = await pay(c.id, (BigInt(n) * COIN).toString()); res = { ok: true, tx: r.hash, pending: !r.ok }; }
      catch (e) { db.day.n--; res = { ok: false, err: String(e.message || e).slice(0, 160) }; console.error('Auszahlung', c.id, e.message); }
    }
    if (res.ok) hist(acc, { k: 'out', n, tx: res.tx });
    else { acc.gold += n; wd.n -= n; }                                 // zurückbuchen
    dirty = true; save();
    const q = engine.P.get(c.id);
    if (q) { engine.tx(q, { t: 'me', me: engine.me(q) }); engine.tx(q, { t: 'wtx', n, amount: fmtC(n), ...res }); }
  });
}
function credit(addr, base, tx) {
  const acc = db.acc[addr];
  if (!acc) { db.pend[addr] = (BigInt(db.pend[addr] || '0') + base).toString(); dirty = true; return; }
  const tot = base + BigInt(acc.dust || '0'), coins = Number(tot / COIN);
  acc.dust = (tot % COIN).toString(); acc.gold += coins;
  if (tx) hist(acc, { k: 'in', n: coins, tx });
  dirty = true;
  const p = engine.P.get(addr);
  if (p) { engine.tx(p, { t: 'me', me: engine.me(p) }); engine.tx(p, { t: 'dlg', text: 'Einzahlung erhalten: ' + fmtC(coins) + ' sind jetzt in deinem Beutel.' }); }
}
// Einzahlungen: Überweisungen an die Spiel-Wallet werden dem Absender gutgeschrieben
let polling = false;
async function pollDeposits() {
  if (!ECON || polling) return;
  polling = true;
  try { await pollOnce(); } catch (e) { console.error('Einzahlungen:', e.message); } finally { polling = false; }
}
async function pollOnce() {
  const addr = await gameAddress(); if (!addr) return;
  const q = encodeURIComponent(`transfer.recipient='${addr}'`);
  let j = null;
  for (const u of [`${REST}/cosmos/tx/v1beta1/txs?query=${q}&order_by=ORDER_BY_DESC&limit=50&page=1`,
                   `${REST}/cosmos/tx/v1beta1/txs?events=${q}&order_by=ORDER_BY_DESC&pagination.limit=50`]) {
    try { const r = await fetch(u); if (r.ok) { j = await r.json(); break; } } catch { }
  }
  if (!j) return console.error('Einzahlungen: REST-Abfrage fehlgeschlagen');
  const seen = new Set(db.seen), first = !db.depInit;
  for (const tr of j.tx_responses || []) {
    if (seen.has(tr.txhash)) continue;
    db.seen.push(tr.txhash); seen.add(tr.txhash); dirty = true;
    if (first || tr.code) continue;                                  // beim ersten Start alte Überweisungen nur merken
    for (const msg of (tr.tx && tr.tx.body && tr.tx.body.messages) || []) {
      if (msg['@type'] !== '/cosmos.bank.v1beta1.MsgSend' || msg.to_address !== addr) continue;
      const from = msg.from_address; if (from === addr || DEP_IGNORE.has(from)) continue;
      const base = (msg.amount || []).filter(a => a.denom === DENOM).reduce((t, a) => t + BigInt(a.amount), 0n);
      if (base > 0n) { credit(from, base, tr.txhash); console.log('Einzahlung', from, base.toString()); }
    }
  }
  if (db.seen.length > 5000) db.seen = db.seen.slice(-5000);
  if (first) { db.depInit = 1; dirty = true; }
  save();
}
if (ECON) { setTimeout(pollDeposits, 5000); setInterval(pollDeposits, 30000); }

// ---------------- HTTP ----------------
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.css': 'text/css' };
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
    if (url.pathname === '/api/config') return json(res, 200, { chainId: CHAIN_ID, rpc: RPC, rest: REST, denom: DENOM, decimals: DECIMALS, token: TOKEN, prefix: PREFIX, econ: ECON });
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
    if (TEST_LOGIN && url.pathname === '/api/testlogin' && req.method === 'POST') {
      const { address } = await body(req); return json(res, 200, newSession(String(address)));
    }
    let f = url.pathname === '/' ? '/index.html' : url.pathname;
    const fp = path.join(PUB, path.normalize(decodeURIComponent(f)));
    if (!fp.startsWith(PUB + path.sep) || !fs.existsSync(fp) || !fs.statSync(fp).isFile()) { res.writeHead(404); return res.end('Nicht gefunden'); }
    res.writeHead(200, { 'content-type': TYPES[path.extname(fp)] || 'application/octet-stream', 'cache-control': 'no-cache' });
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
    if (this.id && m.t === 'withdraw') return withdraw(this, m);
    if (this.id) return engine.handle(this.id, m);
    hello(this, m);
  }
  closed() {
    if (!this.open) return; this.open = false; conns.delete(this);
    if (this.id && byId.get(this.id) === this) { byId.delete(this.id); engine.leave(this.id); save(); }
  }
}
const conns = new Set(), byId = new Map();
const NAME_RE = /^[A-Za-zÄÖÜäöüß0-9 _-]{3,14}$/;
function enter(c, id, acc) {
  const old = byId.get(id);
  if (old && old !== c) { old.send({ t: 'kicked', text: 'Du hast dich an einem anderen Gerät angemeldet.' }); old.id = null; old.close(); engine.leave(id); }
  c.id = id; byId.set(id, c);
  engine.join(id, acc, m => c.send(m));
}
function hello(c, m) {
  if (m.t === 'hello' && m.guest) {
    let guests = 0; for (const x of byId.keys()) if (x.startsWith('g:')) guests++;
    if (guests >= 60) { c.send({ t: 'fatal', text: 'Zu viele Gäste online. Verbinde deine Wallet.' }); return c.close(); }
    const id = 'g:' + crypto.randomBytes(6).toString('hex');
    const ga = S.newAcc('Gast-' + (1000 + crypto.randomInt(9000)), true); ga.pos.x = 9 + crypto.randomInt(7);
    return enter(c, id, ga);
  }
  if (m.t === 'hello') {
    const s = sessions.get(m.token);
    if (!s || s.exp < Date.now()) { c.send({ t: 'fatal', text: 'Anmeldung abgelaufen. Bitte neu verbinden.' }); return c.close(); }
    c.addr = s.addr;
    const acc = db.acc[s.addr];
    if (!acc.name) return c.send({ t: 'needname' });
    return enter(c, s.addr, acc);
  }
  if (m.t === 'setname' && c.addr) {
    const acc = db.acc[c.addr]; if (acc.name) return;
    const name = typeof m.name === 'string' ? m.name.trim().replace(/\s+/g, ' ') : '';
    if (!NAME_RE.test(name) || /^gast/i.test(name)) return c.send({ t: 'needname', err: '3 bis 14 Zeichen: Buchstaben, Zahlen, Leerzeichen, _ oder -.' });
    const low = name.toLowerCase();
    if (Object.values(db.acc).some(a => a.name && a.name.toLowerCase() === low)) return c.send({ t: 'needname', err: 'Dieser Name ist schon vergeben.' });
    acc.name = name; dirty = true; save();
    return enter(c, c.addr, acc);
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
