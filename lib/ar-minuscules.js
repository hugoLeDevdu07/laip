// La Nuit des Minuscules : la nuit, deux peuples hauts comme un pouce sortent de sous les meubles du vrai salon. Les Braises et les Rosées ramènent
// de la lumière à leur village. Les étoiles flottent trop haut pour eux : il leur faut un géant. Le géant voit le salon par l'iPhone et décroche les étoiles
// d'une tape ; les Minuscules, dirigés depuis un téléphone ordinaire, ramassent la lumière tombée et la portent chez eux. Personne ne gagne seul.
// Une manche, sans réseau. Tout se mesure en mètres et en secondes. L'équilibre se mesure avec outils/minuscules-mesures.js.
import { dist, MEUBLE } from './ar-plan.js';

export const NUIT = {
  // Une blanche demande 2 tapes et vaut 1 lumière ; une dorée, 5 tapes et 2 lumières : un peu moins par tape (0,4 contre 0,5), mais elle se porte en un seul voyage.
  blanche: { coups: 2, vaut: 1 }, doree: { coups: 5, vaut: 2 }, doreeSur: 6, // une étoile sur six est dorée
  portee: 3.2, ecart: 0.3, auMoins: 7,   // jusqu'où porte un géant (m), et de combien il peut viser à côté (m, puis degrés au moins)
  chute: 0.8, renait: 2.6, dureGoutte: 25, pluie: 7, // une étoile met 0,8 s à tomber ; une lumière au sol s'éteint après 25 s, 7 s sous l'averse
  vitesse: 0.75, sac: 3, poids: 0.18,    // un Minuscule porte 3 lumières au plus ; chacune le ralentit de 18 %. Tout risquer en un voyage, ou assurer.
  corps: 0.24,                           // la place que prend un Minuscule et sa monture
  prendre: 0.26, nid: 0.42, halo: 0.75,  // rayons : ramasser, livrer, et le halo du village où personne ne peut le renverser
  renverse: 5, dos: 2, calme: 9,         // 5 tapes d'un géant rival renversent un Minuscule : 2 s sur le dos, sa lumière par terre, puis 9 s de paix
  souffle: 4.5,                          // après avoir renversé quelqu'un, le géant reprend son souffle : autant de temps sans décrocher d'étoile
  chatouille: 0.6, rire: 4, gratte: 0.45, plume: 9, // aux pieds du géant rival, une plume le fait rire 4 s ; chaque tape lui rend 0,45 s. Une plume toutes les 9 s.
  lune: { crans: 3, vaut: 4, dure: 28, pres: 0.5 }, // la Lune s'ouvre à deux : un Minuscule la tient, son géant tourne le téléphone comme une clé, trois crans
  chat: { vitesse: 0.62, course: 1.05, flair: 2.2, griffe: 0.32, coups: 3, sieste: 6 },
  appel: 3, aube: 15, tapes: 0.09,       // les 15 dernières secondes comptent double, pour les deux camps
};
// Chaque nuit ajoute une règle. Court : deux nuits. Normal : quatre. Long : six. Toujours un nombre pair : le géant change de camp à chaque nuit.
export const NUITS = { 2: ['lune', 'chat'], 4: ['calme', 'lune', 'averse', 'chat'], 6: ['calme', 'lune', 'averse', 'chat', 'averse', 'lunechat'] };
const angle = (h, c) => { const dx = c.x - h.x, dy = c.y - h.y, dz = c.z - h.z, d = Math.hypot(dx, dy, dz) || 1; return Math.acos(Math.max(-1, Math.min(1, (dx * h.dx + dy * h.dy + dz * h.dz) / d))) * 57.3; };
const proche = (l, p) => l.reduce((m, q) => (!m || dist(q, p) < dist(m, p) ? q : m), null);

