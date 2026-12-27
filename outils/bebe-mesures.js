// Bébé Monstre : l'équilibre, mesuré. node outils/bebe-mesures.js [nuits]
// Les mains simulées sont maladroites : elles arrivent en retard, elles tremblent, elles glissent. Elles passent par les vrais détecteurs (public/bebe-corps.js) et par le vrai moteur (lib/bebe-monde.js).
import '../public/bebe-regles.js';
import '../public/bebe-corps.js';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Monde } from '../lib/bebe-monde.js';

const G = globalThis.BebeRegles, C = globalThis.BebeCorps, { borne, SOINS, BRUIT, BERCE } = G;
export function des(graine) { let a = graine >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// Une main d'adresse k, de 0 (très gauche) à 1 (très sûre), qui fait un soin. Rend, à chaque pas, ce que lisent les capteurs.
export function Main(k, r) {
  const gauss = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r()), ma = 1.15 - k; let bruit = 0, bruit2 = 0, pic = 0, picA = 0, m = {}, soin = null;
  return function (dt, S, t) {
    if (S !== soin) { soin = S; m = { t: 0, attente: 0.7 + r() * 0.9 }; } m.t += dt; const E = { p: 0, r: 0, z: 1, agite: 0, tape: 0, tourne: m.a || 0, voix: 0, doigt: null, touche: null }, V = S ? S.v : {};
    bruit += (-bruit / 0.5) * dt + gauss() * Math.sqrt(dt) * 1.4; bruit2 += (-bruit2 / 0.5) * dt + gauss() * Math.sqrt(dt) * 1.4; pic -= dt; if (r() < 0.09 * ma * dt * 1.4) { pic = 0.25; picA = 2.5 + r() * 5; }
    E.agite = Math.max(0.1, 0.55 + 0.18 * bruit) + (pic > 0 ? picA : 0); if (!S || m.t < m.attente) return E;
    const vers = (x, y, vite) => { m.x ??= x; m.y ??= y; const d = Math.hypot(x - m.x, y - m.y), p = Math.min(d, vite * dt); if (d > 0) { m.x += (x - m.x) / d * p; m.y += (y - m.y) / d * p; } return { x: m.x + bruit * 2.4 * ma, y: m.y + bruit2 * 2.4 * ma }; };
    switch (S.id) {
      case 'biberon': m.p = (m.p || 0) + (V.but - (m.p || 0)) * Math.min(1, dt * 2.6); E.p = m.p + bruit * 5.5 * ma; if (!S.corps) E.doigt = { x: 50, y: 50 - E.p / 0.62 }; break;
      case 'tetine': { const dx = 50 - V.x, dy = 62 - V.y, d = Math.hypot(dx, dy) || 1, f = Math.min(13, 3 + d * 0.22 + 3 * ma); m.r = (m.r || 0) + (dx / d * f - V.vx * 0.12 - (m.r || 0)) * Math.min(1, dt * 4); m.p = (m.p || 0) + (dy / d * f - V.vy * 0.12 - (m.p || 0)) * Math.min(1, dt * 4); if (S.corps) { E.r = m.r + bruit * 2.4 * ma; E.p = -(m.p + bruit2 * 2.4 * ma); } else E.doigt = { x: V.x + m.r, y: V.y + m.p }; break; }
      case 'caresse': m.lx = (m.lx ?? 50) + (V.x - (m.lx ?? 50)) * Math.min(1, dt * 3.4); m.ly = (m.ly ?? 34) + (V.y - (m.ly ?? 34)) * Math.min(1, dt * 3.4); E.doigt = { x: m.lx + bruit * 6 * ma, y: m.ly + bruit2 * 6 * ma }; break;
      case 'couche': { const l = V.l || [0, 0, 0], i = l.findIndex((x) => x < 1); if (i < 0) break; if (m.i !== i || m.lache > 0) { m.i = i; m.lache = (m.lache || 0.45) - dt; if (m.lache <= 0) { m.x = 16 + 68 * l[i]; m.v = 46 + 16 * ma + gauss() * 15 * ma; E.touche = E.doigt = { x: m.x, y: 28 + 22 * i }; } break; } if (V.scratch !== undefined && V.scratch !== m.sc) { m.sc = V.scratch; m.lache = 0.7; break; } m.x += Math.max(20, m.v + bruit * 9 * ma) * dt; E.doigt = { x: Math.min(86, m.x), y: 28 + 22 * i }; if (m.x > 90) m.lache = 0.4; break; }
      case 'manivelle': m.w = (m.w ?? 0.75 + gauss() * 0.3 * ma); m.a = (m.a || 0) + borne(m.w + bruit * 0.28 * ma, 0, 3) * 2 * Math.PI * dt; if (V.w > 1.2) m.w -= dt * 0.8; if (V.w < 0.35) m.w += dt * 0.6; E.tourne = 0; E.doigt = { x: 50 + 28 * Math.cos(m.a), y: 50 + 28 * Math.sin(m.a) }; break;
      case 'secret': E.doigt = { x: 80, y: 40 }; E.voix = Math.sin(t * 1.9 + 7 * k) > -0.45 ? borne(0.3 + 0.16 * bruit + (pic > 0 ? 0.5 : 0), 0, 1) : 0; break;
      case 'rot': m.s = (m.s ?? 0.1) - dt; if (S.corps) { if (m.s <= 0) { m.s = 0.42 + r() * 0.3; E.tape = 1.4 + 6.5 * Math.exp(gauss() * (0.3 + 0.32 * ma)); E.agite += 1.5; } } else if (m.s <= 0 && Math.sin(S.t * 4 - 1.5 + gauss() * 0.35 * ma) > 0 && V.aig > 0.45) { m.s = 0.7; E.touche = E.doigt = { x: 50, y: 50 }; } break;
      case 'ventre': { m.o ??= 0; const but = V.e >= 1 && V.e < 2 ? Math.PI : V.e === 2 ? 0.2 : Math.PI, v = 2.2 + 1.5 * ma + bruit * 0.6 * ma; if (V.e === 2 && (m.att = (m.att || 0) + dt) < 0.5) { E.z = Math.cos(m.o); break; } m.o += borne(but - m.o, -v * dt, v * dt); E.z = Math.cos(m.o); E.agite += Math.abs(but - m.o) > 0.1 ? 1.6 : 0; break; }
      case 'ronde': m.w = 72 + 45 * ma + bruit * 20 * ma - (V.w > 115 ? 35 : 0); m.a = (m.a || 0) + Math.max(0, m.w) * dt; E.tourne = m.a; E.agite += 1; break;
      case 'marche': E.agite = Math.max(0.2, 1.9 + 0.8 * ma + bruit * 0.7) + (pic > 0 ? picA * 0.7 : 0); break;
      case 'mouche': if (V.pose && m.fin !== V.fin) { m.fin = V.fin; m.s = 0.38 + 0.4 * ma + r() * 0.35; m.nez = V.nez && r() < 0.16 * ma; } if (V.pose) { m.s -= dt; if (m.s <= 0 && m.s > -dt && (!V.nez || m.nez)) { E.touche = E.doigt = { x: V.x + gauss() * 7 * ma, y: V.y + gauss() * 7 * ma }; } } break;
      case 'pied': E.doigt = { x: 50, y: 74 }; E.agite += pic > 0 ? 1 : 0.35; break;
    }
    return E;
  };
}

