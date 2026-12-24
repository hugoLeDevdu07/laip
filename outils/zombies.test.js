// Évasion (la distillerie) : le lieu, les murs, les règles, l'équilibre, puis des parties entières par le réseau avec 8 téléphones.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { creerLieu, voit } from '../lib/zombies-lieu.js';
import { Monde, OBJETS, POINTS, REGLES } from '../lib/zombies-monde.js';
import { adapter, GAUCHE, manche, MODES, placesDe } from '../lib/zombies-modes.js';
import { EFFETS, folle, NIVEAUX, paire } from '../lib/zombies-niveaux.js';
const { avancer, bouger, libre, porter, pousser, COURSE } = globalThis.ZombiesCorps;
const robots = (f, z = 0) => Array.from({ length: f + z }, (_, i) => ({ id: i, role: i < f ? 'fuyard' : 'chasseur', ia: () => true }));
const jouer = (o, max = 180) => { const m = new Monde(o); while (!m.fini && m.t < max) m.pas(0.05); if (!m.fini) m.conclure(true); return m; };

test('le lieu : tout est relié, deux issues par salle, une seule sortie', () => {
  for (let i = 0; i < 60; i++) {
    const P = i % 2 ? creerLieu(26, 15, 11) : creerLieu(31, 17, 16), vus = new Set([P.cellules[0]]), pile = [P.cellules[0]];
    while (pile.length) { const v = P.vois[pile.pop()]; for (let k = 0; k < v.length; k += 2) if (!vus.has(v[k])) { vus.add(v[k]); pile.push(v[k]); } }
    for (const c of [...P.coffres, P.tableau, P.porte]) assert.ok(vus.has(c.c)); assert.equal(P.coffres.length, i % 2 ? 11 : 16);
    P.salles.forEach((_, s) => assert.ok(P.portes.filter((p) => p.a === s || p.b === s).length >= 2)); assert.ok(libre(P, ...P.depart));
  }
});

test('les murs : jamais traversés, même à toute vitesse, en coin et avec un réseau haché', () => {
  for (let i = 0; i < 40; i++) {
    const P = creerLieu(26, 15, 11), p = { x: P.depart[0], y: P.depart[1] }; let a = 0;
    for (let k = 0; k < 4000; k++) {
      if (Math.random() < 0.08) a = Math.random() * 6.283; if (Math.random() < 0.1) a = Math.round(a / 0.785) * 0.785;
      const x = p.x, y = p.y, dt = Math.random() < 0.05 ? 0.25 : 0.05; // un à-coup de 250 ms
      if (k % 3) avancer(P, p, Math.cos(a), Math.sin(a), REGLES.marche, REGLES.course, dt); else bouger(P, p, Math.cos(a) * REGLES.bond * dt, Math.sin(a) * REGLES.bond * dt);
      assert.ok(libre(P, p.x, p.y), 'dans un mur'); const n = Math.ceil(Math.hypot(p.x - x, p.y - y) / 0.05);
      if (Math.hypot(p.x - x, p.y - y) < 0.3) for (let q = 1; q < n; q++) assert.ok(!P.murs.some((m) => x + (p.x - x) * q / n > m[0] && x + (p.x - x) * q / n < m[0] + m[2] && y + (p.y - y) * q / n > m[1] && y + (p.y - y) * q / n < m[1] + m[3]), 'à travers un mur');
    }
  }
});

test('le joystick : tout le cercle marche, on court en sortant, et trembler sur la limite ne fait pas courir', () => {
  const R = 90, loin = 200;
  for (let d = 8; d < R; d++) { const p = pousser(d, R, loin, false); assert.ok(!p.court && p.m >= 0.12 && p.m < COURSE, 'marche à ' + d); }
  assert.equal(pousser(5, R, loin, false).m, 0); assert.ok(pousser(45, R, loin, false).m > COURSE - 0.03, 'pleine marche dès la moitié');
  assert.ok(pousser(R, R, loin, false).court); assert.ok(pousser(R - 12, R, loin, true).court, 'la course tient'); assert.ok(!pousser(R - 20, R, loin, true).court, 'et se quitte en rentrant');
  assert.ok(pousser(50, R, 5, false).court, 'au bord de l’écran on peut courir'); assert.ok(!pousser(30, R, 5, false).court);
});

