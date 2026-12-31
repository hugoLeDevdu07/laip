// Agents dormants : le contenu, le moteur d'une nuit, puis une soirée entière par le réseau pendant qu'une autre partie se joue.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { compter, ecrire, majuscule, MISSIONS, piocher, reveillon } from '../lib/agents-missions.js';
import { DELAIS, LITIGES_MAX, MIN, Nuit, PTS, VALEUR } from '../lib/agents-nuit.js';

const graine = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const T0 = new Date(2026, 5, 6, 21).getTime(), NOMS = ['Ada', 'Bruno', 'Inès', 'Tom', 'Zoé', 'Ulysse', 'Nora', 'Paco', 'Elsa', 'Sam', 'Lou', 'Max'];
const gens = (n, plus = {}) => NOMS.slice(0, n).map((nom, i) => ({ id: i + 1, nom, emoji: '🦊', couleur: '#ff6a4d', majeur: true, boit: true, limite: 2, ...(plus[i + 1] || {}) }));
const nuit = (n = 5, o = {}, g = 7) => Nuit.creer({ joueurs: gens(n, o.qui), hote: 1, heures: o.heures || 0, options: { ambiance: o.ambiance || 0, alcool: !!o.alcool } }, o.t || T0, graine(g));
const tous = (n, t) => { for (const a of n.agents()) if (a.cartes) n.choisir(a.id, Math.floor(n.alea() * 3), t); };
// Fait réussir la mission de quelqu'un : déclarée, planque passée, témoin content.
function reussir(n, id, t) { const m = n.agent(id).mission; n.declarer(id, n.agents().map((a) => a.id), t); t += DELAIS.planque * MIN; n.battre(t); const d = n.e.dossiers.find((x) => x.cle === m.cle); n.temoigner(d.temoin, d.cle, 'oui', t); return d; }
const bonne = (o) => o.liste.findIndex((x) => x.vraie);

// ---------- contenu ----------
test('les missions : assez nombreuses, sans doublon, lisibles par l’agent comme par les autres', () => {
  assert.ok(compter() >= 350, compter() + ' missions'); assert.equal(new Set(MISSIONS.map((m) => m.id)).size, MISSIONS.length); assert.equal(new Set(MISSIONS.map((m) => m.texte.toLowerCase())).size, MISSIONS.length);
  for (const m of MISSIONS) {
    assert.ok([1, 2, 3].includes(m.n) && [0, 1, 2].includes(m.ton), m.texte);
    for (const nom of ['Inès', 'Tom']) for (const agent of [true, false]) {
      const t = ecrire(m.texte, { nom, agent, agents: 6 }), nu = t.replace(/«[^»]*»/g, '');
      assert.doesNotMatch(t, /[{}|]|undefined|  /, t); assert.ok(t.length <= 110, t); assert.doesNotMatch(t, /de Inès|que Inès/, t); assert.equal(t.includes(nom), m.cible, t);
      assert.match(t, /^(faire|se faire|te faire|obtenir|recevoir|échanger|demander|trinquer|comparer|amener|lancer|placer|boire|appeler|complimenter|renouer|raconter|applaudir|fredonner|finir|parler|garder|féliciter|tenir|dire|ajouter|rester|répondre|marcher|commenter|porter|saluer|draguer|manger|renifler|inventer)\b/, 'commence par un infinitif : ' + t);
      if (!agent) assert.doesNotMatch(nu, /(^|[^\p{L}])(tu|te|t’|toi|ton|ta|tes)([^\p{L}]|$)/u, t);
    }
  }
  for (const n of [1, 2, 3]) for (const cible of [true, false]) assert.ok(MISSIONS.filter((m) => m.n === n && m.cible === cible && !m.ton && !m.alcool && m.genre !== 'fete').length >= 25, `niveau ${n}, ${cible}`);
  assert.equal(majuscule('élire'), 'Élire');
});
test('le tirage respecte le ton, l’alcool et la date', () => {
  const a = graine(3), l = []; for (let i = 0; i < 4000; i++) l.push(piocher({ n: 1 + i % 3, avecCible: i % 2 === 0, ton: 0, alea: a }));
  assert.ok(l.every((m) => m.ton === 0 && !m.alcool && m.genre !== 'fete'));
  const x = []; for (let i = 0; i < 4000; i++) x.push(piocher({ n: 1 + i % 3, avecCible: i % 2 === 0, ton: 2, alcool: true, fete: true, alea: a }));
  for (const f of [(m) => m.ton === 2, (m) => m.alcool, (m) => m.genre === 'fete', (m) => m.ton === 0]) assert.ok(x.some(f));
  assert.ok(reveillon(new Date(2026, 11, 31, 20).getTime()) && reveillon(new Date(2027, 0, 1, 1).getTime())); assert.ok(!reveillon(new Date(2026, 11, 31, 12).getTime()) && !reveillon(new Date(2026, 11, 30, 22).getTime()));
});

