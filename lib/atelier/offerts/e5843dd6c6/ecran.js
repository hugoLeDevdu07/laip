// PLUME CONTRE GOMME : une salle de classe d'autrefois, peinte une fois, où deux pupitres s'affrontent.
const PLUME = '#2f5fb3', GOMME = '#d6557d', OR = '#d9a62e', GRIS = '#9aa0a6';
const EQC = { plume: PLUME, gomme: GOMME }, EQN = { plume: 'Plume', gomme: 'Gomme' }, EQE = { plume: '✏️', gomme: '🧽' };
// [clé, nom, questions, durée indicative] : les mêmes chiffres que la table NB de la logique.
const DUR = [['courte', 'Courte', '8 questions', '3½ à 4½ min'], ['moyenne', 'Moyenne', '10 questions', '4½ à 5½ min'], ['longue', 'Longue', '12 questions', '5½ à 6½ min']];
function nomEq(vue, t) { return (vue.nomsEq && vue.nomsEq[t]) || EQN[t]; }
function sousTxt(vue) { return vue.sousTotal > 1 && ['lecture', 'question', 'nombre', 'frise', 'carte', 'revele'].indexOf(vue.phase) >= 0 ? ' ' + vue.sous + '/' + vue.sousTotal : ''; }
const LET = ['A', 'B', 'C', 'D'], MISE = { prudent: '🛡️ Prudent', sur: '🔥 Sûr', audacieux: '🔥 Audacieux' };
const W = 1600, H = 900, CX = 300, CY = 272, CW = 1000, CH = 486;
const ENCRE = '#2b2a33', PAPIER = '#fffdf5', CRAIE = 'rgba(250,250,238,0.93)', ARDOISE = '#2c473a';
const MAIN = '"Segoe Print", "Bradley Hand", "Comic Sans MS", cursive', SANS = '"Trebuchet MS", "Segoe UI", Arial, sans-serif';
const COSL = Math.cos(46.5 * Math.PI / 180), KP = 1000 / (15.1 * COSL);
const S = { vus: {}, horl: {}, cache: {}, nc: 0, n: 0, col: null, choc: { f: 0, t0: 0, dem: 0 }, loc: {},
  pave: { eid: -1, txt: '', envoi: null }, fr: { fid: -1, o: [], tap: -1, tt: 0, neuf: false }, pun: { lid: -1, p: null, drag: false } };

// ---------- outils ----------
function une(cle) { if (S.vus[cle]) return false; S.vus[cle] = true; return true; }
function depuis(cle, t) { if (!(cle in S.horl)) S.horl[cle] = t; return t - S.horl[cle]; }
function hasard(n) { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
function fmtN(x) { const t = Math.round(x * 1000) / 1000, s = String(Math.abs(t)).split('.'); return (t < 0 ? '−' : '') + s[0].replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f') + (s[1] ? ',' + s[1] : ''); }
function signe(p) { return (p > 0 ? '+' : '') + fmtN(p); }
function noms(ids, kit) { return ids.map((id) => kit.nom(id)).join(', '); }
function police(c, t, p, f) { c.font = (p || 700) + ' ' + Math.round(t) + 'px ' + (f || SANS); }
function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
function disc(c, x, y, r) { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); }
function memo(k, f) {
  if (k in S.cache) return S.cache[k];
  if (S.nc > 800) { S.cache = {}; S.nc = 0; }
  const v = f(); S.cache[k] = v; S.nc++; return v;
}
function couper(c, txt, maxW) {
  return memo(c.font + '|' + maxW + '|' + txt, () => {
    const res = []; let cur = '';
    String(txt).split(' ').forEach((m) => { const t = cur ? cur + ' ' + m : m; if (cur && c.measureText(t).width > maxW) { res.push(cur); cur = m; } else cur = t; });
    if (cur) res.push(cur); return res;
  });
}
function raccourcir(c, txt, maxW) {
  return memo('r|' + c.font + '|' + maxW + '|' + txt, () => {
    let s = String(txt); if (c.measureText(s).width <= maxW) return s;
    while (s.length > 1 && c.measureText(s + '…').width > maxW) s = s.slice(0, -1); return s + '…';
  });
}
// Un nom trop long rapetisse d'abord jusqu'à « mini » ; il n'est raccourci qu'en tout dernier recours.
function ajuster(c, txt, maxW, t, mini, poids) {
  const s = memo('a|' + poids + '|' + t + '|' + mini + '|' + maxW + '|' + txt, () => {
    let z = t; police(c, z, poids);
    while (z > mini && c.measureText(String(txt)).width > maxW) { z--; police(c, z, poids); }
    return z;
  });
  police(c, s, poids); return raccourcir(c, txt, maxW);
}
// Un nom long rapetisse jusqu'à « mini », puis passe sur deux lignes (coupé à l'espace ou au trait d'union,
// au plus « t2 »), puis rapetisse encore jusqu'à 12 ; les points de suspension sont le tout dernier recours.
function nomLignes(c, txt, maxW, t, mini, t2, poids) {
  const s = String(txt);
  return memo('n|' + poids + '|' + t + '|' + mini + '|' + t2 + '|' + maxW + '|' + s, () => {
    for (let z = t; z >= mini; z--) { police(c, z, poids); if (c.measureText(s).width <= maxW) return { z: z, l: [s] }; }
    const coupes = [];
    for (let i = 1; i < s.length - 1; i++) {
      if (s[i] === ' ') coupes.push([s.slice(0, i), s.slice(i + 1)]);
      else if (s[i - 1] === '-') coupes.push([s.slice(0, i), s.slice(i)]);
    }
    for (let z = mini - 1; z >= 12; z--) {
      police(c, z, poids);
      if (c.measureText(s).width <= maxW) return { z: z, l: [s] };
      if (z <= t2) {
        let best = null, bw = 1e9;
        coupes.forEach((p) => { const w = Math.max(c.measureText(p[0]).width, c.measureText(p[1]).width); if (w < bw) { bw = w; best = p; } });
        if (best && bw <= maxW) return { z: z, l: best };
      }
    }
    police(c, 12, poids); let r = s;
    while (r.length > 1 && c.measureText(r + '…').width > maxW) r = r.slice(0, -1);
    return { z: 12, l: [r + '…'] };
  });
}
function nomEcrit(c, txt, x, y, maxW, t, mini, t2, poids, align, coul) {
  const N = nomLignes(c, txt, maxW, t, mini, t2, poids), lz = N.z * 1.06;
  police(c, N.z, poids); c.fillStyle = coul; c.textAlign = align; c.textBaseline = 'middle';
  N.l.forEach((l, i) => c.fillText(l, x, y + (i - (N.l.length - 1) / 2) * lz));
}
function ecrire(c, txt, x, y, maxW, taille, maxL, o) {
  o = o || {}; let t = taille, l;
  for (;;) { police(c, t, o.poids, o.fam); l = couper(c, txt, maxW); if (l.length <= maxL || t <= 18) break; t -= 3; }
  const lh = t * 1.16, y0 = y - (l.length - 1) * lh / 2;
  c.textAlign = o.align || 'center'; c.textBaseline = 'middle';
  l.forEach((s, i) => c.fillText(s, x, y0 + i * lh));
}
function texte(c, s, x, y, t, coul, o) { o = o || {}; police(c, t, o.poids, o.fam); c.fillStyle = coul; c.textAlign = o.align || 'center'; c.textBaseline = 'middle'; c.fillText(s, x, y); }
function etoile(c, x, y, r) { c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); }

// ---------- petits objets dessinés ----------
function jeton(c, kit, id, x, y, r) {
  const j = kit.joueur(id);
  c.fillStyle = 'rgba(0,0,0,0.2)'; disc(c, x + 2, y + 3, r); c.fill();
  c.fillStyle = j ? j.couleur : GRIS; disc(c, x, y, r); c.fill();
  c.strokeStyle = '#fff'; c.lineWidth = Math.max(2, r / 6); c.stroke();
  texte(c, j ? j.emoji : '?', x, y + 1, r * 1.15, '#000', { poids: 400 });
}
function punaise(c, x, y, coul, r) {
  c.fillStyle = 'rgba(0,0,0,0.25)'; c.beginPath(); c.ellipse(x + r * 0.6, y + r * 0.3, r * 0.8, r * 0.35, 0, 0, 7); c.fill();
  c.strokeStyle = '#555'; c.lineWidth = r * 0.22; c.beginPath(); c.moveTo(x, y); c.lineTo(x - r * 0.3, y - r * 1.4); c.stroke();
  c.fillStyle = coul; disc(c, x - r * 0.4, y - r * 1.7, r); c.fill(); c.strokeStyle = 'rgba(0,0,0,0.45)'; c.lineWidth = r * 0.15; c.stroke();
  c.fillStyle = 'rgba(255,255,255,0.6)'; disc(c, x - r * 0.7, y - r * 2, r * 0.32); c.fill();
}
function piece(c, x, y, r) {
  c.fillStyle = '#a77a12'; disc(c, x, y + 3, r); c.fill(); c.fillStyle = '#f0c548'; disc(c, x, y, r); c.fill();
  c.strokeStyle = '#a77a12'; c.lineWidth = 3; disc(c, x, y, r * 0.72); c.stroke(); texte(c, '1', x, y + 1, r * 1.1, '#7a5508', { poids: 900 });
}
function cadenas(c, x, y, k) {
  c.save(); c.translate(x, y); c.scale(k, k);
  c.strokeStyle = '#6c7278'; c.lineWidth = 7; c.beginPath(); c.moveTo(-15, 0); c.lineTo(-15, -14); c.arc(0, -14, 15, Math.PI, 0); c.lineTo(15, 0); c.stroke();
  c.fillStyle = '#b9bec4'; rr(c, -24, -4, 48, 38, 7); c.fill(); c.strokeStyle = '#555b61'; c.lineWidth = 3; c.stroke();
  c.fillStyle = '#dde1e6'; c.fillRect(-20, 0, 40, 7); c.fillStyle = '#3a3f44'; disc(c, 0, 12, 5); c.fill(); c.fillRect(-2, 12, 4, 12);
  c.restore();
}
function sceau(c, x, y, r, rot) {
  c.save(); c.translate(x, y); c.rotate(rot || 0);
  c.fillStyle = 'rgba(80,50,0,0.25)'; disc(c, 4, 6, r); c.fill();
  for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; c.fillStyle = OR; disc(c, Math.cos(a) * r, Math.sin(a) * r, r * 0.17); c.fill(); }
  c.fillStyle = OR; disc(c, 0, 0, r); c.fill(); c.strokeStyle = '#f7dc8b'; c.lineWidth = r * 0.08; disc(c, 0, 0, r * 0.8); c.stroke();
  texte(c, '×2', 0, 2, r * 0.9, '#5a3d06', { poids: 900 }); c.restore();
}
function tampon(c, x, y, txt, coul, rot, taille, maxW) {
  c.save(); c.translate(x, y); c.rotate(rot); police(c, taille, 900);
  let w = c.measureText(txt).width + taille; if (maxW && w > maxW) { taille *= maxW / w; police(c, taille, 900); w = maxW; }
  c.strokeStyle = coul; c.lineWidth = taille / 8; rr(c, -w / 2, -taille * 0.72, w, taille * 1.44, taille * 0.3); c.stroke();
  c.fillStyle = coul; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, 0, 2); c.restore();
}
function coche(c, x, y, coul) {
  c.fillStyle = '#fff'; disc(c, x, y, 19); c.fill(); c.strokeStyle = coul; c.lineWidth = 6; c.lineCap = 'round';
  c.beginPath(); c.moveTo(x - 9, y); c.lineTo(x - 2, y + 7); c.lineTo(x + 10, y - 8); c.stroke();
}
function croix(c, x, y, coul) {
  c.fillStyle = '#fff'; disc(c, x, y, 19); c.fill(); c.strokeStyle = coul; c.lineWidth = 6; c.lineCap = 'round';
  c.beginPath(); c.moveTo(x - 8, y - 8); c.lineTo(x + 8, y + 8); c.moveTo(x + 8, y - 8); c.lineTo(x - 8, y + 8); c.stroke();
}
function bandit(c, x, y, k, t) {
  c.save(); c.translate(x, y); c.scale(k, k); c.rotate(Math.sin(t / 700) * 0.04);
  c.strokeStyle = CRAIE; c.fillStyle = CRAIE; c.lineWidth = 5; c.lineCap = 'round'; c.lineJoin = 'round';
  c.beginPath(); c.moveTo(-52, 112); c.quadraticCurveTo(-48, 20, 0, 14); c.quadraticCurveTo(48, 20, 52, 112); c.stroke();
  disc(c, 0, -26, 36); c.stroke();
  c.beginPath(); c.moveTo(-40, -38); c.lineTo(40, -38); c.lineTo(37, -17); c.lineTo(-37, -17); c.closePath(); c.fill();
  c.fillStyle = ARDOISE; c.beginPath(); c.ellipse(-14, -27, 8, 5, 0, 0, 7); c.ellipse(14, -27, 8, 5, 0, 0, 7); c.fill();
  c.beginPath(); c.moveTo(40, -30); c.lineTo(60, -18); c.moveTo(40, -30); c.lineTo(62, -38); c.moveTo(30, 40); c.lineTo(62, 56); c.stroke();
  c.beginPath(); c.ellipse(74, 84, 30, 34, 0, 0, 7); c.stroke(); c.beginPath(); c.moveTo(60, 50); c.lineTo(88, 50); c.stroke();
  texte(c, '1', 74, 88, 34, CRAIE, { fam: MAIN }); c.restore();
}

