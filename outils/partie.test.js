// Joue des parties entières par le réseau, comme de vrais téléphones, en accéléré, avec une fausse IA.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { chmodSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beteVierge, texteRegle, validerRegle } from '../lib/bete.js';
import { noterChoix, predire, profilVierge } from '../lib/memoire.js';
import { DEFIS } from '../lib/defis.js';
import { Salon } from '../lib/salon.js';

const dossier = mkdtempSync(join(tmpdir(), 'laip-')), PORT = 17770 + Math.floor(Math.random() * 200) * 10, base = `http://127.0.0.1:${PORT}`;
const consignes = [];
const reponseIA = (t) => {
  consignes.push(t);
  if (t.includes('questions de culture')) return { questions: [{ n: 1, texte: 'Question IA ?', bonne: 'Oui', faux: ['Non', 'Bof', 'Rien'] }, { n: 2, texte: 'Doublon ?', bonne: 'A', faux: ['A', 'B', 'C'] }], estimations: [] };
  if (t.includes('Relis ces questions')) return { choix: [{ n: 1, c: +/\((\d)\) Oui/.exec(t)[1] }], estimations: [] };
  if (t.includes('« Qui… ? »')) return { votes: ['Qui teste ?'], gages: [{ niveau: 0, texte: 'Gage IA' }] };
  if (t.includes('deux nouvelles règles')) return { observation: /chez (J\d)/.exec(t)[1] + ' joue comme un robot.', regles: [{ nom: 'Règle IA', quand: 'gagne', filtre: 'toujours', cible: 'lui', effet: 'avance', valeur: 99 }, { nom: 'Autre IA', quand: 'perd', filtre: 'toujours', cible: 'dernier', effet: 'carte', valeur: 1 }] };
  if (t.includes('La partie est finie')) { const j = /eux seuls : (J\d)/.exec(t)[1]; return { lecons: [{ joueur: j, phrase: j + ', tu es un vrai robot.' }] }; }
  return { phrase: 'Je suis la Bête.' };
};
const ia = http.createServer((q, r) => { let s = ''; q.on('data', (d) => (s += d)).on('end', () => {
  r.setHeader('content-type', 'application/json');
  if (q.url === '/v1/models') return r.end(JSON.stringify({ data: [{ id: 'nomic-embed' }, { id: 'qwen3.5-maison' }] }));
  const t = q.url === '/claude' ? s : JSON.parse(s).messages[0].content, x = JSON.stringify(reponseIA(t));
  r.end(q.url === '/claude' ? x : JSON.stringify({ choices: [{ message: { content: '<think>{hum}</think>```json\n' + x + '\n```' } }] }));
}); });
let serveur, journal = '';

test.before(async () => {
  await new Promise((o) => ia.listen(0, '127.0.0.1', o));
  const faux = join(dossier, 'claude');
  writeFileSync(faux, `#!${process.execPath}
let s='';process.stdin.on('data',d=>s+=d).on('end',async()=>{ if(process.env.ANTHROPIC_API_KEY) process.exit(3);
const r=await fetch('http://127.0.0.1:${ia.address().port}/claude',{method:'POST',body:s});console.log(JSON.stringify({is_error:false,result:await r.text()}))})`);
  chmodSync(faux, 0o755);
  serveur = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'server.js'], { cwd: new URL('..', import.meta.url), env: { ...process.env, PARTY_DONNEES: join(dossier, 'd'), PARTY_PORT: PORT, PARTY_TEMPO: '0.02', PARTY_DEFIS: Object.keys(REP).join(), PARTY_FORMATS: 'tous,equipes,duel,collectif,tous,solo,tous', PARTY_CLAUDE: faux, ANTHROPIC_API_KEY: 'ne-doit-pas-passer' } });
  serveur.stdout.on('data', (d) => (journal += d)); serveur.stderr.on('data', (d) => (journal += d));
  for (let i = 0; i < 60; i++) { try { await fetch(base); break; } catch { await new Promise((o) => setTimeout(o, 100)); } }
  await poster('/api/hote', { ia: { claude: true, local: true, modele: 'sonnet', url: `http://127.0.0.1:${ia.address().port}/v1` } });
});
test.after(() => { serveur.kill(); ia.close(); });

