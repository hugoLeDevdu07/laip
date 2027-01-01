// Ce que la Bête fait aux joueurs : chaque caprice, chaque règle, les bons prénoms, et des commentaires partagés entre tous.
import test from 'node:test';
import assert from 'node:assert/strict';
import { beteVierge, corps, corpsNeuf, cout, FOLIES, folie, grandir, orienter, regleAuHasard, stade, STADES, CIBLES, DECLENCHEURS, EFFETS, FILTRES, observer, validerRegle, vueBete } from '../lib/bete.js';
import { DEFIS } from '../lib/defis.js';
import { choisirSujets, creerIA } from '../lib/ia.js';
import { profilVierge } from '../lib/memoire.js';
import { Salon } from '../lib/salon.js';

const rien = () => {}, H = (n) => Math.floor(Math.random() * n), NOMS = ['Ana', 'Léa', 'Zoé', 'Max', 'Ines', 'Tom', 'Eva', 'Noé'];
const plateforme = () => ({ bete: beteVierge(), diffuser: rien, evenement: rien, fermerSalon: rien, ia: { preparer: rien, inventer: rien, bilan: rien }, db: { memoriser: rien, reglage: () => null, enregistrerPartie: () => 1, ajouterLecon: rien } });
function partie(n = 4, options = {}) {
  const j = (i) => ({ id: i + 1, pseudo: NOMS[i], emoji: 'x', couleur: '#fff', memoire: profilVierge(), majeur: true, boit: true, limite: 1 }), s = new Salon('x', plateforme(), j(0));
  for (let i = 1; i < n; i++) s.entrer(j(i)); Object.assign(s.options, options);
  return Object.assign(s, { minuter(sec, suite) { this.suite = suite; }, nbCases: 40, plateau: Array(40).fill('culture'), manche: 1, ordre: 0, actif: 1 });
}
function jugee(s, fam, format, reps, plus = {}) {
  const D = DEFIS[fam], ids = Object.keys(reps).map(Number);
  s.defi = { fam, format, participants: ids, equipes: null, total: 1, manche: 1, cumul: {}, reps: {}, paris: {}, plaisir: {}, cotes: Object.fromEntries(s.joueurs.map((j) => [j.id, 2])), ...plus }; s.defi.d = D.creer(s.arene(), s.joueurs[0]);
  for (const i of ids) s.defi.reps[i] = { t: 1000, ...reps[i] }; s.phase = 'defi'; s.juger();
}

