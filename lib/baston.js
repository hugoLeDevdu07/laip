// Rayon Baston : le 31 décembre à 23 h 45, le magasin ferme. Chacun pousse son chariot, il manque trois choses pour la fête, et le premier à la caisse gagne.
// Ici : les courses, les points, les pénalités et ce que voient les écrans. La course elle-même est dans baston-monde.js.
import { classer, JEUX, Salon } from './salon.js';
import { deciderQui } from './paris.js';
import { apprendre, portrait } from './memoire.js';
import { partage } from './equilibre.js';
import { Monde, note } from './baston-monde.js';
import { Oreille } from './baston-oreille.js';
const P = globalThis.BastonPiste;

// L'adresse des joueurs IA, réglée sur des humains simulés, avec leurs réflexes, le retard de la télé et du Wi-Fi, et parfois un verre de trop. Un humain contre trois joueurs IA gagne à peu près :
// deux courses sur trois au niveau doux, près d'une sur deux au niveau normal, une sur six au niveau féroce. À 0,42, deux joueurs IA battaient quatre amis plus d'une fois sur deux.
const TEMPO = +process.env.PARTY_TEMPO || 1, NIVEAUX = { doux: 0.1, normal: 0.25, feroce: 0.5 };
const mots = (n, mot, pl = mot + 's') => `${n} ${n > 1 ? pl : mot}`;
export const chrono = (t) => `${t >= 60 ? Math.floor(t / 60) + ' min ' : ''}${String(Math.floor(t % 60)).padStart(t >= 60 ? 2 : 1, '0')},${Math.floor(t * 10 % 10)} s`;
// Le barème commun à LAIP (equilibre.js) : 4 points au premier, 0 au dernier, 2 en moyenne. Les ex æquo se partagent leurs places.
// La dernière course compte double pour tous : la partie reste ouverte, sans avantager personne.
export const fois = (manche, total) => (total > 1 && manche === total ? 2 : 1);
const PHASES = ['rouler', 'file', 'epreuve', 'fini'];
const TEINTES = ['#ff5a4d', '#4fd0ff', '#ffc94a', '#b98aff', '#4fe08a', '#ff7ac8', '#f4f4f4', '#5f7dff', '#c9f04a', '#e0a070', '#3fbfae', '#d94f6a'];
const proches = (a, b) => [1, 3, 5].reduce((s, i) => s + Math.abs(parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16)), 0) < 130;
// Une photo de la caméra du téléphone : un petit JPEG, envoyé à la télé, jamais écrit sur le disque.
const PHOTO = /^data:image\/jpeg;base64,[A-Za-z0-9+/]{200,38000}={0,2}$/;
const PHOTOS = 16, MOMENTS = ['cri', 'aigu', 'nez', 'pousse', 'choc', 'pan', 'mamie', 'arrive', 'ronde', 'mystere'];
// Ce qui s'imprime sur le ticket de caisse, puis dans le classement final : ce qui distingue chacun de la table.
const TICKETS = {
  mamies: (n) => `${mots(n, 'mamie bousculée', 'mamies bousculées')}`, piles: (n) => `${mots(n, 'pile de conserves renversée', 'piles de conserves renversées')}`, cris: (n) => `${n} fois PARDON`, coups: (n) => mots(n, 'coup de baguette', 'coups de baguette'),
  pris: (n) => `${n} fois au poste de sécurité`, eclats: (n) => mots(n, 'ballon éclaté', 'ballons éclatés'), pousses: (n) => mots(n, 'voisin éjecté', 'voisins éjectés'), scans: (n) => mots(n, 'article scanné', 'articles scannés'), depasse: (n) => mots(n, 'dépassement'), bulles: (n) => mots(n, 'bulle éclatée', 'bulles éclatées'), promos: (n) => mots(n, 'promo'), calme: () => 'aucune victime, c’est louche',
};
const LECONS = {
  mamies: (n) => `a bousculé ${mots(n, 'mamie')}`, piles: (n) => `a renversé ${mots(n, 'pile de conserves', 'piles de conserves')}`, cris: (n) => `a crié PARDON ${n} fois, sans en penser un mot`, coups: (n) => `a donné ${mots(n, 'coup de baguette', 'coups de baguette')}`,
  pris: (n) => `a fini ${n} fois au poste de sécurité`, eclats: (n) => `a fait éclater ${mots(n, 'ballon')}`, pousses: (n) => `a éjecté ${mots(n, 'personne')} en criant PARDON`, scans: (n) => `a scanné ${mots(n, 'article')}`, depasse: (n) => `a doublé ${n} fois`, bulles: (n) => `a éclaté ${mots(n, 'bulle')}`, promos: (n) => `a trouvé ${mots(n, 'promo')}`, calme: () => 'n’a bousculé personne, c’est louche',
};
const POIDS = { mamies: 1.6, pris: 1.6, eclats: 1.5, piles: 1.1, pousses: 1.2, coups: 1, cris: 0.9, scans: 0.8, depasse: 0.7, bulles: 0.6, promos: 0.4, calme: 1.4 }, MINI = { depasse: 5, cris: 3 };
// La mention la plus parlante d'abord, puis la suivante pour quelqu'un d'autre. Qui n'a plus rien de libre prend celle d'un voisin, si ce voisin en a une de rechange : à dix, personne ne lit le même ticket.
export function distinguer(stats, textes) {
  const tous = stats.map((x) => ({ ...x, calme: x.pousses || x.mamies || x.coups ? 0 : 1 })), l = [], prise = {}, r = tous.map(() => null), dire = (x) => textes[x.k](x.v);
  for (const k in textes) { const m = tous.reduce((s, x) => s + (x[k] || 0), 0) / tous.length; tous.forEach((x, i) => { const v = x[k] || 0; if (v >= (MINI[k] || 1)) l.push({ k, i, v, n: POIDS[k] * (v + 0.5) / (m + 0.5) * Math.min(1, 0.6 + v * 0.15) }); }); }
  l.sort((a, b) => b.n - a.n); for (const x of l) if (!r[x.i] && !prise[x.k]) prise[x.k] = r[x.i] = x;
  const placer = (i, vus) => l.some((x) => { if (x.i !== i || vus.has(x.k)) return false; vus.add(x.k); if (prise[x.k] && !placer(prise[x.k].i, vus)) return false; prise[x.k] = r[i] = x; return true; });
  tous.forEach((x, i) => { if (!r[i]) placer(i, new Set()); }); const dits = new Set(r.filter(Boolean).map(dire));
  return r.map((x, i) => { if (x) return dire(x); const c = l.filter((y) => y.i === i).map(dire), t = c.find((y) => !dits.has(y)) || c[0] || 'rien à signaler'; dits.add(t); return t; });
}

