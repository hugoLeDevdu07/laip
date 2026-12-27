// Fausse Note : un bal, sans écran ni réseau. Qui sonne faux à quel moment, qui vise qui, les ressorts, les joueurs IA et les points.
// La partie (faussenote.js) et les mesures (outils/faussenote-mesures.js) font tourner exactement ce code. Tout se compte en secondes depuis le premier clic du chef.
import '../public/faussenote-airs.js';

const F = globalThis.FausseNote, borne = (x, a, b) => Math.max(a, Math.min(b, x));
export const REGLES = {
  // Combien de secondes la fausse note reste chez sa victime, selon le nombre de joueurs. Peu de suspects : elle part longtemps. Beaucoup de téléphones à écouter : elle rentre vite.
  // Réglé pour que la moitié de la table trouve, à toutes les tailles (outils/faussenote-mesures.js).
  saut: { 3: 9, 4: 8, 5: 7, 6: 6, 7: 6, 8: 5, 9: 4.8, 10: 4.2, 11: 3.7 }, sautGrand: 3.5, duo: 1.5,
  verrou: 12,      // après un choix, le téléphone se remonte : douze secondes sans pouvoir toucher
  ressort: 20,     // sans nouveau choix au bout de vingt secondes, la musique s'arrête, et ça se voit
  retard: 0.6,     // un choix s'entend 0,6 s plus tard : le temps que tous les téléphones l'apprennent
  flairDes: 12,    // les douze premières secondes ne comptent pas : viser au hasard dès le départ ne rapporte rien
};
export const MIN_DUO = 7; // deux fausses notes à la fois, à partir de sept joueurs
export const dureeSaut = (n, sp) => (REGLES.saut[n] || REGLES.sautGrand) + (sp === 'duo' ? REGLES.duo : 0);

// Les points. Innocent : 3 si son accusation finale est juste, et jusqu'à 2 de flair selon la part du bal passée à viser juste.
// Fausse note : jusqu'à 5, selon la part de la table qui s'est trompée. À deux fausses notes, trouver l'une des deux suffit : c'est plus facile, donc chacune est payée jusqu'à 6.
// Les espérances (voir faussenote-mesures.js) : autour de 2,4 points par manche dans les deux rôles, à toutes les tailles de table.
export const POINTS = { juste: 3, flair: [1 / 3, 2 / 3], trompe: 5, duo: 6 };
export const pointsFlair = (part) => POINTS.flair.filter((x) => part >= x).length;
export const pointsTrompe = (trompes, total, sp) => (total ? Math.round((sp === 'duo' ? POINTS.duo : POINTS.trompe) * trompes / total) : 0);
// La difficulté suit la table : si plus de la moitié trouve, les fausses notes se font plus rares à la manche suivante, et l'inverse.
export const CIBLE = 0.5;
export const regler = (force, justes, total) => (total ? borne(force + 0.35 * (CIBLE - justes / total), 0, 1) : force);

// Ce qu'entend un joueur IA collé à un téléphone : la chance de remarquer chaque fausse note, à plusieurs ou pendant un solo, et celle de se tromper. finesse : 0 à 1.
export const oreille = (finesse) => ({ tous: 0.25 + 0.5 * finesse, seul: 0.45 + 0.5 * finesse, erreur: 0.09 - 0.06 * finesse });

export class Bal {
  // joueurs : [{ id, ia: vrai si l'ordinateur joue à sa place, finesse, ruse }]. coupables : les identifiants de ceux qui ont la fausse note.
  constructor({ joueurs, coupables, air, force = 0.5, sp = null, graine = 1, hasard = Math.random }) {
    const n = joueurs.length; Object.assign(this, { air, force, sp, graine, hasard, coupables, t: 0, sauts: [], fini: false, partis: new Set() });
    this.p = F.programme(air, n, { sp }); this.faux = F.fausses(air, force, graine); this.saut = dureeSaut(n, sp);
    this.ordre = this.melanger(joueurs.map((j) => j.id));
    // Dans un canon, une moitié de l'orchestre part deux mesures plus tard.
    this.canon = Object.fromEntries(this.ordre.map((id, i) => [id, sp === 'canon' && i % 2 ? 1 : 0]));
    this.notes = [0, 1].map((c) => F.partition(this.p, this.faux, sp === 'canon' && c));
    this.g = joueurs.map((j) => ({ id: j.id, ia: !!j.ia, finesse: j.finesse ?? 0.5, ruse: j.ruse ?? 0.5, choix: [], libre: this.p.t.ref, fin: this.p.t.ref + REGLES.verrou, arrets: [], avis: {}, ecoute: null, prochain: 0, humain: null }));
    if (this.dormeur) this.reve = this.p.t.ref + 5 + 3 * hasard();
  }
  // Le somnambule : personne ne sait qui a la fausse note, pas même lui, et elle se promène toute seule.
  get dormeur() { return this.sp === 'somnambule'; }
  melanger(l) { const t = [...l]; for (let i = t.length - 1; i > 0; i--) { const j = Math.floor(this.hasard() * (i + 1)); [t[i], t[j]] = [t[j], t[i]]; } return t; }
  un(l) { return l[Math.floor(this.hasard() * l.length)]; }
  de(id) { return this.g.find((x) => x.id === id); }
  autres(id) { return this.g.filter((x) => x.id !== id && !this.partis.has(x.id)).map((x) => x.id); }
  coupable(id) { return this.coupables.includes(id); }
  menteur(id) { return !this.dormeur && this.coupable(id); }
  solo(id) { return this.p.t.solos[this.ordre.indexOf(id)]; }

