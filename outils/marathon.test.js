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
  const s = new Salon('x', pf, j(1)); for (let i = 2; i <= n; i++) s.entrer(j(i));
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
  const s = table(4, { serie: { longueur: 'e10', choix: 'perso', manches: 'une' } }); s.reglages.jeux = ['chrono', 'vote']; s.reglages.ordre = 'fixe';
  s.demarrer(); assert.equal(s.phase, 'programme'); s.lancerEpreuve(); assert.equal(s.defi.fam, 'chrono'); s.defi.format = 'tous'; s.defi.equipes = null;
  s.miser(1); s.miser(2); s.miser(2); assert.deepEqual([...s.mises], [1], 'une deuxième touche reprend le joker');
  assert.equal(s.vue(1).marathon.jokerLibre, true); s.jouerDefi(); s.miser(3); assert.equal(s.mises.size, 1, 'trop tard une fois l’épreuve lancée');
  const cible = s.defi.d.public.cible * 1000; [1, 2, 3, 4].forEach((i) => s.repondre(i, { ms: cible + i * 300 })); s.juger();
  if (s.defi.manche < s.defi.total) assert.fail('une seule manche attendue');
  assert.deepEqual(s.joueurs.map((j) => j.pos), [6, 3, 1, 0]); assert.equal(s.vue(1).marathon.jokerLibre, false);
  s.prochainTour(); assert.equal(s.defi.fam, 'vote'); s.miser(2); assert.equal(s.mises.size, 0, 'pas de joker sur un vote');
  // Dernier avec son joker : on perd la mise, et le score peut passer sous zéro.
  s.faites = 5; s.etapeA = 5; s.prochainTour(); s.defi.format = 'tous'; s.defi.equipes = null; if (s.defi.fam !== 'chrono') { s.passer(); s.defi.format = 'tous'; s.defi.equipes = null; } assert.equal(s.defi.fam, 'chrono'); s.miser(1); s.miser(4); assert.deepEqual([...s.mises], [1, 4], 'nouvelle tranche, nouveau joker');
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
    cas.push({ joueurs, serie: { longueur, choix, manches: ['une', 'jeu', 'longues'][(i + k) % 3], jeux: ['reflexe', 'dessin', 'boss', 'bombe', 'bluff'], ordre: k % 2 ? 'fixe' : 'hasard' }, options: { alcool: k % 2 === 0, corse: i % 2 === 0, rythme: 'vif' } });
  const R = []; for (let i = 0; i < cas.length; i += 16) R.push(...await Promise.all(cas.slice(i, i + 16).map(async (c) => ({ c, ...(await joue(c)) }))));
  for (const { c, s, vu } of R) {
    const b = LONGUEURS[c.serie.longueur].epreuves, F = Math.round(b * MARATHON.finale), nom = JSON.stringify(c.serie) + c.joueurs;
    assert.equal(s.faites, b, nom); assert.equal(s.classement.length, c.joueurs); assert.equal(s.manche, b);
    assert.ok(vu.finales.every((n) => n > b - F) , nom + vu.finales); assert.ok(vu.etapes.includes(b - F), 'la finale est annoncée : ' + vu.etapes);
    for (let i = 1; i < vu.etapes.length; i++) assert.ok(vu.etapes[i] - vu.etapes[i - 1] >= 3, 'étapes trop proches : ' + vu.etapes);
    for (const p of vu.phases) assert.ok(['programme', 'intro', 'depart', 'defi', 'manche', 'resultat', 'etape', 'fin'].includes(p), 'phase de plateau : ' + p);
    for (const [f, n] of vu.manches) if (c.serie.manches === 'une' || !DEFIS[f].perf) assert.equal(n, 1); else assert.equal(n, c.serie.manches === 'jeu' ? DEFIS[f].manches || 1 : Math.min(5, (DEFIS[f].manches || 1) * 2));
    for (const f of vu.formats) assert.ok(['tous', 'equipes', 'collectif'].includes(f), 'personne ne regarde : ' + f);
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
  const s = table(3, { serie: { choix: 'perso' } }); s.reglages.jeux = ['bluff', 'gage']; s.demarrer(); s.lancerEpreuve(); s.joueurs.forEach((j, i) => { j.pos = 5 + i; });
  s.entrer(s.neuf(7)); assert.equal(s.joueur(7).pos, 5, 'part avec le score du dernier'); assert.ok(s.vue(7).marathon.jokerLibre); s.jouerDefi(); s.vue(7);
  const v = s.defi.d.public.menteur ?? s.defi.d.public.victime; s.sortir(v); assert.equal(s.faites, 0, 'l’épreuve de l’absent ne compte pas'); assert.equal(s.phase, 'intro'); stop(s);
});
