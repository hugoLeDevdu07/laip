// La Guerre des comptoirs : le moteur, l'équilibre, puis des parties entières par le réseau.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { EPOQUES, LIBRE, LONGUEUR, MAX_FILE, Monde, Patron, simuler, TERRASSE } from '../lib/comptoirs-monde.js';
import { chance, cote, POINTS } from '../lib/comptoirs.js';

const dors = (ms) => new Promise((o) => setTimeout(o, ms));
const suite = (g) => () => ((g = (g * 16807) % 2147483647) - 1) / 2147483646;

test('moteur : on paie ce qu’on commande, on récupère ce qu’on annule, et rien ne passe en dessous de zéro', () => {
  const m = new Monde({ hasard: suite(7) }), c = m.camps[0], or = c.or; m.former(0, 'fetarde'); assert.equal(c.or, or - 50); m.annuler(0); assert.equal(c.or, or); assert.equal(c.file.length, 0);
  c.or = 49; m.former(0, 'fetarde'); assert.equal(c.file.length, 0, 'pas de crédit'); c.or = 1e4; for (let i = 0; i < 20; i++) m.former(0, 'videur'); assert.equal(c.file.length, MAX_FILE);
  c.renom = EPOQUES[0].suivante - 1; m.evoluer(0); assert.equal(c.epoque, 0); c.renom += 1; m.evoluer(0); assert.equal(c.epoque, 1); assert.equal(Math.floor(c.renom), 0, 'l’époque se paie en renommée');
  for (let i = 0; i < 4900 && !m.fini; i++) m.pas(0.05); assert.ok(m.fini); assert.equal(m.vainqueur, 0, 'un bar que personne ne défend ferme'); assert.ok(m.camps[1].vie >= 0);
});

test('zone neutre : au milieu de la rue personne ne perd rien, et entrer chez l’autre fait fuir ses clients de plus en plus vite', () => {
  const perte = (p, t = 0, camp = 0) => { const m = new Monde({ hasard: () => 0.5 }); m.t = t; m.prochainVote = 1e9; m.camps[camp].troupes.push({ n: 1, role: 'fetarde', epoque: 0, p, pv: 50, max: 50, force: 0, attend: 9, coups: 0, touche: -9 }); m.pas(0.05); assert.equal(m.camps[camp].vie, 1, 'celui qui avance ne perd rien'); return 1 - m.camps[1 - camp].vie; };
  for (const p of [0, LONGUEUR * 0.3, LONGUEUR * 0.5, LONGUEUR * (0.5 + TERRASSE.neutre / 2) - 1]) assert.equal(perte(p), 0, 'place ' + p);
  const pres = perte(LONGUEUR * 0.8), porte = perte(LONGUEUR - 2); assert.ok(pres > 0 && porte > pres * 2); assert.ok(porte < TERRASSE.fuite * 0.05 * 1.01); assert.equal(perte(LONGUEUR * 0.8, 0, 1), pres, 'pareil des deux côtés');
  assert.ok(perte(LONGUEUR * 0.55, 230) > 0, 'à la dernière commande, la zone neutre disparaît');
});

test('solidité : un bar sans défense tient plus de vingt secondes, et trois fêtardes à la porte en mettent plus de dix', () => {
  for (let k = 0; k < 10; k++) { const m = new Monde({}), P = new Patron(m, 0, { niveau: 1 }); while (!m.fini) { P.pas(0.1); m.pas(0.1); } assert.ok(m.t > 20, 'fermé en ' + m.t); }
  const m = new Monde({ hasard: () => 0.5 }); for (let q = 0; q < 3; q++) m.camps[0].troupes.push({ n: q, role: 'fetarde', epoque: 0, p: LONGUEUR - 1.2 - q * 1.7, pv: 95, max: 95, force: 30, attend: 0, coups: 0, touche: -9 }); while (!m.fini) m.pas(0.05); assert.ok(m.t > 10 && m.t < 25, 'trois fêtardes : ' + m.t);
});

test('époques : six, de plus en plus chères, et la puissance monte un peu plus vite que les prix', () => {
  assert.equal(EPOQUES.length, 6); for (let i = 1; i < 6; i++) { const [a, b] = [EPOQUES[i - 1], EPOQUES[i]]; assert.ok(b.prix > a.prix && b.coup > a.coup); assert.equal(b.prix, b.revenu); const g = b.puissance / b.prix / (a.puissance / a.prix); assert.ok(g > 1.02 && g < 1.12, b.nom + ' ' + g); }
});

