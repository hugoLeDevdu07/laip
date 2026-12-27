// Fausse Note : les airs et leurs fausses notes, les règles du bal, l'équilibre des rôles, puis des parties entières par le réseau, avec la chasse aux fuites.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Bal, CIBLE, dureeSaut, MIN_DUO, POINTS, pointsFlair, pointsTrompe, REGLES, regler } from '../lib/faussenote-bal.js';
import { SPECIALES } from '../lib/faussenote.js';
import { bal, mesurer } from './faussenote-mesures.js';

const F = globalThis.FausseNote, AIRS = Object.keys(F.AIRS), proche = (a, b, e = 1e-6) => Math.abs(a - b) < e;

test('les airs : des mesures justes, un accord par mesure, des hauteurs qu’un petit haut-parleur sait jouer', () => {
  assert.ok(AIRS.length >= 12); assert.equal(F.INSTRUMENTS.length, 12, 'un timbre par joueur');
  for (const a of AIRS) {
    const A = F.AIRS[a], M = A.notes.split('|').map(F.lireMesure); M.forEach((m, i) => assert.ok(proche(m.reduce((s, n) => s + n.l, 0), A.temps), `${a}, mesure ${i + 1}`));
    const C = A.accords.split(' '); assert.equal(C.length, M.length, a); for (const c of C) for (const x of c.split('-')) assert.ok(F.ACCORDS[x], `${a} : accord ${x}`);
    if (A.levee) assert.ok(F.lireMesure(A.levee).reduce((s, n) => s + n.l, 0) <= A.temps);
    for (const n of M.flat()) if (n.s !== null) { const f = F.hz(A.ton + n.s); assert.ok(f > 230 && f < 900, `${a} : ${f} Hz`); assert.ok((A.mineur ? F.MINEUR : F.MAJEUR).includes(((n.s % 12) + 12) % 12), `${a} : ${n.s} hors de la gamme`); }
  }
});

test('les fausses notes : hors de la gamme, dans chaque mesure, jamais toute la mesure, et pareilles sur tous les écrans', () => {
  const part = (f) => { let faux = 0, total = 0; for (const a of AIRS) for (let g = 1; g < 20; g++) F.fausses(a, f, g).forEach((e, m) => { faux += Object.keys(e).length; total += F.mesures(a)[m].length; }); return faux / total; };
  for (const a of AIRS) for (const force of [0, 0.5, 1]) for (let g = 1; g < 30; g++) {
    const gamme = F.AIRS[a].mineur ? F.MINEUR : F.MAJEUR, X = F.fausses(a, force, g); assert.deepEqual(X, F.fausses(a, force, g));
    X.forEach((e, m) => { const l = F.mesures(a)[m], k = Object.keys(e); assert.ok(!l.length || k.length >= 1, a); assert.ok(l.length < 3 || k.length < l.length, a); for (const i of k) { assert.equal(Math.abs(e[i]), 1); assert.ok(!gamme.includes(((l[i].s + e[i]) % 12 + 12) % 12), `${a} : une fausse note dans la gamme`); } });
  }
  assert.ok(part(0) < part(0.5) && part(0.5) < part(1)); assert.ok(part(1) > 0.45 && part(0) < 0.4, `${part(0)} à ${part(1)}`);
});

