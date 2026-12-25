// Le Marathon : programme, longueur, joker, finale, grands jeux, départs, pauses, et des séries entières pour chaque réglage.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as dormir } from 'node:timers/promises';
import { serie } from './marathon-mesures.js';
const { DEFIS } = await import('../lib/defis.js'), { JEUX, Salon } = await import('../lib/salon.js'), { cases, JOKER, MARATHON, moyenne } = await import('../lib/equilibre.js');
const { beteVierge } = await import('../lib/bete.js'), { profilVierge } = await import('../lib/memoire.js'), { enPoints, grands, LONGUEURS, minijeux } = await import('../lib/marathon.js');

const rien = () => {}, regles = {}, erreurs = [], dire = console.error; console.error = (...a) => { erreurs.push(a.map((x) => (x && x.stack) || x).join(' ')); dire(...a); };
test.afterEach(() => assert.deepEqual(erreurs.splice(0), [], 'une erreur a été rattrapée en route'));
function table(n, options = {}) { // un marathon à l'arrêt, piloté à la main
  const pf = { bete: beteVierge(), evenement: rien, trame: rien, fermerSalon: rien, diffuser: rien, db: { reglage: (k, v) => (v === undefined ? regles[k] ?? null : void (regles[k] = structuredClone(v))), memoriser: rien, enregistrerPartie: () => 1 }, ia: { preparer: rien, inventer: rien, bilan: rien } };
  const j = (id) => ({ id, pseudo: 'J' + id, emoji: '🦊', couleur: '#fff', memoire: profilVierge(), majeur: true, boit: true, limite: 1 });
  const s = new Salon('x', pf, j(1)); for (let i = 2; i <= n; i++) s.entrer(j(i)); s.joueurs.forEach((x) => (x.mouvement = true));
  delete regles.marathon; s.regler({ jeu: 'marathon' }); s.regler(options); s.neuf = j; return s;
}
const stop = (s) => { s.fermer(); };

test('les textes parlent de points, jamais de cases', () => {
  for (const f of minijeux()) for (const alcool of [true, false]) {
    const D = DEFIS[f], c = typeof D.consigne === 'function' ? D.consigne({ alcool }) : D.consigne, t = enPoints(c);
    assert.ok(!/\bcases?\b|\bavance|\brecul/i.test(t), f + ' : ' + t);
    assert.deepEqual(t.match(/\d+/g), c.match(/\d+/g), 'un chiffre a changé : ' + t);
  }
  assert.equal(enPoints('Le premier avance de 4 cases, le dernier reste sur place.'), 'Le premier gagne 4 points, le dernier ne marque rien.');
  assert.equal(enPoints('Les autres avancent de 3, ou de 4 à deux.'), 'Les autres gagnent 3 points, ou 4 à deux.');
  assert.equal(enPoints('il recule d’une case'), 'il perd un point');
});

test('le joker et la finale ne changent pas l’espérance d’un joueur moyen', () => {
  for (let n = 2; n <= 12; n++) {
    const g = Array.from({ length: n }, (_, i) => cases(i + 1, n)), m = moyenne(g), avec = moyenne(g.map((x) => x * JOKER.fois - JOKER.mise));
    assert.ok(Math.abs(m - 2) <= 0.2, `${n} joueurs : ${m}`); assert.ok(Math.abs(avec - m) <= 0.2, `joker à ${n} joueurs : ${avec} contre ${m}`);
  }
  assert.equal(moyenne([4, 0].map((x) => x * JOKER.fois - JOKER.mise)), 2, 'en équipes aussi');
});