test('durée : un duel se conclut, sans nul à répétition, et la position ne décide pas de tout avant la fin', () => {
  let nuls = 0, fermes = 0, avant = 0; const N = 80;
  for (let i = 0; i < N; i++) { const m = new Monde({}), P = [new Patron(m, 0, { niveau: 0.6 }), new Patron(m, 1, { niveau: 0.6 })]; let v = 0; while (!m.fini) { P.reverse(); for (const p of P) p.pas(0.1); m.pas(0.1); m.ev = []; if (!m.tardif) v = m.camps[0].bilan.fuite + m.camps[1].bilan.fuite; } nuls += m.vainqueur === null; fermes += m.fini === 'bar'; avant += v / N; }
  console.log('nuls', nuls, ' bars fermés', fermes, '/', N, ' clients perdus par la position avant la dernière commande', avant.toFixed(2)); assert.ok(nuls <= 6); assert.ok(fermes / N > 0.28); assert.ok(avant > 0.08 && avant < 0.45);
});

test('sans limite de temps : seul un bar fermé arrête le duel, et il finit toujours', () => {
  const duel = (plan) => { const m = new Monde({ libre: true }), ev = []; const P = [0, 1].map((c) => new Patron(m, c, { niveau: 0.6, plan })); while (!m.fini && m.t < 1500) { P.reverse(); for (const p of P) p.pas(0.1); m.pas(0.1); ev.push(...m.ev.map((e) => e[0])); m.ev = []; assert.equal(m.tardif, false); } return { m, ev }; };
  let long = 0; for (let k = 0; k < 40; k++) { const { m, ev } = duel(null); assert.equal(m.fini, 'bar'); assert.ok(m.t < 900, 'durée ' + m.t); long += m.t > 240; assert.equal(ev.includes('nuit'), m.t >= LIBRE.calme + 0.1); } assert.ok(long > 15, 'le chronomètre ne coupe plus : ' + long);
  const { m, ev } = duel(() => {}); assert.equal(m.fini, 'bar'); assert.ok(ev.includes('deserte') && m.t > 90 && m.t < 200, 'rue déserte : ' + m.t);
  const n = new Monde({ libre: true }); n.t = LIBRE.calme; const z = n.neutre; n.t += LIBRE.zone / 2; assert.ok(n.neutre < z && n.neutre > 0 && n.ferveur > 1); n.t += LIBRE.zone; assert.equal(n.neutre, 0);
});

test('moteur : des ordres au hasard ne cassent jamais rien', () => {
  for (let g = 1; g < 25; g++) {
    const h = suite(g * 7919), m = new Monde({ duree: 160, hasard: h });
    for (let i = 0; i < 3700 && !m.fini; i++) { const c = Math.floor(h() * 2); switch (Math.floor(h() * 9)) { case 0: m.evoluer(c); break; case 1: m.renforcer(c); break; case 2: m.frapper(c, h() * 3 - 1); break; case 3: m.annuler(c); break; case 4: m.voter(Math.floor(h() * 3), 1); break; default: m.former(c, ['fetarde', 'videur', 'lanceur', 'fut', 'rien', '__proto__'][Math.floor(h() * 6)]); } m.pas(0.05);
      for (const k of m.camps) { assert.ok(k.or >= 0 && k.renom >= 0 && k.vie >= 0 && k.vie <= 1 && Number.isFinite(k.or + k.renom + k.vie)); assert.ok(k.troupes.every((u) => Number.isFinite(u.p) && u.pv > 0)); } }
    assert.ok(m.fini, 'le duel finit toujours');
  }
});

test('équilibre : les deux côtés de la rue se valent, et le meilleur gagne plus souvent', () => {
  let gauche = 0, joues = 0, fort = 0; const N = 60;
  for (let i = 0; i < N; i++) { const m = new Monde({ duree: 160 }); simuler(m, [new Patron(m, 0, { niveau: 0.5 }), new Patron(m, 1, { niveau: 0.5 })]); if (m.vainqueur !== null) { joues++; gauche += m.vainqueur === 0; } }
  for (let i = 0; i < N; i++) { const m = new Monde({ duree: 160 }), k = i % 2, p = [0, 1].map((c) => new Patron(m, c, { niveau: c === k ? 1 : 0 })); simuler(m, p); fort += m.vainqueur === k; }
  console.log('gauche', gauche, '/', joues, ' féroce contre débutant', fort, '/', N); assert.ok(Math.abs(gauche / joues - 0.5) < 0.24); assert.ok(fort / N > 0.7);
});

