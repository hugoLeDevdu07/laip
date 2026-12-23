// Spiritueux : une séance, sans réseau. Un verre retourné glisse sur une table ronde, poussé par tous les joueurs à la fois.
// On ne voit que la somme des poussées. Chacun a une proie secrète, et chacun est la proie d'exactement une personne.
// La table est un disque de rayon 1 ; les joueurs sont assis au bord, à intervalles réguliers, le premier en haut.
export const jaugeDe = (n) => (n <= 4 ? 3.5 : n <= 7 ? 3 : 2.5); // secondes passées devant quelqu'un, en tout, pour le désigner
export const DUREE = 50;         // au-delà, la bougie s'éteint : la jauge la plus pleine l'emporte
export const COMPTE = 3.6;       // « trois, deux, un » avant que le verre ne bouge
export const GEL = { debut: 5, duree: 3.2, trou: 1.6 }; // la main froide : quelqu'un ne peut plus pousser, et tout le monde regarde ce qui change
export const SUSPECTS = 4;
export const EFFORT = 4;         // il faut avoir poussé au moins l'équivalent de quatre secondes à fond pour avoir le droit d'accuser : sans ça, ne rien faire serait le meilleur plan d'une table d'experts
const BORD = 0.66;               // à partir de quelle distance du centre le verre est « devant » quelqu'un
// Les séances. Elles changent la façon de pousser ou de voir, la même pour tous : aucune n'avantage quelqu'un.
export const SEANCES = {
  simple: { nom: 'Table ouverte', icone: '🕯️', texte: 'Pousse le verre du doigt. Pousser fort t’essouffle vite, et ça se remarque.' },
  nuit: { nom: 'Nuit noire', icone: '🌑', texte: 'On ne voit le verre que par éclairs. Mais ton téléphone rougeoie quand il approche de toi.' },
  transe: { nom: 'Transe', icone: '📳', texte: 'Le souffle ne revient pas tout seul. Secoue ton téléphone, ou tapote le bouton, pour en reprendre.' },
  miroir: { nom: 'Miroir', icone: '🪞', texte: 'L’esprit fait tout à l’envers : le verre part à l’opposé de ta poussée.' },
  dernier: { nom: 'Dernier souffle', icone: '🫁', texte: 'Un seul souffle pour toute la séance. Il ne reviendra pas : choisis ton moment.' },
};
const borne = (v, a, b) => Math.min(b, Math.max(a, v)), dist = Math.hypot;
export const place = (i, n) => { const a = (i / n) * 2 * Math.PI - Math.PI / 2; return [Math.cos(a), Math.sin(a)]; };
export const melanger = (l, alea = Math.random) => { const t = [...l]; for (let i = t.length - 1; i > 0; i--) { const k = Math.floor(alea() * (i + 1)); [t[i], t[k]] = [t[k], t[i]]; } return t; };
// Une seule ronde : chacun vise quelqu'un d'autre et n'est visé que par une personne. On évite de redonner la même proie deux fois de suite,
// sauf à moins de cinq : il y a alors si peu de rondes possibles qu'on pourrait deviner la suivante.
// À partir de quatre joueurs, deux personnes ne se visent jamais l'une l'autre : trouver son chasseur n'apprend rien de sa proie.
export function tirerProies(ids, avant = {}, alea = Math.random) {
  let mieux = null, pire = 99; if (ids.length < 5) avant = {};
  for (let k = 0; k < 60 && pire; k++) { const r = melanger(ids, alea), p = Object.fromEntries(r.map((id, i) => [id, r[(i + 1) % r.length]])), n = ids.filter((id) => avant[id] === p[id]).length; if (n < pire) { pire = n; mieux = p; } }
  return mieux;
}
// L'esprit ne laisse que quatre suspects au plus, dont le bon : à douze comme à cinq, on a une chance sur quatre au pire.
export function suspects(id, ids, proies, max = SUSPECTS, alea = Math.random) {
  const bon = ids.find((x) => proies[x] === id), autres = melanger(ids.filter((x) => x !== id && x !== bon), alea).slice(0, bon ? max - 1 : max), l = bon ? [bon, ...autres] : autres; return ids.filter((x) => l.includes(x));
}

