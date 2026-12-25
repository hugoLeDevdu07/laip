// Grillé ! : le jeu de questions de soirée. Sept mini-jeux courts, plus de mille questions, quatre paquets.
// Les points récompensent ceux qui devinent les autres, jamais un aveu : on n'a aucun intérêt à mentir sur soi pour gagner.
import { classer, JEUX, Salon } from './salon.js';
import { hasard, melanger } from './defis.js';
import { decider } from './paris.js';
import { apprendre, portrait } from './memoire.js';
import { tirer } from './bete.js';
import { BASE, compter } from './toz/base.js';
import * as R from './toz/regles.js';

const TEMPO = +process.env.PARTY_TEMPO || 1;
export const MINIS = {
  jamais: { nom: 'Je n’ai jamais', icone: '🙊', min: 2, poids: 2, regle: 'Réponds franchement, puis devine combien des autres l’ont déjà fait.' },
  prefere: { nom: 'Tu préfères ?', icone: '⚖️', min: 2, poids: 2, regle: 'Choisis pour toi, puis devine ce que choisit la majorité des autres.' },
  pourrait: { nom: 'Qui pourrait…', icone: '👉', min: 3, poids: 2, regle: 'Vote pour quelqu’un. Tu gagnes si les autres désignent la même personne.' },
  toimoi: { nom: 'Toi ou moi ?', icone: '👯', min: 3, poids: 1, regle: 'Deux joueurs répondent sans se parler. Les autres parient : d’accord, ou pas ?' },
  thermo: { nom: 'Le thermomètre', icone: '🌡️', min: 3, poids: 1, regle: 'Un joueur se note de 0 à 10. Les autres devinent sa note.' },
  pipeau: { nom: 'Vrai ou pipeau', icone: '🪈', min: 2, humains: 2, poids: 1, regle: 'Un joueur raconte. Son téléphone lui dit d’être sincère ou d’inventer. À vous de juger.' },
  av: { nom: 'Action ou vérité', icone: '🎬', min: 2, humains: 2, poids: 1, regle: 'Un joueur choisit. Les autres devinent son choix, puis jugent l’action.' },
};
const JEU = ['titre', 'reponse', 'parle', 'verdict', 'revele'], CIBLES = ['thermo', 'pipeau', 'av'];
const nb = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
const liste = (l) => l.join(', ').replace(/, ([^,]*)$/, ' et $1');

export class Toz extends Salon {
  get toz() { return (this.reglagesToz ||= { sexe: false, alcool: false, anonyme: false, minis: Object.keys(MINIS) }); }

  // ---------- réglages et accords ----------
  regler(o) {
    const t = this.toz;
    if (o.hardSexe === false && t.sexe) { t.sexe = false; this.verifierAccord(); }
    if (this.phase === 'attente') {
      if ((o.hardSexe === true || o.hardAlcool === true) && this.options.ambiance !== 2) super.regler({ ambiance: 2 }); // refuse s'il y a un mineur
      if (typeof o.hardSexe === 'boolean') { t.sexe = o.hardSexe; if (t.sexe) this.joueur(this.hote).accord = true; }
      if (typeof o.hardAlcool === 'boolean') t.alcool = o.hardAlcool;
      if (o.ambiance === 0 || o.ambiance === 1) t.sexe = t.alcool = false;
      if (typeof o.anonyme === 'boolean') t.anonyme = o.anonyme;
      if (Object.hasOwn(MINIS, o.mini ?? '')) {
        const l = t.minis.includes(o.mini) ? t.minis.filter((x) => x !== o.mini) : [...t.minis, o.mini];
        if (!l.length) throw new Error('Garde au moins un mini-jeu.'); t.minis = Object.keys(MINIS).filter((x) => l.includes(x));
      }
    }
    super.regler(o);
  }
  // Le paquet sexe ne sort que si chaque joueur présent dans la partie est majeur et a dit oui, lui-même, sur son téléphone.
  // Tout le monde peut revenir sur son accord à tout moment ; on n'affiche jamais qui a dit non.
  sexeOuvert() { return this.toz.sexe && this.options.ambiance === 2 && this.humains().length > 0 && this.humains().every((j) => j.majeur && j.accord === true); }
  accorder(id, oui) {
    const j = this.joueur(id); if (oui && !j.majeur) throw new Error('Ce paquet est réservé aux majeurs.');
    j.accord = oui; this.verifierAccord(); this.change();
  }
  verifierAccord() { if (this.m && this.m.paquet === 'sexe' && JEU.includes(this.phase) && this.phase !== 'revele' && !this.sexeOuvert()) this.annuler('On change de question.'); }
  paquetPour(j) {
    const adulte = this.options.ambiance === 2, p = { doux: 1 };
    if (this.options.ambiance >= 1) p.soiree = 2;
    if (adulte && this.toz.alcool) p.alcool = 2.4;
    if (this.sexeOuvert()) p.sexe = 5;
    // Une action respecte la limite que chacun a mise dans son profil.
    if (j && !j.accord && j.limite < 1) { delete p.soiree; delete p.alcool; }
    return tirer(p);
  }

