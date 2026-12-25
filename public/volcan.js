// Pas chez moi !, côté écrans : le carnet secret au téléphone, l'éruption sur la télé. La 3D est dans volcan-dessin.js, l'île et la lave dans volcan-terre.js.
var Modules = window.Modules || {};
Modules.volcan = (function () {
  var D = VolcanDessin, V = VolcanTerre;
  var OUTILS = [['🌱', 'Planter'], ['🧱', 'Mur'], ['⛏️', 'Fossé'], ['🃏', 'Carte']];
  var CARTES = { 3: ['🍾', 'Le bouchon', 'Ferme une bouche du cratère : sa lave sort par la suivante, du côté où va le vent. Et le bouchon saute : une bouteille pour toi.'], 4: ['🕯️', 'La procession', 'Une case et ses six voisines ne brûlent pas, ce tour-ci.'], 5: ['🍷', 'La grande cuvée', 'Une bouteille de plus par pied encore debout à cette récolte.'] };
  function geste(v) { return agir({ type: 'jeu', v: v }); }
  function virgule(x) { return String(Math.round(x * 10) / 10).replace('.', ','); }
  function s1(n, mot) { return n + ' ' + mot + (n > 1 ? 's' : ''); }
  function joueurDe(s, id) { return s.joueurs.filter(function (j) { return j.id === id; })[0]; }
  function nomDe(s, id) { var j = joueurDe(s, id); return j ? j.nom : 'Quelqu’un'; }
  function ieme(p) { return p === 1 ? '1er' : p + 'e'; }
  // L'île telle qu'elle est, puis telle qu'elle serait avec ces coups-là : la même coulée que sur le PC.
  function ileDe(M) { var T = V.creer(M.graine, M.terres.length, M.lieu); T.h = M.ile.h.slice(); T.vigne = M.ile.v.slice(); T.noir = M.ile.n.slice(); T.lac = M.ile.l.slice(); return T; }
  function essayer(T, p, coups, tour) { var X = V.copier(T); if (p >= 0) V.poser(X, p, coups); V.tasser(X); var Y = V.copier(X), r; Y.bouche = X.bouche; Y.sacre = X.sacre; Y.cuvee = X.cuvee; Y.saute = X.saute; r = V.couler(Y, tour, true); r.T = X; r.apres = Y; return r; }

  // ---------- les bruits ----------
  var dernier = {};
  function bruiter(v, tele) {
    var q = v.q, t = performance.now(), son = Son.actif; function rare(ms) { if (t - (dernier[q] || -1e9) < ms) return false; dernier[q] = t; return true; }
    if (son || !tele) { if (q === 'gronde') Effets.cri('grognement', 0.6); if (q === 'vague' && v.g % 2 === 0) Effets.cri('explosion', 0.35); }
    if (!son) return;
    if (q === 'geste' && rare(70)) Son.jouer(v.g === 0 ? [[523, 0, 0.06], [784, 0.05, 0.12]] : v.g === 1 ? [[150, 0, 0.09], [210, 0.05, 0.06]] : [[260, 0, 0.05], [140, 0.04, 0.12]], v.g ? 'square' : 'triangle');
    if (q === 'carte') Son.jouer([[659, 0, 0.1], [784, 0.09, 0.1], [988, 0.18, 0.1], [1319, 0.27, 0.35]]); if (q === 'gronde') { Son.souffle(1.4, 160, 0.9); Son.jouer([[55, 0, 0.9], [49, 0.3, 0.9]], 'sawtooth'); } if (q === 'vague') Son.souffle(0.9, 420, 0.7);
    if (q === 'brule' && rare(90)) { Son.souffle(0.4, 2600, 0.6); Son.jouer([[330, 0, 0.08], [220, 0.07, 0.16]], 'triangle'); } if (q === 'mer' && rare(260)) Son.souffle(0.8, 5200, 0.25); if (q === 'cave') Son.jouer([[784, 0, 0.09], [988, 0.08, 0.09], [1319, 0.16, 0.3]], 'triangle');
  }

  // ---------- morceaux communs ----------
  function pas(n) { return h('span.vo-pas', {}, n); }
  function liste(l) { return h('ul.vo-regles', {}, l.map(function (x) { return h('li', {}, x[0], h('div', {}, h('b', {}, x[1]), h('small', {}, x[2]))); })); }
  var BUT = 'La cave la plus pleine gagne. Envoie la lave chez le voisin !';
  function regles() { return liste([[pas(1), 'Plante un pied de vigne chez toi', 'Chaque pied encore debout donne une bouteille par éruption.'], [pas(2), 'Donne deux coups de pelle où tu veux', 'Un mur ou un fossé, même chez les autres.'], [pas(3), 'Le volcan crache', 'La lave descend toujours vers la case la plus basse. Tous les coups se révèlent en même temps.'], [h('span', {}, '🖤'), 'La terre brûlée est précieuse', 'Une vigne plantée là donne deux bouteilles.']]); }
  function cartes() { return liste([3, 4, 5].map(function (k) { return [h('span', {}, CARTES[k][0]), CARTES[k][1], CARTES[k][2]]; })); }
  var LECONS = [[], [['💧', 'Deux lacs par terrain', 'Une coulée qui y tombe s’arrête net. Le lac s’évapore, et sa terre devient noire.'], ['⛏️', 'Creuse vers le lac', 'Il ne sert qu’une fois : choisis bien le tour.']], [['🌋', 'Une bouche à mi-pente', 'Aux éruptions 2, 4 et 6, la lave sort aussi du flanc de la montagne.'], ['×2', 'Tout compte double', 'Même la dernière place peut encore gagner la partie.']]];
  function lecons(l) { return liste(LECONS[l].map(function (x) { return [h('span', {}, x[0]), x[1], x[2]]; })); }
  function resultats(s) { var L = s.resultat.lignes; return h('ul.resultats', {}, s.joueurs.filter(function (j) { return L[j.id]; }).sort(function (a, b) { return L[a.id].place - L[b.id].place; }).map(function (j) { var l = L[j.id]; return h('li' + (l.ok ? '.gagne' : l.points ? '' : '.perd') + (s.moi && s.moi.id === j.id ? '.toi' : ''), {}, h('span.badge', {}, l.neutre ? '·' : l.ok ? '👑' : l.place), jetonJoueur(j), h('b', {}, j.nom), h('span.detail', {}, l.texte), h('span.gain' + (l.points ? '.plus' : ''), {}, '+' + virgule(l.points), h('small', {}, 'total ' + virgule(j.pos)))); })); }
  function verres(s) { return s.verres.length ? h('div.verres', {}, s.verres.map(function (v) { var j = joueurDe(s, v.id); return j ? h('div.verre' + (v.boit ? '' : '.gage'), {}, h('span.icone', {}, v.boit ? '🍺' : '🎭'), jetonJoueur(j), h('div', {}, h('b', {}, v.boit ? j.nom + ' boit ' + v.texte : j.nom), h('span', {}, v.boit ? v.motif : v.texte))) : null; })) : null; }
  function podium(s) { return h('div.podium', {}, h('h1', {}, s.parole), h('ol', {}, s.classement.map(function (c) { return h('li.place' + c.place, {}, h('b.rang-n', {}, c.place), h('span.gros', {}, c.emoji), h('div', {}, h('b', {}, c.nom), h('small', {}, c.lecon)), h('span.gain', {}, virgule(c.pos) + (c.pos > 1 ? ' pts' : ' pt'))); }))); }
  function titre(s) { return s.total > 1 ? 'Volcan ' + s.manche + ' sur ' + s.total : 'Un seul volcan'; }
  function double(f) { return f > 1 ? h('span.vo-double', {}, 'compte double') : null; }
  function meteo(M) { var L = V.LIEUX[M.lieu], G = L.gouttes[M.tour]; return [G, V.creer(M.graine, M.terres.length, M.lieu).vent[M.tour]]; }
  function vent(v) { return v > 0 ? 'Vent ▶' : '◀ Vent'; }

  // ---------- téléphone ----------
  function telephone(s0, live, outils) {
    var moi = outils.moi, S = s0, sc = null, cle = null, tourVu = '', vues = {}, plein = null, annoncer = null, n = Date.now() % 1e9, coups = [], outil = 0, carte = 0, T = null, res = null, base = null, insiste = false, dits = [], rat = '';
    var score = h('b.vo-score'), rang = h('small'), tour = h('b.vo-tour'), ciel = h('span.vo-meteo'), zone = h('div.vo-zone'), bandeau = h('div.vo-bandeau', { role: 'status' }), consigne = h('p.vo-consigne'), verdict = h('div.vo-verdict', { role: 'status' }), perso = h('div.vo-perso'), voile = h('div.vo-voile');
    var loupe = h('button.vo-loupe', { type: 'button', onclick: function () { if (!sc) return; sc.largeur(!sc.largeur()); if (!sc.largeur()) sc.recentrer(); peindreLoupe(); } });
    var BT = OUTILS.map(function (o, i) { var nb = h('small'); var b = h('button.vo-outil.vo-o' + i, { type: 'button', onclick: function () { choisirOutil(i); } }, h('span', { 'aria-hidden': 'true' }, o[0]), h('b', {}, o[1]), nb); b.nb = nb; return b; });
    var valider = h('button.vo-valider', { type: 'button', onclick: finir }), vider = h('button.vo-vider', { type: 'button', 'aria-label': 'Annuler mon dernier coup', onclick: function () { if (!joue() || !coups.length) return; coups.pop(); Effets.vibrer('touche'); changer(); } }, '↩'), pad = h('div.vo-pad', {}, h('div.vo-outils', {}, BT), h('div.vo-bas', {}, vider, valider));
    var terrain = h('div.vo-terrain', {}, zone, h('div.vo-ligne', {}, ciel, loupe), bandeau, consigne, perso), el = h('main.vo-tel', {}, h('div.vo-tete', {}, h('div.vo-moi', {}, score, rang), tour, Pause.bouton(), h('button.croix', { type: 'button', 'aria-label': 'Menu de la partie', onclick: menu }, '≡')), sablier(), terrain, verdict, pad, voile);
    function rangMoi() { return S.monde ? S.monde.terres.indexOf(moi.id) : -1; }
    function joue() { return S.phase === 'choix' && !S.pause && rangMoi() >= 0; }
    function nb(f) { return coups.filter(f).length; }
    function pelles() { return nb(function (k) { return k[0] === 1 || k[0] === 2; }); }
    function plante() { return nb(function (k) { return k[0] === 0; }); }
    function maCarte() { return coups.filter(function (k) { return k[0] > 2; })[0]; }
    function resteCarte() { return S.monde && !!S.monde.cartes[rangMoi()] === false; }
    function peutPlanter() { for (var c = 0; c < T.h.length; c++) if (V.plantable(T, c, rangMoi())) return true; return false; }
    function complet() { return pelles() >= V.PELLES && (plante() || !peutPlanter()); }
    function cible(q, c) { return V.permis(T, rangMoi(), [q, c], S.monde.tour); }

    // ----- mes coups -----
    function choisirOutil(i) { if (!joue()) return; Effets.vibrer('touche'); if (i === 3) return ouvrirCartes(); outil = i; carte = 0; peindre(); }
    // Une seule carte par volcan : la feuille les explique avant qu'on la joue.
    function ouvrirCartes() {
      var deja = maCarte(); if (!resteCarte()) return proclamer('Ta carte est déjà jouée sur ce volcan', '', 1800);
      outils.feuille('Une seule carte par volcan', h('div.vo-cartes', {}, [3, 4, 5].map(function (k) { return h('button' + (deja && deja[0] === k ? '.prise' : ''), { type: 'button', onclick: function () { outils.fermer(); jouerCarte(k); } }, h('span', {}, CARTES[k][0]), h('div', {}, h('b', {}, CARTES[k][1]), h('small', {}, CARTES[k][2]))); }), deja ? h('button.lien', { type: 'button', onclick: function () { outils.fermer(); oterCarte(); changer(); } }, 'Garder ma carte pour plus tard') : null));
    }
    function oterCarte() { coups = coups.filter(function (k) { return k[0] < 3; }); carte = 0; if (outil === 3) outil = 1; }
    function jouerCarte(k) { if (!joue()) return; oterCarte(); if (k === 5) { coups.push([5, 0]); return changer(); } carte = k; outil = 3; if (k === 3) { coups.push([3, rangMoi() * T.w + T.bouches[S.monde.tour]]); changer(); } else peindre(); }
    function toucher(c) {
      if (!joue()) return; var q = outil === 3 ? carte : outil, i; for (i = coups.length - 1; i >= 0; i--) if (coups[i][1] === c && coups[i][0] !== 5 && (q === coups[i][0] || coups[i][0] === 0)) { coups.splice(i, 1); Effets.vibrer('touche'); return changer(); }
      if (!q && outil === 3) return ouvrirCartes(); if (!cible(q, c)) { Effets.vibrer('rate'); return proclamer(q === 0 ? V.maitre(T, c) !== rangMoi() ? 'On plante seulement chez soi' : T.vigne[c] ? 'Il y a déjà une vigne ici' : T.lac[c] ? 'Pas dans le lac' : 'Trop près du cratère' : 'Touche une bouche qui fume, tout en haut', 'rouge', 1500); }
      if (q === 0) coups = coups.filter(function (k) { return k[0] !== 0; }); else if (q < 3) { if (pelles() >= V.PELLES) for (i = coups.length - 1; i >= 0; i--) if (coups[i][0] === 1 || coups[i][0] === 2) { coups.splice(i, 1); break; } } else coups = coups.filter(function (k) { return k[0] < 3; });
      coups.push([q, c]); Effets.vibrer(18); bruiter({ q: 'geste', g: q > 2 ? 0 : q }); if (q === 0 && pelles() < V.PELLES) outil = 1; else if (q > 2) { outil = plante() ? 1 : 0; carte = 0; } else if (q < 3 && pelles() >= V.PELLES && !plante() && peutPlanter()) outil = 0; changer();
    }
    function changer() { insiste = false; coups = coups.filter(function (k, i) { return k[0] !== 0 || V.plantable(T, k[1], rangMoi()); }); geste({ c: coups, n: ++n, t: S.monde.tour }); peindre(); }
    function pretMoi() { var j = joueurDe(S, moi.id); return !!(j && j.pret); }
    function finir() {
      if (!joue() || pretMoi()) return; if (!complet() && !insiste) { insiste = true; Effets.vibrer('rate'); proclamer('Il te reste ' + manque() + '. Touche encore pour passer.', 'or', 2600); return; }
      valider.disabled = true; Effets.vibrer('bien'); agir({ type: 'pret' });
    }
    function manque(court) { var l = [], p = V.PELLES - pelles(); if (!plante() && peutPlanter()) l.push(court ? '1 pied' : 'un pied à planter'); if (p > 0) l.push(court ? s1(p, 'pelle') : p > 1 ? p + ' coups de pelle' : 'un coup de pelle'); return l.join(' et '); }

    // ----- ce que ça donnerait -----
    function peindreLoupe() { var g = !!(sc && sc.largeur()); loupe.textContent = g ? '🍇 Ma terre' : '🌋 Toute l’île'; loupe.style.display = sc && S.phase === 'choix' && rangMoi() >= 0 ? '' : 'none'; }
    function brulesChez(r, p) { return r.brule.filter(function (c) { return V.maitre(T, c) === p; }).length; }
    function juger() {
      var p = rangMoi(), a = brulesChez(res, p), b = brulesChez(base, p), autres = S.monde.terres.map(function (id, i) { return [i, brulesChez(res, i), id]; }).filter(function (x) { return x[0] !== p && x[1]; }).sort(function (x, y) { return y[1] - x[1]; });
      var g = V.recolte(res.apres)[p]; verdict.className = 'vo-verdict ' + (a ? 'mal' : 'bien');
      remplir(verdict, h('b', {}, a ? '🔥 ' + s1(a, 'pied') + ' à toi ' + (a > 1 ? 'brûlent' : 'brûle') : b ? '🛡️ Bien joué, rien ne brûle chez toi' : '🍇 Rien ne brûle chez toi'), h('span', {}, autres.length ? '🔥 ' + autres.slice(0, 2).map(function (x) { return nomDe(S, x[2]) + ' : ' + x[1]; }).join(' · ') + (autres.length > 2 ? ' · …' : '') : 'Personne d’autre ne brûle'), h('em', {}, '+' + g, h('i', {}, '🍾')));
    }
    function peindre() {
      var p = rangMoi(), M = S.monde, choix = S.phase === 'choix' && p >= 0; pad.style.display = verdict.style.display = choix ? '' : 'none'; if (M) { var me = meteo(M); tour.textContent = 'Éruption ' + ((M.film ? M.film.tour : M.tour) + 1) + '/' + M.tours; remplir(ciel, h('b', {}, '🌋 ' + (me[0] > 1 ? me[0] + ' coulées' : '1 coulée')), h('b', {}, vent(me[1]))); } else tour.textContent = ''; ciel.style.display = M && S.phase === 'choix' ? '' : 'none'; peindreLoupe();
      if (p < 0) { score.textContent = ''; rang.textContent = S.phase === 'fin' ? '' : S.moi ? 'Tu joues au prochain volcan' : 'Tu regardes'; } else { var m = M.cave[p]; score.textContent = '🍾 ' + (S.phase === 'eruption' && M.film && sc ? m - M.film.gains[moi.id] : m); rang.textContent = ieme(1 + M.cave.filter(function (x) { return x > m; }).length) + ' sur ' + M.cave.length; }
      if (!choix) { consigne.textContent = ''; if (sc) { sc.permettre(null); sc.choisies([]); } return; }
      res = essayer(T, p, coups, M.tour); base = base || essayer(T, p, [], M.tour); juger(); var q = outil === 3 ? carte : outil, ok = pretMoi(), mc = maCarte(), l = [], c;
      BT.forEach(function (b, i) { b.classList.toggle('la', !ok && i === outil && (i < 3 || !!carte)); b.classList.toggle('fait', i === 0 ? !!plante() : i === 3 ? !!mc : false); }); BT[0].nb.textContent = plante() ? '✓' : '1 pied'; c = V.PELLES - pelles(); BT[1].nb.textContent = BT[2].nb.textContent = c ? c + (c > 1 ? ' pelles' : ' pelle') : 'déplacer'; BT[3].nb.textContent = mc ? CARTES[mc[0]][1].replace(/^L[ea] /, '') : resteCarte() ? '1 par volcan' : 'jouée'; BT[3].classList.toggle('usee', !resteCarte());
      vider.disabled = !coups.length; valider.disabled = ok; var att = S.joueurs.filter(function (j) { return M.terres.indexOf(j.id) >= 0 && !j.pret && j.id !== moi.id; }); valider.className = 'vo-valider' + (ok ? ' ok' : complet() ? ' plein-la' : ''); valider.textContent = ok ? att.length ? 'On attend ' + (att.length > 1 ? att.length + ' joueurs' : att[0].nom) + '…' : 'C’est parti !' : complet() ? 'C’est prêt !' : 'Reste ' + manque(true);
      consigne.textContent = ok ? 'Touche l’île pour changer d’avis' : complet() ? 'La lave passera là… si personne n’y touche' : outil === 3 ? carte === 3 ? 'Touche la bouche à boucher' : 'Touche la case à protéger' : outil === 0 ? '🌱 Touche une case chez toi pour planter' : outil === 1 ? '🧱 Touche une case pour la surélever' : '⛏️ Touche une case pour la creuser';
      if (sc) { sc.montrer(res.T, res); if (!ok && (q === 0 && !plante() || q === 3)) for (c = 0; c < T.h.length; c++) l.push(cible(q, c)); sc.permettre(l); sc.choisies(coups.filter(function (k) { return k[0] !== 5; }).map(function (k) { return k[1]; })); }
    }
    function proclamer(t, ton, ms) { clearTimeout(annoncer); remplir(bandeau, h('b' + (ton ? '.' + ton : ''), {}, t)); annoncer = setTimeout(function () { remplir(bandeau); }, ms || 1500); }

    // ----- l'éruption -----
    function mesBrules(f) { var l = f.brules.filter(function (b) { return b.a === moi.id; }), qui = {}; l.forEach(function (b) { b.par.forEach(function (p) { if (p !== moi.id) qui[p] = (qui[p] || 0) + 1; }); }); return [l.length, Object.keys(qui).sort(function (a, b) { return qui[b] - qui[a]; }).map(function (p) { return S.joueurs.filter(function (j) { return String(j.id) === p; })[0]; }).filter(Boolean)]; }
    function quand(v) {
      bruiter(v, false); if (v.q === 'gronde') Effets.vibrer('alerte'); if (v.q === 'brule') { if (v.a === moi.id) { Effets.vibrer('choc'); var l = v.par.filter(function (p) { return p !== moi.id; }); proclamer(l.length ? nomDe(S, l[0]) + ' t’envoie la lave !' : 'Une de tes vignes brûle', 'rouge', 1500); } else if (v.par.indexOf(moi.id) >= 0) { Effets.vibrer('bien'); proclamer('Tu brûles une vigne à ' + nomDe(S, v.a), 'or', 1300); } }
      if (v.q === 'carte' && S.monde && S.monde.terres[v.p] !== moi.id) proclamer(nomDe(S, S.monde.terres[v.p]) + ' joue ' + CARTES[v.c][1].toLowerCase(), 'or', 1800); if (v.q === 'cave') feter();
    }
    function feter() { var f = S.monde && S.monde.film, p = rangMoi(); if (!f || p < 0) return; var g = f.gains[moi.id]; Effets.vibrer(g ? 'fin' : 'rate'); score.textContent = '🍾 ' + S.monde.cave[p]; score.classList.remove('plus'); void score.offsetWidth; score.classList.add('plus'); proclamer(g ? '+' + s1(g, 'bouteille') : 'Pas une bouteille…', g ? 'bien' : 'rouge', 2400); }
    // En social, la télé montre l'éruption : le téléphone dit ce qui m'arrive, au même moment.
    function raconter() {
      dits.forEach(clearTimeout); dits = []; var social = !sc || Social.actif(S), f = S.monde && S.monde.film, la = S.phase === 'eruption' && f && rangMoi() >= 0 && social; el.classList.toggle('social', S.phase === 'eruption' && social); perso.style.display = la ? '' : 'none'; if (!la) return;
      var t = V.film(f), tot = t.total * 1000, passe = tot - (S.reste || 0), b = mesBrules(f), g = f.gains[moi.id]; function a(s, fn) { dits.push(setTimeout(fn, Math.max(0, s * 1000 - passe))); } function dire(i, x, y, ton) { remplir(perso, h('span', {}, i), h('b' + (ton ? '.' + ton : ''), {}, x), h('small', {}, y)); }
      dire('👀', 'Regarde la télé !', 'Tous les coups se dévoilent en même temps.'); a(t.gronde, function () { dire('🌋', 'Le volcan crache', 'Pourvu que ça passe à côté…'); Effets.vibrer('alerte'); });
      a(t.vagues[t.vagues.length - 1] + 1.2, function () { if (b[0]) Effets.vibrer('choc'); dire(b[0] ? '🔥' : '🍇', b[0] ? s1(b[0], 'pied') + ' en cendres' : 'Tes vignes sont sauves', b[1].length ? 'Merci qui ? Merci ' + b[1].slice(0, 2).map(function (j) { return j.nom; }).join(' et ') + '.' : b[0] ? 'Personne d’autre n’y est pour rien.' : 'La lave est passée ailleurs.', b[0] ? 'mal' : 'bien'); });
      a(t.recolte + 1.1, function () { dire('🍾', '+' + s1(g, 'bouteille'), S.monde ? S.monde.cave[rangMoi()] + ' dans ta cave' : '', 'or'); Effets.vibrer(g ? 'fin' : 'rate'); });
    }

    // ----- les cartes, entre deux volcans -----
    function pret(t) {
      var j = joueurDe(S, moi.id); if (!S.moi) return null; if (j && j.pret) return h('p.attente', {}, 'Prêt. On attend les autres.');
      return h('button.principal', { type: 'button', onclick: function (e) { e.currentTarget.disabled = true; if (!Son.actif && !live.teles && S.hote === moi.id) Son.ouvrir(true); agir({ type: 'pret' }); } }, t);
    }
    function couvrir() {
      if (S.phase === 'annonce') { var M = S.monde, premier = S.manche === 1; return h('div.vo-carte', {}, h('p.categorie', {}, titre(S), double(M.fois)), h('h1', {}, M.sel + ' ' + M.nom), h('p.vo-regle', {}, premier ? BUT : M.regle), premier ? regles() : lecons(M.lieu), premier ? h('p.note', {}, 'Tu as aussi une carte à jouer par volcan, quand tu veux.') : null, pret(premier ? 'À mes vignes !' : 'Je suis prêt')); }
      if (S.phase === 'bilan') { var l = S.resultat.lignes[moi.id]; return h('div.vo-carte', {}, h('p.categorie', {}, titre(S), double(S.resultat.fois)), h('h1', {}, l && l.ok ? 'Ta cave déborde !' : S.resultat.titre), l && !l.neutre ? h('p.vo-mien', {}, l.texte, h('b', {}, '+' + virgule(l.points))) : null, h('p', {}, S.resultat.sousTitre), offrir(), resultats(S), pret(S.manche < S.total ? 'Volcan suivant' : 'Voir le podium')); }
      if (S.phase === 'fin') return h('div.vo-carte', {}, podium(S), S.hote === moi.id ? h('button.principal', { type: 'button', onclick: function () { agir({ type: 'rejouer' }); } }, 'Rejouer') : h('p.attente', {}, 'L’hôte peut relancer une partie.'), h('button.lien', { type: 'button', onclick: function () { agir({ type: 'quitter' }); } }, 'Retour au hall')); return null;
    }
    function offrir() {
      var o = S.offre; if (!o || o.id !== moi.id) return null; if (o.cible) return h('p.note', {}, 'Tu as offert une pénalité à ' + nomDe(S, o.cible) + '.');
      return h('div.don', {}, h('b', {}, '🎁 Tu offres une pénalité. À qui ?'), h('div.grille', {}, S.joueurs.filter(function (j) { return j.id !== moi.id && !j.bot; }).map(function (j) { return h('button.profil', { type: 'button', onclick: function () { agir({ type: 'offrir', cible: j.id }); } }, jetonJoueur(j), h('b', {}, j.nom), h('small', {}, (j.trinque ? '🍺' : '🎭') + (j.fois > 1 ? ' ×' + j.fois : j.trinque ? ' une gorgée' : ' un gage'))); })));
    }
    function menu() {
      var hote = S.hote === moi.id; outils.feuille('La partie', h('div', {}, regles(), h('h3', {}, 'Les cartes'), cartes(), S.monde && S.monde.lieu ? lecons(S.monde.lieu) : null, hote ? outils.ambiance(S.options, function (q) { return function (v) { var a = { type: 'regler' }; a[q] = v; agir(a); }; }) : null,
        h('div.rang', {}, hote && S.phase !== 'fin' ? h('button.secondaire', { type: 'button', onclick: function () { outils.fermer(); agir({ type: 'terminer' }); } }, 'Finir maintenant') : null, h('button.lien', { type: 'button', onclick: function () { outils.fermer(); agir({ type: 'quitter' }); } }, 'Quitter la partie'))));
    }
    // La pénalité prend tout l'écran. Une gorgée peut toujours devenir un gage.
    function trinquer() {
      var v = S.phase === 'bilan' && !(S.offre && S.offre.id === moi.id && !S.offre.cible) && S.verres.filter(function (x) { return x.id === moi.id && !vues[x.n]; })[0]; if (plein && v && plein.n === v.n) return; if (plein) { plein.remove(); plein = null; } if (!v) return; function fini() { vues[v.n] = 1; if (plein) plein.remove(); plein = null; trinquer(); }
      plein = h('div.plein' + (v.boit ? '' : '.gage'), { role: 'alertdialog', 'aria-label': 'Pénalité' }, h('div.icone-plein', {}, v.boit ? '🍺' : '🎭'), h('h1', {}, v.boit ? 'Bois ' + v.texte : v.nombre > 1 ? 'Tes gages' : 'Ton gage'), v.boit ? null : h('p.gros-gage', {}, v.texte), h('p', {}, v.motif.charAt(0).toUpperCase() + v.motif.slice(1)), v.serie > 1 ? h('p.serie', {}, 'Série ×' + v.serie + '. Gagne un volcan pour revenir à ×1.') : null, v.boit ? h('p', {}, v.compte + ' sur ' + S.plafond + ' au plus par partie') : null, h('button.principal', { type: 'button', onclick: fini }, 'C’est fait'), v.boit ? h('button.lien', { type: 'button', onclick: function () { agir({ type: 'echanger', n: v.n }); fini(); } }, 'Plutôt un gage') : null);
      plein.n = v.n; document.body.appendChild(plein); Effets.vibrer('peine');
    }
    function etat() { var l = S.resultat && S.resultat.lignes[moi.id]; document.body.setAttribute('data-etat', S.phase === 'choix' ? rangMoi() < 0 ? 'regarde' : pretMoi() ? 'attend' : 'joue' : l ? l.ok ? 'gagne' : l.points ? 'attend' : 'perd' : 'attend'); }
    sc = D.Scene({ moi: moi.id, quand: quand, toucher: toucher, dort: function () { return S.phase === 'eruption' && Social.actif(S); }, ile: function () { return S.phase === 'choix' && res ? { T: T, h: res.T.h, v: res.T.vigne, n: res.T.noir, touche: res.touche } : null; } }); zone.appendChild(sc.el);
    el.addEventListener('touchmove', function (e) { if (e.cancelable && !(e.target.closest && e.target.closest('.vo-voile, .voile'))) e.preventDefault(); }, { passive: false });
    return { el: el, scene: function () { return sc; }, toucher: toucher, coups: function () { return coups; },
      fin: function () { sc.fin(); clearTimeout(annoncer); dits.forEach(clearTimeout); outils.fermer(); if (plein) plein.remove(); document.body.removeAttribute('data-etat'); },
      maj: function (s, l) {
        S = s; if (l) live = l; sc.charger(s); var t = s.monde ? s.monde.graine + '.' + s.monde.tour + '.' + s.phase : s.phase;
        if (t !== tourVu) { tourVu = t; insiste = false; if (s.phase === 'choix') { T = ileDe(s.monde); base = null; coups = (s.moi && s.moi.coups || []).map(function (k) { return k.slice(); }); outil = plante() ? 1 : 0; carte = 0; sc.recentrer(); if (s.monde.tour === s.monde.tours - 1) proclamer('Dernière éruption !', 'or', 2200); else if (s.monde.lieu === 2 && s.monde.tour % 2) proclamer('Une bouche s’ouvre à mi-pente', 'rouge', 2200); } else { outils.fermer && document.querySelector('.vo-cartes') && outils.fermer(); remplir(bandeau); sc.largeur(s.phase === 'eruption'); } }
        var j = joueurDe(s, moi.id), q = s.phase + s.cle + (s.phase === 'annonce' || s.phase === 'bilan' ? j && j.pret : '') + (s.phase === 'fin' ? JSON.stringify(s.classement) : s.phase === 'bilan' ? JSON.stringify([s.offre, s.joueurs.map(function (x) { return x.pos; })]) : '');
        if (q !== cle) { var haut = cle && cle.indexOf(s.phase + s.cle) === 0 ? voile.scrollTop : 0; cle = q; var c = couvrir(); voile.style.display = c ? '' : 'none'; remplir(voile, c); voile.scrollTop = haut; }
        var r = s.phase + s.cle + !!s.pause + Social.actif(s); if (r !== rat) { rat = r; raconter(); } if (s.pause) { dits.forEach(clearTimeout); dits = []; } peindre(); trinquer(); etat();
      } };
  }

  // ---------- télé ----------
  function tele(s0) {
    var S = s0, cle = null, crie = null, qui = '', E = {}, vuP = '', gros = h('div.vo-gros', { 'aria-live': 'polite' }), voile = h('div.vo-voile-tv'), rangs = h('ol.vo-rangs'), quoi = h('b.vo-quoi'), info = h('span.vo-info'), dit = h('span.vo-dit'), bas = h('div.vo-bandeau-tv', {}, h('div', {}, quoi, info), dit), zone = h('div.vo-scene-tv'), sc = D.Scene({ tele: true, quand: quand }); zone.appendChild(sc.el);
    function hurler(t, ton, ms) { clearTimeout(crie); remplir(gros, h('b' + (ton ? '.' + ton : ''), {}, t)); crie = setTimeout(function () { remplir(gros); }, ms || 1700); }
    function quand(v) {
      bruiter(v, true); var M = S.monde; if (!M) return; if (v.q === 'carte') hurler(CARTES[v.c][0] + ' ' + nomDe(S, M.terres[v.p]) + ' joue ' + CARTES[v.c][1].toLowerCase(), 'or', 2000); if (v.q === 'brule') { var l = v.par.filter(function (p) { return p !== v.a; }); if (l.length) hurler('🔥 ' + nomDe(S, l[0]) + ' envoie la lave chez ' + nomDe(S, v.a), 'rouge', 1900); }
      if (v.q === 'recolte') { remplir(gros); bas.classList.remove('vo-efface'); gros.classList.remove('vo-bas-tv'); quoi.textContent = '🍾 La récolte'; dit.textContent = M.film ? conter(M.film) : ''; } if (v.q === 'cave') classerRangs(M.cave); if (v.q === 'gronde') { bas.classList.add('vo-efface'); gros.classList.add('vo-bas-tv'); }
    }
    function conter(f) { var par = {}, k; f.brules.forEach(function (b) { b.par.forEach(function (p) { if (p !== b.a) { k = p + '>' + b.a; par[k] = (par[k] || 0) + 1; } }); }); var l = Object.keys(par).sort(function (a, b) { return par[b] - par[a]; })[0]; if (l) { k = l.split('>'); return nomDe(S, +k[0]) + ' a brûlé ' + s1(par[l], 'pied') + ' chez ' + nomDe(S, +k[1]); } return f.brules.length ? 'Le volcan s’est servi tout seul' : 'Pas un pied de brûlé !'; }
    function classerRangs(cave) {
      var M = S.monde, g = M.terres, k = g.join(); if (k !== qui) { qui = k; E = {}; rangs.setAttribute('data-n', g.length); remplir(rangs, g.map(function (id) { var j = joueurDe(S, id) || { id: id, nom: 'Parti', emoji: '🐐', couleur: '#8fa39b' }, b = h('b', {}, '0'), o = h('i'), li = h('li', { style: '--c:' + j.couleur }, jetonJoueur(j), h('div', {}, h('small', {}, j.nom)), b, o); E[id] = { li: li, b: b, o: o }; return li; })); }
      var ordre = g.map(function (id, i) { return i; }).sort(function (a, b) { return cave[b] - cave[a] || a - b; }), max = cave[ordre[0]]; ordre.forEach(function (i, p) { var e = E[g[i]]; e.li.style.transform = 'translateX(' + p * 100 + '%)'; if (e.v !== cave[i]) { e.v = cave[i]; e.b.textContent = cave[i]; e.b.classList.remove('plus'); void e.b.offsetWidth; e.b.classList.add('plus'); } e.li.classList.toggle('tete', cave[i] === max && max > 0); });
    }
    function peindre() {
      var M = S.monde, v = S.phase === 'choix' || S.phase === 'eruption'; rangs.style.display = bas.style.display = v ? '' : 'none'; if (!M || !v) return;
      if (S.phase === 'choix' || qui !== M.terres.join()) classerRangs(S.phase === 'eruption' && M.film ? M.cave.map(function (x, i) { return x - M.film.gains[M.terres[i]]; }) : M.cave); M.terres.forEach(function (id) { var j = joueurDe(S, id), t = S.phase === 'choix' && j && j.pret ? '✅' : ''; if (E[id].o.textContent !== t) E[id].o.textContent = t; });
      if (S.phase === 'choix') { var me = meteo(M); quoi.textContent = 'Éruption ' + (M.tour + 1) + ' sur ' + M.tours; info.textContent = '🌋 ' + (me[0] > 1 ? me[0] + ' coulées' : '1 coulée') + ' par bouche · ' + vent(me[1]); info.style.display = ''; dit.textContent = M.tour ? M.chronique : 'Creusez en secret sur vos téléphones'; var k = M.graine + '.' + M.tour; if (sc.pret() && (vuP !== k)) { vuP = k; sc.prevoir(essayer(ileDe(M), -1, [], M.tour)); } }
      else if (sc.temps() < 2.6) { quoi.textContent = '⛏️ On dévoile tout'; info.style.display = 'none'; dit.textContent = ''; }
    }
    function carte() {
      if (S.phase === 'annonce') { var M = S.monde, premier = S.manche === 1; return h('div.vo-titre' + (premier ? '.premier' : ''), {}, h('p', {}, premier ? M.nom : titre(S), double(M.fois)), h('h1', {}, premier ? 'Pas chez moi !' : M.nom), h('p.vo-regle', {}, premier ? BUT : M.regle), premier ? regles() : lecons(M.lieu)); }
      var serre = S.joueurs.length > 5 ? '.serre' : ''; if (S.phase === 'bilan') return h('div.vo-panneau' + serre, {}, h('h1', {}, S.resultat.titre), h('p', {}, S.resultat.sousTitre), verres(S), resultats(S)); if (S.phase === 'fin') return h('div.vo-panneau' + serre, {}, podium(S)); return null;
    }
    var garde = setInterval(function () { if (S.phase === 'choix' && vuP !== (S.monde || {}).graine + '.' + (S.monde || {}).tour) peindre(); }, 400);
    return { el: h('div.tv.vo-tv', {}, zone, h('header', {}, h('b.logo', {}, 'LAIP'), sablier()), rangs, gros, bas, voile), scene: sc, fin: function () { sc.fin(); clearTimeout(crie); clearInterval(garde); },
      maj: function (s) { S = s; sc.charger(s); var q = s.phase + s.cle + JSON.stringify([s.classement, s.verres]); if (q !== cle) { cle = q; bas.classList.remove('vo-efface'); gros.classList.remove('vo-bas-tv'); if (s.phase !== 'choix') vuP = ''; remplir(voile, carte()); if (s.phase !== 'eruption') remplir(gros); if (s.phase === 'choix' && s.monde.tour === s.monde.tours - 1) hurler('Dernière éruption !', 'or', 2600); else if (s.phase === 'choix' && s.monde.lieu === 2 && s.monde.tour % 2) hurler('🌋 Une bouche s’ouvre à mi-pente', 'rouge', 2600); } peindre(); } };
  }

  // ---------- salle d'attente ----------
  function attente(s, moi, rang, regler) {
    var hote = s.hote === moi.id, r = s.volcan, j = joueurDe(s, moi.id);
    return h('div', {}, h('p', {}, s.joueurs.length < 2 ? 'Il faut être deux. Ajoute un joueur IA si tu es seul.' : 'Plante tes vignes, creuse en secret, et envoie la lave chez les autres. La cave la plus pleine gagne.'), j && j.record ? h('p.note', {}, 'Ton record sur un volcan : ' + j.record + ' bouteilles.') : null,
      hote ? [h('label', {}, 'Combien de volcans ?'), rang([{ v: 1, t: 'Un, au hasard' }, { v: 3, t: 'Les trois' }], r.tours, regler('tours')), h('label', {}, 'Niveau des joueurs IA'), rang([{ v: 'doux', t: 'Doux' }, { v: 'normal', t: 'Normal' }, { v: 'feroce', t: 'Féroce' }], r.niveau, regler('niveau'))] : null);
  }
  return { icone: '🌋', affiche: D.affiche, depart: 'Réveiller le volcan', duree: 'Temps pour creuser', trinque: 'Le dernier de chaque volcan trinque. À trois et plus, le vainqueur offre parfois une pénalité.', signature: function (s) { return [s.volcan, s.joueurs.map(function (j) { return j.record; })]; }, etiquette: function (j, s) { return (j.bot ? 'vigneron IA' : j.record ? 'record : ' + j.record + ' bouteilles' : 'première vendange') + (j.id === s.hote ? ', hôte' : ''); }, attente: attente, telephone: telephone, tele: tele };
})();
