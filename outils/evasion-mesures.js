// Les mesures derrière les réglages du Labyrinthe. À relancer après tout changement de vitesse, de bonus ou de points.
//   node outils/evasion-mesures.js bonus      ce que vaut un exemplaire de chaque bonus
//   node outils/evasion-mesures.js equilibre  chances d'évasion et points moyens par camp, pour chaque configuration
//   node outils/evasion-mesures.js niveaux    chances d'évasion par niveau, pour des joueurs habiles, moyens ou maladroits
import { BONUS, Monde, pressionJuste } from '../lib/evasion-monde.js';
const [quoi = 'equilibre', essais = 200, part = 0, parts = 1] = process.argv.slice(2).map((x, i) => (i ? +x : x));
function serie(f, z, ia, o = {}, n = essais) {
  const joueurs = Array.from({ length: f + z }, (_, id) => ({ id, role: id < f ? 'fuyard' : 'chasseur', ia: () => true })), r = { evasion: 0, pf: 0, pz: 0, t: 0, pris: 0, sauves: 0 };
  for (let i = 0; i < n; i++) {
    const m = new Monde({ joueurs, chasseursIA: ia, pression: pressionJuste(f, z, ia), maladresse: 0.15, ...o });
    while (!m.fini && m.t < 150) { m.pas(0.05); r.pris += m.ev.filter(([t]) => t === 'bonus').length; m.ev = []; }
    if (!m.fini) m.conclure(true);
    r.evasion += m.fini === 'evasion'; r.t += m.t; r.sauves += m.sauves; for (const e of m.entites) if (!e.monstre) r[e.id < f ? 'pf' : 'pz'] += e.points;
  }
  return { evasion: r.evasion / n * 100, duree: r.t / n, pris: r.pris / n, sauves: r.sauves / n / f * 100, fuyard: r.pf / n / f, zombie: z ? r.pz / n / z : null };
}
if (quoi === 'bonus') {
  const base = serie(4, 0, 4, { pression: 0.3, seuls: [] }); console.log('sans bonus :', base.evasion.toFixed(1), '% d’évasions');
  for (const k in BONUS) { const r = serie(4, 0, 4, { pression: 0.3, seuls: [k] }); console.log(k.padEnd(9), 'un exemplaire vaut', ((r.evasion - base.evasion) / r.pris).toFixed(1), 'points, rareté', BONUS[k].poids); }
} else if (quoi === 'niveaux') {
  const niveaux = { 'très doux': -0.9, doux: -0.45, normal: 0, féroce: 0.45 };
  for (const [f, z] of [[2, 0], [3, 0], [4, 0], [3, 1]]) for (const [qui, maladresse] of [['habiles', 0.15], ['moyens', 0.25], ['maladroits', 0.35]]) {
    console.log(`${f} fuyards, ${z} zombies, ${qui} :`, Object.entries(niveaux).map(([n, e]) => `${n} ${serie(f, z, 4, { maladresse, pression: pressionJuste(f, z, 4) + e }).evasion.toFixed(0)} %`).join(', '));
    // « S'adapte à vous » : des soirées de 5 manches pour des joueurs encore inconnus, avec les mêmes règles que Evasion.ecart().
    const v = [0, 0, 0, 0, 0], soirees = Math.ceil(essais / 2);
    for (let s = 0; s < soirees; s++) for (let i = 0, elan = 0, m = 0, r = 0; i < 5; i++) { const ecart = Math.max(-1.1, Math.min(0.7, -0.4 + ((r + 2) / (m + 4) - 0.5) * 1.4 + elan)), oui = serie(f, z, 4, { maladresse, pression: pressionJuste(f, z, 4) + ecart }, 1).evasion > 0; v[i] += oui; m = m * 0.96 + 1; r = r * 0.96 + oui; elan = Math.max(-0.5, Math.min(0.5, elan + (oui ? 0.18 : -0.18))); }
    console.log('    s’adapte, manches 1 à 5 :', v.map((x) => (x / soirees * 100).toFixed(0) + ' %').join(', '));
  }
} else {
  let i = 0; for (let z = 0; z <= 4; z++) for (let f = 2; f + z <= 8; f++) if (i++ % parts === part) { const r = serie(f, z, 4); console.log(`${f} fuyards, ${z} zombies : évasion ${r.evasion.toFixed(0)} %, ${r.duree.toFixed(0)} s, évadés ${r.sauves.toFixed(0)} %, points par fuyard ${r.fuyard.toFixed(0)}` + (z ? `, par zombie ${r.zombie.toFixed(0)}` : '')); }
}
