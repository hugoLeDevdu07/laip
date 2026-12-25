// Ce que la Bête donne et prend selon le classement : séismes, événements et règles, avec le vrai code du salon, sans mini-jeu réel.
// node outils/ecart-mesures.js [parties] [joueurs] [dossier de LAIP à mesurer]
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
const [N = 3000, J = 4, dossier = '.'] = process.argv.slice(2), lib = (f) => import(pathToFileURL(resolve(dossier, 'lib', f)));
const { Salon } = await lib('salon.js'), { beteVierge } = await lib('bete.js'), { profilVierge } = await lib('memoire.js'), { cases, DES } = await lib('equilibre.js');
const H = (t) => t[Math.floor(Math.random() * t.length)], moy = (t) => t.reduce((a, b) => a + b, 0) / (t.length || 1), rien = () => {};
const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(6.2832 * Math.random());
// forces : l'avantage de chacun aux mini-jeux (l'écart-type d'un mini-jeu vaut 1). triche : ce joueur finit dernier exprès jusqu'à la mi-parcours.
function partie(forces, { bete = true, triche = -1, but = 40 } = {}) {
  const j = (i) => ({ id: i + 1, pseudo: 'J' + i, emoji: 'x', couleur: '#fff', memoire: profilVierge(), majeur: true, boit: false, limite: 0 });
  const pf = { bete: beteVierge(), diffuser: rien, evenement: rien, fermerSalon: rien, ia: { preparer: rien, inventer: rien, bilan: rien }, db: { reglage: () => null, memoriser: rien, enregistrerPartie: () => 1 } };
  const s = new Salon('x', pf, j(0)); for (let i = 1; i < forces.length; i++) s.entrer(j(i));
  Object.assign(s, { minuter: rien, change: rien, plusTard: rien, nbCases: but, plateau: Array(but).fill('culture'), phase: 'tour' });
  const P = s.joueurs, n = P.length, depart = Math.floor(Math.random() * n), part = Array.from({ length: n }, () => []), sens = {}; let m = 0;
  const releve = (quoi, f) => { // ce que la Bête change à chaque place, selon le classement juste avant
    const avant = P.map((x) => x.pos), trou = (t) => Math.max(...t) - Math.min(...t); f(); const d = trou(P.map((x) => x.pos)) - trou(avant), q = sens[quoi === 'regle' ? quoi : s.evt.type] ||= [0, 0, 0]; if (d || quoi !== 'regle') { q[0]++; q[1] += d > 0; q[2] += d; } const ordre = P.map((_, i) => i).sort((a, b) => avant[b] - avant[a] || Math.random() - 0.5); ordre.forEach((i, r) => part[r].push(P[i].pos - avant[i]));
  };
  while (!s.arrivees && m < 200) {
    m++; s.manche = m; const a = P[(depart + m) % n], menteur = triche >= 0 && Math.max(...P.map((x) => x.pos)) < but / 2 ? P[triche] : null;
    const tete = Math.max(...P.map((x) => x.pos)), de = a === menteur ? 'normal' : a.pos <= tete - 6 ? 'fou' : a.pos === tete ? 'sage' : 'normal', v = H(DES[de]); s.bouger(a, v);
    if (bete) releve('regle', () => { s.declencher(v % 2 ? 'de_impair' : 'de_pair', a); if (v === Math.max(...DES[de])) s.declencher('de_max', a); if (de === 'fou') s.declencher('de_fou', a); });
    if (s.arrivees) break;
    const notes = P.map((x, i) => (x === menteur ? -99 : forces[i] + gauss())), ordre = P.map((_, i) => i).sort((x, y) => notes[y] - notes[x]); ordre.forEach((i, r) => s.bouger(P[i], cases(r + 1, n)));
    if (bete) releve('regle', () => { ordre.forEach((i, r) => s.declencher(r < n / 2 ? 'gagne' : 'perd', P[i])); s.declencher('premier_defi', P[ordre[0]]); s.declencher('dernier_defi', P[ordre[n - 1]]); });
    for (const x of P) while (x.cartes.length) { s.phase = 'tour'; const c = x.cartes[0], t = H(P.filter((y) => y !== x && y.pos === Math.max(...P.filter((z) => z !== x).map((z) => z.pos)))); s.jouerCarte(x.id, 0, t.id); if (x.cartes[0] === c) x.cartes.shift(); if (x.pipe) { x.pipe = false; s.bouger(x, 2); } if (x.double) { x.double = false; s.bouger(x, 2); } }
    if (s.arrivees || !bete) continue;
    if (m % 3 === 2) releve('caprice', () => s.caprice()); if (m % 3 === 0) { s.muter(); s.mutation.votes = Object.fromEntries(P.map((x) => [x.id, H([0, 1])])); s.adopter(); }
  }
  const h = Math.max(...P.map((x) => x.pos)), premiers = P.filter((x) => x.pos === h).sort((x, y) => (x.arrivee || 99) - (y.arrivee || 99)), pos = P.map((x) => x.pos).sort((x, y) => y - x);
  return { gagnant: P.indexOf(premiers[0]), tours: m, ecart: pos[0] - pos[n - 1], serre: pos[0] - pos[1], part, sens };
}
const pc = (x) => (x * 100).toFixed(1) + ' %';
function serie(titre, forces, o) {
  const R = Array.from({ length: +N }, () => partie(forces, o)), n = forces.length;
  console.log(`${titre} : victoires ${forces.map((_, i) => pc(R.filter((r) => r.gagnant === i).length / N)).join(', ')} | ${moy(R.map((r) => r.tours)).toFixed(1)} tours, écart premier-dernier ${moy(R.map((r) => r.ecart)).toFixed(1)}, premier-deuxième ${moy(R.map((r) => r.serre)).toFixed(1)}`);
  if (o?.bete !== false) console.log('   cases données par la Bête, par partie, du premier au dernier : ' + Array.from({ length: n }, (_, k) => (R.reduce((t, r) => t + r.part[k].reduce((a, b) => a + b, 0), 0) / N).toFixed(2)).join(', '));
  if (o?.bete !== false) console.log('   par intervention (nombre par partie, part qui creuse l’écart, effet moyen sur l’écart) : ' + [...new Set(R.flatMap((r) => Object.keys(r.sens)))].map((k) => { const t = R.map((r) => r.sens[k]).filter(Boolean), c = (i) => t.reduce((a, x) => a + x[i], 0); return `${k} ${(c(0) / N).toFixed(2)}, ${pc(c(1) / c(0))}, ${(c(2) / c(0)).toFixed(2)}`; }).join(' ; '));
  return R;
}
const zeros = Array(+J).fill(0), pente = zeros.map((_, i) => 0.6 - 1.2 * i / (J - 1));
serie('Forces égales', zeros); serie('Forces de +0,6 à −0,6', pente); serie('Forces de +0,6 à −0,6, sans la Bête', pente, { bete: false }); serie('Forces égales, le premier perd exprès jusqu’à la mi-parcours', zeros, { triche: 0 });
