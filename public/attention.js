// Le hasard des mini-jeux d'attention. Le PC n'envoie qu'une graine : chaque écran en tire exactement la même épreuve, donc personne n'est avantagé.
// Rien ici ne touche à la page : outils/attention-mesures.js rejoue ces mêmes tirages pour calculer l'équilibre.
var Attention = (function () {
  // Une suite de nombres entre 0 et 1, toujours la même pour une même graine.
  function tirage(graine) {
    var a = graine | 0;
    return function () { a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function melanger(t, r) { for (var i = t.length - 1; i > 0; i--) { var k = Math.floor(r() * (i + 1)), x = t[i]; t[i] = t[k]; t[k] = x; } return t; }
  // Loin des dernières places, pour ne rien superposer et obliger l'œil à chercher.
  function place(r, avant, ecart) {
    var p, essais = 0; do { p = { x: r(), y: r() }; } while (++essais < 30 && avant.some(function (q) { return Math.hypot(p.x - q.x, p.y - q.y) < ecart; }));
    return p;
  }

  // Les barèmes, identiques à ceux de lib/defis.js (un essai le vérifie).
  var POINTS = { bon: 5, faute: -10, ordre: 10 };

  // Zone rouge : les sauts du bouton. Il encaisse 2 à 5 touches, rétrécit à chaque saut, et finit par glisser.
  function sauts(graine) {
    var r = tirage(graine), t = [], avant = [];
    for (var i = 0; i < 60; i++) {
      var p = place(r, avant, 0.42); avant = [p];
      p.n = 2 + Math.floor(r() * 4); p.taille = Math.max(54, 132 - i * 8); if (i >= 5) p.vers = place(r, [p], 0.3); t.push(p);
    }
    return t;
  }

  // La Bête ouvre les yeux : sur huit apparitions, cinq yeux, deux cœurs, un crâne. Les deux premières sont toujours des yeux.
  function regards(graine, secondes) {
    var r = tirage(graine), t = [], avant = [], sac = ['oeil', 'oeil'], a = 0.15;
    while (a < secondes - 0.5) {
      if (!sac.length) sac = melanger(['oeil', 'oeil', 'oeil', 'oeil', 'oeil', 'coeur', 'coeur', 'crane'], r);
      var p = place(r, avant, 0.36); avant.push(p); if (avant.length > 3) avant.shift();
      p.t = a; p.quoi = sac.pop(); p.vie = 1.25 - 0.3 * a / secondes; t.push(p); a += 0.36 + r() * 0.24;
    }
    return t;
  }

  // Le sommeil de la Bête : elle dort, frémit, puis ouvre l'œil. Une fois sur quatre, elle frémit et se rendort.
  // FREMIT : le temps le plus court entre le frémissement et l'œil ouvert ; il laisse à tout le monde de quoi lâcher.
  var FREMIT = 0.45, GRACE = 0.12, METRES = 100, FAUTE = 15;
  function sommeil(graine, secondes) {
    var r = tirage(graine), t = [], a = 0, vrais = 0;
    function poser(etat, d) { t.push({ etat: etat, de: a, a: a + d }); a += d; }
    while (a < secondes) {
      poser('dort', 1.3 + r() * 1.9); poser('fremit', FREMIT + r() * 0.3);
      if (r() < 0.75 || !vrais) { poser('ouvre', 0.9 + r() * 0.8); vrais++; }
    }
    return t;
  }
  function etatA(phases, s) { for (var i = 0; i < phases.length; i++) if (s < phases[i].a) return phases[i]; return phases[phases.length - 1]; }
  // La vitesse monte tant qu'on garde le doigt posé, en mètres par seconde.
  function vitesse(tenu) { return Math.min(8, 3 + 3 * tenu); }

  // Les ordres : sept où il faut toucher, trois pièges. Le premier est toujours clair.
  var COULEURS = [['Rouge', '#ff6a4d', '■'], ['Bleu', '#7db8ff', '●'], ['Vert', '#5fe08e', '▲'], ['Jaune', '#ffd34d', '★']];
  function ordres(graine) {
    var r = tirage(graine), a = 0.3, autre = function (c) { return (c + 1 + Math.floor(r() * 3)) % 4; };
    return ['touche'].concat(melanger(['touche', 'touche', 'touche', 'touche', 'sauf', 'sauf', 'muet', 'muet', 'rien'], r)).map(function (quoi, i) {
      var c = Math.floor(r() * 4), o = { quoi: quoi, couleur: c, encre: quoi === 'rien' || i === 0 ? c : autre(c), t: a, duree: 2.3 - i * 0.07, places: melanger([0, 1, 2, 3], r) };
      a += o.duree + 0.35; return o;
    });
  }
  // Ce que vaut une touche : vrai si la Bête la voulait.
  function juste(o, c) { return o.quoi === 'touche' ? c === o.couleur : o.quoi === 'sauf' ? c !== o.couleur : false; }

  // ---------- mode social : on regarde la télé, le téléphone n'est qu'une manette à six touches ----------
  // La télé a un léger retard et le pouce cherche sa touche : tout dure donc un peu plus longtemps, et chaque changement laisse un délai de grâce.
  var ZONES = 6, GRACE_TELE = 0.85, GRACE_SOMMEIL_TELE = 0.3;
  function autreZone(r, evite) { var z; do z = Math.floor(r() * ZONES); while (evite.indexOf(z) >= 0); return z; }
  // Zone rouge : la touche allumée change pour tout le monde au même moment, de plus en plus vite. Deux fois, c'est un crâne : il faut lever le doigt.
  // Sans ces crânes, tapoter vite sans regarder rapporterait plus que regarder (outils/attention-mesures.js).
  function allumages(graine, secondes) {
    var r = tirage(graine), t = [], a = 0.3, z = -1, pieges = [1 + Math.floor(r() * 2), 3 + Math.floor(r() * 2)];
    while (a < secondes - 0.6) { z = autreZone(r, [z]); var piege = pieges.indexOf(t.length) >= 0, d = piege ? 1.7 : 2.5 - 0.8 * a / secondes + r() * 0.4; t.push({ t: a, z: z, piege: piege, fin: Math.min(secondes, a + d) }); a += d; }
    return t;
  }
  // Les yeux, les cœurs et les crânes, chacun dans une des six zones. Jamais deux à la fois dans la même.
  function guet(graine, secondes) {
    var r = tirage(graine), t = [], avant = [], sac = ['oeil', 'oeil'], a = 0.4;
    while (a < secondes - 1.6) {
      if (!sac.length) sac = melanger(['oeil', 'oeil', 'oeil', 'oeil', 'oeil', 'coeur', 'coeur', 'crane'], r);
      var z = autreZone(r, avant); avant.push(z); if (avant.length > 3) avant.shift();
      t.push({ t: a, z: z, quoi: sac.pop(), vie: 1.75 - 0.35 * a / secondes }); a += 0.68 + r() * 0.24;
    }
    return t;
  }
  // Ce que vaut une touche sur la zone z à l'instant s. Zone rouge : 'bon', 'faute', 'crane' (deux fautes d'un coup), ou null pendant le délai de grâce.
  function toucheZone(T, z, s) {
    for (var i = T.length - 1; i >= 0; i--) if (s >= T[i].t) return T[i].z === z && !T[i].piege ? 'bon' : s - T[i].t < GRACE_TELE ? null : T[i].piege ? 'crane' : 'faute';
    return null;
  }
  // Ce qui est ouvert dans la zone z à l'instant s, ou s'y trouvait à l'instant : son numéro, ou -1.
  function ouvertDans(G, z, s) { for (var i = 0; i < G.length; i++) if (G[i].z === z && s >= G[i].t && s < G[i].t + G[i].vie + 0.2) return i; return -1; }

  return { ZONES: ZONES, GRACE_TELE: GRACE_TELE, GRACE_SOMMEIL_TELE: GRACE_SOMMEIL_TELE, allumages: allumages, guet: guet, toucheZone: toucheZone, ouvertDans: ouvertDans, tirage: tirage, POINTS: POINTS, sauts: sauts, regards: regards, sommeil: sommeil, etatA: etatA, vitesse: vitesse, FREMIT: FREMIT, GRACE: GRACE, METRES: METRES, FAUTE: FAUTE, COULEURS: COULEURS, ordres: ordres, juste: juste };
})();
