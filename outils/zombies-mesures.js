// Les mesures derrière les réglages d'Évasion (la distillerie). À relancer après tout changement de vitesse, d'objet ou de points.
//   node outils/zombies-mesures.js objets      ce que vaut un exemplaire de chaque objet
//   node outils/zombies-mesures.js equilibre   chances d'évasion et points moyens par camp, pour chaque configuration
// « objets », « equilibre » et « calage » acceptent aussi un niveau ou une paire : EFFETS=orage ou EFFETS=orage+dame.
//   EFFETS=orage node outils/zombies-mesures.js ecarts   ce que cette nouveauté ajoute à la pression, par nombre de zombies humains
//   node outils/zombies-mesures.js calage      la pression qui donne une chance sur deux, pour chaque configuration
import { Monde, OBJETS, pressionJuste } from '../lib/zombies-monde.js';
const [quoi = 'equilibre', essais = 200, part = 0, parts = 1] = process.argv.slice(2).map((x, i) => (i ? +x : x));
const effets = process.env.EFFETS ? process.env.EFFETS.split('+') : [];
const joueurs = (f, z) => Array.from({ length: f + z }, (_, id) => ({ id, role: id < f ? 'fuyard' : 'chasseur', ia: () => true }));
export function jouer(o, duree = 180) { const m = new Monde(o); while (!m.fini && m.t < duree) { m.pas(0.05); m.ev = []; } if (!m.fini) m.conclure(true); return m; }
export function serie(f, z, ia, o = {}, n = essais) {
  const r = { e: 0, t: 0, temps: 0, sauves: 0, pf: 0, pz: 0, pris: 0, chutes: 0, releves: 0, places: 0, carre: 0 };
  for (let i = 0; i < n; i++) { const m = jouer({ joueurs: joueurs(f, z), chasseursIA: ia, effets, pression: pressionJuste(f, z, effets), ...o }); r.e += m.fini === 'evasion'; r.temps += m.fini === 'temps'; r.t += m.t; r.sauves += m.sauves; r.pris += m.objetsPris || 0; r.places += m.places / m.fusibles; for (const e of m.entites) { if (e.humain) r[e.dit === 'fuyard' ? 'pf' : 'pz'] += e.points; r.chutes += e.bilan.chutes; r.releves += e.bilan.releves; } }
  return { evasion: r.e / n * 100, sauves: r.sauves / n / f * 100, temps: r.temps / n * 100, duree: r.t / n, pris: r.pris / n, chutes: r.chutes / n, releves: r.releves / n, fusibles: r.places / n * 100, fuyard: r.pf / n / f, zombie: z ? r.pz / n / z : null };
}
const cas = []; for (let z = 0; z <= 4; z++) for (let f = 2; f + z <= 8; f++) for (const ia of z ? [Math.max(0, 4 - z)] : [4]) cas.push([f, z, ia]);
if (quoi === 'objets') { const seul = process.env.SEUL;
  const p = { pression: +(process.env.P || pressionJuste(4, 0, effets)) }; for (const k of ['', ...Object.keys(OBJETS)].filter((x, i) => (seul === undefined ? i % parts === part : x === seul))) { const r = serie(4, 0, 4, { ...p, seuls: k ? [k] : [] }); console.log((k || 'aucun').padEnd(10), 'évadés', r.sauves.toFixed(1), '% évasions', r.evasion.toFixed(1), '% objets', r.pris.toFixed(1)); }
} else if (quoi === 'equilibre') for (const [f, z, ia] of cas.filter((_, i) => i % parts === part)) { const r = serie(f, z, ia); console.log(`${f} fuyards, ${z} zombies humains, ${ia} IA : ` + Object.entries(r).map(([k, v]) => k + ' ' + (v === null ? '-' : v.toFixed(k === 'chutes' || k === 'releves' || k === 'pris' ? 1 : 0))).join(', ')); }
else if (quoi === 'calage') for (const [f, z, ia] of cas.filter((_, i) => i % parts === part)) { let p = pressionJuste(f, z, effets), s = 0, k = 0; for (let i = 0; i < essais; i++) { const m = jouer({ joueurs: joueurs(f, z), chasseursIA: ia, effets, pression: p }); p = Math.max(-4, Math.min(5, p + (m.sauves / f - 0.5) * (i < essais / 3 ? 0.7 : 0.25))); if (i > essais / 3) { s += p; k++; } } console.log(f, z, ia, (s / k).toFixed(2)); }
else if (quoi === 'ecarts') for (const z of [0, 1, 2, 3, 4].filter((_, i) => i % parts === part)) { let d = pressionJuste(2, z, effets) - pressionJuste(2, z), s = 0, k = 0; for (let i = 0; i < essais; i++) { const f = 2 + i % (7 - z), m = jouer({ joueurs: joueurs(f, z), chasseursIA: 4 - z, effets, pression: pressionJuste(f, z) + d }); d = Math.max(-5, Math.min(5, d + (m.sauves / f - 0.5) * (i < essais / 3 ? 0.5 : 0.15))); if (i > essais / 3) { s += d; k++; } } console.log(effets.join('+'), z, (s / k).toFixed(2)); }