test('le programme : chacun chante seul, assez longtemps pour s’y entendre, et la musique ne s’arrête jamais entre deux', () => {
  for (const a of AIRS) for (const n of [3, 7, 12]) for (const sp of [null, 'emballement', 'canon']) {
    const p = F.programme(a, n, { sp }), l = F.partition(p, F.fausses(a, 0, 5)); assert.equal(p.tour.length, n); assert.ok(p.t.fin < 112 && p.t.fin > 44, `${a} à ${n} : ${p.t.fin}`); assert.ok(p.t.debut > 0.9 && p.t.ref - p.t.debut > 3.5);
    for (let i = 1; i < l.length; i++) assert.ok(l[i].t >= l[i - 1].t); for (const [de, x] of p.t.solos) { const s = l.filter((y) => y.t >= de - 1e-6 && y.t < x - 1e-6); assert.ok(x - de > 1, `${a} : solo de ${x - de}`); assert.ok(s.length >= 1 && s.some((y) => y.f), `${a} : un solo sans fausse note possible`); }
    let t = 0; for (let m = -1; m <= p.mesures; m += 0.25) { const h = p.heure(m); assert.ok(h > t || m === -1); t = h; }
  }
  const q = F.programme('joie', 3, { genre: 'accord' }); assert.equal(q.t.ref, q.t.debut); assert.equal(F.quiJoue(q, q.tour[1][0]), 1); assert.equal(F.quiJoue(F.programme('joie', 3), 0), 'tous');
  // Un canon : la moitié part deux mesures plus tard, mais la référence et les solos restent ensemble.
  const c = F.programme('jacques', 4, { sp: 'canon' }), A = F.partition(c), B = F.partition(c, null, 1), dans = (l, [x, y]) => l.filter((n) => n.t >= x - 1e-6 && n.t < y - 1e-6).map((n) => n.s).join();
  assert.equal(dans(A, [0, c.t.ref]), dans(B, [0, c.t.ref])); assert.notEqual(dans(A, [c.t.ref, c.t.tour]), dans(B, [c.t.ref, c.t.tour])); assert.equal(dans(A, c.t.solos[1]), dans(B, c.t.solos[1]));
});

const joueurs = (n) => Array.from({ length: n }, (_, i) => ({ id: 'j' + i })), neuf = (n, o = {}) => new Bal({ joueurs: joueurs(n), coupables: ['j0'], air: 'joie', ...o });
test('la fausse note : elle part au moment dit, revient toujours, et personne ne joue faux pendant la référence', () => {
  for (let n = 3; n <= 12; n++) {
    const b = neuf(n), T = b.p.t; b.pas(T.ref - 0.1); assert.equal(b.toucher('j0', 'j1'), false, 'trop tôt'); assert.equal(b.faussea('j0', T.ref - 0.5), false); assert.equal(b.faussea('j0', T.ref + 0.1), true);
    b.pas(T.ref + 2); assert.equal(b.toucher('j0', 'j0'), false, 'pas à soi-même'); assert.equal(b.toucher('j0', 'j1'), true); assert.equal(b.toucher('j0', 'j2'), false, 'le téléphone se remonte'); const de = T.ref + 2 + REGLES.retard, a = de + dureeSaut(n);
    for (const [t, chez] of [[de - 0.1, 'j0'], [de + 0.1, 'j1'], [a - 0.1, 'j1'], [a + 0.1, 'j0']]) for (const j of ['j0', 'j1', 'j2']) assert.equal(b.faussea(j, t), j === chez, `${n} joueurs, ${j} à ${t}`);
    assert.ok(dureeSaut(n) < REGLES.verrou, 'elle rentre avant de pouvoir repartir'); b.pas(T.ref + 2 + REGLES.verrou); assert.equal(b.toucher('j0', 'j2'), true);
    // Un innocent qui touche ne déplace rien.
    const avant = JSON.stringify(b.trajet()); b.toucher('j1', 'j2'); assert.equal(JSON.stringify(b.trajet()), avant); b.pas(T.fin); assert.ok(b.fini); assert.ok(proche(b.trajet().reduce((s, x) => s + x.a - x.de, 0), T.fin - T.ref, 0.5), 'toujours chez quelqu’un, et chez un seul');
  }
});
test('le ressort : la musique s’arrête sans nouveau choix, repart au suivant, et un solo sonne toujours', () => {
  const b = neuf(4), T = b.p.t; b.pas(T.ref + 1); b.toucher('j1', 'j2'); assert.equal(b.arrete('j1', T.ref + 1 + REGLES.ressort - 0.1), false); assert.equal(b.arrete('j1', T.ref + 1 + REGLES.ressort + 0.1), true);
  const [de, a] = b.solo('j2'); assert.equal(b.arrete('j2', (de + a) / 2), false); assert.equal(b.arrete('j2', de - 0.1), true); b.pas(T.fin - 1); b.toucher('j1', 'j0'); assert.equal(b.arrete('j1', T.fin - 0.5), false);
  // Ressort à plat, viser juste ne rapporte plus rien.
  const c = neuf(4); c.pas(c.p.t.ref + 1); c.toucher('j1', 'j0'); c.pas(c.p.t.fin); assert.ok(proche(c.visees('j1').j0, REGLES.ressort + 1 - REGLES.flairDes)); assert.ok(c.flair('j1') < 1 / 3);
});
test('les points : 3 pour une accusation juste, le flair selon le temps, et la fausse note selon ceux qu’elle trompe', () => {
  assert.deepEqual([0, 0.32, 0.34, 0.65, 0.67, 1].map(pointsFlair), [0, 0, 1, 1, 2, 2]); assert.deepEqual([0, 1, 2, 3, 4, 5].map((x) => pointsTrompe(x, 5)), [0, 1, 2, 3, 4, 5]); assert.equal(pointsTrompe(8, 8, 'duo'), POINTS.duo);
  const b = neuf(4); b.pas(b.p.t.fin); const r = b.points({ j0: 'j1', j1: 'j0', j2: 'j1', j3: null }); assert.equal(r.justes, 1); assert.equal(r.chasseurs, 3); assert.equal(r.lignes.j1.points, 3); assert.equal(r.lignes.j2.points, 0); assert.equal(r.lignes.j0.role, 'faux'); assert.equal(r.lignes.j0.points, Math.round(POINTS.trompe * 2 / 3));
  // Le somnambule cherche comme les autres : personne ne ment.
  const s = neuf(4, { sp: 'somnambule' }); for (let t = 0; !s.fini; t += 0.2) s.pas(t); assert.ok(s.sauts.length >= 3); const q = s.points({ j0: 'j0', j1: 'j0', j2: 'j1', j3: 'j0' }); assert.equal(q.chasseurs, 4); assert.equal(q.justes, 3); assert.equal(q.lignes.j0.points >= 3, true);
  assert.ok(regler(0.5, 0, 4) > 0.5 && regler(0.5, 4, 4) < 0.5 && regler(1, 0, 4) === 1 && regler(0, 4, 4) === 0); assert.equal(regler(0.5, 2, 4), 0.5); assert.equal(CIBLE, 0.5);
});