async function poster(chemin, corps, jeton, code = 200) {
  const r = await fetch(base + chemin, { method: 'POST', headers: { 'content-type': 'application/json', 'x-jeton': jeton || '' }, body: JSON.stringify(corps) }), j = await r.json();
  assert.equal(r.status, code, chemin + ' ' + JSON.stringify(corps) + ' → ' + JSON.stringify(j)); return j;
}
const H = (n) => Math.floor(Math.random() * n), vus = new Set(), formats = new Set(), caprices = new Set(), griffes = [], decomptes = new Set(); let retours = 0;
const REP = {
  reflexe: () => ({ ms: 200 + H(400) }), culture: () => ({ c: H(4) }), estimation: (d) => ({ v: d.public.min + H(d.public.max - d.public.min) }), lecture: () => ({ c: 1 }), dilemme: () => ({ t: H(2) ? 'partage' : 'trahit' }),
  vote: (d, s, id) => ({ v: s.joueurs.filter((j) => j.id !== id)[H(s.joueurs.length - 1)].id }), bluff: (d, s, id) => (d.public.menteur === id ? { annonce: 'haute' } : { cru: true }),
  secoue: (d) => ({ n: d.prive.cible + H(5) - 3, ms: 3000 + H(5000) }), martele: (d) => ({ n: d.prive.cible + H(3) - 1, ms: 3000 + H(5000) }), seisme: () => ({ n: 20 + H(40) }), clic: () => ({ n: 30 + H(40) }), equilibre: () => ({ p: H(100) }), chrono: (d) => ({ ms: d.public.cible * 1000 + H(900) }), memoire: (d) => ({ suite: d.prive.suite }), gage: (d, s, id) => (d.public.victime === id ? { accepte: true } : { bravo: true }), destin: () => ({ c: H(3) }),
  intrus: (d) => ({ i: H(d.public.n * d.public.n) }), voix: () => ({ p: H(100) }), couleur: () => ({ ok: H(2) === 1, ms: 3000 + H(9000) }), boussole: () => ({ deg: H(400) }), coffre: () => ({ n: H(4), ms: 9000 + H(9000) }), boss: () => ({ n: 9 + H(9), c: H(3), mort: !H(6) }), cible: () => ({ n: 20 + H(20), f: H(6), ms: 11000 + H(1000) }), yeux: () => ({ n: 5 + H(12), c: H(3), mort: !H(6), ms: 600 + H(300) }), sommeil: () => ({ m: H(101), ms: 20000 + H(6000), f: H(3) }), ordres: () => ({ n: H(8), f: H(4), ms: 600 + H(900) }), bombe: () => null,
  dessin: (d, s, id) => (d.public.etape === 'vote' ? { v: d.public.dessins.filter((x) => x.id !== id)[0].id } : { traits: [{ c: 1, p: [10, 10, 200, 200] }] }), imposteur: (d, s, id) => (d.public.etape === 'vote' ? { v: s.joueurs.filter((j) => j.id !== id)[0].id } : { ok: true }),
  ile: () => ({ fini: true }), peche: () => ({ n: 10 * H(12), k: H(7), ms: H(39000) }), biere: () => { const v = H(10); return { n: v * H(30), v, ms: H(39000) }; }, ballon: () => ({ n: 5 * H(30), c: H(5), r: H(5), ms: H(29000) }), gobelets: () => ({ c: H(3) }),
  tir: () => ({ fini: true }), peinture: () => ({ fini: true }), crepe: () => { const k = H(6); return { n: k * H(44), k, r: H(4), ms: H(39000) }; }, liane: () => { const b = H(30); return { n: b * 5, b, p: 0, c: H(9), ms: H(39000) }; }, moutons: () => ({ n: 8 + H(20) }),
  photo: () => { const k = H(9), p = H(k + 1); return { n: k * 5 + p * 10, k, p, ms: H(39000) }; }, bal: () => { const b = H(8); return { n: H(120) + b * 5, b, c: H(4), ms: H(39000) }; }, gateau: () => { const e = H(25); return { n: e * 5, e, p: 0, r: H(5), ms: H(39000) }; }, poules: () => ({ fini: true }), degaine: () => { const b = H(6); return { n: b * H(20), b, f: 5 - b, m: 400 + H(900), ms: b * (400 + H(900)) }; },
  jamais: () => ({ fait: H(2) === 1 }), prefere: () => ({ c: H(2) }),
};
// Un faux téléphone : écoute le flux et joue tout seul.
async function telephone(pseudo, options = {}) {
  const { jeton, moi } = await poster('/api/joueurs', { pseudo, emoji: '🦊', couleur: '#ff6a4d', ...options });
  const t = { jeton, moi, etat: null, actions: new Set() }, coupe = new AbortController();
  const agir = (a) => fetch(base + '/api/action', { method: 'POST', headers: { 'content-type': 'application/json', 'x-jeton': jeton }, body: JSON.stringify(a) }).catch(() => {});
  const r = await fetch(base + '/api/flux?t=' + jeton, { signal: coupe.signal });
  t.fermer = () => coupe.abort();
  (async () => {
    let tampon = ''; const dec = new TextDecoder();
    try { for await (const c of r.body) {
      tampon += dec.decode(c, { stream: true }); let i;
      while ((i = tampon.indexOf('\n\n')) >= 0) {
        const l = tampon.slice(0, i); tampon = tampon.slice(i + 2); if (!l.startsWith('data: ')) continue;
        const m = JSON.parse(l.slice(6)); if (m.type !== 'etat') continue; t.etat = m; const s = m.salon; if (!s) continue;
        const faire = (k, a) => { if (!t.actions.has(k)) { t.actions.add(k); agir(a); } };
        if (s.moi && s.moi.mouvement === false) faire('mouvement' + s.id, { type: 'mouvement', v: true }); // comme un téléphone qui a activé ses capteurs
        if (s.phase === 'tour' && s.actif === moi.id) faire('de' + s.cle, { type: 'de', de: ['sage', 'normal', 'fou'][H(3)] });
        if (s.phase === 'evenement') { caprices.add(s.evt.type); faire('p' + s.cle, { type: 'pret' }); }
        if (s.phase === 'manche') { assert.ok(s.resultat && s.defi.manche < s.defi.total); faire('p' + s.cle, { type: 'pret' }); }
        if (s.phase === 'defi' && s.defi.fam === 'bombe') { vus.add('bombe'); assert.equal(s.reste, null, 'l’heure de l’explosion fuite'); if (s.defi.public.porteur === moi.id) faire('g' + s.cle + s.defi.public.calcul, { type: 'geste', v: { c: H(3) } }); }
        if (s.phase === 'de' && s.piege) griffes.push(s.cle); if (s.phase === 'defi') for (const v of s.verres) assert.ok(v.nombre <= 4);
        if (s.phase === 'intro') { assert.ok(!s.defi.direct, 'un défi direct n’a pas d’annonce'); if (s.defi.piege) { assert.equal(s.defi.format, 'solo'); assert.match(s.defi.enjeu, /pénalité double/); } formats.add(s.defi.format); if (!s.defi.joue) faire('b' + s.cle, { type: 'pari', v: s.defi.format === 'solo' ? 'oui' : s.defi.participants[0] }); assert.deepEqual(s.defi.public, {}, 'le contenu du défi fuite avant l’heure'); faire('p' + s.cle, { type: 'pret' }); }
        if (s.phase === 'defi' && s.defi.joue && !s.defi.rep && s.defi.fam !== 'bombe') { vus.add(s.defi.fam); assert.equal(s.defi.secret, undefined); const attendre = (s.defi.fam === 'bluff' && s.defi.public.menteur !== moi.id && !s.defi.public.annonce) || (s.defi.fam === 'gage' && s.defi.public.victime !== moi.id && !s.defi.public.accepte); if (!attendre) faire('r' + s.cle, { type: 'reponse', rep: REP[s.defi.fam](s.defi, s, moi.id) }); }
        if (s.phase === 'resultat' && s.offre && s.offre.id === moi.id && !s.offre.cible) faire('o' + s.cle, { type: 'offrir', cible: s.joueurs.find((j) => j.id !== moi.id).id });
        if (s.phase === 'resultat') { if (s.moi.cartes.length) faire('c' + s.cle, { type: 'carte', i: 0, cible: s.joueurs.find((j) => j.id !== moi.id).id }); faire('p' + s.cle, { type: 'pret' }); }
        if (s.phase === 'mutation') faire('v' + s.cle, { type: 'vote', c: 0 });
        if (s.phase === 'depart') { decomptes.add(s.defi.fam); assert.deepEqual(s.defi.public, {}, 'le contenu du défi fuite pendant le décompte'); assert.equal(s.defi.prive, null); }
        if (s.phase === 'retour') { retours++; assert.ok(s.resultat && s.joueurs.some((j) => s.resultat.lignes[j.id] && s.resultat.lignes[j.id].total)); }
        if (s.phase === 'regle') faire('p' + s.cle, { type: 'pret' });
      }
    } } catch (e) { if (e.name !== 'AbortError') { journal += 'TÉLÉPHONE ' + e.stack; } }
  })();
  t.jusqua = async (f, quoi) => { for (let i = 0; i < 1500; i++) { if (t.etat && f(t.etat)) return t.etat; await new Promise((o) => setTimeout(o, 40)); } assert.fail('attente trop longue : ' + quoi + '\n' + journal.slice(-1500)); };
  return t;
}

