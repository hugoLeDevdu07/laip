// Undercover : la base de mots, l'équilibre des camps, puis des parties entières par le réseau, avec la chasse aux fuites de mots secrets.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PAIRES, THEMES } from '../lib/undercover-mots.js';
import { cible, composition, depouiller, gains, lisser, manches, maxInfiltres, memeMot, resserrer, tirerInfiltres, toursAvantVote, trahit, vainqueur } from '../lib/undercover-regles.js';
import { est, repete } from '../lib/francais.js';
import { ECRITS, ORAUX, PASSE_PARTOUT, VAGUES } from '../lib/undercover-caprices.js';
import { Undercover } from '../lib/undercover.js';
import { DESSINES, surLesLettres } from '../lib/undercover-caprices.js';
import { lireTraits } from '../lib/gribouille.js';
import { DU_THEME, idee, illustrer, PICTOS, picto, plier, saitMontrer } from '../lib/pictos.js';
import { mesurer, repartitions } from './undercover-mesures.js';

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
  // D'office, rien ne change. À la main, tout choix est ramené à ce que la table permet : toujours moins d'infiltrés que de civils.
  const office = (w) => Array.from({ length: 10 }, (_, i) => composition(i + 3, { whites: w })).map((c) => c.imposteurs + '+' + c.whites).join(' ');
  assert.equal(office(0), '1+0 1+0 1+0 2+0 2+0 3+0 3+0 4+0 4+0 5+0'); assert.equal(office(1), '1+0 1+0 1+1 1+1 1+1 2+1 2+1 2+1 3+1 3+1');
  for (let n = 3; n <= 12; n++) { for (const d of ['court', 'normal', 'long']) assert.ok(manches(n, d) >= 1); for (let i = 0; i <= 6; i++) for (let w = 0; w <= 4; w++) { const c = composition(n, { imposteurs: i, whites: w }), t = c.imposteurs + c.whites; assert.ok(c.imposteurs >= 1 && c.whites >= 0 && t <= maxInfiltres(n) && t < n - t, `${n} joueurs, ${i}+${w}`); if (i && i + w <= maxInfiltres(n) && w <= 3) assert.deepEqual(c, { imposteurs: i, whites: w }); const g = gains(n, c); assert.ok(g.civils >= 3 && g.infiltres >= 2 && cible(n, c) > 0.1); } }
  assert.equal(vainqueur(['civil', 'civil']), 'civils'); assert.equal(vainqueur(['civil', 'white']), 'infiltres'); assert.equal(vainqueur(['civil', 'civil', 'imposteur']), null);
  assert.deepEqual(depouiller({ a: 'x', b: 'x', c: 'y' }).tete, ['x']); assert.equal(depouiller({ a: 'x', b: 'y' }).tete.length, 2); assert.equal(depouiller({}).tete.length, 0);
  assert.ok(memeMot('les Crêpe', 'Crêpe', 'Gaufre')); assert.ok(memeMot('crepes', 'Crêpe')); assert.ok(memeMot('Crocodille', 'Crocodile', 'Lézard')); assert.ok(memeMot('l’ascenseur', 'Ascenseur')); assert.ok(!memeMot('poire', 'Pomme', 'Poire')); assert.ok(!memeMot('', 'Pomme')); assert.ok(!memeMot('thé', 'Café', 'Thé'));
  assert.ok(trahit('un café noir', 'Café')); assert.ok(trahit('chocolaté', 'Chocolat')); assert.ok(!trahit('matin', 'Café'));
});

test('l’équilibre : chaque rôle rapporte autant, chaque camp a sa chance, et la difficulté revient au centre', () => {
  for (let n = 3; n <= 12; n++) for (const c of repartitions(n)) {
    const m = mesurer(n, c, n > 8 ? 1500 : 4000), C = cible(n, c), nom = `${n} joueurs, ${c.imposteurs}+${c.whites}`; assert.ok(m.civils > 0.12 && m.civils < 0.9, `${nom} : civils ${m.civils}`);
    assert.ok(Math.abs(m.civils - C) < 0.05, `cible, ${nom} : ${m.civils}`); assert.ok(Math.abs(m.infiltre / m.civil - 1) < 0.2, `points, ${nom} : ${m.civil} et ${m.infiltre}`);
    let x = 0, somme = 0; for (let i = 0; i < 20000; i++) { x = resserrer(x, n, Math.random() < C, c); somme += x; } assert.ok(Math.abs(somme / 20000) < 0.25, 'la difficulté dérive : ' + nom + somme / 20000);
  }
});