test('paris : favori ou outsider, la même espérance, moitié moins que jouer', () => {
  for (let e = -390; e <= 390; e += 10) { const p = chance(1000 + e, 1000), gain = p * cote(p); assert.ok(Math.abs(gain - 10) < 0.5, `chance ${p} : ${gain}`); }
  assert.equal((POINTS.gagne + POINTS.perd) / 2, 20); assert.equal(POINTS.nul, 20);
});

// ---------- réseau ----------
const PORT = 29770 + Math.floor(Math.random() * 200) * 10, base = `http://127.0.0.1:${PORT}`; let serveur, journal = '';
test.before(async () => {
  serveur = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'serveur.js'], { cwd: new URL('..', import.meta.url), env: { ...process.env, PARTY_DONNEES: join(mkdtempSync(join(tmpdir(), 'laip-co-')), 'd'), PARTY_PORT: PORT, PARTY_TEMPO: '0.05', PARTY_CLAUDE: '/bin/false' } });
  serveur.stdout.on('data', (d) => (journal += d)); serveur.stderr.on('data', (d) => (journal += d));
  for (let i = 0; i < 80; i++) { try { await fetch(base); break; } catch { await dors(100); } }
});
test.after(() => serveur.kill());
async function poster(chemin, corps, jeton, code = 200) {
  const r = await fetch(base + chemin, { method: 'POST', headers: { 'content-type': 'application/json', 'x-jeton': jeton || '' }, body: JSON.stringify(corps) }), j = await r.json();
  assert.equal(r.status, code, JSON.stringify(corps) + ' → ' + JSON.stringify(j)); return j;
}
// Un téléphone simulé. mode : 'bon' joue, 'muet' laisse faire. Tous sont prêts, parient et votent, sauf t.lent.
async function telephone(pseudo, mode, options = {}) {
  const { jeton, moi } = await poster('/api/joueurs', { pseudo, emoji: '🦊', couleur: '#ff6a4d', ...options }), t = { jeton, id: moi.id, etat: null, trame: null, erreur: null, bilans: new Map(), votes: 0, secrets: 0, offres: 0 }, coupe = new AbortController(); let fait = '';
  t.agir = (a, code) => poster('/api/action', a, jeton, code); t.fermer = () => coupe.abort(); const doux = (a) => t.agir(a).catch((x) => { if (!t.parti || !/dans aucune partie/.test(x.message)) t.erreur ||= x; }); // un ordre peut croiser le départ de son joueur
  const r = await fetch(base + '/api/flux?t=' + jeton, { signal: coupe.signal });
  const etat = (s) => {
    if (s.phase === 'bilan') t.bilans.set(s.manche, s.resultat); if (s.phase === 'bilan' && s.offre && s.offre.id === t.id && !s.offre.cible) { t.offres++; const c = s.joueurs.find((j) => !j.bot && j.id !== t.id); if (c) doux({ type: 'offrir', cible: c.id }); }
    const k = s.phase + s.manche; if (k === fait || s.pause || t.lent) return; fait = k; if (s.phase === 'annonce' && s.moi && s.moi.camp < 0) doux({ type: 'jeu', v: { pari: s.manche % 2 } }); if (['annonce', 'bilan'].includes(s.phase) && s.moi) doux({ type: 'pret' });
  };
  const jouer = (m) => { t.trame = m; if (m.moi) t.secrets++; if (m.v && !m.moi) { t.votes++; if (t.votes % 9 === 1) doux({ type: 'jeu', v: { vote: 0 } }); } if (!m.moi || mode !== 'bon') return; const q = m.moi; if (q.q.length < 2) for (const i of [1, 2, 0]) if (q.o >= q.p[i]) { doux({ type: 'jeu', v: { t: ['fetarde', 'videur', 'lanceur'][(i + m.t) % 3] } }); break; } if (q.r > 300 && Math.random() < 0.05) doux({ type: 'jeu', v: { e: 1 } }); };
  (async () => { let s = ''; const dec = new TextDecoder(); try { for await (const c of r.body) { s += dec.decode(c, { stream: true }); let i; while ((i = s.indexOf('\n\n')) >= 0) { const l = s.slice(0, i); s = s.slice(i + 2); if (!l.startsWith('data: ')) continue; const m = JSON.parse(l.slice(6)); if (m.type === 'etat') { t.etat = m; if (m.salon) etat(m.salon); } else if (m.type === 'trame' && !m.raz) jouer(m); } } } catch (e) { if (e.name !== 'AbortError') t.erreur = e; } })();
  t.jusqua = async (f, quoi, ms = 40000) => { for (const z = Date.now() + ms; Date.now() < z; await dors(10)) if (t.etat && t.etat.salon && f(t.etat.salon)) return t.etat.salon; assert.fail('attente trop longue : ' + quoi + ' ' + JSON.stringify(t.etat.salon).slice(0, 500) + journal.slice(-800)); };
  return t;
}
async function table(jeu, ...t) { await t[0].agir({ type: 'creer', jeu }); const s = await t[0].jusqua((x) => x, 'salon'); for (const x of t.slice(1)) await x.agir({ type: 'rejoindre', salon: s.id }); return s.id; }
const propre = (...t) => { for (const x of t) { assert.equal(x.erreur, null); x.fermer(); } assert.ok(!/Erreur dans la partie|TypeError|ReferenceError/.test(journal), journal); };

