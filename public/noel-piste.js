// Minuit moins cinq : ce que le PC et les écrans partagent. La tournée (cadeaux, cheminées, clochers) sort d'une graine : tout le monde fabrique la même,
// et le PC n'a plus qu'à dire ce qui a été pris. Les distances sont en mètres : s le long de la tournée, x de gauche à droite.
var NoelPiste = (function () {
  var DEMI = 10, VOIES = [-9, -6, -3, 0, 3, 6, 9], RANG = 15, PLACES = 5;
  // Trois lieux, chacun avec sa règle de plus et ses deux épreuves. v : vitesse de croisière des deux vols, en m/s.
  var LIEUX = [
    { cle: 'village', nom: 'Le vieux village', v: [18, 21], epreuves: ['givre', 'cheminee'] },
    { cle: 'banquise', nom: 'Le bout du monde', v: [20, 23], epreuves: ['nez', 'pile'] },
    { cle: 'ville', nom: 'La grande ville', v: [21, 25], epreuves: ['chat', 'sapin'] },
  ];
  // Au-dessus d'une cheminée : à combien de mètres de côté, et combien de secondes avant ou après, le paquet tombe dedans. Le téléphone allume le bouton avec les mêmes nombres.
  var VISE = { toit: 2.2, avant: 0.5, apres: 0.36 };
  // Combien de temps dure une épreuve : l'annonce, le jeu, le résultat.
  var EPREUVES = {
    givre: { avant: 3, jeu: 9, apres: 2.2 }, cheminee: { avant: 3, jeu: 11, apres: 2.2 }, nez: { avant: 3.4, jeu: 12, apres: 2.2 },
    pile: { avant: 3.4, jeu: 12, apres: 2.2 }, chat: { avant: 3.4, jeu: 14, apres: 2.2 }, sapin: { avant: 3.4, jeu: 17.6, apres: 3 },
  };
  function suite(g) { g = (g >>> 0) || 1; return function () { g = (g + 0x6D2B79F5) >>> 0; var t = Math.imul(g ^ (g >>> 15), 1 | g); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function melanger(l, h) { l = l.slice(); for (var i = l.length - 1; i > 0; i--) { var k = Math.floor(h() * (i + 1)), t = l[i]; l[i] = l[k]; l[k] = t; } return l; }

  // Un vol : une rangée tous les 15 m, une fois des cadeaux, une fois des toits. n : combien de traîneaux.
  // Par joueur, il y a toujours une cheminée toutes les 60 m environ et un peu plus de cadeaux : la table ne change pas ce que chacun peut marquer.
  // Une cheminée dorée vaut deux livraisons ; elle a toujours un clocher sur la voie d'à côté. Une cheminée allumée brûle le paquet.
  function vol(graine, lieu, k, longueur, n) {
    var h = suite(graine * 31 + lieu * 7 + k * 101 + 5), O = [], c = Math.max(1, Math.ceil(n / 2)), r = 0, s;
    function mettre(type, s, x) { O.push({ i: O.length, type: type, s: Math.round(s * 10) / 10, x: x }); }
    for (s = 34; s < longueur - 26; s += RANG, r++) {
      var L = melanger(VOIES, h), dur = k + s / longueur, i;
      if (r % 2 === 0) {
        var cad = c + (r % 4 ? 0 : 1); for (i = 0; i < cad; i++) mettre('cadeau', s, L[i]);
        if (r % 6 === 4) for (i = 0; i < Math.min(7 - cad, Math.ceil(n / 3)); i++) mettre('boule', s + 7, L[cad + i]);
        if (h() < 0.12 + 0.22 * dur) mettre('clocher', s, L[6]);
      } else {
        var or = r % 6 === 3, pris = [], v;
        if (or) { v = Math.floor(h() * 7); var a = v === 0 ? 1 : v === 6 ? 5 : v + (h() < 0.5 ? -1 : 1); mettre('dore', s, VOIES[v]); mettre('clocher', s, VOIES[a]); pris = [VOIES[v], VOIES[a]]; }
        L = L.filter(function (x) { return pris.indexOf(x) < 0; }); var nb = c - (or ? 1 : 0); for (i = 0; i < nb; i++) mettre('cheminee', s, L.shift());
        if (L.length && h() < 0.3 + 0.35 * dur) mettre('feu', s, L.shift()); if (!or && L.length && h() < 0.25 + 0.3 * dur) mettre('clocher', s, L.shift());
      }
    }
    return O;
  }
  // Le chat dort, remue une oreille, puis ouvre un œil. Rend [début du réveil, œil ouvert, œil refermé], en secondes.
  function chat(graine, duree) { var h = suite(graine * 17 + 3), l = [], t = 1.4 + h() * 1.4; while (t < duree - 1) { var o = t + 0.55 + h() * 0.35, f = o + 1 + h() * 0.8; l.push([t, o, f]); t = f + 0.9 + h() * 2.2; } return l; }
  // Le grand sapin : huit ordres, un toutes les 2,2 s. Jamais deux fois le même de suite, et au moins une fois « stop ».
  var ORDRE = 2.2;
  function ordres(graine) { var h = suite(graine * 13 + 11), l = melanger(['secoue', 'tape', 'gauche', 'droite', 'stop', 'secoue', 'tape', ['stop', 'gauche', 'droite'][Math.floor(h() * 3)]], h), i, k; for (k = 0; k < 40; k++) for (i = 1; i < 8; i++) if (l[i] === l[i - 1]) { var j = Math.floor(h() * 8), t = l[i]; l[i] = l[j]; l[j] = t; } return l; }
  // La cheminée bouchée : quel côté taper, coup après coup. Jamais plus de trois fois le même de suite.
  function cotes(graine) { var h = suite(graine * 19 + 29), l = [], i; for (i = 0; i < 260; i++) { var c = h() < 0.5 ? 0 : 1; if (i > 2 && l[i - 1] === c && l[i - 2] === c && l[i - 3] === c) c = 1 - c; l.push(c); } return l; }
  return { DEMI: DEMI, VOIES: VOIES, PLACES: PLACES, VISE: VISE, LIEUX: LIEUX, EPREUVES: EPREUVES, ORDRE: ORDRE, suite: suite, melanger: melanger, vol: vol, chat: chat, ordres: ordres, cotes: cotes, HAUT: 7.6 };
})();
if (typeof globalThis !== 'undefined') globalThis.NoelPiste = NoelPiste;
