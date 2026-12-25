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
    const alea = graine(p.graine), penalites = [], choix = [];
    const o = { alea, entier: (a, b) => a + Math.floor(alea() * (b - a + 1)), choisir: (t) => t[Math.floor(alea() * t.length)],
      melanger: (t) => { const r = t.slice(); for (let i = r.length - 1; i > 0; i--) { const k = Math.floor(alea() * (i + 1)); const x = r[i]; r[i] = r[k]; r[k] = x; } return r; },
      penaliser: (id, motif) => { if (penalites.length < 20 && p.joueurs.some((j) => j.id === String(id))) penalites.push({ id: String(id), motif: String(motif || '').slice(0, 60) }); },
      // Un vrai choix de joueur : LAIP le note et la Bête parie dessus. Aucun effet sur le jeu.
      noterChoix: (id, quoi, options, valeur) => { if (choix.length < 40 && Array.isArray(options) && p.joueurs.some((j) => j.id === String(id) && !j.robot)) choix.push({ id: String(id), quoi: String(quoi).slice(0, 40), options: options.slice(0, 12).map((x) => String(x).slice(0, 40)), valeur: String(valeur).slice(0, 40) }); },
      nom: (id) => { const j = p.tous.find((x) => x.id === String(id)); return j ? j.nom : '?'; } };
    Object.defineProperty(o, 'joueurs', { enumerable: true, get: () => p.joueurs.map((j) => Object.assign({}, j)) });
    Object.defineProperty(o, 'maintenant', { enumerable: true, get: () => p.t });
    Object.defineProperty(o, 'niveau', { enumerable: true, get: () => p.niveau }); // l'habileté du joueur IA qu'on interroge, de 0 à 1
    p.penalites = penalites; p.choix = choix; Math.random = alea;
    return Object.freeze(o);
  }
  function partie(a) {
    const p = { graine: a.graine, t: 0, joueurs: a.joueurs.slice(), tous: a.joueurs.slice(), prochains: {}, niveau: 0.6 };
    p.ctx = outils(p); p.alea2 = graine(a.graine + 77);
    const g3 = graine(a.graine + 991); p.niveaux = {}; for (const j of p.joueurs) p.niveaux[j.id] = a.niveaux ? a.niveaux[j.id] : 0.35 + g3() * 0.5; // en vraie partie, chaque joueur IA a son niveau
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
    if (p.regle) return; // la table entière a déjà choisi le même réglage
    for (const j of p.joueurs) if (j.robot && (p.prochains[j.id] || 0) <= p.t) {
      p.prochains[j.id] = p.t + (lent ? 900 : 350) + p.alea2() * (lent ? 2200 : 900);
      const v = lire(vue(p, j.id)); let a; p.niveau = p.niveaux[j.id]; try { a = jeu.robot(v, j.id, p.ctx); } catch (e) { throw erreur('robot', e); }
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
  // sansVues : en temps réel, le tic suivant les envoie dans moins d'un dixième de seconde ; les refaire à chaque geste de chaque joueur coûterait plus que le jeu.
  function bilan(p, sansVues) { let vues = null; if (!sansVues) { vues = { tele: vue(p, null) }; for (const j of p.joueurs) if (!j.robot) vues[j.id] = vue(p, j.id); } const f = fini(p); return { vues, fini: f, scores: f ? scores(p) : null, penalites: p.penalites.splice(0), choix: p.choix.splice(0) }; }

  // Une partie simulée. mode : normal, bruit (messages absurdes), inactif (personne ne touche son écran), depart (un joueur s'en va), paresse (le joueur a.paresseux ne fait rien).
  // Elle note en passant les bilans de manche, les écarts entre le temps affiché et la vraie fin des phases, et la première phase.
  function simuler(a) {
    const noms = ['Ana', 'Bo', 'Cléo', 'Maximilien', 'Eva', 'Jean-Baptiste', 'Gus', 'Hana', 'Ivo', 'Jade', 'Kim', 'Léo'], joueurs = [];
    for (let i = 0; i < a.n; i++) joueurs.push({ id: String(i + 1), nom: noms[i], emoji: ['🦊', '🐼', '🐸', '🦁', '🐙', '🦄', '🐵', '🐷', '🦉', '🐺', '🦖', '🐝'][i], couleur: ['#ff6a4d', '#ffc94a', '#7fd8b4', '#8ec5ff', '#d9a6ff', '#ff7fb0', '#a5dc7a', '#f6efdc'][i % 8], robot: a.mode !== 'inactif' && String(i + 1) !== a.paresseux });
    const p = partie({ graine: a.graine, joueurs, niveaux: a.niveaux }), dt = Math.round(1000 / V.cadence), h = graine(a.graine + 5), photos = [], formes = {}, FIN = a.minutes * 60000, bilans = [], temps = [], phases = [], vifs = {}, tele1 = lire(vue(p, null)); let marque = 7; p.regle = a.regle ? tele1.phase : null; let avantT = null, zero = 0, debut = null;
    try { debut = scores(p); } catch (e) { if (a.controle) throw e; }
    function suivre() {
      const o = lire(vue(p, null)), ph = (typeof o.phase === 'string' ? o.phase : '') + '/' + (o.manche === undefined ? '' : o.manche), r = typeof o.reste === 'number' ? o.reste : null;
      if (phases.length < 12 && phases[phases.length - 1] !== o.phase) phases.push(o.phase);
      if (o.bilan && typeof o.bilan === 'object') { const c = String(o.bilan.manche); let b = bilans.find((x) => x.c === c); if (!b && bilans.length < 40) { b = { c, b: o.bilan, moi: true, t: p.t }; bilans.push(b); const v = p.joueurs[0] && lire(vue(p, p.joueurs[0].id)); b.moi = !!(v && v.bilan); } if (b) b.jusqua = p.t; }
      if (avantT && avantT.ph !== ph && avantT.r !== null && avantT.r > 2200 && a.mode === 'inactif') temps.push({ phase: avantT.ph, reste: avantT.r });
      if (r === 0 && avantT && avantT.ph === ph && avantT.r === 0 && !fini(p)) { if (++zero === 2) temps.push({ phase: ph, fige: true }); } else zero = 0;
      avantT = { ph, r };
    }
    const FOLIES = [null, 0, 'x', [], {}, { type: 'x' }, { type: null }, { v: -1 }, { v: 1e9 }, { id: 'zz' }, { choix: 99 }, { texte: 'a'.repeat(500) }, { x: 'NaN' }];
    let k = 0, actions = 0;
    function photo() {
      const ids = a.mode === 'normal' ? joueurs.slice(0, 2).map((j) => j.id).filter((id) => p.joueurs.some((j) => j.id === id)) : [];
      const tv = vue(p, null), o = lire(tv), forme = Object.keys(o).filter((c) => o[c] !== null && o[c] !== undefined).sort().join() + '|' + ['phase', 'etape', 'ecran', 'mode'].map((c) => typeof o[c] === 'string' ? o[c] : '').join();
      if ((formes[forme] || 0) >= 2 || photos.length >= (formes[forme] ? 10 : 16)) return; // une phase jamais vue passe devant les répétitions
      if (formes[forme] && p.t - photos[photos.length - 1].t < 4000) return;
      formes[forme] = (formes[forme] || 0) + 1; photos.push({ t: p.t, tele: tv, joueurs: ids.map((id) => ({ id, vue: vue(p, id) })), etat: dire(p.etat) });
    }
    // Le moment le plus rempli de chaque manche, en plein jeu : c'est là qu'on voit les dangers, les objets et les chocs.
    function vif() {
      const tv = vue(p, null), o = lire(tv); if (o.bilan || o.phase === 'depart' || fini(p)) return; const m = String(o.manche), v = vifs[m]; if (v && v.tele.length * 1.06 >= tv.length || !v && Object.keys(vifs).length >= 4) return;
      vifs[m] = { t: p.t, vif: true, tele: tv, joueurs: joueurs.slice(0, 2).map((j) => j.id).filter((id) => p.joueurs.some((j) => j.id === id)).map((id) => ({ id, vue: vue(p, id) })), etat: dire(p.etat) };
    }
    if (a.mode === 'normal' && !a.regle && tele1.phase !== 'depart') photo(); // un vote que les robots expédient ne dure pas une seconde
    while (p.t < FIN) {
      tic(p, dt); k++;
      if (a.mode !== 'inactif') { const avant = dire(p.etat).length; robots(p, V.cadence < 8); if (avant) actions++; }
      if (a.mode === 'bruit' && h() < 0.5) agir(p, p.joueurs[Math.floor(h() * p.joueurs.length)].id, FOLIES[Math.floor(h() * FOLIES.length)]);
      if (a.mode === 'depart' && k === V.cadence * 12 && p.joueurs.length > a.min) partir(p, p.joueurs[0].id);
      if (k % 7 === 0) { const s = dire(p.etat); if (s.length > V.etatMax) throw new Error('état : ' + s.length + ' caractères, c’est trop gros'); p.etat = lire(s); } // l'état doit survivre à un aller-retour en JSON
      if (p.regle && lire(vue(p, null)).phase !== p.regle) p.regle = null;
      if (p.regle && (k === 1 || k % (V.cadence * 2) === 0)) for (const j of p.joueurs) agir(p, j.id, a.regle);
      if (a.regle && !p.regle && k % V.cadence === 0) { const s = vue(p, null); for (let i = 0; i < s.length; i++) marque = (Math.imul(marque, 31) + s.charCodeAt(i)) | 0; }
      if (k % V.cadence === 0) { suivre(); vue(p, p.joueurs[0].id); if (a.mode === 'normal') { photo(); if (a.controle) vif(); } }
      if (fini(p)) { if (a.mode === 'normal') { const s = vue(p, null); photos.push({ t: p.t, fin: true, tele: s, joueurs: p.joueurs.slice(0, 1).map((j) => ({ id: j.id, vue: vue(p, j.id) })), etat: dire(p.etat) }); } suivre(); return { duree: p.t, scores: scores(p), debut, bilans: bilans.map((x) => ({ ...x.b, vuParJoueur: x.moi, duree: x.jusqua - x.t })), temps: temps.slice(0, 6), phases, marque, photos: a.mode === 'normal' ? [...photos, ...Object.values(vifs)].sort((x, y) => x.t - y.t || (x.fin ? 1 : 0) - (y.fin ? 1 : 0)) : [], joueurs, penalites: p.penalites.length }; }
    }
    throw new Error('partie jamais finie : ' + a.minutes + ' minutes de jeu à ' + a.n + ' joueurs, mode ' + a.mode + '. État : ' + dire(p.etat).slice(0, 500));
  }
  // Un bouton touché sur une photo a-t-il un effet sur l'état ?
  function essayer(a) {
    return a.essais.map((e) => {
      const p = { graine: 9, t: e.t, joueurs: a.joueurs.slice(), tous: a.joueurs.slice(), prochains: {}, niveau: 0.6 }; p.ctx = outils(p); p.etat = lire(e.etat); const avant = dire(p.etat);
      agir(p, e.id, e.action); return dire(p.etat) !== avant;
    });
  }
  const OPS = {
    creer: (a) => { P = partie(a); return bilan(P); },
    action: (a) => { agir(P, a.id, a.a); return bilan(P, V.cadence >= 8); },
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
  const opt = { timeout: 4000 };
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
      const s = appel.runInContext(contexte, { timeout: ['simuler', 'essayer'].includes(op) ? 9000 : 4000 });
      if (typeof s !== 'string') throw new Error('réponse illisible');
      if (s[0] === 'E') throw new Error(s.slice(1));
      r = { ok: JSON.parse(s.slice(1)) };
    }
  } catch (e) {
    let m = 'erreur inconnue';
    if (typeof e === 'object' && e instanceof Error) m = String(e.message) + (e.name === 'SyntaxError' ? ' (' + String(e.stack).split('\n').slice(0, 3).join(' ') + ')' : '');
    else if (typeof e === 'object') try { m = 'syntaxe : ' + String(e.message).slice(0, 300); } catch { /* objet hostile */ }
    if (/Script execution timed out/.test(m)) m = 'le jeu met trop de temps à répondre (boucle sans fin, calcul trop lourd, ou PC saturé)';
    r = { erreur: m.slice(0, 900) };
  }
  process.send({ n, ...r });
});
