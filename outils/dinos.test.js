// L'Île qui écoute : l'île, l'oreille, les bêtes, les quêtes, l'équilibre des nuits, puis des parties entières par le réseau.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Monde, NIVEAUX } from '../lib/dinos-monde.js';
import { Oreille } from '../lib/dinos-oreille.js';
import { BANDES, Dinos, bobines } from '../lib/dinos.js';
import { JEUX, Salon } from '../lib/salon.js';
import { chapitre } from './dinos-mesures.js';

const I = globalThis.DinosIle, dors = (ms) => new Promise((o) => setTimeout(o, ms)), ids = (n) => Array.from({ length: n }, (_, i) => i + 1);
const tirage = (n) => () => { n = (n * 1664525 + 1013904223) >>> 0; return n / 4294967296; };
// Un chapitre où personne ne joue tout seul, sans bêtes sauf si on les demande.
function monde(ch, n = 2, o = {}) { const m = new Monde({ chapitre: ch, niveau: 'normal', graine: 5, hasard: tirage(3), joueurs: ids(n).map((id) => ({ id, ia: () => (o.ia || []).includes(id), adresse: 0.5, bavard: 0 })), ...o }); if (!o.betes) m.b = []; m.prochainOrage = 1e9; m.renfort = 1e9; return m; }
function tourner(m, s, f) { const ev = []; for (let i = 0; i < Math.round(s / 0.05) && !m.fini; i++) { if (f) f(m); m.pas(0.05); ev.push(...m.ev); m.ev = []; } return ev; }
const mettre = (g, x, z) => { g.x = x; g.z = z; };
const vu = (l, q) => l.filter((e) => e[0] === q).length;

