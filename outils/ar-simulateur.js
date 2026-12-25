// Fait jouer la vraie application LAIP AR, dans le simulateur d'un Mac, contre le vrai serveur : les quatre jeux, du calage au podium, avec des images.
// Usage : node outils/ar-simulateur.js <id du simulateur> <dossier des images> [jeux]     Lancé par .github/workflows/ios.yml. Ni caméra ni lidar ici.
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [appareil, sortie, voulus = 'lave,traque,tresor,minuscules'] = process.argv.slice(2), PORT = 28711, base = `http://127.0.0.1:${PORT}`, dors = (ms) => new Promise((o) => setTimeout(o, ms));
mkdirSync(sortie, { recursive: true }); let journal = '';
const serveur = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'server.js'], { cwd: new URL('..', import.meta.url), env: { ...process.env, PARTY_DONNEES: join(mkdtempSync(join(tmpdir(), 'laip-sim-')), 'd'), PARTY_PORT: PORT, PARTY_CLAUDE: '/bin/false' } });
for (const f of [serveur.stdout, serveur.stderr]) f.on('data', (d) => (journal += d));
const simctl = (...a) => execFileSync('xcrun', ['simctl', ...a], { stdio: ['ignore', 'pipe', 'pipe'], timeout: 90000 }).toString();
const image = (nom) => { try { simctl('io', appareil, 'screenshot', '--type=jpeg', join(sortie, nom + '.jpg')); console.log('  image', nom); } catch (e) { console.log('  image ratée', nom, e.message); } };
// Une image de jeu montre-t-elle quelque chose ? Sinon le milieu de l'écran n'a que la couleur du vide (Simulation.swift). Un jeu invisible marque quand même des points.
function vide(nom) {
  const bmp = join(tmpdir(), 'laip-image.bmp'); execFileSync('sips', ['-z', '200', '92', '-s', 'format', 'bmp', join(sortie, nom + '.jpg'), '--out', bmp], { stdio: 'ignore' });
  const b = readFileSync(bmp), debut = b.readUInt32LE(10), l = b.readInt32LE(18), hh = b.readInt32LE(22), h = Math.abs(hh), o = b.readUInt16LE(28) / 8, pas = Math.ceil(l * o / 4) * 4; let plein = 0, n = 0;
  for (let y = Math.floor(h * 0.2); y < h * 0.6; y++) for (let x = 0; x < l; x++) { const i = debut + (hh > 0 ? h - 1 - y : y) * pas + x * o; n++; if (Math.abs(b[i] - 43) + Math.abs(b[i + 1] - 38) + Math.abs(b[i + 2] - 33) > 40) plein++; }
  return plein / n < 0.3;
}
// Une capture d'écran fige ce programme plusieurs secondes : le serveur ferme alors la connexion en attente, et la réutiliser échoue. Une connexion par appel.
const poster = async (chemin, corps, jeton = '') => { const r = await fetch(base + chemin, { method: 'POST', headers: { connection: 'close', 'content-type': 'application/json', 'x-jeton': jeton }, body: JSON.stringify(corps) }), j = await r.json(); if (!r.ok) throw new Error(j.erreur); return j; };
let echecs = 0; const verifier = (ok, quoi) => { console.log(ok ? '  ✔' : '  ✖', quoi); if (!ok) echecs++; };

