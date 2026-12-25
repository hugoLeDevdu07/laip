// Les sections de jeux et les modes : tout jeu est rangé, Blitz et Masques vivent dans La Bête, et aucune étoile ne se perd.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { STYLES } from '../lib/atelier/agents.js';
import { ouvrir } from '../lib/db.js';
import { racine, sectionDe, SECTIONS } from '../lib/sections.js';

const pause = (ms) => new Promise((o) => setTimeout(o, ms)), ids = SECTIONS.map((s) => s.id);
async function serveur(t, dossier = mkdtempSync(join(tmpdir(), 'laip-sections-'))) {
  const PORT = 34010 + Math.floor(Math.random() * 200) * 10, base = `http://127.0.0.1:${PORT}`;
  const p = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'server.js'], { cwd: new URL('..', import.meta.url), stdio: 'ignore', env: { ...process.env, PARTY_DONNEES: dossier, PARTY_PORT: PORT, PARTY_CLAUDE: '/bin/false' } });
  t.after(() => p.kill());
  for (let i = 0; i < 80; i++) { try { await fetch(base); break; } catch { await pause(100); } }
  const poster = async (chemin, corps, jeton = '') => { const r = await fetch(base + chemin, { method: 'POST', headers: { 'content-type': 'application/json', 'x-jeton': jeton }, body: JSON.stringify(corps) }), x = await r.json(); assert.equal(r.status, 200, JSON.stringify([corps, x])); return x; };
  return { base, poster, accueil: async () => (await fetch(base + '/api/accueil')).json(), joueur: async (pseudo) => (await poster('/api/joueurs', { pseudo, emoji: '🦊', couleur: '#ff6a4d', majeur: true, boit: false, limite: 0 })).jeton };
}

test('une section se déduit toujours', () => {
  assert.equal(sectionDe({ section: 'bluff', style: 'arcade' }), 'bluff');
  assert.equal(sectionDe({ musique: 'horreur' }), 'frissons');
  assert.equal(sectionDe({ section: 'inconnue' }), 'autres'); assert.equal(sectionDe({}), 'autres');
  for (const s of Object.keys(STYLES)) assert.notEqual(sectionDe({ style: s }), 'autres', 'le style ' + s + ' de l’atelier n’a pas de section');
});

test('chaque jeu du hall est rangé, et les modes ne font qu’une entrée', async (t) => {
  const s = await serveur(t), a = await s.accueil(); assert.deepEqual(a.sections.map((x) => x.id), ids);
  for (const j of [...a.jeux, ...a.crees]) assert.ok(ids.includes(j.section) && j.section !== 'autres', j.nom + ' doit dire sa section (JEUX[jeu].section, voir lib/sections.js)');
  assert.deepEqual(a.jeux.filter((j) => j.mode).map((j) => [j.id, j.mode.de]), [['bete', 'bete'], ['blitz', 'bete'], ['masques', 'bete']]);
  const ana = await s.joueur('Ana'), r = await s.poster('/api/note', { jeu: 'blitz', etoiles: 4 }, ana);
  assert.deepEqual(r.miennes, { bete: 4 }); assert.deepEqual(r.notes, { bete: [4, 1] });
});

test('les étoiles déjà données à Blitz et à Masques rejoignent La Bête, une seule fois', async (t) => {
  const d = mkdtempSync(join(tmpdir(), 'laip-sections-')), JEUX = { bete: {}, blitz: { mode: { de: 'bete' } } }; assert.equal(racine(JEUX, 'blitz'), 'bete'); assert.equal(racine(JEUX, 'cree:x'), 'cree:x');
  const s = await serveur(t, d), ana = await s.joueur('Ana'), bob = await s.joueur('Bob'); // la base existe, avec ses joueurs
  const db = ouvrir(d), [x, y] = ['Ana', 'Bob'].map((n) => db.joueurs().find((j) => j.pseudo === n).id);
  db.noter(x, 'bete', 5); await pause(5); db.noter(x, 'masques', 2); db.noter(y, 'blitz', 3); db.reglage('modes-reunis', false); db.fermer();
  const s2 = await serveur(t, d); let r = await s2.poster('/api/note', { jeu: 'colosse', etoiles: 1 }, bob); assert.deepEqual(r.notes.bete, [2.5, 2]); assert.equal(r.miennes.bete, 3);
  r = await s2.poster('/api/note', { jeu: 'masques', etoiles: 0 }, ana); assert.deepEqual(r.notes.bete, [3, 1]);
  const s3 = await serveur(t, d); r = await s3.poster('/api/note', { jeu: 'colosse', etoiles: 0 }, bob); assert.deepEqual(r.notes.bete, [3, 1], 'une note retirée ne revient pas au redémarrage');
});