// ---------- distribution ----------
test('chacun reçoit trois cartes, une par niveau, jamais pour lui-même ni déjà chez un autre', () => {
  for (let g = 1; g < 40; g++) for (const nb of [3, 5, 12]) {
    const n = nuit(nb, { ambiance: 2, alcool: true }, g), refs = [];
    for (const a of n.agents()) { assert.deepEqual(a.cartes.map((c) => c.n), [1, 2, 3]); for (const c of a.cartes) { assert.notEqual(c.cible, a.id); refs.push(c.ref); } const cs = a.cartes.map((c) => c.cible).filter(Boolean); if (nb > 3) assert.equal(new Set(cs).size, cs.length); }
    assert.equal(new Set(refs).size, refs.length);
  }
  let avec = 0, total = 0; for (let g = 1; g < 300; g++) for (const a of nuit(6, {}, g).agents()) for (const c of a.cartes) { total++; avec += !!c.cible; } assert.ok(Math.abs(avec / total - 0.6) < 0.03, avec / total);
});
test('le ton suit la limite de l’agent et de la cible, l’alcool seulement ceux qui boivent, un mineur bloque le +18', () => {
  const qui = { 2: { limite: 0 }, 3: { boit: false }, 4: { majeur: false, limite: 1 } }, par = Object.fromEntries(MISSIONS.map((m) => [m.id, m]));
  for (let g = 1; g < 120; g++) for (const a of nuit(6, { ambiance: 2, alcool: true, qui }, g).agents()) for (const c of a.cartes) {
    const m = par[c.ref]; if (!m) continue; const lim = (id) => ({ 2: 0, 4: 1 }[id] ?? 2);
    assert.ok(m.ton <= Math.min(c.cible ? Math.min(lim(a.id), lim(c.cible)) : 0), `${a.nom} : ${c.texte}`); if (m.alcool && c.cible) assert.ok(![3, 4].includes(c.cible) || c.cible === 4 && false, c.texte);
  }
  for (let g = 1; g < 120; g++) for (const a of nuit(6, { ambiance: 1, alcool: true, qui: { 4: { majeur: false, limite: 1 } } }, g).agents()) for (const c of a.cartes) { const m = par[c.ref]; if (!m) continue; assert.equal(m.ton, 0, 'un mineur à la table : ' + c.texte); if (a.id === 4 || c.cible === 4 || !c.cible) assert.ok(!m.alcool, c.texte); }
  assert.throws(() => nuit(3, { ambiance: 2 }).entrer({ id: 9, nom: 'Petit', majeur: false }, T0), /majeurs/);
});

// ---------- réussir ----------
test('une mission réussie : planque de trois minutes, témoin, points, puis trois nouvelles cartes', () => {
  const n = nuit(5); tous(n, T0); const m = n.agent(1).mission, d = reussir(n, 1, T0 + 5 * MIN);
  assert.equal(d.etat, 'oui'); assert.equal(n.total(1), VALEUR[m.n]); assert.equal(n.agent(1).cartes.length, 3); assert.equal(n.agent(1).mission, null);
});
test('le témoin d’une mission ciblée est la cible ; sinon une des personnes cochées, l’agent jamais', () => {
  let vus = 0; for (let g = 1; g < 60; g++) {
    const n = nuit(5, {}, g); tous(n, T0); const m = n.agent(1).mission;
    if (m.cible) { n.declarer(1, null, T0); n.battre(T0 + 3 * MIN); assert.equal(n.e.dossiers[0].temoin, m.cible); }
    else { assert.throws(() => n.declarer(1, [2], T0), /deux personnes/); assert.throws(() => n.declarer(1, [1, 1, 99], T0), /deux personnes/); n.declarer(1, [1, 3, 4], T0); n.battre(T0 + 3 * MIN); const d = n.e.dossiers[0]; assert.ok([3, 4].includes(d.temoin)); const autre = 7 - d.temoin; assert.throws(() => n.temoigner(autre, d.cle, 'oui', T0)); n.temoigner(d.temoin, d.cle, 'sais', T0); assert.equal(d.temoin, autre); n.temoigner(autre, d.cle, 'sais', T0); assert.equal(d.etat, 'litige'); vus++; }
  } assert.ok(vus > 5);
});
test('un témoin qui dit non envoie l’affaire devant la table : pleins points, perte, ou moitié si elle hésite', () => {
  for (const [oui, non, etat, signe] of [[3, 1, 'cru', 1], [1, 3, 'pascru', -1], [2, 2, 'moitie', 0.5], [0, 0, 'moitie', 0.5]]) {
    const n = nuit(5, {}, 11); tous(n, T0); const m = n.agent(1).mission; n.declarer(1, [2, 3, 4, 5], T0); n.battre(T0 + 3 * MIN); const d = n.e.dossiers[0], tem = d.temoin; n.temoigner(tem, d.cle, 'non', T0 + 4 * MIN); assert.equal(n.total(1), 0);
    n.clore(T0 + 9 * MIN); const [x] = n.litiges(T0 + 9 * MIN); assert.equal(x, d); n.juger(d, oui, non, T0 + 9 * MIN); assert.equal(d.etat, etat); assert.equal(n.total(1), Math.floor(VALEUR[m.n] * signe));
    assert.equal(n.total(tem), etat === 'cru' && m.cible === tem ? PTS.parjure : 0);
  }
});
test('au plus six affaires pour la table, les plus chères ; un témoin muet laisse la table décider', () => {
  const n = nuit(12); for (let k = 0; k < 9; k++) { const t = T0 + k * 10 * MIN; tous(n, t); n.declarer(1 + k, NOMS.map((_, i) => i + 1), t); n.battre(t + 3 * MIN); }
  n.clore(T0 + 100 * MIN); const l = n.litiges(T0 + 100 * MIN); assert.equal(l.length, LITIGES_MAX); assert.equal(n.e.dossiers.filter((d) => d.etat === 'moitie').length, 3); assert.ok(Math.min(...l.map((d) => n.valeur(d))) >= Math.max(...n.e.dossiers.filter((d) => d.etat === 'moitie').map((d) => n.valeur(d)))); assert.ok(l.every((d) => d.rep === 'muet'));
});
test('mentir à la chaîne ne rapporte rien : deux affaires jugées par agent, les autres « non » ne valent rien', () => {
  const n = nuit(6); let t = T0; for (let k = 0; k < 8; k++, t += 4 * MIN) { tous(n, t); n.declarer(1, [2, 3, 4, 5, 6], t); n.battre(t + 3 * MIN); const d = n.e.dossiers[n.e.dossiers.length - 1]; n.temoigner(d.temoin, d.cle, 'non', t + 3 * MIN); }
  n.clore(t); assert.equal(n.litiges(t).length, 2); assert.equal(n.e.dossiers.filter((d) => d.etat === 'ecarte').length, 6); assert.equal(n.total(1), 0);
});
test('la cible qui confirme peut deviner qui l’a eue, une seule fois', () => {
  let n, d; for (let g = 1; !d; g++) { n = nuit(5, {}, g); tous(n, T0); if (n.agent(1).mission.cible) d = reussir(n, 1, T0); }
  const c = d.cible, avant = n.total(1); assert.equal(n.vue(c, T0).moi.devine.length, 1); assert.deepEqual(n.deviner(c, d.cle, 1, T0), { ok: true, agent: 1 }); assert.equal(n.total(c), PTS.devine); assert.equal(n.total(1), avant); assert.throws(() => n.deviner(c, d.cle, 1, T0), /Trop tard/);
});
test('changer de mission coûte un point, sauf si elle traîne, si elle est interceptée ou si la cible est partie', () => {
  let n = nuit(5); tous(n, T0); n.abandonner(1, T0 + MIN); assert.equal(n.total(1), PTS.abandon); assert.equal(n.agent(1).cartes.length, 3);
  n = nuit(5); tous(n, T0); for (const a of n.agents()) a.vu = T0 + 31 * MIN; n.abandonner(1, T0 + 31 * MIN); assert.equal(n.total(1), 0);
  for (let g = 1; ; g++) { n = nuit(5, {}, g); tous(n, T0); const c = n.agent(1).mission.cible; if (!c) continue; n.partir(c, T0 + MIN); assert.ok(n.vue(1, T0 + MIN).moi.mission.gratuit); n.abandonner(1, T0 + MIN); assert.equal(n.total(1), 0); break; }
});
test('la mission « faire lancer un jeu » se valide seule, et pas si l’agent lance lui-même', () => {
  const n = nuit(5); tous(n, T0); const a = n.agent(1); a.mission.jeu = 'toz'; a.mission.cible = null; assert.throws(() => n.declarer(1, [2, 3], T0), /tout seul/);
  n.partieLancee('toz', 1, T0); assert.equal(a.mission.etat, 'active'); n.partieLancee('bete', 2, T0); assert.equal(a.mission.etat, 'active'); n.partieLancee('toz', 2, T0); assert.equal(a.mission.etat, 'planque'); n.battre(T0 + 3 * MIN); assert.equal(n.e.dossiers[0].etat, 'oui'); assert.ok(n.total(1) > 0);
});

