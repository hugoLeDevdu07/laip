// Spiritueux : la table, les points, l'équilibre entre pousser et se cacher, puis des parties entières par le réseau.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DUREE, EFFORT, SEANCES, suspects, Table, tirerProies } from '../lib/spiritueux-monde.js';
import { compter, FLAIR, prixVoeu } from '../lib/spiritueux-points.js';
import { DEFIS_ESPRIT, QUESTIONS } from '../lib/spiritueux-contenu.js';
import { mesurer, STYLES } from './spiritueux-mesures.js';
const noms = (n) => Array.from({ length: n }, (_, i) => 'j' + i);

test('proies : chacun vise quelqu’un d’autre et n’est visé qu’une fois, jamais en face à face à partir de quatre', () => {
  for (let n = 3; n <= 12; n++) { let avant = {}, repetes = 0; for (let k = 0; k < 200; k++) { const ids = noms(n), p = tirerProies(ids, avant); assert.equal(new Set(Object.values(p)).size, n); for (const id of ids) { assert.notEqual(p[id], id); assert.ok(p[p[id]] !== id); repetes += p[id] === avant[id]; } avant = p; } if (n > 4) assert.equal(repetes, 0, `${n} joueurs`); }
  const p = tirerProies(noms(9)); for (const id of noms(9)) { const s = suspects(id, noms(9), p); assert.equal(s.length, 4); assert.ok(s.includes(noms(9).find((x) => p[x] === id)) && !s.includes(id)); }
});
test('table : le verre va où l’on pousse, le miroir inverse, la main froide ne pousse plus, tout le monde y passe', () => {
  const ids = noms(4), proies = tirerProies(ids), aller = (type, u, s = 2) => { const T = new Table({ ids, proies, type }); T.vx = T.vy = 0; while (T.t < s) { T.pousser('j0', ...u); T.pas(0.05); } return T; };
  assert.ok(aller('simple', [1, 0]).x > 0.3); assert.ok(aller('miroir', [1, 0]).x < -0.3); assert.ok(aller('simple', [9, 0]).x <= aller('simple', [1, 0]).x + 0.02, 'on ne pousse pas plus fort que fort');
  for (const n of [3, 8, 12]) { const T = new Table({ ids: noms(n), proies: tirerProies(noms(n)) }), vus = new Set(); while (!T.fini) { T.pas(0.05); T.x = T.y = 0; if (T.gel) for (const x of T.gel.ids) vus.add(x); } assert.equal(vus.size, n, `${n} joueurs : ${vus.size} mains glacées`); assert.ok(T.t <= DUREE + 0.1); assert.ok(noms(n).includes(T.fini)); }
  const T = new Table({ ids, proies }); T.pousser('j0', NaN, 3); T.pousser('zzz', 1, 1); T.secouer('j0'); assert.deepEqual(T.j.j0.u, [0, 0]);
});
test('points : le vœu, le flair, le sort retourné', () => {
  const ids = ['a', 'b', 'c', 'd'], proies = { a: 'b', b: 'c', c: 'd', d: 'a' };
  let B = compter({ ids, proies, designe: 'b', accuse: { a: 'd', b: 'c' } }); assert.deepEqual(ids.map((i) => B.lignes[i].pts), [prixVoeu(4) + FLAIR, 0, 0, 0]); assert.equal(B.paie, 'b');
  B = compter({ ids, proies, designe: 'b', accuse: { b: 'a' }, fois: 2 }); assert.deepEqual(ids.map((i) => B.lignes[i].pts), [0, 2 * FLAIR, 0, 0]); assert.ok(B.retourne); assert.equal(B.paie, 'a');
  // Au hasard : à toute table, le vœu et le flair valent chacun entre un demi-point et un point et demi par séance.
  for (let n = 3; n <= 12; n++) { const v = prixVoeu(n) / n, f = FLAIR / Math.min(4, n - 1); assert.ok(v >= 0.5 && v <= 1, `vœu à ${n} : ${v}`); assert.ok(f >= 0.5 && f <= 1); }
});
test('équilibre : aucune façon de pousser ne domine, mais ne rien faire perd', () => {
  const actifs = Object.keys(STYLES).filter((s) => s !== 'passif'); for (const n of [4, 8]) {
    const m = mesurer(n, 900); console.log(`${n} joueurs, ${m.temps.toFixed(0)} s : ` + actifs.concat('passif').map((s) => `${s} ${m.styles[s].ecart.toFixed(2)}`).join(', '));
    for (const s of actifs) assert.ok(m.styles[s].ecart > m.styles.passif.ecart + 0.5, `${s} contre passif`); const t = mesurer(n, 900, { styles: actifs }); for (const s of actifs) assert.ok(Math.abs(t.styles[s].ecart) < 0.55, `${n} joueurs, ${s} : ${t.styles[s].ecart}`);
    assert.ok(t.styles.rafale.demasque > t.styles.discret.demasque, 'pousser fort se remarque'); assert.ok(t.styles.rafale.voeu > t.styles.discret.voeu, 'pousser fort marche'); assert.ok(t.temps > 25 && t.temps < 48);
  }
  assert.ok(EFFORT < DUREE * 0.3);
});
test('contenu : trois niveaux fournis, sans doublon', () => { for (const l of [QUESTIONS, DEFIS_ESPRIT]) { assert.equal(new Set(l.map((x) => x[1])).size, l.length); for (const n of [0, 1, 2]) assert.ok(l.filter((x) => x[0] === n).length >= 18); assert.ok(l.every((x) => x[1].length < 150)); } assert.ok(QUESTIONS.every((x) => /^Qui .*\?$/.test(x[1]))); });