test('des parties complètes, avec humains, joueurs IA, double et mutations', { timeout: 400000 }, async () => {
  const a = await telephone('Sam', { majeur: true, boit: true, limite: 2 }), b = await telephone('<b>Léa</b>', { majeur: true, limite: 1 }), c = await telephone('Zoé');
  await poster('/api/action', { type: 'creer', jeu: 'bete' }, a.jeton);
  const { salons } = await b.jusqua((e) => e.salons.length === 1, 'salon visible');
  await poster('/api/action', { type: 'rejoindre', salon: salons[0].id }, b.jeton);
  await poster('/api/action', { type: 'rejoindre', salon: salons[0].id }, c.jeton);
  await poster('/api/action', { type: 'regler', duree: 'court', alcool: true, ambiance: 1 }, a.jeton);
  await poster('/api/action', { type: 'demarrer' }, b.jeton, 403);
  await poster('/api/action', { type: 'bot' }, a.jeton);
  await poster('/api/action', { type: 'demarrer' }, a.jeton);
  let e = await a.jusqua((x) => x.salon.phase === 'fin', 'fin de partie');
  assert.equal(e.salon.classement.length, 4);
  assert.ok(e.salon.joueurs.every((j) => j.gorgees <= 10 && (j.nom === 'Sam' || j.gorgees === 0)), 'seul un adulte volontaire boit, dix gorgées au plus');
  e = await a.jusqua((x) => /vrai robot/.test(JSON.stringify(x.salon.classement)), 'bilan écrit par l’IA');
  assert.ok(e.salon.classement.some((c) => c.lecon === c.nom + ', tu es un vrai robot.' && !/^J\d/.test(c.nom)), 'les alias redeviennent des prénoms');
  const p = await (await fetch(base + '/api/joueurs/' + a.moi.id)).json();
  assert.equal(p.parties, 1); assert.equal(p.historique.length, 1); assert.equal(p.journal.length, 1);

  // D'autres parties d'affilée, plus longues, pour croiser toutes les familles de défis.
  const suites = [['masques', 'long'], ['blitz', 'long'], ...Array(24).fill(['bete', 'long'])];
  for (const [i, [jeu, duree]] of suites.entries()) {
    if (i > 2 && vus.size === Object.keys(REP).length && formats.size >= 5 && caprices.size >= 4 && griffes.length) break; // tout a été vu
    await poster('/api/action', { type: 'rejouer' }, a.jeton);
    await poster('/api/action', { type: 'regler', jeu, duree, manches: 1 + (i % 3), rythme: ['vif', 'normal', 'pose'][i % 3], corse: i % 2 === 0, timbre: i % 10, debit: 0.85 }, a.jeton);
    await poster('/api/action', { type: 'demarrer' }, a.jeton);
    await a.jusqua((x) => x.salon.phase !== 'fin' && x.salon.manche > 0, 'relance'); const f = await a.jusqua((x) => x.salon.phase === 'fin', jeu); assert.ok(f.salon.joueurs.every((j) => j.gorgees <= f.salon.plafond && (j.nom === 'Sam' || j.gorgees === 0)), 'plafond dépassé');
  }
  assert.deepEqual([...vus].sort(), Object.keys(REP).sort(), 'toutes les familles ont été jouées');
  for (const f of ['tous', 'collectif', 'equipes', 'duel', 'solo']) assert.ok(formats.has(f), 'format jamais vu : ' + f);
  assert.ok(caprices.size >= 4, 'événements vus : ' + [...caprices]);
  assert.deepEqual([...decomptes].sort(), Object.keys(DEFIS).filter((f) => DEFIS[f].synchro).sort(), 'un 3, 2, 1 avant chaque mini-jeu de vitesse, et seulement ceux-là');
  assert.ok(retours > 10, 'retours au plateau');
  assert.ok(griffes.length > 0, 'la Bête n’a attrapé personne');
  assert.ok(/Culture : 1 nouvelles questions gardées/.test(journal), 'la question de Claude est relue puis gardée');
  assert.ok(consignes.length > 4 && !consignes.some((c) => /\bSam\b|Léa/.test(c)), 'aucun prénom n’est envoyé à l’IA');

  console.log('manches :', (await (await fetch(base + '/api/accueil')).json()).historique.map((h) => h.jeu + ' ' + h.manches + ' ' + h.joueurs.map((j) => j.position)).join(' | '));

  // Départ en pleine partie, puis double de l'absente.
  for (const x of [b, c]) { await poster('/api/action', { type: 'quitter' }, x.jeton); x.fermer(); }
  await poster('/api/action', { type: 'rejouer' }, a.jeton);
  await poster('/api/action', { type: 'bot', fantome: b.moi.id }, a.jeton);
  await poster('/api/action', { type: 'regler', jeu: 'bete', duree: 'court' }, a.jeton);
  await poster('/api/action', { type: 'demarrer' }, a.jeton);
  await a.jusqua((x) => x.salon.phase === 'fin' && x.salon.joueurs.some((j) => j.nom.startsWith('Double de')), 'partie avec double');
  await poster('/api/action', { type: 'quitter' }, a.jeton);
  await a.jusqua((x) => !x.salons.length, 'salon fermé'); a.fermer();
  assert.ok(!/Erreur dans la partie|TÉLÉPHONE|TypeError|ReferenceError/.test(journal), journal);
});

