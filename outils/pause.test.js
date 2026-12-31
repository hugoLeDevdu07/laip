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

// Un jeu qui oublie de figer ses propres phases ne se met jamais en pause, sans aucune erreur : Criaturas l'a fait jusqu'à la 0.7.14.
test('chaque jeu se met en pause et repart à chaque étape de son début, et s’arrête en pleine pause', async () => {
  const { JEUX, Salon } = await import('../lib/salon.js'), { beteVierge } = await import('../lib/bete.js'), { profilVierge } = await import('../lib/memoire.js'); for (const x of ['evasion', 'zombies', 'ascenseur', 'spiritueux', 'toz', 'undercover', 'agents', 'faussenote', 'comptoirs', 'colosse', 'noel', 'porcelaine', 'comete', 'coquille', 'baston', 'wagon', 'carnaval', 'volcan', 'flemme', 'vivante', 'bebe', 'criaturas', 'geant', 'dinos', 'marathon']) await import(`../lib/${x}.js`);
  const rien = () => {}, pf = { bete: beteVierge(), diffuser: rien, evenement: rien, trame: rien, fermerSalon: rien, ia: { preparer: rien, inventer: rien, bilan: rien }, db: { memoriser: rien, reglage: () => null, enregistrerPartie: () => 1, ajouterLecon: rien } }, gens = (i) => ({ id: i, pseudo: 'J' + i, emoji: 'x', couleur: '#fff', memoire: profilVierge(), majeur: true, boit: true, limite: 1 }), vus = {};
  for (const jeu of Object.keys(JEUX)) {
    if (['traque', 'tresor', 'lave', 'minuscules'].includes(jeu)) continue; // rien n'y court avant le calage des iPhone
    const s = new Salon('x', pf, gens(1)); for (let i = 2; i <= 4; i++) s.entrer(gens(i)); s.regler({ jeu }); s.demarrer(); vus[jeu] = [];
    for (let k = 0; k < 12 && !['fin', 'attente'].includes(s.phase) && s.suite; k++) {
      if (s.phase !== 'arret' && !vus[jeu].includes(s.phase)) { // « arret » : une demi-seconde figée sur la dernière image
        vus[jeu].push(s.phase); s.demanderPause(1, true); assert.ok(s.pause, `${jeu} ne se met pas en pause : ${s.phase}`); s.demanderPause(1, false); if (s.repriseA) { s.oublierReprise(); s.finirPause(); } assert.ok(!s.pause, `${jeu} ne repart pas : ${s.phase}`);
      } s.suite.call(s);
    }
    assert.ok(vus[jeu].length, jeu); if (!['fin', 'attente'].includes(s.phase)) { s.demanderPause(1, true); s.finir(); assert.ok(['fin', 'attente'].includes(s.phase) && !s.pause, `${jeu} ne s’arrête pas en pause`); } s.fermer();
  }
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

test('la barre de réactions s’ouvre à la fin des défis, dans chaque jeu, et une personne ne peut pas inonder la télé', async () => {
  const { Salon } = await import('../lib/salon.js'), { SalonCree } = await import('../lib/atelier/salon-cree.js'), { Marathon } = await import('../lib/marathon.js');
  const moments = { criaturas: ['Criaturas', 'bilan', 'choix'], ascenseur: ['Ascenseur', 'fin', 'jeu'], toz: ['Toz', 'revele', 'verdict'], undercover: ['Undercover', 'bilan', 'vote'], agents: ['Agents', 'dossier', 'litige'], faussenote: ['FausseNote', 'bilan', 'mot'], spiritueux: ['Spiritueux', 'resultat', 'accuse'], evasion: ['Evasion', 'bilan', 'jeu'], zombies: ['Evasion', 'bilan', 'jeu'], comptoirs: ['Comptoirs', 'bilan', 'jeu'], colosse: ['Colosse', 'bilan', 'jeu'], noel: ['Noel', 'bilan', 'jeu'], wagon: ['Wagon', 'bilan', 'jeu'], carnaval: ['Carnaval', 'bilan', 'jeu'], volcan: ['Volcan', 'bilan', 'choix'], porcelaine: ['Porcelaine', 'bilan', 'jeu'], comete: ['Comete', 'bilan', 'jeu'], coquille: ['Coquille', 'notes', 'jeu'], baston: ['Baston', 'bilan', 'jeu'], flemme: ['Flemme', 'bilan', 'jeu'], vivante: ['Vivante', 'bilan', 'jeu'], bebe: ['Bebe', 'bilan', 'jeu'], geant: ['Geant', 'bilan', 'jeu'], dinos: ['Dinos', 'bilan', 'jeu'] };
  const faux = (P, phase, plus) => Object.assign(Object.create(P), { phase, joueurs: [{ id: 1, nom: 'Ana' }] }, plus);
  for (const [jeu, [classe, oui, non]] of Object.entries(moments)) {
    const P = (await import('../lib/' + jeu + '.js'))[classe].prototype;
    assert.equal(faux(P, oui).peutReagir(1), true, jeu + ' ' + oui); assert.equal(faux(P, 'fin').peutReagir(1), true, jeu + ' fin'); assert.equal(faux(P, non).peutReagir(1), false, jeu + ' ' + non);
    assert.equal(faux(P, oui, { pause: {} }).peutReagir(1), false, jeu + ' en pause'); assert.equal(faux(P, oui).peutReagir(2), false, 'pas pour la télé');
  }
  assert.equal(faux(Marathon.prototype, 'grand', { enfant: faux(Salon.prototype, 'bilan') }).peutReagir(1), true, 'un grand jeu dans le marathon');
  const cree = (v) => faux(SalonCree.prototype, 'cree', { vues: { 1: JSON.stringify(v) } }).peutReagir(1);
  assert.equal(cree({ phase: 'voir', bilan: { lignes: [] } }), true); assert.equal(cree({ phase: 'resultat' }), true); assert.equal(cree({ phase: 'jeu', bilan: null }), false); assert.equal(cree({ phase: 'jeu', texte: '"bilan":{' }), false);
  let n = 0; const s = faux(Salon.prototype, 'resultat', { pf: { evenement() { n++; } } }); for (let i = 0; i < 30; i++) s.reagir(1, '🔥'); assert.equal(n, 6);
});

test('les smileys de la barre se choisissent pour toute la plateforme', async () => {
  const { REACTIONS, gout } = await import('../lib/reactions.js'), a = await telephone('Cleo'), b = await telephone('Dan'), vu = async (t, l) => { for (let i = 0; i < 200 && t.etat.reactions.join() !== l.join(); i++) await dors(15); assert.deepEqual(t.etat.reactions, l); };
  for (let i = 0; i < 100 && !(a.etat && b.etat); i++) await dors(15);
  await vu(a, REACTIONS); const l = ['🔥', '🤣', '🇫🇷', '❤️', '👎'];
  await poster('/api/reactions', { liste: ['🔥', '🤣', '🇫🇷', '❤', '👎'] }, b.jeton); await vu(a, l); await vu(b, l);
  for (const liste of [['🔥'], ['🔥', '🔥', '😂', '😱', '👏'], ['<b>', '🤣', '😂', '😱', '👏'], ['🔥🔥', '🤣', '😂', '😱', '👏'], null]) await poster('/api/reactions', { liste }, a.jeton, 400);
  await poster('/api/reactions', { liste: REACTIONS }, null, 401); await vu(a, l);
  await a.agir({ type: 'creer', jeu: 'bete' }); await a.jusqua((s) => s, 'le salon'); await a.agir({ type: 'reaction', emoji: '🦄' }); await a.agir({ type: 'reaction', emoji: 'coucou' }); await dors(150);
  assert.deepEqual(a.messages.filter((m) => m.type === 'reaction').map((m) => m.emoji), ['🦄']);
  assert.equal(REACTIONS.reduce((s, e) => s + gout(e), 0), 0.5, 'la barre d’origine pèse autant que l’ancienne'); a.fermer(); b.fermer();
});
