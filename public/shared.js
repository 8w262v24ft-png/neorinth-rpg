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
  isword:  { n: 'Wurzelklinge',    t: 'wpn', atk: 15, price: 0,   d: 'Angriff +15' },
  cloth:   { n: 'Stoffhemd',        t: 'arm', def: 1,  price: 5,   d: 'Abwehr +1' },
  leather: { n: 'Lederrüstung',     t: 'arm', def: 4,  price: 50,  d: 'Abwehr +4' },
  chain:   { n: 'Kettenhemd',       t: 'arm', def: 8,  price: 150, d: 'Abwehr +8' },
  key:     { n: 'Höhlenschlüssel', t: 'key', price: 0, trade: false, d: 'Öffnet eine Tür' },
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
  pilz:   { n: 'Pilzling',       hp: 34,  atk: 14, def: 5,  agi: 6,  xp: 18,  gold: 11 },
  spinne: { n: 'Moosspinne',     hp: 30,  atk: 16, def: 4,  agi: 15, xp: 20,  gold: 12 },
  ranke:  { n: 'Würgeranke',     hp: 52,  atk: 18, def: 8,  agi: 4,  xp: 28,  gold: 16 },
  boss:   { n: 'Wurzelwächter', hp: 300, atk: 24, def: 10, agi: 8,  xp: 200, gold: 150 },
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
  pos: { m: 'town', x: 14, y: 15, d: 'd' }, pvp: { w: 0, l: 0 }, paid: {}, mail: [], inn: null,
});
// Post: Briefkasten vor dem Gasthaus (Feld P). Porto nur mit Gegenständen (in 0,001 NEORINTH), Briefe liegen 30 Tage
S.POST = { porto: 5, items: 3, days: 30, subj: 40, text: 600, box: 30 };
S.innPrice = lv => 5 + lv * 3;