// ---------- la classe, peinte une fois ----------
function fenetre(c, nuit, fin) {
  const x = 40, y = 70, w = 210, h = 270;
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, nuit ? '#141d3a' : fin ? '#f0a052' : '#a9d3ef'); g.addColorStop(1, nuit ? '#2e3f69' : fin ? '#fbe0a0' : '#eef4df');
  c.fillStyle = g; c.fillRect(x, y, w, h);
  if (nuit) { c.fillStyle = '#f2f0d8'; disc(c, x + 150, y + 70, 20); c.fill(); for (let i = 0; i < 9; i++) { disc(c, x + 10 + hasard(i) * 190, y + 10 + hasard(i + 4) * 120, 2); c.fill(); } }
  else { c.fillStyle = fin ? 'rgba(255,230,150,0.8)' : 'rgba(255,255,230,0.8)'; disc(c, x + 60, y + 60, fin ? 34 : 22); c.fill(); }
  c.fillStyle = nuit ? '#0e1428' : fin ? '#a8643a' : '#98afc0';
  c.beginPath(); c.moveTo(x, y + h); for (let i = 0; i <= 6; i++) { c.lineTo(x + i * 35, y + h - 70 - hasard(i) * 40); c.lineTo(x + i * 35 + 18, y + h - 90 - hasard(i + 2) * 30); } c.lineTo(x + w, y + h); c.fill();
  c.fillStyle = nuit ? '#142019' : fin ? '#6f7a3a' : '#6e9a5a';
  disc(c, x + 45, y + h - 50, 44); c.fill(); disc(c, x + 90, y + h - 72, 34); c.fill(); disc(c, x + 175, y + h - 40, 38); c.fill();
  c.strokeStyle = '#efe7d3'; c.lineWidth = 12; c.strokeRect(x, y, w, h); c.lineWidth = 7;
  c.beginPath(); c.moveTo(x + w / 2, y); c.lineTo(x + w / 2, y + h); c.moveTo(x, y + h * 0.45); c.lineTo(x + w, y + h * 0.45); c.stroke();
  c.fillStyle = '#e3d8bf'; c.fillRect(x - 14, y + h, w + 28, 14);
  if (nuit) {
    c.fillStyle = '#4b5a46'; c.fillRect(x - 6, y - 6, w * 0.4, h + 12); c.fillRect(x + w * 0.6 + 6, y - 6, w * 0.4, h + 12);
    c.strokeStyle = 'rgba(0,0,0,0.3)'; c.lineWidth = 3; for (let ly = y + 10; ly < y + h; ly += 18) { c.beginPath(); c.moveTo(x, ly); c.lineTo(x + w * 0.38, ly); c.moveTo(x + w * 0.62 + 8, ly); c.lineTo(x + w, ly); c.stroke(); }
  }
  c.fillStyle = nuit ? 'rgba(160,185,255,0.13)' : fin ? 'rgba(255,200,110,0.2)' : 'rgba(255,244,200,0.22)';
  c.beginPath();
  if (nuit) { c.moveTo(x + w * 0.4, y + h); c.lineTo(x + w * 0.6, y + h); c.lineTo(620, H); c.lineTo(420, H); }
  else { c.moveTo(x, y + h); c.lineTo(x + w, y + h); c.lineTo(880, H); c.lineTo(180, H); }
  c.fill();
}
function tableau(c, nuit, fin, titre) {
  c.fillStyle = 'rgba(40,25,10,0.3)'; c.fillRect(458, 32, 704, 250);
  c.fillStyle = '#6b4426'; rr(c, 446, 20, 708, 252, 10); c.fill();
  c.fillStyle = nuit ? '#1f3229' : ARDOISE; c.fillRect(462, 36, 676, 220);
  for (let i = 0; i < 16; i++) { c.fillStyle = 'rgba(255,255,255,0.035)'; c.beginPath(); c.ellipse(480 + hasard(i) * 640, 50 + hasard(i + 9) * 190, 40 + hasard(i + 3) * 70, 12 + hasard(i + 5) * 16, hasard(i + 7) - 0.5, 0, 7); c.fill(); }
  // Sous la bande du haut de la télé (titre et temps) : rien n'est coupé. Le tampon ×2 et le bandit gardent leur place.
  if (!fin) texte(c, '2 + 2 = 4', 490, 138, 28, 'rgba(250,250,240,0.35)', { fam: MAIN, align: 'left' });
  if (!nuit) texte(c, 'Leçon du jour', 1110, 138, 28, 'rgba(250,250,240,0.35)', { fam: MAIN, align: 'right' });
  texte(c, titre, 800, 214, 54, CRAIE, { fam: MAIN });
  c.strokeStyle = 'rgba(250,250,238,0.6)'; c.lineWidth = 4; c.beginPath(); for (let x = 620; x <= 980; x += 20) c.lineTo(x, 248 + Math.sin(x / 14) * 3); c.stroke();
  c.fillStyle = '#583820'; c.fillRect(436, 270, 728, 14);
  c.fillStyle = '#f4f1e4'; c.fillRect(560, 262, 34, 8); c.fillRect(612, 263, 22, 7);
  c.fillStyle = '#7a4d2b'; rr(c, 980, 252, 72, 10, 3); c.fill(); c.fillStyle = GOMME; rr(c, 980, 260, 72, 12, 3); c.fill();
  c.strokeStyle = PLUME; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.moveTo(700, 266); c.lineTo(800, 262); c.stroke();
  if (nuit) bandit(c, 1070, 150, 0.7, 0);
  if (fin) sceau(c, 528, 200, 46, -0.15);
}
function carteMurale(c, ouverte, carte) {
  const x = 1340, w = 230, y = 176;
  c.strokeStyle = '#5a3920'; c.lineWidth = 3; c.beginPath(); c.moveTo(x + 20, y); c.lineTo(x + w / 2, y - 34); c.lineTo(x + w - 20, y); c.stroke();
  c.fillStyle = '#7a4d2b'; c.fillRect(x - 10, y - 6, w + 20, 12);
  if (!ouverte) {
    c.fillStyle = '#efe4c6'; rr(c, x, y + 6, w, 28, 14); c.fill(); c.fillStyle = 'rgba(120,90,50,0.25)'; c.fillRect(x + 6, y + 24, w - 12, 8);
    c.strokeStyle = '#b5452e'; c.lineWidth = 4; c.beginPath(); c.moveTo(x + w / 2, y + 34); c.lineTo(x + w / 2, y + 80); c.stroke(); c.fillStyle = '#b5452e'; disc(c, x + w / 2, y + 84, 7); c.fill();
    return;
  }
  const h = 165;
  c.fillStyle = 'rgba(40,25,10,0.25)'; c.fillRect(x + 8, y + 12, w, h); c.fillStyle = '#cfe2e6'; c.fillRect(x, y + 6, w, h);
  if (carte) {
    const sc = Math.min(w / 1000, h / carte.hauteur) * 0.92;
    c.save(); c.translate(x + (w - 1000 * sc) / 2, y + 6 + (h - carte.hauteur * sc) / 2); c.scale(sc, sc);
    [carte.contour, carte.corse].forEach((pts) => { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); c.fillStyle = '#f0e2bf'; c.fill(); c.strokeStyle = '#5a4a3a'; c.lineWidth = 9; c.stroke(); });
    c.restore();
  }
  c.fillStyle = '#7a4d2b'; c.fillRect(x - 6, y + h + 4, w + 12, 10);
}
function fanion(c, x, eq, nom) {
  c.strokeStyle = '#5a3920'; c.lineWidth = 3; c.beginPath(); c.moveTo(x - 70, 362); c.lineTo(x, 340); c.lineTo(x + 70, 362); c.stroke();
  c.fillStyle = 'rgba(40,25,10,0.25)'; rr(c, x - 104, 367, 220, 44, 10); c.fill();
  c.fillStyle = EQC[eq]; rr(c, x - 110, 362, 220, 44, 10); c.fill();
  const s = ajuster(c, EQE[eq] + ' ' + (nom || EQN[eq]), 200, 30, 12, 900);
  c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, x, 386);
}
function parquet(c, y0, larg, haut) {
  for (let r = 0; y0 + r * 34 < haut; r++) {
    const y = y0 + r * 34; let x = -hasard(r) * 220, k = 0;
    while (x < larg) { const w = 190 + hasard(r * 31 + k) * 160; c.fillStyle = hasard(r * 7 + k * 3) > 0.5 ? '#b88a5b' : '#a87a4d'; c.fillRect(x, y, w, 34); c.fillStyle = 'rgba(60,30,10,0.35)'; c.fillRect(x, y, 3, 34); x += w; k++; }
    c.fillStyle = 'rgba(60,30,10,0.4)'; c.fillRect(0, y, larg, 2);
  }
}
function peindre(c, decor, titre, carte, noms) {
  noms = noms || EQN;
  const nuit = decor === 'nuit', fin = decor === 'finale';
  let g = c.createLinearGradient(0, 0, W, 0);
  g.addColorStop(0, nuit ? '#6f7d99' : fin ? '#f7e4b4' : '#f4ecd9'); g.addColorStop(1, nuit ? '#434d66' : fin ? '#dfc08a' : '#d9ccae');
  c.fillStyle = g; c.fillRect(0, 0, W, 622);
  c.fillStyle = 'rgba(110,80,40,0.05)'; for (let x = 0; x < W; x += 48) c.fillRect(x, 0, 18, 470);
  c.fillStyle = '#986840'; c.fillRect(0, 470, W, 140); c.fillStyle = '#bb8653'; c.fillRect(0, 466, W, 12);
  c.lineWidth = 3;
  for (let x = 24; x < W; x += 158) { c.strokeStyle = 'rgba(55,28,10,0.45)'; c.strokeRect(x, 496, 128, 96); c.strokeStyle = 'rgba(255,225,180,0.22)'; c.strokeRect(x + 4, 500, 128, 96); }
  c.fillStyle = '#5b3a1f'; c.fillRect(0, 606, W, 16);
  parquet(c, 622, W, H);
  g = c.createLinearGradient(0, 622, 0, H); g.addColorStop(0, 'rgba(40,20,5,0.25)'); g.addColorStop(0.3, 'rgba(40,20,5,0)'); g.addColorStop(1, 'rgba(40,20,5,0.3)');
  c.fillStyle = g; c.fillRect(0, 622, W, H - 622);
  fenetre(c, nuit, fin); tableau(c, nuit, fin, titre);
  c.fillStyle = '#5b3a1f'; disc(c, 1235, 215, 44); c.fill(); c.fillStyle = '#fbf6e8'; disc(c, 1235, 215, 36); c.fill();
  c.fillStyle = ENCRE; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; disc(c, 1235 + Math.sin(a) * 29, 215 - Math.cos(a) * 29, i % 3 ? 2 : 3.5); c.fill(); }
  carteMurale(c, decor === 'carte', carte);
  fanion(c, 150, 'plume', noms.plume); fanion(c, 1450, 'gomme', noms.gomme);
  g = c.createLinearGradient(0, 0, W, 0);
  g.addColorStop(0, nuit ? 'rgba(120,150,255,0.10)' : 'rgba(255,245,215,0.20)'); g.addColorStop(0.5, 'rgba(255,245,215,0)'); g.addColorStop(1, 'rgba(30,15,0,0.14)');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  if (nuit) { c.fillStyle = 'rgba(20,35,95,0.3)'; c.fillRect(0, 0, W, H); }
  if (fin) { c.fillStyle = 'rgba(255,190,70,0.08)'; c.fillRect(0, 0, W, H); }
}
function peindrePapier(c) {
  c.fillStyle = PAPIER; rr(c, 0, 0, CW, CH, 14); c.fill();
  c.strokeStyle = 'rgba(70,110,180,0.14)'; c.lineWidth = 2; c.beginPath(); for (let y = 92; y < CH - 10; y += 40) { c.moveTo(12, y); c.lineTo(CW - 12, y); } c.stroke();
  c.strokeStyle = 'rgba(205,70,70,0.32)'; c.beginPath(); c.moveTo(70, 8); c.lineTo(70, CH - 8); c.stroke();
  for (let i = 0; i < 3; i++) { c.fillStyle = 'rgba(60,40,20,0.13)'; disc(c, 34, CH * (0.25 + i * 0.25), 12); c.fill(); }
  c.strokeStyle = 'rgba(80,60,40,0.35)'; c.lineWidth = 2; rr(c, 1, 1, CW - 2, CH - 2, 14); c.stroke();
  punaise(c, 130, 24, '#c9423a', 11);
}
function peindreFrance(c, carte) {
  const w = carte.largeur, hh = carte.hauteur;
  c.fillStyle = '#cfe3ea'; c.fillRect(0, 0, w, hh);
  c.strokeStyle = 'rgba(40,90,120,0.13)'; c.lineWidth = 3;
  for (let y = 40; y < hh; y += 52) { c.beginPath(); for (let x = 0; x <= w; x += 25) c.lineTo(x, y + Math.sin(x / 45 + y) * 5); c.stroke(); }
  const forme = (pts) => { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); };
  c.save(); c.translate(10, 12); c.fillStyle = 'rgba(30,50,70,0.2)'; forme(carte.contour); c.fill(); forme(carte.corse); c.fill(); c.restore();
  c.fillStyle = '#f4ead0'; forme(carte.contour); c.fill(); forme(carte.corse); c.fill();
  c.strokeStyle = ENCRE; c.lineWidth = 6; c.lineJoin = 'round'; forme(carte.contour); c.stroke(); forme(carte.corse); c.stroke();
  const px = (2.352 + 5.3) * COSL * KP, py = (51.3 - 48.857) * KP;
  c.fillStyle = ENCRE; etoile(c, px, py, 16); c.fill(); texte(c, 'Paris', px + 22, py - 4, 34, ENCRE, { align: 'left', poids: 800 });
  const L = 100 / 111.2 * KP; c.fillStyle = ENCRE; c.fillRect(40, hh - 64, L, 10); texte(c, '100 km', 40 + L / 2, hh - 32, 28, ENCRE);
  texte(c, 'N', 940, 50, 38, ENCRE, { poids: 900 }); c.beginPath(); c.moveTo(940, 76); c.lineTo(928, 110); c.lineTo(952, 110); c.closePath(); c.fill();
}
function peindreMini(c, eq) {
  c.fillStyle = '#f1e8d3'; c.fillRect(0, 0, 600, 440);
  c.fillStyle = '#6b4426'; rr(c, 90, 24, 420, 176, 10); c.fill(); c.fillStyle = ARDOISE; c.fillRect(104, 38, 392, 148);
  texte(c, 'Équipe ' + EQN[eq], 300, 96, 56, CRAIE, { fam: MAIN }); texte(c, EQE[eq], 300, 156, 46, '#000', { poids: 400 });
  c.fillStyle = '#986840'; c.fillRect(0, 250, 600, 92); c.fillStyle = '#bb8653'; c.fillRect(0, 246, 600, 10);
  parquet(c, 342, 600, 440);
  c.strokeStyle = '#5a3920'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, 206); c.quadraticCurveTo(300, 250, 600, 206); c.stroke();
  for (let i = 0; i < 11; i++) { const x = 10 + i * 56, y = 206 + Math.sin((x / 600) * Math.PI) * 22; c.fillStyle = i % 2 ? '#fff' : EQC[eq]; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 40, y + 2); c.lineTo(x + 20, y + 34); c.closePath(); c.fill(); }
  const g = c.createLinearGradient(0, 0, 600, 0); g.addColorStop(0, 'rgba(255,245,215,0.25)'); g.addColorStop(1, 'rgba(30,15,0,0.12)'); c.fillStyle = g; c.fillRect(0, 0, 600, 440);
}

