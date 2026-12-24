// Gribouille : les joueurs IA dessinent le sujet demandé, dans les limites d'un doigt, et votent pour le meilleur dessin.
import test from 'node:test';
import assert from 'node:assert/strict';
import { inflateSync } from 'node:zlib';
import { chmodSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DESSINS } from '../lib/contenu.js';
import { ATTENDS, DEFIS } from '../lib/defis.js';
import { dessiner, enImage, lireSujet, noter, SAIT_DESSINER, voter } from '../lib/gribouille.js';
import { creerIA } from '../lib/ia.js';

const PATATE = [{ c: 1, p: Array.from({ length: 52 }, (_, i) => Math.round(150 + 60 * (i % 2 ? Math.sin : Math.cos)(Math.floor(i / 2) / 4))) }, { c: 0, p: [130, 115, 137, 120] }, { c: 0, p: [125, 150, 175, 150] }];

test('chaque sujet livré est reconnu, avec ce qui lui arrive', () => {
  for (const x of DESSINS) { const s = lireSujet(x); assert.ok(s.qui && s.avec.length, `${x} : ${JSON.stringify(s)}`); }
  assert.deepEqual(lireSujet('une grand-mère pirate'), { qui: 'grand-mère', avec: ['pirate'], second: null }); assert.deepEqual(lireSujet('Un CHAT qui dévore une pizza'), { qui: 'chat', avec: [], second: 'pizza' });
  assert.equal(lireSujet('la philosophie allemande').qui, null); for (const n of SAIT_DESSINER) assert.equal(lireSujet(n).qui, n, n);
});
test('un dessin de joueur IA est accepté comme celui d’un doigt, même sur un sujet inconnu', () => {
  const d = { public: { etape: 'dessin' } };
  for (const mot of [...DESSINS, ...SAIT_DESSINER, 'la philosophie allemande', ...DESSINS.map((x, i) => `${x} et ${DESSINS[(i * 7 + 3) % DESSINS.length]}`)]) for (const talent of [0, 0.35, 0.6, 1]) {
    const r = { traits: dessiner(mot, talent) }; assert.ok(DEFIS.dessin.lire(r, d, 1, null), `${mot} ${talent}`); assert.ok(r.traits.length > (talent < 0.6 ? 3 : 6), `${mot} ${talent} : ${r.traits.length} traits`); // un maladroit dessine parfois un fantôme en quatre traits
  }
  assert.notDeepEqual(dessiner(DESSINS[0]), dessiner(DESSINS[0]), 'jamais deux fois le même');
});
test('le vote va au dessin soigné, jamais au sien', () => {
  const D = [{ id: 'a', traits: dessiner(DESSINS[0], 0.8) }, { id: 'b', traits: PATATE }, { id: 'c', traits: [{ c: 0, p: [10, 10, 200, 200] }] }], n = { a: 0, b: 0, c: 0 };
  for (let i = 0; i < 300; i++) n[voter('z', D)]++; assert.ok(n.a > 295, JSON.stringify(n)); for (let i = 0; i < 100; i++) assert.equal(voter('a', D) === 'a', false);
  assert.ok(noter(PATATE) > noter(D[2].traits)); const rature = [{ c: 0, p: Array.from({ length: 1200 }, (_, i) => 100 + (i * 37) % 60) }]; assert.ok(noter(rature) < noter(D[0].traits) - 25, 'gribouiller sur place ne suffit pas');
  for (let i = 0; i < 100; i++) assert.equal(voter('z', D, { a: 20, b: 90, c: 10 }), 'b', 'les notes de Claude passent avant le soin du trait');
});
test('l’image envoyée est un vrai PNG', () => {
  const b = enImage(PATATE, 120); assert.equal(b.subarray(1, 4).toString(), 'PNG'); const l = b.readUInt32BE(33), px = inflateSync(b.subarray(41, 41 + l)); assert.equal(px.length, 120 * 361); assert.ok(px.some((x) => x < 60));
});
test('Claude voit une image par dessin, sans aucun nom, et ses notes reviennent dans l’ordre', { skip: process.platform === 'win32' }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'jury-')), exe = join(dir, 'claude'), vu = join(dir, 'vu.json'), avant = process.env.PARTY_CLAUDE;
  const dire = (dessins) => { writeFileSync(exe, `#!${process.execPath}\nlet s='';process.stdin.on('data',d=>s+=d).on('end',()=>{require('fs').writeFileSync(${JSON.stringify(vu)},s);console.log(JSON.stringify({type:'result',structured_output:${JSON.stringify({ dessins })}}))})`); chmodSync(exe, 0o755); };
  const ia = creerIA({ db: { reglage: () => ({ claude: true, local: false }) } }); process.env.PARTY_CLAUDE = exe;
  try {
    dire([{ numero: 2, sujet: 9, idee: 8, soin: 10 }, { numero: 1, sujet: 2, idee: 0, soin: 4 }]); const n = await ia.jury('un chat', [PATATE, dessiner('un chat')]); assert.deepEqual(n.map(Math.round), [19, 90]);
    const c = JSON.parse(readFileSync(vu, 'utf8')).message.content; assert.deepEqual(c.map((x) => x.type), ['image', 'image', 'text']); assert.equal(c[0].source.media_type, 'image/png'); assert.equal(Buffer.from(c[1].source.data, 'base64').subarray(1, 4).toString(), 'PNG');
    dire([{ numero: 1, sujet: 2, idee: 0, soin: 4 }]); assert.equal(await ia.jury('un chat', [PATATE, PATATE]), null, 'une note manque : on se passe de Claude');
  } finally { if (avant === undefined) delete process.env.PARTY_CLAUDE; else process.env.PARTY_CLAUDE = avant; }
  const eteint = creerIA({ db: { reglage: () => ({ claude: false }) } }); assert.equal(await eteint.jury('un chat', [PATATE]), null);
});
test('un joueur IA attend l’avis de Claude, puis vote d’après lui ; sans avis, il vote quand même', async () => {
  let rendre; const s = { joueurs: [{ id: 1 }, { id: 'b1', bot: true }, { id: 'b2', bot: true }], pf: { ia: { jury: () => new Promise((o) => (rendre = o)) } } }, reps = { 1: { traits: PATATE }, b1: { traits: dessiner('un chat') }, b2: { traits: dessiner('un chat') } };
  const d = { public: { mot: 'un chat', etape: 'dessin' } }; DEFIS.dessin.etape2(s, d, reps); assert.equal(DEFIS.dessin.bot(s.joueurs[1], d), ATTENDS); rendre(d.public.dessins.map((x) => (x.id === 1 ? 95 : 20))); await new Promise((o) => setImmediate(o));
  assert.deepEqual([DEFIS.dessin.bot(s.joueurs[1], d), DEFIS.dessin.bot(s.joueurs[2], d)], [{ v: 1 }, { v: 1 }]);
  const e = { public: { mot: 'un chat', etape: 'dessin' } }; DEFIS.dessin.etape2({ ...s, pf: { ia: {} } }, e, reps); assert.ok(['b2', 1].includes(DEFIS.dessin.bot(s.joueurs[1], e).v));
});
