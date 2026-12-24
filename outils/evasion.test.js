// Labyrinthe (identifiant interne « evasion ») : le labyrinthe, les règles, l'équilibre, puis des parties entières par le réseau avec 8 téléphones.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import vm from 'node:vm';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { BONUS, creerCarte, Monde, pressionJuste } from '../lib/evasion-monde.js';

const robots = (f, z = 0) => Array.from({ length: f + z }, (_, i) => ({ id: i, role: i < f ? 'fuyard' : 'chasseur', ia: () => true }));
const jouer = (o, max = 150) => { const m = new Monde(o); while (!m.fini && m.t < max) m.pas(0.05); if (!m.fini) m.conclure(true); return m; };

test('labyrinthes : tout est relié, aucun cul-de-sac, une seule sortie au bord', () => {
  for (let i = 0; i < 60; i++) for (const [L, H] of [[15, 9], [17, 10], [21, 12]]) {
    const k = creerCarte(L, H);
    for (let c = 0; c < k.N; c++) { assert.ok(k.d(0, c) < 255); assert.ok(k.sorties(c).length >= 2); for (const d of k.sorties(c)) assert.ok(k.ouvert[k.voisin(c, d)] & (1 << ((d + 2) % 4))); }
  }
  const m = new Monde({ joueurs: robots(2) }); assert.equal(m.carte.voisin(m.sortie.c, m.sortie.d), -1); assert.equal(m.entites.filter((e) => e.monstre).length, 4);
});

test('règles : contact, bouclier, cape, revanche, cœur, contagion, sortie', () => {
  const pose = (o = {}) => { const m = new Monde({ joueurs: robots(2).map((j) => ({ ...j, ia: () => false })), chasseursIA: 2, ...o }), [f, g, h, h2] = m.entites; for (const e of m.entites) e.assomme = 0; h2.assomme = 999; h2.c = g.c === 0 ? 5 : 0; m.bonus = []; return { m, f, g, h }; };
  const choc = ({ m, f, h }) => { h.c = f.c; h.prog = 0; m.pas(0.001); };
  let x = pose(); choc(x); assert.equal(x.f.etat, 'pris'); assert.equal(x.m.fini, null, 'il reste un fuyard'); x.h.c = x.g.c; x.h.prog = 0; x.m.pas(0.001); assert.equal(x.m.fini, 'pris', 'tous pris : perdu');
  x = pose(); x.f.bouclier = true; choc(x); assert.equal(x.f.etat, 'actif'); assert.equal(x.f.bouclier, false); assert.ok(x.h.assomme > 2);
  x = pose(); x.f.objet = 'cape'; x.m.utiliser(0); choc(x); assert.equal(x.f.etat, 'actif');
  x = pose(); x.f.objet = 'revanche'; x.m.utiliser(0); choc(x); assert.equal(x.f.croques, 1); assert.equal(x.h.c, x.m.repaire);
  x = pose(); choc(x); x.h.c = x.m.repaire; x.h.assomme = 99; x.m.bonus = [{ type: 'coeur', c: x.g.c }]; x.m.ramasser(x.g); assert.equal(x.f.etat, 'actif'); assert.equal(x.g.liberes, 1);
  x = pose({ contagion: true }); choc(x); assert.equal(x.f.role, 'chasseur'); assert.equal(x.f.etat, 'actif');
  x = pose(); x.m.sortie.ouverte = false; x.g.c = x.m.sortie.c; x.m.ramasser(x.g); assert.equal(x.g.etat, 'actif', 'porte fermée'); x.m.sortie.ouverte = true; x.m.ramasser(x.g); assert.equal(x.g.etat, 'sauve');
  choc(x); assert.equal(x.m.fini, 'evasion', 'un seul évadé suffit à gagner');
});

test('équilibre : environ une chance sur deux partout, et le niveau choisi se sent', () => {
  const taux = (f, z, ecart, n = 160) => { let v = 0; for (let i = 0; i < n; i++) v += jouer({ joueurs: robots(f, z), pression: pressionJuste(f, z, 4) + ecart, maladresse: 0.15 }).fini === 'evasion'; return v / n; };
  const l = {}; for (const [f, z] of [[2, 0], [4, 0], [8, 0], [3, 1], [6, 2], [5, 3]]) { l[`${f} fuyards, ${z} zombies`] = taux(f, z, 0); }
  console.log(l); for (const k in l) assert.ok(l[k] > 0.28 && l[k] < 0.72, k + ' : ' + l[k]);
  assert.ok(taux(4, 0, -0.45) > taux(4, 0, 0.45) + 0.1);
});