// ---------- l'île ----------
test('île : dans les cinq chapitres, tout objet, tout poste et la sortie s’atteignent à pied, de 1 à 8 joueurs', () => {
  for (let ch = 0; ch < 5; ch++) for (const n of [1, 2, 4, 8]) for (let g = 1; g <= 12; g++) {
    const L = I.creer(ch, g * 97, n), m = new Monde({ chapitre: ch, graine: g * 97, joueurs: ids(n).map((id) => ({ id, ia: () => true })) }), ici = `${L.id} ${n} ${g}`; assert.deepEqual(I.creer(ch, g * 97, n).objets, L.objets, 'même graine, même île');
    for (const p of [...L.objets, ...L.postes]) { const r = m.chemin(I.CORPS + 0.1, L.depart, p), bout = r[r.length - 1]; assert.ok(bout && Math.hypot(bout.x - p.x, bout.z - p.z) < 2.2, ici + ' ' + JSON.stringify([p, bout])); } m.L.ouvert = true; const r = m.chemin(I.CORPS + 0.1, L.depart, L.sortie); assert.ok(r.length && Math.hypot(r[r.length - 1].x - L.sortie.x, r[r.length - 1].z - L.sortie.z) < 2.5, ici + ' sortie');
  }
});
test('cachettes : l’ordinateur sort de chacune, et un humain aussi, un bidon à la main', () => {
  for (let ch = 0; ch < 5; ch++) for (let g = 1; g <= 25; g++) {
    const m = new Monde({ chapitre: ch, graine: g * 7919, joueurs: ids(1 + g % 8).map((id) => ({ id })) }), L = m.L; L.ouvert = true;
    for (const c of L.caches) { const p = I.pousser(L, { x: c.x, z: c.z }, I.CORPS), l = m.chemin(0.45, p, L.depart), ou = `chapitre ${ch + 1}, graine ${g * 7919}, ${c.genre} ${c.x.toFixed(1)} ${c.z.toFixed(1)}`; assert.ok(l.length, 'sans issue : ' + ou);
      if (c.genre !== 'abri') continue; for (let k = 0; k < 1500 && l.length; k++) { const d = Math.hypot(l[0].x - p.x, l[0].z - p.z); if (d < 0.4) l.shift(); else I.pas(L, p, (l[0].x - p.x) / d, (l[0].z - p.z) / d, 0.05, { lourd: true }); } assert.equal(l.length, 0, 'coincé : ' + ou); }
  }
});
test('se cacher : debout dans une touffe on est vu, accroupi non, et accroupi en terrain découvert on reste vu', () => {
  const m = new Monde({ chapitre: 1, graine: 5, joueurs: ids(1).map((id) => ({ id, ia: () => false })) }), L = m.L, g = m.g[0], c = L.caches.find((x) => x.genre === 'fougere' && I.bord(L, x.x, x.z) < -2), b = m.b[0]; m.b = [b]; let ou = null; for (let a = 0; a < 6.28 && !ou; a += 0.2) { const x = c.x + Math.sin(a) * 6, z = c.z + Math.cos(a) * 6; if (I.bord(L, x, z) < -1 && I.voit(L, x, z, c.x, c.z)) ou = { x, z }; } assert.ok(ou); Object.assign(b, ou, { mode: 'guet' }); b.a = Math.atan2(c.x - b.x, c.z - b.z);
  const voir = (x, z, bas) => { m.deplacer(g, x, z); m.geste(g, { bas }); g.v = 1; g.grace = 0; m.joueur(g, 0.05); g.grace = 0; return m.vue(b, g) > 0; };
  assert.equal(voir(c.x, c.z, 0), true); assert.equal(g.cache, false); assert.equal(voir(c.x, c.z, 1), false); assert.equal(g.cache, true); const p = { x: (c.x + b.x) / 2 , z: (c.z + b.z) / 2 }; if (I.cacheDe(L, p.x, p.z) < 0) assert.equal(voir(p.x, p.z, 1), true);
  assert.ok(I.vitesse(1, { bas: true }) < I.MARCHE); assert.ok(I.BRUITS.bas < I.BRUITS.marche);
});
test('station : à quatre, personne ne reste planté contre un mur de cabane', () => {
  for (const g of [295426591, 253467203, 310821530]) for (let k = 0; k < 3; k++) { const r = chapitre(2, 4, 'doux', g, 0, 0.6, 0.25); assert.ok(r.t < 420, 'bloqué, graine ' + g + ' : ' + Math.round(r.t) + ' s'); }
});
test('marche : on ne traverse ni la jungle ni les murs, et le manche au bord fait courir', () => {
  assert.ok(I.vitesse(1) > 2 * I.vitesse(0.7) && I.vitesse(1, { vide: true }) === I.MARCHE); const h = tirage(9);
  for (let ch = 0; ch < 5; ch++) { const L = I.creer(ch, 7, 3), p = { x: L.depart.x, z: L.depart.z }; for (let i = 0; i < 3000; i++) { const a = Math.floor(i / 40) * 2.4 + h(); I.pas(L, p, Math.sin(a), Math.cos(a), 0.05, {}); assert.ok(I.bord(L, p.x, p.z) < 0.05 || I.surPont(L, p.x, p.z), L.id + JSON.stringify(p)); } }
});

