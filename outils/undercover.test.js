// Undercover : la base de mots, l'équilibre des camps, puis des parties entières par le réseau, avec la chasse aux fuites de mots secrets.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PAIRES, THEMES } from '../lib/undercover-mots.js';
import { annonce, CIBLE, composition, depouiller, lisser, manches, memeMot, resserrer, trahit, vainqueur } from '../lib/undercover-regles.js';
import { mesurer } from './undercover-mesures.js';

test('la base : grande, sans doublon, avec des indices qui ne vendent pas la mèche', () => {
  assert.ok(PAIRES.length >= 500, `${PAIRES.length} paires`); assert.equal(THEMES.length, 12); const vus = new Set();
  for (const p of PAIRES) {
    const nom = `${p.a} / ${p.b}`; assert.ok([1, 2, 3].includes(p.ecart) && [0, 1, 2].includes(p.niveau), nom); assert.deepEqual([p.deux.length, p.ia.length, p.ib.length], [4, 2, 2], nom);
    for (const m of [p.a, p.b]) { assert.ok(!vus.has(lisser(m)), 'mot en double : ' + m); vus.add(lisser(m)); assert.ok(m.length <= 32 && m === m.trim(), nom); }
    const l = [...p.deux, ...p.ia, ...p.ib]; assert.equal(new Set(l.map(lisser)).size, 8, 'indice répété : ' + nom);
    for (const i of l) for (const m of [p.a, p.b]) assert.ok(!trahit(i, m), `« ${i} » vend « ${m} »`);
    assert.ok(!memeMot(p.a, p.b, p.a), nom);
  }
  // Assez de choix dans chaque ton : une soirée longue ne revoit jamais la même paire.
  for (const n of [0, 1, 2]) for (const e of [1, 2, 3]) assert.ok(PAIRES.filter((p) => p.niveau <= n && p.ecart === e).length > 90);
});

test('les règles : rôles, victoire, dépouillement, mot deviné', () => {
  for (let n = 3; n <= 12; n++) for (let k = 0; k < 40; k++) {
    const c = composition(n), a = annonce(n), inf = c.doublures + c.betes; assert.ok(inf >= 1 && inf < n - inf, `${n} joueurs : ${inf} infiltrés`);
    if (a.mystere) assert.equal(inf, 1); else assert.deepEqual(c, a); for (const d of ['court', 'normal', 'long']) assert.ok(manches(n, d) >= 1);
  }
  assert.equal(vainqueur(['invite', 'invite']), 'invites'); assert.equal(vainqueur(['invite', 'bete']), 'infiltres'); assert.equal(vainqueur(['invite', 'invite', 'doublure']), null);
  assert.deepEqual(depouiller({ a: 'x', b: 'x', c: 'y' }).tete, ['x']); assert.equal(depouiller({ a: 'x', b: 'y' }).tete.length, 2); assert.equal(depouiller({}).tete.length, 0);
  assert.ok(memeMot('les Crêpe', 'Crêpe', 'Gaufre')); assert.ok(memeMot('crepes', 'Crêpe')); assert.ok(memeMot('Crocodille', 'Crocodile', 'Lézard')); assert.ok(memeMot('l’ascenseur', 'Ascenseur')); assert.ok(!memeMot('poire', 'Pomme', 'Poire')); assert.ok(!memeMot('', 'Pomme')); assert.ok(!memeMot('thé', 'Café', 'Thé'));
  assert.ok(trahit('un café noir', 'Café')); assert.ok(trahit('chocolaté', 'Chocolat')); assert.ok(!trahit('matin', 'Café'));
});

