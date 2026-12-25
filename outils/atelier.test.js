// L'atelier de création : bac à sable, essais automatiques, puis un jeu inventé, fabriqué, corrigé, publié et joué avec un faux Claude.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { chmodSync, cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { STYLES, concepteur, correcteur, decouper, developpeur, metteurEnScene, peintre, relecteur, retoucheur } from '../lib/atelier/agents.js';
import { compiler, famillesDeReglages, jugerBilan, jugerCamera, jugerDebutants, jugerPartie, jugerReglages, jugerRoles, mesurerRoles } from '../lib/atelier/controles.js';
import { creerAtelier } from '../lib/atelier/index.js';
import { ajouterVersion, poserJeu } from './atelier-banc.js';
import { creerIA } from '../lib/ia.js';
import { lancerEnFond, nettoyerFond } from '../lib/ia-fond.js';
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
    for (const a of [concepteur(j), developpeur(j), peintre(j, c, []), metteurEnScene(j, c, ''), retoucheur(j, c, 'plus vite'), relecteur(j, c, '')]) for (const m of [/vraies soirées/, /réagit à la fin de chaque manche/, /Mode social/, /Un lieu, pas un fond/, /espérance/]) assert.match(a.consigne, m, style);
    for (const a of [concepteur(j), developpeur(j), peintre(j, c, [{ phase: 'jeu', tele: '{}', joueur: '{}' }]), metteurEnScene(j, c, '', ['i']), correcteur(j, c, ['x']), retoucheur(j, c, 'x')]) { assert.match(a.consigne, /### Le bilan d'une manche/); assert.doesNotMatch(a.consigne, /: undefined|^undefined|\$\{/m); assert.ok(!/\[object Object\]/.test(a.consigne)); }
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

test('un écran qui ne peut pas s’ouvrir est refusé avant tout essai', () => {
  assert.deepEqual(compiler(exemple('etoiles.ecran')), []); assert.match(compiler('const a = 1;\nlet x, a = null;\nfunction ecran() {}').join(), /ligne 2 \(« let x, a = null; »\)/); assert.deepEqual(compiler('const KIT = 1, top = 2;\nlet open;\nfunction ecran() {}'), [], 'LAIP ne réserve aucun nom'); assert.match(compiler('function ecran( {').join(), /impossible à ouvrir/);
});

test('un rôle tiré au sort qui paie trop est refusé', () => {
  const soirs = (h, v) => Array.from({ length: 14 }, (_, i) => ({ manche: 1, lignes: [{ id: '1', role: 'Humain', gain: h * (i % 3 === 2 ? 2 : 1) }, ...['2', '3', '4', '5'].map((id, k) => ({ id, role: 'Vampire', gain: v[(i + k) % v.length] * (i % 3 === 2 ? 2 : 1) }))] }));
  assert.match(jugerRoles(mesurerRoles(soirs(2.7, [2, -1, -1, -1]))).join(), /« Humain » gagne \+3,\d par manche en moyenne, « Vampire » -0,\d/); assert.deepEqual(jugerRoles(mesurerRoles(soirs(1, [2, -1, 2, 0]))), []);
  assert.match(jugerRoles([], 'const role = tirer();').join(), /ne portent pas « role »/); assert.deepEqual(jugerRoles([], '// aucun rôle\nconst controle = 1;'), []); assert.deepEqual(jugerRoles(mesurerRoles(soirs(9, [0]).slice(0, 3))), [], 'trop peu de mesures pour juger');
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

test('un calcul ralenti par un PC chargé ne finit pas la partie', { timeout: 60000 }, async () => {
  // Le premier calcul doit durer plus que l'ancien délai de 600 ms, qui finissait la partie. Chaque machine a sa vitesse : on triple le nombre de tours jusque-là, donc sans approcher des 4 s permises.
  const base = exemple('majorite.logique'); let ms = 0;
  for (let tours = 3e7; ms <= 650 && tours < 1e12; tours *= 3) {
    const m = new Moteur(true), lent = `let fait = 0; const vraiTic = jeu.tic; jeu.tic = (...a) => { if (!fait++) for (let i = 0, x = 0; i < ${tours}; i++) x = (x + i) | 0; return vraiTic(...a); };`;
    try { await m.charger(base + '\n' + lent); await m.appeler('creer', { graine: 1, joueurs: JOUEURS }); const t = Date.now(); await m.appeler('tic', { dt: 50 }); ms = Date.now() - t; assert.ok((await m.appeler('tic', { dt: 50 })).vues); } finally { m.fermer(); }
  }
  assert.ok(ms > 650, 'l’attente est trop courte pour prouver quelque chose : ' + ms + ' ms');
});

test('les jeux offerts sont installés, se simulent, et ne reviennent pas une fois supprimés', { timeout: 120000 }, async () => {
  const d = mkdtempSync(join(tmpdir(), 'laip-offerts-')), pf = { db: { reglage: () => null }, diffuser() {}, ia: { claudeInstalle: () => false } }, a = creerAtelier(pf, d);
  assert.equal(a.publics().length, OFFERTS);
  // Une partie joue la version publique : ses fichiers doivent être là dès la première installation, et revenir si une ancienne LAIP a annoncé une version sans la poser.
  const publiques = () => { for (const id of readdirSync(join(d, 'jeux'))) { const v = JSON.parse(readFileSync(join(d, 'jeux', id, 'jeu.json'), 'utf8')).versionPublique; assert.ok(v && readFileSync(join(d, 'jeux', id, 'v' + v, 'logique.js'), 'utf8').length > 1000, `${id} : version publique ${v} sans code`); } };
  publiques(); for (const id of readdirSync(join(d, 'jeux'))) { const f = join(d, 'jeux', id, 'jeu.json'); writeFileSync(f, JSON.stringify({ ...JSON.parse(readFileSync(f, 'utf8')), versionPublique: 99 })); } creerAtelier(pf, d); publiques();
  for (const x of a.publics()) { const id = x.id.slice(5), r = await a.simuler(JSON.parse(readFileSync(join(d, 'jeux', id, 'jeu.json'), 'utf8')), a.code(id)); assert.deepEqual(r.erreurs, [], x.nom); a.agir({ id: -1 }, { quoi: 'supprimer', id }, true); }
  assert.equal(creerAtelier(pf, d).publics().length, 0);
});

test('un jeu né sur ce PC, puis livré avec LAIP, n’est ni doublé, ni remplacé, ni publié', () => {
  const pf = { db: { reglage: () => null }, diffuser() {}, ia: { claudeInstalle: () => false } }, vus = [];
  for (const id of readdirSync(new URL('../lib/atelier/offerts/', import.meta.url))) {
    const d = mkdtempSync(join(tmpdir(), 'laip-ne-ici-')), f = join(d, 'jeux', id, 'jeu.json'), lire = () => JSON.parse(readFileSync(f, 'utf8')); creerAtelier(pf, d);
    const j = lire(), v = j.version, qui = { id: 1, pseudo: 'Ana', emoji: '🦊' }; delete j.livree;
    cpSync(join(d, 'jeux', id, 'v' + v), join(d, 'jeux', id, 'v1'), { recursive: true }); writeFileSync(join(d, 'jeux', id, 'v1', 'logique.js'), '// ancienne');
    Object.assign(j, { createur: qui, demande: 'mon idée', publie: 0, versionPublique: 0, versions: [{ v: 1, t: 1, quoi: 'Première version', regles: ['a'] }, { v, t: 2, quoi: 'Retouche', regles: j.regles, par: 1 }] }); writeFileSync(f, JSON.stringify(j));
    creerAtelier(pf, d); creerAtelier(pf, d); const x = lire();
    assert.deepEqual([x.version, x.versionPublique, x.publie, x.proposee, x.versions.length, x.createur.id, x.demande, x.livree], [v, 0, 0, undefined, 2, 1, 'mon idée', v], id); vus.push(id);
    assert.ok(!/\b(?:J1|192\.168)/.test(JSON.stringify(JSON.parse(readFileSync(new URL(`../lib/atelier/offerts/${id}/jeu.json`, import.meta.url), 'utf8')))));
  }
  assert.equal(vus.length, OFFERTS);
});

test('un jeu offert sorti officiellement rejoint les jeux de LAIP une seule fois, sans écraser une évolution', () => {
  const pf = { db: { reglage: () => null }, diffuser() {}, ia: { claudeInstalle: () => false } }, base = new URL('../lib/atelier/offerts/', import.meta.url), officiels = ['d6257dd9ee', 'fc9cc01a07', 'sumo-neon'];
  const d = mkdtempSync(join(tmpdir(), 'laip-officiel-')), hall = (a) => a.publics().filter((x) => x.standard).map((x) => x.id.slice(5)).sort();
  assert.deepEqual(hall(creerAtelier(pf, d)), officiels, 'installation neuve');
  for (const id of officiels) {
    const f = join(d, 'jeux', id, 'jeu.json'), V = (v) => join(d, 'jeux', id, 'v' + v), lire = () => JSON.parse(readFileSync(f, 'utf8')), o = JSON.parse(readFileSync(new URL(id + '/jeu.json', base), 'utf8')), L = o.version, code = (v, t) => { cpSync(V(L), V(v), { recursive: true }); if (t) writeFileSync(join(V(v), 'logique.js'), t); };
    const poser = (versions, plus) => { const j = { ...o, officiel: undefined, versionPublique: 1, publie: 5, ...plus, versions }; writeFileSync(f, JSON.stringify(j)); const a = creerAtelier(pf, d), x = lire(); return { a, x, r: [x.version, x.versionPublique, !!x.standard] }; }, vieille = { v: 1, t: 1, quoi: 'Première version', regles: ['a'], par: 1 };
    code(1, '// ancienne');
    // La version livrée est à l'essai chez son créateur : elle devient celle de tous.
    let q = poser([vieille, { v: L, t: 2, quoi: 'LAIP', regles: o.regles, livree: L }], { version: L, livree: L }); assert.deepEqual(q.r, [L, L, true], id); assert.equal(q.a.fiche('cree:' + id, 99).version, L);
    // L'hôte la remet avec les créations : elle y reste au démarrage suivant.
    q.a.promouvoir(id, false); assert.ok(!hall(creerAtelier(pf, d)).includes(id), 'le choix de l’hôte tient');
    // Une version de LAIP plus ancienne est à l'essai, l'autre arrive.
    code(L + 1, '// LAIP d’avant'); q = poser([vieille, { v: L + 1, t: 2, quoi: 'LAIP', regles: ['b'], livree: L - 1 }], { version: L + 1, livree: L - 1 }); assert.deepEqual([...q.r, q.x.proposee, q.x.regles], [L + 2, L + 2, true, null, o.regles], id);
    // La même, posée à la main à côté, sans que LAIP l'ait reconnue.
    code(L + 1); q = poser([vieille, { v: L + 1, t: 2, quoi: 'À la main', regles: ['b'] }, { v: L + 2, t: 3, quoi: 'LAIP', regles: o.regles, livree: L }], { version: L + 1, livree: L, proposee: L + 2 }); assert.deepEqual(q.r, [L + 2, L + 2, true], id);
    // Quelqu'un a fait évoluer le jeu ici : sa version reste celle de tous.
    code(L + 1, '// à moi'); q = poser([vieille, { v: L + 1, t: 2, quoi: 'Bananes', regles: ['b'], par: 1 }], { version: L + 1, versionPublique: L + 1, livree: L - 1 }); assert.deepEqual([...q.r, q.x.proposee], [L + 1, L + 1, true, L + 2], id);
    q = poser([vieille, { v: L, t: 2, quoi: 'LAIP', regles: o.regles, livree: L }], { version: L, livree: L, publie: 0, versionPublique: 0 }); assert.deepEqual(q.r, [L, 0, false], 'un jeu retiré le reste');
  }
  rmSync(d, { recursive: true, force: true });
});

test('une réponse coupée en plusieurs messages est recollée', { skip: process.platform === 'win32' }, async () => {
  const d = mkdtempSync(join(tmpdir(), 'laip-long-')), f = join(d, 'claude'), avant = process.env.PARTY_CLAUDE, m = (t) => JSON.stringify({ type: 'assistant', message: { content: [{ type: 'thinking', thinking: 'hum' }, { type: 'text', text: t }] } });
  const lignes = [JSON.stringify({ type: 'system' }), m('===LOGIQUE===\nconst a = 1;\ncon'), m('st b = 2;\n===ECRAN===\ny\n===FIN==='), JSON.stringify({ type: 'result', is_error: false, result: 'st b = 2;\n===ECRAN===\ny\n===FIN===' })].join('\n');
  writeFileSync(f, `#!${process.execPath}\nprocess.stdin.resume();process.stdin.on('end',()=>console.log(${JSON.stringify(lignes)}));`); chmodSync(f, 0o755); process.env.PARTY_CLAUDE = f;
  try { assert.deepEqual(decouper(await creerIA({ db: { reglage: () => null } }).claude('Écris', null)), { logique: 'const a = 1;\nconst b = 2;', ecran: 'y', css: '' }); } finally { if (avant === undefined) delete process.env.PARTY_CLAUDE; else process.env.PARTY_CLAUDE = avant; }
  assert.equal(decouper('===LOGIQUE===\nconst a\n===LOGIQUE===\nconst a = 1;\n===ECRAN===\ny\n===FIN===').logique, 'const a = 1;', 'une copie reprise du début remplace la première');
});

test('après les dernières corrections, les textes sont récrits d’après le code final', { timeout: 120000 }, async () => {
  const notes = new Map(), vus = [], concept = { nom: 'X', regles: ['a', 'b'], min: 1, max: 4, minutes: 1.4, plan: 'p', equilibre: 'plan', questions: [] }, texte = { regles: ['Vrai un.', 'Vrai deux.'], equilibre: 'vrai', questions: [{ question: 'Vrai ?', choix: ['oui', 'non'] }] };
  const pf = { db: { reglage: (k, v) => (v === undefined ? notes.get(k) ?? null : notes.set(k, v)) }, diffuser() {}, ia: { claudeInstalle: () => true, claude: async (c) => {
    const qui = ['Tu es le concepteur', 'Tu relis', 'Tu écris les textes', 'ce que les essais ont trouvé', 'Tu programmes les règles', 'le dessinateur et le programmeur', 'le metteur en scène des'].findIndex((x) => c.includes(x)); vus.push(qui);
    return [concept, { regles: ['Faux un.', 'Faux deux.'], equilibre: 'faux', questions: [], problemes: ['Le coquillage domine.'] }, texte, '===FIN===', `===LOGIQUE===\n${exemple('etoiles.logique')}\n===FIN===`, `===ECRAN===\n${exemple('etoiles.ecran')}\n===FIN===`, '===FIN==='][qui]; } } };
  const a = creerAtelier(pf, mkdtempSync(join(tmpdir(), 'laip-textes-'))), { id } = a.agir({ id: 1, pseudo: 'Zoé', emoji: '🦊' }, { quoi: 'creer', demande: 'Attraper des étoiles', style: 'arcade', ambiance: 'neon' });
  const j = await jusqua(() => { const x = a.dossierDe(id); assert.notEqual(x.etat, 'echec', x.echec); return x.etat === 'essai' && x; }, 'jeu prêt');
  assert.deepEqual(vus, [0, 4, 5, 6, 1, 3, 2]); assert.deepEqual([j.regles, j.equilibre, j.questions[0].question], [texte.regles, 'vrai', 'Vrai ?']);
});

test('un développeur trop lent recommence une seule fois, en plus simple', { timeout: 60000 }, async () => {
  const vus = [], notes = new Map(), pf = { db: { reglage: (k, v) => (v === undefined ? notes.get(k) ?? null : notes.set(k, v)) }, diffuser() {}, ia: { claudeInstalle: () => true, claude: async (consigne, schema, o) => {
    vus.push([!!schema, o.effort, o.delai, /dépassé le temps permis/.test(consigne)]); if (schema) return { nom: 'X', regles: ['a', 'b'], min: 2, max: 4, minutes: 2, plan: 'p', equilibre: 'e', questions: [] }; throw Object.assign(new Error('Claude a mis plus de 30 minutes à répondre.'), { lent: true }); } } };
  const a = creerAtelier(pf, mkdtempSync(join(tmpdir(), 'laip-lent-'))), { id } = a.agir({ id: 1, pseudo: 'Zoé', emoji: '🦊' }, { quoi: 'creer', demande: 'Une course de tortues', style: 'arcade', ambiance: 'neon' });
  await jusqua(() => a.dossierDe(id).etat === 'echec', 'échec'); assert.deepEqual(vus, [[true, 'high', 1500, false], [false, 'high', 3600, false], [false, 'medium', 3600, true]]); assert.match(a.dossierDe(id).echec, /30 minutes/); assert.equal(a.dossierDe(id).durees.length, 3);
});

test('une réponse pleine de réflexion laisse une trace, puis recommence une seule fois en écrivant tout de suite', { timeout: 60000, skip: process.platform === 'win32' }, async () => {
  const d = mkdtempSync(join(tmpdir(), 'laip-pleine-')), f = join(d, 'claude'), avant = process.env.PARTY_CLAUDE, vus = [], notes = new Map(), db = { reglage: (k, v) => (v === undefined ? notes.get(k) ?? null : notes.set(k, v)) };
  writeFileSync(f, `#!${process.execPath}\nprocess.stdin.resume();process.stdin.on('end',()=>console.log(JSON.stringify({type:'result',is_error:true,result:"API Error: Claude's response exceeded the "+process.env.CLAUDE_CODE_MAX_OUTPUT_TOKENS+" output token maximum. To configure this behavior, set the CLAUDE_CODE_MAX_OUTPUT_TOKENS environment variable."})));`); chmodSync(f, 0o755); process.env.PARTY_CLAUDE = f;
  try {
    const vrai = creerIA({ db }), pf = { db, diffuser() {}, ia: { claudeInstalle: () => true, claude: async (consigne, schema, o) => { if (schema) return { nom: 'X', regles: ['a', 'b'], min: 2, max: 4, minutes: 2, plan: 'p', equilibre: 'e', questions: [] }; vus.push([o.effort, /réflexion avait pris toute la place/.test(consigne)]); return vrai.claude(consigne, schema, o); } } };
    const a = creerAtelier(pf, d), { id } = a.agir({ id: 1, pseudo: 'Zoé', emoji: '🦊' }, { quoi: 'creer', demande: 'Une course de tortues', style: 'arcade', ambiance: 'neon' });
    await jusqua(() => a.dossierDe(id).etat === 'echec', 'échec'); const j = a.dossierDe(id);
    assert.deepEqual(vus, [['high', false], ['medium', true]]); assert.match(j.echec, /longueur maximale/); assert.equal(j.refus.length, 2); assert.match(j.refus[0].detail, /128000 output token maximum/);
  } finally { if (avant === undefined) delete process.env.PARTY_CLAUDE; else process.env.PARTY_CLAUDE = avant; }
});

test('un appel fini dont le numéro sert à un autre programme rend sa réponse et ne l’arrête pas', { timeout: 20000 }, async () => {
  const d = join(mkdtempSync(join(tmpdir(), 'laip-numero-')), 'appels'), autre = spawn(process.execPath, ['-e', 'setTimeout(()=>{},15000)'], { detached: true, stdio: 'ignore' });
  const demande = { dossier: d, cle: 'x', exe: process.execPath, args: ['-e', "console.log(JSON.stringify({type:'result',result:'ok'}))"], options: {}, entree: '', delai: 5 };
  try {
    await lancerEnFond(demande); const f = join(d, readdirSync(d).find((x) => x.endsWith('.json'))); writeFileSync(f, JSON.stringify({ pid: autre.pid, debut: Date.now() }));
    const t = Date.now(); assert.equal(JSON.parse((await lancerEnFond(demande)).sortie).result, 'ok'); assert.ok(Date.now() - t < 2000, 'la réponse déjà écrite est rendue tout de suite');
    nettoyerFond(d); await dormir(700); assert.equal(autre.exitCode ?? autre.signalCode, null, 'l’autre programme tourne toujours');
  } finally { autre.kill(); }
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

test('un jeu publié rejoint les jeux de LAIP si le PC l’accepte, et peut en repartir', { timeout: 60000 }, async () => {
  const x = await appel('/api/joueurs', '', { pseudo: 'Uma', emoji: '🦉', couleur: '#ffc94a' }), id = 'sumo-neon', dire = (b, code) => appel('/api/atelier', x.jeton, { id, ...b }, code), hote = (b, code) => appel('/api/hote', '', b, code);
  const hall = async () => (await appel('/api/accueil', x.jeton)).crees.find((j) => j.id === 'cree:' + id), pc = async () => (await appel('/api/hote', '')).atelier.jeux.find((j) => j.id === id);
  assert.equal((await hall()).standard, true, 'sorti officiellement'); await hote({ promouvoir: id, oui: false });
  assert.equal((await hall()).standard, false); await dire({ quoi: 'promouvoir' }, 400); await dire({ quoi: 'proposer' });
  assert.equal((await hall()).standard, false, 'proposer ne suffit pas'); assert.deepEqual([(await pc()).promotion.etat, (await pc()).promotion.par], ['demande', 'Uma']);
  await hote({ promouvoir: id, oui: false }); assert.equal((await pc()).promotion.etat, 'refus'); assert.equal((await hall()).standard, false);
  await dire({ quoi: 'proposer' }); await dire({ quoi: 'deproposer' }); assert.equal((await pc()).promotion, null);
  await dire({ quoi: 'proposer' }); await hote({ promouvoir: id, oui: true }); assert.equal((await hall()).standard, true); assert.equal((await pc()).promotion, null); await dire({ quoi: 'proposer' }, 400);
  await hote({ promouvoir: id, oui: false }); assert.equal((await hall()).standard, false, 'réversible'); assert.equal((await pc()).promotion, null);
  await hote({ promouvoir: 'inconnu', oui: true }, 400);
  const code = await new Promise((oui) => { const r = request(base + '/api/hote', { method: 'POST', headers: { host: '192.0.2.7:7777', 'content-type': 'application/json' } }, (y) => { y.resume(); oui(y.statusCode); }); r.end(JSON.stringify({ promouvoir: id, oui: true })); });
  assert.equal(code, 403, 'un téléphone ne peut pas décider'); assert.equal((await hall()).standard, false);
});

test('modifier un jeu le fait évoluer lui-même : essai par le demandeur, publication, retour en arrière', { timeout: 120000 }, async () => {
  const [c, x] = await Promise.all([['Nils', '🐻'], ['Ola', '🐸']].map(([pseudo, emoji]) => appel('/api/joueurs', '', { pseudo, emoji, couleur: '#ffc94a' }))), id = 'sumo-neon', dire = (b, code) => appel('/api/atelier', c.jeton, { id, ...b }, code);
  const fiche = async (q = c) => { const d = await appel('/api/atelier', q.jeton); return [...d.miens, ...d.autres].find((j) => j.id === id); }, public_ = async () => (await appel('/api/accueil', x.jeton)).crees.find((j) => j.id === 'cree:' + id);
  const pret = (v) => jusqua(async () => { const j = await fiche(); return j.etat === 'essai' && j.version === v && j; }, 'version ' + v), avant = await public_(), L = avant.version, nb = (await appel('/api/accueil', x.jeton)).crees.length;
  await dire({ quoi: 'modifier', demande: 'x' }, 400); assert.equal((await appel('/api/atelier', c.jeton)).miens.length, 0, 'une demande refusée ne laisse rien');
  assert.equal((await dire({ quoi: 'modifier', demande: 'Plus rapide' })).id, id); const j = await pret(L + 1);
  assert.equal(j.echec, null); assert.equal(j.nom, 'Sumo Néon', 'pas de numéro dans le nom'); assert.equal(j.versions.at(-1).quoi, 'Plus rapide'); assert.deepEqual(await public_(), avant, 'les autres gardent la version publiée pendant l’essai');
  await dire({ quoi: 'publier' }); assert.equal((await public_()).version, L + 1); assert.equal((await appel('/api/accueil', x.jeton)).crees.length, nb, 'toujours un seul jeu');
  await dire({ quoi: 'modifier', demande: 'Encore plus rapide' }); await pret(L + 2); await appel('/api/atelier', x.jeton, { quoi: 'modifier', id, demande: 'Plus lent' }); const y = await pret(L + 3); assert.equal(y.versionPublique, L + 1);
  await dire({ quoi: 'revenir', v: L }); await dire({ quoi: 'publier' }); assert.deepEqual(await public_(), avant, 'retour à la version livrée'); await dire({ quoi: 'revenir', v: 99 }, 400);
});

test('une mise à jour de LAIP n’écrase pas les évolutions, et une ancienne copie peut rejoindre son jeu', () => {
  const d = mkdtempSync(join(tmpdir(), 'laip-versions-')), suivies = [], pf = { db: { reglage: () => null, joueur: () => ({}), fondreNotes: (de, vers) => suivies.push(de + ' ' + vers) }, diffuser() {}, ia: { claudeInstalle: () => false } }, dir = join(d, 'jeux', 'sumo-neon'), f = join(dir, 'jeu.json'), lire = () => JSON.parse(readFileSync(f, 'utf8')), ecrire = (j) => writeFileSync(f, JSON.stringify(j));
  const ouvrir = () => creerAtelier(pf, d), qui = { id: 7, pseudo: 'Zoé', emoji: '🦊' }, trouver = (a) => { const v = a.vue(7); return [...v.miens, ...v.autres].find((j) => j.id === 'sumo-neon'); };
  const L = JSON.parse(readFileSync(new URL('../lib/atelier/offerts/sumo-neon/jeu.json', import.meta.url), 'utf8')).version;
  ouvrir(); let j = lire(); assert.equal(j.version, L); assert.equal(j.versions.length, 1, 'seule la version livrée avec ses fichiers est proposée');
  // Installation d'avant la 0.7, restée en version 1, jamais modifiée : elle suit LAIP.
  j = lire(); delete j.livree; Object.assign(j, { version: 1, versionPublique: 1, versions: [{ v: 1, t: 1, quoi: 'Première version', regles: ['a'] }] }); ecrire(j); ouvrir(); j = lire(); assert.deepEqual([j.version, j.versionPublique, j.livree, j.proposee], [2, 2, L, undefined]);
  // Une copie d'avant la 0.7, ajoutée au jeu d'origine : version 3, publiée, et plus qu'un seul jeu.
  const copie = { ...j, id: 'c0c0', nom: 'Sumo Néon 2', createur: qui, inspire: { id: 'sumo-neon', nom: 'Sumo Néon', pseudo: 'LAIP' }, publie: 0, version: 1, versions: [{ v: 1, t: 1, quoi: 'Avec des bananes', regles: ['bananes'] }], regles: ['bananes'], livree: undefined }, dc = join(d, 'jeux', 'c0c0', 'v1');
  mkdirSync(dc, { recursive: true }); writeFileSync(join(d, 'jeux', 'c0c0', 'jeu.json'), JSON.stringify(copie)); for (const x of ['logique.js', 'ecran.js', 'style.css']) writeFileSync(join(dc, x), '// copie');
  let a = ouvrir(); for (const quoi of ['supprimer', 'retirer']) assert.throws(() => a.agir(qui, { quoi, id: 'sumo-neon' }), /créé ce jeu/, 'réservé au créateur et au PC'); assert.throws(() => a.agir({ id: 8 }, { quoi: 'fondre', id: 'c0c0' })); assert.equal(a.agir(qui, { quoi: 'fondre', id: 'c0c0' }).id, 'sumo-neon');
  assert.equal(a.publics().length, OFFERTS); assert.equal(a.publics().find((x) => x.id === 'cree:sumo-neon').nom, 'Sumo Néon'); assert.equal(a.fiche('cree:sumo-neon', 99).code.logique, '// copie'); assert.deepEqual(a.fiche('cree:sumo-neon', 99).regles, ['bananes']);
  // Au démarrage, une copie partie de la version jouée devient d'office la suivante, avec ses questions ; une copie partie d'ailleurs reste à part.
  for (const [id, depart] of [['c1c1', '// copie'], ['c2c2', '// autre']]) { for (const [v, t] of [[1, depart], [2, '// retouche ' + id]]) { const dv = join(d, 'jeux', id, 'v' + v); mkdirSync(dv, { recursive: true }); for (const y of ['logique.js', 'ecran.js', 'style.css']) writeFileSync(join(dv, y), t); } writeFileSync(join(d, 'jeux', id, 'jeu.json'), JSON.stringify({ ...copie, id, cree: 5, version: 2, questions: [{ question: 'Glace ?', choix: ['oui', 'non'] }], versions: [{ v: 1 }, { v: 2, t: 5, quoi: 'Barre réparée' }] })); }
  a = ouvrir(); let z = trouver(a); assert.deepEqual([z.version, z.versionPublique, z.versions.at(-1).quoi, z.questions.length], [4, 4, 'Barre réparée', 1]); assert.equal(a.code('sumo-neon').logique, '// retouche c1c1'); assert.equal(a.code('sumo-neon', 3).logique, '// copie');
  assert.deepEqual(a.vue(7).miens.map((j) => j.id).sort(), ['c2c2', 'sumo-neon']); assert.equal(a.noms()['cree:c1c1'], 'Sumo Néon'); a.agir(qui, { quoi: 'supprimer', id: 'c2c2' });
  // Une copie reprise par la 0.6.11 n'avait pas noté la version livrée : elle est retrouvée, sans quoi la prochaine livraison serait ignorée.
  const garde = lire(); j = lire(); delete j.livree; for (const y of j.versions) delete y.livree; ecrire(j); ouvrir(); j = lire(); assert.deepEqual([j.livree, j.version, j.versionPublique, j.versions.find((y) => y.v === 2).livree], [L, 4, 4, L]); ecrire(garde);
  // LAIP livre une version plus récente (ici, l'installation croit n'avoir reçu que la 1) : la version évoluée reste, l'autre est proposée.
  j = lire(); j.livree = 1; ecrire(j); a = ouvrir(); let x = trouver(a); assert.deepEqual([x.version, x.versionPublique, x.proposee], [4, 4, 5]); assert.equal(a.code('sumo-neon', 3).logique, '// copie');
  { const e = mkdtempSync(join(tmpdir(), 'laip-regles-')); cpSync(d, e, { recursive: true }); const t = join(e, 'r.txt'), g = () => JSON.parse(readFileSync(join(e, 'jeux', 'sumo-neon', 'jeu.json'), 'utf8')); writeFileSync(t, 'Pousse.\r\nReste dedans.\r\n');
    execFileSync(process.execPath, ['outils/atelier-regles.js', e, 'sumo-neon', t], { cwd: new URL('..', import.meta.url) }); const y = g(), v = y.version;
    assert.deepEqual([v, y.versionPublique, y.questions.length, y.regles], [6, 6, 1, ['Pousse.', 'Reste dedans.']]); assert.deepEqual(y.versions.find((x) => x.v === 4).regles, ['bananes']); assert.equal(readFileSync(join(e, 'jeux', 'sumo-neon', 'v6', 'logique.js'), 'utf8'), '// retouche c1c1'); }
  // La version à l'essai est déjà, au code près, celle que LAIP apporte : rien de plus, et la version publique ne change pas.
  { const e = mkdtempSync(join(tmpdir(), 'laip-deja-')); cpSync(d, e, { recursive: true }); const f = join(e, 'jeux', 'sumo-neon', 'jeu.json'), g = () => JSON.parse(readFileSync(f, 'utf8')), y = g(); y.versions = y.versions.filter((q) => q.v !== 5); y.versions.find((q) => q.v === 4).livree = undefined; Object.assign(y, { livree: 1, versionPublique: 3, proposee: null }); writeFileSync(f, JSON.stringify(y)); cpSync(fileURLToPath(new URL('../lib/atelier/offerts/sumo-neon', import.meta.url)), join(e, 'jeux', 'sumo-neon', 'v4'), { recursive: true });
    creerAtelier({ db: { reglage: () => null, joueur: () => null }, diffuser() {}, ia: { claudeInstalle: () => false } }, e); const z = g(); assert.deepEqual([z.version, z.versionPublique, z.livree, z.proposee, z.versions.length], [4, 3, L, null, y.versions.length]); rmSync(e, { recursive: true, force: true }); }
  a.agir(qui, { quoi: 'revenir', id: 'sumo-neon', v: 5 }); assert.equal(a.fiche('cree:sumo-neon', 99).version, 4); a.agir(qui, { quoi: 'publier', id: 'sumo-neon' }); assert.equal(trouver(a).proposee, null); assert.notEqual(a.fiche('cree:sumo-neon', 99).code.logique, '// copie');
  assert.throws(() => a.agir(qui, { quoi: 'modifier', id: 'sumo-neon', demande: 'Plus rapide' }), /Claude Code/); assert.equal(trouver(a).retouche, lire().retouche ?? undefined, 'une demande refusée ne change rien');
  assert.ok(suivies.some((x) => /^cree:.+ cree:sumo-neon$/.test(x)), 'les étoiles de la copie rejoignent le jeu');
});

test('Un jeu fabriqué à part se pose dans LAIP, à l’essai, pour son seul créateur', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'laip-poser-')), src = join(tmp, 'src'), donnees = join(tmp, 'donnees');
  try {
    cpSync(fileURLToPath(new URL('../lib/atelier/offerts/sumo-neon', import.meta.url)), src, { recursive: true });
    const o = JSON.parse(readFileSync(join(src, 'jeu.json'), 'utf8')); writeFileSync(join(src, 'jeu.json'), JSON.stringify({ ...o, id: 'abc123' }));
    poserJeu(src, donnees, { id: 7, pseudo: 'Zoé', emoji: '🦊' });
    const a = creerAtelier({ db: { reglage: () => null, joueur: () => null }, diffuser() {}, ia: { claudeInstalle: () => false } }, donnees);
    assert.equal(a.fiche('cree:abc123', 7).version, 1); assert.ok(a.code('abc123').logique.length > 100);
    assert.equal(a.fiche('cree:abc123', 8), null); assert.ok(!a.publics().some((x) => x.id === 'cree:abc123'));
    assert.throws(() => poserJeu(src, donnees, { id: 7 }), /déjà là/);
    assert.throws(() => ajouterVersion(src, donnees, 4, 'Trop tard'), /Le jeu a changé/); ajouterVersion(src, donnees, 1, 'Corrections');
    const b = creerAtelier({ db: { reglage: () => null, joueur: () => null }, diffuser() {}, ia: { claudeInstalle: () => false } }, donnees); assert.equal(b.fiche('cree:abc123', 7).version, 2); assert.equal(b.fiche('cree:abc123', 8), null);
  } finally { rmSync(tmp, { recursive: true, force: true }); }
});

test('plusieurs jeux se fabriquent ensemble, une limite d’abonnement fait patienter, un arrêt n’en touche qu’un', { timeout: 60000 }, async () => {
  process.env.LAIP_PATIENCE = '40'; const notes = new Map([['atelier', { ensemble: 2 }]]), attente = []; let limites = 0;
  const pf = { db: { reglage: (k, v) => (v === undefined ? notes.get(k) ?? null : notes.set(k, v)) }, diffuser() {}, ia: { claudeInstalle: () => true, claude: (c, s, o) => {
    if (/Premier jeu/.test(c) && limites++ < 2) return Promise.reject(Object.assign(new Error('You have hit your limit'), { limite: true }));
    return new Promise((oui, non) => { o.suivi({ kill: () => non(new Error('tué')) }); attente.push(() => oui({ nom: 'X', regles: ['a', 'b'], min: 1, max: 4, minutes: 1.4, plan: 'p', equilibre: 'e', questions: [{ question: 'Ça va ?', choix: ['oui', 'non'] }] })); }); } } };
  const a = creerAtelier(pf, mkdtempSync(join(tmpdir(), 'laip-ensemble-'))), moi = { id: 1, pseudo: 'Zoé', emoji: '🦊' }; delete process.env.LAIP_PATIENCE;
  const ids = ['Premier jeu de course', 'Deuxième jeu de course', 'Troisième jeu de course'].map((demande) => a.agir(moi, { quoi: 'creer', demande, style: 'arcade', ambiance: 'neon' }).id), etats = () => ids.map((i) => a.dossierDe(i).etat);
  assert.deepEqual(etats(), ['travail', 'travail', 'file']); assert.equal(a.resume(1).travail.nombre, 2);
  await jusqua(() => attente.length === 2, 'reprise après la limite'); assert.equal(limites, 3); assert.ok(a.dossierDe(ids[0]).etapes.some((e) => /limite de l’abonnement/.test(e.texte)));
  a.agir(moi, { quoi: 'annuler', id: ids[1] }); await jusqua(() => a.dossierDe(ids[2]).etat === 'travail' && attente.length === 3, 'le troisième prend la place');
  assert.deepEqual(etats(), ['travail', 'echec', 'travail']); attente.forEach((f) => f()); await jusqua(() => !a.occupe(), 'fin'); assert.deepEqual(etats(), ['questions', 'echec', 'questions']);
});

test('un arrêt de LAIP ne perd aucune fabrication : elle reprend à la dernière étape gardée', { timeout: 120000 }, async () => {
  const d = mkdtempSync(join(tmpdir(), 'laip-reprise-')), notes = new Map([['atelier', { ensemble: 1 }]]), vus = []; let bloque = true;
  const dire = (c) => { const qui = ['Tu es le concepteur', 'Tu programmes les règles', 'le dessinateur et le programmeur', 'le metteur en scène des', 'Tu relis'].findIndex((x) => c.includes(x)); vus.push(qui); return qui; };
  const pf = { db: { reglage: (k, v) => (v === undefined ? notes.get(k) ?? null : notes.set(k, v)) }, diffuser() {}, ia: { claudeInstalle: () => true, claude: async (c) => {
    const qui = dire(c); if (qui === 2 && bloque) return new Promise(() => {}); // LAIP s'arrête pendant le dessin
    return [{ nom: 'X', regles: ['a', 'b'], min: 1, max: 4, minutes: 1.4, plan: 'p', equilibre: 'e', questions: [] }, `===LOGIQUE===\n${exemple('etoiles.logique')}\n===FIN===`, `===ECRAN===\n${exemple('etoiles.ecran')}\n===FIN===`, '===FIN===', { regles: ['Un.', 'Deux.'], equilibre: 'e', questions: [], problemes: [] }][qui]; } } };
  const qui = { id: 1, pseudo: 'Zoé', emoji: '🦊' }, creer = (demande) => a.agir(qui, { quoi: 'creer', demande, style: 'arcade', ambiance: 'neon' }).id, a = creerAtelier(pf, d), un = creer('Attraper des étoiles'), deux = creer('Un autre jeu en file');
  await jusqua(() => vus.includes(2), 'le dessinateur travaille'); bloque = false; vus.length = 0;
  const b = creerAtelier(pf, d); assert.equal(b.vue(1).miens.length, 2, 'les deux restent dans l’atelier'); for (const id of [un, deux]) assert.equal(b.dossierDe(id).etat, 'file');
  for (const id of [un, deux]) await jusqua(() => { const x = b.dossierDe(id); assert.notEqual(x.etat, 'echec', x.echec); return x.etat === 'essai'; }, 'jeu prêt');
  assert.deepEqual(vus, [2, 3, 4, 0, 1, 2, 3, 4], 'le premier repart du dessin, sans refaire ses règles'); assert.equal(notes.get('atelier-jour').n, 2, 'une reprise ne compte pas');
});

test('un redémarrage pendant une relance reprend la relance, pas le premier essai', { timeout: 60000 }, async () => {
  const d = mkdtempSync(join(tmpdir(), 'laip-relance-')), notes = new Map(), vus = []; let bloque = true;
  const pf = { db: { reglage: (k, v) => (v === undefined ? notes.get(k) ?? null : notes.set(k, v)) }, diffuser() {}, ia: { claudeInstalle: () => true, claude: async (c, schema, o) => {
    if (schema) return { nom: 'X', regles: ['a', 'b'], min: 2, max: 4, minutes: 2, plan: 'p', equilibre: 'e', questions: [] };
    vus.push([o.effort, /réflexion avait pris toute la place/.test(c), o.fond.cle]); if (o.effort === 'high') throw Object.assign(new Error('trop long'), { pleine: true });
    if (bloque) return new Promise(() => {}); throw new Error('fin de l’essai'); } } };
  const a = creerAtelier(pf, d), { id } = a.agir({ id: 1, pseudo: 'Zoé', emoji: '🦊' }, { quoi: 'creer', demande: 'Une course de tortues', style: 'arcade', ambiance: 'neon' });
  await jusqua(() => vus.length === 2, 'la relance travaille'); bloque = false; const b = creerAtelier(pf, d); await jusqua(() => b.dossierDe(id).etat === 'echec', 'suite après le redémarrage');
  assert.deepEqual(vus.map((x) => x[0]).slice(0, 3), ['high', 'medium', 'medium']); assert.deepEqual(vus[2], vus[1], 'même consigne et même clé : l’appel en cours est retrouvé');
});

test('un redémarrage de LAIP n’interrompt pas Claude : la même réponse est attendue, pas redemandée', { skip: process.platform === 'win32', timeout: 60000 }, async () => {
  const d = mkdtempSync(join(tmpdir(), 'laip-fond-')), f = join(d, 'claude'), appels = join(d, 'appels.txt'), port = PORT + 7, u = `http://127.0.0.1:${port}`; writeFileSync(appels, '');
  writeFileSync(f, `#!${process.execPath}\nconst fs=require('fs');fs.appendFileSync(${JSON.stringify(appels)},'x');process.stdin.resume().on('end',()=>setTimeout(()=>console.log(JSON.stringify({type:'result',is_error:false,result:JSON.stringify({refus:'',nom:'Lente',icone:'🐢',accroche:'a',regles:['Un.','Deux.'],min:1,max:4,minutes:2,plan:'p',equilibre:'e',questions:[{question:'Q ?',choix:['a','b']}]})})),4000));`); chmodSync(f, 0o755);
  const ouvrir = async () => { const s = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'serveur.js'], { cwd: new URL('..', import.meta.url), env: { ...process.env, PARTY_DONNEES: join(d, 'd'), PARTY_PORT: port, PARTY_CLAUDE: f, LAIP_NAVIGATEUR: '' }, stdio: 'ignore' }); await jusqua(() => fetch(u).then(() => true, () => false), 'serveur'); return s; };
  const post = async (c, j, b) => (await fetch(u + c, { method: b ? 'POST' : 'GET', headers: { 'content-type': 'application/json', 'x-jeton': j || '' }, body: b && JSON.stringify(b) })).json();
  let s = await ouvrir(); const { jeton } = await post('/api/joueurs', '', { pseudo: 'Zoé', emoji: '🦊', couleur: '#ff6a4d' }), { id } = await post('/api/atelier', jeton, { quoi: 'creer', demande: 'Une course très lente', style: 'arcade', ambiance: 'neon' });
  await jusqua(() => readFileSync(appels, 'utf8').length === 1, 'Claude travaille'); s.kill('SIGTERM'); await new Promise((o) => s.on('exit', o));
  s = await ouvrir(); try {
    const j = await jusqua(async () => { const x = (await post('/api/atelier', jeton)).miens.find((y) => y.id === id); assert.notEqual(x.etat, 'echec', x.echec); return x.etat === 'questions' && x; }, 'questions');
    assert.equal(j.nom, 'Lente'); assert.equal(readFileSync(appels, 'utf8').length, 1, 'un seul appel à Claude');
    const deux = (await post('/api/atelier', jeton, { quoi: 'creer', demande: 'Une autre course très lente', style: 'arcade', ambiance: 'neon' })).id; await jusqua(() => readFileSync(appels, 'utf8').length === 2, 'second appel');
    await dormir(300); const m = readdirSync(join(d, 'd', 'jeux', deux, 'appels')).find((x) => x.endsWith('.json')), { pid } = JSON.parse(readFileSync(join(d, 'd', 'jeux', deux, 'appels', m), 'utf8'));
    await post('/api/atelier', jeton, { quoi: 'annuler', id: deux }); await jusqua(() => { try { process.kill(pid, 0); return false; } catch { return true; } }, 'arrêter un jeu arrête bien son Claude');
  } finally { s.kill(); }
});

test('une scène 3D qui peine s’allège, une télé à 30 Hz garde tout', () => {
  const source = readFileSync(new URL('../public/kit.js', import.meta.url), 'utf8').match(/  var vite3 = 0[\s\S]*?\n  }\n/)[0];
  const palier = (ms, secondes = 60) => { const c = { _w: 100 }, s = { rendu: { domElement: { width: 100 } }, scene: { traverse() {} } }, f = new Function(source + 'return alleger;')(); for (let t = 0, i = 0; t < secondes * 1000; i++) { const d = ms(i, t); f(c, s, d / 1000); t += d; } return c._palier || 0; };
  const bouge = (i) => ((i * 7) % 5 - 2) * 0.6;
  assert.equal(palier((i) => 33.3 + bouge(i)), 0, 'télé à 30 Hz'); assert.equal(palier((i) => (i % 20 ? 33.3 : 66.6)), 0, '30 Hz avec des à-coups'); assert.equal(palier(() => 16.7), 0, 'écran à 60 Hz');
  assert.equal(palier((i, t) => (t < 1000 ? 16.7 : 33.3)), 4, 'un écran rapide tombé à 30 images par seconde'); assert.equal(palier(() => 60), 4, 'un appareil lent');
});