// ---------- l'oreille ----------
// Un salon : des téléphones autour d'une table, une télé, des voix. Chaque téléphone dit de combien il dépasse son propre calme, à deux ou trois décibels près.
function salon(n, bruit, h) {
  const P = ids(n).map((id) => ({ id, x: Math.cos(id / n * 6.28) * 1.1, z: Math.sin(id / n * 6.28) * 1.1, gain: (h() - 0.5) * 6 })), O = new Oreille(); let t = 0;
  // qui parle, à combien de décibels à 35 cm ; tele : la musique du salon monte d'autant
  return { O, P, dire(qui, force, tele = 0) { t += 0.5; const voix = []; for (const p of P) { let e = 10 ** (bruit / 10) + (tele ? 10 ** ((bruit + tele) / 10) : 0); for (const q of qui) { const s = P[q - 1], d = q === p.id ? 0.35 : Math.hypot(p.x - s.x, p.z - s.z) + 0.2; e += 10 ** ((force - 20 * Math.log10(d / 0.35)) / 10); } const dB = 10 * Math.log10(e) - bruit + (h() - 0.5) * 3; O.entendre(p.id, dB > 6 ? dB : 0, t + h() * 0.12); } voix.push(...O.juger(t + 0.4)); return voix.map((v) => v.id); } };
}
test('oreille : la voix désigne celui qui parle, jamais son voisin, et ni la télé ni la musique n’accusent personne', () => {
  for (const n of [2, 3, 4, 8]) for (const bruit of [38, 48, 54]) {
    const h = tirage(n * 100 + bruit), S = salon(n, bruit, h); let juste = 0, faux = 0, tele = 0; for (let i = 0; i < 300; i++) { const q = 1 + Math.floor(h() * n), l = S.dire([q], 68); if (l.includes(q)) juste++; if (l.some((x) => x !== q)) faux++; if (S.dire([], 0, 6 + h() * 14).length) tele++; }
    assert.ok(faux <= 1, `${n} joueurs, pièce à ${bruit} : ${faux} fausses accusations sur 300`); assert.ok(tele <= 6, `télé : ${tele}`); assert.ok(juste > (bruit < 50 ? 280 : 200), `${n} joueurs, pièce à ${bruit} : ${juste} voix sur 300`);
  }
});
test('oreille : chuchoter passe, crier tous ensemble compte pour tous, un micro muet ne fausse rien', () => {
  const S = salon(4, 45, tirage(4)); let l = 0; for (let i = 0; i < 100; i++) l += S.dire([1], 46).length; assert.ok(l <= 3, 'chuchoter ' + l); const O = new Oreille(); for (const id of [1, 2, 3]) O.entendre(id, 24, 1); assert.equal(O.choeur(1.1), 3); const P = new Oreille(); P.entendre(1, 20, 1); assert.deepEqual(P.juger(1.4).map((v) => v.id), [1], 'seul micro ouvert');
});

// ---------- les bêtes ----------
test('bruit : une voix attire la bête sur son auteur, pas sur celui qui se tait, et le tonnerre la couvre', () => {
  for (const orage of [false, true]) { const m = monde(0, 2, { betes: true }), b = m.b[0]; m.b = [b]; b.mode = 'guet'; const L = m.L; mettre(m.g[0], L.depart.x - 2, L.depart.z); mettre(m.g[1], L.depart.x + 3, L.depart.z); const q = I.pousser(L, { x: L.depart.x, z: L.depart.z - 11 }, 0.5); mettre(b, q.x, q.z); b.a = Math.PI; if (orage) m.masque = 99; const ev = tourner(m, 2.2, (w) => { w.g.forEach((g) => { g.cache = true; }); if (Math.round(w.t * 20) % 5 === 0) { w.geste(w.g[0], { dB: 26 }); w.geste(w.g[1], { dB: 0 }); } }); assert.equal(ev.some((e) => e[0] === 'entendu' && e[1] === 1), !orage, 'orage ' + orage); assert.ok(!ev.some((e) => e[0] === 'entendu' && e[1] === 2)); if (orage) assert.equal(vu(ev, 'chasse'), 0); }
});
test('attaque : la gueule prévient, on se dégage en secouant, chaque morsure pèse sur la suivante, et sinon on tombe', () => {
  const pris = (coups, avant = 0) => { const m = monde(0, 2, { betes: true }); m.b = [m.b.find((b) => b.e === 'raptor')]; const g = m.g[0]; g.plaies = avant; g.grace = 0; m.mordre(m.b[0], g); assert.equal(g.etat, 'pris'); tourner(m, 5, (w) => { if (coups && Math.round(w.t * 20) % 4 === 0) w.geste(g, { sec: 1 }); }); return g.etat; };
  assert.equal(pris(true), 'ok', 'cinq secousses par seconde suffisent'); assert.equal(pris(false), 'terre'); for (const k in NIVEAUX) { const m = monde(0, 1, { niveau: k }), g = m.g[0], un = m.besoin(g); g.plaies = 2; assert.ok(m.besoin(g) > un && m.besoin(g) <= un * 3); }
});
test('à terre : un ami relève, seul on a droit à un second souffle, et la partie ne s’arrête que si tous sont tombés', () => {
  const m = monde(0, 2), [a, b] = m.g; m.tomber(a, null); assert.equal(a.etat, 'terre'); mettre(b, a.x + 1, a.z); b.f = b.f; const ev = tourner(m, 6, (w) => { w.geste(b, { act: 1 }); }); assert.equal(vu(ev, 'releve'), 1); assert.equal(a.etat, 'ok'); assert.equal(b.dos.releves, 1); assert.equal(m.fini, null);
  const s = monde(0, 1); s.tomber(s.g[0], null); tourner(s, 12); assert.equal(s.g[0].etat, 'ok'); assert.equal(s.fini, null); const t = monde(0, 4); for (const g of t.g) { g.second = 0; t.tomber(g, null); } tourner(t, 1); assert.equal(t.fini, 'pris');
});
test('tricheurs : un téléphone ne se téléporte pas, ne traverse rien, et un geste absurde ne casse rien', () => {
  const m = monde(0, 1), g = m.g[0], x = g.x, z = g.z; tourner(m, 0.5); m.geste(g, { n: 1, f: g.f, x: x + 40, z: z - 30, a: 0, v: 5 }); assert.ok(Math.hypot(g.x - x, g.z - z) < 7); for (let i = 0; i < 200; i++) { m.geste(g, { f: g.f, x: g.x + 1e6, z: -1e6, a: 1e9, v: 1e9, dB: 1e9, sec: 1e9 }); m.pas(0.05); } assert.ok(I.bord(m.L, g.x, g.z) < 0.2 && Number.isFinite(g.a) && g.v <= I.COURSE); JSON.parse(JSON.stringify(m.trame([])));
});