test('accès, codes et limites', async () => {
  const j = await poster('/api/joueurs', { pseudo: 'Mineur', emoji: '🐸', couleur: '#ffffff', pin: '1234', boit: true, limite: 2 });
  assert.equal(j.moi.boit, false); assert.equal(j.moi.limite, 1);
  await poster('/api/joueurs', { pseudo: 'mineur' }, null, 400);
  await poster('/api/connexion', { id: j.moi.id, pin: '0000' }, null, 403);
  await poster('/api/connexion', { id: j.moi.id, pin: '1234' });
  await poster('/api/action', { type: 'creer', jeu: 'bete' }, 'faux', 401);
  await poster('/api/action', { type: 'creer', jeu: 'bete' }, j.jeton);
  await poster('/api/action', { type: 'regler', ambiance: 2 }, j.jeton, 400);
  assert.equal((await fetch(base + '/..%2fserver.js')).status, 404);
  assert.equal((await fetch(base + '/api/inconnu')).status, 404);
});

test('la Bête apprend les habitudes et refuse les règles invalides', () => {
  const p = profilVierge(); for (let i = 0; i < 30; i++) noterChoix(p, [0, 1, 2][i % 3]);
  let ok = 0; for (let i = 30; i < 60; i++) { if (predire(p).choix === i % 3) ok++; noterChoix(p, i % 3); }
  assert.ok(ok >= 27, `prédictions justes : ${ok}/30`);
  assert.equal(validerRegle({ nom: 'x', quand: 'exploser', filtre: 'toujours', cible: 'lui', effet: 'avance', valeur: 1 }), null);
  const r = validerRegle({ nom: 'Vol', quand: 'gagne', filtre: 'toujours', cible: 'lui', effet: 'vole', valeur: 50 });
  assert.equal(r.valeur, 3); assert.equal(r.texte, texteRegle(r));
});