export class Baston extends Salon {
  get reglages() { return (this.baston ||= { niveau: 'normal', tours: 3, photos: true }); }
  regler(o) {
    const r = this.reglages; if (this.phase === 'attente') { if (Object.hasOwn(NIVEAUX, o.niveau ?? '')) r.niveau = o.niveau; if ([1, 3, 5].includes(o.tours)) r.tours = o.tours; } if (typeof o.photos === 'boolean') { r.photos = o.photos; if (!o.photos) this.photos = {}; }
    super.regler(o);
  }
  plein() { if (this.joueurs.length >= JEUX.baston.max) throw new Error('Rayon Baston se joue à 10 au maximum.'); }
  entrer(c) { if (!this.joueur(c.id)) this.plein(); super.entrer(c); }
  ajouterBot(f) { this.plein(); super.ajouterBot(f); }
  sortir(id) { if (this.offre && this.offre.id === id) this.offre = null; if (this.photos) delete this.photos[id]; super.sortir(id); } // son chariot continue, mené par l'ordinateur
  dossier(j) { return (j.profil.baston ||= { courses: 0, gagnees: 0, record: 0 }); }
  // Les joueurs IA sont tous gris ailleurs : ici, chacun prend une couleur que personne ne porte.
  teinte(j) { if (!j.bot) return j.couleur; const pris = this.joueurs.filter((x) => !x.bot).map((x) => x.couleur), l = TEINTES.filter((c) => !pris.some((p) => proches(p, c))), i = this.joueurs.filter((x) => x.bot).indexOf(j); return l.length ? l[Math.max(0, i) % l.length] : j.couleur; }

