// Jeux en réalité augmentée : le plan, l'équilibre, puis des parties entières par le réseau avec de faux iPhone.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { dist, MEUBLE, MUR, Plan, SOL } from '../lib/ar-plan.js';
import { Traque, TRAQUE } from '../lib/ar-traque.js';
import { compterTresor, Tresor, TRESOR } from '../lib/ar-tresor.js';
import { Lave, LAVE } from '../lib/ar-lave.js';
import { lave, theorie, traque, tresor } from './ar-mesures.js';

test('plan : zone libre, chemins autour des murs, vue cachée par les meubles', () => {
  const p = Plan.temoin(), l = p.libres(); assert.ok(p.surface() > 10); for (const i of l) assert.equal(p.code[i], SOL);
  const c = p.chemin({ x: -2.5, z: 0.8 }, { x: 2, z: 4.8 }); assert.ok(c.length > 10); for (const q of c) assert.ok([SOL, MEUBLE].includes(p.codeEn(q.x, q.z)));
  assert.equal(p.codeEn(-2.9, 2), MUR); assert.equal(p.voit({ x: 0, y: 1.4, z: 1 }, { x: 0, y: 0.15, z: 4.4 }), false, 'derrière le canapé'); assert.equal(p.voit({ x: 0, y: 1.4, z: 1 }, { x: 0, y: 1.3, z: 4.4 }), true, 'au-dessus du canapé');
  const v = p.vue(); assert.equal(v.c.length, v.l * v.h); assert.ok(v.c.length < 1500);
  const q = new Plan(); assert.equal(q.recevoir([1, 2, 3]), false); assert.equal(q.recevoir('x'), false); assert.ok(q.recevoir([0, 100, 99999, 100, -4, 100, 1.5, 100, 5, 9999])); assert.equal(q.code.reduce((a, b) => a + (b > 0), 0), 1);
});

test('équilibre : chaque camp marque autant, chaque pierre vaut deux points', () => {
  const t = theorie(); for (const x of t.pierres) assert.ok(Math.abs(x - 2) < 1e-9); assert.equal(t.volcan, 2);
  const l = lave(150); assert.ok(Math.abs(l.hasard.marcheur - 2) < 0.25 && Math.abs(l.hasard.volcan - 2) < 0.4, JSON.stringify(l)); for (const k of ['deux', 'trois', 'six']) assert.ok(l[k].marcheur < l.hasard.marcheur, 'une habitude se paie : ' + k);
  for (const [a, b] of [[1, 2], [1, 4], [2, 2], [3, 5]]) { const r = traque(a, b, 40); console.log(`traque ${a} contre ${b}`, r); assert.ok(r.chasseur / r.petit > 0.65 && r.chasseur / r.petit < 1.4, JSON.stringify(r)); assert.ok(r.parades > 0.4 && r.parades < 0.8); }
  const r = tresor(2, 2, 100); console.log('trésor 2 et 2', r); assert.ok(r.cacheur > 1.3 && r.cacheur < 2.7); assert.ok(r.plan > 1.3 && r.iphone < 3);
});

test('trésor : points selon le temps, et rien de caché hors de portée', () => {
  assert.deepEqual(compterTresor({ a: 5, b: 20, c: null }, 50).pts, { a: 4, b: 2, c: 0 }); assert.equal(compterTresor({ a: null }, 50).cacheur, 4); assert.equal(compterTresor({ a: 0 }, 50).cacheur, 0);
  const p = Plan.temoin(), m = new Tresor({ plan: p, cacheur: { id: 1 }, chercheurs: [{ id: 2, ar: true }, { id: 3 }] });
  assert.match(m.poser(1, 0, 1.4, 1.9), /grimper/); assert.match(m.poser(1, -2.9, 2), /mur/); assert.match(m.poser(1, 7, 7), /plan/); assert.equal(m.coffre, null); assert.equal(m.poser(2, 0, 1.4), null); assert.equal(m.coffre, null, 'seul le cacheur pose');
  assert.equal(m.poser(1, 0, 1.4), null); assert.match(m.poser(1, 0.3, 1.4), /un mètre/); assert.equal(m.poser(1, 1.6, 2), null); assert.equal(m.etape, 'cherche');
  m.creuser(3, 0.2, 1.5); assert.notEqual(m.chercheur(3).trouve, null); m.creuser(2, 0, 1.4); assert.equal(m.chercheur(2).trouve, null, 'un iPhone ne creuse pas');
  for (let k = 0; k < 15; k++) { m.placer(2, 0, 1.4, 2, 0, -0.9, -0.4); m.pas(0.1); } assert.notEqual(m.chercheur(2).trouve, null); assert.ok(m.fini);
  for (let k = 0; k < 60; k++) { const t = new Tresor({ plan: p, cacheur: null, chercheurs: [{ id: 2, ar: true }] }); t.ouvrirLaChasse(); for (const q of [t.coffre, t.faux]) { assert.ok(q.y <= TRESOR.plafond); assert.ok(p.libres().some((i) => dist(p.centre(i), q) < TRESOR.main)); } assert.ok(dist(t.coffre, t.faux) >= 1); }
});

