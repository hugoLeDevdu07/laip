// À bas la Flemme ! Ce que le corps dit au téléphone : l'heure de l'épreuve, un saut, un coup sec, des secousses, une inclinaison, une voix.
// Rien ici ne touche à la page. On donne des mesures datées en millisecondes, on reçoit des gestes : outils/flemme.test.js y fait passer des sauts calculés.
var FlemmeCorps = (function () {
  function borne(x, a, b) { return x < a ? a : x > b ? b : x; }

  // L'heure de l'épreuve vue d'ici. Chaque trame dit son heure, et le Wi-Fi la retarde plus ou moins : la plus rapide des six dernières secondes fait foi.
  function Horloge() {
    var l = [];
    return {
      raz: function () { l = []; },
      vu: function (t, ici) { l.push([ici, ici - t]); while (l.length > 1 && ici - l[0][0] > 6000) l.shift(); },
      lire: function (ici) { if (!l.length) return null; var m = l[0][1], i; for (i = 1; i < l.length; i++) if (l[i][1] < m) m = l[i][1]; return ici - m; },
    };
  }

  // Un saut : on pousse, puis plus rien ne pèse, moins de 4 m/s² pendant 40 ms. Sans poussée juste avant, ce n'est que le corps qui se baisse pour prendre son élan.
  // Le saut est daté du moment où les pieds quittent le sol. Un bras qui flotte cache parfois le vol : un gros choc juste après un passage léger vaut alors
  // un atterrissage. Sur des sauts calculés de 3 à 35 cm, 99 sur 100 sont vus, à 0,02 s près, et 2 élans sur 100 comptent à tort. dit(heure de l'envol).
  var SAUT = { leger: 4, tenu: 40, pousse: 12.5, elan: 100, mou: 7, mollesse: 90, choc: 20, repos: 280, trou: 60 };
  function Saut(dit) {
    var pousse = -1e9, vol = null, dernier = -1e9, la = null;
    function envol() { vol.dit = true; dernier = vol.d; dit(vol.d); }
    return function (t, g) {
      var dt = la === null ? 0 : borne(t - la, 0, 40); la = t;
      if (g < SAUT.mou) {
        if (!vol) vol = { d: t, vrai: t - pousse < SAUT.elan && t - dernier > SAUT.repos, bas: null, duree: 0, dit: false }; vol.vu = t; vol.duree += dt;
        if (g >= SAUT.leger) vol.bas = null; else { if (vol.bas === null) vol.bas = t; if (vol.vrai && !vol.dit && t - vol.bas >= SAUT.tenu) envol(); } return;
      }
      if (vol) { if (g > SAUT.choc && vol.vrai && !vol.dit && vol.duree >= SAUT.mollesse) envol(); if (t - vol.vu > SAUT.trou) vol = null; }
      if (g > SAUT.pousse) pousse = t;
    };
  }

  // Un coup sec, tiré vers soi ou frappé dans l'air, daté de son départ. Puis le bras revient, dans l'autre sens, et freine : ni l'un ni l'autre ne compte.
  // l : la norme, sans la pesanteur. v : [x, y, z], pour le sens. T : l'écart entre deux temps, en ms, pour ne pas rester sourd au coup suivant quand ça va vite.
  // Sur des coups calculés, de 2,2 s à 0,54 s d'écart, 98 sur 100 sont vus au moins, et 5 retours de bras sur 100 au plus comptent à tort.
  var COUP = { seuil: 10, repos: 300, retour: 0.8, fond: 700, envers: 480, freine: 260, sourd: 600 };
  function Coup(dit) {
    var t0 = -1e9, pic = 0, haut = false, sens = null, sourd = -1e9;
    return function (t, l, v, T) {
      var d = t - t0, s; if (d < COUP.repos) { pic = Math.max(pic, l); haut = l > COUP.seuil; return; }
      if (v && sens && l > COUP.seuil * 0.6 && v[0] * sens[0] + v[1] * sens[1] + v[2] * sens[2] < 0 && d < Math.min(COUP.envers, (T || 9999) * 0.74)) sourd = Math.min(t + COUP.freine, t0 + Math.min(COUP.sourd, (T || 9999) * 0.8));
      s = Math.max(COUP.seuil, COUP.retour * pic * Math.exp(-(d - COUP.repos) / COUP.fond));
      if (l >= s && !haut) { haut = true; if (t < sourd) return; t0 = t; pic = l; sens = v || null; dit(t); } else if (l < s * 0.8) haut = false;
    };
  }

  // Trop mou : le téléphone remue, mais aucun geste n'est reconnu. Mieux vaut le dire que laisser croire que le jeu n'écoute pas. Il faut deux temps manqués de suite,
  // le téléphone remuant à chaque fois : qui ne bouge pas du tout s'endort, et ça se voit déjà. temps : [[numéro, heure]…]. agite : la vivacité du téléphone, en m/s².
  var MOU = { apres: 350, avant: 700, agite: 1.5, temps: 2 };
  function Mou(dit) {
    var vus = {}, dernier = -1e9, remue = 0, rates = 0;
    return { raz: function () { vus = {}; dernier = -1e9; remue = 0; rates = 0; }, geste: function (t) { dernier = t; rates = 0; }, suivre: function (t, temps, agite) {
      remue = Math.max(remue, agite || 0); temps.forEach(function (b) { if (vus[b[0]] === undefined) vus[b[0]] = b[1]; });
      for (var i in vus) if (vus[i] !== null && t - vus[i] > MOU.apres) { rates = dernier < vus[i] - MOU.avant && remue > MOU.agite ? rates + 1 : 0; vus[i] = null; remue = 0; if (rates >= MOU.temps) { rates = 0; dit(); } }
    } };
  }

  // Le doigt qui pompe : une secousse à chaque changement de sens, si le trajet dépasse 16 pixels.
  function Pompe(dit) {
    var bout = null, sens = 0;
    return { pose: function (y) { bout = y; sens = 0; }, leve: function () { bout = null; }, bouge: function (y) {
      if (bout === null) { bout = y; return; } var d = y - bout; if (sens && d * sens > 0) { bout = y; return; } if (Math.abs(d) < 16) return; sens = d > 0 ? 1 : -1; bout = y; dit(sens); } };
  }

  // L'écart entre deux angles du téléphone, à un demi-tour près : la tête en haut ou en bas, c'est pareil.
  function ecart(a, b) { a -= b; return a - Math.round(a / 180) * 180; }

  // La main qui penche : rien sous 1,5°, tout à 23°. C'est la main du funambule de Porcelaine, déjà essayée sur de vrais téléphones.
  // Mais devant la télé, le téléphone est serré contre soi : de travers, couché, l'écran vers soi ou vers les autres. « Droit », c'est donc sa position au repos,
  // quelle qu'elle soit : on l'apprend tant qu'on ne joue pas, et de nouveau pendant qu'on remonte après une chute.
  // L'écran vers les autres, la gauche et la droite s'échangent. On le devine aux réactions du joueur : si sa main pousse du côté où il tombe déjà, on la lisait à l'envers.
  // contre : ce que la main devrait retenir, positif à droite, comparé une demi-seconde plus tard, le temps de la télé et le sien. Sans lui, l'écran est sous les yeux : rien à deviner.
  var DOS = { retard: 0.5, doute: 0.1, sur: 0.4, retourne: 0.25, oubli: 3 };
  function Penche() {
    var zero = null, sens = 1, sur = DOS.doute, repos = 0, vus = [], t = 0;
    return function (a, joue, contre, dt) {
      var d, u, p; if (a === null) return null; t += dt || 0;
      if (!joue) { zero = zero === null ? a : zero + ecart(a, zero) * 0.12; vus = []; repos += dt || 0; if (repos > DOS.oubli) sur = DOS.doute; return 0; }
      if (zero === null) zero = a; repos = 0; d = ecart(a, zero); u = borne((Math.abs(d) - 1.5) / 22, 0, 1); p = (d < 0 ? -1 : 1) * u * (0.7 + 0.3 * u); if (typeof contre !== 'number') { sens = 1; return p; }
      vus.push([t, borne(contre, -1, 1)]); while (vus.length > 1 && vus[1][0] <= t - DOS.retard) vus.shift();
      if (vus[0][0] <= t - DOS.retard) sur = Math.min(DOS.sur, sur - p * sens * vus[0][1] * dt); if (sur < 0) { sens = -sens; sur = DOS.retourne; }
      return p * sens;
    };
  }

  // La voix, de 0 (on parle tout bas) à 1 (on hurle). La pièce a son bruit de fond : on l'apprend quand personne ne doit crier, et il retombe dès que ça se calme.
  // Pendant l'effort, il ne monte plus, sinon un long cri s'effacerait tout seul.
  function Voix() {
    var fond = 0.2;
    return function (v, repos) { fond = Math.min(0.5, fond + (v - fond) * (v < fond ? 0.2 : repos ? 0.01 : 0)); return borne((v - Math.max(0.3, fond + 0.1)) / 0.45, 0, 1); };
  }

  // Le doigt qui crie a des poumons, lui aussi : cinq secondes pour les vider, une et demie, doigt levé, pour les remplir. Qui ne respire jamais n'a plus qu'un filet de voix.
  var SOUFFLE = { vide: 5.2, plein: 1.5, filet: 0.3 };
  function Souffle() {
    var air = 1;
    return function (appuie, dt) { air = borne(air + (appuie ? -dt / SOUFFLE.vide : dt / SOUFFLE.plein), 0, 1); return !appuie ? 0 : air > 0 ? 1 : SOUFFLE.filet; };
  }
  return { Horloge: Horloge, Saut: Saut, Coup: Coup, Mou: Mou, Pompe: Pompe, ecart: ecart, Penche: Penche, Voix: Voix, Souffle: Souffle };
})();
if (typeof globalThis !== 'undefined') globalThis.FlemmeCorps = FlemmeCorps;