  // ---------- déroulé ----------
  proteger(f) { try { f.call(this); } catch (e) { clearInterval(this.boucle); console.error('Erreur dans la partie :', e); if (!['fin', 'attente'].includes(this.phase)) this.minuter(3, this.prochaine); } }
  demarrer() {
    if (this.phase !== 'attente') return;
    if (this.joueurs.length < 2) throw new Error('Il faut au moins 2 joueurs. Ajoute un joueur IA si tu es seul.');
    if (this.options.ambiance === 2 && this.humains().some((j) => !j.majeur)) throw new Error('Un joueur mineur est présent : choisis une autre ambiance.');
    clearInterval(this.veille); this.minuit = false; const v = this.veille = setInterval(() => (this.veille === v ? this.proteger(this.guetterMinuit) : clearInterval(v)), 400); if (v.unref) v.unref(); // si le salon passe à un autre jeu, la veille s'éteint toute seule
    this.debut = Date.now(); this.manche = 0; const teles = this.pf.teles ? this.pf.teles(this) : 1;
    // Scanner demande quelque chose à viser : la télé, ou au moins un autre téléphone.
    this.programme = P.programme(1 + Math.floor(Math.random() * 2e9), this.reglages.tours, teles || this.humains().length > 1 ? [] : ['scan']);
    for (const j of this.joueurs) Object.assign(j, { pos: 0, clePhoto: 0, bilan: { note: 0, gagnees: 0, st: {} } });
    this.prochaine();
  }
  prochaine() {
    clearInterval(this.boucle); this.verres = []; this.evenements = []; this.resultat = null; this.offre = null; this.monde = null; this.photos = {};
    if (this.joueurs.length < 2 || this.manche >= this.programme.length) return this.finir();
    this.course = this.programme[this.manche++]; const force = NIVEAUX[this.reglages.niveau]; this.lieu = this.course.lieu; this.coef = fois(this.manche, this.programme.length);
    this.monde = new Monde({ lieu: this.lieu, epreuves: this.course.epreuves, joueurs: this.joueurs.map((j) => ({ id: j.id, niveau: j.bot ? Math.max(0.05, Math.min(1, force + (j.profil.traits.adresse.v - 0.5) * 0.25)) : NIVEAUX.normal, ia: () => { const x = this.joueur(j.id); return !x || x.bot || !x.connecte; } })) });
    this.pf.evenement(this, { type: 'trame', raz: true }); this.parole = P.LIEUX[this.lieu].regle; this.allerA('annonce', this.manche === 1 ? 40 : 20, this.compterAvant);
  }
  compterAvant() { this.allerA('decompte', 3.6, this.jouer); }
  jouer() { clearTimeout(this.minuteur); this.pause = null; this.suite = null; this.finA = null; this.lancerBoucle(); this.allerA('jeu'); }
  vif() { return ['decompte', 'jeu'].includes(this.phase); }
  lancerBoucle() {
    clearInterval(this.boucle); this.dernier = performance.now();
    this.boucle = setInterval(() => { const t = performance.now(), dt = Math.min(0.25, (t - this.dernier) / 1000 / TEMPO); this.dernier = t; this.proteger(() => this.battre(dt)); }, Math.max(4, 50 * TEMPO));
  }
  battre(dt) {
    const m = this.monde; if (this.phase !== 'jeu' || !m) return clearInterval(this.boucle);
    for (const b of this.oreille.juger(performance.now() / 1000, this.humains().filter((j) => j.connecte).length > 1 ? undefined : 0)) { const g = m.de(b.id); if (g) m.geste(g, { c: (b.force - 0.4) / 0.45 }); }
    for (let r = dt; r > 1e-6; r -= 0.05) m.pas(Math.min(0.05, r)); const ev = m.ev; m.ev = [];
    this.pf.trame(this, this.trame(ev), ev.length > 0);
    if (m.fini) { clearInterval(this.boucle); this.allerA('arret', 3.4, this.compter); }
  }
  // Tout ce qui bouge, vingt fois par seconde. Rien n'est secret, et chaque écran refait le magasin à partir de la graine.
  // j : [chemin, place, vitesse, phase, tronçon, a, b, voix, drapeaux, effort, main, temps]. a et b dépendent de l'épreuve : voir EPREUVES, baston-monde.js.
  trame(ev = []) {
    const m = this.monde, c = (x) => Math.round(x * 100);
    return { type: 'trame', m: this.manche, t: Math.round(m.t * 1000), ev, c: m.compte === null ? null : Math.max(0, Math.ceil(m.compte)), go: [1, 3, 5].map((k) => [m.E[k].premier, m.E[k].go].map((x) => (x === null ? null : Math.round(x * 1000)))), d: m.depassements || 0,
      j: m.g.map((g) => [Math.floor(g.s * 100), c(g.x), Math.round(Math.max(0, g.v + g.elan - g.choc) * 10), PHASES.indexOf(g.ph), g.k, Math.round(g.a), g.b, Math.floor(g.gorge * 100), (g.abri > 0 ? 1 : 0) | (g.escorte ? 2 : 0) | (g.stun > 0 ? 4 : 0) | (g.coup > 0 ? 8 : 0) | (g.crie > 0 ? 16 : 0) | (g.glisse > 0 ? 32 : 0) | (g.cache ? 64 : 0) | (g.elan > 1.2 ? 128 : 0), c(g.e), c(g.p), g.temps === null ? 0 : Math.round(g.temps * 100)]) };
  }
  // Un PC peut avoir plusieurs secondes de retard, et chaque écran compterait son propre minuit. Les téléphones, eux, sont réglés par leur réseau : chacun donne son heure, et le PC dit à tous les écrans combien de temps il reste (vue, minuit).
  // L'heure la plus en avance d'un téléphone est celle que le Wi-Fi a le moins retardée. À trois téléphones, on prend celle du milieu ; à un ou deux, la plus proche du PC, et aucune si elle s'en écarte de plus de deux minutes.
  montre(id, h) { const d = h - Date.now(), t = performance.now(), m = (this.montres ||= new Map()).get(id); if (Number.isFinite(d)) this.montres.set(id, m && t - m.t < 15000 ? { d: Math.max(m.d, d), t: m.t } : { d, t }); }
  get ecart() { const l = [...(this.montres || new Map()).values()].map((m) => m.d).sort((a, b) => a - b); if (l.length > 2) return l[l.length >> 1]; const d = l.sort((a, b) => Math.abs(a) - Math.abs(b))[0] || 0; return Math.abs(d) < 120000 ? d : 0; }
  heure() { return new Date(Date.now() + this.ecart); }
  // Le vrai minuit du 31 décembre : tout se fige dix secondes avant, le temps de compter ensemble et de s'embrasser, puis la partie reprend par un 3, 2, 1.
  guetterMinuit(maintenant = this.heure()) {
    const x = P.minuit(maintenant), qui = this.humains().find((j) => j.connecte) || this.joueurs[0]; if (['attente', 'fin'].includes(this.phase) || !qui) return;
    if (x !== null && !this.minuit && !this.pause) { this.basculerPause(); if (this.pause) { this.minuit = true; this.pausePar = null; this.figerHorloges(); this.change(); } } else if (x === null && this.minuit) { this.minuit = false; if (this.pause && !this.pausePar) this.demanderPause(qui.id, false); }
  }
  basculerPause() {
    if (this.phase === 'jeu') {
      if (this.pause) { this.pause = null; this.lancerBoucle(); } else { clearInterval(this.boucle); this.pause = { reste: null }; }
    } else if (['annonce', 'decompte', 'bilan'].includes(this.phase)) {
      if (this.pause) { const { reste, suite } = this.pause; this.minuter(reste / 1000 / TEMPO, suite); } else { clearTimeout(this.minuteur); this.pause = { reste: Math.max(1000, this.finA - Date.now()), suite: this.suite }; }
    }
    this.change();
  }
  pret(id) {
    if (!['annonce', 'bilan'].includes(this.phase) || this.pause || !this.joueur(id)) return; this.prets.add(id);
    if (this.humains().filter((j) => j.connecte).every((j) => this.prets.has(j.id))) { clearTimeout(this.minuteur); this.proteger(this.suite); } else this.change();
  }
  get oreille() { return (this.ouie ||= new Oreille()); } // elle apprend les micros et les voix pour toute la soirée
  // Ce qu'un téléphone envoie. { p } pencher, { k } pousser ou secouer, { v } un bruit fort entendu au micro, { c } crier PARDON au doigt, puis selon l'épreuve : { w } degrés tournés, { g } coup de baguette, { j } sauter,
  // { r } retourner la bouteille, { b, a } souffle ou cri et sa hauteur, { o } téléphone caché, { q } code lu, { d } code lu au doigt, { m, z } bulles, du doigt et du nez.
  // Et trois choses à part : { photo } pour la télé, { oubli } pour effacer les siennes, { toc } pour trinquer à la fin, { h } l'heure du téléphone.
  action(id, v) {
    const j = this.joueur(id); if (!v || typeof v !== 'object' || !j) return; if (v.photo !== undefined) return this.photo(j, v); if (v.oubli !== undefined) { delete this.photos[j.id]; this.pf.evenement(this, { type: 'trame', oubli: j.id }, true); return; } if (v.toc !== undefined) return this.toc(j); if (v.h !== undefined) return this.montre(id, v.h);
    if (typeof v.v === 'number' && v.v >= 0 && v.v <= 1 && !this.pause && ['annonce', 'decompte', 'jeu'].includes(this.phase)) { const t = performance.now() / 1000; if (this.phase !== 'jeu') this.oreille.juger(t); this.oreille.entendre(id, v.v, t); } // avant le départ, chacun s'échauffe la voix : autant d'appris
    if (this.phase !== 'jeu' || this.pause || !this.monde) return; const m = this.monde, g = m.de(id); if (!g) return;
    // Deux requêtes peuvent se doubler sur le Wi-Fi : une mesure plus vieille que la dernière reçue ne compte plus. Un geste compté (secousse, saut, coup, degrés) compte toujours.
    if (['p', 'b', 'o'].some((k) => v[k] !== undefined)) { if (!Number.isInteger(v.n) || (j.cleGeste === this.cle && v.n <= j.nGeste)) v = { ...v, p: undefined, b: undefined, o: undefined }; else { j.cleGeste = this.cle; j.nGeste = v.n; } }
    m.geste(g, v);
  }
  // La vidéosurveillance : seize photos par joueur et par course au plus, envoyées à la télé et jamais gardées ici. Le téléphone les choisit : s est leur note sur 100, f dit s'il y a vu une tête.
  photo(j, v) {
    const t = performance.now(), neuve = j.clePhoto !== this.manche; if (!this.reglages.photos || !['jeu', 'arret', 'bilan'].includes(this.phase) || typeof v.photo !== 'string' || !PHOTO.test(v.photo) || (!neuve && (j.nPhoto >= PHOTOS || t - j.aPhoto < 900))) return;
    j.nPhoto = neuve ? 1 : j.nPhoto + 1; j.clePhoto = this.manche; j.aPhoto = t; const q = MOMENTS.includes(v.q) ? v.q : 'ronde'; this.photos[j.id] = q; this.pf.evenement(this, { type: 'trame', photo: v.photo, de: j.id, q, note: Number.isFinite(v.s) ? Math.max(0, Math.min(100, Math.round(v.s))) : 0, tete: v.f === 1 }, true);
  }
  // Trinquer pour de vrai : deux téléphones qui se cognent au même instant.
  toc(j) {
    if (this.phase !== 'fin') return; const t = Date.now(), v = this.dernierToc; if (j.toc && t - j.toc < 350) return; j.toc = t;
    if (v && v.id !== j.id && t - v.t < 260) { this.dernierToc = null; this.toasts = (this.toasts || 0) + 1; this.pf.evenement(this, { type: 'trame', toast: [v.id, j.id], n: this.toasts }); } else this.dernierToc = { id: j.id, t };
  }

