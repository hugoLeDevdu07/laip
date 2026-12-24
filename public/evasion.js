// Labyrinthe (identifiant interne « evasion », son premier nom), côté écrans : le labyrinthe dessiné sur un canevas, la manette au doigt, et la télé qui voit tout.
// Un module de jeu fournit : icone, depart, signature, etiquette, attente (réglages), telephone et tele (écrans).
var Modules = window.Modules || {};

// Labyrinthe, le mouvement vu d'un écran, sans dessin ni réseau (testé par outils/evasion.test.js).
// Tout ce qui est affiché reste dans les couloirs : entre deux positions, on suit le labyrinthe au lieu de couper tout droit.
window.EvTrajet = function (L, H, murs) {
  var DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0], E = 0.004;
  function passe(c, d) { return d >= 0 && !!((murs[c] >> d) & 1); }
  function voisin(c, d) { return c + DX[d] + DY[d] * L; }
  function oppose(d) { return (d + 2) % 4; }
  function xy(c) { return [c % L, Math.floor(c / L)]; }
  // Les cases qui encadrent une position : une seule au carrefour, deux dans un couloir.
  function bouts(p) {
    var x = Math.round(p[0]), y = Math.round(p[1]), fx = Math.abs(p[0] - x) > E, fy = Math.abs(p[1] - y) > E;
    if (fx) { x = Math.floor(p[0]); return [[y * L + x, p[0] - x], [y * L + x + 1, x + 1 - p[0]]]; }
    if (fy) { y = Math.floor(p[1]); return [[y * L + x, p[1] - y], [(y + 1) * L + x, y + 1 - p[1]]]; }
    return [[y * L + x, 0]];
  }
  // Le plus court chemin par les couloirs : { l: longueur, p: points }, ou null au-delà de `max` cases.
  function chemin(a, b, max) {
    var A = bouts(a), B = bouts(b), i, k, mieux = null;
    if (A.length === B.length && A[0][0] === B[0][0] && (A.length === 1 || A[1][0] === B[1][0])) return { l: Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]), p: [a, b] };
    for (i = 0; i < A.length; i++) {
      var file = [A[i][0]], vu = {}; vu[A[i][0]] = [A[i][1], -1];
      for (k = 0; k < file.length; k++) for (var d = 0; d < 4; d++) {
        var c = file[k], l = vu[c][0] + 1, v; if (l > max || !passe(c, d)) continue; v = voisin(c, d); if (!vu[v]) { vu[v] = [l, c]; file.push(v); }
      }
      for (k = 0; k < B.length; k++) { var f = vu[B[k][0]]; if (f && f[0] + B[k][1] <= max && (!mieux || f[0] + B[k][1] < mieux.l)) { mieux = { l: f[0] + B[k][1], p: [b] }; for (var n = B[k][0]; n !== -1; n = vu[n][1]) mieux.p.unshift(xy(n)); mieux.p.unshift(a); } }
    }
    return mieux;
  }
  function avanceSur(ch, l) { // le point à la distance l du départ
    for (var i = 1; i < ch.p.length; i++) { var a = ch.p[i - 1], b = ch.p[i], s = Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]); if (l <= s && s > 0) return [a[0] + (b[0] - a[0]) * l / s, a[1] + (b[1] - a[1]) * l / s]; l -= s; }
    return ch.p[ch.p.length - 1];
  }
  function entre(a, b, u) { var ch = u <= 0 ? null : chemin(a, b, 4); return u <= 0 ? a : ch ? avanceSur(ch, ch.l * u) : b; } // trop loin : téléportation

  // Un personnage tel que le serveur le décrit : position, sens, direction voulue (ou prochain virage d'une chasseuse), vitesse.
  function lire(e, auto) {
    var x = e[0] / 100, y = e[1] / 100, d = e[2], h = d % 2 ? x : y, plus = d === 1 || d === 2, n = Math.abs(h - Math.round(h)) < E ? Math.round(h) : plus ? Math.floor(h) : Math.ceil(h);
    return { c: d % 2 ? Math.round(y) * L + n : n * L + Math.round(x), dir: d, prog: Math.abs(h - n) < E ? 0 : Math.abs(h - n), voeu: e[8], v: e[9] / 100, auto: auto };
  }
  // Les mêmes règles que Monde.avancer (lib/evasion-monde.js) : le téléphone devance le serveur, il ne doit pas s'en écarter.
  function avancer(s, dt) {
    var reste = s.v * dt, vire = false;
    if (!s.auto && s.prog > 0) {
      if (s.voeu === oppose(s.dir)) { s.c = voisin(s.c, s.dir); s.dir = s.voeu; s.prog = 1 - s.prog; }
      else if (s.voeu !== s.dir && s.prog < 0.38 && passe(s.c, s.voeu)) { s.prog = 0; s.dir = s.voeu; vire = true; }
    }
    while (reste > 1e-9) {
      if (s.prog === 0) { if (vire) vire = false; else if (passe(s.c, s.voeu)) s.dir = s.voeu; else if (!passe(s.c, s.dir) || s.voeu < 0) return s; if (s.auto) s.voeu = -1; }
      var a = Math.min(reste, 1 - s.prog); s.prog += a; reste -= a;
      if (s.prog > 1 - 1e-9) { s.c = voisin(s.c, s.dir); s.prog = 0; }
    }
    return s;
  }
  function ou(s) { var p = xy(s.c); return [p[0] + DX[s.dir] * s.prog, p[1] + DY[s.dir] * s.prog]; }
  // Où en est-il `ms` plus tard ? gestes : [{ d, dans }], mes virages que le serveur n'a pas encore confirmés.
  function prevoir(e, ms, auto, gestes) {
    var s = lire(e, auto), t = 0; if (!s.v) return s;
    (gestes || []).forEach(function (g) { var x = Math.max(t, Math.min(ms, g.dans)); avancer(s, (x - t) / 1000); t = x; if (g.dans <= ms) s.voeu = g.d; });
    return avancer(s, (ms - t) / 1000);
  }
  // Rapproche ce qui est affiché de la position prévue, sans à-coup ni recul. Au-delà de 2,5 cases, c'est une téléportation.
  function suivre(p, s, dt) {
    var but = ou(s), ch = p && chemin(p, but, 2.5); if (!ch) return but; if (ch.l < 1e-6) return p;
    var q = ch.p[1], recule = (q[0] - p[0]) * DX[s.dir] + (q[1] - p[1]) * DY[s.dir] < -1e-6;
    if (recule && ch.l < 0.3 && s.v) return p; // un peu en avance : on l'attend
    return avanceSur(ch, Math.min(ch.l, 1.25 * s.v * dt + ch.l * (1 - Math.exp(-dt * 14))));
  }
  function dedans(p) { // la distance au couloir le plus proche (pour les tests)
    var x = Math.floor(p[0]), y = Math.floor(p[1]), m = 9; for (var i = -1; i < 3; i++) for (var j = -1; j < 3; j++) { var a = x + i, b = y + j; if (a < 0 || b < 0 || a >= L || b >= H) continue; for (var d = 1; d < 3; d++) if (passe(b * L + a, d)) { var u = Math.max(0, Math.min(1, d === 1 ? p[0] - a : p[1] - b)); m = Math.min(m, Math.hypot(p[0] - a - (d === 1 ? u : 0), p[1] - b - (d === 2 ? u : 0))); } }
    return m;
  }
  return { L: L, passe: passe, entre: entre, chemin: chemin, prevoir: prevoir, suivre: suivre, ou: ou, dedans: dedans };
};

