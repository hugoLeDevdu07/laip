// Sol en lave : le vrai sol fond. À chaque vague, les volcans (les joueurs sans iPhone) choisissent en secret la valeur qui va sauter. Puis trois pierres sortent
// près de chaque marcheur (iPhone avec LAIP AR), avec un seul décompte : sa pierre est celle sur laquelle il se tient à la fin. Une tape la valide, sans rien rapporter. On marche, on ne court pas, on ne grimpe sur rien.
import { dist, SOL } from './ar-plan.js';

// L'équilibre se calcule à la main. Une pierre qui vaut v et que le volcan vise avec la chance q rapporte v × (1 − q) en moyenne.
// Un volcan malin rend les trois pierres équivalentes : il ne vise jamais la 2, une fois sur trois la 3, deux fois sur trois la 6. Chacune vaut alors 2 :
// 2 × 1 = 3 × 2/3 = 6 × 1/3. La plus folle rapporte trois fois plus, et saute deux fois sur trois.
// Le volcan qui devine juste marque 6 : contre un marcheur imprévisible (une chance sur trois), 6 × 1/3 = 2 aussi. Marcheurs et volcans sont à égalité.
export const PIERRES = [2, 3, 6], VISEES = [0, 1 / 3, 2 / 3], JUSTE = 6;
export const LAVE = { visee: 7, marche: 10, lave: 4.5, rayon: 0.42, trop: 1.9, pas: 0.85 };
// Les vagues spéciales changent le spectacle, jamais l'équilibre. `fois` multiplie tous les gains de la vague, ceux des marcheurs comme ceux des volcans :
// l'espérance reste la même dans les deux camps. Brume : les valeurs ne se lisent que de près. Dérive : les pierres glissent lentement.
export const VAGUES = { calme: 1, brume: 1, derive: 1, double: 2, titan: 3 };
// Deux vagues calmes pour apprendre, puis les spéciales dans le désordre, et le Titan pour finir.
export function programme(n) {
  const l = Array(n).fill('calme'); if (n < 4) return l; l[n - 1] = 'titan';
  const libres = Array.from({ length: n - 3 }, (_, i) => i + 2).sort(() => Math.random() - 0.5), k = ['brume', 'double', 'derive', 'brume', 'derive']; for (let i = 0; i < Math.min(k.length, Math.ceil(libres.length * 0.6)); i++) l[libres[i]] = k[i]; return l;
}
const tirer = (p) => { let r = Math.random(); for (let i = 0; i < p.length; i++) { r -= p[i]; if (r < 0) return i; } return p.length - 1; };
// Le volcan de l'ordinateur apprend les habitudes de chacun, soirée après soirée. Une fois sur deux il joue l'équilibre, sinon il punit l'habitude.
export function viserIA(habitude) { const n = habitude.reduce((a, b) => a + b, 0) + 3; if (Math.random() < 0.5 || n < 6) return tirer(VISEES); const v = habitude.map((h, i) => (h + 1) / n * PIERRES[i]); return v.indexOf(Math.max(...v)); }

