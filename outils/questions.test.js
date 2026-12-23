// Culture générale : la réserve est propre, rien ne revient trop tôt, et les questions de Claude sont relues avant d'être gardées.
import test from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beteVierge } from '../lib/bete.js';
import { ouvrir } from '../lib/db.js';
import { DEFIS } from '../lib/defis.js';
import { creerIA } from '../lib/ia.js';
import { profilVierge } from '../lib/memoire.js';
import { commande, dejaPosee, enReserve, inedites, piocher, ranger, soigner } from '../lib/questions.js';
import { ESTIMATIONS, QUESTIONS } from '../lib/questions-base.js';

const dossier = () => mkdtempSync(join(tmpdir(), 'laip-questions-'));
function table(noms, d = dossier()) {
  const pf = { bete: beteVierge(), db: ouvrir(d) }, joueurs = noms.map((pseudo) => ({ id: pf.db.creerJoueur({ pseudo, emoji: '🦊', couleur: '#fff', majeur: true, boit: false, limite: 0 }), nom: pseudo, bot: false, profil: profilVierge() }));
  return { pf, joueurs, themesPoses: [], familles: () => ['culture', 'estimation'], humains: () => joueurs, d };
}

test('la réserve livrée : quatre réponses différentes, pas de doublon, des curseurs qui contiennent la réponse', () => {
  assert.ok(QUESTIONS.length >= 400 && ESTIMATIONS.length >= 55);
  const vues = [];
  for (const [cat, diff, texte, ...rep] of QUESTIONS) {
    assert.ok([1, 2, 3].includes(diff) && rep.length === 4 && new Set(rep.map((x) => x.toLowerCase())).size === 4 && rep.every((x) => x && x.length <= 50), cat + ' : ' + texte);
    assert.ok(texte.length <= 140, texte); assert.ok(!vues.includes(texte), 'en double : ' + texte); vues.push(texte);
  }
  for (const [texte, v, , min, max] of ESTIMATIONS) assert.ok(min < v && v < max, texte);
  assert.equal(new Set(enReserve({ db: {} }, 'culture').map((q) => q.cle)).size, QUESTIONS.length);
});

test('aucune répétition avant d’avoir tout vu, même après un redémarrage, et des thèmes qui tournent', () => {
  const a = table(['Ana', 'Bob']), vues = new Set(), cats = [];
  for (let i = 0; i < QUESTIONS.length; i++) {
    if (i === 200) { a.pf.db.fermer(); a.pf.db = ouvrir(a.d); a.themesPoses = []; }
    const q = piocher(a, 'culture', 1 + (i % 3)); assert.ok(!vues.has(q.cle), 'revue trop tôt : ' + q.texte); vues.add(q.cle); cats.push(q.cat);
  }
  for (let i = 0; i < 100; i++) assert.ok(!cats.slice(i + 1, i + 4).includes(cats[i]), 'thème répété trop tôt : ' + cats[i]);
  const premieres = [...vues].slice(0, Math.ceil(QUESTIONS.length / 4)); assert.ok(premieres.includes(piocher(a, 'culture', 2).cle), 'la plus ancienne revient d’abord');
});

test('un nouveau venu ne ramène pas les questions déjà vues par les autres, et oublier son profil efface sa mémoire', () => {
  const a = table(['Ana', 'Bob', 'Cléo']), [ana, bob, cleo] = a.joueurs, vues = new Set();
  for (let i = 0; i < 150; i++) vues.add(piocher({ ...a, joueurs: [ana, bob] }, 'culture', 2).cle);
  for (let i = 0; i < 100; i++) assert.ok(!vues.has(piocher({ ...a, joueurs: [ana, cleo] }, 'culture', 2).cle));
  a.pf.db.oublier(cleo.id); assert.equal(a.pf.db.questionsVues([cleo.id]).size, 0); assert.ok(a.pf.db.questionsVues([ana.id]).size >= 250);
  // Un duel se joue à deux, mais toute la table l'a regardé.
  const q = piocher({ ...a, joueurs: [ana, bob], tous: a.joueurs }, 'culture', 2); assert.ok(a.pf.db.questionsVues([cleo.id]).has(q.cle));
});