export class Minuscules {
  // clans : deux fois { geants: [{ id, ia }], petits: [{ id, ia }] }. L'ordinateur complète : autant de géants et de Minuscules des deux côtés.
  // `adresse` : à quel point l'ordinateur joue bien dans chaque camp, 1 en temps normal.
  constructor({ plan, clans, duree = 80, nuit = 'calme', echange = false, adresse = [1, 1] }) {
    const G = Math.max(1, ...clans.map((c) => c.geants.length)), P = Math.max(1, ...clans.map((c) => c.petits.length));
    Object.assign(this, { plan, duree, nuit, adresse, t: 0, ev: [], fini: false, n: 0, lumieres: [0, 0], gouttes: [], etoiles: [], naissances: [], balises: [], lune: null, chat: null, aube: false, G, P });
    this.luneA = nuit.includes('lune') ? duree * (0.32 + Math.random() * 0.1) : null; this.nids = this.villages(); if (echange) this.nids.reverse();
    const remplir = (l, n, sorte, c) => [...l, ...Array.from({ length: n - l.length }, (_, i) => ({ id: `${sorte}${c}${i}`, ia: true, figurant: true }))];
    this.geants = clans.flatMap((c, k) => remplir(c.geants, G, 'h', k).map((g) => ({ ...this.pres(this.nids[k], 1.2), y: 1.4, dx: 0, dy: -0.3, dz: 1, id: g.id, clan: k, ia: !!g.ia, figurant: !!g.figurant, etoiles: 0, renverses: 0, crans: 0, bloque: 0, rire: 0, vise: null, vu: undefined, tP: -9, pose: !!g.ia, chemin: null, pense: Math.random(), dernier: -9, vite: 0 })));
    this.petits = clans.flatMap((c, k) => remplir(c.petits, P, 'm', k).map((p) => ({ ...this.pres(this.nids[k], 0.5), y: 0.1, id: p.id, clan: k, ia: !!p.ia, figurant: !!p.figurant, sac: [], livre: 0, coups: 0, coupsDe: -9, dos: 0, calme: 3, plume: 4, chemin: null, pense: Math.random(), appel: 0, rit: 0 })));
    if (nuit.includes('chat')) this.chat = { ...plan.auHasard((q) => this.nids.every((v) => dist(v, q) > 1.2)), y: 0.2, etat: 'rode', chemin: null, coups: 0, coupsDe: -9, dort: 3 };
    while (this.etoiles.length < this.assez()) this.naitre();
  }
  assez() { return 1 + this.G * 2 + Math.floor(this.P / 2); }
  // Les deux villages : loin l'un de l'autre, chacun avec de la place autour.
  villages() {
    let m = null; for (let k = 0; k < 160; k++) { const a = this.plan.auHasard(), b = this.plan.auHasard(), d = Math.min(3.6, dist(a, b)); if (!m || d > m.d) m = { d, l: [a, b] }; }
    return m.l.sort((a, b) => a.x - b.x);
  }
  pres(v, r) { return this.plan.auHasard((q) => dist(q, v) < r + 0.3 && !this.plan.mur(q, v), 200); }
  geant(id) { return this.geants.find((g) => g.id === id); }
  petit(id) { return this.petits.find((p) => p.id === id); }
  charge(p) { return p.sac.reduce((s, v) => s + v, 0); }
  cache(p) { return this.plan.codeEn(p.x, p.z) === MEUBLE; }
  abrite(p) { return dist(p, this.nids[p.clan]) < NUIT.halo; }

  // ---------- ce qui flotte et ce qui tombe ----------
  // Les étoiles naissent à mi-chemin des deux villages, à un mètre près : aucun camp n'en a plus à sa porte.
  naitre() {
    const [a, b] = this.nids, p = this.plan.auHasard((q) => Math.abs(dist(q, a) - dist(q, b)) < 1.1 && this.etoiles.every((e) => dist(e, q) > 0.7), 90), or = Math.random() < 1 / NUIT.doreeSur;
    this.etoiles.push({ ...p, bx: p.x, bz: p.z, y: 1 + Math.random() * 0.6, n: ++this.n, or, coups: 0, phase: Math.random() * 6.3 });
  }
  poser(x, z, vaut) { const i = this.plan.proche(x, z, (k) => this.plan.marche(k)), p = i < 0 ? { x, z } : this.plan.centre(i); this.gouttes.push({ n: ++this.n, x: p.x + (Math.random() - 0.5) * 0.12, z: p.z + (Math.random() - 0.5) * 0.12, vaut, reste: this.nuit === 'averse' ? NUIT.pluie : NUIT.dureGoutte, vole: 0 }); return this.gouttes[this.gouttes.length - 1]; }

