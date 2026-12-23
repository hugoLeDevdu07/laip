// Le bac à sable : un programme Node séparé, sans droit d'écrire ni de lancer quoi que ce soit, qui exécute les règles d'un jeu créé.
// Le jeu tourne en plus dans un contexte fermé (node:vm) : ni require, ni process, ni réseau. On n'échange que du texte JSON.
// S'il boucle ou plante, moteur.js arrête ce programme et LAIP continue.
import vm from 'node:vm';

for (const k of ['fetch', 'WebSocket', 'EventSource', 'XMLHttpRequest', 'navigator']) delete globalThis[k];
process.getBuiltinModule = undefined; process.binding = undefined; process.dlopen = undefined;
process.on('disconnect', () => process.exit(0));

// Ce texte s'exécute dans le contexte fermé, à côté du jeu.
const HARNAIS = String.raw`(function () {
  'use strict';
  const dire = JSON.stringify, lire = JSON.parse;
  const V = { cadence: 5, vueMax: 40000, etatMax: 400000 };
  let jeu = null, P = null;
  function graine(n) { let a = (n >>> 0) || 1; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function erreur(ou, e) { const m = e && e.stack ? String(e.stack).split('\n').filter((l) => !/evalmachine|harnais|node:/.test(l)).slice(0, 4).join(' | ') : String(e); return new Error(ou + ' : ' + m.slice(0, 600)); }
  function outils(p) {
    const alea = graine(p.graine), penalites = [];
    const o = { alea, entier: (a, b) => a + Math.floor(alea() * (b - a + 1)), choisir: (t) => t[Math.floor(alea() * t.length)],
      melanger: (t) => { const r = t.slice(); for (let i = r.length - 1; i > 0; i--) { const k = Math.floor(alea() * (i + 1)); const x = r[i]; r[i] = r[k]; r[k] = x; } return r; },
      penaliser: (id, motif) => { if (penalites.length < 20 && p.joueurs.some((j) => j.id === String(id))) penalites.push({ id: String(id), motif: String(motif || '').slice(0, 60) }); },
      nom: (id) => { const j = p.tous.find((x) => x.id === String(id)); return j ? j.nom : '?'; } };
    Object.defineProperty(o, 'joueurs', { enumerable: true, get: () => p.joueurs.map((j) => Object.assign({}, j)) });
    Object.defineProperty(o, 'maintenant', { enumerable: true, get: () => p.t });
    p.penalites = penalites; Math.random = alea;
    return Object.freeze(o);
  }
  function partie(a) {
    const p = { graine: a.graine, t: 0, joueurs: a.joueurs.slice(), tous: a.joueurs.slice(), prochains: {} };
    p.ctx = outils(p); p.alea2 = graine(a.graine + 77);
    try { p.etat = jeu.creer(p.ctx); } catch (e) { throw erreur('creer', e); }
    if (!p.etat || typeof p.etat !== 'object') throw new Error('creer : doit renvoyer un objet (l’état du jeu)');
    return p;
  }
  function agir(p, id, a) {
    if (!p.joueurs.some((j) => j.id === id)) return;
    try { jeu.action(p.etat, id, a, p.ctx); } catch (e) { throw erreur('action ' + dire(a).slice(0, 200), e); }
  }
  function vue(p, id) {
    let v; try { v = jeu.vue(p.etat, id, p.ctx); } catch (e) { throw erreur('vue(' + (id === null ? 'télé' : 'joueur') + ')', e); }
    if (!v || typeof v !== 'object') throw new Error('vue : doit renvoyer un objet');
    const s = dire(v); if (s.length > V.vueMax) throw new Error('vue : ' + s.length + ' caractères, ' + V.vueMax + ' au plus');
    return s;
  }
  function robots(p, lent) {
    for (const j of p.joueurs) if (j.robot && (p.prochains[j.id] || 0) <= p.t) {
      p.prochains[j.id] = p.t + (lent ? 900 : 350) + p.alea2() * (lent ? 2200 : 900);
      const v = lire(vue(p, j.id)); let a; try { a = jeu.robot(v, j.id, p.ctx); } catch (e) { throw erreur('robot', e); }
      if (a) agir(p, j.id, lire(dire(a)));
    }
  }
  function tic(p, dt) { p.t += dt; try { jeu.tic(p.etat, dt, p.ctx); } catch (e) { throw erreur('tic', e); } }
  function partir(p, id) { if (!p.joueurs.some((j) => j.id === id)) return; p.joueurs = p.joueurs.filter((j) => j.id !== id); if (jeu.depart) try { jeu.depart(p.etat, id, p.ctx); } catch (e) { throw erreur('depart', e); } }
  function fini(p) { try { return !!jeu.fini(p.etat, p.ctx); } catch (e) { throw erreur('fini', e); } }
  function scores(p) {
    let s; try { s = jeu.scores(p.etat, p.ctx); } catch (e) { throw erreur('scores', e); }
    const r = {}; for (const j of p.joueurs) { const n = s && s[j.id]; if (typeof n !== 'number' || !isFinite(n)) throw new Error('scores : il manque un nombre pour le joueur ' + j.id); r[j.id] = n; } return r;
  }
  // Tout ce que LAIP doit montrer après un changement.
  function bilan(p) { const vues = { tele: vue(p, null) }; for (const j of p.joueurs) if (!j.robot) vues[j.id] = vue(p, j.id); const f = fini(p); return { vues, fini: f, scores: f ? scores(p) : null, penalites: p.penalites.splice(0) }; }

  // Une partie simulée. mode : normal, bruit (messages absurdes), inactif (personne ne touche son écran), depart (un joueur s'en va).
  function simuler(a) {
    const noms = ['Ana', 'Bo', 'Cléo', 'Dan', 'Eva', 'Félix', 'Gus', 'Hana', 'Ivo', 'Jade', 'Kim', 'Léo'], joueurs = [];
    for (let i = 0; i < a.n; i++) joueurs.push({ id: String(i + 1), nom: noms[i], emoji: ['🦊', '🐼', '🐸', '🦁', '🐙', '🦄', '🐵', '🐷', '🦉', '🐺', '🦖', '🐝'][i], couleur: ['#ff6a4d', '#ffc94a', '#7fd8b4', '#8ec5ff', '#d9a6ff', '#ff7fb0', '#a5dc7a', '#f6efdc'][i % 8], robot: a.mode !== 'inactif' });
    const p = partie({ graine: a.graine, joueurs }), dt = Math.round(1000 / V.cadence), h = graine(a.graine + 5), photos = [], formes = {}, FIN = a.minutes * 60000;
    const FOLIES = [null, 0, 'x', [], {}, { type: 'x' }, { type: null }, { v: -1 }, { v: 1e9 }, { id: 'zz' }, { choix: 99 }, { texte: 'a'.repeat(500) }, { x: 'NaN' }];
    let k = 0, actions = 0;
    function photo() {
      const ids = a.mode === 'normal' ? joueurs.slice(0, 2).map((j) => j.id).filter((id) => p.joueurs.some((j) => j.id === id)) : [];
      const tv = vue(p, null), o = lire(tv), forme = Object.keys(o).filter((c) => o[c] !== null && o[c] !== undefined).sort().join() + '|' + ['phase', 'etape', 'ecran', 'mode'].map((c) => typeof o[c] === 'string' ? o[c] : '').join();
      if ((formes[forme] || 0) >= 2 || photos.length >= 10) return;
      if (formes[forme] && p.t - photos[photos.length - 1].t < 4000) return;
      formes[forme] = (formes[forme] || 0) + 1; photos.push({ t: p.t, tele: tv, joueurs: ids.map((id) => ({ id, vue: vue(p, id) })), etat: dire(p.etat) });
    }
    while (p.t < FIN) {
      tic(p, dt); k++;
      if (a.mode !== 'inactif') { const avant = dire(p.etat).length; robots(p, true); if (avant) actions++; }
      if (a.mode === 'bruit' && h() < 0.5) agir(p, p.joueurs[Math.floor(h() * p.joueurs.length)].id, FOLIES[Math.floor(h() * FOLIES.length)]);
      if (a.mode === 'depart' && k === V.cadence * 12 && p.joueurs.length > a.min) partir(p, p.joueurs[0].id);
      if (k % 7 === 0) { const s = dire(p.etat); if (s.length > V.etatMax) throw new Error('état : ' + s.length + ' caractères, c’est trop gros'); p.etat = lire(s); } // l'état doit survivre à un aller-retour en JSON
      if (k % V.cadence === 0) { vue(p, null); vue(p, p.joueurs[0].id); if (a.mode === 'normal') photo(); }
      if (fini(p)) { if (a.mode === 'normal') { const s = vue(p, null); photos.push({ t: p.t, fin: true, tele: s, joueurs: p.joueurs.slice(0, 1).map((j) => ({ id: j.id, vue: vue(p, j.id) })), etat: dire(p.etat) }); } return { duree: p.t, scores: scores(p), photos: a.mode === 'normal' ? photos : [], joueurs, penalites: p.penalites.length }; }
    }
    throw new Error('partie jamais finie : ' + a.minutes + ' minutes de jeu à ' + a.n + ' joueurs, mode ' + a.mode + '. État : ' + dire(p.etat).slice(0, 500));
  }
  // Un bouton touché sur une photo a-t-il un effet sur l'état ?
  function essayer(a) {
    return a.essais.map((e) => {
      const p = { graine: 9, t: e.t, joueurs: a.joueurs.slice(), tous: a.joueurs.slice(), prochains: {} }; p.ctx = outils(p); p.etat = lire(e.etat); const avant = dire(p.etat);
      agir(p, e.id, e.action); return dire(p.etat) !== avant;
    });
  }
  const OPS = {
    creer: (a) => { P = partie(a); return bilan(P); },
    action: (a) => { agir(P, a.id, a.a); return bilan(P); },
    tic: (a) => { tic(P, a.dt); robots(P); return bilan(P); },
    depart: (a) => { partir(P, a.id); return bilan(P); },
    scores: () => ({ scores: scores(P) }),
    simuler, essayer,
  };
  return {
    brancher(j) {
      if (!j || typeof j !== 'object') throw new Error('logique : la constante « jeu » est absente');
      for (const f of ['creer', 'action', 'tic', 'vue', 'robot', 'fini', 'scores']) if (typeof j[f] !== 'function') throw new Error('logique : la fonction jeu.' + f + ' est absente');
      jeu = j; V.cadence = Math.min(20, Math.max(1, Math.round(+j.cadence || 5))); return V.cadence;
    },
    op(nom, args) { return dire(OPS[nom](lire(args))); },
  };
})()`;

