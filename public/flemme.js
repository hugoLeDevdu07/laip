// À bas la Flemme ! Côté écrans : la manette, les cartes et la télé. La 3D est dans flemme-dessin.js, les gestes dans flemme-corps.js, les bruits dans flemme-sons.js.
var Modules = window.Modules || {};
Modules.flemme = (function () {
  var D = FlemmeDessin, G = FlemmeRegles, C = FlemmeCorps, Z = FlemmeSons, E = G.EPREUVES, borne = G.borne, TEMPO = ['corde', 'oreillers', 'rideau', 'hou'];
  var ENVOL = 0.16, CHARGE = 7, DOIGT = 0.63; // voir CORDE.avance, GANT.charge et CRI.doigt dans lib/flemme-monde.js
  // Une couleur par partie du corps : on sait de loin ce qu'on fait, même sur un téléphone serré contre soi.
  var TEINTE = { gant: '#ff7058', corde: '#4fb0ff', cri: '#b096ff', tour: '#43d39b', oreillers: '#ff8ec8', rideau: '#ffa83f', hou: '#ffd23f', grace: '#ffd23f', mort: '#ffd23f', dodo: '#2a2250' };
  var doigt = false; // le joueur préfère jouer au doigt, jusqu'au prochain rechargement de la page
  function geste(v) { return agir({ type: 'jeu', v: v }); }
  function perdu(s) { return s.phase === 'dodo' || s.phase === 'fin' && !s.vaincue || s.phase === 'bilan' && !!s.resultat && !s.resultat.gagne; }
  function teinte(s) { return perdu(s) ? TEINTE.dodo : TEINTE[['grace', 'mort', 'bilan', 'fin'].indexOf(s.phase) >= 0 || !s.monde ? 'mort' : s.monde.epreuve]; }
  function joueurDe(s, id) { return s.joueurs.filter(function (j) { return j.id === id; })[0]; }
  function nomDe(s, id) { var j = joueurDe(s, id); return j ? j.nom : 'Quelqu’un'; }
  function vif(s) { return ['decompte', 'jeu', 'arret', 'grace', 'mort', 'dodo'].indexOf(s.phase) >= 0; }
  function reste() { return (Temps.pause ? Temps.reste : Math.max(0, Temps.fin - Date.now())) / 1000; }
  // « 38 coups de pompe », « 1 saut sans faute », « 84 % de voix ».
  function compte(e, v) { var m = E[e].mesure; if (v < 2 && !/^[%s] /.test(m)) m = m.replace(/^(\S+?)s(?= )/, '$1'); return v + '\u00a0' + m; }
  // Le même, coupé en deux pour l'écrire en très gros : [« 84 % », « de voix »].
  function gros(e, v) { var x = /^(\S+(?:\u00a0[%s](?= ))?)\s(.*)$/.exec(compte(e, v)); return x ? [x[1], x[2]] : [String(v), '']; }
  // Le prochain temps, et dans combien de secondes. a : l'avance du bon geste.
  function prochain(T, t, a) { for (var i = 0; i < T.b.length; i++) { var r = T.b[i][1] / 1000 + a - t; if (r > -0.4) return [T.b[i], r]; } return null; }
  // En plein effort, plus rien depuis 3 secondes alors que la connexion semble ouverte : on la relance.
  function veilleur(lire) {
    var vu = Date.now(), m = setInterval(function () { var s = lire(); if (s.phase !== 'jeu' || s.pause || document.hidden) { vu = Date.now(); return; } if (Date.now() - vu > 3000) { vu = Date.now() + 2000; if (window.LAIP_reconnecter) window.LAIP_reconnecter(); } }, 500);
    return { vu: function () { vu = Math.max(vu, Date.now()); }, fin: function () { clearInterval(m); } };
  }

  // ---------- morceaux communs ----------
  function cafes(n) { var l = []; for (var i = 0; i < 3; i++) l.push(h('i' + (i < n ? '.fl-plein' : ''), {}, '☕')); return h('span.fl-cafes', { role: 'img', 'aria-label': n + (n > 1 ? ' cafés' : ' café') }, l); }
  // Sa barre de vie : un morceau par épreuve. C'est aussi le programme du combat.
  function Vie() {
    var el = h('div.fl-vie', { role: 'img', 'aria-label': 'Les forces de la Flemme' }), l = [], vu = null;
    return { el: el, maj: function (s, pv) {
      var P = s.programme || [], k = P.join(); if (k !== vu) { vu = k; l = P.map(function (e) { return { i: h('i'), e: e }; }); remplir(el, l.map(function (x) { return (x.d = h('div', {}, x.i, h('span', {}, E[x.e].icone))); })); }
      l.forEach(function (x, n) { var v = n < s.manche ? 0 : n > s.manche ? 1 : pv, c = n < s.manche || n === s.manche && pv <= 0 ? 'fl-fait' : n === s.manche ? 'fl-ici' : ''; if (x.v !== v) { x.v = v; x.i.style.transform = 'scaleX(' + v + ')'; } if (x.c !== c) { x.c = c; x.d.className = c; } });
    } };
  }
  function regles() {
    return h('ul.fl-regles', {}, [['💪', 'Bouge pour lui faire mal', 'Une épreuve, une partie du corps : les bras, les jambes, la voix, l’équilibre.'], ['🤝', 'Tous en même temps', 'Quand toute la table fait le geste ensemble, elle prend jusqu’à deux fois plus cher.'], ['☕', 'Trois cafés', 'Une épreuve ratée en coûte un, et on y retourne. La Flemme garde tous ses bleus.']].map(function (x) { return h('li', {}, h('span', {}, x[0]), h('div', {}, h('b', {}, x[1]), h('small', {}, x[2]))); }));
  }
  function ou(s) { return s.monde || s.resultat ? 'Épreuve ' + (Math.min(s.total, (s.resultat && !s.resultat.final ? s.resultat.manche : s.manche) + 1)) + ' sur ' + s.total : ''; }
  function verres(s) { return s.verres.length ? h('div.verres', {}, s.verres.map(function (v) { var j = joueurDe(s, v.id); return j ? h('div.verre' + (v.boit ? '' : '.gage'), {}, h('span.icone', {}, v.boit ? '🍺' : '🤸'), jetonJoueur(j), h('div', {}, h('b', {}, v.boit ? j.nom + ' boit ' + v.texte : j.nom), h('span', {}, v.boit ? v.motif : v.texte))) : null; })) : null; }
  function medailles(l, s) { return h('div.fl-medailles', {}, l.map(function (m) { var j = joueurDe(s, m.id); return j ? h('div', {}, h('span', {}, m.icone), h('div', {}, h('b', {}, j.nom), h('small', {}, m.nom + ' : ' + m.dit))) : null; })); }
  function duree(s) { return s < 60 ? s + ' s' : Math.floor(s / 60) + ' min ' + (s % 60 < 10 ? '0' : '') + s % 60 + ' s'; }

  // ---------- téléphone ----------
  function telephone(s0, live, outils) {
    var moi = outils.moi, S = s0, T = null, sc = null, cle = null, vues = {}, plein = null, compteur = null, annoncer = null, n = Date.now() % 1e9, vivant = true, P = null, padCle = '', H = C.Horloge(), pencher = C.Penche(), entendre = C.Voix(), poumons = C.Souffle(), souffleA = 0, aBout = false, equilibreA = 0, arriveeA = 0;
    var sansMicro = false, sansCorps = false, ouvert = false, coups = 0, envoi = null, elan = 0, voixV = 0, voixDite = 0, voixA = 0, pDit = 0, pA = 0, pose = null, glisse = 0, pli = 0, penteA = 0, tests = 0, testA = 0, essaiA = 0, essais = {}, pretDit = null, tape = 0, saute = null, plumes = 0, ferme = '', touches = {}, silence = 0, entendu = 0, secondes = 0, ditA = '', faute = -1e9, bon = -1e9, premiere = true, A = {};
    var cafesE = h('div.fl-boisson'), vie = Vie(), zone = h('div.fl-zone'), pad = h('div.fl-pad'), dit = h('p.fl-dit', { role: 'status' }), eclair = h('div.fl-eclair'), voile = h('div.fl-voile');
    var el = h('main.fl-tel', {}, h('div.fl-tete', {}, cafesE, vie.el, Pause.bouton(), h('button.croix', { type: 'button', 'aria-label': 'Menu de la partie', onclick: menu }, '≡')), sablier(), zone, pad, dit, eclair, voile);

    // ----- où en est-on ? -----
    function epreuve() { return S.monde ? S.monde.epreuve : 'gant'; }
    function rang() { return S.monde ? S.monde.joueurs.indexOf(moi.id) : -1; }
    function mien() { var i = rang(); return T && T.j && i >= 0 ? T.j[i] : null; }
    function joue() { return S.phase === 'jeu' && !S.pause && !!mien(); }
    function jePret() { var j = joueurDe(S, moi.id); return pretDit === S.cle || !!(j && j.pret); }
    function social() { return Social.actif(S); }
    // Secouer, sauter et frapper : seulement devant la télé, sinon on ne voit plus son écran. Pencher marche partout.
    function sent() { return Capteurs.actif && !doigt && !sansCorps; }
    function corps() { return social() && sent(); }
    function penche() { return sent() && Capteurs.incline; }
    function sourd() { return !Micro.analyse || Micro.perdu; }
    function auMicro() { return !sansMicro && Micro.possible() && !sourd(); }
    function sonore() { return Son.actif && !(live && live.teles); }
    function heure(t) { var x = sc && sc.pret() ? sc.heure() * 1000 : H.lire(t || performance.now()); return x === null ? (T ? T.t : 0) : x; }

    // ----- ce que fait le corps -----
    // Avant l'épreuve, le geste veut dire « je suis prêt », et la télé le montre. Pendant, il compte. À la fin, il fait voler les plumes.
    // Il faut d'abord le temps de lire : un cri de victoire ou un téléphone qu'on ramasse, dès l'arrivée de la carte, ne lance pas l'épreuve.
    function essayer(k, cote) {
      if (S.phase !== 'annonce' || S.pause || rang() < 0) return; var t = performance.now(), e = epreuve(); if (t - testA > 2500) { tests = 0; if (!cote) essais = {}; } testA = t; tests += k; if (cote) essais[cote] = 1;
      if (t - essaiA > 200) { essaiA = t; geste({ e: 1 }); } Effets.vibrer('touche'); if (A.essai) { A.essai.classList.remove('fl-bat'); void A.essai.offsetWidth; A.essai.classList.add('fl-bat'); }
      if (jePret() || (e === 'gant' && tests < 4) || (cote && !(essais[1] && essais[2])) || e !== 'oreillers' && t - arriveeA < (S.monde.reprise ? 1200 : 2500)) return; pretDit = S.cle; Effets.vibrer('bien'); agir({ type: 'pret' }); cle = ''; peindreCarte();
    }
    function battre() { elan = 1; if (P && P.rond) { P.rond.classList.remove('fl-bat'); void P.rond.offsetWidth; P.rond.classList.add('fl-bat'); } }
    function paquet(k) { coups += k; battre(); if (!envoi) envoi = setTimeout(function () { envoi = null; var q = coups; coups = 0; if (S.phase === 'mort') plumes += q; geste({ s: Math.min(6, q) }); }, 90); }
    function secouer() {
      var e = epreuve(); if (S.phase === 'annonce') { if (e === 'gant') essayer(1); return; } if (S.phase === 'mort') { if (!S.pause && filmA() > FIN().boum) paquet(1); return; }
      if (joue() && T && (e === 'gant' && T.x[0] === 1 || e === 'hou' && T.x[0] === 1)) { mou.geste(heure()); paquet(1); }
    }
    function frapper(t0, c) {
      var e = epreuve(); if (!joue() || TEMPO.indexOf(e) < 0) return; if (e === 'hou' && T.x[0] === 1) { paquet(1); return; } if (e === 'oreillers' && T.x[0] === 1) { battre(); geste({ c: c }); return; }
      var t = Math.round(heure(t0)); battre(); mou.geste(t); geste(e === 'corde' ? { j: t } : c ? { t: t, c: c } : { t: t }); Effets.vibrer('touche');
    }
    function sauterFin() { if (S.phase !== 'grace' || S.pause || reste() > 2.6 || saute === S.cle) return; saute = S.cle; geste({ j: 1 }); Effets.vibrer('choc'); battre(); }
    var saut = C.Saut(function (t0) { if (!corps()) return; if (S.phase === 'grace') return sauterFin(); if (epreuve() !== 'corde') return; if (S.phase === 'annonce') essayer(1); else frapper(t0); });
    var coup = C.Coup(function (t0) { if (!corps()) return; var e = epreuve(); if (e !== 'rideau' && e !== 'hou') return; if (S.phase === 'annonce') essayer(1); else if (joue() && !(e === 'hou' && T.x[0] === 1)) frapper(t0); });
    var pompe = C.Pompe(function () { secouer(); }), mou = C.Mou(function () { geste({ m: 1 }); eclat('mal', E[epreuve()].mou); Effets.vibrer('rate'); });
    function mouvement(x) {
      var a = x.accelerationIncludingGravity, q = x.acceleration, t = performance.now(), p = Capteurs.pesanteur || [0, 0, 0], v, b; if (!a || a.x === null || Pause.actif()) return; saut(t, Math.sqrt(a.x * a.x + a.y * a.y + a.z * a.z));
      // Certains téléphones ne donnent pas l'accélération seule : on enlève alors la pesanteur moyenne.
      v = q && q.x !== null && q.x !== undefined ? [q.x, q.y, q.z] : [a.x - p[0], a.y - p[1], a.z - p[2]]; b = S.phase === 'jeu' && T && T.b.length ? T.b[0][3] : 0; coup(t, Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]), v, b);
    }
    window.addEventListener('devicemotion', mouvement);
    function brancher() { Capteurs.secousse = corps() ? secouer : null; }

    // ----- ce que font les doigts -----
    Doigt.suivre(pad, { tenu: function () { return pose ? pose.id : null; }, leve: function () { pose = null; glisse = 0; pompe.leve(); }, bouge: function (e) { if (!pose) return; pompe.bouge(e.clientY); glisse = borne((e.clientX - pose.x) / 95, -1, 1); }, pose: function (e) {
      pose = { id: e.pointerId, x: e.clientX }; glisse = 0; pompe.pose(e.clientY); var q = epreuve(), t = performance.now(); if (S.phase === 'grace') return sauterFin(); if (S.phase === 'mort') return secouer(); if (corps() || !joue()) return;
      if (q === 'corde' || q === 'rideau' || q === 'hou') frapper(t); if (q === 'gant') secouer(); } });
    function toucher(e, f) { if (window.PointerEvent) e.addEventListener('pointerdown', function (x) { x.preventDefault(); x.stopPropagation(); f(); }); else e.addEventListener('click', f); e.addEventListener('keydown', function (x) { if ((x.key === 'Enter' || x.key === ' ') && !x.repeat) { x.preventDefault(); x.stopPropagation(); f(); } }); return e; }
    // Safari n'ouvre une demande d'accord que sur un vrai clic, pas dès que le doigt se pose.
    function cliquer(e, f) { ['pointerdown', 'pointerup', 'touchstart', 'touchend'].forEach(function (q) { e.addEventListener(q, function (x) { x.stopPropagation(); }); }); e.addEventListener('click', function (x) { x.stopPropagation(); f(e); }); return e; }
    function clavier(x) {
      if (document.querySelector('.feuille')) return; var bas = x.type === 'keydown', k = x.key, neuf = bas && !x.repeat; if (!vif(S) || [' ', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].indexOf(k) < 0) return; x.preventDefault(); touches[k] = bas; if (!neuf) return;
      if (S.phase === 'grace') return sauterFin(); if (S.phase === 'mort') return secouer(); if (epreuve() === 'oreillers') { if (k === 'ArrowLeft' || k === 'ArrowRight') frapper(0, k === 'ArrowLeft' ? 1 : 2); return; } if (k === ' ' || k === 'ArrowUp' || k === 'ArrowDown') { if (epreuve() === 'gant') secouer(); else frapper(); }
    }
    window.addEventListener('keydown', clavier); window.addEventListener('keyup', clavier);

    // ----- trente fois par seconde : l'inclinaison, la voix, et ce qui doit sonner -----
    function ecouter() {
      var e = epreuve(), utile = E[e].micro && ['annonce', 'decompte', 'jeu'].indexOf(S.phase) >= 0, t = performance.now(), v = 0, f; if (!utile) { voixV = 0; return; }
      if (auMicro()) v = entendre(Micro.voix(true), S.phase !== 'jeu' || e === 'cri' && T && T.x[0] === 0); else if (e === 'cri') { f = poumons(!!(pose || touches[' ']), Math.min(0.1, (t - souffleA) / 1000)); souffleA = t; v = DOIGT * f; aBout = f > 0 && f < 1; } voixV = v;
      if (S.phase === 'annonce') { if (e === 'cri' && auMicro()) { silence = v > 0.45 ? silence + 1 : 0; if (v > 0.2) entendu = t; if (silence > 7) { silence = 0; essayer(1); } } return; }
      if (!joue()) return; if (Math.abs(v - voixDite) > 0.04 && t - voixA > 45 || (v > 0.02 || voixDite > 0) && t - voixA > 300) { voixDite = v; voixA = t; geste({ c: Math.round(v * 100) / 100, n: ++n }); }
    }
    function equilibrer() {
      var a = penche() ? Capteurs.penche() : null, ici = epreuve() === 'tour', q = joue() && ici, m = q && mien(), p, d, c, t = performance.now(), dt = borne((t - equilibreA) / 1000, 0, 0.1), cl = (touches.ArrowRight ? 1 : 0) - (touches.ArrowLeft ? 1 : 0); equilibreA = t;
      // Prêt : on s'est penché des deux côtés. Poser son téléphone ou le montrer au voisin ne suffit pas.
      if (a !== null) { d = C.ecart(a, penteA); if (S.phase === 'annonce' && ici) { penteA += d * 0.027; c = d < 0 ? 1 : 2; if (Math.abs(d) > 9 && (!essais[c] || t - testA > 700)) essayer(1, c); } else penteA = a; }
      // Le départ et chaque remontée servent à apprendre comment le téléphone est tenu. Serré contre soi, il se touche tout seul : là, le doigt ne commande rien.
      p = pencher(a, q && T.t > 1200 && m[1] < 200, corps() ? (q ? m[1] / 100 + T.x[3] * 0.25 : 0) : null, dt); if (p === null || q && pose && !corps() && Math.abs(glisse) > 0.12) p = glisse; if (cl) p = cl * 0.6; pli = p; if (!q) { pDit = 9; return; } if (Math.abs(p - pDit) > 0.03 && t - pA >= 33 || t - pA > 500) { pDit = p; pA = t; geste({ p: Math.round(p * 100) / 100, n: ++n }); }
    }
    // Le gant n'a pas de tempo : une secousse par seconde y suffit pour montrer qu'on y est.
    function encourager() {
      var e = epreuve(), t; if (!joue() || !corps() || !T || !E[e].mou) return; t = heure(); mou.suivre(t, e !== 'gant' ? T.b : T.x[0] === 1 && T.x[1] > 100 ? [[Math.floor(t / 1000), Math.floor(t / 1000) * 1000]] : [], Capteurs.agite);
    }
    var tic = setInterval(function () {
      brancher(); ecouter(); equilibrer(); encourager(); if (S.pause) return; if (['grace', 'mort', 'annonce'].indexOf(S.phase) >= 0 || (S.phase === 'jeu' || S.phase === 'decompte') && epreuve() === 'cri') peindre();
      if (sonore()) { Z.baisser(S.phase === 'jeu' && auMicro() && E[epreuve()].micro); if (muet(S)) Musique.silence(); if (S.phase === 'jeu' && T) Z.suivre(epreuve(), T, heure() / 1000, volume(S)); compterFin(reste()); }
    }, 33);
    function FIN() { return FlemmeFin.I; } function filmA() { return FlemmeFin.DUREE - reste(); }
    function compterFin(r) { if (S.phase !== 'grace') { secondes = 0; return; } var k = r > 5.6 ? 4 : r > 2.6 ? Math.ceil(r - 2.6) : 0; if (k !== secondes) { if (secondes) Z.compter(k); else Z.grave(); secondes = k; if (!k) secondes = 0.5; } }

    // ----- le pupitre : un mot énorme, un cadran, son record -----
    function quel() { return ['decompte', 'jeu', 'arret'].indexOf(S.phase) >= 0 ? epreuve() : ['grace', 'mort', 'dodo'].indexOf(S.phase) >= 0 ? S.phase : ''; }
    function batir() {
      var e = quel(), k = [e, corps() ? 1 : 0, sc ? 1 : 0, rang() < 0 ? 1 : 0].join(); el.style.setProperty('--t', teinte(S)); el.classList.toggle('fl-nuit', perdu(S)); if (el.vu !== S.phase) { el.vu = S.phase; el.setAttribute('data-p', S.phase); } el.classList.toggle('fl-film', !!sc && ['grace', 'mort', 'dodo', 'bilan', 'fin', 'annonce'].indexOf(S.phase) >= 0); if (k === padCle) return; padCle = k; P = { e: e }; pose = null; ditA = '';
      if (!e) { remplir(pad); return; } P.verbe = h('b.fl-verbe'); P.sous = h('small.fl-sous'); P.marque = h('p.fl-marque'); P.nombre = h('b.fl-nombre'); P.icone = h('span', { 'aria-hidden': 'true' }, e === 'grace' ? '🦵' : e === 'mort' ? '🪶' : e === 'dodo' ? '😴' : E[e].icone);
      if (rang() < 0 && E[e]) { remplir(pad, h('b.fl-verbe', {}, 'ENCOURAGE-LES'), h('small.fl-sous', {}, 'Tu entres à la prochaine épreuve.')); P = { e: '' }; return; }
      if (e === 'oreillers') {
        P.cotes = [1, 2].map(function (c) { var a = h('i.fl-approche'), b = toucher(h('button.fl-cote.fl-c' + c, { type: 'button', 'aria-label': c === 1 ? 'Gauche' : 'Droite' }, h('span.fl-cible', {}, a, h('em', {}, c === 1 ? '◀' : '▶'))), function () { if (S.phase === 'mort') return; b.classList.remove('fl-bat'); void b.offsetWidth; b.classList.add('fl-bat'); frapper(performance.now(), c); }); b.a = a; return b; });
        P.rond = h('div.fl-petit', {}, P.nombre); remplir(pad, P.verbe, h('div.fl-deux', {}, P.cotes), h('div.fl-bas', {}, P.rond, P.marque)); return;
      }
      if (e === 'tour') { P.bille = h('span.pion', { style: '--c:' + moi.couleur }, moi.emoji); P.rail = h('div.fl-rail', {}, h('i.fl-milieu'), P.bille); P.rond = h('div.fl-petit', {}, P.nombre); remplir(pad, P.verbe, P.sous, P.rail, h('div.fl-bas', {}, P.rond, P.marque)); return; }
      P.onde = h('i.fl-onde'); P.approche = e === 'corde' || e === 'rideau' || e === 'hou' ? h('i.fl-approche') : null; P.rond = h('div.fl-rond', {}, P.onde, P.approche, h('div.fl-disque', {}, P.icone, P.nombre)); remplir(pad, P.verbe, P.rond, P.sous, P.marque);
    }
    // Le mot du moment : [verbe, ton, ligne du dessous].
    function consigne() {
      var e = P.e, m = mien(), X = T ? T.x : [], t = heure() / 1000, mt = T && X.length > 1 ? X[1] / 100 + (t - T.t / 1000) : 0, r, c = corps();
      if (e === 'grace') { r = reste(); return r > 5.6 ? ['ACCROUPIS-TOI', '', c ? 'Serre bien ton téléphone' : 'Le doigt prêt'] : r > 2.6 ? ['PRÊT ?', '', c ? 'Au bout du compte, saute pour de vrai' : 'Au bout du compte, touche l’écran'] : saute === S.cle ? ['EN L’AIR !', 'or', ''] : ['SAUTE !', 'or', c ? '' : 'Touche l’écran']; }
      if (e === 'mort') { return filmA() < FIN().boum ? [social() ? 'REGARDE' : '', '', social() ? 'Quelque chose lui arrive…' : ''] : [c ? 'SECOUE !' : 'TAPE !', 'or', 'Fais voler les plumes']; } if (e === 'dodo') return ['CHUT…', '', 'Elle a gagné, cette fois.'];
      if (S.phase === 'decompte') return [mots(e, c), '', (e === 'cri' ? auMicro() : e === 'tour' ? penche() : c) ? auCorps(e) : E[e].doigt]; if (S.phase === 'arret') return S.monde.fini === 'gagne' ? ['BIEN JOUÉ !', 'or', E[e].gagne] : ['AÏE…', '', 'Elle a tenu bon.']; if (!m) return ['', '', '']; if (m[2] & 1) return ['TU DORS !', 'rouge', 'Bouge, vite !'];
      if (e === 'gant') { r = CHARGE - mt; return X[0] === 1 ? r > 3 ? [mots(e, c), '', ''] : ['À FOND ! ' + Math.max(1, Math.ceil(r)), 'rouge', ''] : X[0] === 0 ? ['PRÊT ?', '', ''] : X[4] >= 4 ? ['BOUM !', 'or', ''] : ['SOUFFLE', 'calme', 'Coup ' + (X[4] + 1) + ' sur 4 dans un instant']; }
      if (e === 'corde') return X[0] ? ['EMMÊLÉS…', 'calme', 'On démêle, et on repart'] : [mots(e, c), '', X[2] > 1 ? X[2] + ' d’affilée, tous ensemble' : ''];
      if (e === 'cri') return X[0] === 0 ? ['RESPIRE…', 'calme', auMicro() ? 'Gonfle tes poumons' : 'Lève le doigt'] : X[0] === 1 && aBout ? ['À BOUT !', 'calme', 'Lève le doigt, reprends ton souffle'] : X[0] === 1 ? [auMicro() ? 'CRIE !' : 'APPUIE !', 'rouge', auMicro() ? 'Tous ensemble' : 'Garde le doigt posé'] : X[0] === 2 ? ['ELLE TOUSSE !', 'or', ''] : ['AAAAH…', 'calme', 'Tu bâilles aussi'];
      if (e === 'tour') { if (m[1] >= 200) return ['TOMBÉ !', 'rouge', (c ? 'Tiens-toi' : 'Tiens-le') + ' droit, tu remontes']; return X[3] ? [X[3] > 0 ? '◀ PENCHE' : 'PENCHE ▶', 'rouge', 'contre le vent'] : ['TIENS BON', '', Math.abs(m[1]) > 50 ? (m[1] > 0 ? 'Reviens à gauche' : 'Reviens à droite') : 'Bien droit']; }
      if (e === 'oreillers') return X[0] === 1 ? ['LE PLUS VITE !', 'rouge', ''] : ['TAPE', '', ''];
      if (e === 'rideau') { r = T && prochain(T, t, 0); return !r ? ['OH…', '', ''] : r[1] < 0.05 && r[1] > -0.4 ? ['HISSE !', 'or', ''] : ['OH…', '', '']; }
      return X[0] === 1 ? ['TOUT DONNER !', 'rouge', c ? 'Secoue et crie' : 'Tape et crie'] : ['HOU !', '', 'au coup de tambour'];
    }
    function mots(e, c) { return { gant: c ? 'SECOUE !' : 'POMPE !', corde: c ? 'SAUTE !' : 'TOUCHE !', cri: auMicro() ? 'CRIE !' : 'APPUIE !', tour: 'PENCHE', oreillers: 'TAPE !', rideau: 'OH… HISSE !', hou: 'HOU !' }[e]; }
    function ecrire(x, t) { if (x && x.vu !== t) { x.vu = t; x.textContent = t; if (P && x === P.nombre) x.classList.toggle('fl-cent', t.length > 4); } }
    function peindre() {
      batir(); var m = mien(), e = P && P.e; if (cafesE.vu !== S.cafes) { cafesE.vu = S.cafes; remplir(cafesE, cafes(S.cafes)); } vie.maj(S, S.phase === 'grace' || S.phase === 'mort' ? 0 : T && T.pv !== undefined && S.monde && S.phase !== 'bilan' ? T.pv / 1000 : 1); vie.el.style.visibility = S.phase === 'fin' || S.phase === 'dodo' || S.resultat && S.resultat.final ? 'hidden' : '';
      if (S.phase === 'annonce') peindreEssai(); if (!e || !P.verbe) return; var c = consigne(), k = c.join('|'), rec = S.moi && S.moi.records[e] || 0, v = m ? m[3] : 0; if (k !== ditA) { if (c[1] === 'rouge' && ditA.indexOf('rouge') < 0) Effets.vibrer('alerte'); ditA = k; ecrire(P.verbe, c[0]); P.verbe.className = 'fl-verbe' + (c[1] ? ' fl-' + c[1] : '') + (c[0].length > 10 ? ' fl-long' : ''); ecrire(P.sous, c[2]); }
      el.classList.toggle('fl-dort', !!m && !!(m[2] & 1) && S.phase === 'jeu'); if (e === 'grace') { var r = reste(); ecrire(P.nombre, r > 5.6 ? '' : r > 2.6 ? String(Math.ceil(r - 2.6)) : ''); ecrire(P.marque, ''); return; } if (e === 'mort') { ecrire(P.nombre, plumes ? String(plumes) : ''); ecrire(P.marque, plumes ? 'grâce à toi' : ''); return; } if (e === 'dodo') return;
      ecrire(P.nombre, e === 'cri' ? Math.round((auMicro() || pose ? voixV : v / 100) * 100) + ' %' : String(v)); var bat = rec > 0 && v > rec && S.phase === 'jeu'; ecrire(P.marque, bat ? 'NOUVEAU RECORD !' : rec ? (e === 'tour' || e === 'oreillers' ? 'Record : ' : 'Ton record : ') + compte(e, rec) : e === 'cri' ? '' : E[e].mesure); P.marque.classList.toggle('fl-or', bat); if (bat && ferme !== S.cle + e) { ferme = S.cle + e; Effets.vibrer('bien'); }
      if (e === 'tour') { P.rail.classList.toggle('fl-tombe', !!m && m[1] >= 200); }
    }
    // À chaque image : les anneaux qui se referment, l'onde de la voix, la bille.
    function tourner() {
      if (!vivant) return; requestAnimationFrame(tourner); if (document.hidden || !P || !P.e) return; elan *= 0.86; var e = P.e, t = heure() / 1000, m = mien(), en = S.phase === 'jeu' && !!m, r, k;
      if (P.approche) { r = en && !(e === 'corde' && T.x[0]) && !(e === 'hou' && T.x[0]) ? prochain(T, t, e === 'corde' ? -ENVOL : 0) : null; if (r && r[1] > -0.12) { k = borne(r[1] / Math.min(1.5, r[0][3] / 1000), 0, 1); P.approche.style.opacity = borne(1.3 - k, 0, 1); P.approche.style.transform = 'scale(' + (1 + k * 0.7).toFixed(3) + ')'; } else P.approche.style.opacity = 0; if (r && r[1] < 0.03 && tape !== r[0][0]) { tape = r[0][0]; if (corps()) Effets.vibrer(30); } }
      if (P.cotes) P.cotes.forEach(function (b, i) { var x = null; if (en && !T.x[0]) T.b.forEach(function (y) { var d = y[1] / 1000 - t; if (!x && y[2] === i + 1 && d > -0.12 && d < 1.5) x = d; }); b.a.style.opacity = x === null ? 0 : borne(1.3 - x * 0.6, 0, 1); if (x !== null) b.a.style.transform = 'scale(' + (1 + Math.max(0, x) * 0.95).toFixed(3) + ')'; b.classList.toggle('fl-juste', x !== null && Math.abs(x) < 0.16); });
      if (P.onde) { k = e === 'cri' ? voixV * 0.55 : e === 'gant' && en ? Math.min(1.3, T.x[2] / 100) * 0.42 : elan * 0.16; P.onde.style.transform = 'scale(' + (1 + k).toFixed(3) + ')'; }
      if (P.bille) { k = m && m[1] < 200 && en ? m[1] / 100 : 0; P.bille.style.left = 50 + borne(k / 0.9, -1, 1) * 42 + '%'; P.bille.style.transform = 'translate(-50%,-50%) rotate(' + Math.round(k * 60) + 'deg)'; }
    }
    requestAnimationFrame(tourner);
    function eclat(ton, t, ms) { clearTimeout(annoncer); ecrire(dit, t || ''); dit.className = 'fl-dit fl-' + (ton || 'neutre'); eclair.className = 'fl-eclair'; if (ton) { void eclair.offsetWidth; eclair.className = 'fl-eclair fl-' + ton; } annoncer = setTimeout(function () { ecrire(dit, ''); dit.className = 'fl-dit'; }, ms || 850); }
    function quand(v) {
      var q = v[0], a = v[1] === moi.id, dedans = function (l) { return !!l && l.indexOf(moi.id) >= 0; }; if (sonore()) Z.evenement(v, S.monde ? S.monde.joueurs.length : 1, moi.id);
      if (a && q === 'juste') { bon = performance.now(); Effets.vibrer(v[2] ? 'bien' : 'touche'); eclat('bien', v[2] ? 'PARFAIT !' : 'Juste !'); } if (a && q === 'faux') { Effets.vibrer('rate'); eclat('mal', { tot: 'Trop tôt', tard: 'Trop tard', cote: 'De l’autre côté !', fou: 'Un seul geste par temps' }[v[2]] || 'Raté'); faute = performance.now(); } if (a && q === 'vide' && performance.now() - bon > 900) eclat('', 'Pas encore…');
      if (a && q === 'dort') { Effets.vibrer('peine'); } if (a && q === 'reveil') eclat('bien', 'Debout !'); if (a && q === 'tombe') { Effets.vibrer('choc'); eclat('mal', 'Patatras !'); } if (a && q === 'remonte') { Effets.vibrer('bien'); eclat('bien', 'Te revoilà en haut'); }
      if (performance.now() - faute > 500) { if (q === 'tour' && dedans(v[4])) { Effets.vibrer('rate'); eclat('mal', 'Le câble t’a eu !'); } if (q === 'oreiller' && v[4] !== undefined && dedans(v[5])) eclat('mal', 'Raté'); if (q === 'hou' && dedans(v[3])) eclat('mal', 'Raté'); }
      if (q === 'hisse' && !v[5]) { if (v[2] > 0) { Effets.vibrer('bien'); eclat('or', 'Ça glisse !'); } else eclat('mal', v[1] > 1 ? 'Pas tous en même temps' : 'Il ne bouge pas'); } if (q === 'choc') { Effets.vibrer('choc'); eclat('or', v[3] ? 'Plus gros que le dernier !' : 'BOUM !', 1300); } if (q === 'avale') { Effets.vibrer('fin'); eclat('or', 'Elle a tout avalé !', 1500); } if (q === 'endormis') { Effets.vibrer('peine'); eclat('mal', 'Elle a crié plus fort', 1500); }
      if (q === 'palier') { Effets.vibrer('bien'); eclat('or', ['', 'Un tiers !', 'Deux tiers !', 'Tout en haut !'][v[1]], 1200); } if (q === 'sprint') Effets.vibrer('alerte'); if (q === 'rafale') Effets.vibrer('alerte'); if (q === 'mort') { if (v[1] === 'saut' || v[1] === 'choc') Effets.vibrer('choc'); if (v[1] === 'boum') Effets.vibrer('fin'); }
    }

    // ----- les cartes -----
    // Avant chaque épreuve : d'abord l'accord du téléphone s'il en faut un, ensuite le geste, une fois. Le faire, c'est dire « prêt ».
    function etape() {
      var e = epreuve(), veut = e === 'tour' || social() && ['gant', 'corde', 'rideau', 'hou'].indexOf(e) >= 0; if (rang() < 0) return 'dehors'; if (jePret()) return 'pret'; if (veut && !doigt && !sansCorps && !Capteurs.actif && Capteurs.possible()) return 'capteurs';
      if (E[e].micro && !sansMicro && Micro.possible() && sourd()) return 'micro'; return e === 'oreillers' || e === 'cri' && auMicro() || e === 'tour' && penche() || corps() ? 'geste' : 'bouton';
    }
    function revoir(e) { return doigt && (social() || e === 'tour') && Capteurs.possible() ? 'Jouer avec le corps' : sansMicro && E[e].micro && Micro.possible() ? 'Jouer avec la voix' : ''; } // ce qu'on a refusé, et qui servirait ici
    function auCorps(e) { return !social() && E[e].seul || E[e].geste; }
    function consignes(e) { var k = etape(); return k === 'capteurs' || e === 'oreillers' || e === 'cri' && (k === 'micro' || auMicro()) || e === 'tour' && penche() || e !== 'cri' && e !== 'tour' && corps() ? auCorps(e) : E[e].doigt; }
    function activer(b) {
      b.disabled = true; b.textContent = 'Réponds « Autoriser »'; if (!Son.actif && !(live && live.teles) && S.hote === moi.id) Son.ouvrir(true); function suite() { cle = ''; peindreCarte(); }
      Capteurs.demander().then(function () { setTimeout(function () { if (!Capteurs.actif) { sansCorps = true; dire('Ce téléphone ne sent pas les mouvements : tu joues au doigt.'); } suite(); }, 900); }, function () { sansCorps = true; dire('Mouvement refusé : tu joues au doigt.'); suite(); });
    }
    function micro(b) { if (b) { b.disabled = true; b.textContent = 'Réponds « Autoriser »'; } Micro.demander().then(function () { ouvert = true; entendu = performance.now(); cle = ''; peindreCarte(); }, function () { if (b) { sansMicro = true; dire(epreuve() === 'cri' ? 'Pas de micro : tu joues au doigt.' : 'Pas de micro : tu joues sans la voix.'); } else ouvert = false; cle = ''; peindreCarte(); }); }
    function auDoigt() { return cliquer(h('button.lien.calme', { type: 'button' }, etape() === 'micro' && epreuve() !== 'cri' ? 'Jouer sans la voix' : 'Je préfère jouer au doigt'), function () { if (etape() === 'micro' || epreuve() === 'cri') sansMicro = true; else doigt = true; cle = ''; peindreCarte(); }); }
    function pret(t, classe) { return cliquer(h('button.' + (classe || 'principal'), { type: 'button' }, t), function (b) { b.disabled = true; pretDit = S.cle; if (!Son.actif && !(live && live.teles) && S.hote === moi.id) Son.ouvrir(true); agir({ type: 'pret' }); cle = ''; peindreCarte(); }); }
    function essai() {
      var e = epreuve(), k = etape(), autres; if (k === 'dehors') return h('p.attente', {}, S.moi ? 'Tu entres à la prochaine épreuve.' : 'Tu regardes ce combat.');
      if (k === 'pret') { autres = S.joueurs.filter(function (j) { return !j.bot && j.connecte && !j.pret && j.id !== moi.id; }); return h('p.fl-ok', {}, h('b', {}, '✓ Prêt !'), autres.length ? ' On attend ' + (autres.length > 3 ? autres.length + ' joueurs' : autres.map(function (j) { return j.nom; }).join(autres.length === 2 ? ' et ' : ', ')) + '.' : ' C’est parti…'); }
      if (k === 'capteurs') return [cliquer(h('button.principal', { type: 'button' }, '📳 Activer les capteurs'), activer), auDoigt()]; if (k === 'micro') { if (ouvert && !Micro.attend) micro(); return [cliquer(h('button.principal', { type: 'button' }, '🎙️ Autoriser le micro'), micro), h('p.note', {}, 'Rien n’est enregistré ni envoyé.'), auDoigt()]; }
      if (k === 'bouton') return [pret('Je suis prêt'), revoir(e) ? cliquer(h('button.lien', { type: 'button' }, revoir(e)), function () { doigt = false; sansMicro = false; sansCorps = false; cle = ''; peindreCarte(); }) : null];
      if (e === 'oreillers') return [h('b.fl-invite', {}, 'Touche les deux : tu es prêt'), h('div.fl-deux.fl-court', {}, [1, 2].map(function (c) { return toucher(h('button.fl-cote.fl-c' + c + (essais[c] ? '.fl-vu' : ''), { type: 'button', 'aria-label': c === 1 ? 'Gauche' : 'Droite' }, h('em', {}, c === 1 ? '◀' : '▶')), function () { essayer(1, c); cle = ''; peindreCarte(); }); }))];
      A.jauge = h('i'); A.essai = h('div.fl-essai', {}, h('div.fl-jauge', {}, A.jauge), h('b', {}, { gant: 'Secoue : tu es prêt', corde: 'Saute une fois : tu es prêt', cri: 'Crie un bon coup : tu es prêt', tour: (corps() ? 'Penche-toi' : 'Penche-le') + ' des deux côtés : tu es prêt', rideau: 'Tire d’un coup sec : tu es prêt', hou: 'Frappe l’air : tu es prêt' }[e])); A.aide = e === 'cri' ? cliquer(h('button.lien', { type: 'button' }, 'Le micro n’entend rien ? Jouer au doigt'), function () { sansMicro = true; cle = ''; peindreCarte(); }) : null; if (A.aide) A.aide.style.visibility = 'hidden';
      return [A.essai, A.aide, pret('Je suis prêt, sans essayer', 'lien'), e === 'cri' ? null : auDoigt()];
    }
    function peindreEssai() { if (!A.jauge) return; var e = epreuve(), v = e === 'cri' ? voixV : e === 'gant' ? tests / 4 : e === 'tour' ? ((essais[1] || 0) + (essais[2] || 0)) / 2 : borne((Capteurs.force || 0) / 14, 0, 1); A.jauge.style.transform = 'scaleX(' + borne(v, 0, 1).toFixed(2) + ')'; if (A.aide) A.aide.style.visibility = performance.now() - entendu > 9000 ? '' : 'hidden'; }
    function record(s) { var r = S.moi && S.moi.records[epreuve()] || 0; return r ? h('p.fl-record', {}, 'À battre : ' + compte(epreuve(), r)) : null; }
    function couvrir() {
      var e = epreuve(), r = S.resultat, l = r && r.lignes && r.lignes[moi.id];
      if (S.phase === 'annonce') return h('div.fl-carte', {}, h('p.fl-ou', {}, ou(S) + (S.monde.reprise ? ' · on y retourne' : ' · ' + E[e].corps)), h('h1', {}, h('span', {}, E[e].icone + ' '), E[e].nom), S.essai === 1 ? h('p.fl-place', {}, corps() || etape() === 'capteurs' ? 'Faites de la place, et serrez bien vos téléphones.' : regleCourte()) : null, social() ? null : h('p', {}, E[e].tele), h('p.fl-geste', {}, consignes(e)), record(), essai());
      if (S.phase === 'bilan' && r && r.final) { var M = r.medailles.filter(function (m) { return m.id === moi.id; }), B = r.marques.filter(function (m) { return m.id === moi.id; }); return h('div.fl-carte', {}, h('h1', {}, r.titre), h('p', {}, r.sousTitre), M.length ? h('div.fl-mes-medailles', {}, M.map(function (m) { return h('div', {}, h('span', {}, m.icone), h('b', {}, m.nom), h('small', {}, m.dit)); })) : l && !l.neutre ? h('p.fl-geste', {}, 'Toi, tu ' + tutoyer(l.texte) + '.') : null, B.map(function (m) { return h('p.fl-record.fl-or', {}, '🏅 Record battu : ' + compte(m.epreuve, m.valeur)); }), offrir(), pret('Voir la fin')); }
      if (S.phase === 'bilan') return h('div.fl-carte', {}, h('p.fl-ou', {}, ou(S)), h('h1', {}, r.titre), l && !l.neutre && r.epreuve ? h('div.fl-score', {}, h('b', {}, gros(r.epreuve, l.mieux)[0]), h('small', {}, gros(r.epreuve, l.mieux)[1] + (l.record || !l.avant ? '' : ' · ton record : ' + l.avant)), l.record ? h('p.fl-record.fl-or', {}, '🏅 NOUVEAU RECORD ! Avant : ' + l.avant) : null) : null, h('p', {}, r.sousTitre), offrir(), pret(r.gagne ? 'Épreuve suivante' : 'On y retourne'));
      if (S.phase === 'fin') { var c = (S.classement || []).filter(function (x) { return x.id === moi.id; })[0]; return h('div.fl-carte', {}, h('h1', {}, S.vaincue ? 'La Flemme est à plat !' : 'La Flemme a gagné'), h('p', {}, S.vaincue ? 'Toute la table a gagné. Va boire un grand verre d’eau.' : 'Elle vous a bordés. Une revanche ? Elle a déjà mal partout.'), c ? h('p.fl-geste', {}, 'Toi, tu ' + tutoyer(c.lecon) + '.') : null, S.hote === moi.id ? h('button.principal', { type: 'button', onclick: function () { agir({ type: 'rejouer' }); } }, S.vaincue ? 'Rejouer' : 'Revanche') : h('p.attente', {}, 'L’hôte peut relancer un combat.'), h('button.lien', { type: 'button', onclick: function () { agir({ type: 'quitter' }); } }, 'Retour au hall')); }
      return null;
    }
    function regleCourte() { return 'Trois cafés pour toute la table. Une épreuve ratée en coûte un.'; }
    // « a secoué 212 fois » devient « as secoué 212 fois ».
    function tutoyer(t) { return String(t).replace(/^a /, 'as '); }
    function offrir() {
      var o = S.offre; if (!o || o.id !== moi.id) return null; if (o.cible) return h('p.note', {}, 'Tu as offert une pénalité à ' + nomDe(S, o.cible) + '.');
      return h('div.don', {}, h('b', {}, '🎁 Personne n’a cogné plus fort que toi : tu offres une pénalité. À qui ?'), h('div.grille', {}, S.joueurs.filter(function (j) { return j.id !== moi.id && !j.bot; }).map(function (j) { return h('button.profil', { type: 'button', onclick: function () { agir({ type: 'offrir', cible: j.id }); } }, jetonJoueur(j), h('b', {}, j.nom), h('small', {}, (j.trinque ? '🍺' : '🤸') + (j.fois > 1 ? ' ×' + j.fois : j.trinque ? ' une gorgée' : ' un gage'))); })));
    }
    function menu() {
      var hote = S.hote === moi.id; outils.feuille('Le combat', h('div', {}, regles(), h('div.rang', {}, h('button.secondaire', { type: 'button', onclick: function () { var au = doigt || sansCorps || sansMicro; doigt = !au; sansCorps = sansMicro = false; outils.fermer(); dire(doigt ? 'Tu joues au doigt.' : 'Tu joues avec le corps.'); padCle = ''; cle = ''; peindreCarte(); peindre(); } }, doigt || sansCorps || sansMicro ? '🏃 Jouer avec le corps' : '👆 Jouer au doigt')), hote ? outils.ambiance(S.options, function (q) { return function (v) { var a = { type: 'regler' }; a[q] = v; agir(a); }; }) : null,
        h('div.rang', {}, hote && S.phase !== 'fin' ? h('button.secondaire', { type: 'button', onclick: function () { outils.fermer(); agir({ type: 'terminer' }); } }, 'Finir maintenant') : null, h('button.lien', { type: 'button', onclick: function () { outils.fermer(); agir({ type: 'quitter' }); } }, 'Quitter la partie'))));
    }
    // La pénalité prend tout l'écran. Une gorgée peut toujours devenir un gage de sport.
    function trinquer() {
      var v = (S.phase === 'bilan' || S.phase === 'dodo') && !(S.offre && S.offre.id === moi.id && !S.offre.cible) && S.verres.filter(function (x) { return x.id === moi.id && !vues[x.n]; })[0]; if (S.phase === 'dodo') v = null; if (plein && v && plein.n === v.n && plein.boit === v.boit) return; if (plein) { plein.remove(); plein = null; } if (!v) return; function fini() { vues[v.n] = 1; if (plein) plein.remove(); plein = null; trinquer(); }
      plein = h('div.plein' + (v.boit ? '' : '.gage'), { role: 'alertdialog', 'aria-label': 'Pénalité' }, h('div.icone-plein', {}, v.boit ? '🍺' : '🤸'), h('h1', {}, v.boit ? 'Bois ' + v.texte : 'Ton gage'), v.boit ? null : h('p.gros-gage', {}, v.texte), h('p', {}, v.motif.charAt(0).toUpperCase() + v.motif.slice(1)), v.serie > 1 ? h('p.serie', {}, 'Série ×' + v.serie + '.') : null, v.boit ? h('p', {}, v.compte + ' sur ' + S.plafond + ' au plus par partie') : null, h('button.principal', { type: 'button', onclick: fini }, 'C’est fait'), v.boit ? h('button.lien', { type: 'button', onclick: function (x) { x.currentTarget.disabled = true; agir({ type: 'echanger', n: v.n }); } }, 'Plutôt un gage de sport') : null);
      plein.n = v.n; plein.boit = v.boit; document.body.appendChild(plein); Effets.vibrer('peine');
    }
    function peindreCarte() {
      var j = joueurDe(S, moi.id), q = [S.phase, S.cle, jePret(), S.phase === 'annonce' ? etape() + S.joueurs.filter(function (x) { return x.pret; }).length + Object.keys(essais).join() : S.phase === 'fin' ? JSON.stringify(S.classement) : S.phase === 'bilan' ? JSON.stringify(S.offre) + (j && j.pret) : ''].join('|'); if (q === cle) return;
      var meme = cle && cle.indexOf(S.phase + '|' + S.cle) === 0, haut = meme ? voile.scrollTop : 0; cle = q; A = {}; var carte = couvrir(); if (carte && meme) carte.classList.add('fl-meme'); voile.style.display = carte ? '' : 'none'; remplir(voile, carte); voile.scrollTop = haut;
      if (carte && S.phase === 'bilan' && jePret()) { var b = carte.querySelector('.principal:last-of-type'); if (b) b.replaceWith(h('p.fl-ok', {}, h('b', {}, '✓ Prêt !'), ' On attend les autres.')); }
    }
    // Avec la télé, le téléphone est une manette. Si elle s'éteint, la scène revient toute seule.
    function monter() { var veut = !social(); if (veut && !sc) { sc = D.Scene({ moi: moi.id, quand: quand }); zone.appendChild(sc.el); } else if (!veut && sc) { sc.fin(); sc.el.remove(); sc = null; } el.classList.toggle('fl-social', !sc); }
    function etat() { document.body.setAttribute('data-etat', S.phase === 'jeu' ? rang() >= 0 ? 'joue' : 'regarde' : S.resultat ? S.resultat.gagne ? 'gagne' : 'perd' : 'attend'); }
    el.addEventListener('touchmove', function (e) { if (vif(S) && e.cancelable && !(e.target.closest && e.target.closest('.fl-voile, .voile'))) e.preventDefault(); }, { passive: false });
    var garde = veilleur(function () { return S; });
    return { el: el, scene: function () { return sc; },
      // La scène joue elle-même les événements de sa trame ; sans elle, le téléphone les lit ici.
      trame: function (t) { garde.vu(); if (t.raz) { if (sc) sc.recevoir(t); T = null; H.raz(); Z.suivre.raz(); return; } if (!S.monde || t.m !== S.essai) return; if (t.j) { T = t; H.vu(t.t, performance.now()); } if (sc && sc.pret()) sc.recevoir(t); else (t.ev || []).forEach(quand); peindre(); },
      fin: function () { vivant = false; if (sc) sc.fin(); garde.fin(); clearInterval(tic); clearTimeout(annoncer); clearTimeout(envoi); Capteurs.secousse = null; if (Micro.flux || Micro.attend) Micro.fermer(); if (compteur) compteur(); outils.fermer(); if (plein) plein.remove(); document.body.removeAttribute('data-etat'); window.removeEventListener('devicemotion', mouvement); window.removeEventListener('keydown', clavier); window.removeEventListener('keyup', clavier); },
      maj: function (s, l) {
        var neuf = premiere || s.phase + s.cle !== S.phase + S.cle, pause = S.pause; premiere = false; S = s; if (l) live = l; monter(); if (sc) sc.charger(s); if (s.monde) T = s.monde.trame; if (neuf) { arriveeA = performance.now(); mou.raz(); tests = 0; tape = 0; essais = {}; silence = 0; faute = -1e9; if (s.phase === 'annonce') entendu = performance.now(); if (s.phase === 'mort') plumes = 0; if (s.phase !== 'jeu') { ecrire(dit, ''); dit.className = 'fl-dit'; eclair.className = 'fl-eclair'; } voixDite = 0; } if (pause !== s.pause) H.raz();
        peindre(); peindreCarte(); trinquer(); etat(); brancher();
        if (s.phase === 'decompte' && compteur === null && s.reste > 600) compteur = Effets.decompte(null, { de: 3, pas: Math.max(200, s.reste / 3.2), go: 'GO !', dans: sc ? zone : pad }); if (s.phase !== 'decompte' && s.phase !== 'jeu') { if (compteur) compteur(); compteur = null; } if (s.phase === 'jeu' && neuf) compteur = null;
      } };
  }
  // Ces moments ont leurs propres sons, ou écoutent les voix : la bande son se tait.
  function muet(s) { return ['decompte', 'jeu', 'arret'].indexOf(s.phase) >= 0 && s.monde && (s.monde.epreuve === 'cri' || TEMPO.indexOf(s.monde.epreuve) >= 0) || s.phase === 'grace' || s.phase === 'dodo' || s.phase === 'mort' && FlemmeFin.DUREE - reste() < FlemmeFin.I.titre + 2; }

  function volume(s) { return s.options.musique ? [0, 0.5, 1, 1.5][s.options.volume] : 0; }

  // ---------- télé ----------
  function tele(s0) {
    var S = s0, T = null, cle = null, crie = null, compteur = null, vu = '', plumes = 0, secondes = 0, dernier = '';
    var verbe = h('div.fl-ordre', { 'aria-live': 'polite' }), bord = h('div.fl-bord', { 'aria-hidden': 'true' }), titre = h('div.fl-titre'), voile = h('div.fl-voile-tv'), vie = Vie(), tasses = h('div'), nom = h('b', {}, 'La Flemme'), haut = h('div.fl-haut', {}, nom, vie.el, tasses), zone = h('div.fl-scene-tv'), sc = D.Scene({ tele: true, quand: quand }); zone.appendChild(sc.el);
    var el = h('div.tv.fl-tv', {}, zone, h('header', {}, h('b.logo', {}, 'LAIP'), sablier()), haut, bord, verbe, titre, voile);
    function dire(t) { if (S.options.voix && !S.pause) Voix.dire(t); }
    function hurler(t, ton, ms) { clearTimeout(crie); hurler.la = true; poser(t, ton); crie = setTimeout(function () { hurler.la = false; poser(''); }, ms || 1800); }
    function poser(t, ton) { var k = t + '|' + (ton || ''); if (k === vu) return; vu = k; verbe.className = 'fl-ordre' + (ton === 'compte' ? ' fl-geant' : ''); remplir(verbe, t ? h('b' + (ton ? '.fl-' + ton : '') + (t.length > 24 ? '.fl-phrase' : ''), {}, t) : null); }
    function quand(v) {
      Z.evenement(v, S.monde ? S.monde.joueurs.length : 1); if (v[0] === 'mort') { if (v[1] === 'titre') { remplir(titre, h('b', {}, 'LA FLEMME'), h('span', {}, 'est à plat !')); dire('La Flemme est à plat !'); } if (v[1] === 'baille') remplir(titre); }
    }
    // Le mot d'ordre : un seul à la fois, et rien du tout dès que tout le monde a compris.
    function ordre(t) {
      var e = S.monde.epreuve, X = T.x, mt = X[1] / 100 + (t - T.t / 1000), r;
      if (e === 'gant') { r = CHARGE - mt; return X[0] === 1 ? r <= 3 ? ['À FOND ! ' + Math.max(1, Math.ceil(r)), 'rouge'] : mt < 2.6 ? ['SECOUEZ !'] : null : X[0] === 3 && mt > 0.8 && X[4] < 4 ? ['Soufflez… coup ' + (X[4] + 1) + ' sur 4', 'calme'] : null; }
      if (e === 'corde') { r = X[0] ? null : prochain(T, t, -ENVOL); return r && (r[0][4] || t < 10 && X[2] < 2) ? r[1] < 0.06 && r[1] > -0.3 ? ['SAUTEZ !', 'or'] : ['Attendez le câble…', 'calme'] : null; }
      if (e === 'cri') return X[0] === 0 ? ['RESPIREZ…', 'calme'] : X[0] === 1 ? ['CRIEZ !', 'rouge'] : null; if (e === 'tour') return t < 3.2 ? ['TENEZ BON !'] : null;
      if (e === 'oreillers') return X[0] === 1 ? ['TAPEZ PLUS VITE !', 'rouge'] : t < 2.4 ? ['TAPEZ DU BON CÔTÉ'] : null;
      if (e === 'rideau') { r = prochain(T, t, 0); return !r ? null : r[1] < 0.05 ? ['HISSE !', 'or'] : r[1] < r[0][3] / 2000 + 0.1 || t < 3 ? ['OH…', 'calme'] : null; }
      r = X[0] === 1 ? null : prochain(T, t, 0); return X[0] === 1 ? ['PLUS VITE !', 'rouge'] : r && r[1] < 0.05 && r[1] > -0.26 ? ['HOU !', 'or'] : t < 2 ? ['Au coup de tambour…', 'calme'] : null;
    }
    function pencher() { var c = S.phase === 'jeu' && S.monde && S.monde.epreuve === 'tour' && T && T.x[3] || 0; if (bord.c === c) return; bord.c = c; bord.className = 'fl-bord' + (c ? c > 0 ? ' fl-g' : ' fl-d' : ''); bord.textContent = c > 0 ? '◀◀ PENCHEZ' : c < 0 ? 'PENCHEZ ▶▶' : ''; }
    function peindre() {
      var v = ['decompte', 'jeu', 'arret', 'grace'].indexOf(S.phase) >= 0; haut.style.display = v ? '' : 'none'; if (v) { if (tasses.vu !== S.cafes) { tasses.vu = S.cafes; remplir(tasses, cafes(S.cafes)); } vie.maj(S, S.phase === 'grace' ? 0 : T && T.pv !== undefined ? T.pv / 1000 : 1); } var t = sc.heure(), o, r, k; pencher();
      if (S.phase === 'grace') { r = reste(); k = r > 5.6 ? 4 : r > 2.6 ? Math.ceil(r - 2.6) : 0; if (k !== secondes && Son.actif) { if (k === 4) Z.grave(); else Z.compter(k); } secondes = k; poser(k === 4 ? 'ACCROUPISSEZ-VOUS' : k ? String(k) : 'SAUTEZ !', k === 4 ? '' : k ? 'compte' : 'or'); return; } secondes = 9; if (hurler.la) return;
      if (S.phase === 'mort') { poser(plumes ? '🪶 ' + plumes + (plumes > 1 ? ' plumes' : ' plume') : FlemmeFin.DUREE - reste() > FlemmeFin.I.boum + 2.4 && FlemmeFin.DUREE - reste() < FlemmeFin.I.pouf ? 'Secouez : faites voler les plumes !' : '', 'calme'); return; } o = S.phase === 'jeu' && !S.pause && T && S.monde ? ordre(t) : null; poser(o ? o[0] : '', o ? o[1] : '');
      if (o && o[0] !== dernier) { dernier = o[0]; if (/^À FOND/.test(o[0])) Z.tic(/1$/.test(o[0])); } if (!o) dernier = '';
    }
    var tic = setInterval(function () { if (S.pause || document.hidden) return; peindre(); if (Son.actif) { if (muet(S)) Musique.silence(); if (S.phase === 'jeu' && T && S.monde) Z.suivre(S.monde.epreuve, T, sc.heure(), volume(S)); } }, 33);
    function prets() { return h('div.fl-prets', {}, S.joueurs.map(function (j) { return h('span.pion' + (j.pret || j.bot ? '.fl-ok' : ''), { style: '--c:' + j.couleur }, j.emoji); })); }
    function tenir(e) { requestAnimationFrame(function () { ['fl-serre', 'fl-court'].forEach(function (c) { var bas = e.lastElementChild; if (bas && (bas.getBoundingClientRect().bottom > e.getBoundingClientRect().bottom - 6 || e.firstElementChild.getBoundingClientRect().top < e.getBoundingClientRect().top + 6)) e.classList.add(c); }); }); return e; }
    function lignes(r) { var l = S.joueurs.filter(function (j) { return r.lignes[j.id] && !r.lignes[j.id].neutre; }); return h('ul.fl-lignes' + (l.length > 6 ? '.fl-large' : ''), {}, l.map(function (j) { var x = r.lignes[j.id]; return h('li' + (x.record ? '.fl-or' : ''), {}, jetonJoueur(j), h('b', {}, j.nom), h('span', {}, (x.record ? '🏅 ' : '') + gros(r.epreuve, x.mieux)[0])); })); }
    function unite(e) { var t = gros(e, 9)[1]; return { cri: 'La voix la plus forte', tour: 'Le plus longtemps sans tomber' }[e] || t.charAt(0).toUpperCase() + t.slice(1); }
    function carte() {
      var e = S.monde && S.monde.epreuve, r = S.resultat;
      if (S.phase === 'annonce') return tenir(h('div.fl-fiche', {}, h('p.fl-ou', {}, ou(S) + ' · ' + E[e].corps), h('h1', {}, h('span', {}, E[e].icone + ' '), E[e].nom), S.monde.reprise ? h('p.fl-place', {}, 'On y retourne : il lui reste ' + Math.max(1, Math.round(S.monde.pv0 * 100)) + ' % de ses forces.') : S.essai === 1 ? h('p.fl-place', {}, 'Faites de la place, et serrez bien vos téléphones.') : null, h('p.fl-regle', {}, E[e].tele), h('p.fl-faites', {}, 'Faites le geste : vous êtes prêts.'), prets()));
      if (S.phase === 'bilan' && r && r.final) return tenir(h('div.fl-fiche', {}, h('h1', {}, r.titre), h('p', {}, r.sousTitre), medailles(r.medailles, S), h('p.fl-chiffres', {}, [duree(r.secondes) + ' d’effort' + (r.temps ? ', record battu' : r.meilleur ? ', record ' + duree(r.meilleur) : ''), r.plumes > 1 && !r.meilleur && !r.temps ? r.plumes + ' plumes' : ''].filter(Boolean).join(' · ')), verres(S)));
      if (S.phase === 'bilan') return tenir(h('div.fl-fiche', {}, h('p.fl-ou', {}, ou(S)), h('h1', {}, r.titre), h('p', {}, r.sousTitre), h('p.fl-unite', {}, unite(r.epreuve)), lignes(r), r.as ? h('p.fl-faites', {}, '💥 Les plus gros coups : ' + nomDe(S, r.as) + '.') : null, verres(S)));
      if (S.phase === 'fin') return tenir(h('div.fl-fiche', {}, h('h1', {}, S.vaincue ? 'Toute la table a gagné !' : 'La Flemme a gagné'), h('ul.fl-lignes.fl-lecons', {}, S.classement.map(function (c) { return h('li', {}, h('span.pion', { style: '--c:' + c.couleur }, c.emoji), h('b', {}, c.nom), h('span', {}, c.lecon)); })))); return null;
    }
    var garde = veilleur(function () { return S; });
    return { el: el, scene: sc, trame: function (t) { garde.vu(); if (t.raz) { sc.recevoir(t); T = null; Z.suivre.raz(); return; } if (S.monde && t.m === S.essai) { if (t.j) T = t; if (t.plumes) plumes = t.plumes; if (sc.pret()) sc.recevoir(t); else (t.ev || []).forEach(quand); } },
      fin: function () { sc.fin(); garde.fin(); clearTimeout(crie); clearInterval(tic); if (compteur) compteur(); },
      maj: function (s) {
        var avant = cle; S = s; sc.charger(s); if (s.monde) T = s.monde.trame; var q = [s.phase, s.cle, JSON.stringify([s.classement, s.verres]), s.phase === 'annonce' ? s.joueurs.map(function (j) { return j.pret ? 1 : 0; }).join('') : ''].join('|');
        if (q !== cle) { cle = q; var meme = avant && avant.indexOf(s.phase + '|' + s.cle + '|') === 0, c = carte(); if (c && meme) c.classList.add('fl-meme'); remplir(voile, c); if (!meme) { hurler.la = false; clearTimeout(crie); poser(''); remplir(titre); if (s.phase === 'mort') plumes = 0; if (s.phase === 'arret' && avant && s.monde) hurler(s.monde.fini === 'gagne' ? E[s.monde.epreuve].gagne : 'Elle a tenu bon…', s.monde.fini === 'gagne' ? 'or' : 'calme', 2700); } }
        if (s.phase === 'decompte' && compteur === null && s.reste > 600) compteur = Effets.decompte(null, { de: 3, pas: Math.max(200, s.reste / 3.2), go: E[s.monde.epreuve].verbe.replace(/ ?!?$/, ' !'), dans: zone }); if (s.phase !== 'decompte' && s.phase !== 'jeu') { if (compteur) compteur(); compteur = null; } if (s.phase === 'jeu') compteur = null; el.classList.toggle('fl-nuit', perdu(s)); el.setAttribute('data-p', s.phase); el.style.setProperty('--t', teinte(s)); peindre();
      } };
  }

  // ---------- salle d'attente ----------
  function attente(s, moi, rang, regler) {
    var hote = s.hote === moi.id, j = joueurDe(s, moi.id);
    return h('div', {}, h('p', {}, 'Un canapé géant veut endormir toute la table. Seuls vos muscles lui font mal. Vous gagnez ou vous perdez ensemble.'), j && j.victoires ? h('p.note', {}, 'Tu as déjà mis la Flemme à plat ' + j.victoires + ' fois.') : null,
      hote ? [h('label', {}, 'La force de la Flemme'), rang([{ v: 'doux', t: 'Douce' }, { v: 'normal', t: 'Normale' }, { v: 'feroce', t: 'Féroce' }], s.flemme.niveau, regler('niveau'))] : null);
  }
  return { icone: '🛋️', depart: 'Lancer le combat', duree: 'Longueur du combat', trinque: 'Qui s’endort en plein effort trinque. Si l’épreuve est ratée, c’est qui a fait le plus de fautes, s’il est seul dans ce cas. Après la victoire, à trois et plus, le plus fort cogneur offre une pénalité.', signature: function (s) { return [s.flemme, s.joueurs.map(function (j) { return j.victoires; })]; }, etiquette: function (j, s) { return (j.bot ? 'coéquipier IA' : j.victoires ? j.victoires + (j.victoires > 1 ? ' Flemmes à plat' : ' Flemme à plat') : 'premier combat') + (j.id === s.hote ? ', hôte' : ''); }, attente: attente, telephone: telephone, tele: tele };
})();