  // ---------- résultats ----------
  compter() {
    const m = this.monde, L = {}, ici = this.joueurs.filter((j) => m.de(j.id)), notes = Object.fromEntries(ici.map((j) => [j.id, note(m.de(j.id))])), places = classer(notes), n = ici.length, V = Object.values(notes), egaux = Math.min(...V) === Math.max(...V), gs = ici.map((j) => m.de(j.id));
    this.verres = []; this.evenements = []; this.offre = null; const T = gs.map((g) => g.temps).filter((x) => x !== null).sort((a, b) => a - b), tete = T[0] ?? 0, details = distinguer(gs.map((g) => g.st), TICKETS);
    for (const j of this.joueurs) {
      const g = m.de(j.id); if (!g) { L[j.id] = { texte: 'prend un chariot à la prochaine course', points: 0, place: 99, neutre: true }; continue; }
      const p = places[j.id], ex = ici.filter((x) => places[x.id] === p).length, pts = egaux ? 0 : Math.round(partage(p, ex, n) * 10) / 10 * this.coef; j.pos = Math.round((j.pos + pts) * 10) / 10;
      const b = (j.bilan ||= { note: 0, gagnees: 0, st: {} }); b.note += g.temps === null ? 200 : g.temps; b.gagnees += +(p === 1 && !egaux); for (const k in g.st) b.st[k] = k === 'force' ? Math.max(b.st[k] || 0, g.st[k]) : (b.st[k] || 0) + g.st[k];
      const temps = g.temps === null ? 'n’a pas atteint la caisse' : p === 1 ? chrono(g.temps) : `à ${(g.temps - tete).toFixed(2).replace('.', ',')} s`; L[j.id] = { ok: p === 1 && !egaux, place: p, dernier: p > 1 && p + ex - 1 === n, points: pts, score: g.temps === null ? '—' : chrono(g.temps), temps, detail: details[gs.indexOf(g)], record: !j.bot && g.temps !== null && Math.round(g.temps * 10) / 10 < this.dossier(j).record, texte: `${temps}, ${details[gs.indexOf(g)]}` };
      if (!j.bot) { const d = this.dossier(j); d.courses++; d.gagnees += +(p === 1 && !egaux); if (g.temps !== null) d.record = Math.min(d.record || 1e9, Math.round(g.temps * 10) / 10); apprendre(j.profil, 'adresse', 1 - (p - 1) / Math.max(1, n - 1)); apprendre(j.profil, 'audace', Math.min(1, g.st.cris / 10)); if (p === 1 && !egaux) j.serie = 0; }
    }
    // Une seule pénalité par course : le dernier du classement, s'il est seul à cette place.
    const der = ici.filter((j) => places[j.id] === n); if (der.length === 1 && !der[0].bot && der[0].connecte) this.penaliser(der[0], 'en dernier à la caisse, ça se paie');
    const rois = ici.filter((j) => places[j.id] === 1), r = !egaux && rois.length === 1 ? rois[0] : null;
    if (r && !r.bot && r.connecte && this.humains().filter((j) => j.connecte).length >= 3 && (this.options.corse || Math.random() < 0.5)) this.offre = { id: r.id };
    const ma = [...ici].sort((a, b) => m.de(b.id).st.mamies - m.de(a.id).st.mamies)[0], nm = m.de(ma.id).st.mamies, dep = m.depassements || 0;
    this.resultat = { lieu: this.lieu, fois: this.coef, dep, epreuves: this.course.epreuves, titre: egaux ? 'Tout le monde en même temps' : r ? `${r.nom} passe en caisse` : `${rois.map((j) => j.nom).join(' et ')} à égalité`,
      sousTitre: rois.length > 1 && !egaux ? 'À égalité, au centième près.' : T.length > 1 && T[1] - T[0] < 0.4 ? `Gagné de ${mots(Math.max(1, Math.round((T[1] - T[0]) * 100)), 'centième')}.` : nm >= 3 ? `${ma.nom} a bousculé ${nm} mamies. Elles ont noté son nom.` : '', lignes: L };
    this.parole = this.resultat.titre + '.'; this.sauver(); this.allerA('bilan', 22, this.prochaine);
  }
  offrir(id, cibleId) {
    const o = this.offre, c = this.joueur(cibleId), j = this.joueur(id); if (!o || o.id !== id || o.cible || this.phase !== 'bilan' || !c || c === j || c.bot) return;
    deciderQui(this, j, 'offrir', this.joueurs.filter((x) => x !== j && !x.bot), c);
    o.cible = c.id; this.penaliser(c, `offerte par ${j.nom}`); this.change();
  }
  finir() {
    if (['attente', 'fin'].includes(this.phase)) return; clearTimeout(this.minuteur); clearInterval(this.boucle); clearInterval(this.veille); this.monde = null; this.pause = null; this.oublierReprise(); this.offre = null; this.verres = []; this.photos = {}; this.toasts = 0;
    // À égalité de points, le temps cumulé de toutes les courses départage, au centième près.
    const places = classer(Object.fromEntries(this.joueurs.map((j) => [j.id, Math.round(j.pos * 10) * 1e6 - Math.round((j.bilan ? j.bilan.note : 9e2) * 100)]))), seul = Object.values(places).filter((p) => p === 1).length === 1;
    const lecons = distinguer(this.joueurs.map((j) => (j.bilan || { st: {} }).st), LECONS);
    this.classement = [...this.joueurs].sort((a, b) => places[a.id] - places[b.id]).map((j) => {
      const place = places[j.id], g = j.bilan ? j.bilan.gagnees : 0, l = place === 1 && seul && g ? `a gagné ${mots(g, 'course')}` : lecons[this.joueurs.indexOf(j)]; if (!j.bot) { j.profil.parties++; if (place === 1) j.profil.victoires++; j.profil.journal.unshift({ quand: Date.now(), texte: l, jeu: this.jeu }); j.profil.journal.length = Math.min(20, j.profil.journal.length); }
      return { id: j.id, nom: j.nom, emoji: j.emoji, couleur: this.teinte(j), bot: j.bot, pos: j.pos, place, lecon: l };
    });
    this.pf.bete.parties++; this.sauver(); this.partieId = this.pf.db.enregistrerPartie({ jeu: this.jeu, debut: this.debut, manches: this.manche, regles: [], classement: this.classement });
    const v = this.classement.filter((c) => c.place === 1); this.resultat = null; this.parole = `${v.map((c) => c.nom).join(' et ')} ${v.length > 1 ? 'arrivent' : 'arrive'} à la fête avant minuit`; this.allerA('fin', 900, this.fermer);
  }
  fermer() { clearInterval(this.boucle); clearInterval(this.veille); this.photos = {}; super.fermer(); }
  rejouer() { if (this.phase === 'fin') { this.monde = null; this.resultat = null; } super.rejouer(); }