test('traque : on vise, on garde, on attrape ; un meuble protège, puis gratte', () => {
  const p = Plan.temoin(), m = new Traque({ plan: p, chasseurs: [{ id: 1 }], petits: [{ id: 2 }] }), q = m.petit(2), c = m.chasseur(1); m.bete.t = 99; m.croquettes = [];
  Object.assign(q, { x: 0, z: 1.4, points: 3 }); const vise = (vu) => { const d = Math.hypot(0, 1.25, 1.2); m.placer(1, 0, 1.4, 2.6, 0, -1.25 / d, -1.2 / d, vu); };
  for (let t = 0; t < m.tenue + 0.25; t += 0.1) { vise(undefined); m.pas(0.1); } assert.equal(c.points, TRAQUE.prise); assert.equal(q.points, 2); assert.equal(q.etat, 'nid'); assert.ok(c.bloque > 0);
  Object.assign(q, { x: 0, z: 2.3, etat: 'libre', chemin: null, abri: 0 }); c.bloque = 0; Object.assign(c, { points: 0 }); assert.ok(m.cache(q)); const vers = (vu) => { const v = [0, -1.25, -0.9], d = Math.hypot(...v); m.placer(1, 0, 1.4, 3.2, v[0], v[1] / d, v[2] / d, vu); };
  for (let k = 0; k < 40; k++) { vers(undefined); m.pas(0.1); } assert.equal(c.points, 0, 'invisible sous la table'); assert.ok(!q.gratte); for (let k = 0; k < 40 && !c.points; k++) { vers(undefined); m.pas(0.1); } assert.ok(c.points > 0, 'après quatre secondes et demie, ça gratte');
  // Le lidar de l'iPhone a le dernier mot sur ce qu'il voit.
  Object.assign(q, { x: 0, z: 1.4, etat: 'libre', chemin: null, gratte: false, abri: 0 }); c.bloque = 0; c.points = 0; for (let k = 0; k < 30; k++) { vise(null); m.pas(0.1); } assert.equal(c.points, 0);
});

test('lave : courir annule la vague, rester immobile hors d’une pierre aussi', () => {
  const m = new Lave({ plan: Plan.temoin(), marcheurs: [{ id: 1 }, { id: 2 }], volcans: [{ id: 3 }], vagues: 1 }); m.placer(1, 0, 1.4, 1.4, 0, 0, 1); m.placer(2, 1.4, 1.4, 4.6, 0, 0, 1); m.pas(0.1); assert.equal(m.etape, 'visee'); assert.ok(m.marcheurs.every((x) => !x.pierres.length), 'les pierres sortent après le choix du volcan');
  const cible = m.marcheur(m.volcan(3).contre), autre = m.marcheurs.find((x) => x !== cible); m.viser(3, 2); while (m.etape === 'visee') m.pas(0.1); m.viser(3, 0); assert.equal(m.volcan(3).vise, 2, 'trop tard pour changer');
  for (const x of m.marcheurs) { assert.equal(x.pierres.length, 3); assert.deepEqual(x.pierres.map((p) => p.v).sort(), [0, 1, 2]); }
  const toutes = m.marcheurs.flatMap((x) => x.pierres); for (const a of toutes) for (const b of toutes) if (a !== b) assert.ok(dist(a, b) > 0.35);
  const six = cible.pierres.find((p) => p.v === 2), deux = autre.pierres.find((p) => p.v === 0); autre.saute = 1;
  for (let k = 0; m.etape === 'marche'; k++) { m.placer(cible.id, six.x, 1.4, six.z, 0, 0, 1); m.placer(autre.id, deux.x + (k < 12 ? (k % 2 ? 1 : 0) : 0), 1.4, deux.z + (k < 12 ? k * 0.3 : 0), 0, 0, 1); m.pas(0.1); }
  assert.equal(cible.res.quoi, 'brule'); assert.equal(m.volcan(3).points, 6); assert.equal(autre.res.quoi, 'court'); assert.equal(autre.points, 0); assert.ok(LAVE.trop < 2.2);
  // Sans volcan humain : un seul décompte. Une tape hors d'une pierre ne valide rien ; sur une pierre, elle termine l'attente.
  const s = new Lave({ plan: Plan.temoin(), marcheurs: [{ id: 1 }], volcans: [{ id: 9, ia: true }], vagues: 2 }), w = s.marcheur(1); s.placer(1, 0, 1.4, 1.4, 0, 0, 1); s.pas(0.1); assert.equal(s.etape, 'marche'); s.geste(1, 'tape'); assert.equal(w.ancre, null);
  const q = w.pierres[0]; for (let k = 0; k < 30; k++) { s.placer(1, q.x, 1.4, q.z, 0, 0, 1); s.pas(0.1); } assert.equal(s.etape, 'marche'); s.geste(1, 'tape'); assert.equal(w.ancre, q.v); s.placer(1, q.x + 1, 1.4, q.z, 0, 0, 1); assert.notEqual(w.ancre, q.v); s.placer(1, q.x, 1.4, q.z, 0, 0, 1); s.geste(1, 'tape'); s.pas(0.1); assert.equal(s.etape, 'lave'); assert.equal(w.res.sur, q.v);
});

