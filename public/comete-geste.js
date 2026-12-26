// Bowling Comète, le geste : balancer le bras et lâcher la boule. Sans page ni capteur direct, pour s'essayer aussi hors du téléphone (outils/comete.test.js).
// On ne lit que la rotation du téléphone, en degrés par seconde autour de ses trois axes : x vers la droite de l'écran, y vers le haut de l'écran, z vers les yeux.
// Bras pendant, écran devant soi, un balancer vers l'avant tourne autour de x dans le sens positif, sur iPhone comme sur Android.
var CometeGeste = (function () {
  function borne(x, a, b) { return x < a ? a : x > b ? b : x; }
  var R = {
    mou: 105,           // en dessous, ce n'est pas un balancer
    vite: [120, 640],   // du geste le plus doux au plus fort utile, en degrés par seconde. Au-delà, forcer n'ajoute rien : personne n'a besoin de jeter son bras
    fenetre: 480,       // on cherche l'élan dans la demi-seconde qui précède le lâcher
    retard: [170, 300], // lâchée plus de 0,17 s après le plus fort de l'élan, la boule s'envole un peu, puis beaucoup
    auto: 430,          // le doigt oublié sur l'écran : elle part seule
    effet: [10, 42],     // degrés de poignet entre le début de l'élan et le lâcher : téléphone resté droit, aucun effet ; tout l'effet au bout
    devie: [7, 32],     // degrés entre l'élan en arrière et l'élan en avant : le bras croise devant soi ou s'écarte
  };
  function pente(x, l) { var u = borne((Math.abs(x) - l[0]) / (l[1] - l[0]), 0, 1); return x < 0 ? -u : u; }

  function Suivi() {
    var l = [], pris = null, tors = 0, angle = 0, sommet = 0, sommetA = 0, S = {};
    // t en millisecondes, w = [x, y, z] en degrés par seconde.
    S.mesure = function (t, w) {
      var d = l.length ? borne((t - l[l.length - 1].t) / 1000, 0, 0.06) : 0, r = Math.PI / 180 * d;
      // La torsion du poignet fait tourner les axes du téléphone : on ramène tout au repère du début, pour juger le bras sans elle.
      tors += w[1] * r; var c = Math.cos(tors), s = Math.sin(tors);
      l.push({ t: t, d: d, w: [w[0] * c + w[2] * s, w[1], w[2] * c - w[0] * s] }); while (l.length > 2 && l[0].t < t - 1500) l.shift();
      angle = borne((angle + w[0] * d) * (1 - d * 0.5), -110, 110); if (pris !== null && w[0] > sommet) { sommet = w[0]; sommetA = t; }
    };
    S.prendre = function (t) { pris = t; tors = 0; angle = 0; sommet = 0; l = []; };
    S.angle = function () { return borne(angle / 60, -1, 1); }; // le bras du personnage : -1 en arrière, 1 en avant
    S.tenue = function () { return pris !== null; };
    // Le doigt est resté posé alors que l'élan est fini : il faut lâcher pour le joueur.
    S.oubliee = function (t) { return pris !== null && sommet > 250 && t - sommetA > R.auto; };
    S.oublier = function () { pris = null; };
    // Le doigt se lève à l'instant t. À appeler un peu après (70 ms), pour avoir vu la fin de l'élan. Rend { ok, f, e, d, h } ou { ok: false, quoi: 'mou' | 'derriere' }.
    S.lacher = function (t) {
      pris = null; var i, n = l.filter(function (m) { return m.t > t - 900 && m.t <= t + 75; }); if (n.length < 4) return { ok: false, quoi: 'mou' };
      // L'axe du balancer, quelle que soit la façon de tenir le téléphone : la direction où il tourne le plus, en dehors de la torsion du poignet.
      var xx = 0, zz = 0, xz = 0; n.forEach(function (m) { xx += m.w[0] * m.w[0]; zz += m.w[2] * m.w[2]; xz += m.w[0] * m.w[2]; }); var a = 0.5 * Math.atan2(2 * xz, xx - zz), ax = Math.cos(a), az = Math.sin(a);
      var v = n.map(function (m) { return m.w[0] * ax + m.w[2] * az; }), sens = 1;
      // Tenu franchement de côté, on ne sait pas où est l'avant : l'élan vers l'avant est alors le dernier des deux.
      var p = 0, q = 0, pt = 0, qt = 0; v.forEach(function (x, j) { if (x > p) { p = x; pt = n[j].t; } if (x < q) { q = x; qt = n[j].t; } });
      if (Math.abs(ax) < 0.45) sens = p < 90 ? -1 : q > -90 ? 1 : pt > qt ? 1 : -1;
      else if (q < -300 && -q > p * 1.8 && qt > pt) sens = -1; // téléphone tenu à l'envers
      var fort = 0, ou = -1, recul = 0; for (i = 0; i < n.length; i++) { v[i] *= sens; if (n[i].t < t - R.fenetre) continue; if (v[i] > fort) { fort = v[i]; ou = i; } if (n[i].t > t - 260 && n[i].t <= t && -v[i] > recul) recul = -v[i]; }
      if (fort < R.mou) return { ok: false, quoi: recul > 120 && Math.abs(ax) > 0.6 ? 'derriere' : 'mou' };
      // Une pointe isolée est un choc, pas un élan : on prend la moyenne autour du sommet.
      var s = 0, c = 0; for (i = Math.max(0, ou - 2); i <= Math.min(n.length - 1, ou + 2); i++) { s += v[i]; c++; } var f = Math.max(s / c, fort * 0.8), poignet = 0, travers = 0, long = 0, large = 0, debut = ou; while (debut > 0 && v[debut - 1] > 20) debut--;
      // L'axe de l'élan en arrière dit où est « tout droit » pour ce joueur ; sans élan, on ne lui reproche rien.
      var bx = 0, bz = 0; for (i = 0; i < debut; i++) if (v[i] < -40) { bx -= n[i].w[0] * n[i].d; bz -= n[i].w[2] * n[i].d; } var bl = Math.hypot(bx, bz), ax0 = bl > 12 ? bx / bl : ax * sens, az0 = bl > 12 ? bz / bl : az * sens;
      // Le poignet se juge du début du geste au lâcher : téléphone revenu droit, la boule suit la ligne ; encore tourné, elle dévie, même s'il a tourné tôt.
      for (i = 0; i < n.length; i++) if (n[i].t <= Math.max(t, n[ou].t) + 40) poignet += n[i].w[1] * n[i].d;
      // Le bras de travers, sur tout l'élan. La torsion du poignet n'entre pas dans la déviation.
      for (i = debut; i < n.length; i++) { if (n[i].t <= Math.max(t, n[ou].t) + 20) { long += v[i] * n[i].d; large += (n[i].w[2] * ax0 - n[i].w[0] * az0) * n[i].d; } }
      travers = Math.atan2(large, Math.max(15, long)) * 180 / Math.PI;
      var u = borne((f - R.vite[0]) / (R.vite[1] - R.vite[0]), 0, 1), e = pente(poignet, R.effet), d = -pente(travers, R.devie);
      return { ok: true, f: Math.pow(u, 0.85), e: e, d: d, h: borne((t - n[ou].t - R.retard[0]) / R.retard[1], 0, 1), vitesse: Math.round(f), poignet: Math.round(poignet), travers: Math.round(travers), retard: Math.round(t - n[ou].t) };
    };
    return S;
  }
  // Au doigt : on pousse la boule vers le haut et on lâche dans l'élan. P : [[t, x, y], …] en pixels, large : largeur de l'écran.
  // La vitesse du doigt donne la force, sa direction la déviation, la courbe du trait l'effet. Mêmes bornes que le bras, ni plus fort ni plus rapide.
  function doigt(P, large) {
    var z = P[P.length - 1], i, D = P.filter(function (p) { return p[0] >= z[0] - 130; }), a = D[0]; if (!a || D.length < 2) return { ok: false, quoi: 'mou' };
    var dt = Math.max(12, z[0] - a[0]), vx = (z[1] - a[1]) / dt, vy = (a[2] - z[2]) / dt, k = 390 / Math.max(280, large), v = vy * k; if (v < 0.25) return { ok: false, quoi: vy * k < -0.6 ? 'derriere' : 'mou' };
    // Le trait qui monte, depuis son point le plus bas.
    var bas = 0; for (i = 0; i < P.length; i++) if (P[i][2] >= P[bas][2]) bas = i; var T = P.slice(bas), e = 0; if (T.length > 4) { var m = T[Math.floor(T.length / 2)], a1 = Math.atan2(m[1] - T[0][1], Math.max(6, T[0][2] - m[2])), a2 = Math.atan2(z[1] - m[1], Math.max(6, m[2] - z[2])); e = pente((a2 - a1) * 180 / Math.PI, [8, 42]); }
    // Un trait courbe part de travers à la fin : on ne compte pas deux fois la même courbe.
    var dir = T.length > 1 ? Math.atan2(z[1] - T[0][1], Math.max(20, T[0][2] - z[2])) * 180 / Math.PI : Math.atan2(vx, vy) * 180 / Math.PI;
    return { ok: true, f: Math.pow(borne((v - 0.25) / 2.1, 0, 1), 0.85), e: e, d: pente(dir, [2, 40]), h: 0 };
  }
  return { Suivi: Suivi, doigt: doigt, R: R };
})();
if (typeof globalThis !== 'undefined') globalThis.CometeGeste = CometeGeste;