test('les rôles tournent : autant pour chacun, rarement deux fois de suite, jamais prévisibles', () => {
  for (const [n, k] of [[3, 1], [4, 1], [5, 1], [6, 2], [8, 3], [12, 5]]) {
    const ids = Array.from({ length: n }, (_, i) => i), retards = {}, fois = Array(n).fill(0), N = 20000; let suite = 0, avant = [];
    for (let m = 0; m < N; m++) { const p = tirerInfiltres(ids, retards, k); assert.equal(new Set(p).size, k); for (const i of ids) { const x = p.includes(i); fois[i] += x; suite += x && avant.includes(i); } avant = p; }
    const juste = k / n, encore = suite / N / k; for (const f of fois) assert.ok(Math.abs(f / N / juste - 1) < 0.05, `${n} joueurs : ${f / N}`);
    assert.ok(encore < juste * 0.8 && encore > juste * 0.25, `${n} joueurs, deux fois de suite : ${encore} pour ${juste}`);
  }
});

test('le français : un mot déjà dit est reconnu au pluriel, conjugué, accordé ou mal écrit, sans confondre deux vrais mots', () => {
  for (const [a, b] of [['plante', 'plantes'], ['Plantes !', 'une plante verte'], ['plante', 'plente'], ['cheval', 'chevaux'], ['œil', 'yeux'], ['manger', 'mangé'], ['beau', 'belles'], ['photo', 'foto'], ['kebab', 'kébabs'], ['l’été', 'en été'], ['peche', 'pêche'], ['ça colle', 'coller'], ['très chaud', 'chaudes']]) { assert.ok(repete(a, b), `${a} / ${b}`); assert.ok(repete(b, a), `${b} / ${a}`); }
  for (const [a, b] of [['poire', 'foire'], ['vert', 'verre'], ['mer', 'mère'], ['été', 'être'], ['pêche', 'péché'], ['bon', 'bonbon'], ['très bon', 'très cher'], ['à la maison', 'à la plage'], ['12', '13'], ['peau', 'pot']]) assert.ok(!repete(a, b), `${a} / ${b}`);
  assert.ok(est('manger', 'i') && !est('plante', 'i') && est('joyeuses', 'a') && !est('table', 'a'));
});

test('les caprices écrits se vérifient, et les joueurs IA savent tous les tenir', () => {
  const C = (id) => ECRITS.find((c) => c.id === id);
  for (const [id, oui, non] of [['verbe', ['courir', 'Manger', 'se cacher', 's’endormir'], ['plante', 'plantes', 'mange', 'manjer', 'courir vite', '']], ['adjectif', ['belle', 'joyeux'], ['table', 'très beau']], ['nom', ['plante', 'kebab'], ['la plante', 'manger']], ['adverbe', ['doucement'], ['blablament', 'vite']], ['trois', ['l’été est chaud'], ['deux mots']], ['cinq', ['chien'], ['chat', 'xxxxx']], ['long', ['anniversaire'], ['chat', 'zzzzzzzzzzz']], ['sansE', ['matin doux'], ['café', 'été']], ['question', ['tu bois ?'], ['tu bois', 'quoi ?']], ['emotion', ['la joie', 'peurs'], ['table']], ['moment', ['samedi soir', 'l’été'], ['table']], ['couleur', ['bleue'], ['chien']], ['corps', ['les cheveux', 'genoux'], ['table']], ['nombre', ['12', 'douze'], ['beaucoup']], ['commenceb', ['bateau'], ['chat', 'bzzz', 'beau bateau']], ['contientv', ['cave', 'Vélo'], ['chat', 'vzzz']], ['deux', ['mer calme'], ['mer']], ['quatre', ['chat'], ['chien', 'zzzz']], ['court', ['mer'], ['montagne']], ['sansA', ['mer'], ['château']], ['accent', ['fête'], ['fete', 'mer']], ['voyelle', ['été', 'œuf'], ['mer']], ['double', ['pomme'], ['mer']], ['finit', ['mer'], ['pomme', 'été']], ['animal', ['un chat', 'chevaux'], ['table']], ['habit', ['des gants', 'robe'], ['table']]]) {
    for (const t of oui) assert.ok(C(id).ok(t), `${id} : ${t}`); for (const t of non) { assert.ok(!C(id).ok(t), `${id} : ${t}`); assert.ok(C(id).non(t).length > 10); }
  }
  for (const c of ECRITS) { const l = []; for (const t of PASSE_PARTOUT) if (c.ok(t) && !l.some((x) => repete(t, x))) l.push(t); assert.ok(l.length >= 9, `${c.t} : ${l.length} réponses`); }
  assert.ok(ORAUX.length >= 20); assert.equal(new Set(PASSE_PARTOUT.slice(0, VAGUES)).size, VAGUES);
});

