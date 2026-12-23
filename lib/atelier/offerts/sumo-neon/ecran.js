function ecran(vue, kit) {
  const h = kit.h;
  const VIOLET = '#b14dff', ROSE = '#ff4fd8', GLACE = '#8ff6ff', BLANC = '#ffffff', ROUGE = '#ff3355';
  const PARF_MIN = 1000, PARF_MAX = 1300, TOUR = 6.2832;
  if (!vue || !vue.s) return h('div.colonne.centre', {}, h('p.geant.neon', {}, 'Sumo Néon'));

  const fx = [];
  const m = vue.manche;
  const ord = (n) => (n === 1 ? '1er' : n + 'e');
  const pluriel = (n, mot) => n + ' ' + mot + (n > 1 ? 's' : '');
  const nomDe = (id) => { const j = kit.joueur(id); return j ? j.nom : '?'; };
  const res = vue.res || [];
  const finie = vue.phase === 'resultat' || vue.phase === 'fin';

  const ring = kit.toile('ring', 100, 100, (c) => {
    c.clearRect(0, 0, 100, 100);
    const k = 100 / 236, P = (u) => 50 + u * k;
    const R = kit.doux('R', vue.R, 25);
    const neon = vue.glace ? GLACE : VIOLET;
    c.save();
    c.beginPath(); c.arc(50, 50, R * k, 0, TOUR);
    c.fillStyle = vue.glace ? 'rgba(143,246,255,0.16)' : 'rgba(177,77,255,0.14)'; c.fill();
    c.shadowColor = neon; c.shadowBlur = 18; c.strokeStyle = neon; c.lineWidth = 1.8; c.stroke();
    c.shadowBlur = 0; c.globalAlpha = 0.35; c.lineWidth = 0.5;
    c.beginPath(); c.arc(50, 50, R * k * 0.4, 0, TOUR); c.stroke();
    c.beginPath(); c.moveTo(47, 50); c.lineTo(53, 50); c.moveTo(50, 47); c.lineTo(50, 53); c.stroke();
    c.globalAlpha = 1;
    c.strokeStyle = ROSE; c.lineWidth = 0.9;
    for (const o of vue.ondes) {
      c.globalAlpha = 0.55; c.beginPath(); c.arc(P(o.x), P(o.y), 25 * k, 0, TOUR); c.stroke();
      c.globalAlpha = 0.18; c.fillStyle = ROSE; c.fill();
    }
    c.globalAlpha = 1;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    const r = 7 * k;
    const ids = Object.keys(vue.s).sort((a, b) => ((vue.s[a].v ? 1 : 0) - (vue.s[b].v ? 1 : 0)) || ((a === kit.moi ? 1 : 0) - (b === kit.moi ? 1 : 0)));
    for (const id of ids) {
      const o = vue.s[id], j = kit.joueur(id);
      if (!j) continue;
      const x = P(kit.doux(id + 'x', o.x, 30)), y = P(kit.doux(id + 'y', o.y, 30));
      const mien = id === kit.moi;
      if (!o.v) {
        c.globalAlpha = 0.55; c.fillStyle = j.couleur;
        c.beginPath(); c.arc(x, y, r * 0.9, 0, TOUR); c.fill();
        c.font = (r * 1.7) + 'px sans-serif'; c.fillText('👻', x, y + 0.2);
        c.globalAlpha = 1;
        if (mien) { c.strokeStyle = BLANC; c.lineWidth = 0.6; c.beginPath(); c.arc(x, y, r * 1.35, 0, TOUR); c.stroke(); }
        continue;
      }
      if (o.g) {
        c.strokeStyle = ROSE; c.lineWidth = r * 1.4; c.lineCap = 'round'; c.globalAlpha = 0.45;
        c.shadowColor = ROSE; c.shadowBlur = 12;
        c.beginPath(); c.moveTo(x, y); c.lineTo(x - o.vx * 0.45 * k, y - o.vy * 0.45 * k); c.stroke();
        c.globalAlpha = 1; c.shadowBlur = 0;
      }
      const ax = o.ox, ay = o.oy;
      c.fillStyle = mien ? BLANC : j.couleur; c.globalAlpha = mien ? 1 : 0.75;
      c.beginPath();
      c.moveTo(x + ax * r * 2.8, y + ay * r * 2.8);
      c.lineTo(x + ax * r * 2.0 - ay * r * 0.6, y + ay * r * 2.0 + ax * r * 0.6);
      c.lineTo(x + ax * r * 2.0 + ay * r * 0.6, y + ay * r * 2.0 - ax * r * 0.6);
      c.closePath(); c.fill(); c.globalAlpha = 1;
      c.shadowColor = j.couleur; c.shadowBlur = 12; c.fillStyle = j.couleur;
      c.beginPath(); c.arc(x, y, r, 0, TOUR); c.fill(); c.shadowBlur = 0;
      if (mien) { c.strokeStyle = BLANC; c.lineWidth = 0.7; c.stroke(); }
      c.font = (r * 1.3) + 'px sans-serif'; c.fillText(j.emoji, x, y + 0.2);
      if (o.c >= 0) {
        const parfait = o.c >= PARF_MIN && o.c <= PARF_MAX, glisse = o.c > PARF_MAX;
        let col = parfait ? BLANC : VIOLET;
        if (glisse) col = Math.floor(o.c / 110) % 2 ? ROUGE : '#ff9aa8';
        c.strokeStyle = col; c.lineWidth = r * 0.45; c.shadowColor = col; c.shadowBlur = parfait ? 18 : 6;
        c.beginPath(); c.arc(x, y, r * 1.55, -1.5708, -1.5708 + Math.min(1, o.c / PARF_MAX) * TOUR); c.stroke();
        c.shadowBlur = 0;
      }
    }
    if (vue.phase === 'pret') {
      c.font = 'bold 30px sans-serif'; c.fillStyle = BLANC; c.shadowColor = VIOLET; c.shadowBlur = 20;
      c.fillText(String(Math.max(1, Math.ceil(vue.reste / 1000))), 50, 50); c.shadowBlur = 0;
    }
    c.restore();
  });

  if (vue.phase === 'pret') fx.push(kit.son('tic', 'cd' + m + '-' + Math.ceil(vue.reste / 1000)));
  if (vue.phase === 'combat') fx.push(kit.son('top', 'go' + m));
  if (vue.phase === 'combat' && vue.glace) fx.push(kit.son('top', 'glace' + m));

  // ---------- TÉLÉ ----------
  if (kit.tele) {
    if (vue.chocs > 0) fx.push(kit.son('coup', 'ch' + vue.chocs));
    const sortis = Object.keys(vue.s).length - vue.survivants;
    if (vue.phase === 'combat' && sortis > 0) fx.push(kit.cri(sortis % 2 ? 'cri' : 'grognement', 'so' + m + '-' + sortis));
    if (vue.phase === 'resultat') { fx.push(kit.son('fin', 'res' + m)); fx.push(kit.fete('res' + m, '🏆')); }
    const gains = {};
    if (finie) res.forEach((r) => { gains[r.id] = r.gain; });
    const tri = kit.joueurs.filter((j) => vue.points[j.id] !== undefined).sort((a, b) => vue.points[b.id] - vue.points[a.id]);
    const lignes = tri.map((j, i) => {
      const o = vue.s[j.id], esprit = o && !o.v && !finie;
      return h('div.tv-ligne', { style: 'border-left-color:' + j.couleur + (esprit ? ';opacity:0.55' : '') },
        h('span.tv-rang', {}, i === 0 && vue.points[j.id] > 0 ? '👑' : String(i + 1)),
        h('span.tv-emo', {}, j.emoji),
        h('span.tv-nom', {}, j.nom),
        esprit ? h('span.tv-esprit', {}, '👻') : null,
        gains[j.id] ? h('span.tv-gain', {}, '+' + gains[j.id]) : null,
        h('b.tv-pts', {}, String(vue.points[j.id])));
    });
    let etat = '';
    if (vue.phase === 'pret') etat = 'En place… ' + Math.max(1, Math.ceil(vue.reste / 1000));
    else if (vue.phase === 'combat') etat = (vue.glace ? '❄️ Néon glacé · ' : '') + vue.survivants + ' encore debout';
    else if (vue.phase === 'resultat') etat = 'Résultats de la manche';
    else etat = 'Partie terminée';
    let gauche;
    if (finie && res.length) {
      gauche = h('div.tv-gauche.tv-podium', {},
        h('p.tv-pod-titre.neon', {}, 'Manche ' + m + (vue.mult > 1 ? ' (×2)' : '') + ' : résultats'),
        h('div.tv-pod-liste' + (res.length > 6 ? '.deux' : ''), {},
          res.map((r) => {
            const j = kit.joueur(r.id);
            return h('div.tv-pod' + (r.place === 1 ? '.premier' : ''), { style: 'border-left-color:' + (j ? j.couleur : VIOLET) },
              h('span.tv-rang', {}, ord(r.place)),
              h('span.tv-emo', {}, j ? j.emoji : '❔'),
              h('span.tv-nom', {}, j ? j.nom : '?'),
              r.ej ? h('span.tv-ej', {}, '💥×' + r.ej) : null,
              r.ejE ? h('span.tv-ej', {}, '💨×' + r.ejE) : null,
              h('b.tv-gain', {}, '+' + r.gain));
          })));
    } else {
      gauche = h('div.tv-gauche.tv-anneau', {}, ring);
    }
    const droite = h('div.tv-droite', {},
      h('div.tv-temps', {}, kit.temps(vue.reste, vue.total)),
      h('div.tv-titre', {}, h('span.neon', {}, 'Manche ' + m + ' / ' + vue.manches), vue.mult > 1 ? h('span.tv-double', {}, '×2') : null),
      h('div.tv-etat', {}, etat),
      h('div.tv-annonce', {}, vue.annonce || ''),
      h('div.tv-liste' + (tri.length > 6 ? '.deux' : ''), {}, lignes));
    return h('div.tv', {}, gauche, droite, fx);
  }

  // ---------- TÉLÉPHONE ----------
  const mv = vue.moi;
  const ms = kit.moi ? vue.s[kit.moi] : null;
  const total = vue.points[kit.moi] || 0;
  if (mv) {
    if (mv.k > 0) fx.push(kit.son('coup', 'k' + m + '-' + mv.k));
    if (ms && ms.v && ms.c >= PARF_MIN && ms.c <= PARF_MAX) fx.push(kit.vibrer(45, 'parf' + m + '-' + mv.n));
    const nej = mv.ej + mv.ejE;
    if (nej > 0) { fx.push(kit.son('bien', 'ej' + m + '-' + nej)); fx.push(kit.vibrer(200, 'vej' + m + '-' + nej)); }
    if (!mv.vivant && vue.phase === 'combat') { fx.push(kit.son('mal', 'out' + m)); fx.push(kit.vibrer(350, 'vout' + m)); fx.push(kit.cri('cri', 'cout' + m)); }
  }
  const infos = h('div.ligne.infos', {},
    h('span.puce', {}, 'Manche ' + m + '/' + vue.manches),
    vue.mult > 1 ? h('span.puce.double', {}, '×2') : null,
    vue.glace && vue.phase === 'combat' ? h('span.puce.glacee', {}, '❄️ Glacé') : null,
    h('span.puce.total', {}, total + ' pts'));

  if (finie) {
    const r = res.find((x) => x.id === kit.moi);
    let corps;
    if (r) {
      if (r.place === 1 && vue.phase === 'resultat') fx.push(kit.fete('win' + m, '🏆'));
      const parts = [ord(r.place)];
      if (r.ej) parts.push(pluriel(r.ej, 'éjection'));
      if (r.ejE) parts.push(pluriel(r.ejE, 'souffle') + (r.ejE > 1 ? ' gagnants' : ' gagnant'));
      const raison = parts.join(', ') + ' : +' + r.gain + (vue.mult > 1 ? ' (×2)' : '');
      const nbViv = res.filter((x) => x.vivant).length;
      let pourquoi;
      if (r.vivant) pourquoi = nbViv === 1 ? 'Dernier sumo debout, bravo !' : (r.place === 1 ? 'Debout, au plus près du centre !' : 'Encore debout sur le ring !');
      else pourquoi = r.par ? 'Éjection signée ' + nomDe(r.par) : 'Sortie en solo…';
      corps = h('div.colonne.carte.resultat', {},
        h('p.enorme.neon', {}, ord(r.place)),
        h('p.geant' + (r.gain > 0 ? '.bien' : '.mal'), {}, '+' + r.gain),
        h('p.raison', {}, raison),
        h('p.aide', {}, pourquoi));
    } else {
      corps = h('p.geant', {}, 'Manche terminée');
    }
    const top = res.slice(0, 3).map((x) => {
      const j = kit.joueur(x.id);
      return h('div.ligne.top3', { style: 'border-left-color:' + (j ? j.couleur : VIOLET) },
        h('b', {}, ord(x.place)), h('span', {}, (j ? j.emoji + ' ' + j.nom : '?')), h('span.tv-gain', {}, '+' + x.gain));
    });
    return h('div.colonne.tel', {},
      h('p.consigne.neon', {}, vue.phase === 'fin' ? 'Partie terminée !' : 'Fin de la manche ' + m),
      kit.temps(vue.reste, vue.total), infos, corps, h('div.colonne.podium-tel', {}, top), fx);
  }

  let consigne = 'Pousse-les dehors !', sous = 'À gauche, bouge. À droite, charge et lâche au blanc.', cls = '';
  if (!ms || !mv) { consigne = 'Regarde le combat'; sous = ''; }
  else if (vue.phase === 'pret') {
    consigne = 'En place… ' + Math.max(1, Math.ceil(vue.reste / 1000));
    sous = mv.veut ? 'Garde appuyé : la charge part au top !' : 'Vise avec le pouce gauche';
  }
  else if (!ms.v) { consigne = 'Esprit : souffle !'; sous = 'Tourne au bord, souffle à travers le ring'; }
  else if (mv.gl > 0) { consigne = 'Ça glisse !'; sous = 'Tu ne contrôles plus rien…'; cls = '.glisse'; }
  else if (ms.c > PARF_MAX) { consigne = 'Trop chargé !'; sous = 'Tes pieds glissent : lâche vite !'; cls = '.glisse'; }
  else if (ms.c >= PARF_MIN) { consigne = 'LÂCHE !'; sous = 'Poussée parfaite'; cls = '.lache'; }
  else if (ms.c >= 0) { consigne = 'Charge…'; sous = 'Lâche quand l’anneau devient blanc'; }
  else if (mv.cd > 0 && mv.der === 1) { consigne = 'Parfaite ! 💥'; cls = '.lache'; }
  else if (mv.cd > 0 && mv.der === 0) { consigne = 'Petite poussée'; sous = 'Tiens plus longtemps, jusqu’au blanc'; }

  let droite;
  if (ms && !ms.v && mv) {
    const attente = mv.scd > 0 || vue.phase !== 'combat';
    droite = kit.bouton(mv.scd > 0 ? '💨 ' + Math.ceil(mv.scd / 1000) + ' s' : '💨 SOUFFLE', { t: 'souffle' }, { classe: 'principal', desactive: attente });
  } else {
    droite = kit.tenir('✊ POUSSE', { t: 'charge' }, { t: 'lacher' });
  }
  const commandes = h('div.commandes', {},
    h('div.cmd', {}, kit.manche('pilote', (x, y) => ({ t: 'dir', x: x, y: y }))),
    h('div.cmd', {}, droite));
  return h('div.colonne.tel', {},
    h('p.consigne.neon' + cls, {}, consigne),
    h('p.aide', {}, sous),
    kit.temps(vue.reste, vue.total),
    infos,
    h('div.ring-tel', {}, ring),
    commandes,
    fx);
}