// Ce qu'un écran montre d'une manche : l'horloge du serveur, mes gestes en route, et la place de chacun (testé aussi sans navigateur).
// je : mon rang parmi les personnages, -1 sur la télé ; monstres : qui est une chasseuse IA ; tele : montrer un léger différé.
window.EvSuivi = function (T, je, monstres, tele) {
  var cadres = [], ecarts = [], base = 0, retard = 90, trajet = 40, montre = [], gestes = [];
  function vider() { cadres = []; ecarts = []; montre = []; gestes = []; }
  function recevoir(t, ici) {
    var e = ici - t.t; if (cadres.length && (Math.abs(e - base) > 500 || t.t < cadres[cadres.length - 1].t)) { cadres = []; ecarts = []; }
    // Le meilleur trajet des deux dernières secondes sert d'horloge : si le PC a eu un trou, on se recale en deux secondes.
    ecarts.push(e); if (ecarts.length > 40) ecarts.shift(); base = Math.min.apply(null, ecarts);
    retard += (Math.max(70, Math.min(220, 60 + (e - base) * 1.6)) - retard) * (e - base > retard - 60 ? 0.5 : 0.02);
    cadres.push(t); if (cadres.length > 14) cadres.shift();
    var vus = je >= 0 ? t.e[je][10] : 0; gestes = gestes.filter(function (x) { return x.n > vus; });
  }
  function dernier() { return cadres[cadres.length - 1]; }
  function pos(i, ici) {
    var t = ici - base - retard, n = cadres.length, k = n - 1; if (!n) return [0, 0];
    while (k > 0 && cadres[k].t > t) k--;
    var a = cadres[k].e[i], b = k + 1 < n ? cadres[k + 1].e[i] : a, u = b === a ? 0 : Math.max(0, Math.min(1, (t - cadres[k].t) / (cadres[k + 1].t - cadres[k].t || 1)));
    return T.entre([a[0] / 100, a[1] / 100], [b[0] / 100, b[1] / 100], u);
  }
  function avance(ici) { return Math.max(0, Math.min(350, ici - base - dernier().t + trajet)); }
  function prevoir(i, ici) {
    var d = dernier(), e = d.e[i], g = i === je ? gestes.map(function (x) { return { d: x.d, dans: x.a - base - d.t + trajet }; }) : null;
    return T.prevoir(e, avance(ici), monstres[i], g);
  }
  // Sur un téléphone, tout le monde est dessiné au même instant : celui où mon geste arrivera au serveur. Mon personnage répond
  // donc tout de suite, et une chasseuse qui me touche à l'écran me touche vraiment. La télé, elle, montre un léger différé.
  function placer(ici, dt) {
    if (!cadres.length) return [];
    if (tele) return dernier().e.map(function (_, i) { return pos(i, ici); });
    montre = dernier().e.map(function (e, i) {
      if (e[11] && i !== je) return pos(i, ici); // joué par l'ordinateur : sa prochaine idée est imprévisible
      return T.suivre(montre[i], prevoir(i, ici), dt);
    });
    return montre.slice();
  }
  function vouloir(d, n, ici) { var g = { d: d, n: n, a: ici }; gestes.push(g); if (gestes.length > 8) gestes.shift(); return g; }
  function perdu(ici) { var g = gestes[gestes.length - 1]; if (!g || g.bis || ici - g.a < 350 + trajet) return null; g.bis = true; return g; } // renvoyé une seule fois
  return { vider: vider, recevoir: recevoir, placer: placer, pos: pos, vouloir: vouloir, perdu: perdu, montre: function () { return montre; }, trajet: function (ms) { trajet += (Math.min(180, ms) - trajet) * 0.25; }, mesure: function () { return { trajet: Math.round(trajet), retard: Math.round(retard), base: base }; } };
};