// ---------- choisir à temps ----------
test('la première carte lue lance une minute ; à zéro, la plus facile est donnée, et en changer coûte le point habituel', () => {
  const n = nuit(5), c = n.agent(1).cartes, v = (t) => n.vue(1, t).moi; assert.deepEqual(v(T0).choix, { duree: MIN, reste: null, rappels: 0 }); n.battre(T0 + 1.5 * MIN); assert.ok(n.agent(1).cartes, 'rien ne court tant qu’aucune carte n’est lue');
  const t = T0 + 1.5 * MIN; assert.equal(n.lire(1, t), true); assert.equal(n.lire(1, t + MIN / 2), false, 'relire ne rallonge pas'); assert.equal(v(t + MIN / 2).choix.reste, MIN / 2); assert.equal(n.vue(2, t).moi.choix.reste, null, 'chacun sa minute'); n.battre(t + 0.99 * MIN); assert.equal(n.agent(1).mission, null);
  assert.equal(n.battre(t + MIN).change, true); const m = n.agent(1).mission; assert.equal(m.ref, c[0].ref); assert.equal(m.n, 1); assert.equal(m.liste.length, 5); assert.equal(v(t + MIN).choix, null); assert.equal(v(t + MIN).mission.auto, true); assert.match(v(t + MIN).avis[0].texte, /la plus facile/); assert.ok(!JSON.stringify(v(t + MIN).avis).includes(m.texte), 'l’avis ne dit pas la mission');
  assert.throws(() => n.choisir(1, 2, t + MIN), /vient de choisir pour toi/); assert.equal(n.lire(1, t + MIN), false); assert.equal(n.vue(1, t + MIN).moi.mission.gratuit, false); n.abandonner(1, t + MIN); assert.equal(n.total(1), PTS.abandon); assert.equal(v(t + MIN).choix.reste, null, 'trois nouvelles cartes, une nouvelle minute');
  n.lire(2, t); n.choisir(2, 2, t + MIN / 2); assert.equal(n.agent(2).mission.n, 3); n.battre(t + 2 * MIN); assert.equal(n.agent(2).mission.n, 3); assert.equal(n.vue(2, t).moi.mission.auto, false);
});
test('la minute attend celui qui joue avec ses mains, et ne s’écoule pas pendant un redémarrage', () => {
  const n = nuit(5); n.lire(1, T0); n.battre(T0 + 5 * MIN, new Set([1])); assert.ok(n.agent(1).cartes); assert.ok(n.agent(1).choixFin >= T0 + 5.3 * MIN); n.battre(T0 + 5.4 * MIN); assert.ok(n.agent(1).mission);
  n.lire(2, T0); n.accuser(3, 1, T0 + 5.4 * MIN); const m = new Nuit(JSON.parse(JSON.stringify(n.e)), graine(1)), t = T0 + 20 * MIN; m.reprendre(t); m.battre(t + 0.2 * MIN); assert.ok(m.agent(2).cartes); assert.ok(m.accusation(3)); m.battre(t + 0.4 * MIN); assert.ok(m.agent(2).mission.auto); assert.equal(m.accusation(3), null);
});
test('celui qui n’ouvre aucune carte reçoit un rappel après deux minutes, puis toutes les cinq, jamais pendant qu’il joue', () => {
  const n = nuit(4), r = (id) => n.vue(id, T0).moi.choix.rappels; n.choisir(2, 0, T0); n.lire(3, T0 + 1.9 * MIN); assert.equal(n.battre(T0 + 1.9 * MIN).change, false); assert.equal(r(1), 0); assert.equal(n.battre(T0 + 2 * MIN, new Set([4])).change, true); assert.equal(r(1), 1); assert.equal(r(3), 0); assert.equal(r(4), 0); n.battre(T0 + 2.1 * MIN); assert.equal(r(4), 1); assert.equal(n.vue(2, T0).moi.choix, null);
  n.battre(T0 + 6.9 * MIN); assert.equal(r(1), 1); n.battre(T0 + 7 * MIN); assert.equal(r(1), 2); assert.ok(n.agent(1).cartes, 'un rappel ne choisit rien'); assert.equal(n.total(1), 0);
});
test('une nuit commencée avant la minute pour choisir reprend sans rien perdre', () => {
  const n = nuit(8, { heures: 0 }); for (const id of [1, 2, 3, 4, 5]) n.choisir(id, id % 3, T0); reussir(n, 1, T0 + MIN); n.declarer(2, [1, 3, 4], T0 + 2 * MIN); n.battre(T0 + 5 * MIN); n.accuser(3, 4, T0 + 5 * MIN); n.trancher(3, bonne(n.accusation(3)), T0 + 5 * MIN);
  const vieux = JSON.parse(JSON.stringify(n.e)); for (const a of Object.values(vieux.agents)) { delete a.choixFin; delete a.rappels; delete a.rappelA; } const t = T0 + 9 * MIN, m = new Nuit(JSON.parse(JSON.stringify(vieux)), graine(2)); m.reprendre(t); m.battre(t);
  for (const a of n.agents()) { assert.equal(m.total(a.id), n.total(a.id)); assert.deepEqual(m.agent(a.id).mission, n.agent(a.id).mission); if (a.id !== 4) assert.deepEqual(m.agent(a.id).cartes, n.agent(a.id).cartes); assert.deepEqual(m.questions(a.id), n.questions(a.id)); } assert.equal(m.enAttente().length, 1); assert.deepEqual(m.e.dossiers, vieux.dossiers);
  assert.equal(m.vue(6, t).moi.choix.reste, null); m.battre(t + 2 * MIN); assert.equal(m.vue(6, t).moi.choix.rappels, 1); m.lire(6, t + 2 * MIN); m.battre(t + 3 * MIN); assert.equal(m.agent(6).mission.n, 1);
});

