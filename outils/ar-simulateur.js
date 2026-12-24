// Fait jouer la vraie application LAIP AR, dans le simulateur d'un Mac, contre le vrai serveur : les trois jeux, du calage au podium, avec des images.
// Usage : node outils/ar-simulateur.js <id du simulateur> <dossier des images> [jeux]     Lancé par .github/workflows/ios.yml. Ni caméra ni lidar ici.
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [appareil, sortie, voulus = 'lave,traque,tresor'] = process.argv.slice(2), PORT = 28711, base = `http://127.0.0.1:${PORT}`, dors = (ms) => new Promise((o) => setTimeout(o, ms));
mkdirSync(sortie, { recursive: true }); let journal = '';
const serveur = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'server.js'], { cwd: new URL('..', import.meta.url), env: { ...process.env, PARTY_DONNEES: join(mkdtempSync(join(tmpdir(), 'laip-sim-')), 'd'), PARTY_PORT: PORT, PARTY_CLAUDE: '/bin/false' } });
for (const f of [serveur.stdout, serveur.stderr]) f.on('data', (d) => (journal += d));
const simctl = (...a) => execFileSync('xcrun', ['simctl', ...a], { stdio: ['ignore', 'pipe', 'pipe'], timeout: 90000 }).toString();
const image = (nom) => { try { simctl('io', appareil, 'screenshot', '--type=jpeg', join(sortie, nom + '.jpg')); console.log('  image', nom); } catch (e) { console.log('  image ratée', nom, e.message); } };
const poster = async (chemin, corps, jeton = '') => { const r = await fetch(base + chemin, { method: 'POST', headers: { 'content-type': 'application/json', 'x-jeton': jeton }, body: JSON.stringify(corps) }), j = await r.json(); if (!r.ok) throw new Error(j.erreur); return j; };
let echecs = 0; const verifier = (ok, quoi) => { console.log(ok ? '  ✔' : '  ✖', quoi); if (!ok) echecs++; };

try {
  for (let i = 0; i < 100; i++) { try { await fetch(base); break; } catch { await dors(100); } }
  const { jeton, moi } = await poster('/api/joueurs', { pseudo: 'Testeur', emoji: '🦊', couleur: '#ff6a4d' }), agir = (a) => poster('/api/action', a, jeton);
  let etat = null, trame = null; const coupe = new AbortController(), r = await fetch(`${base}/api/flux?t=${jeton}`, { signal: coupe.signal });
  (async () => { let s = ''; const dec = new TextDecoder(); try { for await (const c of r.body) { s += dec.decode(c, { stream: true }); let i; while ((i = s.indexOf('\n\n')) >= 0) { const l = s.slice(0, i); s = s.slice(i + 2); if (!l.startsWith('data: ')) continue; const m = JSON.parse(l.slice(6)); if (m.type === 'etat') etat = m; if (m.type === 'trame') trame = m.raz ? null : m; } } } catch { /* fin */ } })();
  const jusqua = async (f, s, quoi) => { for (let i = 0; i < s * 10; i++) { if (f()) return true; await dors(100); } verifier(false, `attente trop longue : ${quoi}, phase ${etat?.salon?.phase}`); return false; };
  const lancer = (...a) => simctl('launch', '--terminate-running-process', appareil, 'laip.ar', ...a);
  lancer(); await dors(6000); image('0-connexion'); lancer('-serveur', base, '-jeton', jeton); await jusqua(() => etat, 10, 'état'); await dors(4000); image('0-attente');
  for (const jeu of voulus.split(',')) {
    console.log(jeu); await agir({ type: 'creer', jeu }); await jusqua(() => etat.salon?.jeu === jeu, 10, 'salon'); await agir({ type: 'regler', duree: 'court' }); await agir({ type: 'bot' }); await agir({ type: 'bot' });
    if (!await jusqua(() => etat.salon.joueurs.some((j) => j.id === moi.id && j.cale), 30, 'l’application se cale')) continue; await dors(1500); image(jeu + '-1-salle'); await agir({ type: 'demarrer' });
    if (!await jusqua(() => etat.salon.pretAJouer, 30, 'le plan arrive')) continue; await dors(1500); verifier(etat.salon.plan.m2 > 10, `plan de ${etat.salon.plan.m2} m²`); image(jeu + '-2-plan'); await agir({ type: 'pret' }); await dors(2500); image(jeu + '-3-annonce');
    let n = 0, bilan = false, bouge = new Set(), points = 0, caches = 0; const fin = Date.now() + 420000;
    while (etat.salon.phase !== 'fin' && Date.now() < fin) {
      const s = etat.salon; if (s.phase === 'annonce') await agir({ type: 'pret' }).catch(() => {});
      if (jeu === 'tresor' && trame && s.monde?.moi === 'cache') caches = Math.max(caches, trame.n);
      if (s.phase === 'jeu' && trame) { const c = trame.c?.[0] || trame.w?.[0] || trame.k?.[0]; if (c) { bouge.add(`${Math.round(c[0] / 20)}`); if (jeu !== 'tresor') points = Math.max(points, jeu === 'traque' ? c[7] : c[4]); } if (n < 14 && s.manche <= 2) { image(`${jeu}-4-jeu-${String(++n).padStart(2, '0')}`); await dors(jeu === 'traque' ? 4500 : 2600); }
      } else if (s.phase === 'bilan') { if (!bilan) { bilan = true; await dors(1200); image(jeu + '-5-bilan'); } await agir({ type: 'pret' }).catch(() => {}); }
      await dors(300);
    }
    verifier(etat.salon.phase === 'fin', 'la partie va au bout'); verifier(bouge.size > 2, `l’iPhone bouge sur le plan (${bouge.size} colonnes)`); verifier(jeu === 'tresor' ? caches > 0 : points > 0, jeu === 'tresor' ? 'il cache lui-même le trésor' : `il marque des points (${points})`);
    await dors(1000); image(jeu + '-6-podium'); verifier(simctl('spawn', appareil, 'launchctl', 'list').includes('laip.ar'), 'l’application tourne encore'); await agir({ type: 'quitter' }); await jusqua(() => !etat.salon, 10, 'sortie'); trame = null;
  }
  verifier(!/Erreur dans la partie/.test(journal), 'aucune erreur sur le serveur'); coupe.abort();
} catch (e) { console.error(e); echecs++; } finally { serveur.kill(); }
if (echecs) console.log(journal.slice(-3000)); process.exit(echecs ? 1 : 0);
