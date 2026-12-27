// Criaturas, les mesures : « aucun bruit ne vaut mieux qu'un autre » et « un vieux monstre n'écrase pas un nouveau » se vérifient ici, pas à l'œil.
// node outils/criaturas-mesures.js [parties] ou node outils/criaturas-mesures.js familles
import { Monde, MIETTES, DEPART, attaques, moities, refaire, registre } from '../lib/criaturas-monde.js';

const V = globalThis.CriaturasVoix, G = globalThis.CriaturasGenes, N = +process.argv[2] || 400, moy = (l) => l.reduce((a, b) => a + b, 0) / (l.length || 1), pc = (x) => (x * 100).toFixed(1) + ' %', f1 = (x) => (x >= 0 ? '+' : '') + x.toFixed(1);
const de = G.De(20261227);
// Celui qui attaque connaît son cri par cœur : sa maladresse est un peu plus petite. Tout le monde attaque autant de fois, donc cela ne favorise personne.
const CHEZ_SOI = 0.88;
// Personne ne fait deux fois pareil : un fou rire, une bonne inspiration. La maladresse d'un essai varie autour de celle du joueur.
const essai = (f) => f * Math.exp((de() + de() + de() - 1.5) * 0.8);
function monstre(bruit) { const cri = G.inventer(de, bruit); return { cri, genes: G.naitre(cri) }; }
function partie(joueurs, duree) {
  const m = new Monde({ joueurs, duree, alea: de }); do {
    m.ouvrir(); for (const id of m.melanger(m.qui)) { const x = m.de_(id); if (x.strategie) x.strategie(m, id); else m.auto(id, x.audace ?? 0.5); }
    for (const d of m.fermer()) { for (const id of [d.a, d.b]) m.noter(d, id, refaire(d.modele, essai(m.de_(id).maladresse * (id === d.a ? CHEZ_SOI : 1)), de)); const votes = {}; for (const x of m.j) if (x.id !== d.a && x.id !== d.b) { const vrai = d.notes[d.a].note - d.notes[d.b].note, juste = 1 / (1 + Math.exp(-vrai / 16)); votes[x.id] = de() < juste ? d.a : d.b; } m.juger(d, votes); m.suivi?.push(d); }
  } while (m.suivante()); return m;
}
if (process.argv[2] === 'familles') {
  const n = {}, t = 6000; for (let i = 0; i < t; i++) { const k = G.naitre(G.inventer(de)).famille; n[k] = (n[k] || 0) + 1; } console.log('Familles données par des bruits de salon :'); for (const k of G.CLES) console.log(k.padEnd(10), pc((n[k] || 0) / t)); process.exit();
}
// 1. À adresse égale : la part des victoires par bruit et par famille.
const parBruit = {}, parForme = {}, attaque = [], ecarts = [];
for (let p = 0; p < N; p++) {
  const j = Array.from({ length: 4 }, (_, i) => { const noms = Object.keys(G.BRUITS), bruit = noms[Math.floor(de() * noms.length)]; return { id: i + 1, bruit, monstre: monstre(bruit), maladresse: 1 }; }), m = new Monde({ joueurs: j, alea: de });
  do { m.ouvrir(); for (const id of m.qui) m.auto(id, de()); for (const d of m.fermer()) { for (const id of [d.a, d.b]) m.noter(d, id, refaire(d.modele, essai(id === d.a ? CHEZ_SOI : 1), de)); const avant = m.de_(d.a).masse; m.juger(d); const g = m.de_(d.a).masse - avant; attaque.push(g); (parForme[d.forme] ||= []).push(g); const b = m.de_(d.a).bruit; (parBruit[b] ||= { duel: [], fin: [], rang: [] }).duel.push(g); if (d.issue.gagnant) ecarts.push(d.issue.ecart); } } while (m.suivante());
  const c = m.classement(); for (const x of m.j) { parBruit[x.bruit].fin.push(x.masse); parBruit[x.bruit].rang.push(c[0] === x ? 1 : 0); }
}
console.log(`\nÀ quatre, adresse égale, ${N} parties. Attendu : 25 % de victoires et 100 kg pour chaque bruit.`);
for (const k in parBruit) { const x = parBruit[k], n = x.rang.length, e = Math.sqrt(0.1875 / n); console.log(k.padEnd(9), 'victoires', pc(moy(x.rang)).padStart(7), `(± ${pc(2 * e)})`, ' poids final', moy(x.fin).toFixed(1).padStart(6), ' attaque', f1(moy(x.duel)), 'kg'); }
console.log('Attaquer rapporte en moyenne', f1(moy(attaque)), 'kg : chacun attaque autant de fois. Écart moyen entre deux cris :', moy(ecarts).toFixed(0), 'points.');
console.log('Par façon de crier (gain moyen de celui qui attaque, et ampleur) :'); for (const k in parForme) console.log(' ', k.padEnd(9), f1(moy(parForme[k])), 'kg, ±', Math.sqrt(moy(parForme[k].map((x) => x * x))).toFixed(1));
// 2. Un monstre qui a déjà vécu dix soirées contre trois nouveaux.
let vieux = 0; const kilos = []; for (let p = 0; p < N; p++) { const j = Array.from({ length: 4 }, (_, i) => ({ id: i + 1, monstre: monstre(), maladresse: 1 })); let c = j[0].monstre.cri; for (let k = 0; k < 10; k++) c = V.greffer(c, G.inventer(de), 0.3); j[0].monstre.cri = c; const m = partie(j); if (m.classement()[0].id === 1) vieux++; kilos.push(m.de_(1).masse); }
console.log(`\nUn monstre de dix soirées contre trois nouveaux : il gagne ${pc(vieux / N)} des parties (attendu 25 %), poids final ${moy(kilos).toFixed(1)} kg.`);
// 3. Table par table : durée, celui qui imite bien, écart entre le premier et le dernier.
console.log('\nTable  attaques  manches  duels  | un joueur doué (maladresse 0,85 contre 1,1)  | écart premier-dernier  durée');
for (const n of [2, 3, 4, 5, 6, 8, 10]) { let doue = 0, ecart = 0, tete = 0, duels = 0, K = Math.max(60, Math.round(N / 2)); for (let p = 0; p < K; p++) { const m = partie(Array.from({ length: n }, (_, i) => ({ id: i + 1, monstre: monstre(), maladresse: i ? 1.1 : 0.85 }))), c = m.classement(); if (c[0].id === 1) doue++; ecart += c[0].masse - c[n - 1].masse; duels = m.j.reduce((s, x) => s + x.attaques, 0); } console.log(String(n).padStart(4), String(attaques(n)).padStart(8), String(attaques(n) * moities(n)).padStart(8), String(duels).padStart(7), '   ', pc(doue / K).padStart(8), `(hasard ${pc(1 / n)})`.padEnd(20), '                 ', (ecart / K).toFixed(0).padStart(5), 'kg   ', `environ ${Math.round((duels * 18 + n * 12 + attaques(n) * moities(n) * 28 + 45) / 60)} min`); }
// 4. Les stratégies : toujours prudent, toujours fou, toujours le plus gros, toujours le plus petit.
console.log('\nUne seule façon de jouer contre trois autres ordinaires, adresse égale (attendu 25 %) :');
const S = { 'toujours tel quel': (m, id) => m.choisir(id, m.libres(id)[0], 'normal') || m.auto(id), 'toujours la mise double': (m, id) => m.choisir(id, m.libres(id)[0], m.cartes[id].at(-1)) || m.auto(id), 'toujours le plus gros': (m, id) => m.choisir(id, m.libres(id).sort((a, b) => m.de_(b).masse - m.de_(a).masse)[0], 'normal') || m.auto(id), 'toujours le plus petit': (m, id) => m.choisir(id, m.libres(id).sort((a, b) => m.de_(a).masse - m.de_(b).masse)[0], 'normal') || m.auto(id) };
for (const k in S) { let g = 0; const p = []; for (let i = 0; i < N; i++) { const m = partie([1, 2, 3, 4].map((id) => ({ id, monstre: monstre(), maladresse: 1, strategie: id === 1 ? S[k] : null }))); if (m.classement()[0].id === 1) g++; p.push(m.de_(1).masse); } console.log(' ', k.padEnd(26), pc(g / N), ' poids final', moy(p).toFixed(1)); }
// 5. Les miettes : ce que rapporte un vote au hasard, et une bonne oreille.
{ const h = [], b = []; for (let i = 0; i < N; i++) { const m = partie([1, 2, 3, 4, 5].map((id) => ({ id, monstre: monstre(), maladresse: 1 }))); for (const x of m.j) h.push(x.miettes); } console.log(`\nMiettes ramassées par partie à cinq : ${moy(h).toFixed(1)} kg sur ${DEPART} (au plus ${MIETTES.maxi} kg par duel). Le poids total de l'arène ne change jamais.`); }
