// À bas la Flemme ! Ce que le PC, la télé et les téléphones partagent : les épreuves, leurs mots, et les petits calculs que tous font pareil.
// Tout se compte en secondes. Une épreuve, une partie du corps : jamais deux fois la même à la suite, pour que chacun récupère.
var FlemmeRegles = (function () {
  // verbe : le mot en énorme. dit : ce que répond la Flemme. tele : la règle, pour toute la table. geste : avec les capteurs. doigt : sans capteurs, ou sans télé.
  // mou : ce qu'on dit à qui bouge sans que son geste soit reconnu. seul : avec les capteurs, mais sans télé : on garde alors l'écran sous les yeux. micro : l'épreuve écoute. debout : elle demande de la place. mesure : ce que chacun compte pour battre son record.
  var EPREUVES = {
    gant: { nom: 'Le gant gonflable', icone: '🥊', corps: 'les bras', verbe: 'SECOUEZ', duree: 40, mesure: 'coups de pompe', mou: 'Plus fort !', dit: 'Restez assis. On est si bien, là.',
      tele: 'Secouez pour gonfler le gant. Plus il est gros, plus il cogne. Donnez tout à la fin : il se dégonfle dès qu’on ralentit.',
      geste: 'Secoue de haut en bas, comme une pompe à vélo. Donne tout à la fin.', doigt: 'Glisse le doigt de haut en bas, le plus vite possible.', gagne: 'En plein dans le dossier !', suite: 'Elle a les yeux grands ouverts, et elle déteste ça.' },
    corde: { nom: 'La corde à sauter', icone: '🔌', corps: 'les jambes', verbe: 'SAUTEZ', duree: 38, debout: 1, mesure: 'sauts sans faute', mou: 'Plus haut !', dit: 'Sauter ? Avec mes genoux ?',
      tele: 'Elle fait tourner un câble : sautez quand il arrive. Tous en l’air en même temps, ça cogne deux fois plus fort.',
      geste: 'Serre ton téléphone contre toi, et saute pour de vrai quand le câble passe.', doigt: 'Touche l’écran quand le câble passe sous tes pieds.', gagne: 'Le plancher l’a secouée comme un prunier.', suite: 'Ses pantoufles se sont envolées.' },
    cri: { nom: 'Le grand bâillement', icone: '🥱', corps: 'la voix', verbe: 'CRIEZ', duree: 40, micro: 1, mesure: '% de voix', dit: 'Aaaah… Cinq petites minutes…',
      tele: 'Quand elle inspire, respirez. Quand elle bâille, criez tous ensemble : vos voix s’ajoutent, et lui renvoient son souffle.',
      geste: 'Respire quand elle inspire. Crie à fond quand elle bâille.', doigt: 'Garde le doigt posé quand elle bâille. Lève-le quand elle inspire.', gagne: 'Elle a avalé son bâillement de travers.', suite: 'Son bonnet de nuit est parti par la fenêtre.' },
    tour: { nom: 'La pile bancale', icone: '📚', corps: 'l’équilibre', verbe: 'TENEZ', duree: 42, mesure: 's sans tomber', dit: 'Se lever ? Et puis quoi encore.',
      tele: 'La pile monte tant que vous tenez debout. Elle souffle ? Penchez-vous contre le vent. Tous debout, ça monte deux fois plus vite.',
      geste: 'Serre ton téléphone contre toi, et penche-toi pour rester droit. Sur un pied, si tu oses.', seul: 'Penche ton téléphone contre le vent pour rester droit.', doigt: 'Glisse le doigt contre le vent pour rester droit.', gagne: 'Une encyclopédie sur la tête.', suite: 'Vue d’en haut, elle fait déjà moins peur.' },
    oreillers: { nom: 'La bataille d’oreillers', icone: '🛏️', corps: 'les mains', verbe: 'TAPEZ', duree: 40, mesure: 'renvois sans faute', dit: 'Reprenez un coussin. Ou douze.',
      tele: 'Elle jette ses oreillers : tapez du bon côté, juste quand ils arrivent, et renvoyez-les-lui dans la figure.',
      geste: 'Tape à gauche ou à droite, juste quand l’oreiller arrive.', doigt: 'Tape à gauche ou à droite, juste quand l’oreiller arrive.', gagne: 'Elle a mangé ses propres coussins.', suite: 'Il pleut des plumes, et ce sont les siennes.' },
    rideau: { nom: 'Oh hisse !', icone: '🌅', corps: 'le dos', verbe: 'TIREZ', duree: 42, micro: 1, debout: 1, mesure: 'tractions sans faute', mou: 'Plus sec !', dit: 'N’ouvrez pas ! Il est beaucoup trop tôt !',
      tele: 'Tirez tous au HISSE, au même instant. En ordre dispersé, le rideau ne bouge pas. Et criez : ça tire plus fort.',
      geste: 'Au HISSE, tire ton téléphone vers toi d’un coup sec, et crie.', doigt: 'Au HISSE, touche l’écran, et crie.', gagne: 'Le jour se lève.', suite: 'En plein dans ses yeux. Elle fond comme neige au soleil.' },
    hou: { nom: 'Le grand HOU', icone: '🥁', corps: 'tout le corps', verbe: 'HOU !', duree: 44, micro: 1, debout: 1, mesure: 'HOU sans faute', mou: 'Plus sec !', dit: 'Non… Pas tous ensemble…',
      tele: 'À chaque coup de tambour, frappez l’air et criez HOU, tous en même temps. Ça va de plus en plus vite, jusqu’au sprint.',
      geste: 'Au tambour, frappe l’air d’un coup sec et crie HOU.', doigt: 'Au tambour, touche l’écran et crie HOU.', gagne: 'Ses coutures craquent de partout.', suite: 'Attendez… Elle se lève ?' },
  };
  var MILIEU = ['corde', 'cri', 'tour', 'oreillers'];
  // Le programme. Le gant d'abord : tout le monde comprend, et ça échauffe. Le rideau à la fin, puis le HOU, au soleil.
  // Le cri ne tombe jamais juste avant le rideau, qui demande aussi la voix. En combat long, deux épreuves reviennent, plus rapides, jamais collées à la première fois.
  function programme(taille, h) {
    function melange(l) { l = l.slice(); for (var i = l.length - 1; i > 0; i--) { var k = Math.floor(h() * (i + 1)), x = l[i]; l[i] = l[k]; l[k] = x; } return l; }
    var m = taille === 'court' ? melange([melange(['corde', 'tour'])[0], melange(['cri', 'oreillers'])[0]]) : melange(MILIEU);
    if (m[m.length - 1] === 'cri') { m.pop(); m.splice(Math.floor(h() * m.length), 0, 'cri'); }
    var l = m.map(function (e) { return [e, 0]; });
    if (taille === 'long') { var r = [m[0], m[1]]; if (r[1] === 'cri') r.reverse(); l = l.concat(r.map(function (e) { return [e, 1]; })); }
    return [['gant', 0]].concat(l, [['rideau', 0], ['hou', 0]]);
  }
  function borne(x, a, b) { return x < a ? a : x > b ? b : x; }
  function doux(x) { x = borne(x, 0, 1); return x * x * (3 - 2 * x); }
  function suite(g) { g = (g >>> 0) || 1; return function () { g = (g + 0x6D2B79F5) >>> 0; var t = Math.imul(g ^ (g >>> 15), 1 | g); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  // L'équilibre en haut de la pile : la loi du fil d'or de Porcelaine, déjà essayée sur de vrais téléphones. Pencher commande une vitesse, pas une accélération.
  // En plus douce : ici, tout le corps répond à la télé, avec une demi-seconde à trois quarts de seconde de retard. Aux réglages de Porcelaine, on tombait sans rien y pouvoir.
  // e : { a, va }, p : la main de -1 à 1, f : le souffle, haut : la hauteur de 0 à 1 (plus on monte, plus ça balance).
  function balancer(e, p, f, haut, dt) { var vise = e.a * (0.4 + 0.35 * haut) + f + p * 1.1; e.va += (vise - e.va) * Math.min(1, dt * 11); e.a += e.va * dt; }

  // Où est le câble : 0 quand il passe sous les pieds, 0,5 quand il est au plus haut. temps : [[numéro, heure, côté, écart depuis le précédent]…], t : l'heure.
  function tourDe(temps, t) { for (var i = 0; i < temps.length; i++) if (t <= temps[i][1]) return borne(1 - (temps[i][1] - t) / temps[i][3], 0, 1); return 0; }
  return { EPREUVES: EPREUVES, programme: programme, borne: borne, doux: doux, suite: suite, balancer: balancer, tourDe: tourDe };
})();
if (typeof globalThis !== 'undefined') globalThis.FlemmeRegles = FlemmeRegles;
