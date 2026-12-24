// L'atelier : décrire un jeu, choisir son style, répondre aux questions, l'essayer, le publier.
var Atelier = (function () {
  var brouillon = { demande: '', style: 'soiree', ambiance: 'nuit' }, IDEES = ['Un jeu où chacun dessine un monstre et on vote pour le plus gênant à présenter à ses parents.', 'Une course de tortues : on mise en secret sur la gagnante et on peut lui lancer des bananes.', 'Le chef de gare : on doit coopérer pour éviter que les trains se percutent.', 'Un poker menteur avec des dés, où le perdant prend un gage.', 'Des sumos qui se poussent hors du ring en faisant glisser leur doigt.'];
  function poster(b) { return api('/api/atelier', b); }
  function duree(ms) { var s = Math.max(0, Math.round(ms / 1000)); return s < 60 ? s + ' s' : Math.floor(s / 60) + ' min ' + ('0' + s % 60).slice(-2); }
  var ETATS = { file: ['⏳', 'En file d’attente'], travail: ['🛠️', 'En fabrication'], questions: ['❓', 'Attend tes réponses'], essai: ['🎮', 'Prêt à essayer'], echec: ['⚠️', 'À reprendre'] };
  function etat(j) { return j.etat === 'essai' && j.publie && j.version === j.versionPublique ? (j.standard ? ['⭐', 'Avec les jeux de LAIP'] : ['✅', 'Publié']) : ETATS[j.etat] || ['', '']; }
  function choix(options, valeur, choisir) {
    var el = h('div.reponses', { role: 'group' }); options.forEach(function (o) { el.appendChild(h('button', { type: 'button', 'aria-pressed': String(o === valeur), onclick: function (e) { [].forEach.call(el.children, function (x) { x.setAttribute('aria-pressed', 'false'); }); e.currentTarget.setAttribute('aria-pressed', 'true'); choisir(o); } }, o)); }); return el;
  }
  // Demander un changement sur un jeu créé, le sien ou celui d'un autre, sans quitter la partie. C'est le jeu lui-même qui évolue. fini() est appelée quand c'est parti.
  function formModifier(j, fini) {
    var t = h('textarea', { rows: 4, maxlength: 3000, placeholder: 'Par exemple : plus rapide, avec un bonus surprise à mi-partie.', 'aria-label': 'Ce que tu veux changer' });
    return h('div.modifier-jeu', {}, h('p', {}, 'Claude fait évoluer « ' + j.nom + ' ». Tout le monde garde la version actuelle jusqu’à ce que tu aies essayé puis publié la nouvelle, et tu peux revenir en arrière.'), t,
      h('button.principal', { type: 'button', onclick: function (e) {
        var b = e.currentTarget; if (t.value.trim().length < 4) return dire('Dis ce que tu veux changer.'); b.disabled = true;
        poster({ quoi: 'modifier', id: j.id.replace('cree:', ''), demande: t.value }).then(function (r) { dire('C’est parti. Claude y travaille, tu seras prévenu ici quand ce sera prêt à essayer.', 6000); if (fini) fini(r.id || j.id.replace('cree:', '')); }).catch(function (x) { b.disabled = false; dire(x.message, 5000); });
      } }, 'Demander ce changement'), h('p.note', {}, 'Compte 10 à 30 minutes. Tu peux jouer pendant ce temps.'));
  }
  function bouton(j, moi, o) { return moi ? h('button.secondaire', { type: 'button', onclick: function () { o.feuille('Modifier « ' + j.nom + ' »', formModifier(j, o.fermer)); } }, '✏️ Modifier ce jeu') : null; }
  // o : { aller, retour }. Un seul écran, qui montre la liste ou la fiche d'un jeu.
  function ecran(id, o) {
    var el = h('main.simple.atelier', {}, h('p', {}, 'Chargement…')), n = null, D = null, signature = null, horloge = null, reponses = {}, remarque = '', demande = '';
    function charger() { return api('/api/atelier').then(function (d) { D = d; voir(); }).catch(function (e) { remplir(el, retour(), h('p', {}, e.message)); }); }
    function faire(b, bouton) { if (bouton) bouton.disabled = true; return poster(b).then(function (r) { signature = null; return charger().then(function () { return r; }); }).catch(function (e) { if (bouton) bouton.disabled = false; dire(e.message, 5000); throw e; }); }
    function tenter(b) { return function (e) { faire(b, e.currentTarget).catch(function () {}); }; }
    function retour() { return h('button.lien', { type: 'button', onclick: o.retour }, id ? 'Tous mes jeux' : 'Retour au hall'); }
    function voir() {
      var j = id && D.miens.concat(D.autres.filter(function (x) { return x.livre; })).filter(function (x) { return x.id === id; })[0]; if (id && !j) return o.retour();
      var s = JSON.stringify(id ? j : [D.miens.map(function (x) { return [x.id, x.etat, x.nom, x.publie]; }), D.autres.map(function (x) { return [x.id, x.version, x.nom, x.etat]; }), D.reste, D.ouvert]); if (s === signature) return; signature = s; clearInterval(horloge);
      if (id) fiche(j); else liste();
    }
    function liste() {
      var texte = h('textarea', { rows: 5, maxlength: 3000, placeholder: 'Par exemple : ' + IDEES[Math.floor(Math.random() * IDEES.length)], 'aria-label': 'Décris ton jeu', oninput: function () { brouillon.demande = texte.value; } }); texte.value = brouillon.demande;
      var styles = h('div.styles'), ambiances = h('div.ambiances'), go = h('button.principal', { type: 'button', disabled: !D.ouvert || !D.reste, onclick: function () { faire({ quoi: 'creer', demande: brouillon.demande, style: brouillon.style, ambiance: brouillon.ambiance }, go).then(function (r) { brouillon.demande = ''; o.aller(r.id); }).catch(function () {}); } }, 'Créer ce jeu');
      function peindre() {
        remplir(styles, D.styles.map(function (s) { return h('button', { type: 'button', 'aria-pressed': String(s.id === brouillon.style), onclick: function () { brouillon.style = s.id; peindre(); } }, h('span.gros', {}, s.icone), h('b', {}, s.nom), h('small', {}, s.accroche)); }));
        remplir(ambiances, D.ambiances.map(function (a) { return h('button', { type: 'button', style: Cree.AMBIANCES[a][1], 'aria-pressed': String(a === brouillon.ambiance), onclick: function () { brouillon.ambiance = a; peindre(); } }, h('i'), h('i'), h('b', {}, Cree.AMBIANCES[a][0])); }));
      } peindre();
      remplir(el, retour(), h('h1', {}, 'Invente un jeu'), h('p', {}, 'Décris-le comme à un ami. Claude le programme sur ce PC, LAIP l’essaie tout seul, puis tu confirmes les règles.'),
        D.miens.length ? [h('h2', {}, 'Mes jeux'), h('div.mes-jeux', {}, D.miens.map(function (j) { var e = etat(j); return h('button', { type: 'button', onclick: function () { o.aller(j.id); } }, h('span.gros', {}, j.icone || '✨'), h('span', {}, h('b', {}, j.nom || 'Nouveau jeu'), h('small', {}, e[0] + ' ' + e[1] + (j.etat === 'essai' ? ' · touche pour jouer ou modifier' : '')))); }))] : null,
        D.autres.length ? [h('h2', {}, 'Modifier un jeu existant'), h('div.mes-jeux', {}, D.autres.map(function (j) { return h('button', { type: 'button', onclick: function () { if (j.livre) return o.aller(j.id); o.feuille('Modifier « ' + j.nom + ' »', formModifier(j, function (n) { o.fermer(); o.aller(n); })); } }, h('span.gros', {}, j.icone), h('span', {}, h('b', {}, j.nom), h('small', {}, 'Par ' + j.createur.pseudo + ' · ✏️ le faire évoluer'))); }))] : null,
        h('h2', {}, 'Ton idée'), texte, h('label', {}, 'Style'), styles, h('label', {}, 'Ambiance'), ambiances, go,
        h('p.note', {}, !D.ouvert ? 'L’atelier est fermé : vérifie dans les réglages du PC qu’il est activé et que Claude Code est installé.' : !D.reste ? 'L’atelier a assez travaillé pour aujourd’hui. La limite se change dans les réglages du PC.' : 'Compte 45 à 90 minutes. Tu peux jouer pendant ce temps, et lancer d’autres jeux : ' + D.ensemble + ' avancent ensemble. Encore ' + pluriel(D.reste, 'fabrication') + ' aujourd’hui.'));
    }
    function questions(j) {
      var apres = j.moment === 'apres'; j.questions.forEach(function (q, i) { if (reponses[i] === undefined) reponses[i] = q.choix[0]; });
      return [h('h2', {}, apres ? 'On confirme les règles ?' : 'Quelques questions avant de commencer'), j.questions.map(function (q, i) {
        var libre = h('input', { placeholder: 'Ou ta réponse', maxlength: 300, 'aria-label': 'Réponse libre', oninput: function () { reponses[i] = libre.value.trim() || q.choix[0]; } });
        return h('div.question-atelier', {}, h('b', {}, q.question), choix(q.choix, reponses[i], function (v) { reponses[i] = v; libre.value = ''; }), libre);
      }), h('label', {}, 'Autre chose à préciser ?'), h('textarea', { rows: 2, maxlength: 1500, 'aria-label': 'Précision', oninput: function (e) { remarque = e.target.value; } }),
      h('button.principal', { type: 'button', onclick: function (e) { faire({ quoi: 'repondre', id: j.id, reponses: j.questions.map(function (q, i) { return reponses[i]; }), remarque: remarque }, e.currentTarget).then(function () { reponses = {}; remarque = ''; }).catch(function () {}); } }, apres ? 'Valider mes réponses' : 'Fabriquer le jeu'),
      apres ? h('p.note', {}, 'La première réponse décrit le jeu tel qu’il est. Une autre réponse lance une retouche.') : null];
    }
    function fiche(j) {
      var e = etat(j), createur = j.createur.id === D.moi, temps = h('small'), auTravail = j.etat === 'travail' || j.etat === 'file';
      if (j.etat === 'travail') { var top = function () { temps.textContent = 'Depuis ' + duree(Date.now() - j.debut); }; top(); horloge = setInterval(top, 1000); }
      var change = h('textarea', { rows: 3, maxlength: 3000, placeholder: 'Par exemple : plus rapide, avec un bonus surprise à mi-partie.', 'aria-label': 'Ce que tu veux changer', oninput: function () { demande = change.value; } }); change.value = demande;
      remplir(el, retour(), h('div.identite', {}, h('span.enorme-icone', {}, j.icone || '✨'), h('div', {}, h('h1', {}, j.nom || 'Nouveau jeu'), h('p', {}, j.accroche || j.demande), h('small', {}, e[0] + ' ' + e[1] + (j.version ? ' · version ' + j.version : '')))),
        auTravail ? h('div.travail', {}, j.etat === 'file' ? h('p', {}, 'D’autres jeux sont en fabrication. Le tien est numéro ' + j.rang + ' dans la file.') : [h('ul', {}, (j.etapes || []).map(function (x, i, t) { return h('li' + (i === t.length - 1 ? '.en-cours' : ''), {}, x.texte); })), temps], h('p.note', {}, 'Tu peux quitter cette page et jouer. LAIP te préviendra.'), h('button.lien', { type: 'button', onclick: tenter({ quoi: 'annuler', id: j.id }) }, 'Arrêter')) : null,
        j.inspire ? h('p.note', {}, 'D’après « ' + j.inspire.nom + ' » de ' + j.inspire.pseudo + '.') : null,
        j.inspire && j.inspire.la && createur && j.etat === 'essai' ? h('div.alerte', {}, 'Un jeu évolue maintenant sans se dédoubler. Si tu préfères cette version, elle remplace « ' + j.inspire.nom + ' », et l’ancienne reste dans sa liste de versions. ', h('button.secondaire', { type: 'button', onclick: function (ev) { faire({ quoi: 'fondre', id: j.id }, ev.currentTarget).then(function (r) { o.aller(r.id); }, function () {}); } }, 'En faire la nouvelle version de « ' + j.inspire.nom + ' »')) : null,
        j.proposee ? h('div.alerte', {}, 'LAIP a livré une nouvelle version de ce jeu. La vôtre n’a pas bougé. ', h('button.secondaire', { type: 'button', onclick: tenter({ quoi: 'revenir', id: j.id, v: j.proposee }) }, 'Essayer celle de LAIP'), h('button.lien', { type: 'button', onclick: tenter({ quoi: 'ignorer', id: j.id }) }, 'Garder la nôtre')) : null,
        j.echec ? h('p.alerte', {}, j.echec) : null,
        j.etat === 'echec' ? h('div.rang', {}, j.refuse ? null : h('button.secondaire', { type: 'button', onclick: tenter({ quoi: 'reprendre', id: j.id }) }, 'Reprendre'), h('button.lien', { type: 'button', onclick: tenter({ quoi: 'supprimer', id: j.id }) }, 'Supprimer')) : null,
        j.etat === 'essai' && j.version ? h('button.principal', { type: 'button', onclick: function () { agir({ type: 'creer', jeu: 'cree:' + j.id }).then(o.quitter); } }, '▶ Essayer le jeu') : null,
        j.regles.length ? [h('h2', {}, 'Les règles'), h('ol.regles-cree', {}, j.regles.map(function (r) { return h('li', {}, r); }))] : null,
        j.equilibre ? h('p.note', {}, '⚖️ ' + j.equilibre) : null,
        !auTravail && j.questions && j.questions.length ? questions(j) : null,
        j.etat === 'essai' ? [
          j.verifie ? h('p.note', {}, 'Vérifié sur ' + pluriel(j.verifie.parties, 'partie') + ' simulée' + (j.verifie.parties > 1 ? 's' : '') + (j.verifie.ecran ? ', écrans du téléphone et de la télé contrôlés.' : '. Les écrans n’ont pas pu être contrôlés automatiquement.') + (j.verifie.reste ? ' Il reste ' + pluriel(j.verifie.reste, 'petit défaut') + ' d’affichage.' : '')) : null,
          j.plaintes ? h('div.alerte', {}, pluriel(j.plaintes, 'erreur') + ' pendant une vraie partie. ', h('button.secondaire', { type: 'button', onclick: tenter({ quoi: 'modifier', id: j.id, reparer: true }) }, 'Faire réparer')) : null,
          j.publie && j.version === j.versionPublique ? createur && h('button.lien', { type: 'button', onclick: tenter({ quoi: 'retirer', id: j.id }) }, 'Retirer de la liste des jeux') : h('button.principal', { type: 'button', onclick: tenter({ quoi: 'publier', id: j.id }) }, j.publie ? 'Publier cette version' : 'Publier pour tout le monde'),
          j.publie && !j.standard && j.version === j.versionPublique ? (j.promotion && j.promotion.etat === 'demande' ? h('p.note', {}, '⏳ Proposé pour rejoindre les jeux de LAIP. La décision se prend sur le PC, dans Réglages. ', h('button.lien', { type: 'button', onclick: tenter({ quoi: 'deproposer', id: j.id }) }, 'Annuler')) : [j.promotion ? h('p.note', {}, 'La dernière proposition n’a pas été acceptée.') : null, h('button.secondaire', { type: 'button', onclick: tenter({ quoi: 'proposer', id: j.id }) }, 'Proposer comme jeu standard de LAIP')]) : j.standard ? h('p.note', {}, '⭐ Ce jeu est avec les jeux de LAIP, dans le hall.') : null,
          h('h2', {}, 'Changer quelque chose'), change, h('button.secondaire', { type: 'button', onclick: function (ev) { faire({ quoi: 'modifier', id: j.id, demande: demande }, ev.currentTarget).then(function () { demande = ''; }).catch(function () {}); } }, 'Demander ce changement'),
          j.versions.length > 1 ? [h('h2', {}, 'Versions'), h('div.versions', {}, j.versions.slice().reverse().map(function (v) { return h('div', {}, h('span', {}, h('b', {}, 'Version ' + v.v + (v.v === j.versionPublique && j.publie ? ' · publiée' : '')), h('small', {}, v.quoi.slice(0, 120))), v.v === j.version ? h('small', {}, 'actuelle') : h('button.petit', { type: 'button', onclick: tenter({ quoi: 'revenir', id: j.id, v: v.v }) }, 'Reprendre')); }))] : null,
          createur && h('button.lien', { type: 'button', onclick: function (ev) { var b = ev.currentTarget; if (!b.dataset.sur) { b.dataset.sur = 1; b.textContent = 'Touche encore pour supprimer ce jeu'; return; } faire({ quoi: 'supprimer', id: j.id }, b).then(o.retour, function () {}); } }, 'Supprimer ce jeu')] : null);
    }
    charger();
    return { el: el, fin: function () { clearInterval(horloge); }, maj: function (s, live) { var k = live.atelier && live.atelier.n; if (k !== n) { if (n !== null) charger(); n = k; } } };
  }
  // Prévient le créateur quand son jeu change d'état, où qu'il soit dans l'application.
  var avant = null;
  function prevenir(a, ici) {
    if (!a) return; var m = {}; a.miens.forEach(function (j) { m[j.id] = j; });
    if (avant) a.miens.forEach(function (j) { var v = avant[j.id]; if (!v || v.etat === j.etat || ici === j.id) return; var t = { questions: 'a des questions pour toi', essai: 'est prêt à essayer', echec: 'a rencontré un problème' }[j.etat]; if (t) { dire('✨ ' + (j.nom || 'Ton jeu') + ' ' + t + '. Ouvre l’atelier.', 9000); Effets.vibrer([60, 60, 60]); } });
    avant = m;
  }
  return { ecran: ecran, prevenir: prevenir, bouton: bouton };
})();
