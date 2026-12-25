// Des mains simulées pour la troisième série d'épreuves : les joueurs IA, et les mesures d'équilibre (outils/epreuves3-mesures.js).
// Chacune joue vraiment l'épreuve, avec les règles des téléphones (public/epreuves3.js). `film` : ce que son téléphone aurait envoyé à la télé, dix fois par seconde. a : l'habileté, de 0 à 1.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const boite = vm.createContext({});
for (const f of ['attention', 'epreuves', 'epreuves2', 'epreuves3']) vm.runInContext(readFileSync(new URL(`../public/${f}.js`, import.meta.url), 'utf8'), boite);
export const E = boite.Epreuves;
const PAS = 0.02, bruit = (e) => (Math.random() + Math.random() + Math.random() - 1.5) * e, borne = E.borne, rondi = (x) => Math.round(x * 1000) / 1000;

// ---------- La photo de classe ----------
// hasard : déclenche dès que l'appareil est prêt, sans regarder.
export function photographier(graine, palier, secondes, a, { hasard = false } = {}) {
  const A = E.photographe(graine, secondes, palier), film = []; let vu = null, der = 0, quand = 0, i = 0, laisse = false; const clic = (s) => { const p = A.declencher(s); if (p) { der = p.n; quand = rondi(p.s); } };
  for (let s = 0; s < secondes; s += PAS, i++) {
    const n = E.sages(A.T, s), but = n === A.T.N, leurre = n === A.T.N - 1;
    if (hasard) { if (s > 1) clic(s); }
    else {
      if (!but && !leurre) { vu = null; laisse = false; } else if (vu === null && !laisse) { if (!but && Math.random() > 0.05 + (1 - a) * 0.3) laisse = true; else vu = s + Math.max(0.2, 0.42 + (1 - a) * 0.45 + bruit(0.34)); } else if (but && laisse && vu === null) { laisse = false; vu = s + Math.max(0.2, 0.44 + (1 - a) * 0.45 + bruit(0.34)); }
      if (vu !== null && s >= vu) { clic(s); vu = null; laisse = true; }
      const reste = secondes - s; if (A.film && reste < A.film * 1.15 + 0.6 && n >= A.T.N - (reste < 2 ? 4 : 2)) clic(s); // la fin approche : on vide l'appareil
    }
    if (i % 5 === 0) film.push([A.film, A.points, der, A.parfaites, quand]);
  }
  film.push([A.film, A.points, der, A.parfaites, quand]); return { n: A.points, k: E.PHOTO.film - A.film, p: A.parfaites, ms: A.ms, film };
}

// ---------- Le bal des momies ----------
// sansArret : danse tout le temps. fige : ne danse jamais.
export function danser(graine, palier, secondes, a, { sansArret = false, fige = false } = {}) {
  const J = E.danseur(graine, secondes, palier), film = []; let i = 0, k = -1, part = 0, arrete = 0, agite = 0, tremble = null, faux = null, force = 3.4 + a * 1.6;
  for (let s = 0; s < secondes + 0.1; s += PAS, i++) {
    const p = J.L[E.phaseBal(J.L, s)];
    if (p !== J.L[k]) { k = J.L.indexOf(p); if (p.quoi === 'danse') { part = s + 0.25 + (1 - a) * 0.3 + bruit(0.2); faux = p.faux.length && Math.random() < 0.15 + (1 - a) * 0.6 ? s + p.faux[0] + 0.3 : null; } else { arrete = s + Math.max(0.12, 0.22 + (1 - a) * 0.38 + bruit(0.35)); tremble = Math.random() < 0.03 + (1 - a) * 0.22 + (p.gong ? 0.04 + (1 - a) * 0.12 : 0) ? s + 1 + Math.random() * Math.max(0.1, p.d - 1.3) : null; } }
    const danse = sansArret || (!fige && (p.quoi === 'danse' ? s >= part && !(faux && s > faux && s < faux + 0.6) : s < arrete || (tremble && s > tremble && s < tremble + 0.25)));
    agite += ((danse ? force * (0.85 + 0.3 * Math.random()) : 0.25) - agite) * 0.16; J.avancer(s, PAS, agite); if (i % 5 === 0) film.push([J.niveau, J.pris ? 2 : p.quoi === 'statue' ? 1 : 0, Math.floor(J.points), J.chutes]);
  }
  const n = Math.floor(J.points); film.push([0, 1, n, J.chutes]); return { n, b: J.statues, c: J.chutes, ms: J.ms, film };
}

