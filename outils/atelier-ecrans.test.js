// Ce que seul un vrai navigateur montre. Sans LAIP_NAVIGATEUR=<chemin>, cet essai est passé.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ouvrirBanc } from './atelier-banc.js';

const exemple = (f) => readFileSync(new URL(`../lib/atelier/exemples/${f}.js`, import.meta.url), 'utf8');
test('dans un vrai navigateur, un texte sorti de sa case et un bilan coupé sont attrapés', { timeout: 240000, skip: !process.env.LAIP_NAVIGATEUR && 'LAIP_NAVIGATEUR absent' }, async () => {
  const { a, fermer } = await ouvrirBanc(), E = async (avant, apres) => { const ecran = exemple('etoiles.ecran'); assert.ok(ecran.includes(avant), avant); return (await a.simuler({ contrat: 2, ambiance: 'neon', style: 'arcade', min: 2, max: 8, minutes: 1.4 }, { logique: exemple('etoiles.logique'), ecran: ecran.replace(avant, apres), css: '' })).erreurs.join('\n'); };
  try {
    assert.match(await E('kit.scores(vue.points)', "h('div', { style: 'width:60px;background:#222;white-space:nowrap' }, 'Jean-Baptiste 12')"), /sort de sa case/);
    assert.match(await E("kit.son('fin', 'fin'); return kit.bilan(vue.bilan);", "kit.son('fin', 'fin'); return h('div', { style: 'height:90px;overflow:hidden' }, kit.bilan(vue.bilan));"), /caché par le bord/);
  } finally { await fermer(); }
});
