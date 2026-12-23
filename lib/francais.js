// Le français vérifié sur le PC, sans Internet ni IA : reconnaître un verbe ou un adjectif, et voir que « plante », « plantes » et « plentes » sont le même mot.
// Le dictionnaire (lib/francais/mots.txt.gz, fabriqué par outils/dictionnaire.js) n'est ouvert qu'au premier besoin.
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { distance, lisser } from './undercover-regles.js';

// Des mots de tous les jours que le dictionnaire de 2010 ne connaît pas. Même format : forme, nature, lemme.
const AJOUTS = {};
for (const v of 'spoiler scroller twerker swiper ghoster binger streamer stalker podcaster instagrammer liker selfier teaser vapoter covoiturer télétravailler cringer matcher crusher troller hacker bruncher'.split(' ')) {
  const r = v.slice(0, -2); (AJOUTS[lisser(v)] ||= []).push({ n: 'i', forme: v, lemme: v }); for (const f of ['e', 'es', 'ent', 'ons', 'ez', 'é', 'és', 'ée', 'ées', 'ais', 'ait', 'aient']) (AJOUTS[lisser(r + f)] ||= []).push({ n: 'v', forme: r + f, lemme: v });
}
for (const m of 'kebab binouze burger wifi emoji selfie podcast influenceur streameur mocktail spritz mojito pinte'.split(' ')) for (const f of [m, m + 's']) (AJOUTS[lisser(f)] ||= []).push({ n: 'n', forme: f, lemme: m });

// Les mots d'une manche reviennent des centaines de fois : on garde les dernières réponses.
function retenir(f, max = 3000) { const vus = new Map(); return (x) => { let r = vus.get(x); if (r === undefined) { if (vus.size >= max) vus.clear(); vus.set(x, (r = f(x))); } return r; }; }

let livre = null;
function ligne(cle) { // recherche dichotomique dans le texte trié : pas d'index géant en mémoire
  livre ||= gunzipSync(readFileSync(new URL('./francais/mots.txt.gz', import.meta.url)));
  let a = 0, b = livre.length;
  while (a < b) {
    const d = livre.lastIndexOf(10, ((a + b) >> 1) - 1) + 1, f = livre.indexOf(10, d), l = livre.toString('utf8', d, f), t = l.indexOf('\t'), k = l.slice(0, t);
    if (k === cle) return l.slice(t + 1); if (k < cle) a = f + 1; else b = d;
  }
  return null;
}
// Toutes les lectures d'un mot : [{ n: nature, forme, lemme }]. Bien accentué, on ne garde que lui ; sans accents, on accepte tout ce qui s'écrit ainsi.
export const lectures = retenir((mot) => {
  const m = mot.normalize('NFC').toLowerCase(), cle = lisser(m).replace(/ /g, '-'); if (!cle || cle.length > 40) return [];
  const l = (ligne(cle) || '').split('\t').filter(Boolean).map((x) => { const [n, f, g] = x.split(' '), forme = f || cle; return { n, forme, lemme: g || forme }; }).concat(AJOUTS[cle] || []);
  const juste = l.filter((x) => x.forme === m); return juste.length ? juste : l;
});
export const est = (mot, natures) => lectures(mot).some((x) => natures.includes(x.n));
// Les mots d'un texte. « l'été » donne « été » ; un mot composé reste entier s'il existe.
export function decouper(texte) {
  return String(texte).normalize('NFC').toLowerCase().replace(/[’`´]/g, "'").split(/[^\p{L}\p{N}'-]+/u).flatMap((m) => {
    m = m.replace(/^(?:[ldjmtsnc]|qu|jusqu|lorsqu|puisqu)'(?=.)/, '').replace(/^['-]+|['-]+$/g, ''); return !m ? [] : /['-]/.test(m) && !lectures(m).length ? m.split(/['-]+/).filter(Boolean) : [m];
  });
}
const BANALS = new Set('être avoir faire aller pouvoir vouloir devoir falloir dire mettre'.split(' '));
const banal = (m) => { const l = lectures(m); return l.length ? l.every((x) => 'xd'.includes(x.n) || BANALS.has(x.lemme)) || l.some((x) => x.n === 'x') : lisser(m).length < 2; };
// Les mots qui comptent, sans articles ni « très » ni « être ». S'il n'y a que ça, on garde tout.
export const pleins = retenir((texte) => { const l = decouper(texte), p = l.filter((m) => !banal(m)); return p.length ? p : l; });

// Comment ça se prononce, à peu près : deux orthographes du même son donnent la même clé.
export const son = retenir((mot) => {
  let s = lisser(mot.toLowerCase().replace(/ç/g, 'ss').replace(/[éèêë]/g, '3')).replace(/ /g, '');
  for (const [a, b] of [[/ph/g, 'f'], [/(?:qu|q|ck|k)/g, 'k'], [/c(?=[eiy3])/g, 'ss'], [/ch/g, '$'], [/c/g, 'k'], [/gu(?=[eiy3])/g, 'g'], [/g(?=[eiy3])/g, 'j'], [/ge(?=[ao])/g, 'j'], [/h/g, ''], [/(?<=[aeiouy3])s(?=[aeiouy3])/g, 'z'], [/(?:er|ez)$/, '3'], [/e?au|o/g, 'o'], [/ai|ei/g, '3'], [/oi/g, 'wa'], [/ou/g, 'w'], [/(?:3|i|y|u)[nm](?![aeiouy3nm])/g, '5'], [/[ae][nm](?![aeiouy3nm])/g, '1'], [/o[nm](?![aeiouy3nm])/g, '2'], [/y/g, 'i'], [/(.)\1+/g, '$1'], [/e(?=[^aeiouy3]{2})/g, '3'], [/(?:es|ent|e|s|t|d|x|z|p)+$/, '']]) s = s.replace(a, b);
  return s;
});
const singulier = retenir((m) => lisser(m).replace(/(?<=...)[sx]$/, ''));
// Deux mots sont le même s'ils ont le même mot de base dans le dictionnaire. Si l'un des deux n'y est pas (faute, argot), on compare le son et les lettres.
export function memeMotFrancais(a, b) {
  const A = lectures(a).filter((x) => x.n !== 'x'), B = lectures(b).filter((x) => x.n !== 'x');
  if (A.length && B.length) return A.some((x) => !BANALS.has(x.lemme) && B.some((y) => y.lemme === x.lemme));
  if (singulier(a) === singulier(b)) return true;
  const x = singulier(a), y = singulier(b), n = Math.min(x.length, y.length); if (n < 3 || /\d/.test(x + y)) return false;
  return son(a) === son(b) || distance(x, y) <= (n >= 9 ? 2 : n >= 5 ? 1 : 0);
}
// Un indice en répète un autre s'il partage un mot important. Entre deux longues phrases, il en faut la moitié : elles ont le droit à un mot commun.
export function repete(a, b) {
  const A = pleins(a), B = pleins(b); if (!A.length || !B.length) return lisser(a) === lisser(b) ? a : null;
  const communs = A.filter((x) => B.some((y) => memeMotFrancais(x, y))), n = Math.min(A.length, B.length); return communs.length && (n <= 2 || communs.length * 2 >= n) ? communs[0] : null;
}