// ---------- La pièce montée ----------
// aveugle : lâche sans regarder.
export function monter(graine, palier, secondes, a, { aveugle = false } = {}) {
  const C = E.patissier(graine, palier), film = []; let i = 0, but = null, attend = 0;
  for (let s = 0; s < secondes; s += PAS, i++) {
    if (C.etat === 'balance') {
      if (aveugle) { if (attend === 0) attend = s + Math.random() * 1.6; if (s >= attend) { C.lacher(s); attend = 0; } }
      else { // il vise là où sera le gâteau quand l'étage touchera, plus ou moins bien
        if (but === null) but = { e: bruit(0.055 + (1 - a) * 0.21) / 1.0, passe: Math.random() < (1 - a) * 0.35 ? 1 : 0 };
        const vise = C.dessus().x + C.tangue(s + E.GATEAU.chute) * (0.55 + 0.45 * a) + but.e, avant = E.GATEAU.amplitude * Math.sin(C.angle - C.vitesse() * PAS); if ((avant - vise) * (C.x - vise) <= 0 && !but.passe--) { C.lacher(s); but = null; }
      }
    }
    C.avancer(s, PAS); if (i % 5 === 0) film.push(etatGateau(C));
  }
  film.push(etatGateau(C)); return { n: C.points, e: C.etages.length, p: C.piles, r: C.rates, ms: C.ms, film };
}
// Le nombre d'étages, où et large comment est celui du dessus, où se balance le suivant, et les points : le téléphone fait le même calcul (public/epreuves3-jeu.js).
export const etatGateau = (C) => [C.etages.length, C.dessus().x, C.dessus().l, C.etat === 'balance' ? C.x : 9, C.points].map(rondi);

// ---------- Midi pile ----------
// premier : dégaine au premier mot. dort : ne dégaine jamais.
export function degainer(graine, palier, a, { premier = false, dort = false } = {}) {
  const J = E.tireur(graine, palier), film = [], fin = J.L[J.L.length - 1].fin; let i = 0, k = -1, leve = null, baisse = 0;
  for (let s = 0; s < fin + 0.05; s += PAS, i++) {
    if (k !== J.k) { k = J.k; const D = J.L[k]; baisse = s + 0.5 + Math.random() * 0.6; const faux = D.mots.slice(0, -1).find((m) => Math.random() < (m.x.startsWith('FEU') ? 0.05 + (1 - a) * 0.2 : 0.02 + (1 - a) * 0.09)); leve = dort ? null : premier ? D.mots[0].t + 0.45 : faux ? faux.t + 0.4 + Math.random() * 0.2 : D.feu + Math.max(0.24, 0.38 + (1 - a) * 0.36 + bruit(0.22)); }
    J.avancer(s, leve !== null && s >= leve ? true : s < baisse && k > 0); if (i % 5 === 0) film.push([['garde', 'tire', 'faux', 'dort'].indexOf(J.etat), J.k, J.etat === 'tire' ? J.temps / 10 : 0, J.points]);
  }
  film.push([0, J.k, 0, J.points]); return { n: J.points, b: J.touches, f: J.fautes, m: J.mieux, ms: J.total, film };
}

// ---------- Le vol de poules : les robots courent en direct ----------
// vole : 'jamais', 'toujours', ou, par défaut, quand un enclos bien rempli est plus près qu'une poule libre. charge : combien de poules il attend d'avoir avant de rentrer.
export function courirRobot(b, F, g, s, dt, graine, palier, { vole = 'malin', charge = null, immobile = false } = {}) {
  if (immobile) return; const n = F.n, mien = E.nid(g, n), P = E.portees(F.poules, g); if (s < (b.sonne || 0)) return;
  if (!b.but || s > b.jusque || b.P !== P) {
    const veut = charge ?? (b.veut ||= 1 + Math.floor(Math.random() * 2.99)), reste = 40 - s, retour = Math.hypot(b.x - mien.x, b.y - mien.y) / 17; b.P = P; b.jusque = s + 0.35 + (1 - b.a) * 0.5;
    const choix = []; if (P < 3) { F.poules.forEach((o, i) => { if (o[0] === 0) { const p = E.promener(graine, i, o, s + 0.3, palier); choix.push([Math.hypot(p[0] - b.x, p[1] - b.y) - (i ? 0 : 12) + Math.random() * 14 * (1 - b.a), p[0], p[1]]); } });
      if (vole !== 'jamais') for (let j = 0; j < n; j++) { const k = E.rentrees(F.poules, j); if (j !== g && k > 1) { const q = E.nid(j, n); choix.push([Math.hypot(q.x - b.x, q.y - b.y) + (vole === 'toujours' ? -40 : 9) - Math.min(8, k), q.x, q.y]); } } }
    choix.sort((p, q) => p[0] - q[0]); const c = choix[0];
    if (P && (P >= veut || !c || reste < retour + 1.2 + (1 - b.a) || (retour < 0.7 && c[0] > 12))) { b.but = [mien.x, mien.y]; if (P >= veut) b.veut = null; }
    else if (c && !(reste < c[0] / 20 + 1)) b.but = [c[1], c[2]];
    else { const v = [...Array(n).keys()].find((j) => j !== g && F.ou[j] && E.portees(F.poules, j) && Math.hypot(F.ou[j][0] - b.x, F.ou[j][1] - b.y) < 22); b.but = v === undefined ? [mien.x, mien.y] : F.ou[v]; }
  }
  const dx = b.but[0] - b.x, dy = b.but[1] - b.y, d = Math.hypot(dx, dy), k = (0.68 + 0.32 * b.a) / Math.max(1.5, d), w = bruit((1 - b.a) * 1); for (let r = dt; r > 0.001; r -= 0.05) E.courir(b, (dx * Math.cos(w) - dy * Math.sin(w)) * k, (dy * Math.cos(w) + dx * Math.sin(w)) * k, Math.min(0.05, r), P);
}