test('les cases gagnées suivent toujours le classement du mini-jeu', () => {
  const pf = { bete: beteVierge(), diffuser() {}, evenement() {}, fermerSalon() {}, ia: { preparer() {}, inventer() {}, bilan() {} }, db: { memoriser() {}, reglage() {}, enregistrerPartie: () => 1 } };
  const DEPART = { reflexe: [250, 600], secousses: [20, 50], cible: [40, 160], yeux: [20, 70], sommeil: [40, 100], ordres: [10, 60], clic: [30, 90], equilibre: [20, 85], chrono: [200, 1500], memoire: [3, 9], voix: [20, 80], boussole: [12, 80], cadenas: [6, 24] };
  for (const fam in DEFIS) for (let k = 0; DEFIS[fam].perf && k < 120; k++) {
    const D = DEFIS[fam], s = new Salon('x', pf, { id: 1, pseudo: 'A', emoji: 'a', couleur: '#fff', memoire: profilVierge(), limite: 0 }), n = 2 + (k % 4), total = 1 + (k % 3), format = ['tous', 'duel'][n > 2 ? H(2) : 0];
    s.joueurs = []; for (let i = 0; i < n; i++) s.ajouterBot(null);
    for (const j of s.joueurs) { for (const f in DEFIS) j.profil.familles[f] = { v: Math.random(), n: 5 }; for (const c in DEPART) j.profil.records[c] = { v: DEPART[c][0] + Math.random() * (DEPART[c][1] - DEPART[c][0]), n: 5 }; j.pos = 100; }
    Object.assign(s, { minuter() {}, nbCases: 1000, plateau: [], manche: 1, actif: s.joueurs[0].id });
    const P = s.joueurs.slice(0, format === 'duel' ? 2 : n).map((j) => j.id), pts = {};
    s.defi = { fam, format, participants: P, total, cumul: {}, paris: {}, plaisir: {}, cotes: Object.fromEntries(P.map((i) => [i, 3])) };
    for (let m = 1; m <= total; m++) {
      s.defi.manche = m; const d = s.defi.d = D.creer(s.arene(), s.joueurs[0]), reps = s.defi.reps = {};
      for (const j of s.joueursDuDefi()) reps[j.id] = { ...D.lire(D.bot(j, d, s.arene()), d, j.id, s.arene()), t: 1000 + Math.random() * 9000 };
      const note = Object.fromEntries(P.map((i) => [i, D.perf(reps[i], d, i)]));
      for (const i of P) pts[i] = (pts[i] || 0) + (note[i] > 0 ? P.filter((x) => note[x] <= note[i] + 1e-9).length : 0) * 1000 + note[i];
      s.phase = 'defi'; s.juger();
    }
    const L = s.resultat.lignes, points = (i) => Math.floor(pts[i] / 1000);
    for (const a of P) for (const b of P) if (points(a) > points(b)) assert.ok(L[a].gain >= L[b].gain && (L[a].place || 99) < (L[b].place || 99), `${fam} ${format} : ${JSON.stringify([L[a], L[b]])}`);
    const max = Math.max(...P.map((i) => L[i].gain)); for (const i of P) if (L[i].place === 1) assert.equal(L[i].gain, max, fam);
  }
});

