// Bowling Comète, la physique d'un lancer : une boule de 6,8 kg, une piste huilée, des quilles d'un kilo et demi, aux vraies mesures.
// Mètres, secondes, kilos. x vers la droite, y vers le haut, z vers le joueur : la boule file vers les z négatifs, comme dans la scène en 3D.
// Tout le lancer est calculé d'un coup au moment où la boule part. Les écrans reçoivent le film et le rejouent : aucun hoquet de Wi-Fi ne se voit.
export const PISTE = { long: 18.29, demi: 0.525, rigole: 0.237, creux: 0.09, fosse: 0.6, huile: 11, pas: 0.3048, rang: 0.264 };
export const BOULE = { r: 0.108, m: 6.8 };
export const QUILLE = { haut: 0.381, centre: 0.147, m: 1.53, base: 0.027 };
const EFFET = 36, G = 9.81, IT = 0.0125, IA = 0.0021;
// Le profil d'une quille : des sphères le long de son axe, [hauteur, rayon].
export const PROFIL = [[0.042, 0.037], [0.075, 0.0525], [0.114, 0.0605], [0.15, 0.0575], [0.183, 0.047], [0.216, 0.0325], [0.25, 0.0235], [0.283, 0.0262], [0.316, 0.0312], [0.348, 0.033]];
const NP = PROFIL.length, PL = Float64Array.from(PROFIL, (p) => p[0] - QUILLE.centre), PR = Float64Array.from(PROFIL, (p) => p[1]);
// Rebond et frottement de chaque rencontre.
const CHOCS = { boule: [0.72, 0.14], quille: [0.66, 0.2], sol: [0.35, 0.28], mur: [0.5, 0.2], fosse: [0.05, 0.6] };
// La place des quilles : la première devant, puis un rang de plus à chaque fois. Quatre rangs font les dix quilles.
export function triangle(rangs = 4) { const l = []; for (let r = 0; r < rangs; r++) for (let i = 0; i <= r; i++) l.push([(i - r / 2) * PISTE.pas, -PISTE.long - r * PISTE.rang]); return l; }
// Au-delà de quatre rangs (le mode Avalanche), la piste s'élargit avec le triangle.
export const demi = (rangs) => (rangs > 4 ? (rangs - 1) * PISTE.pas / 2 + 0.07 : PISTE.demi);
// La boule de l'avalanche grossit aussi, sinon elle se perdrait dans la forêt de quilles.
export const grosseur = (rangs) => (rangs > 4 ? 1 + (rangs - 4) * 0.13 : 1);
export const fond = (rangs) => PISTE.long + (rangs - 1) * PISTE.rang + 0.1;