// ---------- les élèves ----------
function places(vue, kit) {
  const res = {}, eqs = { plume: [], gomme: [] };
  kit.joueurs.forEach((j) => { const t = vue.equipes[j.id]; if (t) eqs[t].push(j.id); });
  for (const t of ['plume', 'gomme']) {
    const ids = eqs[t], n = ids.length, cols = n > 3 ? 2 : 1, rows = Math.max(1, Math.ceil(n / cols));
    // Les élèves sont assis : la tête et l'emoji dépassent du pupitre, les rangs restent entre les fanions et la bande du bas.
    // Jusqu'à 7 joueurs dans une équipe (12 à table, écart de 2) : quatre rangs.
    const ys = rows === 1 ? [690] : rows === 2 ? [565, 718] : rows === 3 ? [512, 624, 736] : [484, 568, 652, 736];
    const s = rows === 1 ? 120 : rows === 2 ? 98 : rows === 3 ? 80 : 70, cx = t === 'plume' ? 150 : 1450;
    ids.forEach((id, i) => { res[id] = { x: cols === 1 ? cx : cx + (i % 2 ? 68 : -68), y: ys[Math.floor(i / cols)], s, t }; });
  }
  return res;
}
// Le nom se peint à part (etiquette) : sur la télé, toutes les étiquettes passent après tous les élèves.
function etiquette(c, p, nom) {
  const s = p.s, w = s * 1.32, x = p.x - w / 2, top = p.y - s * 0.44, ft = Math.max(26, s * 0.3), lh = ft * 1.15;
  const N = nomLignes(c, nom, w - 20, ft, 20, Math.min(18, Math.floor(ft * 0.7)), 800), deux = N.l.length > 1, lz = N.z * 1.06, hb = deux ? 2 * lz + 6 : lh;
  c.fillStyle = PAPIER; rr(c, x + 7, top + 18, w - 14, hb, 5); c.fill();
  c.strokeStyle = 'rgba(74,44,20,0.4)'; c.lineWidth = 1.5; c.stroke();
  police(c, N.z, 800); c.fillStyle = ENCRE; c.textAlign = 'center'; c.textBaseline = 'middle';
  N.l.forEach((l, i) => c.fillText(l, p.x, deux ? top + 21 + lz * (i + 0.5) : top + 19 + lh / 2));
}
function pupitre(c, p, nom) {
  const s = p.s, w = s * 1.32, x = p.x - w / 2, top = p.y - s * 0.44, fh = s * 0.62;
  c.fillStyle = 'rgba(50,30,10,0.22)'; c.beginPath(); c.ellipse(p.x, top + fh + 4, w * 0.58, 9, 0, 0, 7); c.fill();
  c.fillStyle = '#c8955c'; c.beginPath(); c.moveTo(x - 6, top); c.lineTo(x + w + 6, top); c.lineTo(x + w, top + 12); c.lineTo(x, top + 12); c.closePath(); c.fill();
  c.fillStyle = '#e2b47a'; c.fillRect(x - 6, top - 3, w + 12, 4);
  c.fillStyle = '#8b5a32'; c.fillRect(x, top + 12, w, fh - 12); c.fillStyle = EQC[p.t]; c.fillRect(x, top + 12, w, 5);
  c.strokeStyle = '#4a2c14'; c.lineWidth = 2.5; c.strokeRect(x, top + 12, w, fh - 12);
  c.fillStyle = '#3a3a48'; c.fillRect(x + w - 26, top - 14, 16, 14); c.fillStyle = EQC[p.t]; c.fillRect(x + w - 24, top - 17, 12, 4);
  if (nom !== null) etiquette(c, p, nom);
}
function persos(c, vue, kit, pl, t) {
  const K = S.col, P = vue.phase, rev = P === 'revele' ? vue.rev : null, prets = vue.prets || [], vole = {};
  if (vue.volRes) vue.volRes.res.forEach((r) => { if (r.res === 'vole') vole[r.vers] = true; });
  const ordre = Object.keys(pl).sort((a, b) => pl[a].y - pl[b].y || pl[a].x - pl[b].x);
  // 1. Les élèves et leurs pupitres, de haut en bas. Plus les rangs sont serrés, plus le saut est petit.
  ordre.forEach((id, i) => {
    const p = pl[id], pts = rev && rev.pts ? rev.pts[id] : undefined, amp = p.s >= 120 ? 16 : p.s >= 98 ? 9 : 4;
    const saut = (vue.bilan && vue.gagnante === p.t) || P === 'equipes' ? Math.abs(Math.sin(t / 260 + i * 0.9)) * amp : 0;
    const etourdi = (rev && vue.etape >= 2 && pts < 0) || (vue.bilan && vole[id]);
    kit.perso(c, id, p.x, p.y - p.s * 0.6 - saut + Math.sin(t / 520 + i * 1.7) * 2, p.s, { marche: saut > 2, regard: p.t === 'plume' ? 0 : Math.PI, etourdi: !!etourdi });
    pupitre(c, p, null);
  });
  // 2. Les étiquettes par-dessus tous les élèves : une tête du rang suivant ne cache plus aucun nom.
  ordre.forEach((id) => etiquette(c, pl[id], kit.nom(id)));
  // 3. Les marques (✓, ✗, points) au premier plan.
  ordre.forEach((id) => {
    const p = pl[id], pts = rev && rev.pts ? rev.pts[id] : undefined;
    const mx = p.x + p.s * 0.5, my = p.y - p.s * 1.1;
    if (prets.indexOf(id) >= 0) coche(c, mx, my, K.bien);
    const rq = rev && rev.type === 'qcm' && vue.etape >= 1 ? rev.reponses[id] : null;
    if (rq) { if (rq.c === rev.bonne) coche(c, mx, my, K.bien); else croix(c, mx, my, K.mal); }
    if (rev && vue.etape >= 2 && typeof pts === 'number' && pts !== 0) kit.eclat('pt' + vue.evt + id, p.x, p.y - p.s * 1.3, { couleur: pts > 0 ? K.bien : K.mal, texte: signe(pts), n: pts > 0 ? 12 : 5 });
  });
}
function aiguilles(c, t) {
  const x = 1235, y = 215, am = t / 60000 * Math.PI * 2, ah = am / 12;
  c.strokeStyle = ENCRE; c.lineCap = 'round'; c.lineWidth = 5; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.sin(ah) * 19, y - Math.cos(ah) * 19); c.stroke();
  c.lineWidth = 3; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.sin(am) * 29, y - Math.cos(am) * 29); c.stroke();
  c.fillStyle = '#c9423a'; disc(c, x, y, 4); c.fill();
}