// ---------- les nouvelles bêtes, les blessures, le pistolet ----------
const nu = (m) => { m.L.ronds = []; m.L.murs = []; m.L.cases = {}; m.L.caches = []; m.cartes = {}; return m; }; // sans arbre ni mur
const seule = (m, e, x, z) => { const b = m.bete(e, x, z); b.x = x; b.z = z; m.b = [b]; return b; };
test('carnotaure : il gratte, fonce tout droit, renverse qui reste et manque qui s’écarte', () => {
  for (const ecarte of [false, true]) { const m = nu(monde(4, 1)), g = m.g[0]; m.deplacer(g, 40, 50); g.grace = 0; const b = seule(m, 'carno', 40, 41); b.a = 0; b.proie = g.id; b.vu = m.t; b.mode = 'chasse'; const ev = tourner(m, 5, (w) => { w.g[0].immobile = 0; b.vu = w.t; if (ecarte && b.fonce) w.deplacer(g, 43, 50); }); assert.ok(vu(ev, 'fonce') >= 1); assert.equal(vu(ev, 'croque') > 0, !ecarte, 'écarte ' + ecarte); if (!ecarte) assert.equal(g.plaies, 2); }
});
test('faucheur : aveugle, il frappe là où il a entendu, et laisse qui s’est éloigné sans bruit', () => {
  for (const part of [false, true]) { const m = nu(monde(4, 1)), g = m.g[0]; m.deplacer(g, 40, 50); g.grace = 0; const b = seule(m, 'faucheur', 40, 44); b.a = 0; assert.equal(m.vue(b, g), 0, 'il ne voit rien'); b.alerte = 0.9; m.bruiter(g.x, g.z, 14, 0.5, g, 'voix'); assert.equal(b.mode, 'chasse'); if (part) { m.deplacer(g, 44, 52); g.bas = true; } g.grace = 0; const ev = tourner(m, 5); assert.equal(vu(ev, 'croque') > 0, !part, 'part ' + part); }
});
test('paisibles : ils ne mordent jamais, un coureur les fait détaler, et le chant couvre les voix', () => {
  const m = monde(0, 1), g = m.g[0], b = seule(m, 'galli', g.x + 4, g.z); g.v = 5; const r = m.paitre(b, { ...b, vue: 11 }, 0.05); assert.equal(r, undefined); assert.equal(b.mode, 'fuit'); const c = seule(m, 'para', g.x + 6, g.z - 4); g.v = 0; c.chanteA = 0; const ev = tourner(m, 1); assert.equal(vu(ev, 'chante'), 1); assert.ok(m.masque > m.t); assert.equal(m.danger(g), 99); tourner(m, 60); assert.equal(g.etat, 'ok');
});
test('blessures : on boite sans courir, puis on ne tire plus, puis on est perdu, et une trousse en ôte une', () => {
  assert.equal(I.vitesse(1, { plaies: 1 }), I.vitesse(0.7, { plaies: 1 })); assert.ok(I.vitesse(1, { plaies: 2 }) < I.vitesse(1, { plaies: 1 }) && I.vitesse(1, { plaies: 1 }) < I.MARCHE);
  const m = monde(0, 2), [a, b] = m.g; m.tomber(a, null); assert.equal(a.plaies, 1); m.relever(a, b); m.tomber(a, null); assert.equal(a.etat, 'terre'); m.relever(a, b); assert.equal(a.plaies, 2); m.tirer(a); assert.equal(a.balles, 2, 'trop blessé pour tirer'); const s = m.butin.findIndex((o) => o.g === 'soin'); assert.ok(s >= 0); m.deplacer(a, m.butin[s].x, m.butin[s].z); tourner(m, 3, (w) => w.geste(a, { act: 1 })); assert.equal(a.plaies, 1); assert.ok(m.butin[s].pris); a.plaies = 2; m.tomber(a, null); assert.equal(a.etat, 'perdu'); m.deplacer(b, a.x + 1, a.z); assert.equal(m.possible(b), null, 'on ne relève pas un perdu'); assert.equal(m.fini, null); m.tomber(b, null); tourner(m, 1); b.second = 0; tourner(m, 1); assert.equal(m.fini, 'pris');
});
test('pistolet : une balle arrache un ami à la gueule, fait reculer chaque bête, et réveille l’île', () => {
  const m = nu(monde(0, 2)), [a, b] = m.g; m.deplacer(a, 50, 60); m.deplacer(b, 50, 56); a.grace = b.grace = 0; const r = seule(m, 'raptor', 50, 55); r.proie = b.id; m.mordre(r, b); a.a = Math.atan2(r.x - a.x, r.z - a.z); m.geste(a, { tir: 1 }); assert.equal(b.etat, 'ok'); assert.equal(b.plaies, 1); assert.equal(r.mode, 'fuit'); assert.equal(a.balles, 1); m.geste(a, { tir: 1 }); assert.equal(a.balles, 1, 'pas deux coups à la fois');
  for (const e of ['trex', 'carno', 'faucheur']) { const w = nu(monde(0, 1)), g = w.g[0]; w.deplacer(g, 50, 60); const x = seule(w, e, 50, 55); x.mode = 'chasse'; x.proie = g.id; g.a = Math.PI; w.tirer(g); assert.equal(x.mode, 'sonne', e); w.t += 5; w.tirer(g); w.tirer(g); assert.equal(g.balles, 0); }
  const n = nu(monde(0, 1)), g = n.g[0]; n.deplacer(g, 50, 60); g.a = 0; const loin = seule(n, 'raptor', 57, 47); loin.mode = 'ronde'; n.tirer(g); assert.equal(loin.mode, 'cherche', 'le coup s’entend de loin'); let t = 0; for (let k = 0; k < 400; k++) t += I.creer(1, k * 31 + 1, 4).butin.filter((o) => o.g === 'balle').length; assert.ok(t / 400 > 0.8 && t / 400 < 1.2, 'une balle par chapitre à quatre, en moyenne : ' + t / 400);
});