function corps(x, y, z, m, it, ia) { return { px: x, py: y, pz: z, qx: 0, qy: 0, qz: 0, qw: 1, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, ax: 0, ay: 1, az: 0, im: 1 / m, iT: 1 / it, iA: 1 / ia, dort: false, calme: 0, touche: false, i: 0, x0: 0, z0: 0, tombe: false, fosse: 0, parti: false, fige: false, d: null }; }
// Toutes les fiches de contact ont la même forme et resservent d'un pas à l'autre : le calcul va cinq à dix fois plus vite.
const VIDE = { im: 0, iT: 0, iA: 0, ax: 0, ay: 1, az: 0, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, px: 0, py: 0, pz: 0 };
function fiche() { return { A: VIDE, D: null, nx: 0.5, ny: 0.5, nz: 0.5, ax: 0.5, ay: 0.5, az: 0.5, bx: 0.5, by: 0.5, bz: 0.5, prof: 0.5, e: 0.5, mu: 0.5, jn: 0.5, jt: 0.5, ju: 0.5, x: 0.5, y: 0.5, z: 0.5, but: 0.5, kn: 0.5, kt: 0.5, ku: 0.5, tx: 0.5, ty: 0.5, tz: 0.5, ux: 0.5, uy: 0.5, uz: 0.5 }; }
// La vitesse des deux corps l'un par rapport à l'autre au point de contact ; rend sa part le long de la normale.
function rel(c) { const A = c.A, D = c.D; let x = A.vx + A.wy * c.az - A.wz * c.ay, y = A.vy + A.wz * c.ax - A.wx * c.az, z = A.vz + A.wx * c.ay - A.wy * c.ax; if (D) { x -= D.vx + D.wy * c.bz - D.wz * c.by; y -= D.vy + D.wz * c.bx - D.wx * c.bz; z -= D.vz + D.wx * c.by - D.wy * c.bx; } c.x = x; c.y = y; c.z = z; return x * c.nx + y * c.ny + z * c.nz; }
function tourner(b, h) {
  const x = b.wx * h / 2, y = b.wy * h / 2, z = b.wz * h / 2, { qx, qy, qz, qw } = b;
  b.qx = qx + x * qw + y * qz - z * qy; b.qy = qy + y * qw + z * qx - x * qz; b.qz = qz + z * qw + x * qy - y * qx; b.qw = qw - x * qx - y * qy - z * qz;
  const n = 1 / Math.sqrt(b.qx * b.qx + b.qy * b.qy + b.qz * b.qz + b.qw * b.qw); b.qx *= n; b.qy *= n; b.qz *= n; b.qw *= n;
  b.ax = 2 * (b.qx * b.qy - b.qw * b.qz); b.ay = 1 - 2 * (b.qx * b.qx + b.qz * b.qz); b.az = 2 * (b.qy * b.qz + b.qw * b.qx);
}
// L'effet d'une impulsion (x, y, z) appliquée en r.
function pousser(b, rx, ry, rz, x, y, z) {
  if (!b || !b.im) return; b.vx += x * b.im; b.vy += y * b.im; b.vz += z * b.im;
  const tx = ry * z - rz * y, ty = rz * x - rx * z, tz = rx * y - ry * x, d = (b.iA - b.iT) * (b.ax * tx + b.ay * ty + b.az * tz); b.wx += b.iT * tx + d * b.ax; b.wy += b.iT * ty + d * b.ay; b.wz += b.iT * tz + d * b.az;
}
function masse(b, rx, ry, rz, x, y, z) { // l'inverse de la masse ressentie en r dans la direction (x, y, z)
  if (!b || !b.im) return 0; const tx = ry * z - rz * y, ty = rz * x - rx * z, tz = rx * y - ry * x, d = b.ax * tx + b.ay * ty + b.az * tz; return b.im + b.iT * (tx * tx + ty * ty + tz * tz) + (b.iA - b.iT) * d * d;
}

