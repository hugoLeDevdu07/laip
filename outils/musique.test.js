// La bande son : mêmes styles des deux côtés, et le choix de l'hôte retenu pour chaque jeu.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { MUSIQUES, musiqueDe } from '../lib/musique.js';
import { beteVierge } from '../lib/bete.js';
import { Salon } from '../lib/salon.js';
import '../lib/evasion.js';

const pf = (memoire = {}) => ({ memoire, bete: beteVierge(), diffuser() {}, evenement() {}, fermerSalon() {}, ia: {}, atelier: { fiche: (id) => (id === 'cree:x' ? { jeu: 'x', nom: 'X', style: 'bluff', classe: Salon.prototype } : null) },
  db: { reglage(c, v) { if (v === undefined) return memoire[c] || null; memoire[c] = structuredClone(v); } } });
const hote = { id: 1, pseudo: 'A', emoji: '🦊', couleur: '#ffffff', memoire: { traits: {} }, majeur: true, boit: false, limite: 0 };

test('chaque style proposé existe côté écran, avec ses cinq humeurs', () => {
  const c = vm.createContext({ Math, Object }); vm.runInContext(readFileSync(new URL('../public/musique.js', import.meta.url), 'utf8'), c);
  assert.deepEqual([...Object.keys(c.Musique.STYLES), 'surprise'], MUSIQUES);
  for (const [id, s] of Object.entries(c.Musique.STYLES)) for (const h of ['attente', 'plateau', 'defi', 'bete', 'fin']) assert.ok(s.tempo[h] > 40, id + ' ' + h);
});
test('un style par défaut pour chaque jeu', () => {
  assert.equal(musiqueDe('bete'), 'maison'); assert.equal(musiqueDe('ascenseur'), 'horreur'); assert.equal(musiqueDe('inconnu'), 'maison');
  assert.equal(musiqueDe('neuf', { musique: 'funk' }), 'funk'); assert.equal(musiqueDe('neuf', { musique: 'nawak' }), 'maison'); assert.equal(musiqueDe('cree:x', { style: 'arcade' }), 'arcade');
});
test('le choix est retenu par jeu, le volume pour tous, et couper ne vaut que pour la partie', () => {
  const p = pf(), s = new Salon('a', p, hote), o = () => s.options;
  assert.equal(o().style, 'maison'); assert.equal(o().volume, 2);
  s.regler({ style: 'horreur' }); s.regler({ jeu: 'blitz' }); assert.equal(o().style, 'techno');
  s.regler({ jeu: 'cree:x' }); assert.equal(o().style, 'bluff');
  s.regler({ jeu: 'evasion' }); assert.equal(o().style, 'arcade'); s.regler({ volume: 3 });
  s.regler({ jeu: 'bete' }); assert.equal(o().style, 'horreur');
  s.regler({ volume: 0 }); assert.equal(o().musique, false); assert.equal(o().volume, 3);
  s.regler({ style: 'funk' }); assert.equal(o().musique, true);
  s.regler({ style: '__proto__', volume: 9 }); assert.equal(o().style, 'funk'); assert.equal(o().volume, 3);
  const t = new Salon('b', pf(p.memoire), hote); assert.equal(t.options.style, 'funk'); assert.equal(t.options.volume, 3); assert.equal(t.options.musique, true);
});
test('le style se change aussi en pleine partie', () => {
  const s = new Salon('a', pf(), hote); s.phase = 'tour'; s.regler({ style: 'techno', jeu: 'blitz' }); assert.equal(s.options.style, 'techno'); assert.equal(s.jeu, 'bete');
});
