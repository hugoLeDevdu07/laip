// Pilote le bac à sable depuis LAIP : un programme séparé par jeu en cours, arrêté d'office s'il ne répond plus.
import { spawn } from 'node:child_process';
import { ceder, passerDevant } from '../priorite.js';
import { fileURLToPath } from 'node:url';

const BAC = fileURLToPath(new URL('./bac.js', import.meta.url));
// Des mots qui n'ont rien à faire dans un jeu. Le bac à sable les rend déjà inutiles : ceci donne surtout une erreur claire à Claude.
const INTERDITS = /\b(require|process|eval|Function|globalThis|WebAssembly|XMLHttpRequest|fetch|WebSocket|importScripts|localStorage|sessionStorage|indexedDB|__\w+)\s*[(.[]|\bimport\s*[({*'"]|\bnew\s+(Function|Worker|Date|Promise)\b|\bconstructor\s*[[(.]/;
export function interdit(code) { const m = String(code).replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, '').match(INTERDITS); return m ? m[0].trim() : null; }

export class Moteur {
  // enPartie : des gens jouent. Leur jeu passe avant les essais de l'atelier.
  constructor(enPartie = false) {
    this.n = 0; this.attente = new Map(); this.mort = null;
    // Environnement vide (aucun secret), lecture de ce seul fichier, 96 Mo au plus, pas de code fabriqué à partir de texte.
    this.p = spawn(process.execPath, ['--permission', `--allow-fs-read=${BAC}`, '--max-old-space-size=96', '--disallow-code-generation-from-strings', '--disable-warning=ExperimentalWarning', BAC],
      { stdio: ['ignore', 'ignore', 'pipe', 'ipc'], env: process.platform === 'win32' ? { SystemRoot: process.env.SystemRoot || 'C:\\Windows' } : {}, windowsHide: true });
    (enPartie ? passerDevant : ceder)(this.p.pid);
    let e = ''; this.p.stderr.on('data', (d) => { if (e.length < 2000) e += d; });
    this.p.on('message', (m) => { const a = this.attente.get(m.n); if (!a) return; this.attente.delete(m.n); clearTimeout(a.garde); if (m.erreur !== undefined) a.non(new Error(m.erreur)); else a.oui(m.ok); });
    const fin = (r) => { this.mort ||= r; for (const a of this.attente.values()) { clearTimeout(a.garde); a.non(new Error(this.mort)); } this.attente.clear(); };
    this.p.on('error', (x) => fin('le bac à sable n’a pas démarré : ' + x.message));
    this.p.on('exit', (c) => fin(/heap out of memory/.test(e) ? 'le jeu utilise trop de mémoire' : 'le bac à sable s’est arrêté (' + c + ') ' + e.slice(0, 200)));
  }
  // Ce délai compte le temps réel : sur un PC chargé, un jeu sain peut attendre son tour plusieurs secondes. Il reste plus long que celui du bac, qui donne une erreur plus claire.
  appeler(op, args, delai = 10000) {
    if (this.mort) return Promise.reject(new Error(this.mort));
    return new Promise((oui, non) => {
      const n = ++this.n, garde = setTimeout(() => { this.mort = 'le jeu ne répond plus (boucle sans fin ?)'; this.p.kill('SIGKILL'); }, delai);
      this.attente.set(n, { oui, non, garde }); this.p.send({ n, op, args }, () => {});
    });
  }
  async charger(code) { const m = interdit(code); if (m) throw new Error(`logique : « ${m} » est interdit`); return this.appeler('charger', { code }, 15000); }
  fermer() { this.mort ||= 'fermé'; this.p.kill('SIGKILL'); }
}