test('l’équilibre : la moitié de la table trouve, et les deux rôles rapportent autant, de 3 à 12 joueurs', () => {
  // À 300 bals, le hasard fait bouger l'écart de 0,3 point aux grandes tables : elles en demandent plus.
  for (const n of [3, 4, 5, 6, 8, 10, 12]) { const m = mesurer(n, {}, n > 6 ? 1200 : 600); assert.ok(m.trouvent > 0.37 && m.trouvent < 0.64, `${n} joueurs : ${m.trouvent}`); assert.ok(Math.abs(m.chasseur - m.faux) < 1.15, `${n} joueurs : ${m.chasseur} et ${m.faux}`); }
  for (const n of [MIN_DUO, 10]) { const m = mesurer(n, { sp: 'duo' }, 250); assert.ok(m.trouvent > 0.4 && m.trouvent < 0.7 && Math.abs(m.chasseur - m.faux) < 1.15, `duo à ${n} : ${JSON.stringify(m)}`); }
  // La difficulté change vraiment quelque chose, dans le bon sens.
  assert.ok(mesurer(6, { force: 1, finesse: 0.8 }, 250).trouvent > mesurer(6, { force: 0, finesse: 0.2 }, 250).trouvent + 0.1);
  for (const sp of Object.keys(SPECIALES)) { const r = bal(8, { sp }); assert.equal(Object.keys(r.lignes).length, 8); }
});

