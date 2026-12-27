// À bas la Flemme !, la Flemme elle-même : un canapé vivant. Son squelette, ses yeux, sa bouche, ses bras mous, son bonnet, et ce qu'elle perd à chaque épreuve.
// La scène lui dit quoi faire avec `vise` (bouche, paupières, sourcils, regard, poings) ; elle y va avec ses ressorts, et le velours tremble quand on la frappe.
var FlemmeElle = (function () {
  var M = FlemmeModeles, LA = M.LA, U = M.U, borne = FlemmeRegles.borne;
  function vers(a, b, dt, v) { return a + (b - a) * (1 - Math.exp(-dt * v)); }
  function Ressort(k, c) { var o = { x: 0, v: 0, pas: function (dt, but) { for (var r = dt; r > 1e-5; r -= 0.016) { var h = Math.min(0.016, r); o.v += ((but - o.x) * k - o.v * c) * h; o.x += o.v * h; } return o.x; } }; return o; }
  // Au repos, ses poings sont de simples accoudoirs. Repère : ses pieds au sol, devant vers +z.
  var REPOS = [[-8.3, 4.7, 4.4], [8.3, 4.7, 4.4]], EPAULE = [6.2, 6.6, 0.2];

  function* construire(T, sc, q) {
    var ombre = q > 1, vel = M.matiere('velours', { mou: 1, r: 0.92 }), obj = M.matiere('objet', { r: 0.72 }), lisse = M.matiere('lisse', { r: 0.2 }), g = new T.Group(), e = { g: g, vel: vel };
    function maille(geo, m, p, x, y, z) { var a = new T.Mesh(geo, m); a.position.set(x || 0, y || 0, z || 0); (p || g).add(a); if (ombre) a.castShadow = a.receiveShadow = true; return a; }
    function groupe(p, x, y, z) { var a = new T.Group(); a.position.set(x, y, z); (p || g).add(a); return a; }
    sc.add(g); g.position.set(0, -4, -5); e.socle = maille(LA.socle(), vel); yield;
    e.mach = groupe(g, 0, 4.75, -2.7); maille(LA.machoire(), vel, e.mach); e.langue = maille(LA.langue(), lisse, e.mach, 0, 0.22, -2.4); yield;
    // La tête bascule autour de sa charnière, tout au fond : la bouche s'ouvre donc très grand. Son palais noir pend derrière la lèvre.
    e.charniere = groupe(g, 0, 4.55, -3.4); e.tete = groupe(e.charniere, 0, 0, 1.9); maille(LA.tete(), vel, e.tete); e.gueule = maille(LA.gueule(), M.matiere('gueule', { r: 1 }), e.tete, 0, -2.2, -0.9); e.gueule.castShadow = false; yield; e.dents = maille(LA.dents(), lisse, e.tete, 0, 0, 1.35); e.nez = maille(LA.nez(), vel, e.tete, 0, 3.25, 2.05); yield;
    e.yeux = [-1, 1].map(function (s) { var o = { g: groupe(e.tete, s * M.YEUX[0], M.YEUX[1], 1.02) }; o.oeil = maille(LA.oeil(), lisse, o.g); o.haut = maille(LA.paupiere(), vel, o.g); o.bas = maille(LA.poche(), vel, o.g); o.sourcil = maille(LA.sourcil(), obj, e.tete, s * M.YEUX[0], 7.5, 1.95); return o; }); e.coquart = maille(LA.coquart(), vel, e.yeux[0].g); e.coquart.visible = false; yield;
    // Le bonnet : sa pointe est un poids au bout d'un élastique.
    var geoB = M.bonnet(); e.bonnet = groupe(e.tete, 0, 0, 0); e.toile = maille(geoB, obj, e.bonnet); e.toile.frustumCulled = false; e.revers = maille(M.garde('revers', function () { return M.F().a(M.to(2.62, 0.5, 8, 26), '#ffffff', 0, 0, 0, { r: [Math.PI / 2, 0, 0], s: [1, 0.66, 1], l: 0.1 }).fin(); }), obj, e.bonnet, -0.7, 9.95, -0.6); e.pompon = maille(LA.pompon(), obj, e.bonnet); var pt = { x: [-8, 12, 1], v: [0, 0, 0] }; yield;
    var tx = M.toilePlaid(); tx.repeat.set(1, 2); e.plaid = maille(M.plaid(3.1, 8.2), M.matiere('plaid', { map: tx, deux: 1, r: 1 }), e.tete, 5.55, 0, 0); yield;
    // Les bras : un poing, un avant-bras, et des coussins mous jusqu'à l'épaule.
    e.bras = [-1, 1].map(function (s, i) { var a = { s: s, g: groupe(g, REPOS[i][0], REPOS[i][1], REPOS[i][2]), p: REPOS[i].slice(), v: [0, 0, 0] }; a.m = maille(LA.bras(), vel, a.g); a.pouce = maille(LA.pouce(), vel, a.g, -s * 1.35, 0.75, 0.35); a.pouce.rotation.z = s * 0.7; a.mou = [0, 1, 2, 3].map(function () { return maille(LA.manche(), vel, g); }); return a; }); yield;
    var ec0 = M.toileEcosse(); ec0.repeat.set(1.5, 1.5); e.jambes = [-1, 1].map(function (s) { var a = { g: groupe(g, s * 5.7, 5.35, 8.3) }; a.jambe = maille(LA.jambe(), obj, a.g, 0, -0.35, -1.6); a.jambe.rotation.x = 0.12; a.pantoufle = maille(LA.pantoufle(), M.matiere('ecosse', { map: ec0, r: 0.95 }), a.g); a.pantoufle.scale.setScalar(0.88); a.pantoufle.rotation.set(-0.3, s * -0.16, 0); a.pied = maille(LA.pied(), obj, a.g, 0, -0.2, -0.7); a.pied.visible = false; a.g.rotation.order = 'ZYX'; return a; }); yield;
    // Ce qui dépasse quand elle est abîmée.
    e.ressorts = [[-3.4, 9.7, -0.4, 0.3], [0.8, 10, -0.6, -0.15], [4, 9.6, -0.5, -0.4]].map(function (p) { var a = maille(LA.ressort(), lisse, e.tete, p[0], p[1], p[2]); a.rotation.z = p[3]; a.visible = false; a.r = Ressort(190, 5); return a; });
    e.bourre = [[-5.9, 6.9, 1.35, 0.4], [4.6, 1.6, 1.8, -0.3], [-1.2, 8.8, 1.7, 0]].map(function (p) { var a = maille(LA.bourre(), obj, e.tete, p[0], p[1], p[2]); a.rotation.z = p[3]; a.visible = false; return a; }); e.bosse = maille(LA.bosse(), vel, e.tete, 1.9, 9.9, 0.2); e.bosse.visible = false; yield;

    // ---------- ce qu'on lui demande, et où elle en est ----------
    var vise = e.vise = { m: 0.05, pau: 0.45, poc: 0.2, sou: 0, ang: 0, rx: 0, ry: 0, rz: 0, ax: 0, ay: 0, mains: [null, null], bat: 9, tremble: 0, x: 0, z: 0, lacet: 0, y: 0, ech: 1, langue: 0, debout: 0 }, c = { m: 0.05, pau: 0.45, poc: 0.2, sou: 0, ang: 0, langue: 0, tremble: 0, ax: 0, ay: 0 }, tan = Ressort(150, 8), rou = Ressort(120, 7), sau = Ressort(170, 9), corps = { x: 0, z: 0, y: 0, lacet: 0, ech: 1, rx: 0, ry: 0, rz: 0, debout: 0 }, cligne = 2, onde = 0, abime = {};
    e.tan = tan; e.rou = rou; e.sau = sau; e.ecart = 0; e.dy = 0; // à la fin, elle se lève et fait des sauts en étoile : l'écart de ses jambes, et sa hauteur
    // Un coup, à un endroit du monde. f : 0,2 une chiquenaude, 1 un gros direct, 2 énorme.
    e.frapper = function (x, y, z, f, cote) { var i = onde = (onde + 1) % 3; U.uGel.value[i].set(x, y, z, 0); U.uGelF.value[i] = Math.min(1.25, 0.16 + f * 0.5); tan.v -= 3.4 * f; rou.v += (cote || 0) * 2.4 * f; sau.v += 4 * f; pt.v[1] += 9 * f; pt.v[0] -= 7 * f; e.ressorts.forEach(function (r) { r.r.v += 6 * f; }); };
    // Ce qu'elle a déjà perdu, épreuve par épreuve.
    e.abimer = function (k, oui) { abime[k] = oui; if (k === 'gant') e.coquart.visible = oui; if (k === 'corde') e.jambes.forEach(function (j) { j.pantoufle.visible = !oui; j.pied.visible = oui; }); if (k === 'cri') { e.bonnet.visible = !oui; e.ressorts[1].visible = oui; } if (k === 'tour') e.bosse.visible = oui; if (k === 'oreillers') { e.bourre[0].visible = e.bourre[1].visible = oui; } if (k === 'rideau') { e.ressorts[0].visible = oui; e.plaid.visible = !oui; } if (k === 'hou') { e.bourre[2].visible = oui; e.ressorts[2].visible = oui; } };
    e.pointe = function () { return [pt.x[0], pt.x[1], pt.x[2]]; };
    var A3 = new T.Vector3(), B3 = new T.Vector3();
    e.animer = function (dt, t) {
      var i, k, s = 1 - Math.exp(-dt * vise.bat); if (dt) for (i = 0; i < 3; i++) U.uGel.value[i].w += dt; cligne -= dt; if (cligne < 0) cligne = 1.8 + Math.random() * 3; var cl = cligne < 0.16 ? 1 : 0;
      for (k in c) c[k] += (vise[k] - c[k]) * (k === 'm' ? 1 - Math.exp(-dt * 13) : s); for (k in corps) corps[k] += (vise[k] - corps[k]) * (1 - Math.exp(-dt * Math.min(vise.bat, 6)));
      var tr = c.tremble * Math.sin(t * 47) * 0.05, resp = Math.sin(t * 1.5); tan.pas(dt, 0); rou.pas(dt, 0); sau.pas(dt, 0);
      g.position.set(corps.x + tr * 2, -4 + corps.y + e.dy + corps.debout * 5.2 + Math.max(-0.25, sau.x * 0.35), -5 + corps.z); g.rotation.set(tan.x * 0.12, corps.lacet, rou.x * 0.1 + tr * 0.3); g.scale.setScalar(corps.ech);
      var ec = 1 - borne(sau.x, -0.6, 0.6) * 0.16; e.socle.scale.set(1 / Math.sqrt(ec), ec, 1 / Math.sqrt(ec));
      e.charniere.rotation.set(corps.rx - c.m * 0.44 + tan.x * 0.42 + resp * 0.008, corps.ry, corps.rz + rou.x * 0.22 + tr); e.tete.scale.set(1 + tan.x * -0.05, 1 + resp * 0.006 - sau.x * 0.05, 1); e.mach.rotation.x = c.m * 0.42 + Math.max(0, -tan.x) * 0.2; e.mach.position.y = 4.75 - c.m * 0.5; e.langue.position.z = -2.4 + c.m * 1.6 + c.langue * 4.6; e.langue.visible = c.m > 0.12 || c.langue > 0.05; e.langue.position.y = 0.22 + c.langue * 0.12; e.langue.rotation.x = c.langue * 0.32 + c.m * 0.05 * Math.sin(t * 5); e.langue.scale.set(1, 1, 1 + c.langue * 0.25); e.dents.rotation.x = -c.m * 0.05;
      e.yeux.forEach(function (o, n) { var fer = Math.max(cl, c.pau); o.oeil.rotation.set(borne(-c.ay, -0.5, 0.5), borne(c.ax, -0.6, 0.6), 0); o.haut.rotation.x = -1.02 + 1.86 * fer; o.bas.rotation.x = 0.82 - 0.6 * Math.max(cl * 0.6, c.poc); o.sourcil.position.y = 7.45 + c.sou * 0.75 - (c.pau - 0.4) * 0.25; o.sourcil.rotation.z = (n ? 1 : -1) * c.ang * 0.5 + tr; o.sourcil.position.z = 1.9 + tan.x * -0.05; });
      e.nez.scale.setScalar(1 + Math.abs(tan.x) * 0.12); e.nez.rotation.z = rou.x * 0.4;
      // Le bonnet : la pointe retombe à gauche, et traîne derrière chaque mouvement.
      var bx = [-0.7, 9.8, -0.6], cible = [-8.6, 10.2 + resp * 0.15, 0.7]; if (dt) for (var r = dt; r > 1e-5; r -= 0.016) { var h = Math.min(0.016, r); for (i = 0; i < 3; i++) { pt.v[i] += ((cible[i] - pt.x[i]) * 38 - pt.v[i] * 3.6) * h; pt.x[i] += pt.v[i] * h; } } if (e.bonnet.visible) { geoB.plier(bx, [-3.6 + (pt.x[0] + 8.6) * 0.3, 15.2 + (pt.x[1] - 10.2) * 0.35, -0.5], pt.x, 2.55); e.pompon.position.set(pt.x[0], pt.x[1], pt.x[2]); }
      e.bras.forEach(function (a, n) {
        var but = vise.mains[n] || REPOS[n], d = but[3] || 0, raide = vise.mains[n] && but[4] ? but[4] : vise.bat; for (i = 0; i < 3; i++) a.p[i] += (but[i] - a.p[i]) * (1 - Math.exp(-dt * raide)); a.lac = vers(a.lac || 0, d, dt, raide); a.tan = vers(a.tan || 0, but[5] || 0, dt, raide);
        a.g.position.set(a.p[0], a.p[1], a.p[2]); a.g.rotation.set(a.tan - tan.x * 0.1, a.lac, 0); A3.set(0, 0, -4.7).applyEuler(a.g.rotation).add(a.g.position); B3.set(a.s * EPAULE[0], EPAULE[1] - sau.x * 0.2, EPAULE[2]); a.mou.forEach(function (m, j) { var u = (j + 0.6) / 4.2; m.position.lerpVectors(B3, A3, u); m.position.y -= Math.sin(u * Math.PI) * 0.35; var ec2 = 1.02 - Math.abs(u - 0.5) * 0.1; m.scale.setScalar(ec2); });
      });
      e.jambes.forEach(function (j, n) { var s2 = n ? 1 : -1, d = corps.debout, bal = Math.sin(t * 1.9 + n * 1.4) * 0.05 * (1 - d); j.g.position.set(s2 * (5.7 + (3.2 + e.ecart * 3 - 5.7) * d), (5.35 + Math.max(0, sau.x) * 1.2 + (abime.corde ? -0.35 : 0) + bal) * (1 - d) - 4.25 * d, 8.3 - 7.4 * d); j.g.rotation.set(d * 1.57, 0, s2 * (-0.12 * (1 - d) + e.ecart * 0.42 * d) + bal); j.pantoufle.rotation.x = -0.3 - d * 1.27; });
      e.ressorts.forEach(function (r) { r.r.pas(dt, 0); r.scale.set(1, 1 + borne(r.r.x, -0.5, 0.9), 1); });
    };
    // Où sont ses morceaux, dans le monde : pour lancer, viser, et tenir le câble.
    e.poing = function (n, v) { return v.set(0, 0, 0.9).applyMatrix4(e.bras[n].g.matrixWorld); };
    e.point = function (v, x, y, z) { return v.set(x, y, z).applyMatrix4(e.tete.matrixWorld); };
    return e;
  }
  return { construire: construire, REPOS: REPOS, Ressort: Ressort, vers: vers };
})();