test('un joker par tranche, seulement avant une épreuve classée', () => {
  const s = table(4, { serie: { longueur: 'e10', choix: 'perso', manches: 'une' } }); s.reglages.jeux = ['chrono', 'bluff']; s.reglages.ordre = 'fixe';
  s.demarrer(); assert.equal(s.phase, 'programme'); s.lancerEpreuve(); assert.equal(s.defi.fam, 'chrono'); 
  s.miser(1); s.miser(2); s.miser(2); assert.deepEqual([...s.mises], [1], 'une deuxième touche reprend le joker');
  assert.equal(s.vue(1).marathon.jokerLibre, true); s.jouerDefi(); s.miser(3); assert.equal(s.mises.size, 1, 'trop tard une fois l’épreuve lancée');
  const cible = s.defi.d.public.cible * 1000; [1, 2, 3, 4].forEach((i) => s.repondre(i, { ms: cible + i * 300 })); s.juger();
  if (s.defi.manche < s.defi.total) assert.fail('une seule manche attendue');
  assert.deepEqual(s.joueurs.map((j) => j.pos), [6, 3, 1, 0]); assert.equal(s.vue(1).marathon.jokerLibre, false);
  s.prochainTour(); assert.equal(s.defi.fam, 'bluff'); s.miser(2); assert.equal(s.mises.size, 0, 'pas de joker sur un bluff');
  // Dernier avec son joker : on perd la mise, et le score peut passer sous zéro.
  s.faites = 5; s.etapeA = 5; s.prochainTour();  if (s.defi.fam !== 'chrono') { s.passer();  } assert.equal(s.defi.fam, 'chrono'); s.miser(1); s.miser(4); assert.deepEqual([...s.mises], [1, 4], 'nouvelle tranche, nouveau joker');
  s.jouerDefi(); const c2 = s.defi.d.public.cible * 1000; [2, 3, 1, 4].forEach((i, k) => s.repondre(i, { ms: c2 + k * 300 })); s.juger();
  assert.equal(s.joueur(4).pos, -2); stop(s);
});

test('passer une épreuve ne la compte pas et rend le joker', () => {
  const s = table(3, { serie: { choix: 'perso' } }); s.reglages.jeux = ['chrono', 'equilibre']; s.demarrer(); s.lancerEpreuve(); const avant = s.defi.fam; s.miser(1); assert.equal(s.mises.size, 1);
  assert.throws(() => s.action(2, { passer: true }), /hôte/); s.action(1, { passer: true });
  assert.equal(s.faites, 0); assert.equal(s.numeroEpreuve, 1); assert.notEqual(s.defi.fam, avant); assert.equal(s.vue(1).marathon.jokerLibre, true); stop(s);
});

test('le sac : tout passe avant qu’un jeu revienne, et l’ordre choisi est respecté', () => {
  const s = table(5, { serie: { longueur: 'e40' } }); s.demarrer(); const pool = s.choisis().filter((k) => s.jouable(k)), vus = [];
  for (let i = 0; i < pool.length * 3; i++) { const k = s.suivant(); s.derniere = k; vus.push(k); }
  for (let t = 0; t < 3; t++) assert.equal(new Set(vus.slice(t * pool.length, (t + 1) * pool.length)).size, pool.length);
  for (let i = 1; i < vus.length; i++) assert.notEqual(vus[i], vus[i - 1]);
  assert.ok(!vus.includes('destin'));
  Object.assign(s.reglages, { choix: 'perso', ordre: 'fixe', jeux: ['bombe', 'culture', 'dessin'] }); s.curseur = 0;
  assert.deepEqual([1, 2, 3, 4].map(() => s.suivant()), ['bombe', 'culture', 'dessin', 'bombe']); stop(s);
  const t = table(2, { serie: { choix: 'perso' } }); t.reglages.jeux = ['imposteur']; assert.throws(() => t.demarrer(), /ne se joue à 2/); t.reglages.jeux = []; assert.throws(() => t.demarrer(), /au moins un jeu/); stop(t);
});

test('les réglages se retiennent et refusent n’importe quoi', () => {
  const s = table(3); s.regler({ serie: { longueur: 'constructor', choix: 'x', manches: '__proto__', jeu: 'nimporte', grands: 1 } });
  assert.deepEqual({ ...s.reglages }, { longueur: 'e10', choix: 'surprise', ordre: 'hasard', manches: 'jeu', grands: false, jeux: [] });
  s.regler({ serie: { jeu: 'bombe' } }); s.regler({ serie: { jeu: 'evasion' } }); s.regler({ serie: { jeu: 'bombe' } }); assert.deepEqual(s.reglages.jeux, ['evasion']); assert.deepEqual(regles.marathon.jeux, ['evasion']);
  s.regler({ serie: { tout: true } }); assert.equal(s.reglages.jeux.length, minijeux().length); stop(s);
});