  // ---------- questions ----------
  // Le PC retient ce qui est sorti, d'une soirée à l'autre. Un paquet épuisé rend sa moitié la plus ancienne.
  piocherQuestion(genre, paquet) {
    const l = BASE[genre][paquet], vus = (this.pf.db.reglage('toz') || {}).vus || []; let v = vus;
    let neufs = l.filter((q) => !v.includes(q.id));
    if (!neufs.length) { const d = v.filter((x) => l.some((q) => q.id === x)), rendus = new Set(d.slice(0, Math.ceil(d.length / 2))); v = v.filter((x) => !rendus.has(x)); neufs = l.filter((q) => !v.includes(q.id)); }
    const q = hasard(neufs); this.pf.db.reglage('toz', { vus: [...v, q.id] }); return q;
  }
  jouables() { const n = this.joueurs.length, h = this.humains().filter((j) => j.connecte).length; return this.toz.minis.filter((k) => n >= MINIS[k].min && h >= (MINIS[k].humains || 0)); }
  choisirMini() {
    let ok = this.jouables(); if (!ok.length) ok = ['jamais', 'prefere'];
    this.sac = (this.sac || []).filter((k) => ok.includes(k));
    if (!this.sac.length) this.sac = melanger(ok.flatMap((k) => Array(MINIS[k].poids).fill(k)));
    let i = this.sac.findIndex((k) => k !== this.dernierMini);
    if (i < 0) { if (ok.length > 1) this.sac.push(...melanger(ok)); i = Math.max(0, this.sac.findIndex((k) => k !== this.dernierMini)); }
    return this.sac.splice(i, 1)[0];
  }
  // Sur le gril : celui qui y est passé le moins souvent. Personne n'y passe deux fois de plus qu'un autre.
  surLeGril(combien, humains) {
    let l = this.joueurs.filter((j) => (j.bot ? !humains : j.connecte)); const h = l.filter((j) => !j.bot);
    if (h.length > combien) l = h; // une créature IA n'a rien à raconter : elle ne passe que s'il manque du monde
    return melanger(l).sort((a, b) => (a.grils || 0) - (b.grils || 0)).slice(0, combien).map((j) => j.id);
  }

  // ---------- déroulé ----------
  proteger(f) { try { f.call(this); } catch (e) { console.error('Erreur dans la partie :', e); if (!['fin', 'attente'].includes(this.phase)) this.minuter(3, this.prochaine); } }
  demarrer() {
    if (this.phase !== 'attente') return;
    if (this.joueurs.length < 2) throw new Error('Il faut au moins 2 joueurs. Ajoute un joueur IA si tu es seul.');
    if (this.options.ambiance === 2 && this.humains().some((j) => !j.majeur)) throw new Error('Un joueur mineur est présent : choisis une autre ambiance.');
    if (!this.jouables().length) throw new Error('Aucun des mini-jeux choisis ne se joue avec si peu de monde.');
    this.debut = Date.now(); this.manche = 0; this.total = R.MANCHES[this.options.duree]; this.verres = []; this.evenements = []; this.sac = []; this.dernierMini = null; this.connus = new Set(); this.annulees = 0; this.m = null; this.info = null; this.duos = {};
    for (const j of this.joueurs) this.preparer(j);
    this.parole = 'Le feu est prêt. Vous aussi ?';
    this.allerA('annonce', 40, this.prochaine);
  }
  preparer(j) { Object.assign(j, { pos: 0, grils: 0, cuisson: 0, braises: R.BRAISES[this.options.duree], tz: { devine: 0, manches: 0, elu: 0, bluff: 0, braise: 0 } }); }
  entrer(c) {
    const neuf = !this.joueur(c.id); super.entrer(c); const j = this.joueur(c.id);
    if (neuf && !['attente', 'fin'].includes(this.phase)) { const pos = Math.min(...this.joueurs.filter((x) => x !== j).map((x) => x.pos)); this.preparer(j); j.pos = Number.isFinite(pos) ? pos : 0; j.grils = Math.max(0, ...this.joueurs.map((x) => x.grils)); this.verifierAccord(); this.change(); }
  }
  prochaine() {
    this.verres = []; this.evenements = [];
    if (this.joueurs.length < 2 || this.manche >= this.total) return this.finir();
    this.manche++;
    const mini = this.choisirMini(), M = MINIS[mini], humains = M.humains > 1, paquet = mini === 'av' ? null : this.paquetPour(null);
    const m = this.m = { mini, paquet, q: null, cible: null, duo: null, participants: this.joueurs.map((j) => j.id), reps: {}, choix: null, vrai: null, res: null, poids: {} };
    if (CIBLES.includes(mini)) m.cible = this.surLeGril(1, humains)[0];
    if (mini === 'toimoi') m.duo = this.surLeGril(2, false);
    if (mini !== 'av') m.q = this.piocherQuestion(mini === 'pipeau' ? 'verites' : mini, paquet);
    if (mini === 'pipeau') m.vrai = Math.random() < 0.5;
    for (const id of m.participants) m.poids[id] = -Math.log(1 - Math.random()); // qui la table a en tête, pour les votes des joueurs IA
    this.dernierMini = mini; this.parole = M.nom;
    if (this.connus.has(mini)) return this.ouvrir();
    this.connus.add(mini); this.allerA('titre', this.lire(M.nom + M.regle, 6), this.ouvrir);
  }
  ouvrir() { return this.m.mini === 'pipeau' ? this.raconter() : this.demander('reponse'); }
  demander(phase) {
    const m = this.m, q = m.q, texte = q ? q.texte + (q.a || '') + (q.b || '') + (q.bas || '') + (q.haut || '') : '';
    m.reps = {}; const cadence = this.lire('', 0) / 3;
    this.allerA(phase, this.lire(texte, 0) + { reponse: m.mini === 'av' ? 25 : 32, verdict: 18 }[phase] * cadence, this.clore);
    const cle = this.cle; for (const j of this.joueurs) if (j.bot && this.attendu(j.id)) this.botRepond(j, cle, 1500 + Math.random() * 4500);
  }
  raconter() {
    const cadence = this.lire('', 0) / 3, m = this.m; m.reps = {};
    this.allerA('parle', this.lire(m.q.texte, 0) + (m.choix === 'action' ? 60 : 75) * cadence, this.apresRecit);
  }
  apresRecit() { return this.m.mini === 'pipeau' ? this.demander('reponse') : this.m.choix === 'action' ? this.demander('verdict') : this.juger(); }

