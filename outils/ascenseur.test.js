// L'ascenseur : les étages, l'équilibre entre attendre et fermer, puis des parties entières par le réseau.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import '../public/ascenseur-monde.js';
import { descente, mesurer } from './ascenseur-mesures.js';
const A = globalThis.AscenseurMonde;

test('étages : un monstre partout, visible à temps, et les mêmes étages pour tous', () => {
  for (let g = 0; g < 400; g++) for (let e = 10; e > 0; e--) {
    const r = { graine: g * 7919, marge: g % 2 ? 0.8 : 1.35 }, E = A.creerEtage(r, 1 + g % 5, e); assert.deepEqual(E, A.creerEtage(r, 1 + g % 5, e));
    const m = E.gens.find((x) => x.monstre), avant = E.gens.filter((x) => !x.monstre && x.t < E.fin); assert.equal(m.t, E.fin);
    // Équité : entre le moment où le monstre apparaît et le dernier moment pour fermer, au moins 1,8 seconde.
    // Un faux humain laisse au moins 0,55 seconde après sa transformation, et son ombre le trahit bien avant.
    if (m.faux) { assert.ok(e <= 8); assert.ok(A.HUMAINS[m.faux] && m.mue - A.PASSE >= 550, `mue ${m.mue}`); assert.ok(m.mue < 1450); }
    assert.ok(E.fin - A.PASSE - Math.max(0, m.t - m.d) > 1800, `étage ${e} : ${E.fin - A.PASSE - Math.max(0, m.t - m.d)}`);
    // Le retardataire est toujours prenable : il reste une fenêtre d'au moins 0,3 seconde.
    if (avant.length) assert.ok(E.fin - avant[avant.length - 1].t >= 300);
    assert.ok(E.fin < 14000); if (e === 10) assert.ok(avant.length >= 2, 'le premier étage n’est jamais un piège');
  }
});

test('moins de hasard : chaque descente contient autant d’humains et de faux humains', () => {
  const total = A.PAQUET.reduce((a, b) => a + b, 0), ordres = new Set();
  for (let g = 0; g < 300; g++) { let n = 0, faux = 0, o = ''; for (let e = 10; e > 0; e--) { const E = A.creerEtage({ graine: g * 104729, marge: 1 }, 1 + g % 4, e), k = E.gens.filter((x) => !x.monstre && x.t < E.fin).length; n += k; o += k; faux += +!!E.gens.find((x) => x.monstre).faux; } assert.equal(n, total); assert.equal(faux, A.MUES); ordres.add(o); }
  assert.ok(ordres.size > 250, 'l’ordre, lui, change à chaque fois');
});

test('règles : l’humain entre, le monstre finit la partie, à la milliseconde près', () => {
  const E = { fin: 5000, gens: [{ type: 'cadre', t: 3000, d: 4000 }, { type: 'mamie', t: 4500, d: 7000 }, { type: 'cou', monstre: true, t: 5000, d: 4000 }, { type: 'enfant', t: 5600, d: 3000 }] };
  assert.equal(A.bilan(E, 0).bord, 0); assert.equal(A.bilan(E, 2700).bord, 1); assert.equal(A.bilan(E, 4199).bord, 1); assert.equal(A.bilan(E, 4200).bord, 2);
  assert.equal(A.bilan(E, 4699).mort, false); assert.equal(A.bilan(E, 4700).mort, true); assert.equal(A.bilan(E, 4700).monstre, 'cou'); assert.equal(A.bilan(E, 4699).marge, 1);
});

test('équilibre : le risque d’attendre compense son gain, et réfléchir paie', () => {
  const parMinute = (s, marge = 1, sigma = 170) => { const m = mesurer(s, { marge, sigma }, 6000); return m.moyenne / m.temps * 60; };
  const l = { presse: parMinute('presse'), prudent: parMinute('prudent'), gourmand: parMinute('gourmand'), malin: parMinute('malin') }; console.log('humains sauvés par minute', l);
  assert.ok(l.presse < l.prudent * 0.7, 'fermer au premier venu ne paie pas');
  assert.ok(Math.abs(l.gourmand / l.prudent - 1) < 0.15, 'toujours prendre le retardataire ne vaut ni beaucoup plus ni beaucoup moins que jamais');
  assert.ok(l.malin > l.prudent && l.malin > l.gourmand, 'le bon choix dépend de ce qu’on a dans la cabine');
  const o = { sigma: 170, marge: 0.8 }, aveugle = mesurer('prudent', { ...o, oeil: 0 }, 6000).reussite, attentif = mesurer('prudent', { ...o, oeil: 1 }, 6000).reussite; console.log('descentes finies sans et avec l’œil sur les ombres', aveugle, attentif); assert.ok(attentif > aveugle + 0.03, 'repérer les ombres protège vraiment');
  assert.ok(parMinute('gourmand', 0.8) < l.gourmand && parMinute('gourmand', 1.35) > l.gourmand, 'le niveau se sent'); assert.ok(descente('prudent').temps > 40);
});

