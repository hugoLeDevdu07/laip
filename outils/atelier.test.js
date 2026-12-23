// L'atelier de création : bac à sable, essais automatiques, puis un jeu inventé, fabriqué, corrigé, publié et joué avec un faux Claude.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { chmodSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { STYLES, concepteur, correcteur, decouper, developpeur, relecteur, retoucheur } from '../lib/atelier/agents.js';
import { jugerBilan, jugerPartie } from '../lib/atelier/controles.js';
import { creerAtelier } from '../lib/atelier/index.js';
import { creerIA } from '../lib/ia.js';
import { Moteur } from '../lib/atelier/moteur.js';

process.env.LAIP_NAVIGATEUR = ''; // les écrans se contrôlent avec outils/atelier-controle.js
const OFFERTS = readdirSync(new URL('../lib/atelier/offerts/', import.meta.url)).length;
const exemple = (f) => readFileSync(new URL(`../lib/atelier/exemples/${f}.js`, import.meta.url), 'utf8');
const JOUEURS = [1, 2, 3].map((i) => ({ id: String(i), nom: 'J' + i, emoji: '🦊', couleur: '#ff6a4d', robot: true }));

test('la règle d’équilibre est dans les consignes de l’atelier', () => {
  const j = { nom: 'X', accroche: '', style: Object.keys(STYLES)[0], ambiance: 'nuit', min: 2, max: 4, minutes: 2, regles: ['a'], reponses: [], plan: '', demande: '' };
  assert.match(developpeur(j).consigne, /espérance/); assert.match(relecteur(j, { logique: '', ecran: '' }, '').consigne, /espérance/);
});

