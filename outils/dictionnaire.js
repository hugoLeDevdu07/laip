// Fabrique lib/francais/mots.txt.gz, le dictionnaire du jeu Undercover, à partir du Lefff 3.4 (https://almanach.inria.fr/software_and_resources/Lefff-fr.html).
//   node outils/dictionnaire.js lefff-3.4.mlex
// Une ligne par mot sans accent, triée : clé, puis une ou plusieurs lectures « nature forme lemme » (la forme et le lemme manquent quand ils sont égaux à ce qui précède).
// Natures : i infinitif, v autre forme d'un verbe, n nom, a adjectif, d adverbe, x petit mot (article, pronom, préposition…).
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { lisser } from '../lib/undercover-regles.js';

const NATURES = { nc: 'n', adj: 'a', adv: 'd', advneg: 'd', v: 'v', auxAvoir: 'v', auxEtre: 'v', prep: 'x', det: 'x', pro: 'x', csu: 'x', coo: 'x', prel: 'x', pri: 'x', cln: 'x', cla: 'x', cld: 'x', clr: 'x', cll: 'x', cldr: 'x' };
const mots = new Map();
for (const l of readFileSync(process.argv[2], 'utf8').split('\n')) {
  const [forme, nature, lemme, trait] = l.split('\t'); let n = NATURES[nature]; if (!n || !/^[\p{Ll}œæ][\p{Ll}œæ-]*$/u.test(forme) || !lemme) continue;
  if (n === 'v' && trait === 'W') n = 'i'; const cle = lisser(forme).replace(/ /g, '-'); if (!cle) continue;
  if (!mots.has(cle)) mots.set(cle, new Set()); mots.get(cle).add([n, forme === cle ? '' : forme, lemme === forme ? '' : lemme].join(' ').trimEnd());
}
const lignes = [...mots].map(([c, s]) => [c, ...[...s].sort()].join('\t')).sort((a, b) => (a.split('\t')[0] < b.split('\t')[0] ? -1 : 1));
writeFileSync(new URL('../lib/francais/mots.txt.gz', import.meta.url), gzipSync(lignes.join('\n') + '\n', { level: 9, mtime: 0 })); console.log(lignes.length + ' mots');
