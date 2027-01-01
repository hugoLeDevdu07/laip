// Criaturas, sur le téléphone : écouter un cri tant que le doigt reste posé, ou le dessiner au doigt ; le ruban qui montre ce qu'il faut refaire ;
// et la bouille, le petit monstre plat qui répond au bruit à l'instant même. Rien ici ne parle au PC : criaturas.js s'en charge.
var CriaturasCri = (function () {
  var V = CriaturasVoix, borne = V.borne, ENCRE = '#24102e', B = V.B, SIGNES = B + 3;

  // ---------- écouter ----------
  // Le doigt posé, on crie ; le doigt levé, c'est envoyé. Un simple petit coup marche aussi : on crie ensuite, et le silence termine.
  // Le doigt sert de porte : la voix d'un voisin ne lance rien, et le cri commence quand on commence à crier.
  // o : { micro(), long(), modele(), flux(n, bouts), fini(cri, auDoigt), vide(), doigt(hertz, force), calme() : la pièce est-elle à écouter }
  function Ecoute(o) {
    var oreille = null, x = null, fond = V.Fond(), fondA = 0, l = [], mode = null, t0 = 0, parti = 0, sonA = 0, c = null, envoye = 0, fluxA = 0, compoA = 0, finA = 0, haut = -120, force = 0, pose = null, dDoigt = -80, main = false;
    function lire() {
      var A = Micro.analyse, i, s = 0; if (!A) return null; if (!x || x.length !== A.fftSize) x = new Float32Array(A.fftSize); if (Son.ctx.state !== 'running') Micro.puissance();
      if (A.getFloatTimeDomainData) A.getFloatTimeDomainData(x); else { Micro.puissance(); for (i = 0; i < x.length; i++) x[i] = (Micro.tampon[i] - 128) / 128; } for (i = 1024; i < 2048; i++) s += x[i] * x[i]; return 10 * Math.log(s / 1024 + 1e-12) / Math.LN10;
    }
    function mesurer(t) { var fs = Son.ctx.sampleRate; if (!oreille || oreille.fs !== fs) { oreille = V.Oreille(fs); oreille.fs = fs; } var m = oreille(x); m.t = t; return m; }
    // Le doigt : de bas en haut, la voix monte. Pour naître, de gauche à droite, elle se remplit de souffle. En mêlée, le grain vient du modèle, et la note en perd un dixième.
    function dessiner(t) {
      var M = o.modele(), u = pose ? pose.u : 0.5, s = pose ? pose.s : 0, a = M && parti ? borne(Math.round((t - parti) / 1000 / V.PAS), 0, M.n - 1) : 0, m = { t: t, b: [] }, k; dDoigt += ((pose ? -12 : -80) - dDoigt) * (pose ? 0.6 : 0.45); m.dB = dDoigt;
      if (M) { m.p = V.traits(M).demi + (u - 0.5) * 26; m.v = M.v[a]; if (pose) m.dB = -12 - 14 * (1 - Math.max(0.25, M.e[a])); for (k = 0; k < B; k++) m.b.push(M.b[a * B + k]); m.p = borne(m.p, 0, 62); return m; }
      m.p = 7 + u * 38; m.v = borne(1.3 - s * 1.5, 0, 1); for (k = 0; k < B; k++) { var hz = V.hertz(m.p), f = Math.sqrt(V.BORDS[k] * V.BORDS[k + 1]), d = f < hz * 0.7 ? 0.35 : borne(1 - Math.log(f / hz) / Math.LN2 * 0.13, 0.2, 1); m.b.push(borne(d * m.v + (0.35 + 0.65 * borne(f / 2600 * (0.5 + u), 0, 1)) * (1 - m.v), 0, 1)); } return m;
    }
    function raz() { l = []; mode = null; parti = 0; c = null; envoye = 0; finA = 0; haut = -120; pose = null; dDoigt = -80; o.doigt(0, 0); }
    function finir() { var r = V.composer(l, main ? -75 : fond, o.long()), m = main; raz(); if (r) o.fini(r, m); else o.vide(); }
    var E = {
      poser: function (u, s) { if (mode === 'libre' && !main) { if (c) finA = 1; return; } if (mode && main) { pose = { u: u, s: s }; return; } raz(); main = !o.micro(); if (!main && lire() === null) return o.vide(); mode = 'tenu'; t0 = sonA = performance.now(); if (main) pose = { u: u, s: s }; },
      bouger: function (u, s) { if (pose) pose = { u: u, s: s }; },
      lever: function () { if (!mode) return; var t = performance.now(); pose = null; if (main) { mode = 'libre'; sonA = t; return; } if (mode !== 'tenu') return; if (t - t0 < 320 && (!c || V.duree(c) < 0.2)) mode = 'libre'; else finA = t + 70; },
      annuler: raz, actif: function () { return !!mode; }, libre: function () { return mode === 'libre' && !main; }, cri: function () { return c; }, force: function () { return force; },
      depuis: function () { return parti ? (performance.now() - parti) / 1000 : 0; }, fond: function () { return fond.dB; },
      pas: function () {
        var t = performance.now(), m, d; // Entre deux cris, le téléphone apprend le bruit de la pièce : les rires, la musique d'à côté. Pas pendant qu'un monstre chante à la télé.
        if (!mode) { force *= 0.8; if (t - fondA < 80 || !o.micro() || !o.calme()) return; d = Math.min(0.3, (t - fondA) / 1000); fondA = t; if (lire() !== null) V.apprendre(fond, mesurer(t), d); return; }
        if (main) m = dessiner(t); else { d = lire(); if (d === null) { raz(); return o.vide(); } m = mesurer(t); } l.push(m); haut = Math.max(haut, m.dB); d = main ? -69 : Math.min(haut - 6, Math.max(haut - 18, fond.dB + Math.max(6, fond.saut))); if (m.dB > d) sonA = t; force += (borne((m.dB - Math.max(-54, haut - 34)) / 26, 0, 1) - force) * 0.5; if (main) { force = pose ? 1 : force * 0.7; o.doigt(V.hertz(m.p), pose ? 1 : 0); }
        if (t - compoA > 45) { compoA = t; c = V.composer(l, main ? -75 : fond, o.long()); if (c && !parti) parti = t - V.duree(c) * 1000; }
        if (c && t - fluxA > 95 && c.n - envoye >= 3) { fluxA = t; d = Math.min(c.n, envoye + 24); o.flux(envoye, V.coder(c).slice(1 + envoye * SIGNES, 1 + d * SIGNES)); envoye = d; }
        if (finA && t >= finA || parti && t - parti > o.long() * 1000 + 60 || mode === 'libre' && (c && t - sonA > (main ? 420 : 600) || !c && t - t0 > 5000)) finir();
      } };
    return E;
  }

  // ---------- le ruban ----------
  // Chaque barre est un quarantième de seconde du cri : plus haute dans le ruban, la voix est plus aiguë ; plus grande, elle est plus forte ; en pointillé, ce n'est que du souffle.
  // Le modèle est clair, l'essai est par-dessus, à la couleur du joueur, et vire à l'or là où il tombe juste. Les deux voix sont recalées : seule la forme compte.
  function Ruban(classe) {
    var e = h('canvas.cri-ruban' + (classe || ''), { 'aria-hidden': 'true' }), g = e.getContext('2d'), dec = null, vu = null;
    function centre(c) { var l = [], i, a = 99, z = -99, m; for (i = 0; i < c.n; i++) if (c.e[i] > 0.3) l.push(c.p[i]); m = V.mediane(l); l.sort(function (x, y) { return x - y; }); if (l.length) { a = l[Math.floor(l.length * 0.04)]; z = l[Math.floor(l.length * 0.96)]; } return { m: m, r: Math.max(7, m - a + 3, z - m + 3) }; }
    // o : { modele, essai, couleur, tete (en secondes, ou null) }
    e.peindre = function (o) {
      var r = Math.min(2, window.devicePixelRatio || 1), L = Math.round(e.clientWidth * r), H = Math.round(e.clientHeight * r), M = o.modele, A = o.essai, i, k, q, total, w, pas, C, hb, y, ok; if (!L || !H || !M) return; if (e.width !== L || e.height !== H) { e.width = L; e.height = H; }
      if (vu !== M) { vu = M; dec = null; e.c = centre(M); } if (!A) dec = null; C = e.c; total = Math.max(M.n * 1.06, A ? A.n + 2 : 0); w = L / total; pas = w < 3.2 * r ? 2 : 1; w *= pas; g.clearRect(0, 0, L, H); hb = H * 0.13;
      function yDe(p) { return H / 2 - borne((p - C.m) / C.r, -1, 1) * (H / 2 - H * 0.2); }
      function barre(x, y0, f, n, large) { var z = Math.max(3 * r, hb * (0.35 + 1.65 * f)); if (n > 0.32) { g.beginPath(); if (g.roundRect) g.roundRect(x, y0 - z / 2, large, z, Math.min(large / 2, z / 2)); else g.rect(x, y0 - z / 2, large, z); g.fill(); } else { /* du souffle : pas de note, un nuage large et léger */ z = Math.max(8 * r, H * (0.1 + 0.52 * f)); g.globalAlpha = 0.5; g.fillRect(x, borne(y0 - z / 2, H * 0.06, H * 0.94 - z), large, z); g.globalAlpha = 1; } }
      if (A) { q = []; for (i = 0; i < A.n; i++) { k = Math.min(M.n - 1, i); if (A.e[i] > 0.3 && M.e[k] > 0.25) q.push(A.p[i] - M.p[k]); } if (q.length > 2) { k = V.mediane(q); dec = dec === null ? k : dec + (k - dec) * 0.25; } }
      g.fillStyle = o.clair || 'rgba(255,241,214,.5)'; for (i = 0; i < M.n; i += pas) if (M.e[i] > 0.05) barre(i / pas * w + w * 0.08, yDe(M.p[i]), M.e[i], M.v[i], w * 0.84);
      if (A) for (i = 0; i < A.n; i += pas) if (A.e[i] > 0.08) { k = i < M.n ? i : -1; y = yDe(A.p[i] - (dec || A.p[i] - C.m)); ok = k >= 0 && Math.abs(A.p[i] - (dec || 0) - M.p[k]) < 2.6 && Math.abs(A.e[i] - M.e[k]) < 0.42; g.fillStyle = ok ? '#ffd23f' : o.couleur || '#ff6b57'; barre(i / pas * w + w * 0.18, y, A.e[i], A.v[i], w * 0.64); }
      if (o.tete !== null && o.tete !== undefined && o.tete >= 0) { k = Math.min(L - 2 * r, o.tete / V.PAS / total * L); g.fillStyle = '#fff'; g.fillRect(k - r, H * 0.04, 2.4 * r, H * 0.92); g.beginPath(); g.arc(k, H * 0.07, 4.5 * r, 0, 7); g.fill(); }
    };
    return e;
  }

  // ---------- la bouille ----------
  // Ce que le bruit fait au corps, de 0 à 1 et tout de suite : c'est la même table que CriaturasGenes.LIENS, lue sur un cri qui n'est pas fini.
  function allumer(c) {
    if (!c) return {}; var t = V.traits(c); return { grave: borne((0.4 - t.hauteur) * 6, 0, 1), aigu: borne((t.hauteur - 0.6) * 8, 0, 1), long: borne((t.duree - 0.8) / 0.6, 0, 1), saccade: t.saccades > 1 ? 1 : 0, rauque: borne((t.rauque - 0.28) * 8, 0, 1), souffle: borne((t.souffle - 0.32) * 8, 0, 1), fort: borne((t.force - 0.68) * 8, 0, 1), vague: borne((t.vague - 0.45) * 8, 0, 1), traits: t };
  }
  // Le corps que ce bruit dessine : de la boue sans rien au départ.
  function corpsDe(a) { var t = a && a.traits; return t ? { poids: borne(1.05 - t.hauteur * 1.15, 0, 1), yeux: t.saccades > 1 ? t.saccades + 1 : 1, pattes: borne(1 + Math.floor(t.duree / 0.45), 1, 7), ailes: a.aigu, pics: a.rauque, poils: a.souffle, vague: a.vague, gueule: 0.3 + t.force * 0.7 } : { poids: 0.5, yeux: 1, pattes: 0, ailes: 0, pics: 0, poils: 0, vague: 0, gueule: 0.4 }; }
  function corpsDeGenes(n) { return { poids: n.poids, yeux: n.yeux, pattes: n.pattes, ailes: n.ailes ? 1 : 0, pics: n.pics, poils: n.peau === 'poils' ? 1 : 0, vague: ['rayures', 'anneaux', 'marbre'].indexOf(n.motif) >= 0 ? 1 : 0, gueule: n.gueule }; }
  function mele(a, b, u) { function n(c, i) { return parseInt(c.slice(i, i + 2), 16); } return 'rgb(' + [1, 3, 5].map(function (i) { return Math.round(n(a, i) + (n(b, i) - n(a, i)) * u); }).join() + ')'; }
  function Bouille(classe) {
    var e = h('canvas.cri-bouille' + (classe || ''), { 'aria-hidden': 'true' }), g = e.getContext('2d'), vif = corpsDe(null), pops = [], avant = 0;
    function glisser(q, dt) { Object.keys(q).forEach(function (k) { if (k === 'yeux' || k === 'pattes') { vif[k] = q[k]; return; } vif[k] += (q[k] - vif[k]) * (1 - Math.exp(-dt * 11)); }); }
    // o : { corps, couleur, voix, ton, regard, ferme }
    e.peindre = function (o) {
      var r = Math.min(2, window.devicePixelRatio || 1), L = Math.round(e.clientWidth * r), H = Math.round(e.clientHeight * r), t = performance.now() / 1000, dt = Math.min(0.1, t - (avant || t)), i, a, n, s, x, y; avant = t; if (!L || !H) return; if (e.width !== L || e.height !== H) { e.width = L; e.height = H; } glisser(o.corps, dt);
      var k = Math.min(L / 230, H / 200), P = vif.poids, v = o.voix || 0, cx = L / 2, cy = H / 2 - 4 * k - (1 - P) * 8 * k + Math.sin(t * 2.2) * 2 * k * (1 + vif.ailes * 2), rx = (52 + 26 * P) * k * (1 - 0.05 * v), ry = (62 - 16 * P) * k * (1 + 0.1 * v + 0.025 * Math.sin(t * 2.2)), c = o.couleur, fonce = mele(c, ENCRE, 0.35), clair = mele(c, '#ffffff', 0.45), trait = 5 * k;
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, L, H); g.lineJoin = g.lineCap = 'round'; g.strokeStyle = ENCRE; g.lineWidth = trait;
      function rayon(q) { return 1 + 0.03 * Math.sin(3 * q + t * 1.7) + 0.02 * Math.sin(5 * q - t * 2.3) + vif.vague * 0.05 * Math.sin(9 * q + t * 8) * (0.4 + v) + v * 0.022 * Math.sin(8 * q + t * 34); }
      function bord(q, d) { var f = rayon(q); return [cx + Math.cos(q) * (rx * f + (d || 0)), cy + Math.sin(q) * (ry * f + (d || 0))]; }
      // Les ailes, derrière. Elles battent plus vite quand on crie.
      if (vif.ailes > 0.04) [-1, 1].forEach(function (z) { var b = Math.sin(t * (9 + v * 14)) * 0.35, w = vif.ailes * k; g.save(); g.translate(cx + z * rx * 0.72, cy - ry * 0.25); g.scale(z, 1); g.rotate(-0.35 + b); g.beginPath(); g.moveTo(0, 8 * w); g.quadraticCurveTo(20 * w, -48 * w, 62 * w, -40 * w); g.quadraticCurveTo(50 * w, -24 * w, 56 * w, -6 * w); g.quadraticCurveTo(38 * w, -12 * w, 34 * w, 8 * w); g.quadraticCurveTo(20 * w, 0, 0, 18 * w); g.closePath(); g.fillStyle = clair; g.fill(); g.stroke(); g.restore(); });
      // Une paire de pattes de plus toutes les 0,45 seconde.
      n = vif.pattes * 2; for (i = 0; i < n; i++) { s = n < 2 ? 0 : i / (n - 1) * 2 - 1; x = cx + s * rx * 0.78; y = cy + ry * (0.62 + 0.28 * (1 - s * s)); a = Math.sin(t * (4 + v * 10) + i * 2.1) * 4 * k; [[trait * 2 + 7 * k, ENCRE], [7 * k, fonce]].forEach(function (q) { g.lineWidth = q[0]; g.strokeStyle = q[1]; g.beginPath(); g.moveTo(x, y); g.lineTo(x + s * 8 * k + a, cy + ry + 17 * k); g.lineTo(x + s * 8 * k + a + (s < 0 ? -7 : 7) * k, cy + ry + 17 * k); g.stroke(); }); }
      g.lineWidth = trait; g.strokeStyle = ENCRE;
      if (vif.pics > 0.04) for (i = 0; i < 13; i++) { a = -Math.PI * 1.12 + i / 12 * Math.PI * 1.24; var p1 = bord(a - 0.1), p2 = bord(a + 0.1), p3 = bord(a, (20 + 7 * Math.sin(i * 2.7)) * k * vif.pics); g.beginPath(); g.moveTo(p1[0], p1[1]); g.lineTo(p3[0], p3[1]); g.lineTo(p2[0], p2[1]); g.closePath(); g.fillStyle = fonce; g.fill(); g.stroke(); }
      if (vif.poils > 0.04) { [[trait * 1.5, ENCRE, 1], [trait * 0.6, c, 0.94]].forEach(function (q) { g.lineWidth = q[0]; g.strokeStyle = q[1]; for (i = 0; i < 54; i++) { a = i / 54 * 6.283; var b1 = bord(a), b2 = bord(a + 0.05 * Math.sin(t * 5 + i), (12 + 6 * Math.sin(i * 5.3)) * k * vif.poils * q[2]); g.beginPath(); g.moveTo(b1[0], b1[1]); g.lineTo(b2[0], b2[1]); g.stroke(); } }); g.lineWidth = trait; g.strokeStyle = ENCRE; }
      g.beginPath(); for (i = 0; i <= 60; i++) { a = i / 60 * 6.2832; y = bord(a); if (i) g.lineTo(y[0], y[1]); else g.moveTo(y[0], y[1]); } g.closePath(); g.fillStyle = c; g.fill(); g.save(); g.clip();
      g.fillStyle = clair; g.globalAlpha = 0.55; g.beginPath(); g.ellipse(cx, cy + ry * 0.62, rx * 0.72, ry * 0.52, 0, 0, 7); g.fill(); g.globalAlpha = 1;
      if (vif.vague > 0.04) { g.strokeStyle = fonce; g.lineWidth = 7 * k * vif.vague; for (i = -3; i <= 3; i++) { g.beginPath(); for (a = 0; a <= 10; a++) { x = cx + i * rx * 0.36 + Math.sin(a * 1.2 + t * 5) * 5 * k; y = cy - ry + a / 10 * ry * 2; if (a) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke(); } } g.restore(); g.lineWidth = trait; g.strokeStyle = ENCRE;
      g.beginPath(); for (i = 0; i <= 60; i++) { a = i / 60 * 6.2832; y = bord(a); if (i) g.lineTo(y[0], y[1]); else g.moveTo(y[0], y[1]); } g.closePath(); g.stroke();
      // La gueule : elle s'ouvre avec la voix, et s'étire quand la voix monte.
      var lg = rx * (0.34 + 0.3 * vif.gueule) * (1 - 0.25 * v * borne(o.ton || 0, 0, 1)), ha = (2.5 + 40 * v * (0.45 + 0.55 * vif.gueule)) * k * (1 + 0.25 * v * borne(o.ton || 0, 0, 1)), my = cy + ry * 0.4 - ha * 0.12;
      g.beginPath(); if (ha < 6 * k) { g.moveTo(cx - lg, my - 2 * k); g.quadraticCurveTo(cx, my + 11 * k, cx + lg, my - 2 * k); g.stroke(); } else { g.ellipse(cx, my, lg, ha, 0, 0, 7); g.fillStyle = '#4a0c22'; g.fill(); g.save(); g.clip(); g.fillStyle = '#ff6f8f'; g.beginPath(); g.ellipse(cx, my + ha * 0.86, lg * 0.7, ha * 0.6, 0, 0, 7); g.fill(); g.fillStyle = '#fff8e6'; n = 6; for (i = 0; i < n; i++) { x = cx - lg + (i + 0.5) / n * lg * 2; y = my - ha * Math.sqrt(Math.max(0, 1 - Math.pow((x - cx) / lg, 2))); g.beginPath(); g.moveTo(x - lg / n, y - 3 * k); g.lineTo(x, y + Math.min(15 * k, ha * 0.62)); g.lineTo(x + lg / n, y - 3 * k); g.fill(); } g.restore(); g.beginPath(); g.ellipse(cx, my, lg, ha, 0, 0, 7); g.stroke(); }
      // Un œil de plus par saccade. Chacun éclot en grossissant.
      n = Math.round(vif.yeux); while (pops.length < n) pops.push(t); pops.length = n; var haut = n > 5 ? Math.ceil(n / 2) : n > 2 ? Math.floor(n / 2) : n, re = (n === 1 ? 19 : n === 2 ? 15 : n < 5 ? 12.5 : 10) * k, rg = o.regard || [0, 0];
      for (i = 0; i < n; i++) { var ligne = i < haut ? 0 : 1, nb = ligne ? n - haut : haut, j = ligne ? i - haut : i; x = cx + (nb < 2 ? 0 : (j / (nb - 1) * 2 - 1) * Math.min(rx * 0.62, re * 1.12 * (nb - 1))); y = cy - ry * (n > 2 ? ligne ? 0.12 : 0.52 : 0.3) - v * 4 * k; a = borne((t - pops[i]) * 6, 0, 1); a *= 1 + 0.35 * Math.sin(a * Math.PI); var clin = o.ferme || Math.sin(t * 1.3 + i * 2.4) > 0.985; g.beginPath(); g.ellipse(x, y, re * a, re * a * (clin ? 0.12 : 1 + v * 0.12), 0, 0, 7); g.fillStyle = '#fffaf0'; g.fill(); g.lineWidth = trait * 0.8; g.stroke(); if (!clin && a > 0.5) { g.fillStyle = ENCRE; g.beginPath(); g.arc(x + rg[0] * re * 0.4, y + rg[1] * re * 0.4, re * 0.5 * a * (1 - 0.2 * v), 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x + rg[0] * re * 0.4 - re * 0.16, y + rg[1] * re * 0.4 - re * 0.18, re * 0.15, 0, 7); g.fill(); } }
    };
    return e;
  }

  // ---------- les pictogrammes des huit liens ----------
  var TRAITS = {
    grave: '<path d="M10 40l5-20h18l5 20z" fill="currentColor"/><path d="M18 19a6 6 0 1 1 12 0" fill="none" stroke="currentColor" stroke-width="4"/>',
    aigu: '<path d="M7 34C8 16 22 8 42 8c-4 4-5 7-4 11-4 0-6 2-7 6-4-1-7 1-8 5-4 0-8 1-16 4z" fill="currentColor"/>',
    long: '<path d="M6 20c10-8 26-8 36 0M10 20l-3 18M17 17l-2 21M24 16v22M31 17l2 21M38 20l3 18" fill="none" stroke="currentColor" stroke-width="4.4" stroke-linecap="round"/>',
    saccade: '<g fill="currentColor"><circle cx="13" cy="16" r="8"/><circle cx="34" cy="14" r="8"/><circle cx="24" cy="34" r="9"/></g><g fill="#fff1d6"><circle cx="14" cy="17" r="3"/><circle cx="35" cy="15" r="3"/><circle cx="25" cy="35" r="3.4"/></g>',
    rauque: '<path d="M24 4l4 12 11-6-5 12 12 4-12 4 5 12-11-6-4 12-4-12-11 6 5-12-12-4 12-4-5-12 11 6z" fill="currentColor"/>',
    souffle: '<path d="M8 40c1-10 2-18 5-24M15 41c0-12 2-22 6-31M23 41c0-12 1-22 4-32M31 41c1-11 0-21 3-29M39 40c0-9-1-17 2-24" fill="none" stroke="currentColor" stroke-width="4.4" stroke-linecap="round"/>',
    fort: '<path d="M4 24C8 8 40 8 44 24 40 42 8 42 4 24z" fill="currentColor"/><path d="M9 20l5 8 5-9 5 9 5-9 5 9 5-8M12 32l5-5 5 6 5-6 5 6 4-5" fill="none" stroke="#fff1d6" stroke-width="3" stroke-linejoin="round"/>',
    vague: '<path d="M5 14c6-7 12 7 19 0s13 7 19 0M5 25c6-7 12 7 19 0s13 7 19 0M5 36c6-7 12 7 19 0s13 7 19 0" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>',
  };
  function picto(cle) { return h('i.cri-picto', { 'aria-hidden': 'true', svg: '<svg viewBox="0 0 48 48">' + (TRAITS[cle] || TRAITS.fort) + '</svg>' }); }
  // Les huit liens entre le bruit et le corps, qui s'allument pendant qu'on crie.
  function Liens(classe) {
    var l = CriaturasGenes.LIENS.map(function (x) { return { cle: x.cle, e: h('li', {}, picto(x.cle), h('b', {}, x.bruit), h('span', {}, x.corps)), v: false }; }), e = h('ul.cri-liens' + (classe || ''), {}, l.map(function (x) { return x.e; }));
    e.peindre = function (a) { l.forEach(function (x) { var v = (a && a[x.cle] || 0) > 0.45; if (v !== x.v) { x.v = v; x.e.classList.toggle('cri-vif', v); } }); }; return e;
  }
  return { Ecoute: Ecoute, Ruban: Ruban, Bouille: Bouille, Liens: Liens, picto: picto, allumer: allumer, corpsDe: corpsDe, corpsDeGenes: corpsDeGenes };
})();