test('les règles : morsure, secours, antidote, transformation, vapeur, fusibles, sortie', () => {
  // le zombie ne doit pas être né devant la grille, où l'on pose les fuyards : il les mordrait
  const pose = (o = {}, f = 3) => { let m; do m = new Monde({ joueurs: robots(f).map((j) => ({ ...j, ia: () => false })), chasseursIA: 1, ...o }); while (Math.hypot(m.entites[f].x - m.lieu.porte.x, m.entites[f].y - m.lieu.porte.y) < 2); for (const e of m.entites) { e.sonne = 0; if (f > 2) e.objet = null; } const z = m.entites[f]; z.ia = () => false; const [x, y] = [z.x, z.y]; return { m, F: m.entites.slice(0, f), z, loin: () => { z.x = x; z.y = y; z.sonne = 0; } }; };
  const mord = ({ m, z }, e) => { z.x = e.x; z.y = e.y; z.sonne = 0; m.pas(0.01); };
  let k = pose(); mord(k, k.F[0]); assert.equal(k.F[0].etat, 'terre'); assert.ok(k.z.sonne > 1, 'le zombie savoure'); k.loin(); assert.equal(k.m.fini, null);
  k.F[1].x = k.F[0].x; k.F[1].y = k.F[0].y; for (let i = 0; i < 60; i++) k.m.pas(0.05); assert.equal(k.F[0].etat, 'actif', 'relevé'); assert.equal(k.F[1].bilan.releves, 1);
  k = pose(); k.F[0].objet = 'antidote'; mord(k, k.F[0]); assert.equal(k.F[0].etat, 'actif'); assert.equal(k.F[0].objet, null); assert.ok(k.z.sonne > 2);
  k = pose(); mord(k, k.F[0]); k.loin(); k.F[1].x = k.F[2].x = k.m.lieu.porte.x; k.F[1].y = k.F[2].y = k.m.lieu.porte.y; for (let i = 0; i < 500; i++) k.m.pas(0.05); assert.equal(k.F[0].role, 'chasseur', 'personne ne l’a relevé');
  k = pose({ contagion: false }); mord(k, k.F[0]); k.loin(); k.F[1].x = k.F[2].x = k.m.lieu.porte.x; k.F[1].y = k.F[2].y = k.m.lieu.porte.y; for (let i = 0; i < 500; i++) k.m.pas(0.05); assert.equal(k.F[0].etat, 'perdu');
  k = pose(); for (const e of k.F) mord(k, e); assert.equal(k.m.fini, 'pris', 'tous mordus : perdu');
  k = pose(); const { m, F } = k; for (let i = 0; i < m.fusibles; i++) { F[0].fusible = true; F[0].x = m.lieu.tableau.x; F[0].y = m.lieu.tableau.y; m.toucher(F[0], 0.05); } assert.equal(m.places, 3); F[0].x = m.lieu.porte.x; F[0].y = m.lieu.porte.y; m.pas(0.05); assert.equal(F[0].etat, 'actif', 'la grille n’est pas encore levée'); for (let i = 0; i < 100; i++) m.pas(0.05); assert.equal(F[0].etat, 'sauve');
  k = pose(); const v = k.m.nuages[0]; k.F[0].x = v.x; k.F[0].y = v.y; assert.ok(k.m.cache(k.F[0])); assert.ok(k.m.trouble({ x: v.x - 4, y: v.y }, { x: v.x + 4, y: v.y }), 'on ne voit pas à travers la vapeur');
  assert.equal(pose({}, 2).F[1].objet, 'antidote', 'à deux, on part avec un antidote');
});

