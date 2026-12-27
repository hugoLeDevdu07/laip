// Un Seul Corps : le téléphone (un membre chacun), la télé (le géant de face, et la course contre le soleil), la salle d'attente.
var Modules = window.Modules || {};
Modules.geant = (function () {
  var D = GeantDessin, G = GeantRegles, C = FlemmeCorps, X = GeantGestes, Z = GeantSons, borne = G.borne, ENTREE = ['annonce', 'decompte', 'jeu'];
  var doigt = false; // le joueur préfère jouer au doigt, jusqu'au prochain rechargement de la page
  // Ce que fait chaque membre : le geste, le même au doigt, la façon de tenir son téléphone, et ce qu'on fait pour se dire prêt.
  var FAIRE = {
    jambe: { icone: '🦵', geste: 'Lève ton genou, le pied avance. Repose-le, le pied se pose.', doigt: 'Pose ton doigt et monte : le pied avance. Lâche : il se pose.', tenir: 'Tiens le téléphone à plat contre ta cuisse, assis ou debout.', pret: 'Lève le genou, puis repose', pretDoigt: 'Monte ton doigt, puis lâche' },
    bras: { icone: '💪', geste: 'Bras tendu, il garde l’équilibre. En l’air, il soulève les fils. En bas, il évite les façades.', doigt: 'Glisse ton doigt : en haut, au milieu, en bas.', tenir: 'Téléphone dans la main, bras le long du corps pour commencer.', pret: 'Lève le bras tout en haut, puis redescends', pretDoigt: 'Monte tout en haut, puis redescends' },
    bassin: { icone: '🍑', geste: 'Il tombe d’un côté ? Penche-toi de l’autre.', doigt: 'Il tombe d’un côté ? Pousse de l’autre avec ton doigt.', tenir: 'Serre le téléphone contre ton ventre, ou tiens-le devant toi.', pret: 'Penche des deux côtés', pretDoigt: 'Pousse des deux côtés' },
    bouche: { icone: '👄', geste: 'Appuie sur le bouton et crie : la foule s’enfuit.', doigt: 'Garde le doigt sur le bouton : la foule s’enfuit. Jamais pour rien, tu réveillerais la ville.', tenir: 'Seulement quand les yeux le demandent, sinon tu réveilles la ville.', pret: 'Appuie et crie', pretDoigt: 'Appuie un instant' },
    yeux: { icone: '👀', geste: 'Toi seul vois la route : crie « lève ! » et « pose ! » à chaque jambe. Anneau vert, le pied peut se poser.', doigt: 'Un pouce par jambe. Monte, elle se lève. Lâche, elle se pose. Anneau vert : tu peux lâcher.', tenir: 'Ne montre ton écran à personne.', pret: 'Dis quelque chose de fort', pretDoigt: 'Touche les deux pieds' },
  };
  // Ni « ! » ni « : » tout seuls au début d'une ligne.
  Object.keys(FAIRE).forEach(function (r) { for (var k in FAIRE[r]) FAIRE[r][k] = FAIRE[r][k].replace(/ ([!?:»])/g, '\u00a0$1').replace(/« /g, '«\u00a0'); });
  function geste(v) { return agir({ type: 'jeu', v: v }); }
  function joueurDe(s, id) { return s.joueurs.filter(function (j) { return String(j.id) === String(id); })[0]; } // les rôles sont rangés par identifiant, donc sous forme de texte
  function nomDe(s, id) { var j = joueurDe(s, id); return j ? j.nom : 'Quelqu’un'; }
  function reste() { return (Temps.pause ? Temps.reste : Math.max(0, Temps.fin - Date.now())) / 1000; }
  // Qui tient ce membre ?
  function tient(s, membre) { var r = s.monde ? s.monde.roles : {}, l = []; for (var id in r) if (G.ROLES[r[id]].membres.indexOf(membre) >= 0) l.push(joueurDe(s, id)); return l.filter(Boolean); }
  function typeDe(s, v) { var o = (v[0] === 'ecrase' || v[0] === 'choc') && s.monde ? s.monde.obs.filter(function (x) { return x.id === v[2]; })[0] : null; return o ? o.t : null; }
  function machine(j) { return !j || j.bot || !j.connecte; }
  function perdu(s) { var r = s.resultat; return s.phase === 'pierre' || s.phase === 'fin' && s.gagne === false || s.phase === 'bilan' && !!(r && r.final && !r.gagne); }
  function ou(s) { return 'Étape ' + Math.min(s.total, (s.resultat && !s.resultat.final ? s.resultat.manche : s.manche) + 1) + ' sur ' + s.total; }
  function veilleur(lire) {
    var vu = Date.now(), m = setInterval(function () { var s = lire(); if (s.phase !== 'jeu' || s.pause || document.hidden) { vu = Date.now(); return; } if (Date.now() - vu > 3000) { vu = Date.now() + 2000; if (window.LAIP_reconnecter) window.LAIP_reconnecter(); } }, 500);
    return { vu: function () { vu = Math.max(vu, Date.now()); }, fin: function () { clearInterval(m); } };
  }

  // ---------- la course contre le soleil ----------
  // Une seule piste : le géant et le soleil courent vers la même maison. Celui qui arrive le premier décide de la fin.
  function Course() {
    var lui = h('i.gt-lui', {}, h('i'), h('i')), sol = h('i.gt-soleil'), nuit = h('i.gt-jour'), bornes = h('i.gt-bornes'), dit = h('b.gt-moins'), el = h('div.gt-course', { role: 'img' }, nuit, bornes, h('i.gt-maison', {}, '🏠'), sol, lui, dit), vu = '', n = 0, tenu = null, bas = 0;
    return {
      el: el,
      maj: function (s, T) {
        if (!s.nuit || !s.monde) return; var total = s.total, z = T && T.f ? (T.f[0][0] + T.f[1][0]) / 2 / s.monde.long : 0, en = ['jeu', 'arret'].indexOf(s.phase) >= 0, a = s.issue === 'gagne' ? 1 : borne((s.manche + (en ? borne(z, 0, 1) : 0)) / total, 0, 1), b = s.issue === 'perdu' ? 1 : borne(1 - (s.nuit.reste - (en && T ? T.n || 0 : 0)) / s.nuit.total, 0, 1);
        if (s.phase !== 'jeu') bas = 0; else if (b < bas) b = bas; else bas = b; var q = Math.round(a * 400) + '|' + Math.round(b * 400) + '|' + total; if (q === vu) return; vu = q; lui.style.left = (3 + a * 88).toFixed(2) + '%'; sol.style.left = (3 + b * 88).toFixed(2) + '%'; nuit.style.width = (3 + b * 88).toFixed(2) + '%'; el.classList.toggle('gt-presse', b > a + 0.02 && b < 1 && en); el.setAttribute('aria-label', 'Chemin parcouru : ' + Math.round(a * 100) + ' %. Nuit passée : ' + Math.round(b * 100) + ' %.');
        if (n !== total) { n = total; remplir(bornes, Array.apply(null, Array(total - 1)).map(function (x, i) { return h('u', { style: 'left:' + (3 + (i + 1) / total * 88) + '%' }); })); }
      },
      coq: function (k) { dit.textContent = '🐓 −' + k + ' s'; dit.className = 'gt-moins'; void dit.offsetWidth; dit.className = 'gt-moins gt-la'; clearTimeout(tenu); tenu = setTimeout(function () { dit.className = 'gt-moins'; }, 1900); },
    };
  }

  // ---------- morceaux communs ----------
  function regles() {
    return h('ul.gt-regles', {}, [['🌅', 'Vous êtes tous le même géant', 'Il doit rentrer avant le lever du soleil, sinon il se change en pierre.'], ['👀', 'Les yeux voient seuls la route', 'À eux de guider les autres en criant.'], ['🐓', 'Chaque chose cassée réveille un coq', 'La nuit perd 6 secondes, puis 8, puis 10 si ça s’enchaîne.'], ['🔄', 'On change de membre à chaque étape', 'Si le géant tombe, tout le monde secoue son téléphone.']].map(function (r) { return h('li', {}, h('span', {}, r[0]), h('div', {}, h('b', {}, r[1]), h('small', {}, r[2]))); }));
  }
  function verres(s) { return s.verres.length ? h('div.verres', {}, s.verres.map(function (v) { var j = joueurDe(s, v.id); return j ? h('div.verre' + (v.boit ? '' : '.gage'), {}, h('span.icone', {}, v.boit ? '🍺' : '🤸'), jetonJoueur(j), h('div', {}, h('b', {}, v.boit ? j.nom + ' boit ' + v.texte : j.nom), h('span', {}, v.boit ? v.motif : v.texte))) : null; })) : null; }
  function medailles(l, s) { return h('div.gt-medailles', {}, l.map(function (m) { var j = joueurDe(s, m.id); return j ? h('div', {}, h('span', {}, m.icone), h('div', {}, h('b', {}, j.nom), h('small', {}, m.nom + ' : ' + m.dit))) : null; })); }
  // La une du lendemain. photo : le meilleur cliché de la nuit, pris par la scène.
  function journal(r, photo, s, court) {
    var c = h('div.gt-photo'); if (photo) { var k = document.createElement('canvas'); k.width = photo.width; k.height = photo.height; k.getContext('2d').drawImage(photo, 0, 0); c.appendChild(k); if (photo.height > photo.width) c.classList.add('gt-debout'); } else c.classList.add('gt-vide');
    return h('div.gt-journal', {}, h('div.gt-manchette', {}, h('b', {}, 'L’ÉCHO DES PETITES GENS'), h('span', {}, 'Édition du matin')), h('h1', {}, r.une), h('div.gt-colonnes', {}, h('div', {}, c, court ? null : h('p.gt-chapeau', {}, r.chapeau)), h('div', {}, court ? h('p.gt-chapeau', {}, r.chapeau) : null, h('div.gt-degats', {}, h('b', {}, r.casses ? r.casses + (r.casses > 1 ? ' dégâts' : ' dégât') : 'Aucun dégât'), h('span', {}, r.liste.length ? r.liste.slice(0, court ? 3 : 6).map(function (x) { return x[2]; }).join(', ') + (court && r.liste.length > 3 ? '…' : '.') : 'Pas une tuile.')), r.breves.slice(0, court ? 0 : 2).map(function (b) { return h('p.gt-breve', {}, b); }), r.record !== null ? h('p.gt-breve.gt-or', {}, '🏅 Record battu ! Il en cassait ' + r.record + '.') : r.meilleur !== null ? h('p.gt-breve', {}, 'Record de la table : ' + r.meilleur + (r.meilleur > 1 ? ' dégâts.' : ' dégât.')) : null)), !court && r.medailles.length ? medailles(r.medailles.slice(0, 6), s) : null);
  }

  // ---------- téléphone ----------
  function telephone(s0, live, outils) {
    var moi = outils.moi, S = s0, T = null, sc = null, cle = null, vues = {}, plein = null, compteur = null, effacer = null, n = Date.now() % 1e9, P = null, padCle = '', aplomb = X.Aplomb(), g = null, leviers = { jambe: X.Levier('jambe'), bras: X.Levier('bras') }, pencher = C.Penche(), entendre = C.Voix();
    var sansMicro = false, sansCorps = false, ouvert = false, secoues = 0, envoi = null, pretDit = null, essais = {}, valeur = 0, dites = {}, tics = 0, voixV = 0, parleA = 0, paupieres = 1, appui = null, appuiA = 0, criA = -1e9, doigts = {}, regle = 0.5, pousse = 0, touches = {}, premiere = true, ordre = null, A = {}, mouvementA = 0, sensA = 0, penteA = 0;
    var course = Course(), zone = h('div.gt-zone'), pad = h('div.gt-pad'), dit = h('p.gt-dit', { role: 'status' }), eclair = h('div.gt-eclair'), voile = h('div.gt-voile'), cils = h('div.gt-cils', { 'aria-hidden': 'true' }, h('i'), h('i')), guide = h('div.gt-guide');
    var el = h('main.gt-tel', {}, h('div.gt-tete', {}, course.el, Pause.bouton(), h('button.croix', { type: 'button', 'aria-label': 'Menu de la partie', onclick: menu }, '≡')), sablier(), zone, pad, dit, eclair, voile);

    // ----- où en est-on ? -----
    function role() { return S.monde ? S.monde.roles[moi.id] || null : null; }
    function a(membre) { var r = role(); return !!r && G.ROLES[r].membres.indexOf(membre) >= 0; }
    // Le geste principal de ce rôle.
    function genre() { var r = role(); return !r ? null : a('yeux') ? 'yeux' : /^jambe/.test(r) ? 'jambe' : /^bras/.test(r) ? 'bras' : r; }
    function joue() { return S.phase === 'jeu' && !S.pause && !!role(); }
    function essaie() { return S.phase === 'annonce' && !S.pause && !!role(); }
    function jePret() { var j = joueurDe(S, moi.id); return pretDit === S.cle || !!(j && j.pret); }
    function social() { return Social.actif(S); }
    function sent() { return Capteurs.actif && !doigt && !sansCorps; }
    function sourd() { return !Micro.analyse || Micro.perdu; }
    function auMicro() { return !sansMicro && !doigt && Micro.possible() && !sourd(); }
    function sonore() { return Son.actif && !(live && live.teles); }
    // Les jambes que personne ne tient en vrai : ce sont les pouces des yeux qui les lèvent.
    function pouces(i) { return a('yeux') && (role() === 'tout' || machine(tient(S, i ? 'jambeD' : 'jambeG')[0])); }
    function parler() { return a('yeux') && role() !== 'tout' && tient(S, 'jambeG').concat(tient(S, 'jambeD')).some(function (j) { return !machine(j) && j.id !== moi.id; }); }
    function yeuxDe() { return tient(S, 'yeux').filter(function (j) { return j.id !== moi.id; }); }

    // ----- ce que sentent les capteurs -----
    function mouvement(e) { g = aplomb.lire(e); mouvementA = performance.now(); }
    window.addEventListener('devicemotion', mouvement);
    function secouer(k) { if (!joue() || !T || !T.e) return; secoues += k || 1; if (P && P.force) { P.force.classList.remove('gt-bat'); void P.force.offsetWidth; P.force.classList.add('gt-bat'); } if (!envoi) envoi = setTimeout(function () { envoi = null; var q = secoues; secoues = 0; geste({ s: Math.min(6, q) }); }, 120); }
    function brancher() { Capteurs.secousse = function () { secouer(1); }; }

    // ----- ce que font les doigts -----
    function toucher(e, f) { if (window.PointerEvent) e.addEventListener('pointerdown', function (x) { x.preventDefault(); x.stopPropagation(); f(x); }); else e.addEventListener('click', f); return e; }
    // Safari n'ouvre une demande d'accord que sur un vrai clic, pas dès que le doigt se pose.
    function cliquer(e, f) { ['pointerdown', 'pointerup', 'touchstart', 'touchend'].forEach(function (q) { e.addEventListener(q, function (x) { x.stopPropagation(); }); }); e.addEventListener('click', function (x) { x.stopPropagation(); f(e); }); return e; }
    // Un téléphone serré contre une cuisse ou au bout d'un bras touche son propre écran : tant que ses capteurs parlent, les commandes au doigt se taisent.
    function lu() { return !!(sent() && g && performance.now() - mouvementA < 600); }
    // Une tirette : poser le doigt donne « base », monter ajoute. Une tirette qui colle garde sa place quand on lâche.
    function tirette(e, o) {
      var tenu = null; Doigt.suivre(e, { tenu: function () { return tenu ? tenu.id : null; }, leve: function () { tenu = null; e.classList.remove('gt-tenu'); if (!o.colle) o.val(0); }, bouge: function (x) { if (!tenu) return; var r = e.getBoundingClientRect(); if (o.colle) o.val(borne(1 - (x.clientY - r.top - 34) / (r.height - 68), 0, 1)); else o.val(borne(o.base + (tenu.y - x.clientY) / o.course * (1 - o.base), 0.12, 1)); }, pose: function (x) { if (T && T.e) return secouer(1); if (lu() && !o.pouce) return; tenu = { id: x.pointerId, y: x.clientY }; e.classList.add('gt-tenu'); if (o.colle) { var r = e.getBoundingClientRect(); o.val(borne(1 - (x.clientY - r.top - 34) / (r.height - 68), 0, 1)); } else o.val(o.base); Effets.vibrer('touche'); } }); return e;
    }
    function clavier(x) {
      if (document.querySelector('.feuille')) return; var bas = x.type === 'keydown', k = x.key; if (ENTREE.indexOf(S.phase) < 0 || [' ', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'q', 'd', 'a'].indexOf(k) < 0) return; x.preventDefault(); touches[k] = bas; if (bas && !x.repeat && T && T.e) return secouer(1);
      if (a('yeux') && (k === 'q' || k === 'a')) doigts[0] = bas ? 0.6 : 0; if (a('yeux') && k === 'd') doigts[1] = bas ? 0.6 : 0; if (genre() === 'bouche' && k === ' ') appuyer(bas); if (genre() === 'jambe') doigts.u = touches.ArrowUp || touches[' '] ? 0.6 : 0; if (genre() === 'bras' && bas) regle = k === 'ArrowUp' ? Math.min(1, regle + 0.5) : k === 'ArrowDown' ? Math.max(0, regle - 0.5) : regle;
    }
    window.addEventListener('keydown', clavier); window.addEventListener('keyup', clavier);
    function appuyer(v) { if (v && T && T.e) return secouer(1); if (v && !appui) { appuiA = performance.now(); if (auMicro()) Effets.vibrer('touche'); } appui = v; if (P && P.porte) P.porte.classList.toggle('gt-tenu', !!v); }

    // ----- trente fois par seconde : lire le corps, envoyer, peindre -----
    // On n'envoie que ce qui change, et un rappel deux fois par seconde pour qu'un message perdu se rattrape.
    function envoyer(k, v, pas) { var t = performance.now(), d = dites[k]; v = Math.round(v * 100) / 100; if (d && (Math.abs(v - d.v) < pas || t - d.t < 33) && t - d.t < 500 && !(v === 0 && d.v !== 0) && !(v !== 0 && d.v === 0)) return; if (d && v === d.v && t - d.t < 500) return; dites[k] = { v: v, t: t }; var m = { n: ++n }; m[k] = v; geste(m); }
    function valider(k, c) { if (!essaie() || jePret() || etape() !== 'geste') return; if (essais[k]) return; essais[k] = 1; Effets.vibrer('touche'); if (c()) { pretDit = S.cle; Effets.vibrer('bien'); agir({ type: 'pret' }); } cle = ''; peindreCarte(); }
    function tourner() {
      var t = performance.now(), dt = borne((t - tics) / 1000, 0, 0.1), r = genre(), v; tics = t; if (S.pause || document.hidden) return; ecouter(t, dt);
      if (r && (joue() || essaie())) {
        if (r === 'jambe') { v = doigts.u || 0; if (!v && lu()) v = leviers.jambe.lire(g, dt, !joue(), !aplomb.gyro()); if (T && T.e) v = 0; valeur = v; envoyer('u', v, 0.03); if (v > 0.55) valider('haut', function () { return false; }); if (v === 0 && essais.haut) valider('bas', function () { return true; }); }
        if (r === 'bras') { v = lu() ? leviers.bras.lire(g, dt, essaie(), !aplomb.gyro()) : regle; valeur = v; envoyer('b', v, 0.02); if (v > 0.8) valider('haut', function () { return false; }); if (v < 0.3 && essais.haut) valider('bas', function () { return true; }); }
        if (a('yeux')) { [0, 1].forEach(function (i) { if (pouces(i)) { v = T && T.e ? 0 : doigts[i] || 0; envoyer(i ? 'd' : 'g', v, 0.04); if (v) valider(i ? 'droite' : 'gauche', pretYeux); } }); paupieres = !parler() || !joue() || !auMicro() ? 1 : borne(paupieres + (t - parleA < 350 ? dt * 5 : t - parleA > 4500 ? -dt / 4 : 0), 0, 1); if (joue()) envoyer('o', paupieres, 0.08); cils.style.setProperty('--o', (1 - Math.max(0.24, paupieres)).toFixed(3)); cils.classList.toggle('gt-dort', paupieres < 0.5); }
        if (a('bassin')) balancer(t, dt);
        if (r === 'bouche') crier(t);
      } peindre();
    }
    function pretYeux() { var l = [0, 1].filter(pouces); return l.length ? l.every(function (i) { return essais[i ? 'droite' : 'gauche']; }) && (!parler() || essais.voix || !auMicro()) : true; }
    function ecouter(t) { if (!S.micro || !auMicro()) { voixV = 0; return; } voixV = entendre(Micro.voix(true), S.phase !== 'jeu'); if (voixV > 0.12) parleA = t; if (a('yeux') && voixV > 0.4) valider('voix', pretYeux); }
    // Pencher : la main du funambule. Contre soi, le téléphone apprend sa position tout seul.
    function balancer(t, dt) {
      var ang = sent() && Capteurs.incline ? Capteurs.penche() : null, cl = (touches.ArrowRight ? 1 : 0) - (touches.ArrowLeft ? 1 : 0), p, d, corps = social() && !a('yeux'), en = joue() && T && T.t > 1.2 && !T.e; if (ang !== null) { d = C.ecart(ang, penteA); if (essaie()) { penteA += d * 0.027; if (Math.abs(d) > 9 && (!sensA || (d < 0 ? 1 : 2) !== sensA)) { sensA = d < 0 ? 1 : 2; valider('p' + sensA, function () { return essais.p1 && essais.p2 && !a('yeux'); }); } } else penteA = ang; }
      p = pencher(ang, en, corps ? (T ? T.a : 0) : null, dt); if (p === null || Math.abs(pousse) > 0.05) p = pousse; if (cl) p = cl * 0.6; if (essaie() && ang === null) { if (p < -0.4) valider('p1', function () { return essais.p2 && !a('yeux'); }); if (p > 0.4) valider('p2', function () { return essais.p1 && !a('yeux'); }); } if (essaie() && ang !== null) p = borne(d / 25, -1, 1); valeur = p; envoyer('p', p, 0.03);
    }
    // Le bouton et la voix ensemble : la foule du salon ne crie pas à la place du joueur. Sans micro, on garde le doigt posé.
    function crier(t) { var pret2 = appui && (auMicro() ? voixV > 0.36 : t - appuiA > 420); valeur = !appui ? 0 : auMicro() ? voixV : borne((t - appuiA) / 420, 0, 1); if (!pret2 || t - criA < 1300) return; criA = t; Effets.vibrer('choc'); if (essaie()) valider('cri', function () { return true; }); geste({ c: 1, n: ++n }); }
    var tic = setInterval(tourner, 33);

    // ----- ce qu'on dit au joueur -----
    function ecrire(x, t) { if (x && x.vu !== t) { x.vu = t; x.textContent = t; } }
    function eclat(ton, t, ms) { clearTimeout(effacer); ecrire(dit, t || ''); dit.className = 'gt-dit gt-' + (ton || 'neutre'); eclair.className = 'gt-eclair'; if (ton) { void eclair.offsetWidth; eclair.className = 'gt-eclair gt-' + ton; } effacer = setTimeout(function () { ecrire(dit, ''); dit.className = 'gt-dit'; }, ms || 1100); }
    var MIEN = { choc: 'BLAM ! Lève plus haut', ecrase: 'CRAC ! Tu as marché dessus', train: 'TCHOU ! Le train t’a eu' };
    function quand(v) {
      var q = v[0], i = v[1], jb = i ? 'jambeD' : 'jambeG'; if (sonore() && q !== 'ordre') Z.evenement(v, typeDe(S, v)); if (q === 'coq') course.coq(i);
      if ((q === 'choc' || q === 'ecrase' || q === 'train') && a(jb)) { Effets.vibrer('choc'); eclat('mal', MIEN[q], 1500); } else if (/choc|ecrase|train/.test(q) && a('yeux')) { Effets.vibrer('rate'); eclat('mal', 'Aïe…', 900); }
      if (q === 'pose' && a(jb) && genre() !== 'yeux') Effets.vibrer('touche'); if (q === 'tombe') { Effets.vibrer('peine'); } if (q === 'debout') { eclat('bien', 'Debout !'); Effets.vibrer('bien'); } if (q === 'hic') Effets.vibrer('alerte');
      if (q === 'passe' && (i === 2 ? a('brasG') || a('brasD') : a(i ? 'brasD' : 'brasG'))) { eclat('bien', 'Bien joué !'); Effets.vibrer('bien'); } if (q === 'accroc' && a(i ? 'brasD' : 'brasG')) { eclat('mal', 'Accroché !'); Effets.vibrer('choc'); }
      if (q === 'cri' && genre() === 'bouche' && S.phase === 'jeu') eclat(i === 1 ? 'bien' : 'mal', i === 1 ? 'Ils s’enfuient !' : 'Pour rien… tu as réveillé la ville', 1600); if (q === 'ordre' && a(i) && !a('yeux')) { ordre = { q: v[2], u: v[3], m: i, t: performance.now() }; Effets.vibrer('touche'); }
    }

    // ----- la manette -----
    function batir() {
      var r = genre(), v = ENTREE.concat('arret').indexOf(S.phase) >= 0, k = [v ? role() : '', social() ? 1 : 0, sent() ? 1 : 0, a('yeux') ? [pouces(0), pouces(1)].join() : '', auMicro() ? 1 : 0, S.phase === 'annonce' ? 1 : 0].join(); if (k === padCle) return; padCle = k; doigts = {}; appui = null; pousse = 0; P = { r: v ? r : null }; el.setAttribute('data-r', v && r ? r : ''); if (!v) return remplir(pad); if (!r) return remplir(pad, h('b.gt-verbe', {}, 'ENCOURAGE-LES'), h('small.gt-sous', {}, 'Tu entres à la prochaine étape.'));
      P.verbe = h('b.gt-verbe'); P.sous = h('small.gt-sous'); P.force = h('div.gt-force', {}, h('b', {}, 'SECOUE !'), h('span', {}, h('i')), h('small', {}, sent() ? 'Tous ensemble, pour le relever' : 'Tape l’écran, tous ensemble')); P.jauge = P.force.querySelector('i'); toucher(P.force, function () { secouer(1); });
      if (r === 'yeux') {
        var bas = [0, 1].map(function (i) { var j = tient(S, i ? 'jambeD' : 'jambeG')[0], p = pouces(i), b = h('div.gt-pied.gt-p' + i + (p ? '.gt-pouce' : ''), { style: '--c:' + (j ? j.couleur : '#ffd23f') }, h('b', {}, p ? (i ? 'PIED DROIT' : 'PIED GAUCHE') : j ? j.nom : ''), h('small', {}, p ? 'pose, monte, lâche' : i ? 'jambe droite ▶' : '◀ jambe gauche')); if (p) tirette(b, { pouce: 1, base: 0.42, course: 95, val: function (x) { doigts[i] = x; b.style.setProperty('--u', x.toFixed(2)); } }); return b; }); if (role() === 'oeilG') bas[1] = null; if (role() === 'oeilD') bas[0] = null;
        P.niveau = a('bassin') ? h('div.gt-rail', {}, P.bille = h('i', {}, '🍑')) : null; if (P.niveau) pousser(P.niveau); return remplir(pad, P.niveau, h('div.gt-pieds', {}, bas), P.force);
      }
      if (r === 'jambe' || r === 'bras') {
        P.curseur = h('i.gt-curseur', {}, r === 'jambe' ? '👣' : '✋'); P.colonne = h('div.gt-colonne.gt-' + r, {}, r === 'bras' ? [h('u', {}, 'EN HAUT'), h('u', {}, 'TENDU'), h('u', {}, 'EN BAS')] : [h('u', {}, 'HAUT')], P.curseur);
        tirette(pad.tir = P.colonne, r === 'jambe' ? { base: 0.4, course: 110, val: function (x) { doigts.u = x; } } : { colle: 1, val: function (x) { regle = x; } }); return remplir(pad, P.verbe, h('div.gt-milieu', {}, P.colonne, h('div.gt-mots', {}, P.sous, P.aide = h('p.gt-aide'))), P.force);
      }
      if (r === 'bassin') { P.bille = h('i', {}, '🍑'); P.niveau = h('div.gt-rail.gt-grand', {}, h('u'), P.bille); pousser(P.niveau); return remplir(pad, P.verbe, P.niveau, P.sous, P.force); }
      P.onde = h('i.gt-onde'); P.porte = h('div.gt-porte', {}, P.onde, h('span', {}, '📣'), h('b', {}, auMicro() ? 'APPUIE ET CRIE' : 'APPUIE FORT')); Doigt.suivre(P.porte, { tenu: function () { return appui && appui !== true ? appui : null; }, leve: function () { appuyer(null); }, bouge: function () {}, pose: function (x) { appuyer(x.pointerId === undefined ? 1 : x.pointerId || 1); } }); remplir(pad, P.verbe, P.porte, P.sous, P.force);
    }
    function pousser(e) { var tenu = null; Doigt.suivre(e, { tenu: function () { return tenu ? tenu.id : null; }, leve: function () { tenu = null; pousse = 0; }, bouge: function (x) { if (tenu) pousse = borne((x.clientX - tenu.x) / 80, -1, 1); }, pose: function (x) { if (T && T.e) return secouer(1); if (lu()) return; tenu = { id: x.pointerId, x: x.clientX }; } }); }
    // Ce que l'ordinateur crie, quand c'est lui qui a les yeux.
    function crie() { if (!ordre || performance.now() - ordre.t > 2200) return null; var c = role() === 'jambes' ? (ordre.m === 'jambeG' ? 'GAUCHE : ' : 'DROITE : ') : role() === 'bras' ? '' : ''; return c + { leve: ordre.u > 0.75 ? 'LÈVE HAUT !' : 'LÈVE !', pose: 'POSE !', haut: 'EN HAUT !', bas: 'EN BAS !', crie: 'CRIE !' }[ordre.q]; }
    function peindre() {
      if (S.phase !== 'attente') course.maj(S, T); if (!P || !P.r) return; var terre = !!(T && T.e) && S.phase === 'jeu', r = P.r, y = yeuxDe(), qui = y.length ? y.map(function (j) { return j.nom; }).join(' et ') : '', o, t; el.classList.toggle('gt-terre', terre); if (terre && P.jauge) P.jauge.style.width = Math.round(T.e[2] * 100) + '%'; if (r === 'yeux') { if (P.bille) P.bille.style.left = (50 + 40 * (T ? T.a : 0)).toFixed(1) + '%'; guider(); return; }
      o = S.phase === 'jeu' ? crie() : null; t = S.phase === 'arret' ? (S.monde && S.monde.fini === 'arrive' ? 'ÉTAPE PASSÉE !' : 'TROP TARD…') : o || (S.phase === 'decompte' ? { jambe: 'PRÊT ?', bras: 'BRAS TENDU', bassin: 'TIENS-LE DROIT', bouche: 'CHUT…' }[r] : { jambe: valeur > 0 ? 'EN L’AIR' : 'PAR TERRE', bras: valeur > 0.68 ? 'EN HAUT' : valeur < 0.26 ? 'EN BAS' : 'TENDU', bassin: T && Math.abs(T.a) > 0.45 ? (T.a > 0 ? '◀ PENCHE' : 'PENCHE ▶') : 'BIEN DROIT', bouche: appui ? (auMicro() ? 'CRIE !' : 'ENCORE…') : 'CHUT…' }[r]);
      ecrire(P.verbe, t); P.verbe.className = 'gt-verbe' + (o ? ' gt-ordre' : t.indexOf('PENCHE') >= 0 ? ' gt-rouge' : '') + (t.length > 11 ? ' gt-long' : ''); if (P.sous) ecrire(P.sous, machine(y[0]) || !qui ? (S.phase === 'jeu' ? 'Regarde ici : l’ordinateur te guide.' : '') : r === 'bassin' ? (social() ? 'Regarde-le à la télé.' : 'Regarde-le bien.') : 'Écoute ' + qui + ' !');
      if (P.curseur) { P.curseur.style.bottom = (4 + valeur * 72).toFixed(1) + '%'; P.colonne.classList.toggle('gt-actif', valeur > 0); if (P.aide) ecrire(P.aide, S.phase === 'arret' ? '' : !sent() ? (r === 'jambe' ? 'Monte, puis lâche' : 'Glisse ton doigt') : r === 'jambe' ? 'Plus tu lèves haut, moins il avance.' : 'Un fil : en haut. Une façade : en bas.'); }
      if (r === 'bassin') { P.bille.style.left = (50 + 38 * (T ? T.a : 0)).toFixed(1) + '%'; P.niveau.classList.toggle('gt-danger', !!T && Math.abs(T.a) > 0.6); P.bille.style.transform = 'translate(-50%,-50%) rotate(' + Math.round((T ? T.a : 0) * 50) + 'deg)'; } if (P.onde) P.onde.style.transform = 'scale(' + (0.7 + 0.45 * valeur).toFixed(2) + ')';
    }
    // Pour les yeux : ce qui arrive en l'air ou devant, et à qui le crier.
    function guider() {
      if (!S.monde || !T) return; var z = (T.f[0][0] + T.f[1][0]) / 2, l = [], M = S.monde, oeil = G.ROLES[role()].oeil, dev = Math.max(T.f[0][0], T.f[1][0]); function carte(k, membre, c, t) { var j = tient(S, membre)[0]; l.push([k, c, j ? j.couleur : '#ffd23f', machine(j) ? G.MEMBRES[membre].nom : j.nom, t]); }
      if (S.phase === 'jeu') { M.hauts.forEach(function (o) { if (M.passe[o.id] || o.fait || o.z < z || o.z - z > 2.3) return; [0, 1].forEach(function (c) { if (oeil !== undefined && oeil !== c || o.c !== 2 && o.c !== c || l.length > 2) return; carte(o.id + '-' + c, c ? 'brasD' : 'brasG', c, o.pose === 'haut' ? 'EN HAUT ⬆' : 'EN BAS ⬇'); }); var d = l.length - 1; if (d > 0 && l[d][0] === o.id + '-1' && l[d - 1][0] === o.id + '-0' && l[d][3] === l[d - 1][3]) { l.pop(); l[d - 1][1] = 2; } }); M.obs.forEach(function (o) { if ((o.t === 'foule' || o.t === 'moutons') && tient(S, 'bouche').length && !finis[o.id] && o.b > dev - 0.2 && o.a - dev < 1.6) carte('b' + o.id, 'bouche', 2, 'CRIE ! 📣'); }); if (T.w && T.w[1] < 5) l.push(['w', T.w[0] > 0 ? 1 : 0, '#ffffff', nomDuBassin(), T.w[0] > 0 ? '◀ PENCHE' : 'PENCHE ▶']); }
      var q = l.map(function (x) { return x.join(); }).join('|'); if (guide.vu === q) return; guide.vu = q; remplir(guide, l.map(function (x) { return h('div.gt-carton.gt-k' + x[1], { style: '--c:' + x[2] }, h('b', {}, x[3]), h('span', {}, x[4])); }));
    }
    var finis = {}; function nomDuBassin() { var j = tient(S, 'bassin')[0]; return !j || machine(j) ? 'Le bassin' : j.id === moi.id ? 'Toi' : j.nom; }

    // ----- les cartes -----
    // D'abord l'accord du téléphone s'il en faut un, ensuite le geste, une fois. Le faire, c'est dire « prêt ».
    function etape() {
      var r = genre(); if (!r) return 'dehors'; if (jePret()) return 'pret'; if (!doigt && !sansCorps && !Capteurs.actif && Capteurs.possible() && (r !== 'bouche' && r !== 'yeux' || a('bassin'))) return 'capteurs';
      if (!doigt && !sansMicro && Micro.possible() && sourd() && (r === 'bouche' || parler())) return 'micro'; if (r === 'yeux' && !pouces(0) && !pouces(1) && !auMicro()) return 'bouton'; return 'geste';
    }
    function fait(c) { var r = genre(); return r === 'yeux' ? parler() && auMicro() && !pouces(0) && !pouces(1) : r === 'bouche' ? auMicro() || c === 'micro' : sent() || c === 'capteurs'; }
    // Les yeux d'une table mêlée : une jambe tenue par un joueur, à qui l'on crie, et l'autre sous le pouce. Le mot dit exactement ce qu'il faut faire.
    function mele() { return genre() === 'yeux' && pouces(0) !== pouces(1) && role() !== 'oeilG' && role() !== 'oeilD'; }
    function guideMele() { var j = tient(S, pouces(0) ? 'jambeD' : 'jambeG')[0]; return 'Crie «\u00a0lève\u00a0!\u00a0» et «\u00a0pose\u00a0!\u00a0» à ' + (j ? j.nom : 'l’autre jambe') + '. Le pied ' + (pouces(0) ? 'gauche' : 'droit') + ' est sous ton pouce\u00a0: monte, puis lâche.'; }
    function aFaire(c) { var F = FAIRE[genre()]; return mele() ? 'Touche ton pied' + (auMicro() ? ', puis dis quelque chose de fort' : '') : c ? F.pret : F.pretDoigt; }
    // L'essai se fait-il sur l'écran ? Alors la carte laisse la place à la commande.
    function auxDoigts() { return genre() === 'yeux' ? pouces(0) || pouces(1) : genre() === 'bouche' || !sent(); }
    function activer(b) {
      b.disabled = true; b.textContent = 'Réponds « Autoriser »'; if (!Son.actif && !(live && live.teles) && S.hote === moi.id) Son.ouvrir(true); function suite() { cle = ''; peindreCarte(); }
      Capteurs.demander().then(function () { setTimeout(function () { if (!Capteurs.actif) { sansCorps = true; dire('Ce téléphone ne sent pas les mouvements : tu joues au doigt.'); } suite(); }, 900); }, function () { sansCorps = true; dire('Mouvement refusé : tu joues au doigt.'); suite(); });
    }
    function micro(b) { if (b) { b.disabled = true; b.textContent = 'Réponds « Autoriser »'; } Micro.demander().then(function () { ouvert = true; cle = ''; peindreCarte(); }, function () { if (b) { sansMicro = true; dire('Pas de micro : tu joues au doigt.'); } else ouvert = false; cle = ''; peindreCarte(); }); }
    function auDoigt() { return cliquer(h('button.lien.calme', { type: 'button' }, 'Je préfère jouer au doigt'), function () { if (etape() === 'micro' || genre() === 'bouche') sansMicro = true; else doigt = true; cle = ''; peindreCarte(); }); }
    function pret(t, classe) { return cliquer(h('button.' + (classe || 'principal'), { type: 'button' }, t), function (b) { b.disabled = true; pretDit = S.cle; if (!Son.actif && !(live && live.teles) && S.hote === moi.id) Son.ouvrir(true); agir({ type: 'pret' }); cle = ''; peindreCarte(); }); }
    function essai() {
      var k = etape(), r = genre(), autres; if (k === 'dehors') return h('p.attente', {}, S.moi ? 'Tu entres à la prochaine étape.' : 'Tu regardes cette nuit.');
      if (k === 'pret') { autres = S.joueurs.filter(function (j) { return !j.bot && j.connecte && !j.pret && j.id !== moi.id; }); return h('p.gt-ok', {}, h('b', {}, '✓ Prêt !'), autres.length ? ' On attend ' + (autres.length > 3 ? autres.length + ' joueurs' : autres.map(function (j) { return j.nom; }).join(autres.length === 2 ? ' et ' : ', ')) + '.' : ' C’est parti…'); }
      if (k === 'capteurs') return [cliquer(h('button.principal', { type: 'button' }, '📳 Activer les capteurs'), activer), auDoigt()]; if (k === 'micro') { if (ouvert && !Micro.attend) micro(); return [cliquer(h('button.principal', { type: 'button' }, '🎙️ Autoriser le micro'), micro), h('p.note', {}, 'Rien n’est enregistré ni envoyé.'), auDoigt()]; } if (k === 'bouton') return pret('Je suis prêt');
      var c = fait(k); return [h('div.gt-essai' + (Object.keys(essais).length ? '.gt-moitie' : ''), {}, h('b', {}, aFaire(c)), h('small', {}, 'et tu es prêt')), h('div.gt-liens', {}, pret('Je suis prêt, sans essayer', 'lien'), c ? auDoigt() : revoir())];
    }
    function revoir() { return (doigt || sansCorps || sansMicro) && Capteurs.possible() ? cliquer(h('button.lien', { type: 'button' }, 'Jouer avec le corps'), function () { doigt = sansCorps = sansMicro = false; padCle = ''; cle = ''; batir(); peindreCarte(); }) : null; }
    function couvrir() {
      var r = S.resultat, l = r && r.lignes && r.lignes[moi.id], ro = role(), k, c, F;
      if (S.phase === 'annonce') { if (!ro) return h('div.gt-carte', {}, h('p.gt-ou', {}, ou(S)), h('h1', {}, G.LIEUX[S.monde.lieu].nom), essai()); k = etape(); F = FAIRE[genre()]; c = fait(k); return h('div.gt-carte', {}, h('p.gt-ou', {}, ou(S) + ' · ' + G.LIEUX[S.monde.lieu].nom), h('h1', {}, h('span', {}, F.icone + ' '), 'Tu es ' + G.ROLES[ro].nom.replace(/^(Le|La|Les|L)(?=[ ’])/, function (x) { return x.toLowerCase(); }).replace(/^Tout le corps/, 'tout le corps')), S.manche === 0 && k !== 'pret' ? h('p.gt-intro', {}, S.joueurs.length > 1 ? 'Vous êtes tous le même géant ivre. Rentrez avant l’aube.' : 'Tu es un géant ivre. Rentre avant l’aube.') : null, h('p.gt-geste', {}, mele() ? guideMele() : G.ROLES[ro].oeil !== undefined && !pouces(0) && !pouces(1) ? G.ROLES[ro].ordre + ' Anneau vert\u00a0: crie «\u00a0pose\u00a0!\u00a0»' : genre() === 'yeux' && !c && !pouces(0) && !pouces(1) ? F.geste : c || k === 'pret' && sent() ? F.geste : F.doigt), c || k === 'pret' ? h('p', {}, F.tenir) : null, a('bassin') && genre() === 'yeux' ? h('p', {}, sent() ? 'Il penche\u00a0? Penche de l’autre côté.' : 'Il penche\u00a0? Pousse la pêche en face.') : null, essai()); }
      if (S.phase === 'bilan' && r && r.final) { var M = r.medailles.filter(function (m) { return m.id === moi.id; }); return h('div.gt-carte', {}, h('h1', {}, r.titre), social() ? h('p', {}, r.chapeau) : journal(r, sc && sc.cliche && sc.cliche(), S, true), M.length ? h('div.gt-mes', {}, M.map(function (m) { return h('div', {}, h('span', {}, m.icone), h('b', {}, m.nom), h('small', {}, m.dit)); })) : l && !l.neutre ? h('p.gt-geste', {}, 'Toi : ' + l.texte + '.') : null, pret('Voir la fin')); }
      if (S.phase === 'bilan') { var su = S.suivants && S.suivants[moi.id]; return h('div.gt-carte', {}, h('p.gt-ou', {}, ou(S)), h('h1', {}, r.titre), h('p', {}, r.sousTitre), l && !l.neutre ? h('p.gt-geste', {}, 'Toi, ' + G.ROLES[l.role].nom.toLowerCase() + ' : ' + l.texte + '.') : null, su ? h('p.gt-suivant', {}, 'Ensuite, tu es ', h('b', {}, G.ROLES[su].nom.toLowerCase()), '.') : null, pret('Étape suivante')); }
      if (S.phase === 'fin') { var m = (S.classement || []).filter(function (x) { return x.id === moi.id; })[0]; return h('div.gt-carte', {}, h('h1', {}, S.gagne ? 'Il est rentré !' : 'Changé en pierre'), h('p', {}, S.gagne ? (S.joueurs.length > 1 ? 'Toute la table a gagné. ' : 'Bien joué. ') + 'Bois un grand verre d’eau, il en aurait eu besoin.' : 'Il fera une très belle statue. La prochaine nuit sera la bonne.'), m ? h('p.gt-geste', {}, 'Toi : ' + m.lecon + '.') : null, S.hote === moi.id ? h('button.principal', { type: 'button', onclick: function () { agir({ type: 'rejouer' }); } }, S.gagne ? 'Rejouer' : 'Retenter sa chance') : h('p.attente', {}, 'L’hôte peut relancer une nuit.'), h('button.lien', { type: 'button', onclick: function () { agir({ type: 'quitter' }); } }, 'Retour au hall')); }
      if ((S.phase === 'maison' || S.phase === 'pierre') && social()) return h('div.gt-carte.gt-regarde', {}, h('h1', {}, h('span', {}, S.phase === 'maison' ? '🏠' : '🌅'), S.phase === 'maison' ? 'Il est rentré !' : 'Le soleil…'), h('p', {}, 'Regarde la télé.')); return null;
    }
    function menu() {
      var hote = S.hote === moi.id, au = doigt || sansCorps || sansMicro; outils.feuille('La route', h('div', {}, regles(), h('div.rang', {}, h('button.secondaire', { type: 'button', onclick: function () { doigt = !au; sansCorps = sansMicro = false; outils.fermer(); dire(doigt ? 'Tu joues au doigt.' : 'Tu joues avec le corps.'); padCle = ''; cle = ''; batir(); peindreCarte(); } }, au ? '🏃 Jouer avec le corps' : '👆 Jouer au doigt'), au ? null : h('button.secondaire', { type: 'button', onclick: function () { leviers.jambe.raz(); leviers.bras.raz(); outils.fermer(); dire('Position de repos oubliée : tiens-toi comme au départ.'); } }, '🎯 Refaire le zéro')), hote ? outils.ambiance(S.options, function (q) { return function (v) { var x = { type: 'regler' }; x[q] = v; agir(x); }; }) : null,
        h('div.rang', {}, hote && S.phase !== 'fin' ? h('button.secondaire', { type: 'button', onclick: function () { outils.fermer(); agir({ type: 'terminer' }); } }, 'Finir maintenant') : null, h('button.lien', { type: 'button', onclick: function () { outils.fermer(); agir({ type: 'quitter' }); } }, 'Quitter la partie'))));
    }
    // La pénalité prend tout l'écran. Une gorgée peut toujours devenir un gage de sport.
    function trinquer() {
      var v = S.phase === 'bilan' && S.verres.filter(function (x) { return x.id === moi.id && !vues[x.n]; })[0]; if (plein && v && plein.n === v.n && plein.boit === v.boit) return; if (plein) { plein.remove(); plein = null; } if (!v) return; function fini() { vues[v.n] = 1; if (plein) plein.remove(); plein = null; trinquer(); }
      plein = h('div.plein' + (v.boit ? '' : '.gage'), { role: 'alertdialog', 'aria-label': 'Pénalité' }, h('div.icone-plein', {}, v.boit ? '🍺' : '🤸'), h('h1', {}, v.boit ? 'Bois ' + v.texte : 'Ton gage'), v.boit ? null : h('p.gros-gage', {}, v.texte), h('p', {}, v.motif.charAt(0).toUpperCase() + v.motif.slice(1)), v.serie > 1 ? h('p.serie', {}, 'Série ×' + v.serie + '.') : null, v.boit ? h('p', {}, v.compte + ' sur ' + S.plafond + ' au plus par partie') : null, h('button.principal', { type: 'button', onclick: fini }, 'C’est fait'), v.boit ? h('button.lien', { type: 'button', onclick: function (x) { x.currentTarget.disabled = true; agir({ type: 'echanger', n: v.n }); } }, 'Plutôt un gage de sport') : null);
      plein.n = v.n; plein.boit = v.boit; document.body.appendChild(plein); Effets.vibrer('peine');
    }
    function peindreCarte() {
      batir(); // un micro ou un capteur qui vient d'être accordé change aussi la commande
      var j = joueurDe(S, moi.id), q = [S.phase, S.cle, jePret(), S.phase === 'annonce' ? etape() + role() + S.joueurs.filter(function (x) { return x.pret; }).length + Object.keys(essais).join() : S.phase === 'fin' ? JSON.stringify(S.classement) : S.phase === 'bilan' ? '' + (j && j.pret) : '', social()].join('|'); if (q === cle) return;
      var meme = cle && cle.indexOf(S.phase + '|' + S.cle) === 0, haut = meme ? voile.scrollTop : 0; cle = q; A = {}; var carte = couvrir(); if (carte && meme) carte.classList.add('gt-meme'); voile.style.display = carte ? '' : 'none'; el.classList.toggle('gt-doigt', S.phase === 'annonce' && !!role() && ['geste', 'pret'].indexOf(etape()) >= 0 && auxDoigts()); remplir(voile, carte); voile.scrollTop = haut;
      if (carte && S.phase === 'bilan' && jePret()) { var b = carte.querySelector('.principal:last-of-type'); if (b) b.replaceWith(h('p.gt-ok', {}, h('b', {}, '✓ Prêt !'), ' On attend les autres.')); }
    }
    // Les yeux ont toujours la route sous les yeux. Les autres n'ont le géant en 3D que s'il n'y a pas de télé : une manette contre une cuisse n'a rien à montrer.
    function monter() {
      var y = a('yeux') && (ENTREE.indexOf(S.phase) >= 0 || S.phase === 'arret' && social()), veut = y ? 'yeux' : social() ? '' : 'face', ro = role(), oeil = y ? G.ROLES[ro].oeil : undefined, id = veut + (oeil === undefined ? '' : oeil); if (sc && sc.id !== id) { sc.fin(); sc.el.remove(); sc = null; }
      if (veut && !sc) { sc = D.Scene({ moi: moi.id, vue: veut, oeil: oeil, photo: true, quand: filmer }); sc.id = id; zone.insertBefore(sc.el, zone.firstChild); } if (sc) { sc.options.doigt = y && pouces(0) && pouces(1); sc.options.gros = veut === 'face' ? ro : null; } if (y) { zone.appendChild(cils); zone.appendChild(guide); } else { cils.remove(); guide.remove(); } el.classList.toggle('gt-social', !sc); el.classList.toggle('gt-vision', y); el.classList.toggle('gt-film', !!sc && ['maison', 'pierre', 'bilan', 'fin'].indexOf(S.phase) >= 0);
    }
    function filmer(q) { if (sonore()) Z.film(q); if (q === 'boum' || q === 'fige') Effets.vibrer('choc'); }
    function etat() { document.body.setAttribute('data-etat', S.phase === 'jeu' ? role() ? 'joue' : 'regarde' : S.resultat && S.resultat.final ? S.resultat.gagne ? 'gagne' : 'perd' : 'attend'); }
    el.addEventListener('touchmove', function (e) { if (ENTREE.indexOf(S.phase) >= 0 && e.cancelable && !(e.target.closest && e.target.closest('.gt-voile, .voile'))) e.preventDefault(); }, { passive: false });
    var garde = veilleur(function () { return S; });
    return { el: el, scene: function () { return sc; }, valeur: function () { return [valeur, voixV, paupieres]; },
      trame: function (t) { garde.vu(); if (t.raz) { if (sc) sc.recevoir(t); T = null; return; } if (!S.monde || t.m !== S.manche) return; if (t.f) T = t; if (sc) sc.recevoir(t); (t.ev || []).forEach(function (v) { if ((v[0] === 'cri' && v[1] === 1 || v[0] === 'ecrase' || v[0] === 'choc') && v[2] !== undefined) finis[v[2]] = 1; if ((v[0] === 'passe' || v[0] === 'accroc') && S.monde) S.monde.passe[v[2]] = v[0]; quand(v); }); },
      fin: function () { if (sc) sc.fin(); garde.fin(); clearInterval(tic); clearTimeout(effacer); clearTimeout(envoi); Capteurs.secousse = null; if (Micro.flux || Micro.attend) Micro.fermer(); if (compteur) compteur(); outils.fermer(); if (plein) plein.remove(); document.body.removeAttribute('data-etat'); window.removeEventListener('devicemotion', mouvement); window.removeEventListener('keydown', clavier); window.removeEventListener('keyup', clavier); },
      maj: function (s, l) {
        var neuf = premiere || s.phase + s.cle !== S.phase + S.cle, avant = role(); premiere = false; S = s; if (l) live = l; if (s.monde) T = s.monde.trame; if (neuf) { ordre = null; dites = {}; paupieres = 1; parleA = performance.now(); if (s.phase === 'annonce') { essais = {}; finis = {}; sensA = 0; regle = 0.5; valeur = 0; leviers.jambe.raz(); leviers.bras.raz(); } if (s.phase !== 'jeu') { ecrire(dit, ''); dit.className = 'gt-dit'; eclair.className = 'gt-eclair'; } } void avant;
        el.style.setProperty('--t', perdu(s) ? '#3a3f58' : s.phase === 'attente' ? '#ffd23f' : moi.couleur || '#ffd23f'); el.classList.toggle('gt-nuit', perdu(s)); el.setAttribute('data-p', s.phase); monter(); if (sc) sc.charger(s); batir(); peindre(); peindreCarte(); trinquer(); etat(); brancher(); if (!s.micro && !ENTREE.concat(['bilan', 'arret']).some(function (p) { return p === s.phase; }) && Micro.flux) Micro.fermer();
        if (s.phase === 'decompte' && compteur === null && s.reste > 600) compteur = Effets.decompte(null, { de: 3, pas: Math.max(200, s.reste / 3.2), go: 'EN ROUTE !', dans: sc ? zone : pad }); if (s.phase !== 'decompte' && s.phase !== 'jeu') { if (compteur) compteur(); compteur = null; } if (s.phase === 'jeu' && neuf) compteur = null;
      } };
  }

  // ---------- télé ----------
  function tele(s0) {
    var S = s0, T = null, cle = null, crie = null, compteur = null, vu = '', bulleA = null;
    var verbe = h('div.gt-annonceur', { 'aria-live': 'polite' }), bulle = h('div.gt-bulle'), voile = h('div.gt-voile-tv'), course = Course(), haut = h('div.gt-haut', {}, course.el), force = h('div.gt-force.gt-tous', {}, h('b', {}, 'SECOUEZ TOUS !'), h('span', {}, h('i'))), jauge = force.querySelector('i'), zone = h('div.gt-scene-tv'), sc = D.Scene({ tele: true, photo: true, quand: function (q) { Z.film(q); } }); zone.appendChild(sc.el);
    var el = h('div.tv.gt-tv', {}, zone, h('header', {}, h('b.logo', {}, 'LAIP'), sablier()), haut, bulle, force, verbe, voile);
    function hurler(t, ton, ms) { clearTimeout(crie); poser(t, ton); crie = setTimeout(function () { poser(''); }, ms || 1800); }
    function poser(t, ton) { var k = t + '|' + (ton || ''); if (k === vu) return; vu = k; remplir(verbe, t ? h('b' + (ton ? '.gt-' + ton : ''), {}, t) : null); }
    // L'ordinateur a les yeux : ses ordres s'écrivent en grand, avec le nom de celui qu'il appelle.
    function ordonner(v) { var j = tient(S, v[1])[0], M = G.MEMBRES[v[1]], qui = !j || machine(j) ? M.nom : j.nom, deux = S.monde && j && G.ROLES[S.monde.roles[j.id]].membres.length > 1 && /jambe/.test(v[1]); remplir(bulle, h('b', { style: '--c:' + (j ? j.couleur : '#fff4dc') }, qui + (deux ? (v[1] === 'jambeG' ? ', la gauche' : ', la droite') : '') + ' : ' + { leve: v[3] > 0.75 ? 'lève haut !' : 'lève !', pose: 'pose !', haut: 'bras en l’air !', bas: 'bras en bas !', crie: 'crie !' }[v[2]])); clearTimeout(bulleA); bulleA = setTimeout(function () { remplir(bulle); }, 1700); }
    function quand(v) {
      if (Son.actif && v[0] !== 'ordre') Z.evenement(v, typeDe(S, v)); if (v[0] === 'ordre') ordonner(v); if (v[0] === 'coq') course.coq(v[1]); if (v[0] === 'vent') hurler(v[1] > 0 ? '◀ Le vent pousse, penchez ! ' : 'Le vent pousse, penchez ! ▶', 'calme', 2200); if (v[0] === 'gonfle') hurler('Il va avoir le hoquet…', 'calme', 1200); if (v[0] === 'arrive') hurler('Étape passée !', 'or', 2800); if (v[0] === 'porte') hurler('Trop tard, on le traîne…', 'calme', 2800);
    }
    function peindre() { var v = ['decompte', 'jeu', 'arret'].indexOf(S.phase) >= 0; haut.style.display = v ? '' : 'none'; if (v) course.maj(S, T); var t = !!(T && T.e) && S.phase === 'jeu'; force.style.display = t ? '' : 'none'; if (t) jauge.style.width = Math.round(T.e[2] * 100) + '%'; }
    var tic = setInterval(function () { if (!S.pause && !document.hidden) peindre(); }, 50);
    function tenir(e) { requestAnimationFrame(function () { ['gt-serre', 'gt-court'].forEach(function (c) { var bas = e.lastElementChild; if (bas && (bas.getBoundingClientRect().bottom > e.getBoundingClientRect().bottom - 8 || e.firstElementChild.getBoundingClientRect().top < e.getBoundingClientRect().top + 8)) e.classList.add(c); }); }); return e; }
    function qui(roles, pret) { var l = S.joueurs.filter(function (j) { return roles[j.id]; }), O = Object.keys(G.ROLES); l.sort(function (x, y) { return O.indexOf(roles[x.id]) - O.indexOf(roles[y.id]); }); return h('ul.gt-qui' + (l.length > 5 ? '.gt-large' : ''), {}, l.map(function (j) { var r = roles[j.id]; return h('li' + (pret && (j.pret || j.bot) ? '.gt-la' : ''), { style: '--c:' + j.couleur }, h('span', {}, G.MEMBRES[G.ROLES[r].membres[0]].icone), h('div', {}, h('b', {}, j.nom), h('small', {}, l.length > 5 ? G.ROLES[r].nom.replace(/^(Les? |La |L’)/, '') : G.ROLES[r].nom.toLowerCase()))); })); }
    function carte() {
      var r = S.resultat, m = S.monde;
      if (S.phase === 'annonce') return tenir(h('div.gt-fiche', {}, h('p.gt-ou', {}, ou(S)), h('h1', {}, G.LIEUX[m.lieu].nom), h('p.gt-regle', {}, S.manche ? G.LIEUX[m.lieu].mot + ' Tout le monde a changé de membre.' : S.joueurs.length > 1 ? 'Vous êtes tous le même géant ivre. Seuls les yeux voient la route, sur leur téléphone. Ramenez-le avant l’aube.' : 'Ramène ce géant ivre chez lui avant l’aube. La route est sur ton téléphone.'), qui(m.roles, true), h('p.gt-faites', {}, 'Faites votre geste : vous êtes prêts.')));
      if (S.phase === 'bilan' && r && r.final) return h('div.gt-une', {}, journal(r, sc.cliche(), S), verres(S));
      if (S.phase === 'bilan') return tenir(h('div.gt-fiche', {}, h('p.gt-ou', {}, ou(S)), h('h1', {}, r.titre), h('p.gt-regle', {}, r.sousTitre), verres(S), S.suivants ? [h('p.gt-faites', {}, 'Tout le monde change de membre :'), qui(S.suivants)] : null));
      if (S.phase === 'fin') return tenir(h('div.gt-fiche', {}, h('h1', {}, S.gagne ? S.joueurs.length > 1 ? 'Toute la table a gagné !' : 'Tu l’as ramené !' : 'Changé en pierre'), h('ul.gt-lecons' + (S.classement.length > 6 ? '.gt-large' : ''), {}, S.classement.map(function (c) { return h('li', {}, h('span.pion', { style: '--c:' + c.couleur }, c.emoji), h('div', {}, h('b', {}, c.nom), h('small', {}, c.lecon))); })))); return null;
    }
    var garde = veilleur(function () { return S; });
    return { el: el, scene: sc, trame: function (t) { garde.vu(); if (t.raz) { sc.recevoir(t); T = null; return; } if (S.monde && t.m === S.manche) { if (t.f) T = t; sc.recevoir(t); (t.ev || []).forEach(quand); } },
      fin: function () { sc.fin(); garde.fin(); clearTimeout(crie); clearTimeout(bulleA); clearInterval(tic); if (compteur) compteur(); },
      maj: function (s) {
        var avant = cle; S = s; sc.charger(s); if (s.monde) T = s.monde.trame; var q = [s.phase, s.cle, JSON.stringify([s.classement, s.verres, s.suivants]), s.phase === 'annonce' ? s.joueurs.map(function (j) { return (j.pret ? 1 : 0) + (j.connecte ? 'c' : ''); }).join('') : ''].join('|');
        if (q !== cle) { cle = q; var meme = avant && avant.indexOf(s.phase + '|' + s.cle + '|') === 0, c = carte(); if (c && meme) c.classList.add('gt-meme'); remplir(voile, c); if (!meme && s.phase !== 'arret') { clearTimeout(crie); poser(''); remplir(bulle); } }
        if (s.phase === 'decompte' && compteur === null && s.reste > 600) compteur = Effets.decompte(null, { de: 3, pas: Math.max(200, s.reste / 3.2), go: 'EN ROUTE !', dans: zone }); if (s.phase !== 'decompte' && s.phase !== 'jeu') { if (compteur) compteur(); compteur = null; } if (s.phase === 'jeu') compteur = null; el.classList.toggle('gt-nuit', perdu(s)); el.classList.toggle('gt-final', !!(s.resultat && s.resultat.final)); el.setAttribute('data-p', s.phase); peindre();
      } };
  }

  // ---------- salle d'attente ----------
  function attente(s, moi, rang, regler) {
    var hote = s.hote === moi.id, j = joueurDe(s, moi.id);
    return h('div', {}, h('p', {}, 'Vous êtes tous le même géant ivre. Chacun tient un membre, un seul voit la route, et le soleil se lève bientôt. Vous rentrez ensemble, ou pas du tout.'), j && j.rentres ? h('p.note', {}, 'Tu l’as déjà ramené chez lui ' + j.rentres + ' fois.') : null,
      hote ? [h('label', {}, 'Son état ce soir'), rang([{ v: 'doux', t: 'Un peu gai' }, { v: 'normal', t: 'Bien parti' }, { v: 'feroce', t: 'Ivre mort' }], s.geant.niveau, regler('niveau'))] : null);
  }
  return { icone: '🦶', depart: 'Rentrer à la maison', duree: 'Longueur du chemin', trinque: 'À chaque étape, le membre qui a fait le plus de bêtises trinque, deux au moins, s’il est seul dans ce cas.', signature: function (s) { return [s.geant, s.joueurs.map(function (j) { return j.rentres; })]; }, etiquette: function (j, s) { return (j.bot ? 'coéquipier IA' : j.rentres ? j.rentres + (j.rentres > 1 ? ' retours à la maison' : ' retour à la maison') : 'première nuit') + (j.id === s.hote ? ', hôte' : ''); }, attente: attente, telephone: telephone, tele: tele };
})();
