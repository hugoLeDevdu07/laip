// Un Seul Corps, le corps du joueur : un genou ou un bras qui se lève, lu par le téléphone qu'on tient dessus. Aucune position imposée : on apprend celle du repos, et jusqu'où ce corps-là monte.
var GeantGestes = (function () {
  var borne = GeantRegles.borne, RAD = 180 / Math.PI;
  function norme(v) { return Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]); }
  function angle(a, b) { var n = norme(a) * norme(b); return n < 1 ? 0 : Math.acos(borne((a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / n, -1, 1)) * RAD; }

  // La verticale, vue du téléphone, sans retard. L'accéléromètre seul la mélange aux secousses, et le filtrer coûte un quart de seconde : une éternité quand on crie « pose ! ».
  // Le gyroscope donne donc le mouvement, et l'accéléromètre corrige sa dérive. Selon les navigateurs, alpha est le premier axe ou le troisième : à chaque mouvement, on regarde quelle
  // lecture suit l'accéléromètre, et on se passe du gyroscope si aucune ne lui ressemble.
  var AXES = [[0, 1, 2], [1, 2, 0]];
  function tourne(g, w) { return [w[2] * g[1] - w[1] * g[2], w[0] * g[2] - w[2] * g[0], w[1] * g[0] - w[0] * g[1]]; }
  function fois(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function Aplomb() {
    var g = null, la = 0, lent = null, mode = 0, muet = 0, vrai = [0, 0, 0], dernier = null, suivi = AXES.map(function () { return { d: [0, 0, 0], accord: 0, force: 0 }; });
    return {
      lire: function (e) {
        var a = e.accelerationIncludingGravity, r = e.rotationRate, t = e.timeStamp || performance.now(), dt = borne((t - la) / 1000, 0, 0.1), k, vite, best = -1, f; if (!a || a.x === null || a.x === undefined) return g; a = [a.x, a.y, a.z]; la = t; if (!g) { g = a.slice(); lent = a.slice(); dernier = a; return g; }
        k = 1 - Math.exp(-dt / (mode < 0 ? 0.13 : 0.09)); lent = lent.map(function (y, i) { return y + (a[i] - y) * k; });
        if (!r || r.alpha === null || r.alpha === undefined || r.gamma === null) { if (++muet > 20) mode = -1; g = lent.slice(); return g; }
        vite = [r.alpha * dt / RAD, r.beta * dt / RAD, r.gamma * dt / RAD]; f = Math.exp(-dt); vrai = vrai.map(function (y, i) { return (y + a[i] - dernier[i]) * f; }); dernier = a;
        suivi.forEach(function (s, c) {
          var w = tourne(lent, AXES[c].map(function (i) { return vite[i]; })), h = Math.exp(-dt / 8); s.d = s.d.map(function (y, i) { return (y + w[i]) * f; }); s.accord = s.accord * h + fois(s.d, vrai) * dt; s.force = s.force * h + norme(s.d) * norme(vrai) * dt;
          if (s.force > 20 && s.accord > 0.15 * s.force && (best < 0 || s.accord / s.force > suivi[best].accord / suivi[best].force)) best = c;
        });
        if (Math.max(suivi[0].force, suivi[1].force) > 20) mode = best; if (mode < 0) { g = lent.slice(); return g; }
        k = (1 - Math.exp(-dt / 0.35)) * borne(1.6 - Math.abs(norme(a) - 9.8) / 4, 0.15, 1); g = g.map(function (y, i) { return y + tourne(g, AXES[mode].map(function (j) { return vite[j]; }))[i]; }).map(function (y, i) { return y + (a[i] - y) * k; }); return g;
      },
      gyro: function () { return mode >= 0; }, mode: function () { return mode; },
    };
  }

  // Un levier : de 0, au repos, à 1, levé à fond. mort : ce qu'on ignore, en degrés. plein : l'angle d'un geste complet, appris pendant l'essai, entre mini et maxi.
  // oubli : un genou qu'on tiendrait en l'air plus de quatre secondes, c'est une nouvelle position de repos. Un bras, lui, peut rester tendu toute la partie.
  var GENRES = { jambe: { mort: 7, plein: 40, mini: 20, maxi: 62, part: 0.82, oubli: 4 }, bras: { mort: 10, plein: 145, mini: 70, maxi: 165, part: 0.93, oubli: 0 } };
  function Levier(genre) {
    var K = GENRES[genre] || GENRES.jambe, zero = null, plein = K.plein, haut = 0, leve = false, calme = 0, avant = null, tient = 9, dernier = 0;
    // flou : pas de gyroscope. L'élan d'un membre qui part ou s'arrête se prend alors pour une pente : un lever ou un poser qui changerait d'avis aussitôt ne compte pas.
    function raz() { zero = null; haut = 0; leve = false; calme = 0; }
    return {
      raz: raz, plein: function () { return plein; },
      // apprend : on est encore à l'essai, tout ce qu'on voit sert à régler.
      lire: function (g, dt, apprend, flou) {
        if (!g) return 0; if (!zero) { zero = g.slice(); avant = g.slice(); return 0; } var a = angle(g, zero), bouge = angle(g, avant), k; avant = avant.map(function (y, i) { return y + (g[i] - y) * Math.min(1, dt * 4); });
        calme = bouge < 3 ? calme + dt : 0;
        if (a < K.mort + 3) { k = 1 - Math.exp(-dt / (apprend ? 0.8 : 2.5)); zero = zero.map(function (y, i) { return y + (g[i] - y) * k; }); if (apprend && haut > K.mini) plein = borne(haut * K.part, K.mini, K.maxi); if (a < 4) haut = Math.max(0, haut - dt * 12); }
        else { haut = Math.max(haut, a); if (apprend ? calme > 2.6 : K.oubli && calme > K.oubli) { zero = g.slice(); calme = 0; haut = 0; leve = false; return 0; } }
        tient += dt; if (a > K.mort + (flou ? 5 : 2) ? !leve : a < K.mort - 1 && leve) { if (tient < (flou ? 0.5 : 0.25)) return leve ? dernier : 0; leve = !leve; tient = 0; }
        return leve ? (dernier = borne((a - K.mort) / (plein - K.mort), 0.05, 1)) : 0;
      },
    };
  }
  return { Aplomb: Aplomb, Levier: Levier, angle: angle, GENRES: GENRES };
})();
if (typeof globalThis !== 'undefined') globalThis.GeantGestes = GeantGestes;
