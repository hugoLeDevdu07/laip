// Une soirée enchaîne les jeux dans le même salon : rien du jeu d'avant ne doit gêner le suivant.
import test from 'node:test';
import assert from 'node:assert/strict';
import { beteVierge } from '../lib/bete.js';
import { profilVierge } from '../lib/memoire.js';
import { JEUX, Salon } from '../lib/salon.js';
for (const x of ['evasion', 'zombies', 'ascenseur', 'spiritueux', 'toz', 'undercover', 'agents', 'faussenote', 'comptoirs', 'colosse', 'noel', 'porcelaine', 'comete', 'coquille', 'baston', 'wagon', 'carnaval', 'volcan', 'flemme', 'vivante', 'bebe', 'criaturas', 'geant', 'dinos', 'marathon', 'ar', 'ar-nuit']) await import(`../lib/${x}.js`);

const rien = () => {};
const plateforme = () => ({ bete: beteVierge(), diffuser: rien, evenement: rien, trame: rien, fermerSalon: rien, ia: { preparer: rien, inventer: rien, bilan: rien }, db: { memoriser: rien, reglage: () => null, enregistrerPartie: () => 1, ajouterLecon: rien } });
const joueur = (i) => ({ id: i, pseudo: 'J' + i, emoji: 'x', couleur: '#fff', memoire: profilVierge(), majeur: true, boit: true, limite: 1 });
function salle(n = 4) { const s = new Salon('x', plateforme(), joueur(1)); for (let i = 2; i <= n; i++) s.entrer(joueur(i)); return s; }
const methodes = (s) => { const l = new Set(); for (let p = Object.getPrototypeOf(s); p && p !== Object.prototype; p = Object.getPrototypeOf(p)) for (const [k, d] of Object.entries(Object.getOwnPropertyDescriptors(p))) if (typeof d.value === 'function') l.add(k); return l; };
function defi(s, fam) {
  s.demarrer(); s.plateau = s.plateau.map(() => fam); s.derniere = null; s.lancer(s.actif, 'normal'); s.piege = null; clearTimeout(s.minuteur);
  const j = s.joueur(s.actif); j.pos = 1; s.annoncer(); assert.ok(['intro', 'defi'].includes(s.phase), s.phase); for (const x of [1, 2, null]) assert.ok(s.vue(x).defi.consigne);
}

test('après Undercover, Évasion ou un jeu créé, les défis de La Bête partent', () => {
  for (const [jeu, laisse] of [['undercover', { consigne: { t: 'sans la lettre E' }, caprice: 'x' }], ['zombies', { consigne: 'La porte est ouverte.' }], ['colosse', { vues: {} }]]) {
    const s = salle(); s.regler({ jeu }); Object.assign(s, laisse); s.phase = 'fin'; s.rejouer(); Object.assign(s, laisse);
    s.regler({ jeu: 'bete' }); defi(s, 'culture'); s.fermer();
  }
});
test('d’un jeu à l’autre, aucun champ ne cache une méthode, et chaque jeu retrouve ses réglages', () => {
  const jeux = Object.keys(JEUX), erreurs = [];
  for (const a of jeux) for (const b of jeux) if (a !== b) {
    const s = salle(2); s.regler({ jeu: a }); try { s.demarrer(); } catch { /* il manque des joueurs ou un iPhone */ }
    if (s.phase !== 'attente') { try { for (let k = 0; k < 4 && s.suite && s.phase !== 'fin'; k++) s.suite.call(s); } catch { /* seul le ménage compte ici */ } s.phase = 'fin'; s.rejouer(); }
    s.regler({ jeu: b }); const m = methodes(s); for (const k of Object.keys(s)) if (m.has(k)) erreurs.push(`${a} puis ${b} : ${k}`);
    assert.equal(s.joueurs.length, 2); assert.ok(s.vue(1).phase); s.fermer();
  }
  assert.deepEqual(erreurs, []);
  const s = salle(); s.regler({ jeu: 'zombies' }); s.regler({ tours: 5 }); s.regler({ jeu: 'bete' }); assert.equal(s.fuite, undefined); s.regler({ jeu: 'zombies' }); assert.equal(s.reglages.tours, 5); s.fermer();
});
