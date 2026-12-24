// Des mains simulées pour les épreuves de la nuit : les joueurs IA, et les mesures d'équilibre (outils/epreuves-mesures.js).
// Chacune joue vraiment l'épreuve, avec les mêmes règles que les téléphones (public/epreuves.js). `film` garde ce que son téléphone aurait envoyé à la télé, dix fois par seconde.
// a : l'habileté, de 0 à 1.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const boite = vm.createContext({});
for (const f of ['attention', 'epreuves']) vm.runInContext(readFileSync(new URL(`../public/${f}.js`, import.meta.url), 'utf8'), boite);
export const E = boite.Epreuves;
const PAS = 0.05, bruit = (e) => (Math.random() + Math.random() + Math.random() - 1.5) * e, borne = E.borne;
export const ETATS_PECHE = ['attend', 'touche', 'plonge', 'mouline', 'colere', 'seau', 'choc', 'fuite'];
export const etatPeche = (L, s) => { const b = L.bouchon(s); return ETATS_PECHE.indexOf(b === 'mouline' && L.colere ? 'colere' : b); };

// ferreTout : ferre aussi les méduses. presse : ferre au premier frémissement.
export function pecher(graine, palier, secondes, a, { ferreTout = false, presse = false } = {}) {
  const L = E.ligne(graine, palier), film = []; let plan = null, lache = 0, i = 0;
  for (let s = 0; s < secondes; s += PAS, i++) {
    const quoi = L.avancer(s); if (quoi === 'suivante' || quoi === 'evitee') plan = null; if (quoi === 'colere') lache = s + 0.24 + (1 - a) * 0.22 + bruit(0.12);
    if (L.etat === 'attend') {
      const p = L.prise; // ce qu'il va faire de cette touche, décidé une fois
      if (!plan) {
        plan = { a: p.plonge + 0.34 + (1 - a) * 0.34 + bruit(0.3) }; if (p.quoi === 'meduse' && !ferreTout && Math.random() > (1 - a) * 0.55) plan.a = 1e9;
        const tot = p.touches.find(() => presse || Math.random() < (1 - a) * 0.16); if (tot !== undefined) plan.a = tot + 0.25;
      }
      if (s - L.a >= plan.a) { L.ferrer(s); plan.a = 1e9; }
    } else if (L.etat === 'mouline' && (!L.colere || s < lache || presse)) L.mouliner(s, (1.15 + a * 1.1 + bruit(0.4)) * PAS, PAS);
    if (i % 2 === 0) film.push([etatPeche(L, s), E.NOMS_PRISES.indexOf(L.prise.quoi), Math.round(L.part() * 100) / 100, L.points]);
  }
  return { n: L.points, k: L.n, ms: L.ms, film };
}

// droit : ne penche jamais le verre. bacle : sert sans viser le trait.
export function servir(graine, palier, secondes, a, { droit = false, bacle = false } = {}) {
  const C = E.commandes(graine, palier), film = []; let k = 0, V = E.verre(C[0], palier), n = 0, p = 0, ms = 0, s = 0.4, i = 0, angle = 0, erreur = bruit((1 - a) * 0.13 + 0.03), attend = 0;
  for (; s < secondes; s += PAS, i++) {
    const but = (bacle ? 0.45 + Math.random() * 0.02 : V.c.trait) + erreur, plein = V.n + V.m * 0.12 >= but;
    let veut = droit ? 0 : 36; if (!droit) while (veut > 0 && E.bordA(veut) < V.n + V.m + 0.05 + 0.05 * a) veut -= 2; // il redresse à temps, plus ou moins
    if (attend) { if (s >= attend) { attend = 0; k++; V = E.verre(C[k], palier); erreur = bruit((1 - a) * 0.13 + 0.03); } }
    else { angle += (veut + bruit((1 - a) * 14) - angle) * 0.22; if (V.t === undefined) V.t = s + 0.25 + (1 - a) * 0.4; V.verser(PAS, !plein && s > V.t, plein ? angle * 0.8 : angle);
      if (plein) { if (!V.pret) V.pret = s + 0.25 + (1 - a) * 0.35 + (V.m > 0.16 && a > 0.6 ? 0.5 : 0); if (s >= V.pret) { const note = V.note(); n += note; if (note) { p++; ms = Math.round(s * 1000); } attend = s + E.BAR.service; } } }
    if (i % 2 === 0) film.push([Math.round(angle), V.n, V.m, k, n].map((x) => Math.round(x * 1000) / 1000));
  }
  return { n, v: p, ms, film };
}

