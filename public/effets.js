// Ce qui se ressent, en commun pour tous les jeux : vibrations, cris, apparitions, compte à rebours, et la pause.
// Mode d'emploi : docs/DEVELOPPEMENT.md, « Effets et pause ».
var Effets = (function () {
  var prefs = { vibre: true, surprise: true, cris: true };
  try { prefs = Object.assign(prefs, JSON.parse(localStorage.getItem('laip-effets') || '{}')); } catch (e) { /* navigation privée */ }
  function garder(k, v) { prefs[k] = v; try { localStorage.setItem('laip-effets', JSON.stringify(prefs)); } catch (e) { /* tant pis */ } }
  var MOTIFS = { touche: 25, bien: [40, 40, 90], rate: [90, 50, 90], choc: 180, alerte: [80, 60, 80], peine: [200, 80, 200], coeur: [60, 110, 90, 500, 60, 110, 90], peur: [30, 20, 30, 20, 30, 20, 400], fin: [60, 50, 60, 50, 220] };
  var tele = location.pathname === '/tv', possible = !tele && typeof navigator.vibrate === 'function' && 'ontouchstart' in window;
  function calme() { return window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches; }

  // Safari ne connaît pas navigator.vibrate. D'iOS 17.4 à 26.4, basculer un interrupteur caché donne une petite secousse ; ensuite, seul un vrai doigt dessus y parvient.
  var bascule = null;
  if (!tele && !navigator.vibrate && 'ontouchstart' in window && 'switch' in HTMLInputElement.prototype) try {
    bascule = document.createElement('label'); var inter = document.createElement('input'); inter.type = 'checkbox'; inter.setAttribute('switch', ''); bascule.appendChild(inter); bascule.style.display = 'none';
    bascule.addEventListener('click', function (e) { e.stopPropagation(); }); document.head.appendChild(bascule);
  } catch (e) { bascule = null; }
  function secouer(l) { // une secousse toutes les 50 ms tant que dure chaque coup, vingt au plus
    if (!bascule) return; var t = 0, n = 0; l.forEach(function (d, i) { if (i % 2 === 0) for (var k = 0; k < d && n < 20; k += 50) { n++; setTimeout(function () { try { bascule.click(); } catch (e) { /* refusé */ } }, t + k); } t += d; });
  }
  // Le remplacement pour tous les iPhone : l'écran tremble, son bord s'allume, et le haut-parleur fait le bruit d'un téléphone qui vibre sur une table.
  function vibrer(motif) {
    if (tele || !prefs.vibre) return; var m = typeof motif === 'string' ? MOTIFS[motif] || 60 : motif || 60, l = Array.isArray(m) ? m : [m];
    if (possible) { try { navigator.vibrate(l.map(function (d, i) { return i % 2 ? d : Math.max(40, Math.round(d * 1.4)); })); } catch (e) { /* refusé */ } return; } // sous 40 ms, beaucoup de moteurs ne se sentent pas
    secouer(l);
    var t = 0, total = l.reduce(function (a, b) { return a + b; }, 0), fort = Math.max.apply(null, l.filter(function (x, i) { return i % 2 === 0; })) > 70;
    if (total < 45) return; // un simple toucher : le bouton réagit déjà
    trembler(Math.min(800, total + 80), fort ? 13 : 7);
    if (!document.querySelector('.secousse-bord')) { var b = h('div.secousse-bord' + (fort ? '' : '.legere')); document.body.appendChild(b); setTimeout(function () { b.remove(); }, Math.min(900, total + 150)); }
    var c = contexte(); if (c) l.forEach(function (d, i) { if (i % 2 === 0) bourdon(c, sortie(c), c.currentTime + t / 1000, Math.min(0.45, d / 1000 + 0.05), fort ? 0.9 : 0.55); t += d; });
  }
  // Ne jamais transformer #app lui-même : les jeux en plein écran (position: fixed) se mesureraient alors sur lui, qui n'a aucune
  // hauteur, et disparaîtraient le temps de la secousse. On fait trembler les éléments affichés dedans, qui gardent leur taille.
  function aTrembler(e) { var l = []; [].slice.call(e.children).forEach(function (x) { if (x.offsetHeight) l.push(x); else l = l.concat(aTrembler(x)); }); return l; }
  function trembler(ms, force) {
    if (calme()) return; var a = document.getElementById('app'), fin = performance.now() + ms; if (!a || a.tremble) return; var l = aTrembler(a); a.tremble = true;
    if (a.querySelector('.cadre-jeu')) force = Math.min(force, 4); // sous un pouce qui dirige, une forte secousse fausserait le geste
    (function pas() { var r = fin - performance.now(), k = force * Math.min(1, r / 200), t = r <= 0 ? '' : 'translate(' + (Math.random() * 2 - 1) * k + 'px,' + (Math.random() * 2 - 1) * k + 'px)'; l.forEach(function (x) { x.style.transform = t; }); if (r <= 0) a.tremble = false; else requestAnimationFrame(pas); })();
  }

  // ---------- les cris, fabriqués à la volée ----------
  function contexte() { return Son.reveiller() ? Son.ctx : null; }
  // Un limiteur doux : il ne touche qu'aux crêtes, quand deux cris se superposent. Trop serré, il ferait saturer.
  function sortie(c) { if (!c.effets) { var g = c.createGain(), k = c.createDynamicsCompressor(); k.threshold.value = -5; k.knee.value = 5; k.ratio.value = 12; k.attack.value = 0.002; k.release.value = 0.12; g.gain.value = 0.8; g.connect(k); Son.emettre(k); c.effets = g; } return c.effets; }
  function gain(c, v) { var g = c.createGain(); g.gain.value = v; return g; }
  function enveloppe(c, t, points) { var g = c.createGain(); g.gain.setValueAtTime(0.0001, t); points.forEach(function (p) { g.gain.linearRampToValueAtTime(Math.max(0.0001, p[1]), t + p[0]); }); return g; }
  function bruit(c, duree) { var n = Math.ceil(c.sampleRate * duree), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (var i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; var s = c.createBufferSource(); s.buffer = b; return s; }
  function filtre(c, type, f, q) { var x = c.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q || 1; return x; }
  // Un léger grain, sans plus. Le suréchantillonnage évite les fréquences parasites, qui s'entendent comme de la saturation.
  function tordre(c, k) { var w = c.createWaveShaper(), n = 1025, d = new Float32Array(n), m = Math.tanh(k); for (var i = 0; i < n; i++) { var x = i * 2 / (n - 1) - 1; d[i] = Math.tanh(x * k) / m; } w.curve = d; w.oversample = '4x'; return w; }
  function sourd(c, vers, t, duree, v) { var o = c.createOscillator(), g = enveloppe(c, t, [[0.006, v], [duree, 0.0001]]); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(48, t + duree); o.connect(g); g.connect(vers); o.start(t); o.stop(t + duree + 0.05); }
  // Le bourdonnement d'un vibreur. Un haut-parleur de téléphone ne rend rien sous 300 Hz : ce sont les harmoniques qu'on entend.
  function bourdon(c, vers, t, duree, v) {
    var g = enveloppe(c, t, [[0.008, v], [duree - 0.02, v * 0.85], [duree, 0.0001]]), f = filtre(c, 'bandpass', 620, 0.5), hache = gain(c, 0.6), o = c.createOscillator(), prof = gain(c, 0.4), n = bruit(c, duree), ng = gain(c, 0.3);
    o.type = 'square'; o.frequency.value = 34; o.connect(prof); prof.connect(hache.gain); [152, 161].forEach(function (h) { var x = c.createOscillator(); x.type = 'sawtooth'; x.frequency.value = h; x.connect(f); x.start(t); x.stop(t + duree); });
    n.connect(ng); ng.connect(f); f.connect(hache); hache.connect(g); g.connect(vers); n.start(t); o.start(t); o.stop(t + duree); sourd(c, vers, t, duree, v * 0.5);
  }
  function entre(a, b) { return a + Math.random() * (b - a); }
  function parmi(l) { return l[Math.floor(Math.random() * l.length)]; }
  // Une gorge : une onde riche, un peu de souffle, un battement qui la rend rauque, puis les résonances de la bouche.
  // Jamais deux fois la même : hauteur, durée et bouche varient à chaque appel. o.taille : 1 pour un adulte, plus petit pour une grosse bête.
  function gorge(c, vers, t, o) {
    var h = entre(0.88, 1.14), l = o.net ? 1 : entre(0.88, 1.18), taille = (o.taille || 1) * entre(0.94, 1.07), duree = o.duree * l, fin = t + duree;
    var som = gain(c, 0.3), rauque = c.createGain(), lfo = c.createOscillator(), prof = gain(c, o.rauque / 2), env = enveloppe(c, t, o.forme.map(function (p) { return [p[0] * l, p[1]]; })), w = tordre(c, o.grain || 0.8), doux = filtre(c, 'lowpass', o.clair || 6500, 0.5);
    rauque.gain.value = 1 - o.rauque / 2; lfo.type = 'triangle'; lfo.frequency.setValueAtTime(o.battement * entre(0.85, 1.2), t); lfo.frequency.linearRampToValueAtTime(o.battement * entre(1, 1.4), fin); lfo.connect(prof); prof.connect(rauque.gain); lfo.start(t); lfo.stop(fin);
    [0, entre(6, 12), -entre(6, 14)].forEach(function (d) { var x = c.createOscillator(); x.type = 'sawtooth'; x.detune.value = d; o.hauteur.forEach(function (p, i) { if (i) x.frequency.linearRampToValueAtTime(p[1] * h, t + p[0] * l); else x.frequency.setValueAtTime(p[1] * h, t); }); var v = c.createOscillator(), vg = gain(c, o.vibre || 0); v.frequency.value = entre(5, 7.5); v.connect(vg); vg.connect(x.detune); v.start(t); v.stop(fin); x.connect(som); x.start(t); x.stop(fin); });
    if (o.souffle) { var n = bruit(c, duree), ng = gain(c, o.souffle); n.connect(ng); ng.connect(som); n.start(t); }
    som.connect(rauque); o.bouche.forEach(function (f) { var b = filtre(c, 'bandpass', f[0] * taille, f[1]), bg = gain(c, f[2] * (o.vol || 1)); if (f[3]) { b.frequency.setValueAtTime(f[0] * taille, t); b.frequency.linearRampToValueAtTime(f[3] * taille, fin); } rauque.connect(b); b.connect(bg); bg.connect(w); });
    w.connect(doux); doux.connect(env); env.connect(vers);
  }
  var A = [[760, 3, 1.3], [1180, 4, 1.1], [2600, 5, 0.7], [3500, 6, 0.4]], I = [[340, 4, 1.2], [2250, 6, 1.1], [3000, 6, 0.8]], OU = [[330, 4, 1.4], [820, 5, 0.9], [2300, 6, 0.25]];
  // Des éclats de rire : un souffle, une voyelle courte, un souffle… de plus en plus bas et de moins en moins fort.
  function eclats(c, s, t, o) {
    var n = Math.round(entre(o.n[0], o.n[1])), h = o.h * entre(0.9, 1.12), pas = o.pas * entre(0.9, 1.12), i;
    for (i = 0; i < n; i++) { var k = i / n, f = h * (1.12 - k * 0.35), v = (1 - k * 0.55) * entre(0.85, 1), d = t + i * pas * (1 + k * 0.25), b = bruit(c, 0.07), bf = filtre(c, 'bandpass', o.bouche[1][0], 1.2), bg = enveloppe(c, d, [[0.03, 0.12 * v], [0.07, 0.0001]]); b.connect(bf); bf.connect(bg); bg.connect(s); b.start(d);
      gorge(c, s, d + 0.045, { net: 1, duree: pas * 0.72, forme: [[0.025, 0.8 * v], [pas * 0.3, 0.6 * v], [pas * 0.7, 0.0001]], hauteur: [[0, f * 1.08], [pas * 0.7, f * 0.84]], battement: 26, rauque: o.rauque, souffle: 0.12, bouche: o.bouche, grain: 0.5, clair: 5200, vol: o.vol }); }
  }
  var CRIS = {
    // un hurlement humain : de surprise, de terreur, ou d'une voix grave
    cri: function (c, s, t) { parmi([
      function () { gorge(c, s, t, { duree: 1.4, forme: [[0.03, 0.7], [0.8, 0.75], [1.38, 0.0001]], hauteur: [[0, 480], [0.12, 880], [0.7, 960], [1.4, 560]], battement: 62, rauque: 0.4, vibre: 35, souffle: 0.3, bouche: A, vol: 1.2 }); },
      function () { gorge(c, s, t, { duree: 1.8, forme: [[0.04, 0.6], [1.2, 0.8], [1.78, 0.0001]], hauteur: [[0, 620], [0.3, 1040], [1.2, 1120], [1.8, 640]], battement: 48, rauque: 0.5, vibre: 70, souffle: 0.35, bouche: A, vol: 1.2 }); },
      function () { gorge(c, s, t, { duree: 1.2, forme: [[0.03, 0.8], [0.7, 0.75], [1.18, 0.0001]], hauteur: [[0, 230], [0.12, 410], [0.7, 380], [1.2, 210]], battement: 44, rauque: 0.5, vibre: 25, souffle: 0.3, bouche: A, taille: 0.9 }); }])(); },
    sursaut: function (c, s, t) { gorge(c, s, t, { duree: 0.45, forme: [[0.02, 0.8], [0.2, 0.6], [0.44, 0.0001]], hauteur: [[0, 420], [0.08, parmi([620, 780, 900])], [0.45, 380]], battement: 40, rauque: 0.2, vibre: 10, souffle: 0.4, bouche: A, vol: 1.1 }); },
    // la gueule d'une bête
    rugissement: function (c, s, t) { gorge(c, s, t, { duree: 1.9, forme: [[0.08, 0.8], [1, 0.75], [1.85, 0.0001]], hauteur: [[0, 85], [0.25, parmi([140, 165, 190])], [1.1, 120], [1.9, 60]], battement: 29, rauque: 0.7, vibre: 50, souffle: 0.7, bouche: [[420, 1.6, 1.3, 300], [900, 2, 1.1, 620], [2100, 3, 0.6, 1500]], grain: 1.5, clair: 4800, taille: 0.95 }); sourd(c, s, t, 0.9, 0.35); },
    grognement: function (c, s, t) { gorge(c, s, t, { duree: parmi([1.1, 1.6, 2]), forme: [[0.3, 0.75], [0.8, 0.7], [1.05, 0.0001]], hauteur: [[0, 56], [0.6, parmi([72, 84])], [1.1, 50]], battement: 21, rauque: 0.8, vibre: 30, souffle: 0.5, bouche: [[260, 1.4, 1.4], [620, 2, 1.1], [1500, 3, 0.4]], grain: 1.3, clair: 3600 }); },
    // un loup au loin
    hurlement: function (c, s, t) { gorge(c, s, t, { duree: 2.3, forme: [[0.25, 0.6], [1.6, 0.65], [2.28, 0.0001]], hauteur: [[0, 260], [0.45, 480], [1.5, parmi([500, 540])], [2.3, 300]], battement: 6, rauque: 0.1, vibre: 18, souffle: 0.1, bouche: OU, clair: 3200, vol: 1.3 }); },
    // un mort-vivant qui traîne les pieds
    rale: function (c, s, t) { gorge(c, s, t, { duree: 1.8, forme: [[0.4, 0.7], [1.2, 0.6], [1.78, 0.0001]], hauteur: [[0, 105], [0.7, parmi([125, 145])], [1.8, 82]], battement: 15, rauque: 0.65, vibre: 60, souffle: 0.6, bouche: [[480, 3, 1.4, 700], [1050, 4, 1, 880], [2400, 4, 0.4]], clair: 3800 }); },
    // les cordes grinçantes d'une scène de meurtre
    strident: function (c, s, t) { var h = entre(0.9, 1.1), doux = filtre(c, 'lowpass', 6000, 0.5); doux.connect(s); [0, 0.17, 0.34, 0.51].forEach(function (d, k) { [1180, 1254, 1660, 1870, 2349].forEach(function (f) { var o = c.createOscillator(), g = enveloppe(c, t + d, [[0.008, 0.11], [k === 3 ? 0.7 : 0.14, 0.0001]]); o.type = 'sawtooth'; o.frequency.setValueAtTime(f * h * 0.9, t + d); o.frequency.linearRampToValueAtTime(f * h * (1 + k * 0.03), t + d + 0.07); o.connect(g); g.connect(doux); o.start(t + d); o.stop(t + d + 0.8); }); }); },
    impact: function (c, s, t) { sourd(c, s, t, 0.8, 0.5); var n = bruit(c, 0.7), f = filtre(c, 'lowpass', 2600, 0.5), g = enveloppe(c, t, [[0.004, 0.5], [0.65, 0.0001]]); f.frequency.setValueAtTime(5200, t); f.frequency.exponentialRampToValueAtTime(160, t + 0.6); n.connect(f); f.connect(g); g.connect(s); n.start(t); },
    explosion: function (c, s, t) { var n = bruit(c, 1.9), f = filtre(c, 'lowpass', 3500, 0.5), g = enveloppe(c, t, [[0.008, 0.75], [0.35, 0.5], [1.85, 0.0001]]); f.frequency.setValueAtTime(4500, t); f.frequency.exponentialRampToValueAtTime(260, t + 1.4); n.connect(f); f.connect(g); g.connect(s); n.start(t); sourd(c, s, t + 0.02, 1.4, 0.35); },
    // un rire franc, un rire de démon, ou une vieille sorcière
    rire: function (c, s, t) { parmi([
      function () { eclats(c, s, t, { n: [5, 8], h: 185, pas: 0.19, rauque: 0.12, bouche: A, vol: 1.2 }); },
      function () { eclats(c, s, t, { n: [4, 6], h: 98, pas: 0.27, rauque: 0.3, bouche: [[560, 3, 1.4], [980, 4, 1.1], [2300, 5, 0.5]], vol: 1.2 }); },
      function () { eclats(c, s, t, { n: [7, 10], h: 390, pas: 0.13, rauque: 0.2, bouche: [[620, 3, 1.1], [1900, 5, 1], [2900, 6, 0.6]], vol: 1.1 }); }])(); },
    ricanement: function (c, s, t) { eclats(c, s, t, { n: [3, 5], h: parmi([300, 240]), pas: 0.12, rauque: 0.15, bouche: I, vol: 1 }); },
    murmure: function (c, s, t) { var i, n = Math.round(entre(3, 6)), d = 0; for (i = 0; i < n; i++) { var u = entre(0.16, 0.34), b = bruit(c, u), f = filtre(c, 'bandpass', entre(1500, 3600), 3), g = enveloppe(c, t + d, [[u * 0.25, 0.5], [u * 0.95, 0.0001]]); b.connect(f); f.connect(g); g.connect(s); b.start(t + d); d += u + entre(0, 0.18); } },
    sifflement: function (c, s, t) { var u = entre(0.9, 1.4), b = bruit(c, u), f = filtre(c, 'bandpass', 5200, 1.6), g = enveloppe(c, t, [[0.12, 0.7], [u * 0.6, 0.55], [u, 0.0001]]); f.frequency.setValueAtTime(3800, t); f.frequency.linearRampToValueAtTime(6200, t + u * 0.5); f.frequency.linearRampToValueAtTime(4200, t + u); b.connect(f); f.connect(g); g.connect(s); b.start(t); },
    craquement: function (c, s, t) { var i, d = 0, n = Math.round(entre(5, 9)); for (i = 0; i < n; i++) { var b = bruit(c, 0.05), f = filtre(c, 'bandpass', entre(700, 2600), 2.5), g = enveloppe(c, t + d, [[0.001, entre(0.4, 1)], [0.045, 0.0001]]); b.connect(f); f.connect(g); g.connect(s); b.start(t + d); d += entre(0.03, 0.2); } },
    coeur: function (c, s, t) { [0, 0.2, 0.85, 1.05].forEach(function (d, i) { sourd(c, s, t + d, 0.16, i % 2 ? 0.5 : 0.8); }); },
    porte: function (c, s, t) { gorge(c, s, t, { duree: 1.3, forme: [[0.2, 0.45], [0.9, 0.55], [1.28, 0.0001]], hauteur: [[0, 210], [0.5, 330], [0.9, 260], [1.3, 410]], battement: 17, rauque: 0.8, bouche: [[900, 7, 1.2], [2100, 9, 1]], clair: 5000 }); },
  };
  var VOLUMES = { rire: 1.8, ricanement: 1.8, rale: 1.9, porte: 3.2, murmure: 2.4, strident: 1.7, hurlement: 1.6, craquement: 2, grognement: 1.2, cri: 1.3, sursaut: 1.4, sifflement: 1.3 }; // pour qu'ils s'entendent tous aussi bien
  var dernierCri = 0;
  // Un son d'ambiance s'efface si un autre vient de partir.
  function glisser(nom, force) { if (Date.now() - dernierCri > 1500) cri(nom, force); }
  // force : 0 à 1. Rend vrai si le son est parti.
  function cri(nom, force) {
    var c = contexte(), niveau = Effets.niveau; if (!c || !CRIS[nom] || !niveau || !tele && !prefs.cris) return false;
    var s = c.createGain(); s.gain.value = (force === undefined ? 1 : force) * (niveau === 1 ? 0.55 : 1) * (VOLUMES[nom] || 1); s.connect(sortie(c));
    if (Son.actif && !Voix.source) { Musique.baisser(true); setTimeout(function () { if (!Voix.source) Musique.baisser(false); }, 1700); }
    dernierCri = Date.now(); CRIS[nom](c, s, c.currentTime + 0.01); setTimeout(function () { s.disconnect(); }, 4500); return true;
  }

  function essayer(nom) { if (!Son.refuse() && Son.debloquer()) Son.ctx.resume().then(function () { cri(nom); }); } // depuis un bouton, même si le son n'est pas encore ouvert

  // ---------- une apparition plein écran, une seconde ----------
  var VISAGES = {
    bete: ['#2a0d0b', '#ff6a4d', '#ffc94a'], zombie: ['#0d1a0e', '#8fbf5a', '#f3f7c6'], spectre: ['#0b0d18', '#cfd8e6', '#ffffff'],
  };
  function visage(nom) {
    var v = VISAGES[nom] || VISAGES.bete, dents = '', i; for (i = 0; i < 9; i++) dents += '<path d="M' + (62 + i * 19.5) + ' ' + (196 - Math.abs(i - 4) * 2) + 'l10 ' + (34 + (i % 2) * 14) + 'l9-' + (34 + (i % 2) * 14) + 'z"/><path d="M' + (66 + i * 18.6) + ' ' + (300 - Math.abs(i - 4) * 6) + 'l9-' + (30 + ((i + 1) % 2) * 14) + 'l9 ' + (30 + ((i + 1) % 2) * 14) + 'z"/>';
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 340" aria-hidden="true"><path d="M150 8C60 6 14 70 18 158c3 70 30 168 132 174 102-6 129-104 132-174C286 70 240 6 150 8z" fill="' + v[1] + '"/><path d="M28 118c30-26 74-20 104 14-32 20-76 18-104-14zM272 118c-30-26-74-20-104 14 32 20 76 18 104-14z" fill="' + v[0] + '"/><circle cx="88" cy="121" r="12" fill="' + v[2] + '"/><circle cx="212" cy="121" r="12" fill="' + v[2] + '"/><circle cx="88" cy="121" r="4"/><circle cx="212" cy="121" r="4"/><path d="M138 164l12-18 12 18-6 8h-12z" fill="' + v[0] + '"/><path d="M50 194c60-14 140-14 200 0 8 66-34 122-100 122S42 260 50 194z" fill="' + v[0] + '"/><g fill="#f6efdc">' + dents + '</g></svg>';
  }
  var dernier = 0;
  // o : { visage: 'bete' | 'zombie' | 'spectre', svg: un dessin à la place, cri: 'cri', texte, muet }. Pas deux à la fois, jamais de clignotement.
  function surgir(o) {
    o = o || {}; var t = Date.now(); if (!Effets.niveau || (!prefs.surprise && !tele) || t - dernier < 2500) return false; dernier = t;
    var e = h('div.surgit' + (calme() ? '.doux' : ''), { 'aria-hidden': 'true' }, h('div', { svg: o.svg || visage(o.visage) }), o.texte ? h('b', {}, o.texte) : null); document.body.appendChild(e);
    if (!o.muet) { cri('impact', 0.8); cri(o.cri || 'cri'); } vibrer('peur'); setTimeout(function () { e.classList.add('part'); }, 850); setTimeout(function () { e.remove(); }, 1200); return true;
  }

  // 3, 2, 1, partez. fin() est appelée au « partez ». Rend une fonction qui annule. Le compte s'arrête pendant la pause.
  function decompte(fin, o) {
    o = o || {}; var n = o.de || 3, vivant = true, b = h('b', {}, n), e = h('div.decompte', { role: 'status' }, o.titre ? h('span', {}, o.titre) : null, b), m; (o.dans || document.body).appendChild(e);
    var apres = o.libre ? window.setTimeout.bind(window) : Pause.setTimeout, oter = o.libre ? window.clearTimeout.bind(window) : Pause.clearTimeout;
    function pas() { if (!vivant) return; if (n < 1) { b.textContent = o.go || 'GO'; e.classList.add('go'); if (Son.actif) Son.jouer([[988, 0, 0.3]]); vibrer('choc'); if (fin) fin(); m = oter && apres(function () { e.remove(); }, 450); return; }
      b.textContent = n; b.style.animation = 'none'; void b.offsetWidth; b.style.animation = ''; if (Son.actif) Son.jouer([[494, 0, 0.14]]); vibrer(50); n--; m = apres(pas, o.pas || 800); }
    pas(); return function () { vivant = false; oter(m); e.remove(); };
  }
  // Un effet demandé par le PC : salon.effet(...). Sans « pour », tous les téléphones crient avec la télé ; avec, le téléphone visé et l'écran sonore.
  function recevoir(m, moi, sonore) {
    var vise = !tele && (!m.pour || m.pour.indexOf(moi) >= 0);
    if (m.surgit && (vise || tele && !m.pour)) { surgir({ visage: m.surgit, cri: m.cri, texte: m.texte, muet: tele && !sonore }); if (sonore && m.pour && !vise && m.cri) cri(m.cri, 0.8); return; }
    if (m.cri && (sonore || vise)) cri(m.cri, m.force); if (vise && m.vibre) vibrer(m.vibre);
  }
  // Ce que toute la table ressent dans une partie, à chaque nouvelle étape : appelée sur chaque téléphone et sur la télé, même muette.
  var vecu = null, bu = 0, OUVERTURE = { zombies: 'rale', evasion: 'grognement', ascenseur: 'porte', spiritueux: 'murmure', undercover: 'craquement', agents: 'murmure', faussenote: 'murmure', toz: 'ricanement', comptoirs: 'hurlement', colosse: 'grognement', traque: 'grognement', tresor: 'craquement', lave: 'impact', minuscules: 'murmure', noel: 'ricanement', wagon: 'porte', porcelaine: 'murmure', carnaval: 'ricanement', volcan: 'grognement', comete: 'impact', coquille: 'grognement', baston: 'porte', flemme: 'rale', vivante: 'ricanement', bebe: 'murmure', criaturas: 'grognement', geant: 'grognement', dinos: 'grognement' };
  function ressentir(s, moi) {
    if (!s) { vecu = null; bu = 0; return; } if (s.pause) return;
    var v = (s.verres || []).reduce(function (m, x) { return Math.max(m, x.n || 0); }, 0); if (v > bu && vecu !== null) setTimeout(function () { glisser('rire', 0.8); }, 900); bu = Math.max(bu, v); // on se moque de qui prend une pénalité
    var k = s.id + s.phase + s.cle; if (k === vecu) return; var premier = vecu === null; vecu = k; if (premier) return;
    var r = s.resultat && s.resultat.lignes && s.resultat.lignes[moi], d = s.defi;
    if (s.phase === 'de' && s.piege) { cri('grognement'); vibrer('alerte'); setTimeout(function () { if (tele || s.actif === moi) surgir({ visage: 'bete', cri: 'rugissement' }); else { cri('rugissement', 0.8); vibrer('choc'); } }, 1300); }
    if (['annonce', 'titre', 'mots', 'voeu', 'regles'].indexOf(s.phase) >= 0 || s.jeu === 'ascenseur' && s.phase === 'jeu') glisser(OUVERTURE[s.jeu] || 'craquement', 0.7);
    if (s.phase === 'intro' && !(d && d.piege)) glisser(['porte', 'craquement', 'murmure', 'sifflement', 'rale', 'ricanement'][(+s.cle || 0) % 6], 0.6);
    if (s.phase === 'mutation' || s.phase === 'evenement') { cri('grognement', 0.7); vibrer('choc'); }
    if (s.phase === 'intro' && d && d.participants && d.participants.indexOf(moi) >= 0) vibrer('alerte');
    if (s.phase === 'resultat' && d && d.fam === 'bombe') cri('explosion');
    if (['resultat', 'manche', 'bilan'].indexOf(s.phase) >= 0 && r && !r.spectateur && !r.neutre) { vibrer(r.ok ? 'bien' : 'rate'); if (r.dernier) setTimeout(function () { glisser('ricanement', 0.8); }, 500); } // le téléphone du dernier ricane
    if (['resultat', 'bilan'].indexOf(s.phase) >= 0 && r && r.place === 1) glisser('sursaut', 0.6);
    if (s.phase === 'fin' && s.classement && tele) glisser('hurlement', 0.8);
    if (s.phase === 'fin' && s.classement) s.classement.forEach(function (c) { if (c.id === moi) { vibrer(c.place === 1 ? 'fin' : 'choc'); glisser(c.place === 1 ? 'hurlement' : 'rale', 0.8); } });
  }
  return { ressentir: ressentir, niveau: 1, prefs: prefs, garder: garder, peutVibrer: possible, vibrer: vibrer, trembler: trembler, cri: cri, essayer: essayer, CRIS: CRIS, surgir: surgir, decompte: decompte, recevoir: recevoir, contexte: contexte };
})();

// La pause : une icône toujours visible, un voile qui cache la question, un décompte à la reprise.
// Pause.setTimeout, Pause.performance… sont des horloges qui s'arrêtent avec elle ; les manettes des mini-jeux s'en servent.
var Pause = (function () {
  var actif = false, depuis = 0, perdu = 0, horloges = {}, numero = 1, images = [], voile = null, vu = '', bouton = null;
  function temps() { return (actif ? depuis : window.performance.now()) - perdu; }
  function armer(o) { o.t = window.performance.now(); o.m = window.setTimeout(function () { if (o.rep) { o.reste = o.rep; armer(o); } else delete horloges[o.id]; o.f(); }, o.reste); }
  function poser(f, ms, rep) { var o = { id: 'p' + numero++, f: f, reste: Math.max(0, +ms || 0), rep: rep ? Math.max(4, +ms || 0) : 0 }; horloges[o.id] = o; if (!actif) armer(o); return o.id; }
  function oter(id) { var o = horloges[id]; if (o) { window.clearTimeout(o.m); delete horloges[id]; } }
  function image(f) { if (actif) { images.push(f); return; } return window.requestAnimationFrame(function () { if (actif) images.push(f); else f(temps()); }); }
  function geler() { if (actif) return; actif = true; depuis = window.performance.now(); for (var k in horloges) { var o = horloges[k]; window.clearTimeout(o.m); o.reste = Math.max(0, o.reste - (depuis - o.t)); } document.body.classList.add('en-pause'); }
  function degeler() { if (!actif) return; actif = false; perdu += window.performance.now() - depuis; for (var k in horloges) armer(horloges[k]); var l = images; images = []; l.forEach(image); document.body.classList.remove('en-pause'); }
  function demander(v) { agir({ type: 'pause', v: v }); }
  // Deux touches pour ce qui ne se rattrape pas : la première prévient, la seconde le fait.
  function sur(texte, type) { return function (e) { var b = e.currentTarget; if (!b.sur) { b.sur = 1; b.textContent = texte; return; } agir({ type: type }); }; }
  var ICONE = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><rect x="5" y="4" width="5" height="16" rx="1.6" fill="currentColor"/><rect x="14" y="4" width="5" height="16" rx="1.6" fill="currentColor"/></svg>';
  // Le son de ce téléphone et la pause vont ensemble : tous les jeux ont donc les deux.
  function creer() { return h('span.commandes', {}, Son.bouton(), h('button.croix.bouton-pause', { type: 'button', 'aria-label': 'Mettre en pause', svg: ICONE, onclick: function () { demander(true); } })); }
  // Appelée à chaque état reçu. s : le salon ; moi : l'identifiant du joueur, ou null sur la télé.
  function suivre(s, moi) {
    var p = !!(s && s.pause), jeu = s && ['attente', 'fin'].indexOf(s.phase) < 0; if (p) geler(); else degeler();
    // Un jeu qui n'a pas prévu de place pour l'icône en reçoit une, flottante.
    var place = document.querySelector('#app .bouton-pause'); if (jeu && moi && s.moi && !place) { if (!bouton) { bouton = creer(); bouton.classList.add('flotte'); document.body.appendChild(bouton); } } else if (bouton) { bouton.remove(); bouton = null; }
    if (place) place.style.visibility = jeu && s.moi ? '' : 'hidden';
    var k = p ? [s.id, s.pausePar, !!s.reprise, moi].join('|') : ''; if (k === vu) return; vu = k;
    if (voile) { if (voile.fin) voile.fin(); voile.remove(); voile = null; } if (!p) return;
    voile = h('div.voile-pause', { role: 'dialog', 'aria-label': 'Pause' });
    if (s.reprise) { voile.fin = Effets.decompte(null, { de: Math.max(1, Math.round(s.reprise / 900)), pas: Math.max(300, s.reprise / 3.05), titre: 'On reprend', dans: voile, libre: true }); if (moi) ajouter(voile, h('button.lien', { type: 'button', onclick: function () { demander(true); } }, 'Attendre encore')); }
    else ajouter(voile, [h('span.signe', { svg: ICONE.replace(/22/g, '72') }), h('h1', {}, 'Pause'), h('p', {}, s.pausePar ? 'Demandée par ' + s.pausePar + '. Tout est figé.' : 'Tout est figé.'), moi && s.moi ? h('button.principal', { type: 'button', onclick: function () { demander(false); } }, 'Reprendre') : h('p', {}, 'Chacun peut reprendre depuis son téléphone.'), moi && s.moi && s.hote === moi ? h('button.lien', { type: 'button', onclick: sur('Touche encore pour tout arrêter', 'terminer') }, 'Arrêter la partie') : null, moi && s.moi ? h('button.lien', { type: 'button', onclick: sur('Touche encore pour quitter', 'quitter') }, 'Quitter la partie') : null]);
    document.body.appendChild(voile);
  }
  return { suivre: suivre, bouton: creer, demander: demander, actif: function () { return actif; }, geler: geler, degeler: degeler, performance: { now: temps }, setTimeout: function (f, ms) { return poser(f, ms); }, clearTimeout: oter, setInterval: function (f, ms) { return poser(f, ms, true); }, clearInterval: oter, requestAnimationFrame: image };
})();
