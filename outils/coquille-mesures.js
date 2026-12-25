// La Coquille d'Or : ce que valent les choix, mesuré sur des milliers de parties jouées par des joueurs IA. Chaque mini-jeu y est remplacé par un tirage qui suit l'adresse de chacun.
// node outils/coquille-mesures.js [parties]
// node outils/coquille-mesures.js jeux [fois] [mini-jeu] : les mini-jeux et le duel, joués pour de vrai.
import { Plateau } from '../lib/coquille-plateau.js';
import { CLASSES, creer } from '../lib/coquille-jeux.js';
import { classer } from '../lib/salon.js';
const I = globalThis.CoquilleIle, moy = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0), f = (x, d = 1) => x.toFixed(d).replace('.', ',');
// Le porteur commence le duel avec un pas d'avance : à adresse égale, le voleur l'emporte environ une fois sur trois.
const GARDE = 0.7;
const gauss = (h) => (h() + h() + h() + h() - 2) * 1.7;
// force : l'adresse de chacun, en écarts-types d'un mini-jeu. o.avant(plateau) règle ; o.choix(plateau, joueur) remplace la décision ; o.voir(film, plateau) regarde.
export function partie(force, graine, o = {}) {
  const h = I.suite(graine * 97 + 5), P = new Plateau({ graine, hasard: h, joueurs: force.map((_, id) => ({ id: id + 1 })), rapide: o.rapide }), S = { tours: 0, montee: 0, duels: 0, vols: 0, premier: null }; if (o.avant) o.avant(P); const voir = (F) => { for (const e of F) { if (e.q === 'duel') S.duels++; if (e.q === 'vol') S.vols++; if (e.q === 'tresor' && e.premier) { S.premier = e.id; S.montee = S.tours; } if (o.voir) o.voir(e, P, S); } };
  while (!P.gagnant && S.tours < 80) {
    S.tours++; const notes = Object.fromEntries(P.p.map((g, i) => [g.id, force[i] + gauss(h)])), pl = classer(notes); P.distribuer(pl); for (const g of P.p) { P.lancer(g); g.perles += P.p.length > 1 ? 4 * (1 - (pl[g.id] - 1) / (P.p.length - 1)) : 0; }
    for (const g of P.p) if (!(o.choix && o.choix(P, g))) P.decider(g, (o.tete || [])[P.p.indexOf(g)] ?? 0.7);
    for (const g of [...P.p].sort((a, b) => pl[a.id] - pl[b.id])) { if (P.gagnant) break; const F = P.bouger(g); voir(F); if (F.at(-1).q === 'duel') { const d = P.de(P.porteur), i = P.p.indexOf(g), j = P.p.indexOf(d); voir(P.duel(force[i] + gauss(h) > force[j] + gauss(h) + (o.garde ?? GARDE) ? g.id : d.id)); } }
    voir(P.finTour());
  }
  S.P = P; S.gagnant = P.gagnant; return S;
}
// Un mini-jeu joué jusqu'au bout. niveaux : l'adresse de chacun ; joue(i) : l'ordinateur joue-t-il pour lui ? main(moteur, joueur, i) : sinon, ce qu'il fait à chaque pas.
export function jeu(type, niveaux, graine, { joue = () => true, main, voir } = {}) {
  const m = creer(type, { graine, hasard: I.suite(graine * 131 + 7), joueurs: niveaux.map((niveau, i) => ({ id: i + 1, niveau, ia: () => joue(i) })) }), ev = {}; let k = 0;
  while (!m.fini && k++ < 2400) { if (main) m.g.forEach((g, i) => { if (!joue(i)) main(m, g, i); }); m.pas(0.05); for (const e of m.ev) ev[e[0]] = (ev[e[0]] || 0) + 1; if (voir) voir(m); m.ev = []; }
  const notes = Object.fromEntries(m.g.map((g) => [g.id, m.note(g)])); return { m, ev, notes, places: classer(notes), t: m.t };
}
if (process.argv[1] && process.argv[1].endsWith('coquille-mesures.js') && process.argv[2] === 'jeux') {
  const K = +process.argv[3] || 60, pc = (x) => f(x / K * 100, 0) + ' %';
  for (const type of Object.keys(CLASSES).filter((t) => !process.argv[4] || t === process.argv[4])) for (const n of type === 'corde' ? [2] : [2, 4, 8]) {
    let T = 0, habile = 0, inerte = 0, exaequo = 0; const place = Array(n).fill(0); for (let g = 1; g <= K; g++) {
      const r = jeu(type, Array(n).fill(0.5), g); T += r.t; exaequo += Object.values(r.places).filter((x) => x === 1).length > 1; for (const id in r.places) if (r.places[id] === 1) place[id - 1]++;
      habile += jeu(type, Array.from({ length: n }, (_, i) => (i === g % n ? 0.9 : 0.4)), g).places[g % n + 1] === 1; inerte += jeu(type, Array(n).fill(0.4), g, { joue: (i) => i !== g % n }).places[g % n + 1] === 1; }
    console.log(`${type}, ${n} joueurs : ${f(T / K)} s ; l'habile est premier ${pc(habile)} (${f(100 / n, 0)} au hasard), celui qui ne fait rien ${pc(inerte)} ; premier ex aequo ${pc(exaequo)} ; premiers par place de départ : ${place.join(' ')}`);
  }
} else if (process.argv[1] && process.argv[1].endsWith('coquille-mesures.js')) {
  const K = +process.argv[2] || 2000, tous = (n, o, force) => Array.from({ length: K }, (_, g) => partie(force ? force(g) : Array(n).fill(0), g + 1, typeof o === 'function' ? o(g) : o));
  for (const n of [2, 3, 4, 6, 8]) {
    const l = tous(n), T = l.map((s) => s.tours).sort((a, b) => a - b), r = tous(n, { rapide: true }), hab = tous(n, {}, (g) => Array.from({ length: n }, (_, i) => (i === g % n ? 0.9 : 0)));
    console.log(`${n} joueurs : ${f(moy(T))} tours (${T[Math.floor(K * 0.05)]} à ${T[Math.floor(K * 0.95)]}, au pire ${T.at(-1)}), dont ${f(moy(l.map((s) => s.montee)))} de montée ; ${f(moy(l.map((s) => s.duels)))} duels, ${f(moy(l.map((s) => s.vols)))} vols. Le premier au sommet gagne ${f(moy(l.map((s) => +(s.premier === s.gagnant))) * 100, 0)} % (${f(100 / n, 0)} au hasard). Un habile gagne ${f(moy(hab.map((s, g) => +(s.gagnant === g % n + 1))) * 100, 0)} %. Rapide : ${f(moy(r.map((s) => s.tours)))} tours.`);
  }
  const gagne = (o, n = 4) => f(moy(tous(n, (g) => ({ ...o(g % n + 1) })).map((s, g) => +(s.gagnant === g % n + 1))) * 100) + ' %';
  console.log('À quatre, 25 % est la part normale.');
  const voie = (v) => (moi) => ({ choix: (P, g) => { if (g.id !== moi) return false; const l = P.options(g); P.decider(g, 0.7); if (g.choix.objet === 'grappin') return true; const m = l.filter((x) => x.sens === g.choix.sens), o = m.find((x) => (v ? x.voies.includes('1') : !x.voies.includes('1'))) || m[0]; if (!o) return true; Object.assign(g.choix, { sens: o.sens, voies: o.voies, des: o.des }); return true; } });
  console.log('Toujours le raccourci', gagne(voie(1)), ', toujours le grand tour', gagne(voie(0)), ', au hasard', gagne((moi) => ({ tete: [1, 2, 3, 4].map((i) => (i === moi ? 0 : 0.7)) })), ', réfléchi', gagne((moi) => ({ tete: [1, 2, 3, 4].map((i) => (i === moi ? 1 : 0.7)) })));
  for (const o of Object.keys(I.OBJETS)) console.log(`Un départ avec ${I.OBJETS[o].nom}`, gagne((moi) => ({ avant: (P) => { const g = P.de(moi); if (o === 'masque') g.masque = true; else g.sac.push(o); } })));
}