// ---------- les scènes de la télé ----------
// Deux grands cadres aux couleurs des équipes : qui joue avec qui se lit d'un coup d'œil.
// La préparation : les deux équipes en direct (on change de camp, on renomme) et le vote de durée.
function sceneEquipes(c, vue, kit) {
  const K = S.col, mx = CX + CW / 2 + 30, t = performance.now(), L = vue.lobby || { votes: {}, choix: 'moyenne' };
  texte(c, 'Formez vos équipes sur vos téléphones', mx, CY + 38, 34, ENCRE, { poids: 800 });
  ['plume', 'gomme'].forEach((eq, k) => {
    const bx = CX + 90 + k * 480, by = CY + 70, bw = 400, bh = 262, ids = kit.joueurs.filter((j) => vue.equipes[j.id] === eq).map((j) => j.id);
    const n = ids.length, deux = n > 4, rows = Math.max(1, deux ? Math.ceil(n / 2) : n), pas = Math.min(42, 150 / rows), cw = deux ? (bw - 20) / 2 : bw - 20;
    c.fillStyle = 'rgba(60,40,20,0.16)'; rr(c, bx + 6, by + 8, bw, bh, 18); c.fill();
    c.fillStyle = eq === 'plume' ? '#e6eefb' : '#fbe7ee'; rr(c, bx, by, bw, bh, 18); c.fill();
    c.strokeStyle = EQC[eq]; c.lineWidth = 6; c.stroke();
    const nm = ajuster(c, EQE[eq] + ' ' + nomEq(vue, eq), bw - 40, 46, 26, 900);
    c.fillStyle = EQC[eq]; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(nm, bx + bw / 2, by + 40 + Math.sin(t / 400 + k * 2) * 3);
    texte(c, n + (n > 1 ? ' joueurs' : ' joueur') + (eq === 'plume' ? ' · encre bleue' : ' · encre rose'), bx + bw / 2, by + 84, 26, EQC[eq], { poids: 700 });
    ids.forEach((id, i) => {
      const col = deux ? i % 2 : 0, row = deux ? Math.floor(i / 2) : i, x = bx + 10 + col * cw, y = by + 108 + pas * (row + 0.5);
      jeton(c, kit, id, x + 24, y, Math.min(17, pas * 0.42));
      nomEcrit(c, kit.nom(id), x + 48, y + 1, cw - 56, 28, 22, Math.min(20, Math.floor(pas * 0.46)), 700, 'left', ENCRE);
    });
    if (!n) texte(c, 'personne', bx + bw / 2, by + 180, 28, K.doux);
  });
  c.fillStyle = '#fff'; disc(c, mx, CY + 200, 48); c.fill(); c.strokeStyle = K.mal; c.lineWidth = 5; c.stroke();
  texte(c, 'contre', mx, CY + 201, 26, K.mal, { poids: 900 });
  texte(c, 'Durée de la partie : votez !', mx, CY + 352, 28, ENCRE, { poids: 800 });
  DUR.forEach((d, i) => {
    const w = 290, hh = 104, x = mx - 450 + i * 305, on = L.choix === d[0], nv = (L.votes || {})[d[0]] || 0, y = CY + 374 + (on ? Math.sin(t / 300) * 3 : 0);
    c.fillStyle = 'rgba(60,40,20,0.16)'; rr(c, x + 5, y + 7, w, hh, 16); c.fill();
    c.fillStyle = on ? '#fdf0d4' : '#fff'; rr(c, x, y, w, hh, 16); c.fill();
    c.strokeStyle = on ? OR : 'rgba(80,60,40,0.35)'; c.lineWidth = on ? 6 : 3; c.stroke();
    texte(c, (on ? '✓ ' : '') + d[1], x + w / 2, y + 26, 34, on ? '#8a5a00' : ENCRE, { poids: 900 });
    const l2 = ajuster(c, d[2] + ' · ' + d[3], w - 20, 26, 20, 700); c.fillStyle = ENCRE; c.textAlign = 'center'; c.fillText(l2, x + w / 2, y + 60);
    texte(c, nv ? '🗳️ ' + nv + (nv > 1 ? ' votes' : ' vote') : 'aucun vote', x + w / 2, y + 88, 24, K.doux, { poids: 700 });
  });
}
function sceneQcm(c, vue, kit, t) {
  const K = S.col, rev = vue.phase === 'revele' ? vue.rev : null, et = rev ? vue.etape : -1, fin = vue.manche === 6;
  police(c, 26, 700); const tw = c.measureText(vue.theme).width + 40;
  c.fillStyle = K.accent; rr(c, CX + 90, CY + 22, tw, 44, 22); c.fill(); texte(c, vue.theme, CX + 90 + tw / 2, CY + 45, 26, '#fff');
  const droite = fin ? 'Finale · points doublés' : vue.manche === 4 ? 'Juste = un vol' : 'Question ' + vue.sous + '/' + vue.sousTotal + ' · 🛡️ +2 / −1 · 🔥 +3 / −3';
  texte(c, droite, CX + CW - (fin ? 120 : 40), CY + 45, 26, vue.manche === 1 ? ENCRE : K.doux, { align: 'right', poids: vue.manche === 1 ? 800 : 700 });
  if (fin) sceau(c, CX + CW - 60, CY + 52, 40, Math.sin(t / 800) * 0.12);
  c.fillStyle = ENCRE; ecrire(c, vue.question, CX + CW / 2 + 30, CY + 148, CW - 170, 46, 2, { poids: 800 });
  // À l'ouverture, les quatre réponses se déplient l'une après l'autre.
  const d0 = vue.phase === 'question' ? depuis('ouv' + vue.manche + '-' + vue.sous, t) : 1e9;
  for (let i = 0; i < 4; i++) {
    const bx = CX + 40 + (i % 2) * 470, by = CY + 228 + Math.floor(i / 2) * 128, bw = 450, bh = 116, ok = et >= 1 && i === rev.bonne;
    const ouv = Math.min(1, Math.max(0, (d0 - i * 110) / 380));
    c.save();
    if (ouv < 1) { c.translate(bx + bw / 2, by + bh / 2); c.scale(1, 0.04 + 0.96 * ouv); c.translate(-bx - bw / 2, -by - bh / 2); }
    c.globalAlpha = et >= 1 && !ok ? 0.4 : 1;
    c.fillStyle = 'rgba(60,40,20,0.18)'; rr(c, bx + 5, by + 7, bw, bh, 18); c.fill();
    c.fillStyle = '#fff'; rr(c, bx, by, bw, bh, 18); c.fill(); c.strokeStyle = ok ? K.bien : K.ton[i]; c.lineWidth = ok ? 9 : 5; c.stroke();
    c.fillStyle = K.ton[i]; disc(c, bx + 52, by + bh / 2, 34); c.fill(); texte(c, LET[i], bx + 52, by + bh / 2 + 2, 40, '#fff', { poids: 900 });
    c.fillStyle = ENCRE; ecrire(c, vue.choix[i], bx + 100, by + (rev ? 38 : bh / 2), bw - 120, 34, rev ? 1 : 2, { align: 'left' });
    if (rev) {
      const ids = Object.keys(rev.reponses).filter((id) => rev.reponses[id].c === i), pas = Math.min(40, (bw - 130) / Math.max(1, ids.length));
      ids.forEach((id, k) => { const x = bx + 118 + k * pas; jeton(c, kit, id, x, by + 86, 17); const m = rev.reponses[id].m; if (m === 'sur' || m === 'audacieux') texte(c, '🔥', x + 13, by + 70, 18, '#000', { poids: 400 }); });
    }
    c.globalAlpha = 1; c.restore();
    if (ok) { tampon(c, bx + bw - 90, by + 30, 'JUSTE', K.bien, -0.18, 34); kit.eclat('ok' + vue.evt, bx + bw / 2, by + bh / 2, { couleur: K.bien, n: 26 }); }
  }
}
// ---------- la lecture : la question seule, les réponses sous des volets ----------
const OUVRE = { qcm: 'Les réponses s’ouvrent', est: 'Le pavé s’ouvre', frise: 'Les cartes s’ouvrent', carte: 'La carte s’ouvre' };
function texteLecture(vue) { return vue.quoi === 'frise' ? vue.titreFrise + '\u202f: ' + vue.critere : vue.quoi === 'carte' ? 'Où est ' + vue.lieu + '\u202f?' : vue.question; }
function tuile(c, x, y, w, hh, lab, coul, t, i) {
  const yy = y + Math.sin(t / 420 + i * 1.3) * 3;
  c.fillStyle = 'rgba(60,40,20,0.18)'; rr(c, x + 5, yy + 7, w, hh, 16); c.fill();
  c.fillStyle = '#efe6cf'; rr(c, x, yy, w, hh, 16); c.fill();
  c.save(); rr(c, x, yy, w, hh, 16); c.clip(); c.strokeStyle = 'rgba(120,90,50,0.13)'; c.lineWidth = 9; c.beginPath();
  for (let k = -hh; k < w; k += 26) { c.moveTo(x + k, yy + hh); c.lineTo(x + k + hh, yy); } c.stroke(); c.restore();
  c.strokeStyle = coul; c.lineWidth = 4; c.setLineDash([12, 8]); rr(c, x, yy, w, hh, 16); c.stroke(); c.setLineDash([]);
  c.fillStyle = coul; disc(c, x + 46, yy + hh / 2, 28); c.fill(); texte(c, lab, x + 46, yy + hh / 2 + 2, lab.length > 1 ? 22 : 30, '#fff', { poids: 900 });
  texte(c, '?', x + (w + 74) / 2, yy + hh / 2 + 2, 50, 'rgba(90,70,40,0.4)', { fam: MAIN });
}
function sceneLecture(c, vue, kit, t) {
  const K = S.col, mx = CX + CW / 2 + 30, q = vue.quoi, s = Math.max(1, Math.ceil(vue.reste / 1000)), u = vue.total ? Math.max(0, Math.min(1, 1 - vue.reste / vue.total)) : 1;
  if (vue.intro) {
    texte(c, 'Épreuve ' + vue.manche + ' · ' + vue.titre, mx, CY + 44, 38, K.accent, { poids: 900 });
    c.fillStyle = ENCRE; ecrire(c, vue.regle, mx, CY + 100, CW - 170, 28, 2, { poids: 600 });
  } else texte(c, (vue.sousTotal > 1 ? (q === 'carte' ? 'Lieu ' : q === 'est' ? 'Nombre ' : q === 'frise' ? 'Frise ' : 'Question ') + vue.sous + ' sur ' + vue.sousTotal : 'Épreuve ' + vue.manche + ' · ' + vue.titre) + ' · Écoutez bien', mx, CY + 44, 30, K.doux, { poids: 800 });
  const sous = q === 'qcm' ? vue.theme : q === 'carte' ? vue.indice : q === 'est' ? 'Réponse en ' + vue.unite : null, py = vue.intro ? CY + 140 : CY + 84;
  if (sous) { police(c, 26, 700); const pw = c.measureText(sous).width + 40; c.fillStyle = K.accent; rr(c, mx - pw / 2, py, pw, 42, 21); c.fill(); texte(c, sous, mx, py + 22, 26, '#fff'); }
  // La question est la vedette : grande, au centre, jusqu'à trois lignes.
  c.fillStyle = ENCRE; ecrire(c, texteLecture(vue), mx, vue.intro ? CY + 240 : CY + 214, CW - 150, 56, vue.intro ? 2 : 3, { poids: 800 });
  if (q === 'qcm' || q === 'frise') {
    const tw = 205, gap = 20, x0 = mx - (4 * tw + 3 * gap) / 2;
    for (let i = 0; i < 4; i++) tuile(c, x0 + i * (tw + gap), CY + 318, tw, 92, q === 'qcm' ? LET[i] : String(i + 1), q === 'qcm' ? K.ton[i] : '#8a6a3a', t, i);
  } else tuile(c, mx - 200, CY + 318, 400, 92, q === 'est' ? '123' : '📍', K.accent, t, 0);
  const bx = CX + 130, bw = CW - 200, by = CY + 428;
  c.fillStyle = 'rgba(60,40,20,0.15)'; rr(c, bx, by, bw, 12, 6); c.fill();
  c.fillStyle = K.accent; rr(c, bx, by, Math.max(12, bw * u), 12, 6); c.fill();
  texte(c, '⏳ ' + OUVRE[q] + ' dans ' + s + ' s', mx, CY + 462, 26, K.doux, { poids: 800 });
}
// ---------- l'ouverture d'une épreuve : le titre tombe, la règle s'illustre ----------
function sceneIntro(c, vue, kit, t, img) {
  const K = S.col, m = vue.manche, mx = CX + CW / 2 + 30, d = depuis('intro' + m + '-' + vue.evt, t), u = Math.min(1, d / 450), s = Math.max(1, Math.ceil(vue.reste / 1000));
  texte(c, 'Épreuve ' + m + ' sur 6', mx, CY + 44, 30, K.doux, { poids: 800 });
  c.save(); c.translate(mx, CY + 110); const k = u < 1 ? 1.7 - 0.7 * u : 1 + Math.sin(t / 500) * 0.02; c.scale(k, k); c.globalAlpha = Math.min(1, 0.2 + u);
  texte(c, vue.titre, 0, 0, 78, K.accent, { fam: MAIN }); c.restore();
  c.strokeStyle = K.accent; c.lineWidth = 4; c.beginPath(); for (let x = mx - 200; x <= mx + 200; x += 20) c.lineTo(x, CY + 158 + Math.sin(x / 14) * 3); c.stroke();
  c.fillStyle = ENCRE; ecrire(c, m === 1 ? 'Étape 1 : ta réponse. Étape 2 : ta mise.' : vue.regle, mx, CY + 204, CW - 190, 32, 2, { poids: 700 });
  const y = CY + 262;
  if (m === 1) {
    [['🛡️ Prudent', 'Juste +2 · Faux −1', 'Si tu hésites', ENCRE, '#fff'], ['🔥 Sûr', 'Juste +3 · Faux −3', 'Si tu es sûr de toi', '#8a5a00', '#fdf0d4']].forEach((o, i) => {
      const bw = 400, bh = 158, bx = mx + (i ? 20 : -bw - 20), by = y + Math.sin(t / 450 + i * 2) * 4;
      c.fillStyle = 'rgba(60,40,20,0.18)'; rr(c, bx + 5, by + 7, bw, bh, 18); c.fill(); c.fillStyle = o[4]; rr(c, bx, by, bw, bh, 18); c.fill();
      c.strokeStyle = i ? OR : ENCRE; c.lineWidth = 5; c.stroke();
      texte(c, o[0], bx + bw / 2, by + 40, 42, o[3], { poids: 900 }); texte(c, o[1], bx + bw / 2, by + 92, 32, ENCRE, { poids: 800 }); texte(c, o[2], bx + bw / 2, by + 132, 26, K.doux, { poids: 700 });
    });
  } else if (m === 2) {
    const rx = mx - 330, rw = 660, ry = y + 100;
    c.fillStyle = 'rgba(60,40,20,0.25)'; rr(c, rx + 6, ry + 8, rw, 52, 8); c.fill(); c.fillStyle = '#ecc77f'; rr(c, rx, ry, rw, 52, 8); c.fill();
    c.strokeStyle = '#5a3d18'; c.lineWidth = 2; c.beginPath(); for (let i = 0; i <= 30; i++) { const x = rx + 10 + i * (rw - 20) / 30; c.moveTo(x, ry); c.lineTo(x, ry + (i % 5 ? 14 : 28)); } c.stroke();
    const x = rx + rw * (0.5 + Math.sin(t / 700) * 0.32);
    c.fillStyle = K.bien; c.fillRect(x - 2, ry - 46, 4, 46); c.beginPath(); c.moveTo(x, ry); c.lineTo(x - 12, ry - 18); c.lineTo(x + 12, ry - 18); c.closePath(); c.fill();
    texte(c, '?', x, ry - 76, 60, K.accent, { fam: MAIN });
  } else if (m === 3) {
    const cw = 150, ch = 120, gap = 24, x0 = mx - (4 * cw + 3 * gap) / 2;
    for (let i = 0; i < 4; i++) {
      const x = x0 + i * (cw + gap), yy = y + 6 + Math.sin(t / 400 + i) * 5;
      c.fillStyle = 'rgba(60,40,20,0.2)'; rr(c, x + 5, yy + 7, cw, ch, 12); c.fill(); c.fillStyle = '#fbf3df'; rr(c, x, yy, cw, ch, 12); c.fill();
      c.fillStyle = K.ton[i]; c.fillRect(x + 10, yy + 10, cw - 20, 8); c.strokeStyle = 'rgba(80,60,40,0.35)'; c.lineWidth = 2; rr(c, x, yy, cw, ch, 12); c.stroke();
      c.fillStyle = K.accent; disc(c, x + cw / 2, yy + 66, 32); c.fill(); texte(c, String(i + 1), x + cw / 2, yy + 68, 38, '#fff', { poids: 900 });
    }
    const ay = y + 152, xe = x0 + 4 * cw + 3 * gap;
    c.strokeStyle = ENCRE; c.lineWidth = 4; c.beginPath(); c.moveTo(x0, ay); c.lineTo(xe - 10, ay); c.stroke();
    c.fillStyle = ENCRE; c.beginPath(); c.moveTo(xe, ay); c.lineTo(xe - 20, ay - 11); c.lineTo(xe - 20, ay + 11); c.closePath(); c.fill();
  } else if (m === 4) {
    const ax = mx - 380, aw = 340, ah = 170;
    c.fillStyle = 'rgba(40,25,10,0.3)'; rr(c, ax + 6, y + 8, aw, ah, 12); c.fill();
    c.fillStyle = '#6b4426'; rr(c, ax, y, aw, ah, 12); c.fill(); c.fillStyle = '#23372d'; rr(c, ax + 10, y + 10, aw - 20, ah - 20, 6); c.fill();
    bandit(c, ax + 130, y + 72, 0.55, t);
    const u2 = (t % 1800) / 1800; piece(c, mx + 200 - u2 * 240, y + 90 - Math.sin(u2 * Math.PI) * 80, 22);
    cadenas(c, mx + 330, y + 86, 1.6 + Math.sin(t / 300) * 0.05);
  } else if (m === 5 && img.france) {
    const fh = 176, fw = fh * 1000 / vue.carte.hauteur, fx = mx - fw - 60;
    c.fillStyle = 'rgba(60,40,20,0.2)'; c.fillRect(fx + 5, y + 3, fw, fh);
    c.drawImage(img.france, fx, y - 4, fw, fh); c.strokeStyle = 'rgba(60,40,20,0.5)'; c.lineWidth = 2; c.strokeRect(fx, y - 4, fw, fh);
    punaise(c, fx + fw * 0.62, y + fh * 0.52 - Math.abs(Math.sin(t / 300)) * 14, K.mal, 14);
    texte(c, vue.sousTotal + ' villes', mx + 170, y + 56, 48, ENCRE, { poids: 900 }); texte(c, 'au plus près', mx + 170, y + 116, 32, K.doux, { poids: 700 });
  }
  texte(c, '⏳ C’est parti dans ' + s + ' s', mx, CY + 462, 26, K.doux, { poids: 800 });
}
function sceneTheme(c, vue, kit, t) {
  const K = S.col, mx = CX + CW / 2 + 30;
  texte(c, 'La Finale compte double', mx, CY + 66, 40, ENCRE, { poids: 800 });
  texte(c, 'Le thème', mx, CY + 136, 30, K.doux);
  texte(c, vue.theme, mx, CY + 222, 100 + Math.sin(t / 400) * 4, K.accent, { poids: 900 });
  [['🛡️ Prudent', '+4 si juste · −2 si faux', ENCRE], ['🔥 Audacieux', '+6 si juste · −6 si faux', '#b77a10']].forEach((m, i) => {
    const bx = CX + 110 + i * 420, by = CY + 300, bw = 380, bh = 124;
    c.fillStyle = 'rgba(60,40,20,0.18)'; rr(c, bx + 5, by + 7, bw, bh, 18); c.fill(); c.fillStyle = '#fff'; rr(c, bx, by, bw, bh, 18); c.fill();
    c.strokeStyle = i ? OR : ENCRE; c.lineWidth = 5; c.stroke();
    texte(c, m[0], bx + bw / 2, by + 42, 38, m[2], { poids: 800 }); texte(c, m[1], bx + bw / 2, by + 90, 28, ENCRE);
  });
  sceau(c, CX + CW - 90, CY + 96, 62, Math.sin(t / 700) * 0.12);
  texte(c, 'Choisissez votre mise sur le téléphone', mx, CY + 458, 28, K.doux);
}
function sceneEst(c, vue, kit, t) {
  const K = S.col, rev = vue.phase === 'revele' ? vue.rev : null, et = rev ? vue.etape : -1, mx = CX + CW / 2 + 30;
  c.fillStyle = ENCRE; ecrire(c, vue.question, mx, CY + 88, CW - 170, 46, 2, { poids: 800 });
  const pill = 'Réponse en ' + vue.unite; police(c, 26, 700); const pw = c.measureText(pill).width + 40;
  c.fillStyle = K.accent; rr(c, mx - pw / 2, CY + 140, pw, 42, 21); c.fill(); texte(c, pill, mx, CY + 162, 26, '#fff');
  const rx = CX + 90, rw = CW - 140, ry = CY + 370, rh = 52;
  c.fillStyle = 'rgba(60,40,20,0.25)'; rr(c, rx + 6, ry + 8, rw, rh, 8); c.fill(); c.fillStyle = '#ecc77f'; rr(c, rx, ry, rw, rh, 8); c.fill();
  c.fillStyle = '#d6a95a'; c.fillRect(rx + 4, ry + rh - 14, rw - 8, 10); c.strokeStyle = '#8a6430'; c.lineWidth = 2; rr(c, rx, ry, rw, rh, 8); c.stroke();
  c.strokeStyle = '#5a3d18'; c.beginPath(); for (let k = 0; k <= 40; k++) { const x = rx + 10 + k * (rw - 20) / 40; c.moveTo(x, ry); c.lineTo(x, ry + (k % 10 ? (k % 5 ? 12 : 20) : 30)); } c.stroke();
  if (!rev) { texte(c, '?', mx, ry - 100 + Math.sin(t / 300) * 8, 120, K.accent, { fam: MAIN }); texte(c, 'Estimez sur vos téléphones', mx, ry - 22, 28, K.doux); return; }
  const vals = rev.valeurs, ids = Object.keys(vals), V = rev.vraie, proches = ids.map((id) => vals[id]).filter((v) => v <= V * 4);
  const maxS = 1.2 * Math.max(V, ...proches) || 1, X = (v) => rx + 10 + Math.min(1.03, v / maxS) * (rw - 20), niv = [];
  ids.slice().sort((a, b) => vals[a] - vals[b]).forEach((id) => {
    const x = X(vals[id]); let L = 0; while (niv[L] !== undefined && x - niv[L] < 150) L++; niv[L] = x;
    const y = ry - 40 - (L % 4) * 44, j = kit.joueur(id), droite = x > rx + rw - 150;
    c.strokeStyle = j ? j.couleur : GRIS; c.lineWidth = 4; c.beginPath(); c.moveTo(x, y); c.lineTo(x, ry); c.stroke();
    jeton(c, kit, id, x, y, 18);
    texte(c, fmtN(vals[id]) + (vals[id] > maxS * 1.03 ? ' ›' : ''), droite ? x - 24 : x + 24, y, 26, ENCRE, { align: droite ? 'right' : 'left', poids: 800 });
  });
  if (et >= 1) {
    const x = X(V);
    c.fillStyle = K.bien; c.beginPath(); c.moveTo(x, ry + rh + 2); c.lineTo(x - 14, ry + rh + 22); c.lineTo(x + 14, ry + rh + 22); c.closePath(); c.fill();
    c.fillRect(x - 2, ry - 10, 4, rh + 12);
    texte(c, fmtN(V) + ' ' + vue.unite, Math.max(rx + 120, Math.min(rx + rw - 120, x)), ry + rh + 46, 36, K.bien, { poids: 900 });
    kit.eclat('ve' + vue.evt, x, ry, { couleur: K.bien, n: 20 });
  }
}
function sceneFrise(c, vue, kit, t) {
  const K = S.col, rev = vue.phase === 'revele' ? vue.rev : null, et = rev ? vue.etape : -1, mx = CX + CW / 2 + 30;
  c.fillStyle = ENCRE; ecrire(c, vue.titreFrise + '\u202f: ' + vue.critere, mx, CY + 60, CW - 170, 40, 1, { poids: 800 });
  const cw = 205, ch = 250, gap = 20, x0 = CX + 90, y0 = CY + 116;
  for (let pos = 0; pos < 4; pos++) {
    const slot = et >= 1 ? rev.vraiOrdre.indexOf(pos) : pos, x = kit.doux('frx' + pos, x0 + slot * (cw + gap), 4000), y = y0 + (et >= 1 ? 0 : Math.sin(t / 500 + pos) * 4);
    c.fillStyle = 'rgba(60,40,20,0.2)'; rr(c, x + 6, y + 8, cw, ch, 12); c.fill(); c.fillStyle = '#fbf3df'; rr(c, x, y, cw, ch, 12); c.fill();
    c.fillStyle = K.ton[pos]; c.fillRect(x + 12, y + 14, cw - 24, 10); c.strokeStyle = 'rgba(80,60,40,0.35)'; c.lineWidth = 2; rr(c, x, y, cw, ch, 12); c.stroke();
    c.fillStyle = ENCRE; ecrire(c, vue.cartes[pos], x + cw / 2, y + 118, cw - 30, 32, 4, { poids: 700 });
    if (et >= 1) { c.fillStyle = K.bien; disc(c, x + cw / 2, y, 26); c.fill(); texte(c, String(slot + 1), x + cw / 2, y + 2, 32, '#fff', { poids: 900 }); tampon(c, x + cw / 2, y + ch - 36, rev.dates[pos], '#b8322c', -0.06, 28, cw - 20); }
  }
  const ay = y0 + ch + 40;
  if (et < 2) {
    c.strokeStyle = ENCRE; c.lineWidth = 4; c.beginPath(); c.moveTo(x0, ay); c.lineTo(x0 + 4 * cw + 3 * gap - 10, ay); c.stroke();
    c.fillStyle = ENCRE; c.beginPath(); c.moveTo(x0 + 4 * cw + 3 * gap, ay); c.lineTo(x0 + 4 * cw + 3 * gap - 20, ay - 11); c.lineTo(x0 + 4 * cw + 3 * gap - 20, ay + 11); c.closePath(); c.fill();
    texte(c, rev ? 'Le bon ordre' : 'Numérotez de 1 à 4 sur vos téléphones', mx, ay + 34, 28, K.doux);
    return;
  }
  const ids = kit.joueurs.map((j) => j.id);
  ids.forEach((id, i) => {
    const r = Math.floor(i / 6), k = i % 6, nL = Math.min(6, ids.length - r * 6), xx = mx + (k - (nL - 1) / 2) * 150, yy = ay - 6 + r * 44, b = rev.bien[id];
    jeton(c, kit, id, xx - 36, yy, 17); texte(c, b !== undefined ? b + '/4' : '—', xx - 12, yy + 1, 30, b >= 3 ? K.bien : ENCRE, { poids: 800, align: 'left' });
  });
}
function pinsCarte(c, vue, kit, k, et, t) {
  const K = S.col, r = vue.rev, cb = r.cible;
  if (et >= 1) { c.strokeStyle = 'rgba(43,42,51,0.45)'; c.lineWidth = 3 * k; c.setLineDash([10 * k, 8 * k]); for (const id in r.punaises) { const p = r.punaises[id]; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(cb.x, cb.y); c.stroke(); } c.setLineDash([]); }
  for (const id in r.punaises) { const p = r.punaises[id], j = kit.joueur(id); punaise(c, p.x, p.y, j ? j.couleur : GRIS, 11 * k); }
  if (et >= 1) {
    c.strokeStyle = K.bien; c.lineWidth = 5 * k; disc(c, cb.x, cb.y, 22 * k * (1 + Math.sin(t / 200) * 0.15)); c.stroke();
    c.fillStyle = K.bien; etoile(c, cb.x, cb.y, 14 * k); c.fill(); texte(c, cb.nom, cb.x, cb.y - 36 * k, 26 * k, ENCRE, { poids: 900 });
  }
}
function sceneCarte(c, vue, kit, t, img) {
  const K = S.col, hh = vue.carte.hauteur, mh = CH - 24, sc = mh / hh, mw = 1000 * sc, mx = CX + 84, my = CY + 12;
  const rev = vue.phase === 'revele' ? vue.rev : null, et = rev ? vue.etape : -1;
  c.drawImage(img, mx, my, mw, mh); c.strokeStyle = 'rgba(60,40,20,0.5)'; c.lineWidth = 3; c.strokeRect(mx, my, mw, mh);
  if (rev) {
    c.save(); c.translate(mx, my); c.scale(sc, sc); pinsCarte(c, vue, kit, 1 / sc, et, t); c.restore();
    if (et >= 1) kit.eclat('cb' + vue.evt, mx + rev.cible.x * sc, my + rev.cible.y * sc, { couleur: K.bien, n: 22 });
  }
  const px = mx + mw + 30, pw = CX + CW - 24 - px, pc = px + pw / 2;
  texte(c, 'Lieu ' + vue.sous + ' sur ' + vue.sousTotal + ' · Où est…', pc, CY + 56, 28, K.doux);
  c.fillStyle = ENCRE; ecrire(c, vue.lieu, pc, CY + 128, pw - 36, 62, 2, { poids: 900 });
  if (!rev) {
    if (vue.indice) texte(c, vue.indice, pc, CY + 210, 32, K.doux);
    punaise(c, pc + 20, CY + 350 + Math.sin(t / 300) * 10, K.mal, 30);
    c.fillStyle = K.doux; ecrire(c, 'Plantez la punaise sur vos téléphones', pc, CY + 430, pw, 28, 2);
    return;
  }
  if (et < 1) return;
  const ids = kit.joueurs.map((j) => j.id).sort((a, b) => (r2(rev, a)) - (r2(rev, b))), deux = ids.length > 6, cw = deux ? pw / 2 : pw;
  ids.forEach((id, i) => {
    const x = px + (deux && i >= 6 ? cw : 0) + 18, y = CY + 230 + (i % 6) * 38, p = rev.punaises[id], kt = p ? fmtN(p.km) + ' km' : '—';
    jeton(c, kit, id, x, y, 14);
    // La distance garde sa place à droite ; le nom rapetisse ou passe sur deux lignes dans ce qui reste.
    police(c, deux ? 18 : 24, 800); const kw = c.measureText(kt).width;
    c.fillStyle = ENCRE; c.textAlign = 'right'; c.textBaseline = 'middle'; c.fillText(kt, x + cw - 24, y + 1);
    nomEcrit(c, kit.nom(id), x + 22, y + 1, Math.max(40, cw - 54 - kw), 24, 18, 15, 700, 'left', ENCRE);
  });
}
function r2(rev, id) { return rev.punaises[id] ? rev.punaises[id].km : 1e9; }
function sceneVol(c, vue, kit, t) {
  const x = CX + 30, y = CY + 4, w = CW - 60, hh = CH - 10;
  c.fillStyle = 'rgba(40,25,10,0.3)'; rr(c, x + 10, y + 14, w, hh, 18); c.fill();
  c.fillStyle = '#6b4426'; rr(c, x, y, w, hh, 18); c.fill(); c.fillStyle = '#23372d'; rr(c, x + 16, y + 16, w - 32, hh - 32, 8); c.fill();
  bandit(c, x + 180, y + 240, 1.35, t);
}
function texteVol(c, vue, kit) {
  const V = vue.vol, x = CX + 30, y = CY + 4, w = CW - 60, tx = x + 360 + (w - 380) / 2, tw = w - 420, n = V.voleurs.length;
  c.save(); c.shadowColor = 'transparent'; c.fillStyle = 'rgba(35,55,45,0.88)'; rr(c, tx - tw / 2 - 10, y + 30, tw + 20, CH - 62, 22); c.fill();
  texte(c, 'Le Vol', tx, y + 80, 70, CRAIE, { fam: MAIN });
  c.fillStyle = CRAIE; ecrire(c, n + (n > 1 ? ' voleurs choisissent leur cible' : ' voleur choisit sa cible'), tx, y + 175, tw, 34, 2, { fam: MAIN });
  ecrire(c, V.gardiens.length ? 'Les autres cachent un cadenas 🔒' : 'Personne pour poser un cadenas…', tx, y + 268, tw, 32, 2, { fam: MAIN });
  ecrire(c, 'Chacun perd 2 points au plus', tx, y + 340, tw, 28, 1, { fam: MAIN });
  texte(c, Math.ceil(vue.reste / 1000) + ' s', tx, y + 410, 56, 'rgba(255,200,120,0.95)', { fam: MAIN }); c.restore();
}
function fleches(c, vue, kit, pl, t) {
  const V = vue.vol, comptes = {}; let i = 0;
  for (const v in V.cibles) {
    const a = pl[v], b = pl[V.cibles[v]]; if (!a || !b) continue;
    const ax = a.x, ay = a.y - a.s * 0.95, bx = kit.doux('vfx' + v, b.x, 4000), by = kit.doux('vfy' + v, b.y - b.s * 0.95, 4000);
    const qx = (ax + bx) / 2, qy = Math.min(ay, by) - 120 - (i % 4) * 34, chemin = () => { c.beginPath(); c.moveTo(ax, ay); c.quadraticCurveTo(qx, qy, bx, by); };
    c.lineCap = 'round'; c.strokeStyle = 'rgba(30,40,35,0.55)'; c.lineWidth = 13; chemin(); c.stroke();
    c.setLineDash([26, 14]); c.lineDashOffset = -t / 25; c.strokeStyle = CRAIE; c.lineWidth = 7; chemin(); c.stroke(); c.setLineDash([]);
    const ang = Math.atan2(by - qy, bx - qx); c.fillStyle = CRAIE; c.beginPath(); c.moveTo(bx, by);
    c.lineTo(bx - Math.cos(ang - 0.45) * 30, by - Math.sin(ang - 0.45) * 30); c.lineTo(bx - Math.cos(ang + 0.45) * 30, by - Math.sin(ang + 0.45) * 30); c.closePath(); c.fill();
    jeton(c, kit, v, ax, ay, 15); comptes[V.cibles[v]] = (comptes[V.cibles[v]] || 0) + 1; i++;
  }
  for (const id in comptes) { const p = pl[id]; if (!p) continue; c.fillStyle = S.col.mal; rr(c, p.x - 46, p.y - p.s * 1.5, 92, 38, 19); c.fill(); texte(c, '🎯×' + comptes[id], p.x, p.y - p.s * 1.5 + 20, 26, '#fff', { poids: 900 }); }
}
function butin(c, vue, kit, pl, t) {
  const K = S.col, d = depuis('vr' + vue.evt, t);
  vue.volRes.res.forEach((r, i) => {
    const a = pl[r.vers], b = pl[r.de]; if (!a || !b) return;
    const u = (d - 300 - i * 700) / 650; if (u < 0) return;
    if (r.res === 'vole') {
      if (u <= 1) piece(c, a.x + (b.x - a.x) * u, a.y - a.s + (b.y - a.y) * u - Math.sin(u * Math.PI) * 220, 22);
      kit.eclat('vp' + vue.evt + i, a.x, a.y - a.s, { couleur: K.mal, texte: '−1', n: 6 });
      if (u >= 1) kit.eclat('va' + vue.evt + i, b.x, b.y - b.s, { couleur: OR, texte: '+1', n: 16 });
    } else if (r.res === 'cadenas') {
      cadenas(c, a.x, a.y - a.s * 0.75, u < 0.3 ? 1.7 - u * 2.3 : 1);
      kit.eclat('vk' + vue.evt + i, a.x, a.y - a.s * 0.75, { couleur: GRIS, texte: 'Cadenas !', n: 18 });
    } else kit.eclat('vv' + vue.evt + i, a.x, a.y - a.s, { couleur: GRIS, texte: 'Poches vides', n: 4 });
  });
}
function dessinTele(c, vue, kit, pl, img) {
  const t = performance.now(), P = vue.phase, ch = S.choc;
  c.clearRect(0, 0, W, H);
  if (ch.dem) { ch.f = ch.dem; ch.t0 = t; ch.dem = 0; }
  const a = t - ch.t0 < 450 ? ch.f * (1 - (t - ch.t0) / 450) : 0;
  c.save(); if (a) c.translate(Math.sin(t / 19) * a, Math.cos(t / 27) * a);
  c.drawImage(img.decor, 0, 0, W, H); aiguilles(c, t);
  if (!vue.bilan) {
    if (P === 'vol') sceneVol(c, vue, kit, t);
    else {
      c.fillStyle = 'rgba(50,30,10,0.25)'; rr(c, CX + 12, CY + 16, CW, CH, 14); c.fill(); c.drawImage(img.papier, CX, CY, CW, CH);
      const ty = P === 'revele' ? vue.rev.type : P;
      if (ty === 'intro') sceneIntro(c, vue, kit, t, img);
      else if (ty === 'lecture') sceneLecture(c, vue, kit, t);
      else if (ty === 'question' || ty === 'qcm') sceneQcm(c, vue, kit, t);
      else if (ty === 'theme') sceneTheme(c, vue, kit, t);
      else if (ty === 'nombre' || ty === 'est') sceneEst(c, vue, kit, t);
      else if (ty === 'frise') sceneFrise(c, vue, kit, t);
      else if (ty === 'carte' && img.france) sceneCarte(c, vue, kit, t, img.france);
      else sceneEquipes(c, vue, kit);
    }
  }
  persos(c, vue, kit, pl, t);
  if (P === 'vol') { fleches(c, vue, kit, pl, t); texteVol(c, vue, kit); }
  if (vue.bilan && vue.volRes) butin(c, vue, kit, pl, t);
  c.restore(); kit.effets(c);
}