test('l’équilibre : chaque rôle rapporte autant, chaque camp a sa chance, et la difficulté revient au centre', () => {
  for (let n = 3; n <= 12; n++) {
    const m = mesurer(n, {}, n > 8 ? 5000 : 8000); assert.ok(m.invites > 0.44 && m.invites < 0.8, `${n} joueurs : invités ${m.invites}`);
    assert.ok(Math.abs(m.invites - CIBLE[n]) < 0.05, `cible à ${n} : ${m.invites}`); assert.ok(Math.abs(m.infiltre / m.invite - 1) < 0.15, `points à ${n} : ${m.invite} et ${m.infiltre}`);
    let s = 0, somme = 0; for (let i = 0; i < 20000; i++) { s = resserrer(s, n, Math.random() < CIBLE[n]); somme += s; } assert.ok(Math.abs(somme / 20000) < 0.2, 'la difficulté dérive : ' + somme / 20000);
  }
});

// ---------- réseau ----------
const PORT = 27770 + Math.floor(Math.random() * 200) * 10, base = `http://127.0.0.1:${PORT}`; let serveur, journal = '';
test.before(async () => {
  serveur = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'server.js'], { cwd: new URL('..', import.meta.url), env: { ...process.env, PARTY_DONNEES: join(mkdtempSync(join(tmpdir(), 'laip-uc-')), 'd'), PARTY_PORT: PORT, PARTY_TEMPO: '0.03', PARTY_CLAUDE: '/bin/false' } });
  serveur.stdout.on('data', (d) => (journal += d)); serveur.stderr.on('data', (d) => (journal += d));
  for (let i = 0; i < 80; i++) { try { await fetch(base); break; } catch { await new Promise((o) => setTimeout(o, 100)); } }
});
test.after(() => serveur.kill());
async function poster(chemin, corps, jeton, code = 200) {
  const r = await fetch(base + chemin, { method: 'POST', headers: { 'content-type': 'application/json', 'x-jeton': jeton || '' }, body: JSON.stringify(corps) }), j = await r.json();
  assert.equal(r.status, code, JSON.stringify(corps) + ' → ' + JSON.stringify(j)); return j;
}
async function ecouter(url, recu) {
  const coupe = new AbortController(), r = await fetch(base + url, { signal: coupe.signal });
  (async () => { let s = ''; const dec = new TextDecoder(); try { for await (const c of r.body) { s += dec.decode(c, { stream: true }); let i; while ((i = s.indexOf('\n\n')) >= 0) { const l = s.slice(0, i); s = s.slice(i + 2); if (l.startsWith('data: ')) recu(JSON.parse(l.slice(6)), l); } } } catch (e) { if (e.name !== 'AbortError') throw e; } })();
  return () => coupe.abort();
}
let numero = 0;
// Un téléphone simulé. Il écrit un indice neutre, vote au hasard, et tente n'importe quoi s'il est la Bête. `suivre` : { tours: chaque message reçu }.
async function telephone(pseudo, options = {}, joue = true) {
  const { jeton, moi } = await poster('/api/joueurs', { pseudo, emoji: '🦊', couleur: '#ff6a4d', ...options }), t = { jeton, moi, etat: null, erreur: null, messages: [], phases: new Set(), devine: null }; let fait = '';
  t.agir = (a, code) => poster('/api/action', a, jeton, code); t.jeu = (v, code) => t.agir({ type: 'jeu', v }, code);
  const jouer = (s) => {
    const m = s.moi, k = s.phase + s.cle; if (!joue || s.pause || !m || k === fait) return; const rate = (e) => { if (!/200/.test(e.message) || !/pause/.test(e.message)) t.erreur = e; };
    if (['mots', 'debat', 'bilan'].includes(s.phase) && (m.vivant || s.phase === 'bilan')) { fait = k; t.agir({ type: 'pret' }).catch(rate); }
    if (s.phase === 'indice' && s.parleur === moi.id) { fait = k; t.jeu(s.table.indices === 'ecrit' ? { indice: 'zz' + numero++ } : { dit: true }).catch(rate); }
    if (s.phase === 'vote' && m.vivant) { const l = s.joueurs.filter((j) => j.vivant && j.id !== moi.id && (!s.cibles || s.cibles.includes(j.id))); fait = k; if (l.length) t.jeu({ vote: l[Math.floor(Math.random() * l.length)].id }).catch(rate); }
    if (s.phase === 'devine' && s.part === moi.id) { fait = k; t.jeu({ devine: t.devine || 'aucune idée' }).catch(rate); }
  };
  t.fermer = await ecouter('/api/flux?t=' + jeton, (m, brut) => { if (m.type !== 'etat') return; t.etat = m; t.messages.push([m, brut]); if (m.salon) { t.phases.add(m.salon.phase); jouer(m.salon); } });
  t.jusqua = async (f, quoi) => { for (let i = 0; i < 3000; i++) { if (t.etat && f(t.etat)) return t.etat; await new Promise((o) => setTimeout(o, 10)); } assert.fail('attente trop longue : ' + quoi + ' ' + JSON.stringify(t.etat.salon).slice(0, 900) + journal.slice(-800)); };
  return t;
}
const adulte = { majeur: true, boit: true, limite: 2 };
async function salon(t, reglages = {}, bots = 0) { await t[0].agir({ type: 'creer', jeu: 'undercover' }); const id = (await t[0].jusqua((e) => e.salon, 'salon')).salon.id; for (const x of t.slice(1)) await x.agir({ type: 'rejoindre', salon: id }); for (let i = 0; i < bots; i++) await t[0].agir({ type: 'bot' }); await t[0].agir({ type: 'regler', ...reglages }); return id; }
// Les mots de chaque manche, d'après les bilans ; puis personne n'a dû les voir trop tôt.
function verifierSecrets(ecrans) {
  const mots = {}; for (const e of ecrans) for (const [m] of e.messages) if (m.salon && m.salon.phase === 'bilan') mots[m.salon.manche] = m.salon.resultat.mots;
  let vus = 0;
  for (const e of ecrans) for (const [m, brut] of e.messages) {
    const s = m.salon; if (!s || !mots[s.manche] || ['attente', 'bilan', 'fin'].includes(s.phase)) continue; vus++; const { invite, doublure } = mots[s.manche], mien = s.moi && s.moi.mot;
    for (const [nom, mot] of [['invité', invite], ['doublure', doublure]]) { const sans = mot === mien ? brut.replace(`"mot":${JSON.stringify(mien)}`, '') : brut; assert.ok(!sans.includes(JSON.stringify(mot)), `${e.nom || e.moi.pseudo} voit le mot ${nom} « ${mot} » pendant ${s.phase}`); assert.ok(!(s.lecture || '').replace('dernière chance', '').split(/[^\p{L}-]+/u).some((x) => lisser(x) === lisser(mot)), 'la voix lit le mot : ' + s.lecture); }
    for (const j of s.joueurs) assert.ok(j.vivant === false || j.role === null, 'un rôle fuit'); if (s.moi && s.moi.mot) assert.ok(s.moi.mot === invite || s.moi.mot === doublure);
    if (s.moi && s.moi.bete) assert.equal(s.moi.mot, null); assert.ok(!s.resultat);
  }
  // À la fin non plus, la voix ne lit pas les mots.
  for (const e of ecrans) for (const [m] of e.messages) if (m.salon && m.salon.phase === 'bilan') { const L = ' ' + lisser(m.salon.lecture) + ' '; for (const x of Object.values(m.salon.resultat.mots)) assert.ok(!L.includes(` ${lisser(x)} `), m.salon.lecture); }
  assert.ok(vus > 20, 'rien à vérifier ?'); return Object.keys(mots).length;
}
async function tele() { const t = { nom: 'La télé', messages: [] }; t.fermer = await ecouter('/api/flux?vue=tv', (m, brut) => { if (m.type === 'etat') t.messages.push([m, brut]); }); return t; }