  attendu(id) {
    const m = this.m; if (!m || !m.participants.includes(id)) return false;
    if (this.phase === 'verdict' || (this.phase === 'reponse' && m.mini === 'pipeau')) return id !== m.cible;
    return this.phase === 'reponse';
  }
  role(id) { const m = this.m; return !m || !m.participants.includes(id) ? 'regarde' : m.cible === id ? 'gril' : m.duo && m.duo.includes(id) ? 'duo' : 'table'; }
  // Vérifie une réponse. Rien n'est cru sur parole : une réponse incomplète est refusée.
  lireReponse(id, v) {
    const m = this.m, role = this.role(id), autres = m.participants.length - 1, ab = (x) => (x === 'a' || x === 'b' ? x : null), bool = (x) => (typeof x === 'boolean' ? x : null);
    if (this.phase === 'verdict') return bool(v.valide) === null ? null : { valide: v.valide };
    const p = { braise: v.braise === true && this.joueur(id).braises > 0 };
    if (m.mini === 'jamais') { const fait = v.moi === 'passe' ? null : bool(v.moi); return (fait === null && v.moi !== 'passe') || !Number.isInteger(v.n) || v.n < 0 || v.n > autres ? null : { ...p, moi: fait, n: v.n }; }
    if (m.mini === 'prefere') { const moi = ab(v.moi); return (!moi && v.moi !== 'passe') || !ab(v.table) ? null : { ...p, moi, table: v.table }; }
    if (m.mini === 'pourrait') return m.participants.includes(v.qui) ? { ...p, qui: v.qui } : null;
    if (m.mini === 'toimoi') return role === 'duo' ? (m.duo.includes(v.qui) ? { ...p, qui: v.qui } : null) : bool(v.accord) === null ? null : { ...p, accord: v.accord };
    if (m.mini === 'thermo') return !Number.isInteger(v.note) || v.note < 0 || v.note > 10 ? null : role === 'gril' ? { note: v.note } : { ...p, note: v.note };
    if (m.mini === 'pipeau') return bool(v.vrai) === null ? null : { ...p, vrai: v.vrai };
    if (m.mini === 'av') return ['action', 'verite'].includes(v.choix) ? (role === 'gril' ? { choix: v.choix } : { ...p, choix: v.choix }) : null;
    return null;
  }
  action(id, v) {
    const j = this.joueur(id), m = this.m; if (!j || !v || typeof v !== 'object') return;
    if (typeof v.accord === 'boolean' && v.reponse === undefined && !v.r) return this.accorder(id, v.accord);
    if (!m || !JEU.includes(this.phase)) return;
    if (this.pause) throw new Error('La partie est en pause.');
    if (v.suivante) { if (this.hote === id && this.phase !== 'revele') this.annuler('L’hôte change de question.'); return; }
    if (v.cle !== this.cle) return; // une réponse à la question d'avant, arrivée en retard
    if (v.passe) return this.passer(id);
    if (v.fini) { if (this.phase === 'parle' && m.cible === id) { clearTimeout(this.minuteur); this.proteger(this.apresRecit); } return; }
    if (!v.r || typeof v.r !== 'object' || !this.attendu(id) || m.reps[id]) return;
    const r = this.lireReponse(id, v.r); if (!r) throw new Error('Réponse incomplète.');
    this.enregistrer(id, r);
  }
  // Celui sur qui porte la question la retire pour tout le monde, sans que rien ne soit perdu. Les autres touchent la moyenne.
  passer(id) {
    const role = this.role(id); if (role === 'regarde') return;
    if (role !== 'table') return this.annuler('Question passée. Aucun point perdu.');
    if (this.attendu(id) && !this.m.reps[id]) this.enregistrer(id, { passe: true });
  }
  enregistrer(id, r) { this.m.reps[id] = r; if (!this.verifierFin()) this.change(); }
  verifierFin() {
    if (!['reponse', 'verdict'].includes(this.phase) || this.pause || this.m.clos === this.cle) return false;
    if (this.joueurs.some((j) => this.attendu(j.id) && !this.m.reps[j.id] && (j.bot || j.connecte))) return false;
    this.m.clos = this.cle; this.minuter(0.8, this.clore); this.change(); return true;
  }
  // La manche ne compte pas : même numéro, autre question. Au bout de quatre d'affilée, on passe à un mini-jeu où personne n'est visé.
  annuler(motif) {
    if (this.phase === 'fin') return; clearTimeout(this.minuteur); this.manche--; this.annulees++;
    if (this.annulees >= 4) { this.sac = ['jamais', 'prefere'].filter((k) => k !== this.dernierMini); this.annulees = 0; }
    for (const id of [this.m.cible, ...(this.m.duo || [])]) { const j = this.joueur(id); if (j) j.grils++; } // on ne retombe pas tout de suite sur la même personne
    this.info = { n: ++this.numero, texte: motif }; this.m = null; this.proteger(this.prochaine);
  }
  clore() {
    const m = this.m, vises = m.duo || (m.cible && this.phase === 'reponse' && m.mini !== 'pipeau' ? [m.cible] : []);
    if (vises.some((id) => !m.reps[id])) return this.annuler('Pas de réponse, on change de question.');
    if (m.mini === 'av' && this.phase === 'reponse') {
      const j = this.joueur(m.cible); m.choix = m.reps[m.cible].choix; m.paris = m.reps;
      m.paquet = this.paquetPour(m.choix === 'action' ? j : null); m.q = this.piocherQuestion(m.choix === 'action' ? 'actions' : 'verites', m.paquet);
      decider(this, j, 'action', ['action', 'verite'], m.choix); apprendre(j.profil, 'audace', m.choix === 'action' ? 0.85 : 0.2);
      return this.raconter();
    }
    this.juger();
  }

