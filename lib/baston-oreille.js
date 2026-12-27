// Qui a crié ? Dans un salon, le cri d'un joueur arrive à tous les téléphones, à peine moins fort qu'au sien : les murs le renvoient partout. Avec un simple seuil, plus de la moitié des cris partaient du mauvais chariot.
// Chaque téléphone dit donc chaque bruit fort qui commence, que son chariot soit prêt ou non, et le PC compare ceux du même instant : celui qui crie entend sa voix plus fort que les autres ne l'entendent.
// Deux choses faussent la comparaison, et s'apprennent d'un cri à l'autre : le micro, plus ou moins sensible, et la bouche, plus ou moins près du téléphone. Tout est en décibels et en secondes.
const ATTENTE = 0.06, ENSEMBLE = 0.1, AVANT = 0.3, MARGE = 2, BOUCHE = 7, PRES = 5, FAIBLE = 8;
const borne = (x, a, b) => Math.max(a, Math.min(b, x)), vers = (x, ecart) => x + borne(ecart * 0.4, -2, 2);

export class Oreille {
  constructor() { this.bruits = []; this.micros = new Map(); this.bouches = new Map(); this.voix = new Map(); }
  micro(id) { return this.micros.get(id) ?? 0; } // de combien ce micro entend plus fort que les autres
  bouche(id) { return this.bouches.get(id) ?? BOUCHE; } // de combien un joueur s'entend plus fort que la pièce ne l'entend
  // Ce qu'un téléphone vient d'entendre. force : de 0 à 1, l'échelle de Micro (40 décibels d'un bout à l'autre). t : l'heure d'arrivée.
  entendre(id, force, t) { this.bruits = this.bruits.filter((b) => t - b.t < 1); this.bruits.push({ id, force, dB: force * 40, t, juge: false, appris: false }); }
  // Ceux qui ont vraiment crié, parmi les bruits arrivés depuis assez longtemps pour que les autres téléphones aient parlé aussi.
  juger(t, attente = ATTENTE) {
    const oui = [];
    for (const b of this.bruits) {
      if (b.juge || t - b.t < attente) continue; b.juge = true; let sien = true; const avec = new Map([[b.id, b]]);
      for (const o of this.bruits) {
        const d = b.t - o.t, ensemble = Math.abs(d) <= ENSEMBLE; if (o.id === b.id || d > AVANT || d < -ENSEMBLE) continue; if (ensemble) avec.set(o.id, o);
        if (b.dB - this.micro(b.id) < o.dB - this.micro(o.id) - this.bouche(o.id) + (ensemble ? MARGE : 0)) sien = false; // le cri de l'autre suffit à expliquer ce que ce téléphone entend
      }
      if (sien && this.reconnu(b, t)) oui.push(b); if (avec.size > 1 && !b.appris) this.apprendre([...avec.values()]);
    }
    return oui;
  }
  // On connaît vite la voix de chacun. Un bruit bien plus faible que ses cris habituels vient de la tablée ou de la musique, et il lui volerait sa voix juste avant un vrai cri.
  // Mais un téléphone qui s'éloigne de la bouche entend moins fort aussi : chaque refus baisse la barre de 1 dB, et dix secondes de silence autant. Au bout de quelques essais, il passe.
  reconnu(b, t) {
    const v = this.voix.get(b.id); if (!v) { this.voix.set(b.id, { dB: b.dB, t }); return true; } v.dB -= (t - v.t) * 0.1; v.t = t; if (b.dB < v.dB - FAIBLE) { v.dB -= 1; return false; }
    v.dB += (b.dB - v.dB) * (b.dB > v.dB ? 0.5 : 0.2); return true;
  }
  // Plusieurs téléphones au même instant : le plus fort, micros corrigés, est celui qui crie. Les autres entendent la même pièce, donc leurs différences viennent des micros, et son avance vient de sa bouche.
  // Une bouche a toujours au moins 5 dB d'avance : ce qui manque vient du micro. Dans le doute (deux téléphones), les deux crient : mieux vaut un cri de trop qu'un cri volé.
  apprendre(l) {
    for (const b of l) b.appris = true; const net = (b) => b.dB - this.micro(b.id), [a, ...r] = l.sort((x, y) => net(y) - net(x)), piece = r.reduce((s, b) => s + net(b), 0) / r.length, avance = net(a) - piece;
    this.bouches.set(a.id, borne(vers(this.bouche(a.id), avance - this.bouche(a.id)), PRES, 20)); if (r.length < 2) return;
    for (const b of r) this.micros.set(b.id, borne(vers(this.micro(b.id), net(b) - piece), -15, 15)); if (avance < PRES) this.micros.set(a.id, borne(vers(this.micro(a.id), avance - PRES), -15, 15));
  }
}
