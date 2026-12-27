// Un Seul Corps, les deux fins. « maison » : il entre, il se cogne, il s'écroule, et c'est la maison qui ronfle. « pierre » : le soleil le trouve dehors, et il devient la statue du coin.
// c : ce que la scène prête (voir ici() dans geant-dessin.js). Rend { camera, animer, geant, jour, coupe, fin }.
var GeantFilm = (function () {
  var doux = GeantRegles.doux, borne = GeantRegles.borne, PI = Math.PI;
  // Marcher tout seul : c compte les foulées. Un pied posé ne glisse pas, l'autre passe devant.
  function foulee(z0, d, haut) { var pas = 1.25; return [0, 1].map(function (i) { var c = d / pas + i * 0.5, n = Math.floor(c), u = c - n, ici = (n - i * 0.5 + 0.25) * pas; if (u < 0.5) return { z: z0 + ici, h: 0 }; u = (u - 0.5) * 2; return { z: z0 + ici + pas * doux(0, 1, u), h: Math.sin(u * PI) * haut }; }); }
  function Maison(c) {
    var t = 0, L = c.L, zp = L.palaceZ || c.marche.z + 4.6, z0 = c.marche.z, F, dit = {}, porte = 0, oiseaux = [], T = c.T, m4 = new T.Matrix4(), q = new T.Quaternion().setFromEuler(new T.Euler(0, PI, 0)), ech = new T.Vector3(1, 1, 1), pos = new T.Vector3(0, 0, zp), saut = 0, seuil = zp - 0.95; if (L.palace) L.palace.visible = L.porte.visible = true; L.ciel.rotation.y = L.collines.rotation.y = PI;
    function une(n, a, f) { if (t >= a && !dit[n]) { dit[n] = 1; f(); } }
    for (var i = 0; i < 7; i++) oiseaux.push({ x: -1.6 + i * 0.5, a: 10.2 + i * 0.35 });
    F = { jour: 0.5, coupe: true, derriere: true, animer: function (dt) {
      t += dt; F.jour = t < 7 ? 0.5 + t * 0.02 : 0.64 + 0.36 * doux(8.5, 13, t); saut = Math.max(0, saut - dt * 1.6); var ouvre = t < 6 ? doux(1.2, 2, t) : 1 - doux(6.05, 6.22, t); porte = ouvre; if (L.porte) L.porte.rotation.y = PI - 1.95 * ouvre;
      if (ouvre > 0.05) for (var k = 0; k < 4; k++) c.halos.a(0, 0.05, zp - 0.9 - k * 0.7, 1.1 + k * 0.25, '#ffb050', ouvre * (0.9 - k * 0.2));
      une('porte', 1.2, function () { c.quand('porte'); }); une('bong', 3.3, function () { c.mot('BONG !', 'gros', 0, 3.1, seuil); c.secouer(0.8); c.feux(0, 3, seuil + 0.1, 30, '#ffe08a', 1.8); c.quand('bong'); chute(26); });
      une('claque', 6.2, function () { c.secouer(0.5); c.quand('claque'); chute(18); }); une('boum', 7, function () { c.secouer(1); saut = 1; c.quand('boum'); chute(90); c.mot('BADABOUM !', 'gros', 0, 3.4, zp - 0.4); for (var a = -4; a < 5; a++) c.poussiere(a * 0.6, 0.2, zp - 0.6, 4, '#eef3fb', 1.1, { taille: 0.7, vie: 1.8, vz: -1.5 }); });
      une('eteint', 7.6, function () { c.quand('eteint'); }); F.nuit = t < 7.6 ? 1 : t < 7.85 ? Math.floor(t * 30) % 2 : 0.05;
      // La maison respire : elle se gonfle, puis elle souffle par la cheminée.
      var r = t > 8.2 ? (t - 8.2) / 2.3 : 0, u = r % 1, g = t > 8.2 ? (u < 0.45 ? doux(0, 0.45, u) : 1 - doux(0.5, 0.85, u)) : 0, ro = saut * Math.sin(saut * 22) * 0.09; ech.set(1 + 0.05 * g - ro, 1 + 0.035 * g + ro * 1.4, 1 + 0.05 * g - ro); if (L.palace) { m4.compose(pos, q, ech); L.palace.setMatrixAt(0, m4); L.palace.instanceMatrix.needsUpdate = true; }
      if (t > 8.2) { var n = Math.floor(r); if (u > 0.5 && !dit['z' + n]) { dit['z' + n] = 1; c.mot(['Rrrr… pfff', 'Zzz…', 'Rrrron…', 'Zzz…'][n % 4], n % 2 ? 'zzz' : 'zzz', -1.6, 5.4, zp + 1.4); c.quand('ronfle'); } if (u > 0.5 && u < 0.8 && Math.random() < dt * 30) c.poussiere(-1.6, 5.3, zp + 1.5, 1, '#ffffff', 0.35, { taille: 0.7, vie: 2, haut: 0.9 }); }
      oiseaux.forEach(function (o) { if (t < o.a) return; var v = borne((t - o.a) / 0.9, 0, 1), y = 5.02 - Math.abs(o.x) * 0.62; c.poser('oiseau', o.x + (1 - v) * 4, y + (1 - v) * 2 + (v < 1 ? 0.1 * Math.sin(t * 30) : 0.02 * Math.abs(Math.sin(t * 5 + o.x * 3))), zp + 0.5, 0, v < 1 ? -PI / 2 : PI, 0, 1.6); }); une('photo', 12.4, c.prendre);
    }, geant: function (G, dt) {
      G.racine.visible = t < 6.05; if (!G.racine.visible) return; var d = borne(t / 2.9, 0, 1) * (seuil - 0.1 - z0) + Math.max(0, t - 4.4) * 1.05, choc = t > 3.3 ? Math.exp(-(t - 3.3) * 3.4) : 0, baisse = doux(3.9, 4.5, t); if (t > 3.05 && t < 4.4) d = seuil - 0.1 - z0; G.racine.scale.y = 1 - 0.2 * baisse; G.racine.position.z = -0.35 * choc;
      G.poser({ pieds: foulee(z0, d, 0.42), a: 0.28 * Math.sin(t * 2.6) * (1 - baisse), bras: [0.42 + 0.12 * Math.sin(t * 3) - 0.3 * baisse + 0.5 * choc, 0.42 + 0.12 * Math.cos(t * 3) - 0.3 * baisse + 0.5 * choc], cri: choc, paup: t > 3.3 ? 0.95 : 0.55, regard: [0, t < 3.3 ? 0.1 : -0.4], vitesse: 0.8 }, dt);
    }, camera: function (asp) { var k = Math.max(1, 1.15 / asp); if (t < 6.3) { var s = t / 6.3; return [-4.2 * (asp < 1 ? 0.6 : 1), 2.5, zp - 9 * k + 2.4 * s, 0.1, 1.75, zp - 2 + 1.4 * s, 40]; } if (t < 6.36) F.coupe = true; var v = doux(6.3, 15, t); return [2.6 + 1.6 * v, 2.6 + 1.7 * v, zp - (9.2 + 4.6 * v) * k, 0, 2.55 + 0.5 * v, zp, 38]; },
    fin: function () { L.ciel.rotation.y = L.collines.rotation.y = 0; if (L.palace) L.palace.visible = L.porte.visible = false; c.geant.racine.visible = true; c.geant.racine.scale.y = 1; c.geant.racine.position.z = 0; } };
    function chute(n) { for (var k = 0; k < n; k++) c.poussiere((Math.random() - 0.5) * 5, 3 + Math.random() * 1.4, zp - 0.5 - Math.random() * 0.4, 1, '#ffffff', 0.4, { lourd: 4, taille: 0.2, enfle: 0.4, vie: 1.3, o: 0.95, haut: 0 }); }
    return F;
  }
  function Pierre(c) {
    var t = 0, z = c.marche.z, dit = {}, F, fige = false, oiseaux = [], badauds = [], i, a = c.D.alea;
    function une(n, q, f) { if (t >= q && !dit[n]) { dit[n] = 1; f(); } }
    [[1.38, 2.62, 0.05], [1.12, 2.55, 0], [-0.62, 3.36, 0.1], [-1.2, 2.5, 0.02], [0.05, 3.72, 0], [-1.45, 2.66, 0.05]].forEach(function (p, n) { oiseaux.push({ p: p, a: 8 + n * 0.55, s: n % 2 ? 1 : -1 }); }); for (i = 0; i < 26; i++) { var an = -0.2 + a(i) * 3.5, r = 1.25 + a(i * 5) * 1.1; badauds.push({ x: Math.cos(an) * r, z: Math.sin(an) * r * 0.8 + 0.3, a: 8.2 + a(i * 7) * 2.6, k: a(i * 11), f: 9 + a(i * 13) * 5 }); }
    F = { jour: 0.6, coupe: false, animer: function (dt) {
      t += dt; F.jour = 0.66 + 0.34 * doux(0.4, 3.2, t); une('soleil', 0.6, function () { c.quand('soleil'); }); une('oh', 1.7, function () { c.mot('Oh non…', 'petit', 0.9, 3.5, z + 0.4); }); une('pierre', 2.6, function () { c.quand('pierre'); });
      var u = borne((t - 2.6) / 4, 0, 1); c.geant.U.uPierre.value = u; if (u > 0 && u < 1) { var y = u * 3.5; for (var k = 0; k < 2; k++) if (Math.random() < dt * 40) c.feux((Math.random() - 0.5) * 1.6, y, z + 0.4, 1, '#ffb050', 0.5, { lourd: 1.5, vie: 0.8, taille: 0.1 }); if (Math.random() < dt * 10) c.poussiere((Math.random() - 0.5) * 1.2, y * 0.8, z + 0.5, 1, '#a8a8b0', 0.3, { lourd: 1, taille: 0.25 }); }
      une('clac', 6.6, function () { fige = true; c.secouer(0.7); c.anneau(0, 0.05, z, 3.2, '#c8c8d0'); c.quand('fige'); });
      oiseaux.forEach(function (o, n) { if (t < o.a) return; var v = doux(0, 1.1, t - o.a), w = v < 1 ? 1 : 0; c.poser('oiseau', o.p[0] + (1 - v) * 4 * o.s, o.p[1] + (1 - v) * 2.4 + (w ? 0.08 * Math.sin(t * 28 + n) : 0.015 * Math.abs(Math.sin(t * 4 + n * 2))), z + o.p[2] + (1 - v), 0, w ? -o.s * PI / 2 : Math.sin(t * 0.8 + n * 2) * 1.2, 0, 1.5); if (v >= 1 && !dit['o' + n]) { dit['o' + n] = 1; c.quand('oiseau'); } });
      badauds.forEach(function (b) { if (t < b.a) return; var v = borne((t - b.a) / 1.6, 0, 1), x = b.x * (1 + (1 - v) * 1.6), zz = z + b.z + (1 - v) * 0.8, an2 = Math.atan2(-x, z - zz); c.poser('gens', x, v < 1 ? Math.abs(Math.sin(t * 14 + b.k * 9)) * 0.05 : Math.max(0, Math.sin(t * 5 + b.k * 30)) * 0.03, zz, 0, an2, 0, 1.25, 1.25, 1.25, ['#ffd23f', '#ff6a5a', '#7de08a', '#6ad8ff'][Math.floor(b.k * 4)]); if (v >= 1 && t > b.f) { b.f = t + 1.5 + Math.random() * 4; c.feux(x, 0.2, zz, 1, '#ffffff', 0, { lourd: 0, haut: 0, taille: 0.45, vie: 0.22, lum: 4 }); c.quand('flash'); } }); une('photo', 11.2, c.prendre);
    }, geant: function (G, dt) {
      var s = c.etat, f = doux(0.5, 1.6, t), p = doux(1.8, 3.4, t); G.poser({ pieds: [{ z: s.f[0].z * (1 - p) + (z + 0.12) * p, h: 0.42 * p * (1 - 0.1 * Math.sin(t * 9)) }, { z: s.f[1].z * (1 - p) + z * p, h: 0 }], a: fige ? 0.1 : 0.1 * p + 0.06 * Math.sin(t * 5) * p, bras: [0.42 + 0.3 * p, 0.42 + 0.34 * p], cri: 0.95 * p, paup: 0.4 + 0.6 * f, regard: [-0.2 * f, 0.1 - 0.35 * f], fache: 0 }, fige ? 0 : dt);
    }, camera: function (asp) { var k = Math.max(1, 0.95 / asp); if (t < 2.4) return [0.5, 2.5, z + 5.2 * k, 0, 2.55, z, 34]; if (t < 6.8) { var u = doux(2.4, 6.6, t); return [-1.2 + 0.6 * u, 1.1 + 1.3 * u, z + (7.4 - 1.6 * u) * k, 0, 1.75 + 0.6 * u, z, 36]; } var v = doux(6.8, 15, t); return [-0.6 + 2.6 * v, 2.2 - 0.7 * v, z + (5.6 + 3.4 * v) * k, 0, 2 - 0.1 * v, z, 36]; },
    fin: function () { c.geant.U.uPierre.value = 0; } }; return F;
  }
  return function (c, nom) { return nom === 'maison' ? Maison(c) : Pierre(c); };
})();
