// Les mini-jeux d'attention : mêmes tirages pour tous, barème juste, temps affiché égal au temps joué, capteurs demandés au bon moment.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { DEFIS } from '../lib/defis.js';
import { Salon } from '../lib/salon.js';
import { beteVierge } from '../lib/bete.js';
import { profilVierge } from '../lib/memoire.js';
import { A, JOUER, MAINS, sommeil } from './attention-mesures.js';

const rien = () => {}, moy = (t) => t.reduce((a, b) => a + b, 0) / t.length, joueur = (id) => ({ id, pseudo: 'J' + id, emoji: '🦊', couleur: '#fff', memoire: profilVierge(), majeur: true, limite: 1 });
function table(n) {
  const pf = { bete: beteVierge(), diffuser: rien, evenement: rien, fermerSalon: rien, ia: { preparer: rien, inventer: rien, bilan: rien }, db: { memoriser: rien, reglage: () => null, enregistrerPartie: () => 1 } };
  const s = new Salon('x', pf, joueur(1)); for (let i = 2; i <= n; i++) s.entrer(joueur(i)); Object.assign(s, { nbCases: 1000, plateau: [], manche: 1, actif: 1 }); return s;
}
function lancer(s, fam, format = 'tous') {
  const P = s.joueurs.map((j) => j.id); s.defi = { fam, format, participants: P, total: 1, manche: 1, cumul: {}, reps: {}, paris: {}, plaisir: {}, cotes: Object.fromEntries(P.map((i) => [i, 2])), chances: Object.fromEntries(P.map((i) => [i, 0.5])) };
  s.defi.d = DEFIS[fam].creer(s.arene(), s.joueurs[0]); s.jouerDefi(); return s.defi.d;
}
const stop = (s) => { s.phase = 'fin'; clearTimeout(s.minuteur); for (const o of s.horloges || []) clearTimeout(o.m); };