test('un réglage voté par la table qui ne change rien est refusé, un vrai réglage passe', { timeout: 60000 }, async () => {
  const jeu = (manches) => `const jeu = { cadence: 4, creer() { return { phase: 'reglages', finA: 8000, votes: {}, manches: 2 }; },
    action(e, id, a) { if (e.phase === 'reglages' && a && a.type === 'duree') e.votes[id] = a.v; },
    tic(e, dt, ctx) { if (e.phase === 'reglages' && ctx.maintenant >= e.finA) { e.phase = 'jeu'; const l = Object.values(e.votes).includes('longue'); e.manches = ${manches}; e.finA = ctx.maintenant + e.manches * 30000; } else if (e.phase === 'jeu' && ctx.maintenant >= e.finA) e.phase = 'fin'; },
    vue(e, id, ctx) { return { phase: e.phase, manches: e.phase === 'jeu' ? e.manches : null, reste: Math.max(0, e.finA - ctx.maintenant) }; }, robot() { return { type: 'duree', v: 'courte' }; }, fini(e) { return e.phase === 'fin'; }, scores(e, ctx) { const r = {}; for (const j of ctx.joueurs) r[j.id] = +j.id; return r; } };`;
  const familles = famillesDeReglages([{ type: 'duree', v: 'courte' }, { type: 'duree', v: 'longue' }, { type: 'duree', v: 'courte' }, { type: 'pret' }, { type: 'equipe', t: 'a' }, { type: 'equipe', t: 'b' }]); assert.deepEqual(familles, [[{ type: 'duree', v: 'courte' }, { type: 'duree', v: 'longue' }]]);
  const essayer = async (code) => { const m = new Moteur(); try { await m.charger(code); const l = []; for (const action of familles[0]) { const s = await m.appeler('simuler', { n: 3, min: 2, graine: 21, mode: 'normal', minutes: 20, regle: action }); l.push({ action, duree: s.duree, marque: s.marque, resultat: JSON.stringify([s.scores, s.bilans]) }); } return l; } finally { m.fermer(); } };
  const vrai = await essayer(jeu('l ? 6 : 2')); assert.ok(vrai[1].duree > vrai[0].duree + 100000); assert.deepEqual(jugerReglages([vrai]), []); assert.match(jugerReglages([await essayer(jeu('2'))]).join(), /Réglage sans effet/);
  assert.match(jugerReglages([await essayer(jeu('l ? 3 : 2'))]).join(), /se sent à peine/);
  assert.match(jugerReglages([[{ ...vrai[0] }, { ...vrai[1], duree: 70 * 60000 }]]).join(), /70 minutes/);
});

