// Sumo Néon : l'écran. Une vue arrive vingt fois par seconde ; le dessin tourne à la vitesse de l'écran, un peu en retard,
// et glisse d'une vue à l'autre. Tout ce qui est coûteux (halos, dégradés, emojis) est peint une fois puis recopié.
const TOUR = 6.2832, PARF_MIN = 1000, PARF_MAX = 1300, PENTE = 0.8, RETARD = 60;
const VIOLET = '#b14dff', ROSE = '#ff4fd8', GLACE = '#8ff6ff', BLANC = '#ffffff', ROUGE = '#ff3355';
const BONUS = { 1: { e: '🗿', nom: 'Colosse', aide: 'Lourd et large, mais lent', c: '#ffb454' }, 2: { e: '⚡', nom: 'Éclair', aide: 'Charge rapide, blanc plus court', c: '#ffe14d' }, 3: { e: '🌀', nom: 'Tournis', aide: 'Poussée énorme, mais ça tangue', c: '#5dffb0' } };
const M = { vues: [], dec: 0, manche: -1, fx: [], images: {}, choc: 0, dx: 0, dy: 0, appui: 0, lache: -1e9, avx: 0, avy: 0, t: 0, eclat: {}, alarme: null, tremble: 0, coup: {} };

// Les joueurs IA ont tous la même couleur dans LAIP : ici, on donne une teinte libre à qui partage la sienne, pour ne confondre personne.
const TEINTES = ['#4fe3ff', '#ffd23f', '#7dff8a', '#ff7fd1', '#b69bff', '#ff9d4d', '#5b8cff', '#ff5c7a', '#c9f24d', '#3fd6b0', '#f4ead2', '#d06bff'];
function joueur(kit, id) {
  const cle = kit.joueurs.map((j) => j.id + j.couleur).join();
  if (M.cleT !== cle) { M.cleT = cle; M.teintes = {}; const pris = {}; kit.joueurs.forEach((j) => { let c = String(j.couleur).toLowerCase(); if (pris[c] || !/^#[0-9a-f]{6}$/.test(c) || c === '#8fa39b') c = TEINTES.filter((x) => !pris[x] && !kit.joueurs.some((k) => String(k.couleur).toLowerCase() === x))[0] || c; pris[c] = 1; M.teintes[j.id] = c; }); }
  const j = kit.joueur(id); return { id: j.id, nom: j.nom, emoji: j.emoji, couleur: M.teintes[j.id] || '#8fa39b' };
}

// ---------- temps et mouvement ----------
function noter(vue, kit) {
  const t = performance.now(), v = M.vues, der = v[v.length - 1];
  if (der && der.h === vue.h) { der.v = vue; return; }
  const d = t - vue.h, neuf = !der || vue.h < der.h || vue.manche !== M.manche || Math.abs(d - M.dec) > 400;
  if (neuf) { v.length = 0; M.dec = d; if (vue.manche !== M.manche || !der || vue.h < der.h) { M.fx = []; M.coup = {}; M.avx = M.avy = 0; } M.manche = vue.manche; } else { M.dec = Math.min(d, M.dec + 0.4); evenements(der.v, vue, kit, t); }
  v.push({ h: vue.h, t: t, v: vue }); if (v.length > 10) v.shift();
}
function effet(o) { o.t0 = performance.now(); M.fx.push(o); if (M.fx.length > 60) M.fx.shift(); }
function gerbe(x, y, n, c, force) { const g = []; for (let i = 0; i < n; i++) { const a = Math.random() * TOUR, f = force * (0.4 + Math.random() * 0.8); g.push([Math.cos(a) * f, Math.sin(a) * f, 0.6 + Math.random() * 0.9]); } effet({ q: 'gerbe', x: x, y: y, g: g, c: c, d: 420 }); }
function evenements(a, b, kit, t) {
  for (const id in b.s) {
    const p = a.s[id], o = b.s[id]; if (!p) continue; const c = joueur(kit, id).couleur, mien = id === kit.moi;
    if (o.v && o.k > p.k) { gerbe(o.x, o.y, 9, BLANC, 42); effet({ q: 'anneau', x: o.x, y: o.y, r: 20, c: c, d: 300 }); M.coup[id] = t; if (mien) M.tremble = Math.max(M.tremble, 7); else M.tremble = Math.max(M.tremble, 2.5); }
    if (o.f && !p.f) effet({ q: 'anneau', x: p.x, y: p.y, r: 30, c: BLANC, d: 380 });
    if (o.b && !p.b) { effet({ q: 'anneau', x: o.x, y: o.y, r: 26, c: BONUS[o.b].c, d: 500 }); gerbe(o.x, o.y, 12, BONUS[o.b].c, 34); if (mien) M.alarme = { texte: BONUS[o.b].e + ' ' + BONUS[o.b].nom, sous: BONUS[o.b].aide, t: t, d: 1700 }; }
    if (p.v && !o.v) { effet({ q: 'chute', id: id, x: p.x, y: p.y, vx: o.vx, vy: o.vy, d: 950 }); gerbe(p.x, p.y, 16, c, 60); M.tremble = Math.max(M.tremble, mien ? 12 : 5); }
  }
  if (b.pT > a.pT) M.eclat[b.dT] = t;
  if (b.glace && !a.glace) { M.alarme = { texte: 'NÉON GLACÉ', sous: 'Ça glisse, et le bord se referme', t: t, d: 1500 }; effet({ q: 'eclair', x: 0, y: 0, c: GLACE, d: 450 }); }
  if (b.tr && !a.tr) M.alarme = { texte: '🐂 TAUREAU !', sous: 'Sors du couloir rouge', t: t, d: 1300 };
  if (b.phase === 'combat' && a.phase === 'pret') M.alarme = { texte: 'POUSSEZ !', sous: '', t: t, d: 800 };
}
// L'état du ring à l'instant affiché.
function instant(t) {
  const v = M.vues, n = v.length, th = t - M.dec - RETARD; let i = n - 1; while (i > 0 && v[i].h > th) i--;
  const A = v[i], B = v[i + 1], q = B ? Math.max(0, Math.min(1, (th - A.h) / (B.h - A.h))) : 0, ext = B ? 0 : Math.max(0, Math.min(120, th - A.h)) / 1000;
  const a = A.v, b = B ? B.v : a, mix = (x, y) => x + (y - x) * q, s = {};
  for (const id in b.s) {
    const o = b.s[id], p = a.s[id] && a.s[id].v === o.v ? a.s[id] : o; let ox = mix(p.ox, o.ox), oy = mix(p.oy, o.oy); const l = Math.hypot(ox, oy) || 1;
    s[id] = { x: mix(p.x, o.x) + o.vx * ext * (o.v ? 1 : 0), y: mix(p.y, o.y) + o.vy * ext * (o.v ? 1 : 0), ox: ox / l, oy: oy / l, v: o.v, c: o.c < 0 ? -1 : (p.c >= 0 && B ? mix(p.c, o.c) : o.c + ext * 1000), g: o.g, f: o.f, b: o.b, m: o.m, vx: mix(p.vx, o.vx), vy: mix(p.vy, o.vy) };
  }
  const tr = b.tr && a.tr ? Object.assign({}, b.tr, { d: mix(a.tr.d, b.tr.d) + (B ? 0 : b.tr.t <= 0 ? 170 * ext : 0), t: mix(a.tr.t, b.tr.t) }) : b.tr;
  return { s: s, R: mix(a.R, b.R), R0: b.R0, tb: b.tb === null ? null : (a.tb === null ? b.tb : mix(a.tb, b.tb) + 0.28 * ext), tr: tr, bo: b.bo, ondes: b.ondes.map((o, k) => (a.ondes.length === b.ondes.length ? { x: mix(a.ondes[k].x, o.x), y: mix(a.ondes[k].y, o.y) } : o)), glace: b.glace };
}
// La charge que ce joueur voit : elle part au moment où le pouce se pose, sans attendre le serveur.
function maCharge(t) {
  const d = M.vues[M.vues.length - 1]; if (!d || !d.v.moi || !d.v.moi.vivant || d.v.phase !== 'combat') return -1;
  if (!M.appui && t - M.lache < 260) return -1; const m = d.v.moi, r = m.b === 2 ? 1.6 : 1;
  if (m.c >= 0) return Math.min(2000, m.c + (t - d.t) * r); return M.appui && m.cd <= 0 && m.gl <= 0 && t - M.appui < 250 ? (t - M.appui) * r : -1;
}

// ---------- images peintes une fois ----------
function image(kit, cle, l, ht, peindre) { let i = M.images[cle]; if (!i) { i = kit.h('canvas'); i.width = l; i.height = ht; peindre(i.getContext('2d'), l, ht); M.images[cle] = i; } return i; }
function rgba(hex, a) { const n = parseInt(String(hex).slice(1), 16) || 0; return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')'; }
function nuance(hex, k) { const n = parseInt(String(hex).slice(1), 16) || 0, f = (x) => Math.round(k > 0 ? x + (255 - x) * k : x * (1 + k)); return 'rgb(' + f(n >> 16 & 255) + ',' + f(n >> 8 & 255) + ',' + f(n & 255) + ')'; }
function halo(kit, col) { return image(kit, 'h' + col, 128, 128, (c) => { const g = c.createRadialGradient(64, 64, 4, 64, 64, 64); g.addColorStop(0, rgba(col, 0.85)); g.addColorStop(0.35, rgba(col, 0.35)); g.addColorStop(1, rgba(col, 0)); c.fillStyle = g; c.fillRect(0, 0, 128, 128); }); }
function emoji(kit, e) { return image(kit, 'e' + e, 128, 128, (c) => { c.font = '96px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(e, 64, 70); }); }
function ovale(c, x, y, a, b) { c.beginPath(); c.ellipse(x, y, a, b, 0, 0, TOUR); }
// Un sumo : ventre rond à la couleur du joueur, mawashi, chignon, et son animal pour visage. r = 50 pixels, sol à 150.
function corps(kit, j) {
  return image(kit, 's' + j.couleur + j.emoji, 200, 200, (c) => {
    const k = j.couleur; let g;
    g = c.createRadialGradient(82, 74, 8, 100, 100, 72); g.addColorStop(0, nuance(k, 0.55)); g.addColorStop(0.45, k); g.addColorStop(1, nuance(k, -0.5));
    c.fillStyle = g; ovale(c, 100, 100, 56, 53); c.fill(); c.lineWidth = 3; c.strokeStyle = nuance(k, 0.6); c.stroke();
    c.save(); ovale(c, 100, 100, 55, 52); c.clip(); c.fillStyle = '#fff4e0'; c.beginPath(); c.moveTo(40, 116); c.quadraticCurveTo(100, 140, 160, 116); c.lineTo(160, 134); c.quadraticCurveTo(100, 158, 40, 134); c.fill(); c.restore();
    c.fillStyle = '#fff4e0'; c.strokeStyle = nuance(k, -0.55); c.lineWidth = 3; c.beginPath(); c.moveTo(88, 128); c.lineTo(112, 128); c.lineTo(106, 156); c.lineTo(94, 156); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#120b22'; ovale(c, 100, 40, 15, 10); c.fill(); ovale(c, 100, 31, 9, 8); c.fill(); c.strokeStyle = ROSE; c.lineWidth = 3; c.beginPath(); c.moveTo(90, 39); c.lineTo(110, 39); c.stroke();
    c.font = '70px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(j.emoji, 100, 86);
    c.globalAlpha = 0.35; c.fillStyle = BLANC; c.beginPath(); c.ellipse(70, 68, 12, 6, -0.7, 0, TOUR); c.fill();
  });
}
function tambour(kit) {
  return image(kit, 'tambour', 160, 160, (c) => {
    let g = c.createLinearGradient(20, 0, 140, 0); g.addColorStop(0, '#5a0f2c'); g.addColorStop(0.4, '#ff3b6b'); g.addColorStop(1, '#4a0b26');
    c.fillStyle = g; c.beginPath(); c.moveTo(22, 58); c.quadraticCurveTo(8, 95, 26, 122); c.quadraticCurveTo(80, 152, 134, 122); c.quadraticCurveTo(152, 95, 138, 58); c.fill();
    c.fillStyle = '#ffd36b'; for (let i = 0; i < 9; i++) { const a = 0.25 + i / 8 * 2.64; ovale(c, 80 + Math.cos(a) * 58, 66 + Math.sin(a) * 34, 3.5, 3.5); c.fill(); }
    g = c.createRadialGradient(70, 48, 6, 80, 56, 62); g.addColorStop(0, '#fffaf0'); g.addColorStop(1, '#e8c9a8'); c.fillStyle = g; ovale(c, 80, 56, 60, 42); c.fill(); c.lineWidth = 5; c.strokeStyle = '#ffd36b'; c.stroke();
    c.strokeStyle = '#ff3b6b'; c.lineWidth = 6; for (let i = 0; i < 3; i++) { const a = i * TOUR / 3; c.beginPath(); c.arc(80 + Math.cos(a) * 15, 56 + Math.sin(a) * 10, 9, a, a + 4); c.stroke(); }
  });
}
// Le sol, vu de trois quarts : rayon 300 pixels, avec son épaisseur.
function sol(kit, glace) {
  return image(kit, glace ? 'solG' : 'solV', 680, 640, (c) => {
    const n = glace ? GLACE : VIOLET, x = 340, y = 270, a = 300, b = 300 * PENTE; let g, i;
    c.drawImage(halo(kit, n), -40, y - 260, 760, 620);
    g = c.createLinearGradient(0, y, 0, y + b + 60); g.addColorStop(0, '#1a0f3d'); g.addColorStop(1, '#0a0620'); c.fillStyle = g; ovale(c, x, y + 46, a, b); c.fill(); c.fillRect(x - a, y, a * 2, 46);
    c.strokeStyle = rgba(ROSE, 0.9); c.lineWidth = 5; c.beginPath(); c.ellipse(x, y + 30, a, b, 0, 0.02, Math.PI - 0.02); c.stroke();
    c.strokeStyle = rgba(n, 0.5); c.lineWidth = 2; for (i = 1; i < 24; i++) { const t = i / 24 * Math.PI, px = x + Math.cos(t) * a, py = y + Math.sin(t) * b; c.beginPath(); c.moveTo(px, py); c.lineTo(px, py + 46); c.stroke(); }
    g = c.createRadialGradient(x, y - 40, 20, x, y, a); if (glace) { g.addColorStop(0, '#e9feff'); g.addColorStop(0.5, '#7fd3ea'); g.addColorStop(1, '#2b6c9c'); } else { g.addColorStop(0, '#6a3aa8'); g.addColorStop(0.55, '#3d2178'); g.addColorStop(1, '#241250'); }
    c.fillStyle = g; ovale(c, x, y, a, b); c.fill(); c.save(); ovale(c, x, y, a, b); c.clip();
    if (glace) { c.strokeStyle = 'rgba(255,255,255,0.75)'; c.lineWidth = 2; for (i = 0; i < 9; i++) { let t = i * 0.72 + 0.3, px = x + Math.cos(t) * 50, py = y + Math.sin(t) * 40; c.beginPath(); c.moveTo(px, py); for (let k = 0; k < 5; k++) { t += Math.sin(i * 7.3 + k * 4.1) * 0.55; px += Math.cos(t) * 54; py += Math.sin(t) * 43; c.lineTo(px, py); } c.stroke(); } c.fillStyle = 'rgba(255,255,255,0.22)'; c.beginPath(); c.moveTo(120, 60); c.lineTo(260, 20); c.lineTo(150, 420); c.lineTo(30, 420); c.fill(); }
    else { c.strokeStyle = 'rgba(255,255,255,0.07)'; c.lineWidth = 2; for (i = -7; i <= 7; i++) { c.beginPath(); c.moveTo(x + i * 44, y - b); c.lineTo(x + i * 44, y + b); c.moveTo(x - a, y + i * 36); c.lineTo(x + a, y + i * 36); c.stroke(); } }
    c.restore(); c.strokeStyle = glace ? '#ffffff' : '#f6d9ff'; c.lineWidth = 7; c.lineCap = 'round'; for (i = -1; i < 2; i += 2) { c.beginPath(); c.moveTo(x + i * 42, y - 26); c.lineTo(x + i * 42, y + 26); c.stroke(); }
    c.globalAlpha = 0.5; c.lineWidth = 3; c.strokeStyle = n; ovale(c, x, y, a * 0.5, b * 0.5); c.stroke(); c.globalAlpha = 1;
    c.strokeStyle = rgba(n, 0.3); c.lineWidth = 26; ovale(c, x, y, a - 8, b - 8); c.stroke(); c.strokeStyle = n; c.lineWidth = 9; ovale(c, x, y, a - 5, b - 5); c.stroke();
    c.lineCap = 'butt'; c.setLineDash([16, 10]); c.strokeStyle = BLANC; c.lineWidth = 4; ovale(c, x, y, a - 5, b - 5); c.stroke();
  });
}
// La salle : un soleil néon, des lanternes et le public dans l'ombre.
function salle(kit, L, H) {
  return image(kit, 'salle' + L, L, H, (c) => {
    let g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#170a38'); g.addColorStop(0.45, '#2a0f55'); g.addColorStop(1, '#090616'); c.fillStyle = g; c.fillRect(0, 0, L, H);
    const u = L / 520, al = (n) => { const x = Math.sin(n * 127.1) * 43758.5; return x - Math.floor(x); }; let i, k;
    g = c.createLinearGradient(0, 0, 0, 190 * u); g.addColorStop(0, '#ff9d5c'); g.addColorStop(1, '#ff3fa4'); c.save(); c.globalAlpha = 0.5; c.fillStyle = g; c.beginPath(); c.arc(L / 2, 92 * u, 105 * u, 0, TOUR); c.fill(); c.globalAlpha = 1; c.fillStyle = '#220d49'; for (i = 0; i < 6; i++) c.fillRect(L / 2 - 120 * u, (50 + i * 24) * u, 240 * u, (3 + i * 2) * u); c.restore();
    const tons = ['#ff4fd8', '#8ff6ff', '#ffd36b', '#b14dff'];
    for (k = 0; k < 4; k++) for (i = 0; i < 40; i++) { const x = (i + (k % 2) / 2 + al(i + k * 50) * 0.3) * L / 38, y = (34 + k * 26 + Math.pow(Math.abs(x - L / 2) / (L / 2), 2) * 30) * u, r = (8 + k * 1.6) * u; c.fillStyle = 'rgb(' + (18 + k * 6) + ',' + (9 + k * 3) + ',' + (42 + k * 9) + ')'; c.beginPath(); c.arc(x, y, r, 0, TOUR); c.fill(); c.fillRect(x - r * 1.3, y + r * 0.8, r * 2.6, 30 * u); if (al(i * 3 + k * 11) > 0.72) { c.strokeStyle = rgba(tons[(i + k) % 4], 0.65); c.lineWidth = 1.6 * u; c.beginPath(); c.arc(x, y, r, 3.5, 5.8); c.stroke(); } }
    for (i = 0; i < 7; i++) { const x = (i + 0.5) * L / 7, y = (12 + (i % 2) * 9) * u; c.globalAlpha = 0.8; c.drawImage(halo(kit, '#ff8a4d'), x - 26 * u, y - 24 * u, 52 * u, 52 * u); c.globalAlpha = 1; c.fillStyle = i % 2 ? '#ffb454' : '#ff5c7a'; ovale(c, x, y, 8 * u, 10 * u); c.fill(); }
    g = c.createLinearGradient(0, H * 0.55, 0, H); g.addColorStop(0, 'rgba(9,6,22,0)'); g.addColorStop(1, 'rgba(9,6,22,0.95)'); c.fillStyle = g; c.fillRect(0, 0, L, H);
    c.strokeStyle = 'rgba(177,77,255,0.25)'; c.lineWidth = 1.2 * u; for (i = -9; i <= 9; i++) { c.beginPath(); c.moveTo(L / 2 + i * 26 * u, H * 0.52); c.lineTo(L / 2 + i * 78 * u, H); c.stroke(); } for (i = 0; i < 6; i++) { const y = H * (0.55 + i * i * 0.0165); c.beginPath(); c.moveTo(0, y); c.lineTo(L, y); c.stroke(); }
  });
}

// ---------- une image du combat ----------
function dessiner(c, L, H, kit) {
  const t = performance.now(), dt = Math.min(0.05, (t - M.t) / 1000); M.t = t; if (!M.vues.length) return;
  const vue = M.vues[M.vues.length - 1].v, S = instant(t), u = L / 520, k = L * 0.465 / S.R0 * Math.pow(S.R0 / S.R, 0.6), cx = L / 2, cy = H * 0.52, moi = kit.moi;
  let i, a; const X = (x) => cx + x * k, Y = (y) => cy + y * k * PENTE;
  c.clearRect(0, 0, L, H); c.drawImage(salle(kit, L, H), 0, 0); c.save();
  if (M.tremble > 0.2) { c.translate((Math.random() - 0.5) * M.tremble * u, (Math.random() - 0.5) * M.tremble * u); M.tremble *= Math.exp(-dt * 11); }
  // Ma marche se voit tout de suite : on avance du chemin que le serveur ne sait pas encore.
  const ms = moi ? S.s[moi] : null; if (ms && ms.v) { const p = vue.phase === 'combat' && !ms.g ? (ms.c >= 0 ? 14 : 28) * 0.085 : 0, q = 1 - Math.exp(-dt / 0.05); M.avx += (M.dx * p - M.avx) * q; M.avy += (M.dy * p - M.avy) * q; ms.x += M.avx; ms.y += M.avy; if (Math.hypot(M.dx, M.dy) > 0.15 && !ms.g) { const l = Math.hypot(M.dx, M.dy); ms.ox = M.dx / l; ms.oy = M.dy / l; } ms.c = maCharge(t); }
  function img(im, x, y, l, ht, al) { if (al !== undefined) c.globalAlpha = al; c.drawImage(im, x - l / 2, y - ht / 2, l, ht); c.globalAlpha = 1; }
  function chute(f) { const q = (t - f.t0) / f.d, j = joueur(kit, f.id), l = Math.hypot(f.x, f.y) || 1, x = f.x + (f.x / l * 26 + f.vx * 0.25) * q, y = f.y + (f.y / l * 26 + f.vy * 0.25) * q, r = 9 * k * (1 - q * 0.45); c.save(); c.translate(X(x), Y(y) - r * 0.6 - Math.sin(Math.min(1, q * 2.2) * 3.14) * 16 * u + q * q * 170 * u); c.rotate(q * 7 * (f.x > 0 ? 1 : -1)); c.globalAlpha = 1 - q * q; c.drawImage(corps(kit, j), -2 * r, -2 * r, 4 * r, 4 * r); c.restore(); }
  M.fx = M.fx.filter((f) => t - f.t0 < f.d); const chutes = M.fx.filter((f) => f.q === 'chute'); chutes.forEach((f) => { if (f.y < 0) chute(f); });
  const kr = S.R * k / 300; c.drawImage(sol(kit, S.glace), cx - 340 * kr, cy - 270 * kr, 680 * kr, 640 * kr);
  // Le bord bat quand il se referme vite.
  if (S.glace && vue.phase === 'combat') { c.globalAlpha = 0.4 + 0.4 * Math.sin(t / 130); c.strokeStyle = ROUGE; c.lineWidth = 5 * u; ovale(c, cx, cy, S.R * k, S.R * k * PENTE); c.stroke(); c.globalAlpha = 1; }
  // Le couloir du taureau.
  if (S.tr) { const o = S.tr, l = 17; c.save(); ovale(c, cx, cy, S.R * k, S.R * k * PENTE); c.clip(); c.beginPath(); [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach((p, n) => { const x = o.px + o.dx * o.L * p[0] - o.dy * l * p[1], y = o.py + o.dy * o.L * p[0] + o.dx * l * p[1]; if (n) c.lineTo(X(x), Y(y)); else c.moveTo(X(x), Y(y)); }); c.closePath(); c.fillStyle = rgba(ROUGE, o.t > 0 ? 0.28 + 0.2 * Math.sin(t / 60) : 0.25); c.fill(); c.strokeStyle = ROUGE; c.lineWidth = 2.5 * u; c.stroke();
    c.strokeStyle = 'rgba(255,255,255,0.75)'; c.lineWidth = 3 * u; for (i = -5; i < 6; i++) { a = i * 26 + (t / 12) % 26; c.beginPath(); c.moveTo(X(o.px + o.dx * (a - 6) - o.dy * 8), Y(o.py + o.dy * (a - 6) + o.dx * 8)); c.lineTo(X(o.px + o.dx * a), Y(o.py + o.dy * a)); c.lineTo(X(o.px + o.dx * (a - 6) + o.dy * 8), Y(o.py + o.dy * (a - 6) - o.dx * 8)); c.stroke(); } c.restore(); }
  for (const o of S.ondes) { c.globalAlpha = 0.7; c.strokeStyle = ROSE; c.lineWidth = 3 * u; for (i = 0; i < 3; i++) { ovale(c, X(o.x), Y(o.y), (25 - i * 7) * k, (25 - i * 7) * k * PENTE); c.stroke(); } img(halo(kit, ROSE), X(o.x), Y(o.y), 60 * k, 60 * k * PENTE, 0.6); }
  // Ma visée : jusqu'où ma poussée m'emmènerait si je lâchais maintenant.
  function visee(o) { return Math.atan2(o.oy, o.ox) + (o.b === 3 && o.c >= 0 ? 0.873 * Math.sin(o.c * TOUR / 767) : 0); }
  if (ms && ms.v && vue.phase === 'combat' && ms.c >= 0) {
    const q = Math.min(1, ms.c / PARF_MIN), f = (ms.c < PARF_MIN ? 0.2 + 0.7 * q * q : 1.45) * (ms.b === 3 ? 1.8 : 1), lg = Math.min(130, 12 + f * 50 * (S.glace ? 1.1 : 0.5)), an = visee(ms), bl = ms.c >= PARF_MIN && ms.c <= PARF_MAX, col = bl ? BLANC : ms.c > PARF_MAX ? ROUGE : '#ff8ae6', w = 7;
    const dx = Math.cos(an), dy = Math.sin(an); c.globalAlpha = bl ? 0.75 : 0.45; c.fillStyle = col; c.beginPath(); c.moveTo(X(ms.x - dy * w), Y(ms.y + dx * w)); c.lineTo(X(ms.x + dx * lg - dy * w), Y(ms.y + dy * lg + dx * w)); c.lineTo(X(ms.x + dx * (lg + 9)), Y(ms.y + dy * (lg + 9))); c.lineTo(X(ms.x + dx * lg + dy * w), Y(ms.y + dy * lg - dx * w)); c.lineTo(X(ms.x + dy * w), Y(ms.y - dx * w)); c.closePath(); c.fill(); c.globalAlpha = 1;
  }
  // Tout ce qui tient debout, du plus loin au plus près.
  const debout = [];
  if (S.tb !== null) for (i = 0; i < 3; i++) { a = S.tb + i * TOUR / 3; debout.push({ q: 't', n: i, x: Math.cos(a) * S.R * 0.5, y: Math.sin(a) * S.R * 0.5 }); }
  S.bo.forEach((b) => debout.push({ q: 'b', b: b, x: b.x, y: b.y }));
  if (S.tr && S.tr.t <= 0) debout.push({ q: 'o', x: S.tr.px + S.tr.dx * S.tr.d, y: S.tr.py + S.tr.dy * S.tr.d });
  for (const id in S.s) if (S.s[id].v || !chutes.some((f) => f.id === id)) debout.push({ q: 's', id: id, x: S.s[id].x, y: S.s[id].y });
  debout.sort((p, q) => p.y - q.y);
  for (const e of debout) {
    const x = X(e.x), y = Y(e.y);
    if (e.q === 't') { const g = Math.max(0, 1 - (t - (M.eclat[e.n] || -1e9)) / 260), r = 8 * k * (1 + g * 0.18); c.globalAlpha = 0.4; c.fillStyle = '#000'; ovale(c, x, y + r * 0.35, r * 1.15, r * 0.8); c.fill(); if (g) img(halo(kit, '#ffd36b'), x, y, r * 5, r * 5, g); else c.globalAlpha = 1; img(tambour(kit), x, y - r * 0.4, r * 2.7, r * 2.7); }
    if (e.q === 'b') { const B = BONUS[e.b.k], p = Math.min(1, e.b.t / 1000), r = 6.5 * k * p, fin = e.b.t > 7000 && Math.floor(t / 120) % 2 ? 0.35 : 1, y2 = y - r * 0.9 - Math.sin(t / 260 + e.b.n) * 2.5 * u; img(halo(kit, B.c), x, y, r * 4.5, r * 3.6, 0.7 * fin); c.globalAlpha = fin; c.strokeStyle = B.c; c.lineWidth = 2.5 * u; ovale(c, x, y, 7 * k * (2 - p), 7 * k * (2 - p) * PENTE); c.stroke(); c.fillStyle = 'rgba(20,10,46,0.9)'; ovale(c, x, y2, r, r); c.fill(); c.stroke(); img(emoji(kit, B.e), x, y2, r * 1.75, r * 1.75, fin); }
    if (e.q === 'o') { const r = 10 * k, sens = S.tr.dx > 0 ? -1 : 1; for (i = 5; i > 0; i--) img(halo(kit, ROUGE), X(e.x - S.tr.dx * i * 8), Y(e.y - S.tr.dy * i * 8) - r * 0.4, r * 3, r * 2.4, 0.16 * (6 - i)); c.save(); c.translate(x, y - r * 0.8 + Math.sin(t / 45) * 3 * u); c.scale(sens, 1); c.drawImage(emoji(kit, '🐂'), -r * 1.9, -r * 1.9, r * 3.8, r * 3.8); c.restore(); }
    if (e.q === 's') sumo(e.id, S.s[e.id], x, y);
  }
  function sumo(id, o, x, y) {
    const j = joueur(kit, id), mien = id === moi, r = (o.b === 1 ? 12 : 9) * k * 1.22; // dessiné un peu plus grand que son disque : on se bouscule, ventre contre ventre
    if (!o.v) { const f = y - r * 0.6 + Math.sin(t / 300 + x) * 3 * u; img(halo(kit, j.couleur), x, f, r * 4, r * 4, 0.7); img(emoji(kit, '👻'), x, f, r * 2.1, r * 2.1, 0.9); img(emoji(kit, j.emoji), x + r * 0.75, f + r * 0.6, r * 1.1, r * 1.1); if (mien) fleche(x, f - r * 1.4, r); return; }
    const an = visee(o), ax = Math.cos(an), ay = Math.sin(an), vit = Math.hypot(o.vx, o.vy), ch = o.c >= 0 ? Math.min(1, o.c / PARF_MIN) : 0, pousse = o.f || vit > 30, coup = Math.max(0, 1 - (t - (M.coup[id] || -1e9)) / 220), pasv = o.m && o.c < 0 ? Math.sin(t / 75 + x * 0.01) : 0;
    if (vit > 22) { for (i = 4; i > 0; i--) img(halo(kit, o.g ? ROSE : j.couleur), x - o.vx * k * i * 0.045, y - o.vy * k * PENTE * i * 0.045 - r * 0.4, r * 2.6, r * 2.4, 0.13 * (5 - i)); }
    c.globalAlpha = 0.45; c.fillStyle = '#000'; ovale(c, x, y + r * 0.3, r * 1.12, r * 0.72); c.fill(); c.globalAlpha = 1;
    if (o.b) { img(halo(kit, BONUS[o.b].c), x, y, r * 4.4, r * 3.6, 0.75 + 0.2 * Math.sin(t / 110)); }
    c.strokeStyle = mien ? BLANC : rgba(j.couleur, 0.9); c.lineWidth = (mien ? 3.2 : 2) * u; ovale(c, x, y + r * 0.2, r * 1.3, r * 1.3 * PENTE); c.stroke();
    // Où il regarde.
    const fx = x + ax * r * 1.95, fy = y + r * 0.2 + ay * r * 1.95 * PENTE; c.fillStyle = mien ? BLANC : j.couleur; c.beginPath(); c.moveTo(fx + ax * r * 0.5, fy + ay * r * 0.5 * PENTE); c.lineTo(fx - ay * r * 0.42, fy + ax * r * 0.42 * PENTE); c.lineTo(fx + ay * r * 0.42, fy - ax * r * 0.42 * PENTE); c.closePath(); c.fill();
    // Pieds, bras et corps : le dos ou le ventre passe devant selon le sens.
    c.fillStyle = nuance(j.couleur, -0.35); ovale(c, x - r * 0.5, y + r * 0.32 - Math.max(0, pasv) * r * 0.25, r * 0.34, r * 0.22); c.fill(); ovale(c, x + r * 0.5, y + r * 0.32 - Math.max(0, -pasv) * r * 0.25, r * 0.34, r * 0.22); c.fill();
    const tr = o.c > PARF_MAX ? (Math.random() - 0.5) * r * 0.2 : ch > 0.5 ? (Math.random() - 0.5) * r * 0.07 : 0, al = pousse ? 1.35 : 0.95 - ch * 0.55, sy = 1 - ch * 0.16 + (pousse ? 0.05 : 0) - coup * 0.2, sx = 1 + ch * 0.12 + coup * 0.16, by = y - r * 0.55;
    function mains() { for (let q = -1; q < 2; q += 2) { const hx = x + (ax * al - ay * q * 0.72) * r + tr, hy = by + r * 0.35 + (ay * al + ax * q * 0.72) * r * PENTE; c.fillStyle = nuance(j.couleur, 0.35); c.strokeStyle = nuance(j.couleur, -0.45); c.lineWidth = 1.6 * u; ovale(c, hx, hy, r * 0.3, r * 0.3); c.fill(); c.stroke(); } }
    if (ay < 0) mains();
    c.save(); c.translate(x + tr, by + r * 0.9); c.rotate(pasv * 0.07 + (o.g ? Math.sin(t / 50) * 0.35 : 0)); c.scale(sx, sy); c.drawImage(corps(kit, j), -1.95 * r, -1.95 * r - r * 0.9, 3.9 * r, 3.9 * r); c.restore();
    if (ay >= 0) mains();
    if (o.b) img(emoji(kit, BONUS[o.b].e), x + r * 1.05, by - r * 0.95, r * 0.95, r * 0.95);
    if (o.c >= 0) jauge(x, y + r * 0.2, r * (mien ? 1.62 : 1.45), o.c, mien);
    if (mien) fleche(x, by - r * 1.6, r);
    else if (kit.tele || vue.survivants <= 6) { c.font = '800 ' + Math.round((kit.tele ? 13 : 12) * u) + 'px Bricolage,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 3.5 * u; c.strokeStyle = 'rgba(10,6,30,0.85)'; const nom = String(j.nom).length > 11 ? String(j.nom).split(' ')[0].slice(0, 11) : j.nom; c.strokeText(nom, x, by - r * 1.45); c.fillStyle = BLANC; c.fillText(nom, x, by - r * 1.45); }
  }
  function jauge(x, y, r, ch, mien) {
    const bl = ch >= PARF_MIN && ch <= PARF_MAX, col = bl ? BLANC : ch > PARF_MAX ? (Math.floor(t / 70) % 2 ? ROUGE : '#ff9aa8') : '#ff8ae6', e = (mien ? 7 : 4) * u, p = (z) => -1.5708 + z * TOUR;
    if (bl) img(halo(kit, BLANC), x, y, r * 3.6, r * 3, 0.8);
    c.lineWidth = e; c.strokeStyle = 'rgba(10,6,30,0.7)'; c.beginPath(); c.ellipse(x, y, r, r * PENTE, 0, 0, TOUR); c.stroke();
    if (mien) { c.strokeStyle = 'rgba(255,255,255,0.45)'; c.beginPath(); c.ellipse(x, y, r, r * PENTE, 0, p(PARF_MIN / PARF_MAX), p(1)); c.stroke(); }
    c.strokeStyle = col; c.beginPath(); c.ellipse(x, y, r, r * PENTE, 0, p(0), p(Math.min(1, ch / PARF_MAX))); c.stroke();
  }
  function fleche(x, y, r) { const b = y - Math.abs(Math.sin(t / 220)) * r * 0.3; c.fillStyle = BLANC; c.strokeStyle = 'rgba(10,6,30,0.8)'; c.lineWidth = 2 * u; c.beginPath(); c.moveTo(x, b + r * 0.42); c.lineTo(x - r * 0.42, b - r * 0.2); c.lineTo(x + r * 0.42, b - r * 0.2); c.closePath(); c.stroke(); c.fill(); }
  chutes.forEach((f) => { if (f.y >= 0) chute(f); });
  for (const f of M.fx) {
    const q = (t - f.t0) / f.d;
    if (f.q === 'gerbe') { c.globalAlpha = 1 - q; c.fillStyle = f.c; for (const g of f.g) { const v = 1 - (1 - q) * (1 - q); ovale(c, X(f.x + g[0] * v * 0.6), Y(f.y + g[1] * v * 0.6) - Math.sin(q * 3.14) * 14 * u * g[2], 3.2 * u * g[2] * (1 - q * 0.6), 3.2 * u * g[2] * (1 - q * 0.6)); c.fill(); } c.globalAlpha = 1; }
    if (f.q === 'anneau') { c.globalAlpha = 1 - q; c.strokeStyle = f.c; c.lineWidth = 5 * u * (1 - q) + 1; const r = (9 + f.r * q) * k; ovale(c, X(f.x), Y(f.y), r, r * PENTE); c.stroke(); c.globalAlpha = 1; }
    if (f.q === 'eclair') { c.globalAlpha = 0.6 * (1 - q); c.fillStyle = f.c; c.fillRect(-20, -20, L + 40, H + 40); c.globalAlpha = 1; }
  }
  c.restore(); c.textAlign = 'center'; c.textBaseline = 'middle';
  function titre(txt, sous, y, taille, al) { c.globalAlpha = al; c.lineJoin = 'round'; c.font = '800 ' + Math.round(taille * u) + 'px Bricolage,sans-serif'; c.lineWidth = taille * 0.22 * u; c.strokeStyle = 'rgba(12,6,34,0.88)'; c.strokeText(txt, cx, y); c.fillStyle = BLANC; c.fillText(txt, cx, y); if (sous) { c.font = '700 ' + Math.round(17 * u) + 'px Bricolage,sans-serif'; c.lineWidth = 5 * u; c.strokeText(sous, cx, y + taille * 0.85 * u); c.fillStyle = '#ffd36b'; c.fillText(sous, cx, y + taille * 0.85 * u); } c.globalAlpha = 1; }
  if (vue.phase === 'pret') { const r = Math.max(1, vue.reste - (t - M.vues[M.vues.length - 1].t)), n = Math.ceil(r / 1000), q = 1 - (r % 1000) / 1000; titre(String(n), '', cy, 120 - 40 * q, 1 - q * 0.6); }
  else if (M.alarme) { const q = (t - M.alarme.t) / M.alarme.d; if (q > 1) M.alarme = null; else titre(M.alarme.texte, M.alarme.sous, 44 * u, 34 + 10 * Math.max(0, 1 - q * 8), Math.min(1, (1 - q) * 4)); }
}

function ecran(vue, kit) {
  const h = kit.h;
  if (!vue || !vue.s) return h('div.colonne.centre', {}, h('p.geant.neon', {}, 'Sumo Néon'));
  noter(vue, kit);

  const fx = [];
  const m = vue.manche;
  const ord = (n) => (n === 1 ? '1er' : n + 'e');
  const pluriel = (n, mot) => n + ' ' + mot + (n > 1 ? 's' : '');
  const nomDe = (id) => { const j = joueur(kit, id); return j ? j.nom : '?'; };
  const res = vue.res || [];
  const finie = vue.phase === 'resultat' || vue.phase === 'fin';
  const L = kit.tele ? 780 : 520, H = Math.round(L * 0.9);
  const ring = kit.toile('ring', L, H, (c) => dessiner(c, L, H, kit));

  if (vue.phase === 'pret') fx.push(kit.son('tic', 'cd' + m + '-' + Math.ceil(vue.reste / 1000)));
  if (vue.phase === 'combat') fx.push(kit.son('top', 'go' + m));
  if (vue.phase === 'combat' && vue.glace) fx.push(kit.son('top', 'glace' + m));
  if (vue.tr) fx.push(kit.cri('grognement', 'tr' + m + '-' + vue.tr.px + vue.tr.py));

  // Chaque sortie crie sur tous les écrans.
  const sortis = Object.keys(vue.s).length - vue.survivants;
  if (vue.phase === 'combat' && sortis > 0) fx.push(kit.cri(sortis % 2 ? 'cri' : 'grognement', 'so' + m + '-' + sortis));

  // ---------- TÉLÉ ----------
  if (kit.tele) {
    if (vue.chocs > 0) fx.push(kit.son('coup', 'ch' + vue.chocs));
    if (vue.pT > 0) fx.push(kit.son('coup', 'pt' + m + '-' + vue.pT));
    if (vue.phase === 'resultat') { fx.push(kit.son('fin', 'res' + m)); fx.push(kit.fete('res' + m, '🏆')); }
    const gains = {};
    if (finie) res.forEach((r) => { gains[r.id] = r.gain; });
    const tri = kit.joueurs.map((j) => joueur(kit, j.id)).filter((j) => vue.points[j.id] !== undefined).sort((a, b) => vue.points[b.id] - vue.points[a.id]);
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
            const j = joueur(kit, r.id);
            return h('div.tv-pod' + (r.place === 1 ? '.premier' : ''), { style: 'border-left-color:' + (j ? j.couleur : VIOLET) },
              h('span.tv-rang', {}, ord(r.place)),
              h('span.tv-emo', {}, j ? j.emoji : '❔'),
              h('span.tv-nom', {}, j ? j.nom : '?'),
              r.rang === 1 ? h('span.tv-ej', {}, '🛡️') : null,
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
    if (mv.k > 0) { fx.push(kit.son('coup', 'k' + m + '-' + mv.k)); fx.push(kit.vibrer(60, 'vk' + m + '-' + mv.k)); }
    if (mv.pt > 0) fx.push(kit.vibrer(300, 'vt' + m + '-' + mv.pt));
    if (mv.nb > 0) fx.push(kit.son('bien', 'nb' + m + '-' + mv.nb));
    const nej = mv.ej + mv.ejE;
    if (nej > 0) { fx.push(kit.son('bien', 'ej' + m + '-' + nej)); fx.push(kit.vibrer(200, 'vej' + m + '-' + nej)); }
    if (!mv.vivant && vue.phase === 'combat') { fx.push(kit.son('mal', 'out' + m)); fx.push(kit.vibrer(350, 'vout' + m)); }
  }
  const bo = mv && mv.vivant && mv.b ? BONUS[mv.b] : null;
  const infos = h('div.ligne.infos', {},
    h('span.puce', {}, 'Manche ' + m + '/' + vue.manches),
    vue.mult > 1 ? h('span.puce.double', {}, '×2') : null,
    vue.glace && vue.phase === 'combat' ? h('span.puce.glacee', {}, '❄️ Glacé') : null,
    bo && vue.phase === 'combat' ? h('span.puce.effet', { style: 'background:' + bo.c }, bo.e + ' ' + bo.nom + ' ' + Math.ceil(mv.bt / 1000)) : null,
    h('span.puce.total', {}, total + ' pts'));

  if (finie) {
    const r = res.find((x) => x.id === kit.moi);
    let corps;
    if (r) {
      if (r.place === 1 && vue.phase === 'resultat') fx.push(kit.fete('win' + m, '🏆'));
      const parts = [r.rang === 1 ? 'Dernier debout' : ord(r.rang) + ' à tenir debout'];
      if (r.ej) parts.push(pluriel(r.ej, 'éjection'));
      if (r.ejE) parts.push(pluriel(r.ejE, 'souffle') + (r.ejE > 1 ? ' gagnants' : ' gagnant'));
      const raison = parts.join(', ') + ' : +' + r.gain + (vue.mult > 1 ? ' (×2)' : '');
      const nbViv = res.filter((x) => x.vivant).length;
      let pourquoi;
      if (r.vivant) pourquoi = nbViv === 1 ? 'Dernier sumo debout, bravo !' : (r.rang === 1 ? 'Debout, au plus près du centre !' : 'Encore debout sur le ring !');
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
      const j = joueur(kit, x.id);
      return h('div.ligne.top3', { style: 'border-left-color:' + (j ? j.couleur : VIOLET) },
        h('b', {}, ord(x.place)), h('span', {}, (j ? j.emoji + ' ' + j.nom : '?')), h('span.tv-gain', {}, '+' + x.gain));
    });
    return h('div.colonne.tel', {},
      h('p.consigne.neon', {}, vue.phase === 'fin' ? 'Partie terminée !' : 'Fin de la manche ' + m),
      kit.temps(vue.reste, vue.total), infos, corps, h('div.colonne.podium-tel', {}, top), fx);
  }

  let consigne = 'Pousse-les dehors !', cls = '';
  const mc = maCharge(performance.now());
  if (!ms || !mv) consigne = 'Regarde le combat';
  else if (vue.phase === 'pret') consigne = mv.veut ? 'Garde appuyé : ça part au top !' : 'Pouce gauche : vise';
  else if (!ms.v) consigne = 'Esprit : place-toi et souffle !';
  else if (mv.gl > 0) { consigne = 'Ça glisse !'; cls = '.glisse'; }
  else if (mc > PARF_MAX) { consigne = 'Trop chargé, lâche vite !'; cls = '.glisse'; }
  else if (mc >= PARF_MIN) { consigne = 'LÂCHE !'; cls = '.lache'; }
  else if (mc >= 0) consigne = mv.b === 3 ? 'Vise quand ça passe devant !' : 'Charge… lâche au blanc';
  else if (vue.tr) { consigne = 'Sors du couloir rouge !'; cls = '.glisse'; }
  else if (mv.cd > 0 && mv.der === 1) { consigne = 'Parfaite ! 💥'; cls = '.lache'; }
  else if (mv.cd > 0 && mv.der === 0) consigne = 'Tiens plus longtemps, jusqu’au blanc';

  // Chaque geste part avec son heure : si le Wi-Fi les mélange, le serveur garde le plus récent.
  let droite;
  if (ms && !ms.v && mv) droite = kit.tenir(mv.scd > 0 ? '💨 ' + Math.ceil(mv.scd / 1000) + ' s' : '💨 SOUFFLE', { t: 'souffle' }, null, { cle: 'souffle', classe: 'principal' + (mv.scd > 0 || vue.phase !== 'combat' ? ' attente' : '') });
  else {
    droite = kit.tenir(cls === '.lache' && mc >= PARF_MIN ? 'LÂCHE !' : '✊ POUSSE', () => { M.appui = performance.now(); return { t: 'charge', q: Date.now() }; },
      () => { const t = performance.now(), c = maCharge(t); M.appui = 0; M.lache = t; return c >= 0 ? { t: 'lacher', q: Date.now(), c: Math.round(c) } : { t: 'lacher', q: Date.now() }; }, { cle: 'pousse', classe: 'principal pousser' + (mc > PARF_MAX ? ' trop' : mc >= PARF_MIN ? ' blanc' : '') });
  }
  const commandes = h('div.commandes', {},
    h('div.cmd', {}, kit.manche('pilote', (x, y) => { M.dx = x; M.dy = y; return { t: 'dir', x: x, y: y, q: Date.now() }; }, { flottant: true })),
    h('div.cmd', {}, droite));
  return h('div.colonne.tel', {},
    kit.temps(vue.reste, vue.total),
    infos,
    h('div.ring-tel', {}, ring),
    h('p.consigne.neon' + cls, {}, consigne),
    commandes,
    fx);
}