// ---------- dénoncer ----------
test('dénoncer : juste, l’agent perd sa mission ; faux, l’accusateur paie et l’accusé encaisse', () => {
  const n = nuit(5); tous(n, T0); n.accuser(2, 1, T0); assert.throws(() => n.accuser(2, 3, T0), /Finis d’abord/); const o = n.accusation(2); assert.equal(o.liste.length, 5); assert.equal(o.liste.filter((x) => x.vraie).length, 1);
  assert.deepEqual(n.trancher(2, bonne(o), T0), { ok: true, pts: PTS.juste }); assert.equal(n.total(2), PTS.juste); assert.equal(n.total(1), 0); assert.equal(n.agent(1).mission, null); assert.equal(n.agent(1).cartes, null);
  assert.throws(() => n.accuser(3, 1, T0), /Tu ne perds rien/); n.battre(T0 + DELAIS.repos * MIN); assert.equal(n.agent(1).cartes.length, 3);
  n.accuser(3, 4, T0); const p = n.accusation(3); assert.deepEqual(n.trancher(3, (bonne(p) + 1) % 5, T0), { ok: false, pts: PTS.faux }); assert.equal(n.total(3), PTS.faux); assert.equal(n.total(4), PTS.appat); assert.ok(n.agent(4).mission);
  assert.throws(() => n.accuser(3, 5, T0 + MIN), /un peu de temps/); assert.throws(() => n.accuser(3, 4, T0 + 6 * MIN), /déjà tenté/); assert.throws(() => n.accuser(3, 3, T0 + 6 * MIN), /autre agent/);
});
test('hésiter trop longtemps vaut une erreur, mais une phase de jeu arrête le temps', () => {
  const n = nuit(5); tous(n, T0); n.accuser(2, 1, T0); n.battre(T0 + 1.5 * MIN, new Set([2])); assert.ok(n.accusation(2)); n.battre(T0 + 2 * MIN); assert.equal(n.accusation(2), null); assert.equal(n.total(2), PTS.faux);
});
test('une mission choisie mais pas validée compte quand la minute se termine, et reste secrète d’ici là', () => {
  const n = nuit(5); tous(n, T0); n.viser(2, 1); n.accuser(2, 1, T0); const o = n.accusation(2); n.viser(2, 9); assert.equal(o.vise, undefined); n.viser(2, (bonne(o) + 1) % 5); n.viser(2, bonne(o)); assert.equal(n.vue(2, T0).moi.accusation.vise, bonne(o)); assert.ok(!JSON.stringify(n.vue(1, T0)).includes('"vise"')); assert.equal(n.total(2), 0);
  n.battre(T0 + 1.1 * MIN); assert.equal(n.accusation(2), null); assert.equal(n.total(2), PTS.juste); assert.equal(n.agent(1).mission, null); assert.match(n.vue(2, T0).moi.avis[0].texte, /ton choix a compté/);
  n.accuser(3, 4, T0); n.viser(3, (bonne(n.accusation(3)) + 1) % 5); n.battre(T0 + 1.1 * MIN); assert.equal(n.total(3), PTS.faux); assert.equal(n.total(4), PTS.appat); assert.match(n.vue(3, T0).moi.avis[0].texte, /faux : −2/);
});
test('une dénonciation ouverte retient la planque, et le second accusateur juste ne perd rien', () => {
  const n = nuit(6); tous(n, T0); n.declarer(1, [2, 3, 4], T0); n.accuser(2, 1, T0 + 2.5 * MIN); n.accuser(3, 1, T0 + 2.6 * MIN); n.battre(T0 + 3.1 * MIN); assert.ok(n.agent(1).mission, 'encore à découvert');
  const o = n.accusation(2), p = n.accusation(3); assert.deepEqual(o.liste, p.liste); n.trancher(2, bonne(o), T0 + 3.2 * MIN); assert.deepEqual(n.trancher(3, bonne(p), T0 + 3.2 * MIN), { ok: true, tard: true, pts: 0 }); assert.equal(n.total(3), 0); assert.equal(n.e.dossiers.filter((d) => d.etat === 'demasque').length, 1);
});
test('deux complices ne se renvoient pas la balle : deux captures au plus sur la même personne, trois en petit comité', () => {
  for (const [nb, max] of [[6, 2], [3, 3]]) { const n = nuit(nb); let t = T0, k = 0; for (; k < 9; k++) { tous(n, t); try { n.accuser(2, 1, t); } catch (e) { assert.match(e.message, /Cherche ailleurs/); break; } n.trancher(2, bonne(n.accusation(2)), t); t += 6 * MIN; n.battre(t); } assert.equal(k, max); }
});
test('la liste des cinq ne trahit rien : la vraie est visée une fois sur cinq, quelle que soit la règle de lecture', () => {
  // Trois lecteurs malins : celui qui prend la personne la plus citée, celui qui prend toujours une mission sans cible, celui qui prend une cible citée deux fois.
  const essais = 6000, juste = { frequent: 0, libre: 0, premier: 0 }; let g = 1;
  for (let i = 0; i < essais / 6; i++) { const n = nuit(6, {}, g++); tous(n, T0);
    for (const a of n.agents()) { const l = a.mission.liste, cite = (x) => NOMS.slice(0, 6).filter((q) => x.vu.includes(q)), de = l.map(cite), compte = {}; for (const c of de) for (const q of c) compte[q] = (compte[q] || 0) + 1;
      assert.equal(new Set(l.map((x) => x.vu)).size, 5); assert.ok(l.every((x) => !x.vu.includes(a.nom)), 'jamais une mission sur soi-même');
      const tirer = (f) => { const k = l.filter((x, j) => f(de[j])); return k.length ? k.filter((x) => x.vraie).length / k.length : 0.2; }, top = Math.max(0, ...Object.values(compte));
      juste.frequent += tirer((c) => c.length && compte[c[0]] === top); juste.libre += tirer((c) => !c.length); juste.premier += l[0].vraie; } }
  for (const k in juste) assert.ok(Math.abs(juste[k] / essais - 0.2) < 0.03, `${k} : ${(juste[k] / essais).toFixed(3)}`);
});