// prudent : 0 (toujours la fente) à 1 (toujours la route large). aveugle : souffle au hasard.
export function voler(graine, palier, secondes, a, { prudent = 0.5, aveugle = false } = {}) {
  const B = E.ballon(graine, secondes, palier), va = E.defile(palier), film = [], choix = {}; let feu = 0, vu = [], i = 0, hasard = 0;
  for (let s = 0; s < secondes; s += PAS, i++) {
    const x = E.CIEL.x + s * va; let but = 0.5;
    if (aveugle) { if (i % 8 === 0) hasard = Math.random() < 0.45 ? 1 : 0; feu = hasard; }
    else {
      const suite = B.objets.filter((o, k) => o.quoi !== 'nuage' && !B.pris[k] && o.x > x - 0.01 && o.x < x + 0.75), rubis = suite.find((o) => o.quoi === 'rubis');
      if (rubis) { const c = (choix[rubis.x] ??= Math.random() < prudent ? 'large' : 'fente'); const large = suite.filter((o) => o.quoi === 'piece' && Math.abs(o.x - rubis.x) < 0.14 && Math.abs(o.y - rubis.y) > 0.12), avant = suite.find((o) => o.x < rubis.x - 0.2); but = (avant || (c === 'fente' ? rubis : large[0]) || rubis).y; }
      else if (suite[0]) but = suite[0].y;
      vu.push([but + bruit((1 - a) * 0.3), B.y, B.v]); const [b, y, v] = vu[Math.max(0, vu.length - 3 - Math.round((1 - a) * 6))]; feu = borne(0.44 + (b - y) * 5 - v * 1.1, 0, 1); if (feu > 0.85) feu = 1; // la main réagit avec un peu de retard
    }
    B.avancer(s, PAS, feu); if (i % 2 === 0) film.push([Math.round(B.y * 1000) / 1000, B.points, s - B.touche < E.CIEL.choc ? 1 : 0, Math.round(feu * 100) / 100]);
  }
  return { n: B.points, c: B.chocs, r: B.rubis, ms: B.ms, film };
}

// ---------- L'île : elle se dispute, donc les robots y jouent en direct ----------
// Chaque robot suit un plan : marcher jusqu'à une cachette, creuser. place(b, t) dit où il est à l'instant t.
export function planifier(b, I, pris, t, { fuit = true } = {}) {
  const a = b.a, l = E.enterres(I, pris, t), g = l.find((o) => o.i === -1); b.x = place(b, t)[0]; b.y = place(b, t)[1];
  let o = g && b.grand !== false && (b.grand ??= Math.random() < 0.55) ? g : null;
  if (!o) {
    const vus = l.filter((o) => o.i >= 0 && !(b.evite ||= {})[o.i]).sort((p, q) => Math.hypot(p.x - b.x, p.y - b.y) - Math.hypot(q.x - b.x, q.y - b.y));
    while (vus.length) { const c = vus.shift(); if (c.quoi === 'baril' && fuit && Math.random() < 0.55 + 0.42 * a) { b.evite[c.i] = true; continue; } o = c; if (Math.random() < 0.75) break; }
  }
  if (!o) { b.cible = null; b.t0 = b.t1 = b.t2 = t; return; }
  const d = Math.hypot(o.x - b.x, o.y - b.y); Object.assign(b, { cible: o, de: [b.x, b.y], t0: t + 0.25, t1: t + 0.25 + d / (E.ILE.vitesse * (0.55 + 0.25 * a)) + 0.4 + (1 - a) * 0.9 }); b.t2 = b.t1 + E.ENFOUIS[o.quoi].coups * (0.21 - 0.05 * a);
}
export function place(b, t) {
  if (!b.cible || !b.de) return [b.x, b.y, t < (b.sonne || 0) ? 2 : 0]; if (t < (b.sonne || 0)) return [b.de[0], b.de[1], 2];
  const k = borne((t - b.t0) / (b.t1 - b.t0 || 1), 0, 1); return [b.de[0] + (b.cible.x - b.de[0]) * k, b.de[1] + (b.cible.y - b.de[1]) * k, k >= 1 ? 1 : 0];
}