test('gestes : une tape lance le filet, le démêle et force un coffre', () => {
  const p = Plan.temoin(), m = new Traque({ plan: p, chasseurs: [{ id: 1, gestes: true }], petits: [{ id: 2 }] }), q = m.petit(2), c = m.chasseur(1), d = Math.hypot(1.25, 1.2); m.bete.t = 99; m.croquettes = []; Object.assign(q, { x: 0, z: 1.4 });
  const vise = () => { m.placer(1, 0, 1.4, 2.6, 0, -1.25 / d, -1.2 / d); m.pas(0.1); }; vise(); m.geste(1, 'tape'); assert.equal(c.points, 0, 'cercle pas encore plein'); for (let k = 0; k < 40; k++) vise(); assert.equal(c.points, 0, 'sans tape, pas de prise'); m.geste(1, 'tape'); assert.equal(c.points, 1); assert.equal(q.etat, 'nid');
  const avant = c.bloque; m.geste(1, 'tape'); assert.equal(c.bloque, avant, 'taper ne recharge pas le filet');
  // À cinq tapes par seconde, le filet revient aussi vite que sans les gestes. Une application d'avant peut encore secouer.
  Object.assign(c, { coince: true, bloque: TRAQUE.coince }); let s = 0; while (c.bloque) { m.geste(1, 'tape'); c.bloque = Math.max(0, c.bloque - 0.2); s += 0.2; } assert.ok(Math.abs(s - TRAQUE.bloque) < 0.3, String(s)); Object.assign(c, { coince: true, bloque: 5 }); for (let k = 0; k < 15; k++) m.geste(1, 'secoue'); assert.equal(c.bloque, 0);
  const t = new Tresor({ plan: p, cacheur: { id: 1 }, chercheurs: [{ id: 2, ar: true, gestes: true }] }), x = t.chercheur(2); t.poser(1, 0, 1.4); t.poser(1, 1.6, 2); const la = (z) => { t.placer(2, z, 1.4, z ? 2.6 : 2, 0, -0.9, -0.4); t.pas(0.1); };
  for (let k = 0; k < 20; k++) la(0); assert.equal(x.trouve, null, 'regarder ne suffit plus'); assert.ok(x.force); for (let k = 0; k < 4; k++) { t.geste(2, 'tape'); la(0); } assert.equal(x.trouve, null); t.geste(2, 'tape'); la(0); assert.notEqual(x.trouve, null);
});