  // ---------- points ----------
  // Rend, pour chaque participant, ses points avant la braise ; et ce que tout le monde a le droit de voir.
  bilan() {
    const m = this.m, ids = m.participants.filter((id) => this.joueur(id)), n = ids.length, r = m.reps, p = {}, autres = (id) => ids.filter((x) => x !== id), table = ids.filter((id) => this.role(id) === 'table'); let vu = {};
    const compte = (l, f) => l.filter(f).length;
    if (m.mini === 'jamais') {
      const fait = ids.filter((id) => r[id] && r[id].moi === true), jamais = ids.filter((id) => r[id] && r[id].moi === false);
      for (const id of ids) p[id] = !r[id] ? 0 : R.devinerNombre(r[id].n, compte(autres(id), (x) => fait.includes(x)), n);
      vu = { combien: fait.length, sur: n, fait: this.toz.anonyme ? null : fait, jamais: this.toz.anonyme ? null : jamais };
    }
    if (m.mini === 'prefere') {
      const a = ids.filter((id) => r[id] && r[id].moi === 'a'), b = ids.filter((id) => r[id] && r[id].moi === 'b');
      for (const id of ids) p[id] = !r[id] ? 0 : R.devinerMajorite(r[id].table, compte(autres(id), (x) => a.includes(x)), compte(autres(id), (x) => b.includes(x)));
      vu = { a, b, minorite: a.length === b.length ? [] : a.length < b.length ? a : b };
      if (!this.toz.anonyme) for (const x of [a, b]) for (const i of x) for (const k of [...a, ...b]) if (i < k || typeof i !== typeof k && String(i) < String(k)) { const d = (this.duos[i + '/' + k] ||= { ids: [i, k], ok: 0, n: 0 }); d.n++; if (x.includes(k)) d.ok++; }
    }
    if (m.mini === 'pourrait') {
      const v = ids.filter((id) => r[id] && r[id].qui), c = {}; for (const id of v) c[r[id].qui] = (c[r[id].qui] || 0) + 1;
      for (const id of ids) p[id] = !r[id] ? 0 : r[id].passe ? R.MOYENNE : R.devinerElu(r[id].qui, autres(id).filter((x) => v.includes(x)).map((x) => r[x].qui), n);
      const max = Math.max(0, ...Object.values(c)); vu = { voix: ids.filter((id) => c[id]).map((id) => ({ id, n: c[id] })).sort((x, y) => y.n - x.n), elus: ids.filter((id) => max && c[id] === max) };
    }
    if (m.mini === 'toimoi') {
      const d = r[m.duo[0]].qui === r[m.duo[1]].qui; for (const id of m.duo) p[id] = R.pileOuFace(d);
      for (const id of table) p[id] = !r[id] ? 0 : r[id].passe ? R.MOYENNE : R.pileOuFace(r[id].accord === d);
      vu = { accord: d, dit: m.duo.map((id) => ({ id, qui: r[id].qui })) };
    }
    if (m.mini === 'thermo') {
      const note = r[m.cible].note, joue = table.filter((id) => r[id] && !r[id].passe); for (const id of table) p[id] = !r[id] ? 0 : r[id].passe ? R.MOYENNE : R.devinerNote(r[id].note, note);
      p[m.cible] = R.moyenneDe(joue.map((id) => p[id])); vu = { note, paris: joue.map((id) => ({ id, note: r[id].note })) };
    }
    if (m.mini === 'pipeau') {
      const v = table.filter((id) => r[id] && !r[id].passe), dupes = v.filter((id) => r[id].vrai !== m.vrai); for (const id of table) p[id] = !r[id] ? 0 : r[id].passe ? R.MOYENNE : R.pileOuFace(r[id].vrai === m.vrai);
      p[m.cible] = R.conteur(dupes.length, v.length); vu = { vrai: m.vrai, dupes, votants: v.length };
    }
    if (m.mini === 'av') {
      const v = table.filter((id) => r[id] && 'valide' in r[id]), oui = compte(v, (id) => r[id].valide), valide = m.choix === 'action' ? oui * 2 >= v.length : null, g = m.paris;
      for (const id of table) p[id] = !g[id] ? 0 : g[id].passe ? R.MOYENNE : R.pileOuFace(g[id].choix === m.choix);
      p[m.cible] = m.choix === 'action' ? (valide ? R.ACTION.validee : R.ACTION.ratee) : R.VERITE; vu = { choix: m.choix, valide, oui, votants: v.length, bons: table.filter((id) => g[id] && g[id].choix === m.choix) };
    }
    return { p, vu };
  }
  juger() {
    const m = this.m, { p, vu } = this.bilan(), mises = m.paris || m.reps, lignes = []; this.annulees = 0; this.verres = []; this.evenements = [];
    for (const id in p) {
      const j = this.joueurs.find((x) => String(x.id) === id), b = !!(mises[id] && mises[id].braise), pts = b ? R.braise(p[id]) : p[id];
      if (b) { j.braises--; j.tz.braise += pts; }
      j.pos += pts; if (this.role(j.id) !== 'gril') { j.tz.devine += p[id]; j.tz.manches++; }
      if (p[id] >= R.ACTION.validee) j.serie = 0; // bien deviner ramène le multiplicateur des pénalités corsées à ×1
      lignes.push({ id: j.id, pts, braise: b });
    }
    const chauffer = (id, x) => { const j = this.joueur(id); if (j) j.cuisson += x; };
    if (vu.fait) vu.fait.forEach((id) => chauffer(id, 1)); if (vu.elus) { vu.elus.forEach((id) => { chauffer(id, 1); this.joueur(id).tz.elu++; }); for (const j of this.humains()) apprendre(j.profil, 'popularite', vu.elus.includes(j.id) ? 1 : 0.3); }
    if (m.cible) { chauffer(m.cible, 1); this.joueur(m.cible).grils++; } if (m.duo) m.duo.forEach((id) => { chauffer(id, 0.7); this.joueur(id).grils++; });
    if (m.mini === 'pipeau') this.joueur(m.cible).tz.bluff += p[m.cible];
    m.mots = this.mots(vu);
    m.res = { lignes: lignes.sort((a, b) => b.pts - a.pts), ...vu, ...(vu.a ? { na: vu.a.length, nb: vu.b.length, ...(this.toz.anonyme ? { a: null, b: null, minorite: null } : {}) } : {}) };
    this.punir(vu); m.res.titre = this.parole = this.titreDuResultat(vu);
    this.allerA('revele', (8 + (this.verres.length ? 3 : 0) + m.participants.length * 0.4) * this.lire('', 0) / 3, this.prochaine);
    this.reagirAuResultat(vu);
  }
  // Une explication pour chacun, envoyée à lui seul : elle peut dépendre de sa propre réponse.
  mots(vu) {
    const m = this.m, r = m.reps, o = {};
    for (const id of m.participants) {
      if (m.mini === 'jamais' && r[id]) { const moi = r[id].moi === true, k = vu.combien - (moi ? 1 : 0); o[id] = `Tu disais ${r[id].n}. En dehors de toi : ${k}.`; }
      if (m.mini === 'prefere' && r[id]) { const a = vu.a.length - (r[id].moi === 'a'), b = vu.b.length - (r[id].moi === 'b'); o[id] = a === b ? 'Sans toi, les autres sont à égalité : 2 points pour ton pari.' : `Sans toi, les autres sont ${Math.max(a, b)} contre ${Math.min(a, b)}.`; }
      if (m.mini === 'thermo') o[id] = id === m.cible ? 'La moyenne de ceux qui t’ont deviné.' : r[id] && !r[id].passe ? `Tu disais ${r[id].note}.` : null;
    }
    return o;
  }
  // Quelques effets, seulement quand il se passe quelque chose de rare : une table entière bernée, un nom qui fait l'unanimité, une braise.
  reagirAuResultat(vu) {
    const m = this.m, mises = m.res.lignes.filter((l) => l.braise), gagne = mises.filter((l) => l.pts > 2).map((l) => l.id), perd = mises.filter((l) => l.pts < 0).map((l) => l.id);
    if (m.mini === 'pipeau' && vu.votants > 1 && vu.dupes.length === vu.votants) this.effet({ cri: 'rire' });
    if (m.mini === 'pourrait' && vu.elus.length === 1 && vu.voix.length === 1) this.effet({ cri: 'rire', vibre: 'choc', pour: vu.elus });
    if (gagne.length) this.effet({ vibre: 'bien', pour: gagne }); if (perd.length) this.effet({ vibre: 'rate', pour: perd });
  }
  // Qui trinque. Quand toute une partie de la table est concernée, seuls les volontaires boivent : on n'arrête pas la partie pour cinq gages.
  punir(vu) {
    const m = this.m, P = (id, motif) => { const j = this.joueur(id); if (j && (j.bot || j.connecte)) this.penaliser(j, motif); }, volontaires = (l, motif) => l.forEach((id) => { const j = this.joueur(id); if (j && !j.bot && j.connecte && this.trinque(j)) this.penaliser(j, motif); });
    if (m.mini === 'jamais' && vu.fait) volontaires(vu.fait, 'déjà fait');
    if (m.mini === 'prefere' && !this.toz.anonyme) volontaires(vu.minorite, 'dans la minorité');
    if (m.mini === 'pourrait' && vu.elus.length <= 2) vu.elus.forEach((id) => P(id, 'désigné par la table'));
    if (m.mini === 'toimoi' && !vu.accord) m.duo.forEach((id) => P(id, 'le duo n’est pas d’accord'));
    if (m.mini === 'thermo') { const e = (x) => Math.abs(x.note - vu.note), pire = Math.max(0, ...vu.paris.map(e)), l = vu.paris.filter((x) => e(x) === pire); if (pire >= 4 && l.length <= 2) l.forEach((x) => P(x.id, `à ${pire} degrés de la vérité`)); }
    if (m.mini === 'pipeau') { if (vu.votants && !vu.dupes.length) P(m.cible, 'bluff percé à jour'); else volontaires(vu.dupes, 'tombé dans le panneau'); }
    if (m.mini === 'av' && vu.valide === false) P(m.cible, 'action refusée par la table');
  }
  titreDuResultat(vu) {
    const m = this.m, N = (l) => liste(l.map((id) => this.nom(id)));
    if (m.mini === 'jamais') return !vu.combien ? 'Des anges. Ou des menteurs.' : vu.combien === vu.sur ? 'Tout le monde l’a déjà fait' : `${vu.combien} sur ${vu.sur} l’${vu.combien > 1 ? 'ont' : 'a'} déjà fait`;
    if (m.mini === 'prefere') return vu.a.length === vu.b.length ? 'La table est coupée en deux' : !vu.minorite.length ? 'Unanimité' : `La majorité a tranché, ${Math.max(vu.a.length, vu.b.length)} contre ${vu.minorite.length}`;
    if (m.mini === 'pourrait') return !vu.elus.length ? 'Personne n’a voté' : vu.elus.length > 3 ? 'Aucun nom ne sort du lot' : `${N(vu.elus)}, évidemment`;
    if (m.mini === 'toimoi') return vu.accord ? `D’accord : c’est ${this.nom(vu.dit[0].qui)}` : `${N(m.duo)} ne sont pas d’accord`;
    if (m.mini === 'thermo') return `${this.nom(m.cible)} se met ${vu.note} sur 10`;
    if (m.mini === 'pipeau') return vu.vrai ? 'C’était vrai' : 'C’était du pipeau';
    return m.choix === 'verite' ? `Vérité, et ${this.nom(m.cible)} a parlé` : vu.valide ? 'Action validée' : 'La table n’est pas convaincue';
  }

