// L'atelier de création : bac à sable, essais automatiques, puis un jeu inventé, fabriqué, corrigé, publié et joué avec un faux Claude.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { chmodSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { STYLES, decouper, developpeur, relecteur } from '../lib/atelier/agents.js';
import { creerAtelier } from '../lib/atelier/index.js';
import { Moteur } from '../lib/atelier/moteur.js';

const OFFERTS = readdirSync(new URL('../lib/atelier/offerts/', import.meta.url)).length;
const exemple = (f) => readFileSync(new URL(`../lib/atelier/exemples/${f}.js`, import.meta.url), 'utf8');
const JOUEURS = [1, 2, 3].map((i) => ({ id: String(i), nom: 'J' + i, emoji: '🦊', couleur: '#ff6a4d', robot: true }));

test('la règle d’équilibre est dans les consignes de l’atelier', () => {
  const j = { nom: 'X', accroche: '', style: Object.keys(STYLES)[0], ambiance: 'nuit', min: 2, max: 4, minutes: 2, regles: ['a'], reponses: [], plan: '', demande: '' };
  assert.match(developpeur(j).consigne, /espérance/); assert.match(relecteur(j, { logique: '', ecran: '' }, '').consigne, /espérance/);
});

test('un code malveillant ou bloqué reste dans son bac', { timeout: 60000 }, async () => {
  const essayer = async (code) => { const m = new Moteur(); try { await m.charger(code); await m.appeler('creer', { graine: 1, joueurs: JOUEURS }); return 'passe'; } catch (e) { return e.message; } finally { m.fermer(); } };
  const base = exemple('majorite.logique'); assert.equal(await essayer(base), 'passe');
  for (const mal of ['while(true){}', 'process.exit(0)', 'require("fs")', 'fetch("http://127.0.0.1")', 'this.constructor.constructor("return process")().exit()', 'const x=[];for(;;)x.push(new Array(1e6).fill(1))'])
    assert.notEqual(await essayer(mal + ';\n' + base), 'passe', mal);
});

test('les jeux offerts sont installés, se simulent, et ne reviennent pas une fois supprimés', { timeout: 120000 }, async () => {
  const d = mkdtempSync(join(tmpdir(), 'laip-offerts-')), pf = { db: { reglage: () => null }, diffuser() {}, ia: { claudeInstalle: () => false } }, a = creerAtelier(pf, d);
  assert.equal(a.publics().length, OFFERTS);
  for (const x of a.publics()) { const id = x.id.slice(5), r = await a.simuler(JSON.parse(readFileSync(join(d, 'jeux', id, 'jeu.json'), 'utf8')), a.code(id)); assert.deepEqual(r.erreurs, [], x.nom); a.agir({ id: -1 }, { quoi: 'supprimer', id }, true); }
  assert.equal(creerAtelier(pf, d).publics().length, 0);
});

test('une réponse coupée est refusée, un bloc absent garde l’ancien', () => {
  assert.throws(() => decouper('===LOGIQUE===\nabc')); assert.deepEqual(decouper('===LOGIQUE===\nabc\n===FIN===', { logique: 'x', ecran: 'y', css: 'z' }), { logique: 'abc', ecran: 'y', css: 'z' });
});