test('seul : la Bête en face, la pause fige tout, la série s’arrête quand elle est pliée', { timeout: 90000 }, async () => {
  const a = await telephone('Solo', 'muet'); await table('comptoirs', a); await a.agir({ type: 'regler', niveau: 'feroce', manches: 3, duree: 'normal' }); await a.agir({ type: 'demarrer' });
  await a.jusqua((s) => s.phase === 'jeu', 'jeu'); await dors(500); await a.agir({ type: 'pause', v: true }); await a.jusqua((s) => s.pause, 'pause'); await dors(80); const t = a.trame.t, reste = a.etat.salon.reste; await dors(900); assert.equal(a.trame.t, t, 'la rue ne bouge plus'); assert.equal(a.etat.salon.reste, reste);
  const or = a.trame.moi.o; await a.agir({ type: 'jeu', v: { t: 'fetarde' } }).catch(() => {}); await dors(60); assert.equal(a.trame.moi.o, or, 'pas de commande pendant la pause');
  await a.agir({ type: 'pause', v: false }); await a.jusqua((s) => !s.pause, 'reprise'); await dors(300); assert.ok(a.trame.t > t && a.trame.t < t + 25000, 'la rue repart d’où elle était');
  const s = await a.jusqua((x) => x.phase === 'fin', 'fin'); assert.equal(a.bilans.size, 2, 'deux défaites suffisent'); assert.equal(s.classement[0].nom, 'La Bête'); assert.equal(s.classement[1].pos, 0); assert.equal(s.classement[1].place, 2);
  await a.agir({ type: 'rejouer' }); await a.jusqua((x) => x.phase === 'attente', 'attente'); await a.agir({ type: 'regler', jeu: 'bete' }); await a.agir({ type: 'bot' }); await a.agir({ type: 'demarrer' }); await a.jusqua((x) => x.phase === 'tour', 'un autre jeu ensuite'); propre(a);
});

test('sans limite de temps, par le réseau : pas de chronomètre, même après une pause, et le duel se termine', { timeout: 90000 }, async () => {
  const a = await telephone('Libre', 'muet'); await table('comptoirs', a); await a.agir({ type: 'regler', duree: 'libre', niveau: 'feroce', manches: 1 }); await a.jusqua((s) => s.guerre.libre, 'réglage'); assert.equal(a.etat.salon.options.duree, 'normal', 'les autres jeux gardent leur durée');
  await a.agir({ type: 'regler', duree: 'court' }); await a.jusqua((s) => !s.guerre.libre && s.options.duree === 'court', 'retour'); await a.agir({ type: 'regler', duree: 'libre' }); await a.agir({ type: 'demarrer' });
  await a.jusqua((s) => s.phase === 'jeu', 'jeu'); assert.equal(a.etat.salon.reste, null); await a.agir({ type: 'pause', v: true }); await a.jusqua((s) => s.pause, 'pause'); assert.equal(a.etat.salon.reste, null); await a.agir({ type: 'pause', v: false }); await a.jusqua((s) => !s.pause && s.phase === 'jeu', 'reprise'); assert.equal(a.etat.salon.reste, null);
  await a.jusqua((x) => x.phase === 'fin', 'fin'); propre(a);
});