// o : { x: départ en mètres, a: angle en radians (positif à droite), v: vitesse en m/s, e: effet de -1 à 1 (positif, elle tourne à droite), h: hauteur du lâcher de 0 à 1,
//       quilles: [[x, z], …] encore debout, rangs, seule: vrai pour ne calculer que la boule }
export function lancer(o) {
  const rangs = o.rangs || 4, DEMI = demi(rangs), K = grosseur(rangs), R = BOULE.r * K, M = BOULE.m * K * K * K, I = 0.4 * M * R * R, MUR = DEMI + Math.max(PISTE.rigole, 2 * R + 0.02), bout = fond(rangs), B = corps(o.x, R + 0.02 + (o.h || 0) * 0.45, o.z || 0, M, I, I), Q = (o.seule ? [] : o.quilles).map(([x, z], i) => Object.assign(corps(x, QUILLE.centre, z, QUILLE.m, IT, IA), { i, dort: true, x0: x, z0: z }));
  B.vx = Math.sin(o.a) * o.v; B.vz = -Math.cos(o.a) * o.v; B.vy = (o.h || 0) * 0.9;
  // La main donne un peu de roulement vers l'avant, et l'effet autour de la direction du lancer : c'est lui qui fait mordre la boule là où l'huile s'arrête.
  // Il grandit avec la vitesse, pour qu'un même tour de poignet courbe la boule autant, lancée doucement ou fort : à fond, presque toute la largeur de la piste.
  B.wx = -0.45 * o.v / R; B.wz = -(o.e || 0) * EFFET * (o.v / 9.6) ** 2.2 - 0.45 * B.vx / R;
  const film = { dt: 1 / 60, b: [], q: {}, sons: [], impact: null, verdict: 0, duree: 0, rigole: false }, pres = PISTE.long - 0.35, limite = o.limite || 9;
  let t = 0, nc = 0, image = 0, passage = null, fini = 0, dernier = 0; const C = [], reserve = [], CHOC = { ...CHOCS, ...o.choc }, tous = [B, ...Q], fin1 = 1 / (o.finesse || (rangs > 6 ? 960 : 1440)), fin2 = 2 * fin1;
  const bruit = (nom, force) => { const l = film.sons, d = l[l.length - 1]; if (d && d[1] === nom && t - d[0] < (nom === 'quille' ? 0.028 : 0.12)) { d[2] = Math.max(d[2], Math.round(force * 100)); return; } l.push([Math.round(t * 1000), nom, Math.round(force * 100)]); };
  // Chaque image ne garde que l'écart avec la précédente : le film pèse deux fois moins sur le Wi-Fi.
  function noter(l, d, b) { for (const [i, x] of [b.px, b.py, b.pz, b.qx, b.qy, b.qz, b.qw].entries()) { const n = Math.round(x * 1000); l.push(n - (d[i] || 0)); d[i] = n; } }
  const dB = [];
  function filmer() {
    noter(film.b, dB, B);
    for (const q of Q) if (q.touche && !q.fige) { const f = film.q[q.i] || (film.q[q.i] = { d: image, v: [] }); noter(f.v, q.d ||= [], q); if (q.dort) q.fige = true; }
    image++;
  }
  function contact(A, D, nx, ny, nz, ax, ay, az, bx, by, bz, prof, K) {
    const c = reserve[nc] || (reserve[nc] = fiche()); nc++; C.push(c); c.A = A; c.D = D; c.nx = nx; c.ny = ny; c.nz = nz; c.ax = ax; c.ay = ay; c.az = az; c.bx = bx; c.by = by; c.bz = bz; c.prof = prof; c.e = K[0]; c.mu = K[1]; c.jn = 0; c.jt = 0; c.ju = 0;
  }
  // Une sphère (cx, cy, cz, r) du corps b contre la piste, les rigoles, les joues et la fosse.
  function decor(b, cx, cy, cz, r, boule) {
    const rx = cx - b.px, ry = cy - b.py, rz = cz - b.pz, m = Math.abs(cx), c = cx < 0 ? -1 : 1, K = boule ? [0.18, 0] : CHOC.sol;
    if (-cz > bout + 0.02) { // la fosse, plus basse, et son coussin
      const p = r - (cy + PISTE.fosse); if (p > 0) contact(b, null, 0, 1, 0, rx, ry - r, rz, 0, 0, 0, p, CHOC.fosse); const f = r - (cz + bout + 0.95); if (f > 0) contact(b, null, 0, 0, 1, rx, ry, rz - r, 0, 0, 0, f, CHOC.fosse);
      const w = m + r - MUR; if (w > 0) contact(b, null, -c, 0, 0, rx + c * r, ry, rz, 0, 0, 0, w, CHOC.mur); if (cy < 0 && cz + bout + 0.02 > -r) contact(b, null, 0, 0, -1, rx, ry, rz + r, 0, 0, 0, r + cz + bout, CHOC.fosse); return;
    }
    if (m <= DEMI) { if (cy < r && cy > -r) contact(b, null, 0, 1, 0, rx, ry - r, rz, 0, 0, 0, r - cy, K); return; }
    const dx = m - DEMI; let p = r - (cy + PISTE.creux); if (p > 0) contact(b, null, 0, 1, 0, rx, ry - r, rz, 0, 0, 0, p, boule ? [0.1, 0] : CHOC.sol);
    if (cy < 0) { if (dx < r) contact(b, null, c, 0, 0, rx - c * r, ry, rz, 0, 0, 0, r - dx, CHOC.sol); } else { const d = Math.sqrt(dx * dx + cy * cy); if (d < r && d > 1e-6) contact(b, null, c * dx / d, cy / d, 0, rx - c * dx, ry - cy, rz, 0, 0, 0, r - d, K); }
    p = m + r - MUR; if (p > 0 && (boule || -cz > PISTE.long - 0.6)) contact(b, null, -c, 0, 0, rx + c * r, ry, rz, 0, 0, 0, p, boule ? [0.1, 0.02] : CHOC.mur);
  }
  // La base d'une quille est un disque : on teste son point le plus bas, l'opposé et les deux de côté.
  function socle(b) {
    const h = -QUILLE.centre; let ux = b.ax * b.ay, uy = b.ay * b.ay - 1, uz = b.az * b.ay, n = Math.sqrt(ux * ux + uy * uy + uz * uz); if (n < 1e-3) { ux = 1; uy = 0; uz = 0; n = 1; } const k = QUILLE.base / n; ux *= k; uy *= k; uz *= k;
    const vx = b.ay * uz - b.az * uy, vy = b.az * ux - b.ax * uz, vz = b.ax * uy - b.ay * ux, ox = b.ax * h, oy = b.ay * h, oz = b.az * h;
    for (let i = 0; i < 4; i++) { const s = i & 1 ? -1 : 1, x = ox + (i < 2 ? ux : vx) * s, y = oy + (i < 2 ? uy : vy) * s, z = oz + (i < 2 ? uz : vz) * s, py = b.py + y; if (py < 0 && py > -0.05 && Math.abs(b.px + x) <= DEMI && -(b.pz + z) < bout + 0.02) contact(b, null, 0, 1, 0, x, y, z, 0, 0, 0, -py, CHOC.sol); }
  }
  function reveiller(q) { q.dort = false; q.calme = 0; q.touche = true; }
  function pas(h) {
    C.length = 0; nc = 0;
    // La boule sur la piste : l'huile la laisse glisser, le bois sec la fait mordre et tourner.
    if (B.py < R + 0.004 && Math.abs(B.px) <= DEMI && -B.pz < bout) {
      const gx = B.vx + B.wz * R, gz = B.vz - B.wx * R, g = Math.sqrt(gx * gx + gz * gz), mu = -B.pz < PISTE.huile ? (Math.abs(B.px) > DEMI - 0.165 ? 0.07 : 0.035) : Math.min(0.19, 0.035 + (-B.pz - PISTE.huile) * 0.2);
      if (g > 1e-4) { const j = Math.min(mu * G * M * h, g * M * 2 / 7), ix = -gx / g * j, iz = -gz / g * j; pousser(B, 0, -R, 0, ix, 0, iz); }
    }
    B.vy -= G * h; for (const q of Q) if (!q.dort) q.vy -= G * h;
    decor(B, B.px, B.py, B.pz, R, true);
    for (const q of Q) {
      if (q.parti) continue; const dx = q.px - B.px, dy = q.py - B.py, dz = q.pz - B.pz;
      if (dx * dx + dy * dy + dz * dz < (R + 0.253) * (R + 0.253)) { let mieux = 0, k = -1, bx, by, bz, bd; for (let i = 0; i < NP; i++) { const l = PL[i], x = q.px + q.ax * l - B.px, y = q.py + q.ay * l - B.py, z = q.pz + q.az * l - B.pz, d = Math.sqrt(x * x + y * y + z * z), p = PR[i] + R - d; if (p > mieux) { mieux = p; k = i; bx = x; by = y; bz = z; bd = d; } }
        if (k >= 0) { const nx = bx / bd, ny = by / bd, nz = bz / bd, l = PL[k], r = PR[k]; if (q.dort) reveiller(q); contact(q, B, nx, ny, nz, q.ax * l - nx * r, q.ay * l - ny * r, q.az * l - nz * r, nx * R, ny * R, nz * R, mieux, CHOC.boule); if (film.impact === null) film.impact = Math.round(t * 1000); } }
      if (q.dort) continue; socle(q); const bas = Math.abs(q.ay) * 0.24, loin = -q.pz > bout - 0.25; if (loin || q.py - bas < 0.08 || Math.abs(q.px) > MUR - 0.3) for (let i = 0; i < NP; i++) { const l = PL[i], r = PR[i], y = q.py + q.ay * l, x = q.px + q.ax * l; if (loin || y < r || Math.abs(x) + r > MUR) decor(q, x, y, q.pz + q.az * l, r, false); }
    }
    for (let i = 0; i < Q.length; i++) { const a = Q[i]; if (a.parti) continue; for (let j = i + 1; j < Q.length; j++) {
      const b = Q[j]; if (a.dort && b.dort || b.parti) continue; const dx = a.px - b.px, dy = a.py - b.py, dz = a.pz - b.pz; if (dx * dx + dy * dy + dz * dz > 0.18) continue; let p1 = 0, p2 = 0, i1 = -1, i2 = -1, j1 = 0, j2 = 0;
      // Deux points de contact au plus : le plus enfoncé, puis le suivant.
      for (let u = 0; u < NP; u++) {
        const la = PL[u], ra = PR[u], hx = dx + a.ax * la, hy = dy + a.ay * la, hz = dz + a.az * la, au = hx * b.ax + hy * b.ay + hz * b.az, ec = hx * hx + hy * hy + hz * hz - au * au, rm = ra + 0.0605; if (ec > rm * rm) continue;
        for (let w = 0; w < NP; w++) { const k = au - PL[w], d2 = ec + k * k, r = ra + PR[w]; if (d2 >= r * r || d2 < 1e-9) continue; const p = r - Math.sqrt(d2); if (p > p1) { p2 = p1; i2 = i1; j2 = j1; p1 = p; i1 = u; j1 = w; } else if (p > p2) { p2 = p; i2 = u; j2 = w; } }
      }
      for (let n = 0; n < 2; n++) { const u = n ? i2 : i1, w = n ? j2 : j1; if (u < 0) break; if (a.dort) reveiller(a); if (b.dort) reveiller(b); const la = PL[u], lb = PL[w], x = dx + a.ax * la - b.ax * lb, y = dy + a.ay * la - b.ay * lb, z = dz + a.az * la - b.az * lb, d = 1 / Math.sqrt(x * x + y * y + z * z), nx = x * d, ny = y * d, nz = z * d, ra = PR[u], rb = PR[w]; contact(a, b, nx, ny, nz, a.ax * la - nx * ra, a.ay * la - ny * ra, a.az * la - nz * ra, b.ax * lb + nx * rb, b.ay * lb + ny * rb, b.az * lb + nz * rb, n ? p2 : p1, CHOC.quille); }
    } }
    for (const c of C) {
      const v = rel(c); c.but = v < -0.25 ? -c.e * v : 0; c.kn = 1 / (masse(c.A, c.ax, c.ay, c.az, c.nx, c.ny, c.nz) + masse(c.D, c.bx, c.by, c.bz, c.nx, c.ny, c.nz)); const w = Math.abs(c.ny) < 0.8, n = 1 / Math.sqrt(w ? c.nz * c.nz + c.nx * c.nx : c.nz * c.nz + c.ny * c.ny); c.tx = w ? c.nz * n : 0; c.ty = w ? 0 : -c.nz * n; c.tz = (w ? -c.nx : c.ny) * n; c.ux = c.ny * c.tz - c.nz * c.ty; c.uy = c.nz * c.tx - c.nx * c.tz; c.uz = c.nx * c.ty - c.ny * c.tx;
      c.kt = 1 / (masse(c.A, c.ax, c.ay, c.az, c.tx, c.ty, c.tz) + masse(c.D, c.bx, c.by, c.bz, c.tx, c.ty, c.tz)); c.ku = 1 / (masse(c.A, c.ax, c.ay, c.az, c.ux, c.uy, c.uz) + masse(c.D, c.bx, c.by, c.bz, c.ux, c.uy, c.uz));
      if (v < -0.5) bruit(c.D === B ? 'boule' : c.D ? 'quille' : c.A === B ? 'piste' : 'bois', Math.min(1, -v / 8));
    }
    for (let it = 0; it < 8; it++) for (const c of C) {
      let v = rel(c), j = Math.max(0, c.jn + (c.but - v) * c.kn), d = j - c.jn; c.jn = j; if (d) { pousser(c.A, c.ax, c.ay, c.az, c.nx * d, c.ny * d, c.nz * d); pousser(c.D, c.bx, c.by, c.bz, -c.nx * d, -c.ny * d, -c.nz * d); } if (!c.mu) continue; const m = c.mu * c.jn; rel(c);
      j = Math.max(-m, Math.min(m, c.jt - (c.x * c.tx + c.y * c.ty + c.z * c.tz) * c.kt)); d = j - c.jt; c.jt = j; v = Math.max(-m, Math.min(m, c.ju - (c.x * c.ux + c.y * c.uy + c.z * c.uz) * c.ku)); const e = v - c.ju; c.ju = v;
      const x = c.tx * d + c.ux * e, y = c.ty * d + c.uy * e, z = c.tz * d + c.uz * e; pousser(c.A, c.ax, c.ay, c.az, x, y, z); pousser(c.D, c.bx, c.by, c.bz, -x, -y, -z);
    }
    for (const c of C) { const p = Math.min(0.01, c.prof - 0.0004) * 0.25, s = c.A.im + (c.D ? c.D.im : 0); if (p <= 0) continue; const a = p * c.A.im / s; c.A.px += c.nx * a; c.A.py += c.ny * a; c.A.pz += c.nz * a; if (c.D) { const b = p * c.D.im / s; c.D.px -= c.nx * b; c.D.py -= c.ny * b; c.D.pz -= c.nz * b; } }
    for (const b of tous) {
      if (b.dort) continue; b.px += b.vx * h; b.py += b.vy * h; b.pz += b.vz * h; tourner(b, h); if (b === B) continue; if ((b.ay < 0.9) !== !!b.tombe) { b.tombe = b.ay < 0.9; dernier = t; } const f = 1 - 0.35 * h, w = 1 - 0.9 * h; b.vx *= f; b.vz *= f; b.wx *= w; b.wy *= w; b.wz *= w;
      const bouge = b.vx * b.vx + b.vy * b.vy + b.vz * b.vz + 0.02 * (b.wx * b.wx + b.wy * b.wy + b.wz * b.wz); b.calme = bouge < 0.0025 ? b.calme + h : 0; if (-b.pz > bout + 0.15) b.fosse = (b.fosse || 0) + h; // Une quille penchée au bord de l'équilibre bouge à peine avant de basculer : elle ne s'endort que droite, couchée ou vraiment calée.
      if (b.calme > (b.ay > 0.985 || Math.abs(b.ay) < 0.3 ? 0.22 : 0.9) || b.fosse > 1.1) { b.dort = true; if (b.fosse) b.parti = true; b.vx = b.vy = b.vz = b.wx = b.wy = b.wz = 0; }
    }
    if (B.py < 0.05 && Math.abs(B.px) > DEMI && !film.rigole && -B.pz < PISTE.long - 0.1) { film.rigole = true; bruit('rigole', 0.7); }
  }
  filmer(); let prochaine = film.dt;
  while (t < limite) {
    const pres2 = -B.pz > pres, h = !pres2 && !Q.some((q) => !q.dort) ? 1 / 360 : film.impact === null || t * 1000 - film.impact < 700 ? fin1 : fin2; pas(h); t += h; if (passage === null && -B.pz >= PISTE.long - 0.06 - R) passage = [B.px, Math.atan2(B.vx, -B.vz), Math.hypot(B.vx, B.vz), t];
    if (t >= prochaine - 1e-9) { filmer(); prochaine += film.dt; } if (o.seule && passage) break;
    if (film.impact !== null && t * 1000 - film.impact > 4500) break;
    if (-B.pz > bout + 0.5 && Q.every((q) => q.dort)) { fini += h; if (fini > 0.35) break; } else fini = 0;
  }
  const debout = [], tombees = []; for (const q of Q) (q.ay > 0.9 && q.py > QUILLE.centre - 0.03 && Math.abs(q.px) < DEMI + 0.02 && !q.parti ? debout : tombees).push(q.i);
  // Le verdict tombe dès que plus aucune quille ne bascule : inutile d'attendre qu'elles aient fini de rouler.
  film.duree = Math.round(t * 1000); film.verdict = Math.round(Math.min(t, film.impact === null ? t - 0.4 : Math.max(film.impact / 1000 + 1, dernier + 0.45)) * 1000); return { film, passage, debout, tombees, places: Object.fromEntries(debout.map((i) => [i, [Q[i].touche ? Q[i].px : Q[i].x0, Q[i].touche ? Q[i].pz : Q[i].z0]])), t };
}