export class Lave {
  constructor({ plan, marcheurs, volcans, vagues = 10, ecart = 0 }) {
    Object.assign(this, { plan, vagues, vague: 0, etape: 'lave', t: 99, ev: [], fini: false, ecart });
    this.marcheurs = marcheurs.map((m) => ({ ...plan.auHasard(), id: m.id, ia: !!m.ia, y: 1.4, dx: 0, dy: 0, dz: 1, tP: -9, pose: !!m.ia, points: 0, secs: 0, brules: 0, habitude: m.habitude || [0, 0, 0], choix: [0, 0, 0], pierres: [], allures: [], court: false, sur: null, ancre: null, res: null }));
    this.semees = 0; this.programme = programme(vagues); this.volcans = volcans.map((v) => ({ id: v.id, ia: !!v.ia, points: 0, justes: 0, contre: null, vise: null, res: null })); this.temps = 0;
  }
  get sorte() { return this.programme[Math.max(0, this.vague - 1)]; }
  get fois() { return VAGUES[this.sorte]; }
  marcheur(id) { return this.marcheurs.find((m) => m.id === id); }
  volcan(id) { return this.volcans.find((v) => v.id === id); }
  placer(id, x, y, z, dx, dy, dz) {
    const m = this.marcheur(id); if (!m) return; const p = { x, z, t: this.temps }; m.allures.push(p); while (m.allures.length > 1 && p.t - m.allures[0].t > 0.7) m.allures.shift();
    const a = m.allures[0], v = p.t - a.t > 0.4 ? dist(a, p) / (p.t - a.t) : 0; if (v > LAVE.trop && this.etape === 'marche' && !m.court) { m.court = true; this.ev.push(['court', m.id]); }
    Object.assign(m, { x, y, z, dx, dy, dz, tP: this.temps, pose: true }); if (m.ancre !== null && this.sous(m) !== m.ancre) m.ancre = null;
  }
  viser(id, i) { const v = this.volcan(id); if (v && this.etape === 'visee' && [0, 1, 2].includes(i) && v.contre) v.vise = i; }
  // La pierre sous les pieds, ou null.
  sous(m) { const p = m.pierres.map((q) => ({ q, d: dist(q, m) })).sort((a, b) => a.d - b.d)[0]; return p && p.d <= LAVE.rayon ? p.q.v : null; }
  // Une tape valide la pierre où l'on se tient. On peut encore changer d'avis : il suffit d'en descendre.
  geste(id, g) { const m = this.marcheur(id); if (m && g === 'tape' && this.etape === 'marche') m.ancre = this.sous(m); }
  // Trois pierres à un ou deux pas, espacées entre elles et loin de celles des autres. Dans une petite pièce, on resserre.
  semer() {
    const prises = []; this.semees = this.vague;
    for (const m of this.marcheurs) {
      m.pierres = []; m.court = false; m.sur = null; m.res = null; m.ancre = null; m.allures = []; if (!m.pose) continue;
      for (let serre = 1; m.pierres.length < 3 && serre > 0.4; serre -= 0.1) { m.pierres = []; for (let k = 0; k < 3; k++) { const p = this.plan.auHasard((c) => { const d = dist(c, m); return d > 0.6 * serre && d < 1.9 / serre && !this.plan.mur(m, c) && m.pierres.every((q) => dist(q, c) > LAVE.pas * serre + 0.1) && prises.every((q) => dist(q, c) > 1.1 * serre); }, 90), d = dist(p, m); if (d < 2.6 / serre && !this.plan.mur(m, p) && m.pierres.every((q) => dist(q, p) > LAVE.pas * serre) && prises.every((q) => dist(q, p) > 1.05 * serre)) m.pierres.push(p); } }
      const v = [0, 1, 2].sort(() => Math.random() - 0.5); m.pierres = m.pierres.map((p, k) => ({ x: p.x, z: p.z, x0: p.x, z0: p.z, a: Math.random() * 6.3, v: v[k] })); prises.push(...m.pierres); if (m.pierres.length < 3) m.pierres = [];
    }
  }
  pas(dt) {
    if (this.fini) return; this.t += dt; this.temps += dt; for (const m of this.marcheurs) if (m.ia) this.marcherIA(m, dt);
    // Vingt centimètres autour de sa place, et jamais hors du sol connu : on suit la pierre d'un petit pas.
    if (this.sorte === 'derive' && this.etape === 'marche') for (const m of this.marcheurs) for (const q of m.pierres) { const x = q.x0 + Math.cos(q.a + this.t * 0.5) * 0.2 - Math.cos(q.a) * 0.2, z = q.z0 + Math.sin(q.a + this.t * 0.5) * 0.2 - Math.sin(q.a) * 0.2; if (this.plan.codeEn(x, z) === SOL && !this.plan.frole(this.plan.case(x, z), 1)) { q.x = x; q.z = z; } }
    const D = { visee: LAVE.visee, marche: LAVE.marche, lave: LAVE.lave }[this.etape];
    // Inutile d'attendre quand tous les volcans ont choisi, ou quand tous les marcheurs ont validé leur pierre.
    const vite = this.etape === 'visee' ? this.t > 1 && this.volcans.every((v) => v.vise !== null || v.ia || !v.contre) : this.etape === 'marche' && this.t > 2 && this.presents().length && this.presents().every((m) => m.ancre !== null);
    if (this.t < D && !vite) return;
    if (this.etape === 'lave') { if (this.vague >= this.vagues) { this.fini = true; return; } this.vague++; this.jumeler(); for (const m of this.marcheurs) { m.pierres = []; m.ancre = null; } if (this.volcans.some((v) => !v.ia && v.contre)) return this.aller('visee'); return this.partir(); }
    if (this.etape === 'visee') return this.partir();
    this.monter(); this.aller('lave');
  }
  // Les pierres ne sortent qu'une fois les volcans décidés : personne ne peut viser d'après les pas du marcheur.
  partir() { this.trancher(); this.semer(); this.aller('marche'); }
  presents() { return this.marcheurs.filter((m) => m.pierres.length && (m.ia || this.temps - m.tP < 2)); }
  aller(e) { this.etape = e; this.t = 0; this.ev.push([e]); }
  // Chaque volcan change de marcheur à chaque vague.
  jumeler() { const l = this.marcheurs.filter((m) => m.pose); this.volcans.forEach((v, k) => { v.vise = null; v.res = null; v.contre = l.length ? l[(k + this.vague) % l.length].id : null; }); }
  // Plusieurs volcans sur le même marcheur : le sort choisit l'un d'eux, donc la pierre saute avec les mêmes chances. Aucun : l'ordinateur souffle la lave.
  trancher() {
    for (const v of this.volcans) if (v.contre && v.vise === null) v.vise = v.ia ? viserIA(this.marcheur(v.contre).habitude) : tirer(VISEES);
    for (const m of this.marcheurs) { const l = this.volcans.filter((v) => v.contre === m.id); m.saute = l.length ? l[Math.floor(Math.random() * l.length)].vise : viserIA(m.habitude); }
  }
  monter() {
    for (const m of this.marcheurs) {
      if (!m.pierres.length) { m.res = { quoi: 'absent', points: 0 }; continue; }
      const ici = m.ia || this.temps - m.tP < 2 ? this.sous(m) : null; m.sur = ici;
      if (ici !== null) { m.choix[ici]++; for (let i = 0; i < 3; i++) m.habitude[i] = Math.round((m.habitude[i] * 0.94 + (i === ici)) * 1000) / 1000; }
      const quoi = ici === null ? 'lave' : m.court ? 'court' : m.saute === ici ? 'brule' : 'sec', points = quoi === 'sec' ? PIERRES[ici] * this.fois : 0; m.points += points; if (quoi === 'sec') m.secs++; else m.brules++; m.res = { quoi, points, saute: m.saute, sur: ici }; this.ev.push(['res', m.id, quoi, points]);
    }
    // Un marcheur tombé dans la lave ou qui a couru n'a pas été deviné : son volcan garde la moyenne, 2 points.
    for (const v of this.volcans) { const m = v.contre && this.marcheur(v.contre); if (!m || m.res.quoi === 'absent') { v.res = { quoi: 'repos', points: 2 * this.fois }; v.points += v.res.points; continue; } const juste = m.sur !== null && m.sur === v.vise, points = (m.sur === null ? 2 : juste ? JUSTE : 0) * this.fois; v.points += points; v.justes += +juste; v.res = { quoi: m.sur === null ? 'chute' : juste ? 'juste' : 'rate', points, vise: v.vise }; }
  }
  marcherIA(m, dt) { m.tP = this.temps; if (this.etape !== 'marche' || !m.pierres.length) { m.va = null; return; } m.va ??= Math.floor(Math.random() * 3); const q = m.pierres.find((p) => p.v === m.va), d = dist(m, q), r = Math.min(d, 0.6 * dt); if (d > 0.02) { m.dx = (q.x - m.x) / d; m.dz = (q.z - m.z) / d; m.x += m.dx * r; m.z += m.dz * r; } else m.ancre = m.va; }
}