// ---------- réseau ----------
const PORT = 25770 + Math.floor(Math.random() * 200) * 10, base = `http://127.0.0.1:${PORT}`; let serveur, journal = '';
test.before(async () => {
  serveur = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'server.js'], { cwd: new URL('..', import.meta.url), env: { ...process.env, PARTY_DONNEES: join(mkdtempSync(join(tmpdir(), 'laip-as-')), 'd'), PARTY_PORT: PORT, PARTY_TEMPO: '0.05', PARTY_CLAUDE: '/bin/false' } });
  serveur.stdout.on('data', (d) => (journal += d)); serveur.stderr.on('data', (d) => (journal += d));
  for (let i = 0; i < 80; i++) { try { await fetch(base); break; } catch { await new Promise((o) => setTimeout(o, 100)); } }
});
test.after(() => serveur.kill());
async function poster(chemin, corps, jeton, code = 200) {
  const r = await fetch(base + chemin, { method: 'POST', headers: { 'content-type': 'application/json', 'x-jeton': jeton || '' }, body: JSON.stringify(corps) }), j = await r.json();
  assert.equal(r.status, code, JSON.stringify(corps) + ' → ' + JSON.stringify(j)); return j;
}
// Un téléphone simulé. mode : 'bon' ferme au bon moment, 'nul' laisse toujours entrer le monstre, 'muet' ne joue pas.
async function telephone(pseudo, mode, options = {}) {
  const { jeton, moi } = await poster('/api/joueurs', { pseudo, emoji: '🦊', couleur: '#ff6a4d', ...options }), t = { jeton, moi, etat: null, erreur: null, phases: new Set() }, coupe = new AbortController(); let fait = '';
  t.agir = (a, code) => poster('/api/action', a, jeton, code); t.fermer = () => coupe.abort();
  const r = await fetch(base + '/api/flux?t=' + jeton, { signal: coupe.signal });
  const jouer = (s) => {
    const e = s.joueurs.find((j) => j.id === moi.id)?.asc; if (s.phase !== 'jeu' || s.pause || !e || mode === 'muet') return; const k = [s.cle, e.a, e.etage, e.etat].join(); if (k === fait) return; fait = k;
    if (e.etat !== 'porte') return void (mode === 'bon' || e.a < 3 ? t.agir({ type: 'jeu', v: { go: e.a + 1 } }).catch((x) => (t.erreur = x)) : 0);
    const E = A.creerEtage(s.tirage, e.a, e.etage), v = mode === 'nul' && e.etage < 9 ? { x: e.etage, a: e.a } : { f: e.etage, a: e.a, t: E.fin - A.PASSE - 40 };
    setTimeout(() => { const b = [t.agir({ type: 'jeu', v }), t.agir({ type: 'jeu', v })]; Promise.all(b).catch((x) => (t.erreur = x)); }, Math.max(0, -e.depuis + E.fin) * 0.05); // envoyé deux fois : ne compte qu'une fois
  };
  (async () => { let s = ''; const dec = new TextDecoder(); try { for await (const c of r.body) { s += dec.decode(c, { stream: true }); let i; while ((i = s.indexOf('\n\n')) >= 0) { const l = s.slice(0, i); s = s.slice(i + 2); if (!l.startsWith('data: ')) continue; const m = JSON.parse(l.slice(6)); if (m.type === 'etat') { t.etat = m; if (m.salon) { t.phases.add(m.salon.phase); jouer(m.salon); } } } } } catch (e) { if (e.name !== 'AbortError') t.erreur = e; } })();
  t.jusqua = async (f, quoi) => { for (let i = 0; i < 1500; i++) { if (t.etat && f(t.etat)) return t.etat; await new Promise((o) => setTimeout(o, 20)); } assert.fail('attente trop longue : ' + quoi + ' ' + JSON.stringify(t.etat.salon).slice(0, 600) + journal.slice(-800)); };
  t.asc = () => t.etat.salon.joueurs.find((j) => j.id === moi.id).asc; return t;
}

