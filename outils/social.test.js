// Mode social : il demande une télé, il tient jusqu'à la fin du mini-jeu, et l'attention y paie autant qu'en immersif.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFIS } from '../lib/defis.js';
import { Salon } from '../lib/salon.js';
import { beteVierge } from '../lib/bete.js';
import { profilVierge } from '../lib/memoire.js';
import { A, JOUER_TELE, MAINS } from './attention-mesures.js';

const rien = () => {}, moy = (t) => t.reduce((a, b) => a + b, 0) / t.length, joueur = (id) => ({ id, pseudo: 'J' + id, emoji: '🦊', couleur: '#fff', memoire: profilVierge(), majeur: true, limite: 1 });
function table(n, teles = 1) {
  const reglages = {}, pf = { bete: beteVierge(), diffuser: rien, evenement: rien, fermerSalon: rien, ia: { preparer: rien, inventer: rien, bilan: rien }, nb: teles, teles: () => pf.nb, db: { memoriser: rien, reglage: (c, v) => (v === undefined ? reglages[c] ?? null : (reglages[c] = v)), enregistrerPartie: () => 1 } };
  const s = new Salon('x', pf, joueur(1)); for (let i = 2; i <= n; i++) s.entrer(joueur(i)); return Object.assign(s, { nbCases: 1000, plateau: [], manche: 1, actif: 1 });
}
function preparer(s, fam) { const P = s.joueurs.map((j) => j.id); s.defi = { fam, format: 'tous', participants: P, total: 1, manche: 1, cumul: {}, reps: {}, paris: {}, plaisir: {} }; s.creerDefi(s.joueurs[0]); return s.defi; }

test('le mode social est proposé d’office, demande une télé, et le choix est retenu', () => {
  const s = table(3); assert.equal(s.options.ecran, 'social'); assert.equal(s.social(), true);
  s.pf.nb = 0; assert.equal(s.social(), false, 'sans télé, tout reste sur les téléphones');
  s.pf.nb = 1; s.regler({ ecran: 'immersif' }); assert.equal(s.social(), false); assert.equal(new Salon('y', s.pf, joueur(9)).options.ecran, 'immersif', 'la partie suivante garde le choix');
  s.regler({ ecran: 'nimporte' }); assert.equal(s.options.ecran, 'immersif');
});
test('un mini-jeu garde le mode de son départ, le suivant prend le nouveau', () => {
  const s = table(3), f = preparer(s, 'cible'); assert.equal(f.social, true); s.pf.nb = 0; s.regler({ ecran: 'immersif' }); assert.equal(f.social, true); assert.equal(preparer(s, 'cible').social, false);
});
test('tous les mini-jeux démarrent dans les deux modes, avec une consigne', () => {
  for (const fam in DEFIS) for (const n of [1, 0]) { const s = table(4, n), f = preparer(s, fam), c = s.consigne(DEFIS[fam]); assert.equal(f.social, !!n); assert.ok(typeof c === 'string' && c.length > 10, fam); if (DEFIS[fam].consigneTele && !n) assert.notEqual(c, DEFIS[fam].consigneTele); }
});
test('au Réflexe, la télé donne le même feu à toute la table', () => {
  const p = preparer(table(4), 'reflexe').d.public; assert.ok(p.feu.vert > 1000); for (const x of p.feu.feintes) assert.ok(x + 420 <= p.feu.vert, 'une feinte finit avant le vert');
});
test('les six zones suivent la graine, une seule cible à la fois, et le crâne se paie', () => {
  for (let g = 1; g < 300; g++) {
    const Z = A.allumages(g, 12); assert.equal(JSON.stringify(Z), JSON.stringify(A.allumages(g, 12))); Z.forEach((z, i) => { assert.ok(z.z >= 0 && z.z < A.ZONES); if (i) { assert.ok(z.t >= Z[i - 1].t); assert.notEqual(z.z, Z[i - 1].z); } }); assert.ok(Z.some((z) => z.piege));
    const bon = Z.find((z) => !z.piege), pie = Z.find((z) => z.piege); assert.equal(A.toucheZone(Z, bon.z, (bon.t + bon.fin) / 2), 'bon'); assert.equal(A.toucheZone(Z, pie.z, pie.fin - 0.01), 'crane');
    const G = A.guet(g, 13); for (const a of G) for (const b of G) if (a !== b && a.z === b.z) assert.ok(a.t + a.vie <= b.t || b.t + b.vie <= a.t, 'jamais deux signes sur une même zone');
  }
});
test('en social aussi, l’attention paie : regarder bat foncer, et taper au hasard ne rapporte presque rien', () => {
  for (const fam in JOUER_TELE) { const D = DEFIS[fam], t = Object.fromEntries(Object.keys(MAINS).map((q) => [q, moy(Array.from({ length: 1500 }, () => D.perf(D.lire(JOUER_TELE[fam](MAINS[q])))))])); assert.ok(t.attentif > t['pressé'] * 1.05, `${fam} : attentif ${t.attentif}, pressé ${t['pressé']}`); assert.ok(t.aveugle < t.attentif * 0.6, `${fam} : au hasard ${t.aveugle}`); }
});