  // ---------- joueurs IA ----------
  botRepond(j, cle, dans) {
    this.plusTard(dans * TEMPO, () => this.proteger(() => {
      if (this.cle !== cle || !this.joueur(j.id) || !this.attendu(j.id) || this.m.reps[j.id]) return;
      this.enregistrer(j.id, this.lireReponse(j.id, this.reponseDuBot(j)));
    }));
  }
  reponseDuBot(j) {
    const m = this.m, pile = () => Math.random() < 0.5, autres = m.participants.length - 1, cloche = (c, e) => Math.round(c + (Math.random() + Math.random() + Math.random() - 1.5) * e), borner = (x, max) => Math.max(0, Math.min(max, x)), ose = Math.random() < 0.06;
    if (this.phase === 'verdict') return { valide: Math.random() < 0.7 };
    const r = { moi: m.mini === 'prefere' ? (pile() ? 'a' : 'b') : pile(), n: borner(cloche(autres / 2, autres / 2), autres), table: pile() ? 'a' : 'b', accord: pile(), note: borner(cloche(5.5, 6), 10), vrai: pile(), choix: pile() ? 'action' : 'verite', braise: ose };
    if (m.duo && m.duo.includes(j.id)) r.qui = hasard(m.duo); else r.qui = m.participants[+tirer(Object.fromEntries(m.participants.map((id, i) => [i, m.poids[id]])))];
    return r;
  }

