// Criaturas, les mesures : « aucun bruit ne vaut mieux qu'un autre » et « un vieux monstre n'écrase pas un nouveau » se vérifient ici, pas à l'œil.
// node outils/criaturas-mesures.js [parties] [1 2 3 4 : les tableaux voulus] ou node outils/criaturas-mesures.js familles
import { Monde, assauts, manches, refaire } from '../lib/criaturas-monde.js';

const V = globalThis.CriaturasVoix, G = globalThis.CriaturasGenes, N = +process.argv[2] || 400, voulus = process.argv.slice(3), veut = (k) => !voulus.length || voulus.includes(String(k)), moy = (l) => l.reduce((a, b) => a + b, 0) / (l.length || 1), pc = (x) => (x * 100).toFixed(1) + ' %', f1 = (x) => (x >= 0 ? '+' : '') + x.toFixed(1);
const de = G.De(+process.env.GRAINE || 20261231);
// Celui dont le monstre mène connaît son cri par cœur : sa maladresse est un peu plus petite. Chacun mène autant de fois, donc cela ne favorise personne.
const CHEZ_SOI = 0.88;
// Personne ne fait deux fois pareil : un fou rire, une bonne inspiration. La maladresse d'un essai varie autour de celle du joueur.
const essai = (f) => f * Math.exp((de() + de() + de() - 1.5) * 0.8);
function monstre(bruit) { const cri = G.inventer(de, bruit); return { cri, genes: G.naitre(cri) }; }
function partie(joueurs, duree, suivre) {
  const m = new Monde({ joueurs, duree, alea: de }); while (m.encore()) {
    const a = m.ouvrir(); for (const id of m.melanger(m.j.map((x) => x.id))) { const x = m.de_(id); if (x.strategie) m.choisir(id, x.strategie(m, m.libres(id))); if (a.proies[id] === undefined) m.auto(id); }
    for (const x of m.j) m.noter(x.id, refaire(a.modele, essai(x.maladresse * (a.meneurs.includes(x.id) ? CHEZ_SOI : 1)), de)); const l = m.juger(); if (suivre) suivre(m, a, l);
  } return m;
}
if (process.argv[2] === 'familles') {
  const n = {}, t = 6000; for (let i = 0; i < t; i++) { const k = G.naitre(G.inventer(de)).famille; n[k] = (n[k] || 0) + 1; } console.log('Familles données par des bruits de salon :'); for (const k of G.CLES) console.log(k.padEnd(10), pc((n[k] || 0) / t)); process.exit();
}
// 1. À adresse égale : la part des victoires par bruit, ce que rapporte un assaut quand on le mène, et par façon de crier.
if (veut(1)) {
  const parBruit = {}, parForme = {}, mene = [], ecarts = [], bouchees = []; let doubles = 0, total = 0;
  for (let p = 0; p < N; p++) {
    const j = Array.from({ length: 4 }, (_, i) => { const noms = Object.keys(G.BRUITS), bruit = noms[Math.floor(de() * noms.length)]; return { id: i + 1, bruit, monstre: monstre(bruit), maladresse: 1 }; });
    const m = partie(j, 'normale', (m, a, l) => { if (!a.finale) mene.push(m.de_(a.meneurs[0]).masse - a.avant[a.meneurs[0]]); for (const c of l) { total++; if (c.mutuel) doubles++; ecarts.push(c.ecart); bouchees.push(c.kilos); (parForme[a.finale ? 'finale' : a.forme] ||= []).push(c.kilos); } }), c = m.classement();
    for (const x of m.j) { const b = (parBruit[x.bruit] ||= { fin: [], rang: [] }); b.fin.push(x.masse); b.rang.push(c[0] === x ? 1 : 0); }
  }
  console.log(`\nÀ quatre, adresse égale, ${N} parties. Attendu : 25 % de victoires et 100 kg pour chaque bruit.`);
  for (const k in parBruit) { const x = parBruit[k], n = x.rang.length, e = Math.sqrt(0.1875 / n); console.log(k.padEnd(9), 'victoires', pc(moy(x.rang)).padStart(7), `(± ${pc(2 * e)})`, ' poids final', moy(x.fin).toFixed(1).padStart(6)); }
  console.log('Mener un assaut rapporte en moyenne', f1(moy(mene)), 'kg : chacun mène autant de fois. Écart moyen entre deux cris :', moy(ecarts).toFixed(0), 'points. Bouchée moyenne :', moy(bouchees).toFixed(1), 'kg.', pc(doubles / total), 'des combats sont voulus des deux côtés.');
  console.log('Bouchée moyenne par façon de crier :', Object.entries(parForme).map(([k, l]) => `${k} ${moy(l).toFixed(1)}`).join(', '));
}
// 2. Un monstre qui a déjà vécu dix soirées contre trois nouveaux.
if (veut(2)) { let vieux = 0; const kilos = []; for (let p = 0; p < N; p++) { const j = Array.from({ length: 4 }, (_, i) => ({ id: i + 1, monstre: monstre(), maladresse: 1 })); let c = j[0].monstre.cri; for (let k = 0; k < 10; k++) c = V.greffer(c, G.inventer(de), 0.3); j[0].monstre.cri = c; const m = partie(j); if (m.classement()[0].id === 1) vieux++; kilos.push(m.de_(1).masse); }
  console.log(`\nUn monstre de dix soirées contre trois nouveaux : il gagne ${pc(vieux / N)} des parties (attendu 25 %), poids final ${moy(kilos).toFixed(1)} kg.`); }