test('une table de débutants doit voir la fin', () => {
  const b = (v) => [{ lignes: v.map((valeur) => ({ valeur })) }, { lignes: v.map((valeur) => ({ valeur })) }];
  assert.deepEqual(jugerDebutants(6 * 60000, 4 * 60000, b(['32 s', '40 s', 'pas arrivé'])), []); assert.match(jugerDebutants(6 * 60000, 4 * 60000, b(['pas arrivé', 'pas arrivé', '40 s', 'Pas arrivée'])).join(), /n’arrivent jamais/); assert.match(jugerDebutants(25 * 60000, 5 * 60000, []).join(), /25 minutes/);
});

test('une caméra perdue ou à l’envers est nommée', () => {
  const r = (x) => [{ persos: 3, vus: 2, moi: true, envers: false, ...x }]; assert.equal(jugerCamera(r({}), true), ''); assert.equal(jugerCamera([], true), ''); assert.match(jugerCamera(r({ vus: 0 }), true), /aucun personnage/); assert.match(jugerCamera(r({ moi: false }), false), /son propre personnage/); assert.match(jugerCamera(r({ envers: true }), true), /tête en bas/);
});

test('la caméra 3D contourne le joueur sans le traverser et passe devant un mur ; le lissage n’a ni saut ni dépassement', () => {
  const source = readFileSync(new URL('../public/kit.js', import.meta.url), 'utf8'), T = {}; new Function('exports', 'module', 'console', readFileSync(new URL('../public/trois.js', import.meta.url), 'utf8'))(T, {}, { warn() {} });
  const code = source.slice(source.indexOf('    s.obstacle = function'), source.indexOf('    s.secouer = function')), s = { camera: new T.PerspectiveCamera(), scene: new T.Scene(), t: 0, _persos: [], _murs: [] }; new Function('s', 'T', 'kit', 'var oeil = null, rayon = new T.Raycaster();' + code)(s, T, { moi: '1' });
  const p = s.camera.position, haut = () => new T.Vector3(0, 1, 0).applyQuaternion(s.camera.quaternion).y; let pres = 99, saut = 0, avant;
  s.suivre(0, 0, 0, { angle: 0 }, 0); avant = p.clone(); for (let i = 0; i < 120; i++) { s.suivre(0, 0, 0, { angle: Math.PI }, 1 / 60); pres = Math.min(pres, Math.hypot(p.x, p.z)); saut = Math.max(saut, p.distanceTo(avant)); avant = p.clone(); assert.ok(haut() > 0.3); }
  assert.ok(pres > 6.5, 'demi-tour autour du joueur : ' + pres); assert.ok(saut < 0.6, 'sans saut : ' + saut); assert.ok(Math.abs(p.z - 7) < 0.3, 'arrivée derrière lui');
  const mur = new T.Mesh(new T.BoxGeometry(10, 10, 0.5), new T.MeshBasicMaterial()); mur.position.set(0, 0, 3); s.scene.add(mur); s.obstacle(mur); s.suivre(0, 0, 0, { angle: Math.PI }, 1 / 60); assert.ok(p.z < 2.75, 'devant le mur : ' + p.z);
  let t = 0; const doux = new Function('performance', 'essai', 'doux', 'return {' + source.match(/^    doux: function.*$/m)[0] + '}.doux')({ now: () => t }, false, {}), v = []; for (let i = 0, d = 0; i < 300; i++) { t = i * 16.7; const x = doux('x', Math.floor(t / 50) * 15); if (i > 100) v.push(x - d); d = x; } assert.ok(Math.min(...v) > 0.8 * 5 && Math.max(...v) < 1.2 * 5, 'allure régulière');
});

