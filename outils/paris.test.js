// Les paris secrets : ce qui est noté, ce qui ne l'est pas, ce que le devin sait trouver, et ce qui s'affiche.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ouvrir } from '../lib/db.js';
import { profilVierge } from '../lib/memoire.js';
import { bilan, cle, compter, decider, deciderQui, deciderTendance, pronostic, verdict } from '../lib/paris.js';
import { DEFIS } from '../lib/defis.js';
import { JEUX, Salon } from '../lib/salon.js';
import { SalonCree } from '../lib/atelier/salon-cree.js';
import { Moteur } from '../lib/atelier/moteur.js';

const base = () => ouvrir(mkdtempSync(join(tmpdir(), 'laip-paris-')));
const creer = (db, pseudo) => db.creerJoueur({ pseudo, emoji: '🦊', couleur: '#ff6a4d', pin: '1234', majeur: true, boit: false, limite: 0 });
const joueur = (id, x = {}) => ({ id, nom: 'J' + id, pos: 0, profil: profilVierge(), stats: { lus: 0, trahisons: 0 }, ...x });
const lignes = (db, id) => ['de', 'dilemme', 'accuser', 'voie', 'vote', 'symbole', 'croire', 'bluff', 'gage'].flatMap((q) => db.decisions(id, q, 99).map((d) => ({ quoi: q, ...d })));

test('une décision est notée avec son rang, et le pari ne voit que le passé', () => {
  const db = base(), a = joueur(creer(db, 'Ana'), { pos: 4 }), b = joueur(creer(db, 'Bob')), s = { pf: { db }, jeu: 'bete', joueurs: [a, b], manche: 3 };
  for (let i = 0; i < 10; i++) decider(s, a, 'de', ['sage', 'fou'], 'sage');
  assert.equal(decider(s, a, 'de', ['sage', 'fou'], 'fou'), 'sage', 'elle avait parié sur son habitude, pas sur le choix du moment');
  const d = db.decisions(a.id, 'de', 99); assert.equal(d.length, 11); assert.deepEqual(d[10], { choix: 'fou', options: ['sage', 'fou'], contexte: { jeu: 'bete', rang: 'tête', joueurs: 2, manche: 3 } });
  const [p] = db.parisDe(a.id); assert.equal(p.n, 11); assert.equal(p.attendu, 5.5); assert.ok(p.justes >= 9 && p.justes <= 10); assert.deepEqual(db.parisDe(b.id), []); assert.equal(db.parisDe().length, 1);
  db.fermer();
});

test('rien pour un joueur IA, un choix inconnu ou une égalité, et jamais au prix de la partie', () => {
  const db = base(), a = joueur(creer(db, 'Ana')), r = joueur('r1', { bot: true, nom: 'Turbo' }), s = { pf: { db }, jeu: 'bete', joueurs: [a, r] };
  decider(s, r, 'de', ['x', 'y'], 'x'); decider(s, a, 'de', ['x', 'y'], 'z'); decider(s, a, 'de', ['x'], 'x'); deciderTendance(s, a, 'voie', { g: 3, d: 3 }); deciderTendance(s, a, 'voie', { g: 0, d: 0 });
  assert.equal(lignes(db, a.id).length, 0);
  deciderTendance(s, a, 'voie', { g: 3, d: 1 }); deciderQui(s, a, 'vote', [r, joueur(9)], r); assert.deepEqual(lignes(db, a.id).map((x) => x.choix), ['g', 'ia:Turbo']);
  assert.equal(cle({ bot: true, nom: 'Double de Bob', fantomeDe: 7 }), 'double:7', 'aucun prénom dans la base des choix');
  const e = console.error; console.error = () => {}; assert.equal(decider({ ...s, pf: { db: { noterDecision() {}, decisions() { throw new Error('disque plein'); } } } }, a, 'de', ['x', 'y'], 'x'), null); console.error = e;
  assert.equal(decider({ pf: {}, joueurs: [a] }, a, 'de', ['x', 'y'], 'x'), null); db.fermer();
});

test('le devin trouve une habitude liée à la situation, et n’invente rien face au hasard', () => {
  let ok = 0, alea = 0; const O = ['0', '1', '2'], rangs = ['tête', 'milieu', 'queue'], h = [], g = [];
  for (let i = 0; i < 300; i++) {
    const contexte = { rang: rangs[(i * 7 + (i >> 2)) % 3] }, c = String(rangs.indexOf(contexte.rang)), x = O[Math.floor(Math.random() * 3)];
    if (i >= 60) ok += pronostic(h, O, contexte).choix === c; alea += pronostic(g, O, contexte).choix === x; h.push({ choix: c, options: O, contexte }); g.push({ choix: x, options: O, contexte });
  }
  assert.ok(ok > 220, `habitude : ${ok} sur 240`); assert.ok(alea > 60 && alea < 140, `hasard : ${alea} sur 300`);
  assert.equal(pronostic([], ['a', 'b'], {}, { b: 9 }).choix, 'b', 'sans passé, elle suit la table'); assert.ok(['c', 'd'].includes(pronostic([{ choix: 'a', options: ['a', 'b'], contexte: {} }], ['c', 'd']).choix));
});

