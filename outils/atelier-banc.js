// Un atelier sans LAIP autour, pour les essais : ses jeux vont dans un dossier temporaire, et un petit serveur montre leurs écrans au navigateur.
import { createServer } from 'node:http';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { creerAtelier } from '../lib/atelier/index.js';

const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', woff2: 'font/woff2' };
export async function ouvrirBanc(ia) {
  const tmp = mkdtempSync(join(tmpdir(), 'laip-banc-')), notes = new Map(), pf = { db: { reglage: (k, v) => (v === undefined ? notes.get(k) ?? null : notes.set(k, v)), joueur: () => ({ majeur: true }) }, diffuser() {}, port: 0 };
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
export function garderImages(dossier, nom, images = []) { mkdirSync(dossier, { recursive: true }); images.forEach((x, i) => writeFileSync(join(dossier, `${nom}-${i + 1}.jpg`), Buffer.from(x, 'base64'))); }
