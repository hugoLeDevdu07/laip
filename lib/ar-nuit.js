// Le salon de La Nuit des Minuscules : deux clans, un ou plusieurs iPhone, et des téléphones qui changent de mains entre deux nuits.
// Les règles d'une nuit sont dans ar-minuscules.js. Ici : qui est dans quel clan, qui tient quel téléphone, les points et ce que voit chaque écran.
// Un joueur et un téléphone sont deux choses : `mains` dit qui tient chaque téléphone. Le jeu ne connaît que des téléphones ; les écrans, les points,
// les pénalités et les profils ne connaissent que des personnes.
import { SalonAR } from './ar.js';
import { Minuscules, NUIT, NUITS } from './ar-minuscules.js';
import { JEUX } from './salon.js';

export const CLANS = ['Les Braises', 'Les Rosées'];
const TEMPO = +process.env.PARTY_TEMPO || 1, c = (x) => Math.round(x * 100), deg = (e) => Math.round(Math.atan2(e.dz, e.dx) * 57.3), s1 = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
// Dans chaque événement, les places qui désignent un joueur : les écrans y lisent une personne.
const QUI = { tombe: [2], tremble: [1], renverse: [1, 2], coussin: [1], dodo: [1], calme: [1], cran: [1], ouverte: [1], appel: [1], prend: [1], livre: [1], chatouille: [1, 2], miaou: [1], patte: [1], attention: [1, 2] };
const DIT = { calme: 'La maison dort. Deux petits peuples sortent de sous les meubles.', lune: 'Cette nuit, la Lune va tomber dans le salon.', averse: 'Il pleut des étoiles, et leur lumière s’éteint vite.', chat: 'Le chat de la maison s’est réveillé.', lunechat: 'La Lune tombe, et le chat rôde.' };

class SalonNuit extends SalonAR {
  // ---------- qui tient quoi ----------
  personne(id) { const m = this.mains; return m && m[id] !== undefined ? m[id] : id; }
  telephoneDe(p) { for (const d in this.mains || {}) if (String(this.mains[d]) === String(p)) return this.joueurs.find((j) => String(j.id) === d) || this.joueur(p); return this.joueur(p); }
  marcheurs() { return this.demo ? [] : this.joueurs.filter((j) => this.enAR(j)); }
  sortir(id) {
    // Le téléphone de quelqu'un s'en va pendant qu'un autre le tient : cet autre reprend celui que le partant avait en main.
    const p = this.personne(id), d = this.telephoneDe(id); if (this.mains && p !== id && d) this.mains[d.id] = p; if (this.mains) delete this.mains[id]; super.sortir(id);
  }
  // Le clan choisi en salle d'attente, sinon le moins rempli. « Ensemble » : tous les humains d'un côté, l'ordinateur de l'autre.
  former() {
    const n = [0, 0], humains = this.humains(), mettre = (j, k) => { j.clan = k; n[k]++; }; for (const j of this.joueurs) if (j.clan !== undefined && this.phase !== 'attente') n[j.clan]++;
    const l = this.joueurs.filter((j) => j.clan === undefined || this.phase === 'attente');
    if (this.options.camp === 'ensemble') { for (const j of l) mettre(j, j.bot ? 1 : 0); return; }
    for (const j of l) if (j.choix === 0 || j.choix === 1) mettre(j, j.choix); for (const q of [humains, this.joueurs]) for (const j of q) if (l.includes(j) && !(j.choix === 0 || j.choix === 1) && (q !== this.joueurs || j.bot)) mettre(j, n[1] < n[0] ? 1 : 0);
  }
  // Entre deux nuits, les iPhone passent à ceux qui ont le moins été géants, dans le clan qui en a le moins profité. Rend les téléphones qui changent de mains.
  passer() {
    const D = this.humains(), iphones = D.filter((j) => this.enAR(j)), avant = {}; for (const j of D) avant[j.id] = this.personne(j.id); this.donne = []; if (this.options.echange === false || !iphones.length || iphones.length === D.length) return false;
    const pris = new Set(), eu = [0, 1].map((k) => this.tenus[k]), gens = D.filter((j) => j.connecte || this.telephoneDe(j.id).connecte), elus = [];
    for (let i = 0; i < iphones.length; i++) {
      const libre = (k) => gens.filter((j) => j.clan === k && !pris.has(j.id)), k = [0, 1].filter((q) => libre(q).length).sort((a, b) => eu[a] - eu[b] || (a === this.dernierClan) - (b === this.dernierClan))[0]; if (k === undefined) break;
      const j = libre(k).sort((a, b) => (a.geant || 0) - (b.geant || 0) || iphones.some((x) => avant[x.id] === b.id) - iphones.some((x) => avant[x.id] === a.id))[0]; pris.add(j.id); eu[k]++; elus.push(j); }
    // Ceux qui gardent le leur ne bougent pas ; les autres échangent deux par deux.
    const reste = elus.filter((j) => !iphones.some((x) => avant[x.id] === j.id)), libres = iphones.filter((x) => !elus.some((j) => j.id === avant[x.id]));
    reste.forEach((j, i) => { const x = libres[i]; if (!x) return; const d = this.telephoneDe(j.id), q = this.personne(x.id); this.mains[x.id] = j.id; this.mains[d.id] = q; this.donne.push([x.id, q, j.id], [d.id, j.id, q]); });
    return this.donne.length > 0;
  }

