// Évasion : les murs et les déplacements. Le même code tourne sur le PC et sur les téléphones : le téléphone bouge son joueur
// sans attendre la réponse du PC, et les deux tombent d'accord. Unité : le mètre.
(function (racine) {
  var RAYON = 0.32, PAS = 0.1; // on avance par petits pas, bien plus courts que l'épaisseur d'un mur : impossible de le sauter
  function preparer(P) { // range les solides par case de 1 m, pour ne tester que les voisins
    P.cases = []; for (var i = 0; i < P.L * P.H; i++) P.cases.push([]);
    P.solides.forEach(function (s) { // [x, y, l, h] ou [x, y, rayon]
      var r = s.length === 3, a = r ? s[0] - s[2] : s[0], b = r ? s[1] - s[2] : s[1], c = r ? s[0] + s[2] : s[0] + s[2], d = r ? s[1] + s[2] : s[1] + s[3], m = RAYON + PAS + 0.05;
      for (var y = Math.max(0, Math.floor(b - m)); y <= Math.min(P.H - 1, Math.floor(d + m)); y++) for (var x = Math.max(0, Math.floor(a - m)); x <= Math.min(P.L - 1, Math.floor(c + m)); x++) P.cases[y * P.L + x].push(s);
    });
    return P;
  }
  // De combien ce solide pousse un disque : [dx, dy], ou null s'il ne le touche pas.
  function pousse(s, x, y, r) {
    if (s.length === 3) { var ex = x - s[0], ey = y - s[1], d = Math.sqrt(ex * ex + ey * ey), t = s[2] + r; if (d >= t) return null; if (d < 1e-6) return [t, 0]; return [ex / d * (t - d), ey / d * (t - d)]; }
    var px = Math.max(s[0], Math.min(s[0] + s[2], x)), py = Math.max(s[1], Math.min(s[1] + s[3], y)), dx = x - px, dy = y - py, q = dx * dx + dy * dy;
    if (q >= r * r) return null;
    if (q > 1e-9) { q = Math.sqrt(q); return [dx / q * (r - q), dy / q * (r - q)]; }
    var g = x - s[0], e = s[0] + s[2] - x, h = y - s[1], b = s[1] + s[3] - y, m = Math.min(g, e, h, b);
    return m === g ? [-g - r, 0] : m === e ? [e + r, 0] : m === h ? [0, -h - r] : [0, b + r];
  }
  function voisins(P, x, y) { return P.cases[Math.max(0, Math.min(P.H - 1, Math.floor(y))) * P.L + Math.max(0, Math.min(P.L - 1, Math.floor(x)))]; }
  function libre(P, x, y, r) { // la place est-elle libre ?
    if (r === undefined) r = RAYON; if (x < r || y < r || x > P.L - r || y > P.H - r) return false;
    var l = voisins(P, x, y); for (var i = 0; i < l.length; i++) if (pousse(l[i], x, y, r - 0.002)) return false; return true;
  }
  // Déplace p de (dx, dy) en glissant le long des obstacles. Une position qui toucherait encore un mur est refusée, toujours.
  function bouger(P, p, dx, dy) {
    var d = Math.sqrt(dx * dx + dy * dy), n = Math.max(1, Math.ceil(d / PAS)), ux = dx / n, uy = dy / n;
    for (var k = 0; k < n; k++) {
      var x = p.x + ux, y = p.y + uy;
      for (var tour = 0; tour < 4; tour++) { var l = voisins(P, x, y), touche = false; for (var i = 0; i < l.length; i++) { var v = pousse(l[i], x, y, RAYON); if (v) { x += v[0]; y += v[1]; touche = true; } } if (!touche) break; }
      if (libre(P, x, y) && Math.abs(x - p.x) + Math.abs(y - p.y) < PAS * 3) { p.x = x; p.y = y; }
      else if (libre(P, p.x + ux, p.y)) p.x += ux; else if (libre(P, p.x, p.y + uy)) p.y += uy; else break;
    }
    return p;
  }
  // Un pas de joueur : le joystick (jx, jy, longueur 0 à 1) et ses deux vitesses. Au-delà de COURSE, on court.
  var COURSE = 0.72;
  function avancer(P, p, jx, jy, marche, course, dt) {
    var m = Math.sqrt(jx * jx + jy * jy); if (m < 0.12) return false; if (m > 1) { jx /= m; jy /= m; m = 1; }
    var court = m >= COURSE, v = court ? course : marche * Math.min(1, 0.45 + m / COURSE * 0.55); bouger(P, p, jx / m * v * dt, jy / m * v * dt); return court;
  }
  // Le doigt sur le joystick : à d pixels du centre d'un cercle de rayon R, combien pousse-t-on (0 à 1) et court-on ?
  // Tout le cercle est à la marche, à pleine allure dès la moitié ; on court en sortant du cercle, et on ne se remet à marcher
  // qu'une fois bien rentré : un pouce qui tremble sur la limite ne fait pas de bruit. bord : distance du doigt au bord de
  // l'écran ; tout au bord on court aussi, sinon un pouce posé trop près du bord ne le pourrait jamais.
  function pousser(d, R, bord, court) {
    if (d < 8) return { m: 0, court: false };
    court = d >= R * (court ? 0.8 : 1) || d >= R * 0.5 && bord < (court ? 28 : 12);
    return { m: court ? 1 : (COURSE - 0.02) * Math.min(1, Math.max(0.2, d / (R * 0.5))), court: court };
  }
  // Le tapis roulant sous les pieds : [x, y, longueur, largeur, en travers ?]. sens vaut 1 ou -1.
  function porter(P, p, tapis, v, dt) {
    for (var i = 0; i < tapis.length; i++) { var t = tapis[i]; if (p.x > t[0] && p.x < t[0] + t[2] && p.y > t[1] && p.y < t[1] + t[3]) { bouger(P, p, t[4] ? 0 : v * dt, t[4] ? v * dt : 0); return true; } }
    return false;
  }
  racine.ZombiesCorps = { porter: porter, pousser: pousser, RAYON: RAYON, COURSE: COURSE, preparer: preparer, libre: libre, bouger: bouger, avancer: avancer };
})(typeof window !== 'undefined' ? window : globalThis);