test('la difficulté suit la table', () => {
  const m = (v) => { const a = table(['Ana']); let t = 0; for (let i = 0; i < 60; i++) t += piocher(a, 'culture', v).diff; return t / 60; }; const [f, n, d] = [1, 2, 3].map(m);
  assert.ok(f < 2 && n > 1.7 && n < 2.3 && d > 2.3 && f < n && n < d, [f, n, d].join(' '));
});

test('la commande à Claude change à chaque fois et cite ce qui est déjà pris', () => {
  const a = table(['Ana']), textes = new Set(), themes = new Set();
  for (let i = 0; i < 30; i++) { const c = commande(a, 2); assert.equal(new Set(c.lignes.map((l) => l.cat)).size, c.lignes.length, 'huit thèmes différents'); textes.add(c.texte); c.lignes.forEach((l) => themes.add(l.cat)); assert.match(c.texte, /à ne pas reprendre : .{100}/); }
  assert.equal(textes.size, 30); assert.equal(themes.size, new Set(QUESTIONS.map((q) => q[0])).size, 'mêmes thèmes que la réserve');
});

test('une question reformulée est reconnue, une question voisine passe', () => {
  const L = enReserve({ db: {} }, 'culture'), q = (texte, bonne) => ({ cle: texte, texte, bonne });
  assert.ok(dejaPosee(q('Quelle ville est la capitale de l’Australie ?', 'Canberra'), L));
  assert.ok(dejaPosee(q('Dans le Système solaire, quelle planète est la plus grande ?', 'Jupiter'), L));
  assert.ok(!dejaPosee(q('Quelle est la capitale de la Mongolie ?', 'Oulan-Bator'), L));
  assert.ok(!dejaPosee(q('Quelle planète a une Grande Tache rouge ?', 'Jupiter'), L));
});

test('Claude relit sans voir les réponses : fausses, ambiguës et déjà posées sont jetées, les autres restent', async () => {
  const a = table(['Ana', 'Bob']), faux = join(a.d, 'claude');
  const ecrites = { questions: [['Quelle est la capitale de la Mongolie ?', 'Oulan-Bator', 'Astana', 'Lhassa', 'Bichkek'], ['Quelle est la capitale du Pérou ?', 'Cuzco', 'Lima', 'Arequipa', 'Trujillo'], ['Quel fruit est jaune ?', 'La banane', 'Le citron', 'La mirabelle', 'La fraise'], ['Quel est le plus grand océan ?', 'Pacifique', 'Atlantique', 'Indien', 'Arctique'], ['Dans Zelda, comment s’appelle le héros ?', 'Link, pas Zelda', 'Zelda, la princesse', 'Ganon, le roi', 'Epona, le cheval'], ['Lequel de ces proverbes est complet : qui sème le vent ?', 'Récolte la tempête', 'Perd sa place', 'Dort bien', 'Court vite']].map(([texte, bonne, ...f], i) => ({ n: i + 1, texte, bonne, faux: f })), estimations: [{ texte: 'Combien de trous a une flûte à bec, en comptant tout ?', valeur: 8, unite: 'trous', min: 2, max: 20 }, { texte: 'Combien de lunes a la Terre ?', valeur: 9, unite: 'lunes', min: 0, max: 20 }] };
  writeFileSync(faux, `#!${process.execPath}
let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{ let r=${JSON.stringify(ecrites)};
if(s.includes('Relis')){ if(/réponse attendue|"bonne"/.test(s)) process.exit(2); const L=s.split('\\n'),n=(q,m)=>+new RegExp('\\\\((\\\\d)\\\\) '+m).exec(L.find(l=>l.includes(q)))[1];
r={choix:[{n:1,c:n('Mongolie','Oulan')},{n:2,c:n('Pérou','Lima')},{n:3,c:0},{n:4,c:n('océan','Pacifique')},{n:5,c:n('proverbes','Récolte'),defaut:'mal écrite'}],estimations:[{n:1,v:8},{n:2,v:1}]}; }
console.log(JSON.stringify({is_error:false,result:JSON.stringify(r)}))})`); chmodSync(faux, 0o755);
  const avant = process.env.PARTY_CLAUDE; process.env.PARTY_CLAUDE = faux;
  let dit = ''; const log = console.log; console.log = (x) => { dit += x; };
  try { await creerIA(a.pf).questions(a); } finally { console.log = log; if (avant === undefined) delete process.env.PARTY_CLAUDE; else process.env.PARTY_CLAUDE = avant; }
  assert.match(dit, /2 nouvelles questions gardées sur 8/); assert.match(dit, /mal formées 1, réponse différente à la relecture 2, douteuses 1, mal écrites 1, déjà posées 1/);
  assert.deepEqual(a.pf.db.questions('culture').map((q) => q.bonne), ['Oulan-Bator']); assert.deepEqual(a.pf.db.questions('estimation').map((q) => q.valeur), [8]);
  assert.equal(inedites(a, 'culture'), 1); assert.equal(ranger(a.pf, 'culture', a.pf.db.questions('culture')), 0, 'jamais deux fois la même');
});

