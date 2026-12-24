// Essaie l'application installée, comme un joueur : elle répond en local et par l'adresse du réseau, en http et https,
// un jeu créé tourne dans son bac isolé, puis le bouton « Arrêter LAIP » la coupe.
// Lancer l'application d'abord, puis : node outils/application/essai.js
import assert from 'node:assert/strict';
import https from 'node:https';

const L = 'http://localhost:7777', pause = (ms) => new Promise((o) => setTimeout(o, ms));
const json = async (chemin, corps, jeton = '') => {
  const r = await fetch(L + chemin, corps && { method: 'POST', headers: { 'content-type': 'application/json', 'x-jeton': jeton }, body: JSON.stringify(corps) }), x = await r.json();
  assert.ok(r.ok, `${chemin} : ${JSON.stringify(x)}`); return x;
};
async function attendre(quoi, f, s = 60) { for (let i = 0; i < s * 2; i++) { try { const x = await f(); if (x) return x; } catch { /* pas encore */ } await pause(500); } throw new Error('Trop long : ' + quoi); }

const accueil = await attendre('le démarrage', async () => { const x = await json('/api/accueil'); return x.urls.https && x; }); // le https arrive un peu après, le temps de faire le certificat
console.log('Lancé :', accueil.jeux.length, 'jeux,', accueil.urls);
assert.ok((await fetch(accueil.urls.http)).ok, 'par l’adresse du réseau');
assert.equal(await new Promise((oui, non) => https.get(accueil.urls.https, { rejectUnauthorized: false }, (r) => { r.resume(); oui(r.statusCode); }).on('error', non)), 200);
if (process.argv.includes('--un-seul')) assert.ok(!await fetch('http://localhost:7787').then(() => true, () => false), 'un second serveur tourne');

const { jeton } = await json('/api/joueurs', { pseudo: 'Essai' + Date.now() % 1e6, emoji: '🦊', majeur: false });
const flux = await fetch(`${L}/api/flux?t=${jeton}&version=essai`); let salon = null, trames = 0;
(async () => { let s = ''; for await (const m of flux.body.pipeThrough(new TextDecoderStream())) { const l = (s + m).split('\n\n'); s = l.pop(); for (const x of l) if (x.startsWith('data: ')) { const d = JSON.parse(x.slice(6)); if (d.type === 'etat') salon = d.salon; else if (d.type !== 'pouls') trames++; } } })().catch(() => {});
const cree = accueil.crees.find((x) => x.id === 'cree:sumo-neon'); assert.ok(cree, 'aucun jeu créé livré');
await json('/api/action', { type: 'creer', jeu: cree.id }, jeton); await json('/api/action', { type: 'bot' }, jeton); await json('/api/action', { type: 'demarrer' }, jeton);
await attendre('les règles', () => salon && salon.phase === 'regles', 20); await json('/api/action', { type: 'pret' }, jeton); // le temps de lecture peut dépasser une minute : on touche « Prêt », comme un joueur
await attendre('un jeu créé qui tourne', () => salon && salon.phase === 'cree' && trames > 20, 40);
console.log('Jeu créé :', cree.nom, 'tourne,', trames, 'images');

// Les dix voix, installées comme d'un clic dans les réglages : un vrai téléchargement, puis une vraie phrase.
await json('/api/voix/installer', {});
await attendre('les voix naturelles', async () => { const { pose } = (await json('/api/hote')).voix; assert.ok(!pose.erreur, pose.erreur); if (pose.etat === 'impossible') { console.error('Le moteur des voix ne démarre pas.'); process.exit(1); } return pose.etat === 'prete'; }, 300);
const son = await fetch(L + '/api/voix?v=2&d=1&g=0&t=' + encodeURIComponent('Bonsoir, la Bête a faim.')), wav = Buffer.from(await son.arrayBuffer()); assert.ok(son.ok && wav.length > 40000 && wav.toString('latin1', 0, 4) === 'RIFF', 'une phrase dite');
console.log('Voix naturelles installées, une phrase de', Math.round((wav.length - 44) / 2 / wav.readUInt32LE(24) * 10) / 10, 's');

await json('/api/arreter', {});
await attendre('l’arrêt', () => fetch(L).then(() => false, () => true), 15);
console.log('Arrêté par le bouton.');
process.exit(0);
