// Les cinq épreuves de la nuit, côté écrans : la manette de chacune, sa scène sur la télé et la petite démonstration de l'écran des explications.
// Règles et hasard : epreuves.js. Dessins : epreuves-dessin.js. Équilibre et joueurs IA : lib/epreuves.js.
var EpreuvesJeu = (function () {
  var E = Epreuves, D = EpreuvesDessin, TAU = Math.PI * 2, borne = E.borne;
  // Les horloges s'arrêtent avec la pause.
  var performance = Pause.performance, setTimeout = Pause.setTimeout, clearTimeout = Pause.clearTimeout, requestAnimationFrame = Pause.requestAnimationFrame;
  function maintenant() { return performance.now() / 1000; }
  function depuis(ms) { var t = performance.now() - (ms || 0); return function () { return (performance.now() - t) / 1000; }; }
  function parmi(s) { return s.joueurs.filter(function (j) { return s.defi.participants.indexOf(j.id) >= 0; }); }
  function vers(a, b, dt, k) { return a + (b - a) * (1 - Math.exp(-dt * k)); }
  function moiDe(s) { return s.joueurs.filter(function (j) { return j.id === s.moi.id; })[0] || s.moi; }
  function notes(l, forme) { Son.jouer(l, forme); }
  var SONS = { bien: [[659, 0, 0.12], [988, 0.08, 0.22]], mieux: [[659, 0, 0.12], [784, 0.08, 0.12], [1175, 0.16, 0.32]], bravo: [[523, 0, 0.14], [659, 0.1, 0.14], [784, 0.2, 0.14], [1047, 0.3, 0.5]], mal: [[196, 0, 0.18], [131, 0.12, 0.4]], tic: [[420, 0, 0.05]], rate: [[330, 0, 0.12], [247, 0.1, 0.24]] };

  // Un canevas qui remplit sa boîte et se redessine à chaque image tant qu'il est dans la page. o.tel : sur téléphone, il prend toute la hauteur libre.
  function scene(o, peindre) {
    var c = h('canvas'), el = h('div.ep-scene' + (o.tel ? '.ep-tel' : ''), {}, c), g = c.getContext('2d'), pose = false, fini = false, avant = 0, mesure = 0, S = { el: el, toile: c, L: 0, H: 0 };
    function tailler() {
      if (o.tel) { var r = el.getBoundingClientRect(), bas = document.body.classList.contains('reagit') ? 78 : 14, x = Math.max(300, Math.round(window.innerHeight - Math.max(0, r.top + window.scrollY) - bas)); if (Math.abs(x - (S.haut || 0)) > 2) { S.haut = x; el.style.height = x + 'px'; } }
      var k = Math.min(window.devicePixelRatio || 1, o.tel ? 2 : 1.5), L = el.clientWidth * k, H = el.clientHeight * k, trop = Math.sqrt(L * H / (o.tel ? 1.1e6 : 2.1e6)); if (trop > 1) { L /= trop; H /= trop; } L = Math.round(L); H = Math.round(H);
      if (L && H && (c.width !== L || c.height !== H)) { c.width = L; c.height = H; } S.L = L; S.H = H;
    }
    function pas() {
      if (fini) return; if (document.documentElement.contains(el)) pose = true; else if (pose) return;
      var t = maintenant(), dt = avant ? Math.min(0.1, t - avant) : 0; avant = t; if (pose) { if (t - mesure > 0.4 || !S.L) { mesure = t; tailler(); } if (S.L && S.H) peindre(g, S.L, S.H, t, dt); } requestAnimationFrame(pas);
    }
    // Un doigt : ses coordonnées dans le dessin, en pixels.
    S.ou = function (e) { var r = c.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * S.L, (e.clientY - r.top) / r.height * S.H]; };
    S.doigt = function (pose, bouge, leve) {
      var id = null; el.addEventListener('pointerdown', function (e) { if (e.target.closest('button')) return; e.preventDefault(); if (id !== null) return; id = e.pointerId; try { el.setPointerCapture(id); } catch (x) { /* vieux navigateur */ } pose(S.ou(e), e); });
      el.addEventListener('pointermove', function (e) { if (e.pointerId === id && bouge) bouge(S.ou(e), e); });
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) { el.addEventListener(n, function (e) { if (e.pointerId !== id) return; id = null; if (leve) leve(); }); });
      ['touchstart', 'touchmove'].forEach(function (n) { el.addEventListener(n, function (e) { if (!e.target.closest('button')) e.preventDefault(); }, { passive: false }); }); // ni défilement, ni loupe
      el.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    };
    S.fin = function () { fini = true; }; requestAnimationFrame(pas); return S;
  }
  // Les annonces qui montent et s'effacent : « +10 », « Trop tard ! ».
  function bulles() {
    var l = []; return { dire: function (x, c, gros) { l.push({ x: x, c: c || '#ffe36b', k: gros ? 1.35 : 1, a: maintenant() }); if (l.length > 3) l.shift(); }, peindre: function (g, x, y, taille, t) { l = l.filter(function (b) { return t - b.a < 1.5; }); l.forEach(function (b, i) { var q = t - b.a, k = Math.min(1, q * 8); g.globalAlpha = Math.min(1, (1.5 - q) * 3); var T = taille * b.k * (0.6 + 0.4 * k); g.font = '800 ' + T + 'px Bricolage, system-ui, sans-serif'; var large = g.measureText(b.x).width; if (large > x * 1.86) T *= x * 1.86 / large; D.texte(g, b.x, x, y - q * taille * 0.8 - (l.length - 1 - i) * taille * 1.15, T, b.c, '#10231f'); g.globalAlpha = 1; }); } };
  }
  function pastille(g, x, L, H, y) { var T = Math.min(L * 0.1, H * 0.07); g.font = '800 ' + T + 'px Bricolage, system-ui, sans-serif'; var l = g.measureText(x).width + T; D.boite(g, L / 2 - l / 2, y || T * 0.35, l, T * 1.4, T * 0.7, 'rgba(16,35,31,.78)'); D.texte(g, x, L / 2, (y || T * 0.35) + T * 0.74, T, '#ffe36b'); }
  function bouton(texte, faire, classe) { var b = h('button.ep-bouton' + (classe || ''), { type: 'button' }, texte); b.addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); faire(); }); b.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!e.repeat) faire(); } }); return b; }
  // Un téléphone qui recharge la page en pleine épreuve retrouve ce qu'il avait déjà gagné. cles : ce qu'on garde de l'objet o.
  function garder(d, o, cles) {
    var nom = 'laip-epreuve', id = d.public.graine; try { var x = JSON.parse(sessionStorage.getItem(nom) || 'null'); if (x && x.id === id) cles.forEach(function (k) { if (typeof x.o[k] === 'number' || Array.isArray(x.o[k])) o[k] = x.o[k]; }); } catch (e) { /* navigation privée */ }
    var vu = ''; return function () { var y = {}; cles.forEach(function (k) { y[k] = o[k]; }); var t = JSON.stringify({ id: id, o: y }); if (t === vu) return; vu = t; try { sessionStorage.setItem(nom, t); } catch (e) { /* navigation privée */ } };
  }
  function points(n) { return n + ' point' + (n > 1 ? 's' : ''); }
  // La pesanteur vue par le téléphone, tirée de ses deux angles : elle reste juste qu'il soit à plat, droit ou couché sur le côté.
  function pente() { var r = Math.PI / 180, b = Capteurs.beta * r, c = (Capteurs.gamma || 0) * r, x = Math.cos(b) * Math.sin(c); return { cote: Math.asin(borne(x, -1, 1)) / r, avant: Math.atan2(Math.sin(b), Math.cos(b) * Math.cos(c)) / r, volant: Math.atan2(x, Math.sin(b)) / r, droit: Math.hypot(x, Math.sin(b)) }; }
  function tour(a) { a %= 360; return a > 180 ? a - 360 : a < -180 ? a + 360 : a; }

  // ---------- les manettes ----------
  var M = {};

  M.ile = function (d, envoyer, s) {
    var I = E.ile(d.public.graine, Object.keys(d.public.rangs).length, d.public.palier), T = d.public.secondes, moi = moiDe(s), id = s.moi.id, p0 = E.depart(d.public.rangs[id] || 0, Object.keys(d.public.rangs).length), x = p0[0], y = p0[1];
    var h1 = depuis(d.ecoule), fini = false, neutre = null, baton = null, coups = 0, cible = null, vuCoup = 0, creuseA = -9, sonneA = -9, pris = Object.assign({}, d.public.pris), pub = d.public, B = bulles(), demande = {}, nes = {}, bouge = false, annonce = false, penche = false, dernier = null;
    var pelle = bouton('Creuser', function () { creuser(); }, '.ep-pelle'), S = scene({ tel: true }, peindre); S.el.appendChild(pelle);
    S.doigt(function (p) { baton = { x: p[0], y: p[1], dx: 0, dy: 0 }; }, function (p) { if (!baton) return; var R = S.L * 0.16, a = p[0] - baton.x, b = p[1] - baton.y, n = Math.hypot(a, b); if (n > R) { baton.x += a * (1 - R / n); baton.y += b * (1 - R / n); a *= R / n; b *= R / n; } baton.dx = a / R; baton.dy = b / R; }, function () { baton = null; });
    Capteurs.secousse = function () { creuser(); };
    function ouvertes() { var l = E.enterres(I, pris, h1()); return l.filter(function (o) { return !(demande[o.i] > maintenant() - 1.2); }); }
    function creuser() {
      var t = maintenant(); if (fini || t - sonneA < E.ILE.sonne || t - vuCoup < E.ILE.pause / 1000) return; vuCoup = t; creuseA = t;
      var q = E.plusProche(ouvertes(), x, y); if (!q || q.d > E.ILE.portee) { cible = null; coups = 0; notes([[150, 0, 0.06]], 'triangle'); return; }
      if (cible !== q.o.i) { cible = q.o.i; coups = 0; } coups++; dernier = q.o; notes([[190 + coups * 26, 0, 0.07]], 'triangle'); Effets.vibrer(25);
      if (coups >= E.ENFOUIS[q.o.quoi].coups) { demande[q.o.i] = t; agir({ type: 'geste', v: { i: q.o.i } }); cible = null; coups = 0; }
    }
    // Le PC a tranché : ce que chacun vient de déterrer.
    function maj(d2) {
      pub = d2.public; Object.keys(pub.pris).forEach(function (k) {
        if (k in pris) return; var qui = pris[k] = pub.pris[k], o = +k < 0 ? I.grand : I.caches[k], q = E.ENFOUIS[o.quoi].points; nes[k] = maintenant();
        if (qui === id) { if (o.quoi === 'baril') { sonneA = maintenant(); B.dire('BOUM ! −10', '#ff6a4d', true); Effets.vibrer([120, 50, 220]); Effets.cri('impact', 0.8); } else { B.dire('+' + q + (o.quoi === 'grand' ? ' Le grand coffre !' : ''), '#ffe36b', q > 10); notes(o.quoi === 'grand' ? SONS.bravo : q > 10 ? SONS.mieux : SONS.bien); Effets.vibrer(o.quoi === 'grand' ? [60, 40, 60, 40, 200] : 60); } }
        else if (dernier && dernier.i === +k && (demande[k] > maintenant() - 1.2 || cible === +k)) { var j = s.joueurs.filter(function (z) { return z.id === qui; })[0]; B.dire('Trop tard ! ' + (j ? j.nom : 'Un autre') + ' l’a eu', '#ffb9a0'); notes(SONS.rate); }
        if (cible === +k) { cible = null; coups = 0; }
      });
    }
    function peindre(g, L, H, t, dt) {
      var sec = h1(), sonne = t - sonneA < E.ILE.sonne, creuse = t - creuseA < 0.4, vx = 0, vy = 0, tele = !!d.social && Social.ici;
      if (sec >= T) terminer();
      if (Capteurs.incline && Capteurs.actif) { var p = pente(); if (!neutre) neutre = { c: p.cote, a: p.avant }; vx = (p.cote - neutre.c) / 15; vy = tour(p.avant - neutre.a) / 15; var n0 = Math.hypot(vx, vy); if (n0 < 0.14) vx = vy = 0; else if (!penche) penche = true; }
      if (baton) { vx = baton.dx; vy = baton.dy; if (Math.hypot(vx, vy) < 0.12) vx = vy = 0; } var n = Math.hypot(vx, vy); if (n > 1) { vx /= n; vy /= n; } bouge = !sonne && !creuse && !fini && n > 0.05;
      if (bouge) { var q = E.surTerre(I.cote, x + vx * E.ILE.vitesse * dt, y + vy * E.ILE.vitesse * dt); x = q[0]; y = q[1]; if (cible !== null) { cible = null; coups = 0; } }
      var etat = sonne ? 2 : creuse ? 1 : 0; Direct.envoyer([x, y, etat]);
      var l = ouvertes().map(function (o) { return { dx: o.x - x, dy: o.y - y, d: Math.hypot(o.x - x, o.y - y), quoi: o.quoi, i: o.i }; }), pres = E.plusProche(ouvertes(), x, y), dessus = pres && pres.d <= E.ILE.portee, part = cible !== null && dernier ? coups / E.ENFOUIS[dernier.quoi].coups : 0, ps = pub.points[id] || 0;
      if (sec >= E.ILE.grandA && !annonce) { annonce = true; if (!('-1' in pris)) { B.dire('Le grand coffre : cours à la croix !', '#ffc94a'); notes(SONS.bravo, 'triangle'); Effets.vibrer([80, 60, 80]); } }
      pelle.classList.toggle('ep-vif', !!dessus && !sonne); pelle.classList.toggle('danger', !!dessus && pres.o.quoi === 'baril'); pelle.textContent = sonne ? 'Assommé…' : dessus && pres.o.quoi === 'baril' ? 'Baril ! Éloigne-toi' : dessus ? (Capteurs.actif ? 'Secoue pour creuser' : 'Tape pour creuser') : 'Creuser';
      if (tele) { // la télé montre l'île : le téléphone est le radar
        var f = g.createLinearGradient(0, 0, 0, H); f.addColorStop(0, '#24504a'); f.addColorStop(1, '#10231f'); g.fillStyle = f; g.fillRect(0, 0, L, H);
        var bas = H - 92 * H / S.el.clientHeight, haut = Math.min(L * 0.1, H * 0.07) * 1.9; D.radar(g, L / 2, (haut + bas) / 2, Math.min(L * 0.455, (bas - haut) * 0.47), t, { points: l, portee: E.ILE.radar, revele: E.ILE.revele, j: moi, etat: etat, creuse: part, seul: true });
      } else {
        var large = Math.max(74, 74 * L / H * 1.15), u = L / large, R = E.ILE.radar * u;
        D.ile(g, L, H, t, { graine: d.public.graine, trous: Object.keys(pris).map(function (k) { var o = +k < 0 ? I.grand : I.caches[k]; return { x: o.x, y: o.y, quoi: o.quoi, age: nes[k] === undefined ? 9 : t - nes[k] }; }), grand: sec >= E.ILE.grandA && !('-1' in pris) ? I.grand : null, joueurs: [{ j: moi, x: x, y: y, etat: etat, marche: bouge }], moi: id, camera: { x: x, y: y, l: large }, taille: 1.15,
          dessous: function () { D.radar(g, x * u, y * u, R, t, { points: l.filter(function (o) { return o.quoi !== 'grand' || o.d > 30; }), portee: E.ILE.radar, revele: E.ILE.revele, j: moi, etat: etat, creuse: part }); } });
      }
      if (baton) { g.globalAlpha = 0.5; D.rond(g, baton.x, baton.y, L * 0.16, 'rgba(246,239,220,.35)'); D.rond(g, baton.x + baton.dx * L * 0.16, baton.y + baton.dy * L * 0.16, L * 0.07, '#f6efdc'); g.globalAlpha = 1; }
      pastille(g, points(ps), L, H); B.peindre(g, L / 2, H * 0.24, Math.min(L * 0.1, H * 0.07), t);
      if (sec < 3.5 && !bouge && !creuse) D.texte(g, Capteurs.incline ? 'Penche pour marcher' : 'Glisse le doigt pour marcher', L / 2, H * 0.76, Math.min(L * 0.062, H * 0.05), '#f6efdc', '#10231f', L * 0.92);
    }
    function terminer() { if (fini) return; fini = true; Capteurs.secousse = null; Effets.vibrer([60, 40, 160]); envoyer({ fini: true }); }
    return { el: S.el, maj: maj, fin: function () { fini = true; S.fin(); } };
  };

  // Les états de la pêche, dans l'ordre où le téléphone les envoie à la télé (lib/epreuves-robots.js).
  var ETATS = ['attend', 'touche', 'plonge', 'mouline', 'colere', 'seau', 'choc', 'fuite'];
  M.peche = function (d, envoyer, s) {
    var P = E.ligne(d.public.graine, d.public.palier), T = d.public.secondes, moi = moiDe(s), h1 = depuis(d.ecoule), fini = false, B = bulles(), S = scene({ tel: true }, peindre), centre = [0, 0], angle = null, sens = 0, du = 0, total = 0, vu = '', vuA = 0, aide = 0;
    var noter = garder(d, P, ['points', 'n', 'ms', 'k']); P.prise = P.suite[P.k % P.suite.length]; P.a = h1(); // une page rechargée reprend au bouchon
    function etat() { return P.etat === 'attend' ? P.bouchon(h1()) : P.etat === 'mouline' && P.colere ? 'colere' : P.etat; }
    function arrive(q) {
      if (q === 'ferre') { notes([[392, 0, 0.08], [587, 0.06, 0.14]]); Effets.vibrer(70); B.dire('Ferré ! Mouline', '#7fffc0'); du = 0; }
      else if (q === 'tot') { notes(SONS.rate); Effets.vibrer(30); B.dire('Trop tôt', '#ffb9a0'); } else if (q === 'rate') { notes(SONS.rate); B.dire('Parti…', '#ffb9a0'); }
      else if (q === 'meduse') { Effets.vibrer([150, 40, 150, 40, 260]); Effets.cri('strident', 0.5); B.dire('Électrique ! −20', '#ff8ad8', true); } else if (q === 'evitee') { notes([[784, 0, 0.09]]); B.dire('Bien vu', '#7fffc0'); }
      else if (q === 'casse') { notes([[880, 0, 0.05], [220, 0.05, 0.3]], 'sawtooth'); Effets.vibrer([40, 30, 200]); B.dire('La ligne casse !', '#ff6a4d', true); } else if (q === 'colere') { du = 0; Effets.vibrer([90, 40, 90]); notes([[140, 0, 0.3]], 'sawtooth'); }
      else if (q === 'prise') { var x = E.PRISES[P.prise.quoi].points; B.dire('+' + x, '#ffe36b', x > 10); notes(x >= 40 ? SONS.bravo : x > 10 ? SONS.mieux : SONS.bien); Effets.vibrer(x >= 40 ? [60, 40, 60, 40, 200] : 80); }
    }
    function ferrer() { if (!fini) arrive(P.ferrer(h1())); }
    Capteurs.secousse = ferrer;
    S.doigt(function (p) { if (P.etat === 'attend') ferrer(); angle = Math.atan2(p[1] - centre[1], p[0] - centre[0]); }, function (p) {
      if (Math.hypot(p[0] - centre[0], p[1] - centre[1]) < centre[2] * 0.18) { angle = null; return; } var a = Math.atan2(p[1] - centre[1], p[0] - centre[0]); if (angle === null) { angle = a; return; }
      var x = a - angle; if (x > Math.PI) x -= TAU; if (x < -Math.PI) x += TAU; angle = a; sens = sens * 0.9 + x * 0.1; if (x * sens > 0) { du += Math.abs(x) / TAU; total += x / TAU; } // dans un sens ou dans l'autre, mais pas en frottant sur place
    }, function () { angle = null; });
    function peindre(g, L, H, t, dt) {
      var sec = h1(), q; if (sec >= T) return terminer(); while ((q = P.avancer(sec))) arrive(q);
      if (P.etat === 'mouline') { var x = Math.min(du, E.PECHE.vite * dt); du = Math.min(du - x, 0.12); if (x > 0.002) { q = P.mouliner(sec, x, dt); if (q) arrive(q); else if (!P.colere && Math.floor(total * 4) !== aide) { aide = Math.floor(total * 4); notes([[260 + P.part() * 380, 0, 0.03]], 'triangle'); } } } else du = 0;
      var e = etat(), quoi = P.prise.quoi; if (e !== vu) { if (e === 'touche') { notes(SONS.tic); Effets.vibrer(20); } if (e === 'plonge') { notes([[300, 0, 0.1], [180, 0.08, 0.16]]); Effets.vibrer(90); } if (!(e === 'attend' && vu === 'touche')) vuA = t; vu = e; }
      noter(); Direct.envoyer([ETATS.indexOf(e), E.NOMS_PRISES.indexOf(quoi), P.part(), P.points]);
      var haut = H * 0.62; g.save(); g.beginPath(); g.rect(0, 0, L, haut); g.clip(); D.peche(g, L, haut, t, { postes: [{ x: L * 0.4, k: Math.min(1.75, L / haut * 1.9), j: moi, etat: e, quoi: quoi, part: P.part(), age: t - vuA }] }); g.restore();
      g.fillStyle = '#10231f'; g.fillRect(0, haut, L, H - haut); var R = Math.min(L * 0.3, (H - haut) * 0.4), cy = haut + (H - haut) * 0.56; centre = [L / 2, cy, R]; D.moulinet(g, L / 2, cy, R, total, e === 'colere' ? 'colere' : P.etat === 'mouline' ? 'mouline' : 'repos', P.part());
      var dit = e === 'colere' ? ['LÂCHE TOUT !', '#ff6a4d'] : e === 'mouline' ? ['MOULINE !', '#ffc94a'] : e === 'plonge' ? quoi === 'meduse' ? ['MÉDUSE ! NE BOUGE PAS', '#ff8ad8'] : ['MAINTENANT !', '#7fffc0'] : e === 'touche' ? ['Ça touche… attends', '#f6efdc'] : e === 'choc' ? ['Bzzzt…', '#ff8ad8'] : ['Attends que le bouchon plonge', '#a9c8bd'], fort = dit[0] === dit[0].toUpperCase() && dit[0].length > 3, T2 = Math.min(L * (fort ? 0.085 : 0.056), H * 0.055);
      D.texte(g, dit[0], L / 2, haut + T2 * 0.95, T2 * (fort ? 1 + Math.sin(t * 18) * 0.05 : 1), dit[1], '#10231f', L * 0.94); if (P.etat === 'mouline' && !P.colere && du === 0 && t - vuA > 0.7) { var a = t * 5; D.rond(g, L / 2 + Math.cos(a) * R * 0.75, cy + Math.sin(a) * R * 0.75, R * 0.16, 'rgba(255,255,255,.75)'); }
      D.texte(g, String(P.points), L * 0.1, cy - T2 * 0.4, Math.min(L * 0.1, H * 0.07), '#ffe36b'); D.texte(g, 'points', L * 0.1, cy + T2 * 0.7, L * 0.04, '#a9c8bd'); B.peindre(g, L / 2, haut * 0.88, Math.min(L * 0.11, H * 0.075), t);
    }
    function terminer() { if (fini) return; fini = true; S.fin(); Capteurs.secousse = null; Effets.vibrer([60, 40, 160]); envoyer({ n: P.points, k: P.n, ms: Math.min(T * 1000, P.ms) }); }
    return { el: S.el, fin: function () { fini = true; S.fin(); } };
  };

  M.biere = function (d, envoyer, s) {
    var C = E.commandes(d.public.graine, d.public.palier), T = d.public.secondes, h1 = depuis(d.ecoule), k = 0, V = E.verre(C[0], d.public.palier), n = 0, ms = 0, fini = false, ouvert = false, servi = -9, deborde = 0, angle = 0, doigt = 0, note = 0, B = bulles(), glou = 0, glisse = false;
    var servir = bouton('Servir', function () { donner(); }, '.ep-servir'), regle = h('div.ep-regle', {}, h('i'), h('span', {}, 'Penche le verre')), S = scene({ tel: true }, peindre); ajouter(S.el, [regle, servir]);
    S.doigt(function () { ouvert = true; }, null, function () { ouvert = false; });
    function tirer(e) { e.preventDefault(); e.stopPropagation(); var r = regle.getBoundingClientRect(), v = borne((e.clientX - r.left) / r.width, 0, 1); doigt = v * 45; glisse = true; regle.firstChild.style.left = v * 100 + '%'; }
    regle.addEventListener('pointerdown', function (e) { try { regle.setPointerCapture(e.pointerId); } catch (x) { /* vieux navigateur */ } tirer(e); }); regle.addEventListener('pointermove', function (e) { if (e.buttons) tirer(e); });
    function capteur() { return Capteurs.actif && Capteurs.incline; }
    var G = { n: 0, k: 0, ms: 0 }, noter = garder(d, G, ['n', 'k', 'ms']); n = G.n; k = G.k; ms = G.ms; V = E.verre(C[k % C.length], d.public.palier); V.fait = k;
    function donner() {
      if (fini || maintenant() - servi < E.BAR.service) return; if (V.n < 0.12) { B.dire('Remplis d’abord ton verre', '#ffb9a0'); return; }
      note = V.note(); n += note; k++; ms = Math.round(h1() * 1000); servi = maintenant(); ouvert = false; G.n = n; G.k = k; G.ms = ms; noter(); var x = V.perdu > 0.03 ? 'renversé' : V.m > E.BAR.col[1] + 0.03 ? 'trop de mousse' : V.n > C[k - 1].trait + 0.04 ? 'trop plein' : V.n < C[k - 1].trait - 0.04 ? 'pas assez' : V.m < E.BAR.col[0] - 0.02 ? 'sans mousse' : 'parfait';
      B.dire('+' + note + ' ' + x, note >= 26 ? '#7fffc0' : note >= 15 ? '#ffe36b' : '#ffb9a0', note >= 26); notes(note >= 26 ? SONS.bravo : note >= 15 ? SONS.bien : SONS.rate); Effets.vibrer(note >= 26 ? [50, 40, 120] : 50);
    }
    function peindre(g, L, H, t, dt) {
      var sec = h1(), au = capteur(), passe = t - servi, sert = passe < E.BAR.service; if (sec >= T) return terminer();
      if (!sert && V.fait !== k) { V = E.verre(C[k % C.length], d.public.palier); V.fait = k; deborde = 0; if (!au && glisse) { doigt = 0; regle.firstChild.style.left = '0%'; } }
      if (au) { var r = Capteurs.roulis === null ? pente().volant : tour(Capteurs.roulis); if (Math.abs(r) > 90) r = tour(r - 180); if (pente().droit < 0.35) r = pente().cote; angle = vers(angle, borne(r, -45, 45), dt, 18); } else angle = vers(angle, doigt, dt, 14); // couché à plat, le téléphone ne sait plus où est le haut
      regle.style.display = au ? 'none' : ''; if (!sert && V.verser(dt, ouvert, angle) === 'deborde') { if (deborde <= 0) Effets.vibrer(80); deborde = 0.5; } deborde -= dt; if (ouvert && !sert && t - glou > 0.13) { glou = t; notes([[170 + V.n * 420 + Math.random() * 30, 0, 0.05]], 'sine'); }
      Direct.envoyer([angle, V.n, V.m, k, n]); var c = V.c;
      D.bar(g, L, H - (au ? 62 : 134) * H / S.el.clientHeight, t, { v: c.v, n: V.n, m: V.m, trait: c.trait, teinte: c.teinte, angle: angle, ouvert: ouvert, deborde: deborde, monde: au ? angle : 0, service: sert ? passe / E.BAR.service : 0 });
      servir.classList.toggle('ep-vif', V.n > c.trait - 0.05 && !sert); servir.disabled = sert; pastille(g, points(n), L, H); B.peindre(g, L / 2, H * 0.24, Math.min(L * 0.1, H * 0.07), t);
      var aide = sec > 9 || sert ? '' : V.n < 0.04 ? au ? 'Penche, puis garde le doigt posé' : 'Penche avec la réglette, garde le doigt posé' : ouvert && Math.abs(angle) < 14 && V.n < 0.35 ? 'Ça mousse : penche !' : ''; if (deborde > 0) aide = 'Ça déborde : redresse !'; if (aide) D.texte(g, aide, L / 2, H * 0.145, Math.min(L * 0.056, H * 0.05), '#f6efdc', '#10231f', L * 0.92);
    }
    function terminer() { if (fini) return; fini = true; S.fin(); Effets.vibrer([60, 40, 160]); envoyer({ n: n, v: k, ms: Math.min(T * 1000, ms) }); }
    return { el: S.el, fin: function () { fini = true; S.fin(); } };
  };

  M.ballon = function (d, envoyer, s) {
    var T = d.public.secondes, P = d.public.palier, B = E.ballon(d.public.graine, T, P), h1 = depuis(d.ecoule), sec0 = h1(), moi = moiDe(s), fini = false, doigt = false, feu = 0, fond = 0.2, A = bulles(), entendu = 0, micro = !!Micro.analyse, S = scene({ tel: true }, peindre), reste = 0;
    var noter = garder(d, B, ['points', 'pieces', 'rubis', 'chocs', 'ms']);
    B.objets.forEach(function (o, i) { if (o.x < E.CIEL.x + sec0 * E.defile(P)) B.pris[i] = true; }); // une page rechargée ne ramasse pas ce qui est passé
    S.doigt(function () { doigt = true; }, null, function () { doigt = false; });
    function souffle(dt, sec) { // le bruit de la pièce monte ou baisse : on s'y habitue doucement, et seul un son plus fort fait monter
      if (!Micro.analyse) return 0; var v = Micro.niveau(); fond = vers(fond, v, dt, v < fond ? 3 : 0.06); fond = Math.min(fond, 0.5); var x = borne((v - Math.max(0.2, fond + 0.1)) / 0.28, 0, 1); if (x > 0.2) entendu = sec; return x;
    }
    function peindre(g, L, H, t, dt) {
      var sec = h1(); if (sec >= T) return terminer(); feu = Math.max(doigt ? 1 : 0, souffle(dt, sec)); reste += dt;
      while (reste >= 0.0166) { reste -= 0.0166; B.avancer(sec - reste, 0.0166, feu).forEach(function (o) { if (o.quoi === 'nuage') { A.dire('Éclair ! −10', '#ff8a6b', true); Effets.vibrer([140, 40, 200]); notes([[90, 0, 0.35], [1400, 0, 0.05]], 'sawtooth'); } else if (o.quoi === 'rubis') { A.dire('+15', '#ff9db4', true); notes(SONS.mieux); Effets.vibrer(70); } else { A.dire('+5'); notes([[988, 0, 0.07], [1319, 0.05, 0.12]]); Effets.vibrer(25); } }); }
      var touche = sec - B.touche < E.CIEL.choc; noter(); Direct.envoyer([B.y, B.points, touche ? 1 : 0, feu]);
      if (d.social && Social.ici) D.bruleur(g, L, H, t, touche ? 0 : feu, moi, micro && !doigt); else D.ciels(g, L, H, t, { objets: B.objets, defile: E.defile(P), temps: sec, pris: B.pris, ballons: [{ j: moi, y: B.y, v: B.v, feu: touche ? 0 : feu, touche: touche }], moi: moi.id });
      pastille(g, points(B.points), L, H, d.social && Social.ici ? H * 0.15 : 0); A.peindre(g, L / 2, H * (d.social && Social.ici ? 0.36 : 0.33), Math.min(L * 0.11, H * 0.08), t);
      var aide = micro && sec - Math.max(entendu, sec0) > 3 ? 'Je n’entends rien : pose le doigt' : sec - sec0 < 3 && !(d.social && Social.ici) ? micro ? 'Souffle pour monter' : 'Garde le doigt posé pour monter' : ''; if (aide) D.texte(g, aide, L / 2, H * 0.93, Math.min(L * 0.06, H * 0.05), '#f6efdc', '#10231f', L * 0.92);
    }
    function terminer() { if (fini) return; fini = true; S.fin(); Effets.vibrer([60, 40, 160]); envoyer({ n: B.points, c: B.chocs, r: B.rubis, ms: Math.min(T * 1000, B.ms) }); }
    return { el: S.el, fin: function () { fini = true; S.fin(); } };
  };

  M.gobelets = function (d, envoyer) {
    var G = E.gobelets(d.public.graine, d.public.palier), h1 = depuis(d.ecoule), fait = false, choisi = null, pose = null, S = scene({ tel: true }, peindre), pret = false, tours = 0;
    var lettres = h('div.ep-lettres', { style: 'grid-template-columns:repeat(' + (G.n > 3 ? 2 : 1) + ',1fr)' }, Array.apply(null, { length: G.n }).map(function (_, i) { return bouton('ABCDE'.charAt(i), function () { repondre(i); }, '.ep-lettre'); })), dit = h('p.centre.ep-dit', {}, 'Suis la perle sur la télé');
    var el = h('div.ep-bonneteau', {}, S.el, dit, lettres);
    S.doigt(function (p) { if (!pose || !pret) return; var i = Math.round((p[0] - pose.x0) / pose.pas); if (i >= 0 && i < G.n) repondre(i); });
    function repondre(i) { if (fait || h1() < G.fin) return; fait = true; choisi = i; Effets.vibrer('touche'); notes(SONS.tic); [].forEach.call(lettres.children, function (b, k) { b.classList.toggle('ep-vif', k === i); }); setTimeout(function () { envoyer({ c: i }); }, 180); }
    function peindre(g, L, H, t) {
      var sec = h1(), n = G.tours.filter(function (o) { return sec >= o.t; }).length; if (n !== tours) { tours = n; if (!(d.social && Social.ici)) notes([[240 + n % 2 * 60, 0, 0.05]], 'triangle'); }
      pose = D.cabaret(g, L, H, t, { G: G, s: sec, montre: null, choisi: choisi }); if (sec < 3.4 || sec >= G.fin) D.texte(g, sec < 1.8 ? 'La perle est là' : sec < G.fin ? 'Ne la quitte pas des yeux' : 'Où est la perle ?', L / 2, H * 0.27, Math.min(L * 0.075, H * 0.06), '#fff5c4', '#4a0815', L * 0.92);
    }
    // À part du dessin, qui ne tourne pas quand la télé montre les gobelets.
    var veille = Pause.setInterval(function () { if (pret || h1() < G.fin) return; pret = true; Pause.clearInterval(veille); el.classList.add('pret'); dit.textContent = 'Où est la perle ?'; Effets.vibrer(60); notes(SONS.bien); }, 40);
    return { el: el, fin: function () { fait = true; Pause.clearInterval(veille); S.fin(); } };
  };

  // ---------- les scènes de la télé ----------
  var V = {};
  // o.scores : comment lire le score dans ce qu'envoie chaque téléphone. Entre deux envois, les mouvements sont lissés.
  function tele(s, o, peindre) {
    var J = parmi(s), sc = Social.scores(J, function (v) { return v; }), R = {}, S = scene({}, function (g, L, H, t, dt) { peindre(g, L, H, t, dt, h1(), J, R); }), h1 = depuis(s.defi.ecoule); J.forEach(function (j) { R[j.id] = { v: null, vuA: 0 }; });
    return { el: h('div.ep-tele' + (J.length > 6 ? '.ep-foule' : ''), {}, S.el, sc.el), J: J, direct: function (id, v) { var r = R[id]; if (!r) return; r.avant = r.v; r.v = v; r.vuA = maintenant(); if (o.score) sc.direct(id, o.score(v)); }, score: function (id, n) { sc.direct(id, n); }, maj: function (x) { sc.maj(x); if (o.maj) o.maj(x); } };
  }
  V.ile = function (s) {
    var rangs = s.defi.public.rangs, n = Object.keys(rangs).length, I = E.ile(s.defi.public.graine, n, s.defi.public.palier), pris = Object.assign({}, s.defi.public.pris), nes = {}, B = bulles(), P = {}, annonce = false, qui = {}; s.joueurs.forEach(function (j) { qui[j.id] = j; });
    var X = tele(s, { maj: noter }, function (g, L, H, t, dt, sec, J, R) {
      if (sec >= E.ILE.grandA && !annonce) { annonce = true; if (!('-1' in pris)) { B.dire('Le grand coffre ! 40 points sous la croix', '#ffc94a', true); notes(SONS.bravo, 'triangle'); } }
      D.ile(g, L, H, t, { graine: s.defi.public.graine, trous: Object.keys(pris).map(function (k) { var o = +k < 0 ? I.grand : I.caches[k]; return { x: o.x, y: o.y, quoi: o.quoi, age: nes[k] === undefined ? 9 : t - nes[k] }; }), grand: sec >= E.ILE.grandA && !('-1' in pris) ? I.grand : null, taille: J.length > 6 ? 0.95 : 1.15, noms: true,
        joueurs: J.map(function (j) { var p = P[j.id], v = R[j.id].v; if (!p) { var d0 = E.depart(rangs[j.id] || 0, n); p = P[j.id] = { x: d0[0], y: d0[1] }; } var a = p.x, b = p.y; if (v) { p.x = vers(p.x, v[0], dt, 11); p.y = vers(p.y, v[1], dt, 11); } return { j: j, x: p.x, y: p.y, etat: v ? v[2] : 0, marche: dt > 0 && Math.hypot(p.x - a, p.y - b) / dt > 2.5 }; }) });
      B.peindre(g, L / 2, H * 0.3, H * 0.075, t);
    });
    function noter(x) {
      if (!x.defi || x.defi.fam !== 'ile') return; var p = x.defi.public; X.J.forEach(function (j) { X.score(j.id, p.points[j.id] || 0); });
      Object.keys(p.pris).forEach(function (k) { if (k in pris) return; pris[k] = p.pris[k]; nes[k] = maintenant(); var o = +k < 0 ? I.grand : I.caches[k]; notes(o.quoi === 'baril' ? [[80, 0, 0.4]] : o.quoi === 'grand' ? SONS.bravo : SONS.bien, o.quoi === 'baril' ? 'sawtooth' : undefined); if (o.quoi === 'grand') B.dire((qui[pris[k]] || {}).nom + ' ouvre le grand coffre !', '#ffe36b', true); });
    }
    return X;
  };
  V.peche = function (s) {
    return tele(s, { score: function (v) { return v[3]; } }, function (g, L, H, t, dt, sec, J, R) {
      var bas = H * 0.98, k = Math.min(1.35, L / J.length / (bas * 0.27)); if (bas < H) { g.fillStyle = '#071c37'; g.fillRect(0, bas, L, H - bas); }
      D.peche(g, L, bas, t, { noms: true, postes: J.map(function (j, i) { var r = R[j.id], v = r.v || [0, 0, 0, 0], e = ETATS[v[0]] || 'attend'; if (r.etat !== e) { if (!(e === 'attend' && r.etat === 'touche')) r.a = t; r.etat = e; } r.part = vers(r.part || 0, v[2], dt, 10); if (v[2] < 0.02) r.part = v[2]; return { x: L * (0.03 + 0.94 * (i + 0.5) / J.length), k: k, j: j, etat: e, quoi: E.NOMS_PRISES[v[1]], part: r.part, age: t - (r.a || 0) }; }) });
      J.forEach(function (j, i) { var r = R[j.id], n = r.v ? r.v[3] : 0; if (n !== r.n) { if (r.n !== undefined) r.gain = { x: n - r.n, a: t }; r.n = n; } if (r.gain && t - r.gain.a < 1.3) { var q = t - r.gain.a; g.globalAlpha = Math.min(1, (1.3 - q) * 3); D.texte(g, (r.gain.x > 0 ? '+' : '−') + Math.abs(r.gain.x), L * (0.03 + 0.94 * (i + 0.5) / J.length), bas * (0.13 - q * 0.03), bas * 0.075 * Math.max(0.7, k), r.gain.x > 0 ? '#ffe36b' : '#ff8ad8', '#10231f'); g.globalAlpha = 1; } });
    });
  };
  V.biere = function (s) {
    var C = E.commandes(s.defi.public.graine, s.defi.public.palier);
    return tele(s, { score: function (v) { return v[4]; } }, function (g, L, H, t, dt, sec, J, R) {
      D.zinc(g, L, H * 0.98, t, { places: J.map(function (j) {
        var r = R[j.id], v = r.v || [0, 0, 0, 0, 0], c = C[v[3] % C.length]; if (r.k !== v[3]) { r.k = v[3]; r.n = r.m = 0; } if (r.p !== undefined && v[4] > r.p) { r.note = v[4] - r.p; r.noteA = t; } r.p = v[4]; r.a = vers(r.a || 0, v[0], dt, 12); var plein = r.n + r.m; r.n = vers(r.n || 0, v[1], dt, 10); r.m = vers(r.m || 0, v[2], dt, 10); r.monte = vers(r.monte || 0, dt > 0 ? (r.n + r.m - plein) / dt : 0, dt, 12);
        return { j: j, angle: r.a, n: r.n, m: r.m, v: c.v, trait: c.trait, teinte: c.teinte, ouvert: r.monte > 0.05, note: r.note, age: r.noteA === undefined ? 9 : t - r.noteA };
      }) });
    });
  };
  V.ballon = function (s) {
    var P = s.defi.public.palier, O = E.ciel(s.defi.public.graine, s.defi.public.secondes, P);
    return tele(s, { score: function (v) { return v[1]; } }, function (g, L, H, t, dt, sec, J, R) {
      var bas = Math.round(H * 0.91); g.fillStyle = '#265048'; g.fillRect(0, bas, L, H - bas); D.ciels(g, L, bas, t, { objets: O, defile: E.defile(P), temps: Math.min(sec, s.defi.public.secondes), ballons: J.map(function (j) { var r = R[j.id], v = r.v || [0.45, 0, 0, 0], a = r.y === undefined ? v[0] : r.y; r.y = vers(a, v[0], dt, 11); r.feu = vers(r.feu || 0, v[3], dt, 14); return { j: j, y: r.y, v: dt > 0 ? (r.y - a) / dt : 0, feu: r.feu, touche: v[2] > 0 }; }) });
    });
  };
  V.gobelets = function (s) {
    var G = E.gobelets(s.defi.public.graine, s.defi.public.palier), h1 = depuis(s.defi.ecoule), tours = 0, S = scene({}, function (g, L, H, t) {
      var sec = h1(), n = G.tours.filter(function (o) { return sec >= o.t; }).length; if (n !== tours) { tours = n; notes([[240 + n % 2 * 60, 0, 0.05]], 'triangle'); }
      D.cabaret(g, L, H, t, { G: G, s: sec, montre: null, lettres: true }); if (sec < 3.4 || sec >= G.fin) D.texte(g, sec < 1.8 ? 'La perle est là' : sec < G.fin ? 'Ne la quittez pas des yeux' : 'Sous quel gobelet ?', L / 2, H * 0.29, H * 0.075, '#fff5c4', '#4a0815');
    });
    return { el: h('div.ep-tele', {}, S.el) };
  };
  // La perle montrée à la fin d'une manche, sur la télé comme sur le téléphone.
  function perle(d) { var G = E.gobelets(d.public.graine, d.public.palier), t0 = maintenant(), S = scene({}, function (g, L, H, t) { D.cabaret(g, L, H, t, { G: G, s: G.fin + 1, montre: t - t0 > 0.5 ? G.bonne : null, lettres: true }); }); S.el.classList.add('ep-perle'); return S.el; }

  // ---------- la démonstration : quelques secondes de jeu et le geste à faire, en boucle ----------
  function telephone(g, x, y, k, angle, o) { // un petit téléphone, et le doigt s'il sert
    o = o || {}; g.save(); g.translate(x, y); g.rotate(angle * Math.PI / 180); D.boite(g, -k * 0.3, -k * 0.55, k * 0.6, k * 1.1, k * 0.1, '#f6efdc'); D.boite(g, -k * 0.25, -k * 0.46, k * 0.5, k * 0.9, k * 0.05, o.fond || '#24504a'); if (o.dessin) o.dessin(); g.restore();
    if (o.doigt) { g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = k * 0.03; g.beginPath(); g.arc(x + o.doigt[0] * k, y + o.doigt[1] * k, k * (0.13 + (o.onde || 0) * 0.12), 0, TAU); g.stroke(); D.rond(g, x + o.doigt[0] * k, y + o.doigt[1] * k, k * 0.1, '#ffb98a'); }
  }
  function moi0(g, r) { return function () { D.jeton(g, 0, 0, r, MOI); }; }
  var MOI = { id: -1, couleur: '#7fd8b4', emoji: '🦊', nom: '' }, LUI = { id: -2, couleur: '#ff9d6e', emoji: '🐼', nom: '' };
  function legende(g, x, L, H) { D.texte(g, x, L * 0.5, H * 0.9, Math.min(H * 0.12, L * 0.055), '#f6efdc', '#10231f', L * 0.94); }
  var DEMOS = {
    ile: function () {
      return function (g, L, H, t) { // marcher vers la pièce, creuser, l'avoir
        var q = t % 5.2, va = borne(q / 1.7, 0, 1), creuse = q > 1.8 && q < 3.3, eu = q >= 3.3, x = 62 + va * 22, y = 50 - va * 5; D.ile(g, L, H, t, { graine: 7, camera: { x: 80, y: 46, l: Math.max(66, 40 * L / H) }, trous: eu ? [{ x: 84, y: 45, quoi: 'piece', age: q - 3.3 }] : [], joueurs: [{ j: MOI, x: x, y: y, etat: creuse ? 1 : 0, marche: va < 1 }], taille: 1.25 });
        telephone(g, L * 0.86, H * 0.46, H * 0.5, va < 1 ? 24 : creuse ? Math.sin(t * 40) * 9 : 0, { dessin: moi0(g, H * 0.07) }); legende(g, va < 1 ? 'Penche pour marcher' : creuse ? 'Secoue pour creuser' : 'La pièce est à toi', L, H);
      };
    },
    peche: function () {
      return function (g, L, H, t) {
        var q = t % 6.4, e = q < 1.6 ? 'attend' : q < 1.85 ? 'touche' : q < 2.2 ? 'attend' : q < 2.8 ? 'plonge' : q < 5 ? 'mouline' : 'seau', a = t * 9; D.peche(g, L, H, t, { postes: [{ x: L * 0.36, k: 1.7, j: MOI, etat: e, quoi: 'moyen', part: borne((q - 2.8) / 2.2, 0, 1), age: e === 'seau' ? q - 5 : q }] });
        telephone(g, L * 0.84, H * 0.44, H * 0.5, q > 2.6 && q < 2.9 ? -28 : 0, e === 'mouline' ? { doigt: [Math.cos(a) * 0.2, 0.1 + Math.sin(a) * 0.2] } : { dessin: moi0(g, H * 0.07) }); legende(g, q < 2.2 ? 'Attends que le bouchon plonge' : q < 2.9 ? 'Un coup sec !' : e === 'mouline' ? 'Tourne le doigt' : 'Dans le seau', L, H);
      };
    },
    biere: function () {
      var V1 = null, tourAvant = -1, avant = 0; return function (g, L, H, t) {
        var q = t % 5.4, k = Math.floor(t / 5.4); if (k !== tourAvant) { tourAvant = k; V1 = E.verre({ v: k % 2, trait: 0.7, teinte: k % 3 }, 0); avant = q; } var a = q < 0.6 ? q / 0.6 * 36 : 36 * borne((3.3 - q) / 2, 0, 1), ouvert = q > 0.5 && V1.n < 0.7; V1.verser(Math.min(0.1, q - avant), ouvert, a); avant = q;
        D.zinc(g, L, H, t, { places: [{ j: LUI, angle: 0, n: 0.4, m: 0.55, v: 1, trait: 0.7, teinte: 1, ouvert: false, age: 9 }, { j: MOI, angle: a, n: V1.n, m: V1.m, v: V1.c.v, trait: 0.7, teinte: V1.c.teinte, ouvert: ouvert, note: 30, age: q > 4.1 ? q - 4.1 : 9 }].slice(L / H < 1.6 ? 1 : 0) });
        telephone(g, L * 0.88, H * 0.42, H * 0.46, a, ouvert ? { doigt: [0, 0.1], onde: t % 1 } : null); legende(g, q < 1.5 ? 'Le doigt ouvre la tireuse' : ouvert ? 'Penche, puis redresse' : 'Pile au trait !', L, H);
      };
    },
    ballon: function () {
      var y = 0.5, v = 0; return function (g, L, H, t, dt) {
        var q = t % 6, but = q < 2.6 ? 0.76 : 0.3, feu = y < but && v < 0.5 ? 1 : 0; v += (feu * 2.5 - 1.1 - 1.7 * v) * dt; y = borne(y + v * dt, 0.1, 0.9); var x = 0.27 + q * 0.34;
        D.ciels(g, L, H, t, { objets: [{ quoi: 'nuage', x: 0.95, y: 0.95, l: 0.1 }, { quoi: 'rubis', x: 0.95, y: 0.76 }, { quoi: 'nuage', x: 0.95, y: 0.54, l: 0.1 }, { quoi: 'piece', x: 1.6, y: 0.3 }, { quoi: 'piece', x: 1.75, y: 0.3 }, { quoi: 'nuage', x: 1.68, y: 0.72, l: 0.1 }], defile: 0.34, temps: q, pris: { 1: x > 0.93, 3: x > 1.58, 4: x > 1.73 }, ballons: [{ j: MOI, y: y, v: v, feu: feu, touche: false }] });
        telephone(g, L * 0.86, H * 0.46, H * 0.5, 0, { dessin: feu ? function () { D.texte(g, '♪', 0, -H * 0.05, H * 0.17, '#ffc94a'); } : moi0(g, H * 0.07) }); legende(g, feu ? 'Souffle : tu montes' : 'Silence : tu descends', L, H);
      };
    },
    gobelets: function () {
      var G = E.gobelets(12, 0); return function (g, L, H, t) { var q = t % (G.fin + 2.6); D.cabaret(g, L, H * 1.0, t, { G: G, s: q, montre: q > G.fin + 0.8 ? G.bonne : null, choisi: q > G.fin + 0.3 ? G.bonne : null }); legende(g, q < 1.8 ? 'La perle est là' : q < G.fin ? 'Suis-la des yeux' : 'Touche le bon gobelet', L, H); };
    },
  };
  function demo(fam) { if (!DEMOS[fam]) return null; var S = scene({}, DEMOS[fam]()); S.el.classList.add('ep-demo'); S.el.setAttribute('aria-hidden', 'true'); return S.el; }

  Object.keys(M).forEach(function (k) { Manettes[k] = M[k]; });
  // La deuxième série (epreuves2-jeu.js) se sert des mêmes outils, et ajoute ses manettes, ses scènes et ses démonstrations ici.
  return { manettes: M, vivants: V, demos: DEMOS, demo: demo, perle: perle, outils: { maintenant: maintenant, depuis: depuis, vers: vers, moiDe: moiDe, notes: notes, SONS: SONS, scene: scene, bulles: bulles, pastille: pastille, bouton: bouton, garder: garder, points: points, pente: pente, tour: tour, tele: tele, telephone: telephone, legende: legende, MOI: MOI, LUI: LUI } };
})();
