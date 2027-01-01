// Le cadre isolé dans lequel s'affiche un jeu créé : pas d'accès à la page, aux comptes, ni au réseau.
var Cree = (function () {
  var textes = null, codes = {};
  var AMBIANCES = {
    nuit: ['Nuit LAIP', '--fond:#10231f;--surface:#1f4238;--encre:#f6efdc;--doux:#a9c2b6;--accent:#ff6a4d;--sur-accent:#10231f;--accent2:#ffc94a;--bien:#7fd8b4;--mal:#ff7d6b;--ton0:#ff9d6e;--ton1:#7fd8b4;--ton2:#ffc94a;--ton3:#8ec5ff;--rond:18px;--police:Bricolage,system-ui,sans-serif;--titre:Bricolage,system-ui,sans-serif'],
    neon: ['Néon', '--fond:#0b0a1f;--surface:#1d1a45;--encre:#f2f0ff;--doux:#a7a1dc;--accent:#ff3fa4;--sur-accent:#16061f;--accent2:#28e0ff;--bien:#4dffb0;--mal:#ff5c7a;--ton0:#ff6ec0;--ton1:#4fe3ff;--ton2:#ffe14d;--ton3:#a78bff;--rond:14px;--police:Bricolage,system-ui,sans-serif;--titre:Bricolage,system-ui,sans-serif;--decor:radial-gradient(circle at 50% 110%,#3d1466 0,transparent 60%)'],
    papier: ['Papier', '--fond:#efe6d2;--surface:#fffaf0;--encre:#2a2622;--doux:#74695c;--accent:#c4402f;--sur-accent:#fffaf0;--accent2:#2f6f8f;--bien:#2e7d4f;--mal:#b3261e;--ton0:#f2a48f;--ton1:#a9d3b5;--ton2:#f3d27a;--ton3:#a9cbe0;--rond:6px;--police:Georgia,"Times New Roman",serif;--titre:Georgia,"Times New Roman",serif'],
    retro: ['Rétro', '--fond:#101410;--surface:#1e2a1e;--encre:#d7ffce;--doux:#86b27c;--accent:#ffb000;--sur-accent:#1a1200;--accent2:#5dff7a;--bien:#5dff7a;--mal:#ff6b57;--ton0:#ffb84d;--ton1:#7dff97;--ton2:#fff07a;--ton3:#7de3ff;--rond:2px;--police:ui-monospace,Menlo,Consolas,monospace;--titre:ui-monospace,Menlo,Consolas,monospace;--decor:repeating-linear-gradient(0deg,rgba(255,255,255,.035) 0 1px,transparent 1px 4px)'],
    bonbon: ['Bonbon', '--fond:#ffe3ee;--surface:#ffffff;--encre:#46213a;--doux:#8c5b7c;--accent:#e6366f;--sur-accent:#ffffff;--accent2:#7a4dd8;--bien:#148a62;--mal:#cf2f4a;--ton0:#ffa3bd;--ton1:#9fe5c9;--ton2:#ffd97a;--ton3:#b9c6ff;--rond:26px;--police:Bricolage,system-ui,sans-serif;--titre:Bricolage,system-ui,sans-serif'],
  };
  function lire(u) { return fetch(u).then(function (r) { if (!r.ok) throw new Error('fichier absent : ' + u); return r.text(); }); }
  function fournitures() { return textes || (textes = Promise.all([lire('/kit.js'), lire('/kit.css')]).catch(function (e) { textes = null; throw e; })); }
  // La 3D pèse 670 Ko : elle n'est chargée que pour un jeu qui s'en sert.
  var trois = null; function moteur3d(c) { return !/kit\.scene3d\b/.test(c.ecran) ? Promise.resolve('') : trois || (trois = lire('/trois.js').catch(function (e) { trois = null; throw e; })); }
  function code(jeu) { var k = jeu.id + ' ' + jeu.version; return codes[k] || (codes[k] = api('/api/atelier/ecran?id=' + encodeURIComponent(jeu.id) + '&v=' + jeu.version).catch(function (e) { delete codes[k]; throw e; })); }
  function sans(t, balise) { return String(t).replace(new RegExp('</(' + balise + ')', 'gi'), '<\\/$1'); }
  // Seules images permises hors du code : les grandes images d'un jeu livré avec LAIP, dans public/images-jeux/<id>/.
  function page(kit, css, c, trois) {
    var o = location.origin, a = (AMBIANCES[c.ambiance] || AMBIANCES.nuit)[1];
    return '<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data: ' + o + '/images-jeux/; font-src ' + o + '"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">' +
      '<style>@font-face{font-family:Bricolage;src:url(' + o + '/polices/bricolage.woff2) format("woff2");font-weight:200 800;font-stretch:75% 100%;font-display:swap}:root{' + a + '}' + css + sans(c.css || '', 'style') + '</style></head><body><div id="jeu"></div><script>try{(' + ajouterEmojis + ')("' + o + '")}catch(e){}</scr' + 'ipt>' + (trois ? '<script>' + sans(trois, 'script') + '</scr' + 'ipt>' : '') + '<script>' + sans(kit, 'script') + '</scr' + 'ipt>' +
      // Le code du jeu ne voit que kit : les noms qui mènent ailleurs sont masqués. Il a sa propre fonction à l'intérieur : il peut appeler une variable KIT, top ou open sans gêner personne.
      '<script>try{KIT.brancher((function(window,self,top,parent,frames,document,location,history,navigator,fetch,XMLHttpRequest,WebSocket,EventSource,localStorage,sessionStorage,indexedDB,open,postMessage,KIT){"use strict";return (function(){\n' + sans(c.ecran, 'script') + '\n;return typeof ecran==="function"?ecran:null})()})())}catch(e){KIT.plainte("écran",e)}</scr' + 'ipt></body></html>';
  }
  // o : { surAction, surErreur, surPret, surInspection, code }
  function cadre(jeu, o) {
    var f = h('iframe.cadre-jeu', { sandbox: 'allow-scripts', title: jeu.nom || 'Jeu', referrerpolicy: 'no-referrer' }), pret = false, dernier = null, charge = 0, mort = false;
    function recevoir(e) {
      if (e.source !== f.contentWindow || !e.data || typeof e.data !== 'object') return; var m = e.data;
      if (m.type === 'pret' && !mort) { pret = true; if (dernier) f.contentWindow.postMessage(dernier, '*'); if (o.surPret) o.surPret(); }
      if (m.type === 'action' && o.surAction) o.surAction(m.a);
      if (m.type === 'erreur' && o.surErreur) o.surErreur(String(m.texte).slice(0, 500));
      if (m.type === 'inspection' && o.surInspection) o.surInspection(m.n, m.r);
      if (m.type === 'son' && o.sonore && o.sonore()) sonner(m.nom);
      if (m.type === 'cri' && o.crier && o.crier()) Effets.cri(String(m.nom));
      if (m.type === 'vibrer') Effets.vibrer(Math.min(400, +m.ms || 60));
    }
    window.addEventListener('message', recevoir);
    // Une fois prêt, un cadre ne se charge qu'une fois (avant, il peut charger une page vide). S'il tente d'aller ailleurs, on le ferme.
    f.addEventListener('load', function () { if (pret && ++charge > 1 && !mort) { mort = true; f.remove(); if (o.surErreur) o.surErreur('le jeu a tenté de quitter son cadre'); } });
    Promise.all([fournitures(), o.code ? Promise.resolve(o.code) : code(jeu)]).then(function (r) { return moteur3d(r[1]).then(function (t) { f.srcdoc = page(r[0][0], r[0][1], r[1], t); }); }).catch(function (e) { if (o.surErreur) o.surErreur(e.message); });
    return { el: f, voir: function (m) { m.type = 'vue'; dernier = m; if (pret && f.contentWindow) f.contentWindow.postMessage(m, '*'); }, envoyer: function (m) { if (pret && f.contentWindow) f.contentWindow.postMessage(m, '*'); }, fin: function () { mort = true; window.removeEventListener('message', recevoir); } };
  }
  function sonner(n) {
    var S = { bien: [[659, 0], [880, 0.09]], mal: [[220, 0, 0.3], [165, 0.12, 0.4]], top: [[880, 0, 0.12]], clic: [[620, 0, 0.05]], tic: [[1200, 0, 0.03]], fin: [[523, 0], [659, 0.12], [784, 0.24], [1047, 0.36, 0.7]], coup: [[120, 0, 0.18]] }; if (S[n]) Son.jouer(S[n], n === 'mal' ? 'sawtooth' : undefined);
  }
  return { cadre: cadre, AMBIANCES: AMBIANCES };
})();