const joue = (o) => { const vu = { phases: new Set(), fams: [], formats: new Set(), manches: [], etapes: [], finales: [], vedettes: {} }; return serie({ ...o, surCree(s) {
  const etape = s.etape, noter = s.noterEpreuve; s.etape = function (f) { vu.etapes.push(this.faites); return etape.call(this, f); };
  s.noterEpreuve = function (...a) {
    noter.apply(this, a); const grand = !this.defi, L = this.resultat.lignes; vu.fams.push(grand ? this.grand : this.defi.fam); if (!grand) { vu.formats.add(this.defi.format); vu.manches.push([this.defi.fam, this.defi.total]); } if (this.finale) vu.finales.push(this.faites);
    for (const j of this.joueurs) assert.equal(L[j.id].gain, ((L[j.id].joker ? L[j.id].base * 2 - 2 : L[j.id].base || 0)) * (this.finale || grand ? 2 : 1));
  };
}, surEtat(s) {
  vu.phases.add(s.phase); for (const j of s.joueurs) { const v = s.vue(j.id); JSON.stringify(v); if (v.defi) { assert.equal(v.defi.secret, undefined); if (s.phase === 'intro') assert.deepEqual(v.defi.public, {}, 'le contenu fuite avant l’heure'); } } s.vue(null);
} }).then((s) => ({ s, vu })); };

test('des séries entières, pour chaque longueur, chaque choix et de 2 à 12 joueurs', async () => {
  const cas = [];
  for (const [i, longueur] of ['e5', 'e10', 'e20', 'e40'].entries()) for (const [k, choix] of ['surprise', 'nerveux', 'masques', 'perso'].entries()) for (const joueurs of [2, 3, 5, 12])
    cas.push({ joueurs, serie: { longueur, choix, manches: ['une', 'jeu', 'longues'][(i + k) % 3], jeux: ['reflexe', 'dessin', 'clic', 'bombe', 'bluff'], ordre: k % 2 ? 'fixe' : 'hasard' }, options: { alcool: k % 2 === 0, corse: i % 2 === 0, rythme: 'vif' } });
  const R = []; for (let i = 0; i < cas.length; i += 16) R.push(...await Promise.all(cas.slice(i, i + 16).map(async (c) => ({ c, ...(await joue(c)) }))));
  for (const { c, s, vu } of R) {
    const b = LONGUEURS[c.serie.longueur].epreuves, F = Math.round(b * MARATHON.finale), nom = JSON.stringify(c.serie) + c.joueurs;
    assert.equal(s.faites, b, nom); assert.equal(s.classement.length, c.joueurs); assert.equal(s.manche, b);
    assert.ok(vu.finales.every((n) => n > b - F) , nom + vu.finales); assert.ok(vu.etapes.includes(b - F), 'la finale est annoncée : ' + vu.etapes);
    for (let i = 1; i < vu.etapes.length; i++) assert.ok(vu.etapes[i] - vu.etapes[i - 1] >= 3, 'étapes trop proches : ' + vu.etapes);
    for (const p of vu.phases) assert.ok(['programme', 'intro', 'depart', 'defi', 'manche', 'resultat', 'etape', 'fin'].includes(p), 'phase de plateau : ' + p);
    for (const [f, n] of vu.manches) if (c.serie.manches === 'une' || !DEFIS[f].perf) assert.equal(n, 1); else assert.equal(n, c.serie.manches === 'jeu' ? DEFIS[f].manches || 1 : Math.min(5, (DEFIS[f].manches || 1) * 2));
    for (const f of vu.formats) assert.equal(f, 'tous', 'chacun pour soi, et personne ne regarde');
    for (const j of s.joueurs) assert.ok(j.gorgees <= s.plafond() && (c.options.alcool || !j.gorgees));
    const v = s.joueurs.map((j) => j.vedette); assert.ok(Math.max(...v) - Math.min(...v) <= 2, 'la vedette ne tourne pas : ' + v);
    assert.ok(s.humains().every((j) => j.profil.parties === 1), 'une seule partie dans les profils');
  }
});

test('les grands jeux, joués pour de vrai par des joueurs IA, comptent double et ne laissent rien derrière', { timeout: 120000 }, async () => {
  assert.deepEqual(grands().sort(), ['ascenseur', 'evasion', 'zombies']);
  const R = await Promise.all([0, 1, 2].map(() => joue({ joueurs: 5, humains: false, serie: { longueur: 'e5', choix: 'perso', ordre: 'fixe', jeux: ['evasion', 'chrono', 'zombies', 'ascenseur', 'culture'] } })));
  for (const { s, vu } of R) {
    assert.deepEqual(vu.fams, ['evasion', 'chrono', 'zombies', 'ascenseur', 'culture']); assert.equal(s.enfant, null);
    const h = s.humains()[0]; assert.equal(h.profil.parties, 1); assert.equal(h.profil.journal.length, 1); assert.equal(h.profil.journal[0].jeu, 'marathon'); assert.equal(s.pf.bete.parties, 1);
  }
});