test('rareté des bonus : inverse de ce qu’ils valent', () => {
  for (const [k, b] of Object.entries(BONUS)) if (k !== 'coeur') assert.ok(b.poids * b.vaut > 11 && b.poids * b.vaut < 15.5, k + ' : ' + b.poids * b.vaut);
});

// ---------- ce que dessinent les écrans ----------
test('affichage : jamais à travers un mur, et le téléphone prévoit comme le serveur', () => {
  const page = {}; page.window = page; vm.runInNewContext(readFileSync(new URL('../public/evasion.js', import.meta.url), 'utf8'), page);
  let prevus = 0, justes = 0, retards = 0, visible = 0;
  for (let k = 0; k < 12; k++) {
    const m = new Monde({ pression: 0.5, joueurs: robots(2, 1).map((j) => ({ ...j, ia: () => j.id === 1 })) }), T = page.EvTrajet(m.carte.L, m.carte.H, m.carte.ouvert), a = (x) => Math.round(x * 100);
    const trame = () => m.entites.map((e) => { const [x, y] = m.xy(e); return [a(x), a(y), e.dir, 0, 0, 0, 0, 0, e.monstre ? e.suite : e.voeu, e.etat !== 'actif' || m.fige(e) ? 0 : a(m.vitesse(e)), e.n]; });
    let vu = trame(), montre = vu.map(() => null);
    while (!m.fini && m.t < 40) {
      for (const id of [0, 2]) if (Math.random() < 0.15) m.diriger(id, Math.floor(Math.random() * 4));
      const avant = trame(), etats = m.entites.map((e) => e.etat + e.captures); m.pas(0.05); const apres = trame();
      m.entites.forEach((e, i) => {
        if (i === 1 || !avant[i][9] || etats[i] !== e.etat + e.captures) return; // l'ordinateur, les immobiles, les pris
        const p = T.ou(T.prevoir(avant[i], 50, e.monstre)); prevus++; justes += Math.hypot(p[0] - apres[i][0] / 100, p[1] - apres[i][1] / 100) < 0.05;
      });
      if (Math.random() < 0.4) continue; // image perdue sur le Wi-Fi
      apres.forEach((e, i) => {
        for (const u of [0.25, 0.5, 0.75]) assert.ok(T.dedans(T.entre([vu[i][0] / 100, vu[i][1] / 100], [e[0] / 100, e[1] / 100], u)) < 0.011, 'interpolation dans un mur');
        for (const ms of [40, 57, 74]) { montre[i] = T.suivre(montre[i], T.prevoir(e, ms, i > 2, []), 0.017); assert.ok(T.dedans(montre[i]) < 0.011, 'prévision dans un mur'); }
      });
      vu = apres;
    }
  }
  assert.ok(justes / prevus > 0.97, `prévisions justes : ${justes} sur ${prevus}`);
});

test('mauvais Wi-Fi : horloge, pertes, trou du PC, jamais dans un mur et retour sur la position du serveur', () => {
  const page = {}; page.window = page; vm.runInNewContext(readFileSync(new URL('../public/evasion.js', import.meta.url), 'utf8'), page);
  for (let k = 0; k < 10; k++) {
    const m = new Monde({ chasseursIA: 0, joueurs: robots(2).map((j) => ({ ...j, ia: () => false })) }), T = page.EvTrajet(m.carte.L, m.carte.H, m.carte.ouvert), S = page.EvSuivi(T, 0, [false, false], false), a = (x) => Math.round(x * 100);
    m.clesTotal = 999; const bas = [], haut = []; let der = 0, derH = 0, n = 0, trou = 0, p;
    for (let t = 0; t < 20000; t += 10) {
      while (haut.length && haut[0].t <= t) { const { g } = haut.shift(); m.diriger(0, g.d, g.n); }
      if (t === 8000) trou = 8400; // le PC se fige 400 ms : son horloge prend du retard sur celle du téléphone
      if (t % 50 === 0 && t >= trou) { m.pas(0.05); if (Math.random() > 0.3 || t > 18500) { der = Math.max(der, t + 30 + Math.random() * 90, t > 12000 && t < 13500 ? 13500 : 0); bas.push({ t: der, x: { t: Math.round(m.t * 1000), e: m.entites.map((e) => { const [x, y] = m.xy(e); return [a(x), a(y), e.dir, 0, 0, 0, 0, 0, e.voeu, a(m.vitesse(e)), e.n, 0]; }) } }); } }
      while (bas.length && bas[0].t <= t) S.recevoir(bas.shift().x, t);
      if (t % 20 || t < 300) continue;
      p = S.placer(t, 0.02)[0]; assert.ok(T.dedans(p) < 0.011, 'dans un mur');
      if (Math.random() < 0.06 && t < 17000) { const g = S.vouloir(Math.floor(Math.random() * 4), ++n, t); derH = Math.max(derH, t + 30 + Math.random() * 90); haut.push({ t: derH, g }); }
    }
    const [x, y] = m.xy(m.entites[0]), ecart = T.chemin(p, [x, y], 9); assert.ok(ecart && ecart.l < 1, 'écart avec le serveur : ' + (ecart && ecart.l)); // au plus le chemin fait pendant un aller-retour
  }
});