  // Les moments où ce téléphone joue faux. La fausse note vit chez son propriétaire, part quelques secondes chez quelqu'un, et revient toujours.
  intervalles(id) {
    const { ref, fin } = this.p.t, l = this.sauts.filter((s) => s.vers === id).map((s) => [s.de, s.a]);
    if (this.coupable(id)) { let t = ref; for (const s of this.sauts.filter((x) => x.par === id)) { if (s.de > t) l.push([t, s.de]); t = s.a; } if (t < fin) l.push([t, fin + 9]); }
    return l.sort((a, b) => a[0] - b[0]).reduce((r, x) => { const d = r[r.length - 1]; if (d && x[0] <= d[1]) d[1] = Math.max(d[1], x[1]); else r.push([...x]); return r; }, []);
  }
  faussea(id, t) { return t >= this.p.t.ref && F.dedans(this.intervalles(id), t); }
  // La musique d'un téléphone s'arrête quand son ressort est à plat. Pendant son solo, il joue toujours.
  arrete(id, t) { const g = this.de(id), s = this.solo(id); return !!g && !(s && t >= s[0] && t < s[1]) && t >= g.fin && t >= this.p.t.ref; }

  // Le seul geste du bal, le même pour tous : toucher un portrait. Un innocent vise son suspect. Celui qui a la fausse note la refile.
  toucher(id, vers) {
    const g = this.de(id), t = this.t; if (!g || !this.de(vers) || this.partis.has(vers) || (id === vers && !this.dormeur) || t < g.libre || t < this.p.t.ref || t >= this.p.t.fin) return false;
    if (t > g.fin) g.arrets.push([g.fin, t]);
    g.choix.push({ t, vers }); g.libre = t + REGLES.verrou; g.fin = t + REGLES.ressort;
    if (this.menteur(id)) this.sauts.push({ de: t + REGLES.retard, a: t + REGLES.retard + this.saut, par: id, vers });
    return true;
  }
  pas(t) {
    this.t = t; const T = this.p.t; if (t < T.ref) return; if (t >= T.fin) { this.fini = true; return; }
    if (this.dormeur && t >= this.reve) { const c = this.coupables[0], v = this.un(this.autres(c)); this.sauts.push({ de: t + REGLES.retard, a: t + REGLES.retard + this.saut, par: c, vers: v }); this.reve = t + this.saut + 4 + 4 * this.hasard(); }
    for (const g of this.g) if (g.ia && !this.partis.has(g.id)) this.jouer(g);
  }