// ---------------- Karten ----------------
const TOWN = [
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  'T........f....H.....f........T',
  'T..HHHHH......HH.........H.H.T',
  'T.HHHHHHH...HHHHH..f...HHHHH.T',
  'T.HHHHHHH.fHHHHHHH.....HHHHHHT',
  'THHHHHHHH..HHHHHHH....HHHHHH.T',
  'THHHHHHHH..HHHHHHH....HHHHHHHT',
  'THHHH2HHHP.HHH6HHH....HHH4HHHT',
  'T,,,,,,,,,,,,,,,,,,,,,,,,,,,,T',
  'T.......,.....,,.......N.....T',
  'T..f....,.__________.......f.T',
  'T...N...,.___~~~~___.........T',
  'T.......,.___~~~~___.........T',
  'T.f.....,._Q_~~~~___.........T',
  'T.......,.__________.........T',
  'T.......,.....,,........H.H..T',
  'THHHHH..,.....,,......HHHHH..T',
  'THHHHH..,.....,,.....HHHHHHH.T',
  'THHHHH..,.....,,.....HHHHHH..T',
  'THHHHH..,.....,,.....HHHHHH..T',
  'THH5HH..,.....,,.....HHH3HHH.T',
  'T..,....,.....,,........,....T',
  'T..,,,,,,,,,,,,,,,,,,,,,,....T',
  'TFFFFFFFFFFF..,,..FFFFFFFFFFFT',
  'T....f........,,........f....T',
  'TTTTTTTTTTTTTT11TTTTTTTTTTTTTT',
];
const INN = [   // Erdgeschoss, passt zum Bild sprites/gasthaus_innen.jpg: Regale oben, Wirtin hinter der Theke, Treppe nach oben (2), vier Tische, zwei Schränke
  '###########',
  '#kk#####kk#',
  '#kkccIcckk#',
  '#wwwwwwww2#',
  '#wtwwwwwww#',
  '#wtwwwwwww#',
  '#wtwwwwwtw#',
  '#kwwwwwwwk#',
  '#kwwwwwwwk#',
  '#####1#####',
];
const INN2 = [   // Obergeschoss: Flur mit Zimmertüren (2, jede führt ins eigene Zimmer), Gästebuch (G), Treppe nach unten (1)
  '###########',
  '##2#2#2#2##',
  '#wwwwwwwww#',
  '#kwwwwGwwk#',
  '#####1#####',
];
const ROOM = [   // Gästezimmer: Vorlage für jedes private Zimmer ('room#<Heldenname>'), Bett, Tisch, Schrank
  '#########',
  '#b#####k#',
  '#bwwwwwk#',
  '#wwwtwww#',
  '#wwwwwww#',
  '####1####',
];
S.ROOM_MAX = 8;   // Personen pro Zimmer (Mieter + Besuch)
const SHOP = [   // passt zum Bild sprites/laden_innen.jpg (Regale oben und an den Seiten, Theke, zwei Tische)
  '###########',
  '#kk#####kk#',
  '#kkccScckk#',
  '#wwwwwwwww#',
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
  '#ooccWccaa#',
  '#wwwwwwwww#',
  '#kwwwwwwwk#',
  '#kwwwwwwwk#',
  '#wwwwwwwww#',
  '#kwwwwwwwk#',
  '#kwwwwwwwk#',
  '#####1#####',
];
const HOUSE = [   // passt zum Raumbild wohnhaus_innen (11x9): Rückwand Reihe 0-1, Bett (1,2-3), Regal (8,2), Truhe (9,2), Tisch auf Teppich (4,4), Regale (1,7)/(9,7)
  '###########',
  '###########',
  '#bwwwwwwkC#',
  '#bwwwwwwww#',
  '#wwwtwwwww#',
  '#wwwwwNwww#',
  '#wwwwwwwww#',
  '#kwwwwwwwk#',
  '#####1#####',
];
const CHURCH = [   // Kapelle, passt zum Raumbild sprites/kirche_innen (11x9): Rückwand Reihe 0-1, Altar (4-6,2), Kerzenständer (1,2)/(9,2)/(1,7)/(9,7), Bänke (2-3,4-5)/(7-8,4-5)
  '###########',
  '###########',
  '#kwwkkkwwk#',
  '#wwwwwwwww#',
  '#wkkwwwkkw#',
  '#wkkwwwkkw#',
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
function genHain() {   // Smaragdforst: dichter Wald westlich des Hirschentals, Bach mit Brücken, Lichtungen mit Truhen
  const w = 40, h = 30, g = [];
  let s = 7654321;
  const r = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
  for (let y = 0; y < h; y++) g.push(new Array(w).fill('.'));
  const L = []; for (let i = 0; i < 144; i++) L.push(r());
  const nz = (x, y) => {
    const u = x / 3.2, v = y / 3.2, i = u | 0, j = v | 0, fu = u - i, fv = v - j;
    const q = (a, b) => L[(b % 12) * 12 + (a % 12)];
    return (q(i, j) * (1 - fu) + q(i + 1, j) * fu) * (1 - fv) + (q(i, j + 1) * (1 - fu) + q(i + 1, j + 1) * fu) * fv;
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (nz(x, y) > 0.48) g[y][x] = 'T'; else if (r() < 0.12) g[y][x] = 'f'; }
  for (let y = 0; y < 9; y++) for (let x = 0; x < 13; x++) if (Math.hypot(x - 4, (y - 3) * 1.2) < 6 && r() < 0.8) g[y][x] = '^';   // Felsen im Nordwesten
  for (let y = 0; y < h; y++) { const cx = Math.round(24 + Math.sin(y * 0.4) * 2); g[y][cx] = '~'; g[y][cx + 1] = '~'; }   // Bach
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (x < 1 || y < 1 || x > w - 2 || y > h - 2) g[y][x] = 'T';
  const set = (x, y, ch) => { const c = g[y][x]; if (c === 'C') return; g[y][x] = c === '~' || c === '=' ? '=' : ch; };
  const carve = pts => { for (let i = 1; i < pts.length; i++) { let [x, y] = pts[i - 1]; const [x2, y2] = pts[i]; set(x, y, ','); while (x !== x2) { x += Math.sign(x2 - x); set(x, y, ','); } while (y !== y2) { y += Math.sign(y2 - y); set(x, y, ','); } } };
  const clear = (cx, cy, rad) => { for (let y = cy - rad; y <= cy + rad; y++) for (let x = cx - rad; x <= cx + rad; x++) if (x > 0 && y > 0 && x < w - 1 && y < h - 1 && Math.hypot(x - cx, y - cy) <= rad + 0.3 && g[y][x] !== '~' && g[y][x] !== ',' && g[y][x] !== '=') g[y][x] = r() < 0.25 ? 'f' : '.'; };
  carve([[38, 15], [30, 15], [30, 8], [17, 8], [17, 20], [9, 20], [9, 12]]);
  carve([[17, 20], [17, 24], [32, 24]]);
  carve([[30, 15], [34, 15], [34, 4]]);
  clear(9, 11, 2); clear(32, 24, 2); clear(34, 4, 2); clear(17, 14, 2);
  g[15][39] = '>'; g[10][9] = 'C'; g[24][33] = 'C'; g[3][34] = 'C';
  return g.map(row => row.join(''));
}
const OVER = [   // erzeugt von tools/over_layout.py (nach der Gebietskarte Hirschental)
  'TTTTTTTTTTTTTTTTTTTTTT^^^^^^^~~^^^^^^^^^^^^^^^^^^^^^^^^^^^^^',
  'TTTTTTTTTTTTTTTTTTTTTT^^^^^^~~~^^^^^^^^^^^^^^^^^^^^^^^^^^^^^',
  'TTTTTTTTTTTTTTTTTTTTTT^^^..~~~^^^^^^^^.^^^^^^^^^^^^^^^^^^^^^',
  'TTTTTTTTTTTTTTTTTTTTTT^....~~^^^^.^^fT.^^^^^^^^^^^^^^^^^^^^^',
  'TTTTTTTTTTTTTTTTTTTTT.TT.T~~^^^^^.....^^^^^.^^^^^^^^^^^^^^^^',
  'TTTTTTTTTTTTTTTTTTT..T..T~~~^...TTT...^^^^^..^^^^^^^^^^^^^^^',
  'TTTTTTTTTTTTTTTTTTT.....~~~T........TTf^^.T.^^^^.^^^^^^^^^^^',
  'TTTTTTTTTTTTTTTTTT.....f~~......TT.TT..T.~~~~^^..^^^^^^^^^^^',
  'TTTTTTTTTTTTTTT.T....T.~~~T......TTTTT...~~~~.ff^^^..^^^^^^^',
  'TTTTTTTTTTTTTTT.......~~~..,,,,,,,,,,,,,........^^...^^^^^^^',
  'TTTTTTTTTTTTT....V....~=,,,,,....ff.www,,,.f........TT^^^^^^',
  'TTTTTTTTTTTTT...,,,,,,==....,f......wwww.,,.........TT^^^^^^',
  'TTTTTTTTTTTTT.T,,....~~~T...U.......ww,,,,,.....f..T.^^^^^^^',
  'TTTTTTTTTTTT.T.,....~~T...........,,,,,T.,V........^^^^^^^^^',
  'TT<,,,TTTTT.T..,...~~~..........f,,.....ww,wwww...^^^^^^^^^^',
  'TTTTT,,....C.T,,f.~~~..f....T...,,......ww,,www..^^^^^^^^^^^',
  'TTTTTT.,f.T.TT,..~~~..........,,,......Twww,www..^^^^^^^^^^^',
  'TTTTTT.,T.TT..,..~~T.........,,f.fT.T......,..T..^^^^^^^^^^^',
  'TTTTT..Of....,,.~~T....T.f..,,.TTTTTTTTT...,,.T^^^^^^^^^^^^^',
  'TTTTTT.,..T..,..~~..^^T...f,,.TTTT.TT....TTT,TT^^^^^^^^^^^^^',
  'TTT....,,....,..~~f.~~.....,fTTTT.TT.TTTTT..Y..TTT.^^^^^^^^^',
  'TTTTTT.T,,...,..~~~.~~,T..,,.TTT.C..TTTT....,.^^^^^^^^^^^^^^',
  'TTTTTTTTT,.f~,,..~~~..,,,,,...TTT.TTTTTT.f.,,...TT^^^^^^^^^^',
  'TTTTTTTT.,.~~~,...~~~....,....TTT.TT~~~~~~~=~....^^^^^^^^^^^',
  'TTTTTTT..,,.~.,..f.~~~...,.......=~~~T.....,...^^^^^^^^^^^^^',
  'TTTTTTT...,,..,,..f.~~~..,..TT~~~...T...,,,,...^^^^^^^^^^^^^',
  'TTTTTTT...T,.T.,f....~~~.,..~~~........,,....f.T^^^^^^^^^^^^',
  'TTTTTTTT...,,..,......~~T,~~~.T......,,,wwwwwf...^^^^^^^^^^^',
  'TTTTTTTT....,,,ZZ.....~~~=~..Vf...,,,,.wwwwww..^^^^^^^^^^^^^',
  'TTTTTTTT......fZZ,,,,,,==,,,,,,,,,w....wwwwww.^^^^^^^^^^^^^^',
  'TTTTTTT.TTTTTTT.,,.....~~T..w,wwwww......wwww^^^^^^^^^^^^^^^',
  'TTTTTT.TTTTTTTT..,,A...~~~TTT,,TT...TTTT.www^^^^^^^^^^^^^^^^',
  'TTTTTT..TTTT.TT.........~~TT..,..........^^^^^^^^^^^^^^^^^^^',
  'TTTTT..TTT..T.T.........~~....K.......T^^^^^^^^^^^^^^^^^^^^^',
  'TTTTTTTTTTTTT.Tf....T..T~~TTT...TT.TTTTTTTTTTTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTTTTTTTTTTTT~~TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTTTTTTTTTTT~~~.TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTTTTTTTTTTT~~TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTTTTTTTTTTT~~TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  'TTTTTTTTTTTTTTTTTTTTTT~~~TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
];
const MAPS_ = {
  town: {
    name: 'Elmsfeld', rows: TOWN, enc: null,
    exits: { '1': { m: 'over', x: 17, y: 29, d: 'r' }, '2': { m: 'inn', x: 5, y: 8, d: 'u' }, '3': { m: 'shop', x: 5, y: 8, d: 'u' },
      '4': { m: 'smith', x: 5, y: 8, d: 'u' }, '5': { m: 'house', x: 5, y: 7, d: 'u' }, '6': { m: 'church', x: 5, y: 7, d: 'u' } },
    talk: {
      '4,11': 'Die Wurzelhöhlen liegen im Osten unter dem alten Baum. Man sagt, ein Hebel öffne ihre Tore.',
      '23,9': 'Andere Abenteurer handeln gern. Tippe im Menü auf »Spieler«, um zu handeln oder ein Duell zu fordern.',
      '11,13': 'Älteste: Der Wurzelwächter ist erwacht! Rüste dich bei Schmied und Händler aus und besiege ihn.',
    },
  },
  over: {
    name: 'Hirschental', rows: OVER, enc: 'over',
    exits: { 'Z': { m: 'town', x: 14, y: 24, d: 'u' }, 'Y': { m: 'dun', x: 4, y: 18, d: 'u' }, '<': { m: 'hain', x: 38, y: 15, d: 'l' } },
    talk: {   // Orte nach der Gebietskarte (noch nicht betretbar)
      '17,10': 'Hohenfurt. Das Dorf an der Furt hat seine Tore noch geschlossen. Bald kannst du es besuchen.',
      '42,13': 'Goldweide. Hinter dem Zaun wogen die Kornfelder. Das Dorf ist noch nicht zu betreten.',
      '29,28': 'Mühlenfeld. Die Windmühle knarrt im Wind. Das Dorf ist noch nicht zu betreten.',
      '7,18': 'Grenzwacht. Der alte Wachturm blickt nach Westen über den Smaragdforst.',
      '28,12': 'Ruine Falkenruh. Zwischen den Mauerresten pfeift der Wind.',
      '19,31': 'Florias Schrein. Ein stiller Ort, frische Blüten liegen auf dem Altar.',
      '30,33': 'Die Hirschkrypta. Schwere Steine versperren den Eingang.',
    },
  },
  inn: { name: 'Gasthaus »Zum Hirschen«', rows: INN, enc: null, exits: { '1': { m: 'town', x: 5, y: 8, d: 'd' }, '2': { m: 'inn2', x: 5, y: 3, d: 'u' } }, talk: {} },
  inn2: { name: 'Gasthaus · Obergeschoss', rows: INN2, enc: null, exits: { '1': { m: 'inn', x: 9, y: 4, d: 'd' }, '2': { m: 'room', x: 4, y: 4, d: 'u' } }, talk: {} },
  room: { name: 'Gästezimmer', rows: ROOM, enc: null, exits: { '1': { m: 'inn2', x: 4, y: 2, d: 'd' } }, talk: {} },
  shop: { name: 'Händler', rows: SHOP, enc: null, exits: { '1': { m: 'town', x: 24, y: 21, d: 'd' } }, talk: {} },
  church: { name: 'Kapelle', rows: CHURCH, enc: null, exits: { '1': { m: 'town', x: 14, y: 8, d: 'd' } }, talk: {} },
  smith: { name: 'Schmiede', rows: SMITH, enc: null, exits: { '1': { m: 'town', x: 25, y: 8, d: 'd' } }, talk: {} },
  house: { name: 'Wohnhaus', rows: HOUSE, enc: null, exits: { '1': { m: 'town', x: 3, y: 21, d: 'd' } },
    talk: { '6,5': 'Mein Mann ist mit der Karawane unterwegs. Nimm dir ruhig etwas aus der Truhe, du hast es nötiger.' } },
  hain: {
    name: 'Smaragdforst', rows: genHain(), enc: 'hain',
    exits: { '>': { m: 'over', x: 3, y: 14, d: 'r' } },
    talk: {},
  },
  dun: {
    name: 'Wurzelhöhlen', rows: DUN, enc: 'dun',
    exits: { '1': { m: 'over', x: 44, y: 21, d: 'd' } },
    talk: {},
  },
};
// Private Zimmer: jede Karte 'room#<Heldenname>' ist eine eigene Kopie der Vorlage 'room' (beliebig viele Mieter, keine Engpässe)
S.isHome = m => typeof m === 'string' && m.startsWith('room#');
// Gasthäuser: jedes hat sein Erdgeschoss (down), Obergeschoss mit Gästebuch (up) und eigene Zimmer 'room#<Gasthaus>#<Held>'
S.INNS = { hirsch: { name: 'Gasthaus »Zum Hirschen«', town: 'Elmsfeld', down: 'inn', up: 'inn2' } };
S.home = (at, name) => 'room#' + at + '#' + name;
S.homeOwner = m => { const q = m.split('#'); return q[q.length - 1]; };   // Heldennamen enthalten kein '#'
S.homeInn = m => { const q = m.split('#'); return q.length > 2 && S.INNS[q[1]] ? q[1] : 'hirsch'; };
S.innOf = m => { if (S.isHome(m)) return S.homeInn(m); for (const k in S.INNS) if (S.INNS[k].down === m || S.INNS[k].up === m) return k; return null; };
S.innLabel = at => S.INNS[at] ? S.INNS[at].name + ' in ' + S.INNS[at].town : '';
S.myHome = a => a && a.inn ? S.home(a.inn.at, a.name) : null;
S.base = m => S.isHome(m) ? 'room' : m;
S.MAPS = new Proxy(MAPS_, {
  get: (t, k) => Object.prototype.hasOwnProperty.call(t, k) ? t[k] : (S.isHome(k) ? t.room : undefined),
  has: (t, k) => k in t || S.isHome(k),
});
// Weltkarte (Kontinent Aurevar): Region je Karte; besuchte Regionen merkt sich der Held (acc.seen)
S.REGION = m => m === 'hain' ? 'smaragdforst' : 'hirschental';
S.REGION_NAME = { hirschental: 'Hirschental', smaragdforst: 'Smaragdforst' };
// Erkundung der Weltkarte: Raster aus 16-px-Zellen auf dem Kartenbild (1024x1536), als Hex-Bitfeld am Helden (acc.fog).
// Sichtbar wird nur, wo man schon war (Umkreis 2 Zellen); Orte erscheinen, wenn man sehr nah war; Gebietsnamen beim Betreten.
S.FOG = { w: 64, h: 96, cell: 16, r: 2 };
S.wmPos = (m, x, y) => {
  if (m === 'over') return { x: 544 + ((x + 0.5) * 25.6 - 380) * 0.115, y: 611 + ((y + 0.5) * 25.6 - 745) * 0.215 };   // Feld -> Gebietskarte -> Kontinent
  if (m === 'hain') return { x: 515 - (39 - x) * 3.4, y: 560 + (y - 15) * 3.6 };
  if (m === 'dun') return { x: 650, y: 525 };
  if (m === 'town') return { x: 544 + (x - 14) * 0.9, y: 611 + (y - 15) * 0.9 };
  return { x: 544, y: 611 };   // Häuser im Dorf Elmsfeld
};
S.PLACES = {   // Ortsnamen auf dem Kartenbild: Punkt und Fläche der Beschriftung
  hirschen: { n: 'Elmsfeld', x: 544, y: 611, b: [534, 596, 616, 626] }, muehlenfeld: { n: 'Mühlenfeld', x: 583, y: 638, b: [573, 623, 665, 653] },
  hohenfurt: { n: 'Hohenfurt', x: 596, y: 511, b: [586, 496, 670, 526] }, goldweide: { n: 'Goldweide', x: 629, y: 536, b: [619, 521, 705, 551] },
  quellhain: { n: 'Quellhain', x: 458, y: 457, b: [448, 442, 530, 472] }, eichenheim: { n: 'Eichenheim', x: 498, y: 482, b: [488, 467, 578, 497] },
  gruenwacht: { n: 'Grünwacht', x: 403, y: 555, b: [393, 540, 480, 570] }, farnfurt: { n: 'Farnfurt', x: 458, y: 590, b: [448, 575, 525, 605] },
};
S.REGION_LABEL = { hirschental: [525, 548, 690, 580], smaragdforst: [392, 494, 556, 526] };
// Gebietskarten (eigene Bilder, mittlere Ebene der Weltkarte): Umrechnung, Orte mit Beschriftung, eigenes Erkundungsraster
S.RMAPS = {
  hirschental: { w: 1536, h: 1024, cell: 32, r: 3, near: 70,
    pos: (m, x, y) => m === 'over' ? { x: (x + 0.5) * 25.6, y: (y + 0.5) * 25.6 } : m === 'dun' ? { x: 1135, y: 530 }
      : m === 'town' ? { x: 392 + (x - 14) * 2.5, y: 740 + (y - 15) * 2.5 } : S.REGION(m) === 'hirschental' && m !== 'hain' ? { x: 392, y: 740 } : null,
    places: [   // k = gemeinsamer Schlüssel mit S.PLACES (Kontinentkarte), b = Fläche der Beschriftung
      { k: 'hirschen', x: 380, y: 745, b: [300, 600, 560, 765] }, { k: 'muehlenfeld', x: 737, y: 745, b: [700, 670, 880, 765] },
      { k: 'hohenfurt', x: 400, y: 302, b: [380, 215, 600, 325] }, { k: 'goldweide', x: 1068, y: 362, b: [960, 290, 1210, 380] },
      { k: 'grenzwacht', n: 'Grenzwacht', x: 180, y: 470, b: [125, 410, 350, 520] }, { k: 'falkenruh', n: 'Ruine Falkenruh', x: 720, y: 350, b: [660, 300, 880, 400] },
      { k: 'hirschquell', n: 'Hirschquell', x: 520, y: 515, b: [460, 465, 690, 550] }, { k: 'wiesenwald', n: 'Wiesenwald', x: 870, y: 540, b: [720, 430, 1010, 600] },
      { k: 'wurzelhoehlen', n: 'Wurzelhöhlen', x: 1135, y: 530, b: [1040, 445, 1310, 565] }, { k: 'muehlenbach', n: 'Mühlenbach', x: 840, y: 640, b: [780, 620, 905, 660] },
      { k: 'florias', n: 'Florias Schrein', x: 490, y: 800, b: [400, 755, 595, 845] }, { k: 'hirschkrypta', n: 'Hirschkrypta', x: 765, y: 840, b: [720, 800, 935, 865] },
    ],
    always: [[30, 20, 460, 135], [1385, 5, 1530, 140], [1300, 735, 1520, 980], [30, 955, 370, 1000]],   // Titel, Kompass, Legende, Massstab
  },
};
S.PLACES_N = {}; for (const k in S.RMAPS) for (const o of S.RMAPS[k].places) if (o.n) S.PLACES_N[o.k] = o.n;
S.fogBits = hex => { const b = new Uint8Array(S.FOG.w * S.FOG.h / 8); if (typeof hex === 'string') for (let i = 0; i < b.length && i * 2 < hex.length; i++) b[i] = parseInt(hex.substr(i * 2, 2), 16) || 0; return b; };
S.fogHex = b => { let s = ''; for (const v of b) s += (v < 16 ? '0' : '') + v.toString(16); return s; };
S.fogHas = (b, i) => !!(b[i >> 3] & (1 << (i & 7)));
S.mapName = m => S.isHome(m) ? 'Zimmer von ' + S.homeOwner(m) : (S.MAPS[m] ? S.MAPS[m].name : '');
S.CHESTS = {
  'over:11,15': { gold: 60 },
  'over:33,21': { items: { potion: 2 } },
  'dun:13,2': { items: { isword: 1 } },
  'dun:24,16': { items: { key: 1 } },
  'dun:7,4': { items: { ether: 2 } },
  'house:9,2': { items: { potion: 2 } },
  'hain:9,10': { gold: 120 },
  'hain:33,24': { items: { potion: 3, ether: 1 } },
  'hain:34,3': { items: { ether: 2 } },
};
S.SHOPS = { S: { name: 'Händler', items: ['potion', 'ether'] }, W: { name: 'Schmied', items: ['bsword', 'ssword', 'leather', 'chain'] } };
S.BLOCK_START = [10, 11];
S.ENC = {
  overEasy: [['slime'], ['slime', 'slime'], ['wolf'], ['slime', 'wolf']],
  overHard: [['wolf', 'wolf'], ['hornet'], ['hornet', 'slime'], ['wolf', 'hornet'], ['hornet', 'hornet']],
  dun: [['bat'], ['bat', 'bat'], ['skel'], ['skel', 'bat'], ['golem'], ['skel', 'skel']],
  hain: [['pilz'], ['pilz', 'pilz'], ['spinne'], ['spinne', 'pilz'], ['ranke'], ['spinne', 'spinne'], ['ranke', 'pilz']],
};

S.tile = (m, x, y) => { const r = S.MAPS[m] && S.MAPS[m].rows[y]; return r ? r[x] : undefined; };
const SOLID = new Set('T~^#RHFcISWNQCLbktaoPGVUAOK'.split(''));
S.catOk = (X, Y) => { const c = (S.MAPS.town.rows[Y] || '')[X]; return c === ',' || c === '_'; };   // Katze: nur Wege und Platz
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
      gold: a.gold, inv: a.inv, wpn: a.wpn, arm: a.arm, flags: a.flags, pvp: a.pvp, guest: !!a.guest, seen: a.seen || [], fog: a.fog || '', fogr: a.fogr || {}, places: a.places || [], mail: (a.mail || []).filter(l => !l.read).length, frIn: (a.freqIn || []).length, tut: a.tut ? 1 : 0, inn: a.inn ? (a.inn.slept ? 2 : 1) : 0 };
  }
  others(p) { const r = []; for (const q of this.P.values()) if (q.in && q.map === p.map && q.id !== p.id) r.push(this.pub(q)); return r; }
  pbusy(p) { this.bmap(p.map, { t: 'pb', id: p.id, busy: this.busy(p) }, p.id); }
  dirty(p) { this.ev('dirty', p); }

  join(id, acc, send) {
    if (this.P.has(id)) this.leave(id);
    const def = S.newAcc(acc.name, acc.guest, acc.cls, acc.sex);
    for (const k in def) if (acc[k] === undefined) acc[k] = def[k];
    if (!Array.isArray(acc.seen)) acc.seen = [];
    acc.seen = acc.seen.map(r => r === 'smaragdhain' ? 'smaragdforst' : r);   // alte Karte
    if (!acc.seen.includes('hirschental')) acc.seen.push('hirschental');
    if (!Array.isArray(acc.places)) acc.places = [];
    if (acc.inn && !S.INNS[acc.inn.at]) acc.inn.at = 'hirsch';   // ältere Buchungen gehören zum Hirschen
    if (/^room\d?$/.test(acc.pos.m)) acc.pos = { m: 'inn2', x: 4, y: 2, d: 'd' };
    if (S.isHome(acc.pos.m) && acc.pos.m !== S.myHome(acc)) acc.pos = { m: S.INNS[S.homeInn(acc.pos.m)].up, x: 4, y: 2, d: 'd' };   // fremdes oder abgelaufenes Zimmer: in den Flur
    if (!S.MAPS[acc.pos.m] || !S.walk(acc.pos.m, acc.pos.x, acc.pos.y, acc.flags)) acc.pos = { m: 'town', x: 14, y: 15, d: 'd' };
    const s = S.stats(acc); acc.hp = Math.min(Math.max(1, acc.hp), s.mhp); acc.mp = Math.min(acc.mp, s.mmp);
    const p = { id, acc, send, map: acc.pos.m, x: acc.pos.x, y: acc.pos.y, d: acc.pos.d || 'd', in: true, col: colorOf(id),
      mb: 3, last: 0, safe: 4, lastChat: 0, blk: null, ui: null };
    if (p.map === 'dun') p.blk = acc.flags.plate ? [14, 9] : S.BLOCK_START.slice();
    this.P.set(id, p);
    this.tx(p, { t: 'init', id, me: this.me(p), m: p.map, x: p.x, y: p.y, d: p.d, blk: p.blk, players: this.others(p), cat: p.map === 'town' ? this.catPub() : undefined });
    this.bmap(p.map, { t: 'pj', p: this.pub(p) }, id);
    this.explore(p, true);
    if (acc.inn) this.gbChanged();
    const unread = (acc.mail || []).filter(l => !l.read).length;
    if (!acc.guest) { this.frNotify(p, true); const fi = (acc.freqIn || []).length; if (fi) this.tx(p, { t: 'toast', text: fi === 1 ? (acc.freqIn[0] + ' möchte dein Freund sein (Menü → Freunde).') : fi + ' Freundschaftsanfragen warten (Menü → Freunde).' }); }
    if (unread && !acc.guest) this.tx(p, { t: 'toast', text: unread === 1 ? 'Im Briefkasten vor dem Gasthaus liegt ein Brief für dich.' : 'Im Briefkasten vor dem Gasthaus liegen ' + unread + ' Briefe für dich.' });
    return p;
  }
  leave(id) {
    const p = this.P.get(id); if (!p) return;
    if (p.trade) this.closeTrade(p.trade, 'Der Handelspartner ist gegangen.');
    if (p.duel) this.endDuel(p.duel, p.id === p.duel.A.id ? 'B' : 'A', 'Der Gegner hat das Duell verlassen.');
    if (p.battle) { p.battle = null; }
    p.in = false; this.P.delete(id);
    if (S.isHome(p.map)) { if (S.homeOwner(p.map) === p.acc.name) this.ownerLeft(p, p.map); else this.roomChanged(p.map); }
    if (S.isHome(p.map) || p.acc.inn) this.gbChanged();
    this.bmap(p.map, { t: 'pl', id });
    if (!p.acc.guest) this.frNotify(p, false);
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
  // Katze in Elmsfeld: Server steuert sie, alle sehen sie an derselben Stelle (catTick alle 620 ms)
  catPub() { this.catInit(); const c = this.cat; return { x: c.x, y: c.y, d: c.d, s: c.s }; }
  catInit() {
    if (this.cat) return; const L = [];
    S.MAPS.town.rows.forEach((r, Y) => { for (let X = 0; X < r.length; X++) if (S.catOk(X, Y) && Math.abs(X - 14) + Math.abs(Y - 15) > 4) L.push([X, Y]); });
    const q = L[Math.floor(this.rand() * L.length) % L.length]; this.cat = { x: q[0], y: q[1], d: 'd', s: 1, rest: this.now() + 1500 };
  }
  catTick() {
    this.catInit(); const c = this.cat, now = this.now(); if (now < c.rest) return;
    const send = () => this.bmap('town', { t: 'cat', ...this.catPub() });
    if (!c.s && this.rand() < 0.07) { c.s = 1; c.d = this.rand() < 0.6 ? 'd' : c.d; c.rest = now + 2500 + this.rand() * 6000; return send(); }   // hinsetzen
    const occ = new Set(); for (const q of this.P.values()) if (q.in && q.map === 'town') occ.add(q.x + ',' + q.y);
    const D = S.DIRS, back = { d: 'u', u: 'd', l: 'r', r: 'l' }, free = n => S.catOk(c.x + D[n][0], c.y + D[n][1]) && !occ.has((c.x + D[n][0]) + ',' + (c.y + D[n][1]));
    let opts = []; for (const n of 'udlr') if (free(n)) opts.push(...Array(c.s ? 2 : n === c.d ? 5 : n === back[c.d] ? 0 : 2).fill(n));
    if (!opts.length) for (const n of 'udlr') if (free(n)) opts.push(n);
    if (!opts.length) { c.rest = now + 800; if (!c.s) { c.s = 1; send(); } return; }
    const n = pick(this.rand, opts); c.x += D[n][0]; c.y += D[n][1]; c.d = n; c.s = 0; c.rest = 0; send();
  }
  on_move(p, m) {
    if (!S.DIRS[m.d]) return;
    if (this.busy(p)) return this.tx(p, this.posMsg(p));
    const now = this.now();
    p.mb = Math.min(3, p.mb + (now - p.last) / 115); p.last = now;
    if (p.mb < 1) return this.tx(p, this.posMsg(p));
    p.mb -= 1; p.ui = null; p.d = m.d;
    if (S.isHome(p.map) && !this.mayStay(p)) return this.evict(p, 'Du gehst hinaus in den Flur.');
    const f = p.acc.flags, r = S.step(p.map, p.x, p.y, m.d, f, p.blk);
    if (r.ok && p.map === 'town' && this.cat && r.x === this.cat.x && r.y === this.cat.y) { this.tx(p, this.posMsg(p)); this.bmap(p.map, { t: 'pm', id: p.id, x: p.x, y: p.y, d: p.d }, p.id); return this.tx(p, { t: 'dlg', text: 'Meow!' }); }   // Katze im Weg
    if (!r.ok) {
      this.bmap(p.map, { t: 'pm', id: p.id, x: p.x, y: p.y, d: p.d }, p.id);
      if (r.bump) this.bump(p, r.bump[0], r.bump[1]);
      return;
    }
    let ex = r.exit;
    if (ex && ex.m === 'room') {   // Zimmertür im Flur: führt ins eigene Zimmer, sonst abgeschlossen
      const b = p.acc.inn, at = S.innOf(p.map);
      if (!b || b.at !== at) {
        this.tx(p, this.posMsg(p)); this.bmap(p.map, { t: 'pm', id: p.id, x: p.x, y: p.y, d: p.d }, p.id);
        return this.tx(p, { t: 'dlg', text: b ? 'Abgeschlossen. Dein Zimmer ist im ' + S.innLabel(b.at) + '.'
          : 'Abgeschlossen. Ein Zimmer bekommst du bei der Wirtin unten. Wen du besuchen möchtest, findest du im Gästebuch hier im Flur.' });
      }
      p.doorX = r.x; ex = { m: S.myHome(p.acc), x: 4, y: 4, d: 'u' };
    } else if (ex && S.isHome(p.map) && ex.m === 'inn2') ex = { m: S.INNS[S.homeInn(p.map)].up, x: p.doorX || 4, y: 2, d: 'd' };
    p.x = r.x; p.y = r.y; p.acc.pos = { m: p.map, x: p.x, y: p.y, d: p.d }; this.explore(p);
    if (r.blk) {
      p.blk = r.blk;
      if (S.tile('dun', r.blk[0], r.blk[1]) === 'p') {
        f.plate = 1; this.dirty(p);
        this.tx(p, { t: 'me', me: this.me(p) });
        this.tx(p, { t: 'dlg', text: 'Klick! Der Block rastet ein. Irgendwo öffnet sich ein Gitter.' });
      }
    }
    if (ex) return this.changeMap(p, ex);
    this.bmap(p.map, { t: 'pm', id: p.id, x: p.x, y: p.y, d: p.d }, p.id);
    this.encounter(p);
  }
  encounter(p) {
    const M = S.MAPS[p.map]; if (!M.enc) return;
    if (p.safe > 0) { p.safe--; return; }
    const ch = S.tile(p.map, p.x, p.y);
    let rate = 0;
    if (M.enc === 'over' || M.enc === 'hain') rate = ch === ',' ? 0.035 : (ch === '.' || ch === 'f') ? 0.07 : ch === 'w' ? 0.05 : 0;
    else rate = ch === '_' ? 0.08 : 0;
    if (this.rand() >= rate) return;
    const tab = M.enc === 'dun' ? S.ENC.dun : M.enc === 'hain' ? S.ENC.hain : p.x >= (p.map === 'over' ? 30 : 18) ? S.ENC.overHard : S.ENC.overEasy;
    this.startBattle(p, pick(this.rand, tab), false);
  }
  changeMap(p, to) {
    const old = p.map;
    this.bmap(old, { t: 'pl', id: p.id }, p.id);
    p.map = to.m; p.x = to.x; p.y = to.y; p.d = to.d; p.safe = 4; p.ui = null;
    p.acc.pos = { m: p.map, x: p.x, y: p.y, d: p.d };
    this.explore(p);
    { const rg = S.REGION(p.map); if (!(p.acc.seen || (p.acc.seen = [])).includes(rg)) { p.acc.seen.push(rg); this.tx(p, { t: 'toast', text: 'Neues Gebiet entdeckt: ' + S.REGION_NAME[rg] }); this.tx(p, { t: 'me', me: this.me(p) }); } }
    p.blk = p.map === 'dun' ? (p.acc.flags.plate ? [14, 9] : S.BLOCK_START.slice()) : null;
    this.tx(p, { t: 'map', m: p.map, x: p.x, y: p.y, d: p.d, blk: p.blk, players: this.others(p), cat: p.map === 'town' ? this.catPub() : undefined });
    this.bmap(p.map, { t: 'pj', p: this.pub(p) }, p.id);
    if (S.isHome(old) && old !== p.map && S.homeOwner(old) === p.acc.name) this.ownerLeft(p, old);
    if (p.map === S.myHome(p.acc) && !p.roomHint) { p.roomHint = 1; this.tx(p, { t: 'toast', text: 'Dein Zimmer. Im Menü unter »Mein Zimmer« lädst du Gäste ein.' }); }
    const had = !!p.acc.inn, at = had && p.acc.inn.at, inInn = m => S.innOf(m) === at;
    if (had && inInn(old) && !inInn(p.map)) {   // das eigene Gasthaus verlassen
      if (p.acc.inn.slept) { p.acc.inn = null; this.tx(p, { t: 'toast', text: 'Danke für deinen Besuch! Du hast ausgecheckt.' }); this.tx(p, { t: 'me', me: this.me(p) }); }
      else this.tx(p, { t: 'toast', text: 'Deine bezahlte Nacht bleibt für dich reserviert.' });
    }
    if (S.isHome(old) || S.isHome(p.map) || (had && inInn(old) !== inInn(p.map))) this.gbChanged();
    if (S.isHome(old)) this.roomChanged(old);
    if (S.isHome(p.map)) this.roomChanged(p.map);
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
    if (ch === 'I') { p.ui = 'inn'; this.ev('shop', p); return this.innMsg(p); }
    if (ch === 'G') { p.ui = 'gb'; return this.gbSend(p, true); }
    if (ch === 'S' || ch === 'W') { p.ui = ch; this.ev('shop', p); return this.tx(p, { t: 'shop', name: S.SHOPS[ch].name, items: S.SHOPS[ch].items }); }
    if (ch === 'P') {
      if (a.guest) return say('Ein Briefkasten. Post gibt es nur mit verbundener Wallet.');
      p.ui = 'post'; return this.postBox(p);
    }
    if (ch === 'b' && S.isHome(p.map)) return this.sleep(p);
    if (ch === 'N' || ch === 'Q') return say(M.talk[k] || 'Schönes Wetter heute.');
    if ('VUAOK'.includes(ch) && M.talk[k]) return say(M.talk[k]);   // Orte in der Aussenwelt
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
      return say('Der Höhlenschlüssel passt. Die Tür schwingt auf!');
    }
    if (ch === 'g') return say('Ein schweres Gitter. Irgendwo muss ein Hebel sein.');
    if (ch === 'h') return say('Das Gitter rührt sich nicht. Vielleicht hilft eine Bodenplatte?');
    if (ch === 'X' && !f.boss) return this.startBattle(p, ['boss'], true);
  }
  // ---- Gasthaus: private Zimmer, Gästebuch, Anklopfen, Einladen ----
  // Buchung am Helden: acc.inn = { slept: 0|1 }. Zimmer = Karte 'room#<Name>'. Besuch nur, solange der Mieter im Zimmer ist.
  explore(p, quiet) {   // Weltkarte aufdecken, wo der Held gerade ist; neue Zellen und Orte an den Client
    const a = p.acc, F = S.FOG, pos = S.wmPos(p.map, p.x, p.y);
    const b = p.fogB || (p.fogB = S.fogBits(a.fog)), cx = Math.floor(pos.x / F.cell), cy = Math.floor(pos.y / F.cell), add = [];
    for (let y = cy - F.r; y <= cy + F.r; y++) for (let x = cx - F.r; x <= cx + F.r; x++) {
      if (x < 0 || y < 0 || x >= F.w || y >= F.h || (x - cx) ** 2 + (y - cy) ** 2 > F.r * F.r + 1) continue;
      const i = y * F.w + x; if (!S.fogHas(b, i)) { b[i >> 3] |= 1 << (i & 7); add.push(i); }
    }
    const found = [], name = k => (S.PLACES[k] && S.PLACES[k].n) || k;
    for (const k in S.PLACES) { const o = S.PLACES[k]; if (!a.places.includes(k) && Math.hypot(o.x - pos.x, o.y - pos.y) <= 30) { a.places.push(k); found.push(k); } }
    if (add.length) { a.fog = S.fogHex(b); this.tx(p, { t: 'fog', c: add }); }
    // Gebietskarte: eigenes Raster und Orte
    const rk = S.REGION(p.map), R = S.RMAPS[rk], rp = R && R.pos(p.map, p.x, p.y); let radd = [];
    if (rp) {
      a.fogr = a.fogr || {}; p.fogR = p.fogR || {};
      const n = Math.ceil(R.w / R.cell) * Math.ceil(R.h / R.cell), W = Math.ceil(R.w / R.cell);
      const rb = p.fogR[rk] || (p.fogR[rk] = (() => { const u = new Uint8Array(Math.ceil(n / 8)); const hx = a.fogr[rk] || ''; for (let i = 0; i < u.length && i * 2 < hx.length; i++) u[i] = parseInt(hx.substr(i * 2, 2), 16) || 0; return u; })());
      const cx = Math.floor(rp.x / R.cell), cy = Math.floor(rp.y / R.cell);
      for (let y = cy - R.r; y <= cy + R.r; y++) for (let x = cx - R.r; x <= cx + R.r; x++) {
        if (x < 0 || y < 0 || x >= W || y >= Math.ceil(R.h / R.cell) || (x - cx) ** 2 + (y - cy) ** 2 > R.r * R.r + 1) continue;
        const i = y * W + x; if (!(rb[i >> 3] & (1 << (i & 7)))) { rb[i >> 3] |= 1 << (i & 7); radd.push(i); }
      }
      for (const o of R.places) if (!a.places.includes(o.k) && Math.hypot(o.x - rp.x, o.y - rp.y) <= R.near) { a.places.push(o.k); found.push(o.k); if (o.n && !S.PLACES[o.k]) S.PLACES_N[o.k] = o.n; }
      if (radd.length) { a.fogr[rk] = S.fogHex(rb); this.tx(p, { t: 'fogr', r: rk, c: radd }); }
    }
    if (found.length) { this.tx(p, { t: 'places', places: a.places }); if (!quiet) this.tx(p, { t: 'toast', text: 'Auf der Karte entdeckt: ' + found.map(k => (S.PLACES[k] && S.PLACES[k].n) || S.PLACES_N[k] || k).join(', ') }); }
    if (add.length || found.length || radd.length) this.dirty(p);
  }
  byName(name) { for (const q of this.P.values()) if (q.in && q.acc.name === name) return q; return null; }
  home(name) { this.homes = this.homes || {}; return this.homes[name] || (this.homes[name] = { guests: new Set(), ask: {}, inv: {} }); }
  inHome(o) { return !!o && o.in && !!o.acc.inn && o.map === S.myHome(o.acc); }   // Mieter ist in seinem Zimmer
  roomCount(m) { let n = 0; for (const q of this.P.values()) if (q.in && q.map === m) n++; return n; }
  mayStay(p) {
    if (p.staff || p.gmVisit === p.map) return true;   // Admin/GM bzw. von einem GM hereingeholt
    const owner = S.homeOwner(p.map); if (owner === p.acc.name) return p.map === S.myHome(p.acc);
    const o = this.byName(owner); return this.inHome(o) && o.map === p.map && this.home(owner).guests.has(p.id);
  }
  evict(q, text) {   // aus einem Zimmer in den Flur (im Kampf erst beim nächsten Schritt)
    if (this.busy(q)) return;
    this.changeMap(q, { m: S.INNS[S.innOf(q.map) || 'hirsch'].up, x: q.doorX || 4, y: 2, d: 'd' }); if (text) this.tx(q, { t: 'toast', text });
  }
  ownerLeft(p, m) {   // Mieter verlässt sein Zimmer: Besuch geht mit hinaus, Erlaubnisse und Einladungen verfallen
    if (this.homes) delete this.homes[p.acc.name];
    for (const q of [...this.P.values()]) if (q.in && q.map === m && q !== p && !q.staff && q.gmVisit !== m) this.evict(q, p.acc.name + ' hat das Zimmer verlassen, du gehst mit hinaus.');
  }
  roomChanged(m) { const o = this.byName(S.homeOwner(m)); if (o && o.ui === 'myroom') this.roomInfo(o); }
  innMsg(p) {   // Wirtin: Stand der Buchung in diesem Gasthaus, oder Hinweis auf ein Zimmer in einem anderen
    const a = p.acc, b = a.inn, here = S.innOf(p.map);
    this.tx(p, { t: 'inn', price: S.innPrice(a.lv), inn: b && b.at === here ? (b.slept ? 2 : 1) : 0, other: b && b.at !== here ? S.innLabel(b.at) : '' });
  }
  gbList(p) {
    const L = [], here = S.innOf(p.map);
    for (const q of this.P.values()) if (q.in && q.acc.inn && q.acc.inn.at === here) {   // nur Gäste dieses Gasthauses
      const st = this.inHome(q) ? 'room' : S.innOf(q.map) === here ? 'inn' : 'out';
      const h = this.homes && this.homes[q.acc.name];
      L.push({ name: q.acc.name, cls: q.acc.cls, sex: q.acc.sex, lv: q.acc.lv, st, n: st === 'room' ? this.roomCount(q.map) : 0,
        open: !!(h && h.guests.has(p.id)), dnd: !!q.acc.inn.dnd, me: q === p });
    }
    const ord = { room: 0, inn: 1, out: 2 };
    return L.sort((a, b) => (b.me - a.me) || ord[a.st] - ord[b.st] || a.name.localeCompare(b.name)).slice(0, 300);
  }
  gbSend(p, open) { this.tx(p, { t: 'gb', list: this.gbList(p), max: S.ROOM_MAX, place: S.innLabel(S.innOf(p.map)), ...(open ? { open: 1 } : {}) }); }
  gbChanged() { for (const q of this.P.values()) if (q.in && q.ui === 'gb' && S.innOf(q.map) && !S.isHome(q.map)) this.gbSend(q); }
  enterHome(q, o) {   // Besucher q betritt das Zimmer von o
    this.home(o.acc.name).guests.add(q.id); q.doorX = 4;
    this.changeMap(q, { m: o.map, x: 4, y: 4, d: 'u' });
    this.tx(q, { t: 'toast', text: 'Du bist zu Besuch bei ' + o.acc.name + '.' }); this.tx(o, { t: 'toast', text: q.acc.name + ' ist eingetreten.' });
  }
  on_knock(p, m) {   // aus dem Gästebuch anklopfen (oder mit Einladung direkt eintreten)
    if (p.ui !== 'gb' || !S.innOf(p.map) || S.isHome(p.map) || this.busy(p)) return;
    const say = text => this.tx(p, { t: 'gbinfo', text }), o = this.byName(String(m.to || ''));
    if (!o || !o.acc.inn || o.acc.inn.at !== S.innOf(p.map)) return say('Dieser Gast wohnt nicht in diesem Gasthaus.');
    if (o === p) return say('Das bist du selbst. Dein Zimmer erreichst du durch jede der Türen.');
    if (!this.inHome(o)) return say('Niemand öffnet. ' + o.acc.name + ' ist gerade nicht im Zimmer.');
    if (this.roomCount(o.map) >= S.ROOM_MAX) return say('Das Zimmer von ' + o.acc.name + ' ist voll.');
    const h = this.home(o.acc.name), now = this.now();
    if (h.guests.has(p.id)) return this.enterHome(p, o);   // eingeladen: einfach eintreten
    if (o.acc.inn.dnd) return say('An der Tür hängt ein Schild: »Bitte nicht stören«.');
    if (p.nope && p.nope[o.acc.name] && now - p.nope[o.acc.name] < 30000) return say(o.acc.name + ' möchte gerade keinen Besuch.');
    if (p.knockT && now - p.knockT < 8000) return say('Warte einen Moment, bevor du wieder anklopfst.');
    p.knockT = now; h.ask[p.id] = now;
    say('Du klopfst bei ' + o.acc.name + ' an …');
    this.tx(o, { t: 'knock', id: p.id, name: p.acc.name, cls: p.acc.cls, sex: p.acc.sex, hair: p.acc.hair, lv: p.acc.lv });
  }
  on_knock_ok(p, m) {   // Mieter antwortet auf das Anklopfen
    if (!this.inHome(p)) return;
    const h = this.home(p.acc.name), t0 = h.ask[m.id]; if (!t0) return;
    delete h.ask[m.id]; const q = this.P.get(m.id); if (!q || !q.in) return;
    const late = this.now() - t0 > 40000;
    if (m.no || late) { if (!m.to && !late) { q.nope = q.nope || {}; q.nope[p.acc.name] = this.now(); }
      return this.tx(q, { t: 'toast', text: m.to || late ? 'Niemand öffnet.' : p.acc.name + ' möchte gerade keinen Besuch.' }); }
    if (q.map !== S.INNS[p.acc.inn.at].up || this.busy(q)) return this.tx(p, { t: 'toast', text: q.acc.name + ' ist schon weitergegangen.' });
    if (this.roomCount(p.map) >= S.ROOM_MAX) return this.tx(p, { t: 'toast', text: 'Dein Zimmer ist voll.' });
    this.enterHome(q, p);
  }
  roomInfo(p, open) {   // Fenster »Mein Zimmer«: Besuch im Zimmer, Leute zum Einladen
    const a = p.acc, o1 = open ? { open: 1 } : {}; if (!a.inn) return this.tx(p, { t: 'myroom', inn: 0, ...o1 });
    const home = S.myHome(a), here = p.map === home, h = here && this.homes && this.homes[a.name], vis = [], near = [];
    const info = q => ({ id: q.id, name: q.acc.name, cls: q.acc.cls, sex: q.acc.sex, lv: q.acc.lv });
    for (const q of this.P.values()) if (q.in && q !== p) {
      if (q.map === home) vis.push(info(q));
      else if (here) near.push({ ...info(q), inn: S.innOf(q.map) === a.inn.at, busy: !!this.busy(q), ok: !!(h && h.guests.has(q.id)) });
    }
    near.sort((x, y) => (y.inn - x.inn) || x.name.localeCompare(y.name));
    this.tx(p, { t: 'myroom', place: S.innLabel(a.inn.at), inn: a.inn.slept ? 2 : 1, dnd: !!a.inn.dnd, here, vis, near: near.slice(0, 300), max: S.ROOM_MAX, ...o1 });
  }
  on_room_info(p) { p.ui = 'myroom'; this.roomInfo(p, true); }
  on_room_dnd(p, m) { if (!p.acc.inn) return; p.acc.inn.dnd = m.on ? 1 : 0; this.dirty(p); this.gbChanged(); if (p.ui === 'myroom') this.roomInfo(p); }
  on_room_kick(p, m) {
    if (!this.inHome(p)) return; const q = this.P.get(m.id); if (!q || q.map !== p.map) return;
    this.home(p.acc.name).guests.delete(q.id); q.nope = q.nope || {}; q.nope[p.acc.name] = this.now();
    this.evict(q, p.acc.name + ' bittet dich, das Zimmer zu verlassen.');
  }
  on_room_invite(p, m) {   // Mieter lädt jemanden ein, auch von ausserhalb des Gasthauses
    if (!this.inHome(p)) return this.tx(p, { t: 'toast', text: 'Gäste einladen kannst du nur in deinem Zimmer.' });
    const q = this.P.get(m.id); if (!q || !q.in || q === p || q.map === p.map) return;
    const h = this.home(p.acc.name), now = this.now(), say = text => this.tx(p, { t: 'toast', text });
    if (this.roomCount(p.map) >= S.ROOM_MAX) return say('Dein Zimmer ist voll.');
    if (this.busy(q)) return say(q.acc.name + ' ist gerade beschäftigt (Kampf, Duell oder Handel).');
    if (h.inv[q.id] && now - h.inv[q.id] < 40000) return say('Die Einladung an ' + q.acc.name + ' ist schon unterwegs.');
    if (h.no && h.no[q.id] && now - h.no[q.id] < 60000) return say(q.acc.name + ' hat gerade abgelehnt. Versuch es später nochmals.');
    if (p.invT && now - p.invT < 3000) return say('Einen Moment, bitte.');
    p.invT = now; h.inv[q.id] = now;
    const I = S.INNS[p.acc.inn.at];
    this.tx(q, { t: 'invite', id: p.id, name: p.acc.name, cls: p.acc.cls, sex: p.acc.sex, hair: p.acc.hair, lv: p.acc.lv, inn: I.name, town: I.town });
    say('Einladung an ' + q.acc.name + ' geschickt.');
  }
  on_invite_ok(q, m) {   // Eingeladener antwortet
    const o = this.P.get(m.id); if (!this.inHome(o)) return this.tx(q, { t: 'toast', text: 'Die Einladung gilt nicht mehr.' });
    const h = this.home(o.acc.name), t0 = h.inv[q.id]; if (!t0) return;
    delete h.inv[q.id];
    if (m.no || this.now() - t0 > 40000) { h.no = h.no || {}; h.no[q.id] = this.now();
      return this.tx(o, { t: 'toast', text: q.acc.name + (m.to || !m.no ? ' hat nicht geantwortet.' : ' hat die Einladung abgelehnt.') }); }
    if (this.roomCount(o.map) >= S.ROOM_MAX) return this.tx(q, { t: 'toast', text: 'Das Zimmer ist inzwischen voll.' });
    if (S.innOf(q.map) === o.acc.inn.at && !this.busy(q)) return this.enterHome(q, o);   // schon im selben Gasthaus: direkt hinein
    h.guests.add(q.id);   // von weiter weg: Erlaubnis merken, Eintreten über das Gästebuch
    const I = S.INNS[o.acc.inn.at];
    this.tx(q, { t: 'dlg', text: 'Geh nach ' + I.town + ' ins ' + I.name + ' und die Treppe hinauf. Im Gästebuch kannst du bei ' + o.acc.name + ' direkt eintreten.' });
    this.tx(o, { t: 'toast', text: q.acc.name + ' hat angenommen und ist unterwegs.' });
    this.gbChanged(); this.roomChanged(o.map);
  }
  on_checkout(p) {
    const a = p.acc; if (!a.inn || this.busy(p)) return;
    if (p.map === S.myHome(a)) this.changeMap(p, { m: S.INNS[a.inn.at].up, x: p.doorX || 4, y: 2, d: 'd' });
    a.inn = null; this.dirty(p); this.gbChanged();
    this.tx(p, { t: 'toast', text: 'Du hast ausgecheckt. Bis bald!' }); this.tx(p, { t: 'me', me: this.me(p) });
    if (p.ui === 'inn') this.innMsg(p); else if (p.ui === 'myroom') this.roomInfo(p);
  }
  sleep(p) {
    const say = text => this.tx(p, { t: 'dlg', text }), a = p.acc;
    if (!a.inn || p.map !== S.myHome(a)) return say('Das ist nicht dein Bett.');
    if (a.inn.slept) return say('Du hast dich schon ausgeschlafen. Für eine weitere Nacht zahlst du bei der Wirtin.');
    const s = S.stats(a); a.hp = s.mhp; a.mp = s.mmp; a.inn.slept = 1; this.dirty(p);
    this.tx(p, { t: 'me', me: this.me(p) }); this.tx(p, { t: 'sleep' });
    say('Du schläfst tief und fest. HP und MP sind wieder voll.');
  }
  on_inn(p, m) {
    if (p.ui !== 'inn' || this.busy(p)) return;
    const here = S.innOf(p.map), b = p.acc.inn;
    if (!here) return;
    if (b && b.at !== here && !(m && m.move)) return this.innMsg(p);   // Zimmer in einem anderen Gasthaus: erst nachfragen
    if (b && b.at === here && !b.slept) return this.tx(p, { t: 'dlg', text: '„Du hast schon bezahlt. Dein Zimmer wartet oben auf dich.“' });
    const a = p.acc, price = S.innPrice(a.lv), s = S.stats(a);
    if (this.o.charge && !a.guest) return this.o.charge(p, { kind: 'inn', price, label: 'Übernachtung', at: here });
    if (a.gold < price) return this.tx(p, { t: 'toast', text: 'Nicht genug Guthaben.' });
    a.gold -= price; this.grant(p, { kind: 'inn', at: here });
  }
  // Kauf ausführen – sofort (Gäste/Vorschau) oder nach bestätigter Zahlung auf der Chain
  grant(p, req) {
    const a = p.acc;
    if (req.kind === 'inn') {
      const at = S.INNS[req.at] ? req.at : 'hirsch';
      a.inn = { at, slept: 0, ...(a.inn && a.inn.at === at && a.inn.dnd ? { dnd: 1 } : {}) }; this.gbChanged();   // weitere Nacht im selben Haus: »Bitte nicht stören« bleibt
      this.tx(p, { t: 'dlg', text: '„Danke! Dein Zimmer ist oben: die Treppe hinauf und durch eine der Türen. Wen du besuchen möchtest, steht im Gästebuch an der Treppe.“' });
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
  // ---- Freunde (gegenseitig, Anfrage nötig) und private Nachrichten ----
  // acc.friends = [Namen], acc.freqIn = eingegangene Anfragen, acc.freqOut = gesendete Anfragen. Heldennamen sind eindeutig.
  accOf(name) { const low = String(name || '').trim().toLowerCase(); if (!low) return null; return (this.o.accounts ? this.o.accounts() : []).find(a => a && !a.guest && a.name && a.name.toLowerCase() === low) || null; }
  onlineOf(name) { for (const q of this.P.values()) if (q.in && q.acc.name === name) return q; return null; }
  frArr(a, k) { if (!Array.isArray(a[k])) a[k] = []; return a[k]; }
  frList(p) {
    const a = p.acc, fr = this.frArr(a, 'friends').map(n => { const q = this.onlineOf(n), o = this.accOf(n); const where = q ? (() => { const pl = S.mapName(q.map), zn = S.REGION_NAME[S.REGION(q.map)]; return pl === zn ? zn : pl + ' · ' + zn; })() : '';
      return { n, on: !!q, map: where, lv: o ? o.lv : 0, cls: o ? S.clsName(o.cls, o.sex) : '' }; })
      .sort((x, y) => (y.on - x.on) || x.n.localeCompare(y.n));
    this.tx(p, { t: 'friends', list: fr, inc: this.frArr(a, 'freqIn').slice(), out: this.frArr(a, 'freqOut').slice(), block: this.frArr(a, 'block').slice() });
  }
  frPush(name) { const q = this.onlineOf(name); if (q && q.ui === 'friends') this.frList(q); if (q) this.tx(q, { t: 'frn', n: (q.acc.freqIn || []).length }); }
  frNotify(p, on) {   // Freunde sehen, wer online kommt oder geht
    for (const q of this.P.values()) if (q.in && q !== p && (q.acc.friends || []).includes(p.acc.name)) {
      if (on) this.tx(q, { t: 'toast', text: '👥 ' + p.acc.name + ' ist jetzt online.' });
      if (q.ui === 'friends') this.frList(q);
    }
  }
  on_tut(p) { if (!p.acc.guest && !p.acc.tut) { p.acc.tut = 1; this.dirty(p); } }   // Steuerungs-Hinweis gesehen
  on_friends(p) { if (p.acc.guest) return this.tx(p, { t: 'friends', guest: 1, list: [], inc: [], out: [] }); p.ui = 'friends'; this.frList(p); }
  on_fr_add(p, m) {
    const a = p.acc, say = text => this.tx(p, { t: 'frinfo', text });
    if (a.guest) return say('Freunde gibt es nur mit verbundener Wallet.');
    const o = this.accOf(m.name); if (!o) return say('Keinen Helden mit diesem Namen gefunden.');
    if (o === a) return say('Dich selbst kannst du nicht hinzufügen.');
    const F = this.frArr(a, 'friends'), I = this.frArr(a, 'freqIn'), O = this.frArr(a, 'freqOut');
    if (F.includes(o.name)) return say(o.name + ' ist schon dein Freund.');
    if (I.includes(o.name)) return this.on_fr_ok(p, { name: o.name, yes: 1 });   // hat dich schon gefragt: gleich annehmen
    if (O.includes(o.name)) return say('Anfrage an ' + o.name + ' ist schon unterwegs.');
    if (F.length >= 100) return say('Deine Freundesliste ist voll (100).');
    if ((o.block || []).includes(a.name)) return say(o.name + ' nimmt keine Anfragen von dir an.');
    O.push(o.name); this.frArr(o, 'freqIn').push(a.name); this.dirty(p);
    const q = this.onlineOf(o.name); if (q) this.tx(q, { t: 'toast', text: '👥 ' + a.name + ' möchte dein Freund sein (Menü → Freunde).' });
    this.frPush(o.name); say('Anfrage an ' + o.name + ' gesendet.'); if (p.ui === 'friends') this.frList(p);
  }
  on_fr_ok(p, m) {
    const a = p.acc, o = this.accOf(m.name); if (a.guest || !o) return;
    const I = this.frArr(a, 'freqIn'); if (!I.includes(o.name)) return;
    a.freqIn = I.filter(n => n !== o.name); o.freqOut = this.frArr(o, 'freqOut').filter(n => n !== a.name);
    if (m.yes) {
      if (!this.frArr(a, 'friends').includes(o.name)) a.friends.push(o.name);
      if (!this.frArr(o, 'friends').includes(a.name)) o.friends.push(a.name);
      const q = this.onlineOf(o.name); if (q) this.tx(q, { t: 'toast', text: '👥 ' + a.name + ' hat deine Freundschaftsanfrage angenommen.' });
      this.tx(p, { t: 'frinfo', text: o.name + ' ist jetzt dein Freund.' });
    }
    this.dirty(p); this.frPush(o.name); if (p.ui === 'friends') this.frList(p); this.tx(p, { t: 'frn', n: a.freqIn.length });
  }
  on_fr_del(p, m) {   // Freund entfernen oder Anfrage zurückziehen – auf beiden Seiten
    const a = p.acc, o = this.accOf(m.name), n = o ? o.name : String(m.name || ''); if (a.guest || !n) return;
    for (const k of ['friends', 'freqIn', 'freqOut']) a[k] = this.frArr(a, k).filter(x => x !== n);
    if (o) for (const k of ['friends', 'freqIn', 'freqOut']) o[k] = this.frArr(o, k).filter(x => x !== a.name);
    this.dirty(p); this.frPush(n); if (p.ui === 'friends') this.frList(p);
    this.tx(p, { t: 'frinfo', text: n + ' wurde aus deiner Liste entfernt.' });
  }
  on_whisper(p, m) {   // private Nachricht an einen Spieler, der online ist
    const now = this.now(), say = text => this.tx(p, { t: 'wherr', to: m.to, text });
    if (typeof m.text !== 'string') return; if (now - (p.lastPm || 0) < 700) return say('Bitte etwas langsamer schreiben.');
    const text = m.text.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 200); if (!text) return;
    if (p.acc.mute && p.acc.mute > Date.now()) return say('Du bist stummgeschaltet (noch ' + Math.ceil((p.acc.mute - Date.now()) / 60e3) + ' Min.).');
    const low = String(m.to || '').trim().toLowerCase(); let q = null;
    for (const r of this.P.values()) if (r.in && r.acc.name.toLowerCase() === low) { q = r; break; }
    if (!q) return say((this.accOf(m.to) ? this.accOf(m.to).name + ' ist gerade nicht online. Schick einen Brief aus dem Briefkasten.' : 'Niemand mit diesem Namen ist online.'));
    if (q === p) return say('An dich selbst kannst du nicht schreiben.');
    if ((q.acc.block || []).includes(p.acc.name)) return say(q.acc.name + ' möchte keine Nachrichten von dir.');
    p.lastPm = now;
    const msg = { t: 'wh', from: p.acc.name, to: q.acc.name, text, at: Date.now(), fr: (q.acc.friends || []).includes(p.acc.name) ? 1 : 0 };
    this.tx(q, msg); this.tx(p, msg);
  }
  on_block(p, m) {   // Spieler ignorieren: keine privaten Nachrichten und Anfragen mehr
    const a = p.acc; if (a.guest) return; const B = this.frArr(a, 'block'), n = String(m.name || '').trim(); if (!n) return;
    const o = this.accOf(n), name = o ? o.name : n;
    if (m.off) a.block = B.filter(x => x !== name); else if (!B.includes(name) && B.length < 200) { B.push(name); a.freqIn = this.frArr(a, 'freqIn').filter(x => x !== name); if (o) o.freqOut = this.frArr(o, 'freqOut').filter(x => x !== a.name); }
    this.dirty(p); if (p.ui === 'friends') this.frList(p);
    this.tx(p, { t: 'frinfo', text: m.off ? name + ' wird nicht mehr ignoriert.' : name + ' wird ignoriert.' });
  }
  on_chat(p, m) {
    const now = this.now();
    if (now - p.lastChat < 1200 || typeof m.text !== 'string') return;
    const text = m.text.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 120);
    if (!text) return;
    if (p.acc.mute && p.acc.mute > Date.now()) return this.tx(p, { t: 'toast', text: 'Du bist stummgeschaltet (noch ' + Math.ceil((p.acc.mute - Date.now()) / 60e3) + ' Min.).' });
    p.lastChat = now;
    const rg = S.REGION(p.map), msg = { t: 'chat', id: p.id, name: p.acc.name, text, m: p.map, rg };   // offener Chat gilt nur in der eigenen Zone
    for (const q of this.P.values()) if (q.in && S.REGION(q.map) === rg) q.send(msg);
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
