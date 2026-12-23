// Photographie les écrans d'un jeu créé, dans le navigateur invisible déjà ouvert par l'atelier, pour que le relecteur les voie.
// Le navigateur écrit son port de pilotage dans son dossier temporaire ; tout reste sur ce PC.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const dormir = (ms) => new Promise((o) => setTimeout(o, ms));
export async function photographier(profil, moments) {
  if (!moments.length || typeof WebSocket === 'undefined') return [];
  const f = join(profil, 'DevToolsActivePort'); for (let i = 0; i < 20 && !existsSync(f); i++) await dormir(100);
  const port = +readFileSync(f, 'utf8').split('\n')[0], page = (await (await fetch(`http://127.0.0.1:${port}/json/list`, { signal: AbortSignal.timeout(4000) })).json()).find((x) => x.type === 'page' && /essai\.html/.test(x.url));
  if (!page) throw new Error('la page d’essai est introuvable');
  const ws = new WebSocket(page.webSocketDebuggerUrl), attente = new Map(); let n = 0;
  await new Promise((oui, non) => { ws.onopen = oui; ws.onerror = () => non(new Error('le navigateur refuse le pilotage')); setTimeout(() => non(new Error('le navigateur ne répond pas')), 4000).unref(); });
  ws.onmessage = (e) => { const m = JSON.parse(e.data), a = attente.get(m.id); if (!a) return; attente.delete(m.id); if (m.error) a.non(new Error(m.error.message)); else a.oui(m.result); };
  const dire = (method, params) => new Promise((oui, non) => { const id = ++n; attente.set(id, { oui, non }); setTimeout(() => { if (attente.delete(id)) non(new Error(method + ' : pas de réponse')); }, 15000).unref(); ws.send(JSON.stringify({ id, method, params })); });
  const images = [];
  try {
    for (const i of moments) {
      await dire('Runtime.evaluate', { expression: `poser(${+i})`, awaitPromise: true, returnByValue: true });
      // Le navigateur rend parfois une image noire, ou celle d'avant : on reprend la photo, et on s'en passe si rien ne change.
      for (let essai = 0; essai < 4; essai++) {
        const x = (await dire('Page.captureScreenshot', { format: 'jpeg', quality: 72, clip: { x: 0, y: 0, width: 1280, height: 1400, scale: 0.85 }, captureBeyondViewport: false })).data;
        if (x.length > 30000 && !images.includes(x)) { images.push(x); break; } await dormir(600);
      }
    }
  } finally { ws.close(); }
  return images;
}