test('à deux : une série, le perdant paie, chacun ne voit que sa caisse', { timeout: 90000 }, async () => {
  const adulte = { majeur: true, boit: true }, a = await telephone('Actif', 'bon', adulte), b = await telephone('Absent', 'muet', adulte), tv = await fetch(base + '/api/flux?vue=tv'); await table('comptoirs', a, b); await a.agir({ type: 'regler', manches: 3, duree: 'court', alcool: true, corse: true }); await a.agir({ type: 'demarrer' });
  await a.jusqua((s) => s.phase === 'bilan', 'bilan'); const v = a.etat.salon; assert.equal(v.verres.length, 1); assert.equal(v.verres[0].id, b.id); assert.equal(v.offre, null, 'à deux, le perdant paie déjà');
  const s = await a.jusqua((x) => x.phase === 'fin', 'fin'); assert.equal(a.bilans.size, 2); assert.deepEqual(s.classement.map((c) => [c.nom, c.pos]), [['Actif', 80], ['Absent', 0]]); assert.ok(a.secrets && b.secrets); await tv.body.cancel();
  const p = await (await fetch(base + '/api/joueurs/' + a.id)).json(); assert.equal(p.parties, 1); assert.equal(p.historique[0].jeu, 'comptoirs'); propre(a, b);
});

test('tournoi : autant de duels chacun, paris, votes, offre, joueurs IA, retardataire, départ en plein duel', { timeout: 120000 }, async () => {
  const adulte = { majeur: true, boit: true }, a = await telephone('Un', 'bon', adulte), b = await telephone('Deux', 'muet', adulte), c = await telephone('Trois', 'bon', adulte), d = await telephone('Tard', 'bon');
  const id = await table('comptoirs', a, b, c); await a.agir({ type: 'bot' }); await a.agir({ type: 'bot' }); await a.agir({ type: 'regler', passages: 2, duree: 'court', alcool: true, corse: true }); await a.agir({ type: 'demarrer' });
  await a.jusqua((s) => s.phase === 'jeu', 'jeu'); await d.agir({ type: 'rejoindre', salon: id }); await a.jusqua((s) => s.total === 7, 'deux duels de plus pour le retardataire');
  const n = {}, points = {}; const s = await a.jusqua((x) => x.phase === 'fin', 'fin', 100000);
  for (const r of a.bilans.values()) for (const [j, l] of Object.entries(r.lignes)) { points[j] = (points[j] || 0) + l.points; if (l.role === 'duel') n[j] = (n[j] || 0) + 1; if (!l.ok && r.gagnant !== null) assert.equal(l.points, 0); }
  assert.equal(a.bilans.size, 7); assert.equal(Object.keys(n).length, 6); assert.ok(Object.values(n).every((x) => x === 2), 'chacun joue deux fois : ' + JSON.stringify(n));
  for (const x of s.classement) assert.equal(x.pos, points[x.id] || 0, 'le total est la somme des lignes affichées'); for (let i = 1; i < 6; i++) assert.ok(s.classement[i - 1].pos >= s.classement[i].pos && s.classement[i - 1].place <= s.classement[i].place);
  assert.ok(a.votes + b.votes + c.votes + d.votes > 0, 'le public a voté'); assert.ok(a.offres + b.offres + c.offres + d.offres > 0, 'une pénalité offerte');
  // Deuxième partie : un joueur s'en va en plein duel, l'ordinateur finit pour lui.
  await a.agir({ type: 'rejouer' }); await a.agir({ type: 'regler', passages: 1 }); await a.agir({ type: 'demarrer' }); const e = await a.jusqua((x) => x.phase === 'jeu', 'jeu'), T = [a, b, c, d], part = T.find((x) => x !== a && e.duel.camps.some((k) => k.id === x.id)) || d;
  part.parti = true; await part.agir({ type: 'quitter' }); const f = await a.jusqua((x) => x.phase === 'fin', 'fin sans lui', 60000); assert.ok(!f.classement.some((x) => x.id === part.id)); assert.equal(f.classement.length, 5); propre(a, b, c, d);
});