test('seul : sans sonnerie, mort, reprise au 10e, record gardé', { timeout: 60000 }, async () => {
  const a = await telephone('Solo', 'muet'); await a.agir({ type: 'creer', jeu: 'ascenseur' }); await a.agir({ type: 'demarrer' }); await a.jusqua((e) => e.salon.phase === 'annonce', 'annonce'); await a.agir({ type: 'pret' });
  let s = (await a.jusqua((e) => e.salon.phase === 'jeu', 'jeu')).salon; assert.equal(s.reste, null, 'pas de sonnerie en solo'); assert.equal(a.asc().etage, 10);
  await a.agir({ type: 'jeu', v: { f: 10, a: 1, t: 9e5 } }, 400); assert.equal(a.asc().etage, 10, 'on ne va pas plus vite que le temps');
  const fermer = async (essai, etage) => { const E = A.creerEtage(s.tirage, essai, etage), t = E.fin - A.PASSE - 30; await new Promise((o) => setTimeout(o, (t + 2400) * 0.05)); await a.agir({ type: 'jeu', v: { f: etage, a: essai, t } }); return A.bilan(E, t).bord; };
  let bord = await fermer(1, 10); await a.jusqua(() => a.asc().etage === 9, 'étage 9'); assert.equal(a.asc().bord, bord);
  await a.agir({ type: 'jeu', v: { f: 10, a: 1, t: 10 } }); assert.equal(a.asc().etage, 9, 'un vieux message ne fait rien');
  await a.agir({ type: 'jeu', v: { x: 9, a: 1 } }); await a.jusqua(() => a.asc().etat === 'mort', 'mort'); assert.equal(a.asc().bord, 0); assert.equal(a.asc().dernier.perdus, bord); assert.equal(a.asc().sauves, 0);
  await a.agir({ type: 'jeu', v: { go: 2 } }); await a.jusqua(() => a.asc().a === 2 && a.asc().etage === 10, 'reprise');
  await a.agir({ type: 'pause' }); await a.jusqua((e) => e.salon.pause, 'pause'); await a.agir({ type: 'jeu', v: { x: 10, a: 2 } }, 400); await a.agir({ type: 'pause' }); await a.jusqua((e) => !e.salon.pause, 'reprise'); assert.equal(a.etat.salon.reste, null);
  bord = 0; for (let e = 10; e > 0; e--) bord += await fermer(2, e); await a.jusqua(() => a.asc().etat === 'rdc', 'rez-de-chaussée'); assert.equal(a.asc().sauves, bord); assert.ok(bord > 15);
  await a.agir({ type: 'terminer' }); s = (await a.jusqua((e) => e.salon.phase === 'fin', 'fin')).salon; assert.equal(s.classement[0].pos, bord); assert.equal(s.classement[0].record, bord); assert.equal(s.verres.length, 0, 'pas de pénalité seul');
  assert.equal(a.erreur, null); a.fermer();
});

test('à plusieurs : course, classement, dernier pénalisé, joueurs IA, arrivée en cours, autre jeu ensuite', { timeout: 120000 }, async () => {
  const adulte = { majeur: true, boit: true }, a = await telephone('Bon', 'bon', adulte), b = await telephone('Nul', 'nul', adulte), c = await telephone('Tard', 'bon');
  await a.agir({ type: 'creer', jeu: 'ascenseur' }); const id = (await a.jusqua((e) => e.salon, 'salon')).salon.id; await b.agir({ type: 'rejoindre', salon: id }); await a.agir({ type: 'bot' }); await a.agir({ type: 'bot' });
  await a.agir({ type: 'regler', duree: 'normal', alcool: true, niveau: 'feroce' }); await a.agir({ type: 'demarrer' }); await a.jusqua((e) => e.salon.phase === 'annonce', 'annonce'); await a.agir({ type: 'pret' }); await b.agir({ type: 'pret' });
  const s0 = (await a.jusqua((e) => e.salon.phase === 'jeu', 'jeu')).salon; assert.equal(s0.tirage.marge, 0.8); assert.ok(s0.reste > 0); await c.agir({ type: 'rejoindre', salon: id });
  const { salon: s } = await a.jusqua((e) => e.salon.phase === 'fin', 'fin'); const L = Object.fromEntries(s.classement.map((x) => [x.nom, x]));
  assert.equal(s.classement.length, 5); assert.equal(L.Nul.pos, 0); assert.ok(L.Bon.pos > 20, 'Bon : ' + L.Bon.pos); assert.ok(L.Tard.pos > 0);
  for (let i = 1; i < 5; i++) assert.ok(s.classement[i - 1].pos >= s.classement[i].pos && s.classement[i - 1].place <= s.classement[i].place, 'le classement suit les humains sauvés');
  assert.ok(s.verres.every((v) => v.id === b.moi.id)); assert.equal(s.verres.length, L.Nul.place === Math.max(...s.classement.map((x) => x.place)) ? 1 : 0); assert.ok(s.prix.length >= 2);
  const p = await (await fetch(base + '/api/joueurs/' + a.moi.id)).json(); assert.equal(p.parties, 1); assert.equal(p.historique[0].jeu, 'ascenseur');
  await a.agir({ type: 'rejouer' }); await a.agir({ type: 'regler', jeu: 'evasion' }); await a.agir({ type: 'regler', jeu: 'bete' }); await a.agir({ type: 'demarrer' }); await a.jusqua((e) => e.salon.phase === 'tour', 'la Bête');
  for (const x of [a, b, c]) { assert.equal(x.erreur, null); x.fermer(); } assert.ok(!/Erreur dans la partie|TypeError|ReferenceError/.test(journal), journal);
});
