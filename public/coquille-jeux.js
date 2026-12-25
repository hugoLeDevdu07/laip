// La Coquille d'Or, les mini-jeux : ce que le PC et les écrans partagent. Les lieux et les parcours sortent d'une graine, les mesures sont en mètres et en secondes.
var CoquilleJeux = (function () {
  'use strict';
  var I = (typeof globalThis !== 'undefined' ? globalThis : window).CoquilleIle || CoquilleIle, PI = Math.PI;
  // commande : 'manche' (se déplacer, et un bouton), 'rames' (deux boutons), 'pente' (pencher ou glisser), 'fronde' (tirer en arrière), 'coup' (un seul bouton).
  var JEUX = {
    radeau: { nom: 'Le radeau ivre', duree: 45, commande: 'manche', action: 'CHARGE', regle: 'Le radeau penche du côté où l’on est nombreux. Reste dessus, et pousse les autres à l’eau.', court: 'Restez sur le radeau, poussez les autres', but: 'le dernier à bord' },
    dalles: { nom: 'Les dalles de feu', duree: 45, commande: 'manche', action: 'SAUTE', regle: 'Une dalle se fissure sous tes pas, et tombe au deuxième passage, ou si tu t’attardes. Bouge, et saute les trous.', court: 'Bougez, sautez : les dalles tombent', but: 'le dernier debout' },
    tronc: { nom: 'Le tronc fou', duree: 45, commande: 'manche', action: 'SAUTE', regle: 'Le tronc tourne, de plus en plus vite. Saute par-dessus chaque fois qu’il arrive.', court: 'Sautez par-dessus le tronc', but: 'le dernier debout' },
    noix: { nom: 'Pluie de noix', duree: 32, commande: 'manche', action: 'CHARGE', regle: 'Attrape les noix, l’or en vaut trois. Une braise en fait perdre deux. Charge un rival : il en lâche une.', court: 'Attrapez les noix, évitez les braises', but: 'le plus de noix' },
    braise: { nom: 'La braise', duree: 32, commande: 'manche', action: 'BONDIS', regle: 'Tu tiens la braise ? Touche quelqu’un pour la lui donner, avant qu’elle explose. Sinon, fuis.', court: 'Touchez quelqu’un pour passer la braise', but: 'le moins brûlé' },
    pirogue: { nom: 'Les pirogues', duree: 45, commande: 'rames', regle: 'Tape à gauche, puis à droite, pour ramer. Un coup à gauche te tourne vers la droite. Évite les rochers.', court: 'Ramez à gauche, à droite, en rythme', but: 'le premier arrivé' },
    luge: { nom: 'La coulée', duree: 45, commande: 'pente', regle: 'Tu dévales le volcan sur ta coquille. Dirige-la vers les flèches vertes, et contourne les rochers.', court: 'Dirigez-vous, évitez les rochers', but: 'le premier en bas' },
    apnee: { nom: 'Les perles du lagon', duree: 40, commande: 'manche', action: 'ÉLAN', regle: 'Plus c’est profond, plus la perle vaut cher. Remonte à la surface pour la garder, avant de manquer d’air.', court: 'Plongez, puis remontez vos perles', but: 'le plus de perles' },
    fronde: { nom: 'La fronde', duree: 32, commande: 'fronde', regle: 'Tire en arrière, vise, lâche. Plus la cible est loin, plus elle rapporte. Ne touche pas le pélican.', court: 'Visez les cibles, pas le pélican', but: 'le plus de points' },
    totem: { nom: 'Le grand totem', duree: 32, commande: 'coup', action: 'LÂCHE', regle: 'Lâche chaque tête au bon moment. De travers, le totem penche, puis s’écroule.', court: 'Empilez bien droit', but: 'le plus haut' },
    corde: { nom: 'Le duel', duree: 14, commande: 'coup', action: 'TIRE', regle: 'Tire quand l’aiguille passe dans le vert. En dehors, tu glisses.', court: 'Tirez quand l’aiguille est dans le vert', but: 'la coquille' },
  };
  var ORDRE = Object.keys(JEUX).filter(function (k) { return k !== 'corde'; });

  var MAREE = { r: function (n) { return 5 + 0.22 * n; }, perd: 24, reste: 0.62 };   // le radeau perd ses planches après 24 s
  function rayonRadeau(n, t) { var u = I.doux((t - MAREE.perd) / 14); return MAREE.r(n) * (1 - (1 - MAREE.reste) * u); }
  var HEX = { pas: 1.75, trouble: 0.75, reste: 0.95 }, TRONC = { r: 6.2, axe: 0.9, haut: 0.5, epais: 0.42 }, NOIX = { l: 7, p: 4.4, chute: 1.15 }, BRAISE = { r: 6.6 }, FOND = { l: 9.5, bas: -10.5 };
  function dalles(n) { var k = n <= 2 ? 3 : n <= 5 ? 4 : 5, l = [], q, r; for (q = -k; q <= k; q++) for (r = -k; r <= k; r++) if (Math.abs(q + r) <= k) l.push([q, r, HEX.pas * (q + r / 2), HEX.pas * r * 0.8660254]); return l; }
  function hexagone(x, z) { var r = z / (HEX.pas * 0.8660254), q = x / HEX.pas - r / 2, s = -q - r, a = Math.round(q), b = Math.round(r), c = Math.round(s), da = Math.abs(a - q), db = Math.abs(b - r), dc = Math.abs(c - s); if (da > db && da > dc) a = -b - c; else if (db > dc) b = -a - c; return [a, b]; }

  // La rivière : 110 m, 11 m de large. Des rochers par rangées, toujours un passage d'au moins trois mètres et demi ; des courants verts.
  var RIVIERE = { long: 112, l: 5.6 }, PENTE = { long: 330, l: 5 };
  function riviere(graine) { var h = I.suite(graine * 3 + 1), O = [], s = 14, k = 0, trou = 0; while (s < RIVIERE.long - 9) { trou = I.borne(trou + (h() - 0.5) * 9, -3.4, 3.4); var c = h() < 0.5 ? -1 : 1, r = 0.85 + h() * 0.5; O.push({ q: 'roc', s: s + h() * 1.5, x: trou + c * (1.9 + r), r: r }); if (h() < 0.65) { r = 0.8 + h() * 0.4; O.push({ q: 'roc', s: s + h() * 1.5, x: trou - c * (1.9 + r), r: r }); } if (++k % 3 === 2) O.push({ q: 'courant', s: s + 0.5, x: trou, r: 1.3 }); s += 8.6 - Math.min(2, s / 50); } return O.filter(function (o) { return Math.abs(o.x) + o.r < RIVIERE.l + 1.2; }); }
  function pente(graine) { var h = I.suite(graine * 5 + 2), O = [], s = 34, trou = 0; while (s < PENTE.long - 26) { trou = I.borne(trou + (h() - 0.5) * 7, -3, 3); var n = 1 + Math.floor(h() * 2.2), k; for (k = 0; k < n; k++) { var x = (h() * 2 - 1) * 4.3, r = 0.75 + h() * 0.45; if (Math.abs(x - trou) > r + 1.5) O.push({ q: 'roc', s: s + h() * 5, x: x, r: r }); } if (h() < 0.55) O.push({ q: 'fleche', s: s + 2, x: trou, r: 1.15 }); s += 15 - 4 * s / PENTE.long; } return O; }
  // Le tracé vu de l'écran : la rivière et la coulée serpentent, le calcul reste tout droit.
  function virage(s, type) { return type === 'luge' ? Math.sin(s * 0.021) * 9 + Math.sin(s * 0.05 + 1) * 3 : Math.sin(s * 0.05) * 3.2; }
  // Le tir : une cloche. v selon la force, 45 degrés vers le haut.
  var TIR = { v0: 7.6, dv: 11.5, g: 11, site: 0.76, recharge: 0.65 };
  function vitesse(f) { return TIR.v0 + TIR.dv * f; }
  function place(k, n, l) { return n < 2 ? 0 : I.mix(-l, l, k / (n - 1)); }
  var TOTEM = { l: 1.6, h: 1.15, chute: 3.2, g: 24, parfait: 0.14, bras: 2.3 }, CORDE = { zone: 0.3, avance: 0.32 };
  // L'aiguille du duel : elle va et vient, de plus en plus vite. La même pour les deux.
  function aiguille(t) { return Math.sin(t * 2.5 + t * t * 0.09); } function grue(t, k) { return Math.sin(t * (1.75 + Math.min(1.5, k * 0.11))) * TOTEM.bras; }
  return { JEUX: JEUX, ORDRE: ORDRE, rayonRadeau: rayonRadeau, MAREE: MAREE, HEX: HEX, TRONC: TRONC, NOIX: NOIX, BRAISE: BRAISE, FOND: FOND, RIVIERE: RIVIERE, PENTE: PENTE, TIR: TIR, TOTEM: TOTEM, CORDE: CORDE, dalles: dalles, hexagone: hexagone, riviere: riviere, pente: pente, virage: virage, vitesse: vitesse, place: place, aiguille: aiguille, grue: grue };
})();
if (typeof globalThis !== 'undefined') globalThis.CoquilleJeux = CoquilleJeux;
