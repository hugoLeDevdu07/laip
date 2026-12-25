// Bowling Comète, côté écrans : le téléphone est la main qui lance, la télé montre la piste. La 3D est dans comete-dessin.js, le geste dans comete-geste.js.
var Modules = window.Modules || {};
Modules.comete = (function () {
  var D = CometeDessin, G = CometeGeste;
  function geste(v) { return agir({ type: 'jeu', v: v }); }
  function borne(x, a, b) { return x < a ? a : x > b ? b : x; }
  function s1(n, mot) { return n + ' ' + mot + (n > 1 ? 's' : ''); }
  function joueurDe(s, id) { return s.joueurs.filter(function (j) { return String(j.id) === String(id); })[0]; }
  function ieme(p) { return p === 1 ? '1er' : p + 'e'; }
  function enPartie(s) { return s.phase === 'jeu' || s.phase === 'arret'; }
  // Le classement du moment : le score affiché, comme à la fin.
  function rangs(X) { return X.ordre.slice().sort(function (a, b) { return X.feuilles[b].s - X.feuilles[a].s; }); }
  function placeDe(X, id) { return 1 + X.ordre.filter(function (x) { return X.feuilles[x].s > X.feuilles[id].s; }).length; }
  function veilleur(lire) { // plus rien depuis 3 secondes alors que la connexion semble ouverte : on la relance
    var vu = Date.now(), m = setInterval(function () { var s = lire(); if (s.phase !== 'jeu' || s.pause || document.hidden) { vu = Date.now(); return; } if (Date.now() - vu > 3000) { vu = Date.now() + 2000; if (window.LAIP_reconnecter) window.LAIP_reconnecter(); } }, 500);
    return { vu: function () { vu = Math.max(vu, Date.now()); }, fin: function () { clearInterval(m); } };
  }

  // ---------- les pictogrammes ----------
  var TEL = '<rect x="38" y="30" width="24" height="42" rx="5"/><path d="M46 67h8"/>', PICTO = {
    placer: '<path d="M20 78h60M50 78V44"/><circle class="or" cx="50" cy="30" r="13"/><path class="or" d="M26 30H8l8-8M8 30l8 8M74 30h18l-8-8M92 30l-8 8"/>',
    lancer: '<g class="cm-an-bras">' + TEL + '</g><path class="or" d="M14 58Q22 92 58 90M58 90l-12-9M58 90l-11 8"/>',
    lacher: '<path d="M34 86V60q-10-10-4-15t13 5V26a6 6 0 0 1 12 0v22l16 4q8 3 6 12l-4 22"/><path class="or" d="M36 14a16 16 0 0 1 26 0M28 6a28 28 0 0 1 42 0"/>',
    poignet: '<g class="cm-an-poignet">' + TEL + '</g><path class="or" d="M22 24q28-24 56 0M78 24V10M78 24H64"/>',
  };
  function picto(t) { var e = h('span.cm-picto', { 'aria-hidden': 'true' }); e.innerHTML = '<svg viewBox="0 0 100 100">' + PICTO[t] + '</svg>'; return e; }

  // ---------- la feuille de score ----------
  function signes(c, i, X) {
    var der = i === X.n - 1; if (X.avalanche) return c.map(String);
    return c.map(function (x, k) { var a = c[k - 1], neuf = k === 0 || der && (a === 10 && !(k === 2 && c[0] !== 10 && c[0] + c[1] !== 10) || k === 2 && c[0] + c[1] === 10); if (x === 10 && neuf) return 'X'; if (!neuf && a + x === 10) return '/'; return x ? String(x) : '–'; });
  }
  function feuille(X, id, joue) {
    var F = X.feuilles[id], l = [], i; for (i = 0; i < X.n; i++) { var c = F.f[i] || [], s = signes(c, i, X), nb = X.avalanche ? 1 : i === X.n - 1 ? 3 : 2, k, r = []; if (!X.avalanche && i < X.n - 1 && s[0] === 'X') s = ['', 'X']; for (k = 0; k < nb; k++) r.push(h('i' + (s[k] === 'X' ? '.x' : s[k] === '/' ? '.sp' : ''), {}, s[k] || '')); l.push(h('li' + (joue && i === F.f.length - 1 ? '.ici' : '') + (nb === 3 ? '.trois' : ''), {}, h('div', {}, r), h('b', {}, F.c[i] === null || F.c[i] === undefined ? '' : F.c[i]))); }
    return h('ol.cm-feuille' + (X.n > 5 ? '.dix' : ''), { 'aria-label': 'Feuille de score' }, l);
  }
  // Les quilles encore debout, vues de haut.
  function Plan() {
    var e = h('div.cm-plan', { 'aria-hidden': 'true' }), cle = '';
    return { el: e, maj: function (E) {
      var n = E.rangs, l = [], r, i, k = 0, t = '', p = 100 / n, F = E.film; for (r = 0; r < n; r++) for (i = 0; i <= r; i++, k++) { var la = !!E.quilles[k]; if (la && F && E.tombees[k] && E.tf > F.q[k].d * F.dt + 0.22) la = false; l.push(la); t += la ? 1 : 0; } if (cle === n + t) return; cle = n + t; k = 0;
      var s = ''; for (r = 0; r < n; r++) for (i = 0; i <= r; i++, k++) s += '<circle cx="' + (50 + (i - r / 2) * p).toFixed(1) + '" cy="' + (100 - (r + 0.5) * p * 0.88).toFixed(1) + '" r="' + (p * 0.36).toFixed(1) + '" class="' + (l[k] ? 'la' : '') + '"/>'; e.innerHTML = '<svg viewBox="0 0 100 100">' + s + '</svg>';
    } };
  }

  // ---------- les bruits : la boule qui gronde sur la laque, le bois des quilles, les étoiles ----------
  function bois(f) { if (!Son.actif || !Son.reveiller()) return; var t = Son.ctx.currentTime, b = 820 + Math.random() * 700; Son.note(b, t, 0.07, 0.05 + 0.16 * f, 'triangle'); Son.note(b * 2.72, t, 0.035, 0.03 + 0.08 * f, 'sine'); if (f > 0.35) Son.note(b * 0.41, t, 0.1, 0.09 * f, 'sine'); }
  function sonner(E) { // les chocs du film, à l'heure du film
    var F = E.film; if (!F || !Son.actif) return; var t = E.tf * 1000, n = 0; if (!E.sons && t > 0 && !E.gronde) { E.gronde = 1; Son.souffle(Math.max(0.6, (F.impact || F.duree - 400) / 1000 * 1.25), 210, 0.75); }
    while (E.sons < F.sons.length && F.sons[E.sons][0] <= t) { var s = F.sons[E.sons++], f = s[2] / 100; if (t - s[0] > 300 || n++ > 4) continue; if (s[1] === 'quille') bois(f); else if (s[1] === 'boule') { Son.souffle(0.22, 2600, 0.35 + f * 0.5); bois(1); bois(0.8); Son.note(92, Son.ctx.currentTime, 0.22, 0.3 * f, 'sine'); } else if (s[1] === 'piste') { if (f > 0.12) Son.note(74, Son.ctx.currentTime, 0.16, 0.35 * Math.min(1, f * 2), 'sine'); } else if (s[1] === 'rigole') { Son.souffle(0.9, 320, 0.5); Son.jouer([[196, 0, 0.12], [147, 0.12, 0.2]]); } else if (f > 0.15) bois(f * 0.5); }
  }
  function fanfare(r) { if (!Son.actif) return; if (r.strike) Son.jouer([[523, 0, 0.12], [659, 0.07, 0.12], [784, 0.14, 0.12], [1047, 0.21, 0.5], [1568, 0.3, 0.7]]); else if (r.spare) Son.jouer([[587, 0, 0.12], [880, 0.09, 0.4]]); else if (!r.n) Son.jouer([[262, 0, 0.14], [220, 0.14, 0.3]], 'triangle'); else if (r.split) Son.jouer([[440, 0, 0.1], [415, 0.1, 0.25]], 'triangle'); }
  var SUITE = { 2: 'Doublé !', 3: 'Triplé !' };
  function mots(r, X) { // [en grand, dessous, ton]
    if (r.strike) return [r.serie > 1 && !X.avalanche ? SUITE[r.serie] || r.serie + ' d’affilée !' : 'Strike !', X.avalanche ? r.n + ' quilles, comptées double' : r.serie > 1 ? 'Strike sur strike' : 'Les deux prochaines boules comptent aussi ici', 'or']; if (r.spare) return ['Spare !', 'La prochaine boule compte aussi ici', 'or'];
    if (r.passe) return ['Trop tard', 'Le temps est écoulé', 'rouge']; if (!r.n) return [r.rigole ? 'Rigole' : 'À côté', r.vide ? 'Un carreau vide : pénalité' : r.fin ? 'Zéro quille' : 'Encore une boule', 'rouge']; if (r.split) return [s1(r.n, 'quille'), 'Aïe, un split', '']; if (r.n === 9 && !r.fin && !X.avalanche) return ['9 quilles', 'Plus qu’une', '']; return [s1(r.n, 'quille'), '', ''];
  }

  // ---------- suivre les pistes : la même mémoire pour la télé et le téléphone ----------
  function Pistes(quand) {
    var o = { l: [], cle: '' };
    function caler(E, p, force) {
      if (E.id !== p[0]) E.id = p[0]; if (E.etape !== p[1] || force) { E.etape = p[1]; E.t = p[2] / 1000; if (p[1] === 'entree') { E.a = E.va = p[4] / 1e5; E.x = E.vx = p[3] / 1000; } } else if (Math.abs(E.t - p[2] / 1000) > 0.4) E.t = p[2] / 1000;
      if (E.etape === 'roule' && E.film && Math.abs(E.tf - p[2] / 1000) > 0.35) E.tf = p[2] / 1000; if (E.id !== o.moi || E.etape === 'roule' || E.etape === 'bilan') { E.vx = p[3] / 1000; E.va = p[4] / 1e5; E.vb = p[5] / 100; } E.boule = p[6]; E.reste = p[7];
    }
    // Vrai si les pistes ont changé : la scène doit reprendre la liste.
    o.charger = function (X, cle) {
      var T = X.trame, neuf = cle !== o.cle || o.l.length !== T.p.length; if (neuf) { o.cle = cle; o.l = T.p.map(function () { return D.Etat(); }); }
      T.p.forEach(function (p, i) { var E = o.l[i], q = X.quilles[i], change = neuf || E.id !== p[0] || E.boule !== p[6] && p[1] !== 'bilan'; if (change || !E.film && p[1] !== 'roule') E.poser(q[0], q[1]); caler(E, p, change); if (change && p[1] === 'roule' && X.film && i === 0) { E.jouer(X.film); E.tf = p[2] / 1000; E.sons = 1e6; } }); return neuf;
    };
    o.trame = function (T, X) {
      (T.ev || []).forEach(function (e) {
        var E = o.l[e[1]]; if (e[0] === 'pari') return quand(e); if (!E) return; if (e[0] === 'etape' && e[2] === 'entree') { E.id = e[3]; E.poser(e[4], e[5]); E.gronde = 0; E.res = null; } if (e[0] === 'film') { if (!E.film || E.film.n !== e[2].n) E.gronde = 0; E.jouer(e[2]); } /* d'abord le trajet de la boule, puis le même film avec la chute des quilles */ if (e[0] === 'resultat') { E.res = e[2]; E.strike = e[2].strike; if (e[3]) X.feuilles[e[2].id] = e[3]; if (e[2].passe) E.film = null; }
        quand(e, E);
      }); T.p.forEach(function (p, i) { if (o.l[i]) caler(o.l[i], p); });
    }; return o;
  }

  // ---------- morceaux communs ----------
  function verres(s) { return s.verres.length ? h('div.verres', {}, s.verres.map(function (v) { var j = joueurDe(s, v.id); return j ? h('div.verre' + (v.boit ? '' : '.gage'), {}, h('span.icone', {}, v.boit ? '🍺' : '🎭'), jetonJoueur(j), h('div', {}, h('b', {}, v.boit ? j.nom + ' boit ' + v.texte : j.nom), h('span', {}, v.boit ? v.motif : v.texte))) : null; })) : null; }
  function resultats(s) { var L = s.resultat.lignes; return h('ul.resultats', {}, s.joueurs.filter(function (j) { return L[j.id]; }).sort(function (a, b) { return L[a.id].place - L[b.id].place; }).map(function (j) { var l = L[j.id]; return h('li' + (l.ok ? '.gagne' : '') + (s.moi && s.moi.id === j.id ? '.toi' : ''), {}, h('span.badge', {}, l.neutre ? '·' : l.place), jetonJoueur(j), h('b', {}, j.nom, l.record ? h('em.cm-record', {}, 'record') : null), h('span.detail', {}, l.texte + (l.voyant ? ', ' + s1(l.voyant, 'point') + ' de voyance' : '')), h('span.gain.plus', {}, l.neutre ? '' : l.score)); })); }
  function podium(s) { return h('div.podium', {}, h('h1', {}, s.parole), h('ol', {}, s.classement.map(function (c) { return h('li.place' + c.place, {}, h('b.rang-n', {}, c.place), h('span.gros', {}, c.emoji), h('div', {}, h('b', {}, c.nom), h('small', {}, c.lecon)), h('span.gain', {}, c.pos)); }))); }
  function etapes(bras) { return h('ul.cm-etapes', {}, [['placer', 'Place-toi et vise', 'Deux glissières, sous ton pouce.'], ['lancer', bras ? 'Balance le bras' : 'Pousse la boule', bras ? 'Garde le pouce posé, recule le bras, puis vers l’avant.' : 'Pose le doigt, puis pousse vers le haut.'], ['lacher', 'Lève le pouce', bras ? 'Juste quand ta main passe devant toi.' : 'Lâche dans l’élan.'], ['poignet', 'Donne de l’effet', bras ? 'Tourne le poignet en lâchant : la boule courbe.' : 'Fais un geste courbe : la boule courbe aussi.']].map(function (e) { return h('li', {}, picto(e[0]), h('div', {}, h('b', {}, e[1]), h('small', {}, e[2]))); })); }

  // ---------- la main : le même capteur pour l'essai et pour le vrai lancer ----------
  // f(lancer) reçoit { f, e, d, h } ; rate('mou' | 'derriere') ; bras(angle de -1 à 1) pendant que la boule est tenue.
  function Main(f, rate, bras, peut) {
    var suivi = G.Suivi(), dernier = 0, tenu = false, P = [], au = 0, y0 = 0, large = 390, o = { bras: true, recu: function () { return performance.now() - dernier < 700; } }, attend = null;
    function heure(e) { var t = performance.now(); return e && e.timeStamp && Math.abs(e.timeStamp - t) < 600 ? e.timeStamp : t; }
    function bouge(e) { var r = e.rotationRate; if (!r || r.alpha === null || r.alpha === undefined) return; dernier = performance.now(); var t = heure(e); suivi.mesure(t, [r.alpha, r.beta, r.gamma]); if (tenu && o.bras) { bras(suivi.angle()); if (suivi.oubliee(t)) lever(t); } }
    window.addEventListener('devicemotion', bouge);
    function rendre(r) { r.ok ? f(r) : rate(r.quoi); }
    function lever(t) { if (!tenu) return; tenu = false; pad.classList.remove('tenue'); clearTimeout(attend); attend = setTimeout(function () { balle.style.transform = ''; bras(0); rendre(suivi.lacher(t)); }, 75); }
    var balle = h('div.cm-balle', { 'aria-hidden': 'true' }, h('i'), h('i'), h('i')), mot = h('b'), petit = h('small'), pad = h('div.cm-pad', { role: 'button', tabindex: '0', 'aria-label': 'La boule : garde le pouce posé, balance, lâche' }, h('div.cm-trace', { 'aria-hidden': 'true' }), balle, mot, petit), id = null;
    pad.addEventListener('pointerdown', function (e) { if (id !== null) return; e.preventDefault(); e.stopPropagation(); if (peut && !peut()) return; id = e.pointerId; try { pad.setPointerCapture(id); } catch (x) { /* vieux navigateur */ } tenu = true; clearTimeout(attend); pad.classList.add('tenue'); Effets.vibrer('touche'); au = heure(e); y0 = e.clientY; large = pad.clientWidth; P = [[au, e.clientX, e.clientY]]; suivi.prendre(au); o.dire(); });
    pad.addEventListener('pointermove', function (e) { if (e.pointerId !== id || o.bras) return; var t = heure(e); P.push([t, e.clientX, e.clientY]); if (P.length > 160) P.shift(); balle.style.transform = 'translate(' + (e.clientX - P[0][1]) * 0.9 + 'px,' + (e.clientY - y0) * 0.9 + 'px)'; bras(borne((y0 - e.clientY) / 160, -1, 1)); });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (q) { pad.addEventListener(q, function (e) { if (e.pointerId !== id) return; id = null; if (!tenu) { o.dire(); return; } var t = heure(e); if (o.bras) lever(t); else { tenu = false; pad.classList.remove('tenue'); balle.style.transform = ''; bras(0); if (q === 'pointerup') P.push([t, e.clientX, e.clientY]); rendre(G.doigt(P, large)); } o.dire(); }); });
    pad.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    // Au clavier : garder la barre d'espace, plus longtemps pour plus de force.
    var touche = 0; pad.addEventListener('keydown', function (e) { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat && (!peut || peut())) { e.preventDefault(); e.stopPropagation(); touche = performance.now(); } }); pad.addEventListener('keyup', function (e) { if (touche && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); var u = borne((performance.now() - touche) / 1200, 0, 1); touche = 0; f({ ok: true, f: u, e: 0, d: 0, h: 0 }); } });
    o.el = pad; o.dire = function () { var a = tenu ? o.bras ? 'Balance… et lâche !' : 'Pousse vers le haut' : o.bras ? 'Garde le pouce posé' : 'Pose le doigt et pousse', b = tenu ? '' : o.bras ? 'balance le bras, puis lève le pouce' : 'vers le haut, et lâche dans l’élan'; if (mot.textContent !== a) mot.textContent = a; if (petit.textContent !== b) petit.textContent = b; };
    o.tenu = function () { return tenu; }; o.fin = function () { window.removeEventListener('devicemotion', bouge); clearTimeout(attend); }; o.dire(); return o;
  }
  function sens(x) { return Math.abs(x) < 0.12 ? '' : x > 0 ? 'à droite' : 'à gauche'; }

  // ---------- téléphone ----------
  function telephone(s0, live, outils) {
    var moi = outils.moi, S = s0, X = null, sc = null, cle = null, vues = {}, plein = null, annoncer = null, n = Date.now() % 1e9, vivant = true, x = 0, a = 0, envoi = 0, attente = null, vueJeu = '', monPari = null, paris = {}, choix = null, essai = null, dernierLancer = 0;
    try { choix = localStorage.getItem('laip-comete-main'); } catch (e) { /* navigation privée */ }
    var P = Pistes(quand); P.moi = moi.id; var bandeau = h('div.cm-bandeau', { role: 'status' }), zone = h('div.cm-zone'), rang = h('b.cm-rang'), detail = h('small'), pupitre = h('div.cm-pupitre'), voile = h('div.cm-voile'), plan = Plan(), reste = h('b.cm-reste'), lignes = h('div.cm-lignes');
    var terrain = h('div.cm-terrain', {}, zone), el = h('main.cm-tel', {}, h('div.cm-tete', {}, h('div.cm-moi', {}, rang, detail), reste, Pause.bouton(), h('button.croix', { type: 'button', 'aria-label': 'Menu de la partie', onclick: menu }, '≡')), sablier(), terrain, pupitre, bandeau, voile); void lignes;
    function mienne() { return P.l.filter(function (E) { return E.id === moi.id; })[0]; }
    function amoi() { var E = mienne(); return S.phase === 'jeu' && !!E && (E.etape === 'viser' || E.etape === 'entree'); }
    function peut() { return amoi() && !S.pause && performance.now() - dernierLancer > 600; }
    // Le bras devant une télé, si le téléphone sait bouger ; sinon le doigt. Le joueur peut toujours changer.
    function auBras() { return Capteurs.possible() && Capteurs.actif && (choix ? choix === 'bras' : !sc); }

    // ----- la manette : deux glissières, la boule -----
    var main = Main(function (l) {
      if (!peut()) return; dernierLancer = performance.now(); clearTimeout(attente); attente = null; geste({ n: ++n, x: x, a: a, l: { f: Math.round(l.f * 100) / 100, e: Math.round(l.e * 100) / 100, d: Math.round(l.d * 100) / 100, h: Math.round(l.h * 100) / 100 } }); Effets.vibrer('choc'); if (Son.actif) Son.souffle(0.25, 900, 0.35);
      raconter(l); el.classList.remove('part'); void el.offsetWidth; el.classList.add('part');
    }, function (q) { if (!peut()) return; Effets.vibrer('rate'); proclamer(q === 'derriere' ? 'Oups, derrière toi ! Recommence.' : 'Plus d’élan, et lâche dans le mouvement', 'rouge', 1800); envoyer({ b: 0 }); }, function (b) { var E = mienne(); if (E) E.vb = b; var t = performance.now(); if (t - envoi > 66 || b === 0) envoyer({ b: Math.round(b * 100) / 100 }); }, peut);
    function raconter(l) { var t = [l.f > 0.8 ? 'Fort' : l.f > 0.35 ? 'Moyen' : 'Doux']; if (l.h > 0.25) t.push('lâchée trop tard'); if (sens(l.e)) t.push('effet ' + sens(l.e)); if (Math.abs(l.d) > 0.25) t.push('bras parti ' + sens(l.d)); proclamer(t.join(', '), l.h > 0.25 ? 'rouge' : 'or', 1700); }
    function envoyer(v) { envoi = performance.now(); v.n = ++n; if (S.phase === 'jeu' && !S.pause) geste(v); }
    function regler2() { var E = mienne(); if (E) { E.vx = x * (D.demi(E.rangs) - 0.1); E.va = a * 0.052; } if (attente) return; attente = setTimeout(function () { attente = null; if (amoi()) envoyer({ x: Math.round(x * 1000) / 1000, a: Math.round(a * 1000) / 1000 }); }, Math.max(0, 50 - (performance.now() - envoi))); }
    function glissiere(nom, lire, ecrire, aide) {
      var pt = h('i.cm-point'), rail = h('div.cm-rail', { role: 'slider', tabindex: '0', 'aria-label': nom, 'aria-valuemin': '-100', 'aria-valuemax': '100' }, h('i.cm-milieu'), pt), id = null, x0 = 0, v0 = 0, vieux = null; function poser() { var v = lire(); if (v === vieux) return; vieux = v; pt.style.left = 50 + v * 50 + '%'; rail.setAttribute('aria-valuenow', Math.round(v * 100)); } function aller(v) { v = borne(v, -1, 1); if (Math.abs(v) < 0.02 && Math.abs(lire()) >= 0.02) Effets.vibrer(8); ecrire(v); poser(); regler2(); }
      rail.addEventListener('pointerdown', function (e) { if (id !== null) return; e.preventDefault(); e.stopPropagation(); id = e.pointerId; x0 = e.clientX; v0 = lire(); try { rail.setPointerCapture(id); } catch (y) { /* vieux navigateur */ } }); rail.addEventListener('pointermove', function (e) { if (e.pointerId === id) aller(v0 + (e.clientX - x0) / (rail.clientWidth * 0.62)); }); ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (q) { rail.addEventListener(q, function (e) { if (e.pointerId === id) id = null; }); });
      function fleche(d, t) { var m = null, b = h('button.cm-cran', { type: 'button', 'aria-label': aide[d < 0 ? 0 : 1] }, t); function pas() { aller(lire() + d * 0.05); } b.addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); pas(); clearInterval(m); m = setInterval(pas, 110); }); ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (q) { b.addEventListener(q, function () { clearInterval(m); m = null; }); }); b.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pas(); } }); return b; }
      rail.addEventListener('keydown', function (e) { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); aller(lire() + (e.key === 'ArrowLeft' ? -0.05 : 0.05)); } }); poser(); return { el: h('div.cm-reglage', {}, h('span', {}, nom), fleche(-1, '◀'), rail, fleche(1, '▶')), poser: poser };
    }
    var gx = glissiere('Place', function () { return x; }, function (v) { x = v; }, ['Un pas à gauche', 'Un pas à droite']), ga = glissiere('Visée', function () { return a; }, function (v) { a = v; }, ['Viser à gauche', 'Viser à droite']), bascule = h('button.cm-bascule', { type: 'button', onclick: basculer }), hautJeu = h('div.cm-haut-jeu'), manette = h('div.cm-manette', {}, hautJeu, h('div.cm-reglages', {}, gx.el, ga.el), main.el, bascule);
    function basculer() { var bras = !auBras(); if (bras && !Capteurs.actif) { if (!Capteurs.possible()) { proclamer('Ce téléphone ne donne pas ses mouvements ici', 'rouge', 1800); return; } Capteurs.demander().then(function () { garder('bras'); setTimeout(accorder, 250); }, function () { proclamer('Mouvement refusé : lance au doigt', 'rouge', 1800); }); return; } garder(bras ? 'bras' : 'doigt'); accorder(); }
    function garder(v) { choix = v; try { localStorage.setItem('laip-comete-main', v); } catch (e) { /* navigation privée */ } }
    function accorder() { var b = auBras(); if (main.bras !== b && !main.tenu()) { main.bras = b; main.dire(); } if (essai && essai.bras !== b && !essai.tenu()) { essai.bras = b; essai.dire(); } var t = b ? 'Lancer au doigt' : Capteurs.possible() ? 'Lancer avec le bras' : ''; if (bascule.textContent !== t) bascule.textContent = t; bascule.style.display = t ? '' : 'none'; el.setAttribute('data-main', b ? 'bras' : 'doigt'); }
    Capteurs.suivi = accorder;

    // ----- pendant que les autres jouent -----
    var VOTES = [['strike', 'Strike', '+4'], ['spare', 'Spare', '+3'], ['ouvert', 'Ni l’un ni l’autre', '+2']];
    function gradin() {
      var E = P.l[0], j = E && joueurDe(S, E.id), dedans = X && X.ordre.indexOf(moi.id) >= 0, tour = X.ensemble ? null : j, peutParier = !X.ensemble && !X.avalanche && S.moi && E && !E.boule && (E.etape === 'entree' || E.etape === 'viser') && E.id !== moi.id, l = rangs(X);
      return h('div.cm-gradin', {}, X.ensemble ? h('p.cm-tour', {}, dedans ? 'Ta partie est finie. On attend les autres.' : 'Tu joues à la prochaine partie.') : tour ? h('p.cm-tour', {}, jetonJoueur(tour), h('span', {}, h('b', {}, tour.nom), E.etape === 'roule' || E.etape === 'bilan' ? ' lance…' : ' se prépare')) : null,
        X.ensemble || X.avalanche || !S.moi || !j || E.id === moi.id ? null : h('div.cm-pari', {}, h('b', {}, monPari ? 'Tu as parié : ' + VOTES.filter(function (v) { return v[0] === monPari; })[0][1] : peutParier ? 'Ton pronostic pour ce carreau ?' : 'Pronostics fermés'), peutParier && !monPari ? h('div.cm-votes', {}, VOTES.map(function (v) { return h('button', { type: 'button', onclick: function () { monPari = v[0]; geste({ q: v[0] }); Effets.vibrer('touche'); vueJeu = ''; peindre(); } }, h('b', {}, v[1]), h('small', {}, v[2])); })) : null),
        dedans ? h('div.cm-ma-feuille', {}, h('small', {}, 'Ta feuille'), feuille(X, moi.id, false)) : null, h('ol.cm-rangs', {}, l.map(function (id) { var q = joueurDe(S, id); return q ? h('li' + (id === moi.id ? '.moi' : ''), {}, h('span', {}, placeDe(X, id)), jetonJoueur(q), h('b', {}, q.nom), h('i', {}, paris[id] ? '🔮' : ''), h('em', {}, X.feuilles[id].s)) : null; })));
    }
    function peindre() {
      if (!X || !enPartie(S)) { if (vueJeu) { vueJeu = ''; remplir(pupitre); } rang.textContent = X ? '' : ''; detail.textContent = ''; reste.textContent = ''; return; }
      var E = mienne(), F = X.feuilles[moi.id], jeu = !!E && E.etape !== 'fini', k = jeu ? 'main' + E.boule + '.' + JSON.stringify(F) + E.rangs : 'gradin' + JSON.stringify([P.l[0] && [P.l[0].id, P.l[0].boule, P.l[0].etape], monPari, Object.keys(paris), X.feuilles]);
      if (k !== vueJeu) { var avant = vueJeu.slice(0, 4); vueJeu = k; if (jeu) { remplir(hautJeu, plan.el, h('div.cm-ma-feuille', {}, h('small', {}, X.avalanche ? 'Lancer ' + F.f.length + ' sur ' + X.n + ' : ' + E.rangs * (E.rangs + 1) / 2 + ' quilles' : 'Carreau ' + F.f.length + ' sur ' + X.n + ', ' + (E.boule ? E.boule > 1 ? 'troisième' : 'deuxième' : 'première') + ' boule'), feuille(X, moi.id, true))); if (avant !== 'main') remplir(pupitre, manette); } else remplir(pupitre, gradin()); }
      var t = F ? s1(F.s, 'point') : S.moi ? 'Tu regardes' : ''; if (rang.textContent !== t) rang.textContent = t; t = F && X.ordre.length > 1 ? ieme(placeDe(X, moi.id)) + ' sur ' + X.ordre.length : ''; if (detail.textContent !== t) detail.textContent = t;
      t = jeu && E.reste !== null && E.reste <= 15 && E.etape === 'viser' ? E.reste + ' s' : ''; if (reste.textContent !== t) { reste.textContent = t; if (t && E.reste === 10) Effets.vibrer('alerte'); } el.classList.toggle('cm-roule', jeu && !amoi()); accorder();
    }
    function proclamer(t, ton, ms) { clearTimeout(annoncer); remplir(bandeau, h('b' + (ton ? '.' + ton : ''), {}, t)); annoncer = setTimeout(function () { remplir(bandeau); }, ms || 1400); }
    function quand(e, E) {
      if (e[0] === 'pari') { paris[e[1]] = 1; return; }
      if (e[0] === 'etape' && e[2] === 'entree') { if (e[5]) { paris = {}; monPari = null; } if (E.id === moi.id) { var l = D.demi(E.rangs) - 0.1; if (!e[5]) { /* deuxième boule : on garde sa place */ } else { x = borne(0.1 / l, -1, 1); a = 0; } gx.poser(); ga.poser(); E.vx = x * l; E.va = a * 0.052; if (e[5] && !X.ensemble) { proclamer('C’est à toi !', 'or', 2200); Effets.vibrer('alerte'); if (Son.actif) Son.jouer([[659, 0, 0.12], [988, 0.12, 0.3]]); } } }
      if (e[0] === 'resultat') { var r = e[2], j = joueurDe(S, r.id); if (String(r.id) === String(moi.id)) { var m = mots(r, X); proclamer(m[0] + (m[1] && !r.strike ? ' ' + m[1] : ''), m[2], r.strike ? 2600 : 1700); Effets.vibrer(r.strike || r.spare ? 'bien' : r.n ? 30 : 'rate'); if (sc || r.strike) fanfare(r); } else if (r.justes.indexOf(moi.id) >= 0) { proclamer('Bien vu ! ' + (r.strike ? '+4' : r.spare ? '+3' : '+2') + ' en voyance', 'or', 2200); Effets.vibrer('bien'); } else if (!X.ensemble && j && (r.strike || r.spare)) proclamer(j.nom + ' : ' + mots(r, X)[0], '', 1500); }
      if (e[0] === 'film' && E.id === moi.id) dernierLancer = performance.now();
    }

    // ----- les cartes -----
    function pret(t) {
      var j = joueurDe(S, moi.id); if (!S.moi) return null; if (j && j.pret) return h('p.attente', {}, 'Prêt. On attend les autres.');
      return h('button.principal', { type: 'button', onclick: function (e) { e.currentTarget.disabled = true; if (!Son.actif && !live.teles && S.hote === moi.id) Son.ouvrir(true); var p = Promise.resolve(); if (!Capteurs.actif && Capteurs.possible()) p = Capteurs.demander().catch(function () { /* refusé : le doigt marche aussi */ }); agir({ type: 'pret' }); return p; } }, t);
    }
    // L'essai : le même geste, la même mesure, et le compte rendu de ce que le téléphone a compris. Rien ne part au PC.
    function banc() {
      var force = h('i'), effet = h('i'), dit = h('b', {}, 'Essaie un lancer ici'), j2 = h('div.cm-jauges', {}, h('span', {}, 'Force'), h('div.cm-jauge', {}, force), h('span', {}, 'Effet'), h('div.cm-jauge.milieu', {}, effet)); if (essai) essai.fin();
      essai = Main(function (l) { force.style.width = Math.round(12 + l.f * 88) + '%'; effet.style.left = 50 + l.e * 44 + '%'; Effets.vibrer('choc'); dit.textContent = l.h > 0.25 ? 'Lâchée un peu tard : lève le pouce plus tôt' : sens(l.e) ? 'Belle boule, elle courbera ' + sens(l.e) : l.f > 0.8 ? 'Pleine puissance ! Inutile de forcer plus' : l.f > 0.35 ? 'Bien lancé, tout droit' : 'Tout doux. Un peu plus d’élan ?'; }, function (q) { dit.textContent = q === 'derriere' ? 'Elle est partie derrière toi !' : 'Pas assez d’élan. Balance, puis lâche'; Effets.vibrer('rate'); }, function () {}); essai.bras = auBras(); essai.dire();
      var ouvre = Capteurs.possible() && !Capteurs.actif && (choix || !sc && 'bras') === 'bras' ? h('button.cm-ouvre', { type: 'button', onclick: function (e) { var b = e.currentTarget; b.disabled = true; Capteurs.demander().then(function () { setTimeout(function () { b.remove(); accorder(); }, 300); }, function () { b.remove(); dit.textContent = 'Mouvement refusé : lance au doigt'; }); } }, 'Autoriser le mouvement') : null;
      var sans = !sc && !Capteurs.possible() && 'ontouchstart' in window ? h('p.cm-sans', {}, 'Pour lancer avec le bras, active le mouvement dans la salle d’attente, avant la prochaine partie.') : null;
      return h('div.cm-banc', {}, dit, ouvre, essai.el, sans, j2);
    }
    function couvrir() {
      if (essai && S.phase !== 'annonce') { essai.fin(); essai = null; }
      if (S.phase === 'annonce') { var bras = Capteurs.possible() && (choix ? choix === 'bras' : !sc); return h('div.cm-carte', {}, h('p.categorie', {}, X.nom), h('h1', {}, 'Bowling Comète'), h('p.cm-regle', {}, X.regle), bras ? h('p.cm-prudence', {}, h('b', {}, '✋ Serre bien ton téléphone.'), ' Écarte-toi des autres et de la télé. Balance doucement : forcer n’ajoute rien.') : null, S.moi ? banc() : null, etapes(bras), pret(bras ? 'Téléphone bien en main, prêt' : 'Je suis prêt')); }
      if (S.phase === 'bilan') { var l = S.resultat.lignes[moi.id]; return h('div.cm-carte', {}, h('p.categorie', {}, X ? X.nom : ''), h('h1', {}, l && l.ok && S.joueurs.length > 1 ? 'La piste est à toi !' : S.resultat.titre), h('p', {}, S.resultat.sousTitre), offrir(), l && l.feuille && X ? h('div.cm-ma-feuille', {}, feuille(X, moi.id, false)) : null, resultats(S), pret('Voir le podium')); }
      if (S.phase === 'fin') { var c = S.classement.filter(function (k) { return k.id === moi.id; })[0]; return h('div.cm-carte.cm-centre', {}, podium(S), c ? h('p.cm-ma-place', {}, h('b', {}, S.joueurs.length > 1 ? ieme(c.place) : c.pos), h('span', {}, S.joueurs.length > 1 ? 'avec ' + s1(c.pos, 'point') : c.pos > 1 ? 'points' : 'point')) : null, S.moi && S.moi.record ? h('p.note', {}, 'Ton record sur dix carreaux : ' + S.moi.record + ' points.') : null, S.hote === moi.id ? h('button.principal', { type: 'button', onclick: function () { agir({ type: 'rejouer' }); } }, 'Rejouer') : h('p.attente', {}, 'L’hôte peut relancer une partie.'), h('button.lien', { type: 'button', onclick: function () { agir({ type: 'quitter' }); } }, 'Retour au hall')); } return null;
    }
    function offrir() {
      var o = S.offre; if (!o || o.id !== moi.id) return null; if (o.cible) return h('p.note', {}, 'Tu as offert une pénalité à ' + (joueurDe(S, o.cible) || { nom: 'quelqu’un' }).nom + '.');
      return h('div.don', {}, h('b', {}, 'Meilleur voyant ! Tu offres une pénalité. À qui ?'), h('div.grille', {}, S.joueurs.filter(function (j) { return j.id !== moi.id && !j.bot; }).map(function (j) { return h('button.profil', { type: 'button', onclick: function () { agir({ type: 'offrir', cible: j.id }); } }, jetonJoueur(j), h('b', {}, j.nom), h('small', {}, (j.trinque ? '🍺' : '🎭') + (j.fois > 1 ? ' ×' + j.fois : j.trinque ? ' une gorgée' : ' un gage'))); })));
    }
    function menu() {
      var hote = S.hote === moi.id; outils.feuille('La partie', h('div', {}, h('p', {}, X ? X.regle : S.parole), etapes(auBras()), Capteurs.possible() ? h('button.secondaire', { type: 'button', onclick: function () { basculer(); outils.fermer(); } }, auBras() ? 'Lancer au doigt' : 'Lancer avec le bras') : null, hote ? outils.ambiance(S.options, function (q) { return function (v) { var o = { type: 'regler' }; o[q] = v; agir(o); }; }) : null,
        h('div.rang', {}, hote && S.phase !== 'fin' ? h('button.secondaire', { type: 'button', onclick: function () { outils.fermer(); agir({ type: 'terminer' }); } }, 'Finir maintenant') : null, h('button.lien', { type: 'button', onclick: function () { outils.fermer(); agir({ type: 'quitter' }); } }, 'Quitter la partie'))));
    }
    // La pénalité prend tout l'écran, mais jamais pendant que l'on lance. Une gorgée peut toujours devenir un gage.
    function trinquer() {
      var v = !(S.offre && S.offre.id === moi.id && !S.offre.cible) && !(S.phase === 'jeu' && amoi()) && S.verres.filter(function (y) { return y.id === moi.id && !vues[y.n]; })[0]; if (plein && v && plein.n === v.n) return; if (plein) { plein.remove(); plein = null; } if (!v) return; function fini() { vues[v.n] = 1; if (plein) plein.remove(); plein = null; trinquer(); }
      plein = h('div.plein' + (v.boit ? '' : '.gage'), { role: 'alertdialog', 'aria-label': 'Pénalité' }, h('div.icone-plein', {}, v.boit ? '🍺' : '🎭'), h('h1', {}, v.boit ? 'Bois ' + v.texte : v.nombre > 1 ? 'Tes gages' : 'Ton gage'), v.boit ? null : h('p.gros-gage', {}, v.texte), h('p', {}, v.motif.charAt(0).toUpperCase() + v.motif.slice(1)), v.serie > 1 ? h('p.serie', {}, 'Série ×' + v.serie + '. Gagne une partie pour revenir à ×1.') : null, v.boit ? h('p', {}, v.compte + ' sur ' + S.plafond + ' au plus par partie') : null, h('button.principal', { type: 'button', onclick: fini }, 'C’est fait'), v.boit ? h('button.lien', { type: 'button', onclick: function () { agir({ type: 'echanger', n: v.n }); fini(); } }, 'Plutôt un gage') : null);
      plein.n = v.n; document.body.appendChild(plein); Effets.vibrer('peine');
    }
    function monter() { var veut = !Social.actif(S); if (veut && !sc) { sc = D.Scene({ moi: moi.id }); zone.appendChild(sc.el); sc.pistes(P.l); } else if (!veut && sc) { sc.fin(); sc.el.remove(); sc = null; } el.classList.toggle('social', !sc); }
    function etat() { var l = S.resultat && S.resultat.lignes[moi.id]; document.body.setAttribute('data-etat', S.phase === 'jeu' ? mienne() ? 'joue' : 'regarde' : l ? l.ok ? 'gagne' : l.dernier ? 'perd' : 'attend' : 'attend'); }
    el.addEventListener('touchmove', function (e) { if (enPartie(S) && e.cancelable && !(e.target.closest && e.target.closest('.cm-voile, .voile, .cm-gradin'))) e.preventDefault(); }, { passive: false });
    var garde = veilleur(function () { return S; }), vieux = 0, comptes = 0;
    function boucle(t) { if (!vivant) return; requestAnimationFrame(boucle); var dt = Math.min(0.1, (t - (vieux || t)) / 1000); vieux = t; if (document.hidden || !enPartie(S)) return; if (!sc && !S.pause) P.l.forEach(function (E) { E.t += dt; if (E.film && E.etape !== 'entree') E.tf += dt; }); var E = mienne(); if (E && ++comptes % 6 === 0) plan.maj(E); if (sc && (E || P.l.length === 1)) sonner(E || P.l[0]); } requestAnimationFrame(boucle);
    return { el: el, scene: function () { return sc; }, pistes: P,
      trame: function (t) { garde.vu(); if (t.raz) { P.cle = ''; return; } if (!X || S.phase !== 'jeu') return; P.trame(t, X); peindre(); etat(); trinquer(); },
      fin: function () { vivant = false; if (sc) sc.fin(); main.fin(); if (essai) essai.fin(); garde.fin(); clearTimeout(annoncer); clearTimeout(attente); if (Capteurs.suivi === accorder) Capteurs.suivi = null; outils.fermer(); if (plein) plein.remove(); document.body.removeAttribute('data-etat'); },
      maj: function (s, l) {
        S = s; if (l) live = l; X = s.monde || (s.phase === 'fin' ? null : X); el.setAttribute('data-lieu', s.monde ? s.monde.lieu : s.dernierLieu); var jm = joueurDe(s, moi.id); if (jm) el.style.setProperty('--joueur', jm.couleur); if (s.monde) { var neuf = P.charger(s.monde, s.monde.ordre.join() + s.monde.n + s.monde.lieu + (s.phase === 'annonce')); monPari = s.monde.pari; paris = {}; (s.monde.paris || []).forEach(function (id) { paris[id] = 1; }); var E = mienne(); if (neuf && E) { x = borne(E.vx / (D.demi(E.rangs) - 0.1), -1, 1); a = borne(E.va / 0.052, -1, 1); gx.poser(); ga.poser(); } } monter(); if (sc) { sc.pistes(P.l); sc.charger(s); }
        var j = joueurDe(s, moi.id), q = s.phase + s.cle + (j && j.pret) + !!sc + (s.phase === 'fin' ? JSON.stringify(s.classement) : s.phase === 'bilan' ? JSON.stringify(s.offre) : ''); if (q !== cle) { var haut = cle && cle.indexOf(s.phase + s.cle) === 0 ? voile.scrollTop : 0; cle = q; var carte = couvrir(); voile.style.display = carte ? '' : 'none'; remplir(voile, carte); voile.scrollTop = haut; if (s.phase !== 'jeu') remplir(bandeau); }
        peindre(); trinquer(); etat();
      } };
  }

  // ---------- télé ----------
  function tele(s0) {
    var S = s0, X = null, cle = null, crie = null, vivant = true, P = Pistes(quand), gros = h('div.cm-gros', { 'aria-live': 'polite' }), voile = h('div.cm-voile-tv'), haut = h('div.cm-haut-tv'), cote = h('ol.cm-cote'), bas = h('div.cm-bas-tv'), plan = Plan(), panneaux = h('div.cm-panneaux'), zone = h('div.cm-scene-tv'), sc = D.Scene({ tele: true }), paris = {}, vu = '', E8 = {}, liste = ''; zone.appendChild(sc.el);
    function nom(id) { var j = joueurDe(S, id); return j ? j.nom : 'Quelqu’un'; }
    function hurler(m, ms) { clearTimeout(crie); gros.classList.remove('cote'); remplir(gros, h('b' + (m[2] ? '.' + m[2] : ''), {}, m[0]), m[1] ? h('span', {}, m[1]) : null); crie = setTimeout(function () { remplir(gros); }, ms || 1800); }
    function quand(e, E) {
      if (e[0] === 'pari') { paris[e[1]] = 1; return; }
      if (e[0] === 'etape' && e[2] === 'entree' && e[5]) { paris = {}; if (!X.ensemble && X.ordre.length > 1) { hurler([nom(E.id), 'à toi de lancer', ''], 1500); gros.classList.add('cote'); } }
      if (e[0] === 'resultat') {
        var r = e[2], m = mots(r, X); if (X.ensemble) { var c = E8[r.id]; if (c) { clearTimeout(c.m); remplir(c.mot, h('b' + (m[2] ? '.' + m[2] : ''), {}, m[0])); c.m = setTimeout(function () { remplir(c.mot); }, 1700); } if (r.strike) fanfare(r); return; }
        fanfare(r); if (r.justes.length && !r.strike) m[1] = 'Bien vu, ' + r.justes.map(nom).join(' et '); hurler(m, r.strike ? 3400 : 1750); if (S.options.voix && r.strike) Voix.dire(r.serie > 1 && !X.avalanche ? nom(r.id) + ', ' + m[0] : 'Strike de ' + nom(r.id) + ' !');
      }
    }
    function dresser() { // tous ensemble : un cadre par joueur
      var k = P.l.map(function (E) { return E.id; }).join(); if (k === liste) return; liste = k; E8 = {}; var Pn = D.panneaux(P.l.length); remplir(panneaux, P.l.map(function (E, i) { var j = joueurDe(S, E.id), c = Pn[i]; if (!j) return null; var e = E8[E.id] = { mot: h('div.cm-mot'), pts: h('b.cm-pts'), f: h('div.cm-sa-feuille'), plan: Plan(), k: '' }; return h('section.cm-panneau' + (P.l.length > 4 ? '.serre' : ''), { style: '--c:' + j.couleur + ';left:' + c.x * 100 + '%;top:' + c.y * 100 + '%;width:' + c.l * 100 + '%;height:' + c.h * 100 + '%' }, h('header', {}, jetonJoueur(j), h('b.cm-nom', {}, j.nom), e.pts), e.mot, e.f, e.plan.el); }));
    }
    function peindre() {
      if (!X || !enPartie(S)) return; var E = P.l[0]; if (!E) return;
      if (X.ensemble) { dresser(); P.l.forEach(function (F) { var e = E8[F.id], f = X.feuilles[F.id]; if (!e || !f) return; e.plan.maj(F); var k = JSON.stringify(f); if (k !== e.k) { e.k = k; e.pts.textContent = f.s; remplir(e.f, feuille(X, F.id, F.etape !== 'fini')); } }); return; }
      plan.maj(E); var j = joueurDe(S, E.id), k = JSON.stringify([E.id, X.feuilles, Object.keys(paris), E.boule]); if (k !== vu && j) { vu = k; var f = X.feuilles[E.id]; remplir(haut, h('div.cm-qui', { style: '--c:' + j.couleur }, jetonJoueur(j), h('b', {}, j.nom)), feuille(X, E.id, true), h('b.cm-total', {}, f.s)); remplir(cote, X.ordre.length > 1 ? X.ordre.map(function (id) { var p = joueurDe(S, id); return p ? h('li' + (id === E.id ? '.ici' : ''), { style: '--c:' + p.couleur }, h('span', {}, ieme(placeDe(X, id))), jetonJoueur(p), h('b', {}, p.nom), h('i', {}, paris[id] ? '🔮' : ''), h('em', {}, X.feuilles[id].s)) : null; }) : []); }
      var t = E.etape === 'viser' && E.reste !== null && E.reste <= 15 ? 'Plus que ' + E.reste + ' s' : ''; if (bas.textContent !== t) bas.textContent = t; bas.style.display = t ? '' : 'none';
    }
    function carte() {
      if (S.phase === 'annonce') return h('div.cm-titre', {}, h('div.cm-titre-g', {}, h('p', {}, X.nom), h('h1', {}, 'Bowling Comète'), h('p.cm-regle', {}, X.regle), h('p.cm-prudence', {}, h('b', {}, '✋ Serrez bien vos téléphones.'), ' De la place autour de vous, et des gestes doux.')), etapes(true));
      if (S.phase === 'bilan') return h('div.cm-pan' + (S.joueurs.length > 5 ? '.serre' : ''), {}, h('h1', {}, S.resultat.titre), h('p', {}, S.resultat.sousTitre), verres(S), resultats(S)); if (S.phase === 'fin') return h('div.cm-pan' + (S.joueurs.length > 5 ? '.serre' : ''), {}, podium(S)); if (S.phase === 'jeu' && S.verres.length) return h('div.cm-peine', {}, verres(S)); return null;
    }
    var garde = veilleur(function () { return S; }), n = 0; function boucle() { if (!vivant) return; requestAnimationFrame(boucle); if (document.hidden || !enPartie(S)) return; P.l.forEach(sonner); if (++n % 6 === 0) peindre(); } requestAnimationFrame(boucle);
    var el = h('div.tv.cm-tv', {}, zone, panneaux, haut, cote, plan.el, bas, gros, voile, h('div.cm-sablier', {}, sablier()));
    return { el: el, scene: sc, pistes: P, trame: function (t) { garde.vu(); if (t.raz) { P.cle = ''; return; } if (X && S.phase === 'jeu') { P.trame(t, X); peindre(); } }, fin: function () { vivant = false; sc.fin(); garde.fin(); clearTimeout(crie); },
      maj: function (s) {
        S = s; X = s.monde || null; el.setAttribute('data-lieu', X ? X.lieu : s.dernierLieu); if (X) { P.charger(X, X.ordre.join() + X.n + X.lieu + (s.phase === 'annonce')); paris = {}; (X.paris || []).forEach(function (id) { paris[id] = 1; }); vu = ''; } sc.pistes(P.l); sc.charger(s); var q = s.phase + s.cle + JSON.stringify([s.classement, s.verres]); if (q !== cle) { cle = q; remplir(voile, carte()); if (s.phase !== 'jeu') remplir(gros); if (s.phase === 'annonce') liste = vu = ''; }
        el.setAttribute('data-vue', enPartie(s) ? X.ensemble ? 'ensemble' : 'tour' : s.phase); peindre();
      } };
  }

  // ---------- salle d'attente ----------
  function attente(s, moi, rang, regler) {
    var hote = s.hote === moi.id, r = s.comete, n = s.joueurs.length, auto = r.ordre === 'ensemble' || n <= 2 ? 10 : n <= 5 ? 5 : 3;
    return h('div', {}, h('p', {}, 'Ton téléphone est ta main : tu balances le bras, tu lèves le pouce, la boule part. Seul ou à plusieurs, avec ou sans télé.'),
      hote ? [h('label', {}, 'Quel jeu ?'), rang([{ v: 'classique', t: 'Classique' }, { v: 'avalanche', t: 'Avalanche (10 à 55 quilles)' }], r.mode, regler('mode')), n > 1 ? [h('label', {}, 'Qui lance ?'), rang([{ v: 'tour', t: 'Chacun son tour' }, { v: 'ensemble', t: 'Tous en même temps' }], r.ordre, regler('ordre'))] : null, r.mode === 'classique' ? [h('label', {}, 'Combien de carreaux ?'), rang([{ v: 0, t: 'Conseillé (' + auto + ')' }, { v: 3, t: '3' }, { v: 5, t: '5' }, { v: 10, t: '10' }], r.carreaux, regler('carreaux'))] : null,
        h('label', {}, 'Où ?'), rang([{ v: 'surprise', t: 'Surprise' }, { v: 'observatoire', t: 'L’Observatoire' }, { v: 'anneau', t: 'L’Anneau' }, { v: 'aurore', t: 'L’Aurore' }], r.lieu, regler('lieu')), s.joueurs.some(function (j) { return j.bot; }) ? [h('label', {}, 'Niveau des joueurs IA'), rang([{ v: 'doux', t: 'Doux' }, { v: 'normal', t: 'Normal' }, { v: 'feroce', t: 'Féroce' }], r.niveau, regler('niveau'))] : null] : null);
  }
  return { icone: '🎳', affiche: D.affiche, depart: 'Allumer la piste', trinque: 'Un carreau sans une seule quille, ou la dernière place : on trinque. À trois et plus, le meilleur voyant offre une pénalité.', signature: function (s) { return [s.comete, s.joueurs.length]; }, etiquette: function (j, s) { return (j.bot ? 'astronaute IA' : 'astronaute') + (j.id === s.hote ? ', hôte' : ''); }, attente: attente, telephone: telephone, tele: tele };
})();
