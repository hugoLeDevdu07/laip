// La troisième série d'épreuves, côté écrans : la manette de chacune, sa scène sur la télé et sa petite démonstration.
// Règles et hasard : epreuves3.js. Dessins : epreuves3-dessin.js. Équilibre et joueurs IA : lib/epreuves3.js. Les outils communs viennent d'epreuves-jeu.js.
(function () {
  var E = Epreuves, D = EpreuvesDessin, J = EpreuvesJeu, O = J.outils, M = {}, V = J.vivants, DEMOS = J.demos, borne = E.borne, PI = Math.PI, NUIT = '#10231f';
  var maintenant = O.maintenant, depuis = O.depuis, vers = O.vers, notes = O.notes, SONS = O.SONS;
  function aide(g, x, L, H, y) { if (x) D.texte(g, x, L / 2, H * (y || 0.93), Math.min(L * 0.062, H * 0.05), '#f6efdc', NUIT, L * 0.92); }
  function finir(S) { S.fin(); Effets.vibrer([60, 40, 160]); }
  function qui(s, id) { return s.joueurs.filter(function (j) { return j.id === id; })[0] || { nom: 'Un autre' }; }
  function reste(g, sec, T, x, y, k) { var r = T - sec; if (r < 5 && r > 0) D.texte(g, String(Math.ceil(r)), x, y, k * (1 + 0.12 * (r % 1)), 'rgba(255,255,255,.92)', 'rgba(16,35,31,.7)'); }

  // ---------- La photo de classe ----------
  // Une photo figée : la classe à l'instant du déclic, les distraits entourés.
  function tirer(T, s) { var c = document.createElement('canvas'), l = 320, h = 250; c.width = l; c.height = h; D.ecole(c.getContext('2d'), l, h, s, { T: T, s: s, marques: true }); return c; }
  function declic() { notes([[2400, 0, 0.02], [1300, 0.05, 0.03]], 'square'); Son.souffle(0.12, 5000, 0.35); }
  M.photo = function (d, envoyer, s) {
    var T = d.public.secondes, A = E.photographe(d.public.graine, T, d.public.palier), h1 = depuis(d.ecoule), S = O.scene({ tel: true }, peindre), B = O.bulles(), fini = false, noter = O.garder(d, A, ['film', 'points', 'parfaites', 'ms', 'a']), der = null, tele = false;
    S.doigt(function () {
      if (fini) return; var sec = h1(), p = A.declencher(sec); if (!p) { if (!A.film) B.dire('Plus de pellicule', '#ffb9a0'); return; } noter(); der = { a: maintenant(), n: p.n, s: p.s, im: tirer(A.T, p.s) }; declic(); Effets.vibrer(40);
      if (p.n === A.T.N) { B.dire('Parfaite ! +' + p.points, '#7fffc0', true); notes(SONS.bravo, 'triangle'); Effets.vibrer([50, 40, 160]); } else B.dire('+' + p.points, p.n > A.T.N - 3 ? '#ffe36b' : '#ffb9a0');
    });
    function peindre(g, L, H, t) {
      var sec = h1(), pret, a, k, r, y, i; if (sec >= T) return terminer(); tele = !!d.social && Social.ici; a = der ? t - der.a : 9; pret = A.film > 0 && sec - A.a >= E.PHOTO.rearme; Direct.envoyer([A.film, A.points, der ? der.n : 0, A.parfaites, der ? der.s : 0]);
      if (tele) { D.appareil(g, L, H, t, A.film, Math.max(0, 1 - a * 3.5), pret); r = { bas: H * 0.72 }; }
      else { r = D.ecole(g, L, H, t, { T: A.T, s: sec }); k = L * 0.07; g.strokeStyle = pret ? '#fff' : 'rgba(255,255,255,.35)'; g.lineWidth = L * 0.009; [[r.x + k * 0.4, r.y, 1, 1], [r.x + r.l - k * 0.4, r.y, -1, 1], [r.x + k * 0.4, r.bas, 1, -1], [r.x + r.l - k * 0.4, r.bas, -1, -1]].forEach(function (c) { g.beginPath(); g.moveTo(c[0] + c[2] * k, c[1]); g.lineTo(c[0], c[1]); g.lineTo(c[0], c[1] + c[3] * k); g.stroke(); }); } // le viseur
      if (a < 0.4) { g.fillStyle = 'rgba(255,255,255,' + Math.pow(1 - a / 0.4, 1.6).toFixed(2) + ')'; g.fillRect(0, 0, L, H); }
      // en bas, la dernière photo et la pellicule qui reste
      if (!tele) { g.fillStyle = 'rgba(16,35,31,.55)'; g.fillRect(0, r.bas + H * 0.015, L, H); } y = (r.bas + H * 0.015 + H) / 2; k = Math.min(L * 0.36, (H - r.bas - H * 0.03) / 1.5); var montre = der && k > L * 0.12; if (montre) { var e = Math.max(0, 1 - a * 3); D.polaroid(g, L * 0.24, y - k * 0.08 - e * H * 0.12, k * (1 + e * 0.5), -0.06 + e * 0.2, der.im, der.n, A.T.N); }
      var x0 = montre ? L * 0.49 : L * 0.1, l = montre ? L * 0.46 : L * 0.8, c = Math.min(l / 8, (H - r.bas) * 0.5); x0 += (l - c * 8) / 2; for (i = 0; i < E.PHOTO.film; i++) { var plein = i < A.film; D.boite(g, x0 + i * c + c * 0.1, y - c * 0.55, c * 0.8, c * 1.1, c * 0.14, plein ? '#ffe36b' : 'rgba(255,255,255,.16)'); if (plein) D.boite(g, x0 + i * c + c * 0.22, y - c * 0.36, c * 0.56, c * 0.6, c * 0.06, '#33403c'); } D.texte(g, A.film ? A.film + (A.film > 1 ? ' photos' : ' photo') : 'Pellicule finie', x0 + c * 4, y + c * 1.25, H - y > c * 1.9 ? Math.min(l * 0.15, H * 0.034) : 0.01, '#f6efdc', NUIT, l);
      O.pastille(g, O.points(A.points), L, H); B.peindre(g, L / 2, H * (tele ? 0.2 : 0.23), Math.min(L * 0.1, H * 0.07), t); if (sec < 5 && A.film === E.PHOTO.film) aide(g, 'Touche quand ils te regardent tous', L, H, tele ? 0.16 : 0.15);
    }
    function terminer() { if (fini) return; fini = true; finir(S); envoyer({ n: A.points, k: E.PHOTO.film - A.film, p: A.parfaites, ms: Math.min(T * 1000, A.ms) }); }
    return { el: S.el, fin: function () { fini = true; S.fin(); } };
  };
  V.photo = function (s) {
    var P = s.defi.public, T = E.classe(P.graine, P.secondes, P.palier), l = [], bon = -1;
    return O.tele(s, { score: function (v) { return v[1]; } }, function (g, L, H, t, dt, sec, JJ, R) {
      JJ.forEach(function (j) { var o = R[j.id], v = o.v; if (!v) return; if (o.film === undefined) o.film = v[0]; if (v[0] < o.film) { o.film = v[0]; o.a = t; l.push({ a: t, j: j, n: v[2], im: tirer(T, v[4]), x: l.length ? (l[l.length - 1].x + 1) % 6 : 0 }); if (l.length > 6) l.shift(); declic(); if (v[2] === T.N) { if (bon !== v[4]) notes(SONS.bravo, 'triangle'); bon = v[4]; } } });
      D.ecole(g, L, H, t, { T: T, s: sec }); var w = (L - Math.min(L * 0.99, H * 1.32)) / 2, k = Math.min(w * 0.86, H * 0.21);
      if (w > H * 0.1) l.forEach(function (p) { var a = t - p.a, e = Math.max(0, 1 - a * 3); D.polaroid(g, p.x % 2 ? L - w / 2 : w / 2, H * (0.24 + Math.floor(p.x / 2) * 0.245), k * (1 + e * 0.6), (p.x % 2 ? 0.05 : -0.05) + e * 0.25, p.im, p.n, T.N, p.j); });
      JJ.forEach(function (j, i) { var a = t - (R[j.id].a || -9); if (a > 0.35) return; D.halo(g, L * (i + 0.5) / JJ.length, H * 0.96, H * 0.5 * (1 - a / 0.35), ['rgba(255,255,255,.95)', 'rgba(255,255,255,0)']); }); // les flashs, au premier rang des parents
      if (sec < 3) D.texte(g, 'Attendez que tout le monde regarde', L / 2, H * 0.17, H * 0.055, '#fff7d6', NUIT, L * 0.6); reste(g, sec, P.secondes, L / 2, H * 0.17, H * 0.14);
    });
  };

  // ---------- Le bal des momies ----------
  // L'orchestre : une boîte à rythmes orientale, jouée note par note sur l'horloge du son. Le disque peut ralentir : tout devient plus grave et plus lent, puis repart.
  var GAMME = [0, 1, 4, 5, 7, 8, 11, 12, 13, 16], AIRS = [[7, 0, 6, 5, 4, 0, 5, 4, 2, 0, 4, 2, 1, 0, 1, 2], [4, 4, 0, 5, 4, 2, 1, 0, 4, 4, 0, 5, 7, 6, 5, 4], [0, 2, 4, 0, 7, 0, 6, 7, 8, 7, 6, 5, 4, 0, 2, 1]], BASSES = [[0, 0, 5, 0], [0, 0, 1, 0], [0, 8, 5, 1]];
  function orchestre(L) {
    var pas = 0, prochain = 0, k = -1, gong = 0, bruitB = null, O1 = {};
    function lenteur(p, e) { for (var i = 0; i < p.faux.length; i++) { var q = (e - p.faux[i]) / 0.95; if (q > 0 && q < 1) return 1 - 0.62 * Math.sin(q * PI); } return 1; }
    O1.lent = function (sec) { var p = L[E.phaseBal(L, sec)]; return p.quoi === 'danse' ? lenteur(p, sec - p.t) : 1; };
    function bruit(t, l, v, haut) { var c = Son.ctx, x, f, g, i, d; if (!bruitB) { bruitB = c.createBuffer(1, c.sampleRate * 0.3, c.sampleRate); d = bruitB.getChannelData(0); for (i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } x = c.createBufferSource(); f = c.createBiquadFilter(); g = c.createGain(); x.buffer = bruitB; f.type = haut > 4000 ? 'highpass' : 'bandpass'; f.frequency.value = haut; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + l); x.connect(f); f.connect(g); g.connect(Son.sortie); x.start(t); x.stop(t + l + 0.02); }
    function glisse(f0, f1, t, l, v, forme) { var c = Son.ctx, o = c.createOscillator(), g = c.createGain(); o.type = forme; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + l); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + l); o.connect(g); g.connect(Son.sortie); o.start(t); o.stop(t + l + 0.02); }
    O1.jouer = function (sec, joue) {
      if (joue) Musique.silence(); var i = E.phaseBal(L, sec), p = L[i]; if (i !== k) { if (joue && k >= 0 && p.quoi === 'statue' && Son.actif && Son.reveiller()) { glisse(900, 70, Son.ctx.currentTime, 0.2, 0.22, 'sawtooth'); bruit(Son.ctx.currentTime, 0.18, 0.4, 2200); } k = i; pas = 0; prochain = 0; }
      if (!joue || !Son.actif || !Son.reveiller()) return; var c = Son.ctx.currentTime; if (p.quoi === 'statue') { if (p.gong && sec - p.t > p.gong && gong !== i) { gong = i; [98, 147, 203, 311].forEach(function (f, n) { Son.note(f, c, 2 - n * 0.3, 0.2 - n * 0.03, 'sine'); }); bruit(c, 0.3, 0.2, 900); } return; }
      if (prochain < c) prochain = c + 0.02; while (prochain < c + 0.13) {
        var e = sec - p.t + prochain - c, r = lenteur(p, e), t = prochain, q = pas % 16, m = Math.floor(pas / 16), f = function (n, o) { return 146.8 * Math.pow(2, GAMME[n] / 12 + o) * r; }; if (e > p.d - 0.02) return;
        if (q % 4 === 0) glisse(150 * r, 42 * r, t, 0.16, 0.5, 'sine'); if (q % 8 === 4) bruit(t, 0.13, 0.32, 1700 * r); if (q % 2 === 0) bruit(t, 0.04, q % 4 === 2 ? 0.16 : 0.07, 7500); if (q === 3 || q === 10 || q === 14) glisse(420 * r, 260 * r, t, 0.09, 0.14, 'triangle');
        var b = BASSES[p.air][m % 4]; if (q % 4 !== 0) Son.note(146.8 * Math.pow(2, b / 12 - 1) * r, t, 0.13, 0.17, 'sawtooth'); var a = AIRS[p.air], n = a[(q + (m % 2) * 0) % 16]; if (q % 2 === 0 || m % 2) { n = a[m % 2 ? q : q / 2 + (m % 4 > 1 ? 8 : 0)]; Son.note(f(n, 1), t, 0.17, 0.09, 'square'); Son.note(f(n, 2), t, 0.1, 0.03, 'triangle'); }
        prochain += 60 / 128 / 4 / r; pas++;
      }
    };
    return O1;
  }
  M.bal = function (d, envoyer, s) {
    var T = d.public.secondes, A = E.danseur(d.public.graine, T, d.public.palier), h1 = depuis(d.ecoule), sec0 = h1(), moi = O.moiDe(s), S = O.scene({ tel: true }, peindre), B = O.bulles(), Q = orchestre(A.L), fini = false, noter = O.garder(d, A, ['points', 'statues', 'chutes', 'ms']), phase = 0, k = -1, niv = 0, danseA = 0, tombeA = -9;
    A.k = E.phaseBal(A.L, sec0); S.doigt(function () { if (!fini) B.dire('Bouge le téléphone, pas le doigt', '#bfe6ff'); });
    function peindre(g, L, H, t, dt) {
      var sec = h1(), p, q, danse, e, y, l, x; if (sec >= T) { A.avancer(T + 0.1, 0, 0); return terminer(); } q = A.avancer(sec, dt, Capteurs.agite); p = A.L[A.k]; danse = p.quoi === 'danse'; e = sec - p.t; Q.jouer(sec, !Social.ici);
      if (q === 'statue') { B.dire((A.gain > 11 ? 'Statue parfaite ! +' : 'Statue ! +') + A.gain, '#7fffc0', A.gain > 11); notes(SONS.mieux); } else if (q === 'pris') { tombeA = t; B.dire('Attrapé ! −20', '#ff8a6b', true); notes(SONS.mal); } // jamais de vibration pendant une statue : elle ferait bouger le téléphone
      if (k !== A.k) { k = A.k; if (danse) danseA = t; } noter(); niv = vers(niv, A.niveau, dt, 14); phase += dt * (5 + 7 * niv) * Q.lent(sec) * (danse ? 1 : 0); Direct.envoyer([A.niveau, A.pris ? 2 : danse ? 0 : 1, Math.floor(A.points), A.chutes]);
      var debout = t - tombeA > 9 || danse && sec - A.tombe >= E.BAL.chute; D.musee(g, L, H, t, { danse: danse, lampe: Math.min(1, e * 1.6), joueurs: [{ j: moi, x: 0.5, niveau: danse ? Math.max(0.12, niv) : niv * 0.5, phase: phase, pris: !debout && (A.pris || sec - A.tombe < E.BAL.chute), age: t - tombeA, fige: !danse }], k: Math.min(L * 0.36, H * 0.215), bas: 0.8 });
      if (!danse && !A.pris) { g.strokeStyle = 'rgba(255,60,50,' + (0.45 + 0.35 * Math.sin(t * 9)).toFixed(2) + ')'; g.lineWidth = L * 0.03; g.strokeRect(0, 0, L, H); }
      D.texte(g, danse ? Q.lent(sec) < 0.8 ? 'Le disque ralentit…' : 'DANSE !' : A.pris ? 'Attrapé !' : 'STATUE !', L / 2, H * 0.17, Math.min(L * (danse ? 0.13 : 0.16), H * 0.1) * (1 + (e < 0.3 ? 0.5 * (0.3 - e) : 0)), danse ? '#ffe36b' : A.pris ? '#ff8a6b' : '#fff', danse ? '#5a1a6a' : '#8a1420', L * 0.92);
      // la jauge : en dansant, plus elle monte, plus on marque ; en statue, ne pas dépasser le trait
      x = L * 0.12; l = L * 0.76; y = H * 0.875; var h = H * 0.03, v = danse ? niv : borne(Capteurs.agite / E.BAL.seuil * 0.6, 0, 1); D.boite(g, x - h * 0.2, y - h * 0.2, l + h * 0.4, h * 1.4, h * 0.7, 'rgba(10,4,30,.8)'); if (v > 0.04) D.boite(g, x, y, l * v, h, h * 0.5, danse ? niv > 0.8 ? '#7fffc0' : '#ffc21f' : v > 0.6 ? '#ff3a2e' : '#7fd8ff'); if (!danse) { g.fillStyle = '#fff'; g.fillRect(x + l * 0.6 - 2, y - h * 0.4, 4, h * 1.8); }
      aide(g, danse ? niv > 0.75 ? 'À fond ! +8 par seconde' : 'Secoue plus fort pour marquer plus' : A.pris ? 'La musique va reprendre' : 'Ne bouge plus d’un poil', L, H, 0.95); O.pastille(g, O.points(Math.floor(A.points)), L, H); B.peindre(g, L / 2, H * 0.33, Math.min(L * 0.1, H * 0.07), t);
    }
    function terminer() { if (fini) return; fini = true; finir(S); envoyer({ n: Math.floor(A.points), b: A.statues, c: A.chutes, ms: Math.min(T * 1000, A.ms) }); }
    return { el: S.el, fin: function () { fini = true; S.fin(); } };
  };
  V.bal = function (s) {
    var P = s.defi.public, A = E.bal(P.graine, P.secondes, P.palier), Q = orchestre(A), B = O.bulles();
    return O.tele(s, { score: function (v) { return v[2]; } }, function (g, L, H, t, dt, sec, JJ, R) {
      if (sec >= P.secondes) sec = P.secondes; else Q.jouer(sec, true); var p = A[E.phaseBal(A, sec)], danse = p.quoi === 'danse', e = sec - p.t, n = JJ.length, deux = n > 6, k = Math.min(L * 0.84 / n * (deux ? 0.62 : 0.5), H * 0.2), lent = Q.lent(sec);
      D.musee(g, L, H, t, { danse: danse, lampe: Math.min(1, e * 1.6), noms: true, k: k, bas: deux ? 0.92 : 0.81, joueurs: JJ.map(function (j, i) {
        var o = R[j.id], v = o.v || [0, 0, 0, 0]; if (o.chutes === undefined) o.chutes = v[3]; if (v[3] > o.chutes) { o.chutes = v[3]; o.tombeA = t; B.dire(j.nom + ' s’est fait attraper !', '#ffb9a0', true); notes(SONS.rate); } o.niv = vers(o.niv || 0, v[0], dt, 10); o.phase = (o.phase || i) + dt * (5 + 7 * o.niv) * lent * (danse ? 1 : 0); var a = t - (o.tombeA || -9), pris = v[1] === 2 || danse && e < E.BAL.chute && a < 6; return { j: j, x: 0.5 + ((i + 0.5) / n - 0.5) * 0.86, bas: deux && i % 2 ? -0.13 : 0, niveau: danse ? Math.max(0.12, o.niv) : o.niv * 0.4, phase: o.phase, fige: !danse, pris: pris, age: a }; }).sort(function (a, b) { return a.bas - b.bas; }) });
      D.texte(g, danse ? lent < 0.8 ? 'Le disque ralentit…' : e < 1.6 ? 'DANSEZ !' : '' : 'STATUES !', L / 2, H * 0.3, H * (danse ? 0.1 : 0.13) * (1 + (e < 0.3 ? 0.6 * (0.3 - e) : 0)), danse ? '#ffe36b' : '#fff', danse ? '#5a1a6a' : '#8a1420', L * 0.7); B.peindre(g, L / 2, H * 0.47, H * 0.055, t);
    });
  };

  // ---------- La pièce montée ----------
  function tangue(penche, n, s) { return function (i) { return n ? penche * Math.sin(s * 2.05) * Math.pow(i / n, 1.6) : 0; }; }
  M.gateau = function (d, envoyer, s) {
    var T = d.public.secondes, C = E.patissier(d.public.graine, d.public.palier), h1 = depuis(d.ecoule), S = O.scene({ tel: true }, peindre), B = O.bulles(), fini = false, noter = O.garder(d, C, ['etages', 'points', 'piles', 'rates', 'poses', 'ms', 'penche']), alt = 0, poseA = -9, tombeA = -9, touche = 0, moi = O.moiDe(s); if (C.etages.length) C.etat = 'balance';
    S.doigt(function () { if (!fini && C.lacher(h1())) { touche++; notes([[880, 0, 0.04], [520, 0.05, 0.1]], 'triangle'); Effets.vibrer(20); } });
    function peindre(g, L, H, t, dt) {
      var sec = h1(), q, u, h, n, air, top; if (sec >= T) return terminer(); q = C.avancer(sec, dt); if (q && q !== 'suivant') {
        noter(); poseA = t; if (q === 'pile') { B.dire(C.suite >= 3 ? 'Pile ×' + C.suite + ' ! Il s’élargit' : 'Pile ! +10', '#7fffc0', true); notes([[784 + C.suite * 60, 0, 0.08], [1175 + C.suite * 60, 0.06, 0.2]]); Effets.vibrer([30, 30, 90]); } else if (q === 'pose') { B.dire('+5', '#ffe36b'); tombeA = t; notes([[330, 0, 0.09], [220, 0.05, 0.1]], 'triangle'); Effets.vibrer(45); } else { B.dire('Splatch !', '#ff8a6b', true); tombeA = t; notes(SONS.mal); Son.souffle(0.3, 500, 0.6); Effets.vibrer([140, 40, 160]); } }
      Direct.envoyer([C.etages.length, C.dessus().x, C.dessus().l, C.etat === 'balance' ? C.x : 9, C.points]); n = C.etages.length; u = Math.min(L * 0.3, H * 0.24); h = u * 0.29; alt = vers(alt, Math.max(0, n * h - H * 0.33) / H, dt, 5); D.monteCiel(g, L, H, alt); air = 2.7; if (C.etat === 'tombe') { var a = borne((sec - C.a) / E.GATEAU.chute, 0, 1); air = 2.7 * (1 - a * a); }
      top = H * 0.88 + alt * H; D.gateau(g, t, { x: L / 2, sol: top, u: u, h: h, haut: H, etages: C.etages, tangue: tangue(C.penche, n, sec), pend: C.etat === 'balance' || C.etat === 'tombe' ? { x: C.x, l: C.dessus().l } : null, air: air, fil: C.etat === 'balance' ? top - n * h - H * 0.55 : undefined, tombes: C.tombes, tombeA: t - tombeA, choc: t - poseA });
      if (n) D.texte(g, n + (n > 1 ? ' étages' : ' étage'), L * 0.5, H * 0.965, Math.min(L * 0.06, H * 0.045), '#f6efdc', NUIT); O.pastille(g, O.points(C.points), L, H); B.peindre(g, L / 2, H * 0.24, Math.min(L * 0.1, H * 0.07), t); reste(g, sec, T, L * 0.86, H * 0.17, L * 0.16);
      if (!touche && sec < 7 && !n) aide(g, 'Touche quand il est au-dessus du plateau', L, H, 0.17); else if (n === 1 && sec < 9) aide(g, 'Encore ! Vise le milieu', L, H, 0.17);
    }
    function terminer() { if (fini) return; fini = true; finir(S); envoyer({ n: C.points, e: C.etages.length, p: Math.min(C.piles, 80), r: C.rates, ms: Math.min(T * 1000, C.ms) }); }
    return { el: S.el, fin: function () { fini = true; S.fin(); } };
  };
  V.gateau = function (s) {
    var T = s.defi.public.secondes, h = 0, B = O.bulles(), chef = null;
    return O.tele(s, { score: function (v) { return v[4]; } }, function (g, L, H, t, dt, sec, JJ, R) {
      var N = JJ.length, u = Math.min(L / N * 0.285, H * 0.22), haut = 0, sol = H * (N > 6 ? 0.9 : 0.81); JJ.forEach(function (j) {
        var o = R[j.id], v = o.v; o.l = o.l || []; o.tombes = o.tombes || []; if (!v) return; var n = v[0], a = o.l.length; if (o.vu !== v) { o.vu = v;
          if (n > a) { while (o.l.length < n) o.l.push({ x: v[1], l: v[2], pile: v[4] - (o.p || 0) >= 10 * (n - a) }); if (a) { var w = o.l[a - 1], z = o.l[a]; if (!z.pile && w.l > z.l + 0.01) o.tombes = [{ x: w.x + (z.x > w.x ? 1 : -1) * w.l / 2 + (z.x - w.x), l: w.l - z.l, i: a, sens: z.x > w.x ? 1 : -1 }]; else o.tombes = []; } o.tombeA = o.poseA = t; }
          else if (n < a) { o.tombes = o.l.splice(n).map(function (e, i) { return { x: e.x, l: e.l, i: n + i, sens: i % 2 ? 1 : -1 }; }); o.tombeA = t; o.poseA = t; notes(SONS.rate); } o.p = v[4]; } haut = Math.max(haut, o.l.length); });
      var plat = N > 6 ? 0.55 : 0.34; h = vers(h || u * plat, Math.min(u * plat, (sol - H * 0.24) / (haut + 4)), dt, 3); D.salle(g, L, H); var roi = null; JJ.forEach(function (j) { if (R[j.id].l.length >= 4 && (!roi || R[j.id].l.length > R[roi.id].l.length)) roi = j; }); if (roi && roi !== chef) { if (chef && R[roi.id].l.length > R[chef.id].l.length) { B.dire(roi.nom + ' passe devant !', '#ffe36b'); chef = roi; } else if (!chef) chef = roi; }
      JJ.forEach(function (j, i) {
        var o = R[j.id], v = o.v || [0, 0, 1, 9, 0], n = o.l.length, X = L * (i + 0.5) / N, m = 0; o.l.forEach(function (e) { m += e.x; }); if (v[3] < 8) { o.px = o.px === undefined ? v[3] : vers(o.px, v[3], dt, 16); } else o.px = undefined;
        D.gateau(g, t, { x: X, sol: sol, u: u, h: h, etages: o.l, tangue: tangue(n ? Math.min(0.3, 0.006 * n + 0.55 * Math.abs(m / n) + 0.35 * Math.abs(o.l[n - 1].x)) : 0, n, sec), pend: o.px === undefined ? null : { x: o.px, l: v[2] || 1 }, air: 1.9, fil: Math.max(H * 0.08, sol - (n + 5.5) * h), tombes: o.tombes, tombeA: t - (o.tombeA || -9), choc: t - (o.poseA || -9) }); D.nomT(g, j.nom, X, sol + H * 0.035, Math.min(H * 0.032, L / N * 0.16)); if (n) D.chiffre(g, n, X, sol - n * h - Math.max(h * 3.9, u * 0.9), Math.min(H * 0.06, u * 0.7), '#fff');
      }); B.peindre(g, L / 2, H * 0.2, H * 0.065, t); reste(g, sec, T, L / 2, H * 0.3, H * 0.2);
    });
  };

  // ---------- Le vol de poules ----------
  // La basse-cour telle que le PC la tient : chaque pas arrive avec ce qu'il a changé, sept nombres par changement.
  function basseCour(d) {
    var p = d.public, n = Object.keys(p.rangs).length, A = { l: p.poules.map(function (o) { return o.slice(); }), n: n, ou: {}, sonne: {}, corps: {} };
    // Rend ce qui vient d'arriver, une chose par ligne : { quoi, rang, de, i, nb }.
    A.pas = function (id, v) {
      var vu = [], i, a, b; A.ou[id] = v; for (i = 3; i + 6 < v.length; i += 7) { a = v.slice(i, i + 7); if (a[0] >= 100) { A.sonne[a[0] - 100] = a[5] + E.COURSE.sonne; vu.push({ quoi: 'choc', rang: a[0] - 100, de: a[1], nb: a[6], x: a[3], y: a[4] }); continue; } b = A.l[a[0]]; if (!b) continue; if (a[1] === 1) vu.push({ quoi: b[0] === 2 ? 'vol' : 'prise', rang: a[2], de: b[0] === 2 ? b[1] : -1, i: a[0] }); else if (a[1] === 2) vu.push({ quoi: 'rentre', rang: a[2], i: a[0] }); else if (a[0] === 0 && b[0] === 3) vu.push({ quoi: 'or' }); A.l[a[0]] = a.slice(1); } return vu;
    };
    A.maj = function (q) { q.poules.forEach(function (o, i) { A.l[i] = o.slice(); }); };
    A.libres = function (s) { var l = []; A.l.forEach(function (o, i) { if (o[0]) return; var q = E.promener(p.graine, i, o, s, p.palier); l.push({ i: i, x: q[0], y: q[1], sens: q[2], vite: q[3], or: i === 0 }); }); return l; };
    A.nids = function (JJ, moi) { return JJ.map(function (j) { var r = p.rangs[j.id], q = E.nid(r, n); return { x: q.x, y: q.y, j: j, n: A.l.filter(function (o) { return o[0] === 2 && o[1] === r; }).length, score: E.rentrees(A.l, r), or: A.l[0][0] === 2 && A.l[0][1] === r, moi: j.id === moi }; }); };
    A.corpsDe = function (j, s, dt) { // entre deux messages, le coureur continue sur sa lancée
      var r = p.rangs[j.id], o = A.corps[j.id] = A.corps[j.id] || {}, v = A.ou[j.id], q = E.nid(r, n), t = maintenant(), z; if (!v) v = [q.x, q.y, 1]; if (o.x === undefined) { o.x = v[0]; o.y = v[1]; o.dx = o.dy = 0; } if (o.v !== v) { if (o.v && t > o.t) { z = Math.max(0.08, t - o.t); o.dx = borne((v[0] - o.v[0]) / z, -24, 24); o.dy = borne((v[1] - o.v[1]) / z, -24, 24); } o.v = v; o.t = t; }
      z = Math.min(0.16, t - (o.t || t)); o.x = vers(o.x, v[0] + o.dx * z, dt, 14); o.y = vers(o.y, v[1] + o.dy * z, dt, 14); return A.vue(j, o.x, o.y, Math.hypot(o.dx, o.dy), s); };
    A.vue = function (j, x, y, vite, s) { var r = p.rangs[j.id]; return { j: j, x: x, y: y, vite: vite, poules: E.portees(A.l, r), or: A.l[0][0] === 1 && A.l[0][1] === r, sonne: s < (A.sonne[r] || 0) }; };
    return A;
  }
  function caquet(aigu) { notes([[aigu ? 760 : 520, 0, 0.04], [aigu ? 1180 : 700, 0.04, 0.05], [aigu ? 900 : 560, 0.1, 0.07]], 'sawtooth'); }
  function petitPlan(g, x, y, l, A, corps, poules, nids) { var u = l / 96, h = 54 * u; D.boite(g, x - 3 * u, y - 3 * u, l + 6 * u, h + 6 * u, 5 * u, '#0a1a16'); D.boite(g, x, y, l, h, 4 * u, '#6b9a45'); D.ovale(g, x + l / 2, y + h / 2, l * 0.42, h * 0.4, '#d9b777'); nids.forEach(function (q) { D.rond(g, x + q.x * u, y + q.y * u, (q.moi ? 8 : 6.5) * u, q.moi ? '#fff' : NUIT); D.rond(g, x + q.x * u, y + q.y * u, 5.5 * u, q.j.couleur); }); poules.forEach(function (p) { D.rond(g, x + p.x * u, y + p.y * u, (p.or ? 4 : 2) * u, p.or ? '#ffd23f' : '#fff'); }); corps.forEach(function (o) { D.rond(g, x + o.x * u, y + o.y * u, (o.moi ? 4.6 : 3.4) * u, o.moi ? '#fff' : NUIT); D.rond(g, x + o.x * u, y + o.y * u, (o.moi ? 3.4 : 2.5) * u, o.j.couleur); }); }
  M.poules = function (d, envoyer, s) {
    var A = basseCour(d), T = d.public.secondes, id = s.moi.id, rang = d.public.rangs[id], z = E.nid(rang, A.n), W = { x: z.x, y: z.y, sens: 1 }, moi = O.moiDe(s), h1 = depuis(d.ecoule), S = O.scene({ tel: true }, peindre), B = O.bulles(), fini = false, baton = null, manche = [0, 0], cam = { x: W.x, y: W.y }, autres = s.joueurs.filter(function (j) { return j.id !== id && d.public.rangs[j.id] !== undefined; }), tous = autres.concat([moi]), zone = { x: 0, y: 0, r: 1 }, dirige = false, eclats = [], volA = -9;
    Direct.partage = true; S.doigt(function (p) { baton = { x: p[0], y: p[1], dx: 0, dy: 0 }; if (Math.hypot(p[0] - zone.x, p[1] - zone.y) < zone.r * 1.25) { baton.x = zone.x; baton.y = zone.y; } tirerBaton(p); }, tirerBaton, function () { baton = null; });
    function tirerBaton(p) { if (!baton) return; var r = zone.r, a = p[0] - baton.x, b = p[1] - baton.y, m = Math.hypot(a, b); if (m > r) { baton.x += a * (1 - r / m); baton.y += b * (1 - r / m); a *= r / m; b *= r / m; baton.x = borne(baton.x, r * 1.3, S.L - r * 1.3); baton.y = borne(baton.y, zone.y - r * 0.5, S.H - r * 1.3); } baton.dx = a / r; baton.dy = b / r; }
    function direct(q, v) {
      var vu = A.pas(q, v), n = 0, or = false; vu.forEach(function (e) { if (e.quoi === 'rentre' && e.rang === rang) { n += e.i ? 1 : E.COURSE.valeur; or = or || e.i === 0; } });
      if (n) { B.dire((or ? 'La poule d’or ! +' : '+') + n, '#ffe36b', true); notes(or ? SONS.bravo : n > 2 ? SONS.mieux : SONS.bien); Effets.vibrer(50); }
      vu.forEach(function (e) {
        if (e.quoi === 'choc') { eclats.push({ x: e.x, y: e.y, a: maintenant() }); if (eclats.length > 4) eclats.shift(); if (e.rang === rang) { B.dire('Percuté ! Tout s’envole', '#ff8a6b', true); notes(SONS.mal); Effets.vibrer([120, 40, 160]); } else if (e.de === rang) { B.dire('Boum ! Ramasse vite', '#7fffc0', true); notes(SONS.mieux); Effets.vibrer(90); } }
        else if (e.quoi === 'or') { B.dire('La poule d’or !', '#ffd23f', true); notes(SONS.bravo, 'triangle'); Effets.vibrer([60, 40, 60]); }
        else if (e.quoi === 'vol' && e.de === rang) { if (maintenant() - volA > 4) B.dire('On vole tes poules !', '#ff8a6b'); volA = maintenant(); notes([[880, 0, 0.08], [660, 0.1, 0.12]], 'square'); Effets.vibrer([40, 40, 40]); }
        else if (e.rang === rang && e.quoi !== 'rentre') { caquet(e.i === 0); Effets.vibrer(30); }
      });
    }
    function peindre(g, L, H, t, dt) {
      var sec = h1(), P = E.portees(A.l, rang), dx = 0, dy = 0, ko = sec < (A.sonne[rang] || 0); if (sec >= T) return terminer(); if (baton && Math.hypot(baton.dx, baton.dy) > 0.18) { dx = baton.dx; dy = baton.dy; dirige = true; } if (ko) { dx = dy = 0; } E.courir(W, dx, dy, dt, P); Direct.envoyer([W.x, W.y, W.sens]);
      cam.x = vers(cam.x, W.x + (W.vx || 0) * 0.28, dt, 4); cam.y = vers(cam.y, W.y + (W.vy || 0) * 0.28, dt, 4); var bas = Math.min(H * 0.36, L * 0.46), haut = H - bas, poules = A.libres(sec), nids = A.nids(tous, id), corps = autres.filter(function (j) { return A.ou[j.id]; }).map(function (j) { return A.corpsDe(j, sec, dt); }), m = A.vue(moi, W.x, W.y, Math.hypot(W.vx, W.vy), sec); m.moi = true; corps.push(m);
      g.save(); g.beginPath(); g.rect(0, 0, L, haut); g.clip(); var F = D.ferme(g, L, haut, t, { joueurs: corps, nids: nids, poules: poules, camera: { x: cam.x, y: cam.y, l: 50 } }); plumes(g, F, t); fleche(g, L, haut, z.x, z.y, moi.couleur, P > 0 || t - volA < 2, t); poules.forEach(function (p) { if (p.or) fleche(g, L, haut, p.x, p.y, '#ffd23f', true, t); }); g.restore();
      g.fillStyle = NUIT; g.fillRect(0, haut, L, bas); zone.r = Math.min(L * 0.15, bas * 0.36); zone.x = L * 0.23; zone.y = haut + bas * 0.5; manche[0] = vers(manche[0], baton ? baton.dx : 0, dt, 30); manche[1] = vers(manche[1], baton ? baton.dy : 0, dt, 30); D.manche(g, baton ? baton.x : zone.x, baton ? baton.y : zone.y, zone.r, manche[0], manche[1], moi.couleur, !!baton);
      if (!baton || baton.x + zone.r * 1.3 < L * 0.52) { var lp = Math.min(L * 0.42, bas * 0.95), px = L * 0.75 - lp / 2, py = haut + bas * 0.13; petitPlan(g, px, py, lp, A, corps, poules, nids); for (var i = 0; i < 3; i++) { g.globalAlpha = i < P ? 1 : 0.22; D.poule(g, L * 0.75 + (i - 1) * lp * 0.3, py + lp * 0.5625 + bas * 0.25, bas * 0.105, 1, t + i, { vite: i < P ? 6 : 0, or: i === 0 && m.or }); g.globalAlpha = 1; } }
      function plumes(g, F, t) { eclats.forEach(function (o) { var q = (t - o.a) / 0.8; if (q > 1) return; g.globalAlpha = 1 - q; for (var i = 0; i < 10; i++) { var a = i * 0.63 + 0.2; D.ovale(g, (o.x + Math.cos(a) * (2 + q * 8) - F.x0) * F.u, (o.y - 2 + Math.sin(a) * (2 + q * 6) + q * q * 4 - F.y0) * F.u, 0.9 * F.u, 0.35 * F.u, '#fff', a + q * 4); } D.etoile(g, (o.x - F.x0) * F.u, (o.y - 2 - F.y0) * F.u, 5 * F.u * (1 - q), '#ffe36b', q); g.globalAlpha = 1; }); }
      function fleche(g, L, haut, X, Y, c, vif, t) { var x = (X - F.x0) * F.u, y = (Y - F.y0) * F.u; if (x > -L * 0.02 && x < L * 1.02 && y > 0 && y < haut) return; var cx = borne(x, L * 0.09, L * 0.91), cy = borne(y, L * 0.09 + haut * 0.14, haut - L * 0.09), q = Math.atan2(y - cy, x - cx), k = L * 0.05 * (vif ? 1.15 + 0.15 * Math.sin(t * 8) : 1); g.save(); g.translate(cx, cy); g.rotate(q); g.fillStyle = c; g.strokeStyle = '#fff'; g.lineWidth = L * 0.01; g.beginPath(); g.moveTo(k, 0); g.lineTo(-k * 0.6, k * 0.75); g.lineTo(-k * 0.6, -k * 0.75); g.closePath(); g.stroke(); g.fill(); g.restore(); }
      O.pastille(g, O.points(E.rentrees(A.l, rang)), L, H); B.peindre(g, L / 2, haut * 0.36, Math.min(L * 0.085, haut * 0.1), t); reste(g, sec, T, L * 0.88, haut * 0.13, L * 0.15);
      if (sec < 6 && !dirige) D.texte(g, 'Cours avec le joystick', L / 2, haut * 0.9, L * 0.062, '#f6efdc', NUIT, L * 0.92); else if (P >= 3 || P && T - sec < 8) D.texte(g, P >= 3 ? 'Plein ! Rentre à ton enclos' : 'Vite, rentre-les !', L / 2, haut * 0.93, L * 0.062, '#ffe36b', NUIT, L * 0.92);
    }
    function terminer() { if (fini) return; fini = true; Direct.partage = false; finir(S); envoyer({ fini: true }); }
    return { el: S.el, direct: direct, maj: function (d2) { A.maj(d2.public); }, fin: function () { fini = true; Direct.partage = false; S.fin(); } };
  };
  V.poules = function (s) {
    var d = s.defi, A = basseCour(d), T = d.public.secondes, B = O.bulles(), par = {}; s.joueurs.forEach(function (j) { if (d.public.rangs[j.id] !== undefined) par[d.public.rangs[j.id]] = j; });
    var X = O.tele(s, { maj: function (x) { if (x.defi && x.defi.fam === 'poules') A.maj(x.defi.public); } }, function (g, L, H, t, dt, sec, JJ) {
      sec = Math.min(sec, T); var nids = A.nids(JJ); nids.forEach(function (q) { X.score(q.j.id, q.score); }); D.ferme(g, L, H, t, { noms: true, joueurs: JJ.map(function (j) { return A.corpsDe(j, sec, dt); }), nids: nids, poules: A.libres(sec) }); B.peindre(g, L / 2, H * 0.44, H * 0.06, t); reste(g, sec, T, L / 2, H * 0.45, H * 0.28);
    }), avant = X.direct;
    X.direct = function (id, v) { avant(id, v); A.pas(id, v).forEach(function (e) { var j = par[e.rang] || {}, k = par[e.de] || {}; if (e.quoi === 'choc') { if (A.n < 5) B.dire(k.nom + ' percute ' + j.nom + ' !', '#ffb9a0'); notes([[180, 0, 0.12], [120, 0.06, 0.2]], 'square'); } else if (e.quoi === 'or') { B.dire('La poule d’or est sortie !', '#ffd23f', true); notes(SONS.bravo, 'triangle'); } else if (e.quoi === 'rentre' && e.i === 0) { B.dire(j.nom + ' tient la poule d’or !', '#ffd23f', true); notes(SONS.mieux); } else if (e.quoi === 'prise') caquet(false); }); };
    return X;
  };

  // ---------- Midi pile ----------
  var ETATS = ['garde', 'tire', 'faux', 'dort'];
  function centiemes(ms) { return (ms / 1000).toFixed(2).replace('.', ',') + ' s'; }
  // Le téléphone est-il levé ? Son bord du haut pointe vers le sol (baissé) ou vers l'horizon (levé). Entre les deux, on garde le dernier état : une main qui tremble ne tire pas.
  function etui() { var haut = true; return function () { var x = Math.sin(Capteurs.beta * PI / 180); if (x < -0.42) haut = false; else if (x > -0.14) haut = true; return haut; }; }
  M.degaine = function (d, envoyer, s) {
    var A = E.tireur(d.public.graine, d.public.palier), h1 = depuis(d.ecoule), sec0 = h1(), moi = O.moiDe(s), S = O.scene({ tel: true }, peindre), B = O.bulles(), leve = etui(), fini = false, noter = O.garder(d, A, ['points', 'touches', 'fautes', 'total', 'mieux', 'ms']), a = -9, mot = '', motA = -9;
    A.k = E.duelA(A.L, sec0); if (sec0 > 2) A.etat = 'dort'; S.doigt(function () { if (!fini) B.dire('Relève le téléphone, sans toucher', '#bfe6ff'); });
    function peindre(g, L, H, t) {
      var sec = h1(), haut = leve(), q = A.avancer(sec, haut), D1 = A.L[A.k], x, dit, k; if (A.fini || sec >= d.public.secondes) return terminer(); noter(); x = E.motA(D1, sec); if (x !== mot) { mot = x; motA = t; if (x) notes([[523, 0, 0.09]], 'square'); }
      if (q === 'tire') { a = t; notes([[1400, 0, 0.05], [700, 0.04, 0.12], [1047, 0.14, 0.2]], 'triangle'); Son.souffle(0.25, 3500, 0.4); Effets.vibrer([50, 30, 120]); } else if (q === 'faux') { a = t; B.dire('Raté ! −10', '#ff8a6b', true); notes(SONS.mal); Effets.vibrer([140, 40, 160]); } else if (q === 'dort') { a = t; B.dire(A.pret ? 'Trop tard !' : 'Baisse-le d’abord !', '#ffb9a0'); } else if (q === 'duel') { a = -9; notes([[392, 0, 0.1], [392, 0.16, 0.1]], 'triangle'); }
      Direct.envoyer([ETATS.indexOf(A.etat), A.k, A.etat === 'tire' ? A.temps / 10 : 0, A.points]);
      D.gare(g, L, H, t, { mot: mot, age: t - motA, dit: sec - D1.t < 1.3 ? D1.final ? 'Dernier duel : double !' : 'Duel ' + (A.k + 1) + ' sur ' + A.L.length : '', haut: 0.13, joueurs: [{ j: moi, x: 0.5, etat: A.etat, age: t - a, dit: A.etat === 'tire' ? centiemes(A.temps) + '  +' + A.gain : '', large: L * 0.7 }], k: Math.min(L * 0.4, H * 0.19), bas: 0.88 });
      if (A.etat === 'garde') { // l'étui : vert quand on est prêt
        k = Math.min(L * 0.055, H * 0.045); dit = !A.pret ? 'Pointe le téléphone vers le sol' : haut ? 'Pointe le téléphone vers le sol' : 'Prêt : relève-le sur FEU'; D.boite(g, L * 0.05, H * 0.925, L * 0.9, H * 0.062, H * 0.03, A.pret && !haut ? '#1f7a4c' : '#c23a2a'); D.texte(g, dit, L / 2, H * 0.957, k, '#fff', null, L * 0.84); }
      O.pastille(g, O.points(A.points), L, H); B.peindre(g, L / 2, H * 0.44, Math.min(L * 0.1, H * 0.07), t);
    }
    function terminer() { if (fini) return; fini = true; finir(S); envoyer({ n: A.points, b: A.touches, f: A.fautes, m: A.mieux, ms: A.total }); }
    return { el: S.el, fin: function () { fini = true; S.fin(); } };
  };
  V.degaine = function (s) {
    var P = s.defi.public, l = E.duels(P.graine, P.palier), mot = '', motA = -9, k0 = -1, B = O.bulles();
    return O.tele(s, { score: function (v) { return v[3]; } }, function (g, L, H, t, dt, sec, JJ, R) {
      var i = E.duelA(l, sec), Q = l[i], x = sec < P.secondes ? E.motA(Q, sec) : '', n = JJ.length, deux = n > 6, meilleur = null; if (x !== mot) { mot = x; motA = t; if (x) notes([[523, 0, 0.09]], 'square'); } if (i !== k0) { if (k0 >= 0) notes([[392, 0, 0.1], [392, 0.16, 0.1]], 'triangle'); k0 = i; }
      var l1 = JJ.map(function (j, q) { var o = R[j.id], v = o.v || [0, 0, 0, 0], e = v[1] === i ? ETATS[v[0]] || 'garde' : 'garde'; if (e !== o.e) { o.e = e; o.a = t; if (e === 'tire') Son.souffle(0.2, 3500, 0.3); if (e === 'faux') { notes(SONS.rate); B.dire(j.nom + ' a tiré trop tôt !', '#ffb9a0'); } } if (e === 'tire' && (meilleur === null || v[2] < meilleur)) meilleur = v[2]; return { j: j, x: 0.5 + ((q + 0.5) / n - 0.5) * 0.94, bas: deux ? q % 2 ? 0.79 : 0.92 : 0.81, etat: e, age: t - (o.a || 0), temps: v[2], dit: e === 'tire' ? centiemes(v[2] * 10) : e === 'faux' ? '−10' : '' }; }); l1.forEach(function (o) { if (o.etat === 'tire' && o.temps === meilleur && sec > Q.feu + 0.9) o.dit = '★ ' + o.dit; });
      D.gare(g, L, H, t, { mot: mot, age: t - motA, dit: sec - Q.t < 1.4 ? Q.final ? 'Dernier duel : tout compte double !' : 'Duel ' + (i + 1) + ' sur ' + l.length : '', haut: 0.14, noms: true, k: Math.min(L * 0.94 / n * (deux ? 0.6 : 0.42), H * 0.2), joueurs: l1.sort(function (a, b) { return a.bas - b.bas; }) }); B.peindre(g, L / 2, H * 0.45, H * 0.055, t);
    });
  };

  // ---------- les démonstrations ----------
  function mini(g, r) { return function () { D.jeton(g, 0, 0, r, O.MOI); }; }
  DEMOS.photo = function () {
    var T = { N: 7, eleves: [[{ a: 0, b: 1.4, quoi: 'langue' }], [], [{ a: 0.6, b: 2.3, quoi: 'cote' }], [], [{ a: 0, b: 2, quoi: 'baille' }], [], [{ a: 0, b: 1.8, quoi: 'ferme' }]], pions: [], betes: [0, 1, 2, 3, 4, 7, 5], places: E.classe(5, 40, 0).places }, im = null;
    return function (g, L, H, t) { var q = t % 5, pris = q > 2.8; im = im || tirer(T, 3); D.ecole(g, L, H, t, { T: T, s: q }); if (pris && q < 3.1) { g.fillStyle = 'rgba(255,255,255,' + ((3.1 - q) / 0.3).toFixed(2) + ')'; g.fillRect(0, 0, L, H); } if (pris) D.polaroid(g, Math.max(H * 0.36, L * 0.14), H * 0.4, H * 0.5, -0.07, im, 7, 7); O.telephone(g, L * 0.88, H * 0.44, H * 0.44, 0, q > 2.7 && q < 3.2 ? { doigt: [0, 0.1], onde: (q - 2.7) * 2 } : { dessin: function () { D.emoji(g, '📷', 0, 0, H * 0.17); } }); O.legende(g, q < 1.5 ? 'Ils ne tiennent pas en place…' : q < 2.7 ? 'Attends… attends…' : 'Tous te regardent : touche !', L, H); };
  };
  DEMOS.bal = function () {
    var phase = 0; return function (g, L, H, t, dt) { var q = t % 6, danse = q < 3.2; if (danse) phase += dt * 11; D.musee(g, L, H, t, { danse: danse, lampe: Math.min(1, (q - 3.2) * 2), k: H * 0.27, bas: 0.8, joueurs: [{ j: O.LUI, x: 0.36, niveau: danse ? 0.8 : 0, phase: phase + 1, fige: !danse, pris: q > 4.4, age: q - 4.4 }, { j: O.MOI, x: 0.56, niveau: danse ? 1 : 0, phase: phase, fige: !danse }] }); O.telephone(g, L * 0.86 + (danse ? Math.sin(t * 16) * H * 0.04 : 0), H * 0.42 + (danse ? Math.cos(t * 13) * H * 0.04 : 0), H * 0.42, danse ? Math.sin(t * 16) * 14 : 0, { dessin: mini(g, H * 0.07) }); O.legende(g, danse ? 'La musique joue : danse !' : q < 4.4 ? 'Elle s’arrête : statue !' : 'Qui bouge se fait attraper', L, H); };
  };
  DEMOS.gateau = function () {
    var base = [{ x: 0, l: 1 }, { x: 0.05, l: 0.92 }, { x: 0.05, l: 0.92, pile: true }];
    return function (g, L, H, t) { var q = t % 4.6, x = 1.18 * Math.cos(q * 2.1), l = base.slice(), tombe = 0; if (q > 0.9 && q < 1.2) { tombe = (q - 0.9) / 0.3; x = 0.3; } if (q < 0.9) x = 1.18 - (q / 0.9) * 0.88; var pose = q >= 1.2; if (pose) l.push({ x: 0.17, l: 0.68 }); if (q > 3.4) l.push({ x: 0.17, l: 0.68, pile: true }); var u = H * 0.42; D.salle(g, L, H); D.gateau(g, t, { x: L * 0.44, sol: H * 0.78, u: u, h: H * 0.085, etages: l, tangue: function () { return 0; }, pend: !pose ? { x: x, l: 0.92 } : q > 1.9 && q < 3.4 ? { x: q < 3.1 ? -1.1 + (q - 1.9) * 1.06 : 0.17, l: 0.68 } : null, air: !pose ? 1.8 * (1 - tombe) : q > 3.1 ? 1.8 * (1 - (q - 3.1) / 0.3) : 1.8, fil: tombe || q > 3.1 ? undefined : -H * 0.1, tombes: pose ? [{ x: 0.66, l: 0.24, i: 3, sens: 1 }] : [], tombeA: q - 1.2, choc: pose ? q > 3.4 ? q - 3.4 : q - 1.2 : 9 }); O.telephone(g, L * 0.87, H * 0.42, H * 0.44, 0, q > 0.8 && q < 1.2 || q > 3 && q < 3.4 ? { doigt: [0, 0.1], onde: 0.6 } : { dessin: mini(g, H * 0.07) }); O.legende(g, q < 1.2 ? 'Touche pour lâcher l’étage' : q < 3 ? 'Ce qui dépasse tombe' : 'Pile au milieu : 10 points', L, H); };
  };
  DEMOS.poules = function () {
    return function (g, L, H, t) { // attraper, rentrer, puis percuter un voleur
      var q = t % 7, a = borne(q / 1.5, 0, 1), b = borne((q - 1.6) / 1.6, 0, 1), c = borne((q - 4) / 1.2, 0, 1), pris = q > 1.5 && q < 3.3, x = q < 1.6 ? 40 + a * 22 : q < 4 ? 62 - b * 38 : 24 + c * 30, choc = q > 5.2, vol = { x: 78 - c * 21 + (choc ? 3 : 0), y: 27 }; D.ferme(g, L, H, t, { camera: { x: 50, y: 24, l: Math.max(74, 42 * L / H) }, nids: [{ x: 22, y: 27, j: O.MOI, n: q > 3.3 ? 4 : 2, score: q > 3.3 ? 4 : 2, moi: true }], poules: (pris || q > 3.3 ? [] : [{ i: 1, x: 63, y: 27, sens: 1, vite: 0 }, { i: 2, x: 66, y: 29, sens: -1, vite: 0 }]).concat(choc ? [{ i: 4, x: 56, y: 22, sens: -1, vite: 8 }, { i: 5, x: 63, y: 33, sens: 1, vite: 8 }] : []), joueurs: [{ j: O.MOI, x: x, y: 27, vite: q < 5.2 ? 14 : 0, poules: pris ? 2 : 0, moi: true }].concat(q > 4 ? [{ j: O.LUI, x: vol.x, y: vol.y, vite: choc ? 0 : 14, poules: choc ? 0 : 2, sonne: choc }] : []) });
      O.telephone(g, L * 0.88, H * 0.44, H * 0.44, 0, { dessin: function () { D.manche(g, 0, 0, H * 0.085, q < 1.6 || q > 4 && !choc ? 0.8 : q < 3.3 ? -0.8 : 0, 0, O.MOI.couleur, true); } }); O.legende(g, q < 1.6 ? 'Touche une poule pour l’attraper' : q < 4 ? 'Ramène-la dans ton enclos' : 'Fonce dans un voleur : il lâche tout !', L, H); };
  };
  DEMOS.degaine = function () {
    return function (g, L, H, t) { var q = t % 6.4, m = q > 1.2 && q < 2.1 ? 'FEUTRE' : q > 3.4 && q < 5.4 ? 'FEU' : '', leve = q > 3.8 && q < 6, p = leve ? borne((q - 3.8) / 0.12, 0, 1) : 0, x = L * 0.85, y = H * 0.44, k = H * 0.42; D.gare(g, L, H, t, { mot: m, age: m === 'FEU' ? q - 3.4 : q - 1.2, haut: 0.06, k: H * 0.24, joueurs: [{ j: O.LUI, x: 0.33, bas: 0.84, etat: q > 1.7 && q < 6 ? 'faux' : 'garde', age: q - 1.7, dit: q > 1.7 && q < 3 ? '−10' : '' }, { j: O.MOI, x: 0.55, bas: 0.84, etat: leve ? 'tire' : 'garde', age: q - 3.8, dit: leve ? '0,40 s' : '' }] });
      g.save(); g.translate(x, y); g.rotate(PI * 0.5 + (1 - p) * PI * 0.36); D.boite(g, -k * 0.09, -k * 0.5, k * 0.18, k, k * 0.07, '#f6efdc'); D.boite(g, -k * 0.09, -k * 0.42, k * 0.05, k * 0.84, k * 0.02, '#24504a'); D.ovale(g, k * 0.02, k * 0.32, k * 0.16, k * 0.2, '#e9b98a'); g.restore(); O.legende(g, q < 1.2 ? 'Téléphone pointé vers le sol' : q < 3.3 ? '« FEUTRE » ? Ne bouge pas !' : q < 3.8 ? '« FEU » !' : 'Relève-le à l’horizontale', L, H); };
  };

  Object.keys(M).forEach(function (k) { J.manettes[k] = M[k]; Manettes[k] = M[k]; });
})();