try {
  for (let i = 0; i < 100; i++) { try { await fetch(base); break; } catch { await dors(100); } }
  const { jeton, moi } = await poster('/api/joueurs', { pseudo: 'Testeur', emoji: '🦊', couleur: '#ff6a4d' }), agir = (a) => poster('/api/action', a, jeton);
  let etat = null, trame = null, bouge = new Set(), points = 0; const vues = new Set();
  // Où est l'iPhone et ce qu'il a marqué, lu à chaque trame : une capture d'écran peut prendre dix secondes.
  const suivre = () => { const s = etat?.salon; if (!s?.monde) return; const c = s.jeu === 'minuscules' ? trame.g[s.monde.geants.findIndex((g) => g[0] === s.moi.id)] : trame.c?.[0] || trame.w?.[0] || trame.k?.[0]; if (!c) return; bouge.add(`${Math.round(c[0] / 20)}`); if (s.jeu !== 'tresor') points = Math.max(points, c[{ traque: 7, minuscules: 8 }[s.jeu] || 4]); };
  const coupe = new AbortController(), r = await fetch(`${base}/api/flux?t=${jeton}`, { signal: coupe.signal });
  (async () => { let s = ''; const dec = new TextDecoder(); try { for await (const c of r.body) { s += dec.decode(c, { stream: true }); let i; while ((i = s.indexOf('\n\n')) >= 0) { const l = s.slice(0, i); s = s.slice(i + 2); if (!l.startsWith('data: ')) continue; const m = JSON.parse(l.slice(6)); if (m.type === 'etat') etat = m; if (m.type === 'trame') trame = m.raz ? null : m; if (m.type === 'etat' && m.salon) vues.add(m.salon.phase); if (trame) suivre(); } } } catch { /* fin */ } })();
  const jusqua = async (f, s, quoi) => { for (let i = 0; i < s * 10; i++) { if (f()) return true; await dors(100); } verifier(false, `attente trop longue : ${quoi}, phase ${etat?.salon?.phase}`); return false; };
  // La Nuit des Minuscules demande une deuxième personne, sans l'application : c'est avec elle que l'iPhone change de mains.
  let autre = null; const inviter = async () => { const { jeton: t } = await poster('/api/joueurs', { pseudo: 'Voisin', emoji: '🐼', couleur: '#ffc94a' }), f = await fetch(`${base}/api/flux?t=${t}`, { signal: coupe.signal }); (async () => { try { for await (const c of f.body) void c; } catch { /* fin */ } })(); autre = (a) => poster('/api/action', a, t); };
  const pret = async (phase) => { if (etat.salon?.phase !== phase) return; await agir({ type: 'pret' }).catch(() => {}); if (autre) await autre({ type: 'pret' }).catch(() => {}); };
  // Un simulateur tout juste démarré peut mettre plus d'une minute à ouvrir sa première application.
  const lancer = (...a) => { for (let k = 0; ; k++) try { return simctl('launch', '--terminate-running-process', appareil, 'laip.ar', ...a); } catch (e) { if (e.code !== 'ETIMEDOUT' || k === 2) throw e; console.log('  simulateur lent, on relance'); } };
  lancer(); await dors(6000); image('0-connexion'); lancer('-serveur', base, '-jeton', jeton); await jusqua(() => etat, 10, 'état'); await dors(4000); image('0-attente');
  for (const jeu of voulus.split(',')) {
    console.log(jeu); await agir({ type: 'creer', jeu }); await jusqua(() => etat.salon?.jeu === jeu, 10, 'salon'); await agir({ type: 'regler', duree: 'court' }); await agir({ type: 'bot' }); await agir({ type: 'bot' }); if (jeu === 'minuscules') { await inviter(); await autre({ type: 'rejoindre', salon: etat.salon.id }); }
    if (!await jusqua(() => etat.salon.joueurs.some((j) => j.id === moi.id && j.cale), 30, 'l’application se cale')) continue; await dors(1500); image(jeu + '-1-salle'); await agir({ type: 'demarrer' });
    if (!await jusqua(() => etat.salon.pretAJouer, 30, 'le plan arrive')) continue; await dors(1500); verifier(etat.salon.plan.m2 > 10, `plan de ${etat.salon.plan.m2} m²`); image(jeu + '-2-plan'); await agir({ type: 'pret' }); await dors(2500); image(jeu + '-3-annonce');
    let n = 0, bilan = false, vides = 0, caches = 0; bouge = new Set(); points = 0; vues.clear(); const fin = Date.now() + 420000;
    while (etat.salon.phase !== 'fin' && Date.now() < fin) {
      const s = etat.salon; if (s.phase === 'annonce') await pret('annonce'); if (s.phase === 'echange') { await dors(1200); image(jeu + '-7-echange'); await pret('echange'); }
      if (jeu === 'tresor' && trame && s.monde?.moi === 'cache') caches = Math.max(caches, trame.n);
      if (s.phase === 'jeu' && trame) { if (n < 14 && s.manche <= 2) { const nom = `${jeu}-4-jeu-${String(++n).padStart(2, '0')}`; image(nom); if (vide(nom)) vides++; await dors(jeu === 'traque' ? 4500 : jeu === 'minuscules' ? 6000 : 2600); }
      } else if (s.phase === 'bilan') { if (!bilan) { bilan = true; await dors(1200); image(jeu + '-5-bilan'); } await pret('bilan'); }
      await dors(300);
    }
    verifier(n > 0 && vides <= n * 0.2, `on voit le jeu (${n - vides} images sur ${n})`); verifier(etat.salon.phase === 'fin', 'la partie va au bout'); verifier(bouge.size > 2, `l’iPhone bouge sur le plan (${bouge.size} colonnes)`); verifier(jeu === 'tresor' ? caches > 0 : points > 0, jeu === 'tresor' ? 'il cache lui-même le trésor' : `il marque des points (${points})`);
    await dors(1000); image(jeu + '-6-podium'); verifier(simctl('spawn', appareil, 'launchctl', 'list').includes('laip.ar'), 'l’application tourne encore'); if (jeu === 'minuscules') { verifier(vues.has('echange'), 'l’iPhone change de mains'); await autre({ type: 'quitter' }); autre = null; } await agir({ type: 'quitter' }); await jusqua(() => !etat.salon, 10, 'sortie'); trame = null;
  }
  // Fermer et rouvrir sans attendre : la pièce doit se voir à chaque fois. Une ouverture sur quatre restait vide avec une vue neuve par partie.
  if (voulus.includes('traque')) {
    let vides = 0, n = 0; console.log('réouvertures');
    for (let k = 0; k < 10; k++) {
      await agir({ type: 'creer', jeu: 'traque' }); await agir({ type: 'bot' }); if (!await jusqua(() => etat.salon?.joueurs.some((j) => j.id === moi.id && j.cale), 30, 'calé')) break; await agir({ type: 'demarrer' }); if (!await jusqua(() => etat.salon.pretAJouer, 30, 'plan')) break;
      await dors(1500); const nom = `rouvre-${k}`; image(nom); n++; if (vide(nom)) vides++; await agir({ type: 'quitter' }); await jusqua(() => !etat.salon, 10, 'sortie');
    }
    verifier(n === 10 && !vides, `la pièce se voit à chaque ouverture (${n - vides} sur 10)`);
  }
  verifier(!/Erreur dans la partie/.test(journal), 'aucune erreur sur le serveur'); coupe.abort();
} catch (e) { console.error(e); echecs++; } finally { serveur.kill(); }
if (echecs) console.log(journal.slice(-3000)); process.exit(echecs ? 1 : 0);