export class Table {
  // pilotes : { id: { force, tot, bluff, flair } }, chacun de 0 à 1, pour les joueurs IA.
  constructor({ ids, proies, type = 'simple', pilotes = {}, alea = Math.random }) {
    Object.assign(this, { ids: melanger(ids, alea), proies, type, alea, t: -COMPTE, x: 0, y: 0, vx: 0, vy: 0, fini: null, gel: null, prochainGel: GEL.debut, file: [], trace: [], net: [0, 0] });
    this.n = ids.length; this.plein = jaugeDe(this.n); this.places = Object.fromEntries(this.ids.map((id, i) => [id, place(i, this.n)]));
    this.j = Object.fromEntries(this.ids.map((id) => [id, { u: [0, 0], souffle: 1, jauge: 0, effort: 0, debut: 0, secousses: 0, pilote: pilotes[id] || null, derive: (alea() - 0.5) * 0.6, pense: alea() * 0.3, actif: true }]));
    // Au départ, l'esprit donne une pichenette : le verre n'est jamais immobile au milieu.
    const a = alea() * 2 * Math.PI; this.vx = Math.cos(a) * 0.12; this.vy = Math.sin(a) * 0.12;
  }
  pousser(id, x, y) { const j = this.j[id]; if (!j || !Number.isFinite(x) || !Number.isFinite(y)) return; const d = Math.max(1, dist(x, y)); j.u = [x / d, y / d]; }
  secouer(id) { const j = this.j[id]; if (!j || this.type !== 'transe' || this.t < 0) return; if (this.t - j.secousses < 0.11) return; j.secousses = this.t; j.souffle = Math.min(1, j.souffle + 0.05); }
  gele(id) { return !!this.gel && this.gel.ids.includes(id); }
  visible() { return this.type !== 'nuit' || this.t < 0 || !!this.fini || this.t % 3 < 0.7; }
  // Ce que chacun sent de la proximité du verre, de 0 à 1.
  chaleur(id) { const p = this.places[id]; return p ? borne(1 - dist(this.x - p[0], this.y - p[1]) / 1.1, 0, 1) : 0; }
  force(j) { return borne(j.souffle / 0.25, 0.22, 1); }

  pas(dt) {
    if (this.fini) return; this.t += dt; if (this.t < 0) return;
    if (this.visible()) { this.vu = [this.x, this.y]; this.vuJauges = this.ids.map((id) => this.j[id].jauge); }
    this.geler(); let fx = 0, fy = 0;
    for (const id of this.ids) {
      const j = this.j[id]; if (!j.actif) continue;
      if (j.pilote && (j.pense -= dt) <= 0) { j.pense = 0.2 + this.alea() * 0.12; this.penser(id, j); }
      const g = this.gele(id), m = dist(j.u[0], j.u[1]);
      if (!g && m > 0.05) { const f = this.force(j) * (this.type === 'miroir' ? -1 : 1); fx += j.u[0] * f; fy += j.u[1] * f; j.effort += m * this.force(j) * dt; if (this.t < 12) j.debut += m * this.force(j) * dt; }
      // Pousser deux fois moins fort essouffle trois fois moins : la douceur dure plus longtemps, l'élan emporte la décision.
      const cout = g ? 0 : m ** 1.6 * (this.type === 'dernier' ? 0.075 : 0.2), retour = this.type === 'dernier' || (this.type === 'transe' && !g) ? 0 : 0.085 * (1 - Math.min(1, m * 1.1));
      j.souffle = borne(j.souffle + (retour - cout) * dt, 0, 1);
    }
    this.net = [fx, fy];
    // À plusieurs, les poussées s'annulent en partie : la vitesse est ramenée au nombre de joueurs pour que la séance garde la même durée.
    const k = 0.95 / this.n ** 0.36, r = dist(this.x, this.y), lisse = 1 - Math.exp(-dt / 0.28);
    // Le centre repousse doucement : l'esprit n'aime pas ne rien dire.
    const ex = r > 0.001 ? (this.x / r) * 0.035 * (1 - r) : 0, ey = r > 0.001 ? (this.y / r) * 0.035 * (1 - r) : 0;
    this.vx += (fx * k + ex - this.vx) * lisse; this.vy += (fy * k + ey - this.vy) * lisse;
    this.x += this.vx * dt; this.y += this.vy * dt;
    const d = dist(this.x, this.y); if (d > 0.86) { this.x *= 0.86 / d; this.y *= 0.86 / d; }
    this.devant = this.voisin(); if (this.devant) { const j = this.j[this.devant]; j.jauge += dt; if (j.jauge >= this.plein) this.finir(this.devant, 'jauge'); }
    this.observer(dt); if (!this.fini && this.t >= DUREE) this.finir(this.plusPlein(), 'bougie');
    if (this.t >= this.trace.length * 0.25) this.trace.push([Math.round(this.x * 100), Math.round(this.y * 100), this.ids.map((id) => { const j = this.j[id], g = this.gele(id) || !j.actif ? 0 : this.force(j) * (this.type === 'miroir' ? -1 : 1); return [Math.round(j.u[0] * g * 9), Math.round(j.u[1] * g * 9)]; })]);
  }
  proche() { let b = null, m = 9; for (const id of this.ids) { const p = this.places[id], d = dist(this.x - p[0], this.y - p[1]); if (d < m) { m = d; b = id; } } return b; }
  voisin() {
    if (dist(this.x, this.y) < BORD) return null; const id = this.proche(); if (!id) return null;
    const p = this.places[id], a = Math.acos(borne((this.x * p[0] + this.y * p[1]) / dist(this.x, this.y), -1, 1)); return a < Math.min(Math.PI / this.n, 0.42) ? id : null;
  }
  plusPlein() { const m = Math.max(...this.ids.map((id) => this.j[id].jauge)); return m > 0 ? this.ids.find((id) => this.j[id].jauge === m) : this.proche(); }
  finir(id, raison) { this.fini = id; this.raison = raison; this.gel = null; }

