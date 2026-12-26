// Le Dernier Wagon : ce que le PC et les écrans partagent. Le train, ses wagons, ses échelles et l'horaire de la nuit sortent d'une graine : tout le monde fabrique les mêmes.
// Les distances sont en mètres. x va de la queue (0) vers la locomotive. Deux étages : 0 dans les wagons, 1 sur les toits.
var WagonTrain = (function () {
  var LONG = 8, TOIT = 3.3, ECHELLE = 4, PLACES = [0.9, 1.9, 2.9, 5.1, 6.1, 7.1], SAC = 10, COUPS = 16, CYCLE = 20, CYCLES = 5;
  // Trois lignes, un danger de plus à chaque fois.
  var LIEUX = [
    { cle: 'aurores', nom: 'Le col des Aurores', dangers: ['tunnel'] },
    { cle: 'braises', nom: 'Le canyon des Braises', dangers: ['tunnel', 'frein'] },
    { cle: 'mer', nom: 'La mer de Minuit', dangers: ['vague', 'frein'] },
  ];
  // Prévenir : combien de secondes d'avance on a. Le tunnel et la vague balaient le train de la locomotive vers la queue, à v mètres par seconde.
  var DANGERS = { tunnel: { avant: 2.6, v: 20, long: 42 }, frein: { avant: 2, v: 0, long: 0 }, vague: { avant: 2.4, v: 13, long: 0 } };
  var SALONS = ['restaurant', 'bar', 'nuit', 'casino', 'serre', 'livres', 'aquarium', 'bal', 'poste'];
  function suite(g) { g = (g >>> 0) || 1; return function () { g = (g + 0x6D2B79F5) >>> 0; var t = Math.imul(g ^ (g >>> 15), 1 | g); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function melanger(l, h) { l = l.slice(); for (var i = l.length - 1; i > 0; i--) { var k = Math.floor(h() * (i + 1)), t = l[i]; l[i] = l[k]; l[k] = t; } return l; }

  // Une nuit : les wagons, puis l'horaire. Chaque cycle de vingt secondes : un danger, le dernier wagon qui lâche, et le dirigeable qui vient chercher le butin.
  // echelle : la durée choisie par l'hôte, 1 en temps normal. Seul l'horaire s'étire : personne ne court plus vite.
  function nuit(graine, lieu, n, echelle) {
    var h = suite(graine * 13 + lieu * 101 + 7), N = n > 5 ? 6 : 5, e = echelle || 1, c = CYCLE * e, W, coupes = [], dirigeables = [], dangers = [], D = LIEUX[lieu].dangers, i, vus = 0;
    W = melanger(SALONS, h).slice(0, N).map(function (s) { return { salon: s, coffre: 0 }; });
    // Deux coffres, dans deux wagons de la moitié avant : ils servent presque toute la nuit.
    melanger([N - 1, N - 2, N - 3], h).slice(0, 2).forEach(function (k) { W[k].coffre = h() < 0.5 ? 2.4 : 5.6; });
    for (i = 0; i < CYCLES; i++) {
      if (i >= CYCLES - 1 - (N - 2) && i < CYCLES - 1) coupes.push(i * c + c * 0.55);
      dirigeables.push([i * c + c * 0.62, (i + 1) * c - (i < CYCLES - 1 ? 0.4 : 0)]);
      dangers.push({ t: i * c + 5.2, q: D[vus++ % D.length] });
      // Le frein et la vague tombent aussi pendant que l'on verse son butin. Un tunnel jamais : le dirigeable n'y passerait pas.
      if (lieu && i % 2) dangers.push({ t: i * c + c * 0.82, q: lieu === 2 && i === 3 ? 'vague' : 'frein' });
    }
    return { N: N, wagons: W, coupes: coupes, dirigeables: dirigeables, dangers: dangers, duree: CYCLES * c };
  }
  function echelle(k) { return k * LONG + ECHELLE; }
  function wagonDe(x) { return Math.floor(x / LONG); }
  return { LONG: LONG, TOIT: TOIT, ECHELLE: ECHELLE, PLACES: PLACES, SAC: SAC, COUPS: COUPS, CYCLE: CYCLE, LIEUX: LIEUX, DANGERS: DANGERS, SALONS: SALONS, suite: suite, melanger: melanger, nuit: nuit, echelle: echelle, wagonDe: wagonDe };
})();
if (typeof globalThis !== 'undefined') globalThis.WagonTrain = WagonTrain;
