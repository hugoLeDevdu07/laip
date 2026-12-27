// Un Seul Corps, le corps du joueur : un genou ou un bras qui se lève, lu par le téléphone qu'on tient dessus. Aucune position imposée : on apprend celle du repos, et jusqu'où ce corps-là monte.
var GeantGestes = (function () {
  var borne = GeantRegles.borne, RAD = 180 / Math.PI;
  function norme(v) { return Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]); }
  function angle(a, b) { var n = norme(a) * norme(b); return n < 1 ? 0 : Math.acos(borne((a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / n, -1, 1)) * RAD; }

  // La verticale, vue du téléphone, sans retard. L'accéléromètre seul la mélange aux secousses, et le filtrer coûte un quart de seconde : une éternité quand on crie « pose ! ».
  // Le gyroscope donne donc le mouvement, et l'accéléromètre corrige sa dérive. Si un téléphone les mesure dans des sens différents, les deux se contredisent vite : on s'en passe alors.
  function Aplomb() {
    var g = null, la = 0, lent = null, doute = 0, gyro = true;
    return {
      lire: function (e) {
        var a = e.accelerationIncludingGravity, r = e.rotationRate, t = e.timeStamp || performance.now(), dt = borne((t - la) / 1000, 0, 0.1), w, x, k, n; if (!a || a.x === null || a.x === undefined) return g; a = [a.x, a.y, a.z]; la = t; if (!g) { g = a.slice(); lent = a.slice(); return g; }
        k = 1 - Math.exp(-dt / 0.09); lent = lent.map(function (y, i) { return y + (a[i] - y) * k; });
        if (gyro && r && r.alpha !== null && r.alpha !== undefined && r.gamma !== null) {
          w = [r.alpha * dt / RAD, r.beta * dt / RAD, r.gamma * dt / RAD]; x = [g[0] - (w[1] * g[2] - w[2] * g[1]), g[1] - (w[2] * g[0] - w[0] * g[2]), g[2] - (w[0] * g[1] - w[1] * g[0])]; n = norme(a); k = (1 - Math.exp(-dt / 0.35)) * borne(1.6 - Math.abs(n - 9.8) / 4, 0.15, 1); g = x.map(function (y, i) { return y + (a[i] - y) * k; });
          doute = borne(doute + (angle(g, lent) > 32 ? dt : -dt * 0.5), 0, 9); if (doute > 0.8) { gyro = false; g = lent.slice(); }
        } else g = lent.slice();
        return g;
      },
      gyro: function () { return gyro; },
    };
  }

  // Un levier : de 0, au repos, à 1, levé à fond. mort : ce qu'on ignore, en degrés. plein : l'angle d'un geste complet, appris pendant l'essai, entre mini et maxi.
  // oubli : un genou qu'on tiendrait en l'air plus de quatre secondes, c'est une nouvelle position de repos. Un bras, lui, peut rester tendu toute la partie.
  var GENRES = { jambe: { mort: 7, plein: 40, mini: 20, maxi: 62, part: 0.82, oubli: 4 }, bras: { mort: 10, plein: 145, mini: 70, maxi: 165, part: 0.93, oubli: 0 } };
  function Levier(genre) {
    var K = GENRES[genre] || GENRES.jambe, zero = null, plein = K.plein, haut = 0, leve = false, calme = 0, avant = null;
    function raz() { zero = null; haut = 0; leve = false; calme = 0; }
    return {
      raz: raz, plein: function () { return plein; },
      // apprend : on est encore à l'essai, tout ce qu'on voit sert à régler.
      lire: function (g, dt, apprend) {
        if (!g) return 0; if (!zero) { zero = g.slice(); avant = g.slice(); return 0; } var a = angle(g, zero), bouge = angle(g, avant), k; avant = avant.map(function (y, i) { return y + (g[i] - y) * Math.min(1, dt * 4); });
        calme = bouge < 3 ? calme + dt : 0;
        if (a < K.mort + 3) { k = 1 - Math.exp(-dt / (apprend ? 0.8 : 2.5)); zero = zero.map(function (y, i) { return y + (g[i] - y) * k; }); if (apprend && haut > K.mini) plein = borne(haut * K.part, K.mini, K.maxi); if (a < 4) haut = Math.max(0, haut - dt * 12); }
        else { haut = Math.max(haut, a); if (apprend ? calme > 2.6 : K.oubli && calme > K.oubli) { zero = g.slice(); calme = 0; haut = 0; leve = false; return 0; } }
        if (a > K.mort + 2) leve = true; else if (a < K.mort - 1) leve = false; return leve ? borne((a - K.mort) / (plein - K.mort), 0.05, 1) : 0;
      },
    };
  }
  return { Aplomb: Aplomb, Levier: Levier, angle: angle, GENRES: GENRES };
})();