Modules.evasion = (function () {
  var DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0], NUIT = '#10231f', OS = '#f6efdc', BEURRE = '#ffc94a', CORAIL = '#ff6a4d', MENTHE = '#7fd8b4', ZOMBIE = '#9ccc3c', PEUR = '#5b7cff';
  var TURBO = 1, BOUCLIER = 2, CAPE = 4, ASSOMME = 8, IMMUNE = 16, CHASSE = 32;
  function geste(v) { return agir({ type: 'jeu', v: v }); }
  function rond(g, x, y, r) { g.beginPath(); g.arc(x, y, r, 0, 6.2832); }

  // ---------- le labyrinthe ----------
  // options : tele (tout le plan) ; sinon la caméra suit `moi`, ou un fuyard encore libre s'il est pris.
  function Scene(options) {
    var toile = h('canvas.ev-toile'), g = toile.getContext('2d'), mini = options.tele ? null : h('canvas.ev-mini'), M = null, S = null, fond = null, cote = 0, vivante = true, sprites = {}, bulles = [], secoue = 0, pieces = [], monde = null, peint = null, cam = null, etat = null, voeu = -1, voeuA = 0, dpr = 1, larg = 0, haut = 0, rects = {}, T = null, suivi = null, dernierT = 0;
    function sprite(e, taille) { // un emoji dessiné une fois, recopié ensuite
      var t = Math.ceil(taille), k = e + t; if (sprites[k]) return sprites[k];
      var c = document.createElement('canvas'); c.width = c.height = Math.ceil(t * 1.4); var x = c.getContext('2d'); x.font = t + 'px system-ui, "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = OS; x.fillText(e, c.width / 2, c.height / 2 + t * 0.06); sprites[k] = c; return c;
    }
    function emoji(e, x, y, taille) { var c = sprite(e, taille); g.drawImage(c, x - c.width / 2, y - c.height / 2); }
    function passe(c, d) { return (M.murs[c] >> d) & 1; }

    function peindre(x, k, marge) { // les couloirs, en tubes arrondis
      function chemins() { x.beginPath(); for (var c = 0; c < M.murs.length; c++) { var a = (c % M.L + 0.5 + marge) * k, b = (Math.floor(c / M.L) + 0.5 + marge) * k; if (passe(c, 1)) { x.moveTo(a, b); x.lineTo(a + k, b); } if (passe(c, 2)) { x.moveTo(a, b); x.lineTo(a, b + k); } } }
      x.lineCap = x.lineJoin = 'round';
      [[0.82, '#58a08b'], [0.71, '#1b3a33']].forEach(function (p) { chemins(); x.lineWidth = k * p[0]; x.strokeStyle = p[1]; x.stroke(); });
    }
    function preparer() {
      var r = toile.getBoundingClientRect(); if (r.width < 40 || r.height < 40 || !M) return;
      dpr = Math.min(2, window.devicePixelRatio || 1); larg = toile.width = Math.round(r.width * dpr); haut = toile.height = Math.round(r.height * dpr);
      cote = Math.floor(options.tele ? Math.min(larg / (M.L + 1.7), haut / (M.H + 1.7)) : Math.max(Math.min(larg, haut) / 6.6, Math.min(larg / (M.L + 1.7), haut / (M.H + 1.7))));
      fond = document.createElement('canvas'); fond.width = (M.L + 2) * cote; fond.height = (M.H + 2) * cote; peindre(fond.getContext('2d'), cote, 1);
      sprites = {}; cam = null; peint = M;
      if (mini) { var k = 2 * Math.floor(Math.min(150 / (M.L + 1), 100 / (M.H + 1))); mini.width = (M.L + 1) * k; mini.height = (M.H + 1) * k; mini.k = k; mini.fond = document.createElement('canvas'); mini.fond.width = mini.width; mini.fond.height = mini.height; peindre(mini.fond.getContext('2d'), k, 0.5); }
    }
    function charger(s) {
      S = s; var m = s.monde; if (!m) return;
      if (monde !== m.n || !M) { // un numéro par labyrinthe : une partie relancée recommence à la manche 1
        monde = m.n; bulles = []; voeu = -1; etat = null;
        M = { L: m.L, H: m.H, murs: m.murs.split('').map(function (x) { return parseInt(x, 16); }), sortie: m.sortie, cles: m.cles, bonus: m.bonus, persos: m.persos, ids: m.entites };
        M.par = m.entites.map(function (e) { var j = s.joueurs.filter(function (x) { return x.id === e.id; })[0]; return j ? { nom: j.nom, emoji: j.emoji, couleur: j.couleur, id: j.id } : { nom: e.monstre ? M.persos[e.perso].nom : '', emoji: '👤', couleur: e.monstre ? M.persos[e.perso].couleur : '#8fa39b', monstre: e.monstre, id: e.id }; });
        T = window.EvTrajet(M.L, M.H, M.murs); suivi = window.EvSuivi(T, options.tele ? -1 : moi(), M.par.map(function (p) { return !!p.monstre; }), options.tele); preparer();
      }
      pieces = m.pieces.split(''); M.sortie = m.sortie; if (!etat) recevoir(m.trame, true);
    }
    // Rend false si la trame vient d'un autre labyrinthe que celui de l'écran.
    function recevoir(t, muet) {
      if (t.raz) { if (suivi) suivi.vider(); etat = null; return true; }
      if (!M || t.m !== monde) return false;
      suivi.recevoir(t, performance.now()); etat = t;
      var g = suivi.perdu(performance.now()); if (g && options.renvoyer) options.renvoyer(g);
      if (!muet) t.ev.forEach(evenement);
      return true;
    }
    function pos(i) { return suivi.montre()[i] || suivi.pos(i, performance.now()); }
    function bulle(texte, x, y, couleur, taille) { bulles.push({ texte: texte, x: x, y: y, c: couleur || OS, t: performance.now(), k: taille || 0.42 }); if (bulles.length > 24) bulles.shift(); }
    function moi() { for (var i = 0; M && i < M.par.length; i++) if (M.par[i].id === options.moi) return i; return -1; }
    function evenement(v) {
      var type = v[0], i = v[1], p = i >= 0 ? pos(i) : [0, 0], mien = i >= 0 && i === moi(), P = i >= 0 ? M.par[i] : null, bruit = Son.actif && (options.tele || mien || options.seul);
      if (type === 'piece') { pieces[v[2]] = '0'; if (bruit && (mien || Math.random() < 0.4)) Son.jouer([[880 + Math.random() * 60, 0, 0.05]], 'square'); return; }
      if (type === 'cle') { bulle('Clé !', p[0], p[1], BEURRE); if (Son.actif) Son.jouer([[784, 0, 0.12], [988, 0.08, 0.12], [1319, 0.16, 0.3]]); if (mien) vibrer(40); }
      if (type === 'porte') { if (Son.actif) { Son.souffle(1, 400, 0.6); Son.jouer([[392, 0], [523, 0.12], [659, 0.24], [784, 0.36, 0.7]]); } vibrer([60, 50, 60]); secoue = performance.now() + 350; }
      if (type === 'bonus') { bulle(M.bonus[v[2]].icone, p[0], p[1], OS, 0.7); if (bruit) Son.jouer([[660, 0, 0.08], [880, 0.07, 0.12]]); if (mien) vibrer(25); }
      if (type === 'usage') { bulle(M.bonus[v[2]].nom + ' !', p[0], p[1], MENTHE, 0.5); if (Son.actif) Son.jouer(v[2] === 'revanche' ? [[220, 0, 0.2], [330, 0.1, 0.2], [440, 0.2, 0.4]] : [[1175, 0, 0.1], [1568, 0.08, 0.2]], 'square'); }
      if (type === 'bond' && bruit) Son.souffle(0.4, 900, 0.5);
      if (type === 'pare') { bulle('Paré !', p[0], p[1], '#8ec5ff', 0.5); if (Son.actif) Son.jouer([[300, 0, 0.1], [1200, 0.04, 0.2]], 'square'); if (mien) vibrer(80); }
      if (type === 'croque') { bulle('Croqué !', p[0], p[1], PEUR, 0.6); if (Son.actif) Son.jouer([[330, 0, 0.08], [660, 0.07, 0.08], [990, 0.14, 0.2]], 'square'); }
      if (type === 'pris') { bulle(P.nom + ' est pris', p[0], p[1], CORAIL, 0.6); secoue = performance.now() + 420; if (Son.actif) { Son.souffle(0.7, 300, 0.9); Son.jouer([[330, 0, 0.2], [247, 0.15, 0.2], [165, 0.3, 0.5]], 'sawtooth'); } if (Son.actif || !options.tele) Effets.cri(mien ? 'rugissement' : 'grognement', mien ? 1 : 0.7); vibrer(mien ? [200, 80, 200] : 60); }
      if (type === 'libre') { bulle(P.nom + ' est libre !', p[0], p[1], MENTHE, 0.6); if (Son.actif) Son.jouer([[523, 0], [784, 0.1], [1047, 0.2, 0.4]]); if (mien) vibrer([50, 40, 50, 40, 120]); }
      if (type === 'sauve') { bulle(P.nom + ' s’évade !', p[0], p[1], MENTHE, 0.6); if (Son.actif) Son.jouer([[659, 0], [784, 0.1], [988, 0.2], [1319, 0.3, 0.6]]); if (mien) vibrer([40, 40, 200]); }
      if (options.quand) options.quand(type, P, v);
    }
    function vibrer(v) { if (!options.tele) Effets.vibrer(v); }

    function monstre(x, y, r, couleur, dir, peur, gele, t) { // une petite cousine de la Bête : un œil qui regarde où elle va
      var i, pas = Math.sin(t / 90) * r * 0.12; g.lineWidth = r * 0.12; g.strokeStyle = NUIT; g.fillStyle = gele ? '#cfeaff' : peur ? PEUR : couleur; // deux pattes, deux cornes, un corps rond
      for (i = -1; i < 2; i += 2) { rond(g, x + i * r * 0.42, y + r * 0.92 + i * pas, r * 0.24); g.fill(); g.stroke(); g.beginPath(); g.moveTo(x + i * r * 0.28, y - r * 0.84); g.lineTo(x + i * r * 0.78, y - r * 1.36); g.lineTo(x + i * r * 0.82, y - r * 0.5); g.closePath(); g.fill(); g.stroke(); }
      rond(g, x, y, r * 0.96); g.fill(); g.stroke();
      var ex = x + DX[dir] * r * 0.24, ey = y - r * 0.18 + DY[dir] * r * 0.2; g.fillStyle = OS; rond(g, ex, ey, r * 0.46); g.fill(); g.fillStyle = NUIT; rond(g, ex + DX[dir] * r * 0.17, ey + DY[dir] * r * 0.17, r * (peur ? 0.12 : 0.23)); g.fill();
      if (peur) { g.beginPath(); for (i = 0; i < 5; i++) g.lineTo(x - r * 0.4 + r * 0.2 * i, y + r * (0.55 + (i % 2) * 0.13)); g.stroke(); } else { g.fillStyle = NUIT; g.fillRect(x - r * 0.35, y + r * 0.42, r * 0.7, r * 0.13); }
    }
    function etiquette(texte, x, y, taille, encre, fondc) {
      g.font = '800 ' + taille + 'px Bricolage, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; var l = g.measureText(texte).width + taille * 0.8;
      g.fillStyle = fondc; g.beginPath(); if (g.roundRect) g.roundRect(x - l / 2, y - taille * 0.68, l, taille * 1.36, taille * 0.68); else g.rect(x - l / 2, y - taille * 0.68, l, taille * 1.36); g.fill(); g.fillStyle = encre; g.fillText(texte, x, y + taille * 0.04);
    }
    // Une cape rend vraiment invisible : le zombie humain ne la voit ni dans le labyrinthe ni sur son plan.
    function cache(i, je) { return je >= 0 && i !== je && !!(etat.e[je][4] & CHASSE) && !!(etat.e[i][4] & CAPE); }
    function dessiner() {
      if (!vivante) return; requestAnimationFrame(dessiner);
      if (!M || !etat) return;
      var r = toile.clientWidth; if (peint !== M || Math.abs(r * dpr - larg) > 2 || Math.abs(toile.clientHeight * dpr - haut) > 2) preparer(); if (peint !== M) return; // jamais les murs d'un autre labyrinthe : la toile était peut-être cachée quand il est arrivé
      var t = performance.now(), k = cote, je = moi(), dt = Math.min(0.1, (t - (dernierT || t)) / 1000), P = suivi.placer(t, dt), vise = je, ox, oy, glisse = 1 - Math.exp(-dt * 13); dernierT = t;
      if (options.tele || (larg >= (M.L + 1.7) * k && haut >= (M.H + 1.7) * k)) { ox = (larg - (M.L + 2) * k) / 2; oy = (haut - (M.H + 2) * k) / 2; }
      else {
        if (je < 0 || etat.e[je][3]) for (var q = 0; q < etat.e.length; q++) if (!etat.e[q][3] && !(etat.e[q][4] & CHASSE)) { vise = q; break; }
        var c = vise >= 0 ? P[vise] : [M.L / 2, M.H / 2]; if (!cam || Math.abs(cam[0] - c[0]) + Math.abs(cam[1] - c[1]) > 6) cam = c.slice(); cam[0] += (c[0] - cam[0]) * glisse; cam[1] += (c[1] - cam[1]) * glisse;
        ox = larg / 2 - (cam[0] + 1.5) * k; oy = haut / 2 - (cam[1] + 1.5) * k;
        var mx = larg - (M.L + 2) * k, my = haut - (M.H + 2) * k; ox = mx > 0 ? mx / 2 : Math.max(mx, Math.min(0, ox)); oy = my > 0 ? my / 2 : Math.max(my, Math.min(0, oy));
      }
      if (t < secoue) { ox += (Math.random() - 0.5) * k * 0.16; oy += (Math.random() - 0.5) * k * 0.16; }
      function X(x) { return ox + (x + 1.5) * k; } function Y(y) { return oy + (y + 1.5) * k; } function cx(c) { return c % M.L; } function cy(c) { return Math.floor(c / M.L); }
      g.fillStyle = etat.r ? '#1a1f4a' : etat.g ? '#17364a' : NUIT; g.fillRect(0, 0, larg, haut); g.drawImage(fond, ox, oy);
      // la sortie
      var so = M.sortie, sx = X(cx(so.c)), sy = Y(cy(so.c)), bat = 0.5 + 0.5 * Math.sin(t / 220), ouv = so.ouverte; g.fillStyle = ouv ? MENTHE : CORAIL;
      if (ouv) { g.globalAlpha = 0.18 + bat * 0.22; rond(g, sx, sy, k * (0.55 + bat * 0.25)); g.fill(); g.globalAlpha = 1; }
      var px = sx + DX[so.d] * k * 0.52, py = sy + DY[so.d] * k * 0.52, lx = DX[so.d] ? 0.3 : 0.86, ly = DY[so.d] ? 0.3 : 0.86; g.fillRect(px - lx * k / 2, py - ly * k / 2, lx * k, ly * k); emoji(ouv ? '🚪' : '🔒', sx, sy, k * 0.5);
      if (options.tele || ouv) etiquette('SORTIE', px + DX[so.d] * k * (DX[so.d] ? 0 : 1), py + (DY[so.d] ? 0 : -k * 0.66), k * 0.26, NUIT, ouv ? MENTHE : CORAIL);
      // les pièces, d'un seul trait
      g.fillStyle = '#d9b45a'; g.beginPath(); for (var i = 0; i < pieces.length; i++) if (pieces[i] === '1' && !(je >= 0 && !(etat.e[je][4] & CHASSE) && Math.abs(P[je][0] - cx(i)) + Math.abs(P[je][1] - cy(i)) < 0.3)) { g.moveTo(X(cx(i)) + k * 0.07, Y(cy(i))); g.arc(X(cx(i)), Y(cy(i)), k * 0.07, 0, 6.2832); } g.fill();
      etat.b.forEach(function (b, n) { var x = X(cx(b[0])), y = Y(cy(b[0])) + Math.sin(t / 260 + n) * k * 0.04; g.fillStyle = 'rgba(246,239,220,.16)'; rond(g, x, y, k * 0.33); g.fill(); emoji(M.bonus[b[1]].icone, x, y, k * 0.42); });
      etat.c.forEach(function (c) { var x = X(cx(c)), y = Y(cy(c)); g.fillStyle = BEURRE; g.globalAlpha = 0.2 + bat * 0.2; rond(g, x, y, k * (0.4 + bat * 0.12)); g.fill(); g.globalAlpha = 1; emoji('🔑', x, y, k * 0.52); });
      if (etat.a >= 0) { emoji('🍖', X(cx(etat.a)), Y(cy(etat.a)), k * 0.7); }
      // les personnages : les pris dessous, moi au-dessus
      var ordre = P.map(function (_, i) { return i; }).sort(function (a, b) { return (a === je) - (b === je) || etat.e[b][3] - etat.e[a][3]; });
      ordre.forEach(function (i) {
        var e = etat.e[i], j = M.par[i], f = e[4], x = X(P[i][0]), y = Y(P[i][1]), chasse = f & CHASSE, r = k * (j.monstre ? 0.31 : 0.32); if (e[3] === 2 || e[3] === 3 || cache(i, je)) return;
        g.globalAlpha = e[3] === 1 ? 0.4 : f & CAPE ? 0.38 : f & IMMUNE ? 0.6 + 0.4 * Math.sin(t / 60) : 1;
        if (f & TURBO) { g.globalAlpha *= 0.35; g.fillStyle = j.couleur; rond(g, x - DX[e[2]] * k * 0.3, y - DY[e[2]] * k * 0.3, r * 0.8); g.fill(); g.globalAlpha = 1; }
        if (j.monstre) monstre(x, y, r, j.couleur, e[2], etat.r > 0 && (etat.r > 180 || t % 300 < 150), etat.g > 0 || f & ASSOMME, t);
        else {
          var peur = chasse && etat.r > 0;
          if (i === je) { g.strokeStyle = OS; g.lineWidth = k * 0.04; rond(g, x, y, r + k * (0.09 + bat * 0.04)); g.stroke(); }
          g.fillStyle = peur ? PEUR : chasse ? ZOMBIE : NUIT; rond(g, x, y, r); g.fill(); g.lineWidth = k * 0.07; g.strokeStyle = chasse ? '#4c6b12' : j.couleur; g.stroke(); emoji(j.emoji, x, y, r * 1.2); if (chasse) emoji('🧟', x + r * 0.8, y - r * 0.8, k * 0.3);
        }
        if (f & BOUCLIER) { g.strokeStyle = '#8ec5ff'; g.lineWidth = k * 0.06; rond(g, x, y, r + k * 0.1); g.stroke(); }
        if (f & ASSOMME && !e[3]) emoji('💫', x, y - r * 1.2, k * 0.34); if (e[3] === 1) emoji('⛓️', x, y, k * 0.4);
        if (!j.monstre && !e[3] && i !== je) etiquette(j.nom.length > 10 ? j.nom.slice(0, 9) + '…' : j.nom, x, y + r + k * 0.16, options.tele ? k * 0.24 : k * 0.2, NUIT, chasse ? ZOMBIE : OS);
        if (options.tele && e[5] && !e[3]) emoji(M.bonus[e[5]].icone, x + r * 0.95, y - r * 0.9, k * 0.3);
        g.globalAlpha = 1;
      });
      if (je >= 0 && voeu >= 0 && t - voeuA < 450 && !etat.e[je][3]) { g.fillStyle = OS; g.globalAlpha = 1 - (t - voeuA) / 450; var vx = X(P[je][0]) + DX[voeu] * k * 0.68, vy = Y(P[je][1]) + DY[voeu] * k * 0.68, z = k * 0.16; g.beginPath(); g.moveTo(vx + DX[voeu] * z, vy + DY[voeu] * z); g.lineTo(vx - DY[voeu] * z, vy + DX[voeu] * z); g.lineTo(vx + DY[voeu] * z, vy - DX[voeu] * z); g.fill(); g.globalAlpha = 1; }
      bulles = bulles.filter(function (b) { return t - b.t < 1500; }); bulles.forEach(function (b) { var u = (t - b.t) / 1500; g.globalAlpha = Math.min(1, 2 - u * 2); g.font = '800 ' + k * b.k + 'px Bricolage, system-ui, sans-serif'; g.textAlign = 'center'; g.lineWidth = k * 0.1; g.strokeStyle = NUIT; g.lineJoin = 'round'; var y = Y(b.y) - k * (0.6 + u * 0.7), l = g.measureText(b.texte).width / 2 + k * 0.1, x = Math.max(l, Math.min(larg - l, X(b.x))); g.strokeText(b.texte, x, y); g.fillStyle = b.c; g.fillText(b.texte, x, y); g.globalAlpha = 1; });
      if (!options.tele) { fleches(X, Y, cx, cy, k, je, P); plan(P, je, cx, cy, bat); }
    }
    // Au bord de l'écran, ce qu'il faut chercher : les clés, puis la sortie. Un zombie voit la direction du fuyard le plus proche.
    function fleches(X, Y, cx, cy, k, je, P) {
      var chasse = je >= 0 && etat.e[je][4] & CHASSE, buts = [];
      if (chasse) { var pres = -1, dm = 1e9; etat.e.forEach(function (e, i) { var d = Math.abs(P[i][0] - P[je][0]) + Math.abs(P[i][1] - P[je][1]); if (!(e[4] & CHASSE) && !e[3] && !(e[4] & CAPE) && d < dm) { dm = d; pres = i; } }); if (pres >= 0) buts.push([P[pres][0], P[pres][1], M.par[pres].emoji, ZOMBIE]); }
      else if (M.sortie.ouverte) buts.push([cx(M.sortie.c), cy(M.sortie.c), '🚪', MENTHE]); else etat.c.forEach(function (c) { buts.push([cx(c), cy(c), '🔑', BEURRE]); });
      var m = 34 * dpr; buts.forEach(function (b) {
        var x = X(b[0]), y = Y(b[1]); if (x > 0 && y > 0 && x < larg && y < haut) return;
        var dx = x - larg / 2, dy = y - haut / 2, u = Math.min((larg / 2 - m) / Math.abs(dx || 1e-6), (haut / 2 - m) / Math.abs(dy || 1e-6)), ax = larg / 2 + dx * u, ay = haut / 2 + dy * u, a = Math.atan2(dy, dx), z = 21 * dpr;
        g.fillStyle = b[3]; rond(g, ax, ay, z); g.fill(); g.beginPath(); g.moveTo(ax + Math.cos(a) * z * 1.55, ay + Math.sin(a) * z * 1.55); g.lineTo(ax + Math.cos(a + 0.55) * z, ay + Math.sin(a + 0.55) * z); g.lineTo(ax + Math.cos(a - 0.55) * z, ay + Math.sin(a - 0.55) * z); g.fill(); emoji(b[2], ax, ay, 23 * dpr);
      });
    }
    function plan(P, je, cx, cy, bat) {
      var x = mini.getContext('2d'), k = mini.k; if (!k) return; x.clearRect(0, 0, mini.width, mini.height); x.drawImage(mini.fond, 0, 0);
      function point(a, b, r, c) { x.fillStyle = c; rond(x, (a + 1) * k, (b + 1) * k, r); x.fill(); }
      point(cx(M.sortie.c), cy(M.sortie.c), k * (0.45 + (M.sortie.ouverte ? bat * 0.35 : 0)), M.sortie.ouverte ? MENTHE : CORAIL); etat.c.forEach(function (c) { point(cx(c), cy(c), k * 0.42, BEURRE); });
      etat.e.forEach(function (e, i) { if (e[3] || cache(i, je)) return; var c = e[4] & CHASSE; if (i === je) point(P[i][0], P[i][1], k * 0.62, OS); point(P[i][0], P[i][1], k * (c ? 0.36 : 0.45), c ? '#ff5a5a' : i === je ? '#2f8fd0' : M.par[i].couleur); });
    }
    requestAnimationFrame(dessiner);
    return { el: toile, mini: mini, charger: charger, recevoir: recevoir, etat: function () { return etat; }, moi: moi, vouloir: function (d, n) { voeu = d; voeuA = performance.now(); return n && suivi && etat ? suivi.vouloir(d, n, voeuA) : null; }, trajet: function (ms) { if (suivi) suivi.trajet(ms); }, fin: function () { vivante = false; }, mesure: function () { return suivi && suivi.mesure(); } };
  }

  // En pleine manche, plus rien depuis 3 secondes alors que la connexion semble ouverte : on la relance.
  function veilleur(etat) {
    var vu = Date.now(), m = setInterval(function () {
      var s = etat(); if (s.phase !== 'jeu' || s.pause || document.hidden) { vu = Date.now(); return; }
      if (Date.now() - vu > 3000) { vu = Date.now() + 2000; if (window.LAIP_reconnecter) window.LAIP_reconnecter(); }
    }, 500);
    return { vu: function () { vu = Math.max(vu, Date.now()); }, fin: function () { clearInterval(m); } };
  }
  // ---------- morceaux communs ----------
  function legende(b, sans) { return h('ul.ev-legende', {}, Object.keys(b).filter(function (k) { return sans !== k; }).map(function (k) { return h('li', {}, h('span', {}, b[k].icone), h('span', {}, h('b', {}, b[k].nom), h('small', {}, b[k].texte))); })); }
  function resultats(s) { // dans l'ordre des points de la manche, or, argent et bronze compris
    var L = s.resultat.lignes; return h('ul.resultats', {}, s.joueurs.filter(function (j) { return L[j.id]; }).sort(function (a, b) { return (L[a.id].place || 99) - (L[b.id].place || 99); }).map(function (j) {
      var l = L[j.id], teinte = l.place && l.place < 4 ? '.or' + l.place : l.ok ? '.gagne' : l.camp ? '.perd' : '';
      return h('li' + teinte + (s.moi && s.moi.id === j.id ? '.toi' : ''), {}, h('span.badge', {}, l.place || '·'), jetonJoueur(j), h('b', {}, j.nom, h('span.ev-issue' + (l.ok ? '.oui' : ''), {}, !l.camp ? '' : l.camp === 'zombie' ? '🧟' : l.ok ? '🎉' : '⛓️')), h('span.detail', {}, l.texte), h('span.gain' + (l.ok ? '.plus' : ''), {}, '+' + l.points, h('small', {}, 'total ' + j.pos)));
    }));
  }
  function verres(s) { // qui boit, qui fait un gage : en très grand sur la télé
    return s.verres.length ? h('div.verres', {}, s.verres.map(function (v) { var j = s.joueurs.filter(function (x) { return x.id === v.id; })[0]; return j ? h('div.verre' + (v.boit ? '' : '.gage'), {}, h('span.icone', {}, v.boit ? '🍺' : '🎭'), jetonJoueur(j), h('div', {}, h('b', {}, v.boit ? j.nom + ' boit' : j.nom), h('span', {}, v.boit ? v.motif : v.texte))) : null; })) : null;
  }
  function podium(s) { return h('div.podium', {}, h('h1', {}, s.classement.filter(function (c) { return c.place === 1; }).map(function (c) { return c.nom; }).join(' et ') + ' gagne' + (s.classement.filter(function (c) { return c.place === 1; }).length > 1 ? 'nt' : '') + ' la partie'), h('ol', {}, s.classement.map(function (c) { return h('li.place' + c.place, {}, h('b.rang-n', {}, c.place), h('span.gros', {}, c.emoji), h('div', {}, h('b', {}, c.nom), h('small', {}, c.lecon || 'joueur IA')), h('span.gain', {}, c.pos + ' pts')); }))); }
  function cles(n, total) { var l = []; if (total > 8) return h('b', {}, '🔑 ' + n + ' / ' + total); for (var i = 0; i < total; i++) l.push(h('i' + (i < n ? '.oui' : ''), {}, '🔑')); return l; }

  // ---------- téléphone ----------
  function telephone(s0, live, outils) {
    var moi = outils.moi, sc = Scene({ moi: moi.id, seul: !live.teles, renvoyer: envoyer }), S = s0, n = Date.now() % 1e9, dernier = -1, cle = null, signeAction = null, incline = false, neutre = null, doigt = null;
    var haut = h('div.ev-cles'), statut = h('b.ev-statut'), action = h('button.ev-action', { type: 'button', 'aria-label': 'Utiliser' }), voile = h('div.ev-voile'), zone = h('div.ev-zone', {}, sc.el, Social.pave(moi, 'Glisse ton doigt pour tourner').el, voile);
    function envoyer(g) { var a = performance.now(); geste({ d: g.d, n: g.n }).then(function () { sc.trajet(performance.now() - a); }); }
    function tourner(d) { if (d === dernier && performance.now() - tourner.a < 250) return; dernier = d; tourner.a = performance.now(); if (S.phase !== 'jeu' || S.pause) return sc.vouloir(d); envoyer(sc.vouloir(d, ++n) || { d: d, n: n }); }
    // On glisse n'importe où sur l'écran ; sans lever le doigt, chaque nouveau glissement tourne.
    var el = h('main.ev-tel', {}, h('header.barre', {}, haut, statut, Pause.bouton(), h('button.croix', { type: 'button', 'aria-label': 'Menu de la partie', onclick: menu }, '≡')), sablier(), zone, h('div.ev-bas', {}, sc.mini, action));
    // Le pouce repose souvent sur le bouton : un glissement parti de là dirige aussi, un simple appui utilise le bonus.
    var PAS = 13, DEMI = 30; // en points d'écran ; faire demi-tour demande un geste plus franc, car le doigt recule un peu en se levant
    function bas(e) {
      var b = e.target.closest && e.target.closest('button'); if (b && b !== action || e.target.closest && e.target.closest('.ev-voile > *') || doigt && e.pointerType === 'mouse') return;
      doigt = { id: e.pointerId, x: e.clientX, y: e.clientY, d: -1, bouton: b === action }; e.preventDefault();
    }
    function bouge(e) {
      if (!doigt || e.pointerId !== doigt.id) return; var x = e.clientX - doigt.x, y = e.clientY - doigt.y, ax = Math.abs(x), ay = Math.abs(y), l = Math.max(ax, ay); if (l < PAS) return;
      var d = ax > ay ? x > 0 ? 1 : 3 : y > 0 ? 2 : 0;
      if (d === doigt.d) { doigt.x = e.clientX; doigt.y = e.clientY; return; } // même sens : le point de départ suit le doigt
      if (l < Math.min(ax, ay) * 1.25 && l < 40) return; // trop en biais : on attend la suite du geste, sans rien perdre
      if (doigt.d >= 0 && d === (doigt.d + 2) % 4 && l < DEMI) return;
      doigt.d = d; doigt.x = e.clientX; doigt.y = e.clientY; tourner(d);
    }
    function leve(e) {
      if (!doigt || e.pointerId !== doigt.id) return; var f = doigt; doigt = null; if (e.type === 'pointercancel') return;
      if (f.d < 0 && f.bouton) return utiliser();
      if (f.d < 0) { var x = e.clientX - f.x, y = e.clientY - f.y, l = Math.max(Math.abs(x), Math.abs(y)); if (l >= 7) tourner(Math.abs(x) > Math.abs(y) ? x > 0 ? 1 : 3 : y > 0 ? 2 : 0); } // petit coup de pouce très bref
    }
    // Safari ne doit ni faire défiler, ni zoomer, ni revenir en arrière pendant qu'on dirige.
    function retenir(e) { if (S.phase === 'jeu' && e.cancelable && !(e.target.closest && e.target.closest('.croix, .ev-voile > *'))) e.preventDefault(); }
    function touche(e) { var d = { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3, z: 0, d: 1, s: 2, q: 3 }[e.key]; if (S.phase !== 'jeu') return; if (d !== undefined) { e.preventDefault(); if (!e.repeat) tourner(d); } else if (e.key === ' ') { e.preventDefault(); if (!e.repeat) utiliser(); } }
    function utiliser() { if (S.phase === 'jeu') geste({ u: 1 }); }
    if (window.PointerEvent) { el.addEventListener('pointerdown', bas); el.addEventListener('touchstart', retenir, { passive: false }); el.addEventListener('touchmove', retenir, { passive: false }); window.addEventListener('pointermove', bouge); window.addEventListener('pointerup', leve); window.addEventListener('pointercancel', leve); } else action.addEventListener('click', utiliser);
    window.addEventListener('keydown', touche);
    var pente = setInterval(function () {
      if (!incline || S.phase !== 'jeu' || !Capteurs.incline) return; if (!neutre) neutre = [Capteurs.beta, Capteurs.gamma];
      var y = Capteurs.beta - neutre[0], x = Capteurs.gamma - neutre[1]; if (Math.max(Math.abs(x), Math.abs(y)) > 11 && Math.abs(Math.abs(x) - Math.abs(y)) > 4) tourner(Math.abs(x) > Math.abs(y) ? x > 0 ? 1 : 3 : y > 0 ? 2 : 0);
    }, 60);
    function menu() {
      var hote = S.hote === moi.id;
      outils.feuille('La partie', h('div', {}, Capteurs.branche ? h('button.secondaire', { type: 'button', onclick: function () { incline = !incline; neutre = null; outils.fermer(); dire(incline ? 'Penche le téléphone pour te diriger. La position actuelle est le point neutre.' : 'Retour au doigt.'); } }, incline ? '👆 Jouer au doigt' : '📱 Jouer en penchant le téléphone') : null,
        S.monde ? [h('b', {}, 'Les chasseuses'), S.monde.persos.map(function (p) { return h('p', {}, h('b', { style: 'color:' + p.couleur }, p.nom), ' ', p.texte + '.'); }), h('b', {}, 'Les bonus'), legende(S.monde.bonus)] : null,
        hote ? outils.ambiance(S.options, function (k) { return function (v) { var a = { type: 'regler' }; a[k] = v; agir(a); }; }) : null,
        h('div.rang', {}, hote ? h('button.secondaire', { type: 'button', onclick: function () { outils.fermer(); agir({ type: 'terminer' }); } }, 'Finir maintenant') : null, h('button.lien', { type: 'button', onclick: function () { outils.fermer(); agir({ type: 'quitter' }); } }, 'Quitter la partie'))));
    }
    function pret(t) { return h('button.principal', { type: 'button', onclick: function (e) { e.currentTarget.disabled = true; if (!Son.actif && !live.teles) Son.ouvrir(true); agir({ type: 'pret' }); } }, t); }
    function couvrir() {
      var z = S.moi && S.moi.camp === 'zombie';
      if (S.pause) return h('div.ev-carte', {}, h('h1', {}, 'Pause'), h('p', {}, 'Touche « Reprendre » quand tout le monde est prêt.'));
      if (S.phase === 'annonce') return h('div.ev-carte' + (z ? '.zombie' : ''), {}, h('p.categorie', {}, 'Manche ' + S.manche + ' sur ' + S.total), h('h1', {}, z ? '🧟 Tu es zombie' : '🏃 Tu fuis'),
        h('p', {}, z ? 'Touche les fuyards avant qu’ils ne sortent. Le bouton en bas te fait bondir.' : 'Trouve les clés avec les autres, puis cours vers la sortie. Un contact, et tu es pris.'), h('p.ev-geste', {}, h('span', {}, '👆'), 'Glisse ton doigt n’importe où pour changer de direction.' + (z ? '' : ' Le bouton en bas utilise ton bonus.')), pret('Prêt'));
      if (S.phase === 'bilan') return h('div.ev-carte.' + (S.resultat.gagne ? 'gagne' : 'perdu'), {}, h('p.categorie', {}, 'Manche ' + S.manche + ' sur ' + S.total), h('h1', {}, S.resultat.titre), resultats(S), h('p', {}, S.resultat.sousTitre), pret(S.manche < S.total ? 'Manche suivante' : 'Voir le podium'));
      if (S.phase === 'fin') return h('div.ev-carte', {}, podium(S), S.hote === moi.id ? h('button.principal', { type: 'button', onclick: function () { agir({ type: 'rejouer' }); } }, 'Rejouer') : h('p.attente', {}, 'L’hôte peut relancer une partie.'), h('button.lien', { type: 'button', onclick: function () { agir({ type: 'quitter' }); } }, 'Retour au hall'));
      return null;
    }
    // La pénalité prend tout l'écran. Une gorgée peut toujours devenir un gage.
    var vues = {}, plein = null;
    function trinquer() {
      var v = S.phase === 'bilan' && S.verres.filter(function (x) { return x.id === moi.id && !vues[x.n]; })[0]; if (plein && v && plein.n === v.n) return; if (plein) { plein.remove(); plein = null; } if (!v) return;
      function fini() { vues[v.n] = 1; if (plein) plein.remove(); plein = null; }
      plein = h('div.plein' + (v.boit ? '' : '.gage'), { role: 'alertdialog', 'aria-label': 'Pénalité' }, h('div.icone-plein', {}, v.boit ? '🍺' : '🎭'), h('h1', {}, v.boit ? 'Bois ' + v.texte : 'Ton gage'), v.boit ? null : h('p.gros-gage', {}, v.texte), h('p', {}, v.motif.charAt(0).toUpperCase() + v.motif.slice(1)),
        v.boit ? h('p', {}, v.compte + ' sur ' + S.plafond + ' au plus par partie') : null, h('button.principal', { type: 'button', onclick: fini }, 'C’est fait'), v.boit ? h('button.lien', { type: 'button', onclick: function () { agir({ type: 'echanger', n: v.n }); fini(); } }, 'Plutôt un gage') : null);
      plein.n = v.n; document.body.appendChild(plein); Effets.vibrer([200, 80, 200]);
    }
    function situer() { // la couleur du fond dit où on en est
      var t = sc.etat(), i = sc.moi(), e = i >= 0 && t ? t.e[i] : null, l = S.resultat && S.resultat.lignes[moi.id];
      document.body.setAttribute('data-etat', S.pause ? 'attend' : S.phase === 'jeu' ? !e ? 'regarde' : e[3] === 1 ? 'perd' : e[3] === 2 ? 'gagne' : 'joue' : l && l.camp ? l.ok ? 'gagne' : 'perd' : 'attend');
    }
    function bouton() {
      var t = sc.etat(), i = sc.moi(), e = i >= 0 && t ? t.e[i] : null, chasse = e && e[4] & CHASSE, k, texte, actif = false;
      if (!e || e[3]) { k = 'x' + (e ? e[3] : ''); texte = e ? e[3] === 2 ? ['🎉', 'Tu es dehors'] : ['⛓️', 'Pris ! Un ❤️ peut te libérer'] : ['👀', 'Tu joues à la prochaine manche']; }
      else if (chasse) { k = 'z' + e[7]; actif = !e[7]; texte = ['💨', e[7] ? 'Bond dans ' + e[7] + ' s' : 'Bondir']; }
      else { k = 'f' + e[5]; actif = !!e[5]; texte = e[5] && S.monde ? [S.monde.bonus[e[5]].icone, S.monde.bonus[e[5]].nom] : ['·', 'Aucun bonus']; }
      if (k === signeAction) return; signeAction = k; situer(); action.classList.toggle('actif', actif); remplir(action, h('span.gros', {}, texte[0]), h('small', {}, texte[1]));
    }
    var garde = veilleur(function () { return S; });
    return { el: el, trame: function (t) { if (!sc.recevoir(t)) return; garde.vu(); if (t.raz) return; var k = t.p; if (haut.n !== k) { haut.n = k; remplir(haut, cles(k, S.monde ? S.monde.cles : 0)); } var i = sc.moi(); if (i >= 0) statut.textContent = t.e[i][6] + ' pts'; bouton(); },
      fin: function () { sc.fin(); garde.fin(); clearInterval(pente); outils.fermer(); if (plein) plein.remove(); document.body.removeAttribute('data-etat'); window.removeEventListener('pointermove', bouge); window.removeEventListener('pointerup', leve); window.removeEventListener('pointercancel', leve); window.removeEventListener('keydown', touche); },
      maj: function (s) {
        S = s; sc.charger(s); var k = s.phase + s.cle + s.pause + (s.phase === 'fin' ? JSON.stringify(s.classement) : ''); if (k !== cle) { cle = k; dernier = -1; doigt = null; signeAction = null; var c = couvrir(); voile.style.display = c ? '' : 'none'; remplir(voile, c); voile.scrollTop = 0; if (s.monde) { haut.n = s.monde.trame.p; remplir(haut, cles(haut.n, s.monde.cles)); } bouton(); }
        el.classList.toggle('repos', !s.monde); trinquer(); situer();
      }, scene: sc };
  }

  // ---------- télé ----------
  function tele(s0, live) {
    var S = s0, clesEl = h('div.ev-cles'), dit = h('p.dit'), liste = h('div.ev-joueurs'), voile = h('div.zone'), cle = null, crie = null;
    var sc = Scene({ tele: true, quand: function (type, P, v) {
      var t = { porte: 'La sortie est ouverte, courez !', pris: P && P.nom + ' est pris !', libre: P && P.nom + ' est libre !', sauve: P && P.nom + ' s’évade !', usage: v[2] === 'revanche' ? 'Revanche ! Croquez les chasseurs !' : v[2] === 'gel' ? 'Les chasseurs sont figés' : null }[type]; if (!t) return;
      dit.textContent = t; dit.classList.remove('ev-crie'); void dit.offsetWidth; dit.classList.add('ev-crie'); clearTimeout(crie); crie = setTimeout(function () { dit.textContent = ''; }, 3500);
      if (S.options.voix && (type === 'porte' || type === 'pris')) Voix.dire(t);
    } });
    function carte() {
      if (S.phase === 'annonce') { var z = S.joueurs.filter(function (j) { return j.camp === 'zombie'; }), f = S.joueurs.filter(function (j) { return j.camp !== 'zombie'; }), qui = function (l) { return h('p.ev-qui', {}, l.map(function (j) { return h('span', {}, jetonJoueur(j), h('b', {}, j.nom)); })); };
        return h('div.scene.ev-annonce', { style: '--f:' + (z.length ? ZOMBIE : BEURRE) }, h('p.categorie', {}, 'Manche ' + S.manche + ' sur ' + S.total), h('h1', {}, S.manche === 1 ? 'Trouvez les clés, ouvrez la sortie, fuyez' : S.parole), h('div.ev-camps', {}, h('div', {}, h('h2', {}, '🏃 Fuyards'), qui(f)), h('div', {}, h('h2', {}, z.length ? '🧟 Zombies' : '👁️ Chasseuses'), z.length ? qui(z) : null, S.evasion.chasseurs ? h('p.ev-qui', {}, S.monde.persos.slice(0, S.evasion.chasseurs).map(function (p) { return h('span', {}, h('i', { style: 'background:' + p.couleur }), h('b', {}, p.nom)); })) : null)), S.manche === 1 ? legende(S.monde.bonus) : null); }
      if (S.phase === 'bilan') return h('div.scene.bilan', { style: '--f:' + (S.resultat.gagne ? MENTHE : CORAIL) }, h('p.categorie', {}, 'Manche ' + S.manche + ' sur ' + S.total), h('h1', {}, S.resultat.titre), verres(S), resultats(S), h('p.consigne', {}, S.resultat.sousTitre));
      if (S.phase === 'fin') return h('div.scene', { style: '--f:' + BEURRE }, podium(S)); return null;
    }
    var garde = veilleur(function () { return S; });
    return { el: h('div.tv.ev-tv', {}, h('header', {}, h('b.logo', {}, 'LAIP'), clesEl, dit, sablier()), h('div.ev-plan', {}, sc.el), h('aside', {}, liste), voile), scene: sc,
      trame: function (t) { if (!sc.recevoir(t)) return; garde.vu(); if (t.raz || !S.monde) return; if (clesEl.n !== t.p) { clesEl.n = t.p; remplir(clesEl, cles(t.p, S.monde.cles)); } t.e.forEach(function (e, i) { var x = liste['p' + i]; if (x && x.v !== e[6]) { x.v = e[6]; x.textContent = x.base + e[6]; } }); },
      fin: function () { sc.fin(); garde.fin(); clearTimeout(crie); },
      maj: function (s) {
        S = s; sc.charger(s); if (s.monde) { clesEl.n = s.monde.trame.p; remplir(clesEl, cles(clesEl.n, s.monde.cles)); }
        remplir(liste, s.joueurs.map(function (j) {
          var i = -1; if (s.monde) s.monde.entites.forEach(function (e, n) { if (e.id === j.id) i = n; }); var e = i >= 0 ? s.monde.trame.e[i] : null, p = h('small', {}, j.pos + (e ? e[6] : 0)); if (i >= 0) { p.base = j.pos; p.v = e[6]; liste['p' + i] = p; }
          return h('p' + (e && e[3] === 1 ? '.pris' : e && e[3] === 2 ? '.sauve' : ''), {}, jetonJoueur(j), h('span', {}, h('b', {}, j.nom), p), h('span.ev-etat', {}, !e ? '' : e[3] === 1 ? '⛓️' : e[3] === 2 ? '🎉' : e[4] & CHASSE ? '🧟' : ''));
        }));
        if (s.pause) dit.textContent = 'Pause'; else if (dit.textContent === 'Pause') dit.textContent = '';
        var k = s.phase + s.cle + JSON.stringify(s.phase === 'fin' ? s.classement : s.verres); if (k !== cle) { cle = k; remplir(voile, carte()); }
      } };
  }

  // ---------- salle d'attente ----------
  function attente(s, moi, rang, regler) {
    var hote = s.hote === moi.id, r = s.evasion, z = s.joueurs.filter(function (j) { return j.camp === 'zombie'; }).length;
    function camp(j) { return h('div.ev-camp', {}, jetonJoueur(j), h('b', {}, j.nom), h('div.segments', { role: 'group' }, [['fuyard', '🏃 Fuit'], ['zombie', '🧟 Zombie']].map(function (c) { return h('button', { type: 'button', 'aria-pressed': String(j.camp === c[0]), onclick: function () { geste({ camp: c[0], id: j.id }); } }, c[1]); }))); }
    return h('div', {}, h('label', {}, hote ? 'Qui fuit, qui chasse ?' : 'Ton camp'), s.places ? h('p.note', {}, z + ' zombie' + (z > 1 ? 's' : '') + ' sur ' + s.places + ' possible' + (s.places > 1 ? 's' : '') + '. ' + (hote ? 'Chacun choisit sur son téléphone, tu peux tout changer ici.' : 'L’hôte peut changer les camps.')) : h('p.note', {}, 'À partir de 3 joueurs, on peut choisir d’être zombie et chasser les autres.'),
      s.places ? h('div', {}, s.joueurs.filter(function (j) { return hote || j.id === moi.id; }).map(camp)) : null,
      hote ? [h('label', {}, 'Chasseuses IA'), rang([0, 2, 3, 4].filter(function (n) { return n + z >= 3; }).map(function (n) { return { v: n, t: String(n) }; }), r.chasseurs, regler('chasseurs')),
        h('label', {}, 'Leur niveau'), rang([{ v: 'tresdoux', t: 'Très doux' }, { v: 'doux', t: 'Doux' }, { v: 'normal', t: 'Normal' }, { v: 'feroce', t: 'Féroce' }, { v: 'adapte', t: 'S’adapte à vous' }], r.niveau, regler('niveau')),
        h('label', {}, 'Quand on est pris'), rang([{ v: false, t: 'On attend un ❤️' }, { v: true, t: 'On devient zombie' }], r.contagion, regler('contagion')),
        h('label', {}, 'Manches'), rang([{ v: 1, t: '1' }, { v: 3, t: '3' }, { v: 5, t: '5' }], r.tours, regler('tours')),
        z && r.tours > 1 ? [h('label', {}, 'Les zombies changent à chaque manche'), rang([{ v: false, t: 'Non' }, { v: true, t: 'Oui' }], r.tournent, regler('tournent'))] : null] : null);
  }
  // L'image d'entrée : le labyrinthe, un fuyard qui file vers la clé et la porte, quatre chasseuses sur ses talons.
  function affiche() {
    function chasseuse(x, y, r, c, o) { // l'œil regarde le fuyard
      function corne(d) { return '<path d="M' + (x + d * r * 0.28) + ' ' + (y - r * 0.84) + ' L' + (x + d * r * 0.8) + ' ' + (y - r * 1.36) + ' L' + (x + d * r * 0.84) + ' ' + (y - r * 0.5) + ' Z"/><circle cx="' + (x + d * r * 0.42) + '" cy="' + (y + r * 0.92) + '" r="' + r * 0.24 + '"/>'; }
      return '<g><g fill="' + c + '">' + corne(-1) + corne(1) + '<circle cx="' + x + '" cy="' + y + '" r="' + r * 0.96 + '"/></g><circle cx="' + (x + r * 0.22) + '" cy="' + (y - r * 0.12) + '" r="' + r * 0.46 + '" fill="#f6efdc"/><circle cx="' + (x + r * 0.42) + '" cy="' + (y - r * 0.12 + o) + '" r="' + r * 0.22 + '" fill="#10231f"/><path d="M' + (x - r * 0.25) + ' ' + (y + r * 0.55) + ' H' + (x + r * 0.5) + '" stroke="#10231f" stroke-width="' + r * 0.14 + '" stroke-linecap="round"/></g>';
    }
    var couloirs = 'M-20 86 H340 M34 86 V24 H120 V-20 M120 24 V86 M34 86 V170 M96 86 V132 H176 V170 M176 132 V86 M176 86 V26 H262 V86 M262 26 H340 M236 86 V132 H340', pts = '', i;
    [[34, 55], [34, 24], [62, 24], [91, 24], [120, 24], [120, 55], [96, 109], [96, 132], [123, 132], [149, 132], [176, 132], [176, 109], [176, 55], [176, 26], [205, 26], [234, 26], [262, 26], [262, 55], [236, 109], [236, 132], [263, 132], [290, 132], [291, 26], [214, 86], [236, 86]].forEach(function (p) { pts += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="2.6"/>'; });
    return '<svg viewBox="0 0 320 150" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><radialGradient id="ev-nuit" cx=".62" cy=".55" r=".8"><stop offset="0" stop-color="#1f4a40"/><stop offset="1" stop-color="#0a1714"/></radialGradient><radialGradient id="ev-halo"><stop offset="0" stop-color="#7fd8b4" stop-opacity=".85"/><stop offset="1" stop-color="#7fd8b4" stop-opacity="0"/></radialGradient><radialGradient id="ev-or"><stop offset="0" stop-color="#ffc94a" stop-opacity=".8"/><stop offset="1" stop-color="#ffc94a" stop-opacity="0"/></radialGradient><linearGradient id="ev-corps" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd76a"/><stop offset="1" stop-color="#ff9d3c"/></linearGradient></defs>' +
      '<rect width="320" height="150" fill="url(#ev-nuit)"/><g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="' + couloirs + '" stroke="#58a08b" stroke-width="35"/><path d="' + couloirs + '" stroke="#132c26" stroke-width="30"/></g><g fill="#d9b45a">' + pts + '</g>' +
      '<circle cx="298" cy="86" r="44" fill="url(#ev-halo)"/><path d="M286 101 V79 a13 13 0 0 1 26 0 V101 Z" fill="#7fd8b4"/><path d="M290 101 V80 a9 9 0 0 1 18 0 V101 Z" fill="#f6efdc"/><path d="M290 101 V80 a9 9 0 0 1 5 -8 V101 Z" fill="#c98a4b"/>' +
      '<circle cx="234" cy="26" r="21" fill="url(#ev-or)"/><g transform="translate(234 26) rotate(-28)" stroke="#ffc94a" stroke-width="3.6" fill="none" stroke-linecap="round"><circle cx="-7" cy="0" r="5"/><path d="M-2 0 H12 M7 0 V5 M12 0 V5"/></g>' +
      '<g stroke="#ffc94a" stroke-opacity=".55" stroke-width="3" stroke-linecap="round"><path d="M150 78 H164 M144 87 H162 M150 96 H164"/></g><g transform="translate(190 86)"><circle r="15" fill="url(#ev-corps)" stroke="#f6efdc" stroke-width="2.4"/><circle cx="4" cy="-3" r="2.3" fill="#10231f"/><circle cx="10" cy="-3" r="2.3" fill="#10231f"/><path d="M3 5 Q7 8 11 4" stroke="#10231f" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M-13 -8 Q-1 -14 13 -8" stroke="#ff6a4d" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M-13 -9 L-23 -13 M-13 -8 L-22 -4" stroke="#ff6a4d" stroke-width="3.4" stroke-linecap="round"/></g>' +
      chasseuse(124, 86, 14.5, '#ff5a5a', 0) + chasseuse(84, 86, 14.5, '#b48cff', 0) + chasseuse(44, 86, 14.5, '#8fc4ff', 0) + chasseuse(176, 130, 13, '#ffb14a', -3) + '</svg>';
  }
  return { affiche: affiche, icone: '🗝️', depart: 'Entrer dans le labyrinthe', duree: 'Temps par manche', trinque: 'À chaque manche, le camp perdant trinque.', signature: function (s) { return [s.evasion, s.places, s.joueurs.map(function (j) { return [j.id, j.camp]; })]; }, etiquette: function (j, s) { return (j.camp === 'zombie' ? '🧟 zombie' : '🏃 fuyard') + (j.bot ? ', IA' : j.id === s.hote ? ', hôte' : ''); }, attente: attente, telephone: telephone, tele: tele };
})();