test('une même graine donne la même épreuve sur tous les écrans, et elle est jouable', () => {
  for (let g = 1; g < 400; g++) {
    assert.deepEqual(JSON.stringify(A.sauts(g)), JSON.stringify(A.sauts(g))); assert.notEqual(JSON.stringify(A.regards(g, 13)), JSON.stringify(A.regards(g + 1, 13)));
    const R = A.regards(g, 13); assert.ok(R[0].quoi === 'oeil' && R[1].quoi === 'oeil', 'les deux premiers sont des yeux'); assert.ok(R.filter((x) => x.quoi === 'oeil').length >= 12 && R.some((x) => x.quoi === 'crane') && R.some((x) => x.quoi === 'coeur'));
    const O = A.ordres(g), n = (q) => O.filter((o) => o.quoi === q).length; assert.deepEqual([O.length, n('touche'), n('sauf'), n('muet'), n('rien')], [10, 5, 2, 2, 1]); assert.ok(O[9].t + O[9].duree < 24, 'le dernier ordre tient dans le temps');
    for (const o of O) { const bonnes = [0, 1, 2, 3].filter((c) => A.juste(o, c)).length; assert.equal(bonnes, { touche: 1, sauf: 3, muet: 0, rien: 0 }[o.quoi]); }
    const P = A.sommeil(g, 26); P.forEach((p, i) => { if (p.etat === 'ouvre') assert.ok(P[i - 1].etat === 'fremit' && P[i - 1].a - P[i - 1].de >= A.FREMIT - 1e-9, 'elle prévient toujours'); }); assert.ok(P.some((p) => p.etat === 'ouvre'));
  }
});
test('le téléphone et le PC comptent les mêmes points', () => {
  const P = A.POINTS; for (let i = 0; i < 300; i++) {
    const n = Math.floor(Math.random() * 40), c = Math.floor(Math.random() * 6), mort = i % 3 === 0, points = (x) => Math.floor(x + 1e-9);
    assert.equal(points(DEFIS.yeux.perf({ n, c, mort, ms: 700 })), Math.floor(Math.max(0, P.bon * n + P.faute * c) / (mort ? 2 : 1))); assert.equal(points(DEFIS.cible.perf({ n, f: c, ms: 9000 })), Math.max(0, P.bon * n + P.faute * c));
  }
  assert.equal(DEFIS.sommeil.consigne.includes(`${A.FAUTE} mètres`), true); assert.equal(A.METRES, 100);
});
test('l’attention paie : foncer sans regarder rapporte moins, ne rien risquer aussi', () => {
  for (const fam in JOUER) { const D = DEFIS[fam], note = (q) => moy(Array.from({ length: 1200 }, () => D.perf(D.lire(JOUER[fam](MAINS[q]))))), t = Object.fromEntries(Object.keys(MAINS).map((q) => [q, note(q)])); assert.ok(t.attentif > t.pressé * 1.15 && t.pressé > t.aveugle, `${fam} ${JSON.stringify(t)}`); }
  const loup = (patience) => moy(Array.from({ length: 1500 }, () => DEFIS.sommeil.perf(sommeil({ patience })))); assert.ok(loup(0.45) > loup(0) + 8 && loup(0.45) > loup(0.8) + 15, 'ni trop prudent, ni trop gourmand');
});
test('objectif : pile gagne, un de trop perd tout, et le plus rapide passe devant à égalité', () => {
  for (const fam of ['secoue', 'martele']) for (let k = 0; k < 50; k++) {
    const s = table(4), d = DEFIS[fam].creer(s), { cible, marge } = d.prive[1], p = (n, ms) => DEFIS[fam].perf({ n, ms }, d, 1);
    assert.ok(s.joueurs.every((j) => d.prive[j.id].cible === cible), 'même objectif pour tous'); assert.ok(fam === 'martele' ? marge === 0 : marge >= 1);
    assert.equal(p(cible + marge + 1, 1000), 0); assert.ok(p(cible, 3000) > p(cible, 3100)); assert.ok(p(cible, 7900) > p(cible - marge - 1, 1000)); assert.ok(p(cible - marge - 1, 8000) > p(cible - marge - 3, 8000)); if (marge) assert.ok(p(cible, 7900) > p(cible + marge, 1000));
  }
});
test('la barre de temps montre exactement le temps joué, et le PC attend les téléphones en retard', () => {
  for (const fam of Object.keys(DEFIS).filter((f) => DEFIS[f].chrono)) {
    const s = table(3), d = lancer(s, fam), v = s.vue(1); assert.ok(Math.abs(v.reste - d.public.secondes * 1000) < 60, `${fam} : ${v.reste}`); assert.ok(s.finA - Date.now() > d.public.secondes * 1000 + 1200, fam); assert.equal(v.defi.chrono, true); stop(s);
  }
});
test('un crâne tue : on ne frappe plus la Bête, et la victoire rapporte moins', () => {
  const s = table(3), d = lancer(s, 'boss'); s.geste(1, { n: 4, c: 0, mort: true }); s.geste(1, { n: 30, c: 0 }); assert.equal(d.coups[1].n, 4); assert.deepEqual(d.public.morts, [1]);
  s.geste(2, { n: 6, c: 2 }); assert.equal(d.public.pv, d.public.max - 4 - 2, 'un cœur la soigne de deux'); s.geste(3, { n: 40, c: 0 }); assert.equal(d.public.pv, 0);
  const L = DEFIS.boss.juger(s.arene(), d).lignes; assert.deepEqual([L[1].gain, L[2].gain, L[3].gain], [1, 3, 4]); stop(s);
});
test('le séisme n’est proposé que si tous les téléphones sentent le mouvement', () => {
  const s = table(3); assert.ok(!s.familles().includes('seisme') && !s.familles().includes('secoue')); s.mouvement(1, true); s.mouvement(2, true); assert.ok(!s.familles().includes('seisme')); s.mouvement(3, true); assert.ok(s.familles().includes('seisme') && s.familles().includes('secoue'));
  assert.ok(s.familles().includes('martele') && s.familles().includes('clic')); s.mouvement(3, false); assert.ok(!s.familles().includes('seisme')); stop(s);
});
test('sur iPhone, le micro n’est jamais coupé par le mode du son', async () => {
  let type = 'auto', accord, demandes = [], refuse = null, interdit = false; const flux = { getTracks: () => [{ stop: rien }] }, noeud = () => ({ gain: {}, connect: rien, fftSize: 0 });
  class Contexte { constructor() { this.state = 'running'; this.destination = {}; this.currentTime = 0; } resume() { return Promise.resolve(); } suspend() { return Promise.resolve(); } createDynamicsCompressor() { return noeud(); } createGain() { return noeud(); } createAnalyser() { return noeud(); } createMediaStreamSource() { return noeud(); } }
  const nav = { audioSession: { get type() { return type; }, set type(v) { type = v; } }, mediaDevices: { getUserMedia: () => { // comme un iPhone : refus immédiat si la page est en mode lecture
    demandes.push(type); if (type === 'playback' || type === refuse) return Promise.reject(Object.assign(new Error('AudioSession category is not compatible with audio capture.'), { name: 'InvalidStateError' }));
    return interdit ? Promise.reject(Object.assign(new Error('non'), { name: 'NotAllowedError' })) : new Promise((o) => (accord = o)); } } };
  const c = vm.createContext({ location: { search: '', pathname: '/', hash: '' }, navigator: nav, document: { querySelectorAll: () => [], addEventListener: rien }, setInterval: rien, setTimeout: rien, clearTimeout: rien, console, Math, Date, Promise, Uint8Array, performance, Pause: { actif: () => false }, Effets: { vibrer: rien, cri: rien }, AudioContext: Contexte, isSecureContext: true, addEventListener: rien });
  c.window = c; vm.runInContext(readFileSync(new URL('../public/outils.js', import.meta.url), 'utf8'), c);
  vm.runInContext('Son.debloquer()', c); assert.equal(type, 'playback'); const fini = vm.runInContext('Micro.demander()', c);
  vm.runInContext('Son.debloquer()', c); assert.equal(type, 'play-and-record', 'le toucher qui suit la demande ne change rien'); accord(flux); await fini; assert.equal(type, 'play-and-record');
  vm.runInContext('Son.debloquer()', c); assert.equal(type, 'play-and-record'); vm.runInContext('Micro.fermer()', c); assert.equal(type, 'playback', 'le son reprend son mode ensuite');
  assert.deepEqual(demandes, ['play-and-record'], 'le mode est changé avant la demande, pas après');
  refuse = 'play-and-record'; demandes = []; const encore = vm.runInContext('Micro.demander()', c); await new Promise((o) => setImmediate(o)); accord(flux); await encore;
  assert.deepEqual(demandes, ['play-and-record', 'auto'], 'un second essai laisse l’iPhone choisir'); vm.runInContext('Micro.fermer()', c);
  refuse = null; interdit = true; demandes = []; await assert.rejects(vm.runInContext('Micro.demander()', c), { name: 'NotAllowedError' }); await new Promise((o) => setImmediate(o));
  assert.equal(demandes.length, 1, 'un refus du joueur n’est pas redemandé'); assert.equal(type, 'playback', 'après un refus, le son revient'); assert.equal(vm.runInContext('Micro.attend', c), null);
});
