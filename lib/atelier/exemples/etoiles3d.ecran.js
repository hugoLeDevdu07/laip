// La même partie que « etoiles », en 3D. Le serveur compte en 1600 × 900 ; le monde fait 26,7 × 15 mètres : M passe de l'un à l'autre.
const M = (x, y) => [(x - 800) / 60, (y - 450) / 60];
function hasard(i) { const x = Math.sin(i * 127.1) * 43758.5; return x - Math.floor(x); }
// Construit une fois : le lieu, ses trois plans, sa lumière. Rien de tout ça ne se refait à chaque image.
function monter(s) {
  const T = s.THREE; s.lumiere({ ciel: '#2a1c4a', sol: '#a8744a', soleil: '#ffe2b0', force: 2.8, brume: 70, zone: 20 });
  const sol = s.forme(new T.PlaneGeometry(80, 60), '#b07a48'); sol.rotation.x = -Math.PI / 2; s.scene.add(sol);
  for (let i = 0; i < 9; i++) s.poser(s.bloc(27, 0.04, 0.05, '#5d3a1f'), 0, 0.02, -7 + i * 1.75); // les lames du plancher
  s.poser(s.bloc(30, 5, 0.5, '#9a5a52'), 0, 2.5, -9); [-8, 8].forEach((x) => s.poser(s.bloc(2.4, 1.8, 0.2, '#ffd27a', { lueur: 1.4 }), x, 2.9, -8.7)); // le mur et ses fenêtres
  [-14.6, 14.6].forEach((x) => { s.poser(s.bloc(0.6, 1, 17, '#7a4a30'), x, 0.5, 0); for (let k = 0; k < 4; k++) s.poser(s.cylindre(1, 1, 1.5, '#d9a441'), x * 1.1, 0.75, -6 + k * 4); });
  const brins = []; for (let i = 0; i < 260; i++) brins.push([(hasard(i) - 0.5) * 27, 0.04, (hasard(i + 500) - 0.5) * 15, 0.6 + hasard(i + 900), hasard(i + 300) * 6]); s.semer(new T.BoxGeometry(0.5, 0.03, 0.06), '#f0c860', brins);
  const pts = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.24 : 0.5; pts.push(new T.Vector2(Math.cos(a) * r, -Math.sin(a) * r)); }
  return { etoile: new T.ExtrudeGeometry(new T.Shape(pts), { depth: 0.16, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2 }), objets: {}, gens: {} };
}
// Garde un objet 3D par identifiant : créé à son arrivée, retiré quand il quitte la vue.
function accorder(s, tous, vus, creer) { for (const id in vus) if (!tous[id]) s.scene.add(tous[id] = creer(id)); for (const id in tous) if (!vus[id]) { s.scene.remove(tous[id]); delete tous[id]; } }
function citrouille(s) {
  const g = new s.THREE.Group(); [[-0.28, 0], [0.28, 0], [0, 0.2], [0, -0.2]].forEach((q) => { const b = s.boule(0.48, '#ff7a1e', { brille: true }); b.position.set(q[0], 0.45, q[1]); g.add(b); }); const t = s.cylindre(0.06, 0.1, 0.35, '#4c7a35'); t.position.y = 1; g.add(t);
  const r = s.forme(new s.THREE.RingGeometry(2.7, 2.85, 40), '#ff3c28', { lueur: 1.5 }); r.rotation.x = -Math.PI / 2; r.position.y = 0.05; g.add(r); g.alerte = r; return g;
}
function animer(vue, kit) {
  return (o, s, dt) => {
    const vus = {}; vue.etoiles.forEach((e) => { vus['e' + e[0]] = e; }); vue.bombes.forEach((b) => { vus['b' + b[0]] = b; });
    accorder(s, o.objets, vus, (id) => { if (id[0] === 'b') return citrouille(s); const g = new s.THREE.Group(), m = s.forme(o.etoile, vus[id][3] ? '#ffb300' : '#ffe98a', { brille: true, lueur: 0.5 }); m.scale.setScalar(vus[id][3] ? 1.5 : 1); g.add(m); return g; });
    for (const id in vus) { const p = M(vus[id][1], vus[id][2]), g = o.objets[id]; if (id[0] === 'e') { g.position.set(p[0], 0.9 + Math.sin(s.t * 4 + p[0]) * 0.12, p[1]); g.rotation.y = Math.sin(s.t * 2 + p[1]) * 0.7; } else { const presse = vus[id][3] < 1300; g.position.set(p[0], 0, p[1]); g.scale.setScalar(presse ? 1 + 0.12 * Math.sin(s.t * 22) : 1); g.alerte.visible = presse; } }
    accorder(s, o.gens, vue.v, (id) => s.perso(id, { taille: 1.35 }));
    for (const id in vue.v) {
      const v = vue.v[id], p = M(v[0], v[1]), x = kit.doux(id + 'x', p[0], 5), z = kit.doux(id + 'z', p[1], 5), g = o.gens[id], avance = v[3] || v[4]; g.position.set(x, 0, z); if (avance) g.rotation.y += Math.atan2(Math.sin(Math.atan2(v[3], v[4]) - g.rotation.y), Math.cos(Math.atan2(v[3], v[4]) - g.rotation.y)) * Math.min(1, dt * 12);
      g.bouger(s.t, { marche: avance && !v[2], etourdi: !!v[2] }); if (v[5]) { s.gerbe('boum' + id + v[5], x, 0.6, z, { couleur: '#ff5a2e', n: 40 }); s.secouer('boum' + id + v[5], 0.5); } if (vue.points[id]) s.gerbe('pris' + id + vue.points[id], x, 1, z, { couleur: '#ffd84d' });
    }
    // La télé voit toute la grange ; le téléphone, vertical, suit son joueur de près.
    const moi = vue.v[kit.moi]; if (kit.tele || !moi) { s.camera.position.set(0, 14.5, 13.5); s.camera.lookAt(0, 0, 0.8); } else { const p = M(moi[0], moi[1]); s.suivre(kit.doux('cx', p[0], 5), 0, kit.doux('cz', p[1], 5), { angle: Math.PI, recul: 6, hauteur: 5.5, avance: 1.5 }, dt); }
  };
}
const monde = (vue, kit) => kit.scene3d('grange', kit.tele ? 1600 : 900, 900, monter, animer(vue, kit));
function telephone(vue, kit) {
  const h = kit.h, moi = vue.v[kit.moi], chocs = moi ? moi[5] : 0; if (chocs) { kit.cri('explosion', chocs); kit.vibrer(300, 'choc' + chocs); } if (vue.points[kit.moi]) kit.son('bien', 'p' + vue.points[kit.moi]);
  if (vue.bilan) { kit.vibrer(120, 'bilan'); return kit.bilan(vue.bilan); }
  return h('div.colonne', {}, kit.temps(vue.reste, vue.total), h('div.ligne', {}, h('b', {}, moi && moi[2] ? 'Sonné !' : 'Attrape les étoiles, fuis les citrouilles'), h('span.score', {}, '⭐ ' + (vue.points[kit.moi] || 0))),
    kit.social ? null : h('div.vue3d', {}, monde(vue, kit)), vue.phase === 'depart' ? kit.depart(vue.reste) : null, h('div.zone', {}, kit.manche('pilote', (x, y) => ({ type: 'cap', x, y }), { flottant: true })));
}
function tele(vue, kit) {
  const h = kit.h; if (vue.folie) kit.cri('hurlement', 'folie'); if (vue.bilan) { kit.son('fin', 'fin'); return kit.bilan(vue.bilan); }
  return h('div.plein', {}, monde(vue, kit), vue.phase === 'depart' ? kit.depart(vue.reste) : null, h('div.haut', {}, kit.temps(vue.reste, vue.total), h('div.ligne', {}, kit.joueurs.map((j) => h('div.ligne.puce', {}, kit.pion(j.id), h('b', {}, j.nom + ' ' + (vue.points[j.id] || 0)))))));
}
function ecran(vue, kit) { return kit.tele ? tele(vue, kit) : telephone(vue, kit); }
