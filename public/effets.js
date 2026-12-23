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
    var b = h('div.secousse-bord'); document.body.appendChild(b); setTimeout(function () { b.remove(); }, Math.min(900, total + 150));
    var c = contexte(); if (c) l.forEach(function (d, i) { if (i % 2 === 0) bourdon(c, sortie(c), c.currentTime + t / 1000, Math.min(0.45, d / 1000 + 0.05), fort ? 0.9 : 0.55); t += d; });
  }
  function trembler(ms, force) {
    if (calme()) return; var a = document.getElementById('app'), fin = performance.now() + ms; if (!a || a.tremble) return; a.tremble = true;
    (function pas() { var r = fin - performance.now(); if (r <= 0) { a.style.transform = ''; a.tremble = false; return; } var k = force * Math.min(1, r / 200); a.style.transform = 'translate(' + (Math.random() * 2 - 1) * k + 'px,' + (Math.random() * 2 - 1) * k + 'px)'; requestAnimationFrame(pas); })();
  }

  // ---------- les cris, fabriqués à la volée ----------
  function contexte() { return Son.ctx && Son.ctx.state === 'running' ? Son.ctx : null; }
  function sortie(c) { if (!c.effets) { var g = c.createGain(), k = c.createDynamicsCompressor(); k.threshold.value = -14; k.ratio.value = 14; k.attack.value = 0.002; g.connect(k); k.connect(c.destination); c.effets = g; } return c.effets; }
  function gain(c, v) { var g = c.createGain(); g.gain.value = v; return g; }
  function enveloppe(c, t, points) { var g = c.createGain(); g.gain.setValueAtTime(0.0001, t); points.forEach(function (p) { g.gain.linearRampToValueAtTime(Math.max(0.0001, p[1]), t + p[0]); }); return g; }
  function bruit(c, duree) { var n = Math.ceil(c.sampleRate * duree), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (var i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; var s = c.createBufferSource(); s.buffer = b; return s; }
  function filtre(c, type, f, q) { var x = c.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q || 1; return x; }
  function tordre(c, k) { var w = c.createWaveShaper(), n = 513, d = new Float32Array(n); for (var i = 0; i < n; i++) { var x = i * 2 / (n - 1) - 1; d[i] = Math.tanh(x * k); } w.curve = d; return w; }
  function sourd(c, vers, t, duree, v) { var o = c.createOscillator(), g = enveloppe(c, t, [[0.006, v], [duree, 0.0001]]); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(48, t + duree); o.connect(g); g.connect(vers); o.start(t); o.stop(t + duree + 0.05); }
  // Le bourdonnement d'un vibreur. Un haut-parleur de téléphone ne rend rien sous 300 Hz : ce sont les harmoniques qu'on entend.
  function bourdon(c, vers, t, duree, v) {
    var g = enveloppe(c, t, [[0.008, v], [duree - 0.02, v * 0.85], [duree, 0.0001]]), f = filtre(c, 'bandpass', 620, 0.5), hache = gain(c, 0.6), o = c.createOscillator(), prof = gain(c, 0.4), n = bruit(c, duree), ng = gain(c, 0.3);
    o.type = 'square'; o.frequency.value = 34; o.connect(prof); prof.connect(hache.gain); [152, 161].forEach(function (h) { var x = c.createOscillator(); x.type = 'sawtooth'; x.frequency.value = h; x.connect(f); x.start(t); x.stop(t + duree); });
    n.connect(ng); ng.connect(f); f.connect(hache); hache.connect(g); g.connect(vers); n.start(t); o.start(t); o.stop(t + duree); sourd(c, vers, t, duree, v * 0.5);
  }
  // Une gorge : une onde riche, rendue rauque par un battement rapide (c'est ce qui fait dresser l'oreille dans un vrai cri), puis des résonances.
  function gorge(c, vers, t, o) {
    var fin = t + o.duree, som = gain(c, 1), rauque = c.createGain(), lfo = c.createOscillator(), prof = gain(c, o.rauque), env = enveloppe(c, t, o.forme), w = tordre(c, o.force || 3);
    rauque.gain.value = 1 - o.rauque / 2; lfo.type = 'sawtooth'; lfo.frequency.setValueAtTime(o.battement, t); lfo.frequency.linearRampToValueAtTime(o.battement * 1.35, fin); lfo.connect(prof); prof.connect(rauque.gain); lfo.start(t); lfo.stop(fin);
    [0, 13, -17].forEach(function (d) { var x = c.createOscillator(); x.type = 'sawtooth'; x.detune.value = d; o.hauteur.forEach(function (p, i) { if (i) x.frequency.linearRampToValueAtTime(p[1], t + p[0]); else x.frequency.setValueAtTime(p[1], t); }); var v = c.createOscillator(), vg = gain(c, o.vibre || 0); v.frequency.value = 7.5; v.connect(vg); vg.connect(x.detune); v.start(t); v.stop(fin); x.connect(som); x.start(t); x.stop(fin); });
    if (o.souffle) { var n = bruit(c, o.duree), ng = gain(c, o.souffle); n.connect(ng); ng.connect(som); n.start(t); }
    som.connect(rauque); o.formants.forEach(function (f) { var b = filtre(c, 'bandpass', f[0], f[1]), bg = gain(c, f[2]); rauque.connect(b); b.connect(bg); bg.connect(w); });
    w.connect(env); env.connect(vers);
  }
  var CRIS = {
    // un hurlement humain, aigu et rauque
    cri: function (c, s, t) { gorge(c, s, t, { duree: 1.5, forme: [[0.03, 0.5], [0.9, 0.55], [1.45, 0.0001]], hauteur: [[0, 520], [0.12, 1080], [0.8, 1240], [1.5, 700]], battement: 68, rauque: 0.75, vibre: 45, souffle: 0.5, formants: [[1150, 3, 0.8], [2700, 5, 0.9], [3700, 6, 0.7]], force: 3.4 }); },
    // la gueule d'une bête
    rugissement: function (c, s, t) { gorge(c, s, t, { duree: 1.9, forme: [[0.05, 0.75], [1, 0.7], [1.85, 0.0001]], hauteur: [[0, 90], [0.25, 165], [1.1, 120], [1.9, 58]], battement: 31, rauque: 0.9, vibre: 60, souffle: 0.9, formants: [[320, 1.6, 1.2], [760, 2, 0.9], [1900, 3, 0.45]], force: 5 }); sourd(c, s, t, 0.9, 0.6); },
    grognement: function (c, s, t) { gorge(c, s, t, { duree: 1.6, forme: [[0.35, 0.5], [1, 0.45], [1.55, 0.0001]], hauteur: [[0, 52], [0.6, 74], [1.6, 46]], battement: 23, rauque: 0.95, vibre: 30, souffle: 0.6, formants: [[180, 1.4, 1.2], [480, 2, 0.8], [1100, 3, 0.3]], force: 4 }); },
    // les cordes grinçantes d'une scène de meurtre
    strident: function (c, s, t) { [0, 0.17, 0.34, 0.51].forEach(function (d, k) { [1180, 1254, 1660, 1870, 2349].forEach(function (f) { var o = c.createOscillator(), g = enveloppe(c, t + d, [[0.008, 0.085], [k === 3 ? 0.7 : 0.14, 0.0001]]); o.type = 'sawtooth'; o.frequency.setValueAtTime(f * 0.9, t + d); o.frequency.linearRampToValueAtTime(f * (1 + k * 0.03), t + d + 0.07); o.connect(g); g.connect(s); o.start(t + d); o.stop(t + d + 0.8); }); }); },
    impact: function (c, s, t) { sourd(c, s, t, 0.8, 0.9); var n = bruit(c, 0.7), f = filtre(c, 'lowpass', 2600), g = enveloppe(c, t, [[0.004, 0.7], [0.65, 0.0001]]); f.frequency.setValueAtTime(5200, t); f.frequency.exponentialRampToValueAtTime(160, t + 0.6); n.connect(f); f.connect(g); g.connect(s); n.start(t); },
    explosion: function (c, s, t) { CRIS.impact(c, s, t); var n = bruit(c, 1.9), f = filtre(c, 'lowpass', 700), g = enveloppe(c, t, [[0.02, 0.8], [0.4, 0.5], [1.85, 0.0001]]); n.connect(f); f.connect(g); g.connect(s); n.start(t); sourd(c, s, t + 0.03, 1.4, 0.8); },
    rire: function (c, s, t) { [0, 0.2, 0.39, 0.57, 0.74, 0.9].forEach(function (d, i) { gorge(c, s, t + d, { duree: 0.17, forme: [[0.02, 0.55 - i * 0.05], [0.16, 0.0001]], hauteur: [[0, 190 - i * 13], [0.17, 120 - i * 9]], battement: 38, rauque: 0.6, souffle: 0.5, formants: [[620, 3, 1.2], [1250, 4, 0.8], [2500, 5, 0.3]], force: 3 }); }); },
    murmure: function (c, s, t) { [0, 0.35, 0.62, 1.05].forEach(function (d, i) { var n = bruit(c, 0.32), f = filtre(c, 'bandpass', [2300, 3400, 1700, 2800][i], 3), g = enveloppe(c, t + d, [[0.06, 0.5], [0.3, 0.0001]]); n.connect(f); f.connect(g); g.connect(s); n.start(t + d); }); },
    coeur: function (c, s, t) { [0, 0.2, 0.85, 1.05].forEach(function (d, i) { sourd(c, s, t + d, 0.16, i % 2 ? 0.6 : 0.9); }); },
    porte: function (c, s, t) { gorge(c, s, t, { duree: 1.3, forme: [[0.2, 0.14], [0.9, 0.2], [1.28, 0.0001]], hauteur: [[0, 210], [0.5, 330], [0.9, 260], [1.3, 410]], battement: 17, rauque: 0.95, formants: [[900, 8, 1], [2100, 10, 0.8]], force: 2 }); },
  };
  // force : 0 à 1. Rend vrai si le son est parti.
  function cri(nom, force) {
    var c = contexte(), niveau = Effets.niveau; if (!c || !CRIS[nom] || !niveau || !tele && !prefs.cris) return false;
    var s = c.createGain(); s.gain.value = (force === undefined ? 1 : force) * (niveau === 1 ? 0.45 : 0.95); s.connect(sortie(c));
    if (Son.actif && !Voix.source) { Musique.baisser(true); setTimeout(function () { if (!Voix.source) Musique.baisser(false); }, 1700); }
    CRIS[nom](c, s, c.currentTime + 0.01); setTimeout(function () { s.disconnect(); }, 3500); return true;
  }

  function essayer(nom) { if (Son.debloquer()) Son.ctx.resume().then(function () { cri(nom); }); } // depuis un bouton, même si le son n'est pas encore ouvert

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
  var vecu = null;
  function ressentir(s, moi) {
    if (!s) { vecu = null; return; } if (s.pause) return; var k = s.id + s.phase + s.cle; if (k === vecu) return; var premier = vecu === null; vecu = k; if (premier) return;
    var r = s.resultat && s.resultat.lignes && s.resultat.lignes[moi], d = s.defi;
    if (s.phase === 'de' && s.piege) { cri('grognement'); vibrer('alerte'); setTimeout(function () { if (tele || s.actif === moi) surgir({ visage: 'bete', cri: 'rugissement' }); else { cri('rugissement', 0.8); vibrer('choc'); } }, 1300); }
    if (s.phase === 'mutation' || s.phase === 'evenement') { cri('grognement', 0.7); vibrer('choc'); }
    if (s.phase === 'intro' && d && d.participants && d.participants.indexOf(moi) >= 0) vibrer('alerte');
    if (s.phase === 'resultat' && d && d.fam === 'bombe') cri('explosion');
    if (['resultat', 'manche', 'bilan'].indexOf(s.phase) >= 0 && r && !r.spectateur && !r.neutre) vibrer(r.ok ? 'bien' : 'rate');
    if (s.phase === 'fin' && s.classement) s.classement.forEach(function (c) { if (c.id === moi) vibrer(c.place === 1 ? 'fin' : 'choc'); });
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
  var ICONE = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><rect x="5" y="4" width="5" height="16" rx="1.6" fill="currentColor"/><rect x="14" y="4" width="5" height="16" rx="1.6" fill="currentColor"/></svg>';
  function creer() { return h('button.croix.bouton-pause', { type: 'button', 'aria-label': 'Mettre en pause', svg: ICONE, onclick: function () { demander(true); } }); }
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
    else ajouter(voile, [h('span.signe', { svg: ICONE.replace(/22/g, '72') }), h('h1', {}, 'Pause'), h('p', {}, s.pausePar ? 'Demandée par ' + s.pausePar + '. Tout est figé.' : 'Tout est figé.'), moi && s.moi ? h('button.principal', { type: 'button', onclick: function () { demander(false); } }, 'Reprendre') : h('p', {}, 'Chacun peut reprendre depuis son téléphone.'), moi && s.moi ? h('button.lien', { type: 'button', onclick: function (e) { var b = e.currentTarget; if (!b.sur) { b.sur = 1; b.textContent = 'Touche encore pour quitter'; return; } agir({ type: 'quitter' }); } }, 'Quitter la partie') : null]);
    document.body.appendChild(voile);
  }
  return { suivre: suivre, bouton: creer, demander: demander, actif: function () { return actif; }, geler: geler, degeler: degeler, performance: { now: temps }, setTimeout: function (f, ms) { return poser(f, ms); }, clearTimeout: oter, setInterval: function (f, ms) { return poser(f, ms, true); }, clearInterval: oter, requestAnimationFrame: image };
})();
