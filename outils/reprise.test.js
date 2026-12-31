// Un téléphone qui recharge sa page en pleine partie (un message lu, un appel) : que retrouve-t-il, et que redemande-t-il ? De faux téléphones, avec ce que chacun se rappelle.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../public/outils.js', import.meta.url), 'utf8'), rien = () => {}, tour = () => new Promise((o) => setImmediate(o));
const erreur = (name) => Object.assign(new Error(name), { name });
// iphone : les gestes ne s'accordent que dans un clic. droit : ce que répond le navigateur pour le micro et la caméra. micro : ce qui arrive quand on l'ouvre. onglet : ce qui survit à un rechargement.
function telephone({ iphone = false, droit = 'granted', micro = 'oui', onglet = {} } = {}) {
  const T = { t: 1e6, horloge: 0, clic: false, demandes: [], messages: [], onglet, bruit: 0.01, gele: false, message: '' };
  class Horloge extends Date { static now() { return T.t; } }
  const noeud = () => ({ gain: {}, connect: rien, disconnect: rien, fftSize: 0, getFloatTimeDomainData: (x) => x.fill(T.bruit) });
  class Contexte { constructor() { this.state = T.endormi ? 'suspended' : 'running'; this.destination = {}; } get currentTime() { return T.gele ? 1 : T.horloge; } suspend() { return Promise.resolve(); } resume() { if (T.clic) this.state = 'running'; return Promise.resolve(); } createDynamicsCompressor() { return noeud(); } createGain() { return noeud(); } createAnalyser() { return noeud(); } createMediaStreamSource() { return noeud(); } }
  const demande = iphone ? () => { T.demandes.push('gestes' + (T.clic ? ' au doigt' : '')); return T.clic ? Promise.resolve(T.nonGestes ? 'denied' : 'granted') : Promise.reject(erreur('NotAllowedError')); } : undefined;
  function Mouvement() {} if (demande) Mouvement.requestPermission = demande;
  const element = () => ({ style: {}, ecoute: {}, className: '', textContent: '', disabled: false, addEventListener(n, f) { this.ecoute[n] = f; }, setAttribute: rien, appendChild(x) { this.textContent += x.texte || ''; } });
  const c = vm.createContext({ location: { search: '', pathname: '/', hash: '' }, console, Math, Date: Horloge, Promise, JSON, Uint8Array, Float32Array, performance, clearInterval: rien, setInterval: rien, setTimeout: rien, clearTimeout: rien, Pause: { actif: () => false }, Effets: { vibrer: rien, cri: rien }, AudioContext: Contexte, isSecureContext: true, addEventListener: rien, DeviceMotionEvent: Mouvement,
    sessionStorage: { getItem: (k) => onglet[k] ?? null, setItem: (k, v) => { onglet[k] = v; } },
    document: { hidden: false, querySelectorAll: () => [], addEventListener: (n, f) => { if (n === 'visibilitychange') T.revenir = f; }, createElement: element, createTextNode: (texte) => ({ texte, nodeType: 3 }), body: element() },
    navigator: { permissions: { query: () => Promise.resolve({ state: droit }) }, mediaDevices: { getUserMedia: (x) => { T.demandes.push(x.audio ? 'micro' : 'caméra'); if (T.micro !== 'oui') return Promise.reject(Object.assign(erreur(T.micro), { message: T.message })); const piste = T.piste = { readyState: 'live', muted: false, stop() { T.demandes.push('micro fermé'); this.readyState = 'ended'; } }; return Promise.resolve({ active: true, getTracks: () => [piste], getAudioTracks: () => [piste] }); } } } });
  T.micro = micro; c.window = c; vm.runInContext(source, c); vm.runInContext('dire = function (t) { dits.push(t); }', Object.assign(c, { dits: T.messages })); T.R = vm.runInContext('Reprise', c); T.C = vm.runInContext('Capteurs', c); T.M = vm.runInContext('Micro', c); T.c = c;
  T.toucher = async (b) => { T.clic = true; b.ecoute.click({}); T.clic = false; await tour(); await tour(); }; // seul l'instant du clic compte comme un doigt
  T.voir = (b, ms = 0) => { b.voir(); T.t += ms; b.voir(); return b.style.display === 'none' ? '' : b.textContent; };
  return T;
}
const BESOINS = () => ['micro', 'mouvement'];

