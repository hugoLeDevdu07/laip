// Fausse Note : ce que le PC, la télé et les téléphones calculent tous pareil. Les airs, leurs fausses notes, le programme d'un bal et sa partition.
// Tous les airs sont dans le domaine public. Une note s'écrit « demi-tons au-dessus de la tonique : temps » (un temps d'office), « r » est un silence, « | » une barre de mesure.
var FausseNote = (function () {
  var MAJEUR = [0, 2, 4, 5, 7, 9, 11], MINEUR = [0, 2, 3, 5, 7, 8, 10];
  // ton : la tonique, en notes MIDI. Choisi pour que rien ne descende sous 233 Hz : un petit haut-parleur n'a pas de graves.
  // seul : combien de mesures joue un soliste, de deux à trois secondes et demie. accords : un par mesure, ou deux séparés par un trait.
  var AIRS = {
    jacques: { nom: 'Frère Jacques', bpm: 132, temps: 4, ton: 67, seul: 1, notes: '0 2 4 0 | 0 2 4 0 | 4 5 7:2 | 4 5 7:2 | 7:.5 9:.5 7:.5 5:.5 4 0 | 7:.5 9:.5 7:.5 5:.5 4 0 | 0 -5 0:2 | 0 -5 0:2', accords: 'I I I I I I V-I V-I' },
    lune: { nom: 'Au clair de la lune', bpm: 144, temps: 4, ton: 70, seul: 2, notes: '0 0 0 2 | 4:2 2:2 | 0 4 2 2 | 0:4 | 0 0 0 2 | 4:2 2:2 | 0 4 2 2 | 0:4 | 2 2 2 2 | -3:2 -3:2 | 2 0 -1 -3 | -5:4 | 0 0 0 2 | 4:2 2:2 | 0 4 2 2 | 0:4', accords: 'I I-V I-V I I I-V I-V I V ii V V I I-V I-V I' },
    tabac: { nom: 'J’ai du bon tabac', bpm: 100, temps: 2, ton: 69, seul: 2, notes: '0:.5 2:.5 4:.5 0:.5 | 2 2:.5 4:.5 | 5 5 | 4 4 | 0:.5 2:.5 4:.5 0:.5 | 2 2:.5 4:.5 | 5 7 | 0:2', accords: 'I V IV I I V V I' },
    vent: { nom: 'Vive le vent', bpm: 176, temps: 4, ton: 67, seul: 2, notes: '4 4 4:2 | 4 4 4:2 | 4 7 0:1.5 2:.5 | 4:4 | 5 5 5:1.5 5:.5 | 5 4 4 4:.5 4:.5 | 4 2 2 4 | 2:2 7:2 | 4 4 4:2 | 4 4 4:2 | 4 7 0:1.5 2:.5 | 4:4 | 5 5 5:1.5 5:.5 | 5 4 4 4:.5 4:.5 | 7 7 5 2 | 0:4', accords: 'I I I I IV I V V I I I I IV I V I' },
    joie: { nom: 'L’Hymne à la joie', bpm: 144, temps: 4, ton: 67, seul: 2, notes: '4 4 5 7 | 7 5 4 2 | 0 0 2 4 | 4:1.5 2:.5 2:2 | 4 4 5 7 | 7 5 4 2 | 0 0 2 4 | 2:1.5 0:.5 0:2 | 2 2 4 0 | 2 4:.5 5:.5 4 0 | 2 4:.5 5:.5 4 2 | 0 2 -5:2 | 4 4 5 7 | 7 5 4 2 | 0 0 2 4 | 2:1.5 0:.5 0:2', accords: 'I I-V I I-V I I-V I V-I V-I V-I V I-V I I-V I V-I' },
    anniversaire: { nom: 'Joyeux anniversaire', bpm: 126, temps: 3, ton: 69, seul: 2, levee: '-5:.75 -5:.25', notes: '-3 -5 0 | -1:2 -5:.75 -5:.25 | -3 -5 2 | 0:2 -5:.75 -5:.25 | 7 4 0 | -1 -3 5:.75 5:.25 | 4 0 2 | 0:2 -5:.75 -5:.25', accords: 'I V V I I IV I-V I' },
    aurevoir: { nom: 'Ce n’est qu’un au revoir', bpm: 126, temps: 4, ton: 67, seul: 1, levee: '-5', notes: '0:1.5 0:.5 0 4 | 2:1.5 0:.5 2 4 | 0:1.5 0:.5 4 7 | 9:3 9 | 7:1.5 4:.5 4 0 | 2:1.5 0:.5 2 4 | 0:1.5 -3:.5 -3 -5 | 0:3 -5', accords: 'I V I IV I V IV-V I' },
    pont: { nom: 'Sur le pont d’Avignon', bpm: 168, temps: 4, ton: 67, seul: 2, notes: '0 0 0:2 | 2 2 2:2 | 4 5 7 0 | -1 0 2 -5 | 0 0 0:2 | 2 2 2:2 | 4 5 7 0 | 2 -1 0:2', accords: 'I V I V I V I V-I' },
    cancan: { nom: 'Le french cancan', bpm: 126, temps: 2, ton: 67, seul: 2, notes: '0:2 | 2:.5 5:.5 4:.5 2:.5 | 7 7 | 7:.5 9:.5 4:.5 5:.5 | 2 2 | 2:.5 5:.5 4:.5 2:.5 | 0:.5 12:.5 11:.5 9:.5 | 7:.5 5:.5 4:.5 2:.5', accords: 'I V V V V V I V' },
    korobeiniki: { nom: 'Korobeïniki', bpm: 138, temps: 4, ton: 69, seul: 1, mineur: 1, notes: '7 2:.5 3:.5 5 3:.5 2:.5 | 0 0:.5 3:.5 7 5:.5 3:.5 | 2:1.5 3:.5 5 7 | 3 0 0:2 | r:.5 5 8:.5 12 10:.5 8:.5 | 7:1.5 3:.5 7 5:.5 3:.5 | 2 2:.5 3:.5 5 7 | 3 0 0:2', accords: 'V i V i iv III V i' },
    saints: { nom: 'When the Saints', bpm: 184, temps: 4, ton: 65, seul: 2, levee: '0 4 5', notes: '7:4 | r 0 4 5 | 7:4 | r 0 4 5 | 7:2 4:2 | 0:2 4:2 | 2:4 | r 4 4 2 | 0:3 0 | 4:2 7 7 | 5:4 | r:2 4 5 | 7:2 4:2 | 0:2 2:2 | 0:4 | r 0 4 5', accords: 'I I I I I I V V I I IV IV I I-V I I' },
    sapin: { nom: 'Mon beau sapin', bpm: 108, temps: 3, ton: 69, seul: 1, levee: '-5', notes: '0:.75 0:.25 0 2 | 4:.75 4:.25 4:1.5 4:.5 | 2:.5 4:.5 5 -1 | 2 0 -5 | 0:.75 0:.25 0 2 | 4:.75 4:.25 4:1.5 4:.5 | 2:.5 4:.5 5 -1 | 2 0 r:.5 7:.5 | 7:.5 4:.5 9:1.5 7:.5 | 7:.75 5:.25 5:1.5 5:.5 | 5:.5 2:.5 7:1.5 5:.5 | 5:.75 4:.25 4 -5 | 0:.75 0:.25 0 2 | 4:.75 4:.25 4:1.5 4:.5 | 2:.5 4:.5 5 -1 | 2 0 -5', accords: 'I I V V-I I I V V-I I V V I I I V V-I' },
    maman: { nom: 'Ah ! vous dirai-je, maman', bpm: 152, temps: 4, ton: 67, seul: 2, notes: '0 0 7 7 | 9 9 7:2 | 5 5 4 4 | 2 2 0:2 | 7 7 5 5 | 4 4 2:2 | 7 7 5 5 | 4 4 2:2 | 0 0 7 7 | 9 9 7:2 | 5 5 4 4 | 2 2 0:2', accords: 'I IV-I IV-I V-I I-IV I-V I-IV I-V I IV-I IV-I V-I' },
    nuit: { nom: 'Douce nuit', bpm: 138, temps: 3, ton: 62, seul: 2, notes: '7:1.5 9:.5 7 | 4:3 | 7:1.5 9:.5 7 | 4:3 | 14:2 14 | 11:3 | 12:2 12 | 7:3 | 9:2 9 | 12:1.5 11:.5 9 | 7:1.5 9:.5 7 | 4:3 | 9:2 9 | 12:1.5 11:.5 9 | 7:1.5 9:.5 7 | 4:3 | 14:2 14 | 17:1.5 14:.5 11 | 12:3 | 16:3 | 12:1.5 7:.5 4 | 7:1.5 5:.5 2 | 0:3 | r:3', accords: 'I I I I V V I I IV IV I I IV IV I I V V I I I V I I' },
  };
  // Une tierce et une quinte par accord, en demi-tons depuis la tonique.
  var ACCORDS = { I: [0, 4, 7], ii: [2, 5, 9], IV: [5, 9, 12], V: [7, 11, 14], i: [0, 3, 7], iv: [5, 8, 12], III: [3, 7, 10] };
  // Un instrument par joueur : on reconnaît un téléphone à son timbre. octave : 1 pour jouer une octave plus haut. Le son est dans faussenote-son.js.
  var INSTRUMENTS = [
    { id: 'trompette', nom: 'la trompette' }, { id: 'violon', nom: 'le violon' }, { id: 'xylophone', nom: 'le xylophone', octave: 1 }, { id: 'accordeon', nom: 'l’accordéon' },
    { id: 'flute', nom: 'la flûte', octave: 1 }, { id: 'banjo', nom: 'le banjo' }, { id: 'clarinette', nom: 'la clarinette' }, { id: 'boite', nom: 'la boîte à musique', octave: 1 },
    { id: 'orgue', nom: 'l’orgue de barbarie' }, { id: 'guitare', nom: 'la guitare' }, { id: 'ocarina', nom: 'l’ocarina', octave: 1 }, { id: 'cor', nom: 'le cor' },
  ];
  // Un hasard que tous les écrans tirent pareil, à partir du même nombre.
  function alea(graine) { var a = graine >>> 0; return function () { a = (a + 0x6d2b79f5) >>> 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function lireMesure(texte) { var b = 0; return texte.trim().split(/\s+/).map(function (x) { var p = x.split(':'), l = p[1] ? parseFloat(p[1]) : 1, n = { b: b, l: l, s: p[0] === 'r' ? null : +p[0] }; b += l; return n; }); }
  // Les mesures d'un air : [[{ b: temps du début, l: durée, s: demi-tons }…]…], silences ôtés.
  var lus = {};
  function mesures(air) { return lus[air] = lus[air] || AIRS[air].notes.split('|').map(function (m) { return lireMesure(m).filter(function (n) { return n.s !== null; }); }); }

  // Les fausses notes d'un air. force : de 0 (une seule par mesure) à 1 (plus d'une sur deux). Toujours un demi-ton à côté, hors de la gamme, sur les notes les plus longues et les mieux placées :
  // c'est ce qui s'entend sans rien connaître à la musique. Jamais toutes les notes d'une mesure de trois notes ou plus : un air décalé en entier sonnerait juste.
  function ecart(s, gamme, r) {
    var k = ((s % 12) + 12) % 12, haut = gamme.indexOf((k + 1) % 12) < 0, bas = gamme.indexOf((k + 11) % 12) < 0;
    if (gamme === MINEUR) { if (k === 0) bas = false; if (k === 10) haut = false; } // la sensible et la sixte haute passent pour justes en mineur
    return haut && bas ? (r() < 0.5 ? 1 : -1) : haut ? 1 : -1;
  }
  function fausses(air, force, graine) {
    var gamme = AIRS[air].mineur ? MINEUR : MAJEUR, r = alea(graine), taux = 0.12 + 0.43 * force;
    return mesures(air).map(function (m) {
      var tri = m.map(function (n, i) { return { i: i, p: n.l + (n.b % 1 ? 0 : 0.3) + r() * 0.35 }; }).sort(function (a, b) { return b.p - a.p; }), combien = Math.max(1, Math.min(m.length > 2 ? m.length - 1 : m.length, Math.floor(m.length * taux + r()))), e = {};
      tri.slice(0, m.length ? combien : 0).forEach(function (x) { e[x.i] = ecart(m[x.i].s, gamme, r); }); return e;
    });
  }

  // Le déroulé d'un bal, en mesures. ref : tout le monde joue juste. un, deux : tous ensemble, on se lève et on écoute. tour : chacun seul, dans l'ordre.
  // genre : 'bal', ou 'accord' (on présente l'orchestre, rien n'est faux), ou 'solo' (une personne rejoue seule).
  var LENT = { ref: 8, un: 24, deux: 24 };
  function programme(air, n, o) {
    o = o || {}; var A = AIRS[air], bat = 60 / A.bpm, mes = bat * A.temps, genre = o.genre || 'bal', avant = genre === 'bal' ? Math.max(1, Math.round(2.2 / mes)) : 1, m = 0, p = { air: air, genre: genre, avant: avant, temps: A.temps, tour: [], monte: o.sp === 'emballement' ? 0.6 : 0 };
    function pair(s) { return Math.max(2, 2 * Math.round(s / mes / 2)); }
    p.ref = [0, 0]; p.un = [0, 0]; p.deux = [0, 0];
    if (genre === 'bal') { p.ref = [0, m = pair(LENT.ref)]; p.un = [m, m += pair(LENT.un)]; }
    for (var i = 0; i < n; i++) p.tour.push([m, m += genre === 'solo' ? Math.max(A.seul, pair(3.4)) : A.seul]);
    if (genre === 'bal') p.deux = [m, m += pair(LENT.deux)];
    p.mesures = m; var total = (m + avant) * A.temps, k = p.monte;
    // L'heure d'un temps, en secondes depuis le premier clic du chef. Dans « L'emballement », l'allure monte sans à-coups jusqu'à 1,6 fois plus vite.
    p.heure = function (mesure, b) { var x = (mesure + avant) * A.temps + (b || 0); return k ? bat * total / k * Math.log(1 + k * x / total) : x * bat; };
    p.allure = function (mesure) { return k ? 1 + k * (mesure + avant) * A.temps / total : 1; };
    p.t = { debut: p.heure(0), ref: p.heure(p.ref[1]), tour: p.heure(p.un[1]), deux: p.heure(p.deux[0]), fin: p.heure(m), solos: p.tour.map(function (x) { return [p.heure(x[0]), p.heure(x[1])]; }) };
    return p;
  }
  // Qui joue pendant une mesure : 'tous', le numéro du soliste, ou null.
  function quiJoue(p, m) { if (m < p.un[1] || m >= p.deux[0] && m < p.deux[1]) return 'tous'; for (var i = 0; i < p.tour.length; i++) if (m >= p.tour[i][0] && m < p.tour[i][1]) return i; return null; }
  // Toutes les notes, dans l'ordre : { t, d: durée en secondes, m: mesure, s: demi-tons, f: l'écart quand elle est fausse, q: qui joue }. canon : 1 pour ceux qui partent deux mesures plus tard.
  // Dans un canon, la référence et les solos restent ensemble : seuls les deux moments à plusieurs sont décalés.
  function partition(p, faux, canon) {
    var M = mesures(p.air), l = [], A = AIRS[p.air];
    if (A.levee) { var L = lireMesure(A.levee), long = L.reduce(function (s, n) { return s + n.l; }, 0); L.forEach(function (n) { var b = A.temps - long + n.b; l.push({ t: p.heure(-1, b), d: p.heure(-1, b + n.l) - p.heure(-1, b), m: -1, s: n.s, f: 0, q: p.genre === 'bal' ? 'tous' : 0 }); }); }
    for (var m = 0; m < p.mesures; m++) {
      var q = quiJoue(p, m), dec = canon && q === 'tous' && m >= p.ref[1] ? 2 : 0, k = (((m - dec) % M.length) + M.length) % M.length;
      M[k].forEach(function (n, i) { var t = p.heure(m, n.b); l.push({ t: t, d: p.heure(m, n.b + n.l) - t, m: m, s: n.s, f: faux && faux[k][i] || 0, q: q }); });
    }
    return l;
  }
  // Une note est-elle fausse à cette heure ? intervalles : [[de, à]…].
  function dedans(intervalles, t) { for (var i = 0; i < intervalles.length; i++) if (t >= intervalles[i][0] && t < intervalles[i][1]) return true; return false; }
  function hz(midi) { return 440 * Math.pow(2, (midi - 69) / 12); }

  return { AIRS: AIRS, ACCORDS: ACCORDS, INSTRUMENTS: INSTRUMENTS, MAJEUR: MAJEUR, MINEUR: MINEUR, alea: alea, lireMesure: lireMesure, mesures: mesures, fausses: fausses, programme: programme, quiJoue: quiJoue, partition: partition, dedans: dedans, hz: hz };
})();
if (typeof globalThis !== 'undefined') globalThis.FausseNote = FausseNote;