// ---------- réseau ----------
const PORT = 21770 + Math.floor(Math.random() * 200) * 10, base = `http://127.0.0.1:${PORT}`; let serveur, journal = '';
test.before(async () => {
  serveur = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'server.js'], { cwd: new URL('..', import.meta.url), env: { ...process.env, PARTY_DONNEES: join(mkdtempSync(join(tmpdir(), 'laip-ev-')), 'd'), PARTY_PORT: PORT, PARTY_TEMPO: '0.1', PARTY_CLAUDE: '/bin/false' } });
  serveur.stdout.on('data', (d) => (journal += d)); serveur.stderr.on('data', (d) => (journal += d));
  for (let i = 0; i < 80; i++) { try { await fetch(base); break; } catch { await new Promise((o) => setTimeout(o, 100)); } }
});
test.after(() => serveur.kill());
async function poster(chemin, corps, jeton, code = 200) {
  const r = await fetch(base + chemin, { method: 'POST', headers: { 'content-type': 'application/json', 'x-jeton': jeton || '' }, body: JSON.stringify(corps) }), j = await r.json();
  assert.equal(r.status, code, JSON.stringify(corps) + ' → ' + JSON.stringify(j)); return j;
}
async function telephone(pseudo, options = {}) {
  const { jeton, moi } = await poster('/api/joueurs', { pseudo, emoji: '🦊', couleur: '#ff6a4d', ...options }), t = { jeton, moi, etat: null, trames: 0, ev: new Set(), phases: new Set(), erreur: null }, coupe = new AbortController();
  t.agir = (a, code) => poster('/api/action', a, jeton, code); t.fermer = () => coupe.abort();
  const r = await fetch(base + '/api/flux?t=' + jeton, { signal: coupe.signal }); let n = 0, vu = null;
  (async () => {
    let s = ''; const dec = new TextDecoder();
    try { for await (const c of r.body) { s += dec.decode(c, { stream: true }); let i; while ((i = s.indexOf('\n\n')) >= 0) {
      const l = s.slice(0, i); s = s.slice(i + 2); if (!l.startsWith('data: ')) continue; const m = JSON.parse(l.slice(6));
      if (m.type === 'trame' && m.e) { t.trames++; m.ev.forEach((v) => t.ev.add(v[0])); if (t.trames % 4 === 0) { t.agir({ type: 'jeu', v: { d: Math.floor(Math.random() * 4), n: ++n } }).catch((e) => (t.erreur = e)); if (t.trames % 20 === 0) t.agir({ type: 'jeu', v: { u: 1 } }).catch((e) => (t.erreur = e)); } }
      if (m.type === 'etat') { t.etat = m; const x = m.salon; if (x && x.monde && x.monde.n) t.monde = x.monde.n; if (x) { t.phases.add(x.phase); if (['annonce', 'bilan'].includes(x.phase) && vu !== x.cle && !t.passif) { vu = x.cle; t.agir({ type: 'pret' }).catch((e) => (t.erreur = e)); } } }
    } } } catch (e) { if (e.name !== 'AbortError') t.erreur = e; }
  })();
  t.jusqua = async (f, quoi) => { for (let i = 0; i < 1500; i++) { if (t.etat && f(t.etat)) return t.etat; await new Promise((o) => setTimeout(o, 30)); } assert.fail('attente trop longue : ' + quoi + ' ' + (t.etat.salon && t.etat.salon.phase) + journal.slice(-800)); };
  return t;
}

