// Le modèle de voix (Supertonic 3, en local, sur le processeur) tourne dans un processus à part : fabriquer une phrase l'occupe entièrement.
// Reçoit une ligne de JSON par phrase, écrit un fichier WAV, répond OK|n ou NON|n.
import { createInterface } from 'node:readline';
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

const S = process.argv[2], f = (x) => join(S, x), { OfflineTts } = createRequire(import.meta.url)('sherpa-onnx-node');
const tts = new OfflineTts({ model: { supertonic: { durationPredictor: f('duration_predictor.int8.onnx'), textEncoder: f('text_encoder.int8.onnx'), vectorEstimator: f('vector_estimator.int8.onnx'), vocoder: f('vocoder.int8.onnx'), ttsJson: f('tts.json'), unicodeIndexer: f('unicode_indexer.bin'), voiceStyle: f('voice.bin') }, numThreads: 3, provider: 'cpu', debug: 0 }, maxNumSentences: 1 });
const dire = (texte, sid, speed) => tts.generate({ text: texte, generationConfig: { sid, speed, numSteps: 8, extra: { lang: 'fr' } } });

// Le modèle entoure chaque phrase d'environ une demi-seconde de blanc : bout à bout, deux phrases étaient séparées de plus d'une seconde.
// On garde de quoi ne couper aucun son, puis le souffle que demande la ponctuation, en secondes.
const SOUFFLES = { ',': 0.18, ':': 0.22, ';': 0.28, '…': 0.45 };
function rogner(x, f, texte) {
  const pas = Math.round(f / 100), n = Math.floor(x.length / pas), force = new Float32Array(n); let max = 0;
  for (let i = 0; i < n; i++) { let s = 0; for (let k = i * pas; k < (i + 1) * pas; k++) s += x[k] * x[k]; force[i] = Math.sqrt(s / pas); max = Math.max(max, force[i]); }
  const seuil = max * 0.01; let a = 0, b = n - 1; while (a < b && force[a] <= seuil) a++; while (b > a && force[b] <= seuil) b--; if (a >= b) return x;
  const debut = Math.max(0, a - 6) * pas, fin = Math.min(x.length, (b + 9) * pas), souffle = Math.round((SOUFFLES[texte.trim().slice(-1)] || 0.34) * f), r = new Float32Array(Math.max(fin, (b + 1) * pas + souffle) - debut); r.set(x.subarray(debut, fin));
  const fondu = Math.min(pas * 2, fin - debut); for (let i = 0; i < fondu; i++) { r[i] *= i / fondu; r[fin - debut - 1 - i] *= i / fondu; } return r;
}

function wav(sons, frequence) {
  const n = sons.length, b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(frequence, 24); b.writeUInt32LE(frequence * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(sons[i] * 32767))), 44 + i * 2);
  return b;
}
dire('Bonsoir.', 0, 1); // la première phrase est toujours plus lente : autant qu'elle ne serve à personne
console.log('PRET');
createInterface({ input: process.stdin }).on('line', (l) => {
  const m = JSON.parse(l);
  try {
    // La Bête a la voix choisie, en plus grave : le même son, joué un peu plus lentement.
    const r = dire(m.texte, m.timbre, m.grave ? m.vitesse / 0.88 : m.vitesse);
    writeFileSync(m.fichier, wav(rogner(r.samples, r.sampleRate, m.texte), Math.round(r.sampleRate * (m.grave ? 0.86 : 1)))); console.log('OK|' + m.n);
  } catch (e) { console.error(e); console.log('NON|' + m.n); }
}).on('close', () => process.exit(0));