// Une nuit entière. humains, bots ; choix : 'doux', 'ose' ou 'mixte' ; adresse moyenne ; chant de 0 à 1 ; corps : le berceau a ses capteurs.
export function nuit({ humains = 4, bots = 0, sommeil = 'normal', duree = 'normal', choix = 'mixte', adresse = 0.5, etendue = 0.25, chant = 0.55, corps = true, micro = corps, veille = 1, bercent = 1, oreille = true, graine = 1, trace = null }) {
  const r = des(graine * 7919 + 13), gauss = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r()), H = [];
  for (let i = 0; i < humains; i++) { const k = borne(adresse + (r() * 2 - 1) * etendue, 0.05, 1); H.push({ id: i + 1, k, main: Main(k, r), retard: 0.15 + r() * 0.35, ampl: 0.45 + r() * 0.5, lent: 0.8 + r() * 1.8 }); }
  const J = [...H.map((x) => ({ id: x.id, bot: false, vif: 0.5, la: () => true })), ...Array.from({ length: bots }, (_, i) => ({ id: 'b' + i, bot: true, vif: 0.35 + 0.3 * r(), la: () => true }))];
  const m = new Monde({ joueurs: J, berceau: 1, soins: G.soins(duree, humains), sommeil, oreille, hasard: r }); m.sait = { gestes: corps, tour: corps, micro }; m.commencer();
  let S = null, cle = '', x = {}, etat = {}, dehors = 0, foule = 0; const dt = 1 / 30, B = new Map(), stats = { soins: {}, bruits: 0, avant: 0, corps: 0, nCorps: 0, bercees: 0 };
  for (let g = 0; g < 30 * 60 * 40; g++) {
    if (m.fini === 'chapitre') { dehors += 11; m.commencer(); } if (m.fini) break; const k = m.e + '|' + m.tour + '|' + m.te; if (m.neuf || cle !== m.e + m.tour) { if (cle !== m.e + m.tour) { cle = m.e + m.tour; etat = {}; S = null; } } void k; const v = {}, p = H.find((h) => h.id === m.porteur) || H[0];
    if (m.e === 'choix') { etat.d ??= 1.6 + r() * 2.4; const E = p.main(dt, null, m.t); v.a = E.agite; if (m.te > etat.d) m.choisir(choix === 'doux' ? 0 : choix === 'ose' ? 1 : choix === 'malin' ? (m.eveil < 34 ? 1 : 0) : r() < 0.5 ? 0 : 1); }
    else if (m.e === 'soin') { S ||= C.Soin(m.soin, corps, r); const E = p.main(dt, S, m.t); S.pas(dt, E); v.a = E.agite; v.p = S.p; v.s = m.tour; v.d = E.doigt ? 1 : 0; for (const f of S.mal) { v.f = f[0]; m.berceauDit({ f: f[0], s: m.tour }); delete v.f; } }
    else if (m.e === 'passe') {
      const q = H.find((h) => h.id === m.vers) || p; etat.prend ??= 1.8 + r() * 3.2 + (r() < 0.12 ? 3 : 0); etat.rate ??= r() < 0.14 ? 0.6 + r() * 1.6 : 0; const T = etat.prend, seul = m.te < T, deux = m.te >= T && m.te < T + 0.9, trou = m.te >= T + 0.9 && m.te < T + 0.9 + etat.rate; v.d = trou ? 0 : seul ? 1 : deux ? 2 : 1; v.h = seul ? 1 : 2;
      const va = Math.abs(m.te - T - 0.8) < 0.8, E = p.main(dt, null, m.t); v.a = E.agite + (va ? Math.max(0, 1.6 + 2.8 * (1.15 - (p.k + q.k) / 2) + gauss() * 0.7) : 0); if (m.te > T + 1.3 + etat.rate) v.o = m.tour; }
    else if (m.e === 'table') { v.d = m.te < 1.6 ? 1 : 0; v.a = m.te < 2.4 ? 1.5 : 0.06; }
    else if (m.e === 'crise') { etat.sing ??= chant * (0.6 + 0.6 * r()); v.v = m.te > BERCE.annonce + 1 ? borne(etat.sing + 0.12 * gauss(), 0, 1) : 0; }
    else v.a = p.main(dt, null, m.t).agite;
    foule -= dt; if (r() < dt / 50) foule = 0.6 + r() * 0.9; if (micro && foule > 0) v.m = 0.45 + r() * 0.4; if (g % 3 === 0 || v.o || v.p >= 1) m.berceauDit(v); else if (v.a > 4) m.berceauDit({ a: v.a });
    if (m.e === 'crise') for (const h of H) { if (!B.has(h.id) || etat.raz !== m.tour + m.reveils.length) { if (etat.raz !== m.tour + m.reveils.length) { B.clear(); etat.raz = m.tour + m.reveils.length; for (const q of H) { q.la = r() > 0.12; q.lent = 0.8 + r() * 2.6; q.ampl = 0.4 + r() * 0.6; q.phase = r() * 9; } } B.set(h.id, C.Berceur()); } const suit = h.la && H.indexOf(h) / H.length < bercent, t = m.te, ps = suit && t > h.lent ? h.ampl * 0.55 * Math.sin(2 * Math.PI * (t - BERCE.annonce - h.retard) / BERCE.periode + 1.9 * Math.sin(t * 0.9 + h.phase) * (1.15 - h.k)) + 0.05 * gauss() : 0.02 * gauss(), c = B.get(h.id)(t, ps); if (g % 6 === 0) m.berceDit(h.id, c); }
    for (const b of m.bruits) { if (typeof b.id === 'string') continue; const h = H.find((q) => q.id === b.id); b.agit ??= (r() < 0.6 * veille ? 0.5 + r() * 1.6 : BRUIT.prevenir + 0.4 + r() * 1.4) + 1 + r() * 1.3 + (1 - h.k) * 0.8 + (b.id === m.porteur ? 1.2 : 0); if (b.t > b.agit) { stats.bruits++; if (b.t <= BRUIT.prevenir) stats.avant++; m.calmer(b.id, b.n); } }
    const eAvant = m.eveil, soin = m.e === 'soin' ? m.soin : null, avant = m.ev.length; m.pas(dt); if (soin) { const q = (stats.soins[soin] ||= { n: 0, t: 0, ok: 0, crie: 0, monte: 0 }); q.t += dt; if (m.eveil > eAvant) q.monte += m.eveil - eAvant; for (const ev of m.ev.slice(avant)) { if (ev[0] === 'fait') { q.n++; q.ok++; } if (ev[0] === 'rate') q.n++; if (ev[0] === 'oeil') { q.n++; q.crie++; } } } if (m.e === 'crise' && m.te > BERCE.annonce + 2.5) { stats.corps += m.corps; stats.nCorps++; } for (const ev of m.ev) if (ev[0] === 'rendort') stats.bercees++; if (trace) for (const ev of m.ev) trace(m.t, ev, m); m.ev = []; m.neuf = false; x = m;
  }
  return { gagne: x.fini === 'gagne', fini: x.fini, temps: x.t + dehors, reveils: x.reveils, doudous: x.doudous, tours: x.tour, j: x.j, stats, m: x };
}
export function lot(o, n) {
  const l = Array.from({ length: n }, (_, i) => nuit({ ...o, graine: i + 1 })), moy = (f) => l.reduce((s, x) => s + f(x), 0) / n, S = {}; for (const x of l) for (const k in x.stats.soins) { const a = (S[k] ||= { n: 0, t: 0, ok: 0, crie: 0, monte: 0 }), b = x.stats.soins[k]; for (const c in a) a[c] += b[c]; }
  const causes = {}; for (const x of l) for (const y of x.reveils) causes[y.quoi] = (causes[y.quoi] || 0) + 1;
  return { n, victoire: moy((x) => (x.gagne ? 1 : 0)), minutes: moy((x) => x.temps) / 60, reveils: moy((x) => x.reveils.length), perdus: moy((x) => 3 - x.doudous), tours: moy((x) => x.tours), soins: S, causes, corps: moy((x) => x.stats.corps) / Math.max(1e-9, moy((x) => x.stats.nCorps)), bercees: moy((x) => x.stats.bercees) / Math.max(1e-9, moy((x) => x.reveils.length)), infini: l.filter((x) => !x.fini).length };
}