// ---------- les nuits ----------
test('équilibre : des joueurs maladroits passent en doux et en normal, bien moins en féroce, et trop parler coûte cher', () => {
  // Le hasard est fixé : un échec se rejoue à l'identique. Mesuré sur 600 à 1 000 chapitres : 49 % en féroce quand on parle sans arrêt (64 % à quatorze mots par minute, trop près du seuil pour si peu de chapitres), 84 % seul en normal.
  const part = (n, niveau, tours, bavard) => { const hasard = tirage(11 + n); let ok = 0, k = 0; for (let g = 0; g < tours; g++) for (let ch = 0; ch < 5; ch++, k++) ok += chapitre(ch, n, niveau, g * 131 + ch, 0, 0.35, bavard, undefined, undefined, hasard).ok; return ok / k; };
  for (const n of [1, 4]) { assert.ok(part(n, 'doux', 4) >= 0.75, 'doux ' + n); assert.ok(part(n, 'normal', 8) >= 0.65, 'normal ' + n); } assert.ok(part(4, 'feroce', 8, 40) <= 0.7, 'féroce et bavards'); assert.ok(BANDES.doux > BANDES.normal && BANDES.normal >= BANDES.feroce && bobines('feroce', 1) === 2 && bobines('normal', 4) === 1);
});