  // La main froide passe d'un joueur à l'autre, dans le désordre, et ne revient à quelqu'un qu'après avoir fait le tour. À plus de sept, deux à la fois.
  geler() {
    if (this.gel && this.t >= this.gel.fin) { this.gel = null; this.prochainGel = this.t + GEL.trou; }
    if (this.gel || this.t < this.prochainGel) return;
    const ids = []; for (let k = 0; k < (this.n > 7 ? 2 : 1); k++) { if (!this.file.length) this.file = melanger(this.ids.filter((x) => this.j[x].actif && !ids.includes(x)), this.alea); if (this.file.length) ids.push(this.file.pop()); }
    this.gel = { ids, debut: this.t, fin: this.t + GEL.duree };
  }
  // Ce qu'un joueur attentif peut relier : la bougie de chacun baisse quand il pousse, et pendant ce temps le verre va quelque part.
  // Pour chaque paire, on accumule de quoi comparer « untel pousse » et « le verre est tiré vers moi ». La main froide compte aussi : bougie figée, poussée absente.
  observer(dt) {
    if ((this.prochainRegard ||= 0) > this.t) return; this.prochainRegard = this.t + 0.2; if (!this.visible()) return;
    const eff = this.ids.map((id) => { const j = this.j[id]; return this.gele(id) || !j.actif ? 0 : dist(j.u[0], j.u[1]) * this.force(j); });
    this.vues ||= this.ids.map(() => this.ids.map(() => [0, 0, 0, 0, 0]));
    this.ids.forEach((id, a) => {
      const p = this.places[id], dx = p[0] - this.x, dy = p[1] - this.y, d = dist(dx, dy) || 1, mien = this.gele(id) ? [0, 0] : this.j[id].u, f = this.force(this.j[id]) * (this.type === 'miroir' ? -1 : 1);
      const c = ((this.net[0] - mien[0] * f) * dx + (this.net[1] - mien[1] * f) * dy) / d; // sa propre poussée, il la connaît
      eff.forEach((e, b) => { const v = this.vues[a][b]; v[0]++; v[1] += e; v[2] += c; v[3] += e * e; v[4] += e * c; });
    });
  }

  // ---------- joueurs IA ----------
  penser(id, j) {
    const P = j.pilote, p = this.places[this.proies[id]], moi = this.places[id], [vx, vy] = this.type === 'nuit' ? this.vu || [0, 0] : [this.x, this.y], a = this.alea;
    j.derive = borne(j.derive + (a() - 0.5) * 0.35, -0.6, 0.6); if (this.type === 'transe' && a() < 0.5) this.secouer(id);
    if (!p || P.force <= 0) { j.u = [0, 0]; return; }
    let dx = p[0] * 0.84 - vx, dy = p[1] * 0.84 - vy, d = dist(dx, dy) || 1, f = P.force, danger = j.jauge / this.plein > 0.45 && dist(vx - moi[0], vy - moi[1]) < 0.6;
    if (danger) { dx = -moi[0]; dy = -moi[1]; d = 1; f = Math.max(f, 0.85); }
    // Le bluff : de temps en temps, pousser un peu ailleurs, ou ne plus pousser du tout.
    else { if (a() < 0.07) j.leurre = a() < P.bluff * 0.7 ? this.t + 1 + a() * 1.5 : 0; if (j.leurre > this.t) f *= 0.15; f *= Math.min(1, d / 0.22); if (P.tot < 0.5 && this.t < 9 * (1 - P.tot)) f *= 0.35; if (P.rafale) { if (j.souffle < 0.28) j.repos = true; if (j.souffle > 0.85) j.repos = false; if (j.repos) f = 0; } }
    if (j.souffle < 0.12) f *= 0.4; const t = Math.atan2(dy, dx) + j.derive * (danger ? 0.3 : 0.8), s = this.type === 'miroir' && a() > 0.06 ? -1 : 1; j.u = [Math.cos(t) * f * s, Math.sin(t) * f * s];
  }
  // Qui me vise ? Celui qui pousse quand le verre vient vers moi. `flair` : 1 voit tout, 0 devine au hasard.
  soupcons(id, flair = 0.5) {
    const a = this.ids.indexOf(id), V = this.vues && this.vues[a];
    return Object.fromEntries(this.ids.map((x, b) => [x, b]).filter(([x]) => x !== id && this.j[x].actif).map(([x, b]) => {
      let s = 0; if (V) { const [n, e, c, ee, ec] = V[b], cov = ec / n - (e / n) * (c / n), va = ee / n - (e / n) ** 2; s = cov / Math.sqrt(va + 0.02) + 0.35 * Math.min(0.5, e / n); }
      return [x, s * (0.3 + flair) + (this.alea() - 0.5) * 0.9 * (1.1 - flair)];
    }));
  }
  peutAccuser(id) { return this.j[id].effort >= EFFORT; }
  accuser(id, flair, parmi) { const s = this.soupcons(id, flair); return Object.keys(s).filter((x) => parmi.includes(x)).sort((a, b) => s[b] - s[a])[0]; }
}
