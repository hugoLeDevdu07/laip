// Le plan de la pièce, vu de dessus, pour les jeux en réalité augmentée. Les iPhone le remplissent avec leur lidar, case par case.
// Repère commun à tous : le centre de l'image affichée sur la télé. x vers la droite, z vers la pièce, y vers le haut, en mètres.
// Il vit en mémoire le temps de la partie : jamais enregistré, jamais envoyé ailleurs.
export const N = 80, PAS = 0.2, DEMI = N * PAS / 2; // 16 m de côté, cases de 20 cm
export const INCONNU = 0, SOL = 1, MEUBLE = 2, MUR = 3;
const VOISINS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const HAUT = 11; // décimètres : un « meuble » aussi haut est une armoire, ou un mur scanné à moitié
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export class Plan {
  constructor() { this.code = new Uint8Array(N * N); this.haut = new Uint8Array(N * N); this.version = 0; }
  // La case d'un point, ou -1 hors du plan.
  case(x, z) { const a = Math.floor((x + DEMI) / PAS), b = Math.floor((z + DEMI) / PAS); return a >= 0 && b >= 0 && a < N && b < N ? b * N + a : -1; }
  centre(i) { return { x: (i % N + 0.5) * PAS - DEMI, z: (Math.floor(i / N) + 0.5) * PAS - DEMI }; }
  codeEn(x, z) { const i = this.case(x, z); return i < 0 ? INCONNU : this.code[i]; }
  // Hauteur de ce qui est posé là, au-dessus du sol, en mètres.
  hauteur(x, z) { const i = this.case(x, z); return i < 0 ? 0 : this.haut[i] / 10; }
  poser(i, code, haut = 0) { if (!Number.isInteger(i) || i < 0 || i >= N * N || !(code >= 0 && code <= 3)) return; this.code[i] = code; this.haut[i] = Math.max(0, Math.min(30, haut)); }
  // Ce qu'envoie un iPhone : [case, code × 100 + hauteur en décimètres, …]
  recevoir(l) {
    if (!Array.isArray(l) || l.length > 6000 || l.length % 2) return false;
    for (let k = 0; k < l.length; k += 2) { const v = l[k + 1]; if (Number.isInteger(v) && v >= 0 && v < 400) this.poser(l[k], Math.floor(v / 100), v % 100); }
    this.version++; this.zone = null; return true;
  }
  // Ce que rien ne traverse. Un scan n'est jamais complet : un mur vu à moitié ressemble à un meuble bas, et il lui manque des cases.
  // Sont donc solides aussi : ce qui est haut, le bord d'un meuble qui donne sur l'inconnu, et les petits trous entre deux pans de mur.
  solides() {
    if (this.dur && this.durDe === this.version) return this.dur; const s = new Uint8Array(N * N), code = (a, b) => (a < 0 || b < 0 || a >= N || b >= N ? INCONNU : this.code[b * N + a]);
    for (let i = 0; i < N * N; i++) { const a = i % N, b = Math.floor(i / N), k = this.code[i]; if (k === MUR || k === MEUBLE && (this.haut[i] >= HAUT || VOISINS.slice(0, 4).some(([x, y]) => code(a + x, b + y) === INCONNU))) s[i] = 1; }
    for (const pas of [1, N]) for (let r = 0; r < N; r++) for (let q = 0, dernier = -1; q < N; q++) {
      const i = pas === 1 ? r * N + q : q * N + r; if (this.code[i] !== MUR) continue; const trou = q - dernier - 1;
      // Deux cases au plus, quoi qu'on y ait vu : personne n'y passerait. Quatre si le scan n'y montre que du relief. Une porte, elle, montre son sol.
      if (dernier >= 0 && trou > 0 && trou <= 4) { const l = Array.from({ length: trou }, (_, k) => i - (k + 1) * pas); if (trou <= 2 || l.every((j) => this.code[j] === MEUBLE)) for (const j of l) s[j] = 1; } dernier = q;
    }
    this.durDe = this.version; return (this.dur = s);
  }
  // Un mur entre deux points ? Les meubles ne comptent pas. Un quart de mètre de marge aux deux bouts : le scan n'est pas plus précis.
  mur(a, b) { const s = this.solides(), d = dist(a, b); for (let r = 0.25; r <= d - 0.25 + 1e-6; r += 0.05) { const i = this.case(a.x + (b.x - a.x) * r / d, a.z + (b.z - a.z) * r / d); if (i >= 0 && s[i]) return true; } return false; }
  // Les cases de sol où l'on tient debout : dégagées tout autour, et reliées entre elles (la plus grande zone).
  libres() {
    if (this.zone && this.zoneDe === this.version) return this.zone;
    const ok = new Uint8Array(N * N), vu = new Uint8Array(N * N); let zone = [];
    for (let i = 0; i < N * N; i++) if (this.code[i] === SOL && !this.solides()[i]) { const a = i % N, b = Math.floor(i / N); ok[i] = +VOISINS.every(([x, y]) => { const c = a + x, d = b + y; return c >= 0 && d >= 0 && c < N && d < N && this.code[d * N + c] < MEUBLE; }); }
    for (let i = 0; i < N * N; i++) if (ok[i] && !vu[i]) {
      const l = [i]; vu[i] = 1;
      for (let k = 0; k < l.length; k++) { const a = l[k] % N, b = Math.floor(l[k] / N); for (let q = 0; q < 4; q++) { const c = a + VOISINS[q][0], d = b + VOISINS[q][1], j = d * N + c; if (c >= 0 && d >= 0 && c < N && d < N && ok[j] && !vu[j]) { vu[j] = 1; l.push(j); } } }
      if (l.length > zone.length) zone = l;
    }
    this.zoneDe = this.version; return (this.zone = zone);
  }
  surface() { return Math.round(this.libres().length * PAS * PAS * 10) / 10; }
  auHasard(filtre = () => true, essais = 60) {
    const l = this.libres(); let c = null; if (!l.length) return { x: 0, z: 1.5 };
    for (let k = 0; k < essais; k++) { c = this.centre(l[Math.floor(Math.random() * l.length)]); if (filtre(c)) return c; }
    return c;
  }
  // Une créature passe sur le sol et sous les meubles, jamais à travers un mur.
  passe(i) { return (this.code[i] === SOL || this.code[i] === MEUBLE) && !this.solides()[i]; }
  // Des solides à `r` cases ou moins ?
  frole(i, r) { const s = this.solides(), a = i % N, b = Math.floor(i / N); for (let y = Math.max(0, b - r); y <= Math.min(N - 1, b + r); y++) for (let x = Math.max(0, a - r); x <= Math.min(N - 1, a + r); x++) if (s[y * N + x]) return true; return false; }
  // Une petite créature a un corps : à découvert, elle garde une case entre elle et le mur.
  marche(i) { return this.passe(i) && (this.code[i] === MEUBLE || !this.frole(i, 1)); }
  // Une grosse créature (45 cm de rayon au plus) : là où l'on tient debout, à un demi-mètre des murs. Dans une pièce trop étroite, là où l'on tient debout.
  larges() { if (this.vaste && this.vasteDe === this.version) return this.vaste; const l = this.libres(), g = this.relier(l.filter((i) => !this.frole(i, 2))); this.vasteDe = this.version; return (this.vaste = new Set(g.length * PAS * PAS >= 2 ? g : l)); }
  large(i) { return this.larges().has(i); }
  // La plus grande zone d'un seul tenant parmi ces cases.
  relier(l) { const reste = new Set(l); let mieux = []; for (const i of l) { if (!reste.delete(i)) continue; const z = [i]; for (let k = 0; k < z.length; k++) for (const j of [z[k] + 1, z[k] - 1, z[k] + N, z[k] - N]) if (reste.delete(j)) z.push(j); if (z.length > mieux.length) mieux = z; } return mieux; }
  // À chaque pas : le scan vient de montrer un mur là où elle est ? Elle en sort. Sur son chemin ? Elle en cherchera un autre.
  tenir(e, ok) {
    const i = this.case(e.x, e.z); if (e.planVu === this.version && i >= 0 && !this.solides()[i]) return; e.planVu = this.version;
    if (i < 0 || !ok(i)) { const j = this.proche(e.x, e.z, ok, N); if (j >= 0) Object.assign(e, this.centre(j)); e.chemin = null; } else if (e.chemin && !e.chemin.every((p) => ok(this.case(p.x, p.z)))) e.chemin = null;
  }
  proche(x, z, ok = (i) => this.passe(i), max = 12) {
    const i = this.case(Math.max(-DEMI + 0.01, Math.min(DEMI - 0.01, x)), Math.max(-DEMI + 0.01, Math.min(DEMI - 0.01, z))); if (ok(i)) return i;
    const a = i % N, b = Math.floor(i / N); let mieux = -1, m = 1e9;
    for (let r = 1; r <= max && mieux < 0; r++) for (let y = -r; y <= r; y++) for (let w = -r; w <= r; w++) { if (Math.max(Math.abs(w), Math.abs(y)) !== r) continue; const c = a + w, d = b + y, j = d * N + c; if (c < 0 || d < 0 || c >= N || d >= N || !ok(j)) continue; if (w * w + y * y < m) { m = w * w + y * y; mieux = j; } }
    return mieux;
  }
  // Le chemin le plus court, en points à suivre. null si on ne peut pas y aller.
  chemin(de, vers, ok = (i) => this.passe(i)) {
    const A = this.proche(de.x, de.z, ok), B = this.proche(vers.x, vers.z, ok); if (A < 0 || B < 0) return null; if (A === B) return [this.centre(B)];
    const cout = new Float32Array(N * N).fill(1e9), avant = new Int32Array(N * N).fill(-1), seaux = [[A]]; cout[A] = 0; // des seaux par distance : assez précis, et rapide
    for (let s = 0; s < seaux.length; s++) for (let k = 0; seaux[s] && k < seaux[s].length; k++) {
      const i = seaux[s][k]; if (i === B) { s = seaux.length; break; } if (Math.floor(cout[i]) < s) continue; const a = i % N, b = Math.floor(i / N);
      for (let q = 0; q < 8; q++) { const c = a + VOISINS[q][0], d = b + VOISINS[q][1], j = d * N + c; if (c < 0 || d < 0 || c >= N || d >= N || !ok(j) || q > 3 && (!ok(b * N + c) || !ok(d * N + a))) continue; const v = cout[i] + (q > 3 ? 1.414 : 1); if (v < cout[j] - 1e-4) { cout[j] = v; avant[j] = i; const t = Math.floor(v); (seaux[t] ||= []).push(j); } }
    }
    if (avant[B] < 0) return null; const l = []; for (let i = B; i !== A; i = avant[i]) l.push(this.centre(i)); return l.reverse();
  }
  // Voit-on `b` depuis `a` ? Hauteurs au-dessus du sol. Un meuble cache ce qui passe derrière lui, plus bas que son sommet.
  voit(a, b) {
    const d = dist(a, b), n = Math.max(1, Math.ceil(d / 0.1));
    for (let k = 1; k < n; k++) { const u = k / n, i = this.case(a.x + (b.x - a.x) * u, a.z + (b.z - a.z) * u); if (i < 0) continue; const y = a.y + (b.y - a.y) * u; if (this.solides()[i] || this.code[i] === MEUBLE && y < this.haut[i] / 10) return false; }
    return true;
  }
  // Pour les écrans : un rectangle recadré, un signe par case. « . » inconnu, « _ » sol, puis une lettre par hauteur (a = 0 à 10 cm, b = 10 à 20 cm…), en capitale pour un mur.
  vue() {
    if (this.vueDe === this.version && this.vuePrete) return this.vuePrete; let x0 = N, x1 = -1, y0 = N, y1 = -1;
    for (let i = 0; i < N * N; i++) if (this.code[i]) { const a = i % N, b = Math.floor(i / N); x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, b); y1 = Math.max(y1, b); }
    this.vueDe = this.version; if (x1 < 0) return (this.vuePrete = { l: 0, h: 0, x: 0, z: 0, pas: PAS, c: '', m2: 0 });
    let c = ''; for (let b = y0; b <= y1; b++) for (let a = x0; a <= x1; a++) { const i = b * N + a, k = this.code[i]; const dur = this.solides()[i]; c += k === INCONNU && !dur ? '.' : k === SOL && !dur ? '_' : String.fromCharCode((dur ? 65 : 97) + Math.min(25, this.haut[i])); }
    return (this.vuePrete = { l: x1 - x0 + 1, h: y1 - y0 + 1, x: Math.round((x0 * PAS - DEMI) * 10) / 10, z: Math.round((y0 * PAS - DEMI) * 10) / 10, pas: PAS, c, m2: this.surface() });
  }
  // Un salon imaginaire de 6 m sur 5 : pour essayer sans iPhone, pour les essais et les mesures.
  static temoin() {
    const p = new Plan(), bloc = (x, z, l, h, code, haut) => { for (let a = x + 0.1; a < x + l; a += PAS) for (let b = z + 0.1; b < z + h; b += PAS) p.poser(p.case(a, b), code, haut); };
    bloc(-3.2, -0.2, 6.4, 5.6, MUR, 24); bloc(-3, 0, 6, 5.2, SOL, 0);
    bloc(-0.8, 0, 1.6, 0.4, MEUBLE, 5); bloc(-1.2, 3.4, 2.2, 0.8, MEUBLE, 8); bloc(-0.6, 2, 1.2, 0.6, MEUBLE, 4); // meuble télé, canapé, table basse
    bloc(2.2, 3, 0.8, 1.6, MEUBLE, 9); bloc(-3, 1.6, 0.4, 1.4, MUR, 19); bloc(1.8, 0.4, 0.6, 0.6, MEUBLE, 10); bloc(-3, 4.4, 0.8, 0.8, MEUBLE, 7); // buffet, bibliothèque, fauteuil, coffre
    p.version = 1; return p;
  }
}