// ---------- la page ----------
test('page : tout est chargé, le style ne déborde pas, l’affiche est là, et les textes tiennent', () => {
  const lire = (f) => readFileSync(new URL('../public/' + f, import.meta.url), 'utf8'), css = lire('dinos.css').replace(/\/\*[^]*?\*\//g, ''); for (const [, s] of css.matchAll(/(?:^|[{};])\s*([^{};]+)\{/g)) for (const x of s.split(',')) assert.ok(/^\s*(@|from|to|[\d.]+%)|\)\s*$/.test(x) || /\.di-/.test(x), x);
  const page = lire('index.html'); let avant = page.indexOf('/noel-dessin.js'); for (const f of ['dinos-ile', 'dinos-betes', 'dinos-decor', 'dinos-dessin', 'dinos-sons', 'dinos']) { const i = page.indexOf(`/${f}.js`); assert.ok(i > avant, f); avant = i; } assert.ok(page.includes('/dinos.css')); assert.ok(lire('affiches.js').includes('ile-qui-ecoute')); const p = readFileSync(new URL('../public/affiches/ile-qui-ecoute.webp', import.meta.url)).length; assert.ok(p > 1000 && p < 120000); assert.ok(readFileSync(new URL('../public/dinos-corps.bin', import.meta.url)).length < 1500000);
  assert.equal(JEUX.dinos.min, 1); assert.equal(JEUX.dinos.max, 8); assert.ok(JEUX.dinos.regle.length <= 500 && JEUX.dinos.accroche.length <= 260); for (const f of ['dinos.js', 'dinos-dessin.js', 'dinos-sons.js']) assert.ok(!/\bwindow\.(alert|confirm)\b/.test(lire(f)), f);
  for (const k of Object.getOwnPropertyNames(Dinos.prototype)) { const f = Object.getOwnPropertyDescriptor(Salon.prototype, k); if (f && typeof f.value === 'function' && !['constructor', 'compter'].includes(k)) assert.equal(Dinos.prototype[k].length, f.value.length, k); }
});

// ---------- des parties entières, par le réseau ----------
const PORT = 29000 + Math.floor(Math.random() * 3000), base = `http://127.0.0.1:${PORT}`, TEMPO = 0.05; let serveur, journal = '';
test.before(async () => {
  serveur = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'serveur.js'], { cwd: new URL('..', import.meta.url), env: { ...process.env, PARTY_DONNEES: join(mkdtempSync(join(tmpdir(), 'laip-di-')), 'd'), PARTY_PORT: PORT, PARTY_TEMPO: String(TEMPO), PARTY_CLAUDE: '/bin/false' } });
  serveur.stdout.on('data', (d) => (journal += d)); serveur.stderr.on('data', (d) => (journal += d)); for (let i = 0; i < 80; i++) { try { await fetch(base); break; } catch { await dors(100); } }
});
test.after(() => serveur.kill());
async function poster(chemin, corps, jeton, code = 200) { const r = await fetch(base + chemin, { method: 'POST', headers: { 'content-type': 'application/json', 'x-jeton': jeton || '' }, body: JSON.stringify(corps) }), j = await r.json(); assert.equal(r.status, code, JSON.stringify(corps) + ' → ' + JSON.stringify(j)); return j; }
// Un téléphone posé sur la table : il se dit prêt, et l'ordinateur marche pour lui après un moment.
async function telephone(pseudo) {
  const { jeton, moi } = await poster('/api/joueurs', { pseudo, emoji: '🦊', couleur: '#ff6a4d', majeur: true }), t = { jeton, id: moi.id, etat: null, trame: null, erreur: null, phases: [], bilans: [] }, coupe = new AbortController(); let fait = ''; t.agir = (a, code) => poster('/api/action', a, jeton, code); t.fermer = () => coupe.abort(); const r = await fetch(base + '/api/flux?t=' + jeton, { signal: coupe.signal });
  const etat = (s) => { const k = s.phase + s.cle; if (k === fait || s.pause) return; fait = k; t.phases.push(s.phase); if (s.phase === 'bilan') t.bilans.push(s); if (['annonce', 'bilan'].includes(s.phase) && s.moi) t.agir({ type: 'pret' }).catch((x) => { if (!t.parti) t.erreur ||= x; }); };
  (async () => { let s = ''; const dec = new TextDecoder(); try { for await (const c of r.body) { s += dec.decode(c, { stream: true }); let i; while ((i = s.indexOf('\n\n')) >= 0) { const l = s.slice(0, i); s = s.slice(i + 2); if (!l.startsWith('data: ')) continue; const m = JSON.parse(l.slice(6)); if (m.type === 'etat') { t.etat = m; if (m.salon) etat(m.salon); } else if (m.type === 'trame' && !m.raz) t.trame = m; } } } catch (x) { if (x.name !== 'AbortError') t.erreur ||= x; } })();
  t.jusqua = async (f, quoi, ms = 60000) => { for (const z = Date.now() + ms; Date.now() < z; await dors(8)) if (t.etat && t.etat.salon && f(t.etat.salon)) return t.etat.salon; assert.fail('attente trop longue : ' + quoi + ' ' + JSON.stringify(t.etat.salon).slice(0, 500) + journal.slice(-800)); }; return t;
}
async function table(...t) { await t[0].agir({ type: 'creer', jeu: 'dinos' }); const s = await t[0].jusqua((x) => x, 'salon'); for (const x of t.slice(1)) await x.agir({ type: 'rejoindre', salon: s.id }); return s.id; }
const propre = (...t) => { for (const x of t) { assert.equal(x.erreur, null); x.fermer(); } assert.ok(!/Erreur dans la partie|TypeError|ReferenceError/.test(journal), journal); };
function verifier(t, f) { const F = t.bilans[t.bilans.length - 1]; assert.ok(F.resultat.final); assert.equal(F.resultat.gagne, f.gagne); assert.ok(t.phases.includes(f.gagne ? 'evasion' : 'perdu')); assert.equal(new Set(f.classement.map((c) => c.place)).size, 1, 'on gagne ou on perd ensemble'); for (const b of t.bilans) assert.ok(b.verres.length <= 1); }