  // ---------- le géant ----------
  // L'iPhone dit où il est et où il regarde ; `vu` : ce qu'il voit au bout du viseur d'après son lidar (« e12 » une étoile, « m3 » un Minuscule, « chat », « lune », null rien).
  placer(id, x, y, z, dx, dy, dz, vu) {
    const g = this.geant(id); if (!g) return; const s = this.t - g.tP; if (g.pose && s > 0.05 && s < 1) g.vite += (Math.hypot(x - g.x, z - g.z) / s - g.vite) * 0.4; Object.assign(g, { x, y, z, dx, dy, dz, vu, tP: this.t, pose: true });
  }
  // Tout ce qu'un géant peut toucher, avec un nom.
  cibles(g) {
    const l = this.etoiles.map((e) => ({ nom: 'e' + e.n, x: e.x, y: e.y, z: e.z, e }));
    this.petits.forEach((p, i) => { if (p.clan !== g.clan && !p.dos && p.calme <= 0 && !this.abrite(p)) l.push({ nom: 'm' + i, x: p.x, y: 0.12, z: p.z, p }); });
    if (this.chat && this.chat.etat !== 'dort') l.push({ nom: 'chat', x: this.chat.x, y: 0.2, z: this.chat.z, chat: true });
    if (this.lune) l.push({ nom: 'lune', x: this.lune.x, y: 0.25, z: this.lune.z, lune: true });
    return l;
  }
  // Est-ce au bout du viseur ? La distance, l'écart, jamais à travers un mur, et rien devant.
  atteint(g, c) {
    const d = Math.hypot(c.x - g.x, c.y - g.y, c.z - g.z); if (d > NUIT.portee || d < 0.15 || this.plan.mur(g, c)) return false;
    if (angle(g, c) > Math.max(NUIT.auMoins, Math.atan(NUIT.ecart / d) * 57.3)) return false;
    return g.vu !== undefined ? g.vu === c.nom : !(c.p && this.cache(c.p)) && this.plan.voit(g, c);
  }
  viser(g) { if (!g.pose || this.t - g.tP > 1.5 && !g.ia) return null; const l = this.cibles(g).filter((c) => this.atteint(g, c)).sort((a, b) => angle(g, a) - angle(g, b)); return l[0] || null; }
  geste(id, quoi) { const g = this.geant(id); if (!g || this.fini) return; if (quoi === 'tape') this.taper(g); if (quoi === 'cran') this.cran(g); }
  taper(g) {
    if (this.t - g.dernier < NUIT.tapes) return; g.dernier = this.t;
    if (g.rire > 0) { g.rire = Math.max(0, g.rire - NUIT.gratte); if (!g.rire) this.ev.push(['calme', g.id]); return; }
    if (g.bloque || g.vite > 2) return; const c = this.viser(g); if (!c) return; // courir ne sert à rien : on marche
    if (c.e) { c.e.coups++; const s = c.e.or ? NUIT.doree : NUIT.blanche; this.ev.push(['tinte', c.e.n]); if (c.e.coups >= s.coups) this.decrocher(g, c.e, s.vaut); }
    if (c.p) { if (this.t - c.p.coupsDe > 2) c.p.coups = 0; c.p.coups++; c.p.coupsDe = this.t; this.ev.push(['tremble', c.p.id]); if (c.p.coups >= NUIT.renverse) { g.renverses++; g.bloque = NUIT.souffle; this.renverser(c.p); this.ev.push(['renverse', c.p.id, g.id]); } }
    if (c.chat) { const q = this.chat; if (this.t - q.coupsDe > 2.5) q.coups = 0; q.coups++; q.coupsDe = this.t; this.ev.push(['coussin', g.id]); if (q.coups >= NUIT.chat.coups) { Object.assign(q, { etat: 'dort', dort: NUIT.chat.sieste, chemin: null, coups: 0 }); this.ev.push(['dodo', g.id]); } }
  }
  decrocher(g, e, vaut) {
    g.etoiles += vaut; this.etoiles.splice(this.etoiles.indexOf(e), 1); this.naissances.push(this.t + NUIT.renait / this.G); const q = this.poser(e.x, e.z, vaut); q.vole = q.total = NUIT.chute; q.haut = e.y; this.ev.push(['tombe', q.n, g.id, vaut]);
  }
  // La Lune : un cran ne compte que si l'un des siens la tient.
  tient(k) { return this.lune ? this.petits.find((p) => p.clan === k && !p.dos && dist(p, this.lune) < NUIT.lune.pres) : null; }
  devantLune(g) { const c = this.viser(g); return !!c && !!c.lune && !g.rire && !g.bloque; }
  cran(g) {
    if (this.t - (g.dernierCran ?? -9) < 0.45 || !this.devantLune(g) || !this.tient(g.clan)) return; g.dernierCran = this.t; const l = this.lune; l.crans[g.clan]++; g.crans++; this.ev.push(['cran', g.id, l.crans[g.clan]]);
    if (l.crans[g.clan] < NUIT.lune.crans) return;
    for (let k = 0; k < NUIT.lune.vaut; k++) this.sauter(this.poser(l.x + Math.cos(k * 1.57) * 0.4, l.z + Math.sin(k * 1.57) * 0.4, 1), l, 0.6); this.lune = null; this.ev.push(['ouverte', g.id]);
  }