  // ---------- pause, départs, fin ----------
  basculerPause() {
    if (this.pause) { const { reste, suite } = this.pause; this.minuter(reste / 1000 / TEMPO, suite); this.verifierFin(); }
    else if (['annonce', ...JEU].includes(this.phase)) { clearTimeout(this.minuteur); this.pause = { reste: Math.max(1000, this.finA - Date.now()), suite: this.suite }; }
    this.change();
  }
  pret(id) {
    if (!['annonce', 'titre', 'revele'].includes(this.phase) || this.pause || !this.joueur(id)) return;
    this.prets.add(id);
    if (this.humains().filter((j) => j.connecte).every((j) => this.prets.has(j.id))) { clearTimeout(this.minuteur); this.proteger(this.suite); } else this.change();
  }
  sortir(id) {
    const m = this.m, enJeu = JEU.includes(this.phase) && this.phase !== 'revele', vise = m && enJeu && this.role(id) !== 'table' && this.role(id) !== 'regarde';
    super.sortir(id); if (this.m !== m || !m || !JEU.includes(this.phase)) return;
    if (enJeu && this.joueurs.length >= 2) { if (vise) return this.annuler('Un joueur est parti, on change de question.'); m.participants = m.participants.filter((x) => x !== id); delete m.reps[id]; if (m.paris) delete m.paris[id]; for (const k in m.reps) if (m.reps[k].qui === id) delete m.reps[k]; this.verifierFin(); }
  }
  presence(id, oui) { super.presence(id, oui); if (this.m && JEU.includes(this.phase)) this.verifierFin(); }
  prixDeLaSoiree() {
    const l = this.joueurs.filter((j) => j.tz), prix = [], max = (f) => l.reduce((m, j) => (f(j) > (m ? f(m) : 0) ? j : m), null);
    let j = max((x) => x.cuisson); if (j) prix.push({ icone: '🔥', nom: 'Complètement grillé', ids: [j.id], texte: 'le plus exposé de la soirée' });
    j = max((x) => (x.tz.manches > 2 ? x.tz.devine / x.tz.manches : 0)); if (j) prix.push({ icone: '🔮', nom: 'Lit dans les pensées', ids: [j.id], texte: `${(j.tz.devine / j.tz.manches).toFixed(1).replace('.', ',')} points par manche en devinant` });
    j = max((x) => x.tz.bluff); if (j) prix.push({ icone: '🪈', nom: 'Joueur de pipeau', ids: [j.id], texte: 'a embobiné la table' });
    j = max((x) => x.tz.elu - 1); if (j) prix.push({ icone: '👉', nom: 'Coupable idéal', ids: [j.id], texte: `désigné ${j.tz.elu} fois` });
    const d = Object.values(this.duos || {}).filter((x) => x.n >= 3 && x.ids.every((i) => this.joueur(i)) && x.ok * 3 >= x.n * 2).sort((x, y) => y.ok / y.n - x.ok / x.n || y.n - x.n)[0]; if (d && this.joueurs.length > 2) prix.push({ icone: '💞', nom: 'Âmes sœurs', ids: d.ids, texte: `mêmes goûts ${d.ok} fois sur ${d.n}` });
    return prix.slice(0, 4);
  }
  finir() {
    if (['attente', 'fin'].includes(this.phase)) return;
    clearTimeout(this.minuteur); this.m = null; this.verres = []; this.evenements = [];
    const places = classer(Object.fromEntries(this.joueurs.map((j) => [j.id, j.pos]))); this.prix = this.prixDeLaSoiree();
    this.classement = [...this.joueurs].sort((a, b) => places[a.id] - places[b.id]).map((j) => {
      const place = places[j.id], n = j.tz.manches, moy = n ? j.tz.devine / n : 0, l = !n ? 'arrivé juste à temps pour les cendres' : moy >= 2.6 ? 'connaît cette table par cœur' : moy >= 1.8 ? 'devine plutôt bien les autres' : 'a encore des choses à apprendre sur ses amis';
      // L'historique ne garde que cette phrase : aucune réponse, aucun aveu n'est enregistré.
      if (!j.bot) { j.profil.parties++; if (place === 1) j.profil.victoires++; j.profil.journal.unshift({ quand: Date.now(), texte: l, jeu: this.jeu }); j.profil.journal.length = Math.min(20, j.profil.journal.length); }
      return { id: j.id, nom: j.nom, emoji: j.emoji, couleur: j.couleur, bot: j.bot, pos: j.pos, place, lecon: l };
    });
    this.pf.bete.parties++; this.sauver();
    this.partieId = this.pf.db.enregistrerPartie({ jeu: this.jeu, debut: this.debut, manches: Math.max(0, this.manche), regles: [], classement: this.classement });
    const g = this.classement.filter((c) => c.place === 1); this.parole = `${liste(g.map((c) => c.nom))} ${g.length > 1 ? 'gagnent' : 'gagne'} la soirée`;
    this.allerA('fin', 900, this.fermer);
  }
  rejouer() { if (this.phase === 'fin') { this.prix = null; this.m = null; for (const j of this.joueurs) { j.accord = false; j.cuisson = 0; j.grils = 0; } if (this.toz.sexe && this.joueur(this.hote)) this.joueur(this.hote).accord = true; } super.rejouer(); }

