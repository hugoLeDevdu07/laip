// Le Roi Carnaval : ce que le PC et les écrans partagent. La route, les quartiers, les places du Roi et la conduite d'une caisse à savon.
// Tout se compte en secondes et en mètres. x : en travers de la route, 0 au milieu. z : la distance derrière le Roi. Rouler vite, c'est faire baisser z.
var CarnavalRoute = (function () {
  var LARGE = 7.5, BORD = 0.95, AVANT = 5, ARRIERE = 30, SEME = 33;
  // La conduite. Peu d'inertie : lâché, on s'arrête en moins d'un quart de seconde.
  var CONDUITE = { cote: 11, fond: 10, reponse: 13, ecart: 1.55, long: 2.3 };
  // La roue d'un copain : juste derrière lui, à moins de 6 m, et presque dans l'axe. Une fois pris, on tient un peu mieux.
  var ROUE = { pres: 1.6, loin: 6.2, axe: 1.5, tient: 2.3, place: 3.1 };
  // Trois quartiers, trois corps. `points` : où il faut frapper. `part` : la part de ses forces que chaque point représente.
  var QUARTIERS = [
    { cle: 'ville', nom: 'La Vieille Ville', roi: 'Le Roi sur son char', duree: 84, regle: 'Éteignez ses deux canons, puis crevez la grosse caisse.', points: [{ x: -4.7, w: 1.7, part: 0.29, nom: 'canon gauche' }, { x: 4.7, w: 1.7, part: 0.29, nom: 'canon droit' }, { x: 0, w: 2, part: 0.42, nom: 'grosse caisse' }] },
    { cle: 'boulevards', nom: 'Les Grands Boulevards', roi: 'Le Roi sur ses échasses', duree: 90, regle: 'Il écrase, puis son pied reste planté : c’est là qu’on frappe.', points: [-5.4, -1.8, 1.8, 5.4].map(function (x, i) { return { x: x, w: 1.5, part: 0.25, nom: 'échasse ' + (i + 1) }; }) },
    { cle: 'mer', nom: 'La Promenade', roi: 'Le cœur du Roi', duree: 96, regle: 'Sa cage ne cède que si vous frappez ensemble. Alors, visez le cœur.', points: [{ x: 0, w: 2, part: 1, nom: 'cœur' }] },
  ];
  function borne(x, a, b) { return x < a ? a : x > b ? b : x; }
  function suite(g) { g = (g >>> 0) || 1; return function () { g = (g + 0x6D2B79F5) >>> 0; var t = Math.imul(g ^ (g >>> 15), 1 | g); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  // Les virages : seulement pour l'œil, loin devant. Là où l'on joue, la route est droite, et le PC et les écrans sont toujours d'accord.
  function virage(d) { return Math.sin(d * 0.0061) * 0.75 + Math.sin(d * 0.0137 + 1.3) * 0.45; }
  // Combien il faut frapper ensemble pour ouvrir la cage : la moitié de la table, deux au moins, quatre au plus.
  function ensemble(n) { return borne(Math.ceil(n / 2), Math.min(2, n), 4); }

  // Un pas de conduite, le même sur le PC et sur le téléphone. g : { x, z, vx, vz }, dx et dy de -1 à 1 (dy vers le haut : accélérer), chef : { x, z } de celui qu'on suit, ou null.
  function conduire(g, dx, dy, dt, chef) {
    var cx = Math.abs(dx) > 0.15 ? dx * CONDUITE.cote : 0, cz = Math.abs(dy) > 0.2 ? -dy * CONDUITE.fond : 0, k = 1 - Math.exp(-dt * CONDUITE.reponse);
    if (chef) { // Le pouce au repos, la caisse suit toute seule celui de devant : c'est ce qui fait onduler la farandole.
      if (!cx) cx = borne((chef.x - g.x) * 6, -9, 9); if (!cz) cz = borne((chef.z + ROUE.place - g.z) * 4, -7, 7);
    }
    g.vx += (cx - g.vx) * k; g.vz += (cz - g.vz) * k; g.x += g.vx * dt; g.z += g.vz * dt;
    var b = LARGE - BORD; if (g.x < -b) { g.x = -b; g.vx = Math.max(0, g.vx); } if (g.x > b) { g.x = b; g.vx = Math.min(0, g.vx); } if (g.z < AVANT) { g.z = AVANT; g.vz = Math.max(0, g.vz); } if (g.z > ARRIERE) { g.z = ARRIERE; g.vz = Math.min(0, g.vz); }
  }
  return { LARGE: LARGE, BORD: BORD, AVANT: AVANT, ARRIERE: ARRIERE, SEME: SEME, CONDUITE: CONDUITE, ROUE: ROUE, QUARTIERS: QUARTIERS, suite: suite, virage: virage, ensemble: ensemble, conduire: conduire, borne: borne };
})();
if (typeof globalThis !== 'undefined') globalThis.CarnavalRoute = CarnavalRoute;
