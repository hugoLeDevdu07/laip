// Un atelier sans LAIP autour, pour les essais : ses jeux vont dans un dossier temporaire, et un petit serveur montre leurs écrans au navigateur.
import { createServer } from 'node:http';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { creerAtelier } from '../lib/atelier/index.js';

const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', woff2: 'font/woff2' };
// reprise : un dossier rendu par atelier-creer.js (code et jeu.json), posé comme un jeu déjà fait.
export async function ouvrirBanc(ia, reprise) {
  const tmp = mkdtempSync(join(tmpdir(), 'laip-banc-')), notes = new Map(), pf = { db: { reglage: (k, v) => (v === undefined ? notes.get(k) ?? null : notes.set(k, v)), joueur: () => ({ majeur: true }) }, diffuser() {}, port: 0 };
  if (reprise) poserJeu(reprise, tmp);
  pf.ia = ia ? ia(pf) : { claudeInstalle: () => false }; const a = creerAtelier(pf, tmp);
  const s = createServer((req, res) => {
    const u = new URL(req.url, 'http://x'), json = (o, code = 200) => res.writeHead(code, { 'content-type': 'application/json' }).end(JSON.stringify(o));
    if (u.pathname === '/api/atelier/essai') {
      if (req.method === 'GET') { const e = a.essais.get(u.searchParams.get('c')); return json(e ? e.donnees : {}, e ? 200 : 404); }
      let b = ''; req.on('data', (d) => (b += d)).on('end', () => { const m = JSON.parse(b), e = a.essais.get(m.c); if (e) e.rendre(m); json({}); }); return;
    }
    const f = new URL('../public' + u.pathname, import.meta.url); if (u.pathname === '/' || !existsSync(f)) return res.writeHead(404).end();
    res.writeHead(200, { 'content-type': TYPES[u.pathname.split('.').pop()] || 'application/octet-stream', 'access-control-allow-origin': '*' }).end(readFileSync(f));
  });
  await new Promise((o) => s.listen(0, '127.0.0.1', o)); pf.port = s.address().port;
  return { a, fermer: () => new Promise((o) => { s.close(); s.closeAllConnections(); setTimeout(() => { rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); o(); }, 2000); }) };
}
// Copie un jeu gardé dans un dossier vers les données d'un LAIP arrêté : une seule version, à l'essai, pour son seul créateur.
export function poserJeu(source, donnees, createur) {
  const o = JSON.parse(readFileSync(join(source, 'jeu.json'), 'utf8')), d = join(donnees, 'jeux', o.id), v1 = join(d, 'v1'); if (!/^[a-z0-9-]+$/.test(o.id)) throw new Error('Identifiant de jeu invalide.');
  if (existsSync(d)) throw new Error('Ce jeu est déjà là : ' + d);
  mkdirSync(v1, { recursive: true }); for (const f of ['logique.js', 'ecran.js', 'style.css']) copyFileSync(join(source, f), join(v1, f));
  const x = (o.versions || []).filter((y) => y.v === o.version).pop() || {}, qui = createur || o.createur;
  const j = { ...o, createur: qui, pilote: qui.id, mains: [], publie: 0, versionPublique: 0, version: 1, versions: [{ ...x, v: 1, t: Date.now(), quoi: 'Première version', par: qui.id }], etat: 'essai', moment: 'apres', echec: null, retouche: null };
  writeFileSync(join(d, 'jeu.json'), JSON.stringify(j, null, 1)); return j;
}
// Ajoute le jeu d'un dossier comme nouvelle version d'un jeu déjà posé : le créateur l'essaie, les autres gardent la version publiée. `depuis` est la version dont part ce code.
export function ajouterVersion(source, donnees, depuis, quoi) {
  const o = JSON.parse(readFileSync(join(source, 'jeu.json'), 'utf8')), f = join(donnees, 'jeux', o.id, 'jeu.json'); if (!/^[a-z0-9-]+$/.test(o.id) || !existsSync(f)) throw new Error('Ce jeu n’est pas encore dans LAIP.');
  const j = JSON.parse(readFileSync(f, 'utf8')); if (j.etat !== 'essai' || j.version !== depuis) throw new Error(`Le jeu a changé : version ${j.version}, état ${j.etat}, et ce code part de la version ${depuis}.`);
  const v = Math.max(...j.versions.map((x) => x.v)) + 1, d = join(dirname(f), 'v' + v); mkdirSync(d, { recursive: true }); for (const x of ['logique.js', 'ecran.js', 'style.css']) copyFileSync(join(source, x), join(d, x));
  const neuf = Object.fromEntries(['regles', 'equilibre', 'min', 'max', 'minutes', 'contrat', 'collectif', 'accroche', 'icone', 'verifie'].map((k) => [k, o[k] ?? null]));
  Object.assign(j, neuf, { plan: o.plan, rendu: o.rendu, capteurs: o.capteurs, echec: null, retouche: null, questions: [], version: v, maj: Date.now() }); j.versions.push({ v, t: Date.now(), quoi, par: j.pilote ?? j.createur.id, ...neuf });
  writeFileSync(f + '.tmp', JSON.stringify(j, null, 1)); renameSync(f + '.tmp', f); return j;
}
export function garderImages(dossier, nom, images = []) { mkdirSync(dossier, { recursive: true }); images.forEach((x, i) => writeFileSync(join(dossier, `${nom}-${i + 1}.jpg`), Buffer.from(x, 'base64'))); }