test('les niveaux : orage, panne, tapis, conduits et Dame-Jeanne font ce qu’ils annoncent', () => {
  const pose = (effets) => { const m = new Monde({ joueurs: robots(3).map((j) => ({ ...j, ia: () => false })), chasseursIA: 1, effets }); for (const e of m.entites) { e.sonne = 0; if (e.role === 'fuyard') e.objet = null; } m.entites[3].etat = 'parti'; /* le zombie ordinaire, né au hasard, pourrait mordre */ return { m, e: m.entites[0] }; }, dure = (m, s) => { for (let i = 0; i < s * 20; i++) m.pas(0.05); };
  let { m, e } = pose(['orage']); const ev = () => m.ev.filter((v) => v[0] === 'bruit').length; m.orage.p = 0; m.bruit(e.x, e.y, REGLES.bruitCourse); assert.equal(ev(), 1); assert.equal(m.visible(e), 1); m.orage.p = 2; assert.equal(m.visible(e), EFFETS.orage.vue, 'l’éclair montre');
  m.orage.p = 3; m.bruit(e.x, e.y, REGLES.bruitCourse); assert.equal(ev(), 1, 'le tonnerre couvre les pas'); m.bruit(e.x, e.y, REGLES.bruitCoffre, true); assert.ok(ev() === 2 && m.ev.at(-1)[4] < 3, 'et presque tout un vacarme');
  ({ m, e } = pose(['panne'])); assert.ok(m.noir(e)); e.court = false; const cache = m.visible(e); e.court = true; assert.ok(cache < 1 && m.visible(e) > 1, 'courir allume la dynamo'); m.places = m.fusibles; m.rallumer(); assert.equal(m.allumees.size, m.lieu.salles.length); assert.equal(m.visible(e), 1, 'tout est rallumé');
  ({ m, e } = pose(['tapis'])); assert.ok(m.tapis.length >= 4); for (let i = 0; i < 20; i++) for (const t of pose(['tapis']).m.tapis) assert.ok(t[2] > 1 && t[3] > 1);
  const t = m.tapis[0]; e.x = t[0] + t[2] / 2; e.y = t[1] + t[3] / 2; const x = e.x, y = e.y; m.rouler(e, 0.1); const d = (t[4] ? e.y - y : e.x - x) * t[5]; assert.ok(d > 0.1 && d < 0.2, 'le tapis porte'); m.sens = -1; m.rouler(e, 0.1); assert.ok(Math.hypot(e.x - x, e.y - y) < 0.01, 'puis s’inverse');
  ({ m, e } = pose(['conduits'])); assert.equal(m.bouches.length, 4); const [a, b] = [m.bouches[0], m.bouches[m.bouches[0].vers]]; assert.equal(m.bouches[b.vers], a); e.x = a.x; e.y = a.y; e.fusible = true; dure(m, 0.6); assert.ok(Math.hypot(e.x - a.x, e.y - a.y) < 0.1, 'pas avec un fusible'); e.fusible = false; dure(m, 0.6); assert.ok(Math.hypot(e.x - b.x, e.y - b.y) < 0.1, 'recraché à l’autre bout'); assert.ok(libre(m.lieu, e.x, e.y)); dure(m, 1); assert.ok(Math.hypot(e.x - b.x, e.y - b.y) < 0.1, 'refermé, donc pas d’aller-retour');
  ({ m, e } = pose(['dame'])); const D = m.trouver('dame'); assert.ok(D.dort && !m.chasseurs().includes(D)); e.x = D.x; e.y = D.y; m.pas(0.01); assert.equal(e.etat, 'actif', 'endormie, elle ne mord pas'); e.x = m.lieu.depart[0]; e.y = m.lieu.depart[1]; for (let i = 0; i < 60 && D.dort; i++) m.bruit(e.x, e.y, REGLES.bruitCourse); assert.ok(!D.dort, 'le bruit la réveille'); D.ia = () => false; dure(m, EFFETS.dame.veille + EFFETS.dame.sursaut + 0.2); assert.ok(D.dort && m.jauge === 0, 'puis elle se rendort');
});