// ---------- le message intercepté ----------
test('le message : trois missions dont une vraie ; chaque autre agent en a une dans sa liste, donc la retrouver ne prouve rien', () => {
  let vrais = 0, total = 0; for (let g = 1; g < 150; g++) {
    const n = nuit(6, {}, g); tous(n, T0); const m = n.intercepter(T0 + 6 * MIN); assert.equal(new Set(m.textes).size, 3); const x = n.agents().filter((a) => a.mission.interceptee); assert.equal(x.length, 1); assert.ok(m.textes.includes(x[0].mission.vu));
    for (const a of n.agents()) { const l = a.mission.liste; assert.equal(l.filter((y) => y.vraie).length, 1); assert.equal(l.length, 5); const k = l.filter((y) => m.textes.includes(y.vu)); assert.equal(k.length, 1, a.nom); total++; vrais += k[0].vraie; }
  } assert.ok(Math.abs(vrais / total - 1 / 6) < 0.001);
  const n = nuit(6); tous(n, T0); n.intercepter(T0 + 6 * MIN); const x = n.agents().find((a) => a.mission.interceptee), v = VALEUR[x.mission.n]; assert.ok(n.vue(x.id, T0).moi.mission.gratuit); reussir(n, x.id, T0 + 8 * MIN); assert.equal(n.total(x.id), v + PTS.prime);
});
test('à trois, pas de message : un simple rappel, au même moment pour tous', () => { const n = nuit(3); tous(n, T0); assert.deepEqual(n.battre(T0 + DELAIS.premiere * MIN).dits, [{ k: 'rappel' }]); });

// ---------- la fin ----------
test('la dernière ligne droite double tout, dans les deux sens, puis les missions se ferment', () => {
  const n = nuit(5, { heures: 1 }); let r = n.battre(T0 + 50 * MIN); assert.ok(r.dits.some((d) => d.k === 'finale')); tous(n, T0 + 50 * MIN); const m = n.agent(1).mission; assert.equal(n.vue(1, T0 + 50 * MIN).moi.mission.pts, 2 * VALEUR[m.n]);
  reussir(n, 1, T0 + 51 * MIN); assert.equal(n.total(1), 2 * VALEUR[m.n]); n.accuser(2, 3, T0 + 52 * MIN); n.trancher(2, (bonne(n.accusation(2)) + 1) % 5, T0 + 52 * MIN); assert.equal(n.total(2), 2 * PTS.faux); assert.equal(n.total(3), 2 * PTS.appat);
  n.accuser(4, 5, T0 + 59.9 * MIN); r = n.battre(T0 + 60 * MIN); assert.ok(r.dits.some((d) => d.k === 'close')); assert.ok(!n.ouverte); assert.equal(n.total(4), 0, 'une dénonciation interrompue ne coûte rien'); assert.throws(() => n.choisir(1, 0, T0 + 61 * MIN), /closes/);
});
test('une mission en planque à la clôture est sauvée', () => { const n = nuit(5); tous(n, T0); n.declarer(1, [2, 3], T0); n.clore(T0 + MIN); assert.equal(n.e.dossiers.length, 1); assert.equal(n.e.dossiers[0].etat, 'attente'); });
test('arriver en route, partir, revenir : les points suivent, les témoins absents passent la main', () => {
  const n = nuit(5); tous(n, T0); for (const a of n.agents()) if (a.id !== 5) n.gagner(a.id, 'mission', 4, T0); n.gagner(5, 'mission', 3, T0); n.entrer({ id: 9, nom: 'Kim', emoji: '🐸', majeur: true, limite: 1 }, T0 + MIN); assert.equal(n.total(9), 3); assert.equal(n.agent(9).cartes.length, 3);
  n.partir(1, T0 + 2 * MIN); assert.notEqual(n.e.hote, 1); assert.throws(() => n.accuser(2, 1, T0 + 2 * MIN), /autre agent/); n.entrer({ id: 1, nom: 'Ada' }, T0 + 3 * MIN); assert.equal(n.total(1), 4);
  const m = nuit(4); tous(m, T0); m.agent(1).mission.cible = null; m.declarer(1, [2, 3], T0); m.battre(T0 + 3 * MIN); const d = m.e.dossiers[0], p = d.temoin; m.partir(p, T0 + 4 * MIN); assert.equal(d.temoin, 5 - p); m.partir(5 - p, T0 + 4 * MIN); assert.equal(d.etat, 'litige');
});