test('les dessins des joueurs IA : une idée pour presque chaque mot, jamais le mot lui-même, et chaque contrainte tenue', () => {
  let sans = 0; for (const p of PAIRES) for (const l of [p.ia, p.ib]) sans += !new Set([...p.deux, ...l].filter((t) => saitMontrer(t, [p.a, p.b])).map(idee)).size; assert.ok(sans < PAIRES.length * 2 * 0.03, `${sans} mots sans idée`);
  assert.equal(picto('les vagues'), 'mer'); assert.equal(picto('La Fête foraine'), 'fete'); assert.equal(picto('zzz'), null); assert.ok(!saitMontrer('chaud', ['Soleil', 'Lune'])); for (const t of THEMES) for (const n of DU_THEME[t]) assert.ok(PICTOS.some((p) => p.nom === n), `${t} : ${n}`);
  for (const p of PICTOS) for (const talent of [0.3, 1]) for (const c of [null, ...DESSINES]) {
    const t = plier(illustrer('', { nom: p.nom, talent }), c); assert.ok(lireTraits(t, 1600) && t.length, `${p.nom} ${c && c.id}`); if (c && c.traits) assert.ok(t.length <= c.traits); if (c && c.encre !== undefined) assert.ok(t.every((x) => x.c === c.encre));
  }
  assert.equal(lireTraits([{ c: 0, p: [1, 2, 3] }]), null); assert.equal(lireTraits([{ c: 7, p: [1, 2] }]), null);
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
// Un téléphone simulé. Il écrit un indice neutre, vote au hasard, et tente n'importe quoi s'il est Mr. White. `suivre` : { tours: chaque message reçu }.
async function telephone(pseudo, options = {}, joue = true) {
  const { jeton, moi } = await poster('/api/joueurs', { pseudo, emoji: '🦊', couleur: '#ff6a4d', ...options }), t = { jeton, moi, etat: null, erreur: null, messages: [], phases: new Set(), devine: null }; let fait = '';
  t.agir = (a, code) => poster('/api/action', a, jeton, code); t.jeu = (v, code) => t.agir({ type: 'jeu', v }, code);
  // Il essaie des indices jusqu'à ce que le PC en accepte un, comme quelqu'un qui cherche ses mots.
  const ecrire = async (s) => {
    const c = s.caprice && ECRITS.find((x) => x.t === s.caprice), l = c ? PASSE_PARTOUT.filter((x) => c.ok(x)).sort(() => Math.random() - 0.5) : ['zz' + numero++];
    for (const indice of l) { try { return await t.jeu({ indice }); } catch (e) { if (!/déjà dit|Trop proche/.test(e.message) || indice === l[l.length - 1]) throw e; } }
  };
  const jouer = (s) => {
    const m = s.moi, k = s.phase + s.cle; if (!joue || s.pause || !m || k === fait) return; const rate = (e) => { if (!/200/.test(e.message) || !/pause/.test(e.message)) t.erreur = e; };
    if (['mots', 'debat', 'bilan'].includes(s.phase) && (m.vivant || s.phase === 'bilan')) { fait = k; t.agir({ type: 'pret' }).catch(rate); }
    if (s.phase === 'indice' && s.parleur === moi.id) { fait = k; (s.table.indices === 'ecrit' ? ecrire(s) : t.jeu({ dit: true })).catch(rate); }
    if (s.phase === 'dessin' && m.vivant) { fait = k; const c = s.regle || {}; t.jeu({ dessin: plier([{ c: 0, p: [numero++ % 300, 20, 200, 200] }, { c: 4, p: [5, 5] }], c) }).catch(rate); }
    if (s.phase === 'vote' && m.vivant) { const l = s.joueurs.filter((j) => j.vivant && j.id !== moi.id && (!s.cibles || s.cibles.includes(j.id))); fait = k; if (l.length) t.jeu({ vote: l[Math.floor(Math.random() * l.length)].id }).catch(rate); }
    if (s.phase === 'devine' && s.part === moi.id) { fait = k; t.jeu({ devine: t.devine || 'aucune idée' }).catch(rate); }
  };
  t.fermer = await ecouter('/api/flux?t=' + jeton, (m, brut) => { if (m.type !== 'etat') return; t.etat = m; t.messages.push([m, brut]); if (m.salon) { t.phases.add(m.salon.phase); jouer(m.salon); } });
  t.jusqua = async (f, quoi) => { for (let i = 0; i < 6000; i++) { if (t.etat && f(t.etat)) return t.etat; await new Promise((o) => setTimeout(o, 10)); } assert.fail('attente trop longue : ' + quoi + ' ' + JSON.stringify(t.etat.salon).slice(0, 900) + journal.slice(-800)); };
  return t;
}
const adulte = { majeur: true, boit: true, limite: 2 };
async function salon(t, reglages = {}, bots = 0) { await t[0].agir({ type: 'creer', jeu: 'undercover' }); const id = (await t[0].jusqua((e) => e.salon, 'salon')).salon.id; for (const x of t.slice(1)) await x.agir({ type: 'rejoindre', salon: id }); for (let i = 0; i < bots; i++) await t[0].agir({ type: 'bot' }); await t[0].agir({ type: 'regler', ...reglages }); return id; }
// Les mots de chaque manche, d'après les bilans ; puis personne n'a dû les voir trop tôt.
function verifierSecrets(ecrans) {
  const mots = {}; for (const e of ecrans) for (const [m] of e.messages) if (m.salon && m.salon.phase === 'bilan') mots[m.salon.manche] = m.salon.resultat.mots;
  let vus = 0;
  for (const e of ecrans) for (const [m, brut] of e.messages) {
    const s = m.salon; if (!s || !mots[s.manche] || ['attente', 'bilan', 'fin'].includes(s.phase)) continue; vus++; const { civil, imposteur } = mots[s.manche], mien = s.moi && s.moi.mot;
    for (const [nom, mot] of [['civil', civil], ['imposteur', imposteur]]) { const sans = mot === mien ? brut.replace(`"mot":${JSON.stringify(mien)}`, '') : brut; assert.ok(!sans.includes(JSON.stringify(mot)), `${e.nom || e.moi.pseudo} voit le mot ${nom} « ${mot} » pendant ${s.phase}`); assert.ok(!(s.lecture || '').replace('dernière chance', '').replace('ont un mot voisin', '').split(/[^\p{L}-]+/u).some((x) => lisser(x) === lisser(mot)), 'la voix lit le mot : ' + s.lecture); }
    for (const j of s.joueurs) assert.ok(j.vivant === false || j.role === null, 'un rôle fuit'); if (s.moi && s.moi.mot) assert.ok(s.moi.mot === civil || s.moi.mot === imposteur, `${s.moi.mot} au lieu de ${civil} ou ${imposteur}, ${s.phase}, manche ${s.manche}`);
    if (s.moi && s.moi.white) assert.equal(s.moi.mot, null); assert.ok(!s.resultat);
  }
  // À la fin non plus, la voix ne lit pas les mots.
  for (const e of ecrans) for (const [m] of e.messages) if (m.salon && m.salon.phase === 'bilan') { const L = ' ' + lisser(m.salon.lecture) + ' '; for (const x of Object.values(m.salon.resultat.mots)) assert.ok(!L.includes(` ${lisser(x)} `), m.salon.lecture); }
  assert.ok(vus > 20, 'rien à vérifier ?'); return Object.keys(mots).length;
}
async function tele() { const t = { nom: 'La télé', messages: [] }; t.fermer = await ecouter('/api/flux?vue=tv', (m, brut) => { if (m.type === 'etat') t.messages.push([m, brut]); }); return t; }

test('partie écrite à 8 : secrets gardés, points justes, perdants punis, historique', { timeout: 120000 }, async () => {
  const t = []; for (const n of ['Ana', 'Bob', 'Cléo', 'Dan']) t.push(await telephone(n, n === 'Dan' ? {} : adulte)); await salon(t, { indices: 'ecrit', whites: 1, alcool: true, corse: true, duree: 'long' }, 4);
  const tv = await tele(), a = t[0]; await a.jusqua((e) => e.salon.joueurs.length === 8 && e.salon.table.whites, 'huit joueurs'); assert.deepEqual(a.etat.salon.roles, { imposteurs: 2, whites: 1 }); await a.agir({ type: 'demarrer' });
  const { salon: s } = await a.jusqua((e) => e.salon.phase === 'fin', 'fin'); assert.equal(s.manche, 5); assert.equal(verifierSecrets([...t, tv]), 5);
  const total = {}, bilans = {}; for (const [m] of a.messages) if (m.salon && m.salon.phase === 'bilan') bilans[m.salon.manche] = m.salon;
  for (const b of Object.values(bilans)) {
    const r = b.resultat, L = r.lignes, roles = Object.values(L).map((l) => l.role); assert.deepEqual([roles.filter((x) => x === 'imposteur').length, roles.filter((x) => x === 'white').length, roles.length], [2, 1, 8]);
    for (const id in L) { total[id] = (total[id] || 0) + L[id].points; assert.equal(L[id].ok, (L[id].role === 'civil') === (r.camp === 'civils')); assert.ok(L[id].points >= (L[id].ok ? (L[id].role === 'civil' ? 3 : 4) : 0)); }
    for (const x of t) { const v = b.verres.filter((y) => y.id === x.moi.id); assert.equal(v.length, L[x.moi.id].ok ? 0 : 1, 'le camp perdant paie, une fois'); if (v[0]) { assert.equal(v[0].boit, x.moi.boit); assert.ok(v[0].nombre <= 3); } }
  }
  // Chaque indice écrit, joueurs IA compris, respecte le caprice de son tour et ne répète personne.
  const caprices = {}, dits = {}; for (const [m] of a.messages) { const x = m.salon; if (!x || !x.manche) continue; if (x.caprice) caprices[x.manche + '/' + x.tour] = x.caprice; if (x.phase === 'bilan') dits[x.manche] = x.joueurs.flatMap((j) => j.indices.map((i) => ({ ...i, id: j.id }))); }
  let verifies = 0; for (const n in dits) { const l = dits[n].filter((i) => i.texte); for (const [k, i] of l.entries()) { if (i.tour > 1) { const c = ECRITS.find((x) => x.t === caprices[n + '/' + i.tour]); assert.ok(c.ok(i.texte), `${c.t} : ${i.texte}`); verifies++; } for (const x of l.slice(0, k)) assert.ok(!repete(i.texte, x.texte), `« ${i.texte} » répète « ${x.texte} »`); } } assert.ok(verifies > 5, 'des caprices vérifiés');
  for (const c of s.classement) assert.equal(c.pos, total[c.id], 'le total est la somme des manches'); for (let i = 1; i < 8; i++) assert.ok(s.classement[i - 1].pos >= s.classement[i].pos && s.classement[i - 1].place <= s.classement[i].place);
  const p = await (await fetch(base + '/api/joueurs/' + a.moi.id)).json(); assert.equal(p.parties, 1); assert.equal(p.historique[0].jeu, 'undercover');
  await a.agir({ type: 'rejouer' }); await a.jusqua((e) => e.salon.phase === 'attente', 'retour'); await a.agir({ type: 'regler', jeu: 'ascenseur' }); await a.agir({ type: 'regler', jeu: 'undercover' }); await a.agir({ type: 'demarrer' }); await a.jusqua((e) => e.salon.phase === 'debat' || e.salon.phase === 'vote', 'revanche');
  for (const x of t) { assert.equal(x.erreur, null); x.fermer(); } tv.fermer(); assert.ok(!/Erreur dans la partie|TypeError|ReferenceError/.test(journal), journal);
});

test('un caprice, lu à toute la table, ne contient jamais un des mots secrets', () => {
  for (const p of PAIRES) for (const indices of ['voix', 'ecrit', 'dessin']) {
    const s = Object.create(Undercover.prototype, Object.fromEntries(Object.entries({ mots: { civil: p.a, imposteur: p.b, white: null }, reglages: { indices, consignes: 'toutes' }, dessine: indices === 'dessin', options: { ambiance: 2 }, capricesVus: [], joueurs: [] }).map(([k, value]) => [k, { value, writable: true }])));
    for (let i = 0; i < 12; i++) { const c = s.piocherCaprice(); assert.ok(c, `${p.a} : plus de caprice`); assert.ok(!trahit(c.t, p.a) && !trahit(c.t, p.b), `« ${c.t} » trahit ${p.a} ou ${p.b}`); }
  }
});

test('les réglages : nombre de joueurs, d’imposteurs et de Mr. White, consignes coupées', { timeout: 120000 }, async () => {
  const t = []; for (const n of ['Ra', 'Rb', 'Rc']) t.push(await telephone(n, adulte)); const [a, b, c] = t, id = await salon([a], {}), S = () => a.etat.salon, robots = () => S().joueurs.filter((j) => j.bot).length, quand = (f, quoi) => a.jusqua((e) => f(e.salon), quoi);
  assert.deepEqual([S().table.imposteurs, S().table.whites, S().table.places, S().table.consignes], [0, 0, 0, 'toutes']);
  // Cinq places : quatre joueurs IA s'assoient, et se lèvent quand quelqu'un arrive.
  await a.agir({ type: 'regler', places: 5 }); await quand((s) => s.joueurs.length === 5, 'table de cinq'); assert.equal(robots(), 4); await b.agir({ type: 'rejoindre', salon: id }); await quand((s) => s.joueurs.length === 5 && robots() === 3, 'un joueur IA se lève');
  await a.agir({ type: 'virer', id: S().joueurs.find((j) => j.bot).id }); await quand((s) => s.joueurs.length === 4 && s.table.places === 4, 'une place de moins'); await a.agir({ type: 'bot' }); await quand((s) => s.joueurs.length === 5 && s.table.places === 5, 'une place de plus');
  await b.agir({ type: 'quitter' }); await quand((s) => s.joueurs.length === 5 && robots() === 4, 'la place libre est reprise'); await b.agir({ type: 'rejoindre', salon: id }); await c.agir({ type: 'rejoindre', salon: id }); await quand((s) => robots() === 2 && s.joueurs.length === 5, 'trois humains');
  await a.agir({ type: 'regler', places: 3 }); await quand((s) => s.joueurs.length === 3 && !robots(), 'entre humains'); const d = await telephone('Rd', adulte); await d.agir({ type: 'rejoindre', salon: id }, 400); d.fermer(); await a.agir({ type: 'regler', places: 4 }); await a.agir({ type: 'regler', places: 99 }); await quand((s) => s.joueurs.length === 4, 'quatre');
  // Sept à table : trois infiltrés au plus, le dernier choix l'emporte.
  await a.agir({ type: 'regler', places: 7 }); await quand((s) => s.joueurs.length === 7 && s.choix.max === 3, 'sept'); await a.agir({ type: 'regler', imposteurs: 3 }); await quand((s) => s.roles.imposteurs === 3, 'trois imposteurs'); await a.agir({ type: 'regler', whites: 2 }); await quand((s) => s.roles.whites === 2 && s.roles.imposteurs === 1, 'deux White'); assert.deepEqual([S().gains.infiltres, S().gains.civils], [3, 6]);
  await a.agir({ type: 'regler', places: 4 }); await quand((s) => s.roles.whites === 0 && s.roles.imposteurs === 1, 'réduit à quatre'); await a.agir({ type: 'regler', places: 7 }); await quand((s) => s.roles.whites === 2, 'le choix revient');
  await a.agir({ type: 'regler', consignes: 'sansLettres', duree: 'normal' }); await a.agir({ type: 'demarrer' }); await quand((s) => s.phase === 'fin', 'fin'); verifierSecrets(t);
  const bilans = a.messages.map(([m]) => m.salon).filter((s) => s && s.phase === 'bilan'); assert.ok(bilans.length); for (const s of bilans) { const L = Object.values(s.resultat.lignes), n = (r) => L.filter((l) => l.role === r).length; assert.deepEqual([n('imposteur'), n('white'), n('civil')], [1, 2, 4]); for (const l of L) assert.ok(!l.ok || l.points >= (l.role === 'civil' ? 6 : 3)); }
  for (const [m] of a.messages) if (m.salon && m.salon.caprice) assert.ok(!surLesLettres({ t: m.salon.caprice }), m.salon.caprice);
  // Un seul imposteur à huit : il gagne s'il survit à trois votes, et la manche ne va jamais plus loin.
  await a.agir({ type: 'rejouer' }); await quand((s) => s.phase === 'attente', 'retour'); await a.agir({ type: 'regler', places: 8, whites: 0, imposteurs: 1, consignes: 'aucune' }); await quand((s) => s.joueurs.length === 8 && s.limite === 3 && s.roles.imposteurs === 1, 'huit'); const debut = a.messages.length; await a.agir({ type: 'demarrer' }); await quand((s) => s.phase === 'fin', 'fin à huit');
  for (const [m] of a.messages.slice(debut)) { const s = m.salon; if (!s) continue; assert.ok(s.scrutins <= 3); assert.ok(!s.caprice, 'mode classique : aucune consigne'); if (s.phase === 'bilan' && s.scrutins === 3 && s.joueurs.some((j) => j.joue && j.role === 'imposteur' && j.vivant)) assert.equal(s.resultat.camp, 'infiltres'); }
  assert.ok(a.messages.slice(debut).some(([m]) => m.salon && m.salon.tour > 1));
  for (const x of t) { assert.equal(x.erreur, null); x.fermer(); } assert.ok(!/Erreur dans la partie|TypeError|ReferenceError/.test(journal), journal);
});

test('à voix haute, de 3 à 12, tous les tons : toutes les parties vont au bout', { timeout: 180000 }, async () => {
  await Promise.all([[3, 0, 0], [2, 2, 1], [5, 0, 2], [4, 3, 0], [6, 4, 2], [9, 3, 1]].map(async ([h, b, ambiance], k) => {
    const t = []; for (let i = 0; i < h; i++) t.push(await telephone(`V${k}-${i}`, adulte)); await salon(t, { indices: 'voix', duree: 'court', ambiance, mots: ['adapte', 'loin', 'jumeaux'][k % 3], whites: k % 2 }, b); await t[0].agir({ type: 'demarrer' });
    const { salon: s } = await t[0].jusqua((e) => e.salon.phase === 'fin', 'fin ' + h + '+' + b); assert.equal(s.manche, manches(h + b, 'court')); verifierSecrets(t); const n = h + b, avant = toursAvantVote(n), debat = t[0].messages.map(([m]) => m.salon).find((x) => x && x.phase === 'debat'); assert.equal(debat.tour, avant, `premier vote à ${n}`); for (const j of debat.joueurs) assert.equal(j.indices.length, avant); for (const p of ['mots', 'indice', 'debat', 'vote', 'depart', 'bilan']) assert.ok(t[0].phases.has(p), p);
    for (const x of t) { assert.equal(x.erreur, null); x.fermer(); }
  })); assert.ok(!/Erreur dans la partie|TypeError|ReferenceError/.test(journal), journal);
});

test('en dessin : tout le monde à la fois, un dévoilement un par un, et rien qui dise ce que c’est', { timeout: 180000 }, async () => {
  await Promise.all([[3, 0], [4, 4], [2, 1], [7, 5]].map(async ([h, b], k) => {
    const t = []; for (let i = 0; i < h; i++) t.push(await telephone(`D${k}-${i}`, adulte)); const id = await salon(t, { indices: 'dessin', whites: +(k === 1), duree: k === 1 ? 'normal' : 'court', ambiance: k % 3 }, b); const tv = k === 1 ? await tele() : null; await t[0].agir({ type: 'demarrer' });
    await t[0].jusqua((e) => e.salon.phase === 'fin', 'fin dessin ' + h + '+' + b); if (tv) tv.messages = tv.messages.filter(([m]) => m.salon && m.salon.id === id); /* la télé suit aussi les autres tables */
    verifierSecrets(tv ? [...t, tv] : t); for (const p of ['dessin', 'expo', 'debat', 'vote', 'bilan']) assert.ok(t[0].phases.has(p), p); assert.ok(!t[0].phases.has('indice'));
    for (const e of tv ? [...t, tv] : t) for (const [m, brut] of e.messages) {
      const s = m.salon; if (!s || !s.manche) continue; assert.ok(!brut.includes('"sujet"')); for (const j of s.joueurs) for (const i of j.indices) assert.deepEqual(Object.keys(i).sort(), ['dessin', 'tour'], 'ni sujet ni texte');
      if (s.phase === 'dessin') { for (const j of s.joueurs) assert.ok(j.indices.every((i) => i.tour < s.tour), 'un dessin se montre trop tôt'); if (s.moi && s.moi.epaule) assert.ok(s.moi.white, 'seul Mr. White regarde par-dessus l’épaule'); }
      if (s.phase === 'debat') for (const j of s.joueurs) if (j.vivant) { assert.equal(j.indices.length, s.tour); if (j.bot) assert.ok(j.indices.at(-1).dessin.length); }
    }
    for (const x of t) { assert.equal(x.erreur, null); x.fermer(); } if (tv) tv.fermer();
  })); assert.ok(!/Erreur dans la partie|TypeError|ReferenceError/.test(journal), journal);
});

test('un dessin faux est refusé, un absent rend une feuille blanche, et la partie avance', { timeout: 60000 }, async () => {
  const t = []; for (const n of ['Da', 'Db', 'Dc', 'Dd']) t.push(await telephone(n, {}, false)); await salon(t, { indices: 'dessin' }); await t[0].agir({ type: 'demarrer' }); await t[0].jusqua((e) => e.salon.phase === 'mots', 'mots'); for (const x of t) await x.agir({ type: 'pret' }); await t[0].jusqua((e) => e.salon.phase === 'dessin', 'dessin');
  for (const d of [[], [{ c: 9, p: [1, 1] }], [{ c: 0, p: [1, 900] }], [{ c: 0, p: Array(1700).fill(5) }]]) await t[0].jeu({ dessin: d }, 400); await t[0].jeu({ dessin: [{ c: 0, p: [1, 1, 50, 50] }] }); assert.equal((await t[0].jusqua((e) => e.salon.moi.dessin, 'reçu')).salon.rendus[0], 1); assert.equal(t[1].etat.salon.moi.dessin, null);
  await t[3].agir({ type: 'quitter' }); const s = (await t[0].jusqua((e) => e.salon.phase === 'debat' || e.salon.phase === 'bilan', 'débat')).salon; if (s.phase === 'debat') assert.deepEqual(s.joueurs.map((j) => j.indices[0].dessin.length).sort(), [0, 0, 1]);
  // Si le partant était l'imposteur, la manche s'arrête là.
  for (const x of t) x.fermer(); assert.ok(!/Erreur dans la partie|TypeError|ReferenceError/.test(journal), journal);
});

test('refus, pause, départs en pleine manche, arrivée en cours', { timeout: 120000 }, async () => {
  const t = []; for (const n of ['Un', 'Deux', 'Trois', 'Quatre', 'Cinq', 'Six']) t.push(await telephone(n, {}, false)); const seul = await telephone('Seul'); await seul.agir({ type: 'creer', jeu: 'undercover' }); assert.equal((await seul.jusqua((e) => e.salon, 'salon seul')).salon.table.indices, 'ecrit', 'on écrit ses indices d’office'); await seul.agir({ type: 'demarrer' }, 400); seul.fermer();
  const id = await salon(t, { indices: 'ecrit' }), [a] = t; await a.agir({ type: 'regler', theme: 'Très corsé' }); assert.equal((await a.jusqua((e) => e.salon.table, 'table')).salon.table.theme, 'tout', 'pas de thème +18 hors ambiance +18');
  await a.agir({ type: 'demarrer' }); await a.jusqua((e) => e.salon.phase === 'mots', 'mots'); for (const x of t) await x.agir({ type: 'pret' }); let s = (await a.jusqua((e) => e.salon.phase === 'indice', 'indice')).salon;
  const parleur = () => t.find((x) => x.moi.id === a.etat.salon.parleur); const premier = parleur(), autre = t.find((x) => x !== premier); await premier.jusqua((e) => e.salon.phase === 'indice', 'indice'); assert.equal(premier.etat.salon.moi.white, false, 'Mr. White ne commence jamais');
  await autre.jeu({ indice: 'pas mon tour' }); await premier.jeu({ indice: 'x'.repeat(60) }, 400); await premier.jeu({ indice: premier.etat.salon.moi.mot }, 400); await premier.jeu({ vote: autre.moi.id }); await premier.jeu(null); await premier.jeu({ indice: { a: 1 } });
  assert.equal(a.etat.salon.parleur, premier.moi.id, 'toujours à lui');
  await autre.agir({ type: 'pause' }); await a.jusqua((e) => e.salon.pause, 'pause'); await premier.jeu({ indice: 'pendant la pause' }, 400); await new Promise((o) => setTimeout(o, 2500)); assert.equal(a.etat.salon.parleur, premier.moi.id, 'la pause arrête le temps'); await autre.agir({ type: 'pause' }); await a.jusqua((e) => !e.salon.pause, 'reprise');
  await premier.jeu({ indice: 'premier' }); await a.jusqua((e) => e.salon.parleur !== premier.moi.id, 'suivant'); const second = parleur(); for (const x of ['Premier !', 'premières', 'le premié']) assert.match((await second.jeu({ indice: x }, 400)).erreur, /déjà dit/);
  await second.agir({ type: 'quitter' }); await premier.jusqua((e) => e.salon.parleur !== second.moi.id && e.salon.joueurs.length === 5, 'le tour passe'); const reste = t.filter((x) => x !== second), chef = reste[0];
  const tard = await telephone('Tard'); await tard.agir({ type: 'rejoindre', salon: id }); s = (await tard.jusqua((e) => e.salon, 'entrée')).salon; assert.equal(s.moi.joue, false); assert.equal(s.moi.mot, null); await tard.jeu({ vote: chef.moi.id }); await tard.jeu({ indice: 'coucou' });
  // Plus personne ne répond : la partie avance seule jusqu'au bout, sans rester bloquée.
  await chef.jusqua((e) => e.salon.manche >= 2 || e.salon.phase === 'fin', 'manche suivante'); await tard.jusqua((e) => e.salon.moi.joue || e.salon.phase === 'fin', 'le retardataire joue');
  for (const x of reste.slice(2)) await x.agir({ type: 'quitter' }); await chef.jusqua((e) => e.salon.phase === 'fin' || e.salon.joueurs.length <= 3, 'départs'); await reste[1].agir({ type: 'quitter' }); await chef.jusqua((e) => e.salon.phase === 'fin', 'fin faute de joueurs');
  for (const x of [...t, tard]) { assert.equal(x.erreur, null); x.fermer(); } assert.ok(!/Erreur dans la partie|TypeError|ReferenceError/.test(journal), journal);
});