test('le même tapis sur le téléphone et sur le PC, et des paires toujours différentes pour la Nuit folle', () => {
  const m = new Monde({ joueurs: robots(2), effets: ['tapis'] }), t = m.tapis[0], p = { x: t[0] + t[2] / 2, y: t[1] + t[3] / 2 }, q = { ...p }; for (let i = 0; i < 10; i++) porter(m.lieu, p, [t], 1.5, 0.05); for (let i = 0; i < 30; i++) porter(m.lieu, q, [t], 1.5, 0.05 / 3); assert.ok(Math.hypot(p.x - q.x, p.y - q.y) < 0.02);
  let avant = null; for (let i = 0; i < 100; i++) { const f = folle(avant); assert.notEqual(f.cle, avant); assert.equal(new Set(f.effets).size, 2); avant = f.cle; }
});

test('rareté des objets : inverse de ce qu’ils valent', () => { for (const [k, o] of Object.entries(OBJETS)) assert.ok(o.poids * o.vaut > 14 && o.poids * o.vaut < 19, k + ' : ' + o.poids * o.vaut); });

// Les fuyards simulés sont aussi maladroits que de vraies personnes (GAUCHE) : réglé sur des joueurs IA parfaits, le jeu était presque ingagnable.
const groupe = (f, z = 0, gauche = GAUCHE) => robots(f, z).map((j) => ({ ...j, gauche: j.role === 'fuyard' ? gauche : 0 }));
test('équilibre des modes : chacun atteint à peu près la part de fuyards dehors qu’il annonce', () => {
  for (const [cle, m] of Object.entries(MODES)) {
    let s = 0; const cas = [[2, 0], [4, 0], [4, 0], [6, 0], [3, 1]], n = 60; for (let i = 0; i < n; i++) { const [f, z] = cas[i % 5]; s += jouer({ joueurs: groupe(f, z), ...manche(cle, f, z) }).sauves / f; }
    assert.ok(Math.abs(s / n - m.cible) < 0.2, `${cle} : ${Math.round(s / n * 100)} % dehors, ${Math.round(m.cible * 100)} attendus`);
  }
});

test('équilibre des lieux : chacun reste proche de la cible, seul ou à deux nouveautés', () => {
  const l = NIVEAUX.filter((n) => n.effets.length); for (const n of [...l, paire('orage+panne'), paire('tapis+dame')]) {
    let s = 0; for (let i = 0; i < 60; i++) { const [f, z] = [[2, 0], [4, 0], [3, 1], [6, 2]][i % 4]; s += jouer({ joueurs: groupe(f, z), ...manche('equilibre', f, z, n.effets) }).sauves / f; }
    assert.ok(Math.abs(s / 60 - MODES.equilibre.cible) < 0.22, `${n.cle} : ${Math.round(s / 60 * 100)} % dehors`);
  }
});