test('dans l’accueil : le plus joué à gauche de son thème, les modes comptés ensemble, et les tris pour tous ou pour soi', { skip: !process.env.LAIP_NAVIGATEUR && 'LAIP_NAVIGATEUR absent' }, async (t) => {
  const d = mkdtempSync(join(tmpdir(), 'laip-sections-')), s = await serveur(t, d), ana = await s.joueur('Ana'), bob = await s.joueur('Bob');
  const db = ouvrir(d), [x, y] = ['Ana', 'Bob'].map((n) => db.joueurs().find((j) => j.pseudo === n).id), jouer = (jeu, id, n) => { for (let i = 0; i < n; i++) db.enregistrerPartie({ jeu, debut: 1, manches: 1, regles: [], classement: [{ id, bot: false, nom: 'X', emoji: '🦊', place: 1, pos: 0 }] }); };
  jouer('blitz', x, 2); jouer('bete', x, 1); jouer('zombies', y, 5); jouer('ascenseur', x, 1); jouer('marathon', y, 1); db.fermer();
  const { chromium } = await import('playwright-core'), s2 = await serveur(t, d), nav = await chromium.launch({ executablePath: process.env.LAIP_NAVIGATEUR, args: ['--no-sandbox'] }); t.after(() => nav.close());
  await s2.poster('/api/note', { jeu: 'marathon', etoiles: 5 }, ana);
  const p = await (await nav.newContext({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true })).newPage(), casse = []; p.on('pageerror', (e) => casse.push(e.message)); await p.goto(s2.base + '/#t=' + ana); await p.waitForSelector('.ra-rayon');
  const noms = (ou, n) => p.$$eval(ou + ' .carte-jeu b', (l, n) => l.slice(0, n).map((b) => b.textContent), n);
  assert.deepEqual(await noms('[data-section=frissons]', 2), ['L’ascenseur', 'Évasion']); assert.deepEqual(await noms('[data-section=plateau]', 2), ['Marathon', 'La Bête']);
  assert.equal(await p.textContent('[data-section=plateau] .carte-jeu:has-text("La Bête") .parties-jouees'), '▶ 3 parties, dont 3 avec toi');
  await p.click('.tri-jeux button:has-text("Plus joués")'); assert.deepEqual(await noms('.ra', 2), ['Évasion', 'La Bête']);
  await p.click('.tri-qui button:has-text("Par moi")'); assert.deepEqual(await noms('.ra', 2), ['La Bête', 'L’ascenseur']);
  await p.click('.tri-jeux button:has-text("Avis")'); assert.equal(await p.textContent('.tri-qui [aria-pressed=true]'), 'Ma note'); assert.deepEqual(await noms('.ra', 1), ['Marathon']); assert.deepEqual(casse, []); assert.ok(bob);
});

test('les crédits : pas d’adresse personnelle, et pas de don sans lien', () => {
  const c = readFileSync(new URL('../public/credits.js', import.meta.url), 'utf8'); assert.doesNotMatch(c, /mailto:|[\w.]+@[\w.]+/); assert.match(c, /issues\/new/); assert.match(c, /DON \? lien/);
});

test('la visite : sections, puce, choix du mode', { skip: !process.env.LAIP_NAVIGATEUR && 'LAIP_NAVIGATEUR absent' }, async (t) => {
  const { chromium } = await import('playwright-core'), s = await serveur(t), a = await s.joueur('Ana'), nav = await chromium.launch({ executablePath: process.env.LAIP_NAVIGATEUR, args: ['--no-sandbox'] }); t.after(() => nav.close());
  const p = await (await nav.newContext({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true })).newPage(), casse = []; p.on('pageerror', (e) => casse.push(e.message));
  await p.goto(s.base + '/#t=' + a); await p.waitForSelector('.ra-rayon');
  const noms = await p.$$eval('.ra .carte-jeu b', (l) => l.map((b) => b.textContent)); assert.equal(noms.filter((n) => /Bête/.test(n)).length, 1); assert.equal(new Set(noms).size, noms.length); assert.ok(!noms.some((n) => /Blitz|Masques/.test(n)));
  await p.click('.ra-puces button:nth-child(2)'); assert.equal(await p.locator('.ra-rayon').count(), 0); assert.ok(await p.locator('.ra .carte-jeu').count() < noms.length);
  await p.click('.ra .carte-jeu:has-text("La Bête")'); await p.click('.ra-modes button:has-text("Blitz")'); await p.waitForSelector('h1:has-text("Blitz")');
  await p.click('text=Changer de jeu'); assert.equal(await p.textContent('.feuille .choisi b'), 'La Bête');
  await p.click('.feuille .choisi'); await pause(300); assert.match(await p.textContent('h1'), /Blitz/, 'retoucher La Bête garde le mode choisi');
  assert.deepEqual(casse, []);
});