  // ---------- déroulé : calage → annonce → jeu → bilan → (échange → annonce → jeu → bilan)* → fin ----------
  tours() { return { court: 2, normal: 4, long: 6 }[this.options.duree]; }
  get nuit() { return NUITS[this.total || 4][(this.manche - 1) % (this.total || 4)]; }
  demarrer() {
    if (this.phase !== 'attente') return;
    this.former(); Object.assign(this, { mains: Object.fromEntries(this.humains().map((j) => [j.id, j.id])), tenus: [0, 0], total2: [0, 0], donne: [], echangee: false, niveau: 0.8, dernierClan: null }); for (const j of this.joueurs) j.geant = 0; super.demarrer();
  }
  prochaine() {
    if (this.manche >= this.total || !this.joueurs.length || !this.demo && !this.joueurs.some((j) => this.enAR(j))) return this.finir();
    this.former(); for (const j of this.humains()) if (this.mains[j.id] === undefined) this.mains[j.id] = j.id;
    if (this.manche && !this.echangee && this.passer()) {
      this.echangee = true; this.resultat = null; this.verres = []; this.evenements = []; const x = this.donne.filter(([d]) => this.enAR(this.joueur(d))); this.parole = `On échange ! ${x.map(([, a, b]) => `${this.nom(a)} donne l’iPhone à ${this.nom(b)}`).join(', ')}.`;
      this.allerA('echange', 60, this.prochaine); for (const j of this.humains()) if (!this.donne.some(([d]) => d === j.id)) this.prets.add(j.id); return this.change();
    }
    this.echangee = false; for (const j of this.humains()) if (!this.demo && this.enAR(j)) { const p = this.joueur(this.personne(j.id)); if (p) { p.geant++; this.tenus[p.clan]++; this.dernierClan = p.clan; } } super.prochaine();
  }
  annonce() { return DIT[this.nuit]; }
  creer() {
    const de = (j, p) => ({ id: j.id, ia: j.bot || !j.connecte, clan: (p || j).clan }), tous = this.joueurs.map((j) => ({ ...de(j, this.joueur(this.personne(j.id))), ar: j.ar }));
    const clans = [0, 1].map((k) => ({ geants: tous.filter((j) => j.ar && j.clan === k).map((j) => ({ id: j.id })), petits: tous.filter((j) => !j.ar && j.clan === k) }));
    this.machine = [0, 1].map((k) => !this.humains().some((j) => j.clan === k)); // un camp sans aucun humain suit le niveau de la table
    return new Minuscules({ plan: this.plan, clans, nuit: this.nuit, echange: this.manche % 2 === 0, duree: { court: 65, normal: 80, long: 90 }[this.options.duree], adresse: this.machine.map((m) => (m ? this.niveau : 1)) });
  }
  // Qui perd le Wi-Fi laisse son Minuscule à l'ordinateur, et le reprend en revenant.
  battre(dt) { if (this.monde) for (const p of this.monde.petits) { const j = !p.figurant && this.joueur(p.id); if (j) p.ia = j.bot || !j.connecte; } super.battre(dt); }
  pretAJouer() { return super.pretAJouer() && this.joueurs.every((j) => !this.enAR(j) || j.minuscules); }
  pret(id) {
    if (this.phase === 'calage' && this.joueurs.some((j) => this.enAR(j) && j.cale && !j.minuscules)) throw new Error('Un iPhone a une version de LAIP AR trop ancienne pour ce jeu. Réinstalle-la avec ios/installer.sh.');
    if (this.phase !== 'echange') return super.pret(id); if (this.pause || !this.joueur(id)) return; this.prets.add(id);
    if (this.humains().filter((j) => j.connecte).every((j) => this.prets.has(j.id))) { clearTimeout(this.minuteur); this.proteger(this.suite); } else this.change();
  }
  basculerPause() {
    if (this.phase !== 'echange') return super.basculerPause();
    if (this.pause) { const { reste, suite } = this.pause; this.minuter(reste / 1000 / TEMPO, suite); } else { clearTimeout(this.minuteur); this.pause = { reste: Math.max(1000, this.finA - Date.now()), suite: this.suite }; } this.change();
  }
  demanderPause(id, v) { return super.demanderPause(this.phase === 'attente' ? id : this.personne(id), v); }
  reagir(id, e) { return super.reagir(this.personne(id), e); }
  echanger(id, n) { return super.echanger(this.personne(id), n); }
  regler(o) { if (this.phase === 'attente') { if (['contre', 'ensemble'].includes(o.camp)) this.options.camp = o.camp; if (typeof o.echange === 'boolean') this.options.echange = o.echange; } super.regler(o); }
  action(id, v) {
    const j = this.joueur(id); if (!v || typeof v !== 'object' || !j) return;
    if ('clan' in v) { if (this.phase === 'attente' && (v.clan === 0 || v.clan === 1)) { j.choix = v.clan; this.change(); } return; }
    if ('cale' in v) j.minuscules = v.minuscules === true; super.action(id, v);
  }
  commander(j, v) {
    if (j.ar) return; if (Array.isArray(v.va) && v.va.length === 2 && v.va.every(Number.isFinite)) this.monde.aller(j.id, v.va[0], v.va[1]); if (v.appel) this.monde.appeler(j.id);
  }

