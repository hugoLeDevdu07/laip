// L'Île qui écoute : qui a fait ce bruit ? Tous les téléphones sont dans le même salon, donc une voix arrive à tous. La bête ne doit courir que vers le bon joueur.
// Chaque téléphone retire ce qu'il joue lui-même, apprend le calme de sa pièce, et envoie de combien de décibels il le dépasse. Ici, on compare les téléphones du même instant :
// la bouche est tout près d'un seul d'entre eux. Un bruit pareil sur plusieurs téléphones vient de la télé, de la rue ou de la musique : il ne compte pour personne.
const FENETRE = 0.22, ECART = 4, BOUCHE = 6, SEUL = 9;
const borne = (x, a, b) => Math.max(a, Math.min(b, x));

export class Oreille {
  constructor() { this.sons = []; this.micros = new Map(); this.vus = new Map(); }
  micro(id) { return this.micros.get(id) ?? 0; } // de combien ce micro entend plus fort que les autres, appris au fil de la partie
  // dB : au-dessus du calme de la pièce. t : l'heure d'arrivée, en secondes. Un téléphone ouvert envoie aussi ses silences (0), de temps en temps : on sait ainsi qu'il écoute.
  entendre(id, dB, t) { this.vus.set(id, t); if (dB > 3) this.sons.push({ id, dB: Math.min(48, dB), t }); }
  // Les voix sûres depuis le dernier appel : [{ id, dB }]. Une fenêtre se juge quand elle est finie, pour laisser à tous les téléphones le temps d'envoyer.
  juger(t) {
    if (!this.sons.length || t - this.sons[0].t < FENETRE) return []; const F = new Map(), fin = this.sons[0].t + FENETRE, reste = [];
    for (const s of this.sons) if (s.t <= fin) { const a = F.get(s.id); if (!a || s.dB > a) F.set(s.id, s.dB); } else reste.push(s); this.sons = reste;
    const l = [...F].map(([id, dB]) => ({ id, dB, net: dB - this.micro(id) })).sort((a, b) => b.net - a.net), ouverts = [...this.vus].filter(([, v]) => t - v < 3).length, un = l[0], oui = [];
    if (ouverts < 2) return un.dB >= SEUL ? [{ id: un.id, dB: un.dB }] : []; // un seul micro ouvert : rien à comparer
    const autres = l.slice(1), second = autres.length ? autres[0].net : 0, moyenne = autres.reduce((s, x) => s + x.net, 0) / Math.max(1, ouverts - 1);
    // Tout le monde l'entend pareil : c'est la pièce. Une voix proche dépasse toujours les autres téléphones.
    if (un.net - second >= ECART && un.net >= SEUL) oui.push({ id: un.id, dB: un.dB });
    else if (un.net >= SEUL && autres.length) { const forts = l.filter((x) => un.net - x.net < ECART); if (forts.length < Math.max(2, ouverts * 0.75) && un.net - moyenne > 10) oui.push(...forts.map((x) => ({ id: x.id, dB: x.dB }))); } // deux joueurs crient en même temps, loin au-dessus des autres
    // Un bruit de pièce arrive pareil partout : ce qui reste d'écart vient du micro.
    if (!oui.length && ouverts >= 3 && l.length === ouverts) { const m = l.reduce((s, x) => s + x.dB, 0) / l.length; for (const x of l) this.micros.set(x.id, borne(this.micro(x.id) + borne((x.dB - m - this.micro(x.id)) * 0.15, -0.6, 0.6), -BOUCHE, BOUCHE)); }
    return oui;
  }
  // Tous ensemble, on crie : là, chacun compte pour lui, il n'y a personne à accuser. La force moyenne de ceux qu'on entend, et combien ils sont.
  choeur(t) { const F = new Map(); for (const s of this.sons) if (t - s.t < 0.5) F.set(s.id, Math.max(F.get(s.id) || 0, s.dB)); return [...F.values()].filter((d) => d >= 14).length; }
}