// ---------- réseau ----------
const PORT = 28770 + Math.floor(Math.random() * 200) * 10, base = `http://127.0.0.1:${PORT}`; let serveur, journal = '';
test.before(async () => {
  serveur = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'server.js'], { cwd: new URL('..', import.meta.url), env: { ...process.env, PARTY_DONNEES: join(mkdtempSync(join(tmpdir(), 'laip-sp-')), 'd'), PARTY_PORT: PORT, PARTY_TEMPO: '0.05', PARTY_CLAUDE: '/bin/false' } });
  serveur.stdout.on('data', (d) => (journal += d)); serveur.stderr.on('data', (d) => (journal += d)); for (let i = 0; i < 80; i++) { try { await fetch(base); break; } catch { await new Promise((o) => setTimeout(o, 100)); } }
});
test.after(() => serveur.kill());
async function poster(chemin, corps, jeton, code = 200) { const r = await fetch(base + chemin, { method: 'POST', headers: { 'content-type': 'application/json', 'x-jeton': jeton || '' }, body: JSON.stringify(corps) }), j = await r.json(); assert.equal(r.status, code, JSON.stringify(corps) + ' → ' + JSON.stringify(j)); return j; }
// Un téléphone simulé : pousse vers sa proie, accuse au hasard, juge les défis, se dit prêt.
async function telephone(pseudo, options = {}, joue = true) {
  const { jeton, moi } = await poster('/api/joueurs', { pseudo, emoji: '🦊', couleur: '#ff6a4d', ...options }), t = { jeton, moi, etat: null, erreur: null, phases: new Set(), types: new Set(), bilans: [], fuites: [], vus: {}, verres: {}, seances: [], refuse: false }, coupe = new AbortController(); let fait = '';
  t.agir = (a, code) => poster('/api/action', a, jeton, code); t.fermer = () => coupe.abort(); const r = await fetch(base + '/api/flux?t=' + jeton, { signal: coupe.signal }), essai = (a) => t.agir(a).catch((x) => (t.erreur = x));
  const trame = (m) => { const s = t.etat && t.etat.salon; if (!s || !joue || m.m !== s.cle || !s.moi.proie || m.x === null || m.t < 0) return; const i = s.table.indexOf(s.moi.proie), a = (i / s.table.length) * 2 * Math.PI - Math.PI / 2, dx = Math.cos(a) * 0.85 - m.x, dy = Math.sin(a) * 0.85 - m.y, d = Math.hypot(dx, dy) || 1; essai({ type: 'jeu', v: { u: [dx / d, dy / d], s: 1 } }); };
  const suivre = (s) => {
    t.phases.add(s.phase); if (s.seance) t.types.add(s.seance.type); for (const v of s.verres) t.verres[v.n] = v; if (s.phase !== 'resultat' && s.phase !== 'epreuve' && s.phase !== 'verdict' && s.bilan) t.fuites.push('bilan en ' + s.phase); if (s.joueurs.some((j) => 'proie' in j)) t.fuites.push('proie');
    if (s.phase === 'resultat' && !t.vus[s.cle]) { t.vus[s.cle] = 1; t.bilans.push({ ...s.bilan, sujet: s.sujet, fois: s.fois, moi: s.joueurs.map((j) => [j.id, j.pts]) }); }
    const k = s.cle + '|' + s.pause; if (!joue || k === fait || s.pause) return; fait = k; if (['annonce', 'voeu', 'resultat', 'verdict'].includes(s.phase)) { if (s.offre && s.offre.id === moi.id) essai({ type: 'offrir', cible: s.joueurs.find((j) => j.id !== moi.id).id }); setTimeout(() => essai({ type: 'pret' }), 30); }
    if (s.phase === 'accuse' && s.moi.suspects) essai({ type: 'reponse', rep: { accuse: s.moi.suspects[0] } }); if (s.phase === 'epreuve') essai({ type: 'reponse', rep: s.epreuve.id === moi.id ? (t.refuse ? { refuse: true } : { bravo: true }) : { bravo: true } });
  };
  (async () => { let s = ''; const dec = new TextDecoder(); try { for await (const c of r.body) { s += dec.decode(c, { stream: true }); let i; while ((i = s.indexOf('\n\n')) >= 0) { const l = s.slice(0, i); s = s.slice(i + 2); if (!l.startsWith('data: ')) continue; const m = JSON.parse(l.slice(6)); if (m.type === 'trame') trame(m); if (m.type === 'etat') { t.etat = m; if (m.salon) suivre(m.salon); } } } } catch (e) { if (e.name !== 'AbortError') t.erreur = e; } })();
  t.jusqua = async (f, quoi) => { for (let i = 0; i < 3000; i++) { if (t.etat && f(t.etat)) return t.etat; await new Promise((o) => setTimeout(o, 15)); } assert.fail('attente trop longue : ' + quoi + ' ' + JSON.stringify(t.etat.salon).slice(0, 700) + journal.slice(-800)); }; return t;
}
const sain = (...l) => { for (const x of l) { assert.equal(x.erreur, null); assert.deepEqual(x.fuites, []); x.fermer(); } assert.ok(!/Erreur dans la partie|TypeError|ReferenceError/.test(journal), journal); };