  // ---------- joueurs IA ----------
  // Un joueur IA ne triche pas : il écoute un téléphone à la fois, comme les autres, et peut se tromper.
  jouer(g) {
    const t = this.t, T = this.p.t, tous = t < T.tour - 3 || (t >= T.deux && t < T.fin - 3); if (!g.prochain) g.prochain = T.ref + 0.5 + 2.5 * this.hasard();
    if (g.ecoute && t >= g.ecoute.a) { this.noter(g, g.ecoute.id, this.entend(g, g.ecoute), 1); g.ecoute = null; g.prochain = t + 1.5 + 1.5 * this.hasard(); }
    if (!g.ecoute && tous && t >= g.prochain) { const l = this.autres(g.id), id = this.hasard() < 0.4 ? this.pire(g, l) : this.un(l); g.ecoute = { id, de: t, a: t + 4, seul: false }; }
    // Pendant le tour de chant, toute la table entend chaque soliste.
    this.ordre.forEach((id, i) => { const [de, a] = T.solos[i], cle = 'solo' + i; if (t >= a && !g[cle]) { g[cle] = true; if (id !== g.id) this.noter(g, id, this.entend(g, { id, de, a, seul: true }), 1.1); } });
    if (t < g.libre) { g.pret = null; return; }
    if (this.menteur(g.id)) return this.ruser(g);
    if (g.pret === null || g.pret === undefined) g.pret = t + 0.4 + 4 * this.hasard();
    if (t >= g.pret) this.toucher(g.id, this.pire(g, this.dormeur ? this.g.map((x) => x.id) : this.autres(g.id)));
  }
  entend(g, { id, de, a, seul }) {
    const o = oreille(g.finesse), q = seul ? o.seul : o.tous, l = this.intervalles(id); let vu = this.hasard() < o.erreur;
    for (const n of this.notes[this.canon[id]]) { if (n.t < de || n.t >= a || !n.f || !F.dedans(l, n.t) || (!seul && this.arrete(id, n.t))) continue; if (this.hasard() < q) vu = true; }
    return vu;
  }
  // Entendre faux ne prouve rien : la note a pu être refilée. Mais elle est plus souvent chez son propriétaire que chez n'importe qui d'autre.
  noter(g, id, faux, poids) { const n = this.g.length, chez = 0.55, ailleurs = (1 - chez) / Math.max(1, n - 1); g.avis[id] = (g.avis[id] || 0) + poids * (faux ? Math.log((chez + 0.05) / (ailleurs + 0.05)) : Math.log((1 - chez * 0.8) / (1 - ailleurs * 0.8))); }
  pire(g, l) { return l.map((id) => [id, (g.avis[id] || 0) + 0.7 * this.hasard()]).sort((a, b) => b[1] - a[1])[0][0]; }
  // Celui qui a la fausse note vise l'heure de son solo : il la refile juste avant, de préférence à celui qui chante après lui.
  ruser(g) {
    const t = this.t, S = this.solo(g.id), ideal = S[0] - REGLES.retard - 0.4, malin = this.hasard() < 0.5 + 0.5 * g.ruse; g.malin ??= malin;
    if (g.pret === null || g.pret === undefined) {
      g.pret = t + this.hasard() * (g.malin ? 2.5 : 6);
      if (g.malin && g.pret > ideal - REGLES.verrou && t < ideal + 1.2) { g.pret = Math.max(t, Math.min(ideal, g.fin - 0.5)); const suivant = this.ordre[this.ordre.indexOf(g.id) + 1]; g.vers = suivant && this.hasard() < 0.6 ? suivant : null; }
      g.pret = Math.min(g.pret, Math.max(t, g.fin - 0.5));
    }
    if (t >= g.pret) { this.toucher(g.id, g.vers || this.un(this.autres(g.id))); g.vers = null; }
  }
  // L'accusation finale d'un joueur IA. Une fausse note accuse n'importe qui, avec aplomb.
  accuser(id) {
    const g = this.de(id); if (this.menteur(id)) return this.un(this.autres(id));
    if (this.dormeur && this.partFausse(id) > 0.4) return id;
    return this.pire(g, this.autres(id));
  }
  // La part du bal où ce téléphone a joué faux.
  partFausse(id) { const { ref } = this.p.t, a = Math.min(this.t, this.p.t.fin); return a <= ref ? 0 : this.intervalles(id).reduce((s, x) => s + Math.max(0, Math.min(a, x[1]) - Math.max(ref, x[0])), 0) / (a - ref); }

  // ---------- à la fin ----------
  // Combien de secondes chacun a visé qui, ressort remonté seulement. compte : le temps qui rapporte.
  visees(id) {
    const g = this.de(id), debut = this.p.t.ref + REGLES.flairDes, fin = this.p.t.fin, r = {};
    g.choix.forEach((c, i) => { const a = Math.min(fin, c.t + REGLES.ressort, i + 1 < g.choix.length ? g.choix[i + 1].t : fin), s = a - Math.max(debut, c.t); if (s > 0) r[c.vers] = (r[c.vers] || 0) + s; }); return r;
  }
  get compte() { return this.p.t.fin - this.p.t.ref - REGLES.flairDes; }
  flair(id) { const v = this.visees(id); return borne(this.coupables.reduce((s, c) => s + (v[c] || 0), 0) / this.compte, 0, 1); }
  // Les points de tout le monde, d'après les accusations finales { id: accusé }.
  points(accuse) {
    const L = {}, la = this.g.filter((g) => !this.partis.has(g.id)), chasseurs = la.filter((g) => !this.menteur(g.id)), justes = chasseurs.filter((g) => this.coupable(accuse[g.id]));
    for (const g of chasseurs) { const juste = this.coupable(accuse[g.id]), part = this.flair(g.id), f = pointsFlair(part); L[g.id] = { role: this.coupable(g.id) ? 'dormeur' : 'juste', ok: juste, part, flair: f, points: (juste ? POINTS.juste : 0) + f }; }
    // À deux, chacune est payée sur ceux qui n'ont trouvé ni l'une ni l'autre.
    for (const g of la) if (this.menteur(g.id)) { const trompes = chasseurs.length - justes.length; L[g.id] = { role: 'faux', ok: trompes * 2 >= chasseurs.length, trompes, points: pointsTrompe(trompes, chasseurs.length, this.sp) }; }
    return { lignes: L, justes: justes.length, chasseurs: chasseurs.length };
  }
  // La vie de la fausse note, pour la montrer après coup : [{ id, de, a }] dans l'ordre.
  trajet() { return this.g.flatMap((g) => this.intervalles(g.id).map(([de, a]) => ({ id: g.id, de: Math.round(de * 10) / 10, a: Math.round(Math.min(a, this.p.t.fin) * 10) / 10 }))).filter((x) => x.a > x.de).sort((a, b) => a.de - b.de); }
}
