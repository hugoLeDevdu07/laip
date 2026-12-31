// Rayon Baston : les gestes du téléphone. Tourner, taper, sauter, retourner, crier, souffler, se cacher, scanner.
// Chaque détecteur est une petite mémoire à qui l'on donne des mesures, sans écran ni réseau : outils/baston.test.js les essaie avec des gestes simulés.
var BastonCapteurs = (function () {
  var R = Math.PI / 180;
  function borne(x, a, b) { return x < a ? a : x > b ? b : x; }

  // ---------- la position du téléphone ----------
  // Où est le haut, vu du téléphone : x vers la droite de l'écran, y vers le haut de l'écran, z vers le visage. Tiré de l'inclinaison, la même sur iPhone et sur Android,
  // alors que la pesanteur se compte à l'envers de l'un à l'autre.
  function haut(beta, gamma) { var b = beta * R, c = (gamma || 0) * R; return [-Math.cos(b) * Math.sin(c), Math.sin(b), Math.cos(b) * Math.cos(c)]; }
  // Écran contre la table : une façon de se cacher.
  function pose(H) { return H[2] < -0.72; }
  // La bouteille qu'on retourne : le haut du téléphone passe en bas. On retient dans quel sens il est secoué, droit, couché ou déjà tête en bas : c'est ce sens-là qui doit s'inverser.
  function Bouteille() {
    var r = null, n = 0; return function (H, dt) {
      var p = Math.sqrt(H[0] * H[0] + H[1] * H[1]), x = H[0] / p, y = H[1] / p, k; if (p < 0.35) return false; if (!r) r = [x, y];
      if (x * r[0] + y * r[1] > -0.5) { n = 0; k = 1 - Math.exp(-dt / 0.6); r = [r[0] + (x - r[0]) * k, r[1] + (y - r[1]) * k]; p = Math.sqrt(r[0] * r[0] + r[1] * r[1]) || 1; r[0] /= p; r[1] /= p; return false; }
      if (++n < 2) return false; r = [x, y]; n = 0; return true;
    };
  }

  // ---------- pencher pour tourner ----------
  // L'angle en degrés, positif penché à droite, d'un téléphone tenu droit (quart 0), couché la tête à droite (1), tête en bas (2) ou couché la tête à gauche (3). Presque à plat, on mesure de combien un bord descend.
  // Il vient de l'inclinaison que calcule le téléphone, jamais de l'accélération : secouer plus fort que la pesanteur la retourne à chaque coup, et la main paraît penchée de 60 degrés.
  function cotes(H, q) { return [[-H[0], H[1]], [-H[1], -H[0]], [H[0], -H[1]], [H[1], H[0]]][q]; }
  function penche(H, q) { var c = cotes(H, q), k = borne((Math.sqrt(c[0] * c[0] + c[1] * c[1]) - 0.35) / 0.35, 0, 1), a = Math.asin(borne(c[0], -1, 1)); k = k * k * (3 - 2 * k); return (a + (Math.atan2(c[0], c[1]) - a) * k) / R; }
  // On tourne de ce que l'on penche à partir du repos, travers naturel de la main compris (14 degrés au plus). Le repos s'apprend avant le départ et devant chaque rayon.
  // Le téléphone se tient droit, ou couché à deux mains comme la barre d'un chariot. Repris autrement en pleine course, il est compris en deux secondes et demie : pencher trop fort ne dure pas si longtemps.
  function Volant() {
    var quart = 0, reste = 0, loin = 0; function ecart(H, q) { var c = cotes(H, q); return Math.abs(Math.atan2(c[0], c[1])) / R; }
    function lire(H, dt, seuil, patience) {
      if (H[0] * H[0] + H[1] * H[1] > 0.16) loin = ecart(H, quart) > seuil ? loin + dt : 0; // presque à plat, on ne peut pas savoir
      if (loin > patience) { loin = reste = 0; for (var q = 0; q < 4; q++) if (ecart(H, q) < ecart(H, quart)) quart = q; } return penche(H, quart);
    }
    return {
      repos: function (H, dt) { reste += (borne(lire(H, dt, 50, 0.4), -14, 14) - reste) * (1 - Math.exp(-dt / 0.25)); },
      tourner: function (H, dt, plein) { var d = lire(H, dt, 70, 2.5) - reste, u = borne((Math.abs(d) - 1.5) / plein, 0, 1); return (d < 0 ? -1 : 1) * u * (0.7 + 0.3 * u); }
    };
  }
  // Les vitesses de rotation, en degrés par seconde, positives vers la droite. v : autour de x, de y et de z.
  // tour : le corps qui tourne, autour de la verticale. balaye : un coup de baguette, du bras (autour de la verticale) ou du poignet (dans le plan de l'écran).
  function tour(v, H) { return -(v[0] * H[0] + v[1] * H[1] + v[2] * H[2]); }
  function balaye(v, H) { var k = 1 - Math.abs(H[2]); return tour(v, H) - v[2] * k; }

  // ---------- secouer pour pousser ----------
  // Toute la vivacité du téléphone compte, dans n'importe quelle direction : pousser devant soi, comme un vrai chariot, vaut autant que secouer de haut en bas (le compteur commun de LAIP demande deux fois plus de force à plat).
  // On retire la pesanteur, puis 4 m/s² : un poignet qui tremblote ne mène nulle part. Le plein élan, cinq poussées par seconde, demande une main qui secoue à 20 m/s² ; huit par seconde au plus.
  function Secousse(coup) {
    var b = null, vu = 0, d = 0, fin = -1e9;
    return function (t, a) {
      if (!b) { b = a.slice(); vu = t; return; } var dt = borne((t - vu) / 1000, 0, 0.1), k = 1 - Math.exp(-dt / 0.25), h = 0, i, e; vu = t; for (i = 0; i < 3; i++) { e = a[i] - b[i]; b[i] += e * k; h += e * e; }
      d = Math.min(1.6, d + Math.max(0, Math.sqrt(h) - 4) * 0.55 * dt); if (d >= 1 && t - fin >= 122) { d -= 1; fin = t; coup(); }
    };
  }

  // Un coup de baguette : un mouvement de côté, vif et ample. Le bras qui revient ne compte pas.
  function Baguette(frappe) {
    var l = [], fin = 0, sens = 0, arme = true;
    return function (t, w) {
      l.push([t, w]); while (l.length && t - l[0][0] > 240) l.shift(); if (Math.abs(w) < 110) arme = true; if (Math.abs(w) < 260 || l.length < 2) return;
      var s = w > 0 ? 1 : -1, a = 0, i; for (i = l.length - 1; i > 0 && l[i][1] * s > 0; i--) a += Math.abs(l[i][1]) * (l[i][0] - l[i - 1][0]) / 1000; // d'un seul élan : secouer, c'est changer de sens sans arrêt
      if (a < 24 || (s === sens ? !arme || t < fin - 140 : t < fin)) return; sens = s; arme = false; fin = t + 520; frappe(s);
    };
  }

  // ---------- la voix ----------
  // Une moyenne qui suit v, vite ou lentement selon qu'il monte ou descend : durées en ms.
  function suivre(x, v, dt, monte, descend) { return x + (v - x) * (1 - Math.exp(-dt / (v > x ? monte : descend))); }
  // « PARDON ! » : un bruit qui vient de monter, nettement au-dessus de tout ce que le téléphone entend depuis quelques secondes, et qui tient un dixième de seconde (un claquement est trop court). Rend sa force, de 0 à 1, sur l'échelle de Micro.
  // bruit : le haut du bruit autour. Une tablée qui parle fort ou une chanson montent sans arrêt aussi haut qu'une petite voix : on les écoute deux secondes, et il faut crier par-dessus. Il a une limite : les cris des autres comptent aussi, et à huit ils n'arrêtent pas.
  // Le cri est rendu même quand le chariot n'est pas prêt, et encore s'il remonte : le PC compare ce que tous les téléphones ont entendu au même instant, et trouve qui a crié (lib/baston-oreille.js).
  function Cri() {
    var bruit = 0.2, avant = 0.2, vu = null, debut = null, seuil = 1, bas = 0, somme = 0, n = 0;
    return { mesurer: function (t, v) {
      var dt = vu === null ? 16 : Math.min(100, t - vu), force; vu = t; bruit = Math.min(0.46, suivre(bruit, v, dt, 400, 2500));
      if (debut === null) { seuil = Math.max(0.4, bruit + 0.12); if (v >= seuil && v >= avant + 0.1) { debut = t; bas = v; somme = n = 0; } avant = suivre(avant, v, dt, 200, 60); if (debut === null) return null; }
      if (v < Math.max(seuil, bas) - 0.1) { debut = null; return null; } if (t - debut > 30) { somme += Math.pow(10, 4 * v); n++; } if (t - debut < 90) return null;
      debut = null; force = Math.log(somme / n) / Math.LN10 / 4; if (force < seuil) return null; avant = Math.max(avant, force); return force;
    } };
  }
  // Le souffle du ballon, le cri tenu de la vitre : de 0 à 1, au-dessus du bruit de la pièce. Une tablée qui parle fort gonflait le ballon toute seule les deux tiers du temps, et l'empêchait de se dégonfler à « STOP ! ».
  // À appeler à chaque image, toute la course. bruit : le plafond de ce qu'on entend, appris avant l'épreuve ; pendant (joue), un son qui passe au-dessus est un souffle et ne lui apprend rien. fond, lent, rattrape une pièce devenue bruyante d'un coup.
  // Plus la pièce est bruyante, plus il reste peu de place entre elle et le micro à fond : le même souffle y compte autant.
  function Souffle() {
    var fond = 0.2, bruit = 0.2, vu = null, seuil = 0.27;
    return function (t, v, joue) {
      var dt = vu === null ? 16 : Math.min(100, t - vu); vu = t; fond = Math.min(0.5, suivre(fond, v, dt, 4000, 75)); if (!joue || v < seuil) bruit = Math.min(0.6, suivre(bruit, v, dt, 300, joue ? 16000 : 4000));
      seuil = Math.max(0.27, fond + 0.1, bruit + 0.05); return borne((v - seuil) / (1 - seuil) / 0.384, 0, 1);
    };
  }
  // Quand arrêter de souffler : 0 rien, 1 bientôt, 2 stop. Entre le signal et le silence, il se passe une demi-seconde : le Wi-Fi, l'œil, le souffle, le Wi-Fi. Pendant ce temps, le ballon grossit encore,
  // donc on prévient en temps, pas en taille : qui souffle fort est prévenu plus tôt. taille : de 0 à 1 ; vite : ce qu'il gagne par seconde (BastonPiste.gonfle) ; parti : lâché ou éclaté.
  function Stop() {
    var fort = 0, dit = false;
    return function (dt, taille, vite, parti) { fort = Math.max(vite, fort * Math.exp(-2 * dt)); if (parti || taille < 0.08) dit = false; else if (taille + 0.7 * fort > 1) dit = true; return dit ? 2 : !parti && taille + 1.3 * fort > 1 ? 1 : 0; };
  }
  // La hauteur d'un cri, de 0 (une voix d'homme qui parle, 220 Hz) à 1 (très aigu, 660 Hz). Sans note claire, on garde un instant la dernière.
  function Aigu() { var a = 0, vu = -1e9; return function (t, hz) { if (hz > 60) { a += (borne(Math.log(hz / 220) / Math.LN2 / 1.6, 0, 1) - a) * 0.5; vu = t; } else if (t - vu > 350) a *= 0.8; return a; }; }

  // ---------- se cacher ----------
  // La caméra de devant sert de cellule : sous un pull ou contre un canapé, l'image devient noire. m : la clarté moyenne, de 0 à 255.
  // Les quatre premières images donnent la lumière de la pièce. Trop sombre, la caméra ne peut plus trancher : aveugle() le dit, et le bouton prend le relais.
  function Lumiere() {
    var base = 0, cache = false, n = 0, vues = 0; function aveugle() { return vues >= 4 && base < 24; }
    return { aveugle: aveugle, mesurer: function (m) {
      if (++vues <= 4) { base = Math.max(base, m); return false; } var noir = m < Math.max(14, base * 0.32), clair = m > Math.max(19, base * 0.45); if (!cache) base += (m - base) * (m > base ? 0.3 : 0.02); if (aveugle()) { n = 0; return (cache = false); }
      if (cache ? clair : noir) { if (++n >= 2) { cache = !cache; n = 0; } } else n = 0; return cache;
    } };
  }

  // ---------- les codes-barres ----------
  // Vingt barres, noires ou blanches : 101, puis sept bits écrits chacun en deux barres (noir-blanc pour 1, blanc-noir pour 0), puis 101.
  // Il n'y a donc jamais plus de deux barres pareilles de suite, et toujours onze noires. Le bit du milieu vaut 1 : lu à l'envers, il vaudrait 0, et l'on sait dans quel sens tenir le code.
  // Un dernier bit vérifie les autres. Numéros 0 à 31 : les joueurs, puis les articles. (Le lecteur intégré des navigateurs n'existe pas sur iPhone.)
  function bits(n) { var b = [n >> 4 & 1, n >> 3 & 1, n >> 2 & 1, 1, n >> 1 & 1, n & 1]; b.push(b[0] ^ b[1] ^ b[2] ^ b[4] ^ b[5]); return b; }
  function barres(n) { var l = [1, 0, 1]; bits(n).forEach(function (b) { l.push(b, 1 - b); }); return l.concat([1, 0, 1]); }
  function numero(l) { // vingt barres, dans un sens ou dans l'autre ; -1 si ce n'est pas un code
    var i, b = [], n; if (!(l[0] && !l[1] && l[2] && l[17] && !l[18] && l[19])) return -1; for (i = 0; i < 7; i++) { if (l[3 + i * 2] === l[4 + i * 2]) return -1; b.push(l[3 + i * 2]); }
    if (!b[3]) b = b.map(function (x) { return 1 - x; }).reverse(); if (b[6] !== (b[0] ^ b[1] ^ b[2] ^ b[4] ^ b[5])) return -1; n = b[0] << 4 | b[1] << 3 | b[2] << 2 | b[4] << 1 | b[5]; return n;
  }
  // Une ligne de l'image (clartés de 0 à 255) : cherche un code, rend son numéro ou -1. D'abord un code petit ou moyen, puis un grand, vu de tout près.
  function lireLigne(p) { var q = chercher(p, 22); return q >= 0 ? q : chercher(p, 64); }
  function chercher(p, F) {
    var n = p.length, i, j, r = [], noir = new Uint8Array(n), v; // un seuil local : la moitié entre le plus sombre et le plus clair des environs
    for (i = 0; i < n; i += 4) { var a = 255, z = 0; for (j = Math.max(0, i - F); j < Math.min(n, i + F + 4); j += 2) { v = p[j]; if (v < a) a = v; if (v > z) z = v; } var m = z - a < 34 ? -1 : (a + z) / 2; for (j = i; j < i + 4 && j < n; j++) noir[j] = p[j] < m ? 1 : 0; }
    // Les frontières au quart de pixel près : à deux pixels par barre, un pixel entier de travers suffirait à tout fausser.
    var bord = 0, c = noir[0]; for (i = 1; i < n; i++) if (noir[i] !== c) { var d = p[i] - p[i - 1], x = i - 0.5, moy; if (d) { moy = (voisin(p, i - 1, -1) + voisin(p, i, 1)) / 2; x = i - 1 + borne((moy - p[i - 1]) / d, 0, 1); } r.push([c, x - bord]); bord = x; c = noir[i]; } r.push([c, n - bord]);
    for (i = 1; i < r.length - 11; i++) {
      if (!r[i][0]) continue; var L = 0, B = 0, nb = 0;
      for (j = i; j < r.length - 1 && j < i + 19; j++) {
        L += r[j][1]; if (!r[j][0]) continue; B += r[j][1]; nb++; if (j < i + 10) continue; var u = L / 20; if (u < 1.35 || r[i - 1][1] < 1.8 * u || r[j + 1][1] < 1.8 * u) continue;
        // Une lumière forte mange le noir, un flou l'épaissit : il y a toujours onze barres noires, on rend donc à chacune ce qui lui manque.
        var b = (11 * u - B) / nb, w = b * nb / (nb - 1), l = [], k, q, bon = true; if (Math.abs(b) > 0.55 * u) continue;
        for (k = i; k <= j && bon; k++) { q = (r[k][1] + (r[k][0] ? b : -w)) / u; if (q < 0.45 || q > 2.55) bon = false; else { l.push(r[k][0]); if (q > 1.5) l.push(r[k][0]); } }
        if (bon && l.length === 20 && (k = numero(l)) >= 0) return k;
      }
    } return -1;
  }
  function voisin(p, i, s) { var v = p[i], k; for (k = 1; k < 4; k++) { var x = p[i + s * k]; if (x === undefined) break; if (Math.abs(x - 128) > Math.abs(v - 128)) v = x; else break; } return v; }
  // Une image en gris : des lignes dans quatre directions, chacune moyennée sur trois pixels de large. Rend les numéros vus, avec le nombre de lignes qui les ont lus.
  function lireImage(g, W, H) {
    var vus = {}, s, a, k, i, dirs = [[1, 0], [0, 1], [0.7071, 0.7071], [0.7071, -0.7071]];
    for (a = 0; a < 4; a++) {
      var dx = dirs[a][0], dy = dirs[a][1], nx = -dy, ny = dx, portee = Math.min(W, H) * (a < 2 ? 0.42 : 0.3), lignes = a === 0 ? 23 : a === 1 ? 17 : 11;
      for (k = 0; k < lignes; k++) {
        var o = k / (lignes - 1) * 2 - 1; o *= (0.45 + 0.55 * Math.abs(o)) * portee; // plus serrées au milieu : c'est là qu'on vise
        var cx = W / 2 + nx * o, cy = H / 2 + ny * o, t0 = -1e9, t1 = 1e9; if (dx) { t0 = Math.max(t0, Math.min((1.5 - cx) / dx, (W - 2.5 - cx) / dx)); t1 = Math.min(t1, Math.max((1.5 - cx) / dx, (W - 2.5 - cx) / dx)); } if (dy) { t0 = Math.max(t0, Math.min((1.5 - cy) / dy, (H - 2.5 - cy) / dy)); t1 = Math.min(t1, Math.max((1.5 - cy) / dy, (H - 2.5 - cy) / dy)); }
        var n = Math.floor(t1 - t0); if (n < 60) continue; var p = new Float32Array(n);
        for (i = 0; i < n; i++) { var x = cx + dx * (t0 + i), y = cy + dy * (t0 + i), v = 0; for (s = -1; s < 2; s++) v += point(g, W, x + nx * s, y + ny * s, a < 2); p[i] = v / 3; }
        var q = lireLigne(p); if (q >= 0) vus[q] = (vus[q] || 0) + 1;
      }
    } return vus;
  }
  function point(g, W, x, y, droit) { if (droit) return g[Math.round(y) * W + Math.round(x)]; var X = Math.floor(x), Y = Math.floor(y), u = x - X, w = y - Y, i = Y * W + X; return (g[i] * (1 - u) + g[i + 1] * u) * (1 - w) + (g[i + W] * (1 - u) + g[i + W + 1] * u) * w; }
  // Un code n'est sûr que lu deux fois : sur deux lignes, ou sur deux images à la suite.
  function Lecteur() { var avant = {}; return function (vus) { var r = -1, m = 0; Object.keys(vus).forEach(function (q) { var n = vus[q] + (avant[q] ? 1 : 0); if (n >= 2 && n > m) { m = n; r = +q; } }); avant = vus; return r; }; }

  // ---------- une seule caméra à la fois ----------
  // Un vrai téléphone met près d'une seconde à ouvrir sa caméra. Tant qu'il n'a pas répondu, on ne lui redemande rien : chaque nouvelle demande annulerait la précédente, et rien ne s'ouvrirait jamais.
  // Une fois ouverte, elle peut aussi tomber toute seule : un appel, une autre application, une page cachée. Le téléphone termine le flux, le rend muet ou fige l'image, sans rien dire au jeu. On la rouvre, de moins en moins souvent si rien n'y fait, et jamais après un refus du joueur.
  // o : ouvrir(q) rend la promesse d'un flux, poser(flux ou rien, q) le montre ou l'oublie, voulue() dit quelle caméra il faut maintenant, heure() les millisecondes, vive() si l'image avance. vouloir(q) peut se répéter vingt fois par seconde.
  function Obturateur(o) {
    var la = null, flux = null, n = 0, attend = false, vu = -1e9, rate = -1e9, sain = -1e9, appel = -1e9, essais = 0, refus = false;
    function eteindre(f) { if (f) f.getTracks().forEach(function (t) { t.stop(); }); }
    function ouvrir(q) {
      var k = ++n; eteindre(flux); flux = null; la = q; o.poser(null, q); if (!q) return Promise.resolve(); attend = true; vu = o.heure();
      return o.ouvrir(q).then(function (f) { attend = false; if (k !== n) return eteindre(f); flux = f; sain = o.heure(); refus = false; o.poser(f, q); }, function (e) { attend = false; if (k === n) la = null; rate = o.heure(); essais++; refus = !!e && e.name === 'NotAllowedError'; throw e; });
    }
    function tombee(t) {
      var p = flux && flux.getVideoTracks ? flux.getVideoTracks()[0] : null; if (!flux || !flux.active || p && p.readyState === 'ended') return true;
      if (!(p && p.muted) && (!o.vive || o.vive())) { sain = t; if (t - vu > 20000) essais = 0; return false; } return t - sain > 2500; // muette ou figée : elle revient souvent seule
    }
    function vouloir(q) {
      if (n < 0) return; var t = o.heure(), souffle = Math.min(20000, 1200 * Math.pow(2, Math.max(0, essais - 1))); if (t - appel > 2000) { sain = t; essais = 0; } appel = t; if (attend) return; // le téléphone dormait : au réveil, on repart de zéro
      if (q === la && (!q || !tombee(t))) return;
      if (q && (refus || t - rate < souffle || q === la && t - vu < Math.max(3000, souffle))) return; if (q && q === la) essais++; // refusée ou perdue : on lui laisse le temps de souffler
      ouvrir(q).then(function () { if (q) vouloir(o.voulue()); }, function () { /* on réessaiera */ });
    }
    return { ouvrir: ouvrir, vouloir: vouloir, la: function () { return la; }, prete: function () { return !!flux && !attend; }, fin: function () { n = -1e9; eteindre(flux); flux = null; la = null; o.poser(null, null); } };
  }

  // ---------- brancher tout cela sur le vrai téléphone ----------
  // Un seul écouteur, le temps de la partie. Il appelle secoue(), baguette(côté) et coup() (deux téléphones qui trinquent). tourne : les degrés tournés vers la droite depuis le début.
  function brancher() {
    var o = { tourne: 0, vif: false, haut: [0, 1, 0], baguette: null, secoue: null, coup: null, fin: null }, vu = 0, B = Baguette(function (s) { if (o.baguette) o.baguette(s); }), S = Secousse(function () { if (o.secoue) o.secoue(); }), a0 = null, coupA = -1e9;
    function mesure(e) {
      // Deux téléphones qui trinquent : le choc change l'accélération d'un coup, entre deux mesures.
      var a = e.accelerationIncludingGravity; if (a && a.x !== null) { if (o.coup && a0 && Math.abs(a.x - a0[0]) + Math.abs(a.y - a0[1]) + Math.abs(a.z - a0[2]) > 11 && e.timeStamp - coupA > 400) { coupA = e.timeStamp; o.coup(); } a0 = [a.x, a.y, a.z]; S(e.timeStamp || performance.now(), a0); }
      var v = e.rotationRate, t = e.timeStamp || performance.now(), dt = borne((t - (vu || t)) / 1000, 0, 0.1); vu = t; if (Capteurs.incline) o.haut = haut(Capteurs.beta, Capteurs.gamma);
      if (!v || v.alpha === null || v.alpha === undefined) return; o.vif = true; var w = [v.alpha, v.beta, v.gamma]; o.tourne += tour(w, o.haut) * dt; B(t, balaye(w, o.haut));
    }
    window.addEventListener('devicemotion', mesure); o.fin = function () { window.removeEventListener('devicemotion', mesure); }; return o;
  }
  // La clarté moyenne d'une image de la caméra, et un petit portrait en gris pour la vidéosurveillance.
  var tampon = null;
  function clarte(v) { if (!v || v.readyState < 2 || !v.videoWidth) return null; var c = tampon || (tampon = document.createElement('canvas')), g, d, i, s = 0; c.width = 16; c.height = 12; g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(v, 0, 0, 16, 12); d = g.getImageData(0, 0, 16, 12).data; for (i = 0; i < d.length; i += 4) s += d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11; return s / 192; }
  function cliche(v) {
    if (!v || v.readyState < 2 || !v.videoWidth) return null; var c = document.createElement('canvas'), W = 216, H = 162, g = c.getContext('2d'), l = v.videoWidth, k = v.videoHeight, r = W / H, cl = l / k > r ? k * r : l, ch = l / k > r ? k : l / r, d, i; c.width = W; c.height = H;
    g.translate(W, 0); g.scale(-1, 1); g.drawImage(v, (l - cl) / 2, (k - ch) * 0.4, cl, ch, 0, 0, W, H); d = g.getImageData(0, 0, W, H); var a = 255, z = 0; for (i = 0; i < d.data.length; i += 4) { var x = d.data[i] * 0.3 + d.data[i + 1] * 0.59 + d.data[i + 2] * 0.11; d.data[i] = x; if (i % 28 === 0) { if (x < a) a = x; if (x > z) z = x; } }
    if (z - a < 14) return null; for (i = 0; i < d.data.length; i += 4) { x = borne((d.data[i] - a) / (z - a) * 235 + 14, 0, 255); d.data[i] = x * 0.86; d.data[i + 1] = x; d.data[i + 2] = x * 0.9; } g.putImageData(d, 0, 0); // un vieux moniteur de surveillance, un peu vert
    var s = c.toDataURL('image/jpeg', 0.62); return s.length < 25000 ? s : c.toDataURL('image/jpeg', 0.35);
  }
  // L'image de la caméra arrière, en gris : le milieu à sa taille réelle pour lire de loin, ou l'image entière réduite pour lire de tout près, une fois sur deux.
  var loupe = null, tours = 0;
  function gris(v) {
    if (!v || v.readyState < 2 || !v.videoWidth) return null; var c = loupe || (loupe = document.createElement('canvas')), l = v.videoWidth, k = v.videoHeight, pres = ++tours % 2 === 0, W = 480, H = 480, cote = pres ? Math.min(l, k) : Math.min(480, l, k); if (c.width !== W) { c.width = W; c.height = H; }
    var g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(v, (l - cote) / 2, (k - cote) / 2, cote, cote, 0, 0, W, H); var d = g.getImageData(0, 0, W, H).data, o = new Uint8Array(W * H), i, j; for (i = j = 0; i < o.length; i++, j += 4) o[i] = (d[j] * 77 + d[j + 1] * 151 + d[j + 2] * 28) >> 8; return { g: o, W: W, H: H };
  }

  return { haut: haut, pose: pose, Bouteille: Bouteille, penche: penche, Volant: Volant, tour: tour, balaye: balaye, Baguette: Baguette, Secousse: Secousse, Cri: Cri, Souffle: Souffle, Stop: Stop, Aigu: Aigu, Lumiere: Lumiere, bits: bits, barres: barres, numero: numero, lireLigne: lireLigne, lireImage: lireImage, Lecteur: Lecteur, Obturateur: Obturateur, brancher: brancher, clarte: clarte, cliche: cliche, gris: gris };
})();
if (typeof globalThis !== 'undefined') globalThis.BastonCapteurs = BastonCapteurs;