test('pendant un grand jeu : pause, arrivée, départ, arrêt et saut', async () => {
  const s = table(4, { alcool: true, serie: { longueur: 'e5', choix: 'perso' } }); s.reglages.jeux = ['evasion']; for (const j of s.joueurs) j.gorgees = 3;
  s.demarrer(); s.lancerEpreuve(); assert.equal(s.phase, 'grand'); assert.equal(s.vue(1).jeu, 'evasion'); assert.equal(s.vue(1).id, s.id); assert.ok(s.enfant.joueurs.every((j) => j.gorgees === 3));
  s.demanderPause(2, true); assert.ok(s.vue(1).pause); assert.equal(s.etatPause().pausePar, 'J2'); const g = s.gele; await dormir(20);
  s.demanderPause(3, false); await dormir(40); assert.ok(!s.vue(1).pause, 'n’importe qui reprend'); assert.ok(s.gele - g >= 15, 'la pause d’un grand jeu ne compte pas dans la durée');
  s.demanderPause(1, true); s.action(1, { passer: true }); assert.equal(s.phase, 'grand'); assert.ok(!s.vue(1).pause, 'passer une épreuve en pause relance la suite'); assert.equal(s.faites, 0);
  Object.assign(s.joueur(4), { nom: 'Nouveau' }); assert.equal(s.vue(1).joueurs.find((j) => j.id === 4).nom, 'Nouveau');
  s.entrer(s.neuf(9)); assert.equal(s.joueurs.length, 5); assert.equal(s.enfant.joueurs.length, 5); s.regler({ rythme: 'pose', serie: { longueur: 'e40' } }); assert.equal(s.enfant.options.rythme, 'pose'); assert.equal(s.reglages.longueur, 'e5'); assert.equal(s.enfant.options.duree, 'court');
  s.sortir(1); assert.equal(s.hote, 2); assert.equal(s.vue(2).hote, 2); assert.equal(s.enfant.joueurs.length, 4);
  s.finir(); assert.equal(s.phase, 'bilan', 'arrêter le grand jeu n’arrête pas le marathon'); assert.equal(s.faites, 1); assert.ok(s.joueurs.every((j) => j.profil.parties === 0));
  s.prochainTour(); assert.equal(s.phase, 'grand'); s.action(2, { passer: true }); assert.equal(s.faites, 1); assert.equal(s.phase, 'grand');
  s.sortir(9); s.sortir(3); s.sortir(4); assert.equal(s.phase, 'fin'); assert.equal(s.enfant, null); await dormir(30); assert.equal(s.phase, 'fin'); stop(s);
});

test('la pause, dans chaque moment du marathon', async () => {
  const s = table(3, { serie: { longueur: 'e5', choix: 'perso', manches: 'une' } }); s.reglages.jeux = ['culture']; const suspendre = async (quand) => {
    const g = s.gele, cle = s.cle; assert.equal(s.phase, quand); s.demanderPause(3, true); assert.ok(s.vue(1).pause, quand); s.miser(1); assert.equal(s.mises.size, 0); s.pret(1); s.pret(2); s.pret(3); await dormir(60);
    assert.equal(s.cle, cle, quand + ' : rien n’avance'); s.demanderPause(1, false); for (let i = 0; i < 50 && s.pause && s.cle === cle; i++) await dormir(2); assert.ok(!s.pause, quand); assert.ok(s.gele - g >= 50 && s.gele - g < 200, quand + ' : temps compté une fois, ' + (s.gele - g));
  };
  s.demarrer(); clearTimeout(s.minuteur); s.finA = Date.now() + 5000; await suspendre('programme');
  for (const [phase, aller] of [['intro', () => s.lancerEpreuve()], ['defi', () => s.jouerDefi()], ['resultat', () => s.juger()], ['etape', () => { s.etape(true); }]]) { aller(); clearTimeout(s.minuteur); s.finA = Date.now() + 5000; await suspendre(phase); }
  s.demanderPause(2, true); s.finir(); assert.equal(s.phase, 'fin'); assert.ok(!s.pause); stop(s);
});