// 3. Table par table : la longueur, celui qui imite bien, l'écart entre le premier et le dernier, et les fins de partie.
if (veut(3)) {
  console.log('\nTable  assauts  manches | joueur doué (maladresse 0,85 contre 1,1) | premier  dernier | en tête avant le dernier assaut et gagnant | changements de tête | combats | vagues'); for (const n of [2, 3, 4, 5, 6, 8, 10]) {
    let doue = 0, un = 0, der = 0, garde = 0, tetes = 0, comb = 0, vag = 0, nb = 0; const K = Math.max(60, Math.round(N * 1.6 / n)); for (let p = 0; p < K; p++) { let tete = null, avant = null; const m = partie(Array.from({ length: n }, (_, i) => ({ id: i + 1, monstre: monstre(), maladresse: i ? 1.1 : 0.85 })), 'normale', (m, a, l) => { const t = m.classement()[0].id; if (tete !== null && t !== tete) tetes++; tete = t; if (m.rang === m.total - 2) avant = t; comb += l.length; vag += a.vagues; nb++; }), c = m.classement(); if (c[0].id === 1) doue++; un += c[0].masse; der += c[n - 1].masse; if (c[0].id === avant) garde++; }
    console.log(String(n).padStart(4), String(assauts(n)).padStart(8), String(manches(n)).padStart(8), ' ', pc(doue / K).padStart(10), `(hasard ${pc(1 / n)})`.padEnd(20), (un / K).toFixed(0).padStart(12), (der / K).toFixed(0).padStart(8), pc(garde / K).padStart(22), (tetes / K).toFixed(1).padStart(24), (comb / nb).toFixed(1).padStart(16), (vag / nb).toFixed(1).padStart(8)); }
}
// 4. Les stratégies : toujours le plus gros, le plus petit, le meilleur imitateur, le moins bon.
if (veut(4)) {
  console.log('\nUne seule façon de choisir sa proie, contre trois autres ordinaires, adresse égale (attendu 25 %) :'); const tri = (f) => (m, l) => [...l].sort((a, b) => f(m.de_(b)) - f(m.de_(a)))[0], forme = (x) => moy(x.notes);
  const S = { 'toujours le plus gros': tri((x) => x.masse), 'toujours le plus petit': tri((x) => -x.masse), 'toujours le meilleur': tri(forme), 'toujours le moins bon': tri((x) => -forme(x)) }; for (const [titre, mal] of [['adresses égales', () => 1], ['adresses mêlées (0,7 à 1,4)', () => 0.7 + 0.7 * de()]]) { console.log(titre + ' :'); for (const k in S) { let g = 0; const p = []; for (let i = 0; i < N; i++) { const m = partie([1, 2, 3, 4].map((id) => ({ id, monstre: monstre(), maladresse: id === 1 ? 1 : mal(), strategie: id === 1 ? S[k] : null }))); if (m.classement()[0].id === 1) g++; p.push(m.de_(1).masse); } console.log(' ', k.padEnd(26), pc(g / N), ' poids final', moy(p).toFixed(1)); } }
}