test('les deux défis donnent un contenu complet, sans la réponse', () => {
  const a = table(['Ana', 'Bob']); a.themesPoses = [];
  for (let i = 0; i < 40; i++) {
    const c = DEFIS.culture.creer(a); assert.equal(c.public.choix.length, 4); assert.ok(c.secret.bonne >= 0 && c.public.question && c.public.categorie); assert.ok(!('bonne' in c.public));
    const e = DEFIS.estimation.creer(a); assert.ok(e.public.min < e.secret.valeur && e.secret.valeur < e.public.max && !('valeur' in e.public));
  }
});

test('la forme : pas d’explication dans les choix, pas d’unité après une année, pas de date posée deux fois', () => {
  const q = (texte, bonne, ...faux) => ({ texte, bonne, faux }), e = (texte, valeur, unite) => ({ texte, valeur, unite, min: 0, max: 3000 });
  assert.equal(soigner('culture', q('Qui est le héros ?', 'Link, pas Zelda', 'Ganon', 'Epona', 'Midona')), null);
  assert.equal(soigner('culture', q('Pourquoi le flamant est-il rose ?', 'À cause des crevettes qu’il mange', 'Le soleil', 'Le froid', 'Le sel')), null);
  assert.equal(soigner('culture', q('Quel instrument ressemble à un violon alto ?', 'Violon', 'Tuba', 'Flûte', 'Harpe')), null);
  assert.ok(soigner('culture', q('Quel est le plus grand océan ?', 'Pacifique', 'Atlantique', 'Indien', 'Arctique')));
  assert.equal(soigner('estimation', e('En quelle année Pong est-il sorti ?', 1972, 'année')).unite, ''); assert.equal(soigner('estimation', e('Combien d’années vit un corbeau ?', 15, 'ans')).unite, 'ans');
  const a = table(['Ana']); assert.equal(ranger(a.pf, 'estimation', [e('En quelle année le mur de Berlin est-il tombé ?', 1989, '')]), 0, 'déjà dans les questions à choix');
  a.pf.db.ajouterQuestion('culture', { cle: 'vieille', cat: 'Jeux vidéo', diff: 1, ia: true, ...q('Qui est le héros ?', 'Link, pas Zelda', 'Ganon', 'Epona', 'Midona') }); assert.ok(!enReserve(a.pf, 'culture').some((x) => x.cle === 'vieille'), 'une ancienne question mal formée ne sort plus');
});
