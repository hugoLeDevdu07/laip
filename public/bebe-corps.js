// Bébé Monstre : ce que les gestes veulent dire. Aucun écran ici, donc tout s'essaie dans Node (outils/bebe.test.js, outils/bebe-mesures.js).
// Le téléphone-berceau et les téléphones de la maison mesurent les gestes sur place : le PC ne reçoit que des résultats, et le Wi-Fi ne gêne personne.
(function (g) {
  var G = g.BebeRegles, borne = G.borne, R = 180 / Math.PI;
  function hypot(x, y) { return Math.sqrt(x * x + y * y); }

  // ---------- comment le téléphone est tenu ----------
  // Le « haut » du monde, vu du téléphone : x vers sa droite, y vers son bord du haut, z vers celui qui regarde l'écran. Juste dans toutes les positions, là où beta et gamma seuls sautent.
  function haut(beta, gamma) { var b = (beta || 0) / R, c = (gamma || 0) / R; return { x: -Math.cos(b) * Math.sin(c), y: Math.sin(b), z: Math.cos(b) * Math.cos(c) }; }
  // L'inclinaison par rapport à la façon dont cette personne tient le téléphone, en degrés. r : penché à droite. p : le bord du haut relevé. envers : l'image est retournée pour elle.
  function Penche() {
    var r0 = null, p0 = 0, n = 0, t = 0;
    return function (dt, beta, gamma, envers) {
      var u = haut(beta, gamma), r = Math.asin(borne(-u.x, -1, 1)) * R, p = Math.asin(borne(u.y, -1, 1)) * R; t += dt;
      // Le repos est la moyenne de la première demi-seconde, ensuite il ne bouge plus.
      if (r0 === null) { r0 = r; p0 = p; n = 1; } else if (t < 0.5) { n++; r0 += (r - r0) / n; p0 += (p - p0) / n; }
      var s = envers ? -1 : 1; return { r: (r - r0) * s, p: (p - p0) * s, pret: t >= 0.5 };
    };
  }
  // Le téléphone a la tête en bas pour qui le tient : l'image se retourne. Pas quand il est presque à plat, où l'on ne peut pas savoir.
  function Envers(depart) { var envers = !!depart, t = 0; return { lire: function () { return envers; }, poser: function (v) { envers = !!v; t = 0; }, pas: function (dt, beta, gamma) { var u = haut(beta, gamma), y = envers ? -u.y : u.y; t = y < -0.42 && Math.abs(u.z) < 0.93 ? t + dt : 0; if (t > 0.6) { envers = !envers; t = 0; return true; } return false; } }; }

  // ---------- des petites tapes dans le dos du téléphone ----------
  // Une tape est une pointe très brève de l'accélération, sans la pesanteur. On attend 60 ms pour garder le plus haut de la pointe. Rend la force en m/s², ou 0.
  function Tapes() {
    var haut = 0, depuis = -1, sourd = 0;
    return function (dt, force) {
      sourd -= dt; if (depuis >= 0) { depuis += dt; haut = Math.max(haut, force); if (depuis >= 0.06) { var f = haut; depuis = -1; haut = 0; sourd = 0.2; return f; } return 0; }
      if (sourd <= 0 && force > 1.4) { depuis = 0; haut = force; } return 0;
    };
  }

  // ---------- la voix ----------
  // Ce que le berceau entend au-dessus du bruit ordinaire de la pièce, de 0 à 1. Le bruit ordinaire s'apprend : il monte lentement et redescend vite.
  function Oreille() {
    var fond = null, l = [], tT = 0; return {
      pas: function (dt, v) { if (fond === null) fond = v; fond += (v - fond) * (1 - Math.exp(-dt / (v > fond ? 7 : 0.6))); tT += dt; l.push([tT, v]); while (l[0][0] < tT - 1.2) l.shift(); return borne((v - fond) / 0.6, 0, 1); },
      // Pour la berceuse : le fond est figé juste avant qu'on chante. La télé joue déjà l'air : on prend le plus calme de la dernière seconde, elle comprise.
      figer: function () { var f = Math.max(fond || 0, l.reduce(function (m, x) { return Math.min(m, x[1]); }, 1)); if (!l.length) f = fond || 0; return function (v) { return borne((v - f - 0.04) / 0.32, 0, 1); }; } };
  }

  // ---------- bercer avec la lune ----------
  // x : où est le téléphone, de -1 à 1 (penché, ou le doigt sur la barre). Rend de 0 à 1 à quel point il va et vient avec la lune. Immobile, au hasard ou à contretemps : zéro.
  // Un corps suit avec un peu de retard : on cherche le meilleur accord entre 0 et 0,6 s.
  function Berceur() {
    var l = [], note = 0, dernier = -1;
    return function (t, x) {
      if (t - dernier < 0.045) return note; dernier = t; l.push([t, x]); while (l.length && l[0][0] < t - G.BERCE.periode) l.shift();
      var n = l.length, i, k, mieux = 0, mx = 0, vx = 0; if (t - l[0][0] < 1.3) return (note = 0); for (i = 0; i < n; i++) mx += l[i][1] / n; for (i = 0; i < n; i++) vx += (l[i][1] - mx) * (l[i][1] - mx) / n;
      if (vx < 0.004) return (note *= 0.8);
      for (k = 0; k <= 4; k++) { var mm = 0, vm = 0, c = 0, y; for (i = 0; i < n; i++) mm += G.lune(l[i][0] - k * 0.15) / n; for (i = 0; i < n; i++) { y = G.lune(l[i][0] - k * 0.15) - mm; vm += y * y / n; c += y * (l[i][1] - mx) / n; } mieux = Math.max(mieux, c / Math.sqrt(vm * vx)); }
      var v = Math.pow(borne((mieux - 0.35) / 0.57, 0, 1), 0.7) * Math.min(1, Math.sqrt(vx) / 0.2); note += (v - note) * 0.25; return note;
    };
  }

  // ---------- les douze soins ----------
  // Chaque soin avance de 0 à 1 (p). pas(dt, E) lit les gestes : E.p et E.r l'inclinaison en degrés, E.z l'écran tourné vers le haut (1) ou le bas (-1), E.agite la vivacité, E.tape une tape, E.tourne la rotation depuis le début en degrés,
  // E.voix de 0 à 1, E.doigt le doigt posé { x, y } ou null, E.touche un doigt qui vient de se poser. Le dessin du bébé fait 100 sur 100.
  // corps : avec les capteurs. mal : les maladresses de cet instant [[poids, ce qu'on lui a fait]]. dit : le conseil du moment.
  function Soin(id, corps, hasard) {
    var S = G.SOINS[id], alea = hasard || Math.random, o = { id: id, corps: !!corps && !!S.besoin, p: 0, t: 0, mal: [], dit: '', v: {} }, repos = 0, lisse = 0, avant = null;
    function rate(poids, mot, attente) { if (repos > 0) return; repos = attente || 0.7; o.mal.push([poids, mot]); o.dit = mot; o.ditA = o.t; }
    function dire(mot) { if (o.t - (o.ditA === undefined ? -9 : o.ditA) > 0.9) o.dit = mot; }
    var V = o.v, lois = {
      // Le lait reste dans le vert tant qu'on suit la pente demandée. Elle change doucement.
      biberon: function (dt, E) {
        V.but = 15 * Math.sin(o.t * 0.95) + 4 * Math.sin(o.t * 2.1); V.ici = o.corps ? borne(E.p, -30, 30) : E.doigt ? borne((50 - E.doigt.y) * 0.62, -30, 30) : V.ici || 0;
        var e = Math.abs(V.ici - V.but), tient = o.corps || E.doigt; V.bon = tient && e < 7.5; if (V.bon) { o.p += dt / 6; dire('Continue…'); } else { o.p -= dt / 10; dire(V.ici < V.but ? 'Relève un peu' : 'Baisse un peu'); } // sans rien faire, il ne se finit pas tout seul
        V.air = e > 17 && tient ? (V.air || 0) + dt : 0; if (V.air > 0.9) { V.air = 0; rate(5, 'Il avale de l’air !'); }
      },
      // Une bille qui roule sur la couverture. Il la recrache une fois.
      tetine: function (dt, E) {
        if (V.x === undefined) { V.n = 0; partir(); }
        var r = 0, p = 0; if (o.corps) { r = E.r; p = -E.p; } else if (E.doigt) { r = borne((E.doigt.x - V.x) * 1.1, -22, 22); p = borne((E.doigt.y - V.y) * 1.1, -22, 22); }
        var a = hypot(r, p), v = a < 1.5 ? 0 : Math.min(1, (a - 1.5) / 20.5) * 62, k = 1 - Math.exp(-dt / 0.12); V.vx += (a ? r / a * v - V.vx : -V.vx) * k; V.vy += (a ? p / a * v - V.vy : -V.vy) * k; V.x += V.vx * dt; V.y += V.vy * dt;
        if (V.x < 8 || V.x > 92) { V.x = borne(V.x, 8, 92); V.vx *= -0.3; } if (V.y < 8 || V.y > 92) { V.y = borne(V.y, 8, 92); V.vy *= -0.3; }
        var d = hypot(V.x - 50, V.y - 62); dire(V.n ? 'Il l’a recrachée ! Encore une fois.' : 'Vers sa bouche…');
        if (d < 9 && hypot(V.vx, V.vy) > 44) { V.vx *= -0.7; V.vy *= -0.7; V.x += V.vx * dt * 3; V.y += V.vy * dt * 3; rate(5, 'Trop vite, elle rebondit !'); } else if (d < 9) { V.n++; V.prise = o.t; o.p = V.n / 2; if (V.n < 2) partir(); }
        else o.p = Math.max(o.p, V.n / 2 + borne(1 - d / 60, 0, 0.9) * 0.4);
        function partir() { var c = Math.floor(alea() * 4); V.x = [12, 88, 14, 86][c]; V.y = [16, 18, 88, 86][c]; V.vx = V.vy = 0; }
      },
      caresse: function (dt, E) {
        V.x = 50 + 27 * Math.sin(o.t * 0.8 + 0.6); V.y = 34 + 13 * Math.sin(o.t * 1.6 + 1.2); var f = E.doigt; V.bon = !!f && hypot(f.x - V.x, f.y - V.y) < 17; if (V.bon) { o.p += dt / 6; dire('Il sourit…'); } else dire('Suis le cœur du doigt');
        if (vitesse(dt, f) > 230) rate(5, 'Ça chatouille !');
      },
      // Trois attaches de velcro : tirées trop vite, elles font SCRATCH.
      couche: function (dt, E) {
        if (!V.l) V.l = [0, 0, 0]; var f = E.doigt, v = vitesse(dt, f), i = V.main; if (!f) V.main = null; else if (V.main === undefined || V.main === null) { if (E.touche) for (i = 0; i < 3; i++) if (V.l[i] < 1 && Math.abs(f.y - (28 + 22 * i)) < 11 && Math.abs(f.x - (16 + 68 * V.l[i])) < 15) V.main = i; }
        i = V.main; if (i !== null && i !== undefined) { var but = borne((f.x - 16) / 68, 0, 1), d = but - V.l[i]; if (v > 78 && d > 0.03) { rate(9, 'SCRATCH !', 0.9); V.main = null; V.scratch = o.t; } else if (d > 0) V.l[i] = Math.min(1, V.l[i] + Math.min(d, dt * 0.95)); if (V.l[i] >= 0.985) { V.l[i] = 1; V.main = null; } }
        V.v = v; o.p = (V.l[0] + V.l[1] + V.l[2]) / 3; dire(v > 52 ? 'Plus lentement…' : f ? 'Doucement…' : 'Pose le doigt sur une attache');
      },
      manivelle: function (dt, E) {
        var f = E.doigt, w = 0; if (f && hypot(f.x - 50, f.y - 50) > 9) { var a = Math.atan2(f.y - 50, f.x - 50); if (avant !== null) { var d = a - avant; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; if (Math.abs(d) < 1.6) { w = d / (2 * Math.PI) / Math.max(0.004, dt); V.a = (V.a || 0) + d; } } avant = a; } else avant = null;
        lisse += (w - lisse) * (1 - Math.exp(-dt / 0.28)); var s = V.w = Math.abs(lisse); V.bon = s > 0.32 && s < 1.25; if (V.bon) { o.p += s * dt / 5; dire('Jolie musique…'); } else dire(s >= 1.25 ? 'Moins vite !' : 'Tourne, tourne…'); if (s > 1.75) rate(5, 'La boîte s’emballe !', 0.8);
      },
      // Le doigt sur l'oreille suffit, mais une voix qu'on entend fait aller trois fois plus vite.
      secret: function (dt, E) {
        V.bon = !!E.doigt && hypot(E.doigt.x - 80, E.doigt.y - 40) < 19; V.voix = E.voix || 0; if (!V.bon) return dire('Pose le doigt sur son oreille'); if (V.voix > 0.86) V.fort = (V.fort || 0) + dt; else V.fort = 0;
        if (V.fort > 0.3) { V.fort = 0; rate(9, 'Pas si fort !', 1); } else if (V.voix > 0.07) { o.p += dt / 4.2; dire('Il écoute…'); } else { o.p += dt / 13; dire('Chuchote plus près…'); }
      },
      rot: function (dt, E) {
        if (V.n === undefined) V.n = 0; var but = o.corps ? 8 : 6, f = 0; V.aig = 0.5 + 0.5 * Math.sin(o.t * 4 - 1.5);
        if (o.corps) { f = E.tape || 0; if (f > 19) { rate(11, 'Pas si fort !', 0.4); V.tape = o.t; } else if (f > 0) { V.n++; V.tape = o.t; } } else if (E.touche) { if (V.aig > 0.8) rate(9, 'Pas si fort !', 0.3); else if (V.aig > 0.38) { V.n++; V.tape = o.t; } else { V.tape = o.t; dire('Trop mou'); } }
        o.p = V.n / but; dire(V.n ? 'Encore ' + Math.max(1, but - V.n) + '…' : o.corps ? 'Tapote son dos' : 'Attends le vert…');
      },
      // Sur le ventre, on ne voit plus l'écran : le téléphone ronronne, et c'est le silence qui dit de revenir.
      ventre: function (dt, E) {
        if (V.e === undefined) { V.e = 0; V.d = 0; } var z = E.z === undefined ? 1 : E.z, w = avant === null ? 0 : Math.abs(z - avant) / Math.max(0.004, dt); avant = z; lisse += (w - lisse) * (1 - Math.exp(-dt / 0.1)); if (lisse > 5.5) rate(7, 'Trop brusque !', 1);
        if (V.e === 0) { o.p = borne((1 - z) / 1.6, 0, 1) * 0.3; dire('Retourne-le doucement'); if (z < -0.55) V.e = 1; } else if (V.e === 1) { dire('Il ronronne…'); if (z < -0.4) V.d += dt; o.p = 0.3 + 0.45 * Math.min(1, V.d / 3); if (V.d >= 3) V.e = 2; } else { dire('Voilà ! Reviens doucement'); o.p = 0.75 + 0.25 * borne((z + 0.55) / 1.05, 0, 1); }
      },
      ronde: function (dt, E) {
        var a = E.tourne || 0, w = avant === null ? 0 : (a - avant) / Math.max(0.004, dt); avant = a; lisse += (w - lisse) * (1 - Math.exp(-dt / 0.2)); V.a = a; V.w = Math.abs(lisse); o.p = Math.min(1, Math.abs(a) / 330); if (V.w > 165) rate(6, 'Il a le tournis !', 0.7); dire(V.w > 115 ? 'Moins vite…' : V.w > 12 ? 'Continue…' : 'Tourne sur toi-même');
      },
      marche: function (dt, E) { lisse += (E.agite - lisse) * (1 - Math.exp(-dt / 0.6)); V.bon = lisse > 0.55 && lisse < 5; if (V.bon) { o.p += dt / 7; V.pas = (V.pas || 0) + dt; dire('Un pas après l’autre…'); } else dire(lisse >= 5 ? 'Moins de secousses !' : 'Marche, promène-le'); },
      // Il vole, puis se pose : sur la couverture on l'attrape, sur le bébé on n'y touche pas.
      mouche: function (dt, E) {
        if (V.fin === undefined) { V.n = 0; V.pose = false; V.fin = 0.8; V.x = 50; V.y = -8; voler(); } if (o.t >= V.fin) { if (V.pose) { V.pose = false; V.fin = o.t + 0.75; voler(); } else { V.pose = true; V.fin = o.t + (V.nez ? 1.3 : 1.45); V.x = V.bx; V.y = V.by; } }
        if (!V.pose) { var k = 1 - Math.exp(-dt / 0.2); V.x += (V.bx - V.x) * k + Math.sin(o.t * 23) * 26 * dt; V.y += (V.by - V.y) * k + Math.cos(o.t * 19) * 26 * dt; }
        if (E.touche && hypot(E.touche.x - V.x, E.touche.y - V.y) < 17) { if (V.pose && V.nez) rate(9, 'Pas sur son nez !', 0.8); else if (V.pose) { V.n++; V.touche = o.t; o.p = V.n / 3; V.pose = false; V.fin = o.t + 0.85; voler(); } }
        dire(V.pose ? V.nez ? 'Il est sur son nez : pas touche !' : 'Maintenant !' : 'Attends qu’il se pose…');
        function voler() { V.nez = V.nez ? false : alea() < 0.4; if (V.nez) { V.bx = 44 + alea() * 12; V.by = 44 + alea() * 8; } else { V.bx = 14 + alea() * 72; V.by = 80 + alea() * 12; } }
      },
      pied: function (dt, E) { var f = E.doigt; V.bon = !!f && hypot(f.x - 50, f.y - 74) < 21; if (V.bon && E.agite < 1.9) { o.p += dt / 6.5; dire('Tiens bon…'); } else dire(V.bon ? 'Ne bouge plus' : 'Garde le doigt sur son cœur'); },
    };
    function vitesse(dt, f) { if (!f) { avant = null; lisse = 0; return 0; } var v = avant ? hypot(f.x - avant.x, f.y - avant.y) / Math.max(0.004, dt) : 0; avant = { x: f.x, y: f.y }; lisse += (v - lisse) * (1 - Math.exp(-dt / 0.12)); return lisse; }
    o.pas = function (dt, E) { o.mal = []; if (o.p >= 1) return; o.t += dt; repos -= dt; lois[id](dt, E); o.p = borne(o.p, 0, 1); };
    return o;
  }

  // ---------- calmer la maison ----------
  // Le geste du gardien, sur son téléphone. Même toile de 100 sur 100. p va de 0 à 1 ; claque : la porte a été fermée trop fort.
  function Calmer(genre, hasard) {
    var alea = hasard || Math.random, o = { genre: genre, p: 0, t: 0, claque: false, v: {} }, avant = null, V = o.v, prise = null; if (genre === 'reveil') sauter(); if (genre === 'porte') V.x = 0; if (genre === 'radio') V.x = 1;
    function sauter() { var x = V.x, y = V.y, i; for (i = 0; i < 20; i++) { V.x = 18 + alea() * 64; V.y = 22 + alea() * 56; if (x === undefined || hypot(V.x - x, V.y - y) > 30) break; } }
    var lois = {
      chien: function (dt, E) { var f = E.doigt; if (f && avant) o.p += Math.min(9, hypot(f.x - avant.x, f.y - avant.y)) / 210; avant = f ? { x: f.x, y: f.y } : null; },
      reveil: function (dt, E) { if (E.touche && hypot(E.touche.x - V.x, E.touche.y - V.y) < 17) { o.p += 0.34; if (o.p < 1) sauter(); } },
      porte: function (dt, E) { var f = E.doigt; if (!f) { prise = null; return; } if (prise === null) prise = f.x + V.x * 50; var but = borne((prise - f.x) / 50, 0, 1), d = but - V.x; if (d / Math.max(0.004, dt) > 4.5 && but > 0.55) { o.claque = true; V.x = 1; } else V.x = Math.max(V.x, but); o.p = V.x > 0.97 ? 1 : V.x; }, // on pousse le battant vers la gauche
      robinet: function (dt, E) { var f = E.doigt; if (f && hypot(f.x - 50, f.y - 50) > 7) { var a = Math.atan2(f.y - 50, f.x - 50); if (avant !== null) { var d = a - avant; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; if (Math.abs(d) < 1.6) { V.a = (V.a || 0) + d; o.p += Math.abs(d) / (2 * Math.PI) / 1.5; } } avant = a; } else avant = null; },
      radio: function (dt, E) { var f = E.doigt; if (f) { if (prise === null) prise = f.y - (1 - V.x) * 60; V.x = Math.min(V.x, 1 - borne((f.y - prise) / 60, 0, 1)); } else prise = null; o.p = V.x < 0.03 ? 1 : 1 - V.x; },
      volet: function (dt, E) { if (E.doigt) o.p += dt / 1.5; else o.p = Math.max(0, o.p - dt / 1.5); },
    };
    o.pas = function (dt, E) { o.claque = false; if (o.p >= 1) return; o.t += dt; lois[genre](dt, E); o.p = borne(o.p, 0, 1); }; return o;
  }

  g.BebeCorps = { haut: haut, Penche: Penche, Envers: Envers, Tapes: Tapes, Oreille: Oreille, Berceur: Berceur, Soin: Soin, Calmer: Calmer };
})(typeof globalThis !== 'undefined' ? globalThis : window);