// ---------- une partie d'un jeu créé, dans LAIP ----------
var ModuleCree = (function () {
  function regles(c) { return h('div', {}, h('p.format', {}, 'Imaginé par ' + c.createur.emoji + ' ' + c.createur.pseudo), h('ol.regles-cree', {}, c.regles.map(function (r) { return h('li', {}, r.replace(/ ([:;!?»])/g, '\u00a0$1').replace(/« /g, '«\u00a0')); }))); }
  // De combien de degrés le téléphone penche sur le côté, qu'il soit tenu droit ou presque à plat ; entre les deux, on passe d'une mesure à l'autre en douceur.
  function cote() {
    var r = Math.PI / 180, b = Capteurs.beta * r, x = Math.cos(b) * Math.sin((Capteurs.gamma || 0) * r), droit = Math.sqrt(x * x + Math.sin(b) * Math.sin(b)), a = Math.asin(Math.max(-1, Math.min(1, x))) / r, k = Capteurs.roulis === null ? 0 : Math.max(0, Math.min(1, (droit - 0.35) / 0.35)), d;
    if (k) { k = k * k * (3 - 2 * k); d = ((Capteurs.roulis + 180) % 360 + 360) % 360 - 180; if (Math.abs(d) > 90) d -= d > 0 ? 180 : -180; a += (d - a) * k; } return a;
  }
  function scene(s, live, tele) { // le cadre du jeu, et ce qu'on lui envoie
    var plaint = false, annonce = '', sonore = function () { return tele || live.salon && live.salon.hote === (live.salon.moi || {}).id && !Direct.tele; };
    var c = Cree.cadre(s.cree, { sonore: function () { return Son.actif && sonore(); }, crier: function () { return !tele || Son.actif; }, surAction: function (a) { api('/api/action', { type: 'jeu', v: a }).catch(function (e) { if (e.code) dire(e.message); }); },
      surErreur: function (t) { if (!plaint) { plaint = true; console.log(t); if (!tele) { api('/api/atelier/plainte', { id: s.cree.id, texte: t }).catch(function () {}); dire('Ce jeu a un défaut d’affichage. Son créateur pourra le réparer dans l’atelier.', 5000); } } } });
    function sent() { return !tele && !!Capteurs.incline && Reprise.dit.mouvement !== false; } // faux aussi pour qui préfère jouer au doigt
    var pente = setInterval(function () { if (sent()) c.envoyer({ type: 'capteurs', x: Math.max(-1, Math.min(1, Capteurs.gamma / 35)), y: Math.max(-1, Math.min(1, (Capteurs.beta - 35) / 35)), roulis: Capteurs.roulis === null ? null : penche(Capteurs.roulis), tourne: Capteurs.tourne, cote: cote() }); }, 33);
    var voix = !tele && /micro/.test((s.cree.besoins || []).join()) ? setInterval(function () { if (Micro.analyse) { var fort = Micro.perdu ? 0 : Micro.niveau(); c.envoyer({ type: 'micro', v: fort, h: fort > 0.12 ? Micro.hauteur() : 0 }); } }, 50) : 0;
    // L'image de la caméra passe en petit du téléphone au cadre du jeu, sans sortir du téléphone. Seule une photo prise au bouton part vers le PC, et elle y reste.
    var oeil = 0; function regarder() {
      if (oeil || tele || !/camera/.test((s.cree.besoins || []).join()) || !Camera.flux) return; var film = h('video', { playsinline: true, muted: true, autoplay: true }), petit = h('canvas', { width: 160, height: 120 }); film.muted = true; film.srcObject = Camera.flux; film.play().catch(function () {});
      oeil = setInterval(function () { if (film.srcObject !== Camera.flux && Camera.flux) { film.srcObject = Camera.flux; film.play().catch(function () {}); } if (!film.videoWidth) return; var g = petit.getContext('2d', { willReadFrequently: true }), k = Math.max(160 / film.videoWidth, 120 / film.videoHeight), l = film.videoWidth * k, t = film.videoHeight * k; g.drawImage(film, (160 - l) / 2, (120 - t) / 2, l, t); c.envoyer({ type: 'camera', l: 160, h: 120, px: g.getImageData(0, 0, 160, 120).data.buffer }); }, 110);
    }
    if (!tele) Capteurs.secousse = function () { if (sent()) c.envoyer({ type: 'capteurs', secousse: true }); };
    return { el: c.el, fin: function () { clearInterval(pente); clearInterval(voix); clearInterval(oeil); Capteurs.secousse = null; c.fin(); }, voir: function (t, S) {
      if (!t || !t.vue) return; var vue; try { vue = JSON.parse(t.vue); } catch (e) { return; } if (!vue) return; regarder();
      c.voir({ vue: vue, moi: tele ? null : t.moi, joueurs: S.joueurs.map(function (j) { return { id: String(j.id), nom: j.nom, emoji: j.emoji, couleur: j.couleur }; }), teleVisible: Direct.tele, social: Social.actif(S), capteurs: sent(), micro: !tele && !!Micro.analyse, camera: !!oeil, muet: S.pause });
      if (typeof vue.annonce === 'string' && vue.annonce !== annonce) { annonce = vue.annonce; if (S.options.voix && sonore()) Voix.dire(annonce.slice(0, 300)); }
    } };
  }
  function podium(s) { var g = s.classement.filter(function (c) { return c.place === 1; }).map(function (c) { return c.nom; }), seul = s.classement.length < 2; return h('div.podium', {}, h('h1', {}, s.sansScore ? 'Partie arrêtée' : seul ? 'Partie finie' : g.length === s.classement.length ? 'Égalité parfaite' : g.join(' et ') + (g.length > 1 ? ' l’emportent' : ' l’emporte')), s.erreurJeu ? h('p', {}, s.erreurJeu) : null, s.sansScore ? null : h('ol', {}, s.classement.map(function (c) { return h('li.place' + c.place, {}, h('b.rang-n', {}, c.place), h('span.gros', {}, c.emoji), h('div', {}, h('b', {}, c.nom), h('small', {}, c.bot ? 'joueur IA' : '')), h('span.gain', {}, c.pos + (Math.abs(c.pos) > 1 ? ' points' : ' point'))); }))); }
  function telephone(s, live, outils) { // outils.moi : le joueur de ce téléphone
    var moi = outils.moi, S = s, L = live, cle = null, sc = null, vues = {}, plein = null, titre = h('b', {}), corps = h('div.corps-cree'), image = null, garde = 0, sens = '';
    // Ce dont le jeu a besoin en pleine partie. Rien pour qui regarde.
    function besoins() { return garde && S.moi && S.phase === 'cree' ? S.cree.besoins || [] : []; }
    function doigt() { if (Reprise.manque(besoins(), true).length) dire('Tu joues au doigt. Si tu changes d’avis, touche ≡ en haut.', 5000); }
    // Un téléphone sans micro ou sans gestes (page rechargée, règles laissées passer) les retrouve d'un bouton, à la place du titre : le jeu ne bouge pas. Qui a refusé, ou préféré le doigt, ne le trouve que dans le menu.
    var rappel = Reprise.bouton('.rappel', doigt);
    function guetter() {
      var q = [!!Micro.analyse, !!Capteurs.incline, Reprise.dit.mouvement, !!Camera.flux].join(); if (q !== sens) { sens = q; if (sc) sc.voir(image, S); } // le jeu apprend aussitôt ce qui vient de revenir
      rappel.voir(S.pause); titre.style.display = rappel.style.display === 'none' ? '' : 'none';
    }
    // L'écran des règles. « J'ai compris » demande aussi ce que le jeu attend du téléphone : un invité pressé passait à côté des boutons d'essai, puis criait pour rien. Qui préfère le doigt le dit.
    function accueil(s) {
      var demande = s.cree.besoins || [], oui = h('button.principal', { type: 'button', onclick: function () { partir(Reprise.demander(demande)); } }, 'J’ai compris'), non = h('button.lien', { type: 'button', onclick: function () { Reprise.laisser(demande); partir(Promise.resolve()); } }, 'Je préfère jouer au doigt');
      function partir(reponses) { oui.disabled = non.disabled = true; oui.textContent = 'Réponds «\u00a0Autoriser\u00a0»'; reponses.then(function () { oui.textContent = 'On attend les autres'; if (S.phase === 'regles') agir({ type: 'pret' }); }); }
      // Page simple (http) : le téléphone n'y donne aucun capteur. On le dit en haut, avant les règles, une seule fois pour tout ce qui manque.
      var nue = s.moi && demande.length && !window.isSecureContext && 'ontouchstart' in window && Essai.securisee(), avis = nue ? h('div.sans-capteurs', {}, h('b', {}, '📳 Ce téléphone joue sans ses capteurs'), h('p', {}, 'Ce jeu se joue avec ' + demande.map(function (q) { return (Reprise.QUOI[q] || {}).nom; }).filter(Boolean).join(', ').replace(/, ([^,]*)$/, ' et $1') + ', que cette page ne peut pas ouvrir. Ta place est gardée.'), h('a.principal', { href: nue }, 'Ouvrir la page sécurisée')) : s.moi && demande.indexOf('mouvement') >= 0 && Capteurs.sansGestes() && (Capteurs.demande || Capteurs.bloque) ? h('div.sans-capteurs', {}, h('b', {}, '📳 Tes gestes n’arrivent pas'), h('p', {}, Capteurs.pourquoi())) : null;
      return h('div.accueil-cree', {}, avis, h('span.enorme-icone', {}, s.cree.icone), h('h1', {}, s.nomJeu), regles(s.cree), s.moi && !nue ? demande.filter(function (b) { return b !== 'selfie' && !(avis && b === 'mouvement'); }).map(function (b) { return Essai.monter(b, 'J’ai compris'); }) : null, sablier(), s.moi ? h('div.pied-regles', {}, oui, demande.some(function (q) { return Reprise.QUOI[q] && Reprise.QUOI[q].possible(); }) ? non : null) : null);
    }
    function menu() {
      var hote = S.hote === moi.id, l = Reprise.manque(besoins(), true);
      outils.feuille(S.nomJeu, h('div', {}, l.length ? h('button.principal', { type: 'button', onclick: function () { outils.fermer(); Reprise.demander(l, true).then(doigt); } }, Reprise.nom(l)) : null, regles(S.cree), hote ? outils.ambiance(S.options, function (k) { return function (v) { var a = { type: 'regler' }; a[k] = v; agir(a); }; }) : null,
        h('div.rang', {}, hote ? h('button.secondaire', { type: 'button', onclick: function () { outils.fermer(); agir({ type: 'terminer' }); } }, 'Finir maintenant') : null, h('button.lien', { type: 'button', onclick: function () { outils.fermer(); agir({ type: 'quitter' }); } }, 'Quitter la partie')), Atelier.bouton(S.cree, moi, outils)));
    }
    // En temps réel, la pénalité attend en haut de l'écran la fin de la partie ; sinon elle prend toute la place.
    function trinquer() {
      var v = S.verres.filter(function (x) { return moi && x.id === moi.id && !vues[x.n]; })[0]; if (plein && (!v || plein.n !== v.n || plein.p !== S.phase)) { plein.remove(); plein = null; } if (!v || plein) return;
      function fini() { vues[v.n] = 1; plein.remove(); plein = null; trinquer(); }
      if (S.cree.vif && S.phase === 'cree') { plein = h('button.verre-vif', { type: 'button', onclick: fini }, (v.boit ? '🍺 Bois ' : '🎭 ') + v.texte + (v.motif ? ' · ' + v.motif : '')); }
      else plein = h('div.plein' + (v.boit ? '' : '.gage'), { role: 'alertdialog', 'aria-label': 'Pénalité' }, h('div.icone-plein', {}, v.boit ? '🍺' : '🎭'), h('h1', {}, v.boit ? 'Bois ' + v.texte : 'Ton gage'), v.boit ? null : h('p.gros-gage', {}, v.texte), v.motif ? h('p', {}, v.motif.charAt(0).toUpperCase() + v.motif.slice(1)) : null,
        h('button.principal', { type: 'button', onclick: fini }, 'C’est fait'), v.boit ? h('button.lien', { type: 'button', onclick: function () { agir({ type: 'echanger', n: v.n }); fini(); } }, 'Plutôt un gage') : null);
      plein.n = v.n; plein.p = S.phase; document.body.appendChild(plein); Effets.vibrer([200, 80, 200]);
    }
    return { el: h('main.jeu-cree', {}, h('header.barre', {}, titre, rappel, Pause.bouton(), h('button.croix', { type: 'button', 'aria-label': 'Menu de la partie', onclick: menu }, '≡')), corps),
      fin: function () { clearInterval(garde); garde = 0; Reprise.suivre(null); if (sc) sc.fin(); if (plein) plein.remove(); outils.fermer(); },
      trame: function (m) { image = m; if (sc) sc.voir(m, S); },
      maj: function (s, live) {
        S = s; L = live; image = s.trame; titre.textContent = s.cree.icone + ' ' + s.nomJeu + (s.pause ? ' · pause' : '');
        if (cle !== s.phase + s.cle) {
          cle = s.phase + s.cle; if (sc) { sc.fin(); sc = null; } Camera.avant = (s.cree.besoins || []).indexOf('selfie') >= 0;
          if (s.phase === 'regles') remplir(corps, accueil(s));
          if (s.phase === 'cree') { sc = scene(s, live, false); remplir(corps, sc.el); garde = garde || setInterval(guetter, 400); Reprise.suivre(besoins); }
          if (s.phase === 'fin') remplir(corps, h('div.accueil-cree', {}, podium(s), s.hote === (moi || {}).id ? h('button.principal', { type: 'button', onclick: function () { agir({ type: 'rejouer' }); } }, 'Rejouer') : h('p.attente', {}, 'L’hôte peut relancer une partie.'), Atelier.bouton(s.cree, moi, outils), h('button.lien', { type: 'button', onclick: function () { agir({ type: 'quitter' }); } }, 'Retour au hall')));
        }
        if (sc) sc.voir(s.trame, s); guetter(); trinquer();
      } };
  }
  function tele(s, live) {
    var cle = null, sc = null, S = s, corps = h('div.corps-cree'), verres = h('div.verres-tele'), pause = h('div.pause-tele', {}, 'Pause');
    // Une petite fenêtre, ou une télé très agrandie, montre la même image en plus petit : le jeu a toujours au moins les 1280 pixels de large pour lesquels il a été contrôlé.
    function ajuster() { if (!sc) return; var z = Math.min(1, window.innerWidth / 1280), e = sc.el.style; e.flex = z < 1 ? 'none' : ''; e.width = z < 1 ? '1280px' : ''; e.height = z < 1 ? Math.round(window.innerHeight / z) + 'px' : ''; e.transformOrigin = '0 0'; e.transform = z < 1 ? 'scale(' + z + ')' : ''; }
    window.addEventListener('resize', ajuster);
    return { el: h('div.tv.tele-cree', {}, corps, verres, pause), fin: function () { window.removeEventListener('resize', ajuster); if (sc) sc.fin(); }, trame: function (m) { if (sc) sc.voir(m, S); }, maj: function (s, live) {
      S = s; pause.style.display = s.pause ? '' : 'none';
      if (cle !== s.phase + s.cle) {
        cle = s.phase + s.cle; if (sc) { sc.fin(); sc = null; }
        if (s.phase === 'regles') remplir(corps, h('div.accueil-cree', {}, h('span.enorme-icone', {}, s.cree.icone), h('h1', {}, s.nomJeu), regles(s.cree), sablier()));
        if (s.phase === 'cree') { sc = scene(s, live, true); remplir(corps, sc.el); ajuster(); }
        if (s.phase === 'fin') remplir(corps, h('div.accueil-cree', {}, podium(s)));
      }
      if (sc) sc.voir(s.trame, s);
      var l = s.verres.slice(-3); if (l.length && l[l.length - 1].n !== verres.n) { verres.n = l[l.length - 1].n; var v = l[l.length - 1]; remplir(verres, h('div.verre-cree', {}, h('span', {}, v.boit ? '🍺' : '🎭'), h('b', {}, Tele.nom(s, v.id) + (v.boit ? ' boit ' : ' : ') + v.texte), v.motif ? h('small', {}, v.motif) : null)); clearTimeout(verres.m); verres.m = setTimeout(function () { remplir(verres); }, 6000); }
    } };
  }
  return { icone: '✨', depart: 'Lancer la partie', duree: null, sansDuree: true, trinque: 'Les pénalités du jeu deviennent des gorgées.', signature: function (s) { return [s.cree.id, s.cree.version]; }, etiquette: function (j, s) { return j.bot ? 'joueur IA' : j.id === s.hote ? 'hôte' : 'prêt'; },
    attente: function (s) { return h('div.fiche-cree', {}, h('p', {}, s.cree.accroche), regles(s.cree), h('small', {}, s.cree.duree)); }, telephone: telephone, tele: tele };
})();
function moduleDe(s) { return s.cree ? ModuleCree : Modules[s.jeu]; }