test('chaque caprice touche les joueurs qu’il nomme, et eux seuls', () => {
  const vus = {};
  for (let k = 0; k < 4000; k++) {
    const s = partie(3 + (k % 4), { alcool: k % 2 === 0 }); s.manche = 5; s.dernierCaprice = null;
    for (const j of s.joueurs) { j.pos = H(34); if (H(5) === 0) j.bouclier = true; }
    const avant = s.joueurs.map((j) => ({ ...j })), tete = Math.max(...avant.map((j) => j.pos)), der = Math.min(...avant.map((j) => j.pos)); s.caprice(); vus[s.evt.type] = (vus[s.evt.type] || 0) + 1;
    const { type, ids, texte } = s.evt;
    s.joueurs.forEach((j, i) => {
      const a = avant[i], d = j.pos - a.pos;
      if (!ids.includes(j.id)) assert.equal(d, 0, `${type} a déplacé quelqu'un qu'il ne nomme pas`);
      if (['faim', 'cadeau', 'tempete'].includes(type)) assert.equal(texte.includes(j.nom), ids.includes(j.id), texte);
      if (type === 'faim' && ids.includes(j.id)) { assert.equal(a.pos, tete); assert.equal(d, a.bouclier ? 0 : -3); assert.equal(/carapace/.test(texte), a.bouclier); assert.ok(!a.bouclier || !j.bouclier); }
      if (type === 'cadeau' && ids.includes(j.id)) { assert.equal(a.pos, der); assert.equal(d, 2); assert.equal(j.cartes.length, 1); }
      if (type === 'seisme') assert.ok(d === 0 ? a.bouclier || a.pos === 0 || a.pos === 1 : Math.abs(d) <= 2, `${a.pos} ${d}`);
      if (type === 'tournee') assert.equal(s.verres.filter((v) => v.id === j.id).length, 1);
    });
    if (type === 'tempete') { const [a, b] = ids.map((i) => s.joueur(i)), [x, y] = ids.map((i) => avant.find((q) => q.id === i)); assert.deepEqual([a.pos, b.pos], [y.pos, x.pos]); }
    if (type === 'oeufs') { assert.equal(s.oeufs.length, 4); for (const o of s.oeufs) { assert.ok(o > der && o > tete - 9 && o !== tete, `œuf en ${o}, meneur en ${tete}`); if (o > tete) assert.ok(tete - der < 5 && o <= tete + 4, `œuf devant : ${o}, ${tete}, ${der}`); } const j = s.joueur(avant.find((x) => x.pos === der).id); j.cartes = []; j.bouclier = false; s.bouger(j, Math.min(...s.oeufs) - j.pos); assert.ok(j.cartes.length || j.bouclier); assert.equal(s.oeufs.length, 3); }
  }
  assert.deepEqual(Object.keys(vus).sort(), ['cadeau', 'faim', 'oeufs', 'seisme', 'tempete', 'tournee']);
});
test('les règles inventées agissent sur la bonne cible, sans boucle ni sortie de plateau', () => {
  for (const quand in DECLENCHEURS) for (const filtre in FILTRES) for (const cible in CIBLES) for (const effet in EFFETS) {
    const s = partie(4), r = validerRegle({ nom: 'r', quand, filtre, cible, effet, valeur: 2 }), P = [10, 20, 5, 12]; s.joueurs.forEach((j, i) => { j.pos = P[i]; }); s.regles = [r];
    const j = s.joueurs[H(4)], avant = s.joueurs.map((x) => x.pos), actif = filtre === 'toujours' || (filtre === 'si_en_tete' ? j.pos === 20 : j.pos === 5); s.declencher(quand, j); s.declencher('autre', j);
    const D = s.joueurs.map((x, i) => x.pos - avant[i]); assert.ok(s.joueurs.every((x) => x.pos >= 0 && x.pos <= 40));
    if (!actif) { assert.ok(D.every((d) => !d)); continue; }
    const c = { lui: j, tete: s.joueurs[1], dernier: s.joueurs[2], voisin: s.joueurs[(s.joueurs.indexOf(j) + 1) % 4] }[r.cible], i = s.joueurs.indexOf(c);
    if (c && effet === 'avance') assert.equal(D[i], 2); if (c && effet === 'recule') assert.equal(D[i], -2); if (r.cible === 'tous' && effet === 'avance') assert.deepEqual(D, [2, 2, 2, 2]);
    if (c && effet === 'vole' && c !== j) { assert.equal(D[i], -2); assert.equal(D[s.joueurs.indexOf(j)], 2); }
    if (c && effet === 'bouclier') assert.ok(c.bouclier); if (c && effet === 'carte') assert.equal(c.cartes.length, 1); if (c && effet === 'penalite') assert.equal(s.evenements.length, 1);
  }
});
test('les griffes : défi solo, contre la Bête, avec ses propres gains', () => {
  for (const ok of [true, false]) { const s = partie(4, { alcool: true }); for (const j of s.joueurs) j.pos = 10; jugee(s, 'clic', 'solo', { 2: { n: ok ? 90 : 5 } }, { piege: true }); assert.equal(s.joueur(2).pos, 10 + (ok ? 6 : -3)); assert.equal(s.verres.filter((v) => v.id === 2).length, ok ? 0 : 1); assert.match(s.resultat.titre, /Léa/); }
});
test('le bon prénom : meilleur en équipe, tour après un départ, bandeau, menteur silencieux', () => {
  for (let k = 0; k < 60; k++) {
    const s = partie(4); jugee(s, 'equilibre', k % 2 ? 'equipes' : 'collectif', { 1: { p: 60 }, 2: { p: 55 }, 3: { p: 95 }, 4: { p: 90 } }, { equipes: k % 2 ? [[1, 3], [2, 4]] : null });
    assert.deepEqual(s.joueurs.map((j) => j.stats.premiers), [0, 0, 1, 0]);
  }
  const s = partie(4); s.phase = 'resultat'; s.ordre = 2; s.actif = 3; s.defi = { participants: [1, 2, 3, 4], d: { public: {} } }; s.sortir(1); s.prochainTour(); assert.equal(s.nom(s.actif), 'Max', 'personne ne saute son tour');
  s.lancer(s.actif, 'normal'); s.annoncer(); assert.equal(s.parole, '', '« À toi, Max » ne reste pas pendant le mini-jeu');
  const m = partie(3); m.defi = { fam: 'bluff', participants: [1, 2, 3], reps: {}, cumul: {}, d: DEFIS.bluff.creer(m, m.joueurs[0]) }; m.phase = 'defi'; DEFIS.bluff.auto.agir(m, m.defi.d); assert.equal(m.defi.d.public.annonce, null, 'le jeu n’annonce rien à la place du joueur');
  const L = DEFIS.bluff.juger(m, m.defi.d, {}).lignes; assert.equal(L[1].gain, 0); assert.equal(L[2].gain, 2);
});
test('Menteur : la carte affichée, sa moitié et le verdict disent la même chose', () => {
  for (let k = 0; k < 400; k++) for (const annonce of ['haute', 'basse']) {
    const s = partie(3), d = DEFIS.bluff.creer(s, s.joueurs[0]), c = d.prive[1].carte; d.public.annonce = annonce; const r = DEFIS.bluff.juger(s, d, { 1: { annonce }, 2: { cru: true }, 3: { cru: false } }), haute = c >= 6;
    assert.equal(r.revele.carte, c); assert.equal(r.revele.sorte, haute ? 'haute' : 'basse'); assert.equal(r.lignes[2].gain, (annonce === 'haute') === haute ? 4 : 0); assert.equal(r.lignes[3].gain, (annonce === 'haute') === haute ? 0 : 4); assert.match(r.titre, new RegExp(`était ${c}, donc ${haute ? 'haute' : 'basse'}`));
  }
});
test('Dilemme : une trahison envoyée par un téléphone compte vraiment', () => {
  const s = partie(4); s.phase = 'defi'; s.debutDefi = Date.now(); s.defi = { fam: 'dilemme', participants: [1, 2, 3, 4], reps: {}, d: DEFIS.dilemme.creer() }; s.repondre(1, { t: 'trahit' }); for (const i of [2, 3, 4]) s.repondre(i, { t: 'partage' }); clearTimeout(s.minuteur);
  const L = DEFIS.dilemme.juger(s, s.defi.d, s.defi.reps).lignes; assert.equal(L[1].gain, 4); assert.equal(L[1].texte, 'a trahi'); assert.equal(L[2].gain, 1);
});

