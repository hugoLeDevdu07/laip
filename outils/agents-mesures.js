// Agents dormants : ce que rapporte chaque façon de jouer, sur des soirées simulées avec le vrai moteur. node outils/agents-mesures.js
// Les durées et les chances de se faire remarquer sont des hypothèses, à corriger avec ce que LAIP retient des vraies soirées (réglage `agents-stats`).
import { DELAIS, LISTE, MIN, Nuit, PTS, VALEUR } from '../lib/agents-nuit.js';

const H = {
  duree: { 1: 8, 2: 13, 3: 19 }, // minutes pour réussir, en moyenne, entre deux jeux
  vu: { 1: 0.028, 2: 0.042, 3: 0.058 }, // chance que chacun des autres remarque quelque chose pendant la mission et la planque
  net: 0.85, // celui qui a remarqué retrouve la bonne mission parmi les cinq
  faux: 0.5, // soupçons sans raison, par heure et par joueur
  oubli: 0.06, // une cible honnête a oublié, ou n'a pas fait attention, et dit non
  etourdi: 0.07, // une cible confirme une mission qui n'a jamais eu lieu
  cru: 0.75, menteurCru: 0.25, // la table croit l'agent sincère, le menteur
  devine: 0.6, // la cible retrouve qui l'a eue
};
const rnd = Math.random, expo = (m) => -Math.log(1 - rnd()) * m, au = (l) => l[Math.floor(rnd() * l.length)];
// Une façon de jouer : le niveau choisi (0 : au hasard), et quand on dénonce.
const NORMAL = { niveau: 0, denonce: 'soupcon' };
function soiree(n, styles, heures = 3) {
  const T0 = 1e12, joueurs = Array.from({ length: n }, (_, i) => ({ id: i + 1, nom: 'J' + (i + 1), emoji: 'x', majeur: true, boit: true, limite: 1 })), N = Nuit.creer({ joueurs, hote: 1, heures, options: { ambiance: 1 } }, T0), S = (id) => styles[id] || NORMAL, plan = {}, c = { pris: 0, dits: 0, justes: 0, litiges: 0 };
  for (let t = T0; N.ouverte; t += MIN / 2) {
    for (const a of N.agents()) a.vu = t;
    N.battre(t); if (!N.ouverte) break;
    for (const a of N.agents()) {
      const s = S(a.id);
      if (a.cartes && s.lambin) N.lire(a.id, t);
      else if (a.cartes) { const i = s.niveau ? s.niveau - 1 : Math.floor(rnd() * 3); N.choisir(a.id, i, t); }
      if (a.mission && (!plan[a.id] || plan[a.id].cle !== a.mission.cle)) { const m = a.mission; if (m.jeu) { m.jeu = null; } const d = s.menteur ? 0 : Math.max(1, expo(H.duree[m.n])); plan[a.id] = { cle: m.cle, fait: t + d * MIN, vus: joueurs.filter((j) => j.id !== a.id && rnd() < H.vu[m.n] * (m.interceptee ? 1.5 : 1)).map((j) => ({ qui: j.id, a: t + rnd() * (d + DELAIS.planque) * MIN })) }; }
      const m = a.mission; if (m && m.etat === 'active' && t >= plan[a.id].fait) N.declarer(a.id, joueurs.map((j) => j.id), t);
      const oser = (contre, sur) => { try { N.accuser(a.id, contre, t); } catch { return; } const o = N.accusation(a.id), i = sur && rnd() < H.net ? o.liste.findIndex((x) => x.vraie) : Math.floor(rnd() * LISTE); c.dits++; if (N.trancher(a.id, i, t).ok) c.justes++; };
      if (s.denonce !== 'jamais') for (const id in plan) { const k = plan[id].vus.find((v) => v.qui === a.id && t >= v.a); if (k) { plan[id].vus = plan[id].vus.filter((v) => v !== k); if (N.agent(+id).mission) oser(+id, true); } }
      if (s.denonce === 'soupcon' && rnd() < H.faux / 120) oser(au(joueurs.filter((j) => j.id !== a.id)).id, false);
      if (s.denonce === 'hasard') oser(au(joueurs.filter((j) => j.id !== a.id)).id, false);
      if (s.complice) { const b = N.agent(s.complice); if (b && b.mission) { try { N.accuser(a.id, b.id, t); N.trancher(a.id, N.accusation(a.id).liste.findIndex((x) => x.vraie), t); } catch { /* trop tôt, ou plafond */ } } }
      for (const d of N.questions(a.id)) { const faux = S(d.agent).menteur, oui = faux ? rnd() < H.etourdi : rnd() > H.oubli; N.temoigner(a.id, d.cle, oui ? 'oui' : 'non', t); if (oui && d.cible === a.id) N.deviner(a.id, d.cle, rnd() < H.devine ? d.agent : au(joueurs.filter((j) => j.id !== a.id && j.id !== d.agent)).id, t); }
    }
  }
  const t = T0 + heures * 60 * MIN, L = N.litiges(t); c.litiges = L.length; for (const d of L) { const ok = rnd() < (S(d.agent).menteur ? H.menteurCru : H.cru); N.juger(d, ok ? 1 : 0, ok ? 0 : 1, t); }
  c.pris = N.e.dossiers.filter((d) => d.etat === 'demasque').length; return { N, c, heures };
}
const moy = (l) => l.reduce((a, b) => a + b, 0) / l.length, f = (x, k = 1) => (x < 0 ? '−' : '') + Math.abs(x).toFixed(k).replace('.', ',');
function mesurer(n, style, essais) { const pts = [], rang = []; for (let i = 0; i < essais; i++) { const { N, heures } = soiree(n, { 1: style, ...(style.avec || {}) }); pts.push(N.total(1) / heures); rang.push(1 + N.agents().filter((a) => N.total(a.id) > N.total(1)).length); } return { h: moy(pts), prem: rang.filter((r) => r === 1).length / essais }; }