test('partie longue corsée : défis, boisson, secrets gardés, points et pénalités conformes au bilan', { timeout: 90000 }, async () => {
  const adulte = { majeur: true, boit: true, limite: 2 }, a = await telephone('Ana', adulte), b = await telephone('Bob', adulte), c = await telephone('Cid', { majeur: true });
  await a.agir({ type: 'creer', jeu: 'spiritueux' }); await a.agir({ type: 'demarrer' }, 400); const id = (await a.jusqua((e) => e.salon, 'salon')).salon.id; for (const x of [b, c]) await x.agir({ type: 'rejoindre', salon: id }); await a.agir({ type: 'bot' }); await a.agir({ type: 'bot' }); b.refuse = true;
  await a.agir({ type: 'regler', duree: 'long', alcool: true, corse: true, esprit: 'mixte' }); await a.agir({ type: 'demarrer' }); const { salon: s } = await a.jusqua((e) => e.salon.phase === 'fin', 'fin');
  assert.equal(a.bilans.length, 9); assert.equal(a.bilans[8].fois, 2); assert.ok(a.types.size >= 4, [...a.types].join()); assert.ok(a.phases.has('epreuve') || !a.bilans.some((x) => x.epreuve)); const somme = Object.fromEntries(s.classement.map((x) => [x.id, 0]));
  for (const x of a.bilans) { const B = compter({ ids: x.sieges.map((y) => y.id), proies: Object.fromEntries(x.sieges.map((y) => [y.id, x.lignes[y.id].proie])), designe: x.designe, accuse: Object.fromEntries(x.sieges.map((y) => [y.id, x.lignes[y.id].accuse])), fois: x.fois }); for (const y of x.sieges) { assert.equal(B.lignes[y.id].pts, x.lignes[y.id].pts); somme[y.id] += x.lignes[y.id].pts; } assert.equal(B.paie, x.paie); assert.ok(x.trace.length > 5); }
  for (const x of s.classement) assert.ok(x.pos >= somme[x.id] && x.pos <= somme[x.id] + 4, 'les points viennent des séances et des défis relevés'); for (let i = 1; i < 5; i++) assert.ok(s.classement[i - 1].pos >= s.classement[i].pos);
  for (const v of Object.values(a.verres)) { assert.ok(!v.boit || v.id !== c.moi.id, 'Cid ne boit pas'); assert.ok(v.nombre <= 4); } for (const j of s.joueurs) assert.ok(j.gorgees <= 20);
  const p = await (await fetch(base + '/api/joueurs/' + a.moi.id)).json(); assert.equal(p.parties, 1); assert.equal(p.historique[0].jeu, 'spiritueux'); assert.ok(s.joueurs.find((j) => j.id === a.moi.id).habitude, 'l’esprit se souvient'); assert.ok(s.prix.length >= 2);
  await a.agir({ type: 'rejouer' }); await a.agir({ type: 'regler', jeu: 'ascenseur' }); await a.agir({ type: 'regler', jeu: 'bete' }); await a.agir({ type: 'demarrer' }); await a.jusqua((e) => e.salon.phase === 'tour', 'la Bête'); sain(a, b, c);
});
test('pause, inactif, arrivée et départ en cours de route', { timeout: 90000 }, async () => {
  const a = await telephone('Eve', {}, false), b = await telephone('Flo', {}, false), c = await telephone('Gus', {}, false), d = await telephone('Hal', {}, false);
  await a.agir({ type: 'creer', jeu: 'spiritueux' }); const id = (await a.jusqua((e) => e.salon, 'salon')).salon.id; await b.agir({ type: 'rejoindre', salon: id }); await c.agir({ type: 'rejoindre', salon: id }); await a.agir({ type: 'bot' }); await a.agir({ type: 'regler', duree: 'court', esprit: 'questions', ambiance: 0 }); await a.agir({ type: 'demarrer' });
  const tous = (l, x) => Promise.all(l.map((y) => y.agir(x))); await a.jusqua((e) => e.salon.phase === 'annonce', 'annonce'); await a.agir({ type: 'pause' }); await a.jusqua((e) => e.salon.pause, 'pause'); await new Promise((o) => setTimeout(o, 2600)); assert.equal(a.etat.salon.phase, 'annonce', 'la pause tient'); await a.agir({ type: 'pause' }); await tous([a, b, c], { type: 'pret' });
  await a.jusqua((e) => e.salon.phase === 'voeu', 'vœu'); assert.notEqual(a.etat.salon.moi.proie, a.moi.id); await tous([a, b, c], { type: 'pret' }); await a.jusqua((e) => e.salon.phase === 'seance', 'séance'); await a.agir({ type: 'pause' }); await a.jusqua((e) => e.salon.pause, 'pause'); await new Promise((o) => setTimeout(o, 3500)); assert.equal(a.etat.salon.phase, 'seance', 'le verre ne bouge pas en pause');
  await a.agir({ type: 'pause' }); await d.agir({ type: 'rejoindre', salon: id }); await d.jusqua((e) => e.salon, 'arrivée'); assert.equal(d.etat.salon.moi.assis, false); await c.agir({ type: 'quitter' }); await a.jusqua((e) => e.salon.phase === 'voeu' && e.salon.table.length === 4, 'nouvelle ronde'); assert.ok(a.etat.salon.table.includes(d.moi.id)); assert.equal(a.etat.salon.manche, 1);
  await a.jusqua((e) => e.salon.phase === 'accuse', 'accusation'); assert.equal(a.etat.salon.moi.suspects, null, 'sans avoir poussé, on n’accuse pas'); await a.agir({ type: 'reponse', rep: { accuse: b.moi.id } });
  await a.jusqua((e) => e.salon.phase === 'resultat', 'révélation'); assert.equal(a.etat.salon.bilan.lignes[a.moi.id].accuse, null); await b.agir({ type: 'quitter' }); await d.agir({ type: 'quitter' }); await a.jusqua((e) => e.salon.phase === 'fin', 'fin faute de joueurs'); sain(a, b, c, d);
});
