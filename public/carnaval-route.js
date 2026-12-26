// Le Roi Carnaval : ce que le PC et les écrans partagent. La route, les quartiers, les places du Roi et la conduite d'une caisse à savon.
// Tout se compte en secondes et en mètres. x : en travers de la route, 0 au milieu. z : la distance derrière le Roi. Rouler vite, c'est faire baisser z.
var CarnavalRoute = (function () {
  var LARGE = 7.5, BORD = 0.95, AVANT = 5, ARRIERE = 31, SEME = 34;
  // La conduite. Rien n'avance tout seul : le manche poussé à fond mène à 8 m du Roi, lâché on retombe à 31 m, hors de portée. Entre les deux, la place suit le pouce.
  var CONDUITE = { cote: 11, pres: 8, rappel: 2.1, fond: 10, reponse: 13, ecart: 1.55, long: 2.3, portee: 29.4 };
  // Dans un virage, la caisse part vers l'extérieur, jusqu'à 6,2 m/s : il faut pencher ou pousser le manche vers l'intérieur. Frotter la barrière coûte plus de la moitié de l'allure.
  var VIRAGE = { derive: 6.2, frotte: 0.42, corde: 4.4 };
  // La roue d'un copain : juste derrière lui, à moins de 6 m, et presque dans l'axe. Une fois pris, on tient un peu mieux.
  var ROUE = { pres: 1.6, loin: 6.2, axe: 1.5, tient: 2.3, place: 2.8 };
  // Trois quartiers, trois corps. `points` : où il faut frapper. `part` : la part de ses forces que chaque point représente.
  var QUARTIERS = [
    { cle: 'ville', nom: 'La Vieille Ville', roi: 'Le Roi sur son char', duree: 112, regle: 'Éteignez ses deux canons, puis crevez la grosse caisse.', points: [{ x: -4.7, w: 1.7, part: 0.29, nom: 'canon gauche' }, { x: 4.7, w: 1.7, part: 0.29, nom: 'canon droit' }, { x: 0, w: 2, part: 0.42, nom: 'grosse caisse' }] },
    { cle: 'boulevards', nom: 'Les Grands Boulevards', roi: 'Le Roi sur ses échasses', duree: 106, regle: 'Il écrase, puis son pied reste planté : c’est là qu’on frappe.', points: [-5.4, -1.8, 1.8, 5.4].map(function (x, i) { return { x: x, w: 1.5, part: 0.25, nom: 'échasse ' + (i + 1) }; }) },
    { cle: 'promenade', nom: 'La Promenade', roi: 'Le cœur du Roi', duree: 112, regle: 'Sa cage ne cède que si vous frappez ensemble. Alors, visez le cœur.', points: [{ x: 0, w: 2, part: 1, nom: 'cœur' }] },
  ];
  function borne(x, a, b) { return x < a ? a : x > b ? b : x; }
  function suite(g) { g = (g >>> 0) || 1; return function () { g = (g + 0x6D2B79F5) >>> 0; var t = Math.imul(g ^ (g >>> 15), 1 | g); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  // Pendant la bagarre, la rue ondule un peu, seulement pour l'œil. Les vrais virages, ceux de la poursuite, sont décidés par le PC (`courbe`).
  function virage(d) { return Math.sin(d * 0.0061) * 0.4 + Math.sin(d * 0.0137 + 1.3) * 0.2; }
  // Combien il faut frapper ensemble pour ouvrir la cage : la moitié de la table, deux au moins, quatre au plus.
  function ensemble(n) { return borne(Math.ceil(n / 2), Math.min(2, n), 4); }

  // Un pas de conduite, le même sur le PC et sur le téléphone. g : { x, z, vx, vz, turbo }, dx et dy de -1 à 1 (dy vers le haut : avancer), chef : { x, z } de celui qu'on suit, ou null, courbe : le virage de la poursuite, positif à droite.
  function conduire(g, dx, dy, dt, chef, courbe) {
    var gaz = dy > 0.2 ? Math.min(1, dy) : 0, cx = Math.abs(dx) > 0.12 ? dx * CONDUITE.cote : 0, but = ARRIERE - gaz * (ARRIERE - CONDUITE.pres), k = 1 - Math.exp(-dt * CONDUITE.reponse), b = LARGE - BORD;
    if (chef && gaz) { but = chef.z + ROUE.place; if (!cx) cx = borne((chef.x - g.x) * 6, -4, 4); } // dans une roue, on garde sa place tant qu'on pousse
    if (g.turbo > 0) but = CONDUITE.pres - 2;
    if (courbe) cx -= courbe * VIRAGE.derive * (0.35 + 0.65 * gaz);
    var cz = borne((but - g.z) * CONDUITE.rappel, -CONDUITE.fond, CONDUITE.fond * (dy < -0.2 ? 1 : 0.7));
    g.vx += (cx - g.vx) * k; g.vz += (cz - g.vz) * k; g.x += g.vx * dt; g.z += g.vz * dt;
    if (g.x < -b) { g.x = -b; g.vx = Math.max(0, g.vx); } if (g.x > b) { g.x = b; g.vx = Math.min(0, g.vx); } if (g.z < AVANT) { g.z = AVANT; g.vz = Math.max(0, g.vz); } if (g.z > ARRIERE) { g.z = ARRIERE; g.vz = Math.min(0, g.vz); }
  }
  // La caisse racle la barrière extérieure d'un virage.
  function frotte(x, courbe) { return Math.abs(courbe) > 0.35 && x * courbe < 0 && Math.abs(x) > LARGE - BORD - 0.35; }
  return { LARGE: LARGE, BORD: BORD, AVANT: AVANT, ARRIERE: ARRIERE, SEME: SEME, CONDUITE: CONDUITE, VIRAGE: VIRAGE, frotte: frotte, ROUE: ROUE, QUARTIERS: QUARTIERS, suite: suite, virage: virage, ensemble: ensemble, conduire: conduire, borne: borne };
})();
if (typeof globalThis !== 'undefined') globalThis.CarnavalRoute = CarnavalRoute;