test('trésor : chaque serrure a son geste, le fantôme brouille et fuit, un parchemin montre le vrai', () => {
  const p = Plan.temoin(); for (const [serrure, g, n] of [['coups', 'tape', 5], ['sable', 'tape', 5], ['roue', 'cran', 3]]) {
    const t = new Tresor({ plan: p, cacheur: { id: 1 }, serrure, chercheurs: [{ id: 2, ar: true, gestes: true, serrures: true }] }), x = t.chercheur(2); t.poser(1, 0, 1.4); t.poser(1, 1.6, 2); t.fantome.attend = 99; const la = () => { t.placer(2, 0, 1.4, 2, 0, -0.9, -0.4); t.pas(0.1); }; la();
    for (const faux of ['tape', 'secoue', 'cran']) if (faux !== g && serrure + faux !== 'sablesecoue') for (let k = 0; k < 9; k++) { t.geste(2, faux); la(); } // les applications d'avant secouent encore le sable
    assert.equal(x.trouve, null, serrure); for (let k = 0; k < n; k++) { assert.equal(x.trouve, null, serrure); t.geste(2, g); la(); } assert.notEqual(x.trouve, null, serrure);
  }
  const t = new Tresor({ plan: p, cacheur: { id: 1 }, chercheurs: [{ id: 2, ar: true, gestes: true, serrures: true }] }), f = t.fantome; t.poser(1, -2, 4); t.poser(1, 1.6, 2); Object.assign(f, { la: true, x: 0, z: 1 }); t.hanter(2, 1, 1); assert.equal(f.va, null, 'seul le cacheur le dirige'); t.hanter(1, 0.5, 1); assert.deepEqual(f.va, { x: 0.5, z: 1 }); f.va = null;
  t.placer(2, 0, 1.4, 2.2, 0, -0.45, -0.89); assert.equal(t.brouille(t.chercheur(2)), true); for (let k = 0; k < 4; k++) t.geste(2, 'tape'); assert.equal(f.la, false); assert.equal(t.brouille(t.chercheur(2)), false);
  const q = t.parchemins[0]; assert.equal(t.parchemins.length, 2); assert.ok(t.lire(t.chercheur(2), q)); assert.equal(t.lire(t.chercheur(2), q), false); const e = q.a - Math.atan2(t.coffre.x - q.x, t.coffre.z - q.z); assert.ok(Math.abs(e) <= TRESOR.ecart / 57.3 + 1e-9);
});

// Deux pièces séparées par une cloison, une porte au bout, et un scan comme les vrais : la cloison n'est vue qu'à moitié, il en manque des cases.
function deuxPieces() {
  const p = new Plan(), bloc = (x, z, l, h, code, haut = 0) => { for (let a = x + 0.1; a < x + l; a += 0.2) for (let b = z + 0.1; b < z + h; b += 0.2) p.poser(p.case(a, b), code, haut); };
  bloc(-4, 0, 8, 5, SOL); bloc(-0.2, 0, 0.2, 3.8, MUR, 24); bloc(-0.2, 1, 0.2, 0.8, MEUBLE, 6); bloc(-0.2, 2.4, 0.2, 0.2, SOL); bloc(-0.2, 3, 0.2, 0.4, 0); // une porte de 1,2 m au fond
  bloc(-4.2, 0, 0.2, 5, MEUBLE, 9); bloc(1.6, 1.6, 1, 0.8, MEUBLE, 4); bloc(-2.6, 2, 0.8, 0.6, MEUBLE, 5); p.version = 1; return p;
}
test('murs : une cloison vue à moitié reste solide, une porte reste ouverte', () => {
  const p = deuxPieces(), s = p.solides(); for (let z = 0.1; z < 3.8; z += 0.2) assert.ok(s[p.case(-0.1, z)], 'trou à ' + z.toFixed(1)); assert.ok(!s[p.case(-0.1, 4.3)], 'la porte'); assert.ok(s[p.case(-4.1, 2)], 'le bord du scan'); assert.ok(!s[p.case(2.1, 2)], 'la table'); assert.ok(!s[p.case(-2.3, 2.3)]);
  assert.equal(p.mur({ x: -1, z: 1.4 }, { x: 1, z: 1.4 }), true); assert.equal(p.mur({ x: -1, z: 4.4 }, { x: 1, z: 4.4 }), false); assert.equal(p.mur({ x: 1, z: 2 }, { x: 3, z: 2 }), false, 'une table n’est pas un mur'); assert.match(p.vue().c, /[A-Z]/);
  const c = p.chemin({ x: -1.5, z: 1.4 }, { x: 1.5, z: 1 }, (i) => p.marche(i)); assert.ok(c.some((q) => q.z > 3.9), 'on passe par la porte'); for (const q of c) assert.equal(s[p.case(q.x, q.z)], 0);
});

