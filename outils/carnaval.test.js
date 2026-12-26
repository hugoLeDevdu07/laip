// Le Roi Carnaval : la route partagée, la farandole, les coups, chaque danger et son geste, l'équilibre, puis des parties entières par le réseau.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ARLEQUIN, CAGE, CHOC, COUP, DORT, ELAN, FEU, FORCES, FUITE, LIEN, Monde, OBUS, PIED, TONNEAU, force } from '../lib/carnaval-monde.js';
import { FLAMBEAUX } from '../lib/carnaval.js';
import { chasse, table as mains } from './carnaval-mesures.js';

const R = globalThis.CarnavalRoute, dors = (ms) => new Promise((o) => setTimeout(o, ms)), suite = R.suite, moy = (l) => l.reduce((a, b) => a + b, 0) / l.length;
// Une bagarre calme : personne ne joue tout seul, et le Roi n'attaque pas.
function calme(n = 2, quartier = 0) { const m = new Monde({ quartier, joueurs: Array.from({ length: n }, (_, id) => ({ id: id + 1, ia: () => false })), hasard: suite(11) }); m.mode = 'bagarre'; m.avance = 0; m.prochaine = 1e9; m.g.forEach((g, i) => { g.x = -6 + i * 4; g.z = 18; g.dy = 0.6; g.abri = 0; }); return m; } // chacun pousse à peu près aux deux tiers
const tourner = (m, s) => { for (let i = 0; i < Math.round(s / 0.05); i++) m.pas(0.05); }, vu = (m, q) => m.ev.filter((e) => e[0] === q).length;

