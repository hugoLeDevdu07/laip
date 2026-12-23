// Grillé !, côté écrans : on répond sur son téléphone, on découvre sur la télé (ou sur le téléphone s'il n'y a pas de télé).
var Modules = window.Modules || {};
Modules.toz = (function () {
  var D = TozDessin, PAQUET = { sexe: '🌶️ Hard sexe', alcool: '🍻 Hard alcool' }, LETTRES = ['a', 'b'];
  var MINIS = [['jamais', '🙊 Je n’ai jamais'], ['prefere', '⚖️ Tu préfères'], ['pourrait', '👉 Qui pourrait'], ['toimoi', '👯 Toi ou moi'], ['thermo', '🌡️ Le thermomètre'], ['pipeau', '🪈 Vrai ou pipeau'], ['av', '🎬 Action ou vérité']];
  function qui(s, id) { return s.joueurs.filter(function (j) { return j.id === id; })[0] || { nom: '?', emoji: '·', couleur: '#888' }; }
  function noms(s, l) { return l.map(function (id) { return qui(s, id).nom; }).join(', ').replace(/, ([^,]*)$/, ' et $1'); }
  function signe(n) { return n > 0 ? '+' + n : n < 0 ? '−' + -n : '0'; }
  function pts(n) { return n + ' point' + (Math.abs(n) > 1 ? 's' : ''); }
  function visage(s, id, plus) { var j = qui(s, id); return h('span.tz-qui' + (plus || ''), {}, D.guimauve(j), h('b', {}, j.nom)); }
  function groupe(s, l) { return h('div.tz-groupe', {}, l.length ? l.map(function (id) { return visage(s, id); }) : h('i', {}, 'personne')); }
  function etiquette(m) { return PAQUET[m.paquet] ? h('span.tz-paquet.' + m.paquet, {}, PAQUET[m.paquet]) : null; }

  // La question, telle qu'on la lit. Le même bloc sert au téléphone et à la télé.
  function enonce(s) {
    var m = s.m, q = m.q, sur = m.cible ? qui(s, m.cible).nom : '', tete = null;
    if (m.mini === 'thermo') tete = sur + ', de 0 à 10'; else if (m.mini === 'toimoi') tete = noms(s, m.duo); else if (m.mini === 'av') tete = m.choix ? sur + ', ' + (m.choix === 'action' ? 'action' : 'vérité') : null; else if (m.mini === 'pipeau') tete = sur + ' raconte';
    return h('div.tz-enonce', {}, etiquette(m), tete ? h('p.tz-tete', {}, tete) : null, h('h1', {}, q ? q.texte : sur + ', action ou vérité ?'),
      q && q.a ? h('div.tz-ab', {}, h('div.a', {}, h('b.lettre', {}, 'A'), q.a), h('span', {}, 'ou'), h('div.b', {}, h('b.lettre', {}, 'B'), q.b)) : null);
  }
  // Ce qu'on découvre à la fin d'une manche.
  function decouverte(s) {
    var m = s.m, r = m.res;
    if (m.mini === 'jamais') return r.fait ? h('div.tz-deux', {}, h('div.oui', {}, h('h2', {}, 'Déjà fait'), groupe(s, r.fait)), h('div', {}, h('h2', {}, 'Jamais'), groupe(s, r.jamais))) : h('p.tz-geant', {}, r.combien, h('small', {}, ' sur ' + r.sur));
    if (m.mini === 'prefere') { var t = Math.max(1, r.na + r.nb); return h('div.tz-duel', {}, LETTRES.map(function (k) { var n = r['n' + k]; return h('div.' + k, { style: 'flex:' + (0.55 + n / t) }, h('b', {}, m.q[k]), h('strong', {}, Math.round(n / t * 100) + ' %'), r[k] ? groupe(s, r[k]) : null); })); }
    if (m.mini === 'pourrait') { var max = r.voix.length ? r.voix[0].n : 1; return h('ol.tz-voix', {}, r.voix.slice(0, s.verres.length ? 4 : 5).map(function (v) { return h('li' + (v.n === max ? '.elu' : ''), {}, visage(s, v.id), h('i', { style: 'width:' + v.n / max * 100 + '%' }), h('strong', {}, v.n)); })); }
    if (m.mini === 'toimoi') return h('div.tz-deux', {}, r.dit.map(function (d) { return h('div' + (r.accord ? '.oui' : '.non'), {}, h('p', {}, qui(s, d.id).nom + ' dit'), visage(s, d.qui, '.grand')); }));
    if (m.mini === 'thermo') { var pile = {}, haut = 1; r.paris.forEach(function (p) { pile[p.note] = (pile[p.note] || 0) + 1; haut = Math.max(haut, pile[p.note]); }); pile = {}; return h('div.tz-regle', {}, h('div.tz-paris', { style: 'height:' + (1.6 + Math.ceil(haut / 2) * 1.6) + 'em' }, r.paris.map(function (p) { var k = pile[p.note] = (pile[p.note] || 0) + 1; return h('span', { style: 'left:' + p.note * 10 + '%;margin-left:' + (k % 2 ? 0 : 1.25) + 'em;bottom:' + (0.7 + Math.floor((k - 1) / 2) * 1.3) + 'em' }, qui(s, p.id).emoji); })), h('div.tz-barre', {}, h('i', { style: 'left:' + r.note * 10 + '%' }, r.note)), h('div.tz-bornes', {}, h('span', {}, '0 : ' + m.q.bas), h('span', {}, '10 : ' + m.q.haut))); }
    if (m.mini === 'pipeau') return h('div', {}, h('p', {}, r.dupes.length ? noms(s, r.dupes) + (r.dupes.length > 1 ? ' se sont trompés' : ' s’est fait avoir') : r.votants ? 'Personne ne s’est trompé' : 'Personne n’a voté'), groupe(s, r.dupes.length ? r.dupes : [m.cible]));
    return h('div', {}, r.choix === 'action' ? h('p', {}, r.oui + ' pour, ' + (r.votants - r.oui) + ' contre') : null, h('p', {}, r.bons.length ? noms(s, r.bons) + (r.bons.length > 1 ? ' avaient' : ' avait') + ' deviné son choix' : 'Personne n’avait deviné son choix'));
  }
  function verres(s) { return s.verres.length ? h('div.verres', {}, s.verres.slice(0, 6).map(function (v) { return h('div.verre' + (v.boit ? '' : '.gage'), {}, h('span.icone', {}, v.boit ? '🍺' : '🎭'), h('div', {}, h('b', {}, v.boit ? qui(s, v.id).nom + ' boit ' + v.texte : qui(s, v.id).nom), h('span', {}, v.boit ? v.motif : v.texte))); })) : null; }
  function podium(s) {
    return h('div.podium' + (s.classement.length > 6 ? '.tz-foule' : ''), {}, h('h1', {}, s.parole), h('ol', {}, s.classement.map(function (c) { var j = qui(s, c.id); return h('li.place' + c.place, {}, h('b.rang-n', {}, c.place), D.guimauve(j.cuisson === undefined ? c : j), h('div', {}, h('b', {}, c.nom), h('small', {}, c.lecon)), h('b', {}, pts(c.pos))); })),
      s.prix && s.prix.length ? h('ul.tz-prix', {}, s.prix.map(function (p) { return h('li', {}, h('span', {}, p.icone), h('span', {}, h('b', {}, p.nom + ' : ' + noms(s, p.ids)), h('small', {}, p.texte))); })) : null);
  }

  // ---------- téléphone ----------
  function telephone(s0, live, outils) {
    var moi = outils.moi, S = s0, cle = null, choix = {}, plein = null, vues = {}, infoVue = s0.info ? s0.info.n : 0;
    var manche = h('b'), score = h('span.tz-score'), temps = sablier(), corps = h('div.tz-corps'), suivi = h('div.tz-suivi');
    var el = h('main.tz-tel', {}, h('header.barre', {}, manche, score, Pause.bouton(), h('button.croix', { type: 'button', 'aria-label': 'Menu de la partie', onclick: menu }, '≡')), temps, corps, suivi);
    function envoyer(v) { v.cle = S.cle; return agir({ type: 'jeu', v: v }); }
    function voir() { remplir(corps, contenu()); }
    function mettre(k, v) { return function () { choix[k] = v; Effets.vibrer('touche'); var y = window.pageYOffset; voir(); window.scrollTo(0, y); }; }
    function bouton(k, v, texte, classe) { return h('button.tz-choix' + (classe || ''), { type: 'button', 'aria-pressed': String(choix[k] === v), onclick: mettre(k, v) }, texte); }
    function lettre(k) { return [h('b.lettre', {}, k.toUpperCase()), h('span', {}, S.m.q[k])]; } // en mode social, le texte est sur la télé : il reste la lettre
    function joueurs(l) { return h('div.tz-joueurs', {}, l.map(function (id) { return bouton('qui', id, visage(S, id), '.tz-tete-a-tete'); })); }

    // En bas de chaque réponse : la mise, le bouton d'envoi, et la porte de sortie.
    function pied(pret, sansMise, passer) {
      var n = S.moi.braises;
      return h('div.tz-pied', {}, sansMise ? null : h('button.tz-braise', { type: 'button', disabled: !n, 'aria-pressed': String(!!choix.braise), onclick: mettre('braise', !choix.braise) }, h('b', {}, '🔥 Miser une braise'), h('small', {}, !n ? 'Tu n’en as plus' : 'Tout juste : 8 points au lieu de 4. Raté : −4. Il t’en reste ' + n + '.')),
        h('button.principal', { type: 'button', disabled: !pret, onclick: function (e) { e.currentTarget.disabled = true; envoyer({ r: choix }); } }, 'Valider'), passer ? h('button.lien', { type: 'button', onclick: function () { envoyer({ passe: true }); } }, passer) : null);
    }
    var RETIRER = 'Passer, et changer la question pour tous', NEUTRE = 'Passer (2 points, la moyenne)';
    function repondre() {
      var m = S.m, role = S.moi.role, autres = m.participants.length - 1, i, l = [];
      if (S.phase === 'verdict') return [enonce(S), h('h2', {}, 'Alors, cette action ?'), h('div.tz-paire', {}, bouton('valide', true, '👍 Validée'), bouton('valide', false, '👎 Bof')), pied(typeof choix.valide === 'boolean', true)];
      if (m.mini === 'jamais') { for (i = 0; i <= autres; i++) l.push(bouton('n', i, i, '.rond')); return [enonce(S), h('div.tz-paire', {}, bouton('moi', true, 'Déjà fait', '.chaud'), bouton('moi', false, 'Jamais')), h('button.lien', { type: 'button', 'aria-pressed': String(choix.moi === 'passe'), onclick: mettre('moi', 'passe') }, choix.moi === 'passe' ? '✓ Tu gardes ça pour toi' : 'Je garde ça pour moi'), h('h2', {}, autres > 1 ? 'Combien des ' + autres + ' autres l’ont déjà fait ?' : 'Et l’autre ? 0 pour jamais, 1 pour déjà fait'), h('div.tz-nombres', {}, l), pied(choix.moi !== undefined && choix.n !== undefined)]; }
      if (m.mini === 'prefere') return [h('div.tz-enonce', {}, etiquette(m), h('p.tz-tete', {}, 'Toi, tu préfères ?')), h('div.tz-pile', {}, LETTRES.map(function (k) { return bouton('moi', k, lettre(k), '.' + k); })), h('button.lien', { type: 'button', onclick: mettre('moi', 'passe') }, choix.moi === 'passe' ? '✓ Tu gardes ça pour toi' : 'Je garde ça pour moi'), h('h2', {}, autres > 1 ? 'Et la majorité des autres ?' : 'Et l’autre ?'), h('div.tz-pile.tz-petit', {}, LETTRES.map(function (k) { return bouton('table', k, lettre(k), '.' + k); })), pied(choix.moi && choix.table)];
      if (m.mini === 'pourrait') return [enonce(S), joueurs(m.participants), pied(choix.qui !== undefined, false, NEUTRE)];
      if (m.mini === 'toimoi') return role === 'duo' ? [enonce(S), h('p.centre', {}, 'Réponds sans te concerter. D’accord : 4 points chacun.'), joueurs(m.duo), pied(choix.qui !== undefined, false, RETIRER)] : [enonce(S), h('h2', {}, 'Vont-ils donner la même réponse ?'), h('div.tz-paire', {}, bouton('accord', true, '🤝 D’accord'), bouton('accord', false, '💥 Pas d’accord')), pied(typeof choix.accord === 'boolean', false, NEUTRE)];
      if (m.mini === 'thermo') { if (choix.note === undefined) choix.note = 5; var n = h('b.tz-note', {}, choix.note), c = h('input', { type: 'range', min: 0, max: 10, step: 1, value: choix.note, 'aria-label': 'Note de 0 à 10', oninput: function (e) { choix.note = +e.target.value; n.textContent = choix.note; } }); return [enonce(S), h('p.centre', {}, role === 'gril' ? 'Sois franc : tu gagnes la moyenne de ceux qui devinent.' : 'À ton avis, quelle note se donne ' + qui(S, m.cible).nom + ' ?'), n, c, h('div.tz-bornes', {}, h('span', {}, '0 : ' + m.q.bas), h('span', {}, '10 : ' + m.q.haut)), pied(true, role === 'gril', role === 'gril' ? RETIRER : NEUTRE)]; }
      if (m.mini === 'pipeau') return [enonce(S), h('h2', {}, 'Alors, tu y crois ?'), h('div.tz-paire', {}, bouton('vrai', true, '😇 Vrai'), bouton('vrai', false, '🪈 Pipeau', '.chaud')), pied(typeof choix.vrai === 'boolean', false, NEUTRE)];
      return [h('div.tz-enonce', {}, h('h1', {}, role === 'gril' ? 'Action ou vérité ?' : 'Que va choisir ' + qui(S, m.cible).nom + ' ?')), h('div.tz-paire', {}, bouton('choix', 'action', '🎬 Action', '.chaud'), bouton('choix', 'verite', '💬 Vérité')), role === 'gril' ? h('p.centre', {}, 'Vérité : 2 points, sûrs. Action : 3 points si la table valide, 0 sinon.') : null, pied(!!choix.choix, role === 'gril', role === 'gril' ? 'Passer mon tour, sans rien perdre' : NEUTRE)];
    }
    function contenu() {
      var m = S.m, me = qui(S, moi.id), hote = S.hote === moi.id;
      if (S.phase === 'fin') return [podium(S), hote ? h('button.principal', { type: 'button', onclick: function () { agir({ type: 'rejouer' }); } }, 'Rejouer') : h('p.attente', {}, 'L’hôte peut relancer une partie.'), h('button.lien', { type: 'button', onclick: function () { agir({ type: 'quitter' }); } }, 'Retour au hall')];
      if (S.pause) return [h('h1.centre', {}, 'Pause')];
      if (S.phase === 'annonce') return [D.feu(), h('h1.centre', {}, 'Le feu est prêt'), h('ul.tz-regles', {}, h('li', {}, 'Réponds pour toi, puis devine les autres. Seul deviner rapporte des points.'), h('li', {}, 'Plus tu en avoues, plus ta guimauve grille. Ça ne coûte rien, sauf ta réputation.'), h('li', {}, 'Tu as ' + S.moi.braises + ' braises à miser quand tu es sûr de toi.'), h('li', {}, 'Une question te gêne ? Passe, sans perdre de points.')), accord(S), suite('Prêt')];
      if (!m) return null;
      if (S.phase === 'titre') return [h('div.tz-titre', {}, h('span', {}, m.icone), h('h1', {}, m.nom), h('p', {}, m.regle)), suite('Compris')];
      if (S.moi.role === 'regarde' && S.phase !== 'revele') return [enonce(S), h('p.centre', {}, 'Tu joues dès la prochaine question.')];
      if (S.phase === 'revele') {
        var r = m.res, l = r.lignes.filter(function (x) { return x.id === moi.id; })[0];
        return [h('div.tz-enonce.mini', {}, etiquette(m), h('p', {}, m.mini === 'prefere' || !m.q ? m.nom : m.q.texte)), h('h1.centre', {}, r.titre), l ? h('p.tz-gain' + (l.pts > 0 ? '.plus' : l.pts < 0 ? '.moins' : ''), {}, signe(l.pts), h('small', {}, (Math.abs(l.pts) > 1 ? ' points' : ' point') + (l.braise ? ', avec ta braise' : ''))) : null, S.moi.mot ? h('p.tz-mot', {}, S.moi.mot) : null, decouverte(S), suite(S.manche >= S.total ? 'Voir le résultat' : 'Question suivante')];
      }
      if (S.phase === 'parle') {
        if (S.moi.role !== 'gril') return [enonce(S), h('p.centre', {}, m.mini === 'pipeau' ? 'Écoute bien ' + qui(S, m.cible).nom + '. Tu diras ensuite si c’est vrai.' : m.choix === 'action' ? 'Regarde bien, tu vas juger.' : 'Écoute bien.')];
        return [S.moi.consigne ? h('div.tz-consigne.' + S.moi.consigne, {}, h('b', {}, S.moi.consigne === 'vrai' ? '😇 Dis la vérité' : '🪈 Invente tout'), h('span', {}, 'Cache ton écran. Tu gagnes des points pour chaque joueur qui se trompe.')) : null, enonce(S), h('button.principal', { type: 'button', onclick: function (e) { e.currentTarget.disabled = true; envoyer({ fini: true }); } }, m.choix === 'action' ? 'C’est fait' : 'J’ai raconté'), h('button.lien', { type: 'button', onclick: function () { envoyer({ passe: true }); } }, 'Passer, sans rien perdre')];
      }
      if (S.moi.rep) return [enonce(S), h('div.tz-attend', {}, D.guimauve(me), h('p', {}, S.moi.rep.passe ? 'Tu passes. On attend les autres.' : 'C’est noté. On attend les autres.'))];
      if (!S.moi.attendu) return [enonce(S), h('p.centre', {}, S.phase === 'verdict' ? 'La table délibère…' : 'La table décide si elle te croit…')];
      return repondre();
    }
    function suite(texte) { var j = qui(S, moi.id); return j.pret ? h('p.attente', {}, 'On attend les autres.') : h('button.principal', { type: 'button', onclick: function (e) { e.currentTarget.disabled = true; if (S.hote === moi.id && !live.teles && !Son.actif) Son.ouvrir(true); agir({ type: 'pret' }); } }, texte); }
    function menu() {
      var hote = S.hote === moi.id, enJeu = ['attente', 'fin'].indexOf(S.phase) < 0;
      outils.feuille('La partie', h('div', {}, accord(S), h('div.rang', {}, hote && enJeu ? [h('button.secondaire', { type: 'button', onclick: function () { outils.fermer(); envoyer({ suivante: true }); } }, '⏭ Changer de question')] : null),
        hote ? outils.ambiance(S.options, function (k) { return function (v) { var a = { type: 'regler' }; a[k] = v; agir(a); }; }) : null,
        h('div.rang', {}, hote && enJeu ? h('button.secondaire', { type: 'button', onclick: function () { outils.fermer(); agir({ type: 'terminer' }); } }, 'Finir maintenant') : null, h('button.lien', { type: 'button', onclick: function () { outils.fermer(); agir({ type: 'quitter' }); } }, 'Quitter la partie'))));
    }
    // La pénalité prend tout l'écran, une fois la manche révélée. Une gorgée peut toujours devenir un gage.
    function trinquer() {
      var v = S.phase === 'revele' && !S.pause && S.verres.filter(function (x) { return x.id === moi.id && !vues[x.n]; })[0]; if (plein && v && plein.n === v.n) return; if (plein) { plein.remove(); plein = null; } if (!v) return;
      function fini() { vues[v.n] = 1; if (plein) plein.remove(); plein = null; }
      plein = h('div.plein' + (v.boit ? '' : '.gage'), { role: 'alertdialog', 'aria-label': 'Pénalité' }, h('div.icone-plein', {}, v.boit ? '🍺' : '🎭'), h('h1', {}, v.boit ? 'Bois ' + v.texte : 'Ton gage'), v.boit ? null : h('p.gros-gage', {}, v.texte), h('p', {}, v.motif.charAt(0).toUpperCase() + v.motif.slice(1)),
        v.boit ? h('p', {}, v.compte + ' sur ' + S.plafond + ' au plus par partie') : null, h('button.principal', { type: 'button', onclick: fini }, 'C’est fait'), v.boit ? h('button.lien', { type: 'button', onclick: function () { agir({ type: 'echanger', n: v.n }); fini(); } }, 'Plutôt un gage') : null);
      plein.n = v.n; document.body.appendChild(plein); Effets.vibrer([200, 80, 200]);
    }
    function situer() { var l = S.phase === 'revele' && S.m.res.lignes.filter(function (x) { return x.id === moi.id; })[0]; document.body.setAttribute('data-etat', S.pause || S.phase === 'annonce' || S.phase === 'titre' ? 'attend' : l ? l.pts > 0 ? 'gagne' : l.pts < 0 ? 'perd' : 'regarde' : S.phase === 'parle' ? S.moi.role === 'gril' ? 'joue' : 'regarde' : S.moi.attendu && !S.moi.rep ? 'joue' : 'attend'); }
    return { el: el, fin: function () { outils.fermer(); if (plein) plein.remove(); document.body.removeAttribute('data-etat'); },
      maj: function (s, l) {
        S = s; if (l) live = l; if (!s.moi) return; var me = qui(s, moi.id);
        if (s.info && s.info.n > infoVue) { infoVue = s.info.n; dire(s.info.texte); }
        manche.textContent = s.phase === 'annonce' || s.phase === 'fin' ? 'Grillé !' : s.manche + ' sur ' + s.total; score.textContent = pts(me.pos); temps.style.visibility = s.reste === null || s.phase === 'fin' ? 'hidden' : '';
        var k = [s.phase, s.cle, s.pause, s.moi.role, s.moi.attendu, !!s.moi.rep, me.pret, s.phase === 'annonce' ? JSON.stringify([s.toz, s.moi.accord]) : '', s.phase === 'fin' ? s.hote : ''].join('|');
        if (k !== cle) { if (!cle || cle.split('|')[1] !== String(s.cle)) { choix = {}; window.scrollTo(0, 0); } cle = k; voir(); }
        remplir(suivi, ['reponse', 'verdict'].indexOf(s.phase) >= 0 && !s.pause ? s.joueurs.filter(function (j) { return j.attendu; }).map(function (j) { return h('span' + (j.repondu ? '.ok' : j.connecte ? '' : '.absent'), { title: j.nom }, j.emoji); }) : null);
        trinquer(); situer();
      } };
  }

  // Le oui de chacun, pour le paquet sexe. On montre un compte, jamais un nom.
  function accord(s) {
    if (!s.toz.sexe || !s.moi) return null; var oui = s.moi.accord;
    return h('div.tz-accord', {}, h('b', {}, '🌶️ Hard sexe'), h('p', {}, 'Des questions crues sur ta vie sexuelle, à l’écrit, devant tout le monde. Tu peux passer chacune d’elles et changer d’avis à tout moment.'),
      !s.moi.majeur ? h('p', {}, 'Réservé aux majeurs. Ces questions ne sortiront pas ce soir.') : h('div.segments', {}, h('button', { type: 'button', 'aria-pressed': String(oui), onclick: function () { agir({ type: 'jeu', v: { accord: true } }); outilsFermer(); } }, 'J’ai 18 ans et ça me va'), h('button', { type: 'button', 'aria-pressed': String(!oui), onclick: function () { agir({ type: 'jeu', v: { accord: false } }); outilsFermer(); } }, 'Sans moi')),
      h('small', {}, s.toz.ouvert ? 'Tout le monde a dit oui.' : s.toz.accords + ' oui sur ' + s.toz.humains + '. Il en faut autant que de joueurs, sinon le jeu reste sur les autres questions.'));
  }
  function outilsFermer() { var v = document.querySelector('.voile .croix'); if (v) v.click(); }

  // ---------- télé ----------
  function tele(s0) {
    var S = s0, cle = null, infoVue = s0.info ? s0.info.n : 0, dit = h('p.dit'), temps = sablier(), zone = h('div.tz-scene'), bande = h('div.tz-bande'), feu = D.feu('tz-foyer'), places = {}, ordre = null;
    var el = h('div.tv.tz-tv', {}, h('header', {}, h('b.logo', {}, 'LAIP'), dit, temps), zone, feu, bande);
    function scene() {
      var m = S.m;
      if (S.phase === 'fin') return podium(S);
      if (S.phase === 'annonce') return h('div', {}, h('h1', {}, 'Devinez vos amis, ou grillez avec eux'), h('p', {}, S.total + ' questions. Seul deviner rapporte des points. Passer ne coûte rien.'));
      if (!m) return null; if (S.phase === 'titre') return h('div.tz-titre', {}, h('span', {}, m.icone), h('h1', {}, m.nom), h('p', {}, m.regle));
      if (S.phase === 'revele') return h('div.tz-revele', {}, h('p.tz-rappel', {}, m.q && m.mini !== 'prefere' ? m.q.texte : m.nom), h('h1', {}, m.res.titre), decouverte(S), verres(S));
      var aide = S.phase === 'verdict' ? 'La table juge l’action' : S.phase === 'parle' ? (m.mini === 'pipeau' ? 'Vrai, ou pure invention ?' : null) : m.mini === 'pipeau' ? 'Vrai ou pipeau ? Votez.' : null;
      return h('div', {}, enonce(S), m.mini === 'thermo' ? h('div.tz-regle', {}, h('div.tz-barre'), h('div.tz-bornes', {}, h('span', {}, '0 : ' + m.q.bas), h('span', {}, '10 : ' + m.q.haut))) : null, m.duo ? h('div.tz-deux', {}, m.duo.map(function (id) { return h('div', {}, visage(S, id, '.grand')); })) : aide ? h('p.tz-aide', {}, aide) : null);
    }
    function rangee() { // une guimauve par joueur, au-dessus des braises
      var ids = S.joueurs.map(function (j) { return j.id; }).join(); if (ids !== ordre) { ordre = ids; places = {}; remplir(bande, S.joueurs.map(function (j) { var p = places[j.id] = { gui: h('div'), gain: h('em'), score: h('b.tz-pts'), el: null }; return (p.el = h('div.tz-place', {}, p.gain, p.gui, h('small', {}, j.nom), p.score)); })); }
      S.joueurs.forEach(function (j) {
        var p = places[j.id], m = S.m, l = S.phase === 'revele' && m.res.lignes.filter(function (x) { return x.id === j.id; })[0], g = j.cuisson + j.emoji; if (p.g !== g) { p.g = g; remplir(p.gui, D.guimauve(j)); }
        p.score.textContent = j.pos; p.gain.textContent = l ? (l.braise ? '🔥' : '') + signe(l.pts) : j.attendu && j.repondu ? '✓' : ''; p.gain.className = l ? (l.pts > 0 ? 'plus' : l.pts < 0 ? 'moins' : 'nul') : 'ok';
        p.el.className = 'tz-place' + (j.connecte ? '' : ' absent') + (m && S.phase !== 'revele' && (m.cible === j.id || m.duo && m.duo.indexOf(j.id) >= 0) ? ' gril' : '');
      });
    }
    return { el: el, fin: function () {}, maj: function (s) {
      S = s; rangee(); temps.style.visibility = s.reste === null || s.phase === 'fin' ? 'hidden' : ''; if (s.info && s.info.n > infoVue) { infoVue = s.info.n; dire(s.info.texte, 4000); }
      dit.textContent = s.pause ? 'Pause' : s.phase === 'fin' || s.phase === 'annonce' ? '' : 'Question ' + s.manche + ' sur ' + s.total + (s.m && s.phase !== 'titre' ? ' · ' + s.m.nom : ''); el.classList.toggle('tz-fini', s.phase === 'fin');
      var k = [s.phase, s.cle, s.phase === 'revele' ? JSON.stringify(s.verres) : ''].join('|'); if (k !== cle) { cle = k; remplir(zone, scene()); }
    } };
  }

  // ---------- salle d'attente ----------
  function attente(s, moi, rang, regler) {
    var hote = s.hote === moi.id, T = s.toz; if (!T) return null;
    function bascule(actif, texte, faire) { return h('button', { type: 'button', 'aria-pressed': String(!!actif), onclick: faire }, texte); }
    return h('div', {}, h('p', {}, 'On répond en secret, on découvre ensemble. Les points vont à ceux qui devinent les autres.'),
      hote ? [h('label', {}, 'Les mini-jeux'), h('div.segments.tz-minis', {}, MINIS.map(function (x) { return bascule(T.minis.indexOf(x[0]) >= 0, x[1], function () { agir({ type: 'regler', mini: x[0] }); }); })), T.jouables.length < T.minis.length ? h('p.note', {}, 'Certains attendent plus de monde : trois joueurs pour Qui pourrait, Toi ou moi et le Thermomètre, deux humains pour Vrai ou pipeau et Action ou vérité.') : null,
        h('label', {}, 'Mode hard, entre adultes'), h('div.segments', {}, bascule(T.sexe, PAQUET.sexe, function () { regler('hardSexe')(!T.sexe); }), bascule(T.alcool, PAQUET.alcool, function () { regler('hardAlcool')(!T.alcool); })), h('p.note', {}, 'Hard alcool ajoute des histoires de soirées arrosées. Pour jouer avec des gorgées, choisis-le dans les pénalités.'),
        h('label', {}, 'Les aveux'), rang([{ v: false, t: 'À visage découvert' }, { v: true, t: 'Anonymes' }], T.anonyme, regler('anonyme')), h('p.note', {}, T.anonyme ? 'Pour Je n’ai jamais et Tu préfères, on ne montre que des nombres, et personne ne trinque.' : 'À la fin de chaque question, on voit qui a répondu quoi.')] : null, accord(s));
  }
  return { icone: '🔥', affiche: D.affiche, depart: 'Allumer le feu', duree: 'Nombre de questions', trinque: 'Trinquent ceux qui l’ont déjà fait, la minorité et les désignés.', signature: function (s) { return [s.toz, s.moi && s.moi.accord, s.moi && s.moi.majeur]; }, etiquette: function (j, s) { return j.bot ? 'joueur IA' : j.id === s.hote ? 'hôte' : j.portrait; }, attente: attente, telephone: telephone, tele: tele };
})();