test('à trois avec une IA : la nuit entière, la pause fige tout, et l’on rejoue', { timeout: 170000 }, async () => {
  const a = await telephone('Un'), b = await telephone('Deux'); await table(a, b); await a.agir({ type: 'bot' }); await a.agir({ type: 'regler', duree: 'court', niveau: 'doux' }); await a.agir({ type: 'demarrer' }); await a.jusqua((s) => s.phase === 'jeu', 'jeu'); await dors(150); await a.agir({ type: 'pause' }); await a.jusqua((s) => s.pause, 'pause'); await dors(80); const t = a.trame.t; await dors(300); assert.equal(a.trame.t, t); await a.agir({ type: 'pause' });
  const f = await a.jusqua((s) => s.phase === 'fin', 'fin', 150000); verifier(a, f); await a.agir({ type: 'rejouer' }); await a.jusqua((s) => s.phase === 'attente', 'attente'); propre(a, b);
});
test('à huit : complet, un départ, un retardataire, des gestes absurdes, jusqu’au bout en féroce', { timeout: 170000 }, async () => {
  const a = await telephone('Prems'), b = await telephone('Bis'), d = await telephone('Tard'), id = await table(a, b); for (let i = 0; i < 6; i++) await a.agir({ type: 'bot' }).catch(() => {}); await dors(300); const plein = a.etat.salon.joueurs.length; await a.agir({ type: 'regler', duree: 'court', niveau: 'feroce' }); await a.agir({ type: 'demarrer' }); await a.jusqua((x) => x.phase === 'jeu', 'jeu');
  b.parti = true; await b.agir({ type: 'quitter' }); await a.jusqua((x) => x.joueurs.length === plein - 1, 'un de moins'); await d.agir({ type: 'rejoindre', salon: id }); for (const v of [{ x: 'x' }, { a: null }, { dB: 1e300 }, { sec: -5 }, 'rien', [], null, { act: 1, jet: 1, lam: 0, ret: 1 }]) await a.agir({ type: 'jeu', v });
  const f = await a.jusqua((x) => x.phase === 'fin', 'fin', 150000); verifier(a, f); assert.ok(f.classement.some((c) => c.id === d.id)); propre(a, b, d);
});
test('à deux : celui qui reste continue seul', { timeout: 60000 }, async () => {
  const a = await telephone('Part'), b = await telephone('Reste'); await table(a, b); await a.agir({ type: 'regler', duree: 'court' }); await a.agir({ type: 'demarrer' }); await b.jusqua((s) => s.phase === 'jeu', 'jeu'); a.parti = true; await a.agir({ type: 'quitter' }); const s = await b.jusqua((x) => x.joueurs.length === 1, 'seul'); assert.equal(s.phase, 'jeu'); assert.equal(s.hote, b.id); await b.agir({ type: 'terminer' }); await b.jusqua((x) => x.phase === 'fin', 'fin'); propre(a, b);
});
test('télé : dans la carlingue, elle prend les yeux du joueur ; une grosse bête devant lui la fait changer de côté', () => {
  const L = I.creer(0, 5, 4), a = { x: L.carlingue.x, z: L.carlingue.z, a: Math.PI / 2 }; let tv = null, t = 0; for (; t < 5; t += 0.05) tv = I.cadrer(L, tv, a, t, 0.05); assert.ok(tv.oeil);
  const b = { x: L.depart.x, z: L.depart.z, a: L.depart.a }; tv = null; for (t = 0; t < 5; t += 0.05) tv = I.cadrer(L, tv, b, t, 0.05); assert.ok(!tv.oeil); const bete = [{ x: (b.x + tv.cx) / 2, z: (b.z + tv.cz) / 2, a: 0, r: 1.2 }]; assert.ok(I.masque(L, bete, b, tv.cx, tv.cz));
  for (; t < 12; t += 0.05) tv = I.cadrer(L, tv, b, t, 0.05, bete); assert.ok(!I.masque(L, bete, b, tv.cx, tv.cz));
});
test('télé : la caméra ne tourne jamais brusquement, change de côté au plus toutes les trois secondes, et garde le joueur en vue', () => {
  for (let ch = 0; ch < 5; ch++) { const m = new Monde({ chapitre: ch, graine: 7919, joueurs: ids(4).map((id) => ({ id, ia: () => true })) }), g = m.g[0]; let tv = null, cap = null, t = 0, coupe = 0, cache = 0, n = 0;
    while (!m.fini && g.etat !== 'sorti' && t < 120) { m.pas(0.05); m.ev = []; t += 0.05; const c = tv ? tv.coupes : 0; tv = I.cadrer(m.L, tv, g, t, 0.05); const v = Math.atan2(tv.vx - tv.cx, tv.vz - tv.cz); n++; if (!I.voit(m.L, tv.cx, tv.cz, g.x, g.z)) cache++;
      if (cap !== null && tv.coupes === c) assert.ok(Math.abs(Math.atan2(Math.sin(v - cap), Math.cos(v - cap))) / 0.05 < 1.57, 'virage brusque au chapitre ' + (ch + 1)); else if (cap !== null) { assert.ok(t - coupe > 2.9); coupe = t; } cap = v; }
    assert.ok(cache / n < 0.08, `caché ${Math.round(cache / n * 100)} % du temps au chapitre ${ch + 1}`); }
});
