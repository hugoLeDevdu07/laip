// La bande son : plusieurs styles composés à la volée. Aucun fichier, aucun droit d'auteur.
// Chaque style joue cinq humeurs, que la partie choisit (voir Ambiance dans outils.js) :
// attente (salle d'attente), plateau (entre deux défis), defi (action), bete (menace), fin (podium).
// Ajouter un style : une entrée dans STYLES ici, et son identifiant dans lib/musique.js.
var Musique = (function () {
  var LA = 220; // la note 0 ; toutes les hauteurs sont en demi-tons autour d'elle
  function hz(n) { return LA * Math.pow(2, n / 12); }
  function hasard(p) { return Math.random() < p; }
  function parmi(l) { return l[Math.floor(Math.random() * l.length)]; }

  // ---------- les instruments ----------
  var bruit = null, salles = {}, ondes = {};
  function leBruit() {
    if (bruit) return bruit;
    var c = Son.ctx, n = c.sampleRate * 2, d, i; bruit = c.createBuffer(1, n, c.sampleRate); d = bruit.getChannelData(0);
    for (i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    return bruit;
  }
  function salle(duree) { // l'écho d'une pièce : du bruit qui s'éteint
    if (salles[duree]) return salles[duree];
    var c = Son.ctx, n = Math.floor(c.sampleRate * duree), b = c.createBuffer(2, n, c.sampleRate);
    for (var v = 0; v < 2; v++) { var d = b.getChannelData(v), bas = 0; for (var i = 0; i < n; i++) { bas += ((Math.random() * 2 - 1) - bas) * (0.7 - 0.5 * i / n); d[i] = bas * Math.pow(1 - i / n, 2.6); } }
    return (salles[duree] = b);
  }
  function impulsion(largeur) { // l'onde rectangulaire des vieilles consoles
    if (ondes[largeur]) return ondes[largeur];
    var re = new Float32Array(24), im = new Float32Array(24);
    for (var i = 1; i < 24; i++) re[i] = 2 / (i * Math.PI) * Math.sin(Math.PI * i * largeur);
    return (ondes[largeur] = Son.ctx.createPeriodicWave(re, im));
  }

  // Une table de mixage par morceau : on peut l'éteindre d'un coup, avec toutes ses notes encore en l'air.
  function Table(S, croche) {
    var c = Son.ctx, T = this;
    T.gain = c.createGain(); T.gain.gain.value = S.niveau; T.gain.connect(volume);
    T.sec = c.createGain(); T.sec.connect(T.gain);
    T.pompe = c.createGain(); T.pompe.connect(T.gain); // ce qui s'écrase sous la grosse caisse
    T.salle = c.createGain(); T.salle.gain.value = S.salle; var v = c.createConvolver(); v.buffer = salle(S.duree); T.salle.connect(v); v.connect(T.pompe);
    T.echo = c.createGain(); T.echo.gain.value = 1; var d = c.createDelay(2), r = c.createGain(), f = c.createBiquadFilter();
    d.delayTime.value = Math.min(1.9, croche * 1.5); r.gain.value = 0.42; f.type = 'lowpass'; f.frequency.value = 2600;
    T.echo.connect(d); d.connect(f); f.connect(r); r.connect(d); f.connect(T.pompe);
    T.restes = [T.gain, T.sec, T.pompe, T.salle, v, T.echo, d, r, f];
  }
  Table.prototype = {
    taire: function (t) { var T = this; T.gain.gain.setValueAtTime(T.gain.gain.value, t); T.gain.gain.linearRampToValueAtTime(0, t + 0.45); setTimeout(function () { T.restes.forEach(function (x) { x.disconnect(); }); }, 900); },
    // Une enveloppe et un filtre facultatif, vers la table et ses effets.
    voie: function (o, t, duree, v) {
      var c = Son.ctx, g = c.createGain(), a = o.attaque || 0.006, entree = g;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a);
      if (o.tenue) { g.gain.setValueAtTime(v, t + Math.max(a, duree - o.tenue)); g.gain.linearRampToValueAtTime(0.0001, t + duree); }
      else g.gain.exponentialRampToValueAtTime(Math.max(0.0004, v * 0.004), t + Math.max(a + 0.02, duree));
      if (o.coupe) {
        var f = c.createBiquadFilter(); f.type = o.filtre || 'lowpass'; f.Q.value = o.q || 0.7; f.frequency.setValueAtTime(o.coupe, t);
        if (o.vers) f.frequency.exponentialRampToValueAtTime(o.vers, t + (o.balaye || duree));
        f.connect(g); entree = f;
      }
      var s = g; if (o.pan && c.createStereoPanner) { s = c.createStereoPanner(); s.pan.value = o.pan; g.connect(s); }
      s.connect(o.pompe ? this.pompe : this.sec);
      if (o.salle) { var x = c.createGain(); x.gain.value = o.salle; s.connect(x); x.connect(this.salle); }
      if (o.echo) { var y = c.createGain(); y.gain.value = o.echo; s.connect(y); y.connect(this.echo); }
      return entree;
    },
    // n : une note ou un accord. o.onde, o.desaccord (en centièmes), o.glisse (note de départ), o.vibre.
    note: function (n, t, duree, v, o) {
      var c = Son.ctx, e = this.voie(o, t, duree, v), L = o.desaccord ? [-o.desaccord, o.desaccord] : [0];
      (n.length ? n : [n]).forEach(function (x) { L.forEach(function (d) {
        var s = c.createOscillator(); if (o.largeur) s.setPeriodicWave(impulsion(o.largeur)); else s.type = o.onde || 'sine';
        if (o.glisse !== undefined) { s.frequency.setValueAtTime(hz(x + o.glisse), t); s.frequency.exponentialRampToValueAtTime(hz(x), t + (o.temps || 0.08)); } else s.frequency.setValueAtTime(hz(x), t);
        if (o.chute) s.frequency.exponentialRampToValueAtTime(hz(x + o.chute), t + duree);
        s.detune.value = d;
        if (o.vibre) { var l = c.createOscillator(), p = c.createGain(); l.frequency.value = 5.4; p.gain.value = o.vibre; l.connect(p); p.connect(s.detune); l.start(t); l.stop(t + duree + 0.05); }
        s.connect(e); s.start(t); s.stop(t + duree + 0.05);
      }); });
    },
    souffle: function (t, duree, v, o) {
      var s = Son.ctx.createBufferSource(); s.buffer = leBruit(); s.loop = true; s.connect(this.voie(o, t, duree, v)); s.start(t, Math.random()); s.stop(t + duree + 0.05);
    },
    cloche: function (n, t, duree, v, o) { // modulation de fréquence : boîte à musique, piano électrique, marimba
      var c = Son.ctx, s = c.createOscillator(), m = c.createOscillator(), p = c.createGain(), f = hz(n), e = this.voie(o, t, duree, v);
      s.frequency.value = f; m.frequency.value = f * (o.rapport || 3.5); s.detune.value = m.detune.value = o.faux || 0;
      p.gain.setValueAtTime(f * (o.brillance || 1.4), t); p.gain.exponentialRampToValueAtTime(f * 0.01, t + duree * (o.claquant || 0.4));
      m.connect(p); p.connect(s.frequency); s.connect(e); s.start(t); m.start(t); s.stop(t + duree + 0.05); m.stop(t + duree + 0.05);
    },
    grosse: function (t, v, o) {
      o = o || {}; var c = Son.ctx, s = c.createOscillator(), d = o.duree || 0.28;
      s.frequency.setValueAtTime(o.haut || 170, t); s.frequency.exponentialRampToValueAtTime(o.bas || 48, t + (o.chute || 0.09));
      s.connect(this.voie({ attaque: 0.002, salle: o.salle }, t, d, v)); s.start(t); s.stop(t + d + 0.05);
      if (!o.mat) this.souffle(t, 0.015, v * 0.25, { filtre: 'highpass', coupe: 2500 });
      if (o.pompe) { var g = this.pompe.gain; g.setValueAtTime(1 - o.pompe, t); g.linearRampToValueAtTime(1, t + (o.retour || 0.24)); }
    },
    claire: function (t, v, o) { o = o || {}; this.souffle(t, o.duree || 0.16, v, { filtre: 'bandpass', coupe: o.ton || 1900, q: 0.6, salle: o.salle || 0.15 }); if (!o.sec) this.note(-2, t, 0.09, v * 0.7, { onde: 'triangle', chute: -7 }); },
    mains: function (t, v, o) { for (var i = 0; i < 3; i++) this.souffle(t + i * 0.011, i === 2 ? 0.17 : 0.02, v, { filtre: 'bandpass', coupe: 1500, q: 1.1, salle: (o && o.salle) || 0.25 }); },
    cymbale: function (t, v, longue) { this.souffle(t, longue || 0.045, v, { filtre: 'highpass', coupe: longue ? 6800 : 8200, attaque: 0.002, pan: 0.15 }); },
  };

  // ---------- la composition ----------
  // Une phrase de quatre mesures : un motif, sa reprise, et une réponse. L'oreille s'accroche, sans jamais entendre deux fois la même soirée.
  function motif(densite, pas) {
    var m = [], d = Math.floor(Math.random() * 4) + 2;
    for (var i = 0; i < 16; i++) {
      if (i % (pas || 2) === 0 && hasard(i % 8 === 0 ? 0.9 : densite)) { d = Math.max(0, Math.min(9, d + parmi([-2, -1, -1, 0, 1, 1, 2]))); m.push(d); } else m.push(null);
    }
    return m;
  }
  function phrase(densite, pas) { var a = motif(densite, pas), b = motif(densite, pas), c = a.slice(0, 8).concat(b.slice(8)); return [a, a, c, b]; }
  function degre(gamme, d) { return gamme[d % gamme.length] + 12 * Math.floor(d / gamme.length); }
  // Sur les temps forts, la mélodie se pose sur l'accord ; entre les deux, elle suit la gamme.
  function chant(gamme, accord, d, fort) {
    var n = degre(gamme, d); if (!fort) return n;
    var mieux = n, ecart = 99; accord.forEach(function (x) { for (var o = -24; o <= 24; o += 12) if (Math.abs(x + o - n) < ecart) { ecart = Math.abs(x + o - n); mieux = x + o; } });
    return mieux;
  }
  var MINEUR = [0, 2, 3, 5, 7, 8, 10], PENTA = [0, 3, 5, 7, 10], MAJEUR = [0, 2, 4, 5, 7, 9, 11], PENTAMAJ = [0, 2, 4, 7, 9];

  // Un style : niveau (volume égalisé entre les styles), salle et duree (réverbération), tempo de chaque humeur, et pas(M), appelé seize fois par mesure.
  // M : T la table, t l'heure de la note, d la durée d'un pas, k le pas (0 à 15), m la mesure depuis le début, h l'humeur, p la mémoire de la phrase.
  var STYLES = {
    maison: { nom: 'LAIP', icone: '👁️', texte: 'L’originale', niveau: 1.55, salle: 0, duree: 0.5, tempo: { attente: 96, plateau: 108, defi: 138, bete: 76, fin: 122 },
      humeurs: { // basse (demi-tons), accords, volume des percussions, forme de la mélodie
        attente: [[[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14]], 0.5, 'triangle'],
        plateau: [[[0, 3, 7], [8, 12, 15], [3, 7, 10], [10, 14, 17]], 0.8, 'triangle'],
        defi: [[[0, 3, 7], [0, 3, 8], [5, 8, 12], [7, 11, 14]], 1, 'square'],
        bete: [[[0, 3, 6], [1, 4, 7], [0, 3, 6], [-2, 3, 6]], 0.6, 'sawtooth'],
        fin: [[[0, 4, 7], [7, 11, 14], [9, 12, 16], [5, 9, 12]], 1, 'triangle'],
      },
      pas: function (M) {
        if (M.k % 2) return;
        var H = this.humeurs[M.h], croche = M.d * 2, k = M.k / 2, A = H[0][M.m % 4], t = M.t + (k % 2 ? croche * 0.12 : 0), ici = M.T.sec, p = M.p;
        if (M.m % 4 === 0 && k === 0) p.motif = [0, 1, 2, 3, 4, 5, 6, 7].map(function () { return Math.random() < 0.55 ? Math.floor(Math.random() * 5) : -1; });
        if (k % 4 === 0 || (k === 6 && M.h !== 'bete')) Son.note(hz(A[0] - 24 + (k === 6 ? 7 : 0)), t, croche * 1.7, 0.16, 'triangle', ici);
        if (k === 0) A.forEach(function (n) { Son.note(hz(n - 12), t, croche * 7, 0.03, H[2], ici); });
        if (p.motif[k] >= 0) Son.note(hz(A[p.motif[k] % 3] + (p.motif[k] > 2 ? 12 : 0)), t, croche * 1.2, H[2] === 'triangle' ? 0.06 : 0.022, H[2], ici);
        if (k % 4 === 0) Son.note(k ? 95 : 70, t, 0.13, 0.22 * H[1], 'sine', ici);
        if (k % 2) Son.note(6200, t, 0.03, 0.014 * H[1], 'square', ici);
      } },

    techno: { nom: 'Techno', icone: '🔊', texte: 'Grosse caisse et acide', niveau: 0.5, salle: 0.5, duree: 1.6, tempo: { attente: 122, plateau: 127, defi: 138, bete: 118, fin: 132 },
      pas: function (M) {
        var T = M.T, t = M.t, d = M.d, k = M.k, h = M.h, p = M.p, m = M.m, monte = m % 8 === 7 && h !== 'bete', force = { attente: 0.6, plateau: 0.8, defi: 1, bete: 0.9, fin: 1 }[h];
        var R = h === 'fin' ? [0, 8, 3, 10][m % 4] : h === 'bete' ? [0, 0, 1, 0][m % 4] : [0, 0, 0, 0, 3, 3, -2, -2][m % 8];
        if (k === 0 && m % 8 === 0) { // la ligne acide change toutes les huit mesures
          p.acide = []; for (var i = 0; i < 16; i++) p.acide.push(hasard(0.72) ? parmi([0, 0, 0, 12, 3, 7, 10, 1, -2]) : null); p.acide[0] = 0;
          p.coups = parmi([[0, 3, 6, 11], [2, 5, 10, 13], [0, 6, 7, 14], [3, 6, 10, 15]]);
        }
        if (!(monte && k >= 8) && k % 4 === 0) T.grosse(t, 0.62 * force, { pompe: 0.72, retour: d * 3.4, duree: 0.3 });
        if (h === 'bete' && k === 14) T.grosse(t, 0.4, { duree: 0.4, bas: 40 });
        if (k % 4 === 2) T.note(R - 24, t, d * 1.7, 0.27, { onde: 'sawtooth', coupe: 900, vers: 180, pompe: true });
        if (k % 4 === 2) T.cymbale(t, 0.18 * force, 0.16); else if (h !== 'attente') T.cymbale(t, k % 2 ? 0.05 : 0.07);
        if (k % 8 === 4 && h !== 'attente' && h !== 'bete') T.mains(t, 0.17 * force);
        if (monte && h !== 'attente') { if (k >= 8) T.claire(t, 0.05 + 0.012 * (k - 8), { sec: true, duree: 0.08 }); if (k === 0) T.souffle(t, d * 16, 0.09, { filtre: 'bandpass', coupe: 500, vers: 7000, q: 1.2, attaque: d * 15, salle: 0.3 }); }
        if (m % 8 === 0 && k === 0 && m) T.souffle(t, 1.6, 0.1, { filtre: 'highpass', coupe: 5000, salle: 0.4 });
        var ouvre = 380 + 1700 * (0.5 - 0.5 * Math.cos((m * 16 + k) / 256 * 2 * Math.PI * 2));
        if (h === 'defi' || h === 'bete' || (h === 'plateau' && m % 8 >= 4)) { var a = p.acide[k]; if (a !== null) T.note(R + a - 12, t, d * (hasard(0.2) ? 1.8 : 0.9), h === 'bete' ? 0.1 : 0.14, { onde: 'sawtooth', coupe: ouvre * (h === 'bete' ? 1.1 : 2.2), vers: ouvre * 0.5, q: 11, pompe: true, echo: 0.12, pan: -0.2 }); }
        if (h !== 'bete' && p.coups.indexOf(k) >= 0) T.note(h === 'fin' && R ? [R, R + 4, R + 7, R + 12] : [R, R + 3, R + 7, R + 10], t, h === 'fin' ? 0.3 : 0.18, h === 'fin' ? 0.05 : 0.075, { onde: 'sawtooth', desaccord: 9, coupe: h === 'attente' ? 1300 : 2400, vers: 400, q: 2, pompe: true, salle: 0.4, echo: 0.45, pan: 0.2 });
        if (h === 'fin') { if (k === 0) T.note([R, R + (R === 0 ? 3 : 4), R + 7, R + 12], t, d * 16, 0.028, { onde: 'sawtooth', desaccord: 12, coupe: 2600, attaque: 0.05, tenue: 0.15, pompe: true, salle: 0.4 }); if (k % 2 === 0) T.note(R + 12 + [0, 7, 12, 7, 15, 12, 7, 3][k / 2] + (R === 0 || k !== 8 && k !== 14 ? 0 : 1), t, 0.2, 0.05, { onde: 'square', coupe: 3000, vers: 900, echo: 0.4, pompe: true }); }
        if (h === 'bete' && k === 0) T.note([R - 12, R - 11], t, d * 16, 0.05, { onde: 'sawtooth', coupe: 200, vers: 900, q: 5, attaque: 0.4, tenue: 0.2, pompe: true, salle: 0.5 });
      } },

    horreur: { nom: 'Horreur', icone: '🩸', texte: 'Boîte à musique et cœur qui bat', niveau: 0.38, salle: 0.9, duree: 2.8, tempo: { attente: 63, plateau: 72, defi: 126, bete: 56, fin: 84 },
      pas: function (M) {
        var T = M.T, t = M.t, d = M.d, k = M.k, h = M.h, p = M.p, m = M.m, mes = d * 16, R = [0, 0, -1, 1][m % 4], vif = h === 'defi';
        if (k === 0 && m % 4 === 0) { p.boite = [0, 7, 3, 8, 6, 3, 1, -1].map(function (n) { return hasard(0.72) ? n + parmi([0, 0, 0, 12, -1]) : null; }); p.cri = 4 + Math.floor(Math.random() * 10); }
        // le bourdon : deux basses presque justes, qui frottent
        if (k === 0) { T.note([-24 + R, -17 + R], t, mes + 0.6, vif ? 0.07 : 0.12, { onde: 'sawtooth', desaccord: 14, coupe: 230, vers: vif ? 700 : 420, q: 3, attaque: 0.5, tenue: 0.6, salle: 0.25 });
          T.souffle(t, mes, 0.05, { filtre: 'bandpass', coupe: parmi([320, 420, 560]), vers: parmi([500, 760, 980]), q: 5, attaque: mes * 0.5, tenue: mes * 0.45, salle: 0.5, pan: parmi([-0.6, 0.6]) }); }
        // le cœur
        if (vif ? k % 8 === 0 || k % 8 === 2 : k === 0 || k === 2 || (h === 'plateau' && (k === 8 || k === 10))) T.grosse(t, (k % 8 === 0 ? 0.6 : 0.42), { haut: 95, bas: 38, duree: 0.34, mat: true, salle: 0.12 });
        // la boîte à musique, un peu fausse
        if (!vif && h !== 'bete' && k % 2 === 0) { var n = p.boite[k / 2]; if (n !== null && (h !== 'attente' || m % 2 === 0)) T.cloche(n + 24, t + Math.random() * 0.03, 1.5, 0.075, { rapport: 4.02, brillance: 0.9, claquant: 0.15, faux: parmi([-24, -9, 0, 12]), salle: 0.6, echo: 0.2, pan: 0.3 }); }
        if (vif) { // cordes hachées et ferraille
          var S = [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 3, 0, 1, 0, 6, 1][k], accent = [0, 3, 6, 10, 13].indexOf(k) >= 0;
          T.note([R + S, R + S + (accent ? 13 : 12)], t, d * 0.85, accent ? 0.15 : 0.085, { onde: 'sawtooth', desaccord: accent ? 7 : 0, coupe: accent ? 3200 : 1500, vers: 600, salle: 0.25, pan: -0.2 });
          if (k === 4 || k === 12) T.souffle(t, 0.5, 0.12, { filtre: 'bandpass', coupe: 2700, vers: 1500, q: 7, salle: 0.6, pan: 0.3 });
          if (k % 4 === 2) T.cymbale(t, 0.05);
          if (k === 0 && m % 4 === 3) T.note([12, 13, 18], t, mes, 0.05, { onde: 'sawtooth', desaccord: 18, glisse: -7, temps: mes, coupe: 700, vers: 3800, attaque: mes * 0.85, salle: 0.6 });
        }
        if (!vif && k === p.cri && m % 4 === 2) T.note([24, 25, 30, 31], t, 3.2, 0.018, { onde: 'sawtooth', desaccord: 22, vibre: 18, coupe: 1400, vers: 3000, q: 1, attaque: 1.4, tenue: 1.5, salle: 1, pan: -0.4 });
        if (h === 'bete') { // des pas, et quelque chose qui gémit
          if (k === 0 || k === 7) { T.grosse(t, 0.75, { haut: 120, bas: 30, duree: 0.9, chute: 0.2, salle: 0.5 }); T.souffle(t, 0.9, 0.16, { coupe: 400, vers: 60, salle: 0.6 }); }
          if (k === 10) T.note([-12, -11], t, d * 9, 0.09, { onde: 'sawtooth', chute: parmi([-5, -7, 3]), vibre: 30, coupe: 500, vers: 1100, q: 6, attaque: 0.3, tenue: 0.6, salle: 0.6 });
          if (k === 4 && m % 2) T.souffle(t, d * 11, 0.11, { filtre: 'bandpass', coupe: 700, vers: 4200, q: 2, attaque: d * 10.5, salle: 0.5 });
        }
        if (h === 'fin' && k % 8 === 0) T.note([[0, 3, 7], [-4, 0, 3], [5, 8, 12], [-5, -1, 2]][m % 4], t, d * 7.5, 0.05, { onde: 'triangle', desaccord: 6, salle: 0.6, attaque: 0.1, tenue: 0.4 });
      } },

    arcade: { nom: 'Arcade', icone: '👾', texte: 'Huit bits, vieille console', niveau: 0.38, salle: 0, duree: 0.5, tempo: { attente: 116, plateau: 134, defi: 164, bete: 104, fin: 144 },
      pas: function (M) {
        var T = M.T, t = M.t, d = M.d, k = M.k, h = M.h, p = M.p, m = M.m, sombre = h === 'bete', mineur = h === 'defi';
        var A = (sombre ? [[0, 3, 6], [1, 4, 7], [0, 3, 6], [-1, 2, 6]] : mineur ? [[0, 3, 7], [-4, 0, 3], [3, 7, 10], [-2, 2, 5]] : [[0, 4, 7], [-5, -1, 2], [-3, 0, 4], [-7, -3, 0]])[m % 4];
        if (k === 0 && m % 8 === 0) p.chant = phrase(h === 'defi' ? 0.7 : 0.55, 2);
        var c = p.chant[m % 4][k];
        if (c !== null && !(h === 'attente' && m % 8 >= 4)) T.note(chant(mineur ? MINEUR : sombre ? [0, 1, 3, 4, 6, 7, 9, 10] : MAJEUR, A, c, k % 4 === 0) + (sombre ? 0 : 12), t, d * 1.9, 0.13, { largeur: 0.25, tenue: 0.03, vibre: 8, pan: 0.1 });
        // un accord joué note à note, si vite qu'il a l'air plaqué
        for (var i = 0; i < 2; i++) T.note(A[(k * 2 + i) % 3] + 12 * (Math.floor((k * 2 + i) / 3) % 2), t + i * d / 2, d * 0.48, 0.042, { largeur: 0.125, tenue: 0.01, pan: -0.25 });
        if (sombre ? k % 4 === 0 : k % 2 === 0) T.note(A[0] - 12 + (k % 4 === 2 ? 12 : 0) - (sombre ? 12 : 0), t, d * (sombre ? 3 : 1.6), 0.24, { onde: 'triangle', tenue: 0.02 });
        if (k % 8 === 0 || (h === 'defi' && k === 6)) T.note(-12, t, 0.09, 0.3, { onde: 'triangle', chute: -24 });
        if (k % 8 === 4 && h !== 'attente') T.souffle(t, 0.11, 0.12, { filtre: 'highpass', coupe: 1400 });
        if (k % 2 === 0 && !sombre) T.souffle(t, 0.025, 0.055, { filtre: 'highpass', coupe: 7000 });
        if (m % 4 === 3 && k >= 12 && !sombre) T.note(12 + (k - 12) * 4, t, d * 0.8, 0.07, { largeur: 0.5, tenue: 0.01 });
      } },

    funk: { nom: 'Disco funk', icone: '🪩', texte: 'Basse et boule à facettes', niveau: 0.6, salle: 0.35, duree: 1.2, tempo: { attente: 104, plateau: 112, defi: 124, bete: 92, fin: 118 },
      pas: function (M) {
        var T = M.T, t = M.t + (M.k % 2 ? M.d * 0.1 : 0), d = M.d, k = M.k, h = M.h, p = M.p, m = M.m, sombre = h === 'bete';
        var A = (sombre ? [[0, 3, 7, 10], [0, 3, 7, 10], [1, 5, 8, 11], [0, 3, 6, 10]] : h === 'fin' ? [[-4, 0, 3, 7], [-2, 2, 5, 9], [0, 3, 7, 10], [0, 3, 7, 10]] : [[0, 3, 7, 10], [5, 9, 12, 15], [-4, 0, 3, 7], [-5, -1, 2, 5]])[m % 4], R = A[0];
        if (k === 0 && m % 4 === 0) { p.basse = parmi([[0, null, 12, 0, null, 0, 12, null, 0, null, 12, null, 10, 12, null, 7], [0, null, null, 0, 12, null, 0, null, 0, 0, 12, null, 7, null, 10, 12], [0, 0, 12, null, 0, null, 12, 10, null, 0, 12, null, 0, 7, 10, null]]); p.guitare = parmi([[2, 3, 6, 10, 11, 14], [0, 3, 6, 7, 10, 13, 14], [2, 5, 6, 10, 13]]); p.cuivres = parmi([[0, 3, 6], [6, 8, 11], [0, 2, 10]]); p.chant = phrase(0.4, 2); }
        if (sombre ? k === 0 || k === 7 || k === 10 : k % 4 === 0) T.grosse(t, 0.5, { pompe: 0.35, retour: d * 2, duree: 0.22 });
        if (k % 8 === 4) { T.claire(t, 0.16); if (h !== 'attente') T.mains(t, 0.1); }
        if (k % 4 === 2) T.cymbale(t, h === 'attente' ? 0.07 : 0.11, 0.13); else T.cymbale(t, k % 2 ? 0.03 : 0.05);
        var b = p.basse[k]; if (b !== null) T.note(R - 24 + b + (sombre && b === 12 ? -2 : 0), t, d * 1.15, 0.3, { onde: 'sawtooth', coupe: b >= 10 ? 1900 : 950, vers: 220, q: 3 });
        if (p.guitare.indexOf(k) >= 0) T.note([A[1] + 12, A[2] + 12, A[3] + 12], t, 0.075, 0.05, { onde: 'sawtooth', filtre: 'bandpass', coupe: 900 + 1500 * Math.abs(Math.sin((m * 16 + k) * 0.4)), q: 2.4, pan: 0.45, salle: 0.15 });
        if (k === 0) A.forEach(function (n, i) { T.cloche(n, t + i * 0.008, d * 13, 0.04, { rapport: 1, brillance: 0.9, claquant: 0.3, pan: -0.3, salle: 0.3 }); });
        if ((h === 'defi' || h === 'fin') && m % 4 === 3 && p.cuivres.indexOf(k) >= 0) T.note([A[0] + 12, A[2] + 12, A[3] + 12], t, 0.16, 0.05, { onde: 'sawtooth', desaccord: 6, coupe: 800, vers: 3600, balaye: 0.06, tenue: 0.05, salle: 0.3 });
        if ((h === 'defi' || h === 'fin' || h === 'plateau') && m % 8 >= 2) { var c = p.chant[m % 4][k]; if (c !== null) T.note(chant(PENTA, A, c, k % 4 === 0) + 12, t, d * 2.4, 0.042, { onde: 'sawtooth', desaccord: 10, coupe: 3000, attaque: 0.03, tenue: 0.08, salle: 0.5, pompe: true }); }
        if (sombre && k % 8 === 0) T.note(R - 12, t, d * 7, 0.05, { onde: 'sawtooth', filtre: 'bandpass', coupe: 300, vers: 1800, q: 6, tenue: 0.1, echo: 0.2 });
      } },

    neon: { nom: 'Synthwave', icone: '🌆', texte: 'Néons, nuit et années 80', niveau: 0.5, salle: 0.8, duree: 2.2, tempo: { attente: 84, plateau: 96, defi: 118, bete: 78, fin: 104 },
      pas: function (M) {
        var T = M.T, t = M.t, d = M.d, k = M.k, h = M.h, p = M.p, m = M.m, sombre = h === 'bete';
        var A = (sombre ? [[0, 3, 7], [1, 5, 8], [0, 3, 7], [-2, 1, 5]] : h === 'fin' ? [[-4, 0, 3], [-2, 2, 5], [0, 3, 7], [3, 7, 10]] : [[0, 3, 7], [-4, 0, 3], [3, 7, 10], [-2, 2, 5]])[m % 4], R = A[0];
        if (k === 0 && m % 8 === 0) p.chant = phrase(0.35, 2);
        if (k === 0) T.note(A.concat([R + 12]), t, d * 16.5, 0.03, { onde: 'sawtooth', desaccord: 11, coupe: sombre ? 500 : 900, vers: sombre ? 900 : 1900, attaque: 0.15, tenue: 0.35, pompe: true, salle: 0.35 });
        if (k % 2 === 0) T.note(R - 24, t, d * 1.6, 0.23, { onde: 'sawtooth', desaccord: 5, coupe: h === 'defi' ? 1200 : 700, vers: 200, q: 2, pompe: true });
        var arp = [0, 1, 2, 3, 2, 1, 3, 2][k % 8]; if (h !== 'attente' || k % 2 === 0) T.note(arp === 3 ? R + 24 : A[arp] + 12, t, d * 1.1, 0.05, { largeur: 0.5, coupe: 2600, vers: 700, echo: 0.35, pan: k % 2 ? 0.4 : -0.4, pompe: true });
        if (h !== 'attente' || m % 8 >= 2) {
          if (k % 8 === 0 || (h === 'defi' && k % 4 === 0)) T.grosse(t, 0.52, { pompe: 0.5, retour: d * 3 });
          if (k % 8 === 4) { T.claire(t, 0.22, { salle: 0.7, duree: 0.24, ton: 1500 }); }
          if (k % 2 === 0) T.cymbale(t, 0.05);
        }
        if (m % 4 === 3 && k >= 12 && h !== 'attente') T.note(-2 - (k - 12) * 3, t, 0.2, 0.22, { onde: 'sine', chute: -8, salle: 0.4 }); // la descente de toms
        var c = p.chant[m % 4][k]; if (c !== null && !sombre && (m % 8 >= 4 || h === 'fin' || h === 'defi')) T.note(chant(PENTA, A, c, k % 4 === 0) + 12, t, d * 3.6, 0.058, { onde: 'sawtooth', desaccord: 7, vibre: 12, coupe: 2800, attaque: 0.02, tenue: 0.12, echo: 0.4, salle: 0.35 });
        if (sombre && k === 8) T.note(R - 12, t, d * 9, 0.09, { onde: 'square', chute: -12, coupe: 900, q: 4, tenue: 0.3, salle: 0.6 });
      } },

    bluff: { nom: 'Jazz feutré', icone: '🎷', texte: 'Contrebasse et bluff', niveau: 0.7, salle: 0.5, duree: 1.5, tempo: { attente: 92, plateau: 112, defi: 152, bete: 76, fin: 132 },
      pas: function (M) {
        if (M.k % 2) return;
        // le balancement : la deuxième croche arrive en retard
        var T = M.T, d = M.d, k = M.k / 2, h = M.h, p = M.p, m = M.m, t = M.t + (k % 2 ? d * 0.62 : 0), sombre = h === 'bete';
        var L = sombre ? [[0, 3, 6, 9], [-1, 2, 5, 8], [0, 3, 6, 9], [1, 4, 7, 10]] : [[5, 8, 12, 15], [10, 14, 17, 20], [3, 7, 10, 14], [-4, 0, 3, 7], [2, 5, 8, 12], [-5, -1, 2, 5], [0, 3, 7, 10], [0, 3, 7, 9]], A = L[m % L.length], S = L[(m + 1) % L.length];
        if (k === 0 && m % 4 === 0) { p.chant = phrase(h === 'defi' ? 0.62 : 0.45, 2); p.comp = parmi([[0, 3], [1, 4], [0, 5], [3, 6]]); }
        if (k % 2 === 0) { var temps = k / 2, but = S[0], n = temps === 0 ? A[0] : temps === 3 ? but + parmi([-1, 1]) : A[temps] + (hasard(0.2) ? 12 : 0); while (n > 2) n -= 12; T.note(n - 12, t, d * 4.2, 0.34, { onde: 'triangle', coupe: 1100, vers: 260, attaque: 0.012, salle: 0.1 }); T.souffle(t, 0.02, 0.035, { filtre: 'bandpass', coupe: 1200 }); }
        if (k % 4 === 2) T.cymbale(t, 0.05); // le pied
        if (k % 2 === 0 || k % 4 === 3) T.souffle(t, 0.3, k % 4 === 2 ? 0.05 : 0.035, { filtre: 'highpass', coupe: 7200, pan: 0.35 }); // la grande cymbale
        if (k % 4 === 2 && h !== 'attente') T.souffle(t, 0.22, 0.075, { filtre: 'bandpass', coupe: 3200, q: 0.5, attaque: 0.04, pan: -0.2 }); // les balais
        if (h === 'defi' && k === 0) T.grosse(t, 0.25, { mat: true });
        if (p.comp.indexOf(k) >= 0) A.slice(1).concat([A[0] + 14]).forEach(function (n) { while (n > 14) n -= 12; T.cloche(n, t, d * (sombre ? 9 : 4.5), 0.05, { rapport: 1, brillance: 1.1, claquant: 0.35, pan: -0.25, salle: 0.35 }); });
        var c = p.chant[m % 4][M.k]; if (c !== null && (m % 8 < 6 || h === 'defi') && !(h === 'attente' && m % 4 > 1)) {
          var x = chant(sombre ? [0, 2, 3, 5, 6, 8, 9, 11] : [0, 2, 3, 5, 6, 7, 10], A, c, k % 4 === 0) + 12;
          if (sombre) T.note(x, t, d * 5, 0.05, { onde: 'triangle', vibre: 25, attaque: 0.08, tenue: 0.2, salle: 0.7 });
          else T.note(x, t, d * (hasard(0.3) ? 4 : 2.2), 0.075, { onde: 'sawtooth', glisse: -1, temps: 0.05, vibre: 14, coupe: 1700, vers: 800, q: 1.5, attaque: 0.025, tenue: 0.06, salle: 0.4 }); // le saxophone
        }
      } },

    tropical: { nom: 'Tropical', icone: '🌴', texte: 'Marimba et déhanché', niveau: 0.47, salle: 0.4, duree: 1.3, tempo: { attente: 90, plateau: 96, defi: 106, bete: 82, fin: 102 },
      pas: function (M) {
        var T = M.T, t = M.t, d = M.d, k = M.k, h = M.h, p = M.p, m = M.m, sombre = h === 'bete';
        var A = (sombre ? [[0, 3, 7], [1, 5, 8], [0, 3, 7], [-5, -1, 2]] : [[0, 3, 7], [-4, 0, 3], [3, 7, 10], [-2, 2, 5]])[m % 4], R = A[0];
        if (k === 0 && m % 4 === 0) p.chant = phrase(h === 'attente' ? 0.45 : 0.6, 1).map(function (x) { return x.map(function (v, i) { return [0, 3, 6, 8, 10, 11, 14].indexOf(i) >= 0 ? v : null; }); });
        if (k % 4 === 0) T.grosse(t, 0.55, { pompe: 0.35, retour: d * 2.5 });
        if ([3, 6, 11, 14].indexOf(k) >= 0) { T.claire(t, h === 'attente' ? 0.12 : 0.2, { ton: 2300, duree: 0.1 }); }
        T.souffle(t, 0.05, k % 2 ? 0.055 : 0.03, { filtre: 'bandpass', coupe: 6500, q: 1, attaque: 0.015, pan: 0.4 }); // le shaker
        if (h !== 'attente' && [2, 5, 7, 10, 13, 15].indexOf(k) >= 0) T.note(k % 5 === 0 ? 10 : 5, t, 0.11, 0.09, { onde: 'sine', chute: -3, pan: -0.45, salle: 0.15 }); // les congas
        if (k === 0 || k === 6 || k === 8 || k === 14) T.note(R - 24 + (k === 14 ? 7 : 0), t, d * (k ? 2 : 4), 0.33, { onde: 'square', coupe: 500, vers: 170, q: 2 });
        if ([4, 7, 12, 15].indexOf(k) >= 0) T.note([A[0] + 12, A[1] + 12, A[2] + 12], t, 0.13, 0.04, { onde: 'square', coupe: 2200, vers: 700, pan: 0.3, echo: 0.25, pompe: true });
        var c = p.chant[m % 4][k]; if (c !== null) { var x = chant(sombre ? [0, 1, 4, 5, 7, 8, 11] : PENTA, A, c, k % 4 === 0) + 12; T.cloche(x, t, 0.42, 0.14, { rapport: 4, brillance: 0.8, claquant: 0.12, salle: 0.35, echo: 0.15, pan: -0.1 }); if (h === 'fin' || h === 'defi') T.cloche(x + 12, t, 0.25, 0.04, { rapport: 4, brillance: 0.5, claquant: 0.1, pan: 0.2 }); }
        if (k === 0 && h !== 'attente') T.note([A[0], A[1], A[2]], t, d * 16, 0.022, { onde: 'sawtooth', desaccord: 10, coupe: 1300, attaque: 0.2, tenue: 0.3, pompe: true, salle: 0.4 });
        if ((h === 'defi' || h === 'fin') && k === 0 && m % 8 === 4) for (var i = 0; i < 3; i++) T.note([7, 8], t + [0, 0.17, 0.3][i], i === 2 ? 0.55 : 0.13, 0.06, { onde: 'sawtooth', desaccord: 14, coupe: 2100, q: 2, tenue: 0.05, salle: 0.3 }); // la corne
      } },

    // Un salon de thé, tard le soir : piano électrique feutré, basse ronde, balais, et un koto qui chante dans le médium. Trois couplets de huit mesures, dont un sans mélodie : l'oreille se repose.
    // Les hauteurs sont en demi-tons autour du la 220, comme partout ici : le chant va du do dièse 4 au fa 5, jamais plus haut.
    porcelaine: { nom: 'Porcelaine', icone: '🫖', texte: 'Salon de thé feutré, koto et piano', niveau: 0.8, salle: 0.45, duree: 1.7, tempo: { attente: 70, plateau: 78, defi: 98, bete: 90, fin: 92 },
      accords: [[0, 4, 7, 11], [-3, 0, 4, 7], [2, 5, 9, 12], [-5, -1, 2, 5], [5, 9, 12, 16], [4, 7, 11, 14], [2, 5, 9, 12], [-5, 0, 2, 5]], sombres: [[0, 3, 7, 10], [-4, 0, 3, 7], [5, 8, 12, 15], [-5, -2, 2, 5], [0, 3, 7, 10], [-4, 0, 3, 7], [2, 5, 8, 12], [-5, -1, 2, 5]],
      couplets: ['0:7 3:9 6:11 8:7|0:4 6:7 8:9|0:5 3:9 6:12 10:9|0:7 6:5 8:2|0:9 3:12 6:14 8:12|0:11 6:7 8:4|0:5 4:9 8:7 12:5|0:2', '0:16 6:14 8:11|0:12 6:9 8:7|0:14 4:12 8:9|0:11 8:7|0:9 4:12 8:16|0:14 6:11 8:7|0:12 4:9 8:5|0:7'].map(function (c) { return c.split('|').map(function (x) { var o = {}; x.split(' ').forEach(function (y) { var z = y.split(':'); o[z[0]] = +z[1]; }); return o; }); }),
      pas: function (M) {
        var T = M.T, d = M.d, k = M.k, m = M.m, h = M.h, calme = h === 'attente' || h === 'plateau', noir = h === 'bete', t = M.t + (k % 4 === 2 ? d * 0.35 : 0), R = 5, A = (noir ? this.sombres : this.accords)[m % 8], P2 = [0, 1, 2, 0, 2, 1][Math.floor(m / 8) % 6], chante = this.couplets[P2];
        if (k === 0 || k === 10 && m % 2) A.forEach(function (n, i) { T.cloche(R + n - (n > 11 ? 12 : 0), t + i * 0.012, d * (k ? 5 : 11), k ? 0.028 : 0.042, { rapport: 1, brillance: 0.6, claquant: 0.35, attaque: 0.012, salle: 0.35, pan: (i - 1.5) * 0.18 }); }); // le piano
        if (k === 0 || k === 6 && !calme || k === 10) T.note(R + A[0] - 24 + (k === 10 ? 7 : 0), t, d * (k ? 3 : 5), k ? 0.2 : 0.27, { onde: 'triangle', coupe: 420, vers: 200, attaque: 0.012 }); // la basse
        var c = chante && chante[m % 8][k]; if (c !== undefined && c !== null) { if (noir) c += c % 12 === 4 || c % 12 === 9 || c % 12 === 11 ? -1 : 0; T.note(R + c, t, 0.75, 0.1, { onde: 'triangle', coupe: 1900, vers: 520, attaque: 0.005, pan: 0.12, salle: 0.4, echo: 0.12 }); T.cloche(R + c, t, 0.5, 0.028, { rapport: 2, brillance: 0.4, claquant: 0.12, pan: 0.12, salle: 0.35 }); } // le koto
        if (!chante && (k === 4 || k === 12)) T.note(R + A[(k / 4 + m) % 4], t, 0.8, 0.055, { onde: 'triangle', coupe: 1500, vers: 420, pan: -0.25, salle: 0.5, echo: 0.2 }); // quand il se tait, il répond de loin
        if (!calme) { if (k === 0 || k === 7 && m % 2 || k === 8) T.grosse(t, k === 7 ? 0.2 : 0.34, { mat: true, haut: 120, bas: 50, duree: 0.2 }); if (k === 4 || k === 12) T.claire(t, 0.1, { sec: true, duree: 0.13, ton: 1500, salle: 0.2 }); if (k % 2 === 0) T.souffle(t, 0.05, k % 4 ? 0.026 : 0.014, { filtre: 'bandpass', coupe: 4800, q: 0.8, attaque: 0.006, pan: 0.3 }); } // les balais
      } },

    // Des airs de Noël tombés depuis longtemps dans le domaine public, rejoués à la boîte à musique, aux cordes et aux grelots.
    // Un air : sa mesure en pas, ses notes « demi-ton:durée » depuis la tonique, et un accord par mesure.
    noel: { nom: 'Noël', icone: '🎄', texte: 'Grelots et boîte à musique', niveau: 0.5, salle: 0.6, duree: 2.2, tempo: { attente: 58, plateau: 84, defi: 104, bete: 92, fin: 100 },
      airs: {
        nuit: [6, '7:3 9:1 7:2 4:6 7:3 9:1 7:2 4:6 14:4 14:2 11:6 12:4 12:2 7:6 9:4 9:2 12:3 11:1 9:2 7:3 9:1 7:2 4:6 9:4 9:2 12:3 11:1 9:2 7:3 9:1 7:2 4:6 14:4 14:2 17:3 14:1 11:2 12:6 16:6 12:2 7:2 4:2 7:3 5:1 2:2 0:12', 'CCCCGGCCFFCCFFCCGGCCCGCC'],
        vent: [8, '4:2 4:2 4:4 4:2 4:2 4:4 4:2 7:2 0:3 2:1 4:8 5:2 5:2 5:3 5:1 5:2 4:2 4:2 4:1 4:1 4:2 2:2 2:2 4:2 2:4 7:4 4:2 4:2 4:4 4:2 4:2 4:4 4:2 7:2 0:3 2:1 4:8 5:2 5:2 5:3 5:1 5:2 4:2 4:2 4:1 4:1 7:2 7:2 5:2 2:2 0:8', 'CCCCFCGGCCCCFCGC'],
        houx: [8, '7:3 5:1 4:2 2:2 0:2 2:2 4:2 0:2 2:1 4:1 5:1 2:1 4:3 2:1 0:2 -1:2 0:4 7:3 5:1 4:2 2:2 0:2 2:2 4:2 0:2 2:1 4:1 5:1 2:1 4:3 2:1 0:2 -1:2 0:4 2:3 4:1 5:2 2:2 4:3 5:1 7:2 2:2 4:1 6:1 7:2 9:1 11:1 12:2 11:2 9:2 7:4 7:3 5:1 4:2 2:2 0:2 2:2 4:2 0:2 9:1 9:1 9:1 9:1 7:3 5:1 4:2 2:2 0:4', 'CCGCCCGCGCGGCCFC'],
        voeux: [6, '12:2 12:1 14:1 12:1 11:1 9:2 9:2 9:2 14:2 14:1 16:1 14:1 12:1 11:2 7:2 7:2 16:2 16:1 17:1 16:1 14:1 12:2 9:2 7:1 7:1 9:2 14:2 11:2 12:4 7:2', 'CFDGCAGC'],
        cloches: [6, '3:2 2:1 3:1 0:2 3:2 2:1 3:1 0:2 3:2 2:1 3:1 0:2 3:2 2:1 3:1 0:2 3:2 2:1 3:1 0:2 3:2 2:1 3:1 0:2 3:2 2:1 3:1 0:2 3:2 2:1 3:1 0:2 12:2 12:1 12:1 10:1 8:1 7:2 7:1 7:1 5:1 3:1 5:2 5:1 5:1 7:1 5:1 0:6 3:2 2:1 3:1 0:2 3:2 2:1 3:1 0:2 3:2 2:1 3:1 0:2 3:2 2:1 3:1 0:2', 'cbagcbagfcGccbaG'],
        berger: [8, '0:2 7:2 7:2 5:2 3:2 2:2 0:2 -2:2 0:2 2:2 3:2 5:2 7:6 0:2 0:2 7:2 7:2 5:2 3:2 2:2 0:2 -2:2 0:2 2:2 3:2 5:2 7:6 7:2 8:2 5:2 7:2 8:2 10:2 12:2 7:2 5:2 3:2 0:2 2:2 3:2 5:4 3:2 5:2 7:4 8:2 7:2 7:2 5:2 3:2 2:2 0:4 3:1 2:1 0:2 5:4 3:2 5:2 7:2 8:2 10:2 12:2 7:2 5:2 3:2 2:2 0:6 0:2', 'ccaGccaGfecbecGcbec'],
      },
      accords: { C: [0, 4, 7], F: [5, 9, 12], G: [-5, -1, 2], D: [2, 6, 9], A: [-3, 0, 4], c: [0, 3, 7], b: [-2, 2, 5], a: [-4, 0, 3], g: [-5, -2, 2], f: [5, 8, 12], e: [3, 7, 10] },
      suite: { attente: ['nuit'], plateau: ['berger'], defi: ['vent', 'houx', 'vent', 'voeux'], bete: ['cloches'], fin: ['voeux', 'voeux', 'houx'] },
      lire: function (n) { var S = this, L = (S.lus = S.lus || {}); if (L[n]) return L[n]; var a = S.airs[n], t = 0, notes = {}; a[1].split(' ').forEach(function (x) { var y = x.split(':'); notes[t] = [+y[0], +y[1]]; t += +y[1]; }); return (L[n] = { mesure: a[0], notes: notes, accords: a[2], fin: t }); },
      pas: function (M) {
        var T = M.T, t = M.t, d = M.d, h = M.h, p = M.p, L = this.suite[h], S = this; if (!M.m && !M.k) { p.air = 0; p.s = 0; }
        var A = S.lire(L[p.air % L.length]); if (p.s >= A.fin) { p.air++; p.s = 0; A = S.lire(L[p.air % L.length]); }
        var s = p.s++, k = s % A.mesure, m = Math.floor(s / A.mesure), C = S.accords[A.accords.charAt(m % A.accords.length)], n = A.notes[s], to = h === 'bete' ? -2 : 3, vite = h === 'defi' || h === 'fin', trois = A.mesure === 6;
        if (n) { var x = n[0] + to, l = d * n[1]; T.cloche(x + 12, t, Math.max(0.35, l * 1.3), h === 'attente' ? 0.13 : 0.11, { rapport: 4, brillance: 0.7, claquant: 0.12, salle: 0.5, echo: h === 'attente' ? 0.2 : 0.08 }); if (h !== 'attente') T.note(x, t, l * 0.95, vite ? 0.055 : 0.045, { onde: 'sawtooth', desaccord: 7, coupe: vite ? 2300 : 1500, attaque: 0.02, tenue: 0.05, vibre: 10, salle: 0.35, pan: -0.15 }); }
        if (k === 0) { T.note(C.map(function (y) { return y + to - 12; }), t, d * A.mesure, h === 'attente' ? 0.04 : 0.026, { onde: 'triangle', attaque: 0.06, tenue: 0.12, desaccord: 5, salle: 0.5 }); T.note(C[0] + to - 24, t, d * (trois ? 2 : 3), 0.24, { onde: 'triangle', coupe: 900 }); }
        if (!trois && k === 4) T.note(C[2] + to - 24, t, d * 2, 0.2, { onde: 'triangle', coupe: 900 }); if (h !== 'attente' && k % 2 === 0 && k) T.note([C[1] + to, C[2] + to], t, 0.09, 0.05, { onde: 'triangle', salle: 0.25, pan: 0.25 }); // les cordes pincées
        if (h !== 'attente' && k % 2 === 0) [0, 0.028].forEach(function (r) { T.souffle(t + r, 0.09, k % 4 ? 0.035 : 0.055, { filtre: 'bandpass', coupe: 8600, q: 5, pan: 0.35, salle: 0.2 }); }); // les grelots
        if (vite) { if (k === 0 || !trois && k === 4) T.grosse(t, 0.36, { mat: true, duree: 0.2 }); if (trois ? k === 2 || k === 4 : k % 4 === 2) T.claire(t, 0.09, { sec: true, duree: 0.09, ton: 3000 }); if (k === 0 && m % 8 === 0) T.cymbale(t, 0.05, 0.9); }
        if (h === 'bete' && k === 0) T.note(C[0] + to - 36, t, d * 6, 0.14, { onde: 'sine', attaque: 0.05, tenue: 0.1 });
      } },

    // Un train de nuit : la guitare qui pompe, la contrebasse qui marche, les balais sur les rails, et une clarinette qui n'en fait qu'à sa tête.
    express: { nom: 'Express de nuit', icone: '🚂', texte: 'Swing manouche sur les rails', niveau: 0.5, salle: 0.45, duree: 1.5, tempo: { attente: 92, plateau: 108, defi: 138, bete: 96, fin: 126 },
      grille: 'aaddeeaaddaabeae', accords: { a: [0, 3, 7, 9], d: [5, 8, 12, 14], e: [-5, -1, 2, 5], b: [1, 5, 8, 11] },
      pas: function (M) {
        var T = M.T, d = M.d, k = M.k, m = M.m, h = M.h, p = M.p, calme = h === 'attente', vite = h === 'defi' || h === 'fin', to = h === 'bete' ? -3 : 0, C = this.accords[this.grille.charAt(m % 16)], N = this.accords[this.grille.charAt((m + 1) % 16)], t = M.t + (k % 4 === 2 ? d * 0.62 : 0); // les croches boitent
        if (k === 0 && m % 8 === 0) { p.a = phrase(calme ? 0.4 : vite ? 0.72 : 0.55, 2); p.b = phrase(0.5, 2); }
        if (k % 4 === 0) { var marche = [C[0], C[1], C[2], N[0] + (N[0] > C[0] ? -1 : 1)][k / 4]; if (!calme || k % 8 === 0) T.note(marche + to - 24, t, d * 3.2, calme ? 0.2 : 0.3, { onde: 'triangle', coupe: 900, vers: 260 }); } // la contrebasse
        if (k === 4 || k === 12) { T.note(C.map(function (x) { return x + to; }), t, 0.09, calme ? 0.03 : 0.05, { onde: 'sawtooth', coupe: 2400, vers: 700, pan: -0.35, salle: 0.15 }); if (!calme) T.claire(t, 0.07, { sec: true, duree: 0.08, ton: 3400 }); } else if (k % 8 === 0 && !calme) T.note(C.map(function (x) { return x + to; }), t, 0.13, 0.026, { onde: 'sawtooth', coupe: 1300, vers: 500, pan: -0.35 }); // la pompe
        if (k % 4 === 0 || k % 4 === 2 && k % 8 > 4) T.souffle(t, k % 8 === 4 ? 0.13 : 0.07, k % 8 === 4 ? 0.06 : 0.035, { filtre: 'bandpass', coupe: 5200, q: 0.8, pan: 0.3 }); // les balais
        if (!calme && (k === 0 || k === 2 || vite && (k === 8 || k === 10))) T.souffle(M.t, 0.09, k % 8 ? 0.05 : 0.08, { filtre: 'bandpass', coupe: 620, q: 1.4, pan: -0.2, salle: 0.2 }); // les rails
        var L = m % 8 < 4 ? p.a : p.b, c = k % 2 === 0 && L ? L[m % 4][k] : null; if (c !== null && c !== undefined) { var x = chant([0, 2, 3, 5, 7, 8, 11], C, c, k % 8 === 0) + to + 12, long = d * (k % 4 ? 1.6 : 2.6); if (m % 16 < 8 || h === 'bete') T.note(x, t, long, 0.06, { onde: 'square', coupe: 1500, vers: 1000, attaque: 0.02, vibre: 9, salle: 0.35, echo: 0.1, pan: 0.12 }); else T.note(x, t, long * 0.9, 0.055, { onde: 'sawtooth', desaccord: 5, coupe: 2600, vers: 1500, attaque: 0.012, vibre: 14, salle: 0.35, pan: 0.2 }); if (h === 'fin') T.cloche(x + 12, t, 0.22, 0.035, { rapport: 4, brillance: 0.5, claquant: 0.1, pan: -0.2 }); }
        if (vite && k === 0) T.grosse(t, 0.3, { mat: true, duree: 0.16 }); if (k === 0 && m % 16 === 0 && !calme) { T.cymbale(t, 0.05, 1); [0, 0.34].forEach(function (r, i) { T.note([12, 15, 18].map(function (y) { return y + to; }), t + r, i ? 0.7 : 0.22, 0.03, { onde: 'triangle', attaque: 0.03, tenue: 0.1, desaccord: 9, salle: 0.6, pan: 0.4 }); }); } // le sifflet, au loin
        if (h === 'bete' && k === 0) T.note(C[0] - 36, t, d * 14, 0.13, { onde: 'sine', attaque: 0.05, tenue: 0.1 });
      } },

    // Le défilé : les surdos, la caisse claire qui roule, le tamborim à contretemps, et une fanfare un peu ivre qui chante à deux voix.
    carnaval: { nom: 'Grand défilé', icone: '🎺', texte: 'Fanfare et tambours de rue', niveau: 0.5, salle: 0.4, duree: 1.3, tempo: { attente: 92, plateau: 104, defi: 126, bete: 116, fin: 130 },
      grille: 'CCGGGGCCFFCCGGCC', sombre: 'aaeeeeaaddaaeeaa', accords: { C: [0, 4, 7], F: [5, 9, 12], G: [-5, -1, 2], a: [-3, 0, 4], e: [-5, -1, 2], d: [2, 5, 9] },
      // Un seul air, en seize mesures : durées en doubles croches, un point pour un silence.
      air: '7:3 9:1 7:2 4:2 7:4 .:2 4:1 5:1|7:3 9:1 7:2 4:2 12:6 .:2|11:3 9:1 7:2 5:2 11:4 .:2 5:1 7:1|9:2 7:2 5:2 2:2 7:6 .:2|5:3 7:1 5:2 2:2 5:4 .:2 2:1 4:1|5:2 7:2 9:2 11:2 9:4 7:4|4:2 5:2 7:2 9:2 7:4 4:4|0:4 4:2 7:2 12:6 .:2|9:3 9:1 9:2 12:2 9:4 .:2 7:1 9:1|12:2 9:2 5:2 9:2 12:6 .:2|7:3 9:1 7:2 4:2 7:4 .:2 4:1 5:1|7:2 4:2 0:2 4:2 7:6 .:2|11:2 9:2 7:2 5:2 2:4 .:2 2:1 4:1|5:2 7:2 9:2 11:2 7:4 11:4|12:3 7:1 4:2 7:2 0:4 4:2 7:2|12:4 7:4 0:6 .:2',
      lire: function () { if (this.lu) return this.lu; return (this.lu = this.air.split('|').map(function (l) { var r = {}, t = 0; l.split(' ').forEach(function (x) { var y = x.split(':'); if (y[0] !== '.') r[t] = [+y[0], +y[1]]; t += +y[1]; }); return r; })); },
      pas: function (M) {
        var T = M.T, t = M.t, d = M.d, k = M.k, h = M.h, m = M.m % 16, noir = h === 'bete', calme = h === 'attente', C = this.accords[(noir ? this.sombre : this.grille).charAt(m)], n = this.lire()[m][k], to = noir ? 0 : 3, vite = h === 'defi' || h === 'fin' || noir;
        function mode(x) { return noir ? ({ 0: -3, 2: -1, 4: 0, 5: 2, 7: 4, 9: 5, 11: 7, 12: 9 }[x]) : x; } // le même air, en mineur, quand le Roi menace
        if (n && !(M.m === 0 && !k && calme)) { var x = mode(n[0]) + to, l = d * n[1] * 0.86, y = C.map(function (c) { return c + to; }).filter(function (c) { return c < x; }).pop(); T.note(x, t, l, calme ? 0.05 : 0.075, { onde: 'sawtooth', desaccord: 8, coupe: calme ? 1300 : 2100, vers: 1000, attaque: 0.018, tenue: 0.03, vibre: 12, salle: 0.3, pan: -0.12 }); if (y !== undefined && !calme) T.note(y, t, l, 0.045, { onde: 'square', coupe: 1300, vers: 800, attaque: 0.02, salle: 0.3, pan: 0.2 }); if (h === 'fin' && k % 4 === 0) T.cloche(x + 12, t, 0.25, 0.04, { rapport: 4, brillance: 0.5, claquant: 0.1 }); }
        if (k === 0 || k === 8) T.note((k ? C[2] - 12 : C[0]) + to - 24, t, d * 5, calme ? 0.18 : 0.28, { onde: 'triangle', coupe: 700, vers: 260 }); // le soubassophone
        if (!calme && (k === 4 || k === 12 || k === 7 && vite)) T.note(C.map(function (c) { return c + to; }), t, 0.09, 0.032, { onde: 'sawtooth', coupe: 1800, vers: 700, pan: 0.35 }); // les cors, à contretemps
        if (k === 8 || k === 0 && !calme) T.grosse(t, k ? 0.42 : 0.24, { mat: true, duree: k ? 0.3 : 0.16 }); if (vite && (k === 14 || k === 15 && m % 2)) T.grosse(t, 0.22, { mat: true, duree: 0.12 }); // les surdos se répondent
        if (!calme) { var fort = k % 4 === 0 ? 0.05 : k % 4 === 3 ? 0.07 : 0.022; if (vite || k % 2 === 0) T.claire(t, fort, { sec: true, duree: 0.06, ton: 2600 }); if (m % 8 === 7 && k > 7) T.claire(t, 0.03 + k * 0.004, { sec: true, duree: 0.05, ton: 3000 }); }
        if (vite && [0, 3, 6, 10, 12].indexOf(k) >= 0) T.souffle(t, 0.045, 0.07, { filtre: 'bandpass', coupe: 2300, q: 3, pan: -0.4 }); T.souffle(t, 0.05, k % 4 === 2 ? 0.045 : 0.018, { filtre: 'bandpass', coupe: 6400, q: 1.2, pan: 0.4 }); // le tamborim et les chocalhos
        if (k === 0 && m % 8 === 0 && !calme) T.cymbale(t, 0.05, 1); if (noir && k % 8 === 0) T.note(C[0] - 24, t, d * 7, 0.12, { onde: 'sine', attaque: 0.03, tenue: 0.1 });
      } },

    // Le supermarché : d'abord la bossa tiède des haut-parleurs, qui commence par le ding dong des annonces. Puis le magasin ferme, et le même air part en ska.
    hyper: { nom: 'Rayon musique', icone: '🛒', texte: 'La musique du magasin, puis la panique', niveau: 0.44, salle: 0.35, duree: 1.1, tempo: { attente: 98, plateau: 112, defi: 162, bete: 100, fin: 154 },
      grille: 'CCdGeAdGFfeAdGCG', accords: { C: [0, 4, 7, 11], d: [2, 5, 9, 12], G: [-5, -1, 2, 5], e: [4, 7, 11, 14], A: [-3, 1, 4, 7], F: [5, 9, 12, 16], f: [5, 8, 12, 14] },
      // Un seul air, en seize mesures : durées en doubles croches, un point pour un silence.
      air: '7:3 4:3 .:2 4:2 5:2 7:4|11:3 9:3 .:2 7:6 .:2|9:3 5:3 .:2 5:2 7:2 9:4|12:3 11:3 .:2 7:6 .:2|11:3 7:3 .:2 7:2 9:2 11:4|13:3 9:3 .:2 4:2 7:2 9:4|14:3 12:3 .:2 9:2 5:2 9:4|11:2 9:2 7:2 5:2 2:4 .:4|9:6 .:2 12:2 9:2 5:4|8:6 .:2 12:2 8:2 5:4|7:6 .:2 11:2 7:2 4:4|13:4 11:2 9:2 7:4 .:4|5:2 7:2 9:2 12:2 14:4 12:4|11:3 14:3 .:2 11:2 9:2 7:4|7:3 4:3 .:2 7:3 4:3 .:2|0:2 .:2 7:2 .:2 12:4 .:4',
      lire: function () { if (this.lu) return this.lu; return (this.lu = this.air.split('|').map(function (l) { var r = {}, t = 0; l.split(' ').forEach(function (x) { var y = x.split(':'); if (y[0] !== '.') r[t] = [+y[0], +y[1]]; t += +y[1]; }); return r; })); },
      pas: function (M) {
        var T = M.T, t = M.t, d = M.d, k = M.k, h = M.h, m = M.m % 16, ruse = h === 'bete', vite = h === 'defi' || h === 'fin', C = this.accords[this.grille.charAt(m)], n = this.lire()[m][k], to = 3 + (vite && Math.floor(M.m / 16) % 2 ? 2 : 0) - (ruse ? 5 : 0);
        function plie(x) { return ruse ? ({ 4: 3, 9: 8, 11: 10, 13: 12, 16: 15 }[x] || x) : x; } // le même air, en mineur, sur la pointe des pieds
        if (ruse) C = C.map(plie); if (n) { var x = plie(n[0]) + to, l = d * n[1];
          if (vite) { T.note(x, t, l * 0.84, 0.075, { onde: 'sawtooth', desaccord: 7, coupe: 2300, vers: 1100, attaque: 0.012, tenue: 0.03, vibre: 10, salle: 0.22, pan: -0.15 }); var y = C.map(function (c) { return c + to; }).filter(function (c) { return c < x; }).pop(); if (y !== undefined) T.note(y, t, l * 0.8, 0.042, { onde: 'square', coupe: 1400, vers: 800, attaque: 0.014, salle: 0.22, pan: 0.22 }); if (h === 'fin' && x < 18) T.cloche(x + 12, t, 0.3, 0.035, { rapport: 4, brillance: 0.5, claquant: 0.12, salle: 0.3 }); }
          else { T.cloche(x, t, l + 0.5, ruse ? 0.05 : 0.09, { rapport: 4, brillance: 0.32, claquant: 0.1, salle: 0.5, pan: -0.1 }); if (!ruse && n[1] > 2) T.note(x, t, l * 0.95, 0.03, { onde: 'triangle', attaque: 0.05, tenue: 0.06, vibre: 14, salle: 0.5, pan: 0.2 }); } }
        if (vite) { // la guitare à contretemps, la basse qui marche, la batterie qui court
          if (k % 4 === 2) T.note(C.map(function (c) { return c + to + (c + to < 6 ? 12 : 0); }), t, 0.055, 0.03, { onde: 'sawtooth', coupe: 2100, vers: 900, pan: 0.34 }); if (k % 4 === 0) T.note([C[0], C[1], C[2], C[1] + (m % 2 ? 1 : -2)][k / 4] + to - 24, t, d * 3.4, 0.15, { onde: 'triangle', coupe: 900, vers: 320, tenue: 0.02 });
          if (k === 0 || k === 8 || k === 10 && m % 2) T.grosse(t, 0.4, { mat: true, duree: 0.17, pompe: 0.18, retour: 0.12 }); if (k === 4 || k === 12) { T.claire(t, 0.13, { ton: 1900, duree: 0.12 }); if (h === 'fin') T.mains(t, 0.09); } if (m % 8 === 7 && k > 9) T.claire(t, 0.05 + (k - 9) * 0.012, { sec: true, duree: 0.06, ton: 1500 + k * 60 });
          T.souffle(t, 0.035, k % 4 === 2 ? 0.05 : k % 2 ? 0.012 : 0.022, { filtre: 'bandpass', coupe: 6800, q: 1, pan: 0.3 }); if (k === 0 && m % 8 === 0) T.cymbale(t, 0.05, 0.9);
        } else { // la bossa des haut-parleurs : accords au clavier, basse, bois et maracas
          if ((m % 2 ? [2, 6, 10, 13] : [0, 3, 6, 10]).indexOf(k) >= 0 && (!ruse || k < 8)) T.note(C.map(function (c) { return c + to; }), t, d * 2.4, 0.028, { onde: 'triangle', coupe: 1500, vers: 700, attaque: 0.012, salle: 0.35, pan: 0.3 });
          var b = ruse ? { 0: C[0], 4: C[2], 8: C[0] + 3, 12: C[2] - 1 } : { 0: C[0], 6: C[0], 8: C[2], 14: C[2] }; if (b[k] !== undefined) T.note(b[k] + to - 24, t, ruse ? 0.16 : d * (k % 8 ? 1.8 : 5), 0.12, { onde: 'triangle', coupe: 620, vers: 240, tenue: 0.03 });
          if ((m % 2 ? [2, 5, 10] : [0, 3, 6, 10, 12]).indexOf(k) >= 0 && !ruse) T.souffle(t, 0.028, 0.06, { filtre: 'bandpass', coupe: 1750, q: 5, pan: -0.35 }); T.souffle(t, 0.05, (k % 4 === 2 ? 0.03 : 0.013) * (ruse ? 0.6 : 1), { filtre: 'bandpass', coupe: 5600, q: 1.2, pan: 0.4 });
        }
        if (m % 8 === 7 && k === 12) { T.souffle(t, 0.05, 0.06, { filtre: 'bandpass', coupe: 2600, q: 2 }); T.cloche([24, 26][Math.floor(m / 8)], t + d, 0.6, 0.05, { rapport: 2.8, brillance: 0.9, claquant: 0.3, salle: 0.4, pan: 0.25 }); } // le tiroir-caisse
      } },

    // L'aérobic des années 80, pour À bas la Flemme ! : la basse saute d'une octave à l'autre, la caisse claire claque dans une grande salle, les cuivres répondent.
    cardio: { nom: 'Aérobic', icone: '🎽', texte: 'Années 80, basse qui rebondit', niveau: 0.5, salle: 0.5, duree: 1.1, tempo: { attente: 100, plateau: 112, defi: 132, bete: 76, fin: 126 },
      grille: 'aFCGaFCGFGaaFGCE', accords: { a: [0, 3, 7], F: [-4, 0, 3], C: [3, 7, 10], G: [-2, 2, 5], E: [-5, -1, 2] }, basses: { a: -12, F: -16, C: -9, G: -14, E: -17 },
      // Un seul air, en seize mesures : durées en doubles croches, un point pour un silence.
      air: '12:3 10:1 7:2 3:2 7:6 .:2|8:3 7:1 3:2 0:2 3:6 .:2|10:3 7:1 3:2 7:2 10:4 12:2 10:2|7:2 5:2 2:4 .:4 2:2 5:2|12:3 10:1 7:2 3:2 7:4 12:2 15:2|15:3 14:1 12:2 8:2 12:6 .:2|15:3 17:1 15:2 10:2 7:4 10:2 12:2|14:6 .:2 10:2 14:2 17:2 14:2|15:4 12:2 8:2 15:4 12:4|17:4 14:2 10:2 17:4 14:4|19:3 17:1 15:2 12:2 15:2 17:2 19:4|19:6 .:2 12:2 15:2 17:2 19:2|20:4 19:2 15:2 12:4 15:4|19:4 17:2 14:2 10:4 14:4|15:3 14:1 12:2 10:2 7:4 10:4|11:4 8:2 11:2 14:4 .:4',
      lire: function () { if (this.lu) return this.lu; return (this.lu = this.air.split('|').map(function (l) { var r = {}, t = 0; l.split(' ').forEach(function (x) { var y = x.split(':'); if (y[0] !== '.') r[t] = [+y[0], +y[1]]; t += +y[1]; }); return r; })); },
      pas: function (M) {
        var T = M.T, t = M.t, d = M.d, k = M.k, h = M.h, m = M.m % 16, L = this.grille.charAt(m), C = this.accords[L], b = this.basses[L], n = this.lire()[m][k], calme = h === 'attente', dort = h === 'bete', vite = h === 'defi' || h === 'fin', refrain = m >= 8;
        if (dort) { // elle a gagné : la cassette ralentit, il ne reste que la berceuse
          if (k % 8 === 0) T.note(C.map(function (c) { return c; }), t, d * 9, 0.05, { onde: 'triangle', coupe: 900, attaque: 0.12, tenue: 0.3, salle: 0.5 }); if (k === 0) T.note(b, t, d * 14, 0.12, { onde: 'sine', attaque: 0.04, tenue: 0.2 });
          if (n && k % 4 === 0) T.cloche(n[0], t, 1.1, 0.07, { rapport: 4, brillance: 0.5, claquant: 0.12, salle: 0.6 }); return;
        }
        if (k % 2 === 0 || vite && k % 4 === 3) { var o = k % 4 === 0 ? 0 : 12; T.note(b + o, t, d * 1.5, o ? 0.13 : 0.19, { onde: 'sawtooth', coupe: 900, vers: 260, pompe: true }); T.note(b + o, t, d * 1.5, 0.1, { onde: 'triangle' }); } // la basse à ressort
        if (k % 4 === 0) T.grosse(t, calme ? 0.26 : 0.44, { mat: calme, duree: 0.2, pompe: calme ? 0 : 0.3 });
        if (k % 8 === 4) { T.claire(t, calme ? 0.07 : 0.15, { duree: 0.2, ton: 1700, salle: 0.6 }); if (!calme) T.mains(t, 0.05, { salle: 0.4 }); }
        if (k % 2 === 0 || vite) T.cymbale(t, k % 4 === 2 ? 0.05 : k % 2 ? 0.018 : 0.022); if (k === 0 && m % 8 === 0 && !calme) T.cymbale(t, 0.06, 1.2); if (m % 8 === 7 && k > 11 && !calme) T.grosse(t, 0.26, { haut: 330 - (k - 12) * 60, bas: 90, duree: 0.16, mat: true, salle: 0.4 }); // les toms tombent avant la reprise
        if (!calme && [3, 6, 10].indexOf(k) >= 0 && (refrain || m % 2)) T.note(C.map(function (c) { return c + 12; }), t, d * 1.1, 0.026, { onde: 'sawtooth', desaccord: 9, coupe: 3200, vers: 1100, salle: 0.35, pan: 0.25 }); // les cuivres
        if (k % 2 === 0 && (vite || calme || !refrain)) T.note(C[[0, 1, 2, 1][k / 2 % 4]] + 12, t, d * 1.6, calme ? 0.035 : 0.024, { largeur: 0.25, coupe: 2600, vers: 900, echo: 0.3, pan: k % 4 ? 0.35 : -0.35 }); // l'arpège
        if (k === 0) T.note(C, t, d * 15, 0.02, { onde: 'sawtooth', desaccord: 12, coupe: 1100, attaque: 0.08, tenue: 0.2, salle: 0.4, pompe: true });
        if (n && !calme && (vite || refrain)) { var l = d * n[1] * 0.9; T.note(n[0], t, l, 0.072, { onde: 'sawtooth', desaccord: 7, coupe: 2700, vers: 1500, attaque: 0.012, tenue: 0.03, vibre: n[1] > 3 ? 14 : 0, salle: 0.3, echo: 0.18 }); if (h === 'fin') T.note(n[0] - 12, t, l, 0.045, { largeur: 0.5, coupe: 1700, attaque: 0.012, tenue: 0.03, pan: -0.2 }); }
      } },
    // L'air à boire d'Un Seul Corps : une valse de taverne qui tangue. Le tuba tient le premier temps, l'accordéon les deux autres, et la chopine tinte sur la table.
    taverne: { nom: 'Taverne', icone: '🪗', texte: 'Valse à boire, accordéon et tuba', niveau: 0.55, salle: 0.35, duree: 0.9, tempo: { attente: 118, plateau: 132, defi: 168, bete: 78, fin: 186 },
      grille: 'CCGGGGCCFFCaDGCC', accords: { C: [-2, 3, 7], G: [-2, 2, 5], F: [0, 3, 8], a: [0, 3, 7], D: [0, 5, 9] }, basses: { C: [-9, -14], G: [-14, -7], F: [-16, -9], a: [-12, -17], D: [-19, -12] },
      // Seize mesures à trois temps, douze pas chacune : durées en pas, un point pour un silence.
      air: '10:4 15:4 19:4|19:6 17:2 15:4|14:4 12:4 10:4|17:8 .:4|10:4 14:4 17:4|20:6 19:2 17:4|19:4 15:4 10:4|15:8 .:2 10:2|12:4 15:4 20:4|20:6 19:2 17:4|19:4 15:2 17:2 19:4|15:4 12:8|21:4 19:4 17:4|14:4 17:4 14:4|15:4 10:4 7:4|3:4 .:4 7:4',
      lire: function () { if (this.lu) return this.lu; return (this.lu = this.air.split('|').map(function (l) { var r = {}, t = 0; l.split(' ').forEach(function (x) { var y = x.split(':'); if (y[0] !== '.') r[t] = [+y[0], +y[1]]; t += +y[1]; }); return r; })); },
      pas: function (M) {
        var T = M.T, d = M.d, h = M.h, s = M.m * 16 + M.k, m = Math.floor(s / 12) % 16, tour = Math.floor(s / 192), k = s % 12, L = this.grille.charAt(m), C = this.accords[L], B = this.basses[L], n = this.lire()[m][k], calme = h === 'attente', pierre = h === 'bete', vite = h === 'defi' || h === 'fin', to = h === 'fin' ? 2 : pierre ? -3 : 0;
        var t = M.t + (k === 4 && !pierre ? d * 0.5 : 0); function haut(c) { return c + to; } // le deuxième temps traîne : il a bu
        if (pierre) { // le soleil s'est levé : la même valse, en mineur, à la boîte à musique
          if (n) { var g = { 7: 6, 12: 11, 14: 13, 19: 18 }[n[0]] || n[0]; T.cloche(haut(g), t, 1.3, 0.075, { rapport: 4, brillance: 0.5, claquant: 0.12, salle: 0.6 }); } if (k === 0) T.note(haut(B[0]), t, d * 11, 0.13, { onde: 'sine', attaque: 0.05, tenue: 0.2 }); return;
        }
        if (k === 0) { T.note(haut(B[m % 2]), t, d * 3, calme ? 0.15 : 0.22, { onde: 'triangle', attaque: 0.015 }); T.note(haut(B[m % 2]), t, d * 2.4, 0.07, { onde: 'sawtooth', coupe: 520, vers: 240, attaque: 0.02 }); if (!calme) T.grosse(t, vite ? 0.32 : 0.22, { duree: 0.16, mat: true }); } // le tuba
        if (k === 4 || k === 8) { T.note(C.map(haut), t, d * 1.7, calme ? 0.026 : 0.034, { onde: 'sawtooth', desaccord: 14, coupe: 1900, vers: 1100, attaque: 0.01, salle: 0.2, pan: -0.25 }); if (!calme) { T.mains(t, vite ? 0.05 : 0.03, { salle: 0.3 }); T.cymbale(t, 0.02); } } // l'accordéon, et les paumes sur la table
        if (n && !(calme && tour % 2)) { var l = d * n[1] * 0.92; T.note(haut(n[0]), t, l, calme ? 0.05 : 0.07, { onde: 'sawtooth', desaccord: 16, coupe: 2300, vers: 1500, attaque: 0.02, tenue: 0.03, vibre: n[1] > 4 ? 18 : 6, salle: 0.25, pan: 0.15 }); if (vite) T.note(haut(n[0]) - 12, t, l, 0.045, { largeur: 0.5, coupe: 1300, attaque: 0.02, tenue: 0.03, pan: -0.15 }); if (tour % 2 && !calme) { var q = C.map(haut).concat(C.map(function (c) { return haut(c) + 12; })).filter(function (c) { return c < haut(n[0]) - 2; }).pop(); if (q !== undefined) T.note(q, t, l, 0.04, { onde: 'sawtooth', desaccord: 12, coupe: 1700, attaque: 0.02, tenue: 0.03, pan: 0.35 }); } } // au deuxième tour, un copain chante la tierce
        if (vite && k % 2 === 0 && m % 4 === 3) T.note(haut(C[(k / 2) % 3]) + 12, t, d * 1.5, 0.026, { largeur: 0.25, coupe: 2400, vers: 900, pan: 0.4 }); if (m % 8 === 7 && k === 4) T.cloche(27 + to, t, 0.7, 0.035, { rapport: 2.8, brillance: 0.9, claquant: 0.3, salle: 0.4, pan: 0.35 }); // à la vôtre
      } },
  };

  // ---------- la lecture ----------
  var humeur = null, choix = null, style = null, table = null, volume = null, pas = 0, prochain = 0, memoire = {}, debut = 0, lance = 0, FORCES = [0, 0.27, 0.55, 0.9], force = 2, bas = false, muette = 0;
  function autre() { return parmi(Object.keys(STYLES).filter(function (s) { return s !== style; })); }
  function niveau() { return muette ? 0 : FORCES[force] * (bas ? 0.3 : 1); }
  function lancer() {
    var c = Son.ctx, S = STYLES[style]; if (table) table.taire(c.currentTime);
    table = new Table(S, 30 / S.tempo[humeur]); pas = 0; memoire = {}; lance = c.currentTime; prochain = lance + 0.06; coup();
  }
  function coup() {
    if (!humeur || !Son.actif || !table) return;
    var c = Son.ctx, S = STYLES[style], d = 15 / S.tempo[humeur];
    if (prochain < c.currentTime) prochain = c.currentTime + 0.05;
    // Au début d'un morceau, l'écran prépare souvent un décor en 3D et se fige près d'une seconde : sans deux secondes d'avance, la musique s'arrêtait net. Ensuite, un quart de seconde suffit.
    var loin = c.currentTime + (c.currentTime - lance < 6 ? 2 : 0.25);
    while (prochain < loin) {
      // Surprise : on change de morceau au bout d'une minute et demie, à la fin d'une phrase.
      if (choix === 'surprise' && pas && pas % 128 === 0 && c.currentTime - debut > 90) { style = autre(); debut = c.currentTime; return lancer(); }
      S.pas({ T: table, t: prochain, d: d, k: pas % 16, m: Math.floor(pas / 16), h: humeur, p: memoire });
      prochain += d; pas++;
    }
  }
  return {
    STYLES: STYLES,
    jouer: function (h, s) {
      if (h && !STYLES.maison.tempo[h]) h = 'plateau'; // une humeur inconnue n'a pas de tempo : la musique s'arrêtait sur une erreur
      if (h && s !== 'surprise' && !Object.prototype.hasOwnProperty.call(STYLES, s || '')) s = 'maison';
      if (h === humeur && (!h || s === choix)) return;
      if (!Son.actif) { humeur = null; return; }
      if (h) Son.reveiller();
      if (!volume) { volume = Son.ctx.createGain(); volume.gain.value = niveau(); volume.connect(Son.sortie); setInterval(coup, 90); }
      humeur = h; if (!h) { if (table) table.taire(Son.ctx.currentTime); table = null; return; }
      if (s !== choix || !style) { choix = s; style = s === 'surprise' ? autre() : s; debut = Son.ctx.currentTime; }
      else if (s === 'surprise' && Son.ctx.currentTime - debut > 45) { style = autre(); debut = Son.ctx.currentTime; }
      lancer();
    },
    volume: function (n) { n = FORCES[n] ? n : 2; if (n === force) return; force = n; Musique.baisser(bas); },
    joue: function () { return !!table; },
    baisser: function (oui) { bas = oui; if (volume) volume.gain.setTargetAtTime(niveau(), Son.ctx.currentTime, 0.15); },
    // Un mini-jeu joue sa propre musique : la bande son se tait tant qu'il le redemande, et revient d'elle-même.
    silence: function () { var neuf = !muette; clearTimeout(muette); muette = setTimeout(function () { muette = 0; Musique.baisser(bas); }, 700); if (neuf) Musique.baisser(bas); },
    // Le réglage montré à l'hôte. rang et regler viennent de app.js.
    reglage: function (o, rang, regler) {
      var L = Object.keys(STYLES).map(function (id) { return [id, STYLES[id]]; }).concat([['surprise', { nom: 'Surprise', icone: '🎲', texte: 'Le style change en route' }]]);
      return h('div', {}, h('label', {}, 'Bande son'), rang(L.map(function (x) { return { v: x[0], t: h('span', {}, h('span.gros', {}, x[1].icone), h('b', {}, x[1].nom), h('small', {}, x[1].texte)) }; }), o.style, regler('style'), '.bande-son'),
        h('label', {}, 'Volume de la musique'), rang([{ v: 0, t: 'Coupée' }, { v: 1, t: 'Douce' }, { v: 2, t: 'Normale' }, { v: 3, t: 'Forte' }], o.musique ? o.volume : 0, regler('volume'), '.volume-son'));
    },
  };
})();
