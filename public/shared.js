// Chroniken von Neorinth – gemeinsame Spiellogik für Server und Browser
(function (G) {
'use strict';
const S = {};

// ---------------- Daten ----------------
S.ITEMS = {
  potion:  { n: 'Trank',            t: 'use', hp: 40, price: 10,  d: 'Heilt 40 HP' },
  ether:   { n: 'Äther',            t: 'use', mp: 15, price: 25,  d: 'Stellt 15 MP her' },
  wsword:  { n: 'Holzschwert',      t: 'wpn', atk: 2,  price: 5,   d: 'Angriff +2' },
  bsword:  { n: 'Bronzeschwert',    t: 'wpn', atk: 6,  price: 60,  d: 'Angriff +6' },
  ssword:  { n: 'Stahlschwert',     t: 'wpn', atk: 10, price: 180, d: 'Angriff +10' },
  isword:  { n: 'Grottenklinge',    t: 'wpn', atk: 15, price: 0,   d: 'Angriff +15' },
  cloth:   { n: 'Stoffhemd',        t: 'arm', def: 1,  price: 5,   d: 'Abwehr +1' },
  leather: { n: 'Lederrüstung',     t: 'arm', def: 4,  price: 50,  d: 'Abwehr +4' },
  chain:   { n: 'Kettenhemd',       t: 'arm', def: 8,  price: 150, d: 'Abwehr +8' },
  key:     { n: 'Grottenschlüssel', t: 'key', price: 0, trade: false, d: 'Öffnet eine Tür' },
};
S.SPELLS = {
  fire: { n: 'Feuer',  mp: 4, lv: 1, kind: 'one' },
  heal: { n: 'Heilen', mp: 3, lv: 2, kind: 'self' },
  bolt: { n: 'Blitz',  mp: 7, lv: 4, kind: 'all' },
};
S.MON = {
  slime:  { n: 'Schleim',        hp: 12,  atk: 5,  def: 1,  agi: 3,  xp: 6,   gold: 4 },
  wolf:   { n: 'Wolf',           hp: 18,  atk: 7,  def: 2,  agi: 9,  xp: 10,  gold: 6 },
  hornet: { n: 'Hornisse',       hp: 16,  atk: 8,  def: 1,  agi: 12, xp: 9,   gold: 5 },
  bat:    { n: 'Fledermaus',     hp: 26,  atk: 12, def: 3,  agi: 14, xp: 14,  gold: 8 },
  skel:   { n: 'Skelett',        hp: 40,  atk: 16, def: 6,  agi: 7,  xp: 22,  gold: 14 },
  golem:  { n: 'Moosgolem',      hp: 70,  atk: 20, def: 12, agi: 3,  xp: 35,  gold: 20 },
  boss:   { n: 'Grottenwächter', hp: 300, atk: 24, def: 10, agi: 8,  xp: 200, gold: 150 },
};
S.xpNeed = lv => Math.floor(14 * Math.pow(lv, 1.6));
// Klassen: Faktoren auf die Grundwerte, Zauber mit dem Level, ab dem sie gelernt werden
S.CLS = {
  krieger:  { n: ['Krieger', 'Kriegerin'],   d: 'Viel Leben und Kraft, kaum Magie.',        hp: 1.15, mp: 0.5,  str: 1.1,  def: 1.15, agi: 1.0,  int: 0.7,  crit: 0.06, sp: { heal: 4 } },
  magier:   { n: ['Magier', 'Magierin'],     d: 'Mächtige Zauber, aber zerbrechlich.',      hp: 0.9,  mp: 1.8,  str: 0.8,  def: 0.9,  agi: 1.0,  int: 1.55, crit: 0.05, sp: { fire: 1, bolt: 3, heal: 5 } },
  priester: { n: ['Priester', 'Priesterin'], d: 'Heilt früh und hält lange durch.',         hp: 1.05, mp: 1.35, str: 0.95, def: 1.05, agi: 0.95, int: 1.15, crit: 0.05, sp: { heal: 1, fire: 2, bolt: 6 } },
  schurke:  { n: ['Schurke', 'Schurkin'],    d: 'Flink und trifft oft kritisch.',            hp: 0.95, mp: 0.8,  str: 1.05, def: 0.9,  agi: 1.45, int: 0.9,  crit: 0.16, sp: { fire: 2, heal: 4 } },
};
S.cls = a => S.CLS[a.cls] || S.CLS.krieger;
S.clsName = (cls, sex) => (S.CLS[cls] || S.CLS.krieger).n[sex === 'w' ? 1 : 0];
S.spellLv = (a, id) => { const v = S.cls(a).sp[id]; return v === undefined ? Infinity : v; };
S.knows = (a, id) => a.lv >= S.spellLv(a, id);
S.stats = a => {
  const l = a.lv - 1, c = S.cls(a), str = Math.round((5 + l * 2) * c.str);
  return {
    mhp: Math.round((30 + l * 9) * c.hp), mmp: Math.max(4, Math.round((8 + l * 3) * c.mp)), str,
    atk: str + (S.ITEMS[a.wpn] ? S.ITEMS[a.wpn].atk : 0),
    def: Math.round((2 + l) * c.def) + (S.ITEMS[a.arm] ? S.ITEMS[a.arm].def : 0),
    agi: Math.round((5 + l) * c.agi), int: Math.round((5 + l * 2) * c.int), crit: c.crit,
  };
};
// Haarfarben: Schlüssel, Name, Mittelton (RGB). Originalfarbe je Klasse [Held, Heldin]
S.HAIR = [['schwarz', 'Schwarz', [52, 48, 60]], ['braun', 'Braun', [122, 74, 42]], ['blond', 'Blond', [236, 196, 112]], ['rot', 'Rot', [196, 48, 44]],
  ['orange', 'Orange', [232, 120, 40]], ['silber', 'Silber', [196, 202, 214]], ['blau', 'Blau', [60, 120, 224]], ['dunkelblau', 'Dunkelblau', [48, 60, 128]],
  ['violett', 'Violett', [140, 72, 196]], ['gruen', 'Grün', [64, 156, 84]], ['rosa', 'Rosa', [240, 128, 184]]];
S.HAIR_ORIG = { krieger: ['braun', 'blond'], magier: ['dunkelblau', 'violett'], priester: ['braun', 'blond'], schurke: ['schwarz', 'violett'] };
S.hairOf = (cls, sex, h) => S.HAIR.some(x => x[0] === h) ? h : (S.HAIR_ORIG[cls] || S.HAIR_ORIG.krieger)[sex === 'w' ? 1 : 0];
S.newAcc = (name, guest, cls, sex, hair) => ({
  name, guest: !!guest, cls: S.CLS[cls] ? cls : 'krieger', sex: sex === 'w' ? 'w' : 'm', hair: S.hairOf(cls, sex, hair), lv: 1, xp: 0, hp: 40, mp: 8, ip: 0, gold: 30,
  inv: { potion: 3 }, wpn: 'wsword', arm: 'cloth', flags: {},
  pos: { m: 'town', x: 14, y: 15, d: 'd' }, pvp: { w: 0, l: 0 }, paid: {}, mail: [],
});
// Post: Briefkasten vor dem Gasthaus (Feld P). Porto nur mit Gegenständen (in 0,001 NEORINTH), Briefe liegen 30 Tage
S.POST = { porto: 5, items: 3, days: 30, subj: 40, text: 600, box: 30 };
S.innPrice = lv => 5 + lv * 3;

// ---------------- Karten ----------------
const TOWN = [
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  'T........f....H.H...f........T',
  'T..HHHHH....HHHHH........H.H.T',
  'T.HHHHHHH..HHHHHHH.f...HHHHH.T',
  'T.HHHHHHH.fHHHHHH......HHHHHHT',
  'THHHHHHHH..HHHHHH.....HHHHHH.T',
  'THHHHHHHH..HHH3HHH....HHHHHHHT',
  'THHHH2HHHP....,.......HHH4HHHT',
  'T,,,,,,,,,,,,,,,,,,,,,,,,,,,,T',
  'T.......,.....,,.....,.......T',
  'T..f....,.__________.,.....f.T',
  'T...N...,.___~~~~___.,.......T',
  'T.......,.___~~~~___.,...N...T',
  'T.f.....,._Q_~~~~___.,.......T',
  'T.......,.__________.,.......T',
  'T.......,.....,,.....,....f..T',
  'THHHHH..,.....,,.....,.......T',
  'THHHHH..,..f..,,.....,.HHHHH.T',
  'THHHHH..,.....,,.....,.HHHHH.T',
  'THHHHH..,.....,,..f..,.HHHHH.T',
  'THH5HH..,.....,,.....,.HHHHH.T',
  'T..,....,.....,,.....,...,...T',
  'T..,,,,,,,,,,,,,,,,,,,,,,,...T',
  'TFFFFFFFFFFF..,,..FFFFFFFFFFFT',
  'T....f........,,........f....T',
  'TTTTTTTTTTTTTT11TTTTTTTTTTTTTT',
];
const INN = [   // Erdgeschoss: Rezeption mit Wirtin, Gaststube, Treppe nach oben (2)
  '###########',
  '#kkwwIwwkk#',
  '#wwcccccw2#',
  '#wwwwwwwww#',
  '#wtwwwwwtw#',
  '#wwwwwwwww#',
  '#wtwwwwwtw#',
  '#kwwwwwwwk#',
  '#wwwwwwwww#',
  '#####1#####',
];
const INN2 = [   // Obergeschoss: Flur mit vier Zimmertüren (2–5), Treppe nach unten (1)
  '###########',
  '##2#3#4#5##',
  '#wwwwwwwww#',
  '#kwwwwwwwk#',
  '#####1#####',
];
const ROOM = [   // Gästezimmer (für room1–room4 gleich): Bett, Tisch, Schrank
  '#########',
  '#bwwwwwk#',
  '#bwwwwwk#',
  '#wwwtwww#',
  '#wwwwwww#',
  '####1####',
];
S.ROOMS_N = 4;
const ROOM_DOOR = [2, 4, 6, 8];   // Türspalte im Flur je Zimmer
const SHOP = [   // passt zum Bild sprites/laden_innen.jpg (Regale oben und an den Seiten, Theke, zwei Tische)
  '###########',
  '#kk#####kk#',
  '#kkwwSwwkk#',
  '#wwcccccww#',
  '#kwwwwwwwk#',
  '#kwwwwwwwk#',
  '#wwwtwtwww#',
  '#wwwwwwwww#',
  '#kwwwwwwwk#',
  '#####1#####',
];
const SMITH = [   // passt zum Bild sprites/schmiede_innen.jpg (Essen links, Ambosse rechts, Theke, Regale)
  '###########',
  '#oo#####aa#',
  '#oowwWwwaa#',
  '#wcccccccw#',
  '#kwwwwwwwk#',
  '#kwwwwwwwk#',
  '#wwwwwwwww#',
  '#kwwwwwwwk#',
  '#kwwwwwwwk#',
  '#####1#####',
];
const HOUSE = [
  '###########',
  '#bwwwwwwkC#',
  '#bwwwwwwww#',
  '#wwwwwwwww#',
  '#wwwtwwwww#',
  '#wwwwwNwww#',
  '#wwwwwwwww#',
  '#kwwwwwwwk#',
  '#####1#####',
];
const DUN = [
  '##############################',
  '#________#________#----------#',
  '#__L_____#___C____#----X-----#',
  '#________#________#----------#',
  '#______C_#________#----------#',
  '#________#________#----------#',
  '####_########h#########D######',
  '#____________________________#',
  '#____________________________#',
  '#__#__________p__________#___#',
  '#____________________________#',
  '#_________B__________________#',
  '#__#______________________#__#',
  '#____________________________#',
  '####_###################g#####',
  '#________###########_________#',
  '#________###########____C____#',
  '#________###########_________#',
  '#________###########_________#',
  '####1#########################',
];
function genOver() {
  const w = 40, h = 30, g = [];
  let s = 1234567;
  const r = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
  for (let y = 0; y < h; y++) g.push(new Array(w).fill('.'));
  const L = []; for (let i = 0; i < 144; i++) L.push(r());
  const nz = (x, y) => {
    const u = x / 4, v = y / 4, i = u | 0, j = v | 0, fu = u - i, fv = v - j;
    const q = (a, b) => L[(b % 12) * 12 + (a % 12)];
    return (q(i, j) * (1 - fu) + q(i + 1, j) * fu) * (1 - fv) + (q(i, j + 1) * (1 - fu) + q(i + 1, j + 1) * fu) * fv;
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (nz(x, y) > 0.62) g[y][x] = 'T'; else if (r() < 0.05) g[y][x] = 'f';
  }
  for (let y = 0; y < 12; y++) for (let x = 25; x < w; x++) {
    const d = Math.hypot(x - 33, (y - 4) * 1.3);
    if (d > 2 && d < 8 && r() < 0.85) g[y][x] = '^';
  }
  for (let y = 0; y < h; y++) { const cx = Math.round(19 + Math.sin(y * 0.35) * 2.5); g[y][cx] = '~'; g[y][cx + 1] = '~'; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++)
    if (x < 1 || y < 1 || x > w - 2 || y > h - 2) g[y][x] = (y < 12 && x > 24) ? '^' : 'T';
  const set = (x, y, ch) => {
    const c = g[y][x];
    if (c === 'Z' || c === 'Y' || c === 'C') return;
    g[y][x] = c === '~' || c === '=' ? '=' : ch;
  };
  const carve = (pts, ch) => {
    for (let i = 1; i < pts.length; i++) {
      let [x, y] = pts[i - 1]; const [x2, y2] = pts[i];
      set(x, y, ch);
      while (x !== x2) { x += Math.sign(x2 - x); set(x, y, ch); }
      while (y !== y2) { y += Math.sign(y2 - y); set(x, y, ch); }
    }
  };
  for (const [x, y] of [[5, 21], [6, 21], [5, 22], [6, 22]]) g[y][x] = 'Z';
  for (let y = 19; y < 25; y++) for (let x = 3; x < 9; x++) if (g[y][x] !== 'Z' && g[y][x] !== '~') g[y][x] = (x === 6 && y > 22) ? ',' : '.';
  g[4][33] = 'Y';
  carve([[6, 23], [6, 25], [14, 25], [14, 16], [27, 16], [27, 9], [33, 9], [33, 5]], ',');
  carve([[14, 16], [11, 16], [11, 9]], '.');
  carve([[27, 16], [27, 24], [29, 24]], '.');
  g[8][11] = 'C'; g[24][30] = 'C';
  return g.map(row => row.join(''));
}
S.MAPS = {
  town: {
    name: 'Elmsfeld', rows: TOWN, enc: null,
    exits: { '1': { m: 'over', x: 6, y: 23, d: 'd' }, '2': { m: 'inn', x: 5, y: 8, d: 'u' }, '3': { m: 'shop', x: 5, y: 8, d: 'u' },
      '4': { m: 'smith', x: 5, y: 8, d: 'u' }, '5': { m: 'house', x: 5, y: 7, d: 'u' } },
    talk: {
      '4,11': 'Die Moosgrotte liegt im Nordosten. Man sagt, ein Hebel öffne ihre Tore.',
      '25,12': 'Andere Abenteurer handeln gern. Tippe im Menü auf »Spieler«, um zu handeln oder ein Duell zu fordern.',
      '11,13': 'Ältester: Der Grottenwächter ist erwacht! Rüste dich bei Schmied und Händler aus und besiege ihn.',
    },
  },
  over: {
    name: 'Neorinth-Ebene', rows: genOver(), enc: 'over',
    exits: { 'Z': { m: 'town', x: 14, y: 24, d: 'u' }, 'Y': { m: 'dun', x: 4, y: 18, d: 'u' } },
    talk: {},
  },
  inn: { name: 'Gasthaus »Zum Hirschen«', rows: INN, enc: null, exits: { '1': { m: 'town', x: 5, y: 8, d: 'd' }, '2': { m: 'inn2', x: 8, y: 3, d: 'u' } }, talk: {} },
  inn2: { name: 'Gasthaus · Obergeschoss', rows: INN2, enc: null, exits: { '1': { m: 'inn', x: 9, y: 3, d: 'd' }, '2': { m: 'room1', x: 4, y: 4, d: 'u' }, '3': { m: 'room2', x: 4, y: 4, d: 'u' }, '4': { m: 'room3', x: 4, y: 4, d: 'u' }, '5': { m: 'room4', x: 4, y: 4, d: 'u' } }, talk: {} },
  room1: { name: 'Zimmer 1', rows: ROOM, enc: null, exits: { '1': { m: 'inn2', x: 2, y: 2, d: 'd' } }, talk: {} },
  room2: { name: 'Zimmer 2', rows: ROOM, enc: null, exits: { '1': { m: 'inn2', x: 4, y: 2, d: 'd' } }, talk: {} },
  room3: { name: 'Zimmer 3', rows: ROOM, enc: null, exits: { '1': { m: 'inn2', x: 6, y: 2, d: 'd' } }, talk: {} },
  room4: { name: 'Zimmer 4', rows: ROOM, enc: null, exits: { '1': { m: 'inn2', x: 8, y: 2, d: 'd' } }, talk: {} },
  shop: { name: 'Händler', rows: SHOP, enc: null, exits: { '1': { m: 'town', x: 14, y: 7, d: 'd' } }, talk: {} },
  smith: { name: 'Schmiede', rows: SMITH, enc: null, exits: { '1': { m: 'town', x: 25, y: 8, d: 'd' } }, talk: {} },
  house: { name: 'Wohnhaus', rows: HOUSE, enc: null, exits: { '1': { m: 'town', x: 3, y: 21, d: 'd' } },
    talk: { '6,5': 'Mein Mann ist mit der Karawane unterwegs. Nimm dir ruhig etwas aus der Truhe, du hast es nötiger.' } },
  dun: {
    name: 'Moosgrotte', rows: DUN, enc: 'dun',
    exits: { '1': { m: 'over', x: 33, y: 5, d: 'd' } },
    talk: {},
  },
};
S.CHESTS = {
  'over:11,8': { gold: 60 },
  'over:30,24': { items: { potion: 2 } },
  'dun:13,2': { items: { isword: 1 } },
  'dun:24,16': { items: { key: 1 } },
  'dun:7,4': { items: { ether: 2 } },
  'house:9,1': { items: { potion: 2 } },
};
S.SHOPS = { S: { name: 'Händler', items: ['potion', 'ether'] }, W: { name: 'Schmied', items: ['bsword', 'ssword', 'leather', 'chain'] } };
S.BLOCK_START = [10, 11];
S.ENC = {
  overEasy: [['slime'], ['slime', 'slime'], ['wolf'], ['slime', 'wolf']],
  overHard: [['wolf', 'wolf'], ['hornet'], ['hornet', 'slime'], ['wolf', 'hornet'], ['hornet', 'hornet']],
  dun: [['bat'], ['bat', 'bat'], ['skel'], ['skel', 'bat'], ['golem'], ['skel', 'skel']],
};

S.tile = (m, x, y) => { const r = S.MAPS[m] && S.MAPS[m].rows[y]; return r ? r[x] : undefined; };
const SOLID = new Set('T~^#RHFcISWNQCLbktaoP'.split(''));
S.walk = (m, x, y, f, blk) => {
  const ch = S.tile(m, x, y);
  if (ch === undefined) return false;
  if (blk && blk[0] === x && blk[1] === y) return false;
  if (SOLID.has(ch)) return false;
  if (ch === 'g') return !!f.lever;
  if (ch === 'h') return !!f.plate;
  if (ch === 'D') return !!f.door;
  if (ch === 'X') return !!f.boss;
  return true;
};
S.blockCan = (x, y, f) => { const ch = S.tile('dun', x, y); return ch === '_' || ch === 'p' || ch === 'B'; };
S.DIRS = { u: [0, -1], d: [0, 1], l: [-1, 0], r: [1, 0] };
// Ergebnis eines Schritts – identisch im Browser (Vorhersage) und auf dem Server
S.step = (m, x, y, d, f, blk) => {
  const D = S.DIRS[d]; if (!D) return null;
  const nx = x + D[0], ny = y + D[1];
  if (m === 'dun' && blk && blk[0] === nx && blk[1] === ny) {
    const bx = nx + D[0], by = ny + D[1];
    if (!f.plate && S.blockCan(bx, by, f)) return { ok: true, x: nx, y: ny, blk: [bx, by] };
    return { ok: false, x, y };
  }
  if (!S.walk(m, nx, ny, f, blk)) return { ok: false, x, y, bump: [nx, ny] };
  const ch = S.tile(m, nx, ny), ex = S.MAPS[m].exits[ch];
  return { ok: true, x: nx, y: ny, exit: ex || null };
};

// ---------------- Engine ----------------
const pick = (r, a) => a[Math.floor(r() * a.length) % a.length];
const clampInt = (v, a, b) => (Number.isInteger(v) && v >= a && v <= b) ? v : null;
function colorOf(id) { let h = 0; for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % 360; }

class Engine {
  constructor(o) {
    this.o = o || {};
    this.P = new Map();
    this.rand = this.o.rand || Math.random;
    this.now = this.o.now || (() => Date.now());
    this.setT = this.o.setTimeout || ((f, t) => setTimeout(f, t));
    this.clrT = this.o.clearTimeout || (h => clearTimeout(h));
  }
  ev(k, p, v) { if (this.o.onEvent) this.o.onEvent(k, p, v); }
  tx(p, m) { if (p && p.in) p.send(m); }
  bmap(map, m, ex) { for (const q of this.P.values()) if (q.in && q.map === map && q.id !== ex) q.send(m); }
  ball(m) { for (const q of this.P.values()) if (q.in) q.send(m); }
  busy(p) { return p.battle ? 'b' : p.duel ? 'd' : p.trade ? 't' : ''; }
  pub(p) { return { id: p.id, name: p.acc.name, x: p.x, y: p.y, d: p.d, lv: p.acc.lv, col: p.col, cls: p.acc.cls, sex: p.acc.sex, hair: p.acc.hair, busy: this.busy(p) }; }
  me(p) {
    const a = p.acc, s = S.stats(a);
    return { name: a.name, cls: a.cls, sex: a.sex, hair: a.hair, spells: Object.keys(S.SPELLS).filter(k => S.knows(a, k)), lv: a.lv, xp: a.xp, need: S.xpNeed(a.lv), hp: a.hp, mp: a.mp, ip: a.ip || 0, ...s,
      gold: a.gold, inv: a.inv, wpn: a.wpn, arm: a.arm, flags: a.flags, pvp: a.pvp, guest: !!a.guest, mail: (a.mail || []).filter(l => !l.read).length };
  }
  others(p) { const r = []; for (const q of this.P.values()) if (q.in && q.map === p.map && q.id !== p.id) r.push(this.pub(q)); return r; }
  pbusy(p) { this.bmap(p.map, { t: 'pb', id: p.id, busy: this.busy(p) }, p.id); }
  dirty(p) { this.ev('dirty', p); }

  join(id, acc, send) {
    if (this.P.has(id)) this.leave(id);
    const def = S.newAcc(acc.name, acc.guest, acc.cls, acc.sex);
    for (const k in def) if (acc[k] === undefined) acc[k] = def[k];
    if (!S.MAPS[acc.pos.m] || !S.walk(acc.pos.m, acc.pos.x, acc.pos.y, acc.flags)) acc.pos = { m: 'town', x: 14, y: 15, d: 'd' };
    { const rm = /^room(\d)$/.exec(acc.pos.m); if (rm) acc.pos = { m: 'inn2', x: ROOM_DOOR[rm[1] - 1], y: 2, d: 'd' }; }   // Zimmer gelten nur bis zum Verlassen
    const s = S.stats(acc); acc.hp = Math.min(Math.max(1, acc.hp), s.mhp); acc.mp = Math.min(acc.mp, s.mmp);
    const p = { id, acc, send, map: acc.pos.m, x: acc.pos.x, y: acc.pos.y, d: acc.pos.d || 'd', in: true, col: colorOf(id),
      mb: 3, last: 0, safe: 4, lastChat: 0, blk: null, ui: null };
    if (p.map === 'dun') p.blk = acc.flags.plate ? [14, 9] : S.BLOCK_START.slice();
    this.P.set(id, p);
    this.tx(p, { t: 'init', id, me: this.me(p), m: p.map, x: p.x, y: p.y, d: p.d, blk: p.blk, players: this.others(p) });
    this.bmap(p.map, { t: 'pj', p: this.pub(p) }, id);
    if (p.map === 'inn2') this.tx(p, this.roomMsg());
    const unread = (acc.mail || []).filter(l => !l.read).length;
    if (unread && !acc.guest) this.tx(p, { t: 'toast', text: unread === 1 ? 'Im Briefkasten vor dem Gasthaus liegt ein Brief für dich.' : 'Im Briefkasten vor dem Gasthaus liegen ' + unread + ' Briefe für dich.' });
    return p;
  }
  leave(id) {
    const p = this.P.get(id); if (!p) return;
    if (p.trade) this.closeTrade(p.trade, 'Der Handelspartner ist gegangen.');
    if (p.duel) this.endDuel(p.duel, p.id === p.duel.A.id ? 'B' : 'A', 'Der Gegner hat das Duell verlassen.');
    if (p.battle) { p.battle = null; }
    this.freeRoom(p);
    p.in = false; this.P.delete(id);
    if (/^room\d$/.test(p.map)) this.roomsChanged();
    this.bmap(p.map, { t: 'pl', id });
    this.dirty(p);
  }
  handle(id, m) {
    const p = this.P.get(id);
    if (!p || !m || typeof m.t !== 'string' || !/^[a-z_]{2,16}$/.test(m.t)) return;
    const f = this['on_' + m.t];
    if (typeof f === 'function') { try { f.call(this, p, m); } catch (e) { if (this.o.log) this.o.log(e); } }
  }

  // ---- Bewegung & Welt ----
  posMsg(p) { return { t: 'pos', x: p.x, y: p.y, d: p.d, blk: p.blk }; }
  on_move(p, m) {
    if (!S.DIRS[m.d]) return;
    if (this.busy(p)) return this.tx(p, this.posMsg(p));
    const now = this.now();
    p.mb = Math.min(3, p.mb + (now - p.last) / 115); p.last = now;
    if (p.mb < 1) return this.tx(p, this.posMsg(p));
    p.mb -= 1; p.ui = null; p.d = m.d;
    const f = p.acc.flags, r = S.step(p.map, p.x, p.y, m.d, f, p.blk);
    if (!r.ok) {
      this.bmap(p.map, { t: 'pm', id: p.id, x: p.x, y: p.y, d: p.d }, p.id);
      if (r.bump) this.bump(p, r.bump[0], r.bump[1]);
      return;
    }
    if (r.exit && /^room\d$/.test(r.exit.m) && !this.mayEnter(p, +r.exit.m.slice(4))) {   // fremde Zimmertür: anklopfen statt eintreten
      this.tx(p, this.posMsg(p)); this.bmap(p.map, { t: 'pm', id: p.id, x: p.x, y: p.y, d: p.d }, p.id);
      return this.knock(p, +r.exit.m.slice(4));
    }
    p.x = r.x; p.y = r.y; p.acc.pos = { m: p.map, x: p.x, y: p.y, d: p.d };
    if (r.blk) {
      p.blk = r.blk;
      if (S.tile('dun', r.blk[0], r.blk[1]) === 'p') {
        f.plate = 1; this.dirty(p);
        this.tx(p, { t: 'me', me: this.me(p) });
        this.tx(p, { t: 'dlg', text: 'Klick! Der Block rastet ein. Irgendwo öffnet sich ein Gitter.' });
      }
    }
    if (r.exit) return this.changeMap(p, r.exit);
    this.bmap(p.map, { t: 'pm', id: p.id, x: p.x, y: p.y, d: p.d }, p.id);
    this.encounter(p);
  }
  encounter(p) {
    const M = S.MAPS[p.map]; if (!M.enc) return;
    if (p.safe > 0) { p.safe--; return; }
    const ch = S.tile(p.map, p.x, p.y);
    let rate = 0;
    if (M.enc === 'over') rate = ch === ',' ? 0.035 : (ch === '.' || ch === 'f') ? 0.07 : 0;
    else rate = ch === '_' ? 0.08 : 0;
    if (this.rand() >= rate) return;
    const tab = M.enc === 'dun' ? S.ENC.dun : p.x >= 18 ? S.ENC.overHard : S.ENC.overEasy;
    this.startBattle(p, pick(this.rand, tab), false);
  }
  changeMap(p, to) {
    const old = p.map;
    this.bmap(old, { t: 'pl', id: p.id }, p.id);
    p.map = to.m; p.x = to.x; p.y = to.y; p.d = to.d; p.safe = 4; p.ui = null;
    p.acc.pos = { m: p.map, x: p.x, y: p.y, d: p.d };
    p.blk = p.map === 'dun' ? (p.acc.flags.plate ? [14, 9] : S.BLOCK_START.slice()) : null;
    this.tx(p, { t: 'map', m: p.map, x: p.x, y: p.y, d: p.d, blk: p.blk, players: this.others(p) });
    this.bmap(p.map, { t: 'pj', p: this.pub(p) }, p.id);
    if (!/^(inn|inn2|room\d)$/.test(p.map)) this.freeRoom(p);
    if (p.map === 'inn2') this.tx(p, this.roomMsg());
    if (/^room\d$/.test(old) || /^room\d$/.test(p.map)) this.roomsChanged();   // Licht unter der Tür
    if (/^room\d$/.test(old) && p.room === +old.slice(4) && p.slept) this.tx(p, { t: 'toast', text: 'Das Zimmer bleibt deins, bis du das Gasthaus verlässt.' });
    this.dirty(p);
    this.ev('map', p);
  }
  give(p, c) {
    const a = p.acc, got = [];
    if (c.gold) { a.gold += c.gold; got.push(c.gold + ' Gold'); }
    for (const k in c.items || {}) { a.inv[k] = (a.inv[k] || 0) + c.items[k]; got.push(c.items[k] + '× ' + S.ITEMS[k].n); }
    return got.join(' und ');
  }
  bump(p, x, y, over) {
    if (!over && S.tile(p.map, x, y) === 'c') { const D = S.DIRS[p.d]; return this.bump(p, x + D[0], y + D[1], true); }
    const ch = S.tile(p.map, x, y), k = x + ',' + y, a = p.acc, f = a.flags, M = S.MAPS[p.map];
    const say = text => this.tx(p, { t: 'dlg', text });
    if (ch === 'I') { p.ui = 'inn'; this.ev('shop', p); return this.tx(p, { t: 'inn', price: S.innPrice(a.lv), room: p.room || 0, slept: !!p.slept }); }
    if (ch === 'S' || ch === 'W') { p.ui = ch; this.ev('shop', p); return this.tx(p, { t: 'shop', name: S.SHOPS[ch].name, items: S.SHOPS[ch].items }); }
    if (ch === 'P') {
      if (a.guest) return say('Ein Briefkasten. Post gibt es nur mit verbundener Wallet.');
      p.ui = 'post'; return this.postBox(p);
    }
    if (ch === 'b' && /^room\d$/.test(p.map)) return this.sleep(p, +p.map.slice(4));
    if (ch === 'N' || ch === 'Q') return say(M.talk[k] || 'Schönes Wetter heute.');
    if (ch === 'C') {
      const ck = p.map + ':' + k; f.chests = f.chests || {};
      if (f.chests[ck] || !S.CHESTS[ck]) return say('Die Truhe ist leer.');
      f.chests[ck] = 1; const got = this.give(p, S.CHESTS[ck]); this.dirty(p);
      this.tx(p, { t: 'me', me: this.me(p) });
      return say('Du öffnest die Truhe und findest ' + got + '!');
    }
    if (ch === 'L') {
      if (f.lever) return say('Der Hebel ist schon umgelegt.');
      f.lever = 1; this.dirty(p); this.tx(p, { t: 'me', me: this.me(p) });
      return say('Du legst den Hebel um. In der Ferne rasselt ein Gitter nach oben.');
    }
    if (ch === 'D') {
      if (!a.inv.key) return say('Die Tür ist verschlossen. Ein Schlüssel muss her.');
      if (--a.inv.key <= 0) delete a.inv.key;
      f.door = 1; this.dirty(p); this.tx(p, { t: 'me', me: this.me(p) });
      return say('Der Grottenschlüssel passt. Die Tür schwingt auf!');
    }
    if (ch === 'g') return say('Ein schweres Gitter. Irgendwo muss ein Hebel sein.');
    if (ch === 'h') return say('Das Gitter rührt sich nicht. Vielleicht hilft eine Bodenplatte?');
    if (ch === 'X' && !f.boss) return this.startBattle(p, ['boss'], true);
  }
  // ---- Gasthaus: Zimmer mieten, schlafen, Besuch ----
  roomMsg() { const occ = [], inside = [];
    for (let i = 1; i <= S.ROOMS_N; i++) { occ.push(!!(this.rooms && this.rooms[i])); let n = 0; for (const q of this.P.values()) if (q.in && q.map === 'room' + i) n++; inside.push(n > 0); }
    return { t: 'rooms', occ, inside }; }
  roomsChanged() { this.bmap('inn2', this.roomMsg()); }
  mayEnter(p, n) { const r = this.rooms && this.rooms[n]; return !!r && (r.owner === p.id || r.guests.has(p.id)); }
  freeRoom(p) {
    const n = p.room; if (!n || !this.rooms || !this.rooms[n] || this.rooms[n].owner !== p.id) { p.room = null; return; }
    this.rooms[n] = null; p.room = null; p.slept = false;
    if (p.in) { this.tx(p, { t: 'room', n: 0 }); this.tx(p, { t: 'toast', text: 'Du hast aus Zimmer ' + n + ' ausgecheckt.' }); }
    for (const q of this.P.values()) if (q.in && q.map === 'room' + n && q !== p) {   // Besucher vor die Tür
      this.changeMap(q, { m: 'inn2', x: ROOM_DOOR[n - 1], y: 2, d: 'd' }); this.tx(q, { t: 'toast', text: 'Der Gast ist abgereist, das Zimmer wird aufgeräumt.' });
    }
    this.roomsChanged();
  }
  on_checkout(p) { if (p.ui === 'inn' && p.room) { this.freeRoom(p); this.tx(p, { t: 'inn', price: S.innPrice(p.acc.lv), room: 0, slept: false }); } }
  knock(p, n) {
    const r = this.rooms && this.rooms[n], say = text => this.tx(p, { t: 'dlg', text });
    if (!r) return say('Zimmer ' + n + ' ist frei. Bei der Wirtin unten kannst du ein Zimmer mieten.');
    const o = this.P.get(r.owner); if (!o || !o.in || o.map !== 'room' + n) return say('Niemand öffnet. Der Gast ist gerade nicht in seinem Zimmer.');
    const now = this.now(); if (p.knockT && now - p.knockT < 8000) return;
    p.knockT = now; r.ask = r.ask || {}; r.ask[p.id] = now;
    say('Du klopfst an Zimmer ' + n + ' …');
    this.tx(o, { t: 'knock', id: p.id, name: p.acc.name, room: n, cls: p.acc.cls, sex: p.acc.sex, hair: p.acc.hair, lv: p.acc.lv });
  }
  on_knock_ok(p, m) {
    const n = p.room, r = n && this.rooms && this.rooms[n]; if (!r || r.owner !== p.id || !r.ask || !r.ask[m.id]) return;
    const late = this.now() - r.ask[m.id] > 40000; delete r.ask[m.id]; const q = this.P.get(m.id); if (!q || !q.in) return;
    if (m.no || late) return this.tx(q, { t: 'toast', text: m.to || late ? 'Niemand öffnet.' : p.acc.name + ' möchte gerade keinen Besuch.' });
    r.guests.add(q.id); this.tx(q, { t: 'toast', text: p.acc.name + ' öffnet dir die Tür von Zimmer ' + n + '.' });
  }
  sleep(p, n) {
    const say = text => this.tx(p, { t: 'dlg', text });
    if (p.room !== n) return say('Das ist nicht dein Bett.');
    if (p.slept) return say('Du hast dich schon ausgeschlafen. Für eine weitere Nacht zahlst du bei der Wirtin.');
    const s = S.stats(p.acc); p.acc.hp = s.mhp; p.acc.mp = s.mmp; p.slept = true; this.dirty(p);
    this.tx(p, { t: 'me', me: this.me(p) }); this.tx(p, { t: 'sleep' });
    say('Du schläfst tief und fest. HP und MP sind wieder voll.');
  }
  on_inn(p) {
    if (p.ui !== 'inn' || this.busy(p)) return;
    this.rooms = this.rooms || {};
    let free = 0; for (let i = 1; i <= S.ROOMS_N; i++) if (!this.rooms[i]) free++;
    if (!p.room && !free) return this.tx(p, { t: 'dlg', text: '„Tut mir leid, heute sind alle Zimmer belegt. Schau später wieder vorbei!“' });
    const a = p.acc, price = S.innPrice(a.lv), s = S.stats(a);
    if (this.o.charge && !a.guest) return this.o.charge(p, { kind: 'inn', price, label: 'Übernachtung' });
    if (a.gold < price) return this.tx(p, { t: 'toast', text: 'Nicht genug Guthaben.' });
    a.gold -= price; this.grant(p, { kind: 'inn' });
  }
  // Kauf ausführen – sofort (Gäste/Vorschau) oder nach bestätigter Zahlung auf der Chain
  grant(p, req) {
    const a = p.acc;
    if (req.kind === 'inn') {
      this.rooms = this.rooms || {};
      let n = p.room; if (!n) for (let i = 1; i <= S.ROOMS_N; i++) if (!this.rooms[i]) { n = i; break; }
      if (!n) { const s = S.stats(a); a.hp = s.mhp; a.mp = s.mmp; this.tx(p, { t: 'me', me: this.me(p) }); this.tx(p, { t: 'dlg', text: 'Alle Zimmer waren belegt, du ruhst dich in der Gaststube aus. HP und MP sind wieder voll.' }); this.dirty(p); return; }
      if (!this.rooms[n]) { this.rooms[n] = { owner: p.id, guests: new Set() }; this.roomsChanged(); }
      p.room = n; p.slept = false;
      this.tx(p, { t: 'room', n });
      this.tx(p, { t: 'dlg', text: '„Hier ist dein Schlüssel für Zimmer ' + n + '. Die Treppe hinauf, gute Nacht!“ Auschecken kannst du bei mir, oder du verlässt einfach das Gasthaus.' });
    } else if (req.kind === 'mail') {
      return this.mailDone(a, req);
    } else if (req.kind === 'buy') {
      a.inv[req.i] = (a.inv[req.i] || 0) + 1;
      this.tx(p, { t: 'toast', text: S.ITEMS[req.i].n + ' gekauft.' });
    }
    this.dirty(p);
    this.tx(p, { t: 'me', me: this.me(p) });
  }
  on_buy(p, m) {
    if (this.busy(p) || !S.SHOPS[p.ui] || !S.SHOPS[p.ui].items.includes(m.i)) return;
    const it = S.ITEMS[m.i], a = p.acc;
    if (this.o.charge && !a.guest) return this.o.charge(p, { kind: 'buy', i: m.i, price: it.price, label: it.n });
    if (a.gold < it.price) return this.tx(p, { t: 'toast', text: 'Nicht genug Guthaben.' });
    a.gold -= it.price; this.grant(p, { kind: 'buy', i: m.i });
  }
  on_use(p, m) {
    if (this.busy(p)) return;
    const a = p.acc, it = S.ITEMS[m.i]; if (!it || !(a.inv[m.i] > 0)) return;
    const s = S.stats(a); let text;
    if (it.t === 'use') {
      if (it.hp) { if (a.hp >= s.mhp) return this.tx(p, { t: 'toast', text: 'HP sind schon voll.' }); a.hp = Math.min(s.mhp, a.hp + it.hp); }
      if (it.mp) { if (a.mp >= s.mmp) return this.tx(p, { t: 'toast', text: 'MP sind schon voll.' }); a.mp = Math.min(s.mmp, a.mp + it.mp); }
      if (--a.inv[m.i] <= 0) delete a.inv[m.i];
      text = it.n + ' benutzt.';
    } else if (it.t === 'wpn' || it.t === 'arm') {
      const slot = it.t, old = a[slot];
      if (--a.inv[m.i] <= 0) delete a.inv[m.i];
      if (old) a.inv[old] = (a.inv[old] || 0) + 1;
      a[slot] = m.i;
      const ns = S.stats(a); a.hp = Math.min(a.hp, ns.mhp);
      text = it.n + ' ausgerüstet.';
    } else return;
    this.dirty(p);
    this.tx(p, { t: 'me', me: this.me(p) });
    this.tx(p, { t: 'toast', text });
  }

  // ---- Kampf gegen Monster ----
  startBattle(p, keys, boss) {
    const cnt = {}, tot = {};
    for (const k of keys) tot[k] = (tot[k] || 0) + 1;
    const en = keys.map(k => {
      const M = S.MON[k]; cnt[k] = (cnt[k] || 0) + 1;
      return { k, n: M.n + (tot[k] > 1 ? ' ' + 'ABC'[cnt[k] - 1] : ''), hp: M.hp, mx: M.hp, atk: M.atk, def: M.def, agi: M.agi };
    });
    p.battle = { en, boss, round: 0 };
    this.tx(p, { t: 'battle', kind: 'pve', boss: !!boss, en: en.map(e => ({ k: e.k, n: e.n, hp: e.hp, mx: e.mx })), me: this.me(p), x: p.x, y: p.y });
    this.pbusy(p);
  }
  phys(atk, def, crit) {
    let d = atk * (0.85 + this.rand() * 0.3) - def * 0.6, c = false;
    if (this.rand() < (crit || 0.06)) { d *= 1.6; c = true; }
    return [Math.max(1, Math.round(d)), c];
  }
  mag(pow, def) { return Math.max(1, Math.round(pow * (0.9 + this.rand() * 0.2) - def * 0.3)); }
  gainIp(o, dmg, mhp) { o.ip = Math.min(100, (o.ip || 0) + Math.round(dmg / mhp * 150)); }
  validCmd(m, a, mp, ip, inv, pvp) {
    const ok = pvp ? ['attack', 'guard', 'spell', 'special', 'surrender'] : ['attack', 'guard', 'spell', 'item', 'special', 'flee'];
    if (!ok.includes(m.c)) return 'Unbekannter Befehl.';
    if (m.c === 'spell') { const sp = S.SPELLS[m.s]; if (!sp || !S.knows(a, m.s)) return 'Diesen Zauber kennst du nicht.'; if (mp < sp.mp) return 'Nicht genug MP.'; }
    if (m.c === 'item') { const it = S.ITEMS[m.i]; if (!it || it.t !== 'use' || !(inv[m.i] > 0)) return 'Diesen Gegenstand hast du nicht.'; }
    if (m.c === 'special' && ip < 100) return 'Die IP-Leiste ist noch nicht voll.';
    return null;
  }
  on_cmd(p, m) {
    if (p.duel) return this.duelCmd(p, m);
    const B = p.battle; if (!B) return;
    const a = p.acc, s = S.stats(a);
    const bad = this.validCmd(m, a, a.mp, a.ip || 0, a.inv, false);
    if (bad) return this.tx(p, { t: 'toast', text: bad });
    if (m.c === 'flee' && B.boss) return this.tx(p, { t: 'toast', text: 'Vor dem Wächter gibt es keine Flucht!' });
    const log = [], alive = () => B.en.filter(e => e.hp > 0);
    const order = [{ w: 'p', v: s.agi + this.rand() * 4 }].concat(B.en.map((e, i) => ({ w: i, v: e.agi + this.rand() * 4 }))).sort((x, y) => y.v - x.v);
    const guard = m.c === 'guard';
    let end = null;
    for (const q of order) {
      if (end) break;
      if (q.w === 'p') {
        end = this.pAct(a, s, m, B.en, log);
      } else {
        const e = B.en[q.w]; if (e.hp <= 0) continue;
        const special = B.boss && B.round % 3 === 2;
        let [d, c] = this.phys(e.atk * (special ? 1.5 : 1), s.def);
        if (guard) d = Math.max(1, Math.round(d / 2));
        if (special) log.push({ a: 'txt', m: e.n + ' beschwört einen Steinregen!' });
        a.hp = Math.max(0, a.hp - d); this.gainIp(a, d, s.mhp);
        log.push({ a: 'hit', s: q.w, t: 'p', d, c });
        if (a.hp <= 0) end = 'lose';
      }
      if (!end && !alive().length) end = 'win';
    }
    B.round++;
    let res = null;
    if (end === 'win') res = this.victory(p, B);
    else if (end === 'lose') {
      const lost = Math.floor(a.gold / 10); a.gold -= lost; a.hp = s.mhp; a.mp = s.mmp; a.ip = 0;
      res = { r: 'lose', lost };
    } else if (end === 'flee') res = { r: 'flee' };
    if (res) { p.battle = null; p.safe = 4; this.dirty(p); }
    this.tx(p, { t: 'bturn', log, en: B.en.map(e => e.hp), me: this.me(p), end: res });
    if (res) this.pbusy(p);
    if (res && res.r === 'lose') this.changeMap(p, { m: 'inn', x: 5, y: 5, d: 'd' });
  }
  pAct(a, s, m, en, log) {
    const alive = en.map((e, i) => i).filter(i => en[i].hp > 0);
    const tgt = (Number.isInteger(m.tg) && en[m.tg] && en[m.tg].hp > 0) ? m.tg : alive[0];
    const hurt = (i, d) => { en[i].hp = Math.max(0, en[i].hp - d); if (en[i].hp <= 0) log.push({ a: 'die', t: i }); };
    if (m.c === 'attack') {
      const [d, c] = this.phys(s.atk, en[tgt].def, s.crit); log.push({ a: 'hit', s: 'p', t: tgt, d, c }); hurt(tgt, d);
    } else if (m.c === 'guard') log.push({ a: 'grd', s: 'p' });
    else if (m.c === 'spell') {
      const sp = S.SPELLS[m.s]; a.mp -= sp.mp;
      if (m.s === 'heal') { const v = Math.round(s.mhp * 0.45 + s.int); a.hp = Math.min(s.mhp, a.hp + v); log.push({ a: 'heal', s: 'p', v, sp: 'heal' }); }
      else {
        const ts = m.s === 'bolt' ? alive : [tgt];
        const ds = ts.map(i => this.mag(m.s === 'bolt' ? s.int * 1.1 + 6 : s.int * 1.6 + 8, en[i].def));
        log.push({ a: 'mag', s: 'p', sp: m.s, t: ts, d: ds });
        ts.forEach((i, k) => hurt(i, ds[k]));
      }
    } else if (m.c === 'item') {
      const it = S.ITEMS[m.i]; if (--a.inv[m.i] <= 0) delete a.inv[m.i];
      if (it.hp) { a.hp = Math.min(s.mhp, a.hp + it.hp); log.push({ a: 'heal', s: 'p', v: it.hp, sp: m.i }); }
      if (it.mp) { a.mp = Math.min(s.mmp, a.mp + it.mp); log.push({ a: 'mp', s: 'p', v: it.mp, sp: m.i }); }
    } else if (m.c === 'special') {
      a.ip = 0;
      const ds = alive.map(i => this.phys(s.atk * 1.8, en[i].def)[0]);
      log.push({ a: 'spc', s: 'p', t: alive, d: ds });
      alive.forEach((i, k) => hurt(i, ds[k]));
    } else if (m.c === 'flee') {
      const avg = alive.reduce((t, i) => t + en[i].agi, 0) / Math.max(1, alive.length);
      const ok = this.rand() < Math.max(0.2, Math.min(0.9, 0.5 + (s.agi - avg) * 0.03));
      log.push({ a: 'flee', ok });
      if (ok) return 'flee';
    }
    return null;
  }
  victory(p, B) {
    const a = p.acc; let xp = 0, gold = 0; const drops = {};
    for (const e of B.en) {
      const M = S.MON[e.k]; xp += M.xp; gold += M.gold;
      if (!B.boss && this.rand() < 0.12) drops.potion = (drops.potion || 0) + 1;
    }
    let capped = false;
    if (this.o.earnCap) {                       // Tageslimit für NEORINTH-Beute (gegen Bots)
      const cap = this.o.earnCap(p), d = new Date(this.now()).toISOString().slice(0, 10);
      if (!a.earn || a.earn.d !== d) a.earn = { d, n: 0 };
      const allow = Math.max(0, cap - a.earn.n);
      if (gold > allow) { gold = allow; capped = true; }
      a.earn.n += gold;
    }
    a.xp += xp; a.gold += gold;
    for (const k in drops) a.inv[k] = (a.inv[k] || 0) + drops[k];
    const ups = [];
    while (a.xp >= S.xpNeed(a.lv)) { a.xp -= S.xpNeed(a.lv); a.lv++; ups.push(a.lv); }
    if (ups.length) { const s = S.stats(a); a.hp = s.mhp; a.mp = s.mmp; }
    if (B.boss) { a.flags.boss = 1; this.ev('boss', p); }
    for (const lv of ups) this.ev('level', p, lv);
    return { r: 'win', xp, gold, drops, ups, boss: !!B.boss, capped };
  }

  // ---- PvP-Duell ----
  invite(p, m, kind) {
    const q = this.P.get(m.to);
    if (!q || q === p || q.map !== p.map) return this.tx(p, { t: 'toast', text: 'Dieser Spieler ist nicht in der Nähe.' });
    if (p.acc.guest || q.acc.guest) return this.tx(p, { t: 'toast', text: 'Handel und Duelle gibt es nur mit verbundener Wallet.' });
    if (this.busy(p) || this.busy(q)) return this.tx(p, { t: 'toast', text: 'Gerade nicht möglich.' });
    q.inv = q.inv || {}; q.inv[kind + p.id] = this.now();
    this.tx(q, { t: kind + '_inv', from: p.id, name: p.acc.name });
    this.tx(p, { t: 'toast', text: kind === 'duel' ? 'Herausforderung gesendet.' : 'Handelsanfrage gesendet.' });
  }
  accept(p, m, kind) {
    const q = this.P.get(m.from), t = p.inv && p.inv[kind + m.from];
    if (p.inv) delete p.inv[kind + m.from];
    if (!t || this.now() - t > 60000 || !q || q.map !== p.map) { this.tx(p, { t: 'toast', text: 'Die Anfrage ist abgelaufen.' }); return null; }
    if (!m.ok) { this.tx(q, { t: 'toast', text: p.acc.name + ' lehnt ab.' }); return null; }
    if (this.busy(p) || this.busy(q)) { this.tx(p, { t: 'toast', text: 'Gerade nicht möglich.' }); return null; }
    return q;
  }
  on_duel_req(p, m) { this.invite(p, m, 'duel'); }
  on_duel_resp(p, m) {
    const q = this.accept(p, m, 'duel'); if (!q) return;
    const mk = x => { const s = S.stats(x.acc); return { id: x.id, name: x.acc.name, lv: x.acc.lv, cls: x.acc.cls, crit: s.crit, hp: s.mhp, mhp: s.mhp, mp: s.mmp, mmp: s.mmp, ip: 0, atk: s.atk, def: s.def, agi: s.agi, int: s.int }; };
    const D = { A: mk(q), B: mk(p), cmd: {}, round: 0, timer: null, done: false };
    q.duel = p.duel = D;
    for (const [me, op] of [['A', 'B'], ['B', 'A']]) {
      const x = this.P.get(D[me].id);
      this.tx(x, { t: 'battle', kind: 'pvp', en: [{ k: 'hero', n: D[op].name, hp: D[op].hp, mx: D[op].mhp, col: this.P.get(D[op].id).col, cls: D[op].cls, sex: this.P.get(D[op].id).acc.sex, hair: this.P.get(D[op].id).acc.hair }], me: this.duelMe(x, D[me]), x: x.x, y: x.y });
    }
    this.pbusy(p); this.pbusy(q);
    this.duelTimer(D);
  }
  duelMe(x, d) { return { ...this.me(x), hp: d.hp, mhp: d.mhp, mp: d.mp, mmp: d.mmp, ip: d.ip }; }
  duelTimer(D) {
    if (D.timer) this.clrT(D.timer);
    D.timer = this.setT(() => {
      D.timer = null; if (D.done) return;
      for (const k of ['A', 'B']) if (!D.cmd[k]) D.cmd[k] = { c: 'guard' };
      this.duelResolve(D);
    }, 30000);
  }
  duelCmd(p, m) {
    const D = p.duel, side = D.A.id === p.id ? 'A' : 'B', me = D[side];
    if (D.cmd[side]) return;
    const bad = this.validCmd(m, me, me.mp, me.ip, {}, true);
    if (bad) return this.tx(p, { t: 'toast', text: bad });
    D.cmd[side] = { c: m.c, s: m.s };
    this.tx(p, { t: 'bwait' });
    if (D.cmd.A && D.cmd.B) this.duelResolve(D);
  }
  duelResolve(D) {
    if (D.done) return;
    const log = [], order = ['A', 'B'].map(k => ({ k, v: D[k].agi + this.rand() * 4 })).sort((x, y) => y.v - x.v);
    let loser = null;
    for (const { k } of order) {
      if (loser) break;
      const me = D[k], o = k === 'A' ? 'B' : 'A', op = D[o], c = D.cmd[k], og = D.cmd[o].c === 'guard';
      const hit = d => { if (og) d = Math.max(1, Math.round(d / 2)); op.hp = Math.max(0, op.hp - d); this.gainIp(op, d, op.mhp); if (op.hp <= 0) { loser = o; log.push({ a: 'die', t: o }); } return d; };
      if (c.c === 'surrender') { log.push({ a: 'sur', s: k }); loser = k; break; }
      if (c.c === 'guard') log.push({ a: 'grd', s: k });
      else if (c.c === 'attack') { const [d, cr] = this.phys(me.atk, op.def, me.crit); log.push({ a: 'hit', s: k, t: o, d: 0, c: cr }); log[log.length - 1].d = hit(d); }
      else if (c.c === 'special') { me.ip = 0; const [d] = this.phys(me.atk * 1.8, op.def); const e = { a: 'spc', s: k, t: [o], d: [0] }; log.push(e); e.d[0] = hit(d); }
      else if (c.c === 'spell') {
        const sp = S.SPELLS[c.s]; me.mp -= sp.mp;
        if (c.s === 'heal') { const v = Math.round(me.mhp * 0.45 + me.int); me.hp = Math.min(me.mhp, me.hp + v); log.push({ a: 'heal', s: k, v, sp: 'heal' }); }
        else { const d = this.mag(c.s === 'bolt' ? me.int * 1.1 + 6 : me.int * 1.6 + 8, op.def); const e = { a: 'mag', s: k, sp: c.s, t: [o], d: [0] }; log.push(e); e.d[0] = hit(d); }
      }
    }
    D.cmd = {}; D.round++;
    if (loser) return this.endDuel(D, loser === 'A' ? 'B' : 'A', null, log);
    for (const k of ['A', 'B']) {
      const x = this.P.get(D[k].id), o = k === 'A' ? 'B' : 'A';
      this.tx(x, { t: 'bturn', log: this.persp(log, k), en: [D[o].hp], me: this.duelMe(x, D[k]), end: null });
    }
    this.duelTimer(D);
  }
  persp(log, k) {
    const f = v => v === k ? 'p' : (v === 'A' || v === 'B') ? 0 : v;
    return log.map(e => ({ ...e, s: f(e.s), t: Array.isArray(e.t) ? e.t.map(f) : f(e.t) }));
  }
  endDuel(D, winner, why, log) {
    if (D.done) return; D.done = true;
    if (D.timer) this.clrT(D.timer);
    for (const k of ['A', 'B']) {
      const x = this.P.get(D[k].id), o = k === 'A' ? 'B' : 'A';
      if (!x) continue;
      x.duel = null;
      if (k === winner) x.acc.pvp.w++; else x.acc.pvp.l++;
      this.dirty(x);
      this.tx(x, { t: 'bturn', log: log ? this.persp(log, k) : [], en: [D[o].hp], me: this.me(x), end: { r: k === winner ? 'win' : 'lose', pvp: true, why: why || null, opp: D[o].name } });
      this.pbusy(x);
    }
  }

  // ---- Handel ----
  on_trade_req(p, m) { this.invite(p, m, 'trade'); }
  on_trade_resp(p, m) {
    const q = this.accept(p, m, 'trade'); if (!q) return;
    const T = { a: q.id, b: p.id, off: { [q.id]: { i: {}, g: 0 }, [p.id]: { i: {}, g: 0 } }, ok: {} };
    p.trade = q.trade = T;
    this.tx(q, { t: 'trade_open', name: p.acc.name });
    this.tx(p, { t: 'trade_open', name: q.acc.name });
    this.pbusy(p); this.pbusy(q);
    this.tstate(T);
  }
  tstate(T) {
    for (const [me, op] of [[T.a, T.b], [T.b, T.a]])
      this.tx(this.P.get(me), { t: 'trade_st', mine: T.off[me], theirs: T.off[op], okMine: !!T.ok[me], okTheirs: !!T.ok[op] });
  }
  cleanOffer(p, m) {
    const out = {}, a = p.acc, src = (m && typeof m.i === 'object' && m.i) || {};
    const keys = Object.keys(src); if (keys.length > 12) return null;
    for (const k of keys) {
      const it = S.ITEMS[k], n = clampInt(src[k], 1, 999);
      if (!it || it.trade === false || n === null || !(a.inv[k] >= n)) return null;
      out[k] = n;
    }
    const g = this.o.noTradeGold ? 0 : clampInt(m.g === undefined ? 0 : m.g, 0, a.gold);
    if (g === null) return null;
    return { i: out, g };
  }
  on_trade_offer(p, m) {
    const T = p.trade; if (!T) return;
    const o = this.cleanOffer(p, m);
    if (!o) return this.tx(p, { t: 'toast', text: 'Ungültiges Angebot.' });
    T.off[p.id] = o; T.ok = {}; this.tstate(T);
  }
  on_trade_ok(p) {
    const T = p.trade; if (!T) return;
    T.ok[p.id] = 1;
    if (!(T.ok[T.a] && T.ok[T.b])) return this.tstate(T);
    const A = this.P.get(T.a), B = this.P.get(T.b);
    const oa = this.cleanOffer(A, T.off[T.a]), ob = this.cleanOffer(B, T.off[T.b]);
    if (!oa || !ob) { T.ok = {}; this.tx(A, { t: 'toast', text: 'Angebot nicht mehr gültig.' }); this.tx(B, { t: 'toast', text: 'Angebot nicht mehr gültig.' }); return this.tstate(T); }
    const move = (from, to, o) => {
      for (const k in o.i) { from.acc.inv[k] -= o.i[k]; if (from.acc.inv[k] <= 0) delete from.acc.inv[k]; to.acc.inv[k] = (to.acc.inv[k] || 0) + o.i[k]; }
      from.acc.gold -= o.g; to.acc.gold += o.g;
    };
    move(A, B, oa); move(B, A, ob);
    A.trade = B.trade = null;
    for (const x of [A, B]) { this.dirty(x); this.tx(x, { t: 'me', me: this.me(x) }); this.tx(x, { t: 'trade_end', ok: true, why: 'Handel abgeschlossen!' }); this.pbusy(x); }
    this.ev('trade', A, B);
  }
  // ---- Post ----
  findAcc(name) {
    const n = String(name || '').trim().toLowerCase(); if (!n) return null;
    return (this.o.accounts ? this.o.accounts() : []).find(a => a && !a.guest && a.name && a.name.toLowerCase() === n) || null;
  }
  online(acc) { for (const q of this.P.values()) if (q.in && q.acc === acc) return q; return null; }
  postBox(p) {
    const a = p.acc, P = S.POST, day = 864e5;
    a.mail = a.mail || [];
    const box = a.mail.slice().reverse().map(l => ({ id: l.id, from: l.from, subj: l.subj, text: l.text, items: l.items || {}, t: l.t, read: !!l.read, ret: !!l.ret,
      exp: l.ret ? null : l.t + P.days * day }));
    this.tx(p, { t: 'post', box, porto: P.porto, max: P.items, subj: P.subj, text: P.text });
  }
  deliver(to, letter) {
    to.mail = to.mail || []; to.mail.push(letter); this.ev('mail', { acc: to });
    const q = this.online(to);
    if (q) { this.tx(q, { t: 'toast', text: 'Neue Post von ' + letter.from + '!' }); this.tx(q, { t: 'me', me: this.me(q) }); if (q.ui === 'post') this.postBox(q); }
  }
  refund(acc, req) {   // reservierte Gegenstände zurück (Zahlung abgebrochen oder fehlgeschlagen)
    if (!acc || !req || req.kind !== 'mail') return;
    for (const k in req.letter.items) acc.inv[k] = (acc.inv[k] || 0) + req.letter.items[k];
    this.ev('mail', { acc }); const q = this.online(acc);
    if (q) { this.tx(q, { t: 'me', me: this.me(q) }); this.tx(q, { t: 'toast', text: 'Brief nicht verschickt, die Gegenstände sind wieder in deinem Beutel.' }); }
  }
  mailDone(from, req) {   // nach bezahltem Porto (oder ohne Porto) zustellen
    const to = this.findAcc(req.to), q = this.online(from);
    if (!to) return this.refund(from, req);
    this.deliver(to, req.letter);
    if (q) { this.tx(q, { t: 'me', me: this.me(q) }); this.tx(q, { t: 'toast', text: 'Brief an ' + to.name + ' verschickt.' }); this.tx(q, { t: 'post_sent' }); if (q.ui === 'post') this.postBox(q); }
  }
  on_mail_send(p, m) {
    const a = p.acc, P = S.POST, fail = text => this.tx(p, { t: 'toast', text });
    if (p.ui !== 'post' || this.busy(p) || a.guest) return;
    const subj = String(m.subj || '').trim().slice(0, P.subj), text = String(m.text || '').trim().slice(0, P.text);
    const items = {}; let n = 0;
    for (const k in (m.items && typeof m.items === 'object' ? m.items : {})) {
      const c = Math.floor(+m.items[k]); if (!(c > 0)) continue;
      const it = S.ITEMS[k]; if (!it || it.trade === false) return fail('Das kann man nicht verschicken.');
      if (!(a.inv[k] >= c)) return fail('So viele hast du nicht.');
      items[k] = c; if (++n > P.items) return fail('Höchstens ' + P.items + ' verschiedene Gegenstände pro Brief.');
    }
    if (!text && !n) return fail('Der Brief ist leer.');
    const to = this.findAcc(m.to);
    if (!to) return fail('Einen Helden mit diesem Namen gibt es nicht.');
    if (to === a) return fail('An dich selbst kannst du keinen Brief schicken.');
    if ((to.mail || []).length >= P.box) return fail('Der Briefkasten von ' + to.name + ' ist voll.');
    for (const k in items) { a.inv[k] -= items[k]; if (a.inv[k] <= 0) delete a.inv[k]; }   // reservieren
    const letter = { id: Math.floor(this.rand() * 2e9).toString(36) + this.now().toString(36), from: a.name, subj: subj || '(ohne Betreff)', text, items, t: this.now(), read: 0 };
    const req = { kind: 'mail', price: P.porto, label: 'Porto: Brief an ' + to.name, to: to.name, letter };
    this.dirty(p); this.tx(p, { t: 'me', me: this.me(p) });
    if (n && this.o.charge) return this.o.charge(p, req);
    this.mailDone(a, req);
  }
  letter(p, id) { return (p.acc.mail || []).find(l => l.id === id); }
  on_mail_read(p, m) { const l = p.ui === 'post' && this.letter(p, m.id); if (l && !l.read) { l.read = 1; this.dirty(p); this.tx(p, { t: 'me', me: this.me(p) }); } }
  on_mail_take(p, m) {
    const l = p.ui === 'post' && !this.busy(p) && this.letter(p, m.id); if (!l) return;
    let got = 0; for (const k in (l.items || {})) { if (!S.ITEMS[k]) continue; p.acc.inv[k] = (p.acc.inv[k] || 0) + l.items[k]; got++; }
    l.items = {}; l.read = 1; this.dirty(p);
    this.tx(p, { t: 'me', me: this.me(p) }); if (got) this.tx(p, { t: 'toast', text: 'Gegenstände in den Beutel gelegt.' });
    this.postBox(p);
  }
  on_mail_del(p, m) {
    const a = p.acc, l = p.ui === 'post' && this.letter(p, m.id); if (!l) return;
    if (Object.keys(l.items || {}).length) return this.tx(p, { t: 'toast', text: 'Nimm zuerst die Gegenstände heraus.' });
    a.mail = a.mail.filter(x => x !== l); this.dirty(p); this.postBox(p);
  }
  postSweep() {   // nach 30 Tagen: Gegenstände zurück an den Absender, leere Briefe weg
    const lim = this.now() - S.POST.days * 864e5;
    for (const a of (this.o.accounts ? this.o.accounts() : [])) {
      if (!a || !a.mail || !a.mail.length) continue;
      const keep = [];
      for (const l of a.mail) {
        if (l.ret || l.t > lim) { keep.push(l); continue; }
        const back = Object.keys(l.items || {}).length && this.findAcc(l.from);
        if (back) this.deliver(back, { id: l.id + 'r', from: 'Post', subj: 'Zurück: ' + l.subj, text: 'Dein Brief an ' + a.name + ' wurde 30 Tage lang nicht abgeholt. Die Gegenstände kommen zurück.', items: l.items, t: this.now(), read: 0, ret: 1 });
      }
      if (keep.length !== a.mail.length) { a.mail = keep; this.ev('mail', { acc: a }); const q = this.online(a); if (q && q.ui === 'post') this.postBox(q); }
    }
  }
  on_trade_cancel(p) { if (p.trade) this.closeTrade(p.trade, p.acc.name + ' hat den Handel abgebrochen.'); }
  closeTrade(T, why) {
    for (const id of [T.a, T.b]) { const x = this.P.get(id); if (x && x.trade === T) { x.trade = null; this.tx(x, { t: 'trade_end', ok: false, why }); this.pbusy(x); } }
  }

  // ---- Chat & Rangliste ----
  on_chat(p, m) {
    const now = this.now();
    if (now - p.lastChat < 1200 || typeof m.text !== 'string') return;
    const text = m.text.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 120);
    if (!text) return;
    p.lastChat = now;
    this.ball({ t: 'chat', id: p.id, name: p.acc.name, text, m: p.map });
  }
  on_rank(p) {
    const all = (this.o.accounts ? this.o.accounts() : [p.acc]).filter(a => a && !a.guest && a.name);
    const lv = all.slice().sort((a, b) => b.lv - a.lv || b.xp - a.xp).slice(0, 10).map(a => [a.name, a.lv]);
    const pv = all.filter(a => a.pvp && a.pvp.w + a.pvp.l > 0).sort((a, b) => b.pvp.w - a.pvp.w || a.pvp.l - b.pvp.l).slice(0, 10).map(a => [a.name, a.pvp.w, a.pvp.l]);
    this.tx(p, { t: 'rank', lv, pvp: pv });
  }
}
S.Engine = Engine;
G.NEO = S;
})(typeof window !== 'undefined' ? window : globalThis);