test('la ligne d’arrivée revient au mieux classé, pas au premier inscrit', () => {
  const pf = { bete: beteVierge(), diffuser() {}, evenement() {}, fermerSalon() {}, ia: { bilan() {} }, db: { memoriser() {}, reglage() {}, enregistrerPartie: () => 1 } };
  const s = new Salon('x', pf, { id: 1, pseudo: 'A', emoji: 'a', couleur: '#fff', memoire: profilVierge(), limite: 0 }); s.ajouterBot(null); s.ajouterBot(null);
  Object.assign(s, { minuter() {}, nbCases: 24, plateau: [], manche: 1, debut: 0 }); const [a, b, c] = s.joueurs; for (const j of s.joueurs) j.pos = 23;
  s.defi = { fam: 'culture', format: 'tous', participants: [a.id, b.id, c.id], total: 1, manche: 1, cumul: {}, paris: {}, cotes: {}, d: DEFIS.culture.creer(s, a) };
  const bonne = s.defi.d.secret.bonne; s.defi.reps = { [a.id]: { c: bonne, t: 9000 }, [b.id]: { c: bonne, t: 1000 }, [c.id]: { c: (bonne + 1) % 4, t: 500 } };
  s.phase = 'defi'; s.juger(); s.finir();
  assert.deepEqual(s.classement.map((x) => x.id), [b.id, a.id, c.id]);
});