test('partie écrite à 8 : secrets gardés, points justes, perdants punis, historique', { timeout: 120000 }, async () => {
  const t = []; for (const n of ['Ana', 'Bob', 'Cléo', 'Dan']) t.push(await telephone(n, n === 'Dan' ? {} : adulte)); await salon(t, { indices: 'ecrit', alcool: true, corse: true, duree: 'long' }, 4);
  const tv = await tele(), a = t[0]; await a.jusqua((e) => e.salon.joueurs.length === 8, 'huit joueurs'); assert.deepEqual(a.etat.salon.roles, { doublures: 2, betes: 1 }); await a.agir({ type: 'demarrer' });
  const { salon: s } = await a.jusqua((e) => e.salon.phase === 'fin', 'fin'); assert.equal(s.manche, 5); assert.equal(verifierSecrets([...t, tv]), 5);
  const total = {}, bilans = {}; for (const [m] of a.messages) if (m.salon && m.salon.phase === 'bilan') bilans[m.salon.manche] = m.salon;
  for (const b of Object.values(bilans)) {
    const r = b.resultat, L = r.lignes, roles = Object.values(L).map((l) => l.role); assert.deepEqual([roles.filter((x) => x === 'doublure').length, roles.filter((x) => x === 'bete').length, roles.length], [2, 1, 8]);
    for (const id in L) { total[id] = (total[id] || 0) + L[id].points; assert.equal(L[id].ok, (L[id].role === 'invite') === (r.camp === 'invites')); assert.ok(L[id].points >= (L[id].ok ? (L[id].role === 'invite' ? 3 : 4) : 0)); }
    for (const x of t) { const v = b.verres.filter((y) => y.id === x.moi.id); assert.equal(v.length, L[x.moi.id].ok ? 0 : 1, 'le camp perdant paie, une fois'); if (v[0]) { assert.equal(v[0].boit, x.moi.boit); assert.ok(v[0].nombre <= 3); } }
  }
  for (const c of s.classement) assert.equal(c.pos, total[c.id], 'le total est la somme des manches'); for (let i = 1; i < 8; i++) assert.ok(s.classement[i - 1].pos >= s.classement[i].pos && s.classement[i - 1].place <= s.classement[i].place);
  const p = await (await fetch(base + '/api/joueurs/' + a.moi.id)).json(); assert.equal(p.parties, 1); assert.equal(p.historique[0].jeu, 'undercover');
  await a.agir({ type: 'rejouer' }); await a.jusqua((e) => e.salon.phase === 'attente', 'retour'); await a.agir({ type: 'regler', jeu: 'ascenseur' }); await a.agir({ type: 'regler', jeu: 'undercover' }); await a.agir({ type: 'demarrer' }); await a.jusqua((e) => e.salon.phase === 'debat' || e.salon.phase === 'vote', 'revanche');
  for (const x of t) { assert.equal(x.erreur, null); x.fermer(); } tv.fermer(); assert.ok(!/Erreur dans la partie|TypeError|ReferenceError/.test(journal), journal);
});

