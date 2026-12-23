const L = 1600, H = 900;
// Le décor est peint une seule fois : trois plans, une lumière à gauche, des détails qui racontent la grange.
function decor(c) {
  let g = c.createLinearGradient(0, 0, 0, 250); g.addColorStop(0, '#1a1230'); g.addColorStop(1, '#4a2b4f'); c.fillStyle = g; c.fillRect(0, 0, L, 250);
  for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? '#5b3440' : '#653b45'; c.fillRect(i * 100, 40, 98, 180); c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(i * 100 + 96, 40, 4, 180); }
  c.fillStyle = '#ffd27a'; c.fillRect(250, 80, 120, 90); c.fillRect(1230, 80, 120, 90); c.fillStyle = '#3b2230'; c.fillRect(306, 80, 8, 90); c.fillRect(1286, 80, 8, 90);
  g = c.createLinearGradient(0, 200, 0, H); g.addColorStop(0, '#6d4a2f'); g.addColorStop(1, '#a8743f'); c.fillStyle = g; c.fillRect(0, 200, L, H - 200);
  c.strokeStyle = 'rgba(40,20,10,.28)'; c.lineWidth = 4; for (let y = 200, p = 40; y < H; y += p, p += 14) { c.beginPath(); c.moveTo(0, y); c.lineTo(L, y); c.stroke(); }
  c.strokeStyle = 'rgba(255,220,130,.35)'; c.lineWidth = 5; for (let i = 0; i < 150; i++) { const x = (i * 397) % L, y = 230 + (i * 211) % (H - 250), a = i * 1.7; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * 26, y + Math.sin(a) * 9); c.stroke(); }
  g = c.createRadialGradient(420, 300, 60, 420, 420, 900); g.addColorStop(0, 'rgba(255,215,140,.38)'); g.addColorStop(1, 'rgba(20,8,30,.42)'); c.fillStyle = g; c.fillRect(0, 0, L, H);
}
function etoile(c, r, clair, sombre) {
  c.beginPath(); for (let i = 0; i < 10; i++) { const a = -1.571 + i * 0.6283, k = i % 2 ? r * 0.48 : r; c.lineTo(Math.cos(a) * k, Math.sin(a) * k); } c.closePath();
  c.lineJoin = 'round'; c.lineWidth = r * 0.3; c.strokeStyle = sombre; c.stroke(); c.fillStyle = clair; c.fill(); c.fillStyle = 'rgba(255,255,255,.6)'; c.beginPath(); c.arc(-r * 0.2, -r * 0.25, r * 0.16, 0, 7); c.fill();
}
function citrouille(c, t) {
  const presse = t < 1300, k = 1 + (presse ? 0.12 * Math.sin(t / 45) : 0); // elle gonfle et rougit avant d'exploser : on peut la lire
  c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(0, 34, 46, 14, 0, 0, 7); c.fill(); if (presse) { c.strokeStyle = 'rgba(255,60,40,.75)'; c.lineWidth = 6; c.setLineDash([18, 14]); c.beginPath(); c.arc(0, 0, 170, 0, 7); c.stroke(); c.setLineDash([]); }
  c.scale(k, k); c.fillStyle = presse ? '#ff4a24' : '#f08a24'; [-24, 24, 0].forEach((x) => { c.beginPath(); c.ellipse(x, 0, 24, 34, 0, 0, 7); c.fill(); }); c.fillStyle = '#4c7a35'; c.fillRect(-5, -48, 10, 18);
  c.fillStyle = '#2a0f08'; c.beginPath(); c.moveTo(-20, -4); c.lineTo(-6, -4); c.lineTo(-13, -17); c.moveTo(20, -4); c.lineTo(6, -4); c.lineTo(13, -17); c.fill(); c.fillRect(-16, 8, 32, 7);
}
function terrain(vue, kit) {
  // Les nouveautés depuis la dernière vue deviennent des étincelles et des sons.
  for (const id in vue.v) { const o = vue.v[id], cle = id + '-' + vue.points[id] + '-' + o[5]; if (o[5]) kit.eclat('boum' + id + o[5], o[0], o[1], { couleur: '#ff5a2e', texte: '−4', n: 22 }); if (vue.points[id]) kit.eclat('pris' + cle, o[0], o[1] - 40, { couleur: '#ffd84d', n: 9 }); }
  return kit.toile('grange', L, H, (c) => {
    c.clearRect(0, 0, L, H); c.drawImage(kit.calque('grange', L, H, decor), 0, 0, L, H);
    const t = performance.now(), objets = [];
    vue.etoiles.forEach((o) => objets.push([o[2], () => { c.save(); c.translate(o[1], o[2]); c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(0, 34, 26, 9, 0, 0, 7); c.fill(); c.translate(0, Math.sin(t / 260 + o[0]) * 7); etoile(c, o[3] ? 40 : 28, o[3] ? '#ffe14d' : '#fff3b8', o[3] ? '#c46a00' : '#b08a3c'); c.restore(); }]));
    vue.bombes.forEach((b) => objets.push([b[2], () => { c.save(); c.translate(b[1], b[2]); citrouille(c, b[3]); c.restore(); }]));
    for (const id in vue.v) { const o = vue.v[id], x = kit.doux(id + 'x', o[0], 300), y = kit.doux(id + 'y', o[1], 300); objets.push([y, () => kit.perso(c, id, x, y, 88, { marche: !!(o[3] || o[4]) && !o[2], regard: Math.atan2(o[4], o[3]), etourdi: !!o[2] })]); }
    objets.sort((a, b) => a[0] - b[0]).forEach((o) => o[1]()); // le plus proche passe devant
    kit.effets(c);
  });
}
function telephone(vue, kit) {
  const h = kit.h, moi = vue.v[kit.moi], chocs = moi ? moi[5] : 0;
  if (chocs) { kit.cri('explosion', chocs); kit.vibrer(300, 'choc' + chocs); } if (vue.points[kit.moi]) kit.son('bien', 'p' + vue.points[kit.moi]);
  if (vue.bilan) { kit.vibrer(120, 'bilan'); return kit.bilan(vue.bilan); }
  return h('div.colonne', {}, kit.temps(vue.reste, vue.total), h('div.ligne', {}, h('b', {}, moi && moi[2] ? 'Sonné !' : 'Attrape les étoiles, fuis les citrouilles'), h('span.score', {}, '⭐ ' + (vue.points[kit.moi] || 0))),
    kit.social ? null : terrain(vue, kit), vue.phase === 'depart' ? kit.depart(vue.reste) : null, h('div.zone', {}, kit.manche('pilote', (x, y) => ({ type: 'cap', x, y }), { flottant: true })));
}
function tele(vue, kit) {
  const h = kit.h; if (vue.folie) kit.cri('hurlement', 'folie');
  if (vue.bilan) { kit.son('fin', 'fin'); return kit.bilan(vue.bilan); }
  const tete = Math.max(1, ...kit.joueurs.map((j) => vue.points[j.id] || 0));
  // Le terrain va d'un bord à l'autre ; le temps et les scores se posent en haut, sur le mur, où personne ne marche.
  return h('div.plein', {}, terrain(vue, kit), vue.phase === 'depart' ? kit.depart(vue.reste) : null, h('div.haut', {}, kit.temps(vue.reste, vue.total), h('div.ligne', {}, kit.joueurs.map((j) => h('div.ligne.puce' + (vue.points[j.id] === tete ? '.meneur' : ''), {}, kit.pion(j.id), h('b', {}, j.nom + ' ' + (vue.points[j.id] || 0)))))));
}
function ecran(vue, kit) { return kit.tele ? tele(vue, kit) : telephone(vue, kit); }