test('les modes : nombre de zombies, renforts qui arrivent un par un loin des fuyards, Fléau seul et moins rapide qu’un coureur', () => {
  for (let f = 2; f <= 8; f++) for (const [cle, max] of [['tranquille', 3], ['equilibre', 3], ['feroce', 4], ['fleau', 1]]) { const o = manche(cle, f, 0); assert.ok(o.chasseursIA >= 1 && o.chasseursIA <= max); }
  assert.equal(manche('equilibre', 4, 2).chasseursIA, 1, 'un humain remplace une IA'); assert.equal(manche('fleau', 4, 1).chasseursIA, 0); assert.equal(placesDe('fleau', 8), 1); assert.equal(placesDe('equilibre', 3), 1); assert.equal(placesDe('equilibre', 2), 0);
  const m = new Monde({ joueurs: robots(3).map((j) => ({ ...j, ia: () => false })), ...manche('renforts', 3, 0) }); for (const e of m.entites) if (e.role === 'chasseur') e.ia = () => false; const Z = () => m.chasseurs().length; assert.equal(Z(), 1); assert.equal(m.entites.length, 7);
  for (let k = 2; k <= 4; k++) { while (m.t < MODES.renforts.chaque * (k - 1) + 0.1) m.pas(0.05); assert.equal(Z(), k); const [, , x, y] = m.ev.filter((v) => v[0] === 'renfort').at(-1); for (const e of m.fuyards()) assert.ok(Math.hypot(e.x - x, e.y - y) > 6); } while (m.t < 80) m.pas(0.05); assert.equal(Z(), 4, 'jamais plus de quatre');
  for (const p of [-3, 0, 6]) for (const z of [0, 1]) { const q = new Monde({ joueurs: robots(3, z), ...manche('fleau', 3, z), pression: p }), e = q.chasseurs()[0]; e.sonne = 0; assert.ok(e.fleau && q.vitesses(e)[1] < REGLES.course && q.vitesses(e)[1] > REGLES.zombie, 'on peut le semer en courant'); }
});

test('l’adaptation : perdre trop renvoie un zombie, gagner trop le fait revenir, et un mode fixe garde les siens', () => {
  let a = {}; for (let i = 0; i < 2; i++) a = adapter(a, 0, 'equilibre'); assert.equal(a.retrait, 1, 'deux désastres suffisent'); assert.equal(manche('equilibre', 4, 0, [], a.elan, a.retrait).chasseursIA, 2);
  for (let i = 0; i < 20; i++) a = adapter(a, 0, 'equilibre'); assert.equal(a.retrait, 2); assert.equal(manche('equilibre', 4, 0, [], a.elan, 2).chasseursIA, 1, 'il en reste toujours un'); assert.equal(manche('renforts', 4, 0, [], 0, 2).renforts.max, 2);
  for (let i = 0; i < 9; i++) a = adapter(a, 1, 'equilibre'); assert.equal(a.retrait, 0); a = {}; for (let i = 0; i < 9; i++) a = adapter(a, 0, 'feroce'); assert.equal(a.retrait, 0); assert.equal(a.elan, -3);
  assert.equal(adapter({ elan: -1.9 }, 0, 'equilibre', false).retrait, 0, 'sans zombie IA, personne à renvoyer');
});

test('points : fuyards et zombies humains gagnent autant en moyenne, dans tous les modes', () => {
  for (const [cle, m] of Object.entries(MODES)) { let pf = 0, pz = 0; for (let i = 0; i < 100; i++) { const f = 2 + i % 4, z = 1, w = jouer({ joueurs: groupe(f, z), ...manche(cle, f, z) }); for (const e of w.entites) if (e.humain) e.dit === 'fuyard' ? (pf += e.points / f) : (pz += e.points / z); } assert.ok(pf / pz > 0.62 && pf / pz < 1.6, `${cle} : ${Math.round(pf / 100)} contre ${Math.round(pz / 100)}`); }
});