// ---------- réseau ----------
const PORT = 29800 + Math.floor(Math.random() * 200) * 10, base = `http://127.0.0.1:${PORT}`, attendre = (ms) => new Promise((o) => setTimeout(o, ms)); let serveur, journal = '';
test.before(async () => {
  serveur = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'server.js'], { cwd: new URL('..', import.meta.url), env: { ...process.env, PARTY_DONNEES: join(mkdtempSync(join(tmpdir(), 'laip-fn-')), 'd'), PARTY_PORT: PORT, PARTY_TEMPO: '0.04', PARTY_CLAUDE: '/bin/false' } });
  serveur.stdout.on('data', (d) => (journal += d)); serveur.stderr.on('data', (d) => (journal += d));
  for (let i = 0; i < 80; i++) { try { await fetch(base); break; } catch { await attendre(100); } }
});
test.after(() => serveur.kill());
async function poster(chemin, corps, jeton, code = 200) { const r = await fetch(base + chemin, { method: 'POST', headers: { 'content-type': 'application/json', 'x-jeton': jeton || '' }, body: JSON.stringify(corps) }), j = await r.json(); assert.equal(r.status, code, JSON.stringify(corps) + ' → ' + JSON.stringify(j)); return j; }
async function ecouter(url, recu) {
  const coupe = new AbortController(), r = await fetch(base + url, { signal: coupe.signal });
  (async () => { let s = ''; const dec = new TextDecoder(); try { for await (const c of r.body) { s += dec.decode(c, { stream: true }); let i; while ((i = s.indexOf('\n\n')) >= 0) { const l = s.slice(0, i); s = s.slice(i + 2); if (l.startsWith('data: ')) recu(JSON.parse(l.slice(6)), l); } } } catch (e) { if (e.name !== 'AbortError') throw e; } })();
  return () => coupe.abort();
}
// Un téléphone simulé : il touche quelqu'un dès qu'il peut, écoute un joueur IA de temps en temps, puis accuse.
async function telephone(pseudo, options = {}, joue = true) {
  const { jeton, moi } = await poster('/api/joueurs', { pseudo, emoji: '🦊', couleur: '#ff6a4d', ...options }), t = { nom: pseudo, jeton, moi, etat: null, erreur: null, messages: [], phases: new Set(), touches: 0 }; let fait = '';
  t.agir = (a, code) => poster('/api/action', a, jeton, code); t.jeu = (v, code) => t.agir({ type: 'jeu', v }, code); const rate = (e) => { if (!/pause/.test(e.message)) t.erreur = e; };
  const jouer = (s) => {
    const m = s.moi, k = s.phase + s.cle; if (!joue || s.pause || !m || k === fait) return; const autres = s.joueurs.filter((j) => j.joue && j.id !== moi.id);
    if (['regles', 'role', 'bilan'].includes(s.phase)) { fait = k; t.agir({ type: 'pret' }).catch(rate); }
    if (s.phase === 'mot' && m.joue) { fait = k; const l = autres; t.jeu({ accuse: l[Math.floor(Math.random() * l.length)].id, sur: true }).catch(rate); }
  };
  const pouce = setInterval(() => { const s = t.etat && t.etat.salon; if (!joue || !s || s.phase !== 'bal' || s.pause || !s.moi.joue) return; const l = s.joueurs.filter((j) => j.joue && j.id !== moi.id), c = l[Math.floor(Math.random() * l.length)]; if (!c) return; t.touches++; t.jeu(c.bot && Math.random() < 0.3 ? { ecoute: c.id } : { vise: c.id }).catch(rate); }, 90);
  const couper = await ecouter('/api/flux?t=' + jeton, (m, brut) => { if (m.type !== 'etat') return; t.etat = m; t.messages.push([m, brut]); if (m.salon) { t.phases.add(m.salon.phase); jouer(m.salon); } });
  t.fermer = () => { clearInterval(pouce); couper(); };
  t.jusqua = async (f, quoi) => { for (let i = 0; i < 6000; i++) { if (t.etat && f(t.etat)) return t.etat; await attendre(10); } assert.fail('attente trop longue : ' + quoi + ' ' + JSON.stringify(t.etat.salon).slice(0, 900) + journal.slice(-800)); }; return t;
}
const adulte = { majeur: true, boit: true, limite: 2 };
async function salon(t, reglages = {}, bots = 0) { await t[0].agir({ type: 'creer', jeu: 'faussenote' }); const id = (await t[0].jusqua((e) => e.salon, 'salon')).salon.id; for (const x of t.slice(1)) await x.agir({ type: 'rejoindre', salon: id }); for (let i = 0; i < bots; i++) await t[0].agir({ type: 'bot' }); await t[0].agir({ type: 'regler', ...reglages }); await t[0].jusqua((e) => e.salon.joueurs.length === t.length + bots, 'tous là'); return id; }
async function tele() { const t = { nom: 'La télé', messages: [] }; t.fermer = await ecouter('/api/flux?vue=tv', (m, brut) => { if (m.type === 'etat') t.messages.push([m, brut]); }); return t; }
// Rien ne doit dire à un autre écran qui a la fausse note avant l'aveu : ni le rôle, ni les moments faux, ni un humain dans les parties muettes.
function verifierSecrets(ecrans) {
  let vus = 0; const coupables = {}; for (const e of ecrans) for (const [m] of e.messages) if (m.salon && m.salon.coupables) coupables[m.salon.manche] = m.salon.coupables;
  for (const e of ecrans) for (const [m] of e.messages) {
    const s = m.salon; if (!s || !coupables[s.manche] || ['attente', 'verite', 'bilan', 'fin'].includes(s.phase)) continue; vus++;
    assert.equal(s.coupables, null); assert.equal(s.resultat, null); for (const j of s.joueurs) { assert.equal(j.role, null); assert.ok(!('faux' in j)); } for (const x of s.muets) assert.ok(s.joueurs.find((j) => j.id === x.id).bot || !s.joueurs.find((j) => j.id === x.id).connecte, 'un humain dans les parties muettes');
    if (!e.moi) { assert.equal(s.moi, null); continue; } if (!['role', 'bal', 'mot', 'proces'].includes(s.phase) || !s.moi || !s.moi.joue) continue; const c = coupables[s.manche].includes(e.moi.id);
    if (s.sp && s.sp.id === 'somnambule') assert.equal(s.moi.role, 'inconnu', 'le somnambule ne se sait pas'); else assert.equal(s.moi.role, c ? 'faux' : 'juste'); if (s.phase === 'bal' && !c && s.moi.faux.length === 0) assert.ok(true);
    if (e.moi.id !== s.hote) assert.deepEqual(s.muets, []);
  } assert.ok(vus > 20, 'rien à vérifier ?'); return Object.keys(coupables).length;
}