console.log('Dénoncer, points attendus :');
for (const [quoi, p] of [['au hasard parmi cinq', 1 / LISTE], ['une phrase du message, sur quelqu’un au hasard, à 4', 1 / 3], ['… à 6', 1 / 5], ['après deux fausses tentatives d’autres joueurs', 1 / 3], ['une hésitation entre deux missions', 1 / 2], ['presque sûr', H.net]]) console.log(`  ${quoi} : ${Math.round(p * 100)} % de chances, ${f(p * PTS.juste + (1 - p) * PTS.faux, 2)}`);
console.log(`  il faut ${Math.round(-PTS.faux / (PTS.juste - PTS.faux) * 100)} % de chances pour que ça paie\n`);
console.log('Mentir sur une mission (jamais faite) : ' + [1, 2, 3].map((n) => { const v = VALEUR[n]; return `${'★'.repeat(n)} ${f(H.etourdi * v + (1 - H.etourdi) * (H.menteurCru * v - (1 - H.menteurCru) * v), 1)}`; }).join(', ') + '\n');
const E = +process.argv[2] || 500;
console.log('Points par heure à 6 joueurs, le joueur 1 change de façon de jouer, les autres jouent normalement :');
for (const [nom, s] of [['normal', NORMAL], ['toujours ★', { niveau: 1, denonce: 'soupcon' }], ['toujours ★★', { niveau: 2, denonce: 'soupcon' }], ['toujours ★★★', { niveau: 3, denonce: 'soupcon' }], ['laisse toujours filer la minute', { niveau: 0, denonce: 'soupcon', lambin: true }], ['ne dénonce jamais', { niveau: 0, denonce: 'jamais' }], ['dénonce au hasard dès que possible', { niveau: 0, denonce: 'hasard' }], ['ment tout le temps', { niveau: 0, denonce: 'soupcon', menteur: true }], ['un complice se laisse prendre', { niveau: 0, denonce: 'soupcon', complice: 2 }]]) { const r = mesurer(6, s, E); console.log(`  ${nom.padEnd(36)} ${f(r.h).padStart(5)} par heure, premier ${Math.round(r.prem * 100)} % du temps`); }
console.log('\nUne soirée de 3 heures selon le nombre d’agents :');
for (const n of [3, 4, 5, 6, 8, 10, 12]) { const l = Array.from({ length: Math.ceil(E / 4) }, () => soiree(n, {})), T = l.map(({ N }) => N.agents().map((a) => N.total(a.id)).sort((a, b) => b - a)); console.log(`  ${String(n).padStart(2)} : ${f(moy(T.map(moy)))} points en moyenne, premier ${f(moy(T.map((x) => x[0])))}, dernier ${f(moy(T.map((x) => x[x.length - 1])))} ; ${f(moy(l.map((x) => x.N.e.dossiers.filter((d) => ['oui', 'cru'].includes(d.etat)).length / n)))} missions réussies chacun ; ${f(moy(l.map((x) => x.c.pris)))} flagrants délits ; ${f(moy(l.map((x) => x.c.dits)))} dénonciations, ${Math.round(100 * moy(l.map((x) => (x.c.dits ? x.c.justes / x.c.dits : 0))))} % justes ; ${f(moy(l.map((x) => x.c.litiges)))} affaires à juger`); }
