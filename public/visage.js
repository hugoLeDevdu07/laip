// ---------- reconnaître un visage ----------
// Dans le téléphone, sans rien envoyer et sans intelligence artificielle : 468 petits arbres comparent la clarté de deux points, à toutes les tailles et partout dans l'image. Quelques millièmes de seconde par image.
// La méthode et la cascade (visage.bin) viennent du projet pico, de Nenad Markuš ; la copie est celle de pigo, d'Endre Simo. Licence MIT : voir visage.licence.txt.
var Visage = (function () {
  var N = 160, foret = null, demande = null, pleine = null, moitie = null, quart = null, petite = null, gris = null, tampon = null, libres = [];
  function lire(b) { // l'en-tête, la profondeur, le nombre d'arbres ; puis pour chacun ses questions (quatre positions), ses feuilles et le seuil sous lequel on abandonne
    var v = new DataView(b), prof = v.getInt32(8, true), n = v.getInt32(12, true), F = 1 << prof, p = 16, t, i, f = { prof: prof, n: n, F: F, questions: new Int8Array(n * F * 4), feuilles: new Float32Array(n * F), seuils: new Float32Array(n) };
    for (t = 0; t < n; t++) { for (i = 4; i < F * 4; i++) f.questions[t * F * 4 + i] = v.getInt8(p++); for (i = 0; i < F; i++, p += 4) f.feuilles[t * F + i] = v.getFloat32(p, true); f.seuils[t] = v.getFloat32(p, true); p += 4; } return f;
  }
  function charger() { return demande = demande || fetch('/visage.bin?v=' + encodeURIComponent(window.LAIP_version || '')).then(function (r) { if (!r.ok) throw new Error('visage ' + r.status); return r.arrayBuffer(); }).then(function (b) { foret = lire(b); }).catch(function () { setTimeout(function () { demande = null; }, 5000); }); } // un raté se redemande cinq secondes plus tard
  // Les têtes droites d'une image en gris : [ligne, colonne, taille, confiance], la plus sûre d'abord. Au-dessus de 5, une tête ; en dessous, un pli de rideau y ressemble parfois.
  function chercher(f, g, L, H, min, max) {
    var l = [], r = [], s, o, d, y, x, t, i, k, z, q, Q = f.questions, prof = f.prof, F = f.F, n = f.n, dernier = f.seuils[n - 1];
    for (s = min; s <= max; s *= 1.12) for (d = Math.max(1, Math.floor(s * 0.1)), o = Math.floor(s / 2 + 1), y = o; y <= H - o; y += d) for (x = o; x <= L - o; x += d) {
      for (q = 0, t = 0; t < n; t++) { for (k = 1, i = 0; i < prof; i++) { z = (t * F + k) * 4; k = 2 * k + (g[(y * 256 + Q[z] * s >> 8) * L + (x * 256 + Q[z + 1] * s >> 8)] <= g[(y * 256 + Q[z + 2] * s >> 8) * L + (x * 256 + Q[z + 3] * s >> 8)] ? 1 : 0); } q += f.feuilles[t * F + k - F]; if (q <= f.seuils[t]) break; }
      if (t === n) l.push([y, x, s, q - dernier]);
    }
    l.sort(function (a, b) { return b[3] - a[3]; }); // la même tête répond à plusieurs tailles voisines : leurs avis s'ajoutent
    l.forEach(function (a, i) { if (!a) return; var m = 1, u = a.slice(), j, b, c; for (j = i + 1; j < l.length; j++) { b = l[j]; if (!b) continue; c = Math.max(0, Math.min(a[0] + a[2] / 2, b[0] + b[2] / 2) - Math.max(a[0] - a[2] / 2, b[0] - b[2] / 2)) * Math.max(0, Math.min(a[1] + a[2] / 2, b[1] + b[2] / 2) - Math.max(a[1] - a[2] / 2, b[1] - b[2] / 2)); if (c > 0.2 * (a[2] * a[2] + b[2] * b[2] - c)) { u[0] += b[0]; u[1] += b[1]; u[2] += b[2]; u[3] += b[3]; m++; l[j] = null; } } r.push([u[0] / m, u[1] / m, u[2] / m, u[3]]); });
    return r.sort(function (a, b) { return b[3] - a[3]; });
  }
  // Ce que vaut la tête trouvée, de 0 à 100. D'abord sa netteté, au milieu du visage : les yeux et la bouche y font de fortes pentes, qu'un flou de bougé écrase dans son sens ; on mesure donc de haut en bas et de gauche à droite, et la plus faible des deux compte. Puis sa taille, la lumière, et la bouche ouverte en plus.
  function noter(g, L, H, t) {
    var s = t[2], x0 = Math.max(1, Math.floor(t[1] - s * 0.26)), x1 = Math.min(L - 2, Math.floor(t[1] + s * 0.26)), y0 = Math.max(1, Math.floor(t[0] - s * 0.26)), y1 = Math.min(H - 2, Math.floor(t[0] + s * 0.36)), n = 0, m = 0, x, y, i, v = new Uint32Array(256), h = new Uint32Array(256), noirs = 0, bouche = 0, net;
    for (y = y0; y <= y1; y++) for (x = x0; x <= x1; x++) { i = y * L + x; n++; m += g[i]; v[Math.abs(g[i + L] - g[i - L])]++; h[Math.abs(g[i + 1] - g[i - 1])]++; }
    if (!n) return 0; m /= n; function fortes(k) { var reste = n * 0.2, a = 0, b, q; for (q = 255; q > 0 && reste > 0; q--) { b = Math.min(reste, k[q]); a += b * q; reste -= b; } return a / (n * 0.2) / (m + 12); } // la moyenne du cinquième le plus fort
    net = Math.min(fortes(v), 1.3 * fortes(h));
    for (y = Math.floor(t[0] + s * 0.18); y < Math.min(H, t[0] + s * 0.4); y++) for (x = Math.floor(t[1] - s * 0.13); x < t[1] + s * 0.13; x++) { bouche++; if (g[y * L + x] < m * 0.55) noirs++; }
    return Math.round(48 * part(net, 0.13, 0.28) + 20 * part(s / L, 0.12, 0.3) + 12 * part(m, 18, 60) * (1 - 0.6 * part(m, 205, 240)) + 10 * part(t[3], 5, 40) + 10 * part(bouche ? noirs / bouche : 0, 0.08, 0.35));
  }
  function part(v, a, b) { return Math.max(0, Math.min(1, (v - a) / (b - a))); }
  // Un léger flou : une pièce sombre donne une image pleine de grains, qui cachent un visage sur deux.
  function adoucir(g) {
    var t = tampon || (tampon = new Uint16Array(N * N)), x, y, i; for (y = 0; y < N; y++) for (x = 0, i = y * N; x < N; x++, i++) t[i] = g[i] * 2 + g[x ? i - 1 : i] + g[x < N - 1 ? i + 1 : i];
    for (y = 0, i = 0; y < N; y++) for (x = 0; x < N; x++, i++) g[i] = (t[i] * 2 + t[y ? i - N : i] + t[y < N - 1 ? i + N : i] + 8) >> 4;
  }
  function ajuster(c, l, h) { c = c || document.createElement('canvas'); if (c.width !== l || c.height !== h) { c.width = l; c.height = h; } return c; }
  // Regarde une image de la vidéo. a : de combien la tourner (en radians, sens des aiguilles) pour que les têtes y soient droites. Rend { note, tete, ... }, ou null si la caméra n'a encore rien donné.
  // L'image regardée reste de côté : garder() la met à l'abri, et tirer() en fait une photo.
  function regarder(v, a) {
    if (!v || v.readyState < 2 || !v.videoWidth) return null; var e = Math.min(1, 640 / Math.max(v.videoWidth, v.videoHeight)), l = Math.round(v.videoWidth * e), h = Math.round(v.videoHeight * e), r = N / Math.sqrt(l * l + h * h), c, d, i, j, m = 0, m2 = 0, t, x, y, n = N * N;
    pleine = ajuster(pleine, l, h); pleine.getContext('2d').drawImage(v, 0, 0, l, h); var source = pleine; // puis on réduit de moitié en moitié : d'un coup, il ne resterait que des points pris au hasard, et tout leur grain
    if (r < 0.55) { moitie = ajuster(moitie, l >> 1, h >> 1); moitie.getContext('2d').drawImage(pleine, 0, 0, l >> 1, h >> 1); source = moitie; } if (r < 0.28) { quart = ajuster(quart, l >> 2, h >> 2); quart.getContext('2d').drawImage(moitie, 0, 0, l >> 2, h >> 2); source = quart; }
    petite = ajuster(petite, N, N); c = petite.getContext('2d', { willReadFrequently: true }); c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#6e6e6e'; c.fillRect(0, 0, N, N); c.translate(N / 2, N / 2); c.rotate(a); c.scale(-r, r); c.drawImage(source, -l / 2, -h / 2, l, h);
    d = c.getImageData(0, 0, N, N).data; gris = gris || new Uint8Array(n); for (i = j = 0; i < n; i++, j += 4) { gris[i] = (d[j] * 77 + d[j + 1] * 151 + d[j + 2] * 28) >> 8; } adoucir(gris); for (i = N * 60; i < N * 100; i++) { m += gris[i]; m2 += gris[i] * gris[i]; } m /= N * 40; m2 = Math.sqrt(Math.max(0, m2 / (N * 40) - m * m));
    var o = { l: l, h: h, a: a, tete: false, note: Math.round(Math.min(24, m2 / 2) * (m > 12 ? 1 : 0)), clarte: m, x: l / 2, y: h * 0.42, s: Math.min(l, h) * 0.62 }; if (!foret || m < 9) return o; // sans tête, une image vaut son contraste : ni un plafond, ni le noir d'une poche
    t = chercher(foret, gris, N, N, 24, N * 0.95).filter(function (q, i, k) { return q[3] >= 5 && q[2] > k[0][2] * 0.45; }).slice(0, 4); if (!t.length) return o; o.tete = true; o.tetes = t.length; o.sur = t[0][3]; o.note = Math.min(100, Math.max(25, noter(gris, N, N, t[0])) + (t.length > 1 ? 8 : 0));
    // Le cadre tient toutes les têtes : à deux sur la photo, c'est encore mieux.
    var g = 1e9, b = -1e9, u = 1e9, z = -1e9, s = 0; t.forEach(function (q) { g = Math.min(g, q[1] - q[2] / 2); b = Math.max(b, q[1] + q[2] / 2); u = Math.min(u, q[0] - q[2] / 2); z = Math.max(z, q[0] + q[2] / 2); s = Math.max(s, q[2]); });
    x = ((g + b) / 2 - N / 2) / r; y = ((u + z) / 2 - N / 2) / r; o.s = Math.max(s, (z - u) * 0.72, (b - g) * 0.45) / r; o.x = l / 2 - (x * Math.cos(a) + y * Math.sin(a)); o.y = h / 2 + (y * Math.cos(a) - x * Math.sin(a)); return o;
  }
  // Met à l'abri l'image que l'on vient de regarder ; rendre() libère sa toile, qui resservira.
  function garder(o) { o.toile = pleine; pleine = libres.pop() || null; return o; } function rendre(o) { if (o && o.toile) libres.push(o.toile); if (o) o.toile = null; }
  // La photo : la tête droite, au tiers de la hauteur, dans les gris verts d'un vieux moniteur. Rend un petit JPEG, ou null si l'image est vide.
  function tirer(o) {
    var L = 320, H = 240, c = document.createElement('canvas'), g = c.getContext('2d'), M = Math.min(o.h, o.l * H / L), ch = Math.max(M * 0.42, Math.min(M, o.s / 0.56)), cl = ch * L / H, k = H / ch, a = Math.abs(o.a) < 0.09 ? 0 : o.a, d, i, x, bas = 255, haut = 0, f; c.width = L; c.height = H;
    f = Math.max(L / o.l, H / o.h) * 1.05; g.translate(L / 2, H / 2); g.scale(-f, f); g.drawImage(o.toile, -o.l / 2, -o.h / 2); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = 'rgba(10,20,14,.72)'; g.fillRect(0, 0, L, H); // les coins qu'une photo redressée laisse vides
    g.translate(L / 2, H / 2); g.rotate(a); g.scale(-k, k); g.drawImage(o.toile, -Math.max(cl / 2, Math.min(o.l - cl / 2, o.x)), -Math.max(ch / 2, Math.min(o.h - ch / 2, o.y + ch * 0.03))); g.setTransform(1, 0, 0, 1, 0, 0); d = g.getImageData(0, 0, L, H); f = d.data;
    for (i = 0; i < f.length; i += 4) { x = f[i] * 0.3 + f[i + 1] * 0.59 + f[i + 2] * 0.11; f[i] = x; if (i % 28 === 0) { if (x < bas) bas = x; if (x > haut) haut = x; } } if (haut - bas < 14) return null;
    for (i = 0; i < f.length; i += 4) { x = Math.max(0, Math.min(255, (f[i] - bas) / (haut - bas) * 235 + 14)); f[i] = x * 0.86; f[i + 1] = x; f[i + 2] = x * 0.9; } g.putImageData(d, 0, 0);
    i = c.toDataURL('image/jpeg', 0.66); return i.length < 36000 ? i : c.toDataURL('image/jpeg', 0.36);
  }

  // ---------- le photographe ----------
  // Il regarde la vidéo cinq fois par seconde et ne retient que les têtes. Deux raisons d'envoyer une photo : un moment drôle (un cri, un choc), pris entre une demi-seconde avant et une seconde après, là où la tête est la meilleure ; ou une ronde, la meilleure tête vue depuis la dernière photo.
  // o : regarder(angle) rend une vue ou null, garder(vue) et rendre(vue), angle() du téléphone, heure() en ms, envoyer(vue, q) rend vrai si la photo est partie, ecart() les ms entre deux rondes.
  // Tant qu'il ne voit personne, il essaie d'autres angles, et une fois sur cinq l'image telle quelle, au cas où le téléphone se tromperait sur sa position.
  // Sans la cascade (un téléphone qui ne l'a pas reçue), une image contrastée compte comme une tête : quelques photos partent quand même, un peu au hasard.
  var RANGS = { arrive: 3, cri: 2 }, BIAIS = [0, 0.35, 0, -0.35, null], MAXI = { rondes: 8, tout: 14, cri: 5, autre: 2 }; // par course ; deux photos par sorte de moment, sinon une seule épreuve les prendrait toutes
  function Photographe(o) {
    var fond, frais, moment, vide, dernier, vu = -1e9, duree = 4, biais = 0, total, rondes, tetes, sur = false, doute = null, drole, faits; raz(0);
    function raz(t) { [fond, frais, vide, moment && moment.vue].forEach(function (v, i, l) { if (v && l.indexOf(v) === i) o.rendre(v); }); fond = frais = vide = moment = null; total = rondes = tetes = 0; drole = -1e9; faits = {}; dernier = t - o.ecart() * (0.3 + 0.4 * Math.random()); }
    function jeter(v) { if (v && v !== fond && v !== frais && v !== vide && !(moment && moment.vue === v)) o.rendre(v); }
    function prendre(v, t) {
      var a = [fond, frais, vide, moment && moment.vue], f = !frais || t - frais.t > 600 || v.note >= frais.note, g = t - dernier > 1500 && (!fond || v.note > fond.note), m = !!moment && (!moment.vue || v.note > moment.vue.note); if (!f && !g && !m) return;
      v.t = t; o.garder(v); if (f) frais = v; if (g) fond = v; if (m) moment.vue = v; a.forEach(jeter);
    }
    function partir(v, q, t) { if (!o.envoyer(v, q)) { v.note = 0; return false; } dernier = t; total++; if (v.tete) tetes++; var a = [fond, frais, v]; fond = frais = null; a.forEach(function (x, i) { if (a.indexOf(x) === i) jeter(x); }); return true; }
    function regarder(t, part) {
      var d = o.heure(), v = o.regarder(BIAIS[biais] === null ? 0 : o.angle() + BIAIS[biais]), seule; duree += (o.heure() - d - duree) * 0.2; sur = false; if (!v) return;
      // Une tête peu sûre doit revenir aussitôt, au même endroit et de la même taille : un coin de meuble n'y ressemble qu'une fois (mesuré : une image sur mille passe 12, une sur cent passe 5).
      if (v.tete) { seule = !doute || t - doute.t > 700 || Math.abs(v.x - doute.x) + Math.abs(v.y - doute.y) > v.s * 1.2 || Math.abs(Math.log(v.s / doute.s)) > 0.4; doute = { t: t, x: v.x, y: v.y, s: v.s }; if (v.sur >= 12 || !seule) { sur = true; prendre(v, t); return; } v.tete = false; v.note = Math.min(20, v.note); } else biais = (biais + 1) % BIAIS.length;
      if (o.aveugle && o.aveugle()) { if (v.note >= 12) prendre(v, t); } else if (part && v.note > (vide ? vide.note : 7)) { d = vide; o.garder(v); vide = v; jeter(d); }
    }
    return {
      raz: raz, vue: function () { return sur; }, bilan: function () { return { total: total, tetes: tetes, rondes: rondes }; },
      // Un moment à ne pas rater. apres : les ms pendant lesquelles on cherche encore la meilleure image. Il passe même juste après une ronde.
      moment: function (q, t, apres) { var r = RANGS[q] || 1, v; if (moment && r <= moment.r || total >= MAXI.tout && r < 3 || faits[q] >= (q === 'cri' ? MAXI.cri : MAXI.autre) || t - drole < (r > 2 ? 900 : Math.max(2500, o.ecart() * 0.35))) return; v = moment && moment.vue; moment = { q: q, r: r, fin: t + (apres || 1000), vue: frais && t - frais.t < 700 ? frais : null }; jeter(v); },
      // part : vrai quand les photos peuvent partir ; avant le départ, on ne fait que regarder.
      tic: function (t, part) {
        var m; if (t - vu >= Math.max(moment ? 85 : 170, duree * 8)) { vu = t; regarder(t, part); } // jamais plus d'un huitième du temps du téléphone
        if (!part) return; if (moment) { if (t < moment.fin) return; m = moment; moment = null; if (m.vue && m.vue.note && partir(m.vue, m.q, t)) { drole = t; faits[m.q] = (faits[m.q] || 0) + 1; } jeter(m.vue); return; }
        if (fond && fond.note && rondes < MAXI.rondes && total < MAXI.tout && t - dernier >= o.ecart() * (fond.note >= 45 ? 1 : 2)) { rondes++; partir(fond, 'ronde', t); }
      },
      // La course est finie. Personne ne reste sans photo : si aucune tête n'est passée devant la caméra, la moins vide des autres part quand même.
      finir: function (t) { if (moment) { moment.fin = 0; this.tic(t, true); } if (!tetes && fond && fond.note) partir(fond, 'ronde', t); if (!total && vide && vide.note) { var v = vide; vide = null; partir(v, 'mystere', t); } }
    };
  }
  return { N: N, lire: lire, charger: charger, chercher: chercher, noter: noter, regarder: regarder, garder: garder, rendre: rendre, tirer: tirer, Photographe: Photographe, prete: function () { return !!foret; } };
})();
if (typeof globalThis !== 'undefined') globalThis.Visage = Visage;