  // ---------- ce que voient les écrans ----------
  momentsReaction() { return ['revele', 'fin']; }
  vue(id) {
    const moi = this.joueur(id), m = this.m, ouverte = m && this.phase !== 'titre', h = this.humains(), chaud = Math.max(3, (this.total || 18) * 0.42), role = moi && m ? this.role(id) : null;
    return {
      id: this.id, jeu: this.jeu, nomJeu: JEUX.toz.nom, phase: this.phase, cle: this.cle || 0, hote: this.hote, options: this.options,
      toz: { ...this.toz, accords: h.filter((j) => j.accord === true && j.majeur).length, humains: h.length, ouvert: this.sexeOuvert(), jouables: this.jouables(), questions: compter() },
      reste: this.pause ? this.pause.reste : this.finA ? Math.max(0, this.finA - Date.now()) : null, pause: !!this.pause, manche: this.manche, total: this.total || 0, parole: this.parole,
      humeur: ['annonce', ...JEU].includes(this.phase) ? 'plateau' : null, lecture: this.lecture(), verres: this.verres, offre: null, plafond: this.plafond(), regles: [], evenements: [], prix: this.phase === 'fin' ? this.prix : null, classement: this.phase === 'fin' ? this.classement : null,
      joueurs: this.joueurs.map((j) => ({ id: j.id, nom: j.nom, emoji: j.emoji, couleur: j.couleur, bot: j.bot, pos: j.pos, connecte: j.connecte, portrait: portrait(j.profil).titre, gorgees: j.gorgees, trinque: this.trinque(j), pret: !!(this.prets && this.prets.has(j.id)), repondu: !!(m && ['reponse', 'verdict'].includes(this.phase) && m.reps[j.id]), attendu: !!(m && this.attendu(j.id)), cuisson: Math.round(Math.min(1, (j.cuisson || 0) / chaud) * 100) / 100 })),
      m: m ? { mini: m.mini, nom: MINIS[m.mini].nom, icone: MINIS[m.mini].icone, regle: MINIS[m.mini].regle, cible: m.cible, duo: m.duo, participants: m.participants, paquet: ouverte ? m.paquet : null, q: ouverte && m.q ? { ...m.q, id: undefined } : null, choix: this.phase === 'reponse' ? null : m.choix, res: this.phase === 'revele' ? m.res : null } : null,
      moi: moi ? { id, role, accord: moi.accord === true, majeur: !!moi.majeur, braises: moi.braises || 0, attendu: !!(m && this.attendu(id)), mot: this.phase === 'revele' ? m.mots[id] || null : null, rep: m && ['reponse', 'verdict'].includes(this.phase) ? m.reps[id] || null : null, consigne: m && m.mini === 'pipeau' && m.cible === id && this.phase === 'parle' ? (m.vrai ? 'vrai' : 'pipeau') : null } : null,
      info: this.info || null, resultat: null,
    };
  }
  lecture() {
    const m = this.m, q = m && m.q, nom = m && m.cible ? this.nom(m.cible) : '';
    if (this.phase === 'annonce') return 'Grillé ! ' + JEUX.toz.regle;
    if (this.phase === 'titre') return `${MINIS[m.mini].nom}. ${MINIS[m.mini].regle}`;
    if (this.phase === 'verdict') return 'Alors, on valide ?';
    if (this.phase === 'parle') return `${nom}, ${m.mini === 'av' ? (m.choix === 'action' ? 'action' : 'vérité') + '. ' : 'à toi de raconter. '}${q.texte}`;
    if (this.phase === 'reponse') return m.mini === 'prefere' ? `Tu préfères : ${q.a}, ou ${q.b} ?` : m.mini === 'av' ? `${nom}, action ou vérité ?` : m.mini === 'pipeau' ? 'Vrai, ou pipeau ?' : m.mini === 'thermo' ? `${nom}, de 0 à 10. ${q.texte}.` : m.mini === 'toimoi' ? `${liste(m.duo.map((i) => this.nom(i)))}. ${q.texte}` : q.texte;
    if (this.phase === 'revele') { const b = this.verres.filter((v) => v.boit).map((v) => `${this.nom(v.id)} boit ${v.texte}`); return m.res.titre + '.' + (b.length && b.length <= 3 ? ` ${liste(b)}.` : ''); }
    if (this.phase === 'fin') return this.parole + '.';
    return this.phase === 'attente' ? null : '';
  }
}

JEUX.toz = {
  section: 'questions', nom: 'Grillé !', accroche: `Je n’ai jamais, Tu préfères, Qui pourrait… Sept mini-jeux autour du feu et plus de ${Math.floor(compter() / 50) * 50} questions, du plus tranquille au plus chaud. On gagne en devinant ses amis.`, duree: 'De 2 à 12, 10 à 30 min', min: 2, familles: [], musique: 'tropical', classe: Toz.prototype,
  regle: 'Réponds pour toi, puis devine les autres : c’est ce qui rapporte des points. Tu peux toujours passer une question.',
};