  // ---------- les Minuscules ----------
  aller(id, x, z) { const p = this.petit(id); if (p && !p.dos) p.chemin = this.plan.chemin(p, { x, z }, (i) => this.plan.marche(i)); }
  // Une balise que le géant voit de partout : « par ici ! ».
  appeler(id) { const p = this.petit(id); if (!p || p.appel > 0) return false; p.appel = NUIT.appel; this.balises = this.balises.filter((b) => b.id !== id); this.balises.push({ id, clan: p.clan, x: p.x, z: p.z, reste: 5 }); this.ev.push(['appel', id]); return true; }
  // Une lumière en l'air : d'une étoile elle tombe de plus en plus vite, d'un sac ou de la Lune elle saute en cloche. Rend [x, y, z].
  vol(q) { const s = 1 - q.vole / q.total; return q.de ? [q.de.x + (q.x - q.de.x) * s, 4 * q.haut * s * (1 - s), q.de.z + (q.z - q.de.z) * s] : [q.x, q.haut * (1 - s * s), q.z]; }
  sauter(q, de, haut) { if (!this.plan.mur(de, q)) q.de = { x: de.x, z: de.z }; Object.assign(q, { vole: 0.55, total: 0.55, haut }); }
  renverser(p) { for (const v of p.sac) this.sauter(this.poser(p.x + (Math.random() - 0.5) * 0.7, p.z + (Math.random() - 0.5) * 0.7, v), p, 0.35); Object.assign(p, { sac: [], dos: NUIT.dos, coups: 0, chemin: null }); }
  // On démarre et on s'arrête en un cinquième de seconde : une course a du poids.
  marcher(e, v, dt) { e.allure = e.chemin ? (e.allure || 0) + (v - (e.allure || 0)) * Math.min(1, dt * 9) : 0; let r = e.allure * dt; while (e.chemin && e.chemin.length && r > 0) { const c = e.chemin[0], d = dist(e, c); if (d <= r) { e.x = c.x; e.z = c.z; r -= d; e.chemin.shift(); } else { e.x += (c.x - e.x) / d * r; e.z += (c.z - e.z) / d * r; r = 0; } } if (e.chemin && !e.chemin.length) e.chemin = null; }
  vivre(p, dt) {
    p.calme = Math.max(0, p.calme - dt); p.plume = Math.max(0, p.plume - dt); p.appel = Math.max(0, p.appel - dt);
    if (p.dos) { p.dos = Math.max(0, p.dos - dt); if (!p.dos) p.calme = NUIT.calme; return; }
    this.plan.tenir(p, (i) => this.plan.marche(i)); if (p.ia) this.penserPetit(p, dt); const poids = this.charge(p); this.marcher(p, NUIT.vitesse * (1 - NUIT.poids * poids), dt);
    for (const q of this.gouttes) if (!q.vole && !q.prise && this.charge(p) + q.vaut <= NUIT.sac && dist(p, q) < NUIT.prendre) { q.prise = true; p.sac.push(q.vaut); this.ev.push(['prend', p.id, q.vaut]); } this.gouttes = this.gouttes.filter((q) => !q.prise);
    if (poids && dist(p, this.nids[p.clan]) < NUIT.nid) { const n = this.charge(p) * (this.aube ? 2 : 1); p.livre += n; this.lumieres[p.clan] += n; p.sac = []; this.ev.push(['livre', p.id, n]); }
    if (!p.plume) { const g = this.geants.find((x) => x.clan !== p.clan && x.pose && !x.rire && dist(x, p) < NUIT.chatouille && !this.plan.mur(x, p)); if (g) { g.rire = NUIT.rire; p.plume = NUIT.plume; p.rit++; this.ev.push(['chatouille', g.id, p.id]); } }
  }