  // ---------- résultats ----------
  // On gagne et on perd en clan : 4 points à chacun du clan le plus lumineux, 0 à l'autre, 2 partout à égalité. La dernière nuit vaut 6 : on peut encore tout renverser.
  compter() {
    const m = this.monde, [a, b] = m.lumieres, vainqueur = a === b ? null : a > b ? 0 : 1, derniere = this.manche >= this.total, prix = derniere && this.total > 2 ? 6 : 4, lignes = {}, moyenne = (l, k) => Math.max(1, l.reduce((s, x) => s + x[k], 0) / l.length); this.verres = []; this.evenements = []; this.total2[0] += a; this.total2[1] += b;
    for (const j of this.joueurs) {
      if (j.clan === undefined) { lignes[j.id] = { texte: 'attendait la nuit suivante', points: 0 }; continue; } const d = j.bot ? j : this.telephoneDe(j.id), g = m.geant(d.id), p = m.petit(d.id), gain = vainqueur === null ? prix / 2 : vainqueur === j.clan ? prix : 0; j.pos += gain;
      j.part = g ? g.etoiles / moyenne(m.geants, 'etoiles') : p ? p.livre / moyenne(m.petits, 'livre') : 0; // comparée à la moyenne de son rôle, cette nuit-là
      lignes[j.id] = { camp: j.clan, points: gain, place: vainqueur === null || vainqueur === j.clan ? 1 : 2, ok: vainqueur === j.clan, role: g ? 'geant' : 'petit',
        texte: g ? [`a décroché ${s1(g.etoiles, 'lumière')}`, g.renverses && s1(g.renverses, 'rival renversé').replace('rival renversés', 'rivaux renversés')].filter(Boolean).join(', ') : p ? [`a livré ${s1(p.livre, 'lumière')}`, p.rit && `${s1(p.rit, 'chatouille')}`].filter(Boolean).join(', ') : 'attendait la nuit suivante' }; if (vainqueur === j.clan) j.serie = 0;
    }
    // Une seule pénalité par nuit, pour la personne du clan battu qui a apporté le moins.
    const l = vainqueur === null ? [] : this.humains().filter((j) => j.clan === 1 - vainqueur && this.telephoneDe(j.id).connecte && lignes[j.id].role); if (l.length) { const j = l.sort((x, y) => x.part - y.part)[0]; this.penaliser(j, l.length > 1 ? `la plus petite part de lumière chez ${CLANS[j.clan].replace('Les', 'les')}` : `${CLANS[vainqueur]} brillent plus fort`); }
    if (this.machine.some(Boolean) && vainqueur !== null) this.niveau = Math.max(0.45, Math.min(1.6, this.niveau * (this.machine[vainqueur] ? 0.86 : 1.16)));
    let suite = ''; const P = [0, 1].map((k) => Math.max(0, ...this.joueurs.filter((j) => j.clan === k).map((j) => j.pos)));
    if (derniere && P[0] === P[1] && this.total2[0] !== this.total2[1]) { const k = this.total2[0] > this.total2[1] ? 0 : 1; for (const j of this.joueurs) if (j.clan === k) j.pos++; suite = `Égalité aux nuits. ${CLANS[k]} l’emportent d’un point, avec ${this.total2[k]} lumières contre ${this.total2[1 - k]}.`; }
    this.resultat = { titre: vainqueur === null ? `Égalité, ${a} partout` : `${CLANS[vainqueur]} illuminent le salon`, sousTitre: suite || (!derniere && this.manche === this.total - 1 && this.total > 2 ? 'La prochaine nuit est la dernière. Elle vaut 6 points.' : ''), lignes, lumieres: [a, b], vainqueur }; this.parole = this.resultat.titre + '.'; this.sauver();
    this.allerA('bilan', derniere ? 12 : 16, this.prochaine);
  }
  finir() {
    if (['attente', 'fin'].includes(this.phase)) return; const calage = this.phase === 'calage'; super.finir(); if (calage || !this.classement) return;
    const g = this.classement.filter((x) => x.place === 1), k = new Set(g.map((x) => this.joueur(x.id).clan)); this.parole = k.size === 1 ? `${CLANS[[...k][0]]} gagnent` : 'Égalité parfaite'; for (const x of this.classement) x.lecon = CLANS[this.joueur(x.id).clan] || ''; this.change();
  }
  rejouer() { if (this.phase === 'fin') this.mains = null; super.rejouer(); }

