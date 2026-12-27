// La Table vivante, côté écrans : le téléphone, qui est une case de la table, et la télé, qui montre toute la table vue de dessus.
// Le décor et la bestiole sont dans vivante-dessin.js, les règles partagées dans vivante-regles.js, les capteurs dans vivante-capteurs.js.
var Modules = window.Modules || {};
Modules.vivante = (function () {
  var R = VivanteRegles, D = VivanteDessin, borne = R.borne, PI = Math.PI, HIBOU = 240, CHUTE = 2600, ENCRE = '#1c0f24', CREME = '#fff4dc';
  function geste(v) { return agir({ type: 'jeu', v: v }); }
  function joueurDe(s, id) { return s.joueurs.filter(function (j) { return j.id === id; })[0]; }
  function nomDe(s, id) { var j = joueurDe(s, id); return j ? j.nom : 'quelqu’un'; }
  function deNom(n) { return (/^[aeiouyhàâéèêëîïôûAEIOUYHÀÂÉÈÊËÎÏÔÛ]/.test(n) ? 'd’' : 'de ') + n; }
  function lien(k) { return R.LIENS[((k % 4) + 4) % 4]; } // la couleur et le signe du pont qui mène au téléphone numéro k
  function virgule(x) { return String(x).replace('.', ',') + '\u00a0s'; }
  function lieuDe(s) { return R.LIEUX[s.monde ? s.monde.lieu : s.resultat && s.resultat.lieu || 'nappe']; }
  function teinte(s) { return s.phase === 'fin' || s.resultat && s.resultat.final ? '#ffc531' : s.resultat && s.resultat.duel && s.resultat.gagnant !== null ? R.BETES[s.resultat.gagnant].poil : lieuDe(s).teinte; }
  function vif(s) { return ['decompte', 'jeu', 'arret'].indexOf(s.phase) >= 0; }
  function ou(s) { return 'Traversée ' + Math.min(s.total, (s.resultat && !s.resultat.final ? s.resultat.manche : s.manche) + 1) + ' sur ' + s.total; }
  function boite(t, plus) { return h('span' + (plus || ''), {}, t); }

  // ---------- les images qui arrivent ----------
  // Vingt images par seconde, avec les à-coups du Wi-Fi. On les montre avec un dixième de seconde de retard : de quoi glisser de l'une à l'autre, et tous les téléphones restent ensemble.
  function Fil() {
    var l = [], d = null, RETARD = 110;
    return {
      raz: function () { l = []; d = null; }, dernier: function () { return l[l.length - 1] || null; },
      recevoir: function (T, la) { var e = la - T.t; T.p.forEach(function (p) { p.N = p.n.map(D.ouvrir); p.i = Math.floor(p.p / 10000 + 1e-9); }); if (l.length && T.t < l[l.length - 1].t) l = []; d = d === null || e < d || e > d + 1500 ? e : d + (e - d) * 0.02; l.push(T); if (l.length > 30) l.shift(); },
      // La piste numéro no à cet instant : { P : la dernière image, p : son compte, N(k) : le téléphone numéro k }.
      lire: function (no, la) {
        if (!l.length) return null; var t = la - d - RETARD, i = l.length - 1, a, b, u, der = l[i].p[no]; while (i > 0 && l[i].t > t) i--; a = l[i].p[no]; b = (l[i + 1] || l[i]).p[no]; if (!a || !b || !der) return null; u = l[i + 1] ? borne((t - l[i].t) / Math.max(1, l[i + 1].t - l[i].t), 0, 1) : 0;
        function N(k) { var j, x; for (x = 0; x < 2; x++) for (j = 0; j < (x ? b : der).N.length; j++) if ((x ? b : der).N[j].k === k) return (x ? b : der).N[j]; return null; }
        return { P: b, D: der, p: (Math.abs(b.p - a.p) > 6000 ? b.p : a.p + (b.p - a.p) * u) / 10000, N: N };
      } };
  }

  // ---------- les bruits ----------
  // Chaque téléphone fait ses propres bruits : les petits pas viennent donc de celui où elle marche.
  var Sons = (function () {
    var sortie = null, faits = {};
    function pret() { var c = Effets.contexte(); if (!c || location.pathname === '/tv' && !Son.actif) return null; if (!sortie || sortie.context !== c) { sortie = c.createGain(); sortie.gain.value = 0.9; Son.emettre(sortie); } return c; }
    function notes(l, v, forme) { var c = pret(); if (c) l.forEach(function (n) { Son.note(n[0], c.currentTime + n[1], n[2] || 0.22, v || 0.16, forme, sortie); }); }
    function glisse(f, g, d, v, forme, dans) { var c = pret(); if (!c) return; var t = c.currentTime + (dans || 0), o = c.createOscillator(), e = c.createGain(); o.type = forme || 'triangle'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(g, t + d); e.gain.setValueAtTime(0.0001, t); e.gain.linearRampToValueAtTime(v, t + 0.015); e.gain.exponentialRampToValueAtTime(0.0008, t + d); o.connect(e); e.connect(sortie); o.start(t); o.stop(t + d + 0.03); }
    function souffle(d, f, v, dans) { var c = pret(); if (!c) return; var n = Math.floor(c.sampleRate * d), b = c.createBuffer(1, n, c.sampleRate), x = b.getChannelData(0), i, s = c.createBufferSource(), k = c.createBiquadFilter(), g = c.createGain(); for (i = 0; i < n; i++) x[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / n); s.buffer = b; k.type = 'bandpass'; k.frequency.value = f; k.Q.value = 0.8; g.gain.value = v; s.connect(k); k.connect(g); g.connect(sortie); s.start(c.currentTime + (dans || 0)); }
    var B = {
      appel: function () { notes([[784, 0, 0.13], [1047, 0.12, 0.13], [1319, 0.24, 0.34]], 0.2, 'square'); },
      pont: function () { [523, 659, 784, 1047].forEach(function (f, i) { glisse(f * 0.98, f, 0.16, 0.2, 'triangle', i * 0.06); }); souffle(0.12, 900, 0.5); },
      saut: function () { glisse(330, 860, 0.2, 0.16, 'sine'); }, pas: function (n) { glisse(n ? 1150 : 940, n ? 760 : 640, 0.045, 0.085, 'sine'); },
      vacille: function () { [0, 0.13, 0.26, 0.39].forEach(function (t, i) { glisse(i % 2 ? 780 : 900, i % 2 ? 900 : 780, 0.12, 0.15, 'triangle', t); }); },
      tombe: function () { glisse(980, 130, 0.85, 0.2, 'triangle'); souffle(0.3, 260, 0.9, 0.85); }, remonte: function () { glisse(260, 520, 0.18, 0.13); glisse(330, 660, 0.18, 0.13, 'triangle', 0.16); },
      hibou: function () { [0, 0.42].forEach(function (t) { glisse(415, 330, 0.36, 0.26, 'sine', t); glisse(830, 660, 0.3, 0.05, 'sine', t); }); }, vent: function () { souffle(1.5, 620, 1.1); souffle(0.9, 1500, 0.5, 0.3); }, mange: function () { [0, 0.16, 0.32, 0.5, 0.66].forEach(function (t) { souffle(0.08, 1700, 0.9, t); }); },
      arrive: function () { [523, 659, 784, 1047, 784, 1047].forEach(function (f, i) { glisse(f, f * 1.003, i === 5 ? 0.6 : 0.16, 0.2, 'square', i * 0.12); }); }, part: function () { [0, 0.07, 0.16, 0.24].forEach(function (t, i) { souffle(0.12, 420 - i * 60, 0.8, t); }); }, non: function () { glisse(300, 210, 0.2, 0.16, 'square'); }, reveil: function () { glisse(520, 990, 0.16, 0.14); glisse(660, 1180, 0.2, 0.14, 'triangle', 0.14); },
    };
    return { jouer: function (nom, x, garde) { var t = performance.now(); if (garde && t - (faits[nom] || -1e9) < garde) return; faits[nom] = t; if (B[nom]) B[nom](x); } };
  })();

  // ---------- ce qui bouge sur la table ----------
  // La bestiole, ses petits, les ponts, le hibou et le vent, en coordonnées du grand décor : le même code peint un bout de table sur un téléphone, et toute la table sur la télé.
  function Troupe(no) {
    var trace = [], ponts = {}, rompus = [], chute = null, montee = 0;
    function humeur(q) { var P = q.P, m = q.N(P.i); if (P.e === 'dort') return 'dort'; if (P.h >= 0) return m && m.tient & 4 ? 'cache' : 'peur'; if (P.y >= 0) return 'cache'; return P.e === 'vacille' || P.e === 'attend' || P.v ? 'peur' : P.e === 'tombe' ? 'tombe' : P.e === 'mange' ? 'mange' : P.e === 'arrive' ? 'content' : 'normal'; }
    function etapes(a, b) { return [R.porte(a, a.s, 64), R.porte(b, b.e, 64)]; }
    return {
      raz: function () { trace = []; ponts = {}; rompus = []; chute = null; }, equipe: function (n) { no = n; },
      evenement: function (v, la) { if (v[0] === 'tombe') chute = { t: la, vide: v[3] === 'vide' }; if (v[0] === 'remonte') { chute = null; montee = la; } },
      // Les ponts d'abord, elle ensuite. Derrière elle, le pont se replie vers le téléphone où elle est : l'autre est déjà repris. aveugle : la nuit, on ne voit pas plus loin que sa lueur.
      peindre: function (g, q, la, lieu) {
        var P = q.P, t = la / 1000, o = R.point(q.N, q.p), m = humeur(q), i, k, a, b, l, c, e = 1, dx = 0, dy = 0, vus = {};
        q.D.N.forEach(function (n) { a = q.N(n.k - 1); if (!a || a.s === null || n.e === null) return; i = n.k <= P.i ? 1 - (q.p - n.k - 0.08) / 0.12 : 1; if (i <= 0) return; vus[n.k] = 1; l = etapes(a, n); c = lien(n.k)[0]; if (n.lien) { if (!ponts[n.k]) ponts[n.k] = { t: la, l: l, c: c }; ponts[n.k].l = l; i = 1 - borne(i, 0, 1); D.pont(g, [l[0][0] + (l[1][0] - l[0][0]) * i, l[0][1] + (l[1][1] - l[0][1]) * i], l[1], c, borne((la - ponts[n.k].t) / 320, 0.05, 1)); } else if (ponts[n.k]) { rompus.push(ponts[n.k]); ponts[n.k].t = la; delete ponts[n.k]; } });
        for (k in ponts) if (!vus[k]) delete ponts[k]; rompus = rompus.filter(function (x) { return la - x.t < 900; });
        rompus.forEach(function (x) { k = (la - x.t) / 900; g.save(); g.globalAlpha = 1 - k; g.translate(k * 260, -k * 90); D.pont(g, x.l[0], x.l[1], x.c, 1 - k * 0.6); g.restore(); });
        if (!o) return null; trace.push([la, q.p]); while (trace.length > 2 && la - trace[0][0] > 2600) trace.shift();
        if (lieu.famille && P.i >= 0) for (i = 3; i > 0; i--) { a = la - i * 470; b = q.p; for (k = trace.length - 1; k >= 0; k--) if (trace[k][0] <= a) { b = trace[k][1]; break; } b = Math.min(b, q.p - 0.05 * i); l = R.point(q.N, b) || null; if (l && Math.abs(q.p - b) < 1.6) D.petit(g, l.x, l.y, l.a, b * 9, l.z); }
        if (chute && P.e !== 'tombe') chute = null;
        if (chute) { k = la - chute.t; if (k < 850) { a = k / 850; dx = Math.cos(o.a) * 74 * a * (chute.vide ? 1 : 0.2); dy = Math.sin(o.a) * 74 * a * (chute.vide ? 1 : 0.2); D.bestiole(g, { x: o.x + dx, y: o.y + dy, a: o.a, z: 0, pas: 0, bete: R.BETES[no], humeur: 'tombe', chute: a, t: t }); return { o: o, m: m }; } if (k < 1500) return { o: o, m: m }; e = borne((k - 1500) / 700, 0.15, 1); m = 'peur'; }
        k = P.e === 'arrive' ? Math.abs(Math.sin(t * 7)) * 0.5 : o.z; D.bestiole(g, { x: o.x, y: o.y, a: P.e === 'arrive' ? o.a + Math.sin(t * 3.5) * 0.5 : o.a, z: k, pas: P.e === 'marche' && P.h < 0 && P.y < 0 ? q.p * 13 : 0, bete: R.BETES[no], humeur: m, t: t, taille: e });
        if (P.v && P.e === 'marche') for (i = 0; i < 3; i++) { a = o.a + PI + (i - 1) * 0.35; D.trait(g, [o.x + Math.cos(a) * 62, o.y + Math.sin(a) * 62, o.x + Math.cos(a) * 92, o.y + Math.sin(a) * 92], 6, 'rgba(255,255,255,.8)'); }
        if (P.g > 0 && P.e === 'marche') for (i = 0; i < 4; i++) { a = t * 3 + i * PI / 2; D.rond(g, o.x + Math.cos(a) * 66, o.y + Math.sin(a) * 60, 6, i % 2 ? '#ff5a8a' : '#ffc531'); }
        if (P.h >= 0) D.hibou(g, o.x, o.y, borne(1 - P.h / HIBOU, 0, 1), lieu.cendre); if (P.y >= 0) { a = q.N(P.i + 1); b = a && a.e !== null ? R.porte(a, a.e, -90) : [o.x, o.y]; D.vent(g, b[0], b[1], t, lieu.cendre); } return { o: o, m: m };
      } };
  }
  function lueur(g, x, y, r) { var d = g.createRadialGradient(x, y, r * 0.35, x, y, r); d.addColorStop(0, 'rgba(10,6,28,0)'); d.addColorStop(1, 'rgba(10,6,28,.62)'); return d; }

  // ---------- morceaux communs ----------
  function coeurs(n) { var l = []; for (var i = 0; i < 3; i++) l.push(h('i' + (i < n ? '.vv-plein' : ''), {}, '♥')); return h('span.vv-coeurs', { role: 'img', 'aria-label': n + (n > 1 ? ' cœurs' : ' cœur') }, l); }
  function etoiles(n) { var l = []; for (var i = 0; i < 3; i++) l.push(h('i' + (i < n ? '.vv-plein' : ''), {}, '★')); return h('span.vv-etoiles', { role: 'img', 'aria-label': n + (n > 1 ? ' étoiles' : ' étoile') }, l); }
  function voyage(s) { return h('div.vv-voyage', {}, (s.programme || []).map(function (p, i) { var fait = i < s.etoiles.length; return h('div' + (fait ? s.etoiles[i] ? '.vv-fait' : '.vv-rate' : ''), {}, h('span', {}, R.LIEUX[p].icone), h('small', {}, fait ? s.etoiles[i] ? '★★★'.slice(0, s.etoiles[i]) : 'dehors' : '')); })); }
  function verres(s) { return s.verres.length ? h('div.verres' + (s.verres.length > 3 ? '.vv-foule' : ''), {}, s.verres.map(function (v) { var j = joueurDe(s, v.id); return j ? h('div.verre' + (v.boit ? '' : '.gage'), {}, h('span.icone', {}, v.boit ? '🍺' : '🤸'), jetonJoueur(j), h('div', {}, h('b', {}, v.boit ? j.nom + ' boit ' + v.texte : j.nom), h('span', {}, v.boit ? v.motif : v.texte))) : null; })) : null; }
  function medailles(l, s) { return h('div.vv-medailles', {}, l.map(function (m) { var j = joueurDe(s, m.id); return j ? h('div', {}, h('span', {}, m.icone), h('div', {}, h('b', {}, j.nom), h('small', {}, m.nom + '\u00a0: ' + m.dit))) : null; })); }
  // Le geste, en trois dessins : poser, tendre, ne plus toucher.
  function dessin(n) {
    function tel(x, y, a, c) { return '<g transform="translate(' + x + ' ' + y + ') rotate(' + a + ')"><rect x="-19" y="-33" width="38" height="66" rx="7" fill="#1c0f24"/><rect x="-16" y="-30" width="32" height="60" rx="5" fill="' + c + '"/></g>'; }
    function signe(x, y) { return '<circle cx="' + x + '" cy="' + y + '" r="10" fill="#ffc531" stroke="#1c0f24" stroke-width="2"/><path transform="translate(' + x + ' ' + y + ')" d="M0-6.500l2 4.300 4.600.5-3.400 3.100 1 4.600L0 3.600-4.200 6l1-4.600-3.400-3.100 4.600-.5z" fill="#1c0f24"/>'; }
    function doigt(x, y, m) { return '<g transform="translate(' + x + ' ' + y + ') scale(' + m + ' 1)"><path d="M0 0c-5 0-7 4-6 8l5 26c1 7 8 12 16 10l14-3V22L8 14 6 5c-1-3-3-5-6-5z" fill="#ffd2ad" stroke="#1c0f24" stroke-width="2.500" stroke-linejoin="round"/></g>'; }
    var fond = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 92" aria-hidden="true"><rect width="150" height="92" rx="14" fill="#a8663a"/><path d="M0 30h150M0 61h150" stroke="#8f5430" stroke-width="2.500"/>', deux = tel(33, 46, 0, '#fff4e6') + tel(115, 46, 90, '#8fd06c');
    if (n === 1) return fond + deux + signe(43, 46) + signe(91, 46) + '<path d="M56 46h22" stroke="#fff4dc" stroke-width="3" stroke-dasharray="4 4"/><path d="M61 39l-7 7 7 7M73 39l7 7-7 7" fill="none" stroke="#fff4dc" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    if (n === 2) return fond + deux + '<path d="M50 46h34" stroke="#c98a4b" stroke-width="20" stroke-dasharray="6 2"/><path d="M50 36h34M50 56h34" stroke="#ffc531" stroke-width="3"/>' + signe(43, 46) + signe(91, 46) + doigt(41, 47, -1) + doigt(93, 47, 1) + '</svg>';
    return fond + tel(52, 46, 90, '#fff4e6') + '<g transform="translate(49 46)"><circle r="14" fill="#7a5cff" stroke="#4a34b8" stroke-width="2"/><circle cx="6" cy="-5" r="4.500" fill="#fff"/><circle cx="6" cy="5" r="4.500" fill="#fff"/><circle cx="7.500" cy="-5" r="2.200" fill="#1c0f24"/><circle cx="7.500" cy="5" r="2.200" fill="#1c0f24"/></g>' + doigt(112, 30, 1) + '<circle cx="119" cy="46" r="25" fill="none" stroke="#e0281c" stroke-width="6"/><path d="M102 29l34 34" stroke="#e0281c" stroke-width="6"/></svg>';
  }
  function lecon(court) { return h('ol.vv-lecon', {}, [['À ton nom, pose ton téléphone', 'Les deux ★ se font face, avec trois doigts entre les deux.'], ['Un doigt sur chaque ★, ensemble', 'Le pont se tend. À deux mains, ou à deux joueurs.'], ['Elle est dessus\u00a0? N’y touche plus', 'Quand elle l’a quitté, reprends ton téléphone.']].map(function (x, i) { return h('li', {}, h('span', { svg: dessin(i + 1) }), h('div', {}, h('b', {}, x[0]), court ? null : h('small', {}, x[1]))); })); }
  function veilleur(lire) { // en pleine traversée, plus rien depuis 3 secondes alors que la connexion semble ouverte : on la relance
    var vu = Date.now(), m = setInterval(function () { var s = lire(); if (s.phase !== 'jeu' || s.pause || document.hidden) { vu = Date.now(); return; } if (Date.now() - vu > 3000) { vu = Date.now() + 2000; if (window.LAIP_reconnecter) window.LAIP_reconnecter(); } }, 500);
    return { vu: function () { vu = Math.max(vu, Date.now()); }, fin: function () { clearInterval(m); } };
  }

  // ---------- téléphone ----------
  function telephone(s0, live, outils) {
    var moi = outils.moi, S = s0, fil = Fil(), troupe = Troupe(0), vivant = true, cle = '', vues = {}, plein = null, compteur = null, garde = veilleur(function () { return S; }), n = Date.now() % 1e9;
    var doigts = {}, touches = {}, dits = {}, noeudVu = '', dernierPas = 0, remue = false, enLair = false, dite = 0, annoncer = null, libre = -1e9, morceaux = null, decor = null, decorCle = '', taille = '', M = { mode: '' }, vu = {}, finesse = Math.min(2, window.devicePixelRatio || 1);
    var toile = h('canvas.vv-toile'), g = toile.getContext('2d'), cadre = h('div.vv-cadre'), score = h('div.vv-score'), centre = h('div.vv-centre', { role: 'status' }), dit = h('p.vv-dit', { role: 'status' }), voile = h('div.vv-voile');
    var P = [R.D, R.B, R.G].map(function (c) { var signe = h('b'), nom = h('small'), e = h('div.vv-porte.vv-c' + c, { 'aria-hidden': 'true' }, h('i'), signe, nom); e.signe = signe; e.nom = nom; e.cote = c; return e; });
    var bonbon = bouton('button.vv-outil.vv-bonbon', function () { Effets.vibrer('touche'); geste({ b: 1 }); }), place = bouton('button.vv-outil', function () { Effets.vibrer('touche'); geste({ c: 1 }); }), reprise = Reprise.bouton('.vv-outil.vv-reprise'); remplir(place, '🔄 Pas la place\u00a0?');
    var el = h('main.vv-tel', {}, toile, cadre, P, centre, dit, h('div.vv-tete', {}, score, Pause.bouton(), h('button.croix', { type: 'button', 'aria-label': 'Menu de la partie', onclick: menu }, '≡')), h('div.vv-outils', {}, bonbon, place, reprise), voile);
    function bouton(q, f) { var b = h(q, { type: 'button' }); b.addEventListener('pointerdown', function (e) { e.stopPropagation(); }); b.addEventListener('click', function (e) { e.preventDefault(); f(); }); return b; }

    // ----- où suis-je ? -----
    // dehors : j'arrive en cours de route. main : je suis dans une main, libre. petits : ses petits marchent encore sur moi. appel : on m'attend sur la table. refaire : mon pont a lâché. pose : relié, elle arrive. porte : elle est sur moi.
    function lire() {
      var T = fil.dernier(), m = { mode: 'dehors' }, e, p; if (!S.monde || !T) return m; e = S.monde.equipes.reduce(function (a, l, i) { return l.indexOf(moi.id) >= 0 ? i : a; }, -1); p = T.p[e]; if (!p) return m;
      m = { mode: 'main', no: e, P: p, file: p.f.indexOf(moi.id) }; p.N.forEach(function (x) { if (x.id === moi.id && (x.k >= p.i || x.k === p.i - 1 && p.t >= 0)) m.n = x; }); if (!m.n) return m;
      p.N.forEach(function (x) { if (x.k === m.n.k - 1) m.avant = x; if (x.k === m.n.k + 1) m.apres = x; }); m.mode = m.n.k < p.i ? 'petits' : m.n.k === p.i ? 'porte' : m.n.lien ? 'pose' : m.n.tient & 8 ? 'refaire' : 'appel'; return m;
    }
    // Mes portes du moment : de quel côté, leur couleur, et avec qui. q : le numéro que comprend le PC.
    function portes() {
      var l = [], x = M.n; if (!x) return l; if (x.e !== null && x.k > M.P.i) l.push({ c: x.e, q: 1, l: lien(x.k), lien: x.lien, id: M.avant && M.avant.id, autre: M.avant && M.avant.tient & 2 }); if (x.s !== null) l.push({ c: x.s, q: 2, l: lien(x.k + 1), lien: !!(M.apres && M.apres.lien), id: M.apres && M.apres.id, autre: M.apres && M.apres.tient & 1 });
      if (x.leurre >= 0 && !x.lien) l.push({ c: x.leurre, q: 4, l: R.LIENS[x.signe], id: null }); return l;
    }

    // ----- les doigts -----
    // Une porte se touche de loin : tout le milieu de son bord compte. Ailleurs, le doigt est posé sur elle.
    function cote(x, y) { var w = el.clientWidth, k = el.clientHeight, a = Math.min(140, w * 0.36), d = Math.abs(y - k / 2) < Math.min(190, k * 0.3); return k - y < 170 && Math.abs(x - w / 2) < Math.min(150, w * 0.34) ? R.B : d && x < a ? R.G : d && w - x < a ? R.D : null; }
    function voulus() {
      var v = {}, l = portes(), k; function un(c) { var q = 3; l.forEach(function (p) { if (p.c === c) q = p.q; }); v[q] = 1; if (M.P && M.P.h >= 0) v[3] = 1; } // sous le hibou, toute la main compte
      for (k in doigts) un(cote(doigts[k].x, doigts[k].y)); for (k in touches) if (touches[k]) un(+k); return v;
    }
    function envoyer() {
      var joue = S.phase === 'jeu' && !S.pause, v = joue ? voulus() : {}, t = performance.now(), k = M.n ? M.n.k + ',' + M.n.e + ',' + M.n.s : ''; if (k !== noeudVu) { noeudVu = k; dits = {}; } // un nouveau rôle : le PC a tout oublié
      for (var q = 1; q < 5; q++) { if (v[q] && t - (dits[q] || -1e9) > 600) { dits[q] = t; geste({ p: q, o: 1, n: ++n }); } else if (!v[q] && dits[q]) { delete dits[q]; if (joue) geste({ p: q, o: 0, n: ++n }); } } vu.tient = v; return v;
    }
    function compter() { return Object.keys(doigts).filter(function (k) { return doigts[k].doigt; }); }
    el.addEventListener('pointerdown', function (e) {
      if (e.target.closest && e.target.closest('button, .vv-voile')) return; var r = el.getBoundingClientRect(); doigts[e.pointerId] = { x: e.clientX - r.left, y: e.clientY - r.top, t: performance.now(), doigt: e.pointerType === 'touch' }; e.preventDefault(); try { if (el.releasePointerCapture && e.target.hasPointerCapture && e.target.hasPointerCapture(e.pointerId)) e.target.releasePointerCapture(e.pointerId); } catch (x) { /* vieux navigateur */ }
      M = lire(); envoyer(); peindre(); if (S.phase === 'jeu') Effets.vibrer('touche');
    });
    function bouge(e) { var d = doigts[e.pointerId]; if (!d) return; var r = el.getBoundingClientRect(); d.x = e.clientX - r.left; d.y = e.clientY - r.top; }
    function leve(e) { if (!doigts[e.pointerId]) return; delete doigts[e.pointerId]; envoyer(); peindre(); }
    // Un téléphone oublie parfois de dire qu'un doigt s'est levé. Le compte des doigts vraiment posés, lui, est toujours juste : on lâche les plus anciens.
    function recompter(e) { var reste = e.touches.length; setTimeout(function () { var l = compter().sort(function (a, b) { return doigts[a].t - doigts[b].t; }); while (l.length > reste) delete doigts[l.shift()]; }, 60); }
    function toucher(e) { // garde la page immobile : ni zoom, ni loupe, ni retour en arrière quand on part du bord
      if (e.cancelable && S.phase !== 'annonce' && !(e.target.closest && e.target.closest('button, .vv-voile, .voile'))) e.preventDefault(); recompter(e);
    }
    el.addEventListener('touchstart', toucher, { passive: false }); el.addEventListener('touchmove', function (e) { if (e.cancelable && vif(S) && !(e.target.closest && e.target.closest('.vv-voile'))) e.preventDefault(); }, { passive: false });
    function lacher() { doigts = {}; touches = {}; envoyer(); } function cacher() { if (document.hidden) lacher(); }
    function clavier(e) { var k = { ArrowRight: R.D, ArrowDown: R.B, ArrowLeft: R.G, ' ': 9 }[e.key]; if (k === undefined || document.querySelector('.feuille') || !vif(S)) return; e.preventDefault(); if (e.repeat) return; touches[k] = e.type === 'keydown'; envoyer(); peindre(); }
    [['pointermove', bouge], ['pointerup', leve], ['pointercancel', leve], ['touchend', recompter], ['touchcancel', recompter], ['blur', lacher], ['keydown', clavier], ['keyup', clavier], ['resize', mesurer]].forEach(function (x) { window.addEventListener(x[0], x[1]); }); document.addEventListener('visibilitychange', cacher);

    // ----- ce que sent le téléphone -----
    var sentir = VivanteCapteurs.Pose(function (b, l) { if (b) remue = true; enLair = !!l; if (S.phase === 'jeu' && !S.pause) geste({ m: b, l: l }); peindre(); });
    function mouvement(e) { var a = e.accelerationIncludingGravity, p = Capteurs.pesanteur; if (!a || a.x === null || !Capteurs.branche || Reprise.dit.mouvement === false) return; if (!dite) { dite = 1; geste({ m: 0, l: enLair ? 1 : 0 }); } p = p || [a.x, a.y, a.z]; sentir(performance.now(), p[0], p[1], p[2], Capteurs.agite || 0); }
    window.addEventListener('devicemotion', mouvement);
    Reprise.suivre(function () { return S.phase !== 'fin' ? ['mouvement'] : []; });
    function capteurs() { return Capteurs.actif && Reprise.dit.mouvement !== false; }

    // ----- la page, et ce qu'on y peint -----
    function mesurer() {
      var w = Math.round(el.clientWidth || innerWidth), k = Math.round(el.clientHeight || innerHeight), t = w + 'x' + k; if (!w || !k || t === taille || document.body.classList.contains('reagit')) return; taille = t; toile.width = Math.round(w * finesse); toile.height = Math.round(k * finesse); decorCle = ''; geste({ w: w, h: k }); }
    function fenetre() { // mon morceau du grand décor, repeint seulement quand je change de place
      var x = M.n, k = x ? D.empreinte(x, S.monde.lieu, toile.width, toile.height) + S.monde.rang : ''; if (k === decorCle) return decor; decorCle = k; if (!x) return null; x = Object.assign({}, x, { w: el.clientWidth, h: el.clientHeight }); decor = D.fenetre(x, S.monde.lieu, finesse, S.monde.rang + 1); return decor;
    }
    function effondrer() { if (!decor || !decor.width) return; var l = [], i, j, a = 4, b = Math.round(a * toile.height / toile.width); for (j = 0; j < b; j++) for (i = 0; i < a; i++) l.push([i, j, Math.random() * 420 + (Math.abs(i - 1.5) + Math.abs(j - b / 2)) * 25, Math.random() * 2 - 1]); morceaux = { t: performance.now(), l: l, a: a, b: b, image: decor }; }
    function tourner() {
      if (!vivant) return; requestAnimationFrame(tourner); if (document.hidden) return; var la = performance.now(), w = toile.width, k = toile.height, q, x = M.n, f, i;
      if (morceaux && la - morceaux.t < 1150) { g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#1c0f24'; g.fillRect(0, 0, w, k); var tw = w / morceaux.a, th = k / morceaux.b; morceaux.l.forEach(function (m) { i = borne((la - morceaux.t - m[2]) / 480, 0, 1); if (i >= 1) return; g.save(); g.translate((m[0] + 0.5) * tw, (m[1] + 0.5) * th); g.rotate(m[3] * i); g.scale(1 - i, 1 - i); g.drawImage(morceaux.image, m[0] * tw, m[1] * th, tw, th, -tw / 2, -th / 2, tw + 1, th + 1); g.restore(); }); return; } morceaux = null;
      if (!x || !S.monde) return; q = fil.lire(M.no, la); f = fenetre(); g.setTransform(1, 0, 0, 1, 0, 0); if (f) g.drawImage(f, 0, 0); if (!q) return;
      g.setTransform(finesse, 0, 0, finesse, w / 2, k / 2); g.rotate(-x.r * PI / 2); g.translate(-x.x, -x.y); troupe.equipe(M.no); var o = troupe.peindre(g, q, la, lieuDe(S));
      if (S.monde.lieu === 'nuit' && o) { g.setTransform(finesse, 0, 0, finesse, w / 2, k / 2); i = R.local(x, o.o.x, o.o.y); g.fillStyle = lueur(g, i[0], i[1], 420); g.fillRect(-w, -k, w * 2, k * 2); }
      if (o && S.phase === 'jeu' && !S.pause && M.mode === 'porte' && q.P.e === 'marche' && q.P.h < 0 && q.P.y < 0) { i = Math.floor(q.p * 26); if (i !== dernierPas) { dernierPas = i; Sons.jouer('pas', i & 1, 70); } }
    }
    requestAnimationFrame(tourner);

    // ----- les mots -----
    function ecrire(e, t) { if (e.vu !== t) { e.vu = t; e.textContent = t; } }
    function signe(p) { return h('i.vv-signe', { style: '--c:' + p.l[0] }, p.l[1]); }
    // Ce que dit le milieu de l'écran : [classe, gros, dessous], ou rien. Une seule chose à la fois.
    function message(l, v) {
      var m = M.mode, p = M.P, nuit = S.monde && S.monde.lieu === 'nuit', e, s, x; if (S.phase === 'arret') return null; if (m === 'dehors') return ['vv-calme', 'Tu regardes', 'Tu entres à la prochaine traversée.']; if (p.s) return ['vv-calme', 'On attend un téléphone', 'Il en faut au moins deux pour un pont.'];
      if (m === 'main') { x = performance.now() - libre < 3200; return x ? ['vv-or', 'REPRENDS-MOI\u00a0!', 'Elle est passée.'] : M.file === 0 ? ['vv-main', 'Tu es le prochain', 'Tiens-moi prêt, près de la table.'] : ['vv-main', 'Garde-moi en main', M.file > 0 ? (M.file === 1 ? 'Encore un téléphone' : 'Encore ' + M.file + ' téléphones') + ' avant toi.' : '']; }
      if (m === 'petits') return ['vv-haut vv-rouge', 'ATTENDS LES PETITS\u00a0!', 'Ne me soulève pas encore.']; e = l.filter(function (q) { return q.q === 1; })[0]; s = l.filter(function (q) { return q.q === 2; })[0];
      if (m === 'appel' || m === 'refaire') {
        if (v[1] && e && !e.autre) return ['vv-or', 'Garde ce doigt posé\u00a0!', [e.l[1] + ' Un autre doigt sur la porte ', deNom(nomDe(S, e.id)), '.']]; if (e && e.autre && !v[1]) return ['vv-or', 'TOUCHE ' + (nuit ? 'LA BONNE PORTE' : e.l[1]) + '\u00a0!', nomDe(S, e.id) + ' a déjà le doigt dessus.'];
        if (m === 'refaire') return ['vv-rouge', 'PONT À REFAIRE\u00a0!', 'Un doigt sur chaque ' + e.l[1] + ', en même temps.'];
        if (enLair || !remue && capteurs()) return ['vv-appel', 'À TOI\u00a0!', nuit ? 'Pose-moi\u00a0: la porte de la même couleur contre celle ' + deNom(nomDe(S, e.id)) + '.' : [boite('Pose ma porte '), signe(e), boite(' contre celle ' + deNom(nomDe(S, e.id)) + '.')]];
        return ['vv-appel', capteurs() ? 'ET MAINTENANT…' : 'À TOI\u00a0!', nuit ? 'La bonne porte contre celle ' + deNom(nomDe(S, e.id)) + ', puis un doigt sur chacune, ensemble.' : [capteurs() ? null : boite('Pose-moi ' + e.l[1] + ' contre ' + e.l[1] + ', trois doigts entre les deux. Puis '), boite((capteurs() ? 'Un' : 'un') + ' doigt sur chaque '), signe(e), boite(' en même temps.')]];
      }
      if (m === 'porte') {
        if (p.h >= 0) return ['vv-haut vv-rouge', 'CACHE-LA\u00a0!', S.monde.lieu === 'volcan' ? 'Une main sur elle, les cendres tombent\u00a0!' : 'Une main sur elle, le hibou plonge\u00a0!'];
        if (p.e === 'dort') return M.apres ? S.monde.premiere ? ['vv-haut', 'Elle dort', S.monde.equipes[M.no].length > 2 ? 'Tendez deux ponts pour la réveiller.' : 'Tendez un pont pour la réveiller.'] : ['vv-haut', 'Elle se réveille…', ''] : ['vv-haut', 'Pose-moi au milieu', 'Écran vers le haut. Je suis le premier.'];
        if (s && !s.lien && !v[2] && s.autre) return ['vv-haut vv-or', 'TOUCHE ' + s.l[1] + '\u00a0!', nomDe(S, s.id) + ' a déjà le doigt dessus.']; if (p.e === 'vacille') return ['vv-haut vv-rouge', 'AU BORD DU VIDE\u00a0!', 'Le pont, vite\u00a0!']; if (p.e === 'attend') return ['vv-haut vv-rouge', 'Elle attend son pont', s ? 'Un doigt sur chaque ' + s.l[1] + '.' : ''];
        if (p.y >= 0) return ['vv-haut vv-rouge', S.monde.lieu === 'volcan' ? 'LE PONT BRÛLE\u00a0!' : 'LE PONT S’ENVOLE\u00a0!', 'Un doigt sur chaque porte, vite.']; if (p.e === 'tombe' || p.e === 'arrive') return null; return M.n.fin ? ['vv-haut vv-or', 'Elle est chez elle\u00a0!', ''] : ['vv-haut', 'Ne me soulève pas', p.e === 'mange' ? 'Elle mange son bonbon.' : ''];
      }
      return s && !s.lien && s.autre && !v[2] ? ['vv-or', 'TOUCHE ' + s.l[1] + '\u00a0!', nomDe(S, s.id) + ' a déjà le doigt dessus.'] : ['vv-haut', M.n.fin ? 'Sa maison est ici' : 'Posé\u00a0!', 'Elle arrive. Ne me bouge plus.'];
    }
    function peindre() {
      M = lire(); var v = vu.tient || {}, joue = vif(S) && !!M.P, l = joue ? portes() : [], x, k, m = joue || S.phase === 'jeu' ? message(l, v) : null, p = M.P, nuit = S.monde && S.monde.lieu === 'nuit', chaud = joue && ['appel', 'refaire'].indexOf(M.mode) >= 0, e1 = l.filter(function (q) { return q.q === 1; })[0];
      P.forEach(function (e) {
        x = l.filter(function (q) { return q.c === e.cote; })[0]; k = !x ? '' : (x.lien ? 'vv-ouverte' : 'vv-attend') + (v[x.q] && !x.lien ? ' vv-tenue' : ''); if (e.k !== k) { e.k = k; e.className = 'vv-porte vv-c' + e.cote + (k ? ' vv-la ' + k : ''); } if (!x) return; if (e.t !== x.l[0]) { e.t = x.l[0]; e.style.setProperty('--c', x.l[0]); } ecrire(e.signe, x.l[1]);
        ecrire(e.nom, x.lien || nuit && x.q !== 2 ? '' : v[x.q] && !x.autre ? 'L’autre porte, vite\u00a0!' : x.id ? nomDe(S, x.id) : '');
      });
      k = !joue ? '' : M.mode === 'main' && morceaux ? 'chute' : M.mode; if (vu.mode !== k) { vu.mode = k; el.setAttribute('data-m', k || 'rien'); } k = !joue ? '' : chaud && e1 ? nuit && M.mode === 'appel' ? '#fff4dc' : e1.l[0] : M.mode === 'porte' && (p.h >= 0 || p.e === 'vacille' || p.e === 'attend') ? '#ff3b30' : ''; if (cadre.c !== k) { cadre.c = k; cadre.className = 'vv-cadre' + (k ? ' vv-la' : ''); if (k) cadre.style.setProperty('--c', k); }
      k = m ? JSON.stringify([m[0], m[1], M.mode, e1 && e1.id, l.map(function (q) { return q.c; }).join(), typeof m[2] === 'string' ? m[2] : m[2].length]) : ''; if (vu.message !== k) { vu.message = k; centre.className = 'vv-centre' + (m ? ' ' + m[0] : '') + [R.D, R.G].map(function (c) { return l.some(function (q) { return q.c === c; }) ? ' vv-bord' + c : ''; }).join(''); remplir(centre, m ? [M.mode === 'main' ? h('span.pion.vv-moi', { style: '--c:' + moi.couleur }, moi.emoji) : null, h('b', {}, m[1]), m[2] && m[2].length ? h('small', {}, m[2]) : null] : null); }
      k = joue && M.mode === 'porte' && p.e === 'marche' && p.h < 0 && p.y < 0 && p.b > 0 && !M.n.fin && S.phase === 'jeu' ? p.b : 0; if (vu.bonbon !== k) { vu.bonbon = k; bonbon.style.display = k ? '' : 'none'; if (k) remplir(bonbon, '🍬 Bonbon ×' + k); } k = joue && M.mode === 'appel' && S.phase === 'jeu' ? 1 : 0; if (vu.place !== k) { vu.place = k; place.style.display = k ? '' : 'none'; } peindreScore();
    }
    function peindreScore() {
      var p = M.P, T = fil.dernier(), k, i; if (!S.monde || !T) { if (vu.score !== '-') { vu.score = '-'; remplir(score, h('b', {}, S.nomJeu)); } return; } p = p || T.p[0]; i = Math.min(S.monde.ponts, p.i); k = [p.c, i, S.monde.duel, T.p.map(function (q) { return q.i; }).join()].join('|'); if (k === vu.score) return; vu.score = k;
      if (S.monde.duel) remplir(score, T.p.map(function (q, no) { return h('div.vv-course' + (no === M.no ? '.vv-nous' : ''), { style: '--c:' + R.BETES[no].poil }, h('i', { style: 'width:' + Math.round(q.i / S.monde.ponts * 100) + '%' }), h('small', {}, no === M.no ? 'Vous' : 'Eux')); })); else remplir(score, coeurs(p.c), h('div.vv-course', { style: '--c:' + R.BETES[0].poil }, h('i', { style: 'width:' + Math.round(i / S.monde.ponts * 100) + '%' }), h('small', {}, '🏠 ' + (S.monde.ponts - i))));
    }
    function eclat(ton, t, ms) { clearTimeout(annoncer); ecrire(dit, t || ''); dit.className = 'vv-dit' + (t ? ' vv-' + ton : ''); annoncer = setTimeout(function () { ecrire(dit, ''); dit.className = 'vv-dit'; }, ms || 1300); }
    function quand(v) {
      var q = v[0], a = v[2] === moi.id, b = v[3] === moi.id, ici = M.mode === 'porte' || M.mode === 'petits', t = performance.now(); if (v[1] !== M.no) return; troupe.evenement(v, t);
      if (q === 'appel' && a) { remue = false; morceaux = null; libre = -1e9; Effets.vibrer('alerte'); sonner(); } if (q === 'change' && a) { Effets.vibrer('touche'); eclat('neutre', 'Autre place\u00a0!'); }
      if ((q === 'pont' || q === 'refait') && (a || b)) { Effets.vibrer('bien'); Sons.jouer('pont'); eclat('bien', q === 'refait' ? 'Pont retendu\u00a0!' : a ? 'PONT\u00a0! ' + virgule(v[4]) : 'PONT\u00a0!'); } if (q === 'vacille') { if (a) { Effets.vibrer('alerte'); Sons.jouer('appel'); } if (b) { Effets.vibrer('peur'); Sons.jouer('vacille'); } }
      if (q === 'sauvee' && a) eclat('or', 'Sauvée de justesse\u00a0!', 1600); if (q === 'tombe') { if (ici) Sons.jouer('tombe'); if (a) { Effets.vibrer('peine'); eclat('mal', v[3] === 'vide' ? 'Trop tard…' : v[3] === 'petit' ? 'Un petit était encore là\u00a0!' : 'Tu m’as soulevé trop tôt\u00a0!', 2200); } else if (ici) eclat('mal', 'Elle tombe\u00a0!', 1800); }
      if (q === 'remonte' && ici) Sons.jouer('remonte'); if (q === 'saute' && (ici || a)) Sons.jouer('saut'); if (q === 'reveil' && a) Sons.jouer('reveil'); if (q === 'part' && a) { libre = t; effondrer(); Sons.jouer('part'); Effets.vibrer('bien'); }
      if (q === 'hibou' && a) { Effets.vibrer('alerte'); Sons.jouer('hibou'); } if (q === 'cachee' && a) { Effets.vibrer('bien'); eclat('bien', 'Bien cachée\u00a0!'); } if (q === 'vue' && a) { Effets.vibrer('rate'); eclat('mal', 'Elle a peur, elle file\u00a0!', 1700); } if (q === 'vent' && (a || b)) { Effets.vibrer('alerte'); Sons.jouer('vent'); }
      if (q === 'mange' && a) Sons.jouer('mange'); if (q === 'arrive') { if (a) Sons.jouer('arrive'); Effets.vibrer('fin'); } if (q === 'deplace' && a) { Effets.vibrer('rate'); eclat('mal', 'Tu m’as bougé\u00a0: pont à refaire'); } if (q === 'repeche' && a) { Effets.vibrer('alerte'); eclat('neutre', 'Pose-moi au milieu, elle est sur moi', 2600); }
      if (q === 'faux' && a) { Effets.vibrer('rate'); Sons.jouer('non'); eclat('mal', 'Pas la bonne couleur'); } if (q === 'bouge' && a) { Sons.jouer('non'); eclat('mal', 'Déplace-moi d’abord, porte contre porte', 1800); } if (q === 'plat' && a) { Sons.jouer('non'); eclat('mal', 'Pose-moi à plat', 1500); }
    }
    // Le téléphone appelé sonne jusqu'à ce qu'on le prenne : trois fois au plus.
    function sonner(k) { if (!vivant || S.phase !== 'jeu' || k && (lire().mode !== 'appel' || remue)) return; Sons.jouer('appel'); if (k) Effets.vibrer('alerte'); if ((k || 0) < 2) setTimeout(function () { sonner((k || 0) + 1); }, 1700); }
    var tic = setInterval(function () { if (S.phase === 'jeu') { M = lire(); envoyer(); peindre(); } reprise.voir(S.phase === 'annonce' || S.phase === 'fin'); }, 80);

    // ----- les cartes -----
    function jePret() { var j = joueurDe(S, moi.id); return vu.pret === S.cle || !!(j && j.pret); }
    function pret(t) { return bouton2(h('button.principal', { type: 'button' }, t), function (b) { b.disabled = true; vu.pret = S.cle; if (!Son.actif && !(live && live.teles) && S.hote === moi.id) Son.ouvrir(true); agir({ type: 'pret' }); cle = ''; peindreCarte(); }); }
    function bouton2(e, f) { e.addEventListener('click', function () { f(e); }); return e; }
    function attendre() { var l = S.joueurs.filter(function (j) { return !j.bot && j.connecte && !j.pret && j.id !== moi.id; }); return h('p.vv-ok', {}, h('b', {}, '✓ Prêt\u00a0!'), l.length ? ' On attend ' + (l.length > 3 ? l.length + ' joueurs' : l.map(function (j) { return j.nom; }).join(l.length === 2 ? ' et ' : ', ')) + '.' : ' C’est parti…'); }
    function besoin() { return Capteurs.possible() && !Capteurs.branche && Reprise.dit.mouvement !== false && 'ontouchstart' in window; }
    function essai() {
      if (jePret()) return attendre(); if (!besoin()) return pret('Je suis prêt');
      return [bouton2(h('button.principal', { type: 'button' }, '📳 Activer les gestes'), function (b) { b.disabled = true; b.textContent = 'Réponds «\u00a0Autoriser\u00a0»'; if (!Son.actif && !(live && live.teles) && S.hote === moi.id) Son.ouvrir(true); Reprise.demander(['mouvement']).then(function () { cle = ''; peindreCarte(); }); }), h('p.note', {}, 'Ton téléphone sentira qu’on le pose et qu’on le soulève.'), bouton2(h('button.lien', { type: 'button' }, 'Jouer sans'), function () { Reprise.laisser(['mouvement']); cle = ''; peindreCarte(); })];
    }
    function debut() { // qui pose le premier téléphone, et où
      var no = S.monde.equipes.reduce(function (a, l, i) { return l.indexOf(moi.id) >= 0 ? i : a; }, 0), id = S.monde.premiers[no]; return h('p.vv-place', {}, id === moi.id ? [h('b', {}, 'Tu commences.'), ' Pose ton téléphone au milieu de la table.'] : [h('b', {}, nomDe(S, id)), ' commence, au milieu ' + (S.monde.duel ? 'de votre moitié de table.' : 'de la table.')]);
    }
    function airdrop() { return h('details.vv-airdrop', {}, h('summary', {}, 'Et AirDrop, entre deux iPhone\u00a0?'), h('p', {}, 'Il ne se propose que si les hauts des deux téléphones se touchent presque. Ce jeu ne met jamais deux hauts face à face. Si un écran de partage s’ouvre quand même, ferme-le\u00a0: rien n’est envoyé sans ton accord.'), h('p', {}, 'Pour être tranquille\u00a0: Réglages, Général, AirDrop, puis coupe «\u00a0Rapprocher les appareils\u00a0».')); }
    function equipe() { var no = S.monde.equipes.reduce(function (a, l, i) { return l.indexOf(moi.id) >= 0 ? i : a; }, -1), B = R.BETES[no]; if (!S.monde.duel || !B) return null; return h('p.vv-equipe', { style: '--c:' + B.poil }, h('b', {}, 'Équipe ' + B.nom), ' avec ' + S.monde.equipes[no].filter(function (id) { return id !== moi.id; }).map(function (id) { return nomDe(S, id); }).join(', ') + '. Votre bestiole doit rentrer avant l’autre.' + (S.monde.vaut > 1 ? ' Cette traversée vaut deux points.' : '')); }
    function couvrir() {
      var r = S.resultat, x = r && r.lignes && r.lignes[moi.id], Li = lieuDe(S), c;
      if (S.phase === 'annonce' && S.manque) return h('div.vv-carte', {}, h('h1', {}, 'Il manque des téléphones'), h('p', {}, 'Il en faut au moins deux pour tendre un pont. La partie repart dès que quelqu’un revient.'));
      if (S.phase === 'annonce') return h('div.vv-carte', {}, h('p.vv-ou', {}, ou(S)), h('h1', {}, h('span', {}, Li.icone + ' '), Li.nom), S.monde.premiere ? lecon() : h('p.vv-regle', {}, Li.regle), equipe(), debut(), essai(), S.monde.premiere ? airdrop() : null);
      if (S.phase === 'bilan' && r && r.final) { var m = r.medailles.filter(function (q) { return q.id === moi.id; }); return h('div.vv-carte', {}, h('h1', {}, r.titre), h('p', {}, r.sousTitre), r.record ? h('p.vv-record', {}, '🏅 Record battu\u00a0! Avant\u00a0: ' + pluriel(r.record.avant, 'étoile')) : null, m.length ? h('div.vv-miennes', {}, m.map(function (q) { return h('div', {}, h('span', {}, q.icone), h('b', {}, q.nom), h('small', {}, q.dit)); })) : x && !x.neutre ? h('p.vv-geste', {}, 'Toi, tu ' + tutoyer(x.texte) + '.') : null, offrir(), jePret() ? attendre() : pret('Voir la fin')); }
      if (S.phase === 'bilan') return h('div.vv-carte', {}, h('p.vv-ou', {}, ou(S)), r.duel ? h('div.vv-points', {}, r.points.map(function (q, i) { return h('b', { style: '--c:' + R.BETES[i].poil }, String(q)); })) : etoiles(r.etoiles), h('h1', {}, r.titre), h('p', {}, r.sousTitre), x && x.ponts ? h('p.vv-geste', {}, 'Toi\u00a0: ' + pluriel(x.ponts, 'pont') + ', le plus rapide en ' + virgule(x.meilleur) + '.') : null, x && x.record ? h('p.vv-record', {}, '🏅 Ton nouveau record\u00a0!') : null, offrir(), jePret() ? attendre() : pret(S.manche >= S.total ? 'Voir le bilan' : 'Traversée suivante'));
      if (S.phase === 'fin') { c = (S.classement || []).filter(function (q) { return q.id === moi.id; })[0]; return h('div.vv-carte', {}, h('h1', {}, S.parole), S.etoiles.length && !S.points ? voyage(S) : null, c ? h('p.vv-geste', {}, 'Toi, tu ' + tutoyer(c.lecon) + '.') : null, S.hote === moi.id ? h('button.principal', { type: 'button', onclick: function () { agir({ type: 'rejouer' }); } }, 'Nouveau voyage') : h('p.attente', {}, 'L’hôte peut relancer un voyage.'), h('button.lien', { type: 'button', onclick: function () { agir({ type: 'quitter' }); } }, 'Retour au hall')); }
      return null;
    }
    function tutoyer(t) { return String(t).replace(/^a /, 'as ').replace(/ son téléphone/, ' ton téléphone'); } // « a tendu 6 ponts » devient « as tendu 6 ponts »
    function offrir() {
      var o = S.offre; if (!o || o.id !== moi.id) return null; if (o.cible) return h('p.note', {}, 'Tu as offert une pénalité à ' + nomDe(S, o.cible) + '.');
      return h('div.don', {}, h('b', {}, '🎁 Personne n’a tendu ses ponts plus vite que toi\u00a0: tu offres une pénalité. À qui\u00a0?'), h('div.grille', {}, S.joueurs.filter(function (j) { return j.id !== moi.id && !j.bot; }).map(function (j) { return h('button.profil', { type: 'button', onclick: function () { agir({ type: 'offrir', cible: j.id }); } }, jetonJoueur(j), h('b', {}, j.nom), h('small', {}, (j.trinque ? '🍺' : '🤸') + (j.fois > 1 ? ' ×' + j.fois : j.trinque ? ' une gorgée' : ' un gage'))); })));
    }
    function menu() {
      var hote = S.hote === moi.id, sans = Reprise.dit.mouvement === false; outils.feuille('La Table vivante', h('div', {}, lecon(), S.monde ? h('p.vv-rappel', {}, h('b', {}, lieuDe(S).icone + ' ' + lieuDe(S).nom + '. '), lieuDe(S).court) : null, airdrop(), Capteurs.possible() && 'ontouchstart' in window ? h('div.rang', {}, h('button.secondaire', { type: 'button', onclick: function () { outils.fermer(); if (sans || !Capteurs.branche) Reprise.demander(['mouvement'], true); else { Reprise.laisser(['mouvement']); dire('Les gestes ne comptent plus. Le jeu te croit quand tu touches les portes.'); } } }, sans || !Capteurs.branche ? '📳 Activer les gestes' : 'Jouer sans les gestes')) : null,
        hote ? outils.ambiance(S.options, function (q) { return function (v) { var a = { type: 'regler' }; a[q] = v; agir(a); }; }) : null,
        h('div.rang', {}, hote && S.phase !== 'fin' ? h('button.secondaire', { type: 'button', onclick: function () { outils.fermer(); agir({ type: 'terminer' }); } }, 'Finir maintenant') : null, h('button.lien', { type: 'button', onclick: function () { outils.fermer(); agir({ type: 'quitter' }); } }, 'Quitter la partie'))));
    }
    // La pénalité prend tout l'écran. Une gorgée peut toujours devenir un gage de sport.
    function trinquer() {
      var v = S.phase === 'bilan' && !(S.offre && S.offre.id === moi.id && !S.offre.cible) && S.verres.filter(function (x) { return x.id === moi.id && !vues[x.n]; })[0]; if (plein && v && plein.n === v.n && plein.boit === v.boit) return; if (plein) { plein.remove(); plein = null; } if (!v) return; function fini() { vues[v.n] = 1; if (plein) plein.remove(); plein = null; trinquer(); }
      plein = h('div.plein' + (v.boit ? '' : '.gage'), { role: 'alertdialog', 'aria-label': 'Pénalité' }, h('div.icone-plein', {}, v.boit ? '🍺' : '🤸'), h('h1', {}, v.boit ? 'Bois ' + v.texte : 'Ton gage'), v.boit ? null : h('p.gros-gage', {}, v.texte), h('p', {}, v.motif.charAt(0).toUpperCase() + v.motif.slice(1)), v.serie > 1 ? h('p.serie', {}, 'Série ×' + v.serie + '.') : null, v.boit ? h('p', {}, v.compte + ' sur ' + S.plafond + ' au plus par partie') : null, h('button.principal', { type: 'button', onclick: fini }, 'C’est fait'), v.boit ? h('button.lien', { type: 'button', onclick: function (x) { x.currentTarget.disabled = true; agir({ type: 'echanger', n: v.n }); } }, 'Plutôt un gage de sport') : null);
      plein.n = v.n; plein.boit = v.boit; document.body.appendChild(plein); Effets.vibrer('peine');
    }
    function peindreCarte() {
      var j = joueurDe(S, moi.id), q = [S.phase, S.cle, jePret(), S.manque, S.phase === 'annonce' ? besoin() + S.joueurs.map(function (x) { return x.pret ? 1 : 0; }).join('') + JSON.stringify(S.monde && [S.monde.premiers, S.monde.equipes]) : S.phase === 'fin' ? JSON.stringify(S.classement) : S.phase === 'bilan' ? JSON.stringify(S.offre) + (j && j.pret) + S.joueurs.filter(function (x) { return x.pret; }).length : ''].join('|'); if (q === cle) return;
      var meme = cle && cle.indexOf(S.phase + '|' + S.cle) === 0, haut = meme ? voile.scrollTop : 0, ouvert = !!voile.querySelector('details[open]'); cle = q; var carte = couvrir(); if (carte && meme) carte.classList.add('vv-meme'); voile.style.display = carte ? '' : 'none'; remplir(voile, carte); if (ouvert && meme && voile.querySelector('details')) voile.querySelector('details').open = true; voile.scrollTop = haut;
    }
    function etat() { document.body.setAttribute('data-etat', S.phase === 'jeu' ? M.P ? 'joue' : 'regarde' : S.resultat ? S.resultat.gagne ? 'gagne' : 'perd' : 'attend'); }
    var fini = null, premiere = true;
    return { el: el,
      trame: function (t) { garde.vu(); if (t.raz) { fil.raz(); troupe.raz(); return; } if (!S.monde || t.m !== S.manche) return; if (t.p) fil.recevoir(t, performance.now()); M = lire(); (t.ev || []).forEach(quand); peindre(); },
      fin: function () {
        vivant = false; garde.fin(); clearInterval(tic); clearTimeout(annoncer); Reprise.suivre(null); if (compteur) compteur(); outils.fermer(); if (plein) plein.remove(); document.body.removeAttribute('data-etat'); window.removeEventListener('devicemotion', mouvement); document.removeEventListener('visibilitychange', cacher);
        [['pointermove', bouge], ['pointerup', leve], ['pointercancel', leve], ['touchend', recompter], ['touchcancel', recompter], ['blur', lacher], ['keydown', clavier], ['keyup', clavier], ['resize', mesurer]].forEach(function (x) { window.removeEventListener(x[0], x[1]); });
      },
      maj: function (s, l) {
        var neuf = premiere || s.phase + s.cle !== S.phase + S.cle, pause = S.pause; premiere = false; S = s; if (l) live = l; if (neuf || pause !== s.pause) { fil.raz(); if (neuf && s.phase !== 'arret') troupe.raz(); } if (s.monde) fil.recevoir(s.monde.trame, performance.now()); mesurer(); el.setAttribute('data-p', s.phase); el.style.setProperty('--t', teinte(s));
        if (neuf) { doigts = {}; dits = {}; if (s.phase !== 'arret') { morceaux = null; ecrire(dit, ''); dit.className = 'vv-dit'; } if (s.phase === 'jeu' && capteurs()) geste({ m: 0, l: enLair ? 1 : 0 }); if (s.phase === 'annonce') { remue = false; libre = -1e9; } }
        if (s.phase === 'arret' && s.monde && fini !== s.cle) { fini = s.cle; M = lire(); var bon = s.monde.duel ? s.monde.gagnant === M.no : s.monde.fini === 'gagne'; eclat(bon ? 'or' : 'mal', s.monde.duel ? s.monde.gagnant === null ? 'Ex aequo\u00a0!' : bon ? 'VOTRE BESTIOLE GAGNE\u00a0!' : 'L’autre est rentrée…' : bon ? 'ELLE EST RENTRÉE\u00a0!' : 'Elle fait demi-tour…', 3200); }
        peindre(); peindreCarte(); trinquer(); etat();
        if (s.phase === 'decompte' && compteur === null && s.reste > 600) compteur = Effets.decompte(null, { de: 3, pas: Math.max(200, s.reste / 3.2), go: 'GO\u00a0!', dans: el }); if (s.phase !== 'decompte' && s.phase !== 'jeu') { if (compteur) compteur(); compteur = null; } if (s.phase === 'jeu' && neuf) compteur = null;
      } };
  }

  // ---------- télé ----------
  // Une planche de bois qui se répète, en unités du grand décor : la table du salon.
  var bois = null;
  function planche(g) {
    if (!bois) { var c = document.createElement('canvas'), q = c.getContext('2d'), a = R.suite(5), i, j, x, y; c.width = 1440; c.height = 960; for (j = 0; j < 4; j++) { q.fillStyle = ['#a8663a', '#a05f34', '#ae6c40', '#a4623a'][j]; q.fillRect(0, j * 240, 1440, 240); q.strokeStyle = 'rgba(74,34,14,.17)'; for (i = 0; i < 9; i++) { y = j * 240 + 16 + a() * 208; q.lineWidth = 2 + a() * 4; q.beginPath(); q.moveTo(0, y); for (x = 0; x <= 1440; x += 120) q.lineTo(x, y + Math.sin(x / 1440 * PI * 2 + i) * 9); q.stroke(); } q.fillStyle = '#7c4524'; q.fillRect(0, j * 240, 1440, 6); q.fillRect(260 + j * 370 % 1180, j * 240, 6, 240); } bois = c; }
    return g.createPattern(bois, 'repeat');
  }
  function tele(s0) {
    var S = s0, fil = Fil(), vivant = true, cle = null, compteur = null, crie = null, garde = veilleur(function () { return S; }), vues = [{ t: Troupe(0), x: 0, y: 0, e: 0.6 }, { t: Troupe(1), x: 0, y: 0, e: 0.6 }], decors = {}, bord = 0, etatV = [{}, {}];
    var toile = h('canvas.vv-toile'), g = toile.getContext('2d'), appels = [h('div.vv-qui'), h('div.vv-qui')], bas = h('div.vv-bas'), mots = [h('div.vv-mot'), h('div.vv-mot')], voile = h('div.vv-voile-tv'), fil2 = h('div.vv-milieu');
    var el = h('div.tv.vv-tv', {}, toile, fil2, h('header', {}, h('b.logo', {}, 'LAIP'), sablier()), appels, mots, bas, voile);
    function duel() { return !!S.monde && S.monde.duel; } function carte() { return ['annonce', 'bilan', 'fin'].indexOf(S.phase) >= 0; }
    function dire(t) { if (S.options.voix && !S.pause) Voix.dire(t); }
    function crier(no, t, ton, ms) { var e = mots[no]; clearTimeout(e.m); e.className = 'vv-mot vv-la' + (ton ? ' vv-' + ton : '') + (duel() ? ' vv-cote' + no : ''); remplir(e, h('b', {}, t)); e.m = setTimeout(function () { e.className = 'vv-mot'; }, ms || 1500); }
    function quand(v) {
      var q = v[0], no = v[1], p = performance.now(); if (!vues[no]) return; vues[no].t.evenement(v, p);
      if (q === 'pont' || q === 'refait') { Sons.jouer('pont'); if (q === 'refait') crier(no, 'Pont retendu\u00a0!', 'bien'); else if (v[4] <= 2.5) crier(no, nomDe(S, v[2]) + ' en ' + virgule(v[4]) + '\u00a0!', 'bien'); } if (q === 'appel') Sons.jouer('appel', 0, 600); if (q === 'vacille') { Sons.jouer('vacille'); crier(no, 'AU BORD DU VIDE\u00a0!', 'mal', 1200); } if (q === 'sauvee') crier(no, 'Sauvée par ' + nomDe(S, v[2]) + '\u00a0!', 'or', 1800); if (q === 'saute') Sons.jouer('saut');
      if (q === 'tombe') { Sons.jouer('tombe'); crier(no, v[3] === 'vide' ? 'PLOUF\u00a0!' : v[2] ? nomDe(S, v[2]) + ' l’a renversée\u00a0!' : 'PATATRAS\u00a0!', 'mal', 2000); } if (q === 'remonte') Sons.jouer('remonte'); if (q === 'reveil') { Sons.jouer('reveil'); crier(no, R.BETES[no].nom + ' se réveille\u00a0!', 'or', 1700); } if (q === 'mange') Sons.jouer('mange'); if (q === 'arrive') Sons.jouer('arrive');
      if (q === 'hibou') { Sons.jouer('hibou'); crier(no, 'CACHE-LA, ' + nomDe(S, v[2]).toUpperCase() + '\u00a0!', 'mal', 2200); } if (q === 'cachee') crier(no, 'Bien cachée\u00a0!', 'bien'); if (q === 'vue') crier(no, 'Elle file de peur\u00a0!', 'mal'); if (q === 'vent') { Sons.jouer('vent'); crier(no, S.monde && S.monde.lieu === 'volcan' ? 'Le pont brûle\u00a0!' : 'Le pont s’envole\u00a0!', 'mal', 2200); }
    }
    // ----- la table vue de dessus -----
    function decor(n) { var f = 0.62, k = D.empreinte(n, S.monde.lieu) + S.monde.rang, l; if (decors[k]) { decors[k].t = performance.now(); return decors[k].c; } l = Object.keys(decors); if (l.length > 12) { l.sort(function (a, b) { return decors[a].t - decors[b].t; }); delete decors[l[0]]; } decors[k] = { c: D.fenetre(n, S.monde.lieu, f, S.monde.rang + 1), t: performance.now() }; return decors[k].c; }
    function coque(n, image, c, plein) {
      g.save(); g.translate(n.x, n.y); g.rotate(n.r * PI / 2); if (plein) D.bloc(g, -n.w / 2 + 4, -n.h / 2 - 34, n.w + 28, n.h + 124, 54, 'rgba(50,22,8,.34)'); g.globalAlpha = plein ? 1 : 0.5 + 0.16 * Math.sin(performance.now() / 170); D.bloc(g, -n.w / 2 - 14, -n.h / 2 - 62, n.w + 28, n.h + 124, 50, ENCRE); g.drawImage(image, -n.w / 2, -n.h / 2, n.w, n.h); g.globalAlpha = 1;
      if (c) { D.bloc(g, -n.w / 2 - 22, -n.h / 2 - 70, n.w + 44, n.h + 140, 56); g.lineWidth = 14; g.strokeStyle = c; if (!plein) { g.setLineDash([44, 30]); g.lineDashOffset = -performance.now() / 22; } g.stroke(); g.setLineDash([]); } g.restore();
    }
    function signer(p, l, tenu) { var k = tenu ? 1 : 1 + 0.13 * Math.sin(performance.now() / 120); D.rond(g, p[0], p[1], 50 * k, ENCRE); D.rond(g, p[0], p[1], 42 * k, tenu ? '#8ff0a8' : l[0]); g.fillStyle = ENCRE; g.font = '800 ' + Math.round(52 * k) + 'px Bricolage, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(tenu ? '✓' : l[1], p[0], p[1] + 3); }
    function cadrer(V, q, x, y, w, k, dt) { // elle, et les téléphones qu'elle va traverser
      var a = 1e9, b = 1e9, c = -1e9, d = -1e9, r, e, u; q.D.N.forEach(function (n) { if (n.k < q.D.i || S.monde.lieu === 'nuit' && !n.lien) return; r = R.boite(n); a = Math.min(a, r[0]); b = Math.min(b, r[1]); c = Math.max(c, r[2]); d = Math.max(d, r[3]); }); if (c < a) return; e = borne(Math.min(w * 0.94 / (c - a + 90), k * 0.94 / (d - b + 90)), 0.12, 0.72); u = V.pose ? 1 - Math.exp(-dt * 2.4) : 1; V.pose = true; V.x += ((a + c) / 2 - V.x) * u; V.y += ((b + d) / 2 - V.y) * u; V.e += (e - V.e) * u;
    }
    function table(no, x, y, w, k, dt, la, hautLibre, basLibre) {
      var V = vues[no], q = S.monde && fil.lire(no, la), Li = lieuDe(S), o, a, l; g.save(); g.beginPath(); g.rect(x, y, w, k); g.clip(); if (q) cadrer(V, q, x, y, w, k - hautLibre - basLibre, dt); g.translate(x + w / 2, y + hautLibre + (k - hautLibre - basLibre) / 2); g.scale(V.e, V.e); g.translate(-V.x, -V.y); g.fillStyle = planche(g); l = Math.max(w, k) / V.e; g.fillRect(V.x - l, V.y - l, l * 2, l * 2); if (!q) { seule(no, V); g.restore(); return; }
      q.D.N.forEach(function (n) { if (n.k < q.D.i && (n.k < q.D.i - 1 || q.D.t < 0 && q.p - q.D.i > 0.12)) return; var neuf = !n.lien && !(n.tient & 8); if (neuf && Li.leurre) return; coque(n, decor(n), neuf ? lien(n.k)[0] : n.k === q.D.i && (q.P.h >= 0 || q.P.e === 'vacille' || q.P.e === 'attend') ? '#ff3b30' : '', !neuf); });
      o = V.t.peindre(g, q, la, Li); q.D.N.forEach(function (n) { a = q.N(n.k - 1); if (!a || a.s === null || n.lien || n.k <= q.D.i) return; l = lien(n.k); signer(R.porte(a, a.s, 52), l, a.tient & 2); if (!(Li.leurre && !(n.tient & 8))) signer(R.porte(n, n.e, 52), l, n.tient & 1); });
      if (S.monde.lieu === 'nuit' && o) { g.fillStyle = lueur(g, o.o.x, o.o.y, 900); l = Math.max(w, k) / V.e; g.fillRect(V.x - l, V.y - l, l * 2, l * 2); } g.restore(); if (!carte()) noms(no, q, V, x + w / 2, y + hautLibre + (k - hautLibre - basLibre) / 2, w, k, x, y);
    }
    function seule(no, V) { // à la fin : elle, dans sa maison ou devant
      var t = performance.now() / 1000, gagne = S.points ? S.phase === 'fin' ? S.issue && S.issue.sort === no : S.resultat && S.resultat.gagnant === no : S.phase === 'fin' ? S.issue && S.issue.sort === 'gagne' : S.resultat && S.resultat.gagne; V.x = V.y = 0; V.e = 1.35; g.save(); g.scale(1.5, 1.5); D.maison(g, 'nappe'); g.restore(); D.bestiole(g, { x: gagne ? 0 : 230, y: gagne ? 0 : 120, a: PI / 2 + Math.sin(t * 2) * 0.3, z: gagne ? Math.abs(Math.sin(t * 5)) * 0.4 : 0, pas: 0, bete: R.BETES[no], humeur: gagne ? 'content' : 'dort', t: t, taille: 1.7 }); }
    // Le nom de chaque téléphone, du côté où il n'y a jamais de porte.
    function noms(no, q, V, cx, cy, w, k, x, y) {
      var f = Math.max(26, Math.round(toile.width * 0.0225)); g.font = '800 ' + f + 'px Bricolage, sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'left';
      q.D.N.forEach(function (n) { if (n.k < q.D.i || S.monde.lieu === 'nuit' && !n.lien && !(n.tient & 8)) return; var j = joueurDe(S, n.id), p = R.monde(n, 0, -n.h / 2 - 74), t = j ? j.nom : '', l = g.measureText(t).width + f * 1.1, a = borne((p[0] - V.x) * V.e + cx, x + l / 2 + 12, x + w - l / 2 - 12), b = borne((p[1] - V.y) * V.e + cy, y + f, y + k - f); D.bloc(g, a - l / 2, b - f * 0.72, l, f * 1.44, f * 0.72, j ? j.couleur : CREME); g.lineWidth = 3; g.strokeStyle = ENCRE; g.stroke(); g.fillStyle = ENCRE; g.fillText(t, a - l / 2 + f * 0.55, b + f * 0.06); });
    }
    var avant = performance.now();
    function tourner(la) {
      if (!vivant) return; requestAnimationFrame(tourner); if (document.hidden) return; la = performance.now(); var dt = Math.min(0.1, (la - avant) / 1000), w = toile.width, k = toile.height, c = carte(), d = !!(S.monde ? S.monde.duel : S.points), bout = !S.monde; avant = la; if (S.pause) dt = 0; if (S.pause && bord === 2) return; bord = S.pause ? 2 : 1; g.setTransform(1, 0, 0, 1, 0, 0);
      if (c) { if (d && !bout) { table(0, 0, 0, w * 0.265, k, dt, la, k * 0.1, k * 0.06); table(1, w * 0.265, 0, w * 0.265, k, dt, la, k * 0.1, k * 0.06); } else { var g0 = d ? S.phase === 'fin' ? S.issue && S.issue.sort : S.resultat && S.resultat.gagnant : 0; table(g0 === 1 ? 1 : 0, 0, 0, w * 0.53, k, dt, la, k * 0.08, k * 0.04); } }
      else if (d) { table(0, 0, 0, w / 2, k, dt, la, k * 0.17, k * 0.13); table(1, w / 2, 0, w / 2, k, dt, la, k * 0.17, k * 0.13); } else table(0, 0, 0, w, k, dt, la, k * 0.17, k * 0.13);
    }
    requestAnimationFrame(tourner);
    function mesurer() { var w = Math.min(1920, innerWidth), k = Math.round(w * innerHeight / innerWidth); if (toile.width !== w || toile.height !== k) { toile.width = w; toile.height = k; } } window.addEventListener('resize', mesurer); mesurer();

    // ----- les mots -----
    function peindre() {
      var T = fil.dernier(), joue = vif(S) && !!S.monde && !!T; el.classList.toggle('vv-duel', duel() && !carte()); bas.style.display = joue ? '' : 'none';
      [0, 1].forEach(function (no) {
        var p = joue && T.p[no], e = appels[no], n = p && p.N[p.N.length - 1], a, b, k, t = null; if (p) { a = p.N.filter(function (x) { return x.k === n.k - 1; })[0]; b = n && !n.lien && n.k > p.i ? n : p.N.filter(function (x) { return !x.lien && x.k > p.i; })[0] || null;
          if (p.s) t = ['Il manque un téléphone', null]; else if (b) t = b.tient & 8 ? ['Pont à refaire\u00a0!', b] : ['À toi, ' + nomDe(S, b.id) + '\u00a0!', b]; else if (p.e === 'dort' && p.N[0]) t = p.i === 0 && S.phase !== 'jeu' ? [nomDe(S, p.N[0].id) + ' commence', p.N[0]] : null; }
        k = t && S.phase !== 'arret' ? t[0] + (t[1] ? t[1].id + t[1].k : '') : ''; if (e.vu === k) return; e.vu = k; e.className = 'vv-qui' + (k ? ' vv-la' : '') + (duel() ? ' vv-cote' + no : ''); if (!k) return; a = t[1] && joueurDe(S, t[1].id); if (t[1]) e.style.setProperty('--c', lien(t[1].k)[0]); remplir(e, a ? jetonJoueur(a) : null, h('b', {}, t[0]), t[1] && t[1].e !== null ? h('i.vv-signe', { style: '--c:' + lien(t[1].k)[0] }, lien(t[1].k)[1]) : null);
      });
      if (!joue) return; var q = [S.monde.ponts, S.phase, T.p.map(function (p) { return p.i + '.' + p.c; }).join()].join('|'); if (bas.vu === q) return; bas.vu = q;
      remplir(bas, S.monde.duel ? null : coeurs(T.p[0].c), h('div.vv-pistes', {}, T.p.map(function (p, no) { var l = [], i; for (i = 0; i <= S.monde.ponts; i++) l.push(h('i' + (i < p.i ? '.vv-fait' : i === p.i ? '.vv-ici' : '') + (i === S.monde.ponts ? '.vv-maison' : ''), {}, i === S.monde.ponts ? '🏠' : '')); return h('div.vv-piste', { style: '--c:' + R.BETES[no].poil }, S.monde.duel ? h('b', {}, R.BETES[no].nom) : null, l); })));
    }
    function prets() { return h('div.vv-prets', {}, S.joueurs.map(function (j) { return h('span.pion' + (j.pret || j.bot ? '.vv-ok' : ''), { style: '--c:' + j.couleur }, j.emoji); })); }
    function lignes(r) { var l = S.joueurs.filter(function (j) { return r.lignes[j.id] && r.lignes[j.id].ponts; }); l.sort(function (a, b) { return r.lignes[a.id].meilleur - r.lignes[b.id].meilleur; }); return l.length ? [h('p.vv-unite', {}, 'Le pont le plus rapide de chacun'), h('ul.vv-lignes' + (l.length > 5 ? '.vv-large' : ''), {}, l.map(function (j) { var x = r.lignes[j.id]; return h('li' + (x.record ? '.vv-or' : ''), {}, jetonJoueur(j), h('b', {}, j.nom), h('span', {}, (x.record ? '🏅 ' : '') + virgule(x.meilleur))); }))] : null; }
    function tenir(e) { requestAnimationFrame(function () { ['vv-serre', 'vv-court'].forEach(function (c) { var x = e.lastElementChild; if (x && (x.getBoundingClientRect().bottom > e.getBoundingClientRect().bottom - 6 || e.firstElementChild.getBoundingClientRect().top < e.getBoundingClientRect().top + 6)) e.classList.add(c); }); }); return e; }
    function points(l) { return h('div.vv-points', {}, l.map(function (q, i) { return h('b', { style: '--c:' + R.BETES[i].poil }, h('small', {}, R.BETES[i].nom), String(q)); })); }
    function ficher() {
      var r = S.resultat, Li = lieuDe(S), P = S.monde && S.monde.premiers;
      if (S.phase === 'annonce' && S.manque) return h('div.vv-fiche', {}, h('h1', {}, 'Il manque des téléphones'), h('p.vv-regle', {}, 'Il en faut au moins deux pour tendre un pont.'));
      if (S.phase === 'annonce') return tenir(h('div.vv-fiche', {}, h('p.vv-ou', {}, ou(S) + (S.monde.vaut > 1 && S.monde.duel ? ' · deux points' : '')), h('h1', {}, h('span', {}, Li.icone + ' '), Li.nom), S.monde.premiere ? lecon(true) : h('p.vv-regle', {}, Li.regle), S.monde.duel && S.monde.rang === 0 ? h('p.vv-place', {}, 'Deux équipes, deux bouts de table. La première bestiole rentrée marque le point.') : null, h('p.vv-place', {}, h('b', {}, P.map(function (id) { return nomDe(S, id); }).join(' et ')), P.length > 1 ? ' posent leur téléphone, chacun au milieu de sa moitié.' : ' pose son téléphone au milieu de la table.'), prets()));
      if (S.phase === 'bilan' && r && r.final) return tenir(h('div.vv-fiche', {}, h('h1', {}, r.titre), r.duel ? points(r.points) : voyage(S), h('p', {}, r.sousTitre + (r.record ? ' Record battu\u00a0!' : r.meilleur ? ' Record\u00a0: ' + r.meilleur + '.' : '')), medailles(r.medailles, S), verres(S)));
      if (S.phase === 'bilan') return tenir(h('div.vv-fiche', {}, h('p.vv-ou', {}, ou(S)), r.duel ? points(r.points) : etoiles(r.etoiles), h('h1', {}, r.titre), h('p', {}, r.sousTitre), lignes(r), verres(S)));
      if (S.phase === 'fin') return tenir(h('div.vv-fiche', {}, h('h1', {}, S.parole), h('ul.vv-lignes.vv-lecons.podium' + (S.classement.length > 6 ? '.vv-petites' : ''), {}, S.classement.map(function (c) { return h('li', {}, h('span.pion', { style: '--c:' + c.couleur }, c.emoji), h('b', {}, c.nom), h('span', {}, c.lecon)); })))); return null;
    }
    return { el: el,
      trame: function (t) { garde.vu(); if (t.raz) { fil.raz(); vues.forEach(function (v) { v.t.raz(); v.pose = false; }); return; } if (!S.monde || t.m !== S.manche) return; if (t.p) fil.recevoir(t, performance.now()); (t.ev || []).forEach(quand); peindre(); },
      fin: function () { vivant = false; garde.fin(); clearTimeout(crie); mots.forEach(function (e) { clearTimeout(e.m); }); window.removeEventListener('resize', mesurer); if (compteur) compteur(); },
      maj: function (s) {
        var vieux = cle, neuf = s.phase + s.cle !== S.phase + S.cle || cle === null, pause = S.pause; S = s; if (neuf || pause !== s.pause) fil.raz(); if (s.monde) fil.recevoir(s.monde.trame, performance.now()); el.setAttribute('data-p', s.phase); el.style.setProperty('--t', teinte(s));
        var q = [s.phase, s.cle, s.manque, JSON.stringify([s.classement, s.verres, s.monde && s.monde.premiers]), s.phase === 'annonce' ? s.joueurs.map(function (j) { return j.pret ? 1 : 0; }).join('') : ''].join('|');
        if (q !== cle) { cle = q; var meme = vieux && vieux.indexOf(s.phase + '|' + s.cle + '|') === 0, c = ficher(); if (c && meme) c.classList.add('vv-meme'); remplir(voile, c); if (!meme) { mots.forEach(function (e) { clearTimeout(e.m); e.className = 'vv-mot'; }); if (s.phase === 'annonce') vues.forEach(function (v) { v.pose = false; v.t.raz(); }); if (s.phase === 'arret' && s.monde) { if (s.monde.duel) { if (s.monde.gagnant === null) crier(0, 'EX AEQUO\u00a0!', 'or', 3200); else crier(s.monde.gagnant, R.BETES[s.monde.gagnant].nom.toUpperCase() + ' RENTRE\u00a0!', 'or', 3200); } else crier(0, s.monde.fini === 'gagne' ? 'ELLE EST RENTRÉE\u00a0!' : 'Elle fait demi-tour…', s.monde.fini === 'gagne' ? 'or' : 'mal', 3200); } } }
        if (s.phase === 'decompte' && compteur === null && s.reste > 600) compteur = Effets.decompte(null, { de: 3, pas: Math.max(200, s.reste / 3.2), go: 'GO\u00a0!', dans: el }); if (s.phase !== 'decompte' && s.phase !== 'jeu') { if (compteur) compteur(); compteur = null; } if (s.phase === 'jeu') compteur = null; peindre();
      } };
  }

  // ---------- salle d'attente ----------
  function attente(s, moi, rang, regler) {
    var hote = s.hote === moi.id, r = s.vivante, n = s.joueurs.length, j = joueurDe(s, moi.id);
    return h('div', {}, lecon(), n < 2 ? h('p.note', {}, 'Il faut au moins deux téléphones. Tu es seul\u00a0? Ouvre aussi LAIP sur un ordinateur ou une tablette, avec un autre profil.') : null, j && j.record ? h('p.note', {}, 'Ton pont le plus rapide\u00a0: ' + virgule(j.record) + '.') : null,
      hote ? [h('label', {}, 'La vitesse de la bestiole'), rang([{ v: 'doux', t: 'Tranquille' }, { v: 'normal', t: 'Vive' }, { v: 'feroce', t: 'Féroce' }], r.niveau, regler('niveau')), h('small', {}, 'Elle se cale sur votre table\u00a0: une table lente a le même suspense qu’une table vive.'),
        h('label', {}, 'La table'), rang([{ v: 'petite', t: 'Petite' }, { v: 'grande', t: 'Grande' }, { v: 'sol', t: 'Par terre' }], r.table, regler('table')), n >= 4 ? [h('label', {}, 'Ensemble ou deux équipes'), rang([{ v: 'auto', t: 'Au choix du jeu' }, { v: 'ensemble', t: 'Ensemble' }, { v: 'duel', t: 'Deux équipes' }], r.mode, regler('mode')), h('small', {}, r.duel ? 'Deux bestioles font la course, chacune sur sa moitié de table.' : 'Une seule bestiole, toute la table avec elle.')] : null] : null);
  }
  return { icone: '🐾', affiche: D.affiche, sansIA: true, depart: 'Réveiller la bestiole', duree: 'Longueur du voyage', trinque: 'Une traversée, une pénalité au plus\u00a0: pour le téléphone qui manquait quand elle est tombée, ou qu’on a soulevé avec elle dessus. À égalité de fautes, personne. À deux équipes, les perdants trinquent à la fin.',
    signature: function (s) { return [s.vivante, s.joueurs.map(function (j) { return j.record; })]; }, etiquette: function (j, s) { return (j.record ? 'pont en ' + virgule(j.record) : 'premier voyage') + (j.id === s.hote ? ', hôte' : ''); }, attente: attente, telephone: telephone, tele: tele };
})();
