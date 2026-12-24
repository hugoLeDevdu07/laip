// Jeux en réalité augmentée : la maquette de la pièce, vue de trois quarts, avec ce qui y vit. La même sur la télé et sur les téléphones sans application.
// Le plan vient des iPhone (lib/ar-plan.js) : x vers la droite, z vers le bas de l'image, la télé tout en haut.
var ArDessin = (function () {
  var PENTE = 0.78, LEVE = 0.62, OS = '#f6efdc', NUIT = '#10231f', CORAIL = '#ff6a4d', BEURRE = '#ffc94a', MENTHE = '#7fd8b4', PETITS = ['#ffc94a', '#7fd8b4', '#8ec5ff', '#ff9ad5', '#d9a6ff', '#ffb37a', '#b8e986', '#f6efdc'];
  var CHAUD = ['#ff3b2e', '#ff8a2e', '#ffd24a', '#8ec5ff', '#4a6fb8', '#9ef2e6'], CHALEUR = ['Brûlant', 'Chaud', 'Tiède', 'Froid', 'Glacial', 'Brouillé'];
  function rond(g, x, y, r) { g.beginPath(); g.arc(x, y, Math.max(0, r), 0, 6.2832); }
  function teinte(c, k) { var n = parseInt(c.slice(1), 16), f = function (v) { return Math.max(0, Math.min(255, Math.round(v * k))); }; return 'rgb(' + f(n >> 16) + ',' + f(n >> 8 & 255) + ',' + f(n & 255) + ')'; }

  // ---------- la maquette ----------
  // peindre(g, m) est appelée à chaque image, entre le sol et les étiquettes. m.X, m.Y : mètres vers pixels ; m.k : pixels par mètre.
  function Maquette(options) {
    var el = h('canvas.ar-toile'), g = el.getContext('2d'), P = null, cle = null, fond = null, meubles = null, vivante = true, m = { k: 1, pente: PENTE, ox: 0, oy: 0, L: 1, H: 1, t: 0 };
    m.X = function (x) { return m.ox + x * m.k; }; m.Y = function (z, y) { return m.oy + z * m.k * m.pente - (y || 0) * m.k * LEVE; };
    function cadrer() {
      var r = el.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1), L = Math.round(r.width * d), H = Math.round(r.height * d), c = P && P.l ? P : { l: 26, h: 24, x: -2.6, z: 0, pas: 0.2 }, k; if (L < 20 || H < 20) return false;
      if (L === m.L && H === m.H && cle === (P && P.c) && fond) return true; el.width = L; el.height = H; cle = P && P.c;
      var l = c.l * c.pas, p = c.h * c.pas; k = Math.min(L * 0.96 / l, H * 0.93 / (p * PENTE + 0.55)); // Sur un téléphone tenu droit, il reste de la hauteur : on regarde la pièce d'un peu plus haut.
      m.pente = Math.max(PENTE, Math.min(1.12, (H * 0.9 / k - 0.55) / p)); m.k = k; m.L = L; m.H = H; m.d = d; m.ox = (L - l * k) / 2 - c.x * k; m.oy = (H - p * m.pente * k + 0.45 * k) / 2 - c.z * m.pente * k;
      fond = document.createElement('canvas'); fond.width = L; fond.height = H; meubles = document.createElement('canvas'); meubles.width = L; meubles.height = H; if (P && P.l) batir(fond.getContext('2d'), meubles.getContext('2d')); return true;
    }
    function batir(q, dessus) {
      var a = P.pas * m.k, b = a * m.pente, i, j, s, x, y, cube;
      for (j = 0; j < P.h; j++) for (i = 0; i < P.l; i++) { s = P.c.charCodeAt(j * P.l + i); if (s === 46) continue; x = Math.floor(m.X(P.x + i * P.pas)); y = Math.floor(m.Y(P.z + j * P.pas)); q.fillStyle = (i + j) % 2 ? '#25493f' : '#22443a'; q.fillRect(x, y, Math.ceil(a) + 1, Math.ceil(b) + 1); }
      q = dessus; for (j = 0; j < P.h; j++) for (i = 0; i < P.l; i++) {
        s = P.c.charCodeAt(j * P.l + i); if (s === 46 || s === 95) continue; cube = s < 91; var haut = (cube ? s - 65 : s - 97) / 10, bas = cube ? 0.55 : Math.max(0.12, Math.min(1.2, haut)), h1 = bas * m.k * LEVE; x = Math.floor(m.X(P.x + i * P.pas)); y = Math.floor(m.Y(P.z + j * P.pas));
        var c = cube ? '#6f8f84' : haut < 0.5 ? '#c98a5a' : haut < 0.9 ? '#a9674b' : '#8a5168'; q.fillStyle = teinte(c, 0.62); q.fillRect(x, y + b - h1, Math.ceil(a) + 1, Math.ceil(h1) + 1); q.fillStyle = (i + j) % 2 ? c : teinte(c, 1.05); q.fillRect(x, y - h1, Math.ceil(a) + 1, Math.ceil(b) + 1);
      }
    }
    m.bulle = function (texte, x, y, taille, encre, fondc) { g.font = '800 ' + taille + 'px Bricolage, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; var l = g.measureText(texte).width + taille * 0.8; g.fillStyle = fondc; g.beginPath(); if (g.roundRect) g.roundRect(x - l / 2, y - taille * 0.68, l, taille * 1.36, taille * 0.6); else g.rect(x - l / 2, y - taille * 0.68, l, taille * 1.36); g.fill(); g.fillStyle = encre; g.fillText(texte, x, y + taille * 0.04); };
    m.emoji = function (e, x, y, t) { g.font = Math.round(t) + 'px system-ui, "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = OS; g.fillText(e, x, y + t * 0.06); };
    // Quelqu'un dans la pièce, téléphone en main : un pion debout, et le faisceau de ce qu'il regarde.
    m.marcheur = function (j, x, z, angle, faisceau) {
      var X = m.X(x), Y = m.Y(z), r = m.k * 0.24, a = angle / 57.3; if (faisceau) { g.fillStyle = faisceau; g.beginPath(); g.moveTo(X, Y); for (var q = -4; q <= 4; q++) g.lineTo(X + Math.cos(a + q * 0.07) * m.k * 2.4, Y + Math.sin(a + q * 0.07) * m.k * 2.4 * m.pente); g.closePath(); g.fill(); }
      g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(X, Y, r * 1.1, r * 0.6, 0, 0, 7); g.fill(); g.fillStyle = j.couleur; g.beginPath(); g.moveTo(X - r * 0.75, Y - r * 0.1); g.lineTo(X + r * 0.75, Y - r * 0.1); g.lineTo(X + r * 0.45, Y - r * 1.6); g.lineTo(X - r * 0.45, Y - r * 1.6); g.fill();
      rond(g, X, Y - r * 2.1, r * 1.05); g.fillStyle = NUIT; g.fill(); g.lineWidth = r * 0.22; g.strokeStyle = j.couleur; g.stroke(); m.emoji(j.emoji, X, Y - r * 2.1, r * 1.35);
    };
    m.petit = function (x, z, couleur, o) {
      var X = m.X(x), r = m.k * (o.taille || 0.17), Y = m.Y(z) - Math.abs(Math.sin(m.t / 110 + x * 9)) * r * 0.35; g.globalAlpha = o.ombre ? 0.55 : 1; g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(X, m.Y(z), r, r * 0.5, 0, 0, 7); g.fill();
      g.fillStyle = couleur; g.beginPath(); for (var i = 0; i <= 14; i++) { var a = i / 14 * 6.2832, d = r * (i % 2 ? 1.2 : 0.92); g.lineTo(X + Math.cos(a) * d, Y - r * 0.8 + Math.sin(a) * d); } g.fill(); rond(g, X, Y - r * 0.9, r * 0.5); g.fillStyle = OS; g.fill(); rond(g, X + r * 0.1, Y - r * 0.85, r * 0.24); g.fillStyle = NUIT; g.fill(); g.globalAlpha = 1;
      if (o.moi) { g.strokeStyle = OS; g.lineWidth = m.k * 0.03; rond(g, X, Y - r * 0.8, r * (1.5 + 0.12 * Math.sin(m.t / 180))); g.stroke(); }
    };
    m.point = function (e) { // un toucher, en mètres au niveau du sol
      var r = el.getBoundingClientRect(), x = (e.clientX - r.left) * el.width / r.width, y = (e.clientY - r.top) * el.height / r.height; return [Math.round((x - m.ox) / m.k * 100) / 100, Math.round((y - m.oy) / m.k / m.pente * 100) / 100];
    };
    function pas(t) { if (!vivante) return; requestAnimationFrame(pas); if (!cadrer()) return; m.t = t; g.clearRect(0, 0, m.L, m.H); g.drawImage(fond, 0, 0); if (options.sol) options.sol(g, m); g.drawImage(meubles, 0, 0); options.peindre(g, m); }
    requestAnimationFrame(pas); return { el: el, m: m, plan: function (p) { P = p; }, fin: function () { vivante = false; } };
  }

  // Entre deux messages du PC (dix par seconde), on glisse d'une position à l'autre.
  function Glisseur() { var V = {}; return { vers: function (cle, x, z, dt) { var v = V[cle]; if (x < -5000) { delete V[cle]; return null; } if (!v || Math.abs(v[0] - x) + Math.abs(v[1] - z) > 140) v = V[cle] = [x, z]; var f = 1 - Math.exp(-dt * 11); v[0] += (x - v[0]) * f; v[1] += (z - v[1]) * f; return [v[0] / 100, v[1] / 100]; }, vider: function () { V = {}; } }; }

  // ---------- images d'entrée ----------
  function bete(x, y, r, c) { var d = '', i, a, q; for (i = 0; i <= 18; i++) { a = i / 18 * 6.2832; q = r * (i % 2 ? 1.16 : 0.92); d += (i ? 'L' : 'M') + (x + Math.cos(a) * q).toFixed(1) + ' ' + (y + Math.sin(a) * q * 0.94).toFixed(1); } return '<path d="' + d + 'Z" fill="' + c + '"/><circle cx="' + x + '" cy="' + (y - r * 0.12) + '" r="' + r * 0.48 + '" fill="#f6efdc"/><circle cx="' + (x + r * 0.12) + '" cy="' + (y - r * 0.08) + '" r="' + r * 0.24 + '" fill="#10231f"/>'; }
  function canape(x, y) { return '<g transform="translate(' + x + ' ' + y + ')"><rect x="0" y="0" width="128" height="44" rx="14" fill="#7a3f55"/><rect x="-10" y="18" width="24" height="42" rx="10" fill="#944d67"/><rect x="114" y="18" width="24" height="42" rx="10" fill="#944d67"/><rect x="10" y="26" width="108" height="30" rx="8" fill="#a85b78"/></g>'; }
  function cadre(dedans) { return '<rect x="0" y="0" width="320" height="150" fill="none"/><g><rect x="186" y="14" width="68" height="124" rx="13" fill="#0a1512"/><rect x="191" y="19" width="58" height="114" rx="9" fill="#f6efdc" fill-opacity=".1"/>' + dedans + '<path d="M200 38v-10h10M240 28v0M230 28h10v10M200 114v10h10M230 124h10v-10" stroke="#ffc94a" stroke-width="3" fill="none"/></g>'; }
  function svg(d) { return '<svg viewBox="0 0 320 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' + d + '</svg>'; }
  var AFFICHES = {
    traque: function () { return svg('<rect width="320" height="150" fill="#2c2347"/><rect y="98" width="320" height="52" fill="#40325f"/><circle cx="64" cy="34" r="17" fill="#ffc94a"/><path d="M30 14h68v44h-68zM64 14v44M30 36h68" fill="none" stroke="#5d4a86" stroke-width="5"/>' + bete(148, 58, 34, '#ff6a4d') + canape(84, 66) + bete(36, 122, 12, '#7fd8b4') + bete(282, 118, 13, '#8ec5ff') + cadre(bete(220, 78, 19, '#ffc94a') + '<circle cx="220" cy="78" r="27" fill="none" stroke="#7fd8b4" stroke-width="3" stroke-dasharray="118 60"/>')); },
    tresor: function () { return svg('<rect width="320" height="150" fill="#0f4a4d"/><rect y="100" width="320" height="50" fill="#1b6460"/>' + canape(20, 60) + '<path d="M24 132q40-22 78-4t70 0" stroke="#ffc94a" stroke-width="5" stroke-dasharray="3 12" stroke-linecap="round" fill="none"/><g transform="translate(262 84)"><path d="M0 22h50v28h-50z" fill="#8a4a2b"/><path d="M0 22q0-20 25-20t25 20z" fill="#b0623a"/><path d="M4 22l6 9 6-9 6 9 6-9 6 9 6-9 6 9" fill="#f6efdc"/><circle cx="16" cy="13" r="4" fill="#ff3b2e"/><circle cx="34" cy="13" r="4" fill="#ff3b2e"/></g>' + cadre('<g transform="translate(200 66)"><path d="M0 18h40v24h-40z" fill="#a85a2c"/><path d="M0 18q0-18 20-18t20 18z" fill="#d07a3e"/><rect x="15" y="13" width="10" height="13" rx="2" fill="#ffc94a"/></g><circle cx="220" cy="50" r="5" fill="#ffc94a"/><circle cx="232" cy="58" r="3" fill="#ffc94a"/>')); },
    lave: function () { return svg('<rect width="320" height="150" fill="#3a1420"/>' + canape(14, 34) + '<path d="M0 92q26-12 52 0t52 0 52 0 52 0 52 0 60 0v58h-320z" fill="#ff5a2a"/><path d="M0 112q30-12 60 0t60 0 60 0 60 0 80 0v38h-320z" fill="#ff9a2e"/><g font-family="Bricolage,system-ui" font-weight="800" font-size="20" text-anchor="middle"><ellipse cx="58" cy="122" rx="36" ry="13" fill="#59606f"/><ellipse cx="140" cy="106" rx="30" ry="11" fill="#59606f"/><ellipse cx="292" cy="112" rx="32" ry="12" fill="#c99a2e"/></g>' + cadre('<path d="M191 92q15-8 29 0t29 0v32q0 9-9 9h-40q-9 0-9-9z" fill="#ff7a2a"/><ellipse cx="220" cy="106" rx="20" ry="8" fill="#59606f"/><path d="M206 60q14-26 28 0-4 18-14 18t-14-18z" fill="#ffc94a"/>')); },
  };
  return { Maquette: Maquette, Glisseur: Glisseur, AFFICHES: AFFICHES, PETITS: PETITS, CHAUD: CHAUD, CHALEUR: CHALEUR, rond: rond };
})();
