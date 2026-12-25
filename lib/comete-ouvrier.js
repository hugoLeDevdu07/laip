// Bowling Comète, le calcul des chocs à part : une chute de quilles demande 25 millièmes de seconde, une avalanche jusqu'à 150, et huit joueurs peuvent lancer ensemble. Fait ici, le serveur et les autres parties n'attendent jamais.
// calculer(o, rendre) : o est ce que veut lancer(), rendre reçoit ce qu'il donne. Si le travail à part est impossible, le calcul se fait sur place.
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import { lancer } from './comete-physique.js';

const NOMBRE = 2, equipe = [], attente = new Map(); let numero = 0, impossible = false;
if (!isMainThread && parentPort) parentPort.on('message', ({ n, o }) => parentPort.postMessage({ n, r: lancer(o) }));
function surPlace() { for (const [n, { o, rendre }] of [...attente]) { attente.delete(n); rendre(lancer(o)); } }
function embaucher() {
  const w = new Worker(new URL(import.meta.url)); w.charge = 0;
  w.on('message', ({ n, r }) => { w.charge--; const a = attente.get(n); attente.delete(n); if (a) a.rendre(r); });
  w.on('error', (e) => { console.error('Bowling Comète : le calcul à part s’est arrêté, il continue sur place.', e.message); impossible = true; surPlace(); });
  w.unref(); return w; // après les écoutes, qui le retiendraient : il n'empêche jamais le serveur de s'arrêter
}
export function calculer(o, rendre) {
  if (impossible) return void setImmediate(() => rendre(lancer(o)));
  try {
    let w = equipe.find((x) => !x.charge); if (!w) { if (equipe.length < NOMBRE) equipe.push(w = embaucher()); else w = equipe.reduce((a, b) => (b.charge < a.charge ? b : a)); }
    const n = ++numero; attente.set(n, { o, rendre }); w.charge++; w.postMessage({ n, o });
  } catch { impossible = true; surPlace(); }
}
