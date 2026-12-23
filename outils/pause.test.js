// Pause, reprise, changement de nom et réglage des cris, par le réseau, comme de vrais téléphones.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const PORT = 19770 + Math.floor(Math.random() * 200) * 10, base = `http://127.0.0.1:${PORT}`, dors = (ms) => new Promise((o) => setTimeout(o, ms));
let serveur;
async function poster(chemin, corps, jeton, code = 200) {
  const r = await fetch(base + chemin, { method: 'POST', headers: { 'content-type': 'application/json', 'x-jeton': jeton || '' }, body: JSON.stringify(corps) }), j = await r.json();
  assert.equal(r.status, code, chemin + ' ' + JSON.stringify(corps) + ' → ' + JSON.stringify(j)); return j;
}
async function telephone(pseudo) {
  const j = await poster('/api/joueurs', { pseudo, emoji: '🦊', couleur: '#ff6a4d' }), t = { ...j, id: j.moi.id, etat: null, messages: [] };
  const r = await fetch(`${base}/api/flux?t=${j.jeton}`), lire = r.body.getReader(), d = new TextDecoder(); let tampon = '';
  t.fermer = () => lire.cancel();
  (async () => { for (;;) { const { done, value } = await lire.read(); if (done) return; tampon += d.decode(value, { stream: true }); let i;
    while ((i = tampon.indexOf('\n\n')) >= 0) { const l = tampon.slice(0, i).split('\n').filter((x) => x.startsWith('data:')).map((x) => x.slice(5)).join(''); tampon = tampon.slice(i + 2); if (!l) continue; const m = JSON.parse(l); if (m.type === 'etat') t.etat = m; else t.messages.push(m); } } })().catch(() => {});
  t.agir = (a, code) => poster('/api/action', a, j.jeton, code);
  t.jusqua = async (f, quoi, ms = 9000) => { const fin = Date.now() + ms; while (Date.now() < fin) { if (t.etat && f(t.etat.salon)) return t.etat.salon; await dors(15); } assert.fail('jamais vu : ' + quoi + ' (phase ' + (t.etat && t.etat.salon && t.etat.salon.phase) + ')'); };
  return t;
}
test.before(async () => {
  serveur = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'serveur.js'], { cwd: new URL('..', import.meta.url), env: { ...process.env, PARTY_DONNEES: mkdtempSync(join(tmpdir(), 'laip-p-')), PARTY_PORT: PORT, PARTY_TEMPO: '0.3', PARTY_CLAUDE: '/bin/false', PARTY_DEFIS: 'culture' }, stdio: ['ignore', 'ignore', 'inherit'] });
  for (let i = 0; i < 60; i++) { try { await fetch(base); break; } catch { await dors(100); } }
});
test.after(() => serveur.kill());

test('la pause fige un mini-jeu, un invité peut la demander, la reprise laisse un décompte', async () => {
  const a = await telephone('Ana'), b = await telephone('Bob');
  await a.agir({ type: 'creer', jeu: 'bete' }); const s0 = await a.jusqua((s) => s, 'le salon');
  await b.agir({ type: 'rejoindre', salon: s0.id }); await b.jusqua((s) => s && s.joueurs.length === 2, 'deux joueurs');
  await a.agir({ type: 'demarrer' });
  const pousser = setInterval(() => { for (const t of [a, b]) { const s = t.etat && t.etat.salon; if (!s || s.pause) continue; if (s.phase === 'tour' && s.actif === t.id) t.agir({ type: 'de', de: 'sage' }).catch(() => {}); } }, 60);
  try {
    await b.jusqua((s) => s.phase === 'defi', 'un défi', 30000);
    await b.agir({ type: 'pause', v: true });
    const p = await a.jusqua((s) => s.pause, 'la pause'); assert.equal(p.pausePar, 'Bob'); assert.equal(p.reprise, null); const cle = p.cle;
    await a.agir({ type: 'pause', v: true }); assert.ok(a.etat.salon.pause, 'deux demandes de pause ne reprennent pas la partie');
    await a.agir({ type: 'reponse', rep: { c: 0 } }).catch(() => {});
    await dors(9000); assert.equal(a.etat.salon.phase, 'defi', 'le défi attend, même plus longtemps que sa durée'); assert.equal(a.etat.salon.cle, cle); assert.ok(a.etat.salon.pause);
    await a.agir({ type: 'pause', v: false }); await a.jusqua((s) => s.pause && s.reprise, 'le décompte');
    await b.agir({ type: 'pause', v: true }); await b.jusqua((s) => s.pause && !s.reprise, 'attendre encore'); await dors(1200); assert.ok(b.etat.salon.pause, 'le décompte annulé ne relance pas la partie');
    await b.agir({ type: 'pause', v: false }); await b.jusqua((s) => !s.pause, 'la reprise'); assert.equal(b.etat.salon.phase, 'defi');
    await b.jusqua((s) => s.phase !== 'defi', 'la fin du défi après la reprise', 30000);
  } finally { clearInterval(pousser); a.fermer(); b.fermer(); }
});

test('changer de nom garde le profil et refuse un nom déjà pris', async () => {
  const c = await telephone('Chloé'), d = await telephone('David');
  await poster('/api/moi', { pseudo: 'David' }, c.jeton, 400);
  const m = await poster('/api/moi', { pseudo: 'Clo', emoji: '🐙', couleur: '#ff6a4d' }, c.jeton); assert.equal(m.id, c.id); assert.equal(m.pseudo, 'Clo'); assert.equal(m.emoji, '🐙');
  const memes = await poster('/api/moi', { pseudo: 'clo' }, c.jeton); assert.equal(memes.pseudo, 'clo', 'changer la casse de son propre nom');
  await poster('/api/moi', { pseudo: '   ' }, c.jeton, 400);
  await c.agir({ type: 'creer', jeu: 'bete' }); await c.jusqua((s) => s && s.joueurs.some((j) => j.nom === 'clo'), 'son nom dans le salon');
  await poster('/api/moi', { pseudo: 'Clotilde' }, c.jeton); await c.jusqua((s) => s.joueurs.some((j) => j.nom === 'Clotilde'), 'le nouveau nom en direct');
  for (const v of [0, 2, 1]) { await c.agir({ type: 'regler', cris: v }); await c.jusqua((s) => s.options.cris === v, 'cris ' + v); }
  c.fermer(); d.fermer();
});
