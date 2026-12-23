// Grillé ! : la base de questions relue par la machine, l'équilibre, des centaines de parties jouées seules, puis une partie par le réseau.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mesurer, MINIS_MESURES } from './toz-mesures.js';
import * as R from '../lib/toz/regles.js';
process.env.PARTY_TEMPO = '0.0015';
const { BASE, PAQUETS, compter } = await import('../lib/toz/base.js');
const { Toz, MINIS } = await import('../lib/toz.js');
const { JEUX } = await import('../lib/salon.js');
const { profilVierge } = await import('../lib/memoire.js');
const contenu = await import('../lib/contenu.js');
const dormir = (ms) => new Promise((o) => setTimeout(o, ms));
const toutes = Object.entries(BASE).flatMap(([genre, x]) => PAQUETS.flatMap((p) => x[p].map((q) => ({ genre, p, ...q, tout: [q.texte, q.a, q.b, q.bas, q.haut].filter(Boolean).join(' ') }))));

test('questions : plus de mille, bien formées, typographie française', () => {
  assert.ok(compter() >= 1000, String(compter())); assert.equal(new Set(toutes.map((q) => q.id)).size, toutes.length, 'identifiants uniques');
  for (const g in BASE) for (const p of PAQUETS) assert.ok(BASE[g][p].length >= 12, `${g} ${p} : ${BASE[g][p].length}`);
  for (const q of toutes) {
    assert.ok(q.tout.length < 170, 'trop long : ' + q.tout); assert.ok(!/ {2}|'|\.\.|undefined| [?!:;»]/.test(q.tout), 'typographie : ' + q.tout); assert.ok(!/[—–]/.test(q.tout), q.tout);
    if (q.genre === 'prefere') assert.ok(q.a && q.b && q.a !== q.b, q.tout); if (q.genre === 'thermo') assert.ok(q.bas && q.haut, q.tout);
    if (['pourrait', 'toimoi'].includes(q.genre)) assert.ok(!/[.?!]\s*\?$/.test(q.texte), q.texte);
    if (['verites', 'actions'].includes(q.genre)) assert.match(q.texte, /[.?!]$/);
  }
});

test('questions : aucun doublon, ni entre elles, ni avec celles de La Bête', () => {
  const VIDES = new Set('je n ai jamais tu preferes qui pourrait des deux le la les un une de du d l et a en que quel quelle est ton ta tes ou avec pour sur dans plus se sa son ses c qu au aux as on'.split(' '));
  const mots = (t) => new Set(t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter((x) => x && !VIDES.has(x)));
  const L = [...toutes.map((q) => ({ g: q.genre, t: q.genre === 'thermo' ? q.texte : q.tout })), ...contenu.JAMAIS.map((x) => ({ g: 'jamais', t: x[1] })), ...contenu.PREFERES.map((x) => ({ g: 'prefere', t: x[1] + ' ' + x[2] })), ...contenu.VOTES.map((x) => ({ g: 'pourrait', t: x[1] })), ...contenu.GAGES.map((x) => ({ g: 'actions', t: x[1] }))].map((x) => ({ ...x, m: mots(x.t) })), proches = [];
  for (let i = 0; i < L.length; i++) for (let k = i + 1; k < L.length; k++) if (L[i].g === L[k].g) { const a = L[i].m, b = L[k].m; let n = 0; for (const x of a) if (b.has(x)) n++; if (n / (a.size + b.size - n) >= 0.6 && n >= 2 || (a.size === b.size && n === a.size)) proches.push(L[i].t + '  ≈  ' + L[k].t); }
  assert.deepEqual(proches, []);
});

test('questions : le mode hard reste entre adultes, sans contrainte ni mineur', () => {
  for (const q of toutes) {
    if (q.p === 'sexe') assert.ok(!/enfant|lycée|collège|école|élève|ado\b|adolesc|mineur|bébé|cousin|frère|sœur|puceau|vierge|première fois/i.test(q.tout), q.tout);
    if (q.genre === 'actions') assert.ok(!/enlève|déshabille|retire|embrasse|touche|caresse|masse |lèche|assieds-toi sur|bois (?!du siècle)|avale|cul sec/i.test(q.tout), 'contact, vêtement ou boisson imposés : ' + q.tout);
    if (['doux', 'soiree'].includes(q.p)) assert.ok(!/sexe|orgasme|porno|jouir|vodka|libido|couch(é|er) avec|fait l’amour/i.test(q.tout), 'mauvais paquet : ' + q.tout);
    assert.ok(!/suicid|viol\b|drogue|ivre au volant/i.test(q.tout), q.tout);
  }
});

test('équilibre : au hasard, chaque rôle de chaque mini-jeu vaut environ 2 points ; connaître les autres paie', () => {
  for (const k of MINIS_MESURES) for (const n of [2, 3, 4, 5, 6, 8, 12]) {
    const a = mesurer(k, n, 0, 15000), s = mesurer(k, n, 0.4, 15000); if (!a) continue;
    assert.ok(a.devin > 1.3 && a.devin < 2.4, `${k} à ${n} : ${a.devin}`); assert.ok(s.devin > a.devin + 0.15 && s.devin >= 2, `${k} à ${n}, connaisseur : ${s.devin}`);
    if (a.gril !== null) assert.ok(Math.abs(a.gril - a.devin) < 0.35, `${k} à ${n}, sur le gril : ${a.gril} contre ${a.devin}`);
    assert.ok(Math.abs(a.braise - (3 * a.devin - 4)) < 1e-6, 'la braise triple l’écart à la moyenne');
  }
  assert.equal(R.braise(2), 2); assert.equal(R.braise(4), 8); assert.equal(R.braise(0), -4); assert.ok(Math.abs(R.ACTION.validee * 2 / 3 - R.VERITE) < 1e-9);
});

// ---------- parties jouées seules, sans réseau ----------
function plateforme() { const r = {}; return { db: { reglage: (k, v) => (v === undefined ? r[k] ?? null : void (r[k] = JSON.parse(JSON.stringify(v)))), memoriser() {}, enregistrerPartie: () => 1 }, bete: { vus: [], parties: 0, gouts: {} }, ia: { preparer() {}, bilan() {} }, diffuser() {}, evenement() {}, fermerSalon() {}, r }; }
const compteJ = (i, o = {}) => ({ id: i, pseudo: 'J' + i, emoji: '🦊', couleur: '#ff6a4d', memoire: profilVierge(), majeur: true, boit: true, limite: 1, ...o });
function salon(pf, n, reglages = {}, o = {}) { const s = new (JEUX.toz.classe.constructor)('x', pf, compteJ(1, o)); s.jeu = 'toz'; for (let i = 2; i <= n; i++) s.entrer(compteJ(i, o)); s.regler(reglages); return s; }
function repondreAuHasard(s, id, passe = 0.05) {
  const v = s.vue(id), m = v.m; if (!m || !v.moi) return; const cle = v.cle, pile = Math.random() < 0.5;
  if (s.phase === 'parle' && m.cible === id) return s.action(id, Math.random() < passe ? { cle, passe: true } : { cle, fini: true });
  if (!v.moi.attendu || v.moi.rep) return; if (Math.random() < passe) return s.action(id, m.mini === 'jamais' || m.mini === 'prefere' ? { cle, r: { moi: 'passe', n: 0, table: 'a' } } : { cle, passe: true });
  const de = (l) => l[Math.floor(Math.random() * l.length)];
  s.action(id, { cle, r: { moi: m.mini === 'prefere' ? de(['a', 'b']) : pile, n: Math.floor(Math.random() * m.participants.length), table: de(['a', 'b']), qui: de(m.duo && m.duo.includes(id) ? m.duo : m.participants), accord: pile, note: Math.floor(Math.random() * 11), vrai: pile, choix: de(['action', 'verite']), valide: Math.random() < 0.67, braise: Math.random() < 0.15 } });
}
async function jouer(s, { passe, observer } = {}) {
  s.demarrer(); let vu = null, sommes = null;
  for (let i = 0; i < 60000 && s.phase !== 'fin'; i++) {
    if (observer) observer(s);
    if (s.phase === 'revele' && vu !== s.cle) { vu = s.cle; if (sommes) for (const l of s.m.res.lignes) assert.equal(s.joueur(l.id).pos, sommes[l.id] + l.pts, 'le score suit les points affichés'); }
    if (s.phase !== 'revele') sommes = Object.fromEntries(s.joueurs.map((j) => [j.id, j.pos]));
    for (const j of s.humains()) if (j.connecte) { if (['annonce', 'titre', 'revele'].includes(s.phase)) s.pret(j.id); else repondreAuHasard(s, j.id, passe); }
    await dormir(0);
  }
  assert.equal(s.phase, 'fin', 'la partie se termine'); clearTimeout(s.minuteur);
}

test('240 parties seules, de 1 à 12 joueurs : elles finissent, les scores sont justes, les rôles sont partagés', { timeout: 300000 }, async () => {
  const erreurs = [], vieux = console.error; console.error = (...x) => erreurs.push(x.map((e) => (e && e.stack) || e).join(' ')); const minis = {}, gains = {}, gorgees = { normal: [], corse: [] };
  await Promise.all(Array.from({ length: 240 }, async (_, k) => {
    const n = 1 + k % 12, corse = k % 3 === 0, s = salon(plateforme(), n, { duree: ['court', 'normal', 'long'][k % 3 === 0 ? 1 : k % 2], alcool: k % 4 !== 1, corse, ambiance: 1 }); if (k % 7 === 0) s.regler({ anonyme: true }); if (k % 5 === 0) { s.regler({ hardSexe: true, hardAlcool: true }); for (const j of s.humains()) s.accorder(j.id, true); }
    for (let b = 0; b < (n === 1 ? 2 : k % 3 === 2 && n < 10 ? 2 : 0); b++) s.ajouterBot();
    let vu = null; await jouer(s, { observer: (x) => { if (x.phase === 'revele' && vu !== x.cle) { vu = x.cle; const m = x.m; minis[m.mini] = (minis[m.mini] || 0) + 1; for (const l of m.res.lignes) { const g = (gains[m.mini + (x.role(l.id) === 'gril' ? ' gril' : '')] ||= []); g.push(l.braise ? (l.pts + 4) / 3 : l.pts); } } } });
    assert.equal(s.manche, s.total); for (let i = 1; i < s.classement.length; i++) assert.ok(s.classement[i - 1].pos >= s.classement[i].pos); assert.ok(s.prix.every((p) => p.ids.every((id) => s.joueur(id))));
    for (const j of s.humains()) { assert.ok(j.gorgees <= (corse ? 20 : 10)); if (s.options.alcool && s.options.duree === 'normal' && n >= 4) gorgees[corse ? 'corse' : 'normal'].push(j.gorgees); }
    const g = s.humains().map((j) => j.grils); if (n >= 2) assert.ok(Math.max(...g) - Math.min(...g) <= 2, 'sur le gril : ' + g);
  }));
  console.error = vieux; assert.deepEqual(erreurs, []); assert.equal(Object.keys(minis).length, 7);
  const moy = (l) => +(l.reduce((a, b) => a + b, 0) / l.length).toFixed(2); console.log('manches', minis); console.log('points moyens', Object.fromEntries(Object.entries(gains).map(([k, l]) => [k, moy(l)]))); console.log('gorgées par personne, partie normale', moy(gorgees.normal), 'corsée', moy(gorgees.corse));
});

test('paquet sexe : rien ne sort sans l’accord de chacun, et l’accord se retire', { timeout: 60000 }, async () => {
  const s = salon(plateforme(), 4); s.regler({ hardSexe: true }); assert.equal(s.options.ambiance, 2); assert.equal(s.sexeOuvert(), false); for (const i of [2, 3]) s.action(i, { accord: true }); assert.equal(s.sexeOuvert(), false);
  assert.deepEqual([s.vue(1).toz.accords, s.vue(1).toz.humains], [3, 4]); assert.ok(!JSON.stringify(s.vue(1).joueurs).includes('accord'), 'on ne montre pas qui a dit oui');
  let paquets = new Set(); const noter = (x) => { if (x.m && x.m.paquet && x.phase !== 'titre') paquets.add(x.m.paquet); }; await jouer(s, { observer: noter }); assert.ok(!paquets.has('sexe'), [...paquets].join());
  s.rejouer(); assert.equal(s.joueur(2).accord, false, 'l’accord ne vaut que pour une partie'); for (const i of [1, 2, 3, 4]) s.action(i, { accord: true }); assert.ok(s.sexeOuvert()); paquets = new Set(); let retire = false;
  await jouer(s, { observer: (x) => { noter(x); if (!retire && x.m && x.m.paquet === 'sexe' && x.phase === 'reponse') { x.action(3, { accord: false }); retire = true; assert.ok(!x.m || x.m.paquet !== 'sexe', 'la question disparaît tout de suite'); paquets = new Set(); } } }); assert.ok(retire); assert.ok(!paquets.has('sexe'));
  const t = salon(plateforme(), 2); t.entrer(compteJ(9, { majeur: false, boit: false })); assert.throws(() => t.regler({ hardSexe: true }), /majeur/); assert.equal(t.toz.sexe, false); assert.throws(() => t.regler({ hardAlcool: true })); assert.equal(t.toz.alcool, false); assert.throws(() => t.accorder(9, true));
  const u = salon(plateforme(), 2); u.regler({ hardSexe: true }); assert.throws(() => u.entrer(compteJ(9, { majeur: false }))); u.regler({ ambiance: 1 }); assert.equal(u.toz.sexe, false);
});

test('passer, partir, se déconnecter, mettre en pause : personne n’est puni ni bloqué', { timeout: 60000 }, async () => {
  const s = salon(plateforme(), 4, { duree: 'court' }); s.minuter = function (_, f) { clearTimeout(this.minuteur); this.suite = f; if (this.pause) { this.pause = null; this.relancerHorloges(); } this.finA = Date.now() + 1e5; }; s.demarrer(); // on avance à la main
  const poser = (mini, plus = {}) => { s.dernierMini = null; s.connus.add(mini); s.sac = [mini]; s.toz.minis = [mini]; s.manche = 3; s.pause = null; s.prochaine(); assert.equal(s.m.mini, mini); Object.assign(s.m, plus); }, avancer = () => s.suite();
  for (const mini of ['toimoi', 'thermo', 'pipeau', 'av']) { poser(mini); const v = s.m.cible || s.m.duo[0], avant = s.joueurs.map((j) => j.pos), q = s.m; s.action(v, { cle: s.cle, passe: true }); assert.notEqual(s.m, q, 'autre question'); assert.equal(s.manche, 4, 'la manche est rejouée'); assert.deepEqual(s.joueurs.map((j) => j.pos), avant); assert.ok(s.info.texte); }
  poser('pourrait'); s.action(1, { cle: s.cle, passe: true }); for (const i of [2, 3, 4]) s.action(i, { cle: s.cle, r: { qui: 2 } }); avancer(); assert.equal(s.m.res.lignes.find((l) => l.id === 1).pts, 2); assert.equal(s.m.res.lignes.find((l) => l.id === 3).pts, 4); assert.deepEqual(s.m.res.elus, [2]);
  poser('jamais'); s.action(1, { cle: s.cle, r: { moi: 'passe', n: 3 } }); assert.throws(() => s.action(2, { cle: s.cle, r: { moi: true } }), /incomplète/); assert.throws(() => s.action(2, { cle: s.cle, r: { moi: true, n: 4 } })); for (const i of [2, 3, 4]) s.action(i, { cle: s.cle, r: { moi: true, n: 2, braise: i === 2 } });
  s.action(4, { cle: s.cle, r: { moi: false, n: 0 } }); assert.equal(s.m.reps[4].moi, true, 'on ne change pas une réponse envoyée'); s.action(1, { cle: s.cle - 1, passe: true }); const p2 = s.joueur(2).pos, b2 = s.joueur(2).braises; avancer(); assert.equal(s.joueur(2).pos, p2 + 8); assert.equal(s.joueur(2).braises, b2 - 1); assert.deepEqual(s.m.res.fait, [2, 3, 4]); assert.deepEqual(s.m.res.jamais, [], 'celui qui se tait n’apparaît nulle part');
  poser('thermo'); s.presence(s.m.cible, false); for (const j of s.joueurs) if (j.connecte) s.action(j.id, { cle: s.cle, r: { note: 5 } }); const abs = s.m.cible; avancer(); assert.notEqual(s.m.cible, abs, 'un absent ne reste pas sur le gril'); s.presence(abs, true);
  poser('prefere'); s.demanderPause(3, true); assert.ok(s.vue(1).pause); assert.throws(() => s.action(1, { cle: s.cle, r: { moi: 'a', table: 'a' } }), /pause/); s.demanderPause(2, false); assert.equal(s.pause, null); s.action(1, { cle: s.cle, r: { moi: 'a', table: 'a' } }); s.sortir(4); assert.equal(s.m.participants.length, 3); s.entrer(compteJ(7)); assert.equal(s.vue(7).moi.role, 'regarde'); for (const i of [2, 3]) s.action(i, { cle: s.cle, r: { moi: 'b', table: 'b' } }); avancer(); assert.equal(s.phase, 'revele'); assert.equal(s.m.res.lignes.length, 3);
  poser('pipeau'); const c = s.m.cible, autre = s.joueurs.find((j) => j.id !== c).id; assert.ok(['vrai', 'pipeau'].includes(s.vue(c).moi.consigne)); assert.equal(s.vue(autre).moi.consigne, null); assert.equal(s.vue(null).moi, null); assert.ok(!('vrai' in s.vue(autre).m)); s.sortir(c); assert.equal(s.phase, 'parle'); s.action(1, { cle: s.cle, suivante: true });
  poser('av'); const t = s.m.cible; for (const j of s.joueurs) s.action(j.id, { cle: s.cle, r: { choix: 'action' } }); avancer(); assert.equal(s.phase, 'parle'); assert.ok(s.m.q); s.action(t, { cle: s.cle, fini: true }); assert.equal(s.phase, 'verdict'); for (const j of s.joueurs) if (j.id !== t) s.action(j.id, { cle: s.cle, r: { valide: false } }); avancer(); assert.equal(s.m.res.valide, false); assert.equal(s.m.res.lignes.find((l) => l.id === t).pts, 0); assert.equal(s.verres.length, 1); assert.equal(s.verres[0].id, t);
});

test('mémoire : aucune question ne revient avant que son paquet soit épuisé', () => {
  const pf = plateforme(), s = salon(pf, 3), n = BASE.jamais.doux.length, l = Array.from({ length: n }, () => s.piocherQuestion('jamais', 'doux').id); assert.equal(new Set(l).size, n);
  const suite = Array.from({ length: Math.floor(n / 2) }, () => s.piocherQuestion('jamais', 'doux').id); assert.ok(suite.every((id) => l.indexOf(id) < Math.ceil(n / 2)), 'les plus anciennes reviennent d’abord');
});

// ---------- réseau ----------
const PORT = 28100 + Math.floor(Math.random() * 150) * 10, base = `http://127.0.0.1:${PORT}`; let serveur, journal = '';
test.before(async () => {
  serveur = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'server.js'], { cwd: new URL('..', import.meta.url), env: { ...process.env, PARTY_DONNEES: join(mkdtempSync(join(tmpdir(), 'laip-tz-')), 'd'), PARTY_PORT: PORT, PARTY_TEMPO: '0.05', PARTY_CLAUDE: '/bin/false' } });
  serveur.stdout.on('data', (d) => (journal += d)); serveur.stderr.on('data', (d) => (journal += d));
  for (let i = 0; i < 80; i++) { try { await fetch(base); break; } catch { await dormir(100); } }
});
test.after(() => serveur.kill());
async function poster(chemin, corps, jeton, code = 200) { const r = await fetch(base + chemin, { method: 'POST', headers: { 'content-type': 'application/json', 'x-jeton': jeton || '' }, body: JSON.stringify(corps) }), j = await r.json(); assert.equal(r.status, code, JSON.stringify(corps) + ' → ' + JSON.stringify(j)); return j; }
async function ecran(chemin, quand) {
  const e = { etat: null, erreur: null }, coupe = new AbortController(), r = await fetch(base + chemin, { signal: coupe.signal }); e.fermer = () => coupe.abort();
  (async () => { let s = ''; const dec = new TextDecoder(); try { for await (const c of r.body) { s += dec.decode(c, { stream: true }); let i; while ((i = s.indexOf('\n\n')) >= 0) { const l = s.slice(0, i); s = s.slice(i + 2); if (!l.startsWith('data: ')) continue; const m = JSON.parse(l.slice(6)); if (m.type === 'etat') { e.etat = m; if (m.salon) quand(m.salon); } } } } catch (x) { if (x.name !== 'AbortError') e.erreur = x; } })();
  e.jusqua = async (f, quoi) => { for (let i = 0; i < 3000; i++) { if (e.erreur) throw e.erreur; if (e.etat && f(e.etat)) return e.etat; await dormir(20); } assert.fail('trop long : ' + quoi + ' ' + JSON.stringify(e.etat.salon).slice(0, 500) + journal.slice(-500)); }; return e;
}
test('par le réseau : une partie entière à cinq, aucun secret sur la télé ni chez les autres', { timeout: 120000 }, async () => {
  const fuites = [], phases = new Set(); let erreur = null;
  const verifier = (s, moi) => { phases.add(s.phase); if (!s.m || s.phase === 'revele') return; if (s.m.res) fuites.push('résultat avant l’heure'); if (s.phase === 'reponse' && s.m.choix) fuites.push('choix visible'); const c = { ...s, moi: null }; if (/"(reps|mots|consigne|vrai|paris|fait|accord)":/.test(JSON.stringify(c))) fuites.push(JSON.stringify(c).match(/"(reps|mots|consigne|vrai|paris|fait|accord)":/)[0]); if (s.moi && s.moi.consigne && s.m.cible !== moi) fuites.push('consigne chez un autre'); };
  const tel = async (pseudo) => {
    const { jeton, moi } = await poster('/api/joueurs', { pseudo, emoji: '🦊', couleur: '#ff6a4d', majeur: true, boit: true }); let fait = '';
    const t = await ecran('/api/flux?t=' + jeton, (s) => { verifier(s, moi.id); const k = s.cle + s.phase; if (k === fait || !s.moi || s.phase === 'attente' || s.phase === 'fin') return; const jeu = { cle: s.cle, joueur: () => ({ vue: () => s, phase: s.phase }) };
      const agir = (a) => { fait = k; t.agir(a).catch((x) => { if (!/pause/.test(x.message)) erreur ||= x; }); };
      if (['annonce', 'titre', 'revele'].includes(s.phase)) agir({ type: 'pret' }); else repondreAuHasard({ ...jeu, phase: s.phase, vue: () => s, action: (_, v) => agir({ type: 'jeu', v }) }, moi.id, 0.03); });
    t.moi = moi; t.agir = (a, code) => poster('/api/action', a, jeton, code); return t;
  };
  const a = await tel('Ana'), b = await tel('Bob'), c = await tel('Chloé'), tv = await ecran('/api/flux?vue=tv', (s) => { verifier(s); if (s.moi) fuites.push('la télé a un joueur'); });
  const jeux = (await (await fetch(base + '/api/accueil')).json()).jeux; assert.ok(jeux.some((j) => j.id === 'toz' && j.nom === 'Grillé !'));
  await a.agir({ type: 'creer', jeu: 'toz' }); const id = (await a.jusqua((e) => e.salon, 'salon')).salon.id; for (const x of [b, c]) await x.agir({ type: 'rejoindre', salon: id }); await a.agir({ type: 'bot' }); await a.agir({ type: 'bot' });
  await b.agir({ type: 'regler', hardSexe: true }, 403); await a.agir({ type: 'regler', duree: 'normal', hardSexe: true, alcool: true }); await b.agir({ type: 'jeu', v: { accord: true } }); await c.agir({ type: 'jeu', v: { accord: true } }); await a.jusqua((e) => e.salon.toz.ouvert, 'accords'); await a.agir({ type: 'demarrer' });
  const s = (await a.jusqua((e) => e.salon && e.salon.phase === 'fin', 'fin')).salon; assert.equal(s.classement.length, 5); assert.equal(s.manche, 18); assert.deepEqual([...new Set(fuites)], []); assert.equal(erreur, null, String(erreur)); for (const p of ['annonce', 'titre', 'reponse', 'revele', 'fin']) assert.ok(phases.has(p), p);
  const p = await (await fetch(base + '/api/joueurs/' + a.moi.id)).json(); assert.equal(p.historique[0].jeu, 'toz'); assert.equal(p.parties, 1);
  await a.agir({ type: 'rejouer' }); await a.agir({ type: 'regler', jeu: 'bete' }); await a.agir({ type: 'demarrer' }); await a.jusqua((e) => e.salon.phase === 'tour', 'La Bête ensuite'); for (const x of [a, b, c, tv]) x.fermer(); assert.ok(!/Erreur dans la partie|TypeError|ReferenceError/.test(journal), journal);
});