test('à voix haute, de 3 à 12, tous les tons : toutes les parties vont au bout', { timeout: 180000 }, async () => {
  await Promise.all([[3, 0, 0], [2, 2, 1], [5, 0, 2], [4, 3, 0], [6, 4, 2], [9, 3, 1]].map(async ([h, b, ambiance], k) => {
    const t = []; for (let i = 0; i < h; i++) t.push(await telephone(`V${k}-${i}`, adulte)); await salon(t, { indices: 'voix', duree: 'court', ambiance, mots: ['adapte', 'loin', 'jumeaux'][k % 3] }, b); await t[0].agir({ type: 'demarrer' });
    const { salon: s } = await t[0].jusqua((e) => e.salon.phase === 'fin', 'fin ' + h + '+' + b); assert.equal(s.manche, manches(h + b, 'court')); verifierSecrets(t); for (const p of ['mots', 'indice', 'debat', 'vote', 'depart', 'bilan']) assert.ok(t[0].phases.has(p), p);
    for (const x of t) { assert.equal(x.erreur, null); x.fermer(); }
  })); assert.ok(!/Erreur dans la partie|TypeError|ReferenceError/.test(journal), journal);
});

test('refus, pause, départs en pleine manche, arrivée en cours', { timeout: 120000 }, async () => {
  const t = []; for (const n of ['Un', 'Deux', 'Trois', 'Quatre', 'Cinq', 'Six']) t.push(await telephone(n, {}, false)); const seul = await telephone('Seul'); await seul.agir({ type: 'creer', jeu: 'undercover' }); await seul.agir({ type: 'demarrer' }, 400); seul.fermer();
  const id = await salon(t, { indices: 'ecrit' }), [a] = t; await a.agir({ type: 'regler', theme: 'Très corsé' }); assert.equal((await a.jusqua((e) => e.salon.table, 'table')).salon.table.theme, 'tout', 'pas de thème +18 hors ambiance +18');
  await a.agir({ type: 'demarrer' }); await a.jusqua((e) => e.salon.phase === 'mots', 'mots'); for (const x of t) await x.agir({ type: 'pret' }); let s = (await a.jusqua((e) => e.salon.phase === 'indice', 'indice')).salon;
  const parleur = () => t.find((x) => x.moi.id === a.etat.salon.parleur); const premier = parleur(), autre = t.find((x) => x !== premier); await premier.jusqua((e) => e.salon.phase === 'indice', 'indice'); assert.equal(premier.etat.salon.moi.bete, false, 'la Bête ne commence jamais');
  await autre.jeu({ indice: 'pas mon tour' }); await premier.jeu({ indice: 'x'.repeat(60) }, 400); await premier.jeu({ indice: premier.etat.salon.moi.mot }, 400); await premier.jeu({ vote: autre.moi.id }); await premier.jeu(null); await premier.jeu({ indice: { a: 1 } });
  assert.equal(a.etat.salon.parleur, premier.moi.id, 'toujours à lui');
  await autre.agir({ type: 'pause' }); await a.jusqua((e) => e.salon.pause, 'pause'); await premier.jeu({ indice: 'pendant la pause' }, 400); await new Promise((o) => setTimeout(o, 2500)); assert.equal(a.etat.salon.parleur, premier.moi.id, 'la pause arrête le temps'); await autre.agir({ type: 'pause' }); await a.jusqua((e) => !e.salon.pause, 'reprise');
  await premier.jeu({ indice: 'premier' }); await a.jusqua((e) => e.salon.parleur !== premier.moi.id, 'suivant'); const second = parleur(); await second.jeu({ indice: 'Premier !' }, 400);
  await second.agir({ type: 'quitter' }); await premier.jusqua((e) => e.salon.parleur !== second.moi.id && e.salon.joueurs.length === 5, 'le tour passe'); const reste = t.filter((x) => x !== second), chef = reste[0];
  const tard = await telephone('Tard'); await tard.agir({ type: 'rejoindre', salon: id }); s = (await tard.jusqua((e) => e.salon, 'entrée')).salon; assert.equal(s.moi.joue, false); assert.equal(s.moi.mot, null); await tard.jeu({ vote: chef.moi.id }); await tard.jeu({ indice: 'coucou' });
  // Plus personne ne répond : la partie avance seule jusqu'au bout, sans rester bloquée.
  await chef.jusqua((e) => e.salon.manche >= 2 || e.salon.phase === 'fin', 'manche suivante'); await tard.jusqua((e) => e.salon.moi.joue || e.salon.phase === 'fin', 'le retardataire joue');
  for (const x of reste.slice(2)) await x.agir({ type: 'quitter' }); await chef.jusqua((e) => e.salon.phase === 'fin' || e.salon.joueurs.length <= 3, 'départs'); await reste[1].agir({ type: 'quitter' }); await chef.jusqua((e) => e.salon.phase === 'fin', 'fin faute de joueurs');
  for (const x of [...t, tard]) { assert.equal(x.erreur, null); x.fermer(); } assert.ok(!/Erreur dans la partie|TypeError|ReferenceError/.test(journal), journal);
});
