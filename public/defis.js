// Les manettes : ce que le téléphone affiche pendant chaque défi. Chaque fonction renvoie { el, maj?, fin? }.
var Manettes = (function () {
  // Les horloges des mini-jeux s'arrêtent pendant la pause (voir effets.js) : ces noms remplacent ceux du navigateur dans tout ce fichier.
  var performance = Pause.performance, setTimeout = Pause.setTimeout, clearTimeout = Pause.clearTimeout, setInterval = Pause.setInterval, clearInterval = Pause.clearInterval, requestAnimationFrame = Pause.requestAnimationFrame;
  function choix(options, envoyer, classe) {
    var fait = false, el = h('div.choix' + (classe || ''));
    options.forEach(function (o) {
      el.appendChild(h('button.option' + (o.classe || ''), { type: 'button', style: o.style, onclick: function (e) {
        if (fait) return; fait = true; e.currentTarget.classList.add('pris'); el.classList.add('clos'); envoyer(o.rep);
      } }, o.icone ? h('b.gros', {}, o.icone) : null, h('span', {}, o.texte)));
    });
    return el;
  }
  function attente(texte) { return h('p.attente', {}, texte); }
  function boucle(f) { var vivant = true; (function pas(t) { if (!vivant) return; f(t); requestAnimationFrame(pas); })(performance.now()); return function () { vivant = false; }; }

  // L'échelle des cartes, de 1 à 10 : la moitié basse et la moitié haute, toujours visibles.
  function echelle(n, zone) {
    return h('div.echelle' + (zone ? '.' + zone : ''), {}, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(function (x) { return h('i.' + (x > 5 ? 'haut' : 'bas') + (x === n ? '.ici' : ''), {}, x); }), h('span', {}, 'basse'), h('span', {}, 'haute'));
  }
  // Compter des gestes jusqu'à la fin du temps : secouer, marteler, cliquer. Le départ est donné par le 3, 2, 1.
  function marteler(d, o, envoyer) {
    var n = 0, fini = false, debut = performance.now(), mode = o.capteur && Capteurs.actif ? 'capteur' : 'doigt', T = d.public.secondes, compteur = h('b.grandnombre', {}, o.valeur(0, mode)), info = h('p', {}, o.dit(mode)), reste = h('i'), stop;
    var pad = h('button.pad.seisme' + (o.bouton ? '.clic' : ''), { type: 'button' }, compteur, info, h('span.temps', {}, reste));
    function terminer() {
      if (fini) return; fini = true; stop(); info.textContent = 'Terminé !'; pad.classList.add('clos'); Effets.vibrer([60, 40, 160]);
      envoyer({ n: n, ms: Math.min(T * 1000, Math.round(performance.now() - debut)), mode: mode });
    }
    function coup() {
      if (fini) return; n++; compteur.textContent = o.valeur(n, mode); pad.style.setProperty('--r', Math.min(1, o.part(n, mode))); pad.classList.toggle('tape', n % 2 === 1);
      Direct.envoyer(o.direct(n, mode)); if (n % 10 === 0) Effets.vibrer(20); if (o.fini && o.fini(n, mode)) terminer();
    }
    stop = boucle(function (t) { var s = (t - debut) / 1000; reste.style.transform = 'scaleX(' + Math.max(0, 1 - s / T) + ')'; if (s >= T) terminer(); });
    if (mode === 'capteur') Capteurs.secousse = coup;
    pad.addEventListener('pointerdown', function (e) {
      e.preventDefault(); if (mode === 'capteur') { if (n > 3) return; mode = 'doigt'; n = 0; Capteurs.secousse = null; info.textContent = o.dit(mode); } // il préfère taper : on repart de zéro au doigt
      coup();
    });
    return { el: pad, fin: function () { Capteurs.secousse = null; terminer(); } };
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
        else { var ms = performance.now() - vertA; txt.textContent = Math.round(ms) + ' ms'; envoyer({ ms: ms }); }
      });
      return { el: pad, fin: function () { minuteries.forEach(clearTimeout); } };
    },
    culture: function (d, envoyer) {
      return { el: h('div', {}, h('p.categorie', {}, d.public.categorie, d.public.ia ? ' · question inédite' : ''), h('h2.question', {}, d.public.question),
        choix(d.public.choix.map(function (c, i) { return { texte: c, rep: { c: i }, classe: '.q' + i }; }), envoyer, '.liste')) };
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
      return { el: h('div', {}, h('h2.question', {}, 'Tu préfères…'), choix([{ texte: d.public.a, rep: { c: 0 }, classe: '.q1' }, { texte: d.public.b, rep: { c: 1 }, classe: '.q2' }], envoyer, '.liste.hautes')) };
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
    secoue: function (d, envoyer) {
      return marteler(d, { capteur: true, valeur: function (n, mode) { return Math.min(100, Math.floor(n / d.prive.cible[mode] * 100)) + ' %'; }, part: function (n, mode) { return n / d.prive.cible[mode]; }, fini: function (n, mode) { return n >= d.prive.cible[mode]; },
        dit: function (mode) { return mode === 'capteur' ? 'Secoue pour remplir la jauge !' : 'Martèle l’écran pour remplir la jauge !'; }, direct: function (n, mode) { return [Math.min(1, n / d.prive.cible[mode])]; } }, envoyer);
    },
    // Séisme sans objectif : le nombre affiché est celui qui classe (4 points la secousse, 3 la frappe).
    seisme: function (d, envoyer) {
      var points = function (n, mode) { return n * (mode === 'capteur' ? 4 : 3); };
      return marteler(d, { capteur: true, valeur: points, part: function (n, mode) { return points(n, mode) / d.prive.cible / 1.5; }, dit: function (mode) { return (mode === 'capteur' ? 'Secoue le plus possible !' : 'Martèle l’écran !') + ' Ta moyenne : ' + d.prive.cible; }, direct: function (n, mode) { return [Math.min(1, points(n, mode) / 300), points(n, mode)]; } }, envoyer);
    },
    clic: function (d, envoyer) {
      return marteler(d, { bouton: true, valeur: function (n) { return n; }, part: function (n) { return n / d.prive.cible / 1.5; }, dit: function () { return 'Clique ! Ta moyenne : ' + d.prive.cible; }, direct: function (n) { return [Math.min(1, n / 120), n]; } }, envoyer);
    },
    equilibre: function (d, envoyer) {
      var L = 320, c = h('canvas.fil', { width: L * 2, height: L * 2 }), g = c.getContext('2d'), info = h('p.centre', {}, ''), x = 0, y = 0, vx = 0, vy = 0, doigt = null, debut = 0, dedans = 0, avant = 0, fini = false, vent = Math.random() * 6;
      var b0 = null, g0 = null, R = 78, incl = Capteurs.incline;
      info.textContent = (incl ? 'Incline le téléphone' : 'Glisse le doigt pour retenir la bille') + '. Objectif : ' + d.prive.cible + ' %';
      function pos(e) { var r = c.getBoundingClientRect(); doigt = [(e.clientX - r.left) / r.width * 2 - 1, (e.clientY - r.top) / r.height * 2 - 1]; e.preventDefault(); }
      if (!incl) { c.addEventListener('pointerdown', function (e) { c.setPointerCapture(e.pointerId); pos(e); }); c.addEventListener('pointermove', function (e) { if (doigt) pos(e); }); c.addEventListener('pointerup', function () { doigt = null; }); c.addEventListener('pointercancel', function () { doigt = null; }); }
      var stop = boucle(function (t) {
        if (fini) return;
        if (!debut) { debut = t; avant = t; }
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
          stop = boucle(function () { var s = (performance.now() - parti) / 1000; if (s > 1.8) { cadran.textContent = '?'; stop(); } else cadran.textContent = s.toFixed(2).replace('.', ',') + ' s'; });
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
      suite.forEach(function (c, i) { m.push(setTimeout(function () { allumer(c, 380); }, 900 + i * 620)); });
      m.push(setTimeout(function () { ouvert = true; info.textContent = 'À toi : ' + suite.length + ' couleurs'; }, 900 + suite.length * 620));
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
      var fait = false, el = h('div.grille-intrus', { style: 'grid-template-columns:repeat(' + d.public.n + ',1fr);font-size:' + Math.round(230 / d.public.n) + 'px' });
      d.public.grille.forEach(function (x, i) { el.appendChild(h('button', { type: 'button', onclick: function (e) { if (fait) return; fait = true; e.currentTarget.classList.add('pris'); el.classList.add('clos'); envoyer({ i: i }); } }, x)); });
      return { el: el };
    },

    voix: function (d, envoyer) {
      var D = d.public.secondes, pret = !!Micro.analyse, niveau = 0, doigt = null, debut = 0, avant = 0, dedans = 0, fini = false, stop = null;
      var bulle = h('i.niveau'), zone = h('i.zone-voix'), tube = h('div.tube', {}, zone, bulle), info = h('p.centre', {}, 'Objectif : ' + d.prive.cible + ' % du temps dans la zone'), depart = h('div');
      var ordres = [h('button.principal', { type: 'button', onclick: function () { Micro.demander().then(function () { pret = true; lancer(); }).catch(function () { info.textContent = 'Micro refusé : glisse ton doigt sur le tube.'; lancer(); }); } }, '🎙️ Au micro'), h('button.secondaire.suite', { type: 'button', onclick: function () { pret = false; lancer(); } }, 'Au doigt')];
      if (!Micro.possible()) { ordres.shift(); ordres[0].textContent = 'Commencer, au doigt'; }
      remplir(depart, ordres);
      function cible(t) { return 0.5 + 0.3 * Math.sin(t * 0.9 + d.public.phase) + 0.1 * Math.sin(t * 2.3); }
      function poser(e) { e.preventDefault(); var r = tube.getBoundingClientRect(); doigt = 1 - Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)); }
      tube.addEventListener('pointerdown', function (e) { tube.setPointerCapture(e.pointerId); poser(e); }); tube.addEventListener('pointermove', function (e) { if (doigt !== null) poser(e); });
      function lancer() {
        if (stop || fini) return; remplir(depart);
        stop = boucle(function (t) {
          if (fini) return; if (!debut) debut = avant = t; var dt = Math.min(0.05, (t - avant) / 1000), s = (t - debut) / 1000; avant = t;
          var veut = pret ? Micro.niveau() : doigt === null ? 0 : doigt; niveau += (veut - niveau) * Math.min(1, dt * (pret ? 7 : 4));
          var c = cible(s), ok = Math.abs(niveau - c) < 0.15; if (ok) dedans += dt;
          bulle.style.bottom = niveau * 100 + '%'; zone.style.bottom = (c - 0.15) * 100 + '%'; tube.classList.toggle('ok', ok); Direct.envoyer([niveau, c, dedans / D]);
          if (s >= D) terminer();
        });
      }
      function terminer() { if (fini) return; fini = true; var p = Math.min(100, Math.round(dedans / D * 100)); info.textContent = p + ' % du temps dans la zone'; envoyer({ p: p }); }
      return { el: h('div', {}, tube, info, depart), fin: function () { if (debut) terminer(); if (stop) stop(); Micro.fermer(); } };
    },

    couleur: function (d, envoyer) {
      var debut = performance.now(), fini = false, stop = null, tenu = 0, avant = 0, p = d.public, el = h('div'), pastille = h('div.pastille', { style: 'background:hsl(' + p.teinte + ',85%,55%)' }), info = h('p.centre', {});
      function gagner() { if (fini) return; fini = true; Effets.vibrer(120); info.textContent = 'Trouvé !'; envoyer({ ok: true, ms: performance.now() - debut }); Camera.fermer(); }
      function viser() {
        Camera.demander().then(function (flux) {
          var v = h('video', { playsinline: true, muted: true, autoplay: true }), mire = h('i.mire'), jauge = h('i'), c = document.createElement('canvas'); c.width = c.height = 16; var g = c.getContext('2d', { willReadFrequently: true });
          v.muted = true; v.srcObject = flux; v.play(); remplir(el, h('h2.question', {}, 'Vise du ' + p.nom), h('div.viseur', {}, v, mire), h('div.sablier-couleur', {}, jauge), info);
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
      if (Camera.possible()) remplir(el, h('h2.question', {}, 'Trouve du ' + p.nom + ' autour de toi'), pastille, h('button.principal', { type: 'button', onclick: viser }, '📷 Viser avec la caméra'), h('button.lien.suite', { type: 'button', onclick: memoire }, 'Jouer sans caméra'), info); else memoire();
      return { el: el, fin: function () { if (stop) stop(); fini = true; Camera.fermer(); } };
    },

    boussole: function (d, envoyer) {
      var but = d.public.cible, gyro = Capteurs.gyro || Capteurs.boussole, angle = 0, depart = 0, etat = 0, stop = null, fini = false, dernier = null, garde = null;
      var aiguille = h('i.aiguille'), cadran = h('div.cadran', {}, aiguille), bouton = h('button.principal', { type: 'button' }, gyro ? 'Je suis prêt, je tourne' : 'Cacher l’aiguille et tourner'), info = h('p.centre', {}, gyro ? 'Garde le téléphone devant toi, à plat ou debout, et pivote sur tes pieds. L’angle ne s’affichera pas.' : 'Tourne le cadran avec le doigt. L’aiguille disparaît après 45°.');
      function voir() { aiguille.style.transform = 'rotate(' + angle + 'deg)'; aiguille.style.opacity = etat === 1 && Math.abs(angle) > 45 ? 0 : 1; }
      function a(e) { var r = cadran.getBoundingClientRect(); return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) * 180 / Math.PI; }
      if (!gyro) { cadran.addEventListener('pointerdown', function (e) { e.preventDefault(); cadran.setPointerCapture(e.pointerId); dernier = a(e); }); cadran.addEventListener('pointerup', function () { dernier = null; });
        cadran.addEventListener('pointermove', function (e) { if (dernier === null || etat !== 1) return; var n = a(e), x = n - dernier; if (x > 180) x -= 360; if (x < -180) x += 360; angle += x; dernier = n; voir(); Direct.envoyer([angle / but]); }); }
      bouton.addEventListener('click', function () {
        if (etat === 0) { etat = 1; depart = Capteurs.tourne; bouton.textContent = 'Stop, j’y suis'; if (gyro) stop = boucle(function () { angle = Capteurs.tourne - depart; voir(); Direct.envoyer([Math.abs(angle) / but]); }); }
        else if (etat === 1) finir();
      });
      function finir() { if (fini) return; fini = true; etat = 2; bouton.disabled = true; if (stop) stop(); voir(); info.textContent = Math.round(Math.abs(angle)) + '° pour ' + but + '° demandés'; envoyer({ deg: Math.abs(angle) }); }
      return { el: h('div', {}, h('h2.question', {}, 'Tourne de ' + but + '°' + (but === 360 ? ', un tour complet' : but === 180 ? ', un demi-tour' : but === 90 ? ', un quart de tour' : '')), cadran, info, bouton), fin: function () { if (etat === 1) finir(); if (stop) stop(); clearTimeout(garde); } };
    },

    // La molette va de −150° à 150°. Au doigt, elle suit le doigt. En volant, 45° de poignet suffisent pour aller au bout :
    // le téléphone n'est jamais à l'envers et la page ne bascule pas en paysage. On passe de l'un à l'autre quand on veut.
    coffre: function (d, envoyer) {
      var angles = d.prive.angles, n = 0, debut = 0, avant = 0, tenu = 0, angle = 0, fini = false, volant = !!Capteurs.incline && Capteurs.roulis !== null, zero = null, doigt = null, BORD = 150, GAIN = 3.3;
      var molette = h('div.molette', {}, h('i')), chaleur = h('div.chaleur', {}, h('i')), verrous = h('div.verrous', {}, angles.map(function () { return h('span', {}, '🔒'); })), info = h('p.centre', {}), aide = h('p.centre.aide', {}), mode = h('button.lien', { type: 'button', onclick: function () { volant = !volant; zero = null; doigt = null; dire(); } });
      function a(e) { var r = molette.getBoundingClientRect(); return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) * 180 / Math.PI; }
      function borner(x) { return Math.max(-BORD, Math.min(BORD, x)); }
      function dire() { aide.textContent = volant ? 'Penche le téléphone à droite ou à gauche, comme un volant.' : 'Tourne la molette avec le doigt.'; mode.textContent = volant ? 'Je préfère au doigt' : 'Je préfère pencher le téléphone'; mode.style.display = Capteurs.roulis === null ? 'none' : ''; }
      molette.addEventListener('pointerdown', function (e) { e.preventDefault(); if (volant) { volant = false; dire(); } molette.setPointerCapture(e.pointerId); doigt = a(e); });
      molette.addEventListener('pointermove', function (e) { if (doigt === null) return; var x = a(e), pas = x - doigt; if (pas > 180) pas -= 360; if (pas < -180) pas += 360; doigt = x; angle = borner(angle + pas); });
      ['pointerup', 'pointercancel'].forEach(function (x) { molette.addEventListener(x, function () { doigt = null; }); });
      dire();
      var stop = boucle(function (t) {
        if (fini) return; if (!debut) debut = avant = t; var dt = Math.min(0.1, (t - avant) / 1000); avant = t;
        if (volant && Capteurs.roulis !== null) {
          if (zero === null) zero = Capteurs.roulis - angle / GAIN; // la position du moment devient celle de la molette : rien ne saute
          var veut = (Capteurs.roulis - zero) * GAIN; if (veut > BORD) zero = Capteurs.roulis - BORD / GAIN; if (veut < -BORD) zero = Capteurs.roulis + BORD / GAIN;
          angle += (borner(veut) - angle) * Math.min(1, dt * 14);
        }
        var e = Math.abs(angle - angles[n]), chaud = Math.max(0, 1 - e / 180), la = e < 14; molette.firstChild.style.transform = 'rotate(' + angle + 'deg)'; chaleur.firstChild.style.transform = 'scaleX(' + chaud * chaud + ')'; chaleur.classList.toggle('ok', la);
        tenu = la ? tenu + dt : Math.max(0, tenu - dt * 2); info.textContent = la ? 'Tiens bon…' : e < 40 ? 'Brûlant' : e < 90 ? 'Tiède' : 'Froid';
        if (tenu > 0.7) { verrous.children[n].textContent = '🔓'; n++; tenu = 0; Son.jouer([[700 + n * 200, 0]]); Effets.vibrer(90); }
        Direct.envoyer([n / 3, chaud]);
        if (n === 3 || (t - debut) / 1000 > d.public.secondes) terminer(t);
      });
      function terminer(t) { if (fini) return; fini = true; info.textContent = n === 3 ? 'Coffre ouvert !' : 'Trop tard'; envoyer({ n: n, ms: (t || avant) - debut }); }
      return { el: h('div', {}, verrous, molette, chaleur, info, aide, h('div.centre', {}, mode)), fin: function () { if (debut) terminer(); stop(); } };
    },

    boss: function (d, envoyer) {
      var n = 0, fini = false, m = [], terrain = h('div.terrain'), vie = h('i'), info = h('p.centre', {}, 'Touche les yeux ouverts !');
      function oeil() {
        if (fini) return; var b = h('button.oeil', { type: 'button', 'aria-label': 'Œil', style: 'left:' + (4 + Math.random() * 74) + '%;top:' + (4 + Math.random() * 74) + '%' }, h('i'));
        b.addEventListener('pointerdown', function (e) { e.preventDefault(); if (fini || b.mort) return; b.mort = true; b.classList.add('touche-oeil'); n++; info.textContent = n + ' coup' + (n > 1 ? 's' : ''); agir({ type: 'geste', v: { n: n } }); m.push(setTimeout(function () { b.remove(); }, 180)); });
        terrain.appendChild(b); m.push(setTimeout(function () { b.mort = true; b.remove(); }, 1150)); m.push(setTimeout(oeil, 430 + Math.random() * 320));
      }
      oeil(); m.push(setTimeout(oeil, 300));
      m.push(setTimeout(function () { fini = true; remplir(terrain); envoyer({ n: n }); }, d.public.secondes * 1000));
      function maj(d2) { vie.style.transform = 'scaleX(' + d2.public.pv / d2.public.max + ')'; if (!d2.public.pv && !fini) { fini = true; info.textContent = 'Elle est à terre !'; remplir(terrain); } } maj(d);
      return { el: h('div', {}, h('div.vie', {}, vie), terrain, info), maj: maj, fin: function () { fini = true; m.forEach(clearTimeout); } };
    },

    bombe: function (d, envoyer, s) {
      var el = h('div'), sig = null;
      function maj(d2) {
        var p = d2.public, k = p.porteur + p.calcul; if (k === sig) return; sig = k; var qui = s.joueurs.filter(function (j) { return j.id === p.porteur; })[0];
        if (p.porteur !== s.moi.id) { el.className = ''; return remplir(el, h('div.bombe.loin', {}, '💣'), h('h2.question', {}, (qui ? qui.nom : '?') + ' tient la bombe')); }
        Effets.vibrer(p.erreur ? [40, 40, 200] : 60); el.className = 'moi-bombe'; var bloque = p.erreur;
        remplir(el, h('div.bombe', {}, '💣'), h('p.categorie', {}, p.erreur ? 'Raté ! Encore une' : 'Vite, passe-la !'), h('div.grandnombre.centre', {}, p.calcul), h('div.choix.trois' + (bloque ? '.clos' : ''), {}, p.choix.map(function (c, i) { return h('button.option', { type: 'button', onclick: function () { if (!bloque) agir({ type: 'geste', v: { c: i } }); } }, h('b.gros', {}, c)); })));
        if (bloque) setTimeout(function () { bloque = false; var c = el.querySelector('.choix'); if (c) c.classList.remove('clos'); }, 1200);
      }
      maj(d); return { el: el, maj: maj };
    },

    dessin: function (d, envoyer, s) {
      if (d.public.etape === 'vote') {
        var fait = false, g = h('div.galerie');
        d.public.dessins.forEach(function (x) { var mien = x.id === s.moi.id; g.appendChild(h('button.tableau', { type: 'button', disabled: mien, onclick: function (e) { if (fait) return; fait = true; e.currentTarget.classList.add('pris'); envoyer({ v: x.id }); } }, toile(x.traits), h('small', {}, mien ? 'le tien' : 'Je vote'))); });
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
