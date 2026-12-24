// Évasion, côté écrans : la distillerie vue de dessus, le joystick au doigt, et la télé qui montre tout le plan.
// Le téléphone déplace son propre joueur tout de suite, avec les mêmes murs que le PC (zombies-corps.js), puis se recale en douceur.
var Modules = window.Modules || {};
Modules.zombies = (function () {
  var D = ZombiesDessin, C = ZombiesCorps, OS = '#f6efdc', BEURRE = '#ffc94a', CORAIL = '#ff6a4d', MENTHE = '#7fd8b4', ENCRE = D.ENCRE, ABSINTHE = D.ABSINTHE;
  var CHASSE = 1, COURT = 2, FUSIBLE = 4, SONNE = 8, IMMUNE = 16, IVRE = 32, MAL = 64, BOND = 128, ALERTE = 256, TRAQUE = 512, BOUGE = 1024, DORT = 2048, ACTIF = 0, TERRE = 1, SAUVE = 2, PARTI = 3, PERDU = 4;
  function geste(v) { return agir({ type: 'jeu', v: v }); }
  function rond(g, x, y, r) { D.rond(g, x, y, r); }

  // Ce que le niveau fait en ce moment, en quelques mots : [icône, texte, couleur, jauge de 0 à 100 ou rien].
  function humeurs(x, zombie, salles) {
    var l = []; if (!x) return l;
    if (x.o !== undefined) l.push(['⛈️', [zombie ? 'L’orage couve' : 'L’orage couve, marche', zombie ? 'Ça gronde, regarde ton plan' : 'Ça gronde, cache-toi', 'Éclair !', zombie ? 'Le tonnerre couvre leurs pas' : 'Tonnerre : cours !'][x.o], ['', 'alerte', 'eclair', 'bon'][x.o]]);
    if (x.l) l.push(['🔦', x.l.length ? x.l.length + ' salles sur ' + salles + ' éclairées' : 'Panne générale', x.l.length === salles ? 'bon' : '']);
    if (x.k && x.k[1]) l.push(['⚙️', 'Les tapis s’inversent', 'alerte']);
    if (x.h && x.h.some(function (v) { return v; })) l.push(['🌀', 'Bouches fermées', '']);
    if (x.g !== undefined) l.push(x.eveil ? ['😡', 'La Dame est debout', 'alerte', x.g] : [x.g > 60 ? '😪' : '😴', x.g > 60 ? 'Chut, elle remue' : 'Elle dort', x.g > 60 ? 'alerte' : '', x.g]);
    return l;
  }
  function afficherHumeurs(el, t, zombie, salles) {
    var x = t && t.x, l; if (x && x.g !== undefined) x.eveil = t.e.some(function (e, i) { return i === t.e.length - 1 && !(e[4] & DORT); }); l = humeurs(x, zombie, salles); var q = JSON.stringify(l.map(function (v) { return v.slice(0, 3); })); if (el.q !== q) { el.q = q; el.jauge = null; remplir(el, l.map(function (v) { var j = v[3] === undefined ? null : (el.jauge = h('i')); return h('p.zo-humeur' + (v[2] ? '.' + v[2] : ''), {}, h('span', {}, v[0]), h('b', {}, v[1]), j ? h('span.zo-jauge', {}, j) : null); })); }
    l.forEach(function (v) { if (v[3] !== undefined && el.jauge) el.jauge.style.width = Math.min(100, v[3]) + '%'; });
  }

  // ---------- la scène ----------
  // options : tele (tout le plan) ; sinon la caméra suit `moi`, ou un fuyard encore debout.
  function Scene(options) {
    var toile = h('canvas.zo-toile'), g = toile.getContext('2d'), mini = options.tele ? null : h('canvas.zo-mini'), nuit = document.createElement('canvas'), n = nuit.getContext('2d');
    var M = null, S = null, cadres = [], fond = null, k = 0, vivante = true, sprites = {}, bulles = [], ondes = [], bruits = [], secoue = 0, base = null, retard = 90, manche = -1, eclair = -1e4, allume = -1e4, cam = null, etat = null, dpr = 1, larg = 0, haut = 0, avant = 0, rouleau = 0;
    // mon joueur, simulé ici : position, écart visuel qui s'efface, passé récent, et commandes envoyées
    var moi = { x: 0, y: 0, ex: 0, ey: 0, v: null, jx: 0, jy: 0, passe: [], envois: {}, pret: false, s: 100, a: 0 };
    function sprite(e, taille) { var t = Math.ceil(taille), c = sprites[e + t]; if (c) return c; c = document.createElement('canvas'); c.width = c.height = Math.ceil(t * 1.4); var x = c.getContext('2d'); x.font = t + 'px system-ui, "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = OS; x.fillText(e, c.width / 2, c.height / 2 + t * 0.06); return (sprites[e + t] = c); }
    function emoji(e, x, y, t) { var c = sprite(e, t); g.drawImage(c, x - c.width / 2, y - c.height / 2); }
    function preparer() {
      var r = toile.getBoundingClientRect(); if (r.width < 40 || r.height < 40 || !M) return;
      dpr = Math.min(2, window.devicePixelRatio || 1); larg = toile.width = Math.round(r.width * dpr); haut = toile.height = Math.round(r.height * dpr); nuit.width = Math.ceil(larg / 4); nuit.height = Math.ceil(haut / 4);
      var plein = Math.min(larg / M.L, haut / M.H), neuf = Math.floor(options.tele ? plein : Math.max(plein, Math.min(larg, haut) / 8.6)); if (neuf !== k || !fond) { k = neuf; fond = D.fond(M, k); sprites = {}; } cam = null;
      if (mini) { var q = Math.max(2, Math.floor(260 / M.L)); mini.width = M.L * q; mini.height = M.H * q; mini.k = q; mini.fond = document.createElement('canvas'); mini.fond.width = mini.width; mini.fond.height = mini.height; var x = mini.fond.getContext('2d'); x.fillStyle = 'rgba(11,13,24,.82)'; x.fillRect(0, 0, mini.width, mini.height); x.fillStyle = '#8f86a8'; M.plan.murs.forEach(function (m) { x.fillRect(m[0] * q, m[1] * q, Math.max(2, m[2] * q), Math.max(2, m[3] * q)); }); (M.plan.tapis || []).forEach(function (m) { x.fillStyle = 'rgba(255,201,74,.45)'; x.fillRect(m[0] * q, m[1] * q, m[2] * q, m[3] * q); }); (M.plan.bouches || []).forEach(function (b) { x.fillStyle = b[2] % 2 ? '#ff8ad8' : '#5fe0ff'; rond(x, b[0] * q, b[1] * q, 0.55 * q); x.fill(); }); }
    }
    function charger(s) {
      S = s; var m = s.monde; if (!m) return;
      if (manche !== s.manche || !M || M.cle !== s.manche + s.id + m.plan.porte + m.plan.coffres[0]) {
        manche = s.manche; cadres = []; base = null; bulles = []; ondes = []; bruits = []; fond = null; moi.pret = false; moi.envois = {}; moi.passe = [];
        M = { cle: s.manche + s.id + m.plan.porte + m.plan.coffres[0], L: m.L, H: m.H, plan: m.plan, fusibles: m.fusibles, objets: m.objets, persos: m.persos, contagion: m.contagion, niveau: m.niveau };
        M.murs = C.preparer({ L: m.L, H: m.H, solides: m.plan.solides }); M.opaque = []; m.plan.opaque.split('').forEach(function (c) { var v = parseInt(c, 16); M.opaque.push(v & 1, v & 2, v & 4, v & 8); });
        M.par = m.entites.map(function (e) { var j = s.joueurs.filter(function (x) { return x.id === e.id; })[0]; return e.humain ? { nom: j ? j.nom : '?', emoji: j ? j.emoji : '👤', couleur: j ? j.couleur : '#8fa39b', id: e.id, humain: true, fleau: e.fleau } : { nom: M.persos[e.perso].nom, couleur: M.persos[e.perso].couleur, id: e.id, perso: e.perso, fleau: e.fleau }; });
        preparer(); etat = null;
      }
      if (!etat || !cadres.length) recevoir(m.trame, true);
    }
    // Les autres personnages : le temps du serveur, retardé juste assez pour absorber les à-coups du Wi-Fi.
    function recevoir(t, muet) {
      if (t.raz) { cadres = []; base = null; moi.pret = false; return; }
      if (!M || t.m !== manche) return;
      var ici = performance.now(), e = ici - t.t; if (base === null || Math.abs(e - base) > 500) { base = e; cadres = []; } else base = Math.min(e, base + 1);
      retard += (Math.max(70, Math.min(220, 60 + (e - base) * 1.6)) - retard) * (e - base > retard - 60 ? 0.5 : 0.02);
      cadres.push(t); if (cadres.length > 14) cadres.shift(); etat = t; if (t.moi) recaler(t.moi, ici); if (!muet) t.ev.forEach(evenement);
    }
    // Le PC dit où j'étais, et depuis combien de temps il appliquait ma dernière commande : je compare avec mon passé, pas avec mon présent.
    function recaler(s, ici) {
      moi.v = s.v; moi.s = s.s; if (!s.v) { moi.pret = false; return; }
      if (!moi.pret) { var i = indice(), p = i >= 0 && cadres.length > 1 ? pos(i, true) : null; moi.ex = p && p[0] >= 0 ? p[0] - s.x : 0; moi.ey = p && p[0] >= 0 ? p[1] - s.y : 0; if (Math.abs(moi.ex) + Math.abs(moi.ey) > 2) moi.ex = moi.ey = 0; moi.x = s.x; moi.y = s.y; moi.passe = []; moi.pret = true; return; }
      var l = moi.envois[s.n], q = l === undefined ? null : l + s.d, P = moi.passe, k = P.length - 1; if (k < 0) return; if (q !== null) while (k > 0 && P[k][0] > q) k--; else if (Math.abs(s.x - moi.x) + Math.abs(s.y - moi.y) < 0.8) return;
      var dx = s.x - P[k][1], dy = s.y - P[k][2], d = Math.sqrt(dx * dx + dy * dy); if (d < 0.02) return; var f = d > 0.6 ? 1 : 0.25; dx *= f; dy *= f;
      var x = moi.x + dx, y = moi.y + dy; if (!C.libre(M.murs, x, y)) { if (d < 0.6) return; x = s.x; y = s.y; }
      moi.ex += moi.x - x; moi.ey += moi.y - y; moi.x = x; moi.y = y; if (Math.abs(moi.ex) + Math.abs(moi.ey) > 3) moi.ex = moi.ey = 0; P.forEach(function (p) { p[1] += dx; p[2] += dy; });
    }
    function avancer(dt, ici) {
      if (moi.pret && moi.v && S.phase === 'jeu' && !S.pause) { moi.court = C.avancer(M.murs, moi, moi.jx, moi.jy, moi.v[0], moi.v[1], dt); if (etat && etat.x && etat.x.k) M.plan.tapis.some(function (t) { return C.porter(M.murs, moi, [t], M.plan.vTapis * etat.x.k[0] * t[5], dt); }); if (Math.abs(moi.jx) + Math.abs(moi.jy) > 0.12) moi.a = Math.atan2(moi.jy, moi.jx); }
      moi.passe.push([ici, moi.x, moi.y]); while (moi.passe.length > 90) moi.passe.shift(); var f = Math.exp(-dt * 9); moi.ex *= f; moi.ey *= f; for (var i = 0; i < 4 && !C.libre(M.murs, moi.x + moi.ex, moi.y + moi.ey); i++) { moi.ex /= 2; moi.ey /= 2; if (i === 3) moi.ex = moi.ey = 0; }
    }
    // x, y, angle d'un personnage à l'instant affiché ; x = -1 s'il est caché
    function pos(i, brut) {
      if (!brut && moi.pret && i === indice()) return [moi.x + moi.ex, moi.y + moi.ey, moi.a];
      var t = performance.now() - base - retard, m = cadres.length, c = m - 1; if (!m) return [-1, -1, 0]; while (c > 0 && cadres[c].t > t) c--;
      var a = cadres[c].e[i], b = c + 1 < m ? cadres[c + 1].e[i] : a, u = b === a ? 0 : Math.max(0, Math.min(1, (t - cadres[c].t) / (cadres[c + 1].t - cadres[c].t || 1))); if (a[0] < 0 || b[0] < 0 || Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) > 300) return b[0] < 0 ? [-1, -1, 0] : /* sorti d'une bouche d'air : on ne glisse pas à travers les murs */ [b[0] / 100, b[1] / 100, b[2] / 57.3];
      var da = ((b[2] - a[2] + 540) % 360) - 180; return [(a[0] + (b[0] - a[0]) * u) / 100, (a[1] + (b[1] - a[1]) * u) / 100, (a[2] + da * u) / 57.3];
    }
    function indice() { for (var i = 0; M && i < M.par.length; i++) if (M.par[i].id === options.moi) return i; return -1; }
    function bulle(texte, x, y, couleur, taille) { if (x < 0) return; bulles.push({ texte: texte, x: x, y: y, c: couleur || OS, t: performance.now(), k: taille || 0.42 }); if (bulles.length > 20) bulles.shift(); }
    function vibrer(v) { if (!options.tele) Effets.vibrer(v); }
    function evenement(v) {
      var type = v[0], i = v[1], p = i >= 0 ? pos(i) : [-1, -1], je = indice(), mien = i >= 0 && i === je, P = i >= 0 ? M.par[i] : null, son = Son.actif && (options.tele || mien || options.seul), moiE = je >= 0 && etat ? etat.e[je] : null;
      if (type === 'bruit') { ondes.push({ x: v[2], y: v[3], r: v[4], t: performance.now() }); if (ondes.length > 24) ondes.shift(); bruits.push({ x: v[2], y: v[3], t: performance.now() }); if (bruits.length > 6) bruits.shift(); return; }
      if (type === 'repere') { bulle('!', p[0], p[1], CORAIL, 0.9); if (options.tele && Son.actif) Son.jouer([[180, 0, 0.12], [240, 0.08, 0.16]], 'sawtooth'); return; }
      if (type === 'orage') { if (v[2] === 1 && Son.actif) Son.souffle(1.4, 140, 0.5); if (v[2] === 2) { eclair = performance.now(); if (Son.actif) Son.souffle(0.25, 6000, 0.7); vibrer(60); } if (v[2] === 3) { secoue = performance.now() + 500; if (Son.actif) { Son.souffle(3.6, 110, 1); Son.souffle(0.8, 420, 0.8); } } }
      if (type === 'sens') { if (Son.actif) Son.jouer([[196, 0, 0.16], [147, 0.14, 0.26]], 'square'); return; }
      if (type === 'lumiere') { allume = performance.now(); if (Son.actif) Son.jouer([[98, 0, 0.5], [196, 0.1, 0.5], [294, 0.2, 0.5]], 'triangle'); }
      if (type === 'tube') { [[v[2], v[3]], [v[4], v[5]]].forEach(function (q, n) { ondes.push({ x: q[0], y: q[1], r: n ? 2 : 1.2, t: performance.now(), verre: true }); }); bulle('Fwoup !', v[4], v[5], '#5fe0ff', 0.5); if (Son.actif) { Son.souffle(0.6, 1500, 0.6); Son.jouer([[300, 0, 0.1], [600, 0.08, 0.1], [1000, 0.16, 0.14]]); } if (mien) vibrer([40, 30, 90]); if (options.quand) options.quand(type, P, v, moiE); return; }
      if (type === 'renfort') { bulle('Un de plus…', v[2], v[3], CORAIL, 0.6); if (Son.actif) { Son.souffle(0.8, 260, 0.6); Son.jouer([[131, 0, 0.4], [123, 0.3, 0.6]], 'sawtooth'); } vibrer([60, 60, 60]); }
      if (type === 'reveil') { bulle('QUI FAIT CE BRUIT ?', p[0], p[1], CORAIL, 0.75); secoue = performance.now() + 900; if (Son.actif || !options.tele) Effets.cri('rugissement', 1); vibrer([300, 80, 300]); }
      if (type === 'dodo') { bulle('Rrr… pfff…', p[0], p[1], MENTHE, 0.6); if (Son.actif) Son.jouer([[330, 0, 0.3], [262, 0.25, 0.3], [196, 0.5, 0.6]]); }
      if (type === 'coffre' && son) Son.jouer([[330, 0, 0.06], [494, 0.06, 0.1]]);
      if (type === 'fusible') { bulle('Fusible !', p[0], p[1], BEURRE, 0.5); if (Son.actif) Son.jouer([[784, 0, 0.12], [1175, 0.09, 0.25]]); if (mien) vibrer(40); }
      if (type === 'objet') { bulle(M.objets[v[2]].icone, p[0], p[1], OS, 0.7); if (son) Son.jouer([[660, 0, 0.08], [880, 0.07, 0.12]]); if (mien) vibrer(25); }
      if (type === 'donne') bulle(M.objets[v[2]].icone, p[0], p[1], OS, 0.7);
      if (type === 'piege') { bulle('Bouteilles qui tombent !', v[2], v[3], CORAIL, 0.45); if (Son.actif) { Son.souffle(0.5, 4000, 0.4); Son.jouer([[1900, 0, 0.05], [1500, 0.05, 0.05], [2300, 0.1, 0.08]], 'square'); } if (mien) vibrer([80, 40, 80]); }
      if (type === 'usage') { bulle(M.objets[v[2]].nom + ' !', p[0], p[1], ABSINTHE, 0.5); if (Son.actif) { if (v[2] === 'fumee') Son.souffle(1.1, 2600, 0.4); else Son.jouer([[1175, 0, 0.1], [1568, 0.08, 0.2]], 'square'); } if (v[2] === 'flash') ondes.push({ x: p[0], y: p[1], r: 5, t: performance.now(), flash: true }); }
      if (type === 'casse') { ondes.push({ x: v[2], y: v[3], r: 0.9, t: performance.now(), verre: true }); if (Son.actif) { Son.souffle(0.35, 5000, 0.5); Son.jouer([[2600, 0, 0.05], [2100, 0.03, 0.07]], 'square'); } }
      if (type === 'mal') bulle('Hic !', p[0], p[1], CORAIL, 0.42);
      if (type === 'bond' && son) Son.souffle(0.4, 900, 0.5);
      if (type === 'pare') { bulle('Antidote !', p[0], p[1], '#8ec5ff', 0.55); if (Son.actif) Son.jouer([[300, 0, 0.1], [1200, 0.04, 0.2]], 'square'); if (mien) vibrer(80); }
      if (type === 'mordu') { bulle(P.nom + ' est mordu', p[0], p[1], CORAIL, 0.6); secoue = performance.now() + 420; if (Son.actif) { Son.souffle(0.7, 300, 0.9); Son.jouer([[330, 0, 0.2], [247, 0.15, 0.2], [165, 0.3, 0.5]], 'sawtooth'); } if (Son.actif || !options.tele) Effets.cri('cri', mien ? 1 : 0.6); vibrer(mien ? [200, 80, 200] : 60); }
      if (type === 'releve') { bulle(P.nom + ' se relève !', p[0], p[1], MENTHE, 0.6); if (Son.actif) Son.jouer([[523, 0], [784, 0.1], [1047, 0.2, 0.4]]); if (mien) vibrer([50, 40, 50, 40, 120]); }
      if (type === 'change') { bulle(P.nom + ' est des leurs', p[0], p[1], ABSINTHE, 0.6); if (Son.actif) Son.jouer([[220, 0, 0.3], [208, 0.2, 0.3], [147, 0.4, 0.7]], 'sawtooth'); if (mien) vibrer([100, 60, 100, 60, 300]); }
      if (type === 'branche') { bulle('⚡ ' + v[2] + ' sur ' + M.fusibles, p[0], p[1], BEURRE, 0.6); secoue = performance.now() + 200; if (Son.actif) { Son.souffle(0.3, 5000, 0.5); Son.jouer([[110, 0, 0.5], [220, 0.05, 0.4], [440 + 110 * v[2], 0.15, 0.4]], 'square'); } if (mien) vibrer([60, 40, 60]); }
      if (type === 'ouverte') { if (Son.actif) { Son.souffle(1.2, 400, 0.7); Son.jouer([[392, 0], [523, 0.12], [659, 0.24], [784, 0.36, 0.7]]); } vibrer([60, 50, 60, 50, 200]); secoue = performance.now() + 500; }
      if (type === 'sauve') { bulle(P.nom + ' est dehors !', p[0], p[1], MENTHE, 0.6); if (Son.actif) Son.jouer([[659, 0], [784, 0.1], [988, 0.2], [1319, 0.3, 0.6]]); if (mien) vibrer([40, 40, 200]); }
      if (options.quand) options.quand(type, P, v, moiE);
    }
    function etiquette(texte, x, y, taille, encre, fondc) { g.font = '800 ' + taille + 'px Bricolage, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; var l = g.measureText(texte).width + taille * 0.8; g.fillStyle = fondc; D.boite(g, x - l / 2, y - taille * 0.68, l, taille * 1.36, taille * 0.68); g.fill(); g.fillStyle = encre; g.fillText(texte, x, y + taille * 0.04); }
    function regard(x, y, a, R) { // jusqu'où porte la vue dans cette direction
      var c = Math.cos(a) * 0.25, s = Math.sin(a) * 0.25, d = 0, l = M.plan.l; while (d < R) { x += c; y += s; d += 0.25; if (M.opaque[Math.floor(y * 2) * l + Math.floor(x * 2)]) break; } return Math.min(d, R);
    }
    function dessiner(t0) {
      if (!vivante) return; requestAnimationFrame(dessiner); if (!M || !etat) return;
      if (!fond || Math.abs(toile.clientWidth * dpr - larg) > 2 || Math.abs(toile.clientHeight * dpr - haut) > 2) preparer(); if (!fond) return;
      var t = performance.now(), dt = Math.min(0.1, (t - (avant || t)) / 1000), je = indice(), i; avant = t; if (je >= 0) avancer(dt, t);
      var P = etat.e.map(function (_, i) { return pos(i); }), W = M.L * k, H = M.H * k, ox, oy, suivi = je;
      if (options.tele || W <= larg && H <= haut) { ox = (larg - W) / 2; oy = (haut - H) / 2; }
      else {
        if (je < 0 || etat.e[je][3] > TERRE) for (i = 0; i < P.length; i++) if (!etat.e[i][3] && !(etat.e[i][4] & CHASSE) && P[i][0] >= 0) { suivi = i; break; }
        var c = suivi >= 0 && P[suivi][0] >= 0 ? P[suivi] : cam || [M.L / 2, M.H / 2]; if (!cam || Math.abs(cam[0] - c[0]) + Math.abs(cam[1] - c[1]) > 8) cam = [c[0], c[1]]; var f = 1 - Math.exp(-dt * 11); cam[0] += (c[0] - cam[0]) * f; cam[1] += (c[1] - cam[1]) * f;
        ox = larg / 2 - cam[0] * k; oy = haut * 0.47 - cam[1] * k; var b1 = 152 * dpr, b2 = 120 * dpr; // l'en-tête et le bouton ne cachent jamais le bord du plan
        ox = W < larg ? (larg - W) / 2 : Math.max(larg - W, Math.min(0, ox)); oy = H < haut - b1 - b2 ? (b1 + haut - b2 - H) / 2 : Math.max(haut - H - b2, Math.min(b1, oy));
      }
      if (t < secoue) { ox += (Math.random() - 0.5) * k * 0.14; oy += (Math.random() - 0.5) * k * 0.14; }
      ox = Math.round(ox); oy = Math.round(oy); function X(x) { return ox + x * k; } function Y(y) { return oy + y * k; } function vu(x, y, m) { return x > -m && y > -m && x < larg + m && y < haut + m; }
      g.fillStyle = '#07080f'; g.fillRect(0, 0, larg, haut); g.drawImage(fond, ox, oy);
      var bat = 0.5 + 0.5 * Math.sin(t / 220), pl = M.plan, ouv = etat.o >= 100;
      var x0 = etat.x || {}, noir = !!x0.l, orage = x0.o;
      function noire(a, b) { if (!noir) return false; for (var s = 0; s < pl.salles.length; s++) { var q = pl.salles[s]; if (a >= q[0] && a < q[0] + q[2] && b >= q[1] && b < q[1] + q[3]) return x0.l.indexOf(s) < 0; } return true; }
      if (x0.k) { rouleau += dt * pl.vTapis * x0.k[0]; pl.tapis.forEach(function (m) { var x = X(m[0]), y = Y(m[1]); if (x < larg && y < haut && x + m[2] * k > 0 && y + m[3] * k > 0) D.tapis(g, x, y, m[2] * k, m[3] * k, k, m[4], rouleau * m[5], x0.k[0] * m[5], x0.k[1] && Math.sin(t / 90) > 0); }); }
      if (x0.h) pl.bouches.forEach(function (b, i) { if (vu(X(b[0]), Y(b[1]), k * 1.5)) D.bouche(g, X(b[0]), Y(b[1]), k, b[2], x0.h[i], t); });
      // la grille de sortie
      var po = pl.porte, gx = X(po[0]), gy = Y(po[1]), gl = po[2] * k, gh = po[3] * k, leve = gh * etat.o / 100, sx = X(po[4] ? 0.75 : M.L - 0.75), sy = Y(po[1] + po[3] / 2);
      if (etat.o > 0) D.eclat(g, gx + gl / 2, sy, k * (2.4 + bat * 0.4), '#ffe08a', 0.35 + 0.4 * etat.o / 100);
      g.fillStyle = etat.o ? '#ffe7a0' : '#10121d'; g.fillRect(gx, gy, gl, gh); g.fillStyle = '#9aa3b5'; for (i = 0; i < 7; i++) { var by = gy + (i + 0.2) * gh / 7; if (by - gy >= leve) g.fillRect(gx, by, gl, gh / 7 * 0.4); } g.fillStyle = ouv ? MENTHE : CORAIL; g.fillRect(po[4] ? gx + gl : gx - k * 0.09, gy, k * 0.09, gh);
      etiquette('SORTIE', po[4] ? sx + k * 0.35 : sx - k * 0.35, gy - k * 0.02, k * 0.26, ENCRE, ouv ? MENTHE : CORAIL);
      // le tableau électrique et ses voyants
      var tx = X(pl.tableau[0]), ty = Y(pl.tableau[1]), H2 = pl.tableau[2] % 2; D.eclat(g, tx, ty, k * 1.5, '#ffd24a', 0.22 + bat * 0.18); for (i = 0; i < M.fusibles; i++) { var q = (i - (M.fusibles - 1) / 2) * k * 0.2; g.fillStyle = i < etat.p ? '#ffe14a' : '#59606f'; g.fillRect(tx + (H2 ? -k * 0.07 : q - k * 0.06), ty + (H2 ? q - k * 0.06 : -k * 0.08), k * (H2 ? 0.14 : 0.12), k * (H2 ? 0.12 : 0.15)); }
      // les coffres
      pl.coffres.forEach(function (c, i) { var x = X(c[0]), y = Y(c[1]); if (!vu(x, y, k)) return; var v = c[2] % 2, l = (v ? 0.5 : 0.8) * k, e = (v ? 0.8 : 0.5) * k, o = etat.c[i] === '1'; if (!o) D.eclat(g, x, y, k * 0.95, ABSINTHE, 0.16 + bat * 0.14); g.fillStyle = '#2a160c'; D.boite(g, x - l / 2, y - e / 2, l, e, k * 0.06); g.fill(); g.fillStyle = o ? '#0d0a10' : '#b2592f'; D.boite(g, x - l / 2 + k * 0.05, y - e / 2 + k * 0.05, l - k * 0.1, e - k * 0.1, k * 0.05); g.fill(); if (!o) { g.fillStyle = '#ffcf5a'; if (v) g.fillRect(x - l / 2, y - k * 0.06, l, k * 0.12); else g.fillRect(x - k * 0.06, y - e / 2, k * 0.12, e); } });
      etat.f.forEach(function (f) { var c = pl.coffres[f[0]], x = X(c[0]), y = Y(c[1]) - k * 0.62; g.fillStyle = ENCRE; D.boite(g, x - k * 0.5, y - k * 0.1, k, k * 0.2, k * 0.1); g.fill(); g.fillStyle = ABSINTHE; D.boite(g, x - k * 0.46, y - k * 0.06, k * 0.92 * f[1] / 100, k * 0.12, k * 0.06); g.fill(); });
      etat.l.forEach(function (l) { var x = X(l[0] / 100), y = Y(l[1] / 100); D.eclat(g, x, y, k * 0.9, '#ffe14a', 0.5 + bat * 0.4); emoji('⚡', x, y, k * 0.5); });
      // ce que voient les zombies
      etat.e.forEach(function (e, i) {
        var R = pl.vues[i], p = P[i]; if (!R || e[3] || !(e[4] & CHASSE) || e[4] & (SONNE | DORT) || p[0] < 0) return; R *= orage === 2 ? 1.5 : noire(p[0], p[1]) ? 0.62 : 1; var x = X(p[0]), y = Y(p[1]); if (!vu(x, y, R * k)) return; var ouvre = e[4] & TRAQUE ? 1.3 : 0.96, N = 16; g.fillStyle = e[4] & TRAQUE ? '#ff3b2e' : e[4] & ALERTE ? '#ff9d2e' : '#ffe9a0'; g.globalAlpha = e[4] & TRAQUE ? 0.3 : e[4] & ALERTE ? 0.26 : 0.15; g.beginPath(); g.moveTo(x, y);
        for (var q = 0; q <= N; q++) { var a = p[2] - ouvre + 2 * ouvre * q / N, d = regard(p[0], p[1], a, R) * k; g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } g.closePath(); g.fill(); g.globalAlpha = 1;
      });
      // les bruits, en ondes
      ondes = ondes.filter(function (o) { return t - o.t < (o.flash ? 350 : 700); }); ondes.forEach(function (o) { var u = (t - o.t) / (o.flash ? 350 : 700); g.globalAlpha = (1 - u) * (o.flash ? 0.6 : 0.5); if (o.flash) { g.fillStyle = '#fff'; rond(g, X(o.x), Y(o.y), o.r * k); g.fill(); } else { g.strokeStyle = o.verre ? '#c8ffd0' : o.r > 5 ? CORAIL : OS; g.lineWidth = k * (o.r > 5 ? 0.09 : 0.045); rond(g, X(o.x), Y(o.y), o.r * k * (0.15 + 0.85 * Math.sqrt(u))); g.stroke(); } g.globalAlpha = 1; });
      // les personnages : à terre dessous, moi au-dessus
      var ordre = P.map(function (_, i) { return i; }).sort(function (a, b) { return (a === je) - (b === je) || (etat.e[b][3] === TERRE) - (etat.e[a][3] === TERRE); }), noms = [];
      ordre.forEach(function (i) {
        var e = etat.e[i], j = M.par[i], f = e[4], x = X(P[i][0]), y = Y(P[i][1]), z = f & CHASSE, r = k * (options.tele ? 0.42 : 0.35) * (j.fleau && z ? 1.35 : 1); if (P[i][0] < 0 || e[3] > TERRE || !vu(x, y, k * 2)) return;
        if (e[3] === TERRE) { // à terre : le temps qui reste, et le secours en cours
          g.fillStyle = 'rgba(140,10,30,.6)'; rond(g, x, y, r * 1.35); g.fill(); g.save(); g.globalAlpha = 0.85; emoji(j.emoji, x, y, r * 1.5); g.restore(); g.lineWidth = k * 0.09; g.strokeStyle = 'rgba(0,0,0,.5)'; rond(g, x, y, r * 1.6); g.stroke(); g.strokeStyle = e[7] > 2 ? MENTHE : CORAIL; g.beginPath(); g.arc(x, y, r * 1.6, -1.571, -1.571 + 6.2832 * (e[7] > 2 ? e[7] : e[8]) / 100); g.stroke(); noms.push([e[7] > 2 ? 'On te relève…' : 'À l’aide, ' + j.nom + ' !', x, y + r * 2.3, e[7] > 2 ? MENTHE : CORAIL]); return;
        }
        if (!j.humain && M.persos[j.perso].geante) { D.geante(g, x, y, r * 1.9, t, f & DORT, P[i][2]); if (f & SONNE) emoji('💫', x, y - r * 2.4, k * 0.4); if (!(f & DORT)) noms.push([j.nom, x, y + r * 2.7, CORAIL]); return; }
        if (f & IVRE) D.eclat(g, x, y, k * 0.9, '#ffb03a', 0.7); if (f & IMMUNE) { g.globalAlpha = 0.6 + 0.4 * Math.sin(t / 60); }
        if (i === je) { g.strokeStyle = OS; g.lineWidth = k * 0.05; rond(g, x, y, r * (1.5 + bat * 0.12)); g.stroke(); }
        D.corps(g, x, y, r, t, { angle: P[i][2], couleur: j.couleur, bouge: i === je && moi.pret ? Math.abs(moi.jx) + Math.abs(moi.jy) > 0.12 : f & BOUGE, court: f & (COURT | BOND | TRAQUE), zombie: z, visage: j.humain }); g.globalAlpha = 1;
        if (j.humain) { g.fillStyle = z ? '#6f9e2f' : ENCRE; rond(g, x, y, r * 0.8); g.fill(); g.lineWidth = k * 0.04; g.strokeStyle = z ? '#c8f07a' : j.couleur; g.stroke(); emoji(j.emoji, x, y, r * 1.12); }
        if (f & FUSIBLE) { emoji('⚡', x + r * 1.15, y - r * 1.05, k * 0.36); } else if (options.tele && e[5] && !z) emoji(M.objets[e[5]].icone, x + r * 1.15, y - r * 1.05, k * 0.3);
        if (f & SONNE) emoji('💫', x, y - r * 1.5, k * 0.36); if (f & MAL) emoji('🥴', x - r * 1.1, y - r * 1.1, k * 0.32);
        if (i === je && !z && etat.moi) { var s = moi.s / 100; if (s < 0.98) { g.lineWidth = k * 0.09; g.strokeStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.arc(x, y, r * 1.85, 0.5, 2.64); g.stroke(); g.strokeStyle = s < 0.35 ? CORAIL : MENTHE; g.beginPath(); g.arc(x, y, r * 1.85, 2.64 - 2.14 * s, 2.64); g.stroke(); } }
        if (i !== je && (j.humain || options.tele)) noms.push([j.humain ? j.nom : j.nom.replace(/^L[ea] /, ''), x, y + r * 1.75, z ? j.humain ? ABSINTHE : '#c9b8dd' : OS, !j.humain]);
      });
      // la vapeur, par-dessus tout le monde
      pl.vapeurs.map(function (v) { return [v[0], v[1], v[2]]; }).concat(etat.b.map(function (b) { return [b[0] / 100, b[1] / 100, b[2] / 100]; })).forEach(function (v, m) { var x = X(v[0]), y = Y(v[1]), R = v[2] * k; if (!vu(x, y, R)) return; for (var q = 0; q < 7; q++) { var a = q * 0.9 + t / 2600 * (q % 2 ? 1 : -1) + m, d = q ? R * 0.42 : 0, r = R * (q ? 0.62 : 0.85); D.eclat(g, x + Math.cos(a) * d, y + Math.sin(a) * d, r * 1.12, q % 3 ? '#e8f4ee' : '#d4f0b0', 0.42); } g.strokeStyle = 'rgba(240,255,240,.35)'; g.lineWidth = k * 0.04; g.setLineDash([k * 0.16, k * 0.2]); rond(g, x, y, R); g.stroke(); g.setLineDash([]); });
      // la nuit : tout s'assombrit, sauf près des vivants, des lampes et de la sortie
      n.globalCompositeOperation = 'source-over'; n.clearRect(0, 0, nuit.width, nuit.height); n.fillStyle = 'rgba(6,8,26,' + (noir ? options.tele ? 0.8 : 0.95 : orage === 2 ? 0.12 : (options.tele ? 0.42 : 0.56) + (orage === 1 ? 0.14 : 0)) + ')'; n.fillRect(0, 0, nuit.width, nuit.height); n.globalCompositeOperation = 'destination-out';
      function torche(x, y, r) { x /= 4; y /= 4; r /= 4; var d = n.createRadialGradient(x, y, 0, x, y, r); d.addColorStop(0, 'rgba(0,0,0,.97)'); d.addColorStop(0.6, 'rgba(0,0,0,.85)'); d.addColorStop(1, 'rgba(0,0,0,0)'); n.fillStyle = d; n.fillRect(x - r, y - r, r * 2, r * 2); }
      function lampe(x, y, r, f) { D.eclat(n, x / 4, y / 4, r / 4, 'rgba(0,0,0,1)', f); }
      pl.salles.forEach(function (s, i) { var a = !noir || x0.l.indexOf(i) >= 0; if (a) lampe(X(s[0] + s[2] / 2), Y(s[1] + s[3] / 2), Math.max(s[2], s[3]) * (noir ? 0.8 : 0.55) * k, noir ? t - allume < 700 && Math.sin(t / 35) > 0 ? 0.3 : 0.95 : 0.5); });
      P.forEach(function (p, i) {
        var e = etat.e[i], z = e[4] & CHASSE; if (p[0] < 0 || e[3] > TERRE) return; if (!noire(p[0], p[1])) return lampe(X(p[0]), Y(p[1]), k * (z ? 1.6 : 4), 0.9); if (z) return i === je ? torche(X(p[0]), Y(p[1]), k * 3.6) : 0;
        torche(X(p[0]), Y(p[1]), k * 2); if (i === je && moi.pret ? moi.court : e[4] & COURT) [[1.4, 1.3], [2.8, 1.8], [4.6, 2.5]].forEach(function (q) { torche(X(p[0] + Math.cos(p[2]) * q[0]), Y(p[1] + Math.sin(p[2]) * q[0]), k * q[1]); });
      }); lampe(tx, ty, k * 2, 0.8); if (etat.o) lampe(sx, sy, k * 3.4, 1); pl.coffres.forEach(function (c, i) { if (etat.c[i] === '0') lampe(X(c[0]), Y(c[1]), k * 1.1, noir ? 0.35 : 0.7); }); if (x0.h && noir) pl.bouches.forEach(function (b) { lampe(X(b[0]), Y(b[1]), k * 1.2, 0.6); });
      g.drawImage(nuit, 0, 0, larg, haut);
      // dans le noir, il ne reste des zombies que leurs yeux
      if (noir) P.forEach(function (p, i) { var e = etat.e[i]; if (p[0] < 0 || e[3] || !(e[4] & CHASSE) || e[4] & DORT || i === je || !noire(p[0], p[1])) return; var x = X(p[0]), y = Y(p[1]), c = Math.cos(p[2]) * k * 0.2, s = Math.sin(p[2]) * k * 0.2; [-1, 1].forEach(function (q) { D.eclat(g, x + c - s * 0.55 * q, y + s + c * 0.55 * q, k * 0.24, e[4] & TRAQUE ? '#ff3b2e' : '#ffe27a', 0.8); g.fillStyle = e[4] & TRAQUE ? '#ff5a4a' : '#fff0a0'; rond(g, x + c - s * 0.55 * q, y + s + c * 0.55 * q, k * 0.065); g.fill(); }); });
      if (orage !== undefined) { // la pluie, puis l'éclair
        g.strokeStyle = 'rgba(190,215,255,.3)'; g.lineWidth = Math.max(1, dpr); g.beginPath(); for (i = 0; i < 60; i++) { var ry = (i * 97.3 + t * (0.9 + (i % 5) * 0.12)) % 1100 / 1100 * (haut + 60) - 30, rx = (i * 211.7 + Math.floor((i * 97.3 + t * (0.9 + (i % 5) * 0.12)) / 1100) * 83) % larg; g.moveTo(rx, ry); g.lineTo(rx - 5 * dpr, ry + 17 * dpr); } g.stroke();
        var fl = t - eclair; if (fl < 900) { g.fillStyle = '#dbe9ff'; g.globalAlpha = Math.max(0, (fl < 90 ? 0.6 : fl < 170 ? 0.12 : 0.42) * (1 - fl / 900)); g.fillRect(0, 0, larg, haut); g.globalAlpha = 1; }
      }
      noms.forEach(function (q) { etiquette(q[0].length > 22 ? q[0].slice(0, 21) + '…' : q[0], q[1], q[2], k * (options.tele ? q[4] ? 0.2 : 0.3 : 0.25), ENCRE, q[3]); });
      bulles = bulles.filter(function (b) { return t - b.t < 1600; }); bulles.forEach(function (b) { var u = (t - b.t) / 1600; g.globalAlpha = Math.min(1, 2 - u * 2); g.font = '800 ' + k * b.k * (options.tele ? 1.15 : 0.9) + 'px Bricolage, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = k * 0.1; g.strokeStyle = ENCRE; g.lineJoin = 'round'; var y = Y(b.y) - k * (0.7 + u * 0.8), l = g.measureText(b.texte).width / 2 + k * 0.1, x = Math.max(l, Math.min(larg - l, X(b.x))); g.strokeText(b.texte, x, y); g.fillStyle = b.c; g.fillText(b.texte, x, y); g.globalAlpha = 1; });
      if (!options.tele) { fleches(X, Y, je, P, sx, sy, tx, ty, t); plan(P, je, bat); }
    }
    // Au bord de l'écran : ce qui compte maintenant. Un zombie n'a que son oreille : il voit d'où viennent les bruits.
    function fleches(X, Y, je, P, sx, sy, tx, ty, t) {
      if (je < 0 || S.phase !== 'jeu') return; var e = etat.e[je], buts = []; if (e[3]) return;
      if (e[4] & CHASSE) bruits.forEach(function (b) { if (t - b.t < 2500) buts.push([X(b.x), Y(b.y), '👂', CORAIL]); });
      else {
        etat.e.forEach(function (x, i) { if (x[3] === TERRE) buts.push([X(P[i][0]), Y(P[i][1]), '🆘', CORAIL]); }); if (etat.o > 0) buts.push([sx, sy, '🚪', MENTHE]); else { if (e[4] & FUSIBLE) buts.push([tx, ty, '🔌', BEURRE]); etat.l.forEach(function (l) { buts.push([X(l[0] / 100), Y(l[1] / 100), '⚡', BEURRE]); });
          if (!buts.length && etat.p < M.fusibles) { var m = null, dm = 1e9; M.plan.coffres.forEach(function (c, i) { if (etat.c[i] === '1') return; var d = Math.abs(c[0] - P[je][0]) + Math.abs(c[1] - P[je][1]); if (d < dm) { dm = d; m = c; } }); if (m) buts.push([X(m[0]), Y(m[1]), '🧰', ABSINTHE]); } }
      }
      var m = 34 * dpr, hautLibre = 150 * dpr, basLibre = haut - 128 * dpr, my = (hautLibre + basLibre) / 2; buts.forEach(function (b) {
        var x = b[0], y = b[1]; if (x > m / 2 && y > hautLibre && x < larg - m / 2 && y < basLibre) return; var dx = x - larg / 2, dy = y - my, u = Math.min((larg / 2 - m) / Math.abs(dx || 1e-6), ((basLibre - hautLibre) / 2 - m / 2) / Math.abs(dy || 1e-6)), ax = larg / 2 + dx * u, ay = my + dy * u, a = Math.atan2(dy, dx), z = 20 * dpr;
        g.fillStyle = b[3]; rond(g, ax, ay, z); g.fill(); g.beginPath(); g.moveTo(ax + Math.cos(a) * z * 1.55, ay + Math.sin(a) * z * 1.55); g.lineTo(ax + Math.cos(a + 0.55) * z, ay + Math.sin(a + 0.55) * z); g.lineTo(ax + Math.cos(a - 0.55) * z, ay + Math.sin(a - 0.55) * z); g.fill(); emoji(b[2], ax, ay, 22 * dpr);
      });
    }
    function allumee(p) { return M.plan.salles.some(function (s, i) { return etat.x.l.indexOf(i) >= 0 && p[0] >= s[0] && p[0] < s[0] + s[2] && p[1] >= s[1] && p[1] < s[1] + s[3]; }); }
    function plan(P, je, bat) {
      var x = mini.getContext('2d'), q = mini.k, pl = M.plan; if (!q) return; x.clearRect(0, 0, mini.width, mini.height); x.drawImage(mini.fond, 0, 0); function point(a, b, r, c) { x.fillStyle = c; rond(x, a * q, b * q, r * q); x.fill(); }
      point(pl.porte[4] ? 0.5 : M.L - 0.5, pl.porte[1] + 1, 0.7 + (etat.o >= 100 ? bat * 0.5 : 0), etat.o >= 100 ? MENTHE : CORAIL); point(pl.tableau[0], pl.tableau[1], 0.6, BEURRE); pl.coffres.forEach(function (c, i) { if (etat.c[i] === '0') point(c[0], c[1], 0.38, ABSINTHE); }); etat.l.forEach(function (l) { point(l[0] / 100, l[1] / 100, 0.6, '#ffe14a'); });
      var suisZ = je >= 0 && etat.e[je][4] & CHASSE; etat.e.forEach(function (e, i) { if (e[3] > TERRE || P[i][0] < 0) return; var z = e[4] & CHASSE; if (suisZ && !z && !(etat.x && etat.x.o === 2)) return; if (z && !suisZ && etat.x && etat.x.l && !allumee(P[i])) return; if (i === je) point(P[i][0], P[i][1], 0.95, OS); point(P[i][0], P[i][1], e[4] & DORT ? 0.9 : 0.62, e[4] & DORT ? '#5fae3f' : z ? '#ff5a5a' : e[3] ? '#a01530' : M.par[i].couleur); });
    }
    requestAnimationFrame(dessiner);
    return { el: toile, mini: mini, charger: charger, recevoir: recevoir, etat: function () { return etat; }, moi: indice, monde: function () { return M; },
      commander: function (x, y) { moi.jx = x; moi.jy = y; }, envoye: function (num) { moi.envois[num] = performance.now(); delete moi.envois[num - 60]; }, fin: function () { vivante = false; }, mesure: function () { return { retard: Math.round(retard), cadres: cadres.length, x: moi.x, y: moi.y, ecart: Math.sqrt(moi.ex * moi.ex + moi.ey * moi.ey), pret: moi.pret }; } };
  }

  // En pleine manche, plus rien depuis 3 secondes alors que la connexion semble ouverte : on la relance.
  function veilleur(lire) {
    var vu = Date.now(), m = setInterval(function () { var s = lire(); if (s.phase !== 'jeu' || s.pause || document.hidden) { vu = Date.now(); return; } if (Date.now() - vu > 3000) { vu = Date.now() + 2000; if (window.LAIP_reconnecter) window.LAIP_reconnecter(); } }, 500);
    return { vu: function () { vu = Math.max(vu, Date.now()); }, fin: function () { clearInterval(m); } };
  }

  // ---------- morceaux communs ----------
  function image(n) { return h('div.zo-affiche', { svg: D.affiche(n && n.cle) }); }
  // Le niveau, présenté avant d'y entrer. « rang » vaut 0 pour une Nuit folle, qui en mélange deux.
  function titre(n) { return h('p.zo-lieu', {}, h('span', {}, n.icone), h('b', {}, n.nom), n.rang ? h('small', {}, 'Lieu ' + n.rang + ' sur ' + n.sur) : null); }
  function variante(m) { return m.variante ? h('p.zo-variante', {}, h('b', {}, m.variante.icone + ' ' + m.variante.nom + '.'), ' ' + m.variante.texte) : null; }
  function nouveaute(n, z) { return [z ? n.zombie : n.texte, z ? n.zombie2 : n.texte2].filter(Boolean).map(function (x) { return h('p.zo-nouveau', {}, x); }); }
  function legende(o) { return h('ul.zo-legende', {}, Object.keys(o).map(function (q) { return h('li', {}, h('span', {}, o[q].icone), h('span', {}, h('b', {}, o[q].nom), h('small', {}, o[q].texte))); })); }
  function etapes() { return h('ol.zo-etapes', {}, [['🧰', 'Fouillez', 'Restez près d’un coffre. Certains cachent un fusible, d’autres un objet, deux font du bruit.'], ['🔌', 'Rallumez', 'Portez les fusibles au tableau électrique. Il gronde, les zombies l’entendent.'], ['🚪', 'Sortez', 'Quand tout est branché, la grille s’ouvre. Filez.']].map(function (e) { return h('li', {}, h('span', {}, e[0]), h('div', {}, h('b', {}, e[1]), h('small', {}, e[2]))); })); }
  function resultats(s) {
    var L = s.resultat.lignes; return h('ul.resultats', {}, s.joueurs.filter(function (j) { return L[j.id]; }).sort(function (a, b) { return (L[a.id].place || 99) - (L[b.id].place || 99); }).map(function (j) { var l = L[j.id], teinte = l.place && l.place < 4 ? '.or' + l.place : l.ok ? '.gagne' : l.camp ? '.perd' : '';
      return h('li' + teinte + (s.moi && s.moi.id === j.id ? '.toi' : ''), {}, h('span.badge', {}, l.place || '·'), jetonJoueur(j), h('b', {}, j.nom, h('span.zo-issue', {}, !l.camp ? '' : l.camp === 'zombie' ? ' 🧟' : l.ok ? ' 🚪' : ' 🩸')), h('span.detail', {}, l.texte), h('span.gain' + (l.ok ? '.plus' : ''), {}, '+' + l.points, h('small', {}, 'total ' + j.pos))); }));
  }
  function verres(s) { return s.verres.length ? h('div.verres', {}, s.verres.map(function (v) { var j = s.joueurs.filter(function (x) { return x.id === v.id; })[0]; return j ? h('div.verre' + (v.boit ? '' : '.gage'), {}, h('span.icone', {}, v.boit ? '🍺' : '🎭'), jetonJoueur(j), h('div', {}, h('b', {}, v.boit ? j.nom + ' boit ' + v.texte : j.nom), h('span', {}, v.boit ? v.motif : v.texte))) : null; })) : null; }
  function podium(s) { var g = s.classement.filter(function (c) { return c.place === 1; }); return h('div.podium', {}, h('h1', {}, g.map(function (c) { return c.nom; }).join(' et ') + (g.length > 1 ? ' remportent' : ' remporte') + ' la nuit'), h('ol', {}, s.classement.map(function (c) { return h('li.place' + c.place, {}, h('b.rang-n', {}, c.place), h('span.gros', {}, c.emoji), h('div', {}, h('b', {}, c.nom), h('small', {}, c.lecon || 'joueur IA')), h('span.gain', {}, c.pos + ' pts')); }))); }
  function compteur(p, total) { var l = []; for (var i = 0; i < total; i++) l.push(h('i' + (i < p ? '.oui' : ''), {}, '⚡')); return l; }

  // ---------- téléphone ----------
  function telephone(s0, live, outils) {
    var moi = outils.moi, sc = Scene({ moi: moi.id, seul: !live.teles }), S = s0, num = Date.now() % 1e9, cle = null, signe = null, doigt = null, touches = {}, cmd = [0, 0], dit = [0, 0], ditA = 0, enVol = 0;
    var fus = h('div.zo-fus'), statut = h('b.zo-statut'), action = h('button.zo-action', { type: 'button', 'aria-label': 'Utiliser' }), voile = h('div.zo-voile'), conseil = h('p.zo-conseil'), humeur = h('div.zo-humeurs'), manche = h('div.zo-manche', {}, h('i')), guide = h('div.zo-manche.zo-guide', {}, h('i'));
    var el = h('main.zo-tel', {}, sc.el, Social.pave(moi, 'Un cercle apparaît sous ton pouce : dedans tu marches, dehors tu cours').el, h('header.barre', {}, fus, statut, Pause.bouton(), h('button.croix', { type: 'button', 'aria-label': 'Menu de la partie', onclick: menu }, '≡')), sablier(), sc.mini, h('div.zo-cote', {}, conseil, humeur), guide, manche, action, voile);
    // Le joystick naît sous le doigt, n'importe où. Dans le cercle on marche sans bruit, en dehors on court. Sa taille est dans la feuille de style.
    var R = 90;
    function commander(x, y) { cmd = [x, y]; sc.commander(x, y); envoyer(); }
    // On n'envoie que ce qui change, 20 fois par seconde au plus, et jamais plus de deux messages en route : le Wi-Fi ne s'engorge pas.
    function envoyer(force) {
      if (S.phase !== 'jeu' || S.pause) return; var t = performance.now(), stop = !cmd[0] && !cmd[1], change = Math.abs(cmd[0] - dit[0]) + Math.abs(cmd[1] - dit[1]) > 0.04 || stop && (dit[0] || dit[1]);
      if (!force && (!change || !stop && t - ditA < 50) || enVol >= (stop ? 4 : 2)) return;
      dit = cmd.slice(); ditA = t; num++; sc.envoye(num); enVol++; function fini() { enVol--; } api('/api/action', { type: 'jeu', v: { x: Math.round(cmd[0] * 100), y: Math.round(cmd[1] * 100), n: num } }).then(fini, fini);
    }
    var horloge = setInterval(function () { envoyer((cmd[0] || cmd[1]) && performance.now() - ditA > 400); }, 25);
    function placer(e, x, y) { e.style.left = x + 'px'; e.style.top = y + 'px'; }
    function bas(e) { if (doigt || S.phase !== 'jeu' || e.target.closest && e.target.closest('button, .zo-voile')) return; e.preventDefault(); doigt = { id: e.pointerId, x: e.clientX, y: e.clientY, court: false }; R = manche.offsetWidth / 2; var r = el.getBoundingClientRect(); placer(manche, doigt.x - r.left, doigt.y - r.top); manche.firstChild.style.transform = ''; manche.classList.add('la'); el.classList.add('tient'); guide.classList.add('vu'); }
    function bouge(e) {
      if (!doigt || e.pointerId !== doigt.id) return; e.preventDefault(); var x = e.clientX - doigt.x, y = e.clientY - doigt.y, d = Math.sqrt(x * x + y * y), r = el.getBoundingClientRect();
      if (d > R * 1.25) { doigt.x += x * (1 - R * 1.25 / d); doigt.y += y * (1 - R * 1.25 / d); placer(manche, doigt.x - r.left, doigt.y - r.top); x = e.clientX - doigt.x; y = e.clientY - doigt.y; d = R * 1.25; } // le joystick suit le doigt qui déborde
      var q = C.pousser(d, R, Math.min(e.clientX - r.left, r.right - e.clientX, e.clientY - r.top, r.bottom - e.clientY), doigt.court);
      if (q.court && !doigt.court) Effets.vibrer(15); doigt.court = q.court; manche.firstChild.style.transform = 'translate(' + x + 'px,' + y + 'px)'; manche.classList.toggle('court', q.court); commander(d ? x / d * q.m : 0, d ? y / d * q.m : 0);
    }
    function leve(e) { if (!doigt || e.pointerId !== doigt.id) return; arreter(true); }
    var DIR = { ArrowUp: [0, -1], ArrowRight: [1, 0], ArrowDown: [0, 1], ArrowLeft: [-1, 0], z: [0, -1], w: [0, -1], d: [1, 0], s: [0, 1], q: [-1, 0], a: [-1, 0] };
    function touche(e) { var c = e.key.length === 1 ? e.key.toLowerCase() : e.key; if (S.phase !== 'jeu') return; if (DIR[c]) { e.preventDefault(); if (!e.repeat) { touches[c] = 1; lent = e.shiftKey; aller(); } } else if (c === ' ') { e.preventDefault(); if (!e.repeat) utiliser(); } else if (c === 'Shift') { lent = true; aller(); } }
    var lent = false; function aller() { var x = 0, y = 0; for (var c in touches) if (touches[c]) { x += DIR[c][0]; y += DIR[c][1]; } var d = Math.sqrt(x * x + y * y) || 1, v = lent ? 0.68 : 1; commander(x / d * v, y / d * v); }
    function lache(e) { var c = e.key.length === 1 ? e.key.toLowerCase() : e.key; if (DIR[c]) { touches[c] = 0; aller(); } else if (c === 'Shift') { lent = false; aller(); } }
    function arreter(garde) { if (garde !== true) touches = {}; el.classList.remove('tient'); doigt = null; manche.classList.remove('la', 'court'); commander(0, 0); }
    function utiliser() { if (S.phase === 'jeu') geste({ u: 1 }); }
    if (window.PointerEvent) { el.addEventListener('pointerdown', bas); window.addEventListener('pointermove', bouge, { passive: false }); window.addEventListener('pointerup', leve); window.addEventListener('pointercancel', leve); action.addEventListener('pointerdown', function (e) { e.preventDefault(); utiliser(); }); } else action.addEventListener('click', utiliser);
    // Safari défile ou zoome parfois malgré touch-action : on l'en empêche pendant le jeu.
    function fige(e) { if (S.phase === 'jeu' && !(e.target.closest && e.target.closest('.zo-voile, .voile')) && e.cancelable) e.preventDefault(); } el.addEventListener('touchmove', fige, { passive: false });
    window.addEventListener('keydown', touche); window.addEventListener('keyup', lache); window.addEventListener('blur', arreter);
    function menu() {
      var hote = S.hote === moi.id, m = S.monde; outils.feuille('La partie', h('div', {}, etapes(), m ? [variante(m), titre(m.niveau), nouveaute(m.niveau, S.moi && S.moi.camp === 'zombie'), h('b', {}, 'L’équipe de nuit'), m.persos.filter(function (p, i) { return m.entites.some(function (e) { return !e.humain && e.perso === i; }); }).map(function (p) { return h('p', {}, h('b', { style: 'color:' + p.couleur }, p.nom), ' ', p.texte + '.'); }), h('b', {}, 'Les objets'), legende(m.objets)] : null, hote ? outils.ambiance(S.options, function (q) { return function (v) { var a = { type: 'regler' }; a[q] = v; agir(a); }; }) : null,
        h('div.rang', {}, hote ? h('button.secondaire', { type: 'button', onclick: function () { outils.fermer(); agir({ type: 'terminer' }); } }, 'Finir maintenant') : null, h('button.lien', { type: 'button', onclick: function () { outils.fermer(); agir({ type: 'quitter' }); } }, 'Quitter la partie'))));
    }
    function pret(t) { return h('button.principal', { type: 'button', onclick: function (e) { e.currentTarget.disabled = true; if (!Son.actif && !live.teles) Son.ouvrir(true); agir({ type: 'pret' }); } }, t); }
    function couvrir() {
      var z = S.moi && S.moi.camp === 'zombie'; if (S.pause) return h('div.zo-carte', {}, h('h1', {}, 'Pause'), h('p', {}, 'Touche « Reprendre » quand tout le monde est prêt.'));
      if (S.phase === 'annonce') return h('div.zo-carte' + (z ? '.zombie' : ''), {}, S.monde ? image(S.monde.niveau) : null, S.monde ? titre(S.monde.niveau) : null, h('h1', {}, z ? S.monde && S.monde.variante.cle === 'fleau' ? '👹 Tu es le Fléau' : '🧟 Tu es zombie' : '🏃 Tu t’évades'), S.monde ? variante(S.monde) : null, S.monde ? nouveaute(S.monde.niveau, z) : null,
        S.manche > 1 ? null : z ? h('p', {}, 'Mords les fuyards avant qu’ils ne sortent. Les flèches 👂 montrent d’où vient le bruit. Le bouton te fait bondir.') : S.manche === 1 ? etapes() : null,
        S.manche > 1 ? null : h('p.zo-geste', {}, h('span', {}, '👆'), z ? 'Pose ton pouce n’importe où et pousse dans la direction voulue.' : 'Pose ton pouce n’importe où. Un cercle apparaît. Dedans, tu marches en silence. Dès que tu en sors, tu cours, et on t’entend.'), pret('Prêt'));
      if (S.phase === 'bilan') return h('div.zo-carte.' + (S.resultat.gagne ? 'gagne' : 'perdu'), {}, h('p.categorie', {}, 'Manche ' + S.manche + ' sur ' + S.total), h('h1', {}, S.resultat.titre), resultats(S), h('p', {}, S.resultat.sousTitre), pret(S.manche < S.total ? 'Manche suivante' : 'Voir le podium'));
      if (S.phase === 'fin') return h('div.zo-carte', {}, podium(S), S.hote === moi.id ? h('button.principal', { type: 'button', onclick: function () { agir({ type: 'rejouer' }); } }, 'Rejouer') : h('p.attente', {}, 'L’hôte peut relancer une partie.'), h('button.lien', { type: 'button', onclick: function () { agir({ type: 'quitter' }); } }, 'Retour au hall')); return null;
    }
    // La pénalité prend tout l'écran. Une gorgée peut toujours devenir un gage.
    var vues = {}, plein = null;
    function trinquer() {
      var v = S.phase === 'bilan' && S.verres.filter(function (x) { return x.id === moi.id && !vues[x.n]; })[0]; if (plein && v && plein.n === v.n) return; if (plein) { plein.remove(); plein = null; } if (!v) return; function fini() { vues[v.n] = 1; if (plein) plein.remove(); plein = null; }
      plein = h('div.plein' + (v.boit ? '' : '.gage'), { role: 'alertdialog', 'aria-label': 'Pénalité' }, h('div.icone-plein', {}, v.boit ? '🍺' : '🎭'), h('h1', {}, v.boit ? 'Bois ' + v.texte : 'Ton gage'), v.boit ? null : h('p.gros-gage', {}, v.texte), h('p', {}, v.motif.charAt(0).toUpperCase() + v.motif.slice(1)), v.boit ? h('p', {}, v.compte + ' sur ' + S.plafond + ' au plus par partie') : null, h('button.principal', { type: 'button', onclick: fini }, 'C’est fait'), v.boit ? h('button.lien', { type: 'button', onclick: function () { agir({ type: 'echanger', n: v.n }); fini(); } }, 'Plutôt un gage') : null);
      plein.n = v.n; document.body.appendChild(plein); Effets.vibrer([200, 80, 200]);
    }
    function mienne() { var t = sc.etat(), i = sc.moi(); return i >= 0 && t ? t.e[i] : null; }
    function situer() { var e = mienne(), l = S.resultat && S.resultat.lignes[moi.id]; document.body.setAttribute('data-etat', S.pause ? 'attend' : S.phase === 'jeu' ? !e ? 'regarde' : e[3] === TERRE || e[3] === PERDU ? 'perd' : e[3] === SAUVE ? 'gagne' : 'joue' : l && l.camp ? l.ok ? 'gagne' : 'perd' : 'attend'); }
    // Une phrase dit toujours quoi faire maintenant.
    function conseiller() {
      var t = sc.etat(), e = mienne(), m = S.monde; if (!t || !m || S.phase !== 'jeu') return ''; if (!e) return 'Tu joueras à la prochaine manche'; if (e[3] === SAUVE) return 'Tu es dehors. Encourage les autres.'; if (e[3] === PERDU) return 'La distillerie te garde. Attends la prochaine manche.'; if (e[3] === TERRE) return e[7] > 2 ? 'Tiens bon, on te relève' : 'Mordu ! Quelqu’un doit rester près de toi' + (m.contagion ? ', vite' : '');
      if (e[4] & CHASSE) return e[4] & SONNE ? 'Sonné…' : 'Mords les fuyards'; if (t.o >= 100) return 'La grille est ouverte, sors !'; if (t.o > 0) return 'La grille se lève, cours-y'; if (e[4] & FUSIBLE) return 'Porte le fusible au tableau 🔌'; if (t.e.some(function (x) { return x[3] === TERRE; })) return 'Relève l’ami à terre : reste près de lui'; if (t.l.length) return 'Ramasse le fusible tombé ⚡'; var portes = t.e.filter(function (x) { return x[4] & FUSIBLE; }).length; return t.p + portes >= m.fusibles ? 'Protège celui qui porte le fusible' : 'Fouille les coffres 🧰';
    }
    function bouton() {
      var e = mienne(), q, texte, actif = false; if (!e || e[3]) { q = 'x'; texte = null; } else if (e[4] & CHASSE) { q = 'z' + e[7]; actif = !e[7]; texte = ['💨', e[7] ? e[7] + ' s' : 'Bondir']; } else { q = 'f' + e[5]; actif = !!e[5] && e[5] !== 'antidote'; texte = e[5] && S.monde ? [S.monde.objets[e[5]].icone, e[5] === 'antidote' ? 'Agit seul' : S.monde.objets[e[5]].nom] : ['·', 'Rien en main']; }
      var c = conseiller(); if (conseil.n !== c) { conseil.n = c; conseil.textContent = c; conseil.style.display = c ? '' : 'none'; situer(); }
      if (q === signe) return; signe = q; situer(); action.style.display = texte ? '' : 'none'; action.classList.toggle('actif', actif); if (texte) remplir(action, h('span.gros', {}, texte[0]), h('small', {}, texte[1]));
    }
    function compte(t) { if (S.monde && fus.n !== t.p + '/' + S.monde.fusibles) { fus.n = t.p + '/' + S.monde.fusibles; remplir(fus, compteur(t.p, S.monde.fusibles)); } }
    var garde = veilleur(function () { return S; });
    return { el: el, scene: sc, trame: function (t) { garde.vu(); sc.recevoir(t); if (t.raz) return; compte(t); var e = mienne(); afficherHumeurs(humeur, t, e && e[4] & CHASSE, S.monde ? S.monde.plan.salles.length : 0); if (e) statut.textContent = e[6] + ' pts'; bouton(); },
      fin: function () { sc.fin(); garde.fin(); clearInterval(horloge); outils.fermer(); if (plein) plein.remove(); document.body.removeAttribute('data-etat'); window.removeEventListener('pointermove', bouge); window.removeEventListener('pointerup', leve); window.removeEventListener('pointercancel', leve); window.removeEventListener('keydown', touche); window.removeEventListener('keyup', lache); window.removeEventListener('blur', arreter); },
      maj: function (s) {
        S = s; sc.charger(s); var q = s.phase + s.cle + s.pause + (s.phase === 'fin' ? JSON.stringify(s.classement) : ''); if (q !== cle) { cle = q; signe = null; arreter(); dit = [0, 0]; var c = couvrir(); voile.style.display = c ? '' : 'none'; remplir(voile, c); voile.scrollTop = 0; guide.classList.toggle('vu', s.phase !== 'jeu'); if (s.monde) compte(s.monde.trame); if (s.phase !== 'jeu') { humeur.q = null; remplir(humeur, []); } bouton(); }
        el.classList.toggle('repos', !s.monde); trinquer(); situer();
      } };
  }

  // ---------- télé ----------
  function tele(s0) {
    var S = s0, fus = h('div.zo-fus'), dit = h('p.dit'), liste = h('div.zo-joueurs'), humeur = h('div.zo-humeurs'), voile = h('div.zone'), cle = null, crie = null;
    var sc = Scene({ tele: true, quand: function (type, P, v) {
      var t = { ouverte: 'La grille est ouverte, sortez !', mordu: P && P.nom + ' est mordu !', releve: P && P.nom + ' se relève !', change: P && P.nom + ' est devenu zombie !', sauve: P && P.nom + ' est dehors !', branche: v[2] === (S.monde || {}).fusibles ? 'La grille se lève !' : 'Fusible branché, ' + v[2] + ' sur ' + (S.monde || {}).fusibles, piege: 'Quel vacarme…', renfort: 'Un zombie de plus !', reveil: 'La Dame-Jeanne est debout !', dodo: 'Elle se rendort…', tube: P && P.nom + ' prend le conduit', orage: v[2] === 1 ? 'Ça gronde…' : v[2] === 3 ? 'Tonnerre : courez !' : null }[type]; if (!t) return;
      dit.textContent = t; dit.classList.remove('zo-crie'); void dit.offsetWidth; dit.classList.add('zo-crie'); clearTimeout(crie); crie = setTimeout(function () { dit.textContent = ''; }, 3500); if (S.options.voix && ['ouverte', 'mordu', 'change', 'reveil'].indexOf(type) >= 0) Voix.dire(t, type === 'change');
    } });
    function qui(l) { return h('p.zo-qui', {}, l.map(function (j) { return h('span', {}, jetonJoueur(j), h('b', {}, j.nom)); })); }
    function carte() {
      if (S.phase === 'annonce') { var z = S.joueurs.filter(function (j) { return j.camp === 'zombie'; }), f = S.joueurs.filter(function (j) { return j.camp !== 'zombie'; }), ia = S.monde.entites.filter(function (e) { return !e.humain; });
        return h('div.scene.zo-annonce', { style: '--f:' + ABSINTHE }, h('div.zo-haut', {}, image(S.monde.niveau), h('div', {}, h('p.categorie', {}, 'Manche ' + S.manche + ' sur ' + S.total), titre(S.monde.niveau), S.monde.niveau.effets.length > 1 ? nouveaute(S.monde.niveau) : h('h1', {}, S.recit), variante(S.monde))), S.manche === 1 ? etapes() : null, h('div.zo-camps', {}, h('div', {}, h('h2', {}, '🏃 Fuyards'), qui(f)), h('div', {}, h('h2', {}, '🧟 L’équipe de nuit'), z.length ? qui(z) : null, ia.length ? h('p.zo-qui', {}, ia.map(function (e) { var p = S.monde.persos[e.perso]; return h('span', {}, h('i', { style: 'background:' + p.couleur }), h('span', {}, h('b', {}, p.nom), h('small', {}, p.texte))); })) : null))); }
      if (S.phase === 'bilan') return h('div.scene.bilan', { style: '--f:' + (S.resultat.gagne ? MENTHE : CORAIL) }, h('p.categorie', {}, 'Manche ' + S.manche + ' sur ' + S.total), h('h1', {}, S.resultat.titre), verres(S), resultats(S), h('p.consigne', {}, S.resultat.sousTitre));
      if (S.phase === 'fin') return h('div.scene', { style: '--f:' + BEURRE }, podium(S)); return null;
    }
    var garde = veilleur(function () { return S; });
    return { el: h('div.tv.zo-tv', {}, h('header', {}, h('b.logo', {}, 'LAIP'), fus, dit, sablier()), h('div.zo-plan', {}, sc.el), h('aside', {}, humeur, liste), voile), scene: sc,
      trame: function (t) { garde.vu(); sc.recevoir(t); if (t.raz || !S.monde) return; afficherHumeurs(humeur, t, false, S.monde.plan.salles.length); if (fus.n !== t.p) { fus.n = t.p; remplir(fus, compteur(t.p, S.monde.fusibles)); } t.e.forEach(function (e, i) { var x = liste['p' + i]; if (x && x.v !== e[6]) { x.v = e[6]; x.textContent = x.base + e[6]; } }); },
      fin: function () { sc.fin(); garde.fin(); clearTimeout(crie); },
      maj: function (s) {
        S = s; sc.charger(s); if (s.monde) { fus.n = s.monde.trame.p; remplir(fus, compteur(fus.n, s.monde.fusibles)); }
        remplir(liste, s.joueurs.map(function (j) { var i = -1; if (s.monde) s.monde.entites.forEach(function (e, q) { if (e.id === j.id) i = q; }); var e = i >= 0 ? s.monde.trame.e[i] : null, p = h('small', {}, j.pos + (e ? e[6] : 0)); if (i >= 0) { p.base = j.pos; p.v = e[6]; liste['p' + i] = p; }
          return h('p' + (e && (e[3] === TERRE || e[3] === PERDU) ? '.pris' : e && e[3] === SAUVE ? '.sauve' : ''), {}, jetonJoueur(j), h('span', {}, h('b', {}, j.nom), p), h('span.zo-etat', {}, !e ? '' : e[3] === TERRE ? '🆘' : e[3] === PERDU ? '🩸' : e[3] === SAUVE ? '🚪' : e[4] & CHASSE ? '🧟' : '')); }));
        if (s.pause) dit.textContent = 'Pause'; else if (dit.textContent === 'Pause') dit.textContent = ''; var q = s.phase + s.cle + JSON.stringify(s.phase === 'fin' ? s.classement : s.verres); if (q !== cle) { cle = q; remplir(voile, carte()); }
      } };
  }

  // ---------- salle d'attente ----------
  function attente(s, moi, rang, regler) {
    var hote = s.hote === moi.id, r = s.fuite, z = s.joueurs.filter(function (j) { return j.camp === 'zombie'; }).length, i, n = [];
    for (i = 1; i <= Math.max(1, s.places); i++) n.push({ v: i, t: String(i) });
    function camp(j) { return h('div.zo-camp', {}, jetonJoueur(j), h('b', {}, j.nom), h('div.segments', { role: 'group' }, [['fuyard', '🏃 Fuit'], ['zombie', '🧟 Zombie']].map(function (c) { return h('button', { type: 'button', 'aria-pressed': String(j.camp === c[0]), onclick: function () { geste({ camp: c[0], id: j.id }); } }, c[1]); }))); }
    var P = { nuit: 'Un lieu différent à chaque manche, dans l’ordre. Prochain : ' + s.lieux[s.suite].icone + ' ' + s.lieux[s.suite].nom + '.', surprise: 'Un lieu tiré au sort à chaque manche, sans répétition.', folle: 'Deux nouveautés mélangées à chaque manche. Pour ceux qui connaissent déjà les lieux.', fixe: 'Le même lieu toute la partie.' };
    var mo = s.modes.filter(function (m) { return m.cle === r.chasse; })[0];
    return h('div', {}, h('label', {}, 'Le mode'), hote ? rang(s.modes.map(function (m) { return { v: m.cle, t: m.icone + ' ' + m.nom }; }), r.chasse, regler('chasse')) : null, h('p.note', {}, (hote ? '' : mo.icone + ' ' + mo.nom + '. ') + mo.texte + ' Si vous perdez trop, le jeu s’adoucit.'),
      hote ? [h('label', {}, 'Les lieux'), rang([{ v: 'nuit', t: '🌙 La grande nuit' }, { v: 'surprise', t: '🎁 Surprise' }, { v: 'folle', t: '🤪 Nuit folle' }, { v: 'fixe', t: '📍 Un seul' }], r.parcours, regler('parcours'))] : null, h('p.note', {}, P[r.parcours]),
      r.parcours === 'fixe' ? hote ? rang(s.lieux.map(function (l) { return { v: l.cle, t: l.icone + ' ' + l.nom }; }), r.lieu, regler('lieu')) : h('p.note', {}, s.lieux.filter(function (l) { return l.cle === r.lieu; })[0].nom) : null, hote ? [h('label', {}, 'Les camps'), rang([{ v: 'choix', t: '✋ On choisit' }, { v: 'hasard', t: '🎲 Au hasard' }], r.mode, regler('mode'))] : null,
      !s.places ? h('p.note', {}, 'Les zombies sont joués par l’ordinateur. À partir de 3 joueurs, un humain peut prendre la place de l’un d’eux.')
        : r.mode === 'hasard' ? [h('p.note', {}, 'Les zombies sont tirés au sort à chaque manche. Ceux qui l’ont le moins été passent d’abord.'), hote ? [h('label', {}, 'Zombies humains par manche'), rang(n, Math.min(r.tires, s.places), regler('tires'))] : h('p.note', {}, Math.min(r.tires, s.places) + ' par manche.')]
          : [h('p.note', {}, z + ' zombie' + (z > 1 ? 's' : '') + ' sur ' + s.places + ' possible' + (s.places > 1 ? 's' : '') + '. Chaque humain prend la place d’un zombie IA. ' + (hote ? 'Chacun choisit sur son téléphone, tu peux tout changer ici.' : 'L’hôte peut changer les camps.')), h('div', {}, s.joueurs.filter(function (j) { return hote || j.id === moi.id; }).map(camp))],
      hote ? [h('label', {}, 'Si personne ne relève un mordu'), rang([{ v: true, t: 'Il devient zombie' }, { v: false, t: 'Il est éliminé' }], r.contagion, regler('contagion')), h('label', {}, 'Manches'), rang([{ v: 1, t: '1' }, { v: 3, t: '3' }, { v: 5, t: '5' }, { v: 6, t: '6, tous les lieux' }], r.tours, regler('tours'))] : null);
  }
  return { icone: '🧟', affiche: D.affiche, depart: 'Entrer dans la distillerie', duree: 'Temps par manche', trinque: 'À chaque manche, ceux qui restent dedans trinquent, et les zombies aussi si trop de fuyards s’échappent.', signature: function (s) { return [s.fuite, s.suite, s.places, s.joueurs.map(function (j) { return [j.id, j.camp]; })]; }, etiquette: function (j, s) { return (s.fuite.mode === 'hasard' && s.places ? '🎲 au hasard' : j.camp === 'zombie' ? '🧟 zombie' : '🏃 fuyard') + (j.bot ? ', IA' : j.id === s.hote ? ', hôte' : ''); }, attente: attente, telephone: telephone, tele: tele };
})();
