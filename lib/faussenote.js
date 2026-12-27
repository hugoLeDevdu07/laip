// Fausse Note : tous les téléphones jouent le même air, sauf un, qui joue faux. On se lève, on colle l'oreille aux autres, et le traître refile sa fausse note.
// Ici : les manches, les rôles, le vote, les points et ce que voient les écrans. Le bal lui-même (qui sonne faux, et quand) est dans faussenote-bal.js, les airs dans public/faussenote-airs.js.
// Secret : le rôle et les moments où l'on joue faux ne partent que vers le téléphone concerné. La télé ne reçoit que ceux des joueurs IA, dont elle joue le son.
import { classer, JEUX, Salon } from './salon.js';
import { melanger } from './defis.js';
import { tirer } from './bete.js';
import { deciderQui } from './paris.js';
import { apprendre, portrait } from './memoire.js';
import { Bal, dureeSaut, MIN_DUO, POINTS, REGLES, regler } from './faussenote-bal.js';

const F = globalThis.FausseNote, TEMPO = +process.env.PARTY_TEMPO || 1, PHASES = ['regles', 'accord', 'role', 'bal', 'mot', 'proces', 'verite', 'bilan'], MUSIQUE = ['accord', 'bal', 'proces', 'verite'];
const MANCHES = { court: 3, normal: 5, long: 8 }, FORCES = { criante: 1, franche: 0.5, discrete: 0 };
// La première manche est toujours simple. Ensuite, chacune a sa petite règle, et aucune ne revient avant que les autres soient passées.
export const SPECIALES = {
  pianissimo: { nom: 'Pianissimo', icone: '🤫', texte: 'Les téléphones chuchotent. Approche-toi vraiment.' },
  emballement: { nom: 'L’emballement', icone: '🎢', texte: 'L’orchestre accélère jusqu’à la fin.' },
  canon: { nom: 'Le canon', icone: '🔁', texte: 'La moitié de l’orchestre part deux mesures après l’autre.' },
  somnambule: { nom: 'Le somnambule', icone: '🌙', texte: 'Personne ne sait qui a la fausse note, pas même lui. Elle se promène toute seule. Écoute-toi aussi !' },
  duo: { nom: 'Le duo', icone: '👯', texte: 'Deux fausses notes, qui ne se connaissent pas. En trouver une suffit.' },
};
const s1 = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`, liste = (l) => l.join(', ').replace(/, ([^,]*)$/, ' et $1'), maintenant = () => performance.now();

export class FausseNote extends Salon {
  get reglages() { return (this.pupitre ||= { faute: 'adapte', speciales: true }); }
  regler(o) {
    const r = this.reglages; if (this.phase === 'attente') { if (o.faute === 'adapte' || o.faute in FORCES) r.faute = o.faute; if (typeof o.speciales === 'boolean') r.speciales = o.speciales; } super.regler(o);
  }
  force() { return this.reglages.faute === 'adapte' ? (this.pf.db.reglage('faussenote') || {}).force ?? 0.65 : FORCES[this.reglages.faute]; }

  // ---------- joueurs ----------
  la(j) { return j.bot || j.connecte; }
  trouver(cle) { return this.joueurs.find((j) => String(j.id) === String(cle)); } // un identifiant devenu clé d'objet est un texte, celui d'un humain est un nombre
  orchestre() { return this.joueurs.filter((j) => j.fn); } // ceux qui jouent cette manche
  bientot(ms, f) { const cle = this.cle; this.plusTard(ms * TEMPO, () => { if (this.cle === cle) this.proteger(f); }); }
  proteger(f) { try { f.call(this); } catch (e) { clearInterval(this.boucle); console.error('Erreur dans la partie :', e); if (!['fin', 'attente'].includes(this.phase)) this.minuter(3, this.prochaine); } }
  sortir(id) {
    const j = this.joueur(id), jouait = j && j.fn && PHASES.includes(this.phase), avant = jouait && !['bilan', 'verite'].includes(this.phase); super.sortir(id);
    if (!jouait || !this.pf.salons.has(this.id) || !PHASES.includes(this.phase)) return;
    if (this.bal) this.bal.partis.add(id); if (this.votes) { delete this.votes[id]; for (const v in this.votes) if (this.votes[v] === id) delete this.votes[v]; }
    if (!avant || ['regles', 'accord'].includes(this.phase)) return;
    // Sans celui qui avait la fausse note, ou à moins de trois, la manche n'a plus de sens : on en commence une autre, à sa place.
    if (this.orchestre().length < 3 || this.bal && this.bal.coupable(id)) { this.manche--; this.pf.evenement(this, { type: 'annonce', texte: `${j.nom} est parti. On recommence la manche.` }); return this.prochaine(); }
    if (this.phase === 'mot') this.motFini(); else this.change();
  }
  // Un téléphone qui perd le Wi-Fi : l'ordinateur tient sa place jusqu'à son retour.
  presence(id, oui) { super.presence(id, oui); const j = this.joueur(id), g = this.bal && this.bal.de(id); if (g && j) g.ia = j.bot || !j.connecte; if (!oui && this.phase === 'mot') this.motFini(); }

  // ---------- déroulé ----------
  demarrer() {
    if (this.phase !== 'attente') return;
    if (this.joueurs.length < 3) throw new Error('Il faut être au moins 3. Ajoute un joueur IA.');
    if (this.options.ambiance === 2 && this.humains().some((j) => !j.majeur)) throw new Error('Un joueur mineur est présent : choisis une autre ambiance.');
    this.debut = Date.now(); this.manche = 0; this.total = MANCHES[this.options.duree]; this.prix = null; this.airs = ['jacques', ...melanger(Object.keys(F.AIRS).filter((a) => a !== 'jacques'))]; this.paquet = []; this.bal = null; this.morceau = null;
    const libres = melanger([...F.INSTRUMENTS.keys()]);
    for (const j of this.joueurs) Object.assign(j, { pos: 0, fn: null, inst: libres.pop(), bilanFn: { flair: 0, justes: 0, chasses: 0, faux: 0, trompes: 0, recues: 0 } });
    for (const j of this.joueurs) j.fn = {}; this.parole = 'Accordez vos téléphones.';
    // Il faut le temps de monter le son et d'entendre une fausse note une première fois.
    this.allerA('regles', this.lire('', 90), this.accorder);
  }
  // L'orchestre se présente : l'air passe d'un téléphone à l'autre. On apprend le timbre de chacun, et l'on voit tout de suite un téléphone muet.
  accorder() { const l = melanger(this.orchestre().map((j) => j.id)); this.jouerAir('accord', { air: 'jacques', ordre: l }, 1.2, this.prochaine); this.parole = 'L’orchestre se présente.'; }
  // Un morceau : tous les écrans calculent la même partition, à partir de la même heure.
  jouerAir(phase, m, avant, suite) {
    const genre = phase === 'bal' ? 'bal' : phase === 'accord' ? 'accord' : 'solo', p = F.programme(m.air, m.ordre.length, { genre, sp: m.sp });
    this.morceau = { genre, sp: null, force: 0, graine: 1, ...m, fin: p.t.fin, t0: maintenant() + avant * 1000 * TEMPO }; this.allerA(phase, avant + p.t.fin + 0.9, suite);
  }
  heure() { return this.pause && this.pause.t !== undefined ? this.pause.t : this.morceau ? (maintenant() - this.morceau.t0) / 1000 / TEMPO : 0; }
  prochaine() {
    clearInterval(this.boucle); const l = this.joueurs.filter((j) => this.la(j)); this.morceau = null;
    if (this.manche >= this.total || l.length < 3) return this.finir();
    this.manche++; this.votes = null; this.surs = null; this.resultat = null; this.verres = []; this.evenements = []; this.accuses = [];
    const pris = this.joueurs.map((j) => j.inst); for (const j of l) { j.inst ??= [...F.INSTRUMENTS.keys()].find((i) => !pris.includes(i)) ?? 0; pris.push(j.inst); j.bilanFn ||= { flair: 0, justes: 0, chasses: 0, faux: 0, trompes: 0, recues: 0 }; }
    for (const j of this.joueurs) j.fn = l.includes(j) ? {} : null;
    this.sp = this.piocherSpeciale(l.length); const air = this.piocherAir();
    // Le rôle est tiré au sort ; l'avoir déjà eu divise par deux la chance de l'avoir encore, sans jamais l'annuler : on ne peut pas s'y fier.
    const coupables = []; for (let k = 0; k < (this.sp === 'duo' ? 2 : 1); k++) coupables.push(l[+tirer(Object.fromEntries(l.map((j, i) => [i, coupables.includes(j.id) ? 0 : 0.5 ** j.bilanFn.faux])))].id);
    if (this.sp !== 'somnambule') for (const id of coupables) this.joueur(id).bilanFn.faux++;
    this.bal = new Bal({ joueurs: l.map((j) => ({ id: j.id, ia: j.bot || !j.connecte, finesse: 0.3 + 0.5 * j.profil.traits.memoire.v, ruse: 1 - j.profil.traits.sincerite.v })), coupables, air, force: this.force(), sp: this.sp, graine: Math.floor(Math.random() * 2e9) });
    this.parole = `${F.AIRS[air].nom}. Regarde ta carte.`;
    this.allerA('role', this.lire('', this.manche === 1 ? 26 : this.sp ? 20 : 15), this.ouvrirBal);
  }
  piocherAir() { return this.airs.pop() || (this.airs = melanger(Object.keys(F.AIRS))).pop(); }
  piocherSpeciale(n) {
    if (!this.reglages.speciales || this.manche === 1) return null; const ok = (k) => k !== 'duo' || n >= MIN_DUO;
    if (!this.paquet.some(ok)) this.paquet = melanger(Object.keys(SPECIALES)); const i = this.paquet.findIndex(ok); return this.paquet.splice(i, 1)[0];
  }
  ouvrirBal() {
    const b = this.bal; this.jouerAir('bal', { air: b.air, ordre: b.ordre, sp: b.sp, force: b.force, graine: b.graine }, 0.9, this.demander); this.parole = 'Tout le monde joue juste… pour l’instant.'; this.lancerBoucle();
  }
  lancerBoucle() { clearInterval(this.boucle); this.signe = ''; this.boucle = setInterval(() => this.proteger(this.battre), Math.max(4, 100 * TEMPO)); }
  battre() {
    const b = this.bal; if (this.phase !== 'bal' || !b) return clearInterval(this.boucle); b.pas(this.heure());
    // On ne prévient les écrans que lorsque quelque chose change : une fausse note refilée, ou une musique qui s'arrête ou repart.
    const s = b.sauts.length + '/' + b.g.map((g) => (b.arrete(g.id, b.t) ? 1 : 0)).join(''); if (s !== this.signe) { this.signe = s; this.change(); }
  }
  // Silence. Chacun accuse ; sans réponse, c'est son dernier suspect qui compte.
  demander() {
    clearInterval(this.boucle); this.morceau = null; this.bal.pas(1e6); this.bal.t = this.bal.p.t.fin; this.votes = {}; this.surs = new Set(); this.parole = 'Silence ! Qui jouait faux ?'; this.allerA('mot', this.lire('', 30), this.juger);
    for (const j of this.orchestre()) { const g = this.bal.de(j.id), d = g.choix[g.choix.length - 1]; if (d && this.eligibles(j.id).includes(d.vers)) this.votes[j.id] = d.vers; }
    for (const j of this.orchestre().filter((x) => x.bot)) this.bientot(3000 + Math.random() * 6000, () => { if (j.fn && this.votes) { const v = this.bal.accuser(j.id); if (this.eligibles(j.id).includes(v)) this.votes[j.id] = v; this.surs.add(j.id); this.motFini(); } });
  }
  eligibles(id) { return this.orchestre().filter((j) => j.id !== id || this.sp === 'somnambule').map((j) => j.id); }
  motFini() {
    if (this.phase !== 'mot') return; if (this.orchestre().every((j) => !this.la(j) || this.surs.has(j.id)) && this.clos !== this.cle) { this.clos = this.cle; this.minuter(1, this.juger); } this.change();
  }
  // La table a parlé : les plus accusés rejouent, seuls, sans plus rien pouvoir refiler. S'ils sonnent faux, tout le monde l'entend.
  juger() {
    const c = {}; for (const id in this.votes) if (this.votes[id]) c[this.votes[id]] = (c[this.votes[id]] || 0) + 1;
    const max = Math.max(0, ...Object.values(c)), tete = this.orchestre().filter((j) => max && c[j.id] === max).map((j) => j.id); this.accuses = tete.length > 3 ? melanger(tete).slice(0, 3) : tete;
    for (const j of this.orchestre()) if (!j.bot && this.votes[j.id]) deciderQui(this, j, 'accuser', this.eligibles(j.id).map((i) => this.joueur(i)), this.joueur(this.votes[j.id]), { epreuve: 'faussenote', role: this.bal.menteur(j.id) ? 'fausse note' : 'innocent' });
    if (!this.accuses.length) return this.avouer();
    this.parole = this.accuses.length > 1 ? 'Égalité ! On les réécoute.' : `La table accuse ${this.nom(this.accuses[0])}.`;
    this.jouerAir('proces', { air: this.bal.air, ordre: this.accuses, force: this.bal.force, graine: this.bal.graine }, 4.2, this.avouer);
  }
  avouer() {
    const c = this.bal.coupables.filter((id) => this.joueur(id)), pris = c.length > 0 && c.every((id) => this.accuses.includes(id)), noms = liste(c.map((id) => this.nom(id)));
    this.parole = this.sp === 'somnambule' ? `La fausse note dormait chez ${noms}.` : c.length > 1 ? `Les fausses notes, c’étaient ${noms}.` : `La fausse note, c’était ${noms}.`; this.compter();
    // Déjà démasqué au procès : tout le monde vient de l'entendre. Sinon, son téléphone avoue.
    if (pris || !c.length) { this.morceau = null; this.allerA('verite', 6, this.montrerBilan); } else this.jouerAir('verite', { air: this.bal.air, ordre: c, force: 1, graine: this.bal.graine }, 2.6, this.montrerBilan);
    this.effet({ cri: 'impact', vibre: 'choc' });
  }
  compter() {
    const b = this.bal, r = b.points(this.votes), L = r.lignes, majorite = r.justes * 2 > r.chasseurs, humains = this.orchestre().filter((j) => !j.bot && L[j.id]);
    for (const id in L) {
      const j = this.trouver(id), l = L[id]; if (!j) { delete L[id]; continue; } const B = j.bilanFn; j.pos += l.points; B.recues += b.sauts.filter((s) => s.vers === j.id).length; l.accuse = this.votes[id] || null;
      if (l.role === 'faux') { B.trompes += l.trompes; l.texte = l.trompes ? `a trompé ${s1(l.trompes, 'joueur')} sur ${r.chasseurs}` : 'n’a trompé personne'; } else {
        B.chasses++; B.justes += +l.ok; B.flair += Math.round(l.part * b.compte); const s = Math.round(l.part * b.compte), qui = this.votes[id];
        l.texte = (l.ok ? `${POINTS.juste} pour l’accusation` : qui ? `a accusé ${qui === j.id ? 'son propre téléphone' : this.nom(qui)}` : 'n’a accusé personne') + (l.flair ? `, ${l.flair} de flair` : '') + (s ? ` (${s}\u00a0s sur la bonne piste)` : '');
      }
      if (!j.bot) { const p = (j.profil.faussenote ||= { chasses: 0, justes: 0, faux: 0, trompes: 0, total: 0 }); if (l.role === 'faux') { p.faux++; p.trompes += l.trompes; p.total += r.chasseurs; apprendre(j.profil, 'sincerite', 1 - l.trompes / Math.max(1, r.chasseurs)); } else { p.chasses++; p.justes += +l.ok; } if (l.ok) j.serie = 0; }
    }
    // Une seule pénalité par manche, pour quelqu'un de précis : la fausse note démasquée par plus de la moitié de la table, sinon l'innocent resté le plus longtemps sur une fausse piste.
    this.verres = []; const pris = majorite ? humains.filter((j) => L[j.id].role === 'faux') : [], perdu = humains.filter((j) => j.connecte && L[j.id].role !== 'faux' && !L[j.id].ok).sort((x, y) => this.egare(y.id) - this.egare(x.id))[0];
    if (pris.length) { for (const j of pris) if (j.connecte) this.penaliser(j, 'démasqué par la table'); } else if (perdu && !majorite) this.penaliser(perdu, this.egare(perdu.id) ? `${Math.round(this.egare(perdu.id))} secondes sur une fausse piste` : 'accusation à côté');
    // Ce que la table sait entendre, gardé par le PC. Les joueurs IA ne comptent pas : ils n'ont pas d'oreilles.
    const oreilles = humains.filter((j) => L[j.id].role === 'juste'); if (this.reglages.faute === 'adapte' && this.sp !== 'somnambule' && oreilles.length) this.pf.db.reglage('faussenote', { force: regler(b.force, oreilles.filter((j) => L[j.id].ok).length, oreilles.length) });
    this.resultat = { titre: majorite ? (this.sp === 'somnambule' ? 'Somnambule réveillé !' : 'Démasqué !') : r.justes ? 'Presque…' : 'Personne n’a trouvé !', sousTitre: r.justes ? `${r.justes} sur ${r.chasseurs} ${r.justes > 1 ? 'ont' : 'a'} trouvé.` : 'Toute la table s’est fait avoir.', majorite, coupables: b.coupables, lignes: L, remarque: this.remarque(), trajet: b.trajet(), ref: b.p.t.ref, fin: b.p.t.fin, solos: b.ordre.map((id, i) => ({ id, de: b.p.t.solos[i][0], a: b.p.t.solos[i][1] })) };
    this.sauver();
  }
  egare(id) { const v = this.bal.visees(id); for (const c of this.bal.coupables) delete v[c]; return Object.values(v).reduce((s, x) => s + x, 0); }
  // Le meilleur coup de la manche, raconté.
  remarque() {
    const b = this.bal, c = b.coupables[0], nom = (id) => this.nom(id), S = b.solo(c);
    if (this.sp === 'somnambule') return `Elle est partie en promenade ${b.sauts.length} fois.`;
    const piege = b.sauts.find((s) => { const x = b.solo(s.vers); return x && s.de < x[0] + 0.4 && s.a > x[0] + 1; }), sauve = b.sauts.find((s) => s.par === c && S && s.de < S[0] + 0.4 && s.a > S[0] + 1);
    if (piege) return `${nom(piege.vers)} chantait seul quand ${nom(piege.par)} lui a refilé la fausse note.`; if (sauve) return `Pendant le solo de ${nom(c)}, la fausse note était chez ${nom(sauve.vers)}.`;
    const n = {}; for (const s of b.sauts) n[s.vers] = (n[s.vers] || 0) + 1; const v = Object.keys(n).sort((x, y) => n[y] - n[x])[0];
    return v && n[v] > 1 && this.trouver(v) ? `${this.trouver(v).nom} a hérité de la fausse note ${n[v]} fois.` : S ? `${nom(c)} a chanté faux devant tout le monde, en solo.` : null;
  }
  montrerBilan() { this.morceau = null; this.parole = this.resultat.titre; this.allerA('bilan', this.lire('', 22), this.prochaine); }

  // ---------- ce que font les joueurs ----------
  // { vise } : toucher un portrait pendant le bal. { ecoute } : tendre l'oreille vers un joueur IA, qui n'a pas de téléphone. { accuse, sur } : l'accusation finale.
  action(id, v) {
    const j = this.joueur(id), b = this.bal; if (!j || !j.fn || !v || typeof v !== 'object' || !PHASES.includes(this.phase)) return; if (this.pause) throw new Error('La partie est en pause.');
    if (this.phase === 'bal' && b) {
      b.t = this.heure(); if (v.vise !== undefined && b.toucher(id, v.vise)) { this.battre(); return this.change(); }
      const c = v.ecoute !== undefined && this.joueur(v.ecoute); if (c && c.fn && (c.bot || !c.connecte) && c.id !== id) { j.fn.ecoute = { id: c.id, de: b.t, a: b.t + 5 }; return this.change(); }
    }
    if (this.phase === 'mot') { if (v.accuse !== undefined && this.eligibles(id).includes(v.accuse)) { this.votes[id] = v.accuse; this.surs.delete(id); } if (v.sur && this.votes[id]) this.surs.add(id); this.motFini(); }
  }
  pret(id) {
    if (!['regles', 'role', 'bilan'].includes(this.phase) || this.pause || !this.joueur(id)) return; this.prets.add(id);
    if (this.humains().filter((x) => x.connecte).every((x) => this.prets.has(x.id))) { clearTimeout(this.minuteur); this.proteger(this.suite); } else this.change();
  }
  // Une partie en pause se tait ; à la reprise, l'air repart exactement où il en était.
  vif() { return MUSIQUE.includes(this.phase) && !!this.morceau; }
  basculerPause() {
    if (!PHASES.includes(this.phase)) return;
    if (this.pause) { const { reste, suite, t } = this.pause; if (this.morceau) this.morceau.t0 = maintenant() - t * 1000 * TEMPO + 500 * TEMPO; this.minuter(reste / 1000 / TEMPO + (this.morceau ? 0.5 : 0), suite); if (this.phase === 'bal') this.lancerBoucle(); }
    else { const t = this.morceau ? this.heure() : undefined; clearTimeout(this.minuteur); clearInterval(this.boucle); this.pause = { reste: Math.max(200, this.finA - Date.now()), suite: this.suite, t }; }
    this.change();
  }

  // ---------- fin de partie ----------
  prixDeLaSoiree() {
    const l = this.joueurs.filter((j) => j.bilanFn), prix = [], premier = (f) => l.reduce((m, j) => (f(j) > (m ? f(m) : 0) ? j : m), null); let j;
    if ((j = premier((x) => x.bilanFn.flair))) prix.push({ icone: '👂', id: j.id, texte: `l’oreille absolue : ${j.bilanFn.flair} secondes sur la bonne piste` });
    if ((j = premier((x) => x.bilanFn.trompes))) prix.push({ icone: '🎭', id: j.id, texte: `le plus beau couac : ${s1(j.bilanFn.trompes, 'oreille')} trompée${j.bilanFn.trompes > 1 ? 's' : ''}` });
    if ((j = premier((x) => (x.bilanFn.recues > 1 ? x.bilanFn.recues : 0)))) prix.push({ icone: '🐑', id: j.id, texte: `le bouc émissaire : la fausse note lui est tombée dessus ${j.bilanFn.recues} fois` });
    return prix;
  }
  lecon(j) {
    const b = j.bilanFn; if (!b || !(b.chasses + b.faux)) return 'a écouté le concert'; if (b.justes >= 2 && b.justes * 2 >= b.chasses) return `a l’oreille fine : ${b.justes} fois juste sur ${b.chasses}`;
    if (b.trompes >= 3) return `a joué faux avec un aplomb parfait`; if (b.justes) return 'a parfois l’oreille juste'; return b.trompes ? `a trompé ${s1(b.trompes, 'oreille')}` : 'n’a rien entendu';
  }
  finir() {
    if (['attente', 'fin'].includes(this.phase)) return;
    clearTimeout(this.minuteur); clearInterval(this.boucle); this.oublierReprise(); this.pause = null; this.verres = []; this.evenements = []; this.resultat = null; this.bal = null; this.morceau = null;
    const places = classer(Object.fromEntries(this.joueurs.map((j) => [j.id, j.pos])));
    this.classement = [...this.joueurs].sort((a, b) => places[a.id] - places[b.id]).map((j) => {
      const l = j.bot ? null : this.lecon(j), place = places[j.id];
      if (!j.bot) { j.profil.parties++; if (place === 1) j.profil.victoires++; j.profil.journal.unshift({ quand: Date.now(), texte: l, jeu: this.jeu }); j.profil.journal.length = Math.min(20, j.profil.journal.length); }
      return { id: j.id, nom: j.nom, emoji: j.emoji, couleur: j.couleur, bot: j.bot, pos: j.pos, place, lecon: l };
    });
    this.prix = this.prixDeLaSoiree(); this.pf.bete.parties++; this.sauver();
    this.partieId = this.pf.db.enregistrerPartie({ jeu: this.jeu, debut: this.debut, manches: this.manche, regles: [], classement: this.classement });
    const g = this.classement.filter((c) => c.place === 1).map((c) => c.nom); this.parole = `${liste(g)} ${g.length > 1 ? 'gagnent' : 'gagne'} la soirée !`;
    for (const j of this.joueurs) j.fn = null; this.allerA('fin', 900, this.fermer);
  }
  fermer() { clearInterval(this.boucle); super.fermer(); }
  rejouer() { if (this.phase === 'fin') { this.prix = null; for (const j of this.joueurs) { j.fn = j.bilanFn = null; j.inst = undefined; } } super.rejouer(); }

  // ---------- ce que voient les écrans ----------
  minutes(n) { const p = F.programme('jacques', n), manche = p.t.fin + 80; return Math.max(5, Math.round((60 + n * 2 + manche * MANCHES[this.options.duree]) / 60)); }
  momentsReaction() { return ['verite', 'bilan', 'fin']; }
  sonneFaux(id) { return this.phase === 'bal' ? this.bal.intervalles(id).map((x) => x.map((t) => Math.round(t * 100) / 100)) : ['proces', 'verite'].includes(this.phase) && this.bal.coupable(id) ? [[0, 1e4]] : []; }
  // L'écran qui prête sa voix aux joueurs IA ne joue que leurs solos : il ne sait rien du reste.
  fauxEnSolo(id) { if (this.phase !== 'bal') return this.sonneFaux(id); const S = this.bal.solo(id); return this.sonneFaux(id).map(([de, a]) => [Math.max(de, S[0]), Math.min(a, S[1])]).filter(([de, a]) => a > de); }
  vue(id) {
    const moi = this.joueur(id), enJeu = PHASES.includes(this.phase), b = enJeu ? this.bal : null, m = this.morceau, n = Math.max(3, this.joueurs.length), g = b && moi && b.de(id), f = moi && moi.fn, t = this.heure();
    // Qui joue la musique des joueurs IA ? La télé. Sans télé, le téléphone de l'hôte, et seulement leurs solos.
    const chef = !moi || (id === this.hote && !(this.pf.teles && this.pf.teles(this))), muets = m && chef ? this.joueurs.filter((j) => j.fn && (j.bot || !j.connecte)) : [];
    const ec = f && f.ecoute && this.phase === 'bal' && t < f.ecoute.a ? f.ecoute : null, menteur = !!g && b.menteur(id), fini = ['verite', 'bilan'].includes(this.phase);
    return {
      id: this.id, jeu: this.jeu, nomJeu: JEUX.faussenote.nom, min: 3, phase: this.phase, cle: this.cle || 0, hote: this.hote, options: this.options, pupitre: this.reglages, minutes: this.phase === 'attente' ? this.minutes(n) : null, minDuo: MIN_DUO,
      reste: this.pause ? this.pause.reste : this.finA ? Math.max(0, this.finA - Date.now()) : null, pause: !!this.pause, manche: this.manche, total: this.phase === 'attente' ? MANCHES[this.options.duree] : this.total, parole: this.parole,
      humeur: MUSIQUE.includes(this.phase) || this.phase === 'regles' ? 'silence' : { role: 'plateau', mot: 'defi', bilan: 'plateau' }[this.phase] || null, lecture: this.lecture(), verres: ['bilan'].includes(this.phase) ? this.verres : [], offre: null, plafond: this.plafond(), regles: [], evenements: [],
      sp: enJeu && this.sp ? { id: this.sp, ...SPECIALES[this.sp] } : null, air: b && this.phase !== 'accord' ? F.AIRS[b.air].nom : null, delais: { ...REGLES, saut: dureeSaut(b ? b.g.length : n, this.sp) }, gains: { ...POINTS, trompe: this.sp === 'duo' ? POINTS.duo : POINTS.trompe },
      // La partition du moment : tous les écrans la calculent pareil. t0 est à l'heure du PC (voir /api/heure) ; t sert si l'heure n'est pas encore connue.
      morceau: m ? { air: m.air, genre: m.genre, sp: m.sp, ordre: m.ordre, canon: m.genre === 'bal' ? b.canon : {}, force: m.force, graine: m.graine, t0: m.t0, t: Math.round(t * 1000) / 1000, fin: m.fin } : null,
      muets: muets.map((j) => ({ id: j.id, inst: j.inst, faux: this.fauxEnSolo(j.id) })),
      joueurs: this.joueurs.map((j) => ({ id: j.id, nom: j.nom, emoji: j.emoji, couleur: j.couleur, bot: j.bot, pos: j.pos, connecte: j.connecte, portrait: portrait(j.profil).titre, gorgees: j.gorgees, trinque: this.trinque(j), fois: this.options.corse ? Math.min(3, 1 + j.serie) : 1,
        pret: !!(this.prets && this.prets.has(j.id)), joue: !!j.fn, inst: j.inst ?? null, arrete: this.phase === 'bal' && !!b && b.arrete(j.id, t), sur: this.phase === 'mot' && !!this.surs && this.surs.has(j.id), role: fini && b && b.coupable(j.id) ? 'faux' : null })),
      // Seul le téléphone du joueur sait ce qu'il est, et quand il joue faux.
      moi: moi ? { id, joue: !!f, role: !enJeu || !g ? null : b.dormeur ? 'inconnu' : menteur ? 'faux' : 'juste', faux: g && m ? this.sonneFaux(id) : [], cible: g && g.choix.length ? g.choix[g.choix.length - 1].vers : null, libre: g ? g.libre : 0, fin: g ? g.fin : 0, ecoute: ec ? { ...ec, inst: this.joueur(ec.id)?.inst ?? 0, faux: this.sonneFaux(ec.id) } : null, accuse: this.votes ? this.votes[id] || null : null, sur: !!(this.surs && this.surs.has(id)) } : null,
      votes: ['proces', 'verite'].includes(this.phase) ? this.votes : null, accuses: ['proces', 'verite'].includes(this.phase) ? this.accuses : [], coupables: fini ? b.coupables : null,
      resultat: fini ? this.resultat : null, prix: this.phase === 'fin' ? this.prix : null, classement: this.phase === 'fin' ? this.classement : null,
    };
  }
  lecture() {
    const sp = this.sp && SPECIALES[this.sp];
    switch (this.phase) {
      case 'attente': return null;
      case 'regles': return `Fausse Note. ${JEUX.faussenote.regle}`;
      case 'role': return `${this.manche === 1 ? '' : `Manche ${this.manche}. `}${F.AIRS[this.bal.air].nom}.${sp ? ` ${sp.nom}. ${sp.texte}` : ''} Regarde ta carte, sans la montrer.`;
      case 'mot': return 'Silence ! Qui jouait faux ? Accusez.';
      case 'proces': return this.parole; case 'verite': return this.parole;
      case 'bilan': { const v = this.verres.filter((x) => x.boit).map((x) => this.nom(x.id)), r = this.resultat; return `${r.titre} ${r.sousTitre}${v.length ? ` ${liste(v)} ${v.length > 1 ? 'boivent' : 'boit'}.` : ''}${r.remarque ? ' ' + r.remarque : ''}`; }
      case 'fin': return this.parole;
      default: return ''; // pendant la musique, la voix se tait : on écoute
    }
  }
}

JEUX.faussenote = {
  section: 'bluff', nom: 'Fausse Note', accroche: 'Tous les téléphones jouent le même air, sauf un, qui joue faux. Debout, l’oreille contre les autres, trouvez-le. Lui peut refiler sa fausse note à qui il veut.', duree: 'De 3 à 12, 8 à 20 min', min: 3, max: 12, musique: 'bluff', familles: [], classe: FausseNote.prototype,
  regle: 'Tous les téléphones jouent le même air. Sauf un, qui joue faux. Levez-vous et tendez l’oreille vers les téléphones des autres. Touche ton suspect : plus tu trouves tôt, plus tu gagnes. Celui qui a la fausse note peut la refiler quelques secondes, mais elle revient toujours chez lui. C’est l’oreille qu’on approche, jamais le téléphone.',
};