test('en durée : les pauses ne comptent pas, et la finale est toujours jouée', async () => {
  const s = table(3, { serie: { longueur: 't30', choix: 'perso' } }); s.reglages.jeux = ['chrono']; s.demarrer(); const min = 60000 * 0.0002;
  assert.equal(s.estFinale(1), false); s.debut = Date.now() - 30 * min * 0.7; s.pauseA = Date.now(); s.pause = { reste: 1, suite: rien }; s.pauseA -= 30 * min * 0.3; assert.equal(s.estFinale(1), false); s.pause = null;
  s.debut = Date.now() - 31 * min; s.faites = 3; assert.equal(s.finie(), false, 'le temps est passé, mais la finale manque'); s.etapeA = 3; s.lancerEpreuve(); assert.equal(s.finale, true); s.faites = 4; assert.equal(s.finie(), true); stop(s);
  const R = await joue({ joueurs: 3, serie: { longueur: 't30' } }); assert.ok(R.vu.finales.length >= 1 && R.vu.finales[R.vu.finales.length - 1] === R.s.faites); assert.equal(R.s.phase, 'fin');
});

test('arriver ou partir en route', () => {
  const s = table(3, { serie: { choix: 'perso' } }); s.reglages.jeux = ['bluff', 'imposteur']; s.demarrer(); s.lancerEpreuve(); s.joueurs.forEach((j, i) => { j.pos = 5 + i; });
  s.entrer(s.neuf(7)); assert.equal(s.joueur(7).pos, 5, 'part avec le score du dernier'); assert.ok(s.vue(7).marathon.jokerLibre); s.jouerDefi(); s.vue(7);
  const v = s.defi.d.public.menteur ?? s.defi.d.secret.imp; s.sortir(v); assert.equal(s.faites, 0, 'l’épreuve de l’absent ne compte pas'); assert.equal(s.phase, 'intro'); stop(s);
  // Arrivé pendant l'épreuve : il regarde, et le gagnant est bien compté.
  const r = table(3, { serie: { choix: 'perso', manches: 'une' } }); r.reglages.jeux = ['clic']; r.demarrer(); r.lancerEpreuve(); r.jouerDefi(); r.entrer(r.neuf(8)); [1, 2, 3].forEach((i) => r.repondre(i, { n: i * 10 })); r.juger();
  assert.equal(r.resultat.lignes[8].gain, 0); assert.equal(r.joueur(3).victoires, 1); assert.deepEqual(r.palmares[0].gagnants, [3]); stop(r);
});