  // ---------- ce que voient les écrans ----------
  vue(id) {
    const v = super.vue(id), jeu = this.mains && this.phase !== 'attente'; v.joueurs = v.joueurs.map((q) => { const j = this.joueur(q.id), d = jeu && !j.bot ? this.telephoneDe(j.id) : j, t = v.joueurs.find((x) => x.id === d.id) || q; return { ...q, clan: this.phase === 'attente' ? (j.choix ?? null) : (j.clan ?? null), appli: t.appli, ar: t.ar, cale: t.cale, lidar: t.lidar, pret: t.pret, connecte: t.connecte }; });
    if (v.moi && jeu) { const p = this.personne(id); v.moi = { ...v.moi, id: p, tenu: p !== id ? this.nom(id) : null }; if (this.phase === 'echange') { const d = this.donne.find(([x]) => x === id); v.moi.donne = d ? { de: d[1], a: d[2] } : null; } v.hote = this.personne(this.hote); }
    return { ...v, clans: CLANS, camp: this.options.camp === 'ensemble' ? 'ensemble' : 'contre', echange: this.options.echange !== false, nuit: this.manche ? this.nuit : null, total2: this.total2 || [0, 0] };
  }
  details() {
    const m = this.monde, l = (q) => q.map((x) => [this.personne(x.id), x.clan, x.figurant ? 1 : 0]);
    return { nids: m.nids.map((n) => [c(n.x), c(n.z)]), geants: l(m.geants), petits: l(m.petits), duree: m.duree, nuit: m.nuit, but: Math.max(12, 9 * m.P * Math.sqrt(m.G)), sac: NUIT.sac, halo: NUIT.halo, crans: NUIT.lune.crans, renverse: NUIT.renverse };
  }
  trame(id, vue, ev) {
    const m = this.monde, qui = (e) => (QUI[e[0]] ? e.map((x, i) => (QUI[e[0]].includes(i) ? this.personne(x) : x)) : e), E = { rode: 0, court: 1, dort: 2 };
    return { type: 'trame', jeu: 'minuscules', m: this.manche, t: Math.round((m.duree - m.t) * 10) / 10, ev: ev.map(qui), s: m.lumieres, a: m.aube ? 1 : 0,
      e: m.etoiles.map((e) => [e.n, c(e.x), c(e.y), c(e.z), e.or ? 1 : 0, Math.round(e.coups / (e.or ? NUIT.doree : NUIT.blanche).coups * 100)]),
      g: m.geants.map((g) => [c(g.x), c(g.y), c(g.z), deg(g), g.pose ? 1 : 0, Math.round(g.rire * 10), Math.round(g.bloque * 10), g.vise, g.etoiles]),
      p: m.petits.map((p) => [c(p.x), c(p.z), m.charge(p), Math.round(p.dos * 10), m.cache(p) ? 1 : 0, p.plume ? 0 : 1, p.livre, Math.ceil(p.appel), Math.round(p.coups / NUIT.renverse * 100)]),
      q: m.gouttes.map((q) => { const [x, y, z] = q.vole ? m.vol(q) : [q.x, 0, q.z]; return [q.n, c(x), c(z), q.vaut, c(y), q.reste < 3 ? 1 : 0]; }),
      l: m.lune ? [c(m.lune.x), c(m.lune.z), ...m.lune.crans, Math.ceil(m.lune.reste), m.tient(0) ? 1 : 0, m.tient(1) ? 1 : 0] : null, c: m.chat ? [c(m.chat.x), c(m.chat.z), E[m.chat.etat], Math.round(m.chat.coups / NUIT.chat.coups * 100)] : null, b: m.balises.map((b) => [c(b.x), c(b.z), b.clan]) };
  }
  lecture() { return this.phase === 'echange' ? this.parole : super.lecture(); }
}

JEUX.minuscules = {
  nom: 'La Nuit des Minuscules', accroche: 'Deux petits peuples se disputent la lumière dans ton vrai salon. Avec l’iPhone, tu es le géant qui décroche les étoiles. Sans, tu es le Minuscule qui les rapporte. Et on échange les téléphones.', duree: 'De 1 à 8, 5 à 12 min. iPhone avec LAIP AR',
  section: 'piece', min: 1, max: 8, musique: 'neon', familles: [], classe: SalonNuit.prototype,
  regle: 'Deux clans. Le géant tape les étoiles pour les faire tomber. Les Minuscules ramassent leur lumière et la portent au village. Le géant peut renverser un rival chargé, un Minuscule peut chatouiller le géant d’en face. Le clan le plus lumineux gagne la nuit, puis on échange les téléphones.',
};
