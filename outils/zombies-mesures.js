// Les mesures derrière les réglages d'Évasion. À relancer après tout changement de vitesse, d'objet, de mode ou de points.
// Les fuyards simulés jouent comme de vrais humains (GAUCHE dans zombies-modes.js) ; ADRESSE=0 donne des joueurs IA parfaits.
//   node outils/zombies-mesures.js objets       ce que vaut un exemplaire de chaque objet (joueurs IA)
//   node outils/zombies-mesures.js equilibre    par mode, fuyards et zombies humains : part de fuyards dehors et points par camp
//   node outils/zombies-mesures.js modes        la pression qui atteint la cible de chaque mode, par nombre de fuyards (« juste »)
//   node outils/zombies-mesures.js humains      ce qu'il faut y ajouter par nombre de zombies humains (« humain »)
//   node outils/zombies-mesures.js ecarts       ce que chaque nouveauté des lieux y ajoute (ECARTS)
// Ensuite : nombre de manches, puis part et parts pour répartir le travail (… modes 240 0 4). MODE=feroce ne mesure que lui.
// EFFETS=orage ou EFFETS=orage+dame place « objets » et « equilibre » dans un lieu ou une Nuit folle.
import { Monde, OBJETS } from '../lib/zombies-monde.js';
import { GAUCHE, manche, MODES, placesDe } from '../lib/zombies-modes.js';
import { NIVEAUX } from '../lib/zombies-niveaux.js';
const [quoi = 'equilibre', essais = 200, part = 0, parts = 1] = process.argv.slice(2).map((x, i) => (i ? +x : x));
const effets = process.env.EFFETS ? process.env.EFFETS.split('+') : [], gauche = +(process.env.ADRESSE ?? GAUCHE), cles = process.env.MODE ? [process.env.MODE] : Object.keys(MODES);
const joueurs = (f, z, g = gauche) => Array.from({ length: f + z }, (_, id) => ({ id, role: id < f ? 'fuyard' : 'chasseur', gauche: id < f ? g : 0, ia: () => true }));
export function jouer(o, duree = 180) { const m = new Monde(o); while (!m.fini && m.t < duree) { m.pas(0.05); m.ev = []; } if (!m.fini) m.conclure(true); return m; }
const miens = (l) => l.filter((_, i) => i % parts === part), fuyards = (z) => Array.from({ length: 7 - z }, (_, i) => i + 2);
// Cherche l'écart de pression qui amène la part de fuyards dehors sur la cible du mode, en corrigeant après chaque manche.
function caler(cas) { let d = 0, s = 0, k = 0; for (let i = 0; i < essais; i++) { const { cle, f, z = 0, ef = [] } = cas(i), m = jouer({ joueurs: joueurs(f, z), ...manche(cle, f, z, ef, d) }); d = Math.max(-6, Math.min(6, d + (m.sauves / f - MODES[cle].cible) * (i < essais / 3 ? 1 : 0.35))); if (i > essais / 3) { s += d; k++; } } return s / k; }
if (quoi === 'objets') for (const k of miens(['', ...Object.keys(OBJETS)])) {
  let s = 0, p = 0; for (let i = 0; i < essais; i++) { const m = jouer({ joueurs: joueurs(4, 0, 0), chasseursIA: 4, effets, seuls: k ? [k] : [], antidotes: false }); s += m.sauves / 4; p += m.objetsPris || 0; } console.log((k || 'aucun').padEnd(10), 'évadés', (s / essais * 100).toFixed(1), '% objets', (p / essais).toFixed(1));
} else if (quoi === 'equilibre') {
  const cas = []; for (const cle of cles) for (let z = 0; z <= MODES[cle].places; z++) for (const f of fuyards(z)) cas.push([cle, f, z]);
  for (const [cle, f, z] of miens(cas)) { let s = 0, t = 0, pf = 0, pz = 0; for (let i = 0; i < essais; i++) { const m = jouer({ joueurs: joueurs(f, z), ...manche(cle, f, z, effets) }); s += m.sauves / f; t += m.t; for (const e of m.entites) if (e.humain) e.dit === 'fuyard' ? (pf += e.points / f) : (pz += e.points / z); } console.log(cle.padEnd(11), f, 'fuyards', z, 'zombies humains : dehors', Math.round(s / essais * 100), '% durée', Math.round(t / essais), 's points', Math.round(pf / essais), z ? 'contre ' + Math.round(pz / essais) : ''); }
} else if (quoi === 'modes') for (const [cle, f] of miens(cles.flatMap((c) => fuyards(0).map((n) => [c, n])))) console.log(cle, f, (MODES[cle].juste[f - 2] + caler(() => ({ cle, f }))).toFixed(1));
else if (quoi === 'humains') for (const [cle, z] of miens(cles.flatMap((c) => Array.from({ length: placesDe(c, 8) }, (_, i) => [c, i + 1])))) console.log(cle, z, (MODES[cle].humain[z] + caler((i) => ({ cle, z, f: 2 + i % (7 - z) }))).toFixed(1));
else if (quoi === 'ecarts') for (const [n, h] of miens(NIVEAUX.filter((x) => x.effets.length).flatMap((x) => [[x, 0], [x, 1]]))) console.log(n.cle, h, caler((i) => { const z = h ? 1 + i % 3 : 0; return { cle: 'equilibre', z, f: 2 + i % (7 - z), ef: n.effets }; }).toFixed(2), '(à ajouter à la valeur actuelle)');