// ---------- télé ----------
function craie(vue) { return vue.phase === 'equipes' ? 'Plume contre Gomme' : vue.titre + (vue.sousTotal > 1 ? ' · ' + vue.sous + '/' + vue.sousTotal : ''); }
function effetsTele(vue, kit) {
  const P = vue.phase, m = vue.manche, k = m + '-' + vue.sous + P;
  if (P === 'equipes') { kit.son('top', 'eq'); if (vue.lobby && vue.lobby.n) kit.son('clic', 'lob' + vue.lobby.n); }
  if (P === 'intro') { kit.son('top', 'in' + m + '-' + vue.evt); if (une('ich' + m + '-' + vue.evt)) S.choc.dem = 6; }
  if (P === 'lecture') kit.son('clic', 'lec' + k);
  if (['question', 'nombre', 'frise', 'carte', 'theme'].indexOf(P) >= 0) {
    kit.son(P === 'theme' ? 'clic' : 'top', 'q' + k);
    if (vue.reste <= 3000 && vue.reste > 0) kit.son('tic', 'tic' + k + Math.ceil(vue.reste / 1000));
  }
  if (P === 'theme') kit.cri('coeur', 'th');
  if (P === 'revele' && vue.etape >= 1) { kit.son('top', 'rv' + vue.evt); if (une('sh' + vue.evt)) S.choc.dem = 7; }
  if (P === 'revele' && vue.etape >= 2) { kit.son('bien', 'rp' + vue.evt); if (une('sp' + vue.evt)) S.choc.dem = 4; }
  if (P === 'vol') { kit.cri('ricanement', 'vol'); kit.son('clic', 'vn' + vue.vol.n); }
  if (vue.bilan) {
    kit.son(m === 6 ? 'fin' : 'top', 'b' + m);
    if (vue.gagnante) kit.fete('f' + m, EQE[vue.gagnante]);
    if (vue.volRes) {
      if (vue.volRes.res.some((r) => r.res === 'vole')) { kit.cri('ricanement', 'vr'); if (une('shv')) S.choc.dem = 11; }
      if (vue.volRes.res.some((r) => r.res === 'cadenas')) kit.son('coup', 'vc');
    }
    if (vue.vainqueur) kit.fete('fin', EQE[vue.vainqueur]);
  }
}
function hautTele(vue, kit) {
  const h = kit.h, mo = vue.moyennes, tete = mo.plume !== null && mo.gomme !== null && mo.plume !== mo.gomme ? (mo.plume > mo.gomme ? 'plume' : 'gomme') : null;
  const badge = (t) => h('div.badgeEq.eq-' + t + (tete === t ? '.mene' : ''), {}, h('span.emo', {}, EQE[t]), h('span.nomEq' + (nomEq(vue, t).length > 10 ? '.long' : ''), {}, nomEq(vue, t) + (tete === t ? ' 👑' : '')),
    h('span.moy', {}, mo[t] === null ? '—' : fmtN(mo[t])), h('span.unite', {}, 'moy.'));
  const titre = vue.phase === 'equipes' ? 'Préparation : équipes, noms et durée' : 'Épreuve ' + vue.manche + '/6 · ' + vue.titre + sousTxt(vue) + (vue.double ? ' · ×2' : '');
  return h('div.haut', {}, h('div.bandeau', {}, badge('plume'), h('div.milieuHaut', {}, h('div.titreHaut', {}, titre), vue.reste !== null ? kit.temps(vue.reste, vue.total) : null), badge('gomme')));
}
function basTele(vue, kit) {
  const h = kit.h, n = kit.joueurs.length, prets = vue.prets || [], rang = (j) => (vue.equipes[j.id] === 'plume' ? 0 : 1);
  return h('div.bas', {}, h('div.pastilles' + (n > 6 ? '.serre' : n > 4 ? '.moyen' : ''), {}, kit.joueurs.slice().sort((a, b) => rang(a) - rang(b)).map((j) => {
    const ok = prets.indexOf(j.id) >= 0;
    return h('div.pastille' + (ok ? '.pret' : ''), { style: 'flex-shrink:' + (n <= 6 && j.nom.length < 9 ? 0 : 1) + ';border-color:' + (EQC[vue.equipes[j.id]] || GRIS) }, kit.pion(j.id, { nom: n <= 6 }), h('b.pts', {}, fmtN(vue.points[j.id] || 0)), ok ? h('span.coche', {}, '✓') : null);
  })));
}
function tele(vue, kit) {
  const h = kit.h, pl = places(vue, kit), titre = craie(vue), noms = { plume: nomEq(vue, 'plume'), gomme: nomEq(vue, 'gomme') };
  effetsTele(vue, kit);
  const img = {
    decor: kit.calque('dec|' + vue.decor + '|' + titre + '|' + noms.plume + '|' + noms.gomme, W, H, (c) => peindre(c, vue.decor, titre, vue.carte, noms)),
    papier: kit.calque('papier', CW, CH, peindrePapier),
    france: vue.carte ? kit.calque('france', 1000, vue.carte.hauteur, (c) => peindreFrance(c, vue.carte)) : null,
  };
  return h('div.plein', {}, kit.toile('scene', W, H, (c) => dessinTele(c, vue, kit, pl, img)), hautTele(vue, kit),
    vue.bilan ? h('div.surBilan', {}, kit.bilan(vue.bilan)) : null, basTele(vue, kit));
}