test('murs : pendant des parties entières, personne ne traverse et rien ne se touche au travers', () => {
  const coupe = (p, a, b) => { for (let u = 0; u <= 1; u += 0.05) if (p.solides()[p.case(a.x + (b.x - a.x) * u, a.z + (b.z - a.z) * u)]) return true; return false; }, saute = (a, b) => dist(a, b) > 0.35; let pas = 0, prises = 0;
  for (let k = 0; k < 12; k++) {
    const p = deuxPieces(), m = new Traque({ plan: p, chasseurs: [{ id: 1, ia: true }, { id: 2, ia: true }], petits: [{ id: 3, ia: true }, { id: 4, ia: true }, { id: 5, ia: true }], ambiance: 'rage' });
    while (!m.fini) {
      const avant = [...m.petits, m.bete].map((e) => ({ x: e.x, z: e.z, etat: e.etat })); m.pas(0.1); pas++;
      [...m.petits, m.bete].forEach((e, i) => { if (e.etat === 'nid') return; assert.equal(p.solides()[p.case(e.x, e.z)], 0, 'dans un mur'); if (m.t > 0.2 && avant[i].etat !== 'nid' && !saute(avant[i], e)) assert.ok(!coupe(p, avant[i], e), 'à travers un mur'); });
      for (const v of m.ev) if (v[0] === 'griffe') assert.equal(p.mur(m.bete, m.chasseur(v[1])), false); prises += m.ev.filter((v) => v[0] === 'pris').length; m.ev = [];
      if (k % 2 && Math.abs(m.t - 30) < 0.05) { for (let z = 0.1; z < 2; z += 0.2) p.poser(p.case(1.1, z), MUR, 20); p.version++; } // le scan découvre un mur en pleine partie
    }
    const t = new Tresor({ plan: p, cacheur: null, chercheurs: [{ id: 1, ia: true, ar: true }, { id: 2, ia: true }] }); while (!t.fini) { t.pas(0.1); if (t.fantome.la) assert.equal(p.solides()[p.case(t.fantome.x, t.fantome.z)], 0, 'le fantôme contourne'); }
    const l = new Lave({ plan: p, marcheurs: [{ id: 1, ia: true }], volcans: [], vagues: 6 }); while (!l.fini) { l.pas(0.1); if (l.etape === 'marche' && l.t < 0.05) for (const q of l.marcheurs[0].pierres) assert.equal(p.mur(l.marcheurs[0], q), false, 'une pierre derrière un mur'); }
  }
  assert.ok(pas > 5000 && prises > 20, `${pas} pas, ${prises} prises`);
  // Même si le lidar jure voir le petit, même s'il gratte, et même si la Bête est sonnée.
  const p = deuxPieces(), m = new Traque({ plan: p, chasseurs: [{ id: 1, gestes: true }], petits: [{ id: 2 }] }), q = m.petit(2), c = m.chasseur(1); m.croquettes = []; Object.assign(q, { x: 0.5, z: 1.4, gratte: true, abri: 9 }); Object.assign(m.bete, { x: 0.7, z: 1.4, etat: 'sonne', t: 99, vie: 7 });
  for (let k = 0; k < 50; k++) { q.gratte = true; const d = Math.hypot(1.5, 1.25); m.placer(1, -1, 1.4, 1.4, 1.5 / d, -1.25 / d, 0, 2); m.pas(0.1); m.geste(1, 'tape'); } assert.equal(c.points, 0); assert.equal(c.charge, 0); assert.equal(m.bete.vie, 7);
});