// ---------- secrets ----------
test('la télé, un invité et les autres agents ne voient jamais une mission en cours', () => {
  for (let g = 1; g < 60; g++) {
    const n = nuit(6, { ambiance: 1, alcool: true }, g); tous(n, T0); n.declarer(1, [2, 3], T0); const secrets = n.agents().map((a) => [a.id, [a.mission.texte, a.mission.vu]]);
    for (const x of [n.publique(T0), n.vue(99, T0), n.vue(undefined, T0)]) { const s = JSON.stringify(x); for (const [, l] of secrets) for (const t of l) assert.ok(!s.includes(t)); }
    for (const a of n.agents()) { const s = JSON.stringify(n.vue(a.id, T0)); for (const [id, l] of secrets) assert.equal(l.some((t) => s.includes(t)), id === a.id); assert.ok(!/"vraie"|"liste":\[\{/.test(s)); }
    n.accuser(2, 1, T0); const s = JSON.stringify(n.vue(2, T0)); assert.ok(!s.includes('vraie')); assert.ok(!JSON.stringify(n.vue(1, T0)).includes('"accusation":{'), 'l’accusé ne sait pas qu’on hésite sur lui');
    assert.deepEqual(n.vue(3, T0).agents.map((a) => Object.keys(a).sort().join()), Array(6).fill('couleur,emoji,id,moi,nom'), 'rien sur l’état des autres');
  }
});
test('une nuit se range en JSON et repart à l’identique après un redémarrage', () => {
  const n = nuit(6, { heures: 2 }); tous(n, T0); n.declarer(1, [2, 3], T0); n.accuser(2, 4, T0); n.battre(T0 + 20 * MIN); const m = new Nuit(JSON.parse(JSON.stringify(n.e)), graine(1)); for (const id of [1, 2, 3, 4]) assert.deepEqual(m.vue(id, T0 + 21 * MIN), JSON.parse(JSON.stringify(n.vue(id, T0 + 21 * MIN)))); m.battre(T0 + 130 * MIN); assert.ok(!m.ouverte);
});

// ---------- une soirée par le réseau ----------
let PORT = 21770 + Math.floor(Math.random() * 200) * 10, base = `http://127.0.0.1:${PORT}`, donnees = mkdtempSync(join(tmpdir(), 'laip-agents-')), TEMPO = 0.02;
let serveur, journal = '';
const lancer = async () => { serveur = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'server.js'], { cwd: new URL('..', import.meta.url), env: { ...process.env, PARTY_DONNEES: donnees, PARTY_PORT: PORT, PARTY_TEMPO: TEMPO, PARTY_CLAUDE: '/n-existe-pas' } }); serveur.stdout.on('data', (d) => (journal += d)); serveur.stderr.on('data', (d) => (journal += d)); for (let i = 0; i < 80; i++) { try { await fetch(base); return; } catch { await dormir(100); } } };
const arreter = () => new Promise((o) => { serveur.once('exit', o); serveur.kill(); });
const dormir = (ms) => new Promise((o) => setTimeout(o, ms));
async function poster(chemin, corps, jeton, code = 200) { const r = await fetch(base + chemin, { method: 'POST', headers: { 'content-type': 'application/json', 'x-jeton': jeton || '' }, body: JSON.stringify(corps) }), j = await r.json(); assert.equal(r.status, code, `${chemin} ${JSON.stringify(corps)} : ${JSON.stringify(j)}`); return j; }
async function ecran(suite) {
  const x = { etat: null, dits: [], stop: new AbortController(), recu: '' }, r = await fetch(`${base}/api/flux?${suite}`, { signal: x.stop.signal });
  (async () => { let t = ''; try { for await (const c of r.body) { t += Buffer.from(c).toString(); let i; while ((i = t.indexOf('\n\n')) >= 0) { const l = t.slice(0, i); t = t.slice(i + 2); const k = l.indexOf('data: '); if (k < 0) continue; const m = JSON.parse(l.slice(k + 6)); if (m.type === 'etat') x.etat = m; else x.dits.push(m); if (m.agents || m.type === 'agents') x.recu += JSON.stringify(m); } } } catch { /* fermé */ } })();
  return x;
}
async function attendre(f, quoi, ms = 15000) { const fin = Date.now() + ms; for (;;) { const v = f(); if (v) return v; if (Date.now() > fin) assert.fail('Pas arrivé : ' + quoi + '\n' + journal.slice(-600)); await dormir(15); } }