let contexte = null, cadence = 5;
const appel = new vm.Script('(function(){try{return "O"+__h.op(__nom,__args)}catch(e){return "E"+String(e&&e.message||e)}})()', { filename: 'harnais' });
function charger(code) {
  contexte = vm.createContext(Object.create(null), { codeGeneration: { strings: false, wasm: false }, microtaskMode: 'afterEvaluate' });
  const opt = { timeout: 1000 };
  new vm.Script('delete globalThis.WebAssembly; delete globalThis.SharedArrayBuffer; delete globalThis.Atomics; globalThis.Date = undefined;').runInContext(contexte, opt);
  new vm.Script('Object.defineProperty(globalThis,"__h",{value:' + HARNAIS + '})', { filename: 'harnais' }).runInContext(contexte, opt);
  const r = new vm.Script(`(function(){try{const jeu=(function(){"use strict";\n${code}\n;return typeof jeu==="undefined"?null:jeu})();return "O"+__h.brancher(jeu)}catch(e){return "E"+String(e&&e.message||e)}})()`, { filename: 'logique.js', lineOffset: -1 }).runInContext(contexte, opt);
  if (typeof r !== 'string' || r[0] !== 'O') throw new Error(typeof r === 'string' ? r.slice(1) : 'logique illisible');
  cadence = +r.slice(1);
}
process.on('message', ({ n, op, args }) => {
  let r;
  try {
    if (op === 'charger') { charger(String(args.code)); r = { ok: { cadence } }; } else {
      contexte.__nom = op; contexte.__args = JSON.stringify(args || {});
      const s = appel.runInContext(contexte, { timeout: ['simuler', 'essayer'].includes(op) ? 9000 : 600 });
      if (typeof s !== 'string') throw new Error('réponse illisible');
      if (s[0] === 'E') throw new Error(s.slice(1));
      r = { ok: JSON.parse(s.slice(1)) };
    }
  } catch (e) {
    let m = 'erreur inconnue';
    if (typeof e === 'object' && e instanceof Error) m = String(e.message) + (e.name === 'SyntaxError' ? ' (' + String(e.stack).split('\n').slice(0, 3).join(' ') + ')' : '');
    else if (typeof e === 'object') try { m = 'syntaxe : ' + String(e.message).slice(0, 300); } catch { /* objet hostile */ }
    r = { erreur: m.slice(0, 900) };
  }
  process.send({ n, ...r });
});