test('le téléphone qui se rappelle l’accord rend tout sans un doigt, et le bouton ne se montre pas', async () => {
  const T = telephone(), b = T.R.bouton('.rappel'); T.R.suivre(BESOINS); assert.equal(T.voir(b), '', 'pas de bouton le temps de la reprise'); await tour(); await tour();
  assert.ok(T.C.branche && T.M.analyse); assert.equal(T.voir(b, 5000), ''); assert.deepEqual(T.demandes, ['micro']);
  T.M.perdu = true; T.revenir(); await tour(); await tour(); assert.ok(!T.M.perdu, 'un micro perdu pendant un appel revient avec la page'); assert.equal(T.R.manque(BESOINS()).length, 0);
  T.demandes.length = 0; T.R.suivre(null); T.M.perdu = true; T.revenir(); await tour(); await tour(); assert.deepEqual(T.demandes, [], 'le jeu fini, on ne rouvre rien');
});
test('l’iPhone qui a tout oublié attend un doigt, sur un seul bouton : les gestes dans le clic, le micro ensuite', async () => {
  const T = telephone({ iphone: true, droit: 'prompt' }), b = T.R.bouton('.rappel', () => { T.fini = true; }); T.R.suivre(BESOINS); await tour();
  assert.deepEqual(T.demandes, ['gestes']); assert.equal(T.voir(b), ''); assert.equal(T.voir(b, 1300), '📳 Activer les gestes et le micro'); await T.toucher(b);
  assert.deepEqual(T.demandes, ['gestes', 'gestes au doigt', 'micro']); assert.ok(T.C.branche && T.M.analyse && T.fini); assert.equal(T.voir(b, 5000), '');
});
test('un micro ouvert mais endormi se réveille du même bouton', async () => {
  const T = telephone(); T.endormi = true; const b = T.R.bouton('.rappel'); T.R.suivre(() => ['micro']); await tour(); await tour(); assert.ok(T.M.analyse);
  assert.equal(T.voir(b, 1300), '🎙️ Activer le micro'); await T.toucher(b); assert.equal(T.voir(b, 1300), ''); assert.equal(T.demandes.length, 1, 'sans rien redemander');
});
test('qui a refusé, ou préféré le doigt, n’est plus dérangé, même après un rechargement ; le menu le propose encore', async () => {
  const A = telephone({ iphone: true, droit: 'prompt', micro: 'NotAllowedError' }); A.R.suivre(BESOINS); let b = A.R.bouton('.rappel'); A.voir(b, 1300); await A.toucher(b); assert.equal(A.voir(b, 5000), '', 'le refus est entendu');
  const B = telephone({ iphone: true, droit: 'prompt', onglet: A.onglet }); b = B.R.bouton('.rappel'); B.R.suivre(BESOINS); await tour(); assert.equal(B.voir(b, 5000), '📳 Activer les gestes', 'il n’avait refusé que le micro');
  assert.equal(B.R.nom(B.R.manque(BESOINS(), true)), '📳 Activer les gestes et le micro'); B.clic = true; const fait = B.R.demander(BESOINS(), true); B.clic = false; await fait; assert.ok(B.M.analyse && B.C.branche); assert.equal(B.R.manque(BESOINS(), true).length, 0);
  B.R.laisser(BESOINS()); assert.ok(!B.M.analyse, 'le micro se ferme'); assert.equal(B.R.manque(BESOINS()).length, 0); assert.equal(B.R.manque(BESOINS(), true).length, 2, 'les gestes, même ouverts, ne servent plus');
  const C = telephone({ onglet: B.onglet }); C.R.suivre(BESOINS); await tour(); await tour(); assert.deepEqual(C.demandes, []); assert.ok(!C.C.branche);
  const D = telephone({ droit: 'denied' }); b = D.R.bouton('.rappel'); D.R.suivre(() => ['micro']); await tour(); await tour(); assert.equal(D.voir(b, 5000), '', 'bloqué dans le navigateur : un bouton n’y pourrait rien'); assert.deepEqual(D.demandes, []);
});
test('la réponse pour les photos survit à un rechargement, et ne vaut jamais pour un autre joueur du même téléphone', () => {
  const onglet = {}, T = telephone({ onglet }), apres = (id) => telephone({ onglet }).R.promis('grimaces', id); assert.equal(apres(3), null, 'pas encore répondu'); T.R.noter('grimaces', [3, true]); assert.equal(apres(3), true); assert.equal(apres(4), null); T.R.noter('grimaces', [3, false]); assert.equal(apres(3), false);
  for (const faux of [true, 'oui', [3], [3, 'oui'], null]) { T.R.noter('grimaces', faux); assert.equal(apres(3), null, 'jamais un oui par erreur'); }
});
test('un micro pris par un appel n’est pas un refus, et le réglage à la voix du joueur revient avec lui', async () => {
  const T = telephone({ iphone: true, droit: 'prompt', micro: 'NotReadableError' }), b = T.R.bouton('.rappel'); T.R.suivre(() => ['micro']); T.voir(b, 1300); await T.toucher(b); await tour();
  assert.match(T.messages[0], /Impossible d’ouvrir le micro/); assert.equal(T.voir(b), '🎙️ Activer le micro', 'il reste proposé'); T.micro = 'oui'; await T.toucher(b); assert.ok(T.M.analyse); assert.equal(T.M.gain, 1);
  T.M.gain = 1.6; await T.R.demander(['micro']); T.M.fermer(); await T.R.demander(['micro']); assert.equal(T.M.gain, 1.6, 'à la partie suivante');
  const U = telephone({ onglet: T.onglet }); U.R.suivre(() => ['micro']); await tour(); await tour(); assert.equal(U.M.gain, 1.6, 'après un rechargement');
});
// ---------- un micro qui tombe en pleine partie ----------
// Un téléphone qui joue déjà. piste : ce que le navigateur dit de son micro. bruit : ce qu'il entend. T.tour(ms) : le temps passe, la garde regarde deux fois par seconde.
async function enJeu(o) {
  const T = telephone(o); await T.M.demander(); await tour(); T.demandes.length = 0;
  T.passe = async (ms) => { for (let t = 0; t < ms; t += 500) { T.t += 500; T.horloge += 0.5; T.M.veiller(); await tour(); await tour(); } }; return T;
}
test('un micro coupé, rendu muet ou plein de zéros en pleine partie revient tout seul, sans un doigt, et le jeu garde la même oreille', async () => {
  for (const [panne, delai] of [[(T) => { T.piste.readyState = 'ended'; T.piste.onended(); }, 1000], [(T) => { T.piste.muted = true; }, 2500], [(T) => { T.bruit = 0; }, 5000], [(T) => { T.gele = true; }, 5000]]) {
    const T = await enJeu({ iphone: true, droit: 'prompt' }), oreille = T.M.analyse; T.M.gain = 1.7; await T.passe(30000); assert.deepEqual(T.demandes, [], 'tout va bien : on ne touche à rien');
    panne(T); await T.passe(delai); assert.deepEqual(T.demandes, ['micro fermé', 'micro'], 'l’ancien est arrêté avant de rouvrir'); T.bruit = 0.01; T.gele = false; await T.passe(1000);
    assert.equal(T.M.perdu, false); assert.equal(T.M.analyse, oreille); assert.equal(T.M.gain, 1.7); assert.equal(T.demandes.length, 2); assert.equal(T.R.manque(['micro']).length, 0);
  }
});
test('une coupure d’une seconde passe sans rien rouvrir', async () => {
  const T = await enJeu(); T.piste.muted = true; await T.passe(1000); T.piste.muted = false; await T.passe(1000); T.bruit = 0; await T.passe(3000); T.bruit = 0.01; await T.passe(5000); assert.deepEqual(T.demandes, []); assert.equal(T.M.perdu, false);
});
test('un micro fermé exprès, une page cachée ou un refus : la garde ne rouvre rien et ne redemande jamais en boucle', async () => {
  const A = await enJeu(); A.M.fermer(); A.demandes.length = 0; A.piste.readyState = 'ended'; await A.passe(60000); assert.deepEqual(A.demandes, [], 'fermé exprès');
  const B = await enJeu(); B.c.document.hidden = true; B.piste.muted = true; await B.passe(60000); assert.deepEqual(B.demandes, [], 'page cachée'); B.c.document.hidden = false; B.revenir(); await B.passe(1000); assert.deepEqual(B.demandes, [], 'au retour, il a le temps de revenir seul'); await B.passe(1500); assert.deepEqual(B.demandes, ['micro fermé', 'micro']);
  const C = await enJeu({ iphone: true, droit: 'prompt' }); C.micro = 'NotAllowedError'; C.piste.readyState = 'ended'; await C.passe(120000); assert.equal(C.demandes.filter((x) => x === 'micro').length, 1, 'un refus suffit'); assert.ok(C.M.perdu);
  const b = C.R.bouton('.rappel'); C.R.suivre(() => ['micro']); assert.equal(C.voir(b, 1300), '🎙️ Activer le micro', 'il reste un bouton'); C.micro = 'oui'; await C.toucher(b); assert.ok(C.M.analyse && !C.M.perdu);
  const D = await enJeu(); D.micro = 'NotReadableError'; D.piste.readyState = 'ended'; await D.passe(400000); const n = D.demandes.filter((x) => x === 'micro').length; assert.ok(n >= 6 && n <= 12, 'pris par une autre application : ' + n + ' essais, de plus en plus espacés');
  D.revenir(); D.micro = 'oui'; await D.passe(1500); assert.equal(D.M.perdu, false, 'le joueur revient sur la page : on repart de zéro');
});
test('un jeu fini pendant que le joueur répond ne laisse pas de micro ouvert derrière lui', async () => {
  const T = telephone(); const p = T.M.demander(); T.M.fermer(); await p; assert.deepEqual(T.demandes, ['micro', 'micro fermé']); assert.equal(T.M.flux, null); assert.equal(T.M.analyse, null); assert.equal(T.M.attend, null);
  const q = T.M.demander(); T.M.fermer(); const r = T.M.demander(); await Promise.all([q, r]); assert.ok(T.M.flux && T.M.analyse, 'le jeu suivant, lui, le garde');
  const U = await enJeu(); U.piste.readyState = 'ended'; U.T = U.M.veiller(); U.M.essaiA = 0; U.M.veiller(); const s = U.M.attend; U.M.fermer(); await s; await tour(); assert.equal(U.M.flux, null); assert.equal(U.demandes.at(-1), 'micro fermé');
});
test('la panne de micro d’iOS 26 n’est pas un refus du joueur', async () => {
  const T = telephone({ iphone: true, droit: 'prompt', micro: 'NotAllowedError' }), b = T.R.bouton('.rappel'); T.message = 'No AVAudioSessionCaptureDevice'; T.R.suivre(() => ['micro']); T.voir(b, 1300); await T.toucher(b); await tour();
  assert.notEqual(T.R.dit.micro, false); assert.match(T.messages[0], /Ferme complètement Safari/); assert.equal(T.voir(b), '🎙️ Activer le micro');
});
