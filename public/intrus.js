// Les dessins de L'intrus. Les emojis changent d'un téléphone à l'autre : la même paire sautait aux yeux ici et ne se voyait pas là.
// Chaque paire est donc dessinée par LAIP, pareille partout. Un seul détail change, d'une taille voisine d'une paire à l'autre
// (2 à 11 % de l'image, mesuré dans Chrome). Partagé avec le PC, qui ne connaît que les noms.
(function (monde) {
  var N = '#10231f', B = '#fffdf6';
  function rond(x, y, r, c, plus) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + c + '"' + (plus || '') + '/>'; }
  function forme(d, c) { return '<path d="' + d + '" fill="' + c + '"/>'; }
  function trait(d, l, c) { return '<path d="' + d + '" fill="none" stroke="' + (c || N) + '" stroke-width="' + l + '" stroke-linecap="round" stroke-linejoin="round"/>'; }
  function oeil(x, y, r) { return rond(x, y, r, B) + rond(x, y, r * 0.5, N); }
  // Chaque dessin tient dans un carré de 100. v vaut 0 ou 1 : c'est le seul détail qui change.
  var DESSINS = {
    bete: function (v) { return forme('M50 8C80 8 90 34 88 62C87 84 70 92 50 92C30 92 13 84 12 62C10 34 20 8 50 8Z', '#ff6a4d') + oeil(50, 38, 19) + trait(v ? 'M30 80Q50 62 70 80' : 'M30 68Q50 86 70 68', 8); },
    chat: function (v) { return forme('M14 12L38 26H62L86 12L90 58C90 80 72 92 50 92C28 92 10 80 10 58Z', '#ffb03a') + rond(32, 50, 8, N) + (v ? trait('M56 53Q68 40 80 53', 8) : rond(68, 50, 8, N)) + trait('M38 70Q44 77 50 70Q56 77 62 70', 5); },
    poisson: function (v) { return forme('M68 50L94 26V74Z', '#2f7fd0') + '<ellipse cx="42" cy="50" rx="36" ry="27" fill="#58aef5"/>' + oeil(22, 44, 8) + trait('M44 30V70', 7, B) + (v ? '' : trait('M60 34V66', 7, B)); },
    fantome: function (v) { return forme('M50 8C74 8 86 26 86 50V92L70 80L58 92L50 82L42 92L30 80L14 92V50C14 26 26 8 50 8Z', '#a99bea') + rond(36, 42, 7, N) + rond(64, 42, 7, N) + (v ? '<ellipse cx="50" cy="64" rx="10" ry="13" fill="' + N + '"/>' : trait('M34 60Q50 74 66 60', 6)); },
    de: function (v) { return '<rect x="10" y="10" width="80" height="80" rx="18" fill="#e2453a"/>' + [[30, 30], [70, 70], [70, 30], [30, 70]].map(function (p) { return rond(p[0], p[1], 9, B); }).join('') + (v ? rond(50, 50, 9, B) : ''); },
    horloge: function (v) { return rond(50, 50, 42, '#3f9c86') + rond(50, 50, 33, B) + trait('M50 26V50', 7) + trait(v ? 'M50 50H30' : 'M50 50H70', 7); },
    cactus: function (v) { return trait('M50 82V20', 20, '#3d9a4a') + trait('M50 58H26V38', 13, '#3d9a4a') + (v ? '' : trait('M50 48H74V30', 13, '#3d9a4a')) + forme('M28 78H72L66 96H34Z', '#c8643c'); },
    bougie: function (v) { return '<rect x="34" y="42" width="32" height="50" rx="6" fill="#d9579a"/>' + trait('M50 42V34', 5) + (v ? trait('M50 28Q38 20 50 13Q60 7 52 2', 6, '#8a938f') : forme('M50 4C62 18 62 32 50 33C38 32 38 18 50 4Z', '#ff9a1f')); },
    verre: function (v) { return forme('M12 16H88L54 54V80H74V90H26V80H46V54Z', '#4bb6c9') + (v ? rond(50, 28, 10, '#e2453a') : forme('M39 20H61V38H39Z', '#ffd34d')); },
    fleur: function (v) { var p = '', n = v ? 5 : 6; for (var i = 0; i < n; i++) { var a = i / n * 6.283 - 1.571; p += rond((50 + Math.cos(a) * 26).toFixed(1), (50 + Math.sin(a) * 26).toFixed(1), 16, '#e86fb0'); } return p + rond(50, 50, 15, '#ffc94a'); },
    champignon: function (v) { return forme('M34 50H66L70 90H30Z', '#e8d3ad') + forme('M8 54C8 26 26 10 50 10C74 10 92 26 92 54Z', '#d63d3d') + rond(30, 38, 8, B) + rond(70, 38, 8, B) + (v ? '' : rond(50, 26, 9, B)); },
    crane: function (v) { return forme('M50 8C78 8 90 26 90 48C90 62 82 70 74 73V92H26V73C18 70 10 62 10 48C10 26 22 8 50 8Z', '#8d7bd8') + (v ? trait('M26 40L40 54M40 40L26 54', 6) : rond(33, 47, 11, N)) + rond(67, 47, 11, N) + trait('M42 78V90M58 78V90', 5); },
  };
  monde.Intrus = {
    PAIRES: Object.keys(DESSINS).map(function (n) { return [n + '0', n + '1']; }),
    svg: function (code) { var d = DESSINS[code.slice(0, -1)]; return '<svg viewBox="0 0 100 100" aria-hidden="true">' + (d ? d(code.slice(-1) === '1' ? 1 : 0) : '') + '</svg>'; },
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
