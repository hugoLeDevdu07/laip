// Le texte, tel que la voix naturelle doit le lire. Le modèle prononce ce qu'il voit : on lui écrit donc « seize » pour « XVI » et « Groènlande » pour « Groenland ».
// Rien de ceci n'apparaît à l'écran. Pour ajouter un mot : l'essayer d'abord à l'oreille (docs/DEVELOPPEMENT.md, « Voix »), car une écriture qui paraît juste peut sonner pire.
const UNITES = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize', 'dix-sept', 'dix-huit', 'dix-neuf'], DIZAINES = ['', '', 'vingt', 'trente', 'quarante', 'cinquante', 'soixante', 'soixante', 'quatre-vingt', 'quatre-vingt'];
export function enLettres(n) {
  if (n < 20) return UNITES[n];
  if (n < 100) { const d = Math.floor(n / 10), base = d === 7 || d === 9 ? d - 1 : d, r = n - base * 10, dix = DIZAINES[d]; return !r ? (d === 8 ? 'quatre-vingts' : dix) : (r === 1 || r === 11) && d < 8 ? `${dix} et ${UNITES[r]}` : `${dix}-${UNITES[r]}`; }
  if (n < 1000) { const c = Math.floor(n / 100), r = n % 100; return `${c > 1 ? UNITES[c] + ' ' : ''}cent${r ? ' ' + enLettres(r) : c > 1 ? 's' : ''}`; }
  if (n < 1e6) { const m = Math.floor(n / 1000), r = n % 1000; return `${m > 1 ? enLettres(m).replace(/(vingt|cent)s$/, '$1') + ' ' : ''}mille${r ? ' ' + enLettres(r) : ''}`; }
  const M = Math.floor(n / 1e6), r = n % 1e6; return n < 1e9 ? `${enLettres(M)} million${M > 1 ? 's' : ''}${r ? ' ' + enLettres(r) : ''}` : String(n).split('').map((x) => UNITES[+x]).join(' ');
}
// 1 → premier, 2 → deuxième, 21 → vingt et unième.
export function ordinal(n) { return n === 1 ? 'premier' : enLettres(n).replace(/(vingt|cent|million)s$/, '$1').replace(/cinq$/, 'cinqu').replace(/neuf$/, 'neuv').replace(/e$/, '') + 'ième'; }

const ROMAINS = { I: 1, V: 5, X: 10, L: 50 };
function romain(t) { // null si ce n'est pas un nombre bien écrit
  if (!/^(XL|L?X{0,3})(IX|IV|V?I{0,3})$/.test(t)) return null; let n = 0;
  for (let i = 0; i < t.length; i++) n += ROMAINS[t[i]] * (ROMAINS[t[i + 1]] > ROMAINS[t[i]] ? -1 : 1); return n;
}

// Écriture → prononciation. En minuscules, le mot est aussi reconnu avec une majuscule ou un « s » final ; un nom propre, seulement tel quel.
const LEXIQUE = {
  // français : ce que le modèle lit de travers
  août: 'oute', quiz: 'kouize', cabillaud: 'cabillau', jéroboam: 'jéroboamme', wombat: 'wombatte', œufs: 'eux', bœufs: 'beux', fœtus: 'fétus',
  crient: 'crie', rient: 'rie', sourient: 'sourie', prient: 'prie', trient: 'trie', plient: 'plie', oublient: 'oublie', parient: 'parie',
  // la soirée
  crush: 'creuche', foot: 'foute', undercover: 'undeurcoveur', 'strip-poker': 'strippe-pokère', Cluedo: 'Cluédo', Tinder: 'Tindeur',
  // sigles
  IA: 'i a', JR: 'Ji Erre', ABBA: 'Abba', VTC: 'vé té cé', UV: 'u vé', www: 'trois double vé', 'H₂O': 'ache deux o', 'CO₂': 'cé o deux', 'O₂': 'o deux', K2: 'ka deux', Ctrl: 'contrôle', vs: 'contre',
  // lieux
  Groenland: 'Groènlande', Maastricht: 'Maastrikt', Gizeh: 'Guizé', Everest: 'Évereste', Perth: 'Peurth', Dunedin: 'Dunédine', Santorin: 'Santaurin', Buñol: 'Bougnol',
  // histoire et légendes
  Athos: 'Atosse', Porthos: 'Portosse', Éris: 'Érisse', Œdipe: 'Édipe', Vercingétorix: 'Vèrsinjétorixe', Hatchepsout: 'Hat-chèpe-soute', 'Alea jacta est': 'Aléa yacta este',
  // écrans, jeux, musique, sport
  'Usain Bolt': 'Yousseïne Bolte', DeLorean: 'Déloréane', Braveheart: 'Brèïv Harte', Simpson: 'Simpsonne', 'Peaky Blinders': 'Piki Blaïndeurz', 'The Legend of Zelda': 'Zeu Lédjeunde ove Zelda',
  Tetris: 'Tétrisse', 'Among Us': 'Among Eusse', 'Get Lucky': 'Guette Leuki', 'Smells Like Teen Spirit': 'Smelz Laïk Tine Spirit', 'Django Reinhardt': 'Djanngo Raïnarte', 'Jared Leto': 'Djarède Léto',
  'Amy Winehouse': 'Émi Waïne-haousse', 'Stardew Valley': 'Stardiou Valé', Bach: 'Bak', 'Muhammad Ali': 'Mohamède Ali', 'Baker Street': 'Baker Strite', Gagarine: 'Gagarinne',
};
const DIRE = new Map(); for (const [mot, dit] of Object.entries(LEXIQUE)) { DIRE.set(mot, dit); if (/^\p{Ll}+(-\p{Ll}+)?$/u.test(mot) && mot !== 'vs' && mot !== 'www') for (const m of /s$|ent$/.test(mot) ? [mot] : [mot, mot + 's']) { DIRE.set(m, dit); DIRE.set(m[0].toUpperCase() + m.slice(1), dit); } }
const entier = (x, options = 'gu') => new RegExp(`(?<![\\p{L}\\p{N}])(?:${x})(?![\\p{L}\\p{N}])`, options);
const MOTS = entier([...DIRE.keys()].sort((a, b) => b.length - a.length).join('|'));
// Inès, Agnès, Cérès, Hadès : le s se prononce à la fin d'un nom propre, pas dans « Après » ou « Très ».
const PRENOMS_ES = entier('(?!(?:Apr|Tr|Pr|D|L|Expr|Proc|Succ|Acc|Exc|Progr|Congr|Déc|Abc|Cypr|Auspr|Aupr)ès)(\\p{Lu}\\p{Ll}*)ès');
const ROIS = 'Louis|Henri|Charles|François|Napoléon|Philippe|Jean|Jean-Paul|Pie|Benoît|Guillaume|Édouard|George|Georges|Richard|Ramsès|Nicolas|Élisabeth|Léopold|Rocky|Acte|acte|Chapitre|chapitre|Guerre mondiale';
const FEMININS = 'case|carte|manche|gorgée|équipe|minute|seconde|voix|règle|heure|fois|partie|question|personne|place|épreuve|pinte|bouteille|réponse';
const UNITES_ECRITES = { '€': 'euros', 'km/h': 'kilomètres-heure', km: 'kilomètres', cm: 'centimètres', mm: 'millimètres', kg: 'kilos', 'm²': 'mètres carrés', m: 'mètres', min: 'minutes', ms: 'millisecondes', h: 'heures', s: 'secondes' };