const dossier = mkdtempSync(join(tmpdir(), 'laip-atelier-')), PORT = 20000 + Math.floor(Math.random() * 200) * 10, base = `http://127.0.0.1:${PORT}`;
let serveur, journal = '';
test.before(async () => {
  const faux = join(dossier, 'claude');
  writeFileSync(join(dossier, 'jeu.json'), JSON.stringify({ logique: exemple('etoiles.logique'), ecran: exemple('etoiles.ecran') }));
  writeFileSync(faux, `#!${process.execPath}
let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{ const j=JSON.parse(require('fs').readFileSync(${JSON.stringify(join(dossier, 'jeu.json'))},'utf8')), dire=(r)=>console.log(JSON.stringify({is_error:false,result:typeof r==='string'?r:JSON.stringify(r)}));
if(s.includes('Tu es le concepteur')) return dire({refus:'',nom:'Étoiles',icone:'⭐',accroche:'Attrape.',regles:['Glisse.','Une étoile vaut 1 point.'],min:1,max:8,minutes:2,adultes:false,plan:'p',equilibre:'e',questions:[{question:'Durée ?',choix:['1 minute','2 minutes']}]});
if(s.includes('Tu relis')) return dire({regles:['Glisse le doigt.','Une étoile vaut 1 point.'],problemes:[],questions:[]});
if(s.includes('demande des changements')) return dire('===FIN==='); // rien à réécrire : le code d’avant reste
dire('===LOGIQUE===\\n'+(s.includes('exécuté tel quel')?'throw new Error("raté");\\n':'')+j.logique+'\\n===ECRAN===\\n'+j.ecran+'\\n===FIN==='); })`);
  chmodSync(faux, 0o755);
  serveur = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'server.js'], { cwd: new URL('..', import.meta.url), env: { ...process.env, PARTY_DONNEES: join(dossier, 'd'), PARTY_PORT: PORT, PARTY_CLAUDE: faux, LAIP_NAVIGATEUR: '' } });
  serveur.stdout.on('data', (d) => (journal += d)); serveur.stderr.on('data', (d) => (journal += d)); await debout();
});
test.after(() => serveur.kill());
const dormir = (ms) => new Promise((o) => setTimeout(o, ms));
async function debout() { for (let i = 0; i < 100; i++) { try { await fetch(base); return; } catch { await dormir(100); } } assert.fail('serveur muet\n' + journal); }
async function appel(chemin, jeton, corps, code = 200) {
  const r = await fetch(base + chemin, { method: corps ? 'POST' : 'GET', headers: { 'content-type': 'application/json', 'x-jeton': jeton || '' }, body: corps && JSON.stringify(corps) }), j = await r.json(); assert.equal(r.status, code, chemin + ' ' + JSON.stringify(corps) + JSON.stringify(j)); return j;
}
function flux(jeton) {
  const t = { etat: null, trames: 0, vue: null }, coupe = new AbortController(); t.fermer = () => coupe.abort();
  fetch(base + '/api/flux?t=' + jeton, { signal: coupe.signal }).then(async (r) => { let s = ''; const d = new TextDecoder(); for await (const c of r.body) { s += d.decode(c, { stream: true }); let i; while ((i = s.indexOf('\n\n')) >= 0) { const l = s.slice(0, i); s = s.slice(i + 2); if (!l.startsWith('data: ')) continue; const m = JSON.parse(l.slice(6)); if (m.type === 'etat') t.etat = m; if (m.type === 'trame') { t.trames++; t.vue = JSON.parse(m.vue); } } } }).catch(() => {});
  return t;
}
async function jusqua(f, quoi) { for (let i = 0; i < 600; i++) { const r = await f(); if (r) return r; await dormir(100); } assert.fail('attente trop longue : ' + quoi + '\n' + journal.slice(-800)); }