test('une soirée entière : recrutement, missions pendant Grillé !, redémarrage, dénonciations, révélation', { timeout: 120000 }, async () => {
  await lancer(); const js = [];
  try {
    for (const nom of ['Ada', 'Bruno', 'Inès', 'Tom']) { const r = await poster('/api/joueurs', { pseudo: nom, majeur: true, boit: false, limite: 1 }); js.push({ nom, id: r.moi.id, jeton: r.jeton }); }
    const brancher = async () => { for (const j of js) j.x = await ecran(`t=${j.jeton}&vue=tel&version=x`); }, agents = (j, c, code) => poster('/api/agents', c, j.jeton, code), action = (j, c, code) => poster('/api/action', c, j.jeton, code);
    await brancher(); let tv = await ecran('vue=tv'); const invite = await ecran('vue=tel'); const [a, b, c, d] = js;
    await agents(a, { type: 'choisir', i: 0 }, 400);
    await action(a, { type: 'creer', jeu: 'agents' }); await attendre(() => a.x.etat && a.x.etat.salon, 'salon'); const salon = a.x.etat.salon.id; await action(a, { type: 'demarrer' }, 400); await action(a, { type: 'bot' }, 400);
    for (const j of [b, c]) await action(j, { type: 'rejoindre', salon }); await action(a, { type: 'regler', heures: 0 }); await action(a, { type: 'demarrer' }); await attendre(() => b.x.etat.salon && b.x.etat.salon.phase === 'briefing', 'briefing'); assert.equal(tv.etat.agents, null);
    for (const j of [a, b, c]) await action(j, { type: 'pret' }); await attendre(() => !a.x.etat.salon && a.x.etat.agents && a.x.etat.agents.moi, 'la nuit commence'); assert.equal(d.x.etat.agents.moi, null); assert.equal(d.x.etat.agents.n, 3); await agents(d, { type: 'entrer' }); await attendre(() => d.x.etat.agents.moi, 'Tom entre en route');
    // Une autre partie commence, et la nuit continue dessous.
    await action(b, { type: 'creer', jeu: 'toz' }); await attendre(() => b.x.etat.salon, 'toz'); const toz = b.x.etat.salon.id; for (const j of [a, c, d]) await action(j, { type: 'rejoindre', salon: toz }); await action(b, { type: 'demarrer' }); await attendre(() => tv.etat.salon && tv.etat.salon.jeu === 'toz' && tv.etat.salon.phase !== 'attente', 'toz à la télé');
    const M = (j) => j.x.etat.agents.moi, secrets = new Set();
    await agents(d, { type: 'lire' }); await attendre(() => M(d).choix.reste !== null, 'la minute de Tom commence'); assert.equal(M(a).choix.reste, null);
    for (const j of js) { await agents(j, { type: 'choisir', i: j === a ? 2 : 0 }); await attendre(() => M(j).mission, 'mission'); secrets.add(M(j).mission.texte); } assert.equal(a.x.etat.salon.jeu, 'toz');
    await agents(a, { type: 'reveler' }, 400); await agents(c, { type: 'reveler' }, 400); // une partie tourne, et seul l'organisateur révèle
    // Redémarrage au milieu : la nuit revient telle quelle.
    const avant = M(a).mission.texte; for (const j of js) j.x.stop.abort(); tv.stop.abort(); await arreter(); await lancer(); await brancher(); tv = await ecran('vue=tv'); await attendre(() => a.x.etat && a.x.etat.agents && tv.etat, 'reprise'); assert.equal(M(a).mission.texte, avant);
    // Ada réussit, son témoin confirme. Bruno dénonce au hasard.
    await agents(a, { type: 'fait', gens: [b.id, c.id, d.id] }); await attendre(() => M(a).attente === 1, 'au coffre'); const q = await attendre(() => js.find((j) => j !== a && M(j).questions.length), 'question'); await agents(q, { type: 'temoin', cle: M(q).questions[0].cle, rep: 'oui' }); await attendre(() => M(a).points === 7, 'sept points');
    await agents(b, { type: 'accuser', qui: c.id }); await attendre(() => M(b).accusation, 'liste'); assert.equal(M(b).accusation.liste.length, 5); assert.equal(M(c).accusation, null); const r = await agents(b, { type: 'trancher', i: M(b).accusation.liste.indexOf(M(c).mission.texte) }); assert.equal(typeof r.ok, 'boolean');
    // Tom prétend avoir réussi, le témoin dit non, la table jugera.
    await agents(d, { type: 'fait', gens: [a.id, b.id, c.id] }); const q2 = await attendre(() => js.find((j) => j !== d && M(j).questions.length), 'seconde question'); await agents(q2, { type: 'temoin', cle: M(q2).questions[0].cle, rep: 'non' });
    for (const j of js) if (M(j).mission) secrets.add(M(j).mission.texte);
    const tele = tv.recu + invite.recu; for (const s of secrets) assert.ok(!tele.includes(s) || M(c).bilan.demasque || /demasque/.test(s), 'la télé et l’invité ne voient rien : ' + s);
    await agents(a, { type: 'reveler' }); await attendre(() => tv.etat.salon && tv.etat.salon.jeu === 'agents', 'révélation à la télé'); assert.equal(tv.etat.salon.joueurs.length, 4);
    const l = await attendre(() => tv.etat.salon.phase === 'litige' && tv.etat.salon.litige, 'la table juge'); assert.equal(l.agent.nom, 'Tom'); for (const j of js) if (j.x.etat.salon.moi.jure) await action(j, { type: 'jeu', v: { croit: false } });
    await attendre(() => tv.etat.salon.phase === 'verdict' && tv.etat.salon.litige.issue, 'verdict'); assert.equal(tv.etat.salon.litige.issue.etat, 'pascru'); await attendre(() => tv.etat.salon.phase === 'dossier', 'dossiers'); assert.ok(tv.etat.salon.dossier.nom);
    const f = await attendre(() => tv.etat.salon.phase === 'fin' && tv.etat.salon, 'podium', 30000); assert.equal(f.classement[0].nom, 'Ada'); assert.ok(f.classement[0].pos >= 7); assert.ok(f.classement.every((x, i, t) => !i || x.pos <= t[i - 1].pos)); await attendre(() => tv.etat.agents === null, 'nuit terminée');
    const h = await (await fetch(base + '/api/accueil')).json(); assert.ok(h.historique.some((p) => p.jeu === 'agents' && p.joueurs.length === 4)); assert.ok(!/ERREUR|Erreur dans|TypeError/.test(journal), journal.slice(-800));
  } finally { for (const j of js) if (j.x) j.x.stop.abort(); serveur.kill(); }
});