test('le verdict attend assez de choix et une vraie avance', () => {
  const x = (n, justes, habitude = n / 3, ecart2 = 9) => ({ quoi: 'de', n, justes, attendu: n / 3, variance: n * 2 / 9, habitude, ecart2 });
  assert.equal(verdict(x(19, 19)), 'peu'); assert.equal(verdict(x(60, 24)), 'hasard'); assert.equal(verdict(x(60, 30)), 'anticipe');
  assert.equal(verdict(x(60, 30, 28)), 'habitude', 'deux paris d’avance ne suffisent pas'); assert.equal(verdict(x(60, 57, 57, 0)), 'habitude', 'toujours le même pari que l’habitude : elle n’anticipe rien');
  const b = bilan([x(60, 30), { ...x(5, 5), quoi: 'gage' }]); assert.equal(b.n, 65); assert.equal(b.taux, 54); assert.deepEqual(b.detail.map((d) => [d.nom, d.taux, d.hasard, d.habitude]), [['le dé', 50, 33, 33]]); assert.equal(bilan([]).n, 0);
});

test('le repère de l’habitude ne voit que le passé du joueur, parmi les options du moment', () => {
  const l = (joueur, choix, pari, options = ['a', 'b']) => ({ joueur, quoi: 'q', options, choix, pari, hasard: 1 / options.length });
  const [r] = compter([l(1, 'a', 'b'), l(1, 'a', 'a'), l(1, 'b', 'b'), l(2, 'b', 'b'), l(1, 'c', 'c', ['b', 'c'])]);
  assert.deepEqual(r, { quoi: 'q', joueurs: 2, n: 5, justes: 4, attendu: 2.5, variance: 1.25, habitude: 2, ecart2: 0.25 + 0 + 1 + 0.25 + 1 }); // ½ + 1 + 0 + ½ + 0
  const routine = Array.from({ length: 100 }, (_, i) => l(1, i % 20 === 19 ? 'b' : 'a', 'a')); assert.equal(verdict(compter(routine)[0]), 'habitude');
  const rang = Array.from({ length: 60 }, (_, i) => l(1, i % 2 ? 'a' : 'b', i % 2 ? 'a' : 'b')); assert.equal(verdict(compter(rang)[0]), 'anticipe');
});

test('effacer sa mémoire, ou être supprimé, efface ses décisions et pas celles des autres', () => {
  const db = base(), a = joueur(creer(db, 'Ana')), b = joueur(creer(db, 'Bob')), s = { pf: { db }, joueurs: [a, b], jeu: 'bete' };
  for (const j of [a, b]) decider(s, j, 'de', ['x', 'y'], 'x');
  db.oublier(a.id); assert.equal(db.parisDe(a.id).length, 0); assert.equal(db.parisDe(b.id).length, 1); db.supprimerJoueur(b.id); assert.equal(db.parisDe().length, 0); db.fermer();
});

test('les défis notent les choix de jeu, pas un gage refusé par la minuterie ni une réponse intime', () => {
  const db = base(), [a, b, c] = ['Ana', 'Bob', 'Cléo'].map((n) => joueur(creer(db, n))), s = { pf: { db }, jeu: 'bete', joueurs: [a, b, c], manche: 1, joueur: (id) => [a, b, c].find((j) => j.id === id), nom: String, options: {} };
  DEFIS.dilemme.juger(s, { public: {} }, { [a.id]: { acte: 'trahit' }, [b.id]: { acte: 'partage' } });
  DEFIS.lecture.juger(s, { public: { symboles: ['a', 'b', 'c'] }, secret: { paris: { [a.id]: { choix: 2, confiance: 40 }, [b.id]: { choix: 0 }, [c.id]: { choix: 0 } } } }, { [a.id]: { c: 2 } });
  DEFIS.vote.juger(s, { public: { question: '?' } }, { [a.id]: { v: b.id } });
  DEFIS.bluff.juger(s, { public: { menteur: b.id, annonce: 'haute' }, secret: { carte: 3 } }, { [a.id]: { cru: true } });
  DEFIS.gage.juger(s, { public: { victime: c.id, accepte: false }, absent: true }, {}); assert.equal(lignes(db, c.id).length, 0);
  DEFIS.gage.juger(s, { public: { victime: c.id, accepte: true } }, {});
  assert.deepEqual(lignes(db, a.id).map((x) => [x.quoi, x.choix]), [['dilemme', 'trahit'], ['vote', String(b.id)], ['symbole', '2'], ['croire', 'croit']]);
  assert.equal(db.parisDe(a.id).find((x) => x.quoi === 'symbole').justes, 1, 'le pari montré est celui qui compte'); assert.deepEqual(lignes(db, b.id).map((x) => x.choix), ['partage', 'mensonge']); assert.deepEqual(lignes(db, c.id).map((x) => x.choix), ['accepte']);
  for (const f of ['jamais', 'prefere']) assert.doesNotMatch(String(DEFIS[f].juger), /decider/);
  db.fermer();
});

