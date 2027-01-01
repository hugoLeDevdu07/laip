// L'accueil du téléphone : ce que le PC en dit, puis une visite dans un vrai navigateur, avec LAIP_NAVIGATEUR=<chemin>.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const pause = (ms) => new Promise((o) => setTimeout(o, ms));
async function serveur(t, plus = {}) {
  const PORT = 28010 + Math.floor(Math.random() * 200) * 10, base = `http://127.0.0.1:${PORT}`;
  const p = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'server.js'], { cwd: new URL('..', import.meta.url), stdio: 'ignore', env: { ...process.env, ...plus, PARTY_DONNEES: mkdtempSync(join(tmpdir(), 'laip-accueil-')), PARTY_PORT: PORT, PARTY_CLAUDE: '/bin/false' } });
  t.after(() => p.kill());
  for (let i = 0; i < 80; i++) { try { await fetch(base); break; } catch { await pause(100); } }
  const poster = async (chemin, corps, jeton = '') => { const r = await fetch(base + chemin, { method: 'POST', headers: { 'content-type': 'application/json', 'x-jeton': jeton }, body: JSON.stringify(corps) }), x = await r.json(); assert.equal(r.status, 200, JSON.stringify([corps, x])); return x; };
  return { base, poster, agir: (j, a) => poster('/api/action', a, j),
    joueur: async (pseudo) => (await poster('/api/joueurs', { pseudo, emoji: '🦊', couleur: '#ff6a4d', majeur: true, boit: false, limite: 0 })).jeton,
    etat: async (jeton) => { const r = await fetch(`${base}/api/flux?t=${jeton}`), dec = new TextDecoder(); let x = ''; for await (const c of r.body) { x += dec.decode(c, { stream: true }); const l = x.split('\n\n').find((y, i, l) => i < l.length - 1 && y.includes('"type":"etat"')); if (l) return JSON.parse(l.slice(6)); } } };
}

test('le PC dit quelles parties sont ouvertes, et à qui il reste une place', async (t) => {
  const s = await serveur(t), [a, b, c] = [await s.joueur('Ana'), await s.joueur('Bob'), await s.joueur('Cleo')];
  await s.agir(a, { type: 'creer', jeu: 'zombies' }); await pause(5); await s.agir(b, { type: 'creer', jeu: 'cree:sumo-neon' });
  let [x, y] = (await s.etat(c)).salons; assert.equal(x.ouverte, true); assert.equal(y.ouverte, true); assert.ok(y.creeA > x.creeA); assert.ok(y.icone);
  // Évasion se joue à 8 au plus
  for (let i = 0; i < 7; i++) await s.agir(await s.joueur('Invité ' + i), { type: 'rejoindre', salon: x.id });
  await s.agir(b, { type: 'bot' }); await s.agir(b, { type: 'demarrer' });
  [x, y] = (await s.etat(c)).salons; assert.equal(x.ouverte, false); assert.equal(y.ouverte, false); // pleine, et un jeu de l'atelier déjà commencé
  assert.deepEqual((await s.etat(c)).atelier.autres, []);
});

// Une partie de L'ascenseur oubliée une nuit, sans personne dessus, empêchait toute mise à jour.
test('une partie abandonnée par tous ses joueurs ne bloque plus un redémarrage, une partie jouée si', async (t) => {
  const s = await serveur(t, { LAIP_OUBLI: '1500' }), a = await s.joueur('Ana'), la = new AbortController(), demander = async () => (await fetch(s.base + '/api/redemarrer', { method: 'POST', headers: { 'content-type': 'application/json', 'x-jeton': a }, body: '{}' })).status;
  const lire = async (c) => { const r = await fetch(`${s.base}/api/flux?t=${a}`, { signal: c.signal }); (async () => { try { for await (const x of r.body) x.length; } catch { /* fermé */ } })(); };
  await lire(la); await s.agir(a, { type: 'creer', jeu: 'ascenseur' }); await s.agir(a, { type: 'demarrer' }); await pause(1800); assert.equal(await demander(), 400, 'quelqu’un joue');
  la.abort(); await pause(4500); assert.equal(await demander(), 400, 'parti à l’instant : il peut revenir');
  const re = new AbortController(); await lire(re); await pause(1700); assert.equal(await demander(), 400, 'revenu'); re.abort(); await pause(6200); assert.equal(await demander(), 200, 'oubliée');
});

const NAVIGATEUR = process.env.LAIP_NAVIGATEUR;
test('la visite : la barre du bas, une partie qui s’ouvre sous le pouce, et le retour à la même hauteur', { skip: !NAVIGATEUR && 'LAIP_NAVIGATEUR absent' }, async (t) => {
  const { chromium } = await import('playwright-core'), s = await serveur(t), a = await s.joueur('Ana'), b = await s.joueur('Bob');
  const nav = await chromium.launch({ executablePath: NAVIGATEUR, args: ['--no-sandbox'] }); t.after(() => nav.close());
  const p = await (await nav.newContext({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true })).newPage(), casse = []; p.on('pageerror', (e) => casse.push(e.message));
  await p.goto(s.base + '/#t=' + a); await p.waitForSelector('.ac-quai');
  await p.click('.ac-quai button:nth-of-type(2)'); await p.waitForFunction(() => Math.abs(document.querySelector('[data-coin=atelier]').getBoundingClientRect().top) < 40);
  await pause(1000); assert.equal(await p.evaluate(() => document.querySelector('.ac-quai [aria-current]').textContent), 'Atelier');
  const haut = await p.evaluate(() => scrollY); assert.ok(haut > 1000);
  await s.agir(b, { type: 'creer', jeu: 'bete' }); await p.waitForSelector('.ac-partie.neuve'); assert.ok(await p.evaluate(() => document.body.classList.contains('ac-avec-partie') && parseInt(getComputedStyle(document.querySelector('main')).paddingBottom) >= 188), 'la page laisse la place à la carte'); assert.equal(await p.evaluate(() => scrollY), haut, 'la page ne bouge pas');
  await p.click('.hall .creer-jeu'); await p.waitForSelector('main.atelier'); assert.ok(await p.isVisible('.ac-partie')); assert.ok(!await p.isVisible('.ac-quai'));
  await p.click('main .lien'); await p.waitForSelector('.hall'); await pause(200); assert.equal(await p.evaluate(() => scrollY), haut);
  const c = await s.joueur('Cleo'); await s.agir(c, { type: 'creer', jeu: 'colosse' }); await p.waitForFunction(() => document.querySelectorAll('.ac-partie').length === 2); await pause(400);
  assert.deepEqual(await p.evaluate(() => [document.querySelector('.ac-partie b').textContent, document.querySelector('.ac-parties').scrollLeft < 5]), ['Colosse', true], 'la plus récente se montre');
  await p.click('.ac-partie'); await p.waitForSelector('.attente-jeu'); await p.waitForFunction(() => !document.querySelector('.ac-vol, .ac-nuit')); assert.ok(!await p.isVisible('.ac-bas'));
  assert.equal(await p.evaluate(() => getComputedStyle(document.getElementById('app')).transform), 'none'); assert.deepEqual(casse, []);
});