// ---------- réseau ----------
const PORT = 24770 + Math.floor(Math.random() * 200) * 10, base = `http://127.0.0.1:${PORT}`; let serveur, journal = '';
test.before(async () => {
  serveur = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'server.js'], { cwd: new URL('..', import.meta.url), env: { ...process.env, PARTY_DONNEES: join(mkdtempSync(join(tmpdir(), 'laip-zo-')), 'd'), PARTY_PORT: PORT, PARTY_TEMPO: '0.1', PARTY_CLAUDE: '/bin/false' } });
  serveur.stdout.on('data', (d) => (journal += d)); serveur.stderr.on('data', (d) => (journal += d));
  for (let i = 0; i < 60; i++) { try { await fetch(base); break; } catch { await new Promise((o) => setTimeout(o, 100)); } }
});
test.after(() => serveur.kill());
async function telephone(pseudo, tv) {
  const post = async (c, b, code = 200) => { const r = await fetch(base + c, { method: 'POST', headers: { 'content-type': 'application/json', 'x-jeton': t.jeton || '' }, body: JSON.stringify(b) }), j = await r.json(); assert.equal(r.status, code, c + ' ' + JSON.stringify(b) + ' : ' + JSON.stringify(j)); return j; };
  const t = { trames: 0, caches: 0, agir: (a, code) => post('/api/action', a, code) }; if (!tv) Object.assign(t, await post('/api/joueurs', { pseudo, majeur: true, boit: true, limite: 1 }));
  const stop = new AbortController(), r = await fetch(`${base}/api/flux?${tv ? 'vue=tv' : 't=' + encodeURIComponent(t.jeton)}`, { signal: stop.signal }); t.fermer = () => stop.abort();
  (async () => { let s = ''; const d = new TextDecoder(); try { for await (const x of r.body) { s += d.decode(x, { stream: true }); let i; while ((i = s.indexOf('\n\n')) >= 0) { const l = s.slice(0, i); s = s.slice(i + 2); if (!l.startsWith('data: ')) continue; const m = JSON.parse(l.slice(6)); if (m.type === 'trame' && !m.raz) { t.trames++; t.trame = m; if (m.e.some((e) => e[0] < 0)) t.caches++; } if (m.type === 'etat') t.etat = m; } } } catch { /* fermé */ } })();
  t.jusqua = async (f, quoi, ms = 30000) => { const fin = Date.now() + ms; while (Date.now() < fin) { if (t.etat && f(t.etat)) return t.etat; await new Promise((o) => setTimeout(o, 15)); } assert.fail('jamais arrivé : ' + quoi + ' ; ' + JSON.stringify(t.etat && t.etat.salon).slice(0, 500) + journal.slice(-600)); };
  return t;
}
test('une partie complète à 8 : camps choisis, télé, déconnexion, résultats et historique', { timeout: 90000 }, async () => {
  const T = []; for (let i = 0; i < 8; i++) T.push(await telephone('Zo' + i)); const tv = await telephone('', true), [a, b, c] = T;
  await a.agir({ type: 'creer', jeu: 'zombies' }); const s = (await a.jusqua((e) => e.salon, 'salon')).salon.id; await a.agir({ type: 'jeu', v: { camp: 'zombie' } }, 400);
  for (const t of T.slice(1)) await t.agir({ type: 'rejoindre', salon: s }); await a.agir({ type: 'bot' }, 400);
  await b.agir({ type: 'jeu', v: { camp: 'zombie' } }); await a.agir({ type: 'jeu', v: { camp: 'zombie', id: c.moi.id } }); await c.agir({ type: 'jeu', v: { camp: 'fuyard', id: b.moi.id } }, 400); await b.agir({ type: 'regler', tours: 5 }, 403);
  await a.agir({ type: 'regler', tours: 1, duree: 'court', alcool: true, chasse: 'constructor' }); await a.jusqua((e) => e.salon.fuite.tours === 1 && e.salon.fuite.chasse === 'equilibre' && e.salon.joueurs.filter((j) => j.camp === 'zombie').length === 2, 'réglages');
  await a.agir({ type: 'demarrer' }); const m = (await a.jusqua((e) => e.salon.phase === 'annonce', 'annonce')).salon.monde; assert.equal(m.entites.filter((e) => !e.humain).length, 1, 'deux humains remplacent deux IA'); assert.ok(!JSON.stringify(m.plan).includes('contient'), 'le contenu des coffres reste secret');
  for (const t of T) await t.agir({ type: 'pret' }); await a.jusqua((e) => e.salon.phase === 'jeu', 'jeu');
  T[7].fermer(); let n = 0; const doigts = setInterval(() => { n++; for (const t of T.slice(0, 7)) { const g = Math.random() * 6.28; t.agir({ type: 'jeu', v: { x: Math.cos(g) * 100, y: Math.sin(g) * 100, n } }).catch(() => {}); } }, 60);
  await a.agir({ type: 'jeu', v: { x: 'a', y: null, n: 1e9 } }); await a.agir({ type: 'jeu', v: null });
  const f = await a.jusqua((e) => e.salon.phase === 'bilan', 'bilan', 40000); clearInterval(doigts); const L = f.salon.resultat.lignes; assert.equal(Object.keys(L).length, 8);
  const tri = Object.values(L).sort((x, y) => y.points - x.points); assert.equal(tri[0].place, 1); for (let i = 1; i < 8; i++) assert.ok(tri[i].place >= tri[i - 1].place, 'le classement suit les points affichés');
  for (const v of f.salon.verres) assert.equal(L[v.id].ok, false, 'seul le camp perdant est pénalisé'); assert.ok(tv.trames > 20 && a.trames > 20);
  await a.jusqua((e) => e.salon.phase === 'fin', 'fin'); const p = await (await fetch(base + '/api/joueurs/' + a.moi.id)).json(); assert.equal(p.historique[0].jeu, 'zombies'); assert.ok(p.journal[0].texte);
  assert.ok(!/Erreur dans la partie/.test(journal), journal); T.concat(tv).forEach((t) => t.fermer());
});
test('au hasard : chacun son tour chez les zombies, puis pause, rejouer et retour à La Bête', { timeout: 90000 }, async () => {
  const T = []; for (let i = 0; i < 3; i++) T.push(await telephone('Ha' + i)); const [a] = T; await a.agir({ type: 'creer', jeu: 'zombies' }); const s = (await a.jusqua((e) => e.salon, 'salon')).salon.id; for (const t of T.slice(1)) await t.agir({ type: 'rejoindre', salon: s });
  await a.agir({ type: 'regler', mode: 'hasard', tires: 4, tours: 3, duree: 'court' }); await T[1].agir({ type: 'jeu', v: { camp: 'zombie' } }, 400); await a.agir({ type: 'demarrer' }); const vus = [], lieux = [];
  for (let i = 1; i <= 3; i++) {
    const e = await a.jusqua((x) => x.salon.phase === 'annonce' && x.salon.manche === i, 'manche ' + i, 40000), z = e.salon.joueurs.filter((j) => j.camp === 'zombie'); assert.equal(z.length, 1); vus.push(z[0].id); lieux.push(e.salon.monde.niveau.cle); for (const t of T) await t.agir({ type: 'pret' });
    if (i === 1) { await a.jusqua((x) => x.salon.phase === 'jeu', 'jeu'); await a.agir({ type: 'pause' }); await a.jusqua((x) => x.salon.pause, 'pause'); const n = a.trames; await new Promise((o) => setTimeout(o, 150)); assert.ok(a.trames - n < 3, 'tout s’arrête'); await a.agir({ type: 'pause' }); }
  }
  assert.equal(new Set(vus).size, 3, 'chacun a été zombie une fois'); assert.deepEqual(lieux, ['distillerie', 'orage', 'panne'], 'la grande nuit visite les lieux dans l’ordre'); await a.jusqua((x) => x.salon.phase === 'fin', 'fin', 40000); await a.agir({ type: 'rejouer' }); await a.jusqua((x) => x.salon.phase === 'attente' && x.salon.joueurs.every((j) => j.camp === 'fuyard'), 'attente'); assert.equal(a.etat.salon.lieux[a.etat.salon.suite].cle, 'tapis', 'la partie suivante reprend la nuit où elle en était');
  await a.agir({ type: 'regler', jeu: 'bete' }); await a.jusqua((x) => x.salon.jeu === 'bete' && x.salon.nomJeu === 'La Bête', 'La Bête'); T.forEach((t) => t.fermer());
});