// ---------- que des combats, et un classement qui suit la performance ----------
const seuls = (s, fam) => { s.reglages.jeux = [fam]; s.demarrer(); s.lancerEpreuve(); s.jouerDefi(); clearTimeout(s.minuteur); return s.defi; };
const gains = (s) => s.joueurs.map((j) => s.resultat.lignes[j.id].gain);
test('aucune épreuve ne fait gagner toute la table', async () => {
  for (const f of ['jamais', 'prefere', 'dilemme', 'vote', 'lecture', 'boss', 'gage', 'destin']) assert.ok(!minijeux().includes(f), f);
  assert.ok(minijeux().length >= 18);
  const R = await Promise.all([2, 3, 4, 5, 8, 12].flatMap((joueurs) => [0, 1].map(() => { let n = 0; return serie({ joueurs, serie: { longueur: 'e40', choix: 'surprise', manches: 'une' }, surCree(s) {
    const noter = s.noterEpreuve; s.noterEpreuve = function (...a) { noter.apply(this, a); n++; const g = this.joueurs.map((j) => this.resultat.lignes[j.id].gain); assert.ok(Math.min(...g) <= 0 || new Set(g).size > 1, `${this.defi.fam} : ${g}`); assert.ok(g.filter((x) => x > 0).length < g.length, `${this.defi.fam} donne des points à tout le monde : ${g}`); };
  } }).then(() => n); })));
  assert.ok(R.every((n) => n === 40));
});
test('bombe, menteur, imposteur et égalités : quand tous réussissent, personne ne marque', () => {
  let s = table(4, { serie: { choix: 'perso', manches: 'une' } }), f = seuls(s, 'bombe'); const p = f.d.public.porteur; s.juger(); assert.deepEqual(gains(s), s.joueurs.map((j) => (j.id === p ? -4 : 0))); stop(s);
  s = table(4, { serie: { choix: 'perso', manches: 'une' } }); f = seuls(s, 'bluff'); const m = f.d.public.menteur, vrai = f.d.secret.carte > 5; s.repondre(m, { annonce: 'haute' }); for (const j of s.joueurs) if (j.id !== m) s.repondre(j.id, { cru: vrai }); s.juger();
  assert.deepEqual(gains(s), s.joueurs.map((j) => (j.id === m ? -4 : 0))); stop(s);
  for (const [bons, attendu] of [[3, [0, -4]], [1, [4, 0]], [0, [0, 4]]]) {
    s = table(4, { serie: { choix: 'perso', manches: 'une' } }); f = seuls(s, 'imposteur'); const imp = f.d.secret.imp, autres = s.joueurs.filter((j) => j.id !== imp).map((j) => j.id); f.etape = 2; f.d.public.etape = 'vote';
    autres.forEach((i, k) => s.repondre(i, { v: k < bons ? imp : autres[(k + 1) % 3] })); s.juger(); const L = s.resultat.lignes;
    if (bons) { assert.equal(L[autres[0]].gain, attendu[0]); assert.equal(L[imp].gain, bons === 1 ? L[imp].gain : attendu[1]); } else { assert.equal(L[imp].gain, 4); assert.ok(autres.every((i) => L[i].gain === 0)); } stop(s);
  }
  s = table(3, { serie: { choix: 'perso', manches: 'une' } }); seuls(s, 'clic'); s.mises.add(1); for (const j of s.joueurs) s.repondre(j.id, { n: 40 }); s.juger(); assert.deepEqual(gains(s), [0, 0, 0]); assert.ok(s.jokerLibre(s.joueur(1)), 'le joker revient'); stop(s);
});
// Du meilleur au moins bon : ce que le joueur voit à l'écran, sans rien d'autre.
const ECHELLES = {
  reflexe: () => [{ ms: 200 }, { ms: 201 }, { ms: 400 }, { faux: true }],
  culture: (d) => [[d.secret.bonne, 1000], [d.secret.bonne, 1200], [d.secret.bonne, 9000], [(d.secret.bonne + 1) % 4, 500]].map(([c, t]) => ({ c, t })),
  estimation: (d) => { const { min, max } = d.public, v = d.secret.valeur, sens = max - v > v - min ? 1 : -1, pas = Math.max(1, Math.floor(Math.max(max - v, v - min) / 6)); return [0, 1, 2, 3].map((k) => ({ v: v + sens * pas * k })); },
  secoue: (d, id) => { const { cible: c, marge: m } = d.prive[id]; return [{ n: c, ms: 7000 }, { n: c + 1, ms: 4000 }, { n: c - m - 1, ms: 8000 }, { n: c + m + 1, ms: 3000 }]; }, martele: (d, id) => { const c = d.prive[id].cible; return [{ n: c, ms: 5000 }, { n: c, ms: 5100 }, { n: c - 1, ms: 8000 }, { n: c + 1, ms: 3000 }]; },
  seisme: () => [50, 45, 44, 20].map((n) => ({ n })),
  cible: () => [{ n: 30, f: 1, ms: 11000 }, { n: 32, f: 2, ms: 11500 }, { n: 24, f: 0, ms: 9000 }, { n: 40, f: 15, ms: 8000 }], yeux: () => [{ n: 14, c: 1, ms: 700 }, { n: 16, c: 2, ms: 800 }, { n: 9, c: 0, ms: 500 }, { n: 16, c: 0, mort: true, ms: 400 }],
  sommeil: () => [{ m: 100, ms: 19000, f: 0 }, { m: 100, ms: 19400, f: 2 }, { m: 99.8, ms: 26000, f: 0 }, { m: 40, ms: 26000, f: 1 }], ordres: () => [{ n: 7, f: 0, ms: 900 }, { n: 7, f: 0, ms: 950 }, { n: 7, f: 1, ms: 600 }, { n: 4, f: 0, ms: 700 }], clic: () => [70, 69, 50, 10].map((n) => ({ n })),
  equilibre: () => [91, 90, 40, 2].map((p) => ({ p })), voix: () => [91, 90, 40, 2].map((p) => ({ p })),
  chrono: (d) => [20, -30, 600, -2500].map((e) => ({ ms: d.public.cible * 1000 + e })), boussole: (d) => [1, -2, 40, -80].map((e) => ({ deg: d.public.cible + e })),
  memoire: (d, id) => { const x = d.prive[id].suite, faux = (k) => x.slice(0, k + 1).map((c, i) => (i === k ? (c + 1) % 4 : c)); return [{ suite: x, t: 6000 }, { suite: x, t: 6500 }, { suite: faux(2), t: 3000 }, { suite: faux(1), t: 1000 }]; },
  intrus: (d) => [[d.secret.i, 900], [d.secret.i, 1500], [d.secret.i, 8000], [(d.secret.i + 1) % 25, 300]].map(([i, t]) => ({ i, t })),
  // Sur l'île, le PC tient les comptes : le téléphone dit seulement qu'il a fini.
  ile: (d, id) => [[80, 30000], [80, 31000], [50, 20000], [0, 0]].map(([n, ms]) => ({ get fini() { d.public.points[id] = n; d.quand[id] = ms; return true; } })),
  peche: () => [{ n: 80, k: 5, ms: 30000 }, { n: 80, k: 4, ms: 33000 }, { n: 70, k: 7, ms: 20000 }, { n: 0, k: 0, ms: 0 }], biere: () => [{ n: 200, v: 8, ms: 38000 }, { n: 199, v: 9, ms: 30000 }, { n: 60, v: 9, ms: 39000 }, { n: 0, v: 3, ms: 39000 }],
  ballon: () => [{ n: 95, c: 1, r: 3, ms: 25000 }, { n: 95, c: 0, r: 0, ms: 29000 }, { n: 60, c: 0, r: 0, ms: 9000 }, { n: 0, c: 8, r: 0, ms: 2000 }], gobelets: (d) => [900, 1000, 6000, 100].map((t, k) => ({ c: k < 3 ? d.secret.bonne : (d.secret.bonne + 1) % d.secret.n, t: d.secret.fin * 1000 + t })),
  tir: (d, id) => [[90, 30000], [90, 31000], [50, 20000], [0, 0]].map(([n, ms]) => ({ get fini() { d.public.points[id] = n; d.quand[id] = ms; return true; } })),
  crepe: () => [{ n: 110, k: 5, r: 1, ms: 30000 }, { n: 110, k: 4, r: 0, ms: 33000 }, { n: 60, k: 3, r: 3, ms: 20000 }, { n: 0, k: 0, r: 9, ms: 0 }], liane: () => [{ n: 150, b: 25, p: 12, c: 5, ms: 38000 }, { n: 149, b: 28, p: 4, c: 4, ms: 30000 }, { n: 60, b: 20, p: 0, c: 9, ms: 39000 }, { n: 0, b: 2, p: 0, c: 20, ms: 9000 }],
  moutons: (d) => [[0, 900], [0, 2000], [1, 100], [4, 50]].map(([e, t]) => ({ n: d.secret.bon + e, t: d.secret.fin * 1000 + t })),
  // Dans la cour, le PC compte les carreaux de sa propre grille.
  peinture: (d, id) => [280, 200, 100, 20].map((n) => ({ get fini() { const r = d.public.rangs[id]; d.G.fill(r + 1, r * 6 * 48, r * 6 * 48 + n); return true; } })),
  photo: () => [{ n: 119, k: 8, p: 6, ms: 30000 }, { n: 119, k: 8, p: 6, ms: 36000 }, { n: 60, k: 8, p: 1, ms: 20000 }, { n: 0, k: 0, p: 0, ms: 0 }], bal: () => [{ n: 180, b: 6, c: 0, ms: 38000 }, { n: 179, b: 7, c: 0, ms: 30000 }, { n: 60, b: 2, c: 3, ms: 20000 }, { n: 0, b: 0, c: 0, ms: 0 }],
  gateau: () => [{ n: 200, e: 22, p: 18, r: 0, ms: 38000 }, { n: 195, e: 25, p: 14, r: 1, ms: 30000 }, { n: 60, e: 10, p: 2, r: 4, ms: 39000 }, { n: 0, e: 0, p: 0, r: 9, ms: 0 }], degaine: () => [{ n: 80, b: 5, f: 0, m: 400, ms: 2500 }, { n: 80, b: 5, f: 0, m: 300, ms: 3500 }, { n: 30, b: 3, f: 2, m: 500, ms: 1800 }, { n: 0, b: 0, f: 5, m: 0, ms: 0 }],
  // Dans la basse-cour, le PC compte les poules de chaque enclos.
  poules: (d, id) => [5, 4, 2, 0].map((n, k) => ({ get fini() { const r = d.public.rangs[id], p = 1 + [0, 5, 9, 11][k]; for (let i = p; i < p + n; i++) d.F.poules[i] = [2, r, 0, 0, 0, 0]; return true; } })),
  couleur: () => [{ ok: true, ms: 2000 }, { ok: true, ms: 2100 }, { ok: true, ms: 20000 }, { ok: false, ms: 500 }], coffre: () => [{ n: 3, ms: 9000 }, { n: 3, ms: 9100 }, { n: 2, ms: 34000 }, { n: 1, ms: 34000 }],
};
test('le classement suit la performance de chaque mini-jeu, quel que soit le passé des joueurs', () => {
  const classees = minijeux().filter((f) => DEFIS[f].perf); assert.deepEqual(Object.keys(ECHELLES).sort(), classees.sort(), 'un mini-jeu classé n’a pas son essai');
  for (const fam of classees) for (let tour = 0; tour < 12; tour++) {
    const s = table(4, { serie: { choix: 'perso', manches: tour % 2 ? 'longues' : 'une' } }), ordre = [1, 2, 3, 4].sort(() => Math.random() - 0.5);
    // Des profils très différents : un champion, un débutant. Le classement ne doit pas en tenir compte.
    s.joueurs.forEach((j, i) => { for (const t in j.profil.traits) j.profil.traits[t].v = (i + tour) % 4 / 3; const k = [0.4, 0.8, 1.3, 2][(i + tour) % 4]; for (const [c, v] of Object.entries({ secousses: 34, cible: 105, yeux: 50, sommeil: 80, ordres: 45, clic: 55, equilibre: 50, chrono: 700, memoire: 5, voix: 40, boussole: 35, coffre: 24, reflexe: 430 })) j.profil.records[c] = { v: v * k, n: 9 }; });
    seuls(s, fam);
    for (;;) {
      const f = s.defi; ordre.forEach((id, k) => { const { t, ...r } = ECHELLES[fam](f.d, id)[k]; assert.ok(s.repondre(id, r), fam); if (t) f.reps[id].t = t; }); s.juger(); clearTimeout(s.minuteur);
      const L = s.resultat.lignes; ordre.forEach((id, k) => { const dernier = L[id].place === null; assert.equal(dernier ? 4 : L[id].place, k + 1, `${fam} : ${JSON.stringify(ordre.map((i) => [L[i].place, L[i].texte]))}`); assert.ok(!/objectif|undefined|NaN/.test(L[id].texte), L[id].texte); assert.ok(/\d|raté|introuvable|mauvaise|trop tôt|✗/.test(L[id].texte) || (fam === 'culture' && k === 3), `${fam} ne montre pas sa valeur : ${L[id].texte}`); });
      if (['culture', 'estimation', 'chrono', 'boussole', 'couleur'].includes(fam)) { const R = s.resultat.rappels; assert.equal(R.length, s.phase === 'resultat' ? f.total : 1, fam); assert.ok(R.every((x) => x.q && x.r)); }
      if (s.phase === 'resultat') { assert.deepEqual(ordre.map((id) => L[id].base), [4, 3, 1, 0], fam); break; } s.mancheSuivante(); s.jouerDefi(); clearTimeout(s.minuteur);
    }
    stop(s);
  }
});

test('un jeu à secouer dit qu’il attend le mouvement, pas qu’il manque des joueurs', () => {
  const s = table(4, { serie: { choix: 'perso' } }), tuile = () => s.vue(1).marathon.catalogue.find((c) => c.k === 'seisme'); s.reglages.jeux = ['seisme'];
  assert.deepEqual([tuile().ok, tuile().mouvement], [true, false]);
  s.joueurs[2].mouvement = false; assert.deepEqual([tuile().ok, tuile().mouvement], [false, true]); assert.throws(() => s.demarrer(), /activer le mouvement/);
  s.joueurs[2].mouvement = true; s.demarrer(); assert.equal(s.phase, 'programme'); stop(s);
});