test('8 téléphones, camps choisis, manches, gages, historique, changement de jeu', { timeout: 240000 }, async () => {
  const T = []; for (let i = 0; i < 8; i++) T.push(await telephone('J' + i, i < 2 ? { majeur: true, boit: true } : {})); const [a, b, c] = T;
  await a.agir({ type: 'creer', jeu: 'bete' }); const { salons: [s] } = await b.jusqua((e) => e.salons.length, 'salon');
  await b.agir({ type: 'rejoindre', salon: s.id });
  await a.agir({ type: 'regler', jeu: 'evasion' }); await a.agir({ type: 'regler', jeu: 'constructor' }); await a.agir({ type: 'jeu', v: { camp: 'zombie' } }, 400); // à deux, pas de zombie
  for (const x of T.slice(2)) await x.agir({ type: 'rejoindre', salon: s.id });
  await assert.rejects(telephone('Neuf').then((x) => x.agir({ type: 'rejoindre', salon: s.id }).finally(x.fermer)), /8 au maximum/);
  await c.agir({ type: 'jeu', v: { camp: 'zombie' } }); await c.agir({ type: 'jeu', v: { camp: 'zombie', id: b.moi.id } }, 400); await a.agir({ type: 'jeu', v: { camp: 'zombie', id: b.moi.id } });
  await a.agir({ type: 'regler', tours: 3, tournent: true, alcool: true, duree: 'court', chasseurs: 4 });
  await a.jusqua((e) => e.salon.evasion && e.salon.evasion.tours === 3 && e.salon.joueurs.filter((j) => j.camp === 'zombie').length === 2, 'réglages');
  await a.agir({ type: 'demarrer' }); await a.jusqua((e) => e.salon.phase === 'jeu', 'jeu');
  await a.agir({ type: 'pause' }); await a.jusqua((e) => e.salon.pause, 'pause'); const n = a.trames; await new Promise((o) => setTimeout(o, 200)); assert.ok(a.trames - n <= 1, 'la pause fige le monde'); await a.agir({ type: 'pause' });
  T[7].fermer(); // un téléphone coupé en pleine partie : l'ordinateur prend le relais
  await T[6].agir({ type: 'quitter' });
  const e = await a.jusqua((x) => x.salon.phase === 'fin', 'fin');
  assert.equal(e.salon.manche, 3); assert.equal(e.salon.classement.length, 7); assert.ok(e.salon.classement.every((x) => x.place >= 1 && Number.isInteger(x.pos)));
  assert.ok(e.salon.joueurs.every((j) => j.gorgees <= 3 && (['J0', 'J1'].includes(j.nom) || !j.gorgees)), 'seuls les adultes volontaires boivent');
  for (const p of ['annonce', 'jeu', 'arret', 'bilan', 'fin']) assert.ok(a.phases.has(p), p); assert.ok(a.ev.has('piece')); assert.ok(a.trames > 60, 'trames : ' + a.trames);
  const p = await (await fetch(base + '/api/joueurs/' + a.moi.id)).json(); assert.equal(p.parties, 1); assert.equal(p.historique[0].jeu, 'evasion'); assert.equal((await (await fetch(base + '/api/accueil')).json()).jeux.find((j) => j.id === 'evasion').nom, 'Labyrinthe');
  // Rejouer avec contagion, un joueur IA, puis retour à la Bête sans changer de salon.
  const vieux = a.monde; await a.agir({ type: 'rejouer' }); await a.agir({ type: 'regler', contagion: true, tours: 1, niveau: 'tresdoux' }); await a.agir({ type: 'demarrer' });
  await a.jusqua((x) => x.salon.phase === 'jeu', 'jeu 2'); assert.equal(a.etat.salon.evasion.niveau, 'tresdoux'); assert.ok(vieux && a.monde !== vieux, 'un nouveau labyrinthe a un nouveau numéro'); await a.jusqua((x) => x.salon.phase === 'fin', 'fin 2');
  await a.agir({ type: 'rejouer' }); await a.agir({ type: 'regler', jeu: 'bete' }); await a.agir({ type: 'demarrer' }); await a.jusqua((x) => x.salon.phase === 'tour' && x.salon.jeu === 'bete', 'la Bête');
  for (const x of T.slice(0, 6)) assert.equal(x.erreur, null); for (const x of T) x.fermer();
  assert.ok(!/Erreur dans la partie|TypeError|ReferenceError/.test(journal), journal);
});