test('partie à 8, longue, avec une télé : secrets gardés, points justes, une pénalité au plus, historique', { timeout: 120000 }, async () => {
  const t = []; for (const n of ['Ana', 'Bob', 'Cléo', 'Dan']) t.push(await telephone(n, n === 'Dan' ? {} : adulte)); await salon(t, { alcool: true, corse: true, duree: 'long' }, 4); const tv = await tele(), a = t[0]; await a.agir({ type: 'demarrer' });
  const { salon: s } = await a.jusqua((e) => e.salon.phase === 'fin', 'fin'); assert.equal(s.manche, 8); assert.equal(verifierSecrets([...t, tv]), 8); for (const p of ['regles', 'accord', 'role', 'bal', 'mot', 'verite', 'bilan']) assert.ok(a.phases.has(p), p);
  const bilans = {}, total = {}, speciales = {}; for (const [m] of a.messages) if (m.salon && m.salon.phase === 'bilan') { bilans[m.salon.manche] = m.salon; speciales[m.salon.manche] = m.salon.sp && m.salon.sp.id; }
  assert.equal(speciales[1], null, 'la première manche est simple'); assert.equal(new Set(Object.values(speciales).filter(Boolean)).size, 5, 'toutes les spéciales passent avant de revenir');
  for (const b of Object.values(bilans)) {
    const L = b.resultat.lignes; assert.equal(Object.keys(L).length, 8); assert.ok(b.verres.length <= 2); for (const id in L) { total[id] = (total[id] || 0) + L[id].points; assert.ok(Number.isInteger(L[id].points) && L[id].points >= 0 && L[id].points <= 6); }
    const faux = Object.values(L).filter((l) => l.role === 'faux'); assert.equal(faux.length, b.sp && b.sp.id === 'duo' ? 2 : b.sp && b.sp.id === 'somnambule' ? 0 : 1); assert.ok(b.resultat.trajet.length); assert.ok(b.resultat.remarque);
  }
  for (const c of s.classement) assert.equal(c.pos, total[c.id], 'le total est la somme des manches'); for (let i = 1; i < 8; i++) assert.ok(s.classement[i - 1].pos >= s.classement[i].pos && s.classement[i - 1].place <= s.classement[i].place);
  const p = await (await fetch(base + '/api/joueurs/' + a.moi.id)).json(); assert.equal(p.parties, 1); assert.equal(p.historique[0].jeu, 'faussenote'); assert.ok(a.touches > 5);
  await a.agir({ type: 'rejouer' }); await a.jusqua((e) => e.salon.phase === 'attente', 'retour'); await a.agir({ type: 'regler', jeu: 'undercover' }); await a.agir({ type: 'regler', jeu: 'faussenote' }); await a.agir({ type: 'demarrer' }); await a.jusqua((e) => e.salon.phase === 'bal', 'revanche');
  for (const x of t) { assert.equal(x.erreur, null); x.fermer(); } tv.fermer(); assert.ok(!/Erreur dans la partie|TypeError|ReferenceError/.test(journal), journal);
});