// Quatre calculs à la fois, chacun dans son processus : la même commande avec une seule table à simuler.
const ICI = fileURLToPath(import.meta.url);
function mesurer(L, N) {
  const R = new Array(L.length); let i = 0; const un = () => new Promise((fini, rate) => { const k = i++; if (k >= L.length) return fini(); execFile(process.execPath, [ICI, String(L[k][2] || N), JSON.stringify(L[k][1])], { maxBuffer: 1e7 }, (e, sortie) => { if (e) return rate(e); R[k] = JSON.parse(sortie); un().then(fini, rate); }); });
  return Promise.all([un(), un(), un(), un()]).then(() => R);
}
if (process.argv[1] === ICI && process.argv[3]) console.log(JSON.stringify(lot(JSON.parse(process.argv[3]), +process.argv[2])));
else if (process.argv[1] === ICI) {
  const N = +process.argv[2] || 200, pc = (x) => String(Math.round(x * 100)).padStart(3) + ' %', f = (x, d = 1) => x.toFixed(d).padStart(5);
  const L = [...['lourd', 'normal', 'leger'].map((s) => [`sommeil ${s}, à 4`, { sommeil: s }]), null, ...[1, 2, 3, 4, 6, 8, 12].map((n) => [`${n} humain${n > 1 ? 's' : ''}${n === 1 ? ' et 2 IA' : ''}`, { humains: n, bots: n === 1 ? 2 : 0 }]), null,
    ...['doux', 'ose', 'mixte', 'malin'].map((c) => [`choix ${c}`, { choix: c }]), null, ...['court', 'normal', 'long'].map((d) => [`nuit ${d}`, { duree: d }]), null,
    ['table adroite', { adresse: 0.85, etendue: 0.1, chant: 0.8 }], ['table très gauche', { adresse: 0.2, etendue: 0.15, chant: 0.3 }], ['sans capteur, au doigt', { corps: false }], ['personne ne chante', { chant: 0 }], ['un seul berce sur quatre', { bercent: 0.25 }], ['personne ne berce', { bercent: 0 }], ['personne ne calme la maison', { veille: 0 }], null, ['soins', {}, N * 2]];
  const R = await mesurer(L.filter(Boolean), N); let i = 0; console.log(`${N} nuits par ligne, mains maladroites\n`);
  for (const l of L.slice(0, -1)) { if (!l) { console.log(); continue; } const x = R[i++]; console.log(l[0].padEnd(30), 'gagne', pc(x.victoire), ' réveils', f(x.reveils), ' doudous perdus', f(x.perdus), ' tours', f(x.tours), ' minutes', f(x.minutes), x.infini ? '  SANS FIN ' + x.infini : ''); }
  const x = R[R.length - 1], T = Object.values(x.causes).reduce((a, b) => a + b, 0); console.log('Soin       réussi  crise  durée   dérange'); for (const k in SOINS) { const s = x.soins[k]; if (s) console.log(k.padEnd(10), pc(s.ok / s.n), ' ', pc(s.crie / s.n), f(s.t / s.n), ' s ', f(s.monte / s.n)); }
  console.log(`\nBerceuse : accord moyen ${x.corps.toFixed(2)}, ${pc(x.bercees).trim()} rendormi\nCe qui le réveille :`, Object.entries(x.causes).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${pc(n / T).trim()}`).join(', '));
}