test('kit.devancer répond tout de suite et finit au même endroit que le serveur, malgré le retard du Wi-Fi', () => {
  const source = readFileSync(new URL('../public/kit.js', import.meta.url), 'utf8'), corps = source.match(/^    devancer: function[\s\S]*?^    },/m)[0]; let t = 0;
  const kit = new Function('performance', 'horloge', `var essai = false, muet = false, avance = {}, vue = null; var k = {${corps}}; return { voir: function (v) { vue = v; }, devancer: k.devancer };`)({ now: () => t });
  let serveur = 0, vu = 0; const envois = [], main = (ms) => (ms > 1000 && ms < 2000 ? 1 : 0); let depart = null, saut = 0, der = 0;
  for (let i = 0; i < 1200; i++) { t = i * 4; serveur += main(t - 60) * 3 * 0.004; if (i % 12 === 0) envois.push([t + 50, serveur]); while (envois.length && envois[0][0] <= t) { vu = envois.shift()[1]; kit.voir({}); } if (i % 4) continue; const x = kit.devancer('x', vu, (y, dt) => y + main(t) * 3 * dt); if (depart === null && x > 0.05) depart = t; saut = Math.max(saut, Math.abs(x - der)); der = x; }
  assert.ok(depart < 1050, 'le personnage part en ' + (depart - 1000) + ' ms'); assert.ok(Math.abs(der - serveur) < 0.05, 'même arrivée : ' + der + ' et ' + serveur); assert.ok(saut < 0.12, 'sans à-coup : ' + saut);
});

test('les grandes images d’un jeu livré avec LAIP existent, et son cadre n’en laisse passer aucune autre', () => {
  let n = 0; for (const id of readdirSync(new URL('../lib/atelier/offerts/', import.meta.url))) for (const x of ['ecran.js', 'style.css']) {
    for (const [, u] of readFileSync(new URL(`../lib/atelier/offerts/${id}/${x}`, import.meta.url), 'utf8').matchAll(/url\(["']?(?!data:|#)([^"')]+)/g)) { n++; assert.ok(u.startsWith(`/images-jeux/${id}/`), u); assert.ok(readFileSync(new URL('../public' + u, import.meta.url)).length > 1000, u); }
  }
  assert.ok(n >= 10); assert.match(readFileSync(new URL('../public/cree.js', import.meta.url), 'utf8'), /img-src data: ' \+ o \+ '\/images-jeux\/;/);
});
