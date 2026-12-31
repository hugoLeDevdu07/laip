// L'Île qui écoute : un chapitre, vingt fois par seconde. Les joueurs, les quêtes, l'orage, et des bêtes qui voient et qui entendent.
// Les téléphones marchent seuls (public/dinos-ile.js, le même calcul) et disent où ils sont ; ici on vérifie, et tout le reste se décide.
import '../public/dinos-ile.js';
import { Oreille } from './dinos-oreille.js';

const I = globalThis.DinosIle, B = I.BRUITS, borne = I.borne, dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), PI2 = Math.PI * 2;
const tourne = (d) => { d %= PI2; return d > Math.PI ? d - PI2 : d < -Math.PI ? d + PI2 : d; };
// vue : portée des yeux, en mètres. cote : le demi-angle. touche : la portée des dents. arme : le temps entre la gueule ouverte et la morsure, pour réagir.
export const BETES = {
  raptor: { marche: 1.7, cherche: 3.1, chasse: 5.25, vue: 12, cote: 0.95, marge: 0.5, touche: 1.45, arme: 0.55, ouie: 1 },
  trex: { marche: 2, cherche: 3.4, chasse: 6.2, vue: 26, cote: 1.05, marge: 1.55, touche: 3.6, arme: 1.05, ouie: 1.15, gros: 1, large: 1.5, plaie: 2 },
  // Le carnotaure voit ce qui bouge devant lui, gratte le sol, puis fonce tout droit : un pas de côté l'évite, et un arbre l'assomme.
  carno: { marche: 1.9, cherche: 3.2, chasse: 4.4, vue: 17, cote: 0.8, marge: 1.05, touche: 1.45, arme: 1.15, ouie: 0.9, gros: 1, large: 1.2, plaie: 2, charge: 9.5, elan: [3, 15] },
  // Le faucheur est aveugle. Il n'a que ses oreilles, et ses faux tombent là où il a entendu le dernier bruit, même dans des fougères.
  faucheur: { marche: 1.3, cherche: 2.5, chasse: 3.7, vue: 1.2, cote: 9, marge: 1.05, touche: 2.7, arme: 0.85, ouie: 1.7, gros: 1, large: 1.2, plaie: 2, aveugle: 1 },
  // Les paisibles. raffut : jusqu'où porte leur fuite, qui attire les autres.
  para: { marche: 0.9, cherche: 4.6, chasse: 4.6, vue: 9, cote: 2, marge: 1.05, touche: 0, arme: 0, ouie: 1, gros: 1, large: 1.2, doux: 1, raffut: 24 },
  galli: { marche: 1.3, cherche: 6.4, chasse: 6.4, vue: 11, cote: 2.4, marge: 0.45, touche: 0, arme: 0, ouie: 1, large: 0.6, doux: 1, raffut: 16 },
};
export const ESPECES = ['raptor', 'trex', 'carno', 'faucheur', 'para', 'galli']; // leur numéro dans la trame ; à partir de 4, ils sont paisibles
// Les blessures : à une, on boite et on ne court plus ; à deux, on se traîne et on ne peut plus tirer ; tomber une fois de plus, et l'on est perdu jusqu'au chapitre suivant.
export const PLAIES = 2, BALLES = 2, SOURD = 9;
// Trois niveaux : l'allure des bêtes, ce qu'elles entendent, les coups qu'il faut pour se dégager, le temps pour relever un blessé, celui qu'il met à se relever sans aide, les raptors en plus, et ce que chaque morsure ajoute aux coups de la suivante.
export const NIVEAUX = { doux: { v: 0.86, ouie: 0.8, coups: 13, calme: 34, eveil: 0.7, secours: 2.6, releve: 35, plus: 0, use: 0.15 }, normal: { v: 1, ouie: 1, coups: 17, calme: 24, eveil: 1, secours: 3.2, releve: 45, plus: 0, use: 0.35 }, feroce: { v: 1.1, ouie: 1.15, coups: 21, calme: 16, eveil: 1.3, secours: 5.5, releve: 100, plus: 1, use: 0.45 } };
export const MODES = ['ronde', 'guet', 'cherche', 'chasse', 'mord', 'fuit', 'dort', 'cri', 'flaire', 'sonne'];
const PRISE = 4.2, SEUL_DEBOUT = 9, ORAGE = [22, 34], DUREE = 480, GRACE = 5, ENDURANCE = 6;
export const APPEL = { parler: 14, attente: 22, crier: 5 };

export class Monde {
  // joueurs : [{ id, ia() : l'ordinateur le mène-t-il en ce moment ?, adresse : 0 à 1, blesse }]. bavard : les fautes de voix par minute des joueurs IA.
  constructor(o) {
    Object.assign(this, { ch: o.chapitre, niveau: o.niveau || 'normal', N: NIVEAUX[o.niveau || 'normal'], graine: o.graine, t: 0, ev: [], masque: 0, etape: 'chercher', fini: null, sortieA: null, calme: 0, prog: 0, premierA: 0, hasard: o.hasard || Math.random, oreille: new Oreille(), prochainOrage: 12 + (o.hasard || Math.random)() * 10, tonnerre: 0, sourdine: 0, renfort: 240, repit: 0 });
    this.L = I.creer(o.chapitre, o.graine, o.joueurs.length); this.cartes = {}; this.C = I.CHAPITRES[o.chapitre];
    this.g = o.joueurs.map((j, i) => { const n = o.joueurs.length, c = this.L.depart, k = i - (n - 1) / 2, p = I.pousser(this.L, { x: c.x + Math.cos(c.a) * k * 0.9, z: c.z - Math.sin(c.a) * k * 0.9 }, I.CORPS); return { id: j.id, i, ia: j.ia, adresse: j.adresse ?? 0.6, bavard: j.bavard ?? 0.3, x: p.x, z: p.z, a: c.a, v: 0, lampe: true, etat: 'ok', plaies: Math.min(PLAIES, +j.plaies || 0), porte: -1, balles: j.balles ?? BALLES, tirA: 0, cache: false, bas: false, bruit: 0, f: 1, grace: 3, coups: 0, agit: false, fait: 0, lache: false, retient: false, muet: false, pasA: 0, souffleA: 0, elan: ENDURANCE, releve: 0, second: n === 1 ? 2 : n === 2 ? 1 : 0, but: null, chemin: [], dos: { bruit: 0, attire: 0, releves: 0, poses: 0, pas: 0, chute: 0, pris: 0, fige: 0, tirs: 0, touches: 0, soins: 0, parle: 0 } }; });
    this.objets = this.L.objets.map((p) => ({ x: p.x, z: p.z, e: 0, tenir: p.tenir || 0, qui: -1, fait: 0 })); this.postes = this.L.postes.map((p) => ({ ...p, recu: 0, fait: 0, tenu: 0, plein: false })); this.voulu = this.objets.length; this.butin = this.L.butin.map((p) => ({ ...p, pris: false }));
    this.b = this.L.betes.map((b) => this.bete(b[0], b[1], b[2], b[3])); for (let k = (o.joueurs.length >= 7 ? 2 : o.joueurs.length >= 4 ? 1 : 0) + ([2, 6, 7, 8].includes(o.joueurs.length) || o.joueurs.length === 3 && o.chapitre > 1 ? this.N.plus : 0); k > 0; k--) { const r = this.L.rondes[(k * 3 + 1) % this.L.rondes.length]; this.b.push(this.bete('raptor', r[0], r[1])); }
    if (this.L.id === 'signal') { this.objets[0].e = 1; this.objets[0].qui = 0; this.g[0].porte = 0; }
  }
  fauves() { return this.b.filter((b) => !BETES[b.e].doux); }
  bete(e, x, z, mode) { const p = I.pousser(this.L, { x, z }, BETES[e].marge); return { e, x: p.x, z: p.z, a: this.hasard() * PI2 - Math.PI, v: 0, mode: mode || 'ronde', t: 0, but: null, chemin: [], proie: null, alerte: 0, vu: -99, sur: 0, eveil: 0, arme: 0, sourd: 0, chez: { x: p.x, z: p.z }, chanteA: this.t + 14 + this.hasard() * 20, refait: 0, ronde: Math.floor(this.hasard() * this.L.rondes.length) }; }
  de(id) { return this.g.find((g) => g.id === id || String(g.id) === String(id)); }
  dire(...e) { this.ev.push(e); }
  debout() { return this.g.filter((g) => g.etat === 'ok'); }

