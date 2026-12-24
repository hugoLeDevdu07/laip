// Évasion : la distillerie, tirée au sort à chaque manche. Des salles, des portes, des meubles, des coffres à fouiller.
import '../public/zombies-corps.js';
const { preparer, libre } = globalThis.ZombiesCorps;
export const melanger = (l) => { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
export const hasard = (l) => l[Math.floor(Math.random() * l.length)];
const entre = (a, b) => a + Math.random() * (b - a), r2 = (x) => Math.round(x * 100) / 100;
const MUR = 0.36, PORTE = 1.8, PLACE = 1.1; // un passage libre fait toujours au moins PLACE, un joueur en fait 0,64
export const CELL = 0.5;

// Ce qu'on trouve dans chaque salle : [meuble, largeur, profondeur (absente si rond), contre le mur ?, combien au plus]
const SALLES = {
  alambics: ['Salle des alambics', 'carreau', [['cuve', 1.15, 0, 0, 2], ['cuve', 0.8, 0, 0, 2], ['fut', 0.42, 0, 1, 2]]],
  chai: ['Chai à fûts', 'pave', [['rangee', 2.6, 0.9, 0, 2], ['fut', 0.42, 0, 1, 5]]],
  bouteilles: ['Embouteillage', 'carreau', [['tapis', 3.2, 0.8, 0, 2], ['caisse', 0.9, 0.9, 1, 2]]],
  bureau: ['Bureau du patron', 'parquet', [['bureau', 1.9, 0.9, 0, 1], ['etagere', 1.8, 0.5, 1, 3]]],
  chaufferie: ['Chaufferie', 'metal', [['chaudiere', 2.2, 1.4, 0, 1], ['fut', 0.42, 0, 1, 3]]],
  labo: ['Laboratoire', 'carreau', [['paillasse', 2.4, 0.8, 0, 2], ['etagere', 1.6, 0.5, 1, 2]]],
  bar: ['Salle de dégustation', 'tapis', [['bar', 2.8, 0.8, 0, 1], ['table', 0.55, 0, 0, 3]]],
  entrepot: ['Entrepôt', 'beton', [['caisse', 1.2, 1.2, 0, 3], ['caisse', 0.9, 0.9, 1, 3]]],
  vestiaire: ['Vestiaire', 'carreau', [['casier', 2, 0.5, 1, 2], ['banc', 1.8, 0.5, 0, 1]]],
  cuisine: ['Cuisine', 'carreau', [['paillasse', 2, 0.9, 0, 1], ['etagere', 1.6, 0.5, 1, 2]]],
};

function essayer(L, H, nCoffres, tapis) {
  // des colonnes de salles, de largeurs et de hauteurs variées
  const nc = Math.round(L / 6.8), xs = [0], salles = []; for (let i = 1; i < nc; i++) xs.push(r2(L * i / nc + entre(-0.7, 0.7))); xs.push(L);
  const trois = melanger([...Array(nc).keys()]).slice(0, Math.floor(nc / 2)), cols = [];
  for (let c = 0; c < nc; c++) {
    const n = trois.includes(c) ? 3 : 2, ys = [0]; for (let i = 1; i < n; i++) ys.push(r2(H * i / n + entre(-0.9, 0.9) / (n - 1))); ys.push(H);
    cols.push(ys); for (let i = 0; i < n; i++) salles.push({ c, i, x: xs[c], y: ys[i], l: r2(xs[c + 1] - xs[c]), h: r2(ys[i + 1] - ys[i]) });
  }
  const genres = melanger(Object.keys(SALLES)); salles.forEach((s, i) => { s.genre = genres[i % genres.length]; s.nom = SALLES[s.genre][0]; s.sol = SALLES[s.genre][1]; });
  const portes = [], murs = [[0, 0, L, MUR], [0, H - MUR, L, MUR], [0, 0, MUR, H], [L - MUR, 0, MUR, H]], de = (c, i) => salles.findIndex((s) => s.c === c && s.i === i);
  // entre deux salles d'une même colonne : toujours une porte
  cols.forEach((ys, c) => { for (let i = 1; i < ys.length - 1; i++) { const a = entre(xs[c] + 0.9, xs[c + 1] - 0.9 - PORTE); portes.push({ x: r2(a), y: ys[i], v: 0, a: de(c, i - 1), b: de(c, i) }); murs.push([xs[c], ys[i] - MUR / 2, r2(a - xs[c]), MUR], [r2(a + PORTE), ys[i] - MUR / 2, r2(xs[c + 1] - a - PORTE), MUR]); } });
  // entre deux colonnes : une porte partout où deux salles se touchent assez, moins quelques-unes
  for (let c = 1; c < nc; c++) {
    const trous = [];
    salles.filter((s) => s.c === c - 1).forEach((s) => salles.filter((t) => t.c === c).forEach((t) => { const a = Math.max(s.y, t.y) + 0.7, b = Math.min(s.y + s.h, t.y + t.h) - 0.7 - PORTE; if (b > a) trous.push({ x: xs[c], y: r2(entre(a, b)), v: 1, a: salles.indexOf(s), b: salles.indexOf(t) }); }));
    if (trous.length > 2 && Math.random() < 0.5) trous.splice(Math.floor(Math.random() * trous.length), 1);
    portes.push(...trous); let y = 0; for (const t of trous.sort((p, q) => p.y - q.y)) { murs.push([xs[c] - MUR / 2, r2(y), MUR, r2(t.y - y)]); y = t.y + PORTE; } murs.push([xs[c] - MUR / 2, r2(y), MUR, r2(H - y)]);
  }
  // Au moins deux issues par salle : on n'est coincé que si on se laisse encercler.
  if (salles.some((_, i) => portes.filter((p) => p.a === i || p.b === i).length < 2)) return null;

  // la sortie, sur un bord ; le tableau électrique et le départ ailleurs
  const bords = salles.filter((s) => s.c === 0 || s.c === nc - 1), sOut = hasard(bords), g = sOut.c === 0;
  const sortie = { x: g ? 0 : L - MUR, y: r2(entre(sOut.y + 0.6, sOut.y + sOut.h - 0.6 - 2)), l: MUR, h: 2, g };
  const milieu = (s) => [s.x + s.l / 2, s.y + s.h / 2], loin = (s, t) => Math.hypot(s.x + s.l / 2 - t.x - t.l / 2, s.y + s.h / 2 - t.y - t.h / 2);
  const depart = salles.filter((s) => s !== sOut).sort((a, b) => loin(b, sOut) - loin(a, sOut))[Math.random() < 0.6 ? 0 : 1];
  const sTab = hasard(salles.filter((s) => s !== sOut && s !== depart && loin(s, sOut) > 6)); if (!sTab) return null;

  const objets = [], E = Math.max(1.35, tapis + 0.35), interdits = portes.map((p) => (p.v ? [p.x - E, p.y - 0.1, 2 * E, PORTE + 0.2] : [p.x - 0.1, p.y - E, PORTE + 0.2, 2 * E])); interdits.push([sortie.g ? 0 : L - 2.4, sortie.y - 0.3, 2.4, 2.6]);
  const [dx, dy] = milieu(depart); interdits.push([dx - 1.6, dy - 1.2, 3.2, 2.4]);
  const croise = (a, b, m) => a[0] < b[0] + b[2] + m && b[0] < a[0] + a[2] + m && a[1] < b[1] + b[3] + m && b[1] < a[1] + a[3] + m;
  function poser(s, [t, a, b, mur, max]) {
    let n = 0; const x0 = s.x + (s.c ? MUR / 2 : MUR), x1 = s.x + s.l - (s.c < nc - 1 ? MUR / 2 : MUR), y0 = s.y + (s.i ? MUR / 2 : MUR), y1 = s.y + s.h - (s.i < cols[s.c].length - 2 ? MUR / 2 : MUR);
    for (let k = 0; k < 30 && n < max; k++) {
      let l = b ? a : a * 2, h = b || a * 2, x, y, cote = Math.floor(Math.random() * 4);
      if (b && (mur ? cote % 2 : Math.random() < 0.5)) [l, h] = [h, l];
      if (mur) { x = cote === 1 ? x1 - l : cote === 3 ? x0 : entre(x0, x1 - l); y = cote === 0 ? y0 : cote === 2 ? y1 - h : entre(y0, y1 - h); for (const [v, d, e] of [['x', x0, x1 - l], ['y', y0, y1 - h]]) { const w = v === 'x' ? x : y, z = w - d < PLACE ? d : e - w < PLACE ? e : w; if (v === 'x') x = z; else y = z; } }
      else { if (x1 - x0 < l + 2 * PLACE || y1 - y0 < h + 2 * PLACE) break; x = entre(x0 + PLACE, x1 - PLACE - l); y = entre(y0 + PLACE, y1 - PLACE - h); }
      const R = [r2(x), r2(y), l, h]; if (R[0] < x0 - 0.01 || R[1] < y0 - 0.01 || R[0] + l > x1 + 0.02 || R[1] + h > y1 + 0.02) continue;
      if (interdits.some((q) => croise(R, q, 0)) || objets.some((o) => croise(R, o.R, PLACE))) continue;
      objets.push({ t, R, rond: !b, cote, salle: salles.indexOf(s) }); n++;
    }
    return n;
  }
  if (!poser(sTab, ['tableau', 1.1, 0.3, 1, 1])) return null;
  // les coffres d'abord, bien répartis, puis les meubles
  let reste = nCoffres; const ordre = melanger(salles.filter((s) => s !== depart)); for (let t = 0; reste && t < 6; t++) for (const s of t ? melanger([...salles]) : ordre) if (reste && poser(s, ['coffre', 0.8, 0.5, 1, 1])) reste--;
  if (reste) return null;
  for (const s of salles) for (const m of SALLES[s.genre][2]) poser(s, m);

  const P = { L, H, salles, portes, murs: murs.filter((m) => m[2] > 0.01 && m[3] > 0.01), objets, sortie, depart: [r2(dx), r2(dy)] };
  P.solides = [...P.murs, ...objets.map((o) => (o.rond ? [r2(o.R[0] + o.R[2] / 2), r2(o.R[1] + o.R[2] / 2), o.R[2] / 2] : o.R))]; preparer(P);
  // la grille des chemins, pour les zombies et les joueurs IA
  const l = P.l = Math.round(L / CELL), n = l * Math.round(H / CELL); P.pas = new Uint8Array(n); P.opaque = new Uint8Array(n);
  const HAUTS = new Set(['cuve', 'etagere', 'casier', 'chaudiere', 'caisse', 'rangee']);
  for (let c = 0; c < n; c++) {
    const x = (c % l + 0.5) * CELL, y = (Math.floor(c / l) + 0.5) * CELL; P.pas[c] = libre(P, x, y, 0.36) ? 1 : 0;
    P.opaque[c] = P.murs.some((m) => x > m[0] - 0.08 && x < m[0] + m[2] + 0.08 && y > m[1] - 0.08 && y < m[1] + m[3] + 0.08) || objets.some((o) => HAUTS.has(o.t) && (o.rond ? Math.hypot(x - o.R[0] - o.R[2] / 2, y - o.R[1] - o.R[2] / 2) < o.R[2] / 2 : x > o.R[0] && x < o.R[0] + o.R[2] && y > o.R[1] && y < o.R[1] + o.R[3])) ? 1 : 0;
  }
  P.vois = Array.from({ length: n }, (_, c) => { if (!P.pas[c]) return []; const x = c % l, v = []; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const d = c + a + b * l; if (x + a < 0 || x + a >= l || d < 0 || d >= n || !P.pas[d]) continue; if (a && b && !(P.pas[c + a] && P.pas[c + b * l])) continue; v.push(d, a && b ? 7 : 5); } return v; });
  // tout doit être relié d'un seul tenant
  const seul = P.pas.indexOf(1), vus = new Set([seul]), pile = [seul]; while (pile.length) { const v = P.vois[pile.pop()]; for (let i = 0; i < v.length; i += 2) if (!vus.has(v[i])) { vus.add(v[i]); pile.push(v[i]); } }
  let total = 0; for (const x of P.pas) total += x; if (vus.size < total * 0.985) return null; for (let c = 0; c < n; c++) if (P.pas[c] && !vus.has(c)) { P.pas[c] = 0; P.vois[c] = []; }
  P.cellules = [...vus];
  // devant quoi se tenir pour fouiller, brancher, sortir
  const devant = (o) => { const [x, y] = [o.R[0] + o.R[2] / 2, o.R[1] + o.R[3] / 2]; let m = -1, dm = 9; for (const c of P.cellules) { const d = Math.hypot((c % l + 0.5) * CELL - x, (Math.floor(c / l) + 0.5) * CELL - y); if (d < dm) { dm = d; m = c; } } return dm < 1.05 ? { x: r2(x), y: r2(y), c: m, cote: o.cote } : null; };
  P.coffres = objets.filter((o) => o.t === 'coffre').map(devant); P.tableau = devant(objets.find((o) => o.t === 'tableau')); if (!P.tableau || P.coffres.some((c) => !c)) return null;
  P.porte = { x: sortie.g ? 0.75 : L - 0.75, y: sortie.y + 1 }; P.porte.c = celluleDe(P, P.porte.x, P.porte.y);
  // la vapeur : dans la chaufferie et les alambics d'abord. On s'y cache.
  P.vapeurs = melanger([...salles]).sort((a, b) => (['chaufferie', 'alambics'].includes(b.genre) ? 1 : 0) - (['chaufferie', 'alambics'].includes(a.genre) ? 1 : 0)).filter((s) => s !== depart && s !== sOut).slice(0, L > 28 ? 4 : 3).map((s) => ({ x: r2(s.x + s.l * entre(0.35, 0.65)), y: r2(s.y + s.h * entre(0.35, 0.65)), r: r2(entre(1.35, 1.7)) }));
  return P;
}
export function creerLieu(L, H, nCoffres, tapis = 0) { for (;;) { const P = essayer(L, H, nCoffres, tapis); if (P) return P; } }
export const salleDe = (P, x, y) => P.salles.findIndex((s) => x >= s.x && x < s.x + s.l && y >= s.y && y < s.y + s.h);
// Un tapis roulant à travers deux portes sur trois. Chacun a son sens : voisins, ils ne vont pas forcément du même côté.
export function poserTapis(P, long) { return melanger([...P.portes]).slice(0, Math.ceil(P.portes.length * 0.66)).map((p) => [...(p.v ? [p.x - long, p.y + 0.12, long * 2, PORTE - 0.24, 0] : [p.x + 0.12, p.y - long, PORTE - 0.24, long * 2, 1]).map(r2), Math.random() < 0.5 ? 1 : -1]); }
// Des places dégagées, loin du départ, des portes, des coffres et les unes des autres.
export function dalles(P, n, ecart, rayon = 0.75) {
  const loin = [P.depart, [P.porte.x, P.porte.y]], pres = [[P.tableau.x, P.tableau.y], ...P.coffres.map((c) => [c.x, c.y]), ...P.portes.map((p) => (p.v ? [p.x, p.y + PORTE / 2] : [p.x + PORTE / 2, p.y]))], r = [];
  for (let k = 0; r.length < n && k < 6000; k++) { if (k % 1000 === 999) ecart *= 0.8; const [x, y] = centre(P, hasard(P.cellules)); if (!libre(P, x, y, k < 4000 ? rayon : 0.45) || loin.some((q) => Math.hypot(q[0] - x, q[1] - y) < 3.2) || pres.some((q) => Math.hypot(q[0] - x, q[1] - y) < 1.6) || r.some((q) => Math.hypot(q.x - x, q.y - y) < ecart)) continue; r.push({ x, y, c: celluleDe(P, x, y) }); }
  return r;
}
export function celluleDe(P, x, y) { // la case praticable la plus proche
  const cx = Math.max(0, Math.min(P.l - 1, Math.floor(x / CELL))), cy = Math.max(0, Math.min(P.pas.length / P.l - 1, Math.floor(y / CELL))), c = cy * P.l + cx; if (P.pas[c]) return c;
  let m = -1, dm = 1e9; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const a = cx + i, b = cy + j; if (a < 0 || a >= P.l || b < 0) continue; const d = b * P.l + a; if (d < P.pas.length && P.pas[d]) { const q = ((a + 0.5) * CELL - x) ** 2 + ((b + 0.5) * CELL - y) ** 2; if (q < dm) { dm = q; m = d; } } }
  return m >= 0 ? m : P.cellules[0];
}
export const centre = (P, c) => [(c % P.l + 0.5) * CELL, (Math.floor(c / P.l) + 0.5) * CELL];
// Rien d'opaque entre deux points ?
export function voit(P, x, y, a, b) { const d = Math.hypot(a - x, b - y), n = Math.ceil(d / 0.25); for (let i = 1; i < n; i++) if (P.opaque[Math.floor((y + (b - y) * i / n) / CELL) * P.l + Math.floor((x + (a - x) * i / n) / CELL)]) return false; return true; }
export function droit(P, x, y, a, b) { const d = Math.hypot(a - x, b - y), n = Math.ceil(d / 0.2); for (let i = 1; i <= n; i++) if (!P.pas[Math.floor((y + (b - y) * i / n) / CELL) * P.l + Math.floor((x + (a - x) * i / n) / CELL)]) return false; return true; }
// Distance de chaque case à un but, ou au plus proche de plusieurs (5 par case). `cout` renchérit les cases dangereuses.
export function champ(P, but, cout, max = 1e9) {
  const D = new Int32Array(P.pas.length).fill(1e9), seaux = [Array.isArray(but) ? but : [but]]; for (const b of seaux[0]) D[b] = 0;
  for (let k = 0; k < seaux.length && k <= max; k++) { const s = seaux[k]; if (!s) continue; for (const c of s) { if (D[c] !== k) continue; const v = P.vois[c]; for (let i = 0; i < v.length; i += 2) { const d = k + v[i + 1] + (cout ? cout[v[i]] : 0); if (d < D[v[i]]) { D[v[i]] = d; (seaux[d] ||= []).push(v[i]); } } } }
  return D;
}