test('de l’idée à la partie, puis redémarrage', { timeout: 180000 }, async () => {
  const a = await appel('/api/joueurs', '', { pseudo: 'Zoé', emoji: '🦊', couleur: '#ff6a4d' }), b = await appel('/api/joueurs', '', { pseudo: 'Léa', emoji: '🐙', couleur: '#8ec5ff' });
  const { id } = await appel('/api/atelier', a.jeton, { quoi: 'creer', demande: 'Des vaisseaux qui attrapent des étoiles', style: Object.keys(STYLES)[0], ambiance: 'neon' });
  const fiche = async () => (await appel('/api/atelier', a.jeton)).miens.find((j) => j.id === id);
  await jusqua(async () => (await fiche()).etat === 'questions', 'questions');
  await appel('/api/atelier', b.jeton, { quoi: 'repondre', id, reponses: ['1 minute'] }, 400); assert.equal((await fiche()).etat, 'questions', 'seul le créateur répond');
  await appel('/api/atelier', a.jeton, { quoi: 'repondre', id, reponses: ['1 minute'] });
  const j = await jusqua(async () => { const x = await fiche(); assert.notEqual(x.etat, 'echec', x.echec); return x.etat === 'essai' && x; }, 'jeu prêt');
  assert.ok(j.etapes.some((e) => /corrige/.test(e.texte)), 'le code raté a été corrigé'); assert.ok(j.verifie.parties > 10);
  assert.equal((await appel('/api/accueil', b.jeton)).crees.length, OFFERTS); await appel('/api/atelier', a.jeton, { quoi: 'publier', id }); assert.equal((await appel('/api/accueil', b.jeton)).crees.length, OFFERTS + 1);
  const f = flux(a.jeton), g = flux(b.jeton); await jusqua(() => f.etat && g.etat, 'flux');
  await appel('/api/action', a.jeton, { type: 'creer', jeu: 'cree:' + id }); await jusqua(() => g.etat.salons.length, 'salon');
  await appel('/api/action', b.jeton, { type: 'rejoindre', salon: g.etat.salons[0].id }); await appel('/api/action', a.jeton, { type: 'demarrer' });
  await jusqua(() => g.etat.salon && g.etat.salon.phase === 'regles', 'règles'); for (const x of [a, b]) await appel('/api/action', x.jeton, { type: 'pret' });
  await jusqua(() => f.trames > 10 && g.trames > 10, 'images en direct'); assert.equal(f.vue.phase, 'jeu');
  await appel('/api/redemarrer', a.jeton, {}, 400);
  await appel('/api/action', a.jeton, { type: 'terminer' }); await jusqua(() => f.etat.salon.phase === 'fin', 'fin'); assert.equal(f.etat.salon.classement.length, 2);
  for (const x of [a, b]) await appel('/api/action', x.jeton, { type: 'quitter' }); f.fermer(); g.fermer();
  await appel('/api/redemarrer', a.jeton, {}); await dormir(1500); await debout();
  assert.equal((await appel('/api/accueil', b.jeton)).crees.length, OFFERTS + 1, 'le jeu créé survit au redémarrage');
});

test('modifier un jeu livré avec LAIP en fait une version à soi, sans toucher à l’original', { timeout: 120000 }, async () => {
  const c = await appel('/api/joueurs', '', { pseudo: 'Nils', emoji: '🐻', couleur: '#ffc94a' }), vue = () => appel('/api/atelier', c.jeton), o = (await vue()).autres.find((j) => j.id === 'cree:sumo-neon'); assert.ok(o, 'le jeu livré est proposé');
  await appel('/api/atelier', c.jeton, { quoi: 'modifier', id: 'sumo-neon', demande: 'Plus rapide' }, 400); await appel('/api/atelier', c.jeton, { quoi: 'adapter', id: 'sumo-neon', demande: 'x' }, 400);
  assert.equal((await vue()).miens.length, 0, 'une demande refusée ne laisse rien');
  const { id } = await appel('/api/atelier', c.jeton, { quoi: 'adapter', id: 'sumo-neon', demande: 'Plus rapide' }), fiche = async () => (await vue()).miens.find((j) => j.id === id);
  assert.equal((await fiche()).nom, o.nom + ' 2'); const j = await jusqua(async () => { const x = await fiche(); return x.etat === 'essai' && x; }, 'version prête');
  assert.equal(j.echec, null); assert.equal(j.version, 2); assert.equal(j.versions[1].quoi, 'Plus rapide'); assert.equal(j.inspire.id, 'sumo-neon'); assert.ok(!j.publie, 'à son créateur de la publier');
  assert.deepEqual((await vue()).autres.find((x) => x.id === 'cree:sumo-neon'), o, 'l’original est intact');
  await appel('/api/atelier', c.jeton, { quoi: 'modifier', id, demande: 'Encore plus rapide' }); await jusqua(async () => (await fiche()).version === 3, 'seconde retouche');
});
