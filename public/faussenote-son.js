// Fausse Note, le son. Tous les téléphones jouent la même partition, chacun de son côté, à la même heure : rien ne voyage pendant la musique, sauf « à partir de telle seconde, tu joues faux ».
// Trois horloges à accorder : celle du PC (petits allers-retours vers /api/heure, on garde le plus rapide), celle de la page, et celle du haut-parleur (qui a son propre retard).
var Orchestre = (function () {
  var F = FausseNote, ecart = null, mieux = Infinity, sondeA = 0, sondes = 0, ondes = {}, cale = 0;
  try { cale = Math.max(-150, Math.min(150, +localStorage.getItem('laip-fn-cale') || 0)); } catch (e) { /* navigation privée */ }

  // ---------- l'heure du PC ----------
  // Un aller-retour rapide ne peut pas mentir de plus que sa moitié : sur dix essais, le meilleur suffit. On recommence de temps en temps, car deux horloges dérivent.
  function sonder() {
    var a = performance.now(); return fetch('/api/heure', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (r) {
      var b = performance.now(), tour = b - a; mieux += 0.4; if (tour <= mieux) { mieux = tour; ecart = r.t - (a + b) / 2; }
    }, function () { /* le Wi-Fi hésite : on garde l'ancienne heure */ });
  }
  function accorderHeure(combien) { if (sondes > 0) return; sondes = combien || 10; (function encore() { if (sondes-- <= 0) { sondes = 0; return; } sonder().then(function () { setTimeout(encore, 90); }); })(); sondeA = performance.now(); }
  function heurePC() { return ecart === null ? null : performance.now() + ecart; }

  // ---------- l'heure du haut-parleur ----------
  // currentTime avance par paquets : le plus grand écart vu avec l'heure de la page est le plus juste. Le retard du haut-parleur s'y ajoute, quand l'appareil le connaît.
  var ecarts = [];
  function retard(c) {
    if (typeof c.outputLatency === 'number' && c.outputLatency > 0) return Math.min(0.4, c.outputLatency);
    try { var o = c.getOutputTimestamp && c.getOutputTimestamp(), d = o && o.performanceTime > 0 ? c.currentTime - (o.contextTime + (performance.now() - o.performanceTime) / 1000) : 0; if (d > 0.002 && d < 0.4) return d; } catch (e) { /* ancien navigateur */ }
    return c.baseLatency || 0.012;
  }
  function mesurerHautParleur(c) { var x = c.currentTime - performance.now() / 1000; if (ecarts.length && x < Math.max.apply(null, ecarts) - 0.09) ecarts = []; ecarts.push(x); if (ecarts.length > 60) ecarts.shift(); } // un écart qui tombe : le son s'était endormi, on repart de zéro
  // Quand demander une note au moteur audio pour qu'elle s'entende à l'heure p de la page, en millisecondes.
  var retardLisse = null;
  function versAudio(c, p) { var r = retard(c); retardLisse = retardLisse === null || Math.abs(r - retardLisse) > 0.06 ? r : retardLisse + (r - retardLisse) * 0.02; return p / 1000 + Math.max.apply(null, ecarts) - retardLisse - cale / 1000; }

  // ---------- les instruments ----------
  // h : la force de chaque harmonique. att, tenue, fin : l'enveloppe, en secondes. chute : une corde pincée ou une lame frappée, qui s'éteint seule. filtre : [départ, arrivée, durée]. vib : [hertz, centièmes].
  // vol : pour que tous sonnent aussi fort dans un petit haut-parleur (mesuré). Aucun désaccord volontaire : ici, seul le traître a le droit de sonner faux.
  var SONS = {
    trompette: { h: [1, 0.9, 0.85, 0.75, 0.6, 0.45, 0.35, 0.25, 0.18, 0.12], att: 0.03, tenue: 0.8, fin: 0.06, filtre: [900, 5200, 0.09], vib: [5.2, 6], vol: 0.7 },
    violon: { h: [1, 0.6, 0.55, 0.4, 0.3, 0.28, 0.2, 0.15, 0.12, 0.1], att: 0.06, tenue: 0.9, fin: 0.08, filtre: [1800, 5200, 0.12], vib: [5.8, 14], vol: 0.6 },
    xylophone: { h: [1, 0, 0, 0.32, 0, 0, 0, 0, 0, 0.1], att: 0.002, chute: 0.42, bruit: 0.25, vol: 1.15 },
    accordeon: { h: [1, 0.85, 0.5, 0.6, 0.3, 0.35, 0.2, 0.28, 0.12, 0.14], att: 0.045, tenue: 0.95, fin: 0.05, vol: 0.6 },
    flute: { h: [1, 0.35, 0.12, 0.05], att: 0.05, tenue: 0.9, fin: 0.07, vib: [5, 9], bruit: 0.05, vol: 0.42 },
    banjo: { h: [1, 0.8, 0.75, 0.65, 0.55, 0.45, 0.38, 0.32, 0.25, 0.22], att: 0.002, chute: 0.5, filtre: [7000, 1500, 0.3], bruit: 0.18, vol: 1.35 },
    clarinette: { h: [1, 0.05, 0.62, 0.05, 0.42, 0.05, 0.25, 0.04, 0.12], att: 0.035, tenue: 0.9, fin: 0.05, vol: 0.5 },
    boite: { h: [1, 0.12, 0.3, 0.04, 0.05, 0.1], att: 0.002, chute: 1.1, vol: 0.62 },
    orgue: { h: [1, 0.8, 0.45, 0.6, 0, 0.3, 0, 0.35], att: 0.02, tenue: 1, fin: 0.04, bruit: 0.04, vol: 0.5 },
    guitare: { h: [1, 0.62, 0.48, 0.3, 0.2, 0.14, 0.1, 0.06], att: 0.003, chute: 1.2, filtre: [4200, 1000, 0.5], bruit: 0.1, vol: 0.88 },
    ocarina: { h: [1, 0.08, 0.05], att: 0.045, tenue: 0.95, fin: 0.06, vib: [4.4, 9], vol: 0.38 },
    cor: { h: [1, 0.78, 0.45, 0.26, 0.14, 0.08, 0.05], att: 0.05, tenue: 0.85, fin: 0.09, filtre: [500, 2600, 0.12], vol: 0.56 },
  };
  function onde(c, nom) { if (ondes.c !== c) ondes = { c: c }; if (!ondes[nom]) { var a = SONS[nom].h, re = new Float32Array(a.length + 1), im = new Float32Array(a.length + 1); a.forEach(function (x, i) { im[i + 1] = x; }); ondes[nom] = c.createPeriodicWave(re, im); } return ondes[nom]; }
  function bruit(c) { if (ondes.c !== c) ondes = { c: c }; if (!ondes.souffle) { var b = c.createBuffer(1, Math.floor(c.sampleRate * 0.05), c.sampleRate), d = b.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3); ondes.souffle = b; } return ondes.souffle; }
  // Une note. o : { inst, f: hertz, t: heure du moteur audio, d: durée, v: volume, couac: 0 à 1 }. Le couac fait trembler une fausse note, pour les tables qui n'entendent pas les demi-tons.
  function note(c, sortie, o) {
    var S = SONS[o.inst], osc = c.createOscillator(), g = c.createGain(), t = Math.max(o.t, c.currentTime), v = o.v * S.vol, bout = g, long = S.chute ? Math.min(S.chute * 1.6, Math.max(o.d, 0.25) + 0.5) : o.d + S.fin;
    osc.setPeriodicWave(onde(c, o.inst)); osc.frequency.setValueAtTime(o.f, t); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + S.att);
    if (S.chute) g.gain.setTargetAtTime(0.0001, t + S.att, S.chute / 4.6); else { var tenu = Math.max(t + S.att + 0.01, t + o.d * 0.94 - 0.02); g.gain.linearRampToValueAtTime(v * S.tenue, Math.min(tenu, t + S.att + 0.12)); g.gain.setValueAtTime(v * S.tenue, tenu); g.gain.setTargetAtTime(0.0001, tenu, S.fin / 3); }
    if (S.filtre) { var f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(S.filtre[0], t); f.frequency.exponentialRampToValueAtTime(S.filtre[1], t + S.filtre[2]); osc.connect(f); f.connect(g); } else osc.connect(g);
    if (S.vib || o.couac) { var l = c.createOscillator(), p = c.createGain(), dose = o.couac ? 40 * o.couac : S.vib[1]; l.frequency.value = o.couac ? 8.5 : S.vib[0]; p.gain.setValueAtTime(0, t); p.gain.linearRampToValueAtTime(dose, t + (o.couac ? 0.05 : 0.3)); l.connect(p); p.connect(osc.detune); l.start(t); l.stop(t + long + 0.1); }
    if (S.bruit) { var b = c.createBufferSource(), n = c.createGain(); b.buffer = bruit(c); n.gain.value = v * S.bruit; b.connect(n); n.connect(sortie); b.start(t); }
    bout.connect(sortie); osc.start(t); osc.stop(t + long + 0.12); return osc;
  }
  // L'accompagnement de la télé : des accords doux et lents. Un téléviseur a souvent un dixième de seconde de retard, et sur des nappes, ça ne s'entend pas.
  function nappe(c, sortie, accord, ton, t, d, v) { F.ACCORDS[accord].forEach(function (s, i) { var o = c.createOscillator(), g = c.createGain(), m = ton + s - 12 - (ton > 66 ? 12 : 0) + (i === 0 ? 0 : 12); o.type = i ? 'sine' : 'triangle'; o.frequency.value = F.hz(m); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v * (i ? 0.7 : 1), t + Math.min(0.18, d / 3)); g.gain.setValueAtTime(v * (i ? 0.7 : 1), t + d * 0.8); g.gain.linearRampToValueAtTime(0.0001, t + d * 1.12); o.connect(g); g.connect(sortie); o.start(t); o.stop(t + d * 1.2); }); }
  function clic(c, sortie, t, fort) { var o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(fort ? 1568 : 1175, t); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.4, t + 0.003); g.gain.exponentialRampToValueAtTime(0.001, t + 0.09); o.connect(g); g.connect(sortie); o.start(t); o.stop(t + 0.12); }

  // Un limiteur juste avant le haut-parleur : fort, sans jamais saturer.
  var rampe = null; function sortieDe(c) { if (!rampe || rampe.context !== c) { rampe = c.createDynamicsCompressor(); rampe.threshold.value = -8; rampe.knee.value = 6; rampe.ratio.value = 12; rampe.attack.value = 0.002; rampe.release.value = 0.12; Son.emettre(rampe); } return rampe; }

  // ---------- un pupitre par écran ----------
  // partie() dit à chaque instant ce que cet écran joue : une liste de voix { inst, canon, faux, joue(note, t) : le volume, ou 0 }. chef : les clics du départ. fond : la force de l'accompagnement.
  function creer() {
    var S = null, cle = null, p = null, listes = null, i = [0, 0], bus = null, minuteur = null, mes = 0, tac = 0, calage = null;
    function vider() { if (bus) { var b = bus, c = b.context; bus = null; try { b.gain.cancelScheduledValues(c.currentTime); b.gain.setValueAtTime(b.gain.value, c.currentTime); b.gain.linearRampToValueAtTime(0, c.currentTime + 0.06); } catch (e) { /* ancien navigateur */ } setTimeout(function () { b.disconnect(); }, 120); } i = [0, 0]; mes = 0; tac = 0; }
    // L'heure du morceau, en secondes depuis le premier clic. Sans l'heure du PC, on se fie à celle reçue avec le dernier message.
    function temps() { var m = S && S.morceau; if (!m) return 0; if (S.pause) return m.t; var h = heurePC(); return h === null ? m.t + (performance.now() - calage) / 1000 : (h - m.t0) / 1000; }
    function pret() { var c = Son.ctx; return !!c && !Son.coupe && c.state === 'running'; }
    function tic() {
      var m = S && S.morceau; if (!m || S.pause) return; if (performance.now() - sondeA > 9000) accorderHeure(4);
      if (!Son.ctx || Son.coupe || !Son.reveiller() || Son.ctx.state !== 'running') return; var c = Son.ctx; mesurerHautParleur(c); if (ecarts.length < 4) return;
      if (!bus) { bus = c.createGain(); bus.connect(sortieDe(c)); }
      var t = temps(), page = performance.now(), V = S.voix, ton = F.AIRS[m.air].ton, quand = function (x) { return versAudio(c, page + (x - t) * 1000); };
      for (var k = 0; k < 2; k++) { var L = listes[k]; while (i[k] < L.length && L[i[k]].t < t + 0.24) { var n = L[i[k]++]; if (n.t < t - 0.04) continue; for (var v = 0; v < V.length; v++) { var x = V[v]; if ((x.canon ? 1 : 0) !== k) continue; var vol = x.joue(n, n.t); if (!vol) continue; var faux = n.f && F.dedans(x.faux, n.t); note(c, bus, { inst: F.INSTRUMENTS[x.inst].id, f: F.hz(ton + n.s + (faux ? n.f : 0) + (F.INSTRUMENTS[x.inst].octave || 0) * 12), t: quand(n.t), d: n.d, v: vol, couac: faux ? Math.max(0, m.force - 0.7) / 0.3 : 0 }); } } }
      // Le chef bat une mesure pour rien, puis la télé pose les accords.
      if (S.chef) {
        while (tac < p.avant * p.temps && p.heure(-p.avant, tac) < t + 0.24) { var a = p.heure(-p.avant, tac); if (a > t - 0.04 && p.genre !== 'accord') clic(c, bus, quand(a), tac % p.temps === 0); tac++; }
        var A = F.AIRS[m.air].accords.split(' '); while (S.fond && mes < p.mesures && p.heure(mes) < t + 0.24) { var d = p.heure(mes), l = p.heure(mes + 1) - d, x2 = A[mes % A.length].split('-'); if (d > t - 0.05) x2.forEach(function (acc, z) { nappe(c, bus, acc, ton, quand(d + z * l / x2.length), l / x2.length, S.fond * (F.quiJoue(p, mes) === 'tous' ? 1 : 0.6)); }); mes++; }
      }
    }
    return {
      // s : { morceau, pause, voix, chef, fond }
      suivre: function (s) {
        S = s; calage = performance.now(); var m = s.morceau, k = m ? [m.air, m.genre, m.t0, m.graine].join() + (s.pause ? 'p' : '') : null; if (k === cle) return; cle = k; vider(); if (!m) return;
        p = F.programme(m.air, m.ordre.length, { genre: m.genre, sp: m.sp }); var faux = F.fausses(m.air, m.force, m.graine); listes = [F.partition(p, faux, 0), m.sp === 'canon' ? F.partition(p, faux, 1) : []]; if (heurePC() === null) accorderHeure();
      },
      temps: temps, pret: pret, programme: function () { return p; }, demarrer: function () { if (!minuteur) minuteur = setInterval(tic, 45); tic(); }, fin: function () { clearInterval(minuteur); minuteur = null; vider(); },
    };
  }
  // Deux mesures jouées tout de suite, justes ou fausses : on règle le volume et l'on apprend la différence avant de commencer.
  var essaiBus = null;
  function essai(inst, faux) {
    if (Son.refuse() || !Son.debloquer()) return false; Son.reveiller(); var c = Son.ctx; if (essaiBus) { essaiBus.disconnect(); } essaiBus = c.createGain(); essaiBus.connect(sortieDe(c)); var b = essaiBus, F1 = F.fausses('jacques', 0.8, 3), bat = 60 / 132;
    function lancer() { var t = c.currentTime + 0.08; [0, 1, 2].forEach(function (m) { F.mesures('jacques')[m].forEach(function (n, k) { var e = faux ? F1[m][k] || 0 : 0; note(c, b, { inst: F.INSTRUMENTS[inst].id, f: F.hz(67 + n.s + e + (F.INSTRUMENTS[inst].octave || 0) * 12), t: t + (m * 4 + n.b) * bat, d: n.l * bat, v: 0.9, couac: e ? 0.4 : 0 }); }); }); }
    if (c.state === 'running') lancer(); else { var r = c.resume(); if (r && r.then) r.then(lancer, function () { /* pas de geste */ }); } return 12 * bat * 1000;
  }
  function taireEssai() { if (essaiBus) { essaiBus.disconnect(); essaiBus = null; } }
  function caler(d) { cale = Math.max(-150, Math.min(150, cale + d)); try { localStorage.setItem('laip-fn-cale', cale); } catch (e) { /* navigation privée */ } return cale; }

  return { creer: creer, essai: essai, taireEssai: taireEssai, accorderHeure: accorderHeure, heurePC: heurePC, caler: caler, SONS: SONS, note: note, nappe: nappe, clic: clic, limiter: sortieDe, etat: function () { return { ecart: ecart, tour: mieux, retard: retardLisse, cale: cale }; } };
})();