// Ce qu'un voisin verrait par-dessus l'épaule. Se joue avec LAIP_NAVIGATEUR=<chemin>.
test('dans un vrai navigateur : une mission ne se lit que doigt posé, la carte fermée est la même pour tous, et le dossier se range quand c’est à toi', { timeout: 90000, skip: !process.env.LAIP_NAVIGATEUR && 'LAIP_NAVIGATEUR absent' }, async () => {
  const { chromium } = await import('playwright-core'); PORT = 29010 + Math.floor(Math.random() * 90) * 10; base = `http://127.0.0.1:${PORT}`; donnees = mkdtempSync(join(tmpdir(), 'laip-agents-')); TEMPO = 0.3; await lancer();
  const nav = await chromium.launch({ executablePath: process.env.LAIP_NAVIGATEUR, args: ['--no-sandbox'] }), casse = [], js = [];
  try {
    for (const nom of ['Ada', 'Bruno', 'Inès']) {
      const r = await poster('/api/joueurs', { pseudo: nom, majeur: true, boit: false, limite: 1 }), p = await (await nav.newContext({ viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true })).newPage();
      p.on('pageerror', (e) => casse.push(nom + ' : ' + e.message)); await p.goto(`${base}/#t=${r.jeton}`); js.push({ p, jeton: r.jeton, x: await ecran(`t=${r.jeton}&vue=tel&version=x`) });
    }
    const [a, b, c] = js, action = (j, v) => poster('/api/action', v, j.jeton), M = (j) => j.x.etat.agents && j.x.etat.agents.moi, fermee = (j) => j.p.evaluate(() => document.querySelector('.ag-enCours').innerText.replace(/\d+:\d\d/g, '')), page = (j) => j.p.evaluate(() => document.documentElement.innerHTML.toLowerCase());
    await action(a, { type: 'creer', jeu: 'agents' }); const s = (await attendre(() => a.x.etat && a.x.etat.salon, 'salon')).id; for (const j of [b, c]) await action(j, { type: 'rejoindre', salon: s });
    await action(a, { type: 'regler', heures: 0 }); await action(a, { type: 'demarrer' }); for (const j of js) await action(j, { type: 'pret' }); await attendre(() => js.every((j) => M(j) && M(j).cartes), 'les cartes');
    // Lire une carte lance la minute, pour soi seul, et le temps reste affiché une fois le doigt levé.
    await b.p.click('.ag-puce'); assert.match(await b.p.innerText('.ag-compte'), /Dès que tu lis une carte/); const q = await b.p.locator('.ag-choix .ag-secret').first().boundingBox(); await b.p.mouse.move(q.x + 40, q.y + 30); await b.p.mouse.down(); assert.match(await b.p.innerText('.ag-bulle .ag-temps'), /\d:\d\d pour choisir/);
    await attendre(() => M(b).choix.reste !== null, 'la minute de Bruno'); await b.p.mouse.up(); await b.p.waitForSelector('.ag-compte.lance'); assert.match(await b.p.innerText('.ag-compte .ag-temps'), /\d:\d\d/); assert.equal(M(a).choix.reste, null);
    for (const j of js) { await poster('/api/agents', { type: 'choisir', i: 1 }, j.jeton); if (j !== b) await j.p.click('.ag-puce'); await j.p.waitForSelector('.ag-enCours'); }
    assert.equal(new Set(await Promise.all(js.map(fermee))).size, 1, 'trois cartes fermées identiques'); const texte = M(a).mission.texte.toLowerCase().slice(0, 18); assert.ok(!(await page(a)).includes(texte));
    const o = await a.p.locator('.ag-enCours .ag-secret').boundingBox(); await a.p.mouse.move(o.x + 40, o.y + 30); await a.p.mouse.down(); assert.ok((await a.p.innerText('.ag-bulle')).toLowerCase().replaceAll('\u00a0', ' ').includes(texte)); await a.p.mouse.up(); await a.p.waitForFunction(() => !document.querySelector('.ag-bulle')); assert.ok(!(await page(a)).includes(texte));
    // Dénoncer : on choisit, on change d'avis, le choix survit à ce que font les autres, et un seul bouton valide.
    await c.p.click('.ag-denonce .secondaire'); await c.p.click('.ag-visages button:nth-child(2)'); await c.p.click('.ag-confirmer .principal'); await c.p.waitForSelector('.ag-option'); const bouton = c.p.locator('.ag-valider .principal'); assert.ok(await bouton.isDisabled());
    await c.p.click('.ag-option:nth-child(2)'); await c.p.click('.ag-option:nth-child(4)'); assert.equal(await bouton.innerText(), 'Valider'); await attendre(() => M(c).accusation, 'la dénonciation'); await poster('/api/agents', { type: 'changer' }, a.jeton); await attendre(() => M(c).accusation.vise === 3, 'le choix est gardé');
    assert.deepEqual(await c.p.evaluate(() => [].map.call(document.querySelectorAll('.ag-option'), (x) => x.getAttribute('aria-pressed'))), ['false', 'false', 'false', 'true', 'false']); await bouton.click(); await c.p.waitForSelector('.ag-issue'); assert.equal(M(c).accusation, null);
    // Une partie commence : tant qu'elle ne demande rien, le dossier reste ; dès que c'est à toi, il se range.
    await action(b, { type: 'creer', jeu: 'toz' }); const t = (await attendre(() => b.x.etat.salon, 'toz')).id; for (const j of [a, c]) await action(j, { type: 'rejoindre', salon: t }); await a.p.click('.attente-jeu .ag-entree'); await a.p.waitForSelector('.ag-dossier'); await action(b, { type: 'demarrer' }); await a.p.waitForSelector('[aria-label="Menu de la partie"]', { state: 'attached' }); assert.ok(await a.p.isVisible('.ag-dossier'), 'rien à faire encore : il reste ouvert');
    for (let k = 0; k < 40 && await a.p.isVisible('.ag-dossier'); k++) { for (const j of js) await fetch(base + '/api/action', { method: 'POST', headers: { 'content-type': 'application/json', 'x-jeton': j.jeton }, body: '{"type":"pret"}' }); await dormir(250); } assert.equal(await a.p.evaluate(() => document.body.getAttribute('data-etat')), 'joue'); await a.p.waitForFunction(() => !document.querySelector('.ag-dossier')); await a.p.click('[aria-label="Menu de la partie"]'); await a.p.click('.feuille .ag-entree'); await a.p.waitForSelector('.ag-dossier'); assert.deepEqual(casse, []);
  } finally { for (const j of js) j.x.stop.abort(); await nav.close(); serveur.kill(); }
});
