// Les mini-jeux d'attention, joués des milliers de fois sur les vrais tirages (public/attention.js) par des mains simulées de caractères différents.
// On vérifie que l'attention paie : foncer sans regarder doit rapporter moins que regarder, et ne rien oser doit rapporter peu.
// node outils/attention-mesures.js [essais]
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { DEFIS } from '../lib/defis.js';
const c = vm.createContext({}); vm.runInContext(readFileSync(new URL('../public/attention.js', import.meta.url), 'utf8'), c);
const A = vm.runInContext('Attention', c), K = +process.argv[2] || 3000, hasard = Math.random, bruit = (e) => (hasard() + hasard() + hasard() - 1.5) * e, moy = (t) => t.reduce((a, b) => a + b, 0) / t.length;

// Réaction (s), touches par seconde, adresse au doigt (px d'écart type), part des pièges vus. `aveugle` : tape sans regarder.
export const MAINS = {
  attentif: { reaction: 0.42, rythme: 5.5, tremble: 11, vigilance: 0.96, patience: 0.3 },
  moyen: { reaction: 0.5, rythme: 5.5, tremble: 14, vigilance: 0.88, patience: 0.42 },
  pressé: { reaction: 0.36, rythme: 7.5, tremble: 19, vigilance: 0.68, patience: 0.75 },
  aveugle: { reaction: 0.3, rythme: 8, tremble: 14, vigilance: 0, patience: 9, aveugle: true },
};
const gauss = (e) => bruit(2 * e);
// p : le palier de la manche, 0 à 2.
function cible(m, p = 0, T = 12) {
  const S = A.sauts(hasard() * 1e9, p); let t = 0, n = 0, f = 0, i = 0, ms = 0;
  while (t < T) {
    const p = S[i % S.length]; if (p.piege) { if (hasard() > m.vigilance) { f += 2; t += m.reaction + 0.1; } else t += p.piege; i++; continue; }
    let k = p.n, vu = t + (i ? m.reaction * (m.aveugle ? 1.6 : 1) + 0.12 : 0.35);
    if (i) for (let x = t + 1 / m.rythme; x < (m.aveugle ? vu : t + m.reaction * 0.55 * (1 - m.vigilance)) && x < T; x += 1 / m.rythme) if (x - t > 0.2) f++; // le doigt continue sur sa lancée
    t = vu; const debut = t;
    while (k > 0 && t < T && t - debut < 2.2) { const e = Math.hypot(gauss(m.tremble), gauss(m.tremble)); if (e < p.taille / 2) { n++; k--; ms = t * 1000; } else f++; t += 1 / m.rythme; }
    i++;
  }
  return { n, f, ms };
}
function yeux(m, p = 0, T = 13) {
  const r = { n: 0, c: 0, mort: false, ms: 0 }; let libre = 0;
  for (const x of A.regards(hasard() * 1e9, T, p)) {
    const t = Math.max(x.t, libre) + m.reaction + 0.1 + Math.abs(bruit(0.2)); if (t > x.t + x.vie) continue;
    const q = A.visage(x, t); if (q === 'tourne') continue;
    if (q !== 'oeil' && hasard() < m.vigilance) { libre = Math.max(libre, x.t + 0.12); continue; }
    libre = t - 0.12; if (hasard() < 0.06) continue; // le doigt tombe à côté
    if (q === 'oeil') { r.n++; r.ms += ((t - x.t) * 1000 - r.ms) / r.n; } else if (q === 'flamme') r.c++; else { r.mort = true; break; }
  }
  return r;
}
function sommeil(m, p0 = 0, T = 26, retard = 0, grace = A.GRACE) {
  const P = A.sommeil(hasard() * 1e9, T, p0); let d = 0, f = 0, tenu = 0, court = false, puni = null, stop = 0, part = 0.3, vu = null; const dt = 1 / 60;
  for (let s = 0; s < T; s += dt) {
    const p = A.etatA(P, s);
    if (p !== vu) { vu = p; if (p.etat === 'fremit') stop = p.de + retard + m.patience + Math.abs(bruit(0.12)); if (p.etat === 'ouvre') stop = Math.min(stop, p.de + retard + 0.32); if (p.etat === 'dort') { stop = 1e9; if (!court) part = p.de + retard + 0.3 + Math.abs(bruit(0.15)); } }
    if (court && s >= stop) { court = false; tenu = 0; }
    if (!court && p.etat === 'dort' && s >= part) { court = true; tenu = 0; }
    if (p.etat === 'ouvre' && court && puni !== p && s - p.de > grace) { puni = p; f++; d = Math.max(0, d - A.FAUTE); court = false; tenu = 0; }
    if (court) { tenu += dt; d += A.vitesse(tenu) * dt; if (d >= A.METRES) return { m: 100, ms: s * 1000, f }; }
  }
  return { m: d, ms: T * 1000, f };
}
function ordres(m, p = 0) {
  let n = 0, f = 0, ms = 0;
  for (const o of A.ordres(hasard() * 1e9, p)) {
    const piege = o.quoi === 'muet' || o.quoi === 'rien', vu = hasard() < m.vigilance, t = m.reaction * 1.9 + (vu ? 0.25 : 0) + Math.abs(bruit(0.5)); if (t > o.duree) continue;
    let choix; if (m.aveugle) choix = Math.floor(hasard() * 4); else if (piege) { if (vu) continue; choix = o.couleur; } else choix = o.quoi === 'sauf' ? (vu ? (o.couleur + 1) % 4 : o.couleur) : vu ? o.couleur : hasard() < 0.6 ? o.couleur : o.encre;
    if (A.juste(o, choix)) { n++; ms += t * 1000; } else f++;
  }
  return { n, f, ms: n ? ms / n : 0 };
}
// Les mêmes mains en mode social : 0,15 s de retard de la télé, et le temps que le pouce trouve sa touche sans regarder.
const RETARD = 0.15, TROUVE = 0.18;
function cibleTele(m, p = 0, T = 12) {
  const Z = A.allumages(hasard() * 1e9, T, p); let n = 0, f = 0, ms = 0, doigt = -1, arrive = 0, k = 0, vu = true;
  for (let s = 0.3; s < T; s += 1 / m.rythme) {
    while (k < Z.length && s >= Z[k].t) { arrive = Z[k].t + RETARD + m.reaction * (1.7 - 0.7 * m.vigilance) + TROUVE + Math.abs(bruit(0.15)); vu = hasard() < m.vigilance; k++; }
    if (k && Z[k - 1].piege && vu && s >= arrive - TROUVE && !m.aveugle) { doigt = -1; continue; }
    if (k && s >= arrive) doigt = hasard() < 0.03 ? Math.floor(hasard() * A.ZONES) : Z[k - 1].z;
    if (m.aveugle) doigt = Math.floor(hasard() * A.ZONES);
    const v = doigt < 0 ? null : A.toucheZone(Z, doigt, s); if (v === 'bon') { n++; ms = s * 1000; } else if (v) f += v === 'crane' ? 2 : 1;
  }
  return { n, f, ms };
}
function yeuxTele(m, p = 0, T = 13) {
  const r = { n: 0, c: 0, mort: false, ms: 0 }, G = A.guet(hasard() * 1e9, T, p), pris = {}; let libre = 0;
  if (m.aveugle) { for (let s = 0; s < T && !r.mort; s += 1 / m.rythme) { const i = A.ouvertDans(G, Math.floor(hasard() * A.ZONES), s); if (i < 0 || pris[i]) continue; const q = A.visage(G[i], s); if (q === 'tourne') continue; pris[i] = 1; if (q === 'oeil') r.n++; else if (q === 'flamme') r.c++; else r.mort = true; } return r; }
  for (const x of G) {
    const t = Math.max(x.t + RETARD, libre) + m.reaction + TROUVE + Math.abs(bruit(0.3)); if (t > x.t + x.vie + 0.2) continue;
    const q = A.visage(x, t); if (q === 'tourne') continue;
    if (q !== 'oeil' && hasard() < m.vigilance) { libre = Math.max(libre, x.t + 0.2); continue; }
    libre = t - 0.1; if (hasard() < 0.08) continue; // la touche d'à côté
    if (q === 'oeil') { r.n++; r.ms += ((t - x.t) * 1000 - r.ms) / r.n; } else if (q === 'flamme') r.c++; else { r.mort = true; break; }
  }
  return r;
}
const decaler = (m) => ({ ...m, reaction: m.reaction + RETARD, patience: m.patience });
const sommeilTele = (m, p = 0) => sommeil(m, p, 26, RETARD, A.GRACE_SOMMEIL_TELE), ordresTele = (m, p = 0) => ordres(decaler(m), p);
export const JOUER_TELE = { cible: cibleTele, yeux: yeuxTele, sommeil: sommeilTele, ordres: ordresTele };
export const JOUER = { cible, yeux, sommeil, ordres };
export { sommeil, A };
if (process.argv[1] && process.argv[1].endsWith('attention-mesures.js')) {
  const T = {};
  for (const fam in JOUER) {
    const D = DEFIS[fam], L = (T[D.nom] = {}), noms = Object.keys(MAINS), points = Object.fromEntries(noms.map((q) => [q, []])); let egal = 0; const prem = Object.fromEntries(noms.map((q) => [q, 0]));
    for (let k = 0; k < K; k++) { const n = noms.map((q) => D.perf(D.lire(JOUER[fam](MAINS[q])))); n.forEach((x, i) => points[noms[i]].push(x)); const max = Math.max(...n); prem[noms[n.indexOf(max)]]++; const m = Array.from({ length: 4 }, () => D.perf(D.lire(JOUER[fam](MAINS.moyen)))); if (new Set(m.map((x) => x.toFixed(6))).size < 4) egal++; }
    for (const q of noms) L[q] = `${moy(points[q]).toFixed(0)} (1er ${Math.round(prem[q] / K * 100)} %)`; L['égalité à 4 moyens'] = Math.round(egal / K * 100) + ' %';
  }
  console.table(T);
  const S = {}; for (const fam in JOUER_TELE) { const D = DEFIS[fam], L = (S[D.nom + ', social'] = {}); for (const q in MAINS) { const l = Array.from({ length: K }, () => JOUER_TELE[fam](MAINS[q])); L[q] = `${moy(l.map((x) => D.perf(D.lire(x)))).toFixed(0)}` + (fam === 'yeux' ? ` (coups ${moy(l.map((x) => Math.max(0, x.n - 2 * x.c))).toFixed(1)}, morts ${(moy(l.map((x) => +x.mort)) * 100).toFixed(0)} %)` : ''); } }
  console.table(S);
  // La difficulté qui monte : ce que chaque main garde de ses points aux paliers 1 et 2, et si l'attention paie toujours.
  const M = {}; for (const [ou, J] of [['', JOUER], [', social', JOUER_TELE]]) for (const fam in J) { const D = DEFIS[fam], L = (M[D.nom + ou] = {}), note = (q, p) => moy(Array.from({ length: K }, () => D.perf(D.lire(J[fam](MAINS[q], p))))); for (const q in MAINS) { const n = [0, 1, 2].map((p) => note(q, p)); L[q] = n.map((x) => x.toFixed(0)).join(' > ') + ` (${Math.round(n[2] / n[0] * 100)} %)`; } }
  console.table(M);
  // La Bête attaque : la même table revient, donc la vie de la Bête suit ce que chacun fait d'habitude.
  const B = {}; for (const N of [2, 4, 8]) for (const q of ['attentif', 'moyen', 'pressé']) {
    const s = { joueurs: Array.from({ length: N }, (_, i) => ({ id: i, profil: { records: {}, traits: {} } })) }; let ok = 0, gain = 0, morts = 0;
    for (let k = 0; k < K; k++) { const d = DEFIS.boss.creer(s); for (const j of s.joueurs) DEFIS.boss.geste(s, d, j.id, yeux(MAINS[q])); const r = DEFIS.boss.juger(s, d); if (k < 30) continue; ok += d.public.pv <= 0; morts += d.public.morts.length / N; gain += moy(Object.values(r.lignes).map((l) => l.gain)); }
    B[`${N} joueurs, ${q}`] = { victoires: (ok / (K - 30)).toFixed(2), 'tués par joueur': (morts / (K - 30)).toFixed(2), 'cases par joueur': (gain / (K - 30)).toFixed(2) };
  }
  console.table(B);
}