// Une soirée simulée : l'hôte a un long passé, les autres sont nouveaux. Le faux modèle parle du premier joueur de la liste, comme le ferait un petit modèle.
export async function soirees(N, joueurs = 5) {
  const mots = Object.fromEntries(NOMS.slice(0, joueurs).map((n) => [n, 0])), fins = { ...mots }, moteur = { ...mots };
  for (let k = 0; k < N; k++) {
    const s = partie(joueurs), hote = s.joueurs[0]; hote.profil.parties = 30; for (const t in hote.profil.traits) hote.profil.traits[t] = { v: 0.8, n: 40 };
    const vrai = globalThis.fetch; globalThis.fetch = async (u, o) => { if (String(u).endsWith('/models')) return { ok: true, json: async () => ({ data: [{ id: 'qwen' }] }) }; const t = JSON.parse(o.body).messages[0].content, j = (t.match(/eux seuls : ([^.]*)\./) || [])[1]; const x = j ? { lecons: j.split(', ').map((a) => ({ joueur: a, phrase: 'tu surprends.' })) } : { observation: `${(t.match(/remarqué chez (J\d)/) || t.match(/(J\d) :/))[1]} m’étonne.`, regles: [0, 1].map((i) => ({ nom: 'r' + i, quand: 'gagne', filtre: 'toujours', cible: 'lui', effet: 'avance', valeur: 1 + i })) }; return { ok: true, status: 200, json: async () => ({ choices: [{ message: { content: JSON.stringify(x) } }] }) }; };
    try {
      s.pf.db.reglage = (c) => (c === 'ia' ? { claude: false, local: true } : null); const ia = creerIA(s.pf); s.debut = 1;
      for (let m = 1; m <= 12; m++) {
        s.manche = m; const n = Object.fromEntries(s.joueurs.map((j) => [j.id, { n: 20 + H(70) }])), chances = Object.fromEntries(s.joueurs.map((j) => [j.id, 0.2 + Math.random() * 0.6])); jugee(s, 'clic', 'tous', n, { chances });
        if (m % 3 === 0) { ia.inventer(s); for (let i = 0; i < 40 && !s.iaReserve.mutation; i++) await new Promise((o) => setImmediate(o)); assert.ok(s.iaReserve.mutation); if (m % 6 === 0) s.iaReserve.mutation = null; const la = !!s.iaReserve.mutation; s.muter(); const q = s.joueurs.filter((j) => s.mutation.observation.includes(j.nom)); for (const j of q) (la ? mots : moteur)[j.nom]++; }
      }
      s.partieId = 1; s.pf.db.ajouterLecon = (a, id) => { fins[s.nom(id)]++; }; s.classement = s.joueurs.map((j) => ({ id: j.id })); for (const j of s.joueurs) j.profil.journal = [{}]; const but = Object.values(fins).reduce((a, b) => a + b, 0); ia.bilan(s); for (let i = 0; i < 40 && Object.values(fins).reduce((a, b) => a + b, 0) === but; i++) await new Promise((o) => setImmediate(o));
    } finally { globalThis.fetch = vrai; }
  }
  return { mots, moteur, fins };
}
test('la Bête commente tout le monde, pas surtout l’hôte', async () => {
  const R = await soirees(150); for (const [quoi, t] of Object.entries(R)) { const n = Object.values(t).reduce((a, b) => a + b, 0); console.log(`${quoi} : ` + Object.entries(t).map(([k, v]) => `${k} ${Math.round(v / n * 100)} %`).join(', ')); assert.ok(n > 100); for (const k in t) assert.ok(t[k] / n > 0.1 && t[k] / n < 0.32, `${quoi} ${k} ${t[k] / n}`); }
});
test('les plus surprenants d’abord, puis les autres', () => {
  const s = partie(4); s.manche = 6; s.faits = [{ id: 3, manche: 6, force: 1.4, texte: '{nom} a gagné.', bon: true }]; let n = 0; for (let i = 0; i < 200; i++) if (choisirSujets(s, 1)[0].id === 3) n++; assert.equal(n, 200); s.joueur(3).commente = 4; n = 0; for (let i = 0; i < 200; i++) if (choisirSujets(s, 1)[0].id === 3) n++; assert.equal(n, 0);
  const o = observer(s.joueurs, 40, s.faits); assert.ok(o.texte);
});