  // ---------- le temps qui passe ----------
  pas(dt) {
    if (this.fini) return; this.t += dt; if (this.t >= this.duree) { this.fini = true; return; }
    if (!this.aube && this.t >= this.duree - NUIT.aube) { this.aube = true; this.ev.push(['aube']); }
    while (this.naissances.length && this.naissances[0] <= this.t) { this.naissances.shift(); this.naitre(); }
    for (const e of this.etoiles) { e.x = e.bx + 0.12 * Math.sin(this.t * 0.7 + e.phase); e.z = e.bz + 0.12 * Math.cos(this.t * 0.6 + e.phase); }
    for (const q of this.gouttes) { if (q.vole) q.vole = Math.max(0, q.vole - dt); else q.reste -= dt; } this.gouttes = this.gouttes.filter((q) => q.reste > 0);
    for (const b of this.balises) b.reste -= dt; this.balises = this.balises.filter((b) => b.reste > 0);
    for (const g of this.geants) { g.bloque = Math.max(0, g.bloque - dt); if (g.rire) { g.rire = Math.max(0, g.rire - dt); if (!g.rire) this.ev.push(['calme', g.id]); } if (g.ia) this.penserGeant(g, dt); const c = this.viser(g); g.vise = c && !g.bloque && !g.rire ? c.nom : null; }
    // Les camps jouent dans un ordre tiré au sort à chaque pas : à égalité de distance, aucun ne passe toujours le premier.
    const l = Math.random() < 0.5 ? this.petits : [...this.petits].reverse(); for (const p of l) this.vivre(p, dt);
    this.ecarter(dt); this.luire(dt); if (this.chat) this.chasser(dt);
  }
  // Deux Minuscules ne se marchent pas dessus : ils se poussent doucement, jamais dans un mur.
  ecarter(dt) {
    const l = this.petits, pousser = (p, x, z) => { const q = { x: p.x + x, z: p.z + z }, i = this.plan.case(q.x, q.z); if (i >= 0 && this.plan.marche(i) && !this.plan.mur(p, q)) { p.x = q.x; p.z = q.z; } };
    for (let i = 0; i < l.length; i++) for (let j = 0; j < i; j++) { const a = l[i], b = l[j], d = dist(a, b); if (d >= NUIT.corps) continue; const f = (NUIT.corps - d) * Math.min(1, dt * 7) / 2, t = this.t + i, x = d > 0.01 ? (a.x - b.x) / d : Math.cos(t), z = d > 0.01 ? (a.z - b.z) / d : Math.sin(t); if (!a.dos) pousser(a, x * f, z * f); if (!b.dos) pousser(b, -x * f, -z * f); }
  }
  luire(dt) {
    if (this.luneA !== null && this.t >= this.luneA) { this.luneA = null; const [a, b] = this.nids, m = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }; let p = null, s = 1e9; for (let k = 0; k < 150; k++) { const q = this.plan.auHasard(), v = Math.abs(dist(q, a) - dist(q, b)) * 3 + dist(q, m); if (v < s) { s = v; p = q; } } this.lune = { x: p.x, z: p.z, crans: [0, 0], reste: NUIT.lune.dure }; this.ev.push(['lune']); }
    if (this.lune && (this.lune.reste -= dt) <= 0) { this.lune = null; this.ev.push(['partie']); }
  }
  // Le chat du salon n'est d'aucun camp : il court après ce qui brille, donc après le Minuscule le plus chargé près de lui. Trois tapes d'un géant l'endorment.
  chasser(dt) {
    const c = this.chat, C = NUIT.chat, large = (i) => this.plan.large(i); this.plan.tenir(c, large);
    if (c.etat === 'dort') { c.dort -= dt; if (c.dort <= 0) { c.etat = 'rode'; this.ev.push(['reveil']); } return; }
    c.pense = (c.pense || 0) - dt; const proies = this.petits.filter((p) => p.sac.length && !p.dos && p.calme <= 0 && !this.cache(p) && !this.abrite(p) && dist(p, c) < C.flair && !this.plan.mur(p, c));
    if (c.pense <= 0) { c.pense = 0.4; const p = proies.sort((a, b) => this.charge(b) - this.charge(a) || dist(a, c) - dist(b, c))[0]; if (p) { if (c.etat !== 'court') this.ev.push(['miaou', p.id]); c.etat = 'court'; c.chemin = this.plan.chemin(c, p, large); } else { if (c.etat === 'court') c.chemin = null; c.etat = 'rode'; c.chemin ||= this.plan.chemin(c, this.plan.auHasard(), large); } }
    this.marcher(c, c.etat === 'court' ? C.course : C.vitesse, dt); const p = proies.find((q) => dist(q, c) < C.griffe); if (p) { this.renverser(p); this.ev.push(['patte', p.id]); Object.assign(c, { etat: 'dort', dort: 2.5, chemin: null }); }
  }

  // ---------- l'ordinateur ----------
  penserPetit(p, dt) {
    p.pense -= dt; if (p.pense > 0) return; const vif = this.adresse[p.clan]; p.pense = (0.5 + Math.random() * 0.7) / vif; const nid = this.nids[p.clan], n = this.charge(p), va = (q) => this.aller(p.id, q.x, q.z), reste = this.duree - this.t;
    const miens = this.geants.filter((g) => g.clan === p.clan), amis = this.petits.filter((q) => q !== p && q.clan === p.clan);
    if (this.chat && this.chat.etat !== 'dort' && n && dist(p, this.chat) < 1.3) return va(nid);
    if (n && reste < dist(p, nid) / 0.45 + 3) return va(nid);
    if (this.lune && n < 2 && !amis.some((q) => dist(q, this.lune) < dist(p, this.lune))) { p.chemin = dist(p, this.lune) < 0.3 ? null : p.chemin; if (dist(p, this.lune) >= 0.3) va(this.lune); return; }
    const l = this.gouttes.filter((q) => n + q.vaut <= NUIT.sac).map((q) => ({ q, v: dist(p, q) - q.vaut * 0.4 + (amis.some((a) => dist(a, q) < dist(p, q)) ? 1.5 : 0) + Math.random() * 0.4 })).sort((a, b) => a.v - b.v)[0];
    if (n >= 2 && (!l || dist(p, l.q) > 0.9) || n && !l) return va(nid); if (l) return va(l.q);
    const r = !p.plume && proche(this.geants.filter((g) => g.clan !== p.clan && g.pose && !g.rire), p); if (r && dist(r, p) < 2.6 && Math.random() < 0.6) return va(r);
    const e = proche(this.etoiles, proche(miens, p) || p); if (e && dist(e, p) > 0.5) va(e);
  }
  // Un géant imaginaire : il marche doucement, tourne la tête à une vitesse humaine, vise en tremblant et tape trois fois par seconde.
  penserGeant(g, dt) {
    const vif = this.adresse[g.clan]; g.tP = this.t; if (g.rire) { if (Math.random() < 2.5 * dt * vif) this.taper(g); return; } g.pense -= dt; const l = this.cibles(g); let but = l.find((c) => c.nom === g.but);
    if (g.pense <= 0 || !but) {
      g.pense = 1.2 + Math.random() * 1.2; const libre = (c) => !this.geants.some((o) => o !== g && o.clan === g.clan && o.but === c.nom);
      const note = (c) => { let v = Math.hypot(c.x - g.x, c.z - g.z) + Math.random() * 0.8; if (c.lune) return this.tient(g.clan) ? v - 4 : v + 9; if (c.chat) return this.chat.etat === 'court' && this.petits.some((p) => p.clan === g.clan && dist(p, this.chat) < 1.6) ? v - 1 : 99; if (c.p) return this.charge(c.p) >= 2 && !this.cache(c.p) ? v + 0.3 : 99; return v - (c.e.or ? 0.4 : 0) + (libre(c) ? 0 : 1.5); };
      const m = l.map((c) => ({ c, v: note(c) })).filter((x) => x.v < 20).sort((a, b) => a.v - b.v)[0]; but = m ? m.c : null; g.but = but && but.nom; g.chemin = null;
    }
    if (!but) return; const debout = (i) => this.debout(i); if (dist(but, g) > 1.6 || this.plan.mur(g, but)) { if (!g.chemin || Math.random() < dt) g.chemin = this.plan.chemin(g, but, debout); } else g.chemin = null; this.marcher(g, 0.6 * vif, dt);
    const d = Math.hypot(but.x - g.x, but.y - g.y, but.z - g.z) || 1, v = [but.x - g.x, but.y - g.y, but.z - g.z].map((q) => q / d + (Math.random() - 0.5) * 0.1), a = angle(g, but), u = Math.min(1, 110 * vif * dt / Math.max(1, a)); // 110° par seconde
    g.dx += (v[0] - g.dx) * u; g.dy += (v[1] - g.dy) * u; g.dz += (v[2] - g.dz) * u; const n = Math.hypot(g.dx, g.dy, g.dz) || 1; g.dx /= n; g.dy /= n; g.dz /= n;
    if (!this.atteint(g, but)) return; if (but.lune) { if (Math.random() < 0.55 * vif * dt) this.cran(g); } else if (Math.random() < 3 * vif * dt) this.taper(g);
  }
  debout(i) { if (this.deboutDe !== this.plan.version) { this.deboutDe = this.plan.version; this.sols = new Set(this.plan.libres()); } return this.sols.has(i); }
}