  // ---------- chercher son chemin ----------
  carte(m) { const k = m + (this.L.ouvert ? 'o' : ''); return (this.cartes[k] ||= I.carte(this.L, m)); }
  libre(G, x, z) { return G[(x | 0) + (z | 0) * this.L.w] === 1; }
  droit(G, a, b) { const d = dist(a, b), n = Math.ceil(d / 0.45); for (let i = 1; i <= n; i++) if (!this.libre(G, a.x + (b.x - a.x) * i / n, a.z + (b.z - a.z) * i / n)) return false; return true; }
  caseProche(G, p) { const w = this.L.w, x = p.x | 0, z = p.z | 0; for (let r = 0; r < 6; r++) { let m = null, md = 1e9; for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (Math.max(Math.abs(a), Math.abs(b)) === r && G[x + a + (z + b) * w]) { const d = Math.hypot(x + a + 0.5 - p.x, z + b + 0.5 - p.z); if (d < md) { md = d; m = x + a + (z + b) * w; } } if (m !== null) return m; } return -1; }
  chemin(m, de, vers) {
    const G = this.carte(m), w = this.L.w, s = this.caseProche(G, de), f = this.caseProche(G, vers); if (s < 0 || f < 0) return []; const bout = { x: vers.x, z: vers.z }; if (this.droit(G, de, vers)) return [bout];
    const cout = new Float32Array(G.length).fill(1e9), pere = new Int32Array(G.length).fill(-1), clos = new Uint8Array(G.length), T = [[0, s]], fx = f % w, fz = f / w | 0; cout[s] = 0; let vu = 0;
    const mettre = (x) => { let i = T.length; T.push(x); while (i) { const p = i - 1 >> 1; if (T[p][0] <= x[0]) break; T[i] = T[p]; i = p; } T[i] = x; }, oter = () => { const r = T[0], x = T.pop(); if (T.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= T.length) break; if (c + 1 < T.length && T[c + 1][0] < T[c][0]) c++; if (T[c][0] >= x[0]) break; T[i] = T[c]; i = c; } T[i] = x; } return r; };
    while (T.length && vu++ < 40000) { const [, c] = oter(); if (c === f) break; if (clos[c]) continue; clos[c] = 1; const cx = c % w, cz = c / w | 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { if (!a && !b) continue; const v = c + a + b * w; if (!G[v] || a && b && (!G[c + a] || !G[c + b * w])) continue; const k = cout[c] + (a && b ? 1.414 : 1); if (k < cout[v] - 1e-6) { cout[v] = k; pere[v] = c; mettre([k + Math.hypot(cx + a - fx, cz + b - fz), v]); } } }
    if (pere[f] < 0) return []; const l = []; for (let c = f; c >= 0 && c !== s; c = pere[c]) l.push({ x: c % w + 0.5, z: (c / w | 0) + 0.5 }); l.reverse(); if (this.libre(G, vers.x, vers.z)) l.push(bout);
    const r = []; let ici = de; for (let i = 0; i < l.length;) { let j = Math.min(l.length - 1, i + 24); while (j > i && !this.droit(G, ici, l[j])) j--; r.push(l[j]); ici = l[j]; i = j + 1; } return r;
  }

  // ---------- le bruit ----------
  // Un bruit fait en (x, z), qui porte à r mètres. fort : ce qu'il ajoute à l'attention d'une bête toute proche. Pendant le tonnerre ou un rugissement, rien ne s'entend.
  bruiter(x, z, r, fort, g, genre) {
    if (g) g.bruit = Math.max(g.bruit, Math.min(1, r / 30)); if (this.t < this.masque || r <= 0) return 0; let n = 0;
    for (const b of this.b) {
      const E = BETES[b.e], d = Math.hypot(b.x - x, b.z - z), p = r * E.ouie * this.N.ouie; if (d > p || b.mode === 'fuit' || b.mode === 'mord' || b.mode === 'cri' || b.mode === 'sonne' || b.sourd > this.t) continue; const u = 1 - d / p; n++;
      if (E.doux) { b.alerte += fort * (0.3 + 0.7 * u); if (b.alerte >= 0.75) this.detaler(b, { x, z }); continue; }
      if (b.mode === 'dort') { const avant = b.eveil; b.eveil += fort * (0.25 + 0.75 * u) * 0.75 * this.N.eveil; if (avant < 0.5 && b.eveil >= 0.5) this.dire('remue', this.b.indexOf(b)); if (b.eveil >= 1) this.reveiller(b, g); continue; }
      if (g && b.mode !== 'chasse') { if (!b.par || b.par !== g.id) { b.par = g.id; g.dos.attire++; if (genre === 'voix') this.dire('entendu', g.id); } }
      if (E.aveugle) b.son = { x, z, t: this.t }; b.alerte = Math.min(1.6, b.alerte + fort * (0.3 + 0.7 * u) * (this.t < this.repit ? 0.45 : 1));
      if (b.mode === 'chasse' && !E.aveugle && b.proie && g && b.proie !== g.id && this.t - b.vu < 1.5) continue; // il court déjà après quelqu'un qu'il voit
      if (g && b.alerte >= 1) { b.proie = g.id; b.sur = this.t + (E.aveugle ? 1.6 : genre === 'pas' ? 0.6 : 2.2); b.vu = this.t; this.passer(b, 'chasse'); } else if (b.mode !== 'chasse') { this.aller(b, { x, z }); this.passer(b, 'cherche'); }
    } return n;
  }
  // Une voix reconnue par l'oreille commune.
  voix(id, dB) {
    const g = this.de(id); if (!g || g.etat === 'sorti' || g.etat === 'perdu') return; const r = I.portee(dB); if (!r) return; g.dos.bruit += r / 20; g.parleA = this.t; const p = this.radio(g);
    if (p && this.etape === 'parler') { g.dos.parle += 0.22; this.prog += 0.22 / APPEL.parler; } if (this.etape === 'crier') return; this.bruiter(g.x, g.z, p && this.etape === 'parler' ? Math.min(20, r) : r, p && this.etape === 'parler' ? 0.1 : 0.28 + Math.min(0.5, r / 60), g, 'voix');
  }
  radio(g) { const p = this.postes.find((x) => x.id === 'radio'); return this.L.id === 'signal' && p && dist(g, p) < 3.4 ? p : null; }
  gronder(b, s) { this.masque = Math.max(this.masque, this.t + s); this.dire('rugit', this.b.indexOf(b)); }

  // ---------- les gestes ----------
  // v : { n, x, z, a, v } la marche ; { act: 0 ou 1 } le bouton tenu ; { sec: k } des coups pour se dégager ; { tir: 1 } une balle ; { lam: 0 ou 1 } la lampe ; { bas: 0 ou 1 } accroupi ; { ret: 0 ou 1 } retenir son souffle ; { mic: 0 ou 1 } le micro marche ; { dB } une voix.
  geste(g, v) {
    if (v.f !== undefined && v.f === g.f && v.x !== undefined && g.etat === 'ok') {
      const dt = borne(this.t - (g.vuA ?? this.t), 0.05, 1), d = Math.hypot(v.x - g.x, v.z - g.z), max = I.COURSE * 1.15 * dt + 0.7; g.vuA = this.t; if (d > max) { const k = max / d; v.x = g.x + (v.x - g.x) * k; v.z = g.z + (v.z - g.z) * k; g.recale = (g.recale || 0) + 1; } else g.recale = 0;
      const p = I.pousser(this.L, { x: v.x, z: v.z }, I.CORPS - 0.04), x0 = g.x, z0 = g.z; if (Math.hypot(p.x - v.x, p.z - v.z) > 0.8 || g.recale > 4) { this.deplacer(g, p.x, p.z); return; } g.x = p.x; g.z = p.z; g.dos.pas += Math.hypot(p.x - x0, p.z - z0); g.v = borne(v.v || 0, 0, I.COURSE); g.marcheA = this.t;
    }
    if (v.a !== undefined) g.a = tourne(v.a); if (v.act !== undefined) g.agit = v.act > 0; if (v.bas !== undefined) g.bas = v.bas > 0; if (v.lam !== undefined) g.lampe = v.lam > 0; if (v.ret !== undefined) g.retient = v.ret > 0; if (v.mic !== undefined) g.muet = v.mic < 1; if (v.sec) this.secouer(g, borne(v.sec, 0, 6)); if (v.tir) this.tirer(g); if (v.pose) this.poser(g); if (v.dB !== undefined) this.oreille.entendre(g.id, borne(v.dB, 0, 48), this.t);
  }
  deplacer(g, x, z) { g.x = x; g.z = z; g.v = 0; g.f = g.f % 1e6 + 1; g.vuA = this.t; g.recale = 0; }
  secouer(g, k) { if (g.etat !== 'pris') return; g.coups += k; const b = this.b.find((x) => x.mode === 'mord' && x.proie === g.id); if (g.coups >= this.besoin(g)) { this.liberer(g); if (b) this.chasser(b, 22); } }
  liberer(g) { g.etat = 'ok'; g.plaies = Math.min(PLAIES, g.plaies + 1); g.grace = GRACE; g.dos.pris++; this.deplacer(g, g.x, g.z); this.dire('degage', g.id, g.plaies); } // on s'en sort, mais jamais indemne
  besoin(g) { return this.N.coups * Math.min(3, 1 + this.N.use * g.plaies); } // chaque blessure affaiblit : à force de parler, on finit par terre
  // Le pistolet : une balle fait reculer n'importe quelle bête, mais toute l'île l'entend. En dernier recours, donc.
  viseur(g) { let m = null, md = 24; const dx = Math.sin(g.a), dz = Math.cos(g.a); for (const b of this.b) { const x = b.x - g.x, z = b.z - g.z, d = x * dx + z * dz; if (d < 0.2 || d > md || Math.abs(x * dz - z * dx) > (BETES[b.e].large || 0.75) + d * 0.04 || !I.voit(this.L, g.x, g.z, b.x, b.z)) continue; m = b; md = d; } return m; }
  tirer(g) {
    if (g.etat !== 'ok' || g.balles < 1 || g.plaies >= PLAIES || this.t < g.tirA) return; g.balles--; g.tirA = this.t + 0.9; g.dos.tirs++; g.dos.bruit += 2; this.sourdine = this.t + 2; /* la détonation sort des haut-parleurs : les micros ne doivent accuser personne */ const b = this.viseur(g); this.dire('tir', g.id, b ? this.b.indexOf(b) : -1);
    if (b) { const E = BETES[b.e], pris = b.mode === 'mord' && this.de(b.proie); if (!E.doux) g.dos.touches++; if (pris) this.liberer(pris); if (E.doux) this.detaler(b, g); else if (b.e === 'raptor') this.chasser(b, 45); else { b.proie = null; b.alerte = 0; b.arme = 0; b.fonce = null; b.apres = null; if (E.aveugle) b.sourd = this.t + SOURD; this.passer(b, 'sonne'); b.criA = this.t + (b.e === 'carno' ? 6 : 4); } } this.bruiter(g.x, g.z, B.tir, 0.9, g, 'tir');
  }
  poser(g) { if (g.porte < 0) return; const o = this.objets[g.porte]; o.e = 0; o.qui = -1; o.x = g.x; o.z = g.z; g.porte = -1; this.dire('pose', g.id); }

  // Ce que ferait le bouton, ici : { q, i, d } ou null. Le téléphone affiche la même chose.
  possible(g) {
    if (g.etat !== 'ok') return null; let m = null; const voir = (q, i, p, r, prio) => { const d = Math.hypot(p.x - g.x, p.z - g.z); if (d < r && (!m || prio > m.prio || prio === m.prio && d < m.d)) m = { q, i, d, prio }; };
    this.g.forEach((x, i) => { if (x !== g && x.etat === 'terre') voir('relever', i, x, 1.9, 5); if (x !== g && x.etat === 'pris') voir('aider', i, x, 2.6, 6); });
    if (g.porte >= 0) this.postes.forEach((p, i) => { if (!p.plein && (p.genre !== 'treuil' || !p.recu)) voir('deposer', i, p, 2.4, 4); }); else this.objets.forEach((o, i) => { if (o.e === 0) voir('prendre', i, o, I.PORTEE, 3); });
    this.postes.forEach((p, i) => { if (this.tenable(p)) voir('tenir', i, p, 2.4, 2); }); this.butin.forEach((o, i) => { if (!o.pris && (o.g === 'balle' || g.plaies)) voir(o.g === 'balle' ? 'charger' : 'soigner', i, o, 1.6, 2.5); }); if (this.etape === 'parler' && this.radio(g)) voir('parler', 0, this.radio(g), 3.4, 1); return m;
  }
  // Le même geste, en un numéro pour les téléphones : 0 rien, 1 prendre, 2 déposer, 3 relever, 4 aider, 5 tenir, 6 parler, 7 ramasser une balle, 8 se soigner.
  quoi(g) { const q = this.possible(g); return q ? ['prendre', 'deposer', 'relever', 'aider', 'tenir', 'parler', 'charger', 'soigner'].indexOf(q.q) + 1 : 0; }
  tenable(p) { return p.fait < 1 && p.tenir && (p.genre === 'treuil' ? p.recu > 0 : p.plein); }

  // ---------- un vingtième de seconde ----------
  pas(dt) {
    if (this.fini) return; this.t += dt; this.orage(dt);
    for (const s of this.oreille.juger(this.t)) if (this.t > this.sourdine) this.voix(s.id, s.dB);
    for (const g of this.g) this.joueur(g, dt); this.travailler(dt); this.monteur(dt); for (const b of [...this.b]) this.vivre(b, dt); this.separer(); this.avancer(dt);
  }
  orage() {
    if (this.L.grotte && !this.tonnerre && this.t > this.prochainOrage) { this.masque = Math.max(this.masque, this.t + 4.4); this.prochainOrage = this.t + 24 + this.hasard() * 12; this.dire('tremble'); return; } // sous terre, c'est le volcan qui gronde
    if (!this.tonnerre && this.t > this.prochainOrage) { this.tonnerre = this.t + 1.2; this.dire('eclair'); } if (this.tonnerre && this.t >= this.tonnerre) { this.masque = Math.max(this.masque, this.t + 4); this.dire('tonnerre'); this.tonnerre = 0; this.prochainOrage = this.t + ORAGE[0] + this.hasard() * (ORAGE[1] - ORAGE[0]); }
  }
  joueur(g, dt) {
    g.grace = Math.max(0, g.grace - dt); g.bruit = Math.max(0, g.bruit - dt * 0.9); g.auto = !!g.ia();
    if (g.auto) this.penser(g, dt); else if (g.pilote) { g.pilote = false; this.deplacer(g, g.x, g.z); } g.pilote = g.auto; if (!g.auto && this.t - (g.marcheA ?? -9) > 0.4) g.v = 0;
    if (g.etat === 'pris') { g.prisT -= dt; if (g.prisT <= 0) this.tomber(g, this.b.find((x) => x.mode === 'mord' && x.proie === g.id)); return; }
    if (g.etat === 'terre') { g.releve += dt; const seul = g.second > 0; if (seul ? g.releve > SEUL_DEBOUT : g.releve > this.N.releve && !this.fauves().some((b) => dist(b, g) < 12)) { if (seul) g.second--; this.relever(g, null); } return; } if (g.etat !== 'ok') return;
    const ou = g.bas ? I.cacheDe(this.L, g.x, g.z) : -1; g.cache = ou >= 0; g.mince = ou === this.L.caches.length; // caché : accroupi dans une touffe, une niche, un abri, ou contre la jungle, qui couvre moins bien une fois poursuivi
    if (g.v < 0.3) g.immobile = (g.immobile || 0) + dt; else g.immobile = 0; if (g.immobile > 1 && this.fauves().some((b) => b.mode !== 'dort' && dist(b, g) < 9)) g.dos.fige += dt;
    g.pasA += g.v * dt; const court = g.v > I.MARCHE * 1.25; if (g.pasA > (court ? 1.5 : 0.8)) { g.pasA = 0; const pont = I.surPont(this.L, g.x, g.z); if (court) { this.bruiter(g.x, g.z, B.course, 0.26, g, 'pas'); g.dos.bruit += 0.35; } else if (pont || g.porte >= 0 && this.L.id === 'station') this.bruiter(g.x, g.z, (pont ? B.planche : B.plein) * (g.bas ? 0.5 : 1), 0.1, g, 'pas'); else this.bruiter(g.x, g.z, g.bas ? B.bas : B.marche, 0.14, g, 'pas'); }
    // Sans micro, il faut tenir le bouton « Retiens ton souffle » quand une bête est tout près. Sinon, on t'entend respirer.
    if (g.muet && !g.auto && this.danger(g) < 12) { g.souffleA += dt; if (g.retient) g.souffleA = Math.min(g.souffleA, 0); if (g.souffleA > 1.6) { g.souffleA = 0; this.bruiter(g.x, g.z, B.souffle, 0.3, g, 'souffle'); g.dos.bruit += 0.3; } } else g.souffleA = -1.2;
    // Traverser une cachette en courant fait bouger les feuilles, et c'est tout ce qu'elles pardonnent.
    if (this.sortieLibre() && dist(g, this.L.sortie) < this.L.sortie.r) { g.etat = 'sorti'; if (g.porte >= 0) this.objets[g.porte].e = 2; this.dire('sort', g.id); if (this.sortieA === null) this.sortieA = this.t + 26; }
  }
  danger(g) { let m = 99; for (const b of this.fauves()) if (b.mode !== 'dort' && b.mode !== 'fuit') m = Math.min(m, dist(b, g)); return m; }
  // Tomber avec deux blessures, c'est une fois de trop : perdu jusqu'à la fin du chapitre.
  tomber(g, b) { const perdu = g.plaies >= PLAIES; g.etat = perdu ? 'perdu' : 'terre'; g.plaies = Math.min(PLAIES, g.plaies + (b && BETES[b.e].plaie || 1)); g.bas = false; g.releve = 0; g.dos.chute++; if (g.porte >= 0) this.poser(g); this.dire(perdu ? 'perdu' : 'terre', g.id); if (b) { b.arme = 0; b.fonce = null; this.chasser(b, 20); } }
  relever(g, par) { g.etat = 'ok'; g.grace = GRACE + 1; this.deplacer(g, g.x, g.z); this.dire('releve', g.id, par ? par.id : 0); if (par) par.dos.releves++; }
  // Une bête qui s'éloigne un moment : repoussée, ou repue.
  chasser(b, s) { b.proie = null; b.alerte = 0; b.arme = 0; b.fonce = null; b.fuite = this.t + s; let m = null, md = -1; for (const r of this.L.rondes) { const d = Math.min(...this.g.map((g) => Math.hypot(r[0] - g.x, r[1] - g.z))); if (d > md) { md = d; m = r; } } this.aller(b, { x: m[0], z: m[1] }); this.passer(b, 'fuit'); this.calme = 0; this.repit = this.t + 12; }

  travailler(dt) {
    for (const p of this.postes) p.tenu = 0;
    for (const g of this.g) {
      if (!g.agit) { g.quoi = null; g.fait = 0; continue; } const q = this.possible(g), cle = q && q.q + q.i; if (cle !== g.quoi) { g.fait = 0; g.neuf = true; } g.quoi = cle; if (!q) continue; g.fait += dt; const neuf = g.neuf; g.neuf = false;
      if (q.q === 'prendre') { const o = this.objets[q.i]; if (g.fait >= (o.tenir || 0.25)) { o.e = 1; o.qui = g.i; g.porte = q.i; g.fait = 0; this.dire('prend', g.id); if (this.L.id === 'nid' && this.etape === 'chercher') this.voler(); } }
      else if (q.q === 'deposer' && neuf) { const p = this.postes[q.i]; this.objets[g.porte].e = 2; this.objets[g.porte].qui = -1; g.porte = -1; p.recu++; g.dos.poses++; g.quoi = 'fait'; this.dire('depose', g.id, q.i, p.recu); this.recevoir(p); }
      else if (q.q === 'relever') { const c = this.g[q.i]; c.releve = Math.max(c.releve, 0); c.aide = this.t; if (g.fait >= this.N.secours) { this.relever(c, g); g.fait = 0; } }
      else if (q.q === 'charger') { if (g.fait >= 0.6) { this.butin[q.i].pris = true; g.balles++; g.fait = 0; this.dire('balle', g.id); } } else if (q.q === 'soigner') { if (g.fait >= 2.5) { this.butin[q.i].pris = true; g.plaies--; g.dos.soins++; g.fait = 0; this.dire('soin', g.id, g.plaies); } }
      else if (q.q === 'aider') { this.secouer(this.g[q.i], dt * 4); } else if (q.q === 'tenir') { this.postes[q.i].tenu++; this.postes[q.i].main = g; } else if (q.q === 'parler' && (g.muet || g.auto)) { this.prog += dt / APPEL.parler * 0.9; g.dos.parle += dt; if ((g.parleT = (g.parleT || 0) + dt) > 0.6) { g.parleT = 0; this.bruiter(g.x, g.z, 18, 0.14, g, 'appel'); } }
    }
    // Les postes qu'on tient. Les deux treuils ne tournent qu'ensemble, sauf quand il ne reste qu'une personne pour les tenir.
    const T = this.postes.filter((p) => p.genre === 'treuil'), bras = this.debout().length;
    for (const p of this.postes) {
      if (!p.tenu || !this.tenable(p)) continue; const autre = T.find((x) => x !== p); if (p.genre === 'treuil' && bras > 1 && autre.fait < 1 && !autre.tenu) { if (!p.criA || this.t > p.criA) { p.criA = this.t + 4; this.dire('bloque', p.main.id); } continue; }
      p.fait = Math.min(1, p.fait + dt / p.tenir); if ((p.bruitT = (p.bruitT || 0) + dt) > 0.7) { p.bruitT = 0; this.bruiter(p.x, p.z, p.genre === 'treuil' ? B.treuil : B.treuil + 4, 0.16, p.main, 'treuil'); } if (p.fait >= 1) this.achever(p);
    }
  }
  recevoir(p) {
    if (this.L.id === 'plage' && p.recu >= this.voulu) { p.plein = true; this.ouvrir('radio'); } if (this.L.id === 'pont' && this.postes.every((x) => x.recu)) this.changer('tenir'); if (this.L.id === 'station' && p.recu >= this.voulu) { p.plein = true; this.changer('tenir'); } if (this.L.id === 'signal') { p.plein = true; this.changer('tenir'); }
  }
  achever(p) {
    this.dire('acheve', p.main.id, this.postes.indexOf(p)); if (this.L.id === 'pont' && this.postes.every((x) => x.fait >= 1)) { this.ouvrir('pont'); this.bruiter(this.L.ravin.pont, this.L.ravin.z, 26, 0.3, null, 'pont'); }
    if (this.L.id === 'station') { this.dire('groupe'); this.venirRex(); this.grilleA = this.t + 12; this.changer('attendre'); this.bruiter(p.x, p.z, B.groupe, 0.5, null, 'groupe'); } if (this.L.id === 'signal') this.changer('parler');
  }
  venirRex() { const r = this.L.rex; if (!r || this.b.some((b) => b.e === 'trex')) return; const b = this.bete('trex', r[0], r[1]); this.b.push(b); this.dire('rex', this.b.length - 1); this.gronder(b, 2.6); this.passer(b, 'cri'); b.criA = this.t + 2.6; }
  voler() { this.ouvrir('nid'); const r = this.L.rondes[this.L.rondes.length - 2], b = this.bete('raptor', r[0], r[1]); this.b.push(b); const dort = this.b.filter((x) => x.mode === 'dort'); for (const x of dort) x.eveil = Math.max(x.eveil, 0.3); }
  changer(e) { this.etape = e; this.dire('etape', e); this.premierA = this.t; }
  ouvrir() { this.L.ouvert = true; this.cartes = {}; this.changer('sortie'); }
  sortieLibre() { return this.etape === 'sortie' && (this.L.id !== 'nid' || this.g.some((g) => g.porte >= 0 && dist(g, this.L.sortie) < this.L.sortie.r) || this.objets[0].e === 2); }

  // Ce qui avance tout seul : la grille, l'hélicoptère, le compte à rebours, les renforts, la fin.
  avancer(dt) {
    if (this.etape === 'attendre' && this.L.id === 'station' && this.t >= this.grilleA) this.ouvrir('grille');
    if (this.etape === 'parler') { if (!this.rexVu && this.prog > 0.45) { this.rexVu = true; this.venirRex(); } if (this.prog >= 1) { this.prog = 0; this.helicoA = this.t + APPEL.attente; this.changer('attendre'); this.dire('helico'); } }
    if (this.etape === 'attendre' && this.L.id === 'signal') { this.prog = borne(1 - (this.helicoA - this.t) / APPEL.attente, 0, 1); if (this.t >= this.helicoA) { this.prog = 0; this.changer('crier'); } }
    if (this.etape === 'crier') { const l = this.debout(), n = this.oreille.choeur(this.t) + l.filter((g) => (g.muet || g.auto) && (g.agit || g.auto)).length; if (l.length && n >= Math.max(1, Math.ceil(l.length / 2))) this.prog += dt / APPEL.crier; else if (this.t - this.premierA > 25) this.prog += dt / 12; if (this.prog >= 1) { this.ouvrir('helico'); for (const b of this.b) if (b.mode !== 'fuit') { this.aller(b, this.L.sortie); this.passer(b, 'cherche'); } } }
    if (this.t > this.renfort && this.b.filter((b) => b.e === 'raptor').length < 5) { this.renfort = this.t + 75; const r = this.L.rondes.map((p) => [Math.min(...this.g.map((g) => Math.hypot(p[0] - g.x, p[1] - g.z))), p]).sort((a, b) => b[0] - a[0])[0][1]; this.b.push(this.bete('raptor', r[0], r[1])); this.dire('meute'); }
    const reste = this.g.filter((g) => g.etat !== 'sorti' && g.etat !== 'perdu'); if (!reste.length && this.g.some((g) => g.etat === 'sorti') || this.sortieA !== null && this.t >= this.sortieA) { this.fini = 'passe'; return; }
    if (!this.g.some((g) => g.etat === 'sorti') && !reste.some((g) => g.etat === 'ok' || g.etat === 'pris' || g.etat === 'terre' && g.second > 0)) this.fini = 'pris'; if (this.t > DUREE) this.fini = 'pris';
  }

  // ---------- les bêtes ----------
  // La tension monte et retombe : après une poursuite, elles s'éloignent ; après un long calme, la plus proche vient rôder près du groupe.
  monteur(dt) {
    const l = this.debout(); if (!l.length) return; const pres = Math.min(99, ...this.fauves().filter((b) => b.mode !== 'dort').map((b) => Math.min(...l.map((g) => dist(b, g))))); this.calme = pres > 24 ? this.calme + dt : Math.max(0, this.calme - dt * 2); if (this.calme < this.N.calme) return; this.calme = this.N.calme * 0.3;
    const g = l[Math.floor(this.hasard() * l.length)], b = this.fauves().filter((x) => x.mode === 'ronde' || x.mode === 'guet').sort((a, c) => dist(a, g) - dist(c, g))[0]; if (!b) return; const a = this.hasard() * PI2; this.aller(b, { x: borne(g.x + Math.sin(a) * 8, 3, this.L.w - 3), z: borne(g.z + Math.cos(a) * 8, 3, this.L.d - 3) }); this.passer(b, 'ronde');
  }
  passer(b, mode) { if (b.mode === mode) return; const avant = b.mode; b.mode = mode; b.t = 0; const i = this.b.indexOf(b); if (mode === 'chasse') { this.dire('chasse', i, b.proie); if (b.e === 'trex' && this.t - (b.cri || -99) > 14) { b.cri = this.t; this.gronder(b, 1.8); } } if (mode === 'cherche' && avant !== 'chasse') this.dire('tend', i); }
  aller(b, p) { b.but = { x: p.x, z: p.z }; b.chemin = this.chemin(BETES[b.e].marge, b, p); b.refait = this.t + 0.7; }
  reveiller(b, g) { b.eveil = 1; b.alerte = 0.6; this.dire('reveil', this.b.indexOf(b)); this.passer(b, 'cri'); b.criA = this.t + 1.3; b.apres = g ? { x: g.x, z: g.z } : null; }
  // Ce qu'elle voit d'un joueur, de 0 à 1. Le raptor voit de près et la lampe l'attire. Le T-Rex voit de loin, mais seulement ce qui bouge.
  vue(b, g) {
    const E = BETES[b.e], d = dist(b, g), suivi = b.mode === 'chasse' && b.proie === g.id && this.t - b.vu < 0.9; if (g.grace > 0 && !suivi) return 0; if (E.aveugle) return d < E.vue ? 1 : 0; if (b.e === 'trex' && g.v < 0.35 || g.cache && !(suivi && d < (g.mince ? 4 : 1.7))) return 0; let p = E.vue; if (b.e === 'raptor') { if (g.lampe) p *= 1.35; if (g.v < 0.3) p *= 0.6; } if (d > p) return 0;
    const a = Math.abs(tourne(Math.atan2(g.x - b.x, g.z - b.z) - b.a)); if (a > (b.mode === 'chasse' ? 1.9 : E.cote) && d > 2) return 0; return I.voit(this.L, b.x, b.z, g.x, g.z) ? 0.25 + 0.75 * (1 - d / p) : 0;
  }
  vivre(b, dt) {
    const E = BETES[b.e]; b.t += dt; if (b.mode !== 'chasse') b.alerte = Math.max(0, b.alerte - dt * 0.12); if (b.mode === 'dort') { b.eveil = Math.max(0, b.eveil - dt * 0.012); b.v = 0; return; }
    if (E.doux) return this.paitre(b, E, dt);
    if (b.mode === 'cri' || b.mode === 'sonne') { b.v = 0; if (this.t >= b.criA) { if (b.apres) { this.aller(b, b.apres); b.apres = null; this.passer(b, 'cherche'); } else this.passer(b, 'ronde'); } return; }
    if (b.mode === 'mord') { b.v = 0; const g = this.de(b.proie); if (!g || g.etat !== 'pris') this.chasser(b, 10); return; } if (b.mode === 'fuit') { if (this.t > b.fuite) this.passer(b, 'ronde'); this.marcher(b, E.cherche * 1.25, dt); return; }
    let m = null, mv = 0; for (const g of this.g) { if (g.etat !== 'ok') continue; const v = this.vue(b, g); if (v > mv) { mv = v; m = g; } if (v && b.proie === g.id) b.vu = this.t; }
    if (m) { b.alerte = Math.min(1.6, b.alerte + mv * dt * (this.t < this.repit && b.mode !== 'chasse' ? 0.6 : 1) * (m.v > I.MARCHE * 1.2 ? 2.6 : m.v > 0.3 ? 1.5 : 0.9)); if (b.mode !== 'chasse') { b.regard = m; if (b.alerte > 0.35 && b.mode === 'ronde') { b.chemin = []; this.passer(b, 'guet'); } if (b.alerte >= 1 && this.b.filter((x) => x.mode === 'chasse' && x.proie === m.id).length < 2) { b.proie = m.id; b.vu = this.t; this.passer(b, 'chasse'); } } }
    if (b.mode === 'chasse') return this.poursuivre(b, E, dt);
    if (b.mode === 'guet') { b.v = 0; if (b.regard) this.viser(b, b.regard, dt, 3); if (b.t > 2.4 && !m) this.passer(b, 'ronde'); else if (b.t > 3.4) { if (b.regard) this.aller(b, b.regard); this.passer(b, 'cherche'); } return; }
    if (b.mode === 'flaire') { b.v = 0; b.a = tourne(b.a + Math.sin(b.t * 1.7) * dt * 0.5); if (b.t > 4.2) { b.alerte = 0; b.proie = null; this.chasser(b, 7); } return; }
    if (b.mode === 'cherche') { if (this.marcher(b, E.cherche, dt)) { b.v = 0; if (!b.fouille) b.fouille = this.t + 3; b.a = tourne(b.a + Math.sin(this.t * 1.9 + b.x) * dt * 1.4); if (this.t > b.fouille) { b.fouille = 0; b.par = null; if (b.proie) { this.chasser(b, 11); return; } this.passer(b, 'ronde'); b.but = null; } } else b.fouille = 0; return; }
    if (!b.but || !b.chemin.length || this.marcher(b, E.marche, dt)) { b.v = 0; if (b.pause === undefined) b.pause = this.t + 1 + this.hasard() * 2.5; if (this.t > b.pause) { b.pause = undefined; b.par = null; b.ronde = (b.ronde + 1 + Math.floor(this.hasard() * (this.L.rondes.length - 1))) % this.L.rondes.length; const r = this.L.rondes[b.ronde]; this.aller(b, { x: r[0], z: r[1] }); } }
  }
  poursuivre(b, E, dt) {
    if (E.charge) return this.foncer(b, E, dt); if (E.aveugle) return this.faucher(b, E, dt); const g = this.de(b.proie); if (!g || g.etat !== 'ok') { b.arme = 0; b.proie = null; return this.passer(b, 'ronde'); } const d = dist(b, g), sait = this.t < b.sur || this.t - b.vu < 0.35, fige = b.e === 'trex' && g.v < 0.35;
    if (b.arme) { this.viser(b, g, dt, b.e === 'trex' ? 2.2 : 6); b.v = b.e === 'trex' ? 0.6 : 2.5; if (this.t < b.arme) return; b.arme = 0; if (fige && g.immobile > 0.35) { this.dire('manque', this.b.indexOf(b), g.id); return this.passer(b, 'flaire'); } if (d < E.touche * 1.3 && g.grace <= 0) return this.mordre(b, g); this.dire('manque', this.b.indexOf(b), g.id); b.souffleA = this.t + 0.9; return; }
    if (b.souffleA > this.t) { b.v = 0; return; } if (d < E.touche && (sait || d < 1) && !fige && g.grace <= 0) { b.arme = this.t + E.arme; this.dire('gueule', this.b.indexOf(b), g.id); return; }
    if (sait && !fige) { if (this.t > b.refait || !b.chemin.length) this.aller(b, g); } else if (this.t - b.vu > (b.e === 'trex' ? 1.4 : 2.2)) { if (fige && d < 9) { this.dire('perd', this.b.indexOf(b), g.id); return this.passer(b, 'flaire'); } if (b.but) this.aller(b, b.but); b.alerte = 0.5; this.dire('perd', this.b.indexOf(b), g.id); return this.passer(b, 'cherche'); }
    if (b.t < 0.9) { b.v = 0; this.viser(b, g, dt, 3); return; } this.marcher(b, E.chasse, dt); // elle crie d'abord : une seconde pour réagir
  }
  // Le carnotaure : il s'approche, gratte le sol en visant, puis part tout droit. Il ne tourne plus : qui s'écarte est sauf, et un arbre l'assomme.
  foncer(b, E, dt) {
    if (b.fonce) {
      const x0 = b.x, z0 = b.z, l = E.charge * this.N.v * dt; b.a = b.fonce.a; b.v = E.charge; for (let i = 0; i < 2; i++) { b.x += Math.sin(b.a) * l / 2; b.z += Math.cos(b.a) * l / 2; I.pousser(this.L, b, 0.75); }
      const g = this.g.find((x) => x.etat === 'ok' && x.grace <= 0 && dist(b, x) < E.touche); if (g) return this.mordre(b, g); const mur = Math.hypot(b.x - x0, b.z - z0) < l * 0.55; if (mur) { b.fonce = null; b.proie = null; b.alerte = 0; this.passer(b, 'sonne'); b.criA = this.t + 5; this.dire('cogne', this.b.indexOf(b)); return; }
      if (this.t > b.fonce.fin) { this.dire('manque', this.b.indexOf(b), b.proie); b.fonce = null; b.souffleA = this.t + 1.6; b.vu = Math.max(b.vu, this.t - 1); } return;
    }
    const g = this.de(b.proie); if (!g || g.etat !== 'ok') { b.arme = 0; b.proie = null; return this.passer(b, 'ronde'); } const d = dist(b, g), sait = this.t < b.sur || this.t - b.vu < 0.35;
    if (b.arme) { b.v = 0; if (b.arme - this.t > 0.3) this.viser(b, g, dt, 4); if (this.t < b.arme) return; b.arme = 0; b.fonce = { a: b.a, fin: this.t + 2.1 }; this.dire('fonce', this.b.indexOf(b), g.id); return; }
    if (b.souffleA > this.t || b.t < 0.7) { b.v = 0; this.viser(b, g, dt, 1.6); return; } if (sait && d < E.elan[1] && I.voit(this.L, b.x, b.z, g.x, g.z) && g.grace <= 0) { b.arme = this.t + E.arme; this.dire('gueule', this.b.indexOf(b), g.id); return; }
    if (sait) { if (this.t > b.refait || !b.chemin.length) this.aller(b, g); } else if (this.t - b.vu > 2.4) { b.alerte = 0.5; this.dire('perd', this.b.indexOf(b), g.id); return this.passer(b, 'cherche'); } this.marcher(b, E.chasse, dt);
  }
  // Le faucheur : il va droit au dernier bruit, et ses faux y tombent. Qui s'est éloigné sans bruit ne risque rien.
  faucher(b, E, dt) {
    const s = b.son; if (!s) return this.passer(b, 'ronde'); const d = dist(b, s); if (b.arme) { this.viser(b, b.cible, dt, 4); b.v = 0; if (this.t < b.arme) return; b.arme = 0; const g = this.g.find((x) => x.etat === 'ok' && x.grace <= 0 && dist(x, b.cible) < 1.5 && dist(x, b) < E.touche * 1.35); if (g) return this.mordre(b, g); this.dire('manque', this.b.indexOf(b), b.proie); b.souffleA = this.t + 1.3; b.fauche = s.t; return; }
    if (b.souffleA > this.t || b.t < 0.7) { b.v = 0; return; } if (d < E.touche * 0.85 && b.fauche !== s.t) { b.arme = this.t + E.arme; b.cible = { x: s.x, z: s.z }; this.dire('gueule', this.b.indexOf(b), b.proie); return; }
    if (this.t - s.t > 5 || b.fauche === s.t) { b.proie = null; b.alerte = 0.4; this.dire('perd', this.b.indexOf(b), 0); return this.passer(b, 'cherche'); } if (this.t > b.refait || !b.chemin.length) this.aller(b, s); this.marcher(b, E.chasse, dt);
  }
  // Les paisibles : ils broutent autour de chez eux, lèvent la tête quand un chasseur rôde, et détalent si on les brusque. Leur fuite s'entend de loin. Le parasaure chante quand il est tranquille, et son chant couvre tout.
  paitre(b, E, dt) {
    if (b.mode === 'fuit') { if (this.t > b.fuite) { b.but = null; b.chez = { x: b.x, z: b.z }; this.passer(b, 'ronde'); } else if (this.marcher(b, E.cherche, dt)) b.v = 0; return; } if (b.mode === 'cri') { b.v = 0; if (this.t >= b.criA) this.passer(b, 'ronde'); return; }
    const g = this.g.find((x) => x.etat === 'ok' && x.v > I.MARCHE * 1.25 && dist(x, b) < 7), f = this.fauves().find((x) => x.mode !== 'dort' && dist(x, b) < (x.mode === 'chasse' ? 11 : E.vue)); if (g || f && f.mode === 'chasse' && dist(f, b) < 6) return this.detaler(b, g || f);
    if (f) { b.v = 0; if (b.mode !== 'guet') { this.passer(b, 'guet'); this.dire('veille', this.b.indexOf(b)); } this.viser(b, f, dt, 2); return; } if (b.mode === 'guet') { if (b.t > 2) this.passer(b, 'ronde'); return; }
    if (b.e === 'para' && this.t > b.chanteA && this.t > this.masque) { b.chanteA = this.t + 40 + this.hasard() * 25; this.passer(b, 'cri'); b.criA = this.t + 3.4; this.masque = this.t + 3.4; this.dire('chante', this.b.indexOf(b)); return; }
    if (!b.but || !b.chemin.length || this.marcher(b, E.marche, dt)) { b.v = 0; if (b.pause === undefined) b.pause = this.t + 3 + this.hasard() * 6; if (this.t > b.pause) { b.pause = undefined; const a = this.hasard() * PI2, r = 2 + this.hasard() * 5; this.aller(b, { x: borne(b.chez.x + Math.sin(a) * r, 3, this.L.w - 3), z: borne(b.chez.z + Math.cos(a) * r, 3, this.L.d - 3) }); } }
  }
  detaler(b, peur) {
    if (b.mode === 'fuit' || this.t < (b.poseA || 0)) return; b.poseA = this.t + 24; b.alerte = 0; let m = null, mn = -1e9; for (const r of this.L.rondes) { const p = { x: r[0], z: r[1] }, n = dist(p, peur) - dist(p, b) * 0.4; if (n > mn && dist(p, b) > 8) { mn = n; m = p; } } this.aller(b, m || b.chez); b.mode = 'fuit'; b.t = 0; b.fuite = this.t + 4.5; this.dire('detale', this.b.indexOf(b)); this.bruiter(b.x, b.z, BETES[b.e].raffut, 0.3, null, 'troupeau');
  }
  mordre(b, g) {
    if (b.e !== 'raptor') { this.dire('croque', g.id, 1, this.b.indexOf(b)); this.tomber(g, b); return; } if (g.porte >= 0) this.poser(g); g.etat = 'pris'; g.bas = false; g.prisT = PRISE; g.coups = 0; g.agit = false; g.v = 0; g.f = g.f % 1e6 + 1; b.v = 0; const a = Math.atan2(g.x - b.x, g.z - b.z); b.a = a; b.x = g.x - Math.sin(a) * 1.25; b.z = g.z - Math.cos(a) * 1.25; this.passer(b, 'mord'); this.dire('croque', g.id, 0, this.b.indexOf(b));
  }
  viser(b, p, dt, k) { const d = tourne(Math.atan2(p.x - b.x, p.z - b.z) - b.a); b.a = tourne(b.a + borne(d, -k * dt, k * dt)); return Math.abs(d); }
  // Vrai quand elle est arrivée.
  marcher(b, v, dt) {
    let p = b.chemin[0]; while (p && Math.hypot(p.x - b.x, p.z - b.z) < (BETES[b.e].gros ? 1.1 : 0.6)) { b.chemin.shift(); p = b.chemin[0]; } if (!p) return true; const e = this.viser(b, p, dt, b.e === 'trex' ? 1.9 : BETES[b.e].gros ? 2.8 : 4.6); v *= this.N.v * (e > 1.2 ? 0.25 : e > 0.6 ? 0.6 : 1); b.v += borne(v - b.v, -9 * dt, 6 * dt);
    const a = e > 1.2 ? b.a : Math.atan2(p.x - b.x, p.z - b.z), x0 = b.x, z0 = b.z; b.x += Math.sin(a) * b.v * dt; b.z += Math.cos(a) * b.v * dt; I.pousser(this.L, b, BETES[b.e].marge * 0.8); if (b.v > 0.8 && Math.hypot(b.x - x0, b.z - z0) < b.v * dt * 0.2) { b.colle = (b.colle || 0) + dt; if (b.colle > 0.8) { b.colle = 0; if (b.but) this.aller(b, b.but); if (!b.chemin.length) return true; } } else b.colle = 0; return false;
  }
  separer() { for (const a of this.b) for (const c of this.b) { if (a === c || a.mode === 'dort' || a.mode === 'mord' || a.fonce) continue; const d = dist(a, c), r = BETES[a.e].gros || BETES[c.e].gros ? 3 : 1.3; if (d < r && d > 0.01) { a.x += (a.x - c.x) / d * (r - d) * 0.2; a.z += (a.z - c.z) / d * (r - d) * 0.2; I.pousser(this.L, a, BETES[a.e].marge * 0.8); } } }

  // ---------- quand l'ordinateur tient un joueur ----------
  // Il suit la quête, se cache, s'arrête devant le T-Rex, relève les autres. adresse : sa tête froide. bavard : combien de fois par minute il laisse échapper un mot.
  penser(g, dt) {
    g.lampe = g.adresse < 0.5 || this.danger(g) > 14; g.agit = false; g.bas = false; if (g.etat === 'pris') { g.sec = (g.sec || 0) + dt * (3.4 + 3 * g.adresse) * (0.7 + this.hasard() * 0.6); if (g.sec > 1) { g.sec--; this.secouer(g, 1); } return; } if (g.etat !== 'ok') return;
    if (this.hasard() < g.bavard / 60 * dt) this.voix(g.id, 12 + this.hasard() * 14); g.reflT = (g.reflT || 0) - dt; const chasse = this.b.find((b) => b.mode === 'chasse' && b.proie === g.id), pres = this.fauves().filter((b) => b.mode !== 'dort' && b.mode !== 'fuit').sort((a, b) => dist(a, g) - dist(b, g))[0], d = pres ? dist(pres, g) : 99;
    if (this.secourir(g, dt)) return; if (chasse) { if (!g.peurA) g.peurA = this.t; if (this.t - g.peurA > 0.75 - 0.5 * g.adresse) { if (chasse.e === 'faucheur') return this.filer(g, chasse, dt); if (chasse.arme && chasse.e === 'carno' || chasse.fonce) return this.esquiver(g, chasse, dt); if (chasse.e === 'trex' && g.adresse > 0.35) { g.v = 0; g.reste = this.t + 2; return; } if ((chasse.e === 'raptor' || chasse.e === 'carno') && I.cacheDe(this.L, g.x, g.z) >= 0 && dist(chasse, g) > 1.8) { g.bas = true; g.v = 0; g.reste = this.t + 2.5; return; } if (!g.fuite || dist(g, g.fuite) < 1.2 || this.t > g.fuiteA) { g.fuiteA = this.t + 3; g.fuite = this.abri(g, chasse, true); g.chemin = []; } return this.mener(g, g.fuite, dt, true); } } else g.peurA = 0;
    if (g.reste > this.t) { g.v = 0; g.bas = I.cacheDe(this.L, g.x, g.z) >= 0; return; } if (pres && pres.e === 'faucheur' && d < 11 && !chasse && this.t > (g.brave || 0) && g.adresse > 0.2) g.bas = true; else if (d < 11 && !chasse && this.t > (g.brave || 0)) { if (I.cacheDe(this.L, g.x, g.z) >= 0 || pres.e === 'trex' || g.adresse < 0.4 && d > 6) { g.reste = this.t + 1.2; g.v = 0; g.bas = I.cacheDe(this.L, g.x, g.z) >= 0; g.attendu = (g.attendu || 0) + 1.2; if (g.attendu > 7) { g.attendu = 0; g.brave = this.t + 9; } return; } const c = this.abri(g, pres); if (c && dist(c, g) < 9) return this.mener(g, c, dt, false); }
    const terre = this.g.find((x) => x.etat === 'terre' && this.debout().every((y) => dist(y, x) >= dist(g, x) - 0.01 || !y.auto) && !this.fauves().some((b) => b.mode !== 'fuit' && b.mode !== 'dort' && dist(b, x) < 7)), aide = this.g.find((x) => x.etat === 'pris' && dist(x, g) < 9 && x !== g); if (aide) { if (dist(aide, g) < 2.2) { g.v = 0; g.agit = true; return; } return this.mener(g, aide, dt, true); } if (terre) { if (dist(terre, g) < 1.5) { g.v = 0; g.agit = true; return; } return this.mener(g, terre, dt, d > 30); }
    const t = !chasse && d > 14 && this.butin.find((o) => !o.pris && (o.g === 'balle' ? dist(o, g) < 9 : g.plaies && dist(o, g) < 16)); if (t) { if (dist(t, g) < 1.2) { g.v = 0; g.agit = true; return; } return this.mener(g, t, dt, false); }
    const b = this.objectif(g); if (!b) { g.v = 0; return; } if (dist(b, g) < (b.r || 1.3)) { g.v = 0; g.agit = !!b.agir; return; } this.mener(g, b, dt, (d > 32 || this.t < this.masque - 0.4) && g.porte < 0 || this.sortieA !== null || this.etape === 'sortie' && this.L.id === 'signal');
  }
  // Tirer, pour l'ordinateur : seulement quand il ne reste rien d'autre, ou pour arracher quelqu'un à une gueule. prudent à faux : au moindre danger, pour les mesures.
  secourir(g, dt) {
    if (!g.balles || g.plaies >= PLAIES || g.tir === 'jamais') return false; const b = this.fauves().find((x) => { const d = dist(x, g); if (x.mode === 'mord' && d < 13) return true; if (x.mode !== 'chasse' || x.proie !== g.id) return false; return g.tir === 'toujours' ? d < 14 : d < 6 && (g.plaies || x.arme) && I.cacheDe(this.L, g.x, g.z) < 0 && !(x.e === 'trex' && g.v < 0.35); }); if (!b || !I.voit(this.L, g.x, g.z, b.x, b.z)) { g.viseT = 0; return false; }
    g.viseT = (g.viseT || 0) + dt; g.v = 0; g.a = tourne(g.a + borne(tourne(Math.atan2(b.x - g.x, b.z - g.z) - g.a), -5 * dt, 5 * dt)); if (g.viseT > 0.9 - 0.4 * g.adresse) { g.viseT = 0; if (this.hasard() < 0.25 * (1 - g.adresse)) g.a += 0.5; this.tirer(g); } return true;
  }
  esquiver(g, b, dt) { const a = b.fonce ? b.fonce.a : Math.atan2(g.x - b.x, g.z - b.z), c = Math.sign((g.x - b.x) * Math.cos(a) - (g.z - b.z) * Math.sin(a)) || g.cote || (g.cote = this.hasard() < 0.5 ? -1 : 1); if (!b.fonce && b.arme - this.t > 0.32) { g.v = 0; return; } g.chemin = [{ x: g.x + Math.cos(a) * c * 3, z: g.z - Math.sin(a) * c * 3 }]; g.but = g.chemin[0]; g.refait = this.t + 0.3; this.mener(g, g.but, dt, true); }
  filer(g, b, dt) { g.bas = true; const s = b.son || b, a = Math.atan2(g.x - s.x, g.z - s.z); if (dist(g, b) > 9) { g.v = 0; return; } this.mener(g, { x: borne(g.x + Math.sin(a) * 4, 3, this.L.w - 3), z: borne(g.z + Math.cos(a) * 4, 3, this.L.d - 3) }, dt, false); }
  objectif(g) {
    const S = this.L.sortie; if (this.etape === 'sortie') { if (this.L.id === 'nid' && this.objets[0].e === 0) return { ...this.objets[0], agir: 1 }; return this.L.id === 'nid' && g.porte < 0 && !this.g.some((x) => x.etat === 'sorti') ? { x: S.x - 5, z: S.z, r: 3 } : { x: S.x, z: S.z, r: 0.5 }; }
    if (g.porte >= 0) { const p = this.postes.filter((x) => !x.plein && (x.genre !== 'treuil' || !x.recu)).sort((a, b) => dist(a, g) - dist(b, g))[0]; return p ? { x: p.x, z: p.z, r: 2, agir: 1 } : null; } const l = this.objets.map((o, i) => ({ o, i })).filter((x) => x.o.e === 0); // chacun vise un objet que personne d'autre ne vise déjà
    if (this.etape === 'chercher' && l.length) { if (this.L.id === 'nid') { const chef = this.g.filter((x) => x.etat === 'ok' && x.auto).sort((a, b) => b.adresse - a.adresse)[0]; return chef === g || !chef ? { ...this.objets[0], agir: 1 } : { x: 42, z: 49, r: 4 }; } if (g.vise === undefined || !l.some((x) => x.i === g.vise)) { const pris = this.g.filter((x) => x !== g && x.etat === 'ok' && x.auto).map((x) => x.vise), c = l.filter((x) => !pris.includes(x.i)), k = (c.length ? c : l).sort((a, b) => dist(a.o, g) - dist(b.o, g))[0]; g.vise = k.i; } const o = this.objets[g.vise]; return { x: o.x, z: o.z, agir: 1 }; }
    const T = this.postes.filter((p) => this.tenable(p)); if (this.etape === 'tenir' && T.length) { const moi = this.debout().filter((x) => x.auto).indexOf(g), humain = this.debout().find((x) => !x.auto && T.some((p) => dist(p, x) < 3)), l2 = humain && T.length > 1 ? T.filter((p) => dist(p, humain) >= 3) : T, p = l2[Math.max(0, moi) % l2.length]; return { x: p.x, z: p.z, r: 1.9, agir: 1 }; }
    if (this.etape === 'parler') { const p = this.postes[0], l3 = this.debout().filter((x) => x.auto), voix = this.debout().some((x) => !x.auto && this.radio(x)) ? null : l3[0]; return voix === g ? { x: p.x, z: p.z, r: 2.6, agir: 1 } : { x: 62 + g.i * 2, z: 46 - g.i, r: 3 }; }
    if (this.L.id === 'signal') return { x: S.x - 8 - g.i, z: S.z + 3, r: 3 }; if (this.etape === 'attendre') return { x: S.x, z: S.z + 15, r: 3 }; return null;
  }
  abri(g, b, court) { let m = null, mn = -1e9; for (const c of this.L.caches) { const d = dist(c, g), k = dist(c, b), n = k * 0.6 - d; if (d < 26 && k > d * (court ? 0.8 : 0.4) && n > mn) { mn = n; m = c; } } if (m) return m; if (!court) return null; const a = Math.atan2(g.x - b.x, g.z - b.z); return { x: borne(g.x + Math.sin(a) * 10, 3, this.L.w - 3), z: borne(g.z + Math.cos(a) * 10, 3, this.L.d - 3) }; }
  mener(g, p, dt, court) {
    if (!g.but || dist(g.but, p) > 1 || !g.chemin.length || this.t > g.refait) { g.but = { x: p.x, z: p.z }; g.chemin = this.chemin(0.45, g, p); if (!g.chemin.length) g.chemin = this.chemin(I.CORPS, g, p); g.refait = this.t + 2; }
    // Jamais planté contre un mur : trois secondes sans avancer, et l'on fait un pas de côté au hasard avant de recalculer.
    if (!g.repere || dist(g.repere, g) > 0.8 || this.t - g.repere.vu > 0.5) g.repere = { x: g.x, z: g.z, t: this.t, vu: this.t }; g.repere.vu = this.t; if (this.t - g.repere.t > 3) { const a = this.hasard() * PI2; g.chemin = [{ x: g.x + Math.sin(a) * 1.6, z: g.z + Math.cos(a) * 1.6 }]; g.refait = this.t + 1; g.repere = null; }
    let c = g.chemin[0]; while (c && Math.hypot(c.x - g.x, c.z - g.z) < 0.4) { g.chemin.shift(); c = g.chemin[0]; } if (!c) c = g.but; g.elan = borne(g.elan + (court && g.elan > 0 && !g.fatigue ? -dt : dt * 0.8), 0, ENDURANCE); if (g.elan <= 0) g.fatigue = true; if (g.elan > 3) g.fatigue = false;
    const x0 = g.x, z0 = g.z, dx = c.x - g.x, dz = c.z - g.z, l = Math.hypot(dx, dz) || 1, f = court && !g.fatigue ? 1 : 0.6; I.pas(this.L, g, dx / l * f, dz / l * f, dt, { lourd: g.porte >= 0 && this.L.id === 'station', plaies: g.plaies, bas: g.bas, vide: g.fatigue }); g.v = Math.hypot(g.x - x0, g.z - z0) / dt; g.dos.pas += g.v * dt; const a = tourne(Math.atan2(dx, dz) - g.a); g.a = tourne(g.a + borne(a, -5 * dt, 5 * dt));
  }

  // ---------- ce qui part aux écrans ----------
  trame(ev = []) {
    const c = (x) => Math.round(x * 100), S = this.sortieA;
    return { t: Math.round(this.t * 1000), ev, e: this.etape, q: Math.round(this.prog * 100), o: this.objets.map((o) => o.e === 1 ? [0, 0, 1, o.qui] : [c(o.x), c(o.z), o.e, -1]), p: this.postes.map((p) => [p.recu, Math.round(p.fait * 100), p.tenu ? 1 : 0]), k: this.t < this.masque ? Math.round((this.masque - this.t) * 10) : 0, s: S === null ? -1 : Math.max(0, Math.ceil(S - this.t)), u: this.L.ouvert ? 1 : 0,
      l: this.butin.map((o) => (o.pris ? 0 : 1)), j: this.g.map((g) => [c(g.x), c(g.z), c(g.a), (g.lampe ? 1 : 0) | (g.cache ? 2 : 0) | (g.etat === 'pris' ? 4 : 0) | (g.etat === 'terre' || g.etat === 'perdu' ? 8 : 0) | (g.etat === 'sorti' ? 16 : 0) | (g.plaies ? 32 : 0) | (g.porte >= 0 ? 64 : 0) | (g.auto ? 128 : 0) | (g.agit ? 256 : 0) | (g.bas ? 512 : 0) | (g.etat === 'perdu' ? 1024 : 0) | (g.plaies > 1 ? 2048 : 0), Math.round(g.v * 10), Math.round(g.bruit * 100), g.etat === 'pris' ? Math.min(100, Math.round(g.coups / this.besoin(g) * 100)) : g.etat === 'terre' ? Math.round(Math.max(0, ...this.g.filter((x) => x.quoi === 'relever' + g.i).map((x) => x.fait)) / this.N.secours * 100) : Math.round(Math.min(1, g.fait / 2.5) * 100), g.balles, g.f, this.quoi(g)]),
      b: this.b.map((b) => [c(b.x), c(b.z), c(b.a), MODES.indexOf(b.mode), Math.round(b.v * 10), ESPECES.indexOf(b.e), b.fonce ? 2 : b.arme ? 1 : 0, Math.round(Math.min(1, b.mode === 'dort' ? b.eveil : b.alerte) * 100), b.mode === 'chasse' || b.mode === 'mord' ? (this.de(b.proie) || { i: -1 }).i : -1]) };
  }
}