// ---------- réseau ----------
const PORT = 28770 + Math.floor(Math.random() * 200) * 10, base = `http://127.0.0.1:${PORT}`, TEMPO = 0.08; let serveur, journal = '';
test.before(async () => {
  serveur = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'server.js'], { cwd: new URL('..', import.meta.url), env: { ...process.env, PARTY_DONNEES: join(mkdtempSync(join(tmpdir(), 'laip-ar-')), 'd'), PARTY_PORT: PORT, PARTY_TEMPO: String(TEMPO), PARTY_CLAUDE: '/bin/false' } });
  serveur.stdout.on('data', (d) => (journal += d)); serveur.stderr.on('data', (d) => (journal += d));
  for (let i = 0; i < 80; i++) { try { await fetch(base); break; } catch { await new Promise((o) => setTimeout(o, 100)); } }
});
test.after(() => serveur.kill());
async function poster(chemin, corps, jeton, code = 200) {
  const r = await fetch(base + chemin, { method: 'POST', headers: { 'content-type': 'application/json', 'x-jeton': jeton || '' }, body: JSON.stringify(corps) }), j = await r.json();
  assert.equal(r.status, code, JSON.stringify(corps).slice(0, 200) + ' → ' + JSON.stringify(j)); return j;
}
async function brancher(jeton, moi, vue = 'tel') {
  const t = { jeton, moi, etat: null, trames: [], erreur: null }, coupe = new AbortController(); t.agir = (a, code) => poster('/api/action', a, jeton, code); t.fermer = () => coupe.abort();
  const r = await fetch(`${base}/api/flux?vue=${vue}&t=${jeton}`, { signal: coupe.signal });
  (async () => { let s = ''; const dec = new TextDecoder(); try { for await (const c of r.body) { s += dec.decode(c, { stream: true }); let i; while ((i = s.indexOf('\n\n')) >= 0) { const l = s.slice(0, i); s = s.slice(i + 2); if (!l.startsWith('data: ')) continue; const m = JSON.parse(l.slice(6)); if (m.type === 'etat') t.etat = m; if (m.type === 'trame' && !m.raz) { t.trames.push(m); if (t.quand) t.quand(m); } } } } catch (e) { if (e.name !== 'AbortError') t.erreur = e; } })();
  t.jusqua = async (f, quoi) => { for (let i = 0; i < 1500; i++) { if (t.etat && f(t.etat)) return t.etat; await new Promise((o) => setTimeout(o, 20)); } assert.fail('attente trop longue : ' + quoi + ' ' + JSON.stringify(t.etat.salon).slice(0, 900) + journal.slice(-900)); }; return t;
}
const joueur = async (pseudo, vue) => { const { jeton, moi } = await poster('/api/joueurs', { pseudo, emoji: '🦊', couleur: '#ff6a4d' }); return brancher(jeton, moi, vue); };
// Quitter pour de bon : un salon laissé ouvert prendrait la télé de l'essai suivant.
const partir = async (...l) => { for (const x of l) { await x.agir({ type: 'quitter' }); x.fermer(); } };
const morceaux = () => { const p = Plan.temoin(), l = []; for (let i = 0; i < p.code.length; i++) if (p.code[i]) l.push(i, p.code[i] * 100 + p.haut[i]); return l; };