const total = (g) => ['yeux', 'cornes', 'tentacules', 'piquants', 'dents', 'taches', 'lunes', 'flammes'].reduce((n, k) => n + (g[k] || 0), 0);
test('la Bête grandit vite au début, puis chaque stade dure environ deux fois plus que le précédent, sans rien perdre', () => {
  const b = beteVierge(), arrivees = []; let avant = total(b.genes), chemin = 0, gouttes = 0;
  while (stade(b) < STADES.length - 1) {
    const k = stade(b), r = grandir(b); gouttes++; assert.ok(total(b.genes) >= avant); avant = total(b.genes); assert.ok(b.seve >= 0 && b.seve < cout(b.generation));
    const x = stade(b) + vueBete(b).avance; assert.ok(x > chemin, 'chaque goutte se voit'); chemin = x; if (stade(b) > k) { assert.equal(r.stade, STADES[stade(b)].nom); arrivees.push(gouttes); }
    if (stade(b) < 6) assert.ok(!b.genes.lunes && !b.genes.flammes, 'lunes et flammes attendent Légende');
  }
  assert.deepEqual(arrivees, [3, 12, 24, 48, 92, 182, 362, 726, 1446]); const duree = arrivees.map((x, i) => x - (arrivees[i - 1] || 0)); duree.slice(3).forEach((d, i) => assert.ok(d / duree[i + 2] > 1.7 && d / duree[i + 2] < 2.2));
  assert.equal(vueBete(b).avance, 1); assert.equal(vueBete(b).suivant, null); for (let i = 0; i < 60000; i++) grandir(b); assert.equal(total(b.genes), 76); assert.equal(stade(b), 9);
  const neuf = corpsNeuf(b), garde = corps(b), g = { a: 1 }; Object.assign(b, { gouts: g, parties: 12, vus: ['x'] }, neuf); assert.equal(stade(b), 0); assert.equal(b.parties, 12); assert.equal(b.gouts, g); assert.deepEqual(b.vus, ['x']); Object.assign(b, garde); assert.equal(stade(b), 9); assert.equal(total(b.genes), 76);
});
test('une Bête d’avant la nouvelle courbe garde son stade et ses organes', () => {
  const anciens = [1, 3, 6, 10, 16, 24, 34];
  for (let n = 1; n < 120; n++) {
    const b = { ...beteVierge(), generation: n, seve: 5 }, ancien = anciens.filter((d) => n >= d).length - 1, organes = total(b.genes); if (n % 2) delete b.seve; assert.ok(stade(b) >= ancien); assert.ok(n >= 46 || stade(b) === ancien);
    const v = vueBete(b); assert.ok(v.avance >= 0 && v.avance <= 1); for (let i = 0; i < 100; i++) grandir(b); assert.ok(total(b.genes) >= organes && b.generation > n && Number.isFinite(b.seve));
  }
});
test('la Bête aide un peu le bas du classement et freine un peu le haut', () => {
  for (const effet of Object.keys(EFFETS)) for (const cible of Object.keys(CIBLES)) for (const filtre of Object.keys(FILTRES)) {
    const r = orienter({ nom: 'r', quand: 'gagne', filtre, cible, effet, valeur: 1 }), bon = ['avance', 'carte', 'bouclier'].includes(effet); assert.ok(validerRegle(r));
    if (['tete', 'dernier'].includes(cible)) assert.equal(r.cible, bon ? 'dernier' : 'tete'); else assert.equal(r.cible, cible);
    if (cible === 'lui' && filtre !== 'toujours') assert.equal(r.filtre, bon || effet === 'vole' ? 'si_dernier' : 'si_en_tete');
  }
  for (let i = 0; i < 3000; i++) { const r = regleAuHasard(); assert.ok(!(['recule', 'vole', 'penalite'].includes(r.effet) && r.cible === 'dernier') && !(['avance', 'carte', 'bouclier'].includes(r.effet) && r.cible === 'tete'), r.texte); }
  const seisme = (pos) => { const t = pos.map(() => 0); let n = 0; while (n < 4000) { const s = partie(4); s.joueurs.forEach((j, i) => { j.pos = pos[i]; }); s.caprice(); if (s.evt.type !== 'seisme') continue; n++; s.joueurs.forEach((j, i) => { t[i] += j.pos - pos[i]; assert.ok(Math.abs(j.pos - pos[i]) <= 2); }); } return t.map((x) => x / n); };
  const g = seisme([24, 16, 14, 6]); assert.ok(g[0] < -0.9 && g[0] > -1.4 && g[3] > 0.9 && g[3] < 1.4 && Math.abs(g[1] + g[2]) < 0.3, g.join(' ')); assert.ok(seisme([10, 10, 10, 10]).every((x) => Math.abs(x) < 0.12), 'table groupée : rien ne change');
});
test('presque toujours chacun pour soi : les autres formats restent rares et ne se suivent jamais', () => {
  for (const n of [2, 3, 4, 8]) {
    const s = partie(n); let rares = 0, avant = -99; for (let m = 1; m <= 20000; m++) { s.manche = m; const f = s.choisirFormat(DEFIS.culture, s.joueurs[0]); if (f === 'tous') continue; rares++; assert.ok(m > 2 && m - avant > 4); assert.ok(n > 3 || f !== 'equipes'); assert.ok(n > 2 || f === 'collectif'); avant = s.dernierRare = m; }
    assert.ok(rares > 200 && rares / 20000 < 0.08, `${n} joueurs : ${rares}`);
  }
  const s = partie(8); for (let m = 1; m < 200; m++) { s.manche = m; s.attaquer(); assert.equal(s.attaques.length, 1, 'une seule case griffée à la fois'); }
});
test('chaque règle apporte une folie, jamais deux fois la même en neuf règles', () => {
  const vues = [], suite = Array.from({ length: 300 }, () => folie(vues)); suite.forEach((f, i) => { assert.ok(f in FOLIES); assert.ok(!suite.slice(Math.max(0, i - 8), i).includes(f)); });
  const s = partie(4); s.mutation = { votes: {}, choix: [validerRegle({ nom: 'r', quand: 'gagne', filtre: 'toujours', cible: 'lui', effet: 'avance', valeur: 1 }), null], ia: false }; s.mutation.choix[1] = s.mutation.choix[0]; s.adopter(); assert.equal(s.phase, 'regle'); assert.ok(s.vue(1).folie in FOLIES); assert.equal(s.vue(1).nouvelle.folie.length, 2);
});