  // ---------- ce que voient les écrans ----------
  vue(id) {
    const an = P.reveillon(this.heure()), moi = this.joueur(id), m = this.monde, r = this.reglages, scene = m && ['annonce', 'decompte', 'jeu', 'arret', 'bilan'].includes(this.phase), l = P.LIEUX[this.lieu ?? 0];
    return {
      id: this.id, jeu: this.jeu, nomJeu: JEUX.baston.nom, min: 2, phase: this.phase, cle: this.cle || 0, hote: this.hote, options: this.options, baston: r, reste: this.pause ? this.pause.reste : this.finA && this.phase !== 'arret' ? Math.max(0, this.finA - Date.now()) : null, pause: !!this.pause, minuit: Math.abs(an[0]) < 432e5 ? an : null,
      manche: this.manche, total: this.programme && this.phase !== 'attente' ? this.programme.length : r.tours, parole: this.parole, humeur: this.phase === 'annonce' ? 'plateau' : ['decompte', 'jeu', 'arret'].includes(this.phase) ? 'defi' : null, lecture: this.lecture(), verres: this.verres, offre: this.offre, plafond: this.plafond(), regles: [], evenements: this.evenements.map((e) => ({ ...e, nom: this.nom(e.id) })),
      joueurs: this.joueurs.map((j) => ({ id: j.id, nom: j.nom, emoji: j.emoji, couleur: this.teinte(j), bot: j.bot, pos: j.pos, connecte: j.connecte, portrait: portrait(j.profil).titre, gorgees: j.gorgees, trinque: this.trinque(j), fois: this.options.corse ? Math.min(3, 1 + j.serie) : 1, pret: !!(this.prets && this.prets.has(j.id)) })),
      micro: !!scene, camera: !!scene, // pendant toute la course, le téléphone garde son micro et sa caméra ouverts (Essai.suivre)
      moi: moi ? { id } : null, resultat: this.phase === 'bilan' ? this.resultat : null, classement: this.phase === 'fin' ? this.classement : null,
      monde: scene ? { lieu: this.lieu, cle: l.cle, nom: l.nom, regle: l.regle, fois: this.coef, graine: m.graine, epreuves: m.epreuves, chariots: m.g.map((g) => g.id), O: m.O, caisse: m.caisse, record: moi ? ((moi.profil.baston || {}).record || null) : null, trame: this.trame() } : null, dernier: this.lieu ?? 0,
    };
  }
  lecture() {
    const l = P.LIEUX[this.lieu ?? 0], liste = this.course ? this.course.epreuves.map((q) => P.EPREUVES[q].article) : [];
    if (this.phase === 'annonce') return this.manche === 1 ? `Ding dong. Votre magasin ferme dans quelques minutes. Il vous manque ${liste[0]}, ${liste[1]} et ${liste[2]}. Secouez pour pousser, penchez pour tourner, et criez pardon tout près du téléphone pour passer.` : `${l.nom}. ${l.regle}${this.coef > 1 ? ' Cette course compte double.' : ''}`;
    if (this.phase === 'bilan') { const b = this.verres.filter((v) => v.boit).map((v) => `${this.nom(v.id)} boit ${v.texte}`); return `${this.resultat.titre}. ${b.length ? b.join(', ') + '. ' : ''}${this.resultat.sousTitre || `${mots(this.resultat.dep, 'dépassement')}.`}`; }
    if (this.phase === 'fin') return this.parole + '. Trinquez avec vos téléphones.'; return this.phase === 'attente' ? null : '';
  }
}

JEUX.baston = { section: 'action',
  nom: 'Rayon Baston', icone: '🛒', accroche: 'Le 31 décembre, 23 h 45. Le magasin ferme et il te manque trois choses pour la fête. On pousse, on se bouscule, on crie PARDON, on se double sans arrêt. Douze gestes différents, et le premier à la caisse gagne.', duree: 'De 2 à 10, 3 à 10 min', min: 2, max: 10, musique: 'hyper', familles: [], epreuve: { tours: 1 }, classe: Baston.prototype,
  regle: 'Secoue ton téléphone pour pousser ton chariot, penche-le pour tourner. Crie PARDON tout près du téléphone : ceux qui sont devant toi volent sur le côté. Trois rayons arrêtent la course, chacun avec son geste, annoncé juste avant : tourner, sauter, souffler, scanner, cacher ton téléphone. Le premier à la caisse gagne. Attention, toutes les caisses ne sont pas ouvertes.',
};