test('code à usage unique : la page ouvre l’application, une seule fois', async () => {
  const { jeton, moi } = await poster('/api/joueurs', { pseudo: 'Lien', emoji: '🦊', couleur: '#ff6a4d' }); await poster('/api/ar/code', {}, 'faux', 401); const { code, serveur: s } = await poster('/api/ar/code', {}, jeton); assert.match(s, /^http:\/\//); assert.match(code, /^[0-9a-f]{24}$/);
  await poster('/api/ar/entrer', { code: 'x' }, '', 403); const r = await poster('/api/ar/entrer', { code }); assert.equal(r.moi.id, moi.id); assert.notEqual(r.jeton, jeton); await poster('/api/ar/entrer', { code }, '', 403);
  const p = await fetch(base + '/repere.png'); assert.equal(p.headers.get('content-type'), 'image/png');
});

for (const jeu of ['traque', 'tresor', 'lave']) test(`${jeu} : un iPhone et deux téléphones, du calage au podium`, { timeout: 90000, concurrency: true }, async () => {
  const a = await joueur('iPhone ' + jeu, 'ar'), b = await joueur('Page ' + jeu), c = await joueur('Autre ' + jeu), S = () => a.etat.salon;
  await a.agir({ type: 'creer', jeu }); await a.jusqua((e) => e.salon, 'salon'); for (const x of [b, c]) await x.agir({ type: 'rejoindre', salon: S().id }); await a.agir({ type: 'regler', duree: 'court' }); await a.agir({ type: 'demarrer' });
  await a.jusqua((e) => e.salon.phase === 'calage', 'calage'); assert.equal(S().joueurs.find((j) => j.id === a.moi.id).ar, true); await a.agir({ type: 'pret' }, 400);
  await b.agir({ type: 'jeu', v: { plan: [0, 100] } }); await a.agir({ type: 'jeu', v: { cale: true, lidar: false } }); await a.agir({ type: 'pret' }, 400); const m = morceaux(); for (let i = 0; i < m.length; i += 800) await a.agir({ type: 'jeu', v: { plan: m.slice(i, i + 800) } });
  await a.jusqua((e) => e.salon.pretAJouer && e.salon.plan.m2 > 10, 'plan entier'); await a.agir({ type: 'pret' });
  let n = 0; const vus = new Set(), pose = (x, z, d) => a.agir({ type: 'jeu', v: { p: [x, 1.4, z, ...d], n: ++n } }).catch((e) => (a.erreur = e)), plan = Plan.temoin(); let secret = false;
  a.quand = (t) => { vus.add(t.e); if (t.jeu === 'lave') { const p = t.e === 1 && t.w[0][6][1]; pose(p ? p[0] / 100 : 0, p ? p[1] / 100 : 1.4, [0, 0, 1]); } else pose(0, 1.4, [0, -0.5, 0.8]); };
  b.quand = (t) => { const s = b.etat.salon; if (!s.monde || s.phase !== 'jeu') return; if (t.jeu === 'traque' && t.q[0]) b.agir({ type: 'jeu', v: { va: [t.q[0][1] / 100, t.q[0][2] / 100] } }).catch(() => {}); if (t.jeu === 'lave' && t.e === 0 && t.s < 0) b.agir({ type: 'jeu', v: { pierre: 1 } }).catch(() => {});
    if (t.jeu === 'tresor') { if (s.monde.moi === 'cherche' && t.x && t.k[s.monde.chercheurs.findIndex((k) => k[0] === b.moi.id)][3] === null) secret = true; const q = plan.auHasard(); if (s.monde.moi === 'cache' && !t.e) b.agir({ type: 'jeu', v: { cache: [q.x, q.z] } }).catch(() => {}); else if (t.e) b.agir({ type: 'jeu', v: { creuse: [q.x, q.z] } }).catch(() => {}); } };
  c.quand = (t) => { if (t.jeu === 'traque') { const i = c.etat.salon.monde ? c.etat.salon.monde.petits.findIndex((p) => p[0] === b.moi.id) : -1; if (i >= 0 && t.p[i][5] && !t.p[i][3] && t.p[i][0] > -5000) secret = true; } };
  const passe = setInterval(() => { if (['annonce', 'bilan'].includes(S()?.phase)) for (const x of [a, b, c]) x.agir({ type: 'pret' }).catch(() => {}); }, 60);
  await a.jusqua((e) => e.salon.phase === 'jeu', 'jeu'); await b.agir({ type: 'pause' }); await a.jusqua((e) => e.salon.pause, 'pause'); const t0 = a.trames.length; await new Promise((o) => setTimeout(o, 200)); assert.ok(a.trames.length <= t0 + 1, 'la pause fige le jeu'); await b.agir({ type: 'pause' });
  await a.jusqua((e) => e.salon.phase === 'fin', 'fin'); clearInterval(passe); assert.equal(S().classement.length, 3); assert.ok(a.trames.length > 20); assert.equal(a.erreur, null); assert.equal(secret, false, 'personne ne voit ce qui doit rester caché');
  if (jeu !== 'tresor') assert.ok(S().classement.some((x) => x.pos > 0)); if (jeu === 'lave') assert.deepEqual([...vus].sort(), [0, 1, 2]);
  await a.agir({ type: 'rejouer' }); await a.jusqua((e) => e.salon.phase === 'attente', 'attente'); await a.agir({ type: 'demarrer' }); await a.jusqua((e) => e.salon.phase === 'annonce', 'le plan sert encore'); assert.ok(!/Erreur dans la partie/.test(journal), journal.slice(-900)); await partir(a, b, c);
});

test('sans iPhone : les joueurs IA marchent dans un salon imaginaire', { timeout: 60000 }, async () => {
  const a = await joueur('Curieux'); await a.agir({ type: 'creer', jeu: 'traque' }); await a.agir({ type: 'bot' }); await a.agir({ type: 'regler', duree: 'court' }); await a.agir({ type: 'demarrer' }); await a.jusqua((e) => e.salon.phase === 'annonce', 'annonce'); assert.equal(a.etat.salon.demo, true); assert.equal(a.etat.salon.moi.ar, false);
  const passe = setInterval(() => { if (['annonce', 'bilan'].includes(a.etat.salon?.phase)) a.agir({ type: 'pret' }).catch(() => {}); }, 60); await a.jusqua((e) => e.salon.phase === 'fin', 'fin'); clearInterval(passe); assert.equal(a.etat.salon.manche, 3); assert.ok(!/Erreur dans la partie/.test(journal), journal.slice(-900)); await partir(a);
});

test('lancer avant d’ouvrir l’application : la télé montre l’image, la partie attend l’iPhone', { timeout: 60000 }, async () => {
  const a = await joueur('Pressé'), tv = await brancher('', null, 'tv'); await a.agir({ type: 'creer', jeu: 'lave' }); await a.jusqua((e) => e.salon, 'salon'); const id = a.etat.salon.id;
  await tv.jusqua((e) => e.salon && e.salon.id === id, 'la télé suit la partie préparée'); assert.equal(tv.etat.salon.phase, 'attente'); assert.equal(tv.etat.salon.ar, true); await a.jusqua((e) => e.salon.teles > 0, 'la page sait que la télé est là');
  // Avant : « Ouvre LAIP AR sur au moins un iPhone », et rien ne se passait.
  await a.agir({ type: 'demarrer' }); await a.jusqua((e) => e.salon.phase === 'calage', 'calage'); assert.equal(a.etat.salon.demo, false); assert.equal(a.etat.salon.pretAJouer, false); await a.agir({ type: 'pret' }, 400);
  await a.agir({ type: 'terminer' }); await a.jusqua((e) => e.salon.phase === 'attente', 'retour aux réglages, sans podium'); await a.agir({ type: 'demarrer' });
  const { code } = await poster('/api/ar/code', {}, a.jeton), r = await poster('/api/ar/entrer', { code }), app = await brancher(r.jeton, r.moi, 'ar'); await a.jusqua((e) => e.salon.joueurs[0].appli, 'l’application arrive après le départ');
  await app.agir({ type: 'jeu', v: { cale: true, lidar: true } }); const m = morceaux(); for (let i = 0; i < m.length; i += 800) await app.agir({ type: 'jeu', v: { plan: m.slice(i, i + 800) } }); await a.jusqua((e) => e.salon.pretAJouer, 'plan'); await app.agir({ type: 'pret' }); await a.jusqua((e) => e.salon.phase === 'annonce', 'annonce'); assert.equal(a.etat.salon.moi.ar, true);
  // iOS endort l'application quand on repasse sur la page : avec un joueur IA, on attend l'iPhone au lieu de partir dans le salon imaginaire.
  await a.agir({ type: 'terminer' }); await a.jusqua((e) => e.salon.phase === 'fin', 'fin'); app.fermer(); await a.agir({ type: 'rejouer' }); await a.jusqua((e) => !e.salon.joueurs[0].appli, 'application endormie'); await a.agir({ type: 'regler', replan: true }); await a.agir({ type: 'bot' }); await a.agir({ type: 'demarrer' }); await a.jusqua((e) => e.salon.phase === 'calage', 'on attend l’iPhone'); await partir(a); tv.fermer();
});

test('personne n’a l’application : du calage au salon imaginaire, pour l’hôte seul', { timeout: 60000 }, async () => {
  const a = await joueur('Hôte'), b = await joueur('Invité'); await a.agir({ type: 'creer', jeu: 'tresor' }); await a.jusqua((e) => e.salon, 'salon'); await b.agir({ type: 'rejoindre', salon: a.etat.salon.id }); await a.agir({ type: 'demarrer' }); await a.jusqua((e) => e.salon.phase === 'calage', 'calage');
  await b.agir({ type: 'jeu', v: { imaginaire: true } }); await a.agir({ type: 'jeu', v: { imaginaire: true } }); await a.jusqua((e) => e.salon.phase === 'annonce', 'annonce'); assert.equal(a.etat.salon.demo, true); assert.equal(a.etat.salon.joueurs.length, 3); await partir(a, b);
});

test('un podium oublié ne garde pas la télé', { timeout: 60000 }, async () => {
  const a = await joueur('Ancien'), b = await joueur('Nouveau'), tv = await brancher('', null, 'tv'), pas = setInterval(() => a.agir({ type: 'pret' }).catch(() => {}), 60);
  await a.agir({ type: 'creer', jeu: 'traque' }); await a.agir({ type: 'bot' }); await a.agir({ type: 'demarrer' }); await a.jusqua((e) => e.salon.phase !== 'attente', 'départ'); clearInterval(pas); await a.agir({ type: 'terminer' }); await a.jusqua((e) => e.salon.phase === 'fin', 'podium');
  await tv.jusqua((e) => e.salon.id === a.etat.salon.id, 'le podium se voit'); await b.agir({ type: 'creer', jeu: 'lave' }); await b.jusqua((e) => e.salon, 'salon'); await tv.jusqua((e) => e.salon.id === b.etat.salon.id, 'puis la partie suivante'); await partir(a, b); tv.fermer();
});