test('la Bête ne grandit que si un vrai joueur est là', () => {
  const R = validerRegle({ nom: 'r', quand: 'gagne', filtre: 'toujours', cible: 'lui', effet: 'avance', valeur: 1 });
  const jouer = (tours, geste, connecte = () => true) => { const s = partie(4); for (let m = 1; m <= tours; m++) { s.manche = m; s.joueurs.forEach((j) => { j.connecte = connecte(m); }); if (geste(m)) s.present(); s.compterPresence(); if (m % 3 === 0) { s.mutation = { votes: {}, choix: [R, R] }; s.adopter(); } } const b = s.pf.bete; return b.generation === 1 ? b.seve : cout(1) + b.seve; };
  assert.equal(jouer(9, () => false), 0, 'personne ne joue'); assert.equal(jouer(9, () => true, () => false), 0, 'téléphones fermés'); assert.ok(Math.abs(jouer(6, () => true) - 2) < 0.01);
  assert.ok(Math.abs(jouer(6, (m) => m % 2 === 1) - 2) < 0.01, 'regarder un tour sur deux compte'); assert.ok(Math.abs(jouer(9, (m) => m === 1) - 2 / 3) < 0.01, 'abandonnée après le premier tour');
  const s = partie(2); s.joueurs.forEach((j) => { j.connecte = true; }); s.manche = 12; s.present(); s.phase = 'fin'; s.rejouer(); s.manche = 1; s.compterPresence(); assert.ok(!s.toursJoues, 'les gestes de la partie d’avant ne comptent plus');
});