export function prononcer(t) {
  return t.normalize('NFC').replace(/(\d)[\u202f\u00a0 ](?=\d{3}(\D|$))/g, '$1')
    // les siècles, les rois, les rangs
    .replace(entier('([IVX]+)(er|ᵉʳ|re|ʳᵉ|e|ᵉ|ème)'), (x, r, f) => { const n = romain(r); return !n ? x : n === 1 ? (/^(re|ʳᵉ)$/.test(f) ? 'première' : 'premier') : ordinal(n); })
    .replace(entier(`(${ROIS}) ([IVXL]+)`), (x, qui, r) => { const n = romain(r); return n ? `${qui} ${/^[IVXL]$/.test(r) && n === 1 ? 'premier' : enLettres(n)}` : x; })
    .replace(entier('[IVX]{2,}'), (r) => { const n = romain(r); return n ? enLettres(n) : r; })
    .replace(entier('(\\d{1,6})(ers|er|ᵉʳ|res|re|ʳᵉ|es|e|ᵉ|ème|èmes)'), (x, n, f) => (+n === 1 ? (/^(re|ʳᵉ|res)$/.test(f) ? 'première' : 'premier') : +n ? ordinal(+n) : x) + (/s$/.test(f) ? 's' : ''))
    .replace(PRENOMS_ES, '$1èsse').replace(/(Ctrl|contrôle) ?\+ ?/g, '$1 ').replace(MOTS, (m) => DIRE.get(m))
    .replace(/(\d)\s*%/g, '$1 pour cent').replace(/(\d)\s*°(C(?!\p{L}))?/gu, '$1 degrés').replace(/(^|\s)\+(?=\d)/g, '$1plus ').replace(/(^|\s)[−-](?=\d)/g, '$1moins ')
    .replace(/(\d) ?h ?(\d\d)(?!\d)/g, '$1 heures $2').replace(/(\d)\s*(€|km\/h|km|cm|mm|kg|m²|min|ms|m|h|s)(?![\p{L}\p{N}²’'])/gu, (x, n, u) => `${n} ${UNITES_ECRITES[u]}`)
    .replace(/(\d)(?=\p{Lu}(?!\p{L}))/gu, '$1 ') // 4G, 221B
    .replace(new RegExp(`(^|[^\\d,.])1 (${FEMININS})(?!\\p{L})`, 'gu'), '$1une $2')
    .replace(/(\d+)[,.](\d+)/g, (x, a, b) => `${enLettres(+a)} virgule ${b.replace(/^0+(?=\d)/, (z) => 'zéro '.repeat(z.length)).replace(/\d+$/, (y) => enLettres(+y))}`)
    .replace(/\d+/g, (x) => (x.length > 9 ? x.split('').map((c) => UNITES[+c]).join(' ') : enLettres(+x)));
}