test('de 1 humain et 2 joueurs IA à 12 humains : toutes les parties vont au bout', { timeout: 180000 }, async () => {
  await Promise.all([[1, 2], [3, 0], [2, 3], [7, 0], [6, 3], [12, 0]].map(async ([h, b], k) => {
    const t = []; for (let i = 0; i < h; i++) t.push(await telephone(`F${k}-${i}`, adulte)); await salon(t, { duree: 'court', faute: ['adapte', 'criante', 'franche', 'discrete'][k % 4], speciales: k !== 1 }, b); await t[0].agir({ type: 'demarrer' });
    const { salon: s } = await t[0].jusqua((e) => e.salon.phase === 'fin', 'fin ' + h + '+' + b); assert.equal(s.manche, 3); assert.equal(verifierSecrets(t), 3); assert.equal(s.classement.length, h + b);
    const inst = t[0].messages.map(([m]) => m.salon).find((x) => x && x.phase === 'bal').joueurs.map((j) => j.inst); assert.equal(new Set(inst).size, h + b, 'un instrument chacun'); for (const x of t) { assert.equal(x.erreur, null); x.fermer(); }
  })); assert.ok(!/Erreur dans la partie|TypeError|ReferenceError/.test(journal), journal);
});

test('la pause : l’air reprend où il en était, et personne ne touche rien pendant ce temps', { timeout: 60000 }, async () => {
  const t = [await telephone('Pia', adulte), await telephone('Pol', adulte)]; await salon(t, { duree: 'court' }, 2); await t[0].agir({ type: 'demarrer' }); await t[0].jusqua((e) => e.salon.phase === 'bal' && e.salon.morceau.t > 12, 'le bal');
  await t[1].agir({ type: 'pause', v: true }); const { salon: s } = await t[0].jusqua((e) => e.salon.pause, 'pause'), x = s.morceau.t; await attendre(1500); await t[0].agir({ type: 'regler', musique: true }); await attendre(80); assert.equal(t[0].etat.salon.phase, 'bal'); assert.equal(t[0].etat.salon.morceau.t, x, 'l’heure du bal ne bouge plus');
  await poster('/api/action', { type: 'jeu', v: { vise: t[1].moi.id } }, t[0].jeton, 400); await t[1].agir({ type: 'pause', v: false }); const { salon: r } = await t[0].jusqua((e) => !e.salon.pause && e.salon.phase === 'bal', 'reprise'); assert.ok(r.morceau.t >= x - 1.5 && r.morceau.t < x + 8, `${x} puis ${r.morceau.t}`);
  await t[0].jusqua((e) => e.salon.phase === 'mot', 'la suite'); for (const y of t) { assert.equal(y.erreur, null); y.fermer(); }
});

test('un départ : la manche recommence sans la fausse note, continue sans un innocent, et un téléphone perdu ne bloque rien', { timeout: 90000 }, async () => {
  for (let essai = 0; essai < 3; essai++) {
    const t = []; for (let i = 0; i < 5; i++) t.push(await telephone(`Q${essai}-${i}`, adulte)); await salon(t, { duree: 'court', speciales: false }); await t[0].agir({ type: 'demarrer' }); await t[0].jusqua((e) => e.salon.phase === 'bal' && e.salon.morceau.t > 14, 'le bal');
    const faux = t.find((x) => x.etat.salon.moi.role === 'faux'), part = essai === 0 ? (faux === t[0] ? t[0] : faux) : t.find((x) => x !== faux && x !== t[0]), reste = t.filter((x) => x !== part), cle = t[0].etat.salon.cle;
    if (essai === 2) part.fermer(); else await part.agir({ type: 'quitter' }); const { salon: s } = await reste[0].jusqua((e) => e.salon.cle !== cle, 'la suite'); assert.equal(s.manche, 1); assert.equal(s.phase, essai === 0 ? 'role' : 'mot');
    await reste[0].jusqua((e) => e.salon.phase === 'fin', 'fin'); for (const x of reste) { assert.equal(x.erreur, null); x.fermer(); } part.fermer();
  } assert.ok(!/Erreur dans la partie|TypeError|ReferenceError/.test(journal), journal);
});