test('le dé : noté au doigt, ni par la minuterie ni avec le dé pipé', () => {
  const db = base(), ids = [creer(db, 'Ana'), creer(db, 'Bob')], rien = () => {}, pf = { db, bete: db.bete(), salons: new Map(), flux: new Set(), diffuser: rien, evenement: rien, fermerSalon: rien, ia: { preparer: rien, inventer: rien, bilan: rien } };
  const s = new Salon('x', pf, db.joueur(ids[0])); s.entrer(db.joueur(ids[1])); s.demarrer();
  const tour = (auto, pipe) => { clearTimeout(s.minuteur); s.phase = 'tour'; s.pause = null; const j = s.joueur(s.actif); j.pipe = pipe; s.lancer(s.actif, 'fou', auto); return db.decisions(s.actif, 'de', 9).length; };
  assert.equal(tour(true, false), 0); assert.equal(tour(false, true), 0); assert.equal(tour(false, false), 1); s.fermer(); db.fermer();
});

test('un jeu de l’atelier note des choix par ctx.noterChoix, avec une limite', async () => {
  const m = new Moteur(), J = ['1', '2'].map((id) => ({ id, nom: 'J' + id, emoji: '🦊', couleur: '#fff', robot: id === '2' }));
  await m.charger(`const jeu = { creer: () => ({}), action(e, id, a, ctx) { ctx.noterChoix(id, 'risque', ['prudent', 'fou'], a); ctx.noterChoix('2', 'risque', ['a', 'b'], 'a'); ctx.noterChoix(id, 'x', null, 1); }, tic() {}, vue: () => ({}), robot: () => null, fini: () => false, scores: () => ({ 1: 0, 2: 0 }) };`);
  await m.appeler('creer', { graine: 1, joueurs: J }); const r = await m.appeler('action', { id: '1', a: 'fou' }); assert.deepEqual(r.choix, [{ id: '1', quoi: 'risque', options: ['prudent', 'fou'], valeur: 'fou' }]);
  assert.deepEqual((await m.appeler('tic', { dt: 50 })).choix, []); m.fermer();
  const db = base(), a = joueur(creer(db, 'Ana')), b = joueur(creer(db, 'Bob')), s = Object.assign(Object.create(SalonCree.prototype), { pf: { db, trame() {} }, phase: 'cree', jeu: 'cree:x', fiche: { jeu: 'cree:x' }, joueurs: [a, b], decisions: {}, penalites: {} });
  for (let i = 0; i < 70; i++) s.recevoir({ vues: {}, penalites: [], choix: [{ id: String(a.id), quoi: 'viser', options: [String(b.id), 'personne'], valeur: String(b.id) }] });
  s.recevoir({ vues: {}, penalites: [] }); assert.equal(db.parisDe(a.id)[0].n, 60); assert.equal(db.parisDe(a.id)[0].quoi, 'cree:x:viser'); db.fermer();
});

test('chaque jeu livré note au moins un choix', () => {
  const lire = (f) => readFileSync(new URL('../lib/' + f, import.meta.url), 'utf8');
  for (const f of ['salon', 'defis', 'evasion', 'zombies', 'ascenseur', 'spiritueux', 'toz', 'undercover', 'faussenote', 'comptoirs', 'colosse', 'noel', 'wagon', 'carnaval', 'volcan', 'porcelaine', 'comete', 'coquille', 'baston', 'flemme', 'vivante', 'bebe', 'criaturas']) assert.match(lire(f + '.js'), /^import \{[^}]*decider[^}]*\} from '.\/paris.js'/m, f), assert.match(lire(f + '.js'), /\bdecider(?:Qui|Tendance)?\((?:s|this), /, f);
  assert.ok(Object.keys(JEUX).length >= 3);
});