test('route : les points d’un quartier font le compte, le téléphone et le PC conduisent pareil', () => {
  for (const Q of R.QUARTIERS) { assert.ok(Math.abs(Q.points.reduce((s, p) => s + p.part, 0) - 1) < 1e-9); for (const p of Q.points) assert.ok(Math.abs(p.x) + 0.2 < R.LARGE - R.BORD, 'on peut se mettre en face'); }
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8].map(R.ensemble), [1, 2, 2, 2, 3, 3, 4, 4]); const a = { x: 0, z: 18, vx: 0, vz: 0 }, b = { ...a }; for (let i = 0; i < 60; i++) R.conduire(a, 1, 0.5, 1 / 60, null); for (let i = 0; i < 20; i++) R.conduire(b, 1, 0.5, 1 / 20, null); assert.ok(Math.abs(a.x - b.x) < 0.6 && Math.abs(a.z - b.z) < 0.6, 'peu importe la cadence'); R.conduire(a, 0, 0, 0.25, null); assert.ok(Math.abs(a.vx) < 0.5, 'lâché, on ne glisse plus de côté');
  const pousse = { x: 0, z: 18, vx: 0, vz: 0 }, lache = { ...pousse }, vire = { ...pousse }, tient = { ...pousse }; for (let i = 0; i < 80; i++) { R.conduire(pousse, 0, 1, 0.05, null); R.conduire(lache, 0, 0, 0.05, null); R.conduire(vire, 0, 1, 0.05, null, 1); R.conduire(tient, 0.9, 1, 0.05, null, 1); } assert.ok(pousse.z < 9 && lache.z > R.CONDUITE.portee, 'pousser rapproche, lâcher met hors de portée'); assert.ok(R.frotte(vire.x, 1) && vire.x < 0 && tient.x > 3, 'un virage à droite pousse à gauche, et le manche suffit à le tenir');
});
test('farandole : on suit tout seul, l’élan vient deux à trois fois plus vite, et la file se paie en carambolages', () => {
  let m = calme(2), [a, b] = m.g; a.x = b.x = 0; a.z = 14; b.z = 17; a.elan = b.elan = 0; tourner(m, 2); assert.equal(b.chef, a); const suiveur = b.elan, tete = a.elan; m = calme(2); m.g[1].elan = 0; tourner(m, 2); const seul = m.g[1].elan; assert.ok(suiveur / seul >= 2 && suiveur / seul <= 3.2, `${suiveur} contre ${seul}`); assert.ok(tete > seul, 'celui qui tire y gagne aussi');
  m = calme(2); [a, b] = m.g; a.x = b.x = 0; a.z = 14; b.z = 17; tourner(m, 0.5); m.diriger(a, 0.5, 0.6); tourner(m, 0.4); m.diriger(a, 0, 0.6); tourner(m, 1); assert.ok(Math.abs(a.x - b.x) < 0.6, 'le pouce au repos, la caisse suit'); m.toucher(a, 'obus'); tourner(m, CHOC.domino + 0.1); assert.deepEqual(m.ev.filter((e) => e[0] === 'choc').map((e) => e[2]), ['obus', 'domino']);
  m = calme(2); [a, b] = m.g; a.x = b.x = 0; a.z = 14; b.z = 17; tourner(m, 0.3); m.toucher(a, 'obus'); m.diriger(b, 1, 0.6); tourner(m, 1); assert.equal(vu(m, 'choc'), 1, 's’écarter à temps sauve');
});
test('coups : attendre rapporte plus par point d’élan, frapper ensemble aussi, et à côté ça ne fait presque rien', () => {
  assert.ok(Math.abs(force(100) - 10) < 1e-9 && force(50) * 2 < 7.5 && force(25) * 4 < 6); const coup = (x, elan, q = 0) => { const m = calme(3, q), g = m.g[0]; g.x = x; g.elan = elan; m.foncer(g); tourner(m, 1.2); return [m, g]; };
  let [m, g] = coup(-4.7, 100); assert.ok(Math.abs(g.degats - 10) < 0.01); assert.equal(g.elan < 15, true); [m, g] = coup(0, 100); assert.ok(g.degats <= 10 * COUP.armure + 0.01 && vu(m, 'cuirasse') === 1); [m, g] = coup(-4.7, ELAN.mini - 6); assert.equal(vu(m, 'fonce'), 0); assert.equal(vu(m, 'court'), 1);
  m = calme(3); m.g.forEach((x, i) => { x.x = -4.7 + (i - 1) * 0.9; x.z = 14 + i * 3; x.elan = 100; m.foncer(x); }); tourner(m, 1.2); assert.deepEqual(m.ev.filter((e) => e[0] === 'coup').map((e) => e[4]), [1, 2, 3]); assert.ok(Math.abs(m.g.reduce((s, x) => s + x.degats, 0) - 36) < 0.1);
});
test('quartiers : canons puis grosse caisse, pied planté, cage à ouvrir ensemble, et il s’enfuit entre deux', () => {
  let m = calme(2, 0); assert.deepEqual(m.points.map((p) => p.ouvert), [1, 1, 0]); m.blesser(m.g[0], m.points[0], 1e9, 1); assert.equal(m.mode, 'course'); assert.ok(m.avance > 30); m.mode = 'bagarre'; m.avance = 0; m.blesser(m.g[0], m.points[1], 1e9, 1); assert.equal(m.points[2].ouvert, 1); m.blesser(m.g[0], m.points[2], 1e9, 1); assert.equal(m.fini, 'gagne');
  m = calme(2, 1); assert.ok(m.points.every((p) => !(p.ouvert > 0))); m.pied(); const i = m.pieds[0].i; tourner(m, PIED.avertit + 0.1); assert.ok(m.points[i].ouvert > 3); tourner(m, PIED.plante); assert.equal(m.points[i].ouvert, 0);
  m = calme(4, 2); const [a, b] = m.g; a.elan = b.elan = 30; m.foncer(a); tourner(m, CAGE.fenetre + 0.6); m.foncer(b); tourner(m, 0.7); assert.equal(vu(m, 'coeur'), 0, 'chacun son tour ne suffit pas'); a.elan = b.elan = 30; m.foncer(a); tourner(m, 0.9); b.elan = 30; m.foncer(b); tourner(m, 0.7); assert.equal(vu(m, 'coeur'), 1); assert.ok(m.points[0].ouvert > 4); tourner(m, CAGE.ouverte); assert.equal(vu(m, 'referme'), 1);
  m = calme(1, 0); m.duree = 999; m.g[0].dy = 1; m.fuir(); for (let i = 0; i < 1200 && m.mode === 'course'; i++) { const v = m.tournant; m.diriger(m.g[0], v && v.t > -0.3 ? v.s * 0.75 : 0, 1); m.pas(0.05); } const seul = m.modeT; assert.ok(m.mode === 'bagarre' && vu(m, 'rattrape') === 1, 'même seul, on le rattrape ' + seul);
});
test('poursuite : sans pousser on ne le rattrape jamais, et une seule attaque court à la fois', () => {
  const suivre = (geste, n = 3) => { const m = new Monde({ quartier: 0, joueurs: Array.from({ length: n }, (_, id) => ({ id: id + 1, ia: () => false })), hasard: suite(5) }); m.duree = 999; m.fuir(); let t = 0; while (m.mode === 'course' && t < 60) { for (const g of m.g) geste(m, g); m.pas(0.05); t += 0.05; } return [t, m]; }, corde = (m) => (m.tournant && m.tournant.t > -0.3 ? m.tournant.s * 0.7 : 0);
  let [t, m] = suivre((x, g) => x.diriger(g, 0, 0)); assert.ok(t >= 60 && m.avance === FUITE.max, 'lâcher le manche le laisse filer'); [t, m] = suivre((x, g) => x.diriger(g, 0, 1)); const droit = t; assert.ok(vu(m, 'frotte') > 0, 'tout droit, on racle dans les virages'); [t, m] = suivre((x, g) => x.diriger(g, corde(x), 1)); const vire = t; assert.ok(vire < droit - 2, `bien tourner fait gagner du temps : ${vire} contre ${droit}`); const turbo = suivre((x, g) => { x.diriger(g, corde(x), 1); if (g.elan > 50) x.foncer(g); })[0]; assert.ok(turbo < vire - 1 && turbo > 9, `le turbo aussi, mais il ne se laisse pas rattraper d’un coup : ${turbo}`);
  assert.ok(m.g.every((g) => g.elan > 40), 'les lampions servent à tout le monde');
  for (let q = 0; q < 3; q++) { const w = new Monde({ quartier: q, joueurs: [1, 2, 3, 4, 5, 6, 7, 8].map((id) => ({ id })), hasard: suite(q + 3) }); while (!w.fini) { const libre = !w.occupe(); w.pas(0.05); if (w.ev.some((e) => e[0] === 'attaque')) assert.ok(libre, 'il attend que la précédente soit finie'); w.ev = []; } }
});
test('un joueur qui pose son téléphone n’avance pas, et ne fait pas perdre les autres', () => {
  const m = calme(3), [a, b, c] = m.g; tourner(m, 0.5); a.x = -4.7; assert.equal(m.renfort(), 1); m.diriger(c, 0, 0); tourner(m, DORT + 0.2); assert.equal(m.actifs(), 2); assert.equal(vu(m, 'dort'), 1); assert.ok(c.z > R.CONDUITE.portee, 'sa caisse reste loin derrière');
  const F = FORCES.quartiers[0]; assert.ok(Math.abs(m.renfort() - (F[2] * 3) / (F[1] * 2)) < 1e-9, 'le Roi vaut ce qu’il vaut pour deux'); m.diriger(c, 0, 0.5); m.pas(0.05); assert.equal(m.renfort(), 1, 'un geste et il compte de nouveau');
  const N = 16, part = [0, 1, 2].map((q) => { let g = 0; for (let i = 0; i < N; i++) { const h = suite(i * 17 + q); g += chasse(mains(4, h), q, { hasard: h, avant: (x) => { x.g[0].ia = () => false; } }).fini === 'gagne'; } return g / N; }); assert.ok(moy(part) > 0.3, 'à trois plus un absent, on gagne encore : ' + part); assert.ok(b);
});
test('dangers : chacun est annoncé, frappe qui reste, et le bon geste sauve à chaque fois', () => {
  for (const x of [OBUS.avertit, PIED.avertit, FEU.avertit, LIEN.vise + LIEN.fige, ARLEQUIN.arme]) assert.ok(x >= 0.8); assert.ok(TONNEAU.avertit + 14 / TONNEAU.vite > 1.5); assert.ok(OBUS.rayon + 0.35 < 0.9 * 9 * 1, 'sortir du disque demande moins d’une seconde');
  const essai = (q, poser, geste, champ = 'choc') => { const m = calme(1, q), g = m.g[0]; g.x = 0; g.z = 16; poser(m, g); for (let i = 0; i < 90; i++) { if (geste && i > 9) geste(m, g); m.pas(0.05); } return vu(m, champ); }; // 0,5 s de réflexe
  const D = { obus: [0, (m) => m.bombe(0, 16), (m, g) => m.diriger(g, g.x < 2.4 ? 1 : 0, 0.6)], pied: [1, (m, g) => { g.x = 1.8; m.pieds.push({ i: 2, t: PIED.avertit }); }, (m, g) => m.diriger(g, g.x < 4.1 ? 1 : 0, 0.6)], serpentin: [0, (m) => m.serpentin(), (m, g) => m.diriger(g, m.t > LIEN.vise ? 1 : 0, 0.6), 'lie'], feu: [2, (m) => { m.feu(); m.feux[0].x = 5; }, (m, g) => m.diriger(g, g.x < 4.6 ? 1 : 0, 0.6)], tonneau: [0, (m) => m.roulants.push({ i: 1, q: 0, x: 0, z: 0.5, v: TONNEAU.vite, w: TONNEAU.large, t: TONNEAU.avertit }), (m, g) => m.diriger(g, g.x < 2 ? 1 : 0, 0.6)] };
  for (const [nom, [q, poser, geste, champ]] of Object.entries(D)) { assert.equal(essai(q, poser, null, champ), 1, nom + ' touche qui reste'); assert.equal(essai(q, poser, geste, champ), 0, nom + ' s’évite'); }
  for (let k = 1; k < 400; k++) { const m = calme(4, k % 3); m.h = suite(k); m.tonneaux(); const t = m.roulants.filter((o) => o.t < 1); let passe = false; for (let x = -6.5; x <= 6.5; x += 0.1) if (t.every((o) => Math.abs(o.x - x) > o.w + 0.7)) passe = true; assert.ok(passe, 'toujours un passage entre les tonneaux'); m.roulants = []; m.trou = 0; for (let i = 0; i < 6; i++) { m.barrage(); let p2 = false; for (let x = -6.5; x <= 6.5; x += 0.1) if (m.roulants.every((o) => Math.abs(o.x - x) > o.w + 0.7)) p2 = true; assert.ok(p2, 'et entre les étals'); m.roulants = []; } }
});
test('secours et Arlequins : un copain libère aussitôt, seul on s’en sort aussi, bousculer paie', () => {
  let m = calme(2), [a, b] = m.g; a.lie = LIEN.noeuds; a.lieT = 0; b.x = a.x + 6; b.z = a.z; b.elan = 0; tourner(m, 0.5); m.diriger(b, -1, 0.6); tourner(m, 0.6); assert.equal(vu(m, 'libre'), 1); assert.equal(b.secours, 1); assert.ok(b.elan >= ELAN.secours); m = calme(1); [a] = m.g; a.lie = LIEN.noeuds; let t = 0; while (a.lie > 0) { m.taper(a, 6); m.pas(0.05); t += 0.05; } assert.ok(t > 1.1 && t < 2.2, 'une main folle ne va pas plus vite : ' + t); m = calme(1); [a] = m.g; a.lie = LIEN.noeuds; tourner(m, LIEN.max + 0.2); assert.equal(a.lie, 0, 'même sans rien faire');
  m = calme(1); [a] = m.g; a.x = -3; a.elan = 0; m.arlequins.push({ i: 1, x: 0, z: a.z, but: null, arme: 0, vie: 9, saute: 0, dir: 1, repos: 9 }); m.diriger(a, 1, 0.6); tourner(m, 0.6); assert.equal(a.baffes, 1); assert.ok(a.elan >= ELAN.arlequin); assert.equal(m.arlequins.length, 0);
});
test('moteur : des gestes au hasard ne cassent jamais rien, et la partie finit toujours', () => {
  for (let k = 1; k < 25; k++) {
    const h = suite(k * 7919), n = 1 + (k % 8), m = new Monde({ quartier: k % 3, niveau: ['doux', 'normal', 'feroce'][k % 3], echelle: 0.8, hasard: h, blessures: k % 4 ? null : R.QUARTIERS[k % 3].points.map(() => 0.7), joueurs: Array.from({ length: n }, (_, id) => ({ id: k % 2 ? -1 - id : id + 1, ia: () => id % 2 === 1 })) }); let t = 0;
    while (!m.fini && t < 200) { t += 0.05; const g = m.g[Math.floor(h() * n)]; switch (Math.floor(h() * 5)) { case 0: m.diriger(g, h() * 4 - 2, h() * 4 - 2); break; case 1: m.foncer(g); break; case 2: m.taper(g, h() < 0.1 ? 1e9 : 3); break; case 3: m.diriger(g, NaN, 'x'); m.taper(g, NaN); break; default: } m.pas(0.05);
      for (const x of m.g) assert.ok(Number.isFinite(x.x + x.z + x.vx + x.vz + x.elan) && x.elan >= 0 && x.elan <= 100 && Math.abs(x.x) <= R.LARGE - R.BORD + 0.01, JSON.stringify([x.x, x.z, x.elan])); assert.ok(m.points.every((p) => p.pv >= 0 && p.pv <= p.max)); assert.ok(m.obus.length < 40 && m.roulants.length < 60 && m.arlequins.length < 10 && m.feux.length < 8); }
    assert.ok(m.fini);
  }
});
test('équilibre : une table maladroite gagne plus souvent qu’elle ne perd, ne rien faire perd, et la farandole est indispensable', () => {
  const N = 14, jouer = (n, q, o = {}) => { let g = 0; for (let i = 0; i < N; i++) { const h = suite(i * 31 + q * 7 + n); g += chasse(mains(n, h), q, { hasard: h, ...o }).fini === 'gagne'; } return g / N; }, T = []; for (const q of [0, 1, 2]) for (const n of [2, 4, 8]) T.push(jouer(n, q));
  console.log('gagné du premier coup', T.map((x) => Math.round(x * 100)).join(' ')); assert.ok(moy(T) > 0.4 && moy(T) < 0.85, 'moyenne ' + moy(T)); assert.equal(jouer(4, 0, { ia: () => false }), 0); assert.ok(jouer(4, 0, { avant: (m) => { m.farandole = function () { for (const g of this.g) { g.chef = g.suiveur = null; g.rang = 0; g.file = 1; } }; } }) <= 0.1); assert.ok(moy([0, 1, 2].map((q) => jouer(4, q, { niveau: 'doux' }))) > moy([0, 1, 2].map((q) => jouer(4, q, { niveau: 'feroce' }))));
});
test('feuille de style : chaque règle part d’une classe préfixée, rien ne déborde sur la plateforme', () => { const css = readFileSync(new URL('../public/carnaval.css', import.meta.url), 'utf8').replace(/\/\*[^]*?\*\//g, ''); for (const [, s] of css.matchAll(/(?:^|[{};])\s*([^{};]+)\{/g)) for (const x of s.split(',')) assert.ok(/^\s*(\.cv-|@|from|to|[\d.]+%)|\)\s*$/.test(x) || /\.cv-/.test(x), x); });

// ---------- réseau ----------
const PORT = 36100 + Math.floor(Math.random() * 200) * 10, base = `http://127.0.0.1:${PORT}`; let serveur, journal = '';
test.before(async () => {
  serveur = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'serveur.js'], { cwd: new URL('..', import.meta.url), env: { ...process.env, PARTY_DONNEES: join(mkdtempSync(join(tmpdir(), 'laip-cv-')), 'd'), PARTY_PORT: PORT, PARTY_TEMPO: '0.05', PARTY_CLAUDE: '/bin/false' } });
  serveur.stdout.on('data', (d) => (journal += d)); serveur.stderr.on('data', (d) => (journal += d));
  for (let i = 0; i < 80; i++) { try { await fetch(base); break; } catch { await dors(100); } }
});
test.after(() => serveur.kill());
async function poster(chemin, corps, jeton, code = 200) { const r = await fetch(base + chemin, { method: 'POST', headers: { 'content-type': 'application/json', 'x-jeton': jeton || '' }, body: JSON.stringify(corps) }), j = await r.json(); assert.equal(r.status, code, JSON.stringify(corps) + ' → ' + JSON.stringify(j)); return j; }
// Un téléphone simulé. mode : 'bon' conduit et fonce, 'muet' ne touche à rien. Tous sont prêts.
async function telephone(pseudo, mode, options = {}) {
  const { jeton, moi } = await poster('/api/joueurs', { pseudo, emoji: '🦊', couleur: '#ff6a4d', ...options }), t = { jeton, id: moi.id, etat: null, trame: null, erreur: null, bilans: [], phases: new Set(), offres: 0, ev: {} }, coupe = new AbortController(); let fait = '', n = 0, tour = 0;
  t.agir = (a, code) => poster('/api/action', a, jeton, code); t.fermer = () => coupe.abort(); const doux = (a) => t.agir(a).catch((x) => { if (!t.parti || !/dans aucune partie/.test(x.message)) t.erreur ||= x; }), r = await fetch(base + '/api/flux?t=' + jeton, { signal: coupe.signal });
  const etat = (s) => { t.phases.add(s.phase); const k = s.phase + s.essai; if (s.phase === 'bilan') { t.bilans[s.essai - 1] = s; if (s.offre && s.offre.id === t.id && !s.offre.cible) { t.offres++; const c = s.joueurs.find((j) => !j.bot && j.id !== t.id); if (c) doux({ type: 'offrir', cible: c.id }); } } if (k === fait || s.pause) return; fait = k; if (['annonce', 'bilan'].includes(s.phase) && s.moi) doux({ type: 'pret' }); if (s.phase === 'brasier' && mode === 'bon') for (let i = 0; i < 4; i++) doux({ type: 'jeu', v: { k: 3 } }); };
  const jouer = (m) => {
    if (m.j) t.trame = m; for (const e of m.ev || []) t.ev[e[0]] = (t.ev[e[0]] || 0) + 1; const s = t.etat && t.etat.salon; if (mode !== 'bon' || !s || !s.monde || ++tour % 2) return; const v = (x) => doux({ type: 'jeu', v: x }); if (s.phase !== 'jeu' || !m.j) return;
    const j = m.j[s.monde.caisses.indexOf(t.id)]; if (!j) return; if (j[5] & 4) return void v({ k: 2 }); const x = j[0] / 100, P0 = R.QUARTIERS[s.monde.quartier].points; let but = null; P0.forEach((p, i) => { if (m.p[i * 2] > 0 && m.p[i * 2 + 1] > 0) { const px = s.monde.quartier === 2 ? m.r / 100 : p.x; if (but === null || Math.abs(px - x) < Math.abs(but - x)) but = px; } }); if (s.monde.quartier === 2 && but === null) but = m.r / 100;
    if (but !== null && !m.o) v({ n: ++n, x: Math.max(-1, Math.min(1, (but - x) * 0.7)), y: 0.8 }); if (m.o) v({ n: ++n, x: m.c[2] < 40 ? m.c[1] * 0.7 : 0, y: 1 }); if (j[4] >= 45 && (m.o || (but !== null && Math.abs(but - x) < 1.2))) v({ b: 1 });
  };
  (async () => { let s = ''; const dec = new TextDecoder(); try { for await (const c of r.body) { s += dec.decode(c, { stream: true }); let i; while ((i = s.indexOf('\n\n')) >= 0) { const l = s.slice(0, i); s = s.slice(i + 2); if (!l.startsWith('data: ')) continue; const m = JSON.parse(l.slice(6)); if (m.type === 'etat') { t.etat = m; if (m.salon) etat(m.salon); } else if (m.type === 'trame' && !m.raz) jouer(m); } } } catch (e) { if (e.name !== 'AbortError') t.erreur = e; } })();
  t.jusqua = async (f, quoi, ms = 40000) => { for (const z = Date.now() + ms; Date.now() < z; await dors(10)) if (t.etat && t.etat.salon && f(t.etat.salon)) return t.etat.salon; assert.fail('attente trop longue : ' + quoi + ' ' + JSON.stringify(t.etat.salon).slice(0, 500) + journal.slice(-800)); };
  return t;
}
async function table(...t) { await t[0].agir({ type: 'creer', jeu: 'carnaval' }); const s = await t[0].jusqua((x) => x, 'salon'); for (const x of t.slice(1)) await x.agir({ type: 'rejoindre', salon: s.id }); return s.id; }
const propre = (...t) => { for (const x of t) { assert.equal(x.erreur, null); x.fermer(); } assert.ok(!/Erreur dans la partie|TypeError|ReferenceError/.test(journal), journal); };
// Tout le monde a le même résultat, un flambeau par échec, un verre au plus par quartier, et la fin dit la même chose que les bilans.
function verifier(t, fin) { let fl = t.bilans[0].total === 1 ? 1 : FLAMBEAUX, q = 0; for (const s of t.bilans) { const r = s.resultat; if (r.gagne) q++; else fl--; assert.equal(r.flambeaux, fl); assert.ok(s.verres.length <= 1); assert.equal(new Set(Object.values(r.lignes).filter((l) => !l.neutre).map((l) => l.ok)).size, 1, 'on gagne ou on perd ensemble'); for (const m of r.medailles) assert.ok(r.lignes[m.id]); } assert.equal(fin.vaincu, q === t.bilans[0].total); assert.ok(fin.vaincu || fl === 0); assert.ok(fin.classement.every((c) => c.place === (fin.vaincu ? 1 : 2) && c.pos === (fin.vaincu ? 1 : 0))); }

test('à trois avec des IA, en doux : trois quartiers, la pause fige tout, le brasier, une offre', { timeout: 120000 }, async () => {
  const adulte = { majeur: true, boit: true }, a = await telephone('Un', 'bon', adulte), b = await telephone('Deux', 'bon', adulte), c = await telephone('Trois', 'bon', adulte); await table(a, b, c); await a.agir({ type: 'bot' }); await a.agir({ type: 'bot' }); await a.agir({ type: 'regler', duree: 'court', niveau: 'doux', alcool: true, corse: true }); await a.agir({ type: 'demarrer' });
  await a.jusqua((s) => s.phase === 'jeu', 'jeu'); await dors(250); await a.agir({ type: 'pause', v: true }); await a.jusqua((s) => s.pause, 'pause'); await dors(80); const t = a.trame.t, reste = a.etat.salon.reste; await dors(500); assert.equal(a.trame.t, t, 'le Roi ne bouge plus'); assert.equal(a.etat.salon.reste, reste); await a.agir({ type: 'pause', v: false }); await a.jusqua((s) => !s.pause, 'reprise');
  const f = await a.jusqua((x) => x.phase === 'fin', 'fin', 90000); verifier(a, f); assert.ok(a.ev.coup && a.ev.fonce && a.ev.attaque && a.ev.rattrape, JSON.stringify(a.ev)); if (f.vaincu) { assert.ok(a.phases.has('brasier') && a.phases.has('apotheose') && f.couronne && a.ev.attise > 0); assert.ok(a.offres + b.offres + c.offres <= 1); }
  const p = await (await fetch(base + '/api/joueurs/' + a.id)).json(); assert.equal(p.historique[0].jeu, 'carnaval'); await a.agir({ type: 'rejouer' }); await a.jusqua((x) => x.phase === 'attente', 'attente'); propre(a, b, c);
});
test('deux absents perdent leurs trois flambeaux, puis c’est fini', { timeout: 120000 }, async () => {
  const a = await telephone('Muet', 'muet'), b = await telephone('Autre', 'muet'); await table(a, b); await a.agir({ type: 'regler', duree: 'court', niveau: 'feroce' }); await a.agir({ type: 'demarrer' }); const f = await a.jusqua((x) => x.phase === 'fin', 'fin', 90000); assert.equal(a.bilans.length, FLAMBEAUX); assert.equal(f.vaincu, false); verifier(a, f); propre(a, b);
});
test('à huit : un départ et un retour en pleine course, un retardataire, des gestes absurdes', { timeout: 120000 }, async () => {
  const a = await telephone('Prems', 'bon'), b = await telephone('Bis', 'bon'), d = await telephone('Tard', 'bon'), id = await table(a, b); for (let i = 0; i < 5; i++) await a.agir({ type: 'bot' }); await a.agir({ type: 'regler', duree: 'court', niveau: 'normal' }); await a.agir({ type: 'demarrer' }); await a.jusqua((s) => s.phase === 'jeu', 'jeu'); assert.equal(new Set(a.etat.salon.joueurs.filter((j) => j.bot).map((j) => j.couleur)).size, 5); await d.agir({ type: 'rejoindre', salon: id }); b.parti = true; await b.agir({ type: 'quitter' }); await b.agir({ type: 'rejoindre', salon: id }); await dors(100); b.parti = false;
  await a.jusqua((s) => s.joueurs.length === 8, 'huit autour de la table'); await a.agir({ type: 'jeu', v: { n: 1, x: 'x' } }); await a.agir({ type: 'jeu', v: { k: 1e9, b: null } }); await a.agir({ type: 'jeu', v: 'rien' }); const f = await a.jusqua((x) => x.phase === 'fin', 'fin', 90000); assert.equal(f.classement.length, 8); assert.ok(a.bilans[0].resultat.lignes[d.id].neutre, 'le retardataire attend le départ suivant'); if (a.bilans[1]) assert.ok(!a.bilans[1].resultat.lignes[d.id].neutre); verifier(a, f); propre(a, b, d);
});
