// Les manettes : ce que le téléphone affiche pendant chaque défi. Chaque fonction renvoie { el, maj?, fin? }.
var Manettes = (function () {
  // Les horloges des mini-jeux s'arrêtent pendant la pause (voir effets.js) : ces noms remplacent ceux du navigateur dans tout ce fichier.
  var performance = Pause.performance, setTimeout = Pause.setTimeout, clearTimeout = Pause.clearTimeout, setInterval = Pause.setInterval, clearInterval = Pause.clearInterval, requestAnimationFrame = Pause.requestAnimationFrame;
  function choix(options, envoyer, classe) {
    var fait = false, el = h('div.choix' + (classe || ''));
    options.forEach(function (o) {
      el.appendChild(h('button.option' + (o.classe || ''), { type: 'button', style: o.style, onclick: function (e) {
        if (fait) return; fait = true; e.currentTarget.classList.add('pris'); el.classList.add('clos'); envoyer(o.rep);
      } }, o.lettre ? h('b.lettre', {}, o.lettre) : null, o.icone ? h('b.gros', {}, o.icone) : null, h('span', {}, o.texte)));
    });
    return el;
  }
  function attente(texte) { return h('p.attente', {}, texte); }
  function boucle(f) { var vivant = true; (function pas(t) { if (!vivant) return; f(t); requestAnimationFrame(pas); })(performance.now()); return function () { vivant = false; }; }

  // L'échelle des cartes, de 1 à 10 : la moitié basse et la moitié haute, toujours visibles.
  function echelle(n, zone) {
    return h('div.echelle' + (zone ? '.' + zone : ''), {}, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(function (x) { return h('i.' + (x > 5 ? 'haut' : 'bas') + (x === n ? '.ici' : ''), {}, x); }), h('span', {}, 'basse'), h('span', {}, 'haute'));
  }
  // Compter des gestes jusqu'à la fin du temps : secouer (o.secousse) ou cliquer. Le départ est donné par le 3, 2, 1.
  // Avec o.but = { cible, marge }, il faut s'arrêter dessus : une demi-seconde et quelque sans bouger valide, un geste de trop fait perdre.
  function marteler(d, o, envoyer) {
    var n = 0, fini = false, debut = performance.now() - d.deja * 1000, dernier = debut, T = d.public.secondes, B = o.but, compteur = h('b.grandnombre', {}, 0), info = h('p', {}, o.dit), reste = h('i'), stop;
    var pad = h((o.secousse ? 'div' : 'button') + '.pad.seisme' + (o.secousse ? '.secousse' : '.clic') + (B ? '.objectif' : ''), o.secousse ? {} : { type: 'button' }, B ? h('small.but', {}, 'Objectif ' + B.cible + (B.marge ? ', à ' + B.marge + ' près' : ' pile')) : null, compteur, info, h('span.temps', {}, reste));
    function dedans() { return B && n >= B.cible - B.marge && n <= B.cible + B.marge; }
    function terminer(texte) {
      if (fini) return; fini = true; stop(); info.textContent = texte || (B ? dedans() ? 'Pile dedans !' : 'Trop peu' : 'Terminé !'); pad.classList.add('clos'); Effets.vibrer([60, 40, 160]);
      envoyer({ n: n, ms: Math.min(T * 1000, Math.max(0, Math.round((B && dedans() ? dernier : performance.now()) - debut))) });
    }
    function coup() {
      if (fini) return; n++; dernier = performance.now(); compteur.textContent = n; pad.style.setProperty('--r', Math.min(1, B ? n / B.cible : n / d.prive.cible / 1.5)); pad.classList.toggle('tape', n % 2 === 1);
      Direct.envoyer([Math.min(1, B ? n / (B.cible + B.marge) : n / o.haut), n]); if (n % 10 === 0 && !o.secousse) Effets.vibrer(20);
      if (B) { pad.classList.toggle('dedans', dedans()); if (dedans()) info.textContent = 'Stop ! Ne bouge plus'; if (n > B.cible + B.marge) { pad.classList.add('rate'); terminer('Dépassé !'); } }
    }
    stop = boucle(function (t) { var s = (t - debut) / 1000; reste.style.transform = 'scaleX(' + Math.max(0, 1 - s / T) + ')'; if (s >= T || dedans() && t - dernier > 700) terminer(); });
    if (o.secousse) {
      Capteurs.secousse = coup;
      // En principe jamais : le PC ne propose ce mini-jeu que si tous les téléphones sentent le mouvement. Mais une page a pu être rechargée.
      if (!Capteurs.actif) { info.textContent = ''; info.appendChild(Capteurs.possible() ? h('button.principal', { type: 'button', onclick: function () { Capteurs.demander().then(function () { info.textContent = o.dit; }).catch(function (e) { info.textContent = e.message; }); } }, 'Activer le mouvement') : h('span', {}, 'Ce téléphone ne sent pas le mouvement.')); }
    } else pad.addEventListener('pointerdown', function (e) { e.preventDefault(); coup(); });
    return { el: pad, fin: function () { Capteurs.secousse = null; terminer(); } };
  }

  // Les yeux, les flammes et les crânes qui s'ouvrent dans le noir. o.change(r) à chaque touche, o.dit(r) pour le score affiché.
  function regards(d, envoyer, o) {
    if (d.social) return guetter(d, envoyer, o);
    var T = d.public.secondes, R = Attention.regards(d.public.graine, T, d.public.palier).filter(function (x) { return x.t >= d.deja; }), r = { n: 0, c: 0, mort: false }, somme = 0, fini = false, m = [], VU = { oeil: 'Œil', flamme: 'Flamme', crane: 'Crâne', masque: 'Œil' };
    var terrain = h('div.terrain'), info = h('p.centre', {}, 'Crève les yeux. 🔥 brûle, 💀 tue');
    function terminer(texte) { if (fini) return; fini = true; m.forEach(clearTimeout); remplir(terrain, h('p.centre.fin-terrain', {}, texte || 'Terminé !')); envoyer({ n: r.n, c: r.c, mort: r.mort, ms: r.n ? somme / r.n : 0 }); }
    function ouvrir(x) {
      var ouvertA = performance.now();
      var b = h('button.oeil.' + x.quoi, { type: 'button', 'aria-label': VU[x.quoi], style: 'left:calc(' + x.x + ' * (100% - 78px));top:calc(' + x.y + ' * (100% - 78px));animation-duration:' + x.vie + 's' }, x.quoi === 'oeil' || x.quoi === 'masque' ? h('i') : h('span', {}, x.quoi === 'flamme' ? '🔥' : '💀'));
      if (x.quoi === 'masque') m.push(setTimeout(function () { if (b.mort || fini) return; b.classList.add('crane', 'demasque'); remplir(b, h('span', {}, '💀')); }, x.tourne * 1000));
      b.addEventListener('pointerdown', function (e) {
        e.preventDefault(); if (fini || b.mort) return; var q = Attention.visage(x, x.t + (performance.now() - ouvertA) / 1000); if (q === 'tourne') return; b.mort = true; b.classList.add('touche-oeil');
        if (q === 'oeil') { r.n++; somme += performance.now() - ouvertA; } else { if (q === 'flamme') r.c++; else r.mort = true; Effets.vibrer(r.mort ? [300, 80, 300] : [90, 40, 90]); }
        info.textContent = o.dit(r); o.change({ n: r.n, c: r.c, mort: r.mort }); if (r.mort) { terrain.classList.add('mort'); Effets.cri('impact', 0.7); return terminer('💀 Un crâne t’a tué'); }
        m.push(setTimeout(function () { b.remove(); }, 180));
      });
      terrain.appendChild(b); m.push(setTimeout(function () { b.mort = true; b.remove(); }, x.vie * 1000));
    }
    R.forEach(function (x) { m.push(setTimeout(function () { if (!fini) ouvrir(x); }, (x.t - d.deja) * 1000)); });
    m.push(setTimeout(function () { terminer(); }, (T - d.deja) * 1000));
    return { el: h('div', {}, terrain, info), arreter: terminer, fin: function () { terminer(); } };
  }

  // Mode social : les mêmes yeux, mais chacun dans une des six zones de la télé. On touche la zone, sans viser.
  // Sans télé, les six touches montrent elles-mêmes ce qui s'ouvre (la feuille de style le cache quand la télé est là).
  function guetter(d, envoyer, o) {
    var A = Attention, T = d.public.secondes, G = Attention.guet(d.public.graine, T, d.public.palier), debut = performance.now() - (d.ecoule || 0), pris = {}, r = { n: 0, c: 0, mort: false }, somme = 0, fini = false, info = h('p.centre.sc-dit', {}, o.dit(r)), stop;
    function s() { return (performance.now() - debut) / 1000; }
    function terminer(texte) { if (fini) return; fini = true; stop(); Z.el.classList.add('clos'); info.textContent = texte || 'Terminé !'; envoyer({ n: r.n, c: r.c, mort: r.mort, ms: r.n ? somme / r.n : 0 }); }
    var Z = Social.zones('button', function (z) {
      if (fini) return; var t = s(), i = Attention.ouvertDans(G, z, t); if (i < 0 || pris[i]) return; var x = G[i], q = A.visage(x, t); if (q === 'tourne') return; pris[i] = true;
      if (q === 'oeil') { r.n++; somme += (t - x.t) * 1000; Effets.vibrer(25); } else { if (q === 'flamme') r.c++; else r.mort = true; Effets.vibrer(r.mort ? [300, 80, 300] : [90, 40, 90]); }
      Z.eclat(z, q === 'oeil'); info.textContent = o.dit(r); o.change({ n: r.n, c: r.c, mort: r.mort }); if (r.mort) { Effets.cri('impact', 0.7); terminer('💀 Un crâne t’a tué'); }
    });
    stop = boucle(function () { var t = s(); Social.montrerYeux(Z, G, t, pris); if (t >= T) terminer(); });
    return { el: h('div', {}, Z.el, info), arreter: terminer, fin: function () { terminer(); } };
  }
  function tapoter(d, envoyer) {
    var A = Attention, P = A.POINTS, T = d.public.secondes, L = A.allumages(d.public.graine, T, d.public.palier), debut = performance.now() - (d.ecoule || 0), n = 0, f = 0, ms = 0, fini = false, info = h('p.centre.sc-dit', {}, '0 point'), stop;
    function s() { return (performance.now() - debut) / 1000; }
    function points() { return Math.max(0, P.bon * n + P.faute * f); }
    var Z = Social.zones('button', function (z) {
      if (fini) return; var t = s(), v = A.toucheZone(L, z, t); if (!v) return;
      if (v === 'bon') { n++; ms = t * 1000; } else { f += v === 'crane' ? 2 : 1; Effets.vibrer([90, 40, 90]); }
      Z.eclat(z, v === 'bon'); info.textContent = points() + ' point' + (points() > 1 ? 's' : ''); Direct.envoyer([Math.min(1, points() / 200), points()]);
    });
    function terminer() { if (fini) return; fini = true; stop(); Z.el.classList.add('clos'); Effets.vibrer([60, 40, 160]); envoyer({ n: n, f: f, ms: Math.min(T * 1000, ms) }); }
    stop = boucle(function () { var t = s(); Social.montrerCible(Z, L, t); if (t >= T) terminer(); });
    return { el: h('div', {}, Z.el, info), fin: terminer };
  }

  return {
    reflexe: function (d, envoyer) {
      var pad = h('button.pad', { type: 'button' }, h('span', {}, 'Attends le vert')), txt = pad.firstChild, vertA = 0, fini = false, minuteries = [];
      var apres = function (ms, f) { minuteries.push(setTimeout(f, ms)); };
      d.prive.feintes.forEach(function (t, i) {
        apres(t, function () { if (!fini) { pad.className = 'pad feinte' + (i % 3); txt.textContent = ['Pas encore', 'Presque', 'Raté, c’est jaune'][i % 3]; } });
        apres(t + 420, function () { if (!fini) { pad.className = 'pad'; txt.textContent = 'Attends le vert'; } });
      });
      apres(d.prive.vert, function () { if (fini) return; pad.className = 'pad vert'; txt.textContent = 'MAINTENANT'; requestAnimationFrame(function () { vertA = performance.now(); }); });
      pad.addEventListener('pointerdown', function (e) {
        e.preventDefault(); if (fini) return; fini = true;
        if (!vertA) { pad.className = 'pad rate'; txt.textContent = 'Trop tôt !'; envoyer({ faux: true }); }
        else { var ms = performance.now() - vertA; pad.classList.add('fait'); txt.textContent = Math.round(ms) + ' ms'; envoyer({ ms: ms }); }
      });
      return { el: pad, fin: function () { minuteries.forEach(clearTimeout); } };
    },
    culture: function (d, envoyer) {
      return { el: h('div', {}, h('p.categorie', {}, d.public.categorie, d.public.ia ? ' · question inédite' : ''), h('h2.question', {}, d.public.question),
        choix(d.public.choix.map(function (c, i) { return { texte: c, lettre: 'ABCD'.charAt(i), rep: { c: i }, classe: '.q' + i }; }), envoyer, '.liste')) };
    },
    estimation: function (d, envoyer) {
      var p = d.public, v = Math.round((p.min + p.max) / 2), pas = p.max - p.min > 5000 ? 5 : 1;
      var affiche = h('output.grandnombre', {}, v), unite = h('span.unite', {}, p.unite);
      var regler = function (x) { v = Math.min(p.max, Math.max(p.min, x)); affiche.textContent = v; curseur.value = v; };
      var curseur = h('input', { type: 'range', min: p.min, max: p.max, value: v, step: 1, 'aria-label': 'Ton estimation', oninput: function (e) { regler(+e.target.value); } });
      var bouton = h('button.principal', { type: 'button', onclick: function () { bouton.disabled = true; curseur.disabled = true; envoyer({ v: v }); } }, 'Je valide');
      return { el: h('div', {}, h('h2.question', {}, p.question), h('div.centre', {}, affiche, ' ', unite), curseur,
        h('div.rang.centre', {}, h('button.petit', { type: 'button', 'aria-label': 'Moins', onclick: function () { regler(v - pas); } }, '−' + pas), h('button.petit', { type: 'button', 'aria-label': 'Plus', onclick: function () { regler(v + pas); } }, '+' + pas)), bouton) };
    },
    lecture: function (d, envoyer) {
      return { el: h('div', {}, h('h2.question', {}, 'Que vas-tu choisir ? Elle croit déjà le savoir.'), choix(d.public.symboles.map(function (s, i) { return { icone: s, texte: ['Lune', 'Feu', 'Feuille'][i], rep: { c: i } }; }), envoyer, '.trois')) };
    },
    dilemme: function (d, envoyer) {
      return { el: h('div', {}, h('h2.question', {}, 'Regarde les autres dans les yeux, puis décide.'), choix([{ icone: '🤝', texte: 'Partager', rep: { t: 'partage' }, classe: '.bon' }, { icone: '🗡️', texte: 'Trahir', rep: { t: 'trahit' }, classe: '.mauvais' }], envoyer, '.deux')) };
    },
    vote: function (d, envoyer, s) {
      return { el: h('div', {}, h('h2.question', {}, d.public.question), choix(s.joueurs.filter(function (j) { return j.id !== s.moi.id; }).map(function (j) { return { icone: j.emoji, texte: j.nom, rep: { v: j.id } }; }), envoyer, '.deux')) };
    },
    jamais: function (d, envoyer) {
      return { el: h('div', {}, h('h2.question', {}, d.public.question), choix([{ icone: '🙋', texte: 'Je l’ai déjà fait', rep: { fait: true }, classe: '.mauvais' }, { icone: '😇', texte: 'Jamais', rep: { fait: false }, classe: '.bon' }], envoyer, '.deux')) };
    },
    prefere: function (d, envoyer) {
      return { el: h('div', {}, h('h2.question', {}, 'Tu préfères…'), choix([{ texte: d.public.a, lettre: 'A', rep: { c: 0 }, classe: '.q1' }, { texte: d.public.b, lettre: 'B', rep: { c: 1 }, classe: '.q2' }], envoyer, '.liste.hautes')) };
    },
    bluff: function (d, envoyer, s) {
      var el = h('div'), etape = null, menteur = d.public.menteur, nom = s.joueurs.filter(function (j) { return j.id === menteur; })[0].nom;
      function maj(d2) {
        var a = d2.public.annonce, e = d2.public.muet ? 'muet' : a ? d2.rep ? 'fait' : 'juge' : 'annonce'; if (e === etape) return; etape = e;
        if (s.moi.id === menteur) {
          var n = d2.prive.carte, sorte = n > 5 ? 'haute' : 'basse';
          remplir(el, h('div.carteajouer.' + sorte, {}, h('b', {}, n), h('small', {}, 'carte ' + sorte)), echelle(n), e === 'muet' ? attente('Trop tard, la carte est retournée.') : a ? attente('Tu as annoncé « ' + a + ' ». ' + (a === sorte ? 'C’est vrai.' : 'C’est un mensonge.') + ' Garde ton sérieux.') : [h('h2.question', {}, 'Que vas-tu annoncer ? La vérité, ou un mensonge.'),
            choix([{ icone: '🔽', texte: 'Dire « basse »', rep: { annonce: 'basse' } }, { icone: '🔼', texte: 'Dire « haute »', rep: { annonce: 'haute' } }], envoyer, '.deux')]);
        } else if (e === 'muet') remplir(el, h('div.carteajouer.dos', {}, '?'), attente(nom + ' n’a rien annoncé.'));
        else if (!a) remplir(el, h('div.carteajouer.dos', {}, '?'), echelle(0), attente(nom + ' regarde sa carte…'));
        else if (e === 'fait') remplir(el, attente('Réponse envoyée. On attend les autres.'));
        else remplir(el, h('h2.question', {}, nom + ' annonce une carte ' + a + ', de ' + (a === 'haute' ? '6 à 10' : '1 à 5') + '.'), echelle(0, a), choix([{ icone: '😇', texte: 'Je te crois', rep: { cru: true }, classe: '.bon' }, { icone: '🤥', texte: 'Menteur !', rep: { cru: false }, classe: '.mauvais' }], envoyer, '.deux'));
      }
      maj(d); return { el: el, maj: maj };
    },
    // Séisme avec objectif : la jauge se remplit, et le chrono s'arrête à 100 %.
    secoue: function (d, envoyer) { return marteler(d, { secousse: true, but: d.prive, dit: 'Secoue, puis arrête-toi net' }, envoyer); },
    seisme: function (d, envoyer) { return marteler(d, { secousse: true, haut: 75, dit: 'Secoue le plus possible ! Ta moyenne : ' + d.prive.cible }, envoyer); },
    martele: function (d, envoyer) { return marteler(d, { but: d.prive, dit: 'Clique, puis arrête-toi pile' }, envoyer); },
    clic: function (d, envoyer) { return marteler(d, { haut: 120, dit: 'Clique ! Ta moyenne : ' + d.prive.cible }, envoyer); },
    equilibre: function (d, envoyer) {
      var L = 320, c = h('canvas.fil', { width: L * 2, height: L * 2 }), g = c.getContext('2d'), info = h('p.centre', {}, ''), x = 0, y = 0, vx = 0, vy = 0, doigt = null, debut = 0, dedans = 0, avant = 0, fini = false, vent = Math.random() * 6;
      var b0 = null, g0 = null, R = 78, incl = Capteurs.incline;
      info.textContent = (incl ? 'Incline le téléphone' : 'Glisse le doigt pour retenir la bille') + '. Objectif : ' + d.prive.cible + ' %';
      function pos(e) { var r = c.getBoundingClientRect(); doigt = [(e.clientX - r.left) / r.width * 2 - 1, (e.clientY - r.top) / r.height * 2 - 1]; e.preventDefault(); }
      if (!incl) { c.addEventListener('pointerdown', function (e) { c.setPointerCapture(e.pointerId); pos(e); }); c.addEventListener('pointermove', function (e) { if (doigt) pos(e); }); c.addEventListener('pointerup', function () { doigt = null; }); c.addEventListener('pointercancel', function () { doigt = null; }); }
      var stop = boucle(function (t) {
        if (fini) return;
        if (!debut) { debut = t - d.deja * 1000; avant = t; }
        var dt = Math.min(0.05, (t - avant) / 1000), ecoule = (t - debut) / 1000; avant = t;
        var f = d.prive.force, ax = Math.sin(ecoule * 1.7 + vent) * 700 * f + Math.sin(ecoule * 4.1) * 320 * f, ay = Math.cos(ecoule * 1.3 + vent) * 700 * f + Math.cos(ecoule * 3.7) * 320 * f;
        if (incl) { if (b0 === null) { b0 = Capteurs.beta; g0 = Capteurs.gamma; } ax += Math.max(-30, Math.min(30, Capteurs.gamma - g0)) * 95; ay += Math.max(-30, Math.min(30, Capteurs.beta - b0)) * 95; }
        else if (doigt) { ax += doigt[0] * 1900; ay += doigt[1] * 1900; }
        // La bille freine presque tout de suite : elle suit la main au lieu de glisser.
        var frein = Math.exp(-6 * dt); vx = (vx + ax * dt) * frein; vy = (vy + ay * dt) * frein; x += vx * dt; y += vy * dt;
        var max = L / 2 - 16; if (Math.abs(x) > max) { x = max * Math.sign(x); vx *= -0.2; } if (Math.abs(y) > max) { y = max * Math.sign(y); vy *= -0.2; }
        var ok = Math.sqrt(x * x + y * y) < R; if (ok) dedans += dt; Direct.envoyer([x / (L / 2), y / (L / 2), dedans / d.public.secondes]);
        g.setTransform(2, 0, 0, 2, L, L); g.clearRect(-L / 2, -L / 2, L, L);
        g.beginPath(); g.arc(0, 0, R, 0, 7); g.fillStyle = ok ? '#7fd8b4' : '#2b5549'; g.fill();
        g.beginPath(); g.arc(x, y, 16, 0, 7); g.fillStyle = ok ? '#10231f' : '#ff6a4d'; g.fill();
        if (ecoule >= d.public.secondes) terminer();
      });
      function terminer() { if (fini) return; fini = true; var p = Math.round(dedans / d.public.secondes * 100); info.textContent = p + ' % du temps dans le cercle'; envoyer({ p: Math.min(100, p) }); }
      return { el: h('div', {}, c, info), fin: function () { if (debut) terminer(); stop(); } };
    },
    chrono: function (d, envoyer) {
      var parti = 0, cadran = h('b.grandnombre', {}, d.public.cible + ',00 s'), info = h('p', {}, 'Touche pour démarrer, touche encore à ' + d.public.cible + ' secondes pile.'), pad = h('button.pad.horloge', { type: 'button' }, cadran, info), stop = null, fini = false;
      pad.addEventListener('pointerdown', function (e) {
        e.preventDefault(); if (fini) return; var t = performance.now();
        if (!parti) {
          parti = t; Direct.envoyer([1]); info.textContent = 'Continue dans ta tête…';
          stop = boucle(function () { var s = (performance.now() - parti) / 1000; if (s > (d.public.visible || 1.8)) { cadran.textContent = '?'; stop(); } else cadran.textContent = s.toFixed(2).replace('.', ',') + ' s'; });
        } else if (t - parti > 400) { fini = true; var ms = t - parti; if (stop) stop(); cadran.textContent = (ms / 1000).toFixed(2).replace('.', ',') + ' s'; info.textContent = 'C’est noté.'; envoyer({ ms: ms }); }
      });
      return { el: pad, fin: function () { if (stop) stop(); } };
    },
    memoire: function (d, envoyer) {
      var suite = d.prive.suite, saisie = [], ouvert = false, info = h('p.centre', {}, 'Regarde bien…'), m = [], grille = h('div.echo');
      var touches = [0, 1, 2, 3].map(function (i) {
        var b = h('button.touche.t' + i, { type: 'button', 'aria-label': 'Couleur ' + (i + 1) });
        b.addEventListener('pointerdown', function (e) {
          e.preventDefault(); if (!ouvert) return; allumer(i, 160); saisie.push(i); Direct.envoyer([saisie.length / suite.length]); info.textContent = saisie.length + ' sur ' + suite.length;
          if (saisie.length === suite.length || saisie[saisie.length - 1] !== suite[saisie.length - 1]) { ouvert = false; info.textContent = saisie.join() === suite.join() ? 'Parfait !' : 'Raté…'; envoyer({ suite: saisie }); }
        });
        grille.appendChild(b); return b;
      });
      function allumer(i, ms) { touches[i].classList.add('allumee'); m.push(setTimeout(function () { touches[i].classList.remove('allumee'); }, ms)); }
      grille.classList.add('montre'); // pendant la démonstration, la manette ne s'allume pas : c'est la télé qu'on regarde
      suite.forEach(function (c, i) { m.push(setTimeout(function () { allumer(c, 380); }, 900 + i * 620)); });
      m.push(setTimeout(function () { ouvert = true; grille.classList.remove('montre'); info.textContent = 'À toi : ' + suite.length + ' couleurs'; }, 900 + suite.length * 620));
      return { el: h('div', {}, info, grille), fin: function () { m.forEach(clearTimeout); } };
    },
    gage: function (d, envoyer, s) {
      var el = h('div'), etape = null, v = d.public.victime, nom = s.joueurs.filter(function (j) { return j.id === v; })[0].nom;
      function maj(d2) {
        var a = d2.public.accepte, e = String(a); if (e === etape) return; etape = e; var texte = h('h2.question', {}, d2.public.gage);
        if (s.moi.id === v) remplir(el, h('p.categorie', {}, d2.public.ia ? 'Gage inventé pour ce soir' : 'Ton gage'), texte, a === null ? [choix([{ icone: '😤', texte: 'J’accepte', rep: { accepte: true }, classe: '.bon' }, { icone: '🙅', texte: 'Je passe', rep: { accepte: false }, classe: '.mauvais' }], envoyer, '.deux'), attente('Tu peux toujours refuser, sans te justifier.')] : attente(a ? 'La scène est à toi !' : 'Refusé.'));
        else remplir(el, h('p.categorie', {}, 'Le gage de ' + nom), texte, a === null ? attente(nom + ' réfléchit…') : a ? choix([{ icone: '👏', texte: 'Bravo', rep: { bravo: true }, classe: '.bon' }, { icone: '🍅', texte: 'Bof', rep: { bravo: false }, classe: '.mauvais' }], envoyer, '.deux') : attente(nom + ' passe son tour.'));
      }
      maj(d); return { el: el, maj: maj };
    },
    destin: function (d, envoyer) {
      return { el: h('div', {}, h('h2.question', {}, 'Une seule carte. Fais-toi confiance.'), choix([0, 1, 2].map(function (i) { return { icone: '🂠', texte: ['Gauche', 'Milieu', 'Droite'][i], rep: { c: i }, classe: '.carton' }; }), envoyer, '.trois')) };
    },
    intrus: function (d, envoyer) {
      var fait = false, el = h('div.grille-intrus', { style: 'grid-template-columns:repeat(' + d.public.n + ',1fr)' });
      d.public.grille.forEach(function (x, i) { el.appendChild(h('button', { type: 'button', 'aria-label': 'Image ' + (i + 1), svg: Intrus.svg(x), onclick: function (e) { if (fait) return; fait = true; e.currentTarget.classList.add('pris'); el.classList.add('clos'); envoyer({ i: i }); } })); });
      return { el: el };
    },

    voix: function (d, envoyer) {
      // Le micro a été autorisé et essayé sur l'écran des explications : tout le monde part en même temps, au micro ou au doigt.
      var D = d.public.secondes, micro = !!Micro.analyse, niveau = 0, doigt = 0, dedans = 0, fini = false, debut = performance.now() - d.deja * 1000, avant = performance.now(), entendu = avant;
      var bulle = h('i.niveau'), zone = h('i.zone-voix'), tube = h('div.tube', {}, zone, bulle), info = h('p.centre', {}, '');
      // Mode social : le tube est sur la télé. Ici, un levier et son câble montrent qu'on commande quelque chose là-haut.
      var levier = Social.levier(poser);
      function dire() { levier.mode(micro); info.textContent = (micro ? 'Fais « aaah », plus ou moins fort' : 'Glisse ton doigt pour monter et descendre') + '. Objectif : ' + d.prive.cible + ' %'; } dire();
      function cible(t) { return 0.5 + 0.3 * Math.sin(t * 0.9 + d.public.phase) + 0.1 * Math.sin(t * 2.3); }
      function poser(e) { e.preventDefault(); if (micro) { micro = false; dire(); } var r = e.currentTarget.getBoundingClientRect(); doigt = 1 - Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)); }
      tube.addEventListener('pointerdown', function (e) { tube.setPointerCapture(e.pointerId); poser(e); }); tube.addEventListener('pointermove', function (e) { if (!micro && e.buttons) poser(e); });
      var stop = boucle(function (t) {
        if (fini) return; var dt = Math.min(0.05, (t - avant) / 1000), s = (t - debut) / 1000; avant = t;
        var veut = micro ? Micro.niveau() : doigt; if (veut > 0.12) entendu = t; else if (micro && t - entendu > 2000) info.textContent = 'Je n’entends rien : glisse plutôt ton doigt.';
        niveau += (veut - niveau) * Math.min(1, dt * (micro ? 7 : 4));
        var c = cible(s), ok = Math.abs(niveau - c) < 0.15; if (ok) dedans += dt;
        bulle.style.bottom = niveau * 100 + '%'; zone.style.bottom = (c - 0.15) * 100 + '%'; tube.classList.toggle('ok', ok); levier.poser(niveau, ok); Direct.envoyer([niveau, c, dedans / D]);
        if (s >= D) terminer();
      });
      function terminer() { if (fini) return; fini = true; stop(); var p = Math.min(100, Math.round(dedans / D * 100)); info.textContent = p + ' % du temps dans la zone'; envoyer({ p: p }); }
      return { el: h('div', {}, levier.el, tube, info), fin: terminer };
    },

    couleur: function (d, envoyer) {
      var debut = performance.now(), fini = false, stop = null, tenu = 0, avant = 0, p = d.public, el = h('div'), pastille = h('div.pastille', { style: 'background:hsl(' + p.teinte + ',85%,55%)' }), info = h('p.centre', {});
      function gagner() { if (fini) return; fini = true; Effets.vibrer(120); info.textContent = 'Trouvé !'; envoyer({ ok: true, ms: performance.now() - debut }); }
      function viser() {
        Camera.demander().then(function (flux) {
          var v = h('video', { playsinline: true, muted: true, autoplay: true }), mire = h('i.mire'), jauge = h('i'), c = document.createElement('canvas'); c.width = c.height = 16; var g = c.getContext('2d', { willReadFrequently: true });
          v.muted = true; v.srcObject = flux; v.play(); remplir(el, h('h2.question', {}, 'Vise du ' + p.nom), h('div.pastille.mini', { style: 'background:hsl(' + p.teinte + ',85%,55%)' }), h('div.viseur', {}, v, mire), h('div.sablier-couleur', {}, jauge), info);
          stop = boucle(function (t) {
            if (fini || !v.videoWidth) return; var dt = avant ? Math.min(0.1, (t - avant) / 1000) : 0; avant = t; var q = v.videoWidth * 0.12;
            g.drawImage(v, (v.videoWidth - q) / 2, (v.videoHeight - q) / 2, q, q, 0, 0, 16, 16); var x = g.getImageData(0, 0, 16, 16).data, bons = 0, i;
            for (i = 0; i < 1024; i += 4) { var k = teinteDe(x[i], x[i + 1], x[i + 2]); if (ecartAngle(k[0], p.teinte) <= p.marge && k[1] > 0.38 && k[2] > 0.2) bons++; }
            var part = bons / 256; tenu = Math.max(0, tenu + (part > 0.5 ? dt : -dt * 1.5)); mire.classList.toggle('ok', part > 0.5); jauge.style.transform = 'scaleX(' + Math.min(1, tenu / 0.8) + ')'; Direct.envoyer([Math.min(1, tenu / 0.8)]);
            if (tenu >= 0.8) gagner();
          });
        }).catch(function () { memoire(); info.textContent = 'Caméra refusée : recompose la couleur.'; });
      }
      function memoire() { // Sans caméra : la couleur s'affiche deux secondes, puis on la retrouve au curseur.
        var but = Math.floor(Math.random() * 360), choisie = 180, modele = h('div.pastille', { style: 'background:hsl(' + but + ',80%,55%)' }), mienne = h('div.pastille', { style: 'background:hsl(180,80%,55%)' });
        remplir(el, h('h2.question', {}, 'Mémorise cette couleur'), modele);
        setTimeout(function () { if (fini) return; remplir(el, h('h2.question', {}, 'Retrouve-la'), mienne, h('input.arcenciel', { type: 'range', min: 0, max: 359, value: 180, 'aria-label': 'Teinte', oninput: function (e) { choisie = +e.target.value; mienne.style.background = 'hsl(' + choisie + ',80%,55%)'; } }), info,
          h('button.principal', { type: 'button', onclick: function (e) { if (fini) return; e.currentTarget.disabled = true; fini = true; var x = Math.round(ecartAngle(choisie, but)); info.textContent = 'Écart : ' + x + '°'; envoyer({ ok: x <= 16, ms: performance.now() - debut }); } }, 'C’est elle')); }, 2200);
      }
      if (Camera.flux) viser(); else memoire(); // la caméra a été autorisée, ou non, sur l'écran des explications
      return { el: el, fin: function () { if (stop) stop(); fini = true; } };
    },

    // On mesure la distance tournée depuis le départ, à gauche comme à droite, sans limite : un tour complet fait bien 360°.
    // L'aiguille se cache après 45° pour ne pas donner la réponse ; le voyant montre que la mesure continue.
    boussole: function (d, envoyer) {
      var but = d.public.cible, gyro = Capteurs.gyro || Capteurs.boussole, angle = 0, depart = 0, etat = 0, stop = null, fini = false, dernier = null, avant = 0, bougeA = -1e9;
      var aiguille = h('i.aiguille'), but1 = h('i.aiguille.but'), voyant = h('div.voyant', {}, h('i'), h('b', {}, '')), cadran = h('div.cadran', {}, but1, aiguille, voyant), bouton = h('button.principal', { type: 'button' }, gyro ? 'Je suis prêt, je tourne' : 'Je commence à tourner');
      var info = h('p.centre', {}, (gyro ? 'Pivote sur tes pieds, téléphone devant toi.' : 'Tourne le cadran avec le doigt, en plusieurs fois si tu veux.') + ' À gauche ou à droite, comme tu veux.'), PART = { 90: 'un quart de tour', 135: 'un quart de tour et demi', 180: 'un demi-tour', 225: 'un peu plus d’un demi-tour', 270: 'trois quarts de tour', 315: 'presque un tour complet', 360: 'un tour complet', 405: 'un tour complet et un peu plus', 450: 'un tour et quart' };
      but1.style.opacity = 0;
      function voir() {
        var cache = etat === 1 && Math.abs(angle) > 45, t = performance.now(); if (Math.abs(angle - avant) > 1.5) { avant = angle; bougeA = t; }
        aiguille.style.transform = 'rotate(' + angle + 'deg)'; aiguille.style.opacity = cache ? 0 : 1;
        voyant.className = 'voyant' + (cache ? ' actif' : '') + (t - bougeA < 350 ? ' bouge' : ''); voyant.lastChild.textContent = t - bougeA < 350 ? 'Ça tourne' : 'Je mesure toujours';
      }
      function a(e) { var r = cadran.getBoundingClientRect(); return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) * 180 / Math.PI; }
      if (!gyro) { cadran.addEventListener('pointerdown', function (e) { e.preventDefault(); cadran.setPointerCapture(e.pointerId); dernier = a(e); }); ['pointerup', 'pointercancel'].forEach(function (x) { cadran.addEventListener(x, function () { dernier = null; }); });
        cadran.addEventListener('pointermove', function (e) { if (dernier === null || etat !== 1) return; var n = a(e), x = n - dernier; if (x > 180) x -= 360; if (x < -180) x += 360; angle += x; dernier = n; }); }
      bouton.addEventListener('click', function () {
        if (etat === 0) {
          etat = 1; depart = Capteurs.tourne; bouton.textContent = 'Stop, j’y suis'; info.textContent = 'L’aiguille se cache exprès après 45°. Continue, même derrière toi : tout est compté.';
          stop = boucle(function () { if (gyro) angle = Capteurs.tourne - depart; voir(); Direct.envoyer([Math.min(1, Math.abs(angle) / 720)]); });
        } else if (etat === 1) finir();
      });
      function finir() {
        if (fini) return; fini = true; etat = 2; bouton.disabled = true; if (stop) stop(); voir(); but1.style.opacity = 1; but1.style.transform = 'rotate(' + (angle < 0 ? -but : but) + 'deg)';
        var t = Math.round(Math.abs(angle)); info.textContent = 'Tu as tourné de ' + t + '° ' + (angle < 0 ? 'à gauche' : 'à droite') + ' pour ' + but + '° demandés : ' + Math.abs(t - but) + '° d’écart.'; envoyer({ deg: Math.abs(angle) });
      }
      return { el: h('div', {}, h('h2.question', {}, 'Tourne de ' + but + '°, ' + PART[but]), cadran, info, bouton), fin: function () { if (etat === 1) finir(); if (stop) stop(); } };
    },

    // La molette va de −150° à 150°. Au doigt, elle suit le doigt.
    // En penchant, c'est la vitesse qui suit la main, sans aucun élan : penché à droite, elle tourne à droite, d'autant plus vite que l'on penche ; redressé, elle s'arrête net.
    // On lit donc l'écran bien droit au moment où il faut être précis, et le poignet ne va jamais au bout de sa course. « Droit » est donné par la pesanteur, pas par la position de départ.
    coffre: function (d, envoyer) {
      var angles = d.prive.angles, CRAN = d.public.cran, BORD = 150, n = 0, debut = 0, avant = 0, tenu = 0, angle = 0, fini = false, volant = !!Capteurs.incline && Capteurs.roulis !== null, doigt = null, dizaine = 0, tic = 0;
      var molette = h('div.molette', {}, h('i')), bulle = h('i'), niveau = h('div.niveau-coffre', { 'aria-hidden': 'true' }, bulle), chaleur = h('div.chaleur', {}, h('i')), verrous = h('div.verrous', {}, angles.map(function () { return h('span', {}, '🔒'); }));
      var sens = h('p.centre.sens', {}), info = h('p.centre.chaud', {}), aide = h('p.centre.aide', {}), mode = h('button.lien', { type: 'button', onclick: function () { volant = !volant; doigt = null; dire(); } });
      function a(e) { var r = molette.getBoundingClientRect(); return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) * 180 / Math.PI; }
      function borner(x) { return Math.max(-BORD, Math.min(BORD, x)); }
      function dire() {
        aide.textContent = volant ? 'Penche pour tourner, redresse pour arrêter.' : 'Tourne la molette avec le doigt.'; mode.textContent = volant ? 'Je préfère au doigt' : 'Je préfère pencher le téléphone';
        mode.style.display = Capteurs.roulis === null ? 'none' : ''; niveau.style.display = volant ? '' : 'none';
      }
      molette.addEventListener('pointerdown', function (e) { e.preventDefault(); if (volant) { volant = false; dire(); } molette.setPointerCapture(e.pointerId); doigt = a(e); });
      molette.addEventListener('pointermove', function (e) { if (doigt === null) return; var x = a(e), pas = x - doigt; if (pas > 180) pas -= 360; if (pas < -180) pas += 360; doigt = x; angle = borner(angle + pas); });
      ['pointerup', 'pointercancel'].forEach(function (x) { molette.addEventListener(x, function () { doigt = null; }); });
      dire();
      var stop = boucle(function (t) {
        if (fini) return; if (!debut) { avant = t; debut = t - d.deja * 1000; } var dt = Math.min(0.1, (t - avant) / 1000); avant = t;
        var ecart = angles[n] - angle, vite = 0;
        if (volant && Capteurs.roulis !== null) {
          var p = penche(Capteurs.roulis); vite = allure(p, Math.abs(ecart) < CRAN); angle = borner(angle + vite * dt);
          bulle.style.left = 50 + Math.max(-46, Math.min(46, p * 1.1)) + '%'; niveau.classList.toggle('droit', !vite);
        }
        var e = Math.abs(angles[n] - angle), chaud = Math.max(0, 1 - e / 180), la = e < CRAN; molette.firstChild.style.transform = 'rotate(' + angle + 'deg)'; chaleur.firstChild.style.transform = 'scaleX(' + chaud * chaud + ')'; chaleur.classList.toggle('ok', la);
        // La molette cliquette tous les 10°, de plus en plus aigu en approchant du cran.
        if (Math.round(angle / 10) !== dizaine) { dizaine = Math.round(angle / 10); if (t - tic > 55) { tic = t; Son.jouer([[la ? 1500 : 260 + 700 * chaud * chaud, 0, 0.03]], 'square'); Effets.vibrer(la ? 30 : 8); } }
        tenu = la ? tenu + dt : Math.max(0, tenu - dt * 2); info.textContent = la ? (vite ? 'C’est là, arrête-toi !' : 'Tiens bon…') : e < 40 ? 'Brûlant' : e < 90 ? 'Tiède' : 'Froid';
        if (tenu > 0.6) { verrous.children[n].textContent = '🔓'; n++; tenu = 0; Son.jouer([[700 + n * 200, 0]]); Effets.vibrer(90); }
        if (n < 3) { var s = angles[n] - angle > 0 ? 1 : -1; if (Math.abs(angles[n] - angle) < CRAN) s = 0; if (sens.vu !== n * 3 + s) { sens.vu = n * 3 + s; sens.textContent = 'Verrou ' + (n + 1) + (s ? ' : tourne à ' + (s > 0 ? 'droite ↻' : 'gauche ↺') : ' : stop !'); } }
        Direct.envoyer([n / 3, chaud]);
        if (n === 3 || (t - debut) / 1000 > d.public.secondes) terminer(t);
      });
      function terminer(t) { if (fini) return; fini = true; sens.textContent = ''; info.textContent = n === 3 ? 'Coffre ouvert !' : 'Trop tard'; envoyer({ n: n, ms: (t || avant) - debut }); }
      return { el: h('div', {}, verrous, sens, molette, niveau, chaleur, info, aide, h('div.centre', {}, mode)), fin: function () { if (debut) terminer(); stop(); } };
    },

    // La Bête ouvre les yeux : contre elle tous ensemble (boss), ou chacun pour soi (yeux). On crève les yeux, on évite les flammes et les crânes.
    boss: function (d, envoyer) {
      var vie = h('i'), jeu = regards(d, envoyer, { change: function (r) { agir({ type: 'geste', v: r }); }, dit: function (r) { var k = r.n - 2 * r.c; return k + ' coup' + (Math.abs(k) > 1 ? 's' : ''); } });
      function maj(d2) { vie.style.transform = 'scaleX(' + d2.public.pv / d2.public.max + ')'; if (!d2.public.pv) jeu.arreter('Elle est à terre !'); } maj(d);
      return { el: h('div', {}, h('div.vie', {}, vie), jeu.el), maj: maj, fin: jeu.fin };
    },
    yeux: function (d, envoyer) {
      function points(r) { var P = Attention.POINTS; return Math.floor(Math.max(0, P.bon * r.n + P.faute * r.c) / (r.mort ? 2 : 1)); }
      return regards(d, envoyer, { change: function (r) { Direct.envoyer([Math.min(1, points(r) / 90), points(r), r.mort ? 1 : 0]); }, dit: function (r) { return points(r) + ' points'; } });
    },
    cible: function (d, envoyer) {
      if (d.social) return tapoter(d, envoyer);
      var P = Attention.POINTS, S = Attention.sauts(d.public.graine, d.public.palier), T = d.public.secondes, i = -1, reste = 0, n = 0, f = 0, fini = false, debut = performance.now() - d.deja * 1000, sauteA = -1e9, ms = 0, stop, saut = null;
      var score = h('b.grandnombre', {}, '0'), info = h('p.centre', {}, (d.public.palier ? 'Objectif : ' : 'Ta moyenne : ') + d.prive.cible), bouton = h('button.mobile', { type: 'button', 'aria-label': 'Le bouton' }), terrain = h('div.terrain.rouge', {}, bouton);
      function points() { return Math.max(0, P.bon * n + P.faute * f); }
      function poser(p, duree) { bouton.style.transition = duree ? 'left ' + duree + 's linear, top ' + duree + 's linear' : 'none'; bouton.style.left = 'calc(' + p.x + ' * (100% - ' + saut.taille + 'px))'; bouton.style.top = 'calc(' + p.y + ' * (100% - ' + saut.taille + 'px))'; }
      function sauter() {
        i++; saut = S[i % S.length]; reste = saut.n; sauteA = performance.now(); bouton.style.width = bouton.style.height = saut.taille + 'px'; poser(saut); bouton.classList.toggle('crane', !!saut.piege); bouton.textContent = saut.piege ? '💀' : '';
        if (saut.vers) { void bouton.offsetWidth; poser(saut.vers, 1.8); }
      }
      function noter(x, y, texte) {
        score.textContent = points(); Direct.envoyer([Math.min(1, points() / 200), points()]);
        var r = terrain.getBoundingClientRect(), e = h('span.gerbe' + (texte.charAt(0) === '+' ? '' : '.mal'), { style: 'left:' + (x - r.left) + 'px;top:' + (y - r.top) + 'px' }, texte); terrain.appendChild(e); setTimeout(function () { e.remove(); }, 500);
      }
      terrain.addEventListener('pointerdown', function (e) {
        e.preventDefault(); if (fini) return;
        if (e.target === bouton && saut.piege) { if (performance.now() - sauteA < 250) return; f += 2; noter(e.clientX, e.clientY, '−' + -2 * P.faute); Effets.vibrer([200, 60, 200]); return sauter(); }
        if (e.target === bouton) { n++; ms = performance.now() - debut; noter(e.clientX, e.clientY, '+' + P.bon); if (--reste < 1) sauter(); return; }
        if (performance.now() - sauteA < 200) return; // le bouton vient de partir : ce doigt était déjà lancé
        f++; noter(e.clientX, e.clientY, '−' + -P.faute); Effets.vibrer([90, 40, 90]); terrain.classList.remove('aie'); void terrain.offsetWidth; terrain.classList.add('aie');
      });
      function terminer() { if (fini) return; fini = true; stop(); bouton.remove(); info.textContent = 'Terminé ! ' + n + ' touches, ' + f + ' faute' + (f > 1 ? 's' : ''); Effets.vibrer([60, 40, 160]); envoyer({ n: n, f: f, ms: Math.min(T * 1000, ms) }); }
      sauter(); stop = boucle(function (t) { if (t - sauteA > (saut.piege ? saut.piege * 1000 : 2200)) sauter(); if ((t - debut) / 1000 >= T) terminer(); });
      return { el: h('div', {}, h('div.score-vif', {}, score, info), terrain), fin: terminer };
    },
    sommeil: function (d, envoyer) {
      var A = Attention, T = d.public.secondes, phases = A.sommeil(d.public.graine, T, d.public.palier), debut = performance.now() - d.deja * 1000, avant = 0, m = 0, f = 0, court = false, tenu = 0, puni = null, fini = false, stop;
      var oeil = OeilBete(), jauge = h('i'), dit = h('b.grandnombre', {}, '0 m'), aide = h('p', {}, 'Garde le doigt posé pour courir'), pad = h('button.pad.course', { type: 'button' }, dit, aide);
      function lacher() { court = false; tenu = 0; }
      pad.addEventListener('pointerdown', function (e) { e.preventDefault(); if (pad.setPointerCapture) pad.setPointerCapture(e.pointerId); if (!fini) { court = true; tenu = 0; } });
      ['pointerup', 'pointercancel', 'lostpointercapture', 'contextmenu'].forEach(function (x) { pad.addEventListener(x, function (e) { if (x === 'contextmenu') return e.preventDefault(); lacher(); }); });
      function terminer(s) { if (fini) return; fini = true; stop(); lacher(); pad.className = 'pad course clos'; aide.textContent = m >= A.METRES ? 'Arrivé !' : 'Terminé !'; Effets.vibrer([60, 40, 160]); envoyer({ m: m, ms: Math.min(T, s || T) * 1000, f: f }); }
      stop = boucle(function (t) {
        if (fini) return; var s = (t - debut) / 1000, dt = avant ? Math.min(0.1, (t - avant) / 1000) : 0, p = A.etatA(phases, s); avant = t;
        if (oeil.poser(p.etat) && !d.social) Effets.vibrer(p.etat === 'ouvre' ? [30, 30, 30] : p.etat === 'fremit' ? 25 : 0);
        if (p.etat === 'ouvre') {
          if (court && puni !== p && s - p.de > (d.social ? A.GRACE_SOMMEIL_TELE : A.GRACE)) { puni = p; f++; m = Math.max(0, m - A.FAUTE); lacher(); Effets.vibrer([200, 60, 200]); aide.textContent = 'Elle t’a vu ! −' + A.FAUTE + ' m'; }
        } else if (puni) { puni = null; aide.textContent = 'Garde le doigt posé pour courir'; }
        if (court && !(p.etat === 'ouvre' && puni === p)) { tenu += dt; m = Math.min(A.METRES, m + A.vitesse(tenu) * dt); }
        pad.className = 'pad course ' + (puni ? 'vu' : court ? 'court' : ''); dit.textContent = Math.floor(m) + ' m'; jauge.style.transform = 'scaleX(' + m / A.METRES + ')';
        Direct.envoyer([m / A.METRES, Math.floor(m), f]);
        if (m >= A.METRES || s >= T) terminer(s);
      });
      return { el: h('div', {}, oeil.el, h('div.vie.piste-loup', {}, jauge), pad), fin: function () { terminer(); } };
    },
    ordres: function (d, envoyer) {
      var A = Attention, P = A.POINTS, T = d.public.secondes, O = A.ordres(d.public.graine, d.public.palier), debut = performance.now() - d.deja * 1000, k = -1, joue = false, n = 0, f = 0, ms = 0, fini = false, stop;
      var score = h('b.grandnombre', {}, '0'), tete = h('p.categorie', {}, ''), mot = h('h1.ordre-bete', {}, 'Écoute bien…'), jauge = h('i'), boutons = h('div.choix.deux.couleurs-ordres'), avis = h('p.centre', {}, (d.public.palier ? 'Objectif : ' : 'Ta moyenne : ') + d.prive.cible);
      function points() { return Math.max(0, P.ordre * (n - f)); }
      function montrer(o) {
        joue = false; tete.textContent = o.quoi === 'muet' ? '…' : 'La Bête dit :'; avis.textContent = '';
        mot.textContent = o.quoi === 'rien' ? 'Ne touche à rien' : (o.quoi === 'sauf' ? 'Tout sauf ' : '') + A.COULEURS[o.couleur][0].toLowerCase(); mot.style.color = o.quoi === 'rien' ? '' : A.COULEURS[o.encre][1];
        remplir(boutons, (d.social ? [0, 1, 2, 3] : o.places).map(function (c) { var x = A.COULEURS[c]; return h('button.option', { type: 'button', style: 'background:' + x[1], onpointerdown: function (e) { e.preventDefault(); toucher(o, c, e.currentTarget); } }, h('b.gros', {}, x[2]), h('span', {}, x[0])); })); boutons.classList.remove('clos');
      }
      function toucher(o, c, b) {
        if (fini || joue) return; joue = true; boutons.classList.add('clos'); b.classList.add('pris'); var ok = A.juste(o, c);
        if (ok) { n++; ms += performance.now() - debut - o.t * 1000; } else { f++; Effets.vibrer([90, 40, 90]); }
        avis.textContent = ok ? '+' + P.ordre : '−' + P.ordre + (o.quoi === 'muet' ? ' : la Bête n’a rien dit' : o.quoi === 'rien' ? ' : il ne fallait rien toucher' : ''); score.textContent = points(); Direct.envoyer([Math.min(1, points() / 70), points()]);
      }
      function terminer() { if (fini) return; fini = true; stop(); boutons.classList.add('clos'); tete.textContent = ''; mot.textContent = 'Terminé !'; mot.style.color = ''; Effets.vibrer([60, 40, 160]); envoyer({ n: n, f: f, ms: n ? ms / n : 0 }); }
      stop = boucle(function (t) {
        var s = (t - debut) / 1000, i = -1; O.forEach(function (o, x) { if (s >= o.t) i = x; });
        if (i !== k && i >= 0) { k = i; montrer(O[i]); }
        if (k >= 0) { var o = O[k], r = Math.max(0, 1 - (s - o.t) / o.duree); jauge.style.transform = 'scaleX(' + r + ')'; if (!r && !joue) { joue = true; boutons.classList.add('clos'); avis.textContent = o.quoi === 'muet' || o.quoi === 'rien' ? 'Bien vu, c’était un piège' : 'Trop tard'; } }
        if (s >= T) terminer();
      });
      return { el: h('div.ordres', {}, h('div.score-vif', {}, score, avis), tete, mot, h('div.vie', {}, jauge), boutons), fin: terminer };
    },

    bombe: function (d, envoyer, s) {
      var el = h('div'), sig = null;
      function maj(d2) {
        var p = d2.public, k = p.porteur + p.calcul; if (k === sig) return; sig = k; var qui = s.joueurs.filter(function (j) { return j.id === p.porteur; })[0];
        if (p.porteur !== s.moi.id) { el.className = ''; return remplir(el, h('div.bombe.loin', {}, '💣'), h('h2.question', {}, (qui ? qui.nom : '?') + ' tient la bombe')); }
        Effets.vibrer(p.erreur ? [40, 40, 200] : 60); el.className = 'moi-bombe'; var bloque = p.erreur;
        remplir(el, h('div.bombe', {}, '💣'), h('p.presse', {}, p.erreur ? 'Raté ! Encore une' : 'Vite, passe-la !'), h('div.grandnombre.centre.calcul', {}, p.calcul), h('div.choix.trois' + (bloque ? '.clos' : ''), {}, p.choix.map(function (c, i) { return h('button.option', { type: 'button', onclick: function () { if (!bloque) agir({ type: 'geste', v: { c: i } }); } }, h('b.gros', {}, c)); })));
        if (bloque) setTimeout(function () { bloque = false; var c = el.querySelector('.choix'); if (c) c.classList.remove('clos'); }, 1200);
      }
      maj(d); return { el: el, maj: maj };
    },

    dessin: function (d, envoyer, s) {
      if (d.public.etape === 'vote') {
        var fait = false, g = h('div.galerie');
        d.public.dessins.forEach(function (x) { var mien = x.id === s.moi.id; g.appendChild(h('button.tableau', { type: 'button', disabled: mien, 'data-lettre': 'ABCDEFGHIJKL'.charAt(g.children.length), onclick: function (e) { if (fait) return; fait = true; e.currentTarget.classList.add('pris'); envoyer({ v: x.id }); } }, toile(x.traits), h('small', {}, mien ? 'le tien' : 'Je vote'))); });
        return { el: h('div', {}, h('h2.question', {}, 'Le meilleur : ' + d.public.mot), g) };
      }
      var c = h('canvas.feuille-dessin', { width: 600, height: 600 }), traits = [], cours = null, encre = 0, n = 0, envoye = false, couleurs = h('div.encres'), fini = h('button.principal', { type: 'button', onclick: function () { rendre(); } }, 'J’ai fini');
      function pt(e) { var r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top].map(function (x) { return Math.max(0, Math.min(300, Math.round(x / r.width * 300))); }); }
      c.addEventListener('pointerdown', function (e) { e.preventDefault(); if (envoye || n > 2380 || traits.length >= 78) return; c.setPointerCapture(e.pointerId); cours = { c: encre, p: pt(e) }; n += 2; traits.push(cours); tracer(c, traits); });
      c.addEventListener('pointermove', function (e) { if (!cours || n > 2380) return; var q = pt(e), l = cours.p.length; if (Math.abs(q[0] - cours.p[l - 2]) + Math.abs(q[1] - cours.p[l - 1]) < 4) return; cours.p.push(q[0], q[1]); n += 2; tracer(c, traits); Direct.envoyer([Math.min(1, n / 600)]); });
      ['pointerup', 'pointercancel'].forEach(function (x) { c.addEventListener(x, function () { cours = null; }); });
      ENCRES.forEach(function (x, i) { couleurs.appendChild(h('button', { type: 'button', 'aria-label': 'Encre ' + (i + 1), 'aria-pressed': String(!i), style: 'background:' + x, onclick: function (e) { encre = i; [].forEach.call(couleurs.children, function (b) { b.setAttribute('aria-pressed', 'false'); }); e.currentTarget.setAttribute('aria-pressed', 'true'); } })); });
      couleurs.appendChild(h('button.annuler', { type: 'button', 'aria-label': 'Annuler le dernier trait', onclick: function () { var t = traits.pop(); if (t) n -= t.p.length; tracer(c, traits); } }, '↶'));
      function rendre() { if (envoye || !traits.length) return; envoye = true; fini.disabled = true; envoyer({ traits: traits }); }
      var garde = setTimeout(rendre, Math.max(2000, s.reste - 1500)); // le dessin part tout seul juste avant la fin
      return { el: h('div', {}, h('p.categorie', {}, d.public.ia ? 'Sujet inventé pour ce soir' : 'Dessine'), h('h2.question', {}, d.public.mot), c, couleurs, fini), fin: function () { clearTimeout(garde); } };
    },

    imposteur: function (d, envoyer, s) {
      var p = d.public, nom = function (id) { var j = s.joueurs.filter(function (x) { return x.id === id; })[0]; return j ? j.nom : '?'; };
      if (p.etape === 'vote') return { el: h('div', {}, h('h2.question', {}, 'Qui est l’imposteur ?'), choix(s.joueurs.filter(function (j) { return j.id !== s.moi.id; }).map(function (j) { return { icone: j.emoji, texte: j.nom, rep: { v: j.id } }; }), envoyer, '.deux')) };
      var cache = h('button.secret', { type: 'button' }, 'Touche pour voir ton mot. Cache bien ton écran.'), dits = Object.keys(p.dits);
      cache.addEventListener('click', function () { var o = cache.classList.toggle('ouvert'); cache.textContent = !o ? 'Touche pour revoir ton mot' : d.prive.imposteur ? 'Tu es l’imposteur ! Écoute les autres et fais semblant.' : d.prive.mot; });
      return { el: h('div', {}, h('p.categorie', {}, 'Thème : ' + p.categorie), cache, h('p.centre', {}, 'Chacun son tour, à voix haute, un seul mot en rapport : ' + p.ordre.map(nom).join(', ') + '.'), dits.length ? h('p.centre', {}, dits.map(function (i) { return nom(i) + ' dit « ' + p.dits[i] + ' »'; }).join(', ')) : null,
        h('button.principal', { type: 'button', onclick: function (e) { e.currentTarget.disabled = true; envoyer({ ok: true }); } }, 'Tout le monde a parlé')) };
    },
  };
})();