// ---------- téléphone ----------
function tete(vue, kit, consigne) {
  const h = kit.h, t = vue.monEquipe || 'plume';
  return h('div.tete', {}, h('div.ligne.teteHaut', {}, h('span.puce.eqPuce' + (nomEq(vue, t).length > 10 ? '.long' : ''), {}, EQE[t] + ' ' + nomEq(vue, t)), h('span.sous.etapeTel', {}, vue.phase === 'equipes' ? 'Préparation' : vue.titre + sousTxt(vue) + ' · ' + vue.manche + '/6' + (vue.double ? ' · ×2' : ''))),
    h('h2.consigne', {}, consigne || vue.consigne), vue.reste !== null ? kit.temps(vue.reste, vue.total) : null);
}
function attente(vue, kit, fait, sinon) {
  const autres = (vue.attend || []).filter((id) => id !== kit.moi);
  return kit.h('p.attente', {}, fait ? (autres.length ? 'J’attends : ' + noms(autres, kit) : 'Tout le monde a répondu !') : sinon);
}
function dessinMoi(c, vue, kit, fond) {
  const t = performance.now(), eq = vue.monEquipe || 'plume', b = Math.abs(Math.sin(t / 360)) * 16;
  c.clearRect(0, 0, 600, 440); c.drawImage(fond, 0, 0, 600, 440);
  c.strokeStyle = 'rgba(255,255,255,0.95)'; c.lineWidth = 7; c.beginPath(); c.ellipse(300, 428, 140, 10, 0, 0, 7); c.stroke();
  kit.perso(c, kit.moi, 300, 300 - b, 150, { marche: true, regard: Math.sin(t / 900) * 0.5 });
  pupitre(c, { x: 300, y: 400, s: 150, t: eq }, 'Toi');
}
// La préparation : ① changer d'équipe, ② la renommer, ③ voter la durée, puis « Je suis prêt ».
// Chaque toucher s'affiche aussitôt ; la valeur locale tombe dès que le serveur a traité une action (compteur n).
function telEquipes(vue, kit) {
  const h = kit.h, moi = kit.moi, L = vue.lobby || { votes: {}, choix: 'moyenne', n: 0 }, eqs = vue.equipes;
  const loc = (k, srv) => { const o = S.loc[k]; return o && o.n === L.n ? o.v : srv; };
  const monEq = loc('eq', eqs[moi]) || 'plume', cpt = { plume: 0, gomme: 0 };
  kit.joueurs.forEach((j) => { const t = j.id === moi ? monEq : eqs[j.id]; if (t) cpt[t]++; });
  const peut = (t) => t !== monEq && cpt[monEq] - 1 >= 1 && cpt[t] + 1 - (cpt[monEq] - 1) <= 2;
  const btnEq = (t) => {
    const on = t === monEq, ok = peut(t);
    return h('button.eqBtn.eqb-' + t + (on ? '.on' : ok ? '' : '.bloque'), {
      onpointerdown: () => {
        if (on) return;
        if (!ok) { kit.vibrer(60, 'eqx' + (S.n++)); kit.son('mal', 'eqx' + S.n); return; }
        S.loc.eq = { v: t, n: L.n }; kit.agir({ type: 'equipe', t: t }); kit.vibrer(40, 'eq' + (S.n++)); kit.son('clic', 'eqc' + S.n);
      },
    }, h('b', {}, EQE[t] + ' ' + nomEq(vue, t)),
    h('span', {}, on ? '✓ Ton équipe · ' + cpt[t] : ok ? 'Rejoindre · ' + cpt[t] : cpt[monEq] <= 1 ? 'Ton équipe serait vide' : 'Trop de monde · ' + cpt[t]));
  };
  const avec = kit.joueurs.filter((j) => j.id !== moi && eqs[j.id] === monEq).map((j) => j.id);
  const vote = loc('duree', L.monVote || null), pret = loc('pret', !!L.pret);
  const durees = h('div.durees', {}, DUR.map((d) => h('button.durBtn' + (vote === d[0] ? '.on' : '') + (L.choix === d[0] ? '.mene' : ''), {
    onpointerdown: () => { S.loc.duree = { v: d[0], n: L.n }; kit.agir({ type: 'duree', d: d[0] }); kit.vibrer(25, 'du' + (S.n++)); kit.son('clic', 'duc' + S.n); },
  }, h('b', {}, d[1]), h('span', {}, d[3]), h('i', {}, '🗳️ ' + ((L.votes || {})[d[0]] || 0)))));
  const btnPret = h('button.valider.pretBtn' + (pret ? '.fait' : ''), {
    onpointerdown: () => { S.loc.pret = { v: !pret, n: L.n }; kit.agir({ type: 'pret', v: !pret }); kit.vibrer(pret ? 25 : 60, 'pr' + (S.n++)); kit.son(pret ? 'clic' : 'bien', 'prc' + S.n); },
  }, pret ? '✓ Prêt ! (toucher pour annuler)' : 'Je suis prêt !');
  const enTete = (DUR.filter((d) => d[0] === L.choix)[0] || DUR[1])[1];
  return [tete(vue, kit, 'Ton équipe, son nom, la durée'),
    h('p.etiq', {}, '① Choisis ton équipe'), h('div.eqChoix', {}, btnEq('plume'), btnEq('gomme')),
    h('p.avecToi', {}, avec.length ? 'Avec toi : ' + noms(avec, kit) : 'Personne d’autre avec toi pour l’instant'),
    h('p.etiq', {}, '② Renomme ton équipe (facultatif)'),
    h('div.nomSaisie', {}, kit.saisie('nom-' + monEq, { indication: 'Nom d’équipe', max: 16, bouton: 'Renommer', action: (txt) => ({ type: 'nomEquipe', txt: txt }) })),
    L.refus ? h('p.refus', {}, '⚠️ Nom déjà pris par l’autre équipe') : null,
    h('p.etiq', {}, '③ Durée de la partie · en tête : ' + enTete), durees,
    btnPret, attente(vue, kit, pret, 'Touche « Je suis prêt » quand c’est bon')];
}
// Interrupteur de mise : il s'enfonce et s'allume au doigt, sans attendre le serveur.
function bascule(kit, cle, actuel, opts, grand) {
  const h = kit.h, val = cle in S.loc ? S.loc[cle] : actuel;
  return h('div.bascule' + (grand ? '.grande' : ''), {}, opts.map((o) => h('button.basc' + (val === o.v ? '.on' : '') + (o.chaud ? '.chaud' : ''), {
    onpointerdown: () => { S.loc[cle] = o.v; kit.agir(o.action); kit.vibrer(o.chaud ? 60 : 25, 'bs' + (S.n++)); kit.son('clic', 'bc' + S.n); },
  }, h('b', {}, o.titre), h('span', {}, o.detail))));
}
// Les réponses sont des boutons maison : la lettre choisie s'allume au doigt, sans attendre le serveur.
// Au Pari, deux temps nets : d'abord les réponses en grand ; dès qu'on en touche une, elles se tassent
// et la mise prend toute la place, avec ce qu'elle rapporte et ce qu'elle coûte.
function telQuestion(vue, kit) {
  const h = kit.h, m = vue.manche, mien = 'rep' in S.loc ? S.loc.rep : vue.maRep, aRep = mien !== null && mien !== undefined, pari = m === 1, compact = pari && aRep;
  const q = h('div.carte.qTel' + (kit.social ? '.qSoc' : ''), {}, kit.social ? null : h('span.puce', {}, vue.theme), h('h3', {}, vue.question));
  const rep = h('div.repGrille.ouvre' + (compact ? '.compacte' : '') + (aRep ? '.choisi' : ''), {}, vue.choix.map((ch, i) => h('button.repBtn.ton' + i + (mien === i ? '.on' : ''), {
    onpointerdown: () => { S.loc.rep = i; kit.agir({ type: 'reponse', c: i }); kit.vibrer(30, 'rb' + (S.n++)); kit.son('clic', 'rc' + S.n); },
  }, h('span.repLet', {}, LET[i]), h('span.repTxt', {}, ch), mien === i ? h('span.repOk', {}, '✓') : null)));
  let mise = null, consigne = null;
  if (pari) {
    consigne = aRep ? '② Choisis ta mise' : '① Touche ta réponse';
    mise = aRep
      ? h('div.miseBloc.actif', {}, h('p.etapeMise', {}, 'Tu crois en ' + LET[mien] + '\u202f? Mise en conséquence.'),
        bascule(kit, 'mise', vue.maMise, [
          { v: 'prudent', titre: '🛡️ Prudent', detail: 'Juste +2 · Faux −1', action: { type: 'reponse', m: 'prudent' } },
          { v: 'sur', titre: '🔥 Sûr', detail: 'Juste +3 · Faux −3', action: { type: 'reponse', m: 'sur' }, chaud: true }], true),
        h('p.etapeMise.sous', {}, 'Tu hésites\u202f? Reste Prudent. Une autre lettre change ta réponse.'))
      : h('p.miseApres', {}, '② Ensuite : ta mise, 🛡️ Prudent ou 🔥 Sûr');
  } else if (m === 6) mise = h('p.puce.miseF', {}, vue.maMise === 'audacieux' ? '🔥 Audacieux : +6 ou −6' : '🛡️ Prudent : +4 ou −2');
  else if (m === 4) mise = h('p.puce.miseF', {}, '🦹 Juste : +2 et un vol · Faux : −1');
  return [tete(vue, kit, consigne), q, rep, mise, attente(vue, kit, aRep, 'Touche ta réponse')];
}
function telTheme(vue, kit) {
  const h = kit.h;
  return [tete(vue, kit), h('div.carte.centre.themeTel', {}, h('p.sous', {}, 'Thème de la finale'), h('p.enorme', {}, vue.theme), h('p.sous', {}, 'Tu le sens ? Mise en conséquence.')),
    bascule(kit, 'theme' + vue.theme, vue.maMise, [
      { v: 'prudent', titre: '🛡️ Prudent', detail: '+4 si juste · −2 si faux', action: { type: 'mise', m: 'prudent' } },
      { v: 'audacieux', titre: '🔥 Audacieux', detail: '+6 si juste · −6 si faux', action: { type: 'mise', m: 'audacieux' }, chaud: true }], true),
    attente(vue, kit, vue.maMise !== null, 'Choisis ta mise')];
}
function fmtSaisie(txt) { const p = txt.split(','); return p[0].replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f') + (p.length > 1 ? ',' + p[1] : ''); }
// L'ardoise de saisie est un simple affichage en HTML (pas de toile) : sur le téléphone, le terrain reste à la télé.
function ardoise(vue, kit) {
  const h = kit.h, pv = S.pave, envoye = !!pv.txt && pv.envoi === pv.txt;
  return h('div.ardoise', {}, h('span.uniteArd', {}, vue.unite), envoye ? h('span.envoye', {}, '✓') : null,
    h('span.chiffres', {}, pv.txt ? fmtSaisie(pv.txt) : h('span.curseur', {}, '_')));
}
function telNombre(vue, kit) {
  const h = kit.h, pv = S.pave;
  if (pv.eid !== vue.eid) {
    const envoi = vue.maValeur !== null ? String(vue.maValeur).replace('.', ',') : null;
    pv.eid = vue.eid; pv.txt = vue.monBrouillon || envoi || ''; pv.envoi = envoi;
  }
  const presse = (k) => {
    if (k === '⌫') pv.txt = pv.txt.slice(0, -1);
    else if (k === ',') { if (pv.txt && pv.txt.indexOf(',') < 0) pv.txt += ','; }
    else if (pv.txt.replace(',', '').length < 9) pv.txt = pv.txt === '0' ? k : pv.txt + k;
    kit.agir({ type: 'brouillon', txt: pv.txt }); // l'écran se redessine aussitôt, et la frappe survit à un rechargement
    kit.vibrer(15, 'k' + (S.n++));
  };
  const envoyer = () => { const v = parseFloat(pv.txt.replace(',', '.')); if (!isFinite(v)) return; kit.agir({ type: 'nombre', v: v }); pv.envoi = pv.txt; kit.son('clic', 'en' + (S.n++)); kit.vibrer(40, 'ev' + S.n); };
  const touches = ['1', '2', '3', '⌫', '4', '5', '6', ',', '7', '8', '9', '0'];
  return [tete(vue, kit), kit.social ? h('p.rappelQ', {}, vue.question) : h('div.carte.qTel', {}, h('h3', {}, vue.question)),
    ardoise(vue, kit),
    h('div.pave.ouvre', {}, touches.map((k) => h('button.touche' + (k === '⌫' ? '.efface' : ''), { onpointerdown: () => presse(k) }, k))),
    h('button.valider', { onclick: envoyer }, vue.maValeur !== null ? 'Changer ma réponse' : 'Valider'), attente(vue, kit, vue.maValeur !== null, 'Tape un nombre, puis valide')];
}
function dessinFrise(c, vue) {
  const fr = S.fr, t = performance.now(), eq = vue.monEquipe || 'plume';
  if (fr.neuf) { fr.tt = t; fr.neuf = false; }
  c.clearRect(0, 0, 600, 646);
  for (let i = 0; i < 4; i++) {
    const k = fr.o.indexOf(i), y = 4 + i * 160, e = fr.tap === i && t - fr.tt < 160 ? 5 : 0;
    c.fillStyle = 'rgba(60,40,20,0.2)'; rr(c, 10, y + 8, 586, 146, 16); c.fill();
    c.fillStyle = k >= 0 ? (eq === 'plume' ? '#e6eefb' : '#fbe7ee') : PAPIER; rr(c, 4 + e, y + e, 586 - 2 * e, 146 - 2 * e, 16); c.fill();
    c.strokeStyle = k >= 0 ? EQC[eq] : 'rgba(80,60,40,0.35)'; c.lineWidth = k >= 0 ? 5 : 2; c.stroke();
    if (k >= 0) { c.fillStyle = EQC[eq]; disc(c, 80, y + 73, 46); c.fill(); texte(c, String(k + 1), 80, y + 76, 56, '#fff', { poids: 900 }); }
    else { c.setLineDash([10, 8]); c.strokeStyle = 'rgba(80,60,40,0.5)'; c.lineWidth = 4; disc(c, 80, y + 73, 42); c.stroke(); c.setLineDash([]); texte(c, '?', 80, y + 76, 44, 'rgba(80,60,40,0.5)', { poids: 800 }); }
    c.fillStyle = ENCRE; ecrire(c, vue.cartes[i], 360, y + 73, 410, 40, 2, { poids: 700 });
  }
}
function telFrise(vue, kit) {
  const h = kit.h, fr = S.fr;
  if (fr.fid !== vue.fid) { fr.fid = vue.fid; fr.o = (vue.monOrdre || []).slice(); }
  if (kit.social) fr.o = (vue.monOrdre || []).slice(); // en social, les boutons suivent l'état du serveur
  const toucher = (x, y, e) => {
    if (e !== 'debut') return; const i = Math.floor((y - 4) / 160); if (i < 0 || i > 3) return;
    const k = fr.o.indexOf(i); if (k >= 0) fr.o.splice(k, 1); else fr.o.push(i);
    fr.tap = i; fr.neuf = true; kit.agir({ type: 'frise', ordre: fr.o.slice() }); kit.son('clic', 'fr' + (S.n++)); kit.vibrer(30, 'fv' + S.n);
  };
  return [tete(vue, kit, 'Numérote de 1 à 4'), h('p.rappelQ.centre', {}, vue.titreFrise + '\u202f: ' + vue.critere),
    kit.social
      ? h('div.reponses.grandes', {}, kit.choix(vue.cartes.map((txt, i) => {
        const k = fr.o.indexOf(i);
        return { texte: (k >= 0 ? 'n° ' + (k + 1) + ' · ' : '? · ') + txt, action: { type: 'frise', carte: i }, choisi: k >= 0 };
      }), { colonnes: 1 }))
      : h('div.terrain', {}, kit.toile('frise', 600, 646, (c) => dessinFrise(c, vue), toucher)),
    attente(vue, kit, fr.o.length === 4, 'Touche les cartes dans l’ordre, un numéro se retire d’un toucher')];
}
function dessinCarteTel(c, vue, kit, img) {
  const pu = S.pun, hh = vue.carte.hauteur, j = kit.joueur(kit.moi);
  c.clearRect(0, 0, 1000, hh); c.drawImage(img, 0, 0, 1000, hh);
  if (!pu.p) { texte(c, 'Touche la carte', 500, hh - 40, 46, 'rgba(43,42,51,0.6)', { poids: 800 }); return; }
  if (pu.drag) { c.strokeStyle = 'rgba(200,60,50,0.5)'; c.lineWidth = 3; c.beginPath(); c.moveTo(pu.p.x, 0); c.lineTo(pu.p.x, hh); c.moveTo(0, pu.p.y); c.lineTo(1000, pu.p.y); c.stroke(); }
  punaise(c, pu.p.x, pu.p.y, j ? j.couleur : '#c9423a', 26);
}
function telCarte(vue, kit) {
  const h = kit.h, pu = S.pun, hh = vue.carte.hauteur;
  if (pu.lid !== vue.lid) { pu.lid = vue.lid; pu.p = vue.maPunaise; pu.drag = false; }
  const toucher = (x, y, e) => {
    pu.p = { x: Math.max(0, Math.min(1000, x)), y: Math.max(0, Math.min(hh, y)) }; pu.drag = e !== 'fin';
    if (e === 'fin') { kit.agir({ type: 'punaise', x: pu.p.x, y: pu.p.y }); kit.vibrer(40, 'pu' + (S.n++)); kit.son('clic', 'pc' + S.n); }
  };
  const img = kit.calque('france', 1000, hh, (c) => peindreFrance(c, vue.carte));
  return [tete(vue, kit, 'Pique ' + vue.lieu + ' · ' + vue.indice), h('div.terrain', {}, kit.toile('carteTel', 1000, hh, (c) => dessinCarteTel(c, vue, kit, img), toucher)),
    attente(vue, kit, !!vue.maPunaise, 'Lieu ' + vue.sous + ' sur ' + vue.sousTotal + ' : touche, glisse, lâche')];
}
function telVol(vue, kit) {
  const h = kit.h, V = vue.vol, moi = kit.moi, eq = vue.equipes, vise = {};
  for (const k in V.cibles) (vise[V.cibles[k]] = vise[V.cibles[k]] || []).push(k);
  const menace = vise[moi] || [], liste = Object.keys(V.cibles).map((k) => kit.nom(k) + ' → ' + (V.cibles[k] === moi ? 'toi' : kit.nom(V.cibles[k])));
  const alerte = menace.length ? h('div.carte.mal.centre.alerte', {}, '⚠️ ' + (menace.length > 2 ? menace.length + ' voleurs te visent !' : noms(menace, kit) + (menace.length > 1 ? ' te visent !' : ' te vise !'))) : null;
  const opt = (o, choisi, icone) => { o.choisi = choisi; if (choisi) o.icone = icone; return o; };
  let corps;
  if (vue.monRole === 'voleur') {
    const rivaux = kit.joueurs.filter((j) => eq[j.id] && eq[j.id] !== vue.monEquipe).map((j) => j.id);
    corps = [h('div.carte.centre.volTitre', {}, h('span.emoVol', {}, '🦹'), h('b', {}, 'Juste ! Vole 1 point à un rival')),
      h('div.reponses.grandes', {}, kit.choix(rivaux.map((id) => { const n = (vise[id] || []).filter((k) => k !== moi).length;
        return opt({ texte: kit.nom(id) + ' · ' + fmtN(vue.points[id] || 0) + ' pts' + (n ? ' · déjà visé ×' + n : ''), action: { type: 'cible', id: id } }, vue.maCible === id, '🎯'); }), { colonnes: rivaux.length > 4 ? 2 : 1 })),
      h('p.sous.centre', {}, 'Le premier à viser passe. Un cadenas secret peut te bloquer.')];
  } else {
    const amis = kit.joueurs.filter((j) => eq[j.id] === vue.monEquipe).map((j) => j.id);
    corps = [h('div.carte.centre.volTitre', {}, h('span.emoVol', {}, '🔒'), h('b', {}, 'Cache un cadenas sur un coéquipier')),
      h('div.reponses.grandes', {}, kit.choix(amis.map((id) => opt({ texte: (id === moi ? 'Toi' : kit.nom(id)) + (vise[id] ? (vise[id].length > 1 ? ' · visé ×' + vise[id].length : ' · visé par ' + kit.nom(vise[id][0])) : ''), action: { type: 'cadenas', id: id } }, vue.monCadenas === id, '🔒')), { colonnes: amis.length > 4 ? 2 : 1 })),
      h('p.sous.centre', {}, 'Secret : il bloque le premier vol qui vise ton protégé.')];
  }
  return [tete(vue, kit), alerte].concat(corps, [kit.social ? null : h('p.attente.quiVise', {}, liste.length ? '🎯 ' + liste.join(' · ') : 'Aucune cible pour l’instant')]);
}
function dessinCarteRev(c, vue, kit, img) { c.clearRect(0, 0, 1000, vue.carte.hauteur); c.drawImage(img, 0, 0, 1000, vue.carte.hauteur); pinsCarte(c, vue, kit, 2.4, vue.etape, performance.now()); }
function telRevele(vue, kit) {
  const h = kit.h, r = vue.rev, moi = kit.moi, et = vue.etape, p = r.pts ? r.pts[moi] : undefined;
  let titre, detail, ton = '', extra = null, med = null, qui = null, tamp = null;
  if (r.type === 'qcm') {
    const mine = r.reponses[moi], juste = !!mine && mine.c === r.bonne;
    titre = !mine ? 'Pas répondu' : et < 1 ? 'Ta réponse : ' + LET[mine.c] : juste ? 'Juste !' : 'Faux…';
    detail = et >= 1 ? 'Bonne réponse : ' + LET[r.bonne] + ' · ' + vue.choix[r.bonne] : mine ? vue.choix[mine.c] + (mine.m ? ' · ' + MISE[mine.m] : '') : 'Le temps a filé';
    if (et >= 1 && mine) ton = juste ? '.bien' : '.mal';
    // La lettre reste seule dans sa médaille ; le tampon JUSTE / FAUX se pose dessous, dans le flux, sans déborder sur le titre.
    med = h('div.medaille' + (mine ? '.ton' + mine.c : '.vide'), {}, mine ? LET[mine.c] : '—');
    if (et >= 1 && mine) tamp = h('span.tamponTel', {}, juste ? 'JUSTE' : 'FAUX');
    if (et >= 1) {
      const ok = Object.keys(r.reponses).filter((id) => r.reponses[id].c === r.bonne);
      qui = h('p.trouve', {}, ok.length ? 'Trouvé par ' + ok.map((id) => (id === moi ? 'toi' : kit.nom(id))).join(', ') : 'Personne n’a trouvé');
    }
    if (!kit.social) extra = h('div.listeRev', {}, vue.choix.map((ch, i) => h('div.ligneRep.ton' + i + (et >= 1 ? (i === r.bonne ? '.juste' : '.terne') : ''), {}, h('b', {}, LET[i] + ' · ' + ch),
      h('span.ligne.pions', {}, Object.keys(r.reponses).filter((id) => r.reponses[id].c === i).map((id) => kit.pion(id))))));
  } else if (r.type === 'est') {
    const v = r.valeurs[moi];
    med = h('div.medaille.vide', {}, '📏');
    titre = et >= 1 ? fmtN(r.vraie) + ' ' + r.unite : 'Et la réponse est…';
    detail = v === undefined ? 'Tu n’as rien proposé' : 'Toi : ' + fmtN(v) + ' ' + r.unite + (et >= 1 ? ', à ' + fmtN(r.ecarts[moi]) + ' % près' : '');
    if (et >= 1 && typeof p === 'number') ton = p >= 2 ? '.bien' : p === 0 ? '.mal' : '';
    if (!kit.social && et >= 1) extra = h('div.listeRev', {}, Object.keys(r.valeurs).sort((a, b) => r.ecarts[a] - r.ecarts[b]).map((id) =>
      h('div.ligneEst', {}, kit.pion(id, { nom: true }), h('b', {}, fmtN(r.valeurs[id]) + ' ' + r.unite), h('span.sous', {}, fmtN(r.ecarts[id]) + ' %'))));
  } else if (r.type === 'frise') {
    const b = r.bien[moi], mien = r.ordres[moi];
    med = h('div.medaille.vide', {}, '🗓️');
    titre = et >= 1 ? (b === undefined ? 'Pas joué' : b + ' sur 4 bien placée' + (b > 1 ? 's' : '')) : 'Le bon ordre…';
    detail = vue.titreFrise + ', ' + vue.critere;
    if (et >= 1 && typeof p === 'number') ton = p > 0 ? '.bien' : '.mal';
    if (!kit.social && et >= 1) extra = h('div.listeRev', {}, r.vraiOrdre.map((pos, i) => { const ok = !!mien && mien[i] === pos;
      return h('div.ligneFrise' + (ok ? '.bien' : ''), {}, h('b', {}, (i + 1) + '. ' + vue.cartes[pos]), h('span', {}, r.dates[pos] + (mien ? (ok ? ' ✓' : ' ✗') : ''))); }));
  } else {
    const pu = r.punaises[moi];
    med = h('div.medaille.vide', {}, '📍');
    titre = vue.lieu; detail = pu ? 'Ta punaise : à ' + fmtN(pu.km) + ' km' : 'Pas de punaise';
    if (et >= 1 && pu) ton = pu.km <= 100 ? '.bien' : pu.km >= 300 ? '.mal' : '';
    if (!kit.social) { const img = kit.calque('france', 1000, vue.carte.hauteur, (c) => peindreFrance(c, vue.carte)); extra = h('div.terrain', {}, kit.toile('carteRev', 1000, vue.carte.hauteur, (c) => dessinCarteRev(c, vue, kit, img))); }
  }
  const pts = et >= 1 && typeof p === 'number' ? h('p.enorme.centre.pts', {}, signe(p) + (Math.abs(p) > 1 ? ' pts' : ' pt')) : null;
  return [tete(vue, kit), h('div.carte.centre.verdict' + ton + (extra ? '' : '.grand'), {}, extra ? null : med, extra ? null : tamp, h('h2', {}, titre), h('p', {}, detail), pts, extra ? null : qui), extra];
}
// Pendant la lecture : la question en grand, les réponses sous des volets qui s'ouvrent pour tout le monde à la fois.
function telLecture(vue, kit) {
  const h = kit.h, q = vue.quoi, s = Math.max(1, Math.ceil(vue.reste / 1000));
  const labs = q === 'qcm' ? LET : q === 'frise' ? ['1', '2', '3', '4'] : [q === 'est' ? '123' : '📍'];
  const sous = q === 'qcm' ? vue.theme : q === 'carte' ? vue.indice : q === 'est' ? 'Réponse en ' + vue.unite : null;
  return [tete(vue, kit, vue.intro ? 'Épreuve ' + vue.manche + '\u202f: ' + vue.titre : 'Écoute bien la question'),
    vue.intro ? h('div.regleTel', {}, vue.regle) : null,
    h('div.carte.qLecture', {}, sous ? h('span.puce', {}, sous) : null, h('h3', {}, texteLecture(vue))),
    h('div.cache' + (labs.length > 1 ? '' : '.seul'), {}, labs.map((l, i) => h('div.caseCachee', q === 'qcm' ? { style: 'border-color:' + S.col.ton[i] + ';color:' + S.col.ton[i] } : {}, l))),
    h('p.ouvreDans', {}, '⏳ ' + OUVRE[q] + ' dans ' + s + ' s'),
    vue.manche === 6 && vue.maMise ? h('p.puce.miseF', {}, MISE[vue.maMise]) : null];
}
// L'ouverture d'une épreuve : son titre en grand et sa règle, le temps que la voix la lise.
const EMO = ['', '🎲', '📏', '🗓️', '🦹', '📍'];
function telIntro(vue, kit) {
  const h = kit.h, m = vue.manche, s = Math.max(1, Math.ceil(vue.reste / 1000));
  const illu = m === 1 ? h('div.introMises', {},
    h('div.introMise', {}, h('b', {}, '🛡️ Prudent'), h('span', {}, 'Juste +2 · Faux −1'), h('i', {}, 'Si tu hésites')),
    h('div.introMise.chaud', {}, h('b', {}, '🔥 Sûr'), h('span', {}, 'Juste +3 · Faux −3'), h('i', {}, 'Si tu es sûr de toi')))
    : h('div.introEmo', {}, EMO[m] || '✏️');
  return [tete(vue, kit, 'Épreuve ' + m + '\u202f: ' + vue.titre),
    h('div.introCarte', {}, h('p.introNum', {}, 'Épreuve ' + m + ' sur 6'), h('p.introTitre', {}, vue.titre),
      h('p.introRegle', {}, m === 1 ? '① ta réponse, ② ta mise' : vue.regle), illu),
    h('p.ouvreDans', {}, '⏳ C’est parti dans ' + s + ' s')];
}
function effetsTel(vue, kit) {
  const P = vue.phase, moi = kit.moi, m = vue.manche; let cls = '';
  if (P === 'intro') { kit.vibrer(60, 'in' + m + '-' + vue.evt); kit.son('top', 'in' + m + '-' + vue.evt); }
  if (P === 'lecture') kit.vibrer(25, 'lec' + m + '-' + vue.sous);
  if (['question', 'nombre', 'frise', 'carte', 'theme'].indexOf(P) >= 0) {
    const k = m + '-' + vue.sous + P, s = Math.ceil(vue.reste / 1000);
    kit.vibrer(40, 'go' + k); if (P !== 'theme') kit.son('top', 'go' + k);
    // Les trois dernières secondes pressent celui qui n'a pas encore répondu : tic, petite vibration, cadre rouge.
    if (vue.reste > 0 && vue.reste <= 3000 && (vue.attend || []).indexOf(moi) >= 0) { kit.son('tic', 'tt' + k + s); kit.vibrer(25, 'tv' + k + s); cls = '.presse'; }
  }
  if (P === 'vol' && vue.monRole === 'voleur') { kit.son('top', 'volgo'); kit.vibrer(120, 'volgo'); }
  if (P === 'revele' && vue.etape >= 1) {
    const r = vue.rev, p = r.pts ? r.pts[moi] : undefined; let bon = null;
    if (r.type === 'qcm') bon = r.reponses[moi] ? r.reponses[moi].c === r.bonne : null;
    else if (r.type === 'carte') bon = r.punaises[moi] ? r.punaises[moi].km <= 150 : null;
    else if (typeof p === 'number') bon = r.type === 'frise' ? p > 0 : p >= 2 ? true : p === 0 ? false : null;
    if (bon === true) { kit.son('bien', 'rv' + vue.evt); kit.vibrer(80, 'rv' + vue.evt); cls = '.flash-bien'; }
    else if (bon === false) { kit.son('mal', 'rv' + vue.evt); kit.vibrer(150, 'rv' + vue.evt); cls = '.flash-mal'; }
  }
  if (P === 'vol' && Object.keys(vue.vol.cibles).some((k) => vue.vol.cibles[k] === moi)) { kit.vibrer(40, 'vise' + vue.vol.n); kit.son('tic', 'vise' + vue.vol.n); cls = '.flash-mal'; }
  if (vue.bilan) {
    const l = vue.bilan.lignes.filter((x) => x.id === moi)[0];
    if (l) { kit.son(l.gain > 0 ? 'bien' : 'mal', 'b' + m); kit.vibrer(l.gain > 0 ? 80 : 250, 'b' + m); }
    if (vue.gagnante && vue.gagnante === vue.monEquipe) kit.fete('f' + m, EQE[vue.gagnante]);
    if (vue.volRes) {
      const res = vue.volRes.res;
      if (res.some((x) => x.vers === moi && x.res === 'vole')) { kit.cri('ricanement', 'vr'); kit.vibrer(200, 'vr'); cls = '.secoue'; }
      if (res.some((x) => x.vers === moi && x.res === 'cadenas')) kit.son('coup', 'vc');
      if (res.some((x) => x.de === moi && x.res === 'vole')) kit.son('bien', 'vg');
    }
    if (P === 'fin') kit.son('fin', 'fin');
  }
  return cls;
}
function placeTxt(l, lignes) {
  const ex = lignes.filter((x) => x.place === l.place).length > 1;
  return (l.place === 1 ? '1er' : l.place + 'e') + ' sur ' + lignes.length + (ex ? ', ex æquo' : '');
}
// En tête du résultat : mon gain en très grand, ma place, le bonus d'équipe (et le vainqueur en finale).
function telBilan(vue, kit) {
  const h = kit.h, b = vue.bilan, l = b.lignes.filter((x) => x.id === kit.moi)[0], eq = vue.monEquipe || 'plume', g = vue.gagnante;
  if (!l) return null;
  const bonus = g ? EQE[g] + ' ' + nomEq(vue, g) + ' gagne l’épreuve : +' + (vue.double ? 2 : 1) + ' à chacun' + (g === eq ? ', toi compris' : '')
    : '✏️ 🧽 Équipes à égalité : pas de bonus';
  const fin = vue.manche === 6 ? h('p.finEq', {}, vue.vainqueur
    ? '🏆 ' + nomEq(vue, vue.vainqueur) + (vue.vainqueur === eq ? ' : ton équipe gagne la partie !' : ' gagne la partie')
    : '🤝 Égalité parfaite entre ' + nomEq(vue, 'plume') + ' et ' + nomEq(vue, 'gomme')) : null;
  return h('div.monBilan' + (l.gain > 0 ? '.bien' : l.gain < 0 ? '.mal' : ''), {},
    h('div.gainGeant', {}, signe(l.gain) + (Math.abs(l.gain) > 1 ? ' pts' : ' pt')),
    h('p.placeMoi', {}, placeTxt(l, b.lignes) + ' · total ' + fmtN(vue.points[kit.moi] || 0) + ' pts'),
    h('p.maValeur', {}, l.valeur),
    h('p.bonusEq', g ? { style: 'color:' + EQC[g] } : {}, bonus), fin);
}
function telephone(vue, kit) {
  const h = kit.h, P = vue.phase, ph = P + vue.manche + '-' + vue.sous + '-' + vue.evt;
  if (S.ph !== ph) { S.ph = ph; S.loc = {}; } // les choix faits au doigt ne valent que pour la phase en cours
  const cls = effetsTel(vue, kit);
  let corps;
  if (vue.bilan) corps = [telBilan(vue, kit), h('div.bilanTel', {}, kit.bilan(vue.bilan))];
  else if (P === 'equipes') corps = telEquipes(vue, kit);
  else if (P === 'intro') corps = telIntro(vue, kit);
  else if (P === 'lecture') corps = telLecture(vue, kit);
  else if (P === 'question') corps = telQuestion(vue, kit);
  else if (P === 'theme') corps = telTheme(vue, kit);
  else if (P === 'nombre') corps = telNombre(vue, kit);
  else if (P === 'frise') corps = telFrise(vue, kit);
  else if (P === 'carte') corps = telCarte(vue, kit);
  else if (P === 'vol') corps = telVol(vue, kit);
  else if (P === 'revele') corps = telRevele(vue, kit);
  else corps = [tete(vue, kit), h('p.geant.centre', {}, '✏️ 🧽')];
  return h('div.colonne.tel.ph-' + P + '.eq-' + (vue.monEquipe || 'plume') + (kit.social ? '.social' : '') + cls, {}, corps);
}
function ecran(vue, kit) {
  S.col = { bien: kit.couleur('bien'), mal: kit.couleur('mal'), accent: kit.couleur('accent'), doux: kit.couleur('doux'), ton: [0, 1, 2, 3].map((i) => kit.couleur('ton' + i)) };
  return kit.tele ? tele(vue, kit) : telephone(vue, kit);
}