test('chaque agent reçoit les leçons, et chaque style son savoir-faire', () => {
  const c = { logique: 'L', ecran: 'E', css: '' };
  for (const style of Object.keys(STYLES)) {
    const j = { nom: 'X', accroche: '', style, ambiance: 'nuit', min: 2, max: 4, minutes: 2, regles: ['a'], reponses: [], plan: 'p', demande: 'd', contrat: 2 };
    for (const a of [concepteur(j), developpeur(j), retoucheur(j, c, 'plus vite'), relecteur(j, c, '')]) for (const m of [/vraies soirées/, /Mode social/, /Un lieu, pas un fond/, /espérance/]) assert.match(a.consigne, m, style);
    for (const a of [concepteur(j), developpeur(j), correcteur(j, c, ['x']), retoucheur(j, c, 'x')]) { assert.match(a.consigne, /### Le bilan d'une manche/); assert.doesNotMatch(a.consigne, /: undefined|^undefined|\$\{/m); assert.ok(!/\[object Object\]/.test(a.consigne)); }
  }
  assert.match(correcteur({ style: 'quiz', ambiance: 'nuit', regles: [], reponses: [] }, c, ['x']).consigne, /date d’une version précédente/, 'un ancien jeu garde son contrat');
});

test('les remplacements ciblés s’appliquent, ou sont refusés avec leur raison', () => {
  const avant = { logique: 'const a = 1;\nconst b = 2;\nconst c = 1;', ecran: 'y', css: '' }, m = (v, n) => `===MODIFIER LOGIQUE===\n<<<<<<<\n${v}\n=======\n${n}\n>>>>>>>\n===FIN===`;
  assert.equal(decouper(m('const b = 2;', 'const b = $1;'), avant).logique, 'const a = 1;\nconst b = $1;\nconst c = 1;');
  assert.throws(() => decouper(m('const z', 'x'), avant), /introuvable/); assert.throws(() => decouper(m('= 1;', 'x'), avant), /plusieurs fois/);
});

test('un bilan qui ne suit pas le classement est refusé', () => {
  const b = (...l) => ({ manche: 1, lignes: l.map(([place, gain, valeur = '3 coups'], i) => ({ id: String(i), place, gain, valeur })) }), e = (x, o) => jugerBilan(x, null, o).join(' ');
  assert.equal(e(b([1, 4], [2, 2], [3, 0])), ''); assert.equal(e(b([1, 0], [1, 0])), ''); assert.equal(e(b([1, 3], [1, 3], [3, -1])), '');
  assert.match(e(b([1, 2], [2, 3], [3, 0])), /ne suivent pas/); assert.match(e(b([1, 3], [2, 3])), /gagnent pareil/); assert.match(e(b([1, 3], [1, 3])), /tout le monde marque/); assert.match(e(b([1, 4], [2, 1])), /dernier marque/);
  assert.match(e(b([1, 4, ''], [2, 0])), /valeur/); assert.match(e(b([1, 4, '7.21 s'], [2, 0])), /virgule/); assert.equal(e(b([1, 3], [1, 3]), { collectif: true }), '');
  assert.match(jugerPartie({ scores: { 0: 9, 1: 0 }, debut: { 0: 0, 1: 0 }, bilans: [{ ...b([1, 4], [2, 0]), vuParJoueur: true, duree: 5000 }] }).join(' '), /ne tombent pas juste/);
});

test('les jeux modèles passent les contrôles, et chaque défaut déjà rencontré est attrapé', { timeout: 180000 }, async () => {
  const pf = { db: { reglage: () => null }, diffuser() {}, ia: { claudeInstalle: () => false } };
  {
    const a = creerAtelier(pf, mkdtempSync(join(tmpdir(), 'laip-modeles-')));
    const essayer = async (nom, style, minutes, fichier = '', avant = '', apres = '') => { const c = { logique: exemple(nom + '.logique'), ecran: exemple(nom + '.ecran'), css: '' }; if (avant) { assert.ok(c[fichier].includes(avant), 'passage à abîmer : ' + avant); c[fichier] = c[fichier].replace(avant, apres); } return (await a.simuler({ contrat: 2, style, min: style === 'soiree' ? 3 : 2, max: 6, minutes }, c)).erreurs; };
    const M = (...x) => essayer('majorite', 'soiree', 1.5, ...x), E = (...x) => essayer('etoiles', 'arcade', 1.4, ...x);
    assert.deepEqual(await M(), []); assert.deepEqual(await E(), []);
    for (const [quoi, erreurs, attendu] of [
      ['toute la table marque', await M('logique', 'g = haut === bas ? 0 : gains[i]', 'g = 3'), /gagnent pareil|tout le monde marque/],
      ['le dernier marque', await M('logique', 'n[r] === max ? 3 : 0;', 'n[r] === max ? 3 : 1;'), /dernier marque/],
      ['points hors bilan', await M('logique', 'e.points[j.id] += g;', 'e.points[j.id] += g + 1;'), /ne tombent pas juste/],
      ['pas de valeur', await M('logique', "valeur: r === undefined ? 'pas répondu' : ", "valeur: r !== undefined ? '' : "), /« valeur » est vide/],
      ['temps affiché faux', await M('logique', 'reste: Math.max(0, e.finA - ctx.maintenant)', 'reste: Math.max(0, e.finA - ctx.maintenant - 5000)'), /barre de temps est à zéro/],
      ['temps coupé trop tôt', await M('logique', 'reste: Math.max(0, e.finA - ctx.maintenant)', 'reste: Math.max(0, e.finA - ctx.maintenant + 5000)'), /s’arrête alors que/],
      ['bilan trop court', await M('logique', 'VOIR = 6000', 'VOIR = 2000'), /moins de 4 secondes/],
      ['départ sans prévenir', await E('logique', "phase: 'depart', finA: DEPART", "phase: 'jeu', finA: DUREE"), /phase « depart »/],
      ['le talent ne paie pas', await E('logique', 'q = ctx.niveau', 'q = 0.6'), /Bien jouer ne paie pas/],
      ['la paresse paie', await E('logique', 'e.points[j.id] = Math.max(0, e.points[j.id] - 4)', 'for (const k of js) if (!e.v[k.id].prises) e.points[k.id] += 30'), /Ne rien faire paie/],
      ['mode social oublié', await E('ecran', 'kit.social ? null : terrain(vue, kit)', 'terrain(vue, kit)'), /kit.social/],
    ]) assert.match(erreurs.join('\n'), attendu, quoi);
  }
});

test('les images de la partie arrivent à Claude avec la consigne', { skip: process.platform === 'win32' }, async () => {
  const d = mkdtempSync(join(tmpdir(), 'laip-images-')), f = join(d, 'claude'), avant = process.env.PARTY_CLAUDE;
  writeFileSync(f, `#!${process.execPath}\nlet s='';process.stdin.on('data',d=>s+=d).on('end',()=>{const m=JSON.parse(s).message.content;console.log(JSON.stringify({type:'system'}));console.log(JSON.stringify({type:'result',is_error:false,result:JSON.stringify({types:m.map(x=>x.type),texte:m[m.length-1].text,args:process.argv.includes('stream-json')})}));});`); chmodSync(f, 0o755); process.env.PARTY_CLAUDE = f;
  try { assert.deepEqual(await creerIA({ db: { reglage: () => null } }).claude('Regarde', { type: 'object' }, { images: ['aa', 'bb'] }), { types: ['image', 'image', 'text'], texte: 'Regarde\n\nRéponds uniquement par un objet JSON conforme à ce schéma :\n{"type":"object"}', args: true }); } finally { if (avant === undefined) delete process.env.PARTY_CLAUDE; else process.env.PARTY_CLAUDE = avant; }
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
if(s.includes('Tu es le concepteur')) return dire({refus:'',nom:'Étoiles',icone:'⭐',accroche:'Attrape.',regles:['Glisse.','Une étoile vaut 1 point.'],min:1,max:8,minutes:2,adultes:false,collectif:false,plan:'p',equilibre:'e',questions:[{question:'Durée ?',choix:['1 minute','2 minutes']}]});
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
  await jusqua(() => f.trames > 10 && g.trames > 10, 'images en direct'); assert.ok(['depart', 'jeu'].includes(f.vue.phase)); assert.ok(f.etat.salon.cree.nom);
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
