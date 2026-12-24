// Mesure chaque mini-jeu, joué des milliers de fois par des joueurs simulés : cases gagnées en moyenne, dispersion, pénalités, réussite en solo, régularité du classement et durée réelle.
// node outils/defis-mesures.js [joueurs] [essais]
const { Salon } = await import('../lib/salon.js'), { DEFIS } = await import('../lib/defis.js'), { beteVierge } = await import('../lib/bete.js'), { profilVierge } = await import('../lib/memoire.js');
const [N = 4, K = 1500] = process.argv.slice(2).map(Number), rien = () => {}, moy = (t) => t.reduce((a, b) => a + b, 0) / (t.length || 1), ec = (t) => Math.sqrt(moy(t.map((x) => (x - moy(t)) ** 2)));
const VALEUR = { carte: 2.5, bouclier: 2 }; // en cases, voir equilibre.js
function essai(fam, format, alcool) {
  const D = DEFIS[fam], pf = { bete: beteVierge(), diffuser: rien, evenement: rien, fermerSalon: rien, ia: { preparer: rien, inventer: rien, bilan: rien }, db: { memoriser: rien, reglage: () => null, enregistrerPartie: () => 1 } };
  const s = new Salon('x', pf, { id: 1, pseudo: 'A', emoji: 'a', couleur: '#fff', memoire: profilVierge(), limite: 1, majeur: true, boit: true }); for (let i = 2; i <= N; i++) s.entrer({ id: i, pseudo: 'J' + i, emoji: 'a', couleur: '#fff', memoire: profilVierge(), limite: 1, majeur: true, boit: true });
  // Le joueur 1 est plus habile que les autres : on regarde s'il gagne plus souvent.
  for (const j of s.joueurs) for (const t in j.profil.traits) j.profil.traits[t] = { v: ['audace', 'loyaute', 'sincerite', 'mystere', 'popularite'].includes(t) ? Math.random() : j.id === 1 ? 0.8 : 0.45, n: 5 };
  Object.assign(s, { minuter: rien, nbCases: 1000, plateau: [], manche: 1, actif: 2, options: { ...s.options, alcool } }); for (const j of s.joueurs) j.pos = 100;
  const tous = s.joueurs.map((j) => j.id), P = format === 'solo' ? [1 + Math.floor(Math.random() * N)] : format === 'duel' ? [1, 2] : tous, total = format === 'solo' ? 1 : D.manches || 1;
  s.defi = { fam, format, participants: P, equipes: format === 'equipes' ? [tous.filter((i) => i % 2), tous.filter((i) => i % 2 === 0)] : null, total, manche: 1, cumul: {}, paris: {}, plaisir: {}, reps: {}, cotes: Object.fromEntries(tous.map((i) => [i, 2])) };
  for (let m = 1; m <= total; m++) {
    const f = s.defi; f.manche = m; f.reps = {}; f.d = D.creer(s.arene(), s.joueur(P[0])); s.phase = 'defi';
    if (f.d.horloge !== undefined) for (f.d.horloge = 0; f.d.horloge < f.d.public.secondes; f.d.horloge += 0.2) for (const j of s.joueursDuDefi()) D.botGeste(s.arene(), f.d, j); // l'île se dispute en temps réel : on avance son horloge à la main
    for (let tour = 0; tour < 3; tour++) for (const j of s.joueursDuDefi()) {
      if (D.botGeste) for (let i = 0; i < 4; i++) D.botGeste(s.arene(), f.d, j);
      if (fam === 'bombe' || f.reps[j.id] || (D.attend && !D.attend(f.d, j.id))) continue; const r = D.lire(D.bot(j, f.d, s.arene()), f.d, j.id, s.arene()); if (r) { f.reps[j.id] = { ...r, t: 2000 + Math.random() * 7000 }; if (D.recu) D.recu(s.arene(), f.d, j.id, r); }
    }
    if (D.etape2) { f.etape = 2; f.avant = f.reps; if (D.etape2(s.arene(), f.d, f.reps)) { f.reps = {}; for (const j of s.joueursDuDefi()) { const r = D.lire(D.bot(j, f.d, s.arene()), f.d, j.id, s.arene()); if (r) f.reps[j.id] = { ...r, t: 5000 }; } } }
    s.juger();
  }
  const L = s.resultat.lignes; return P.map((i) => ({ id: i, gain: L[i].gain + (L[i].carte && !L[i].surprise ? VALEUR.carte : 0) + (L[i].bouclier ? VALEUR.bouclier : 0), ok: L[i].objectif === undefined ? L[i].ok : L[i].objectif, penalite: L[i].penalite || 0, place: L[i].place }));
}
// Durée : lecture de la consigne, décompte et temps de jeu au plus (la plupart finissent avant).
function duree(fam) { const D = DEFIS[fam], c = typeof D.consigne === 'function' ? D.consigne({}) : D.consigne, d = typeof D.duree === 'function' ? 24 : D.duree; return Math.round(Math.max(6, 3 + c.length / 15) * 1.3 * (D.direct ? 0.5 : 1) + (D.manches || 1) * (d + (D.synchro ? 3 : 0)) + ((D.manches || 1) - 1) * 8 + (D.duree2 || 0)); }
const T = {}, vieux = !DEFIS.clic;
for (const fam in DEFIS) {
  const D = DEFIS[fam]; if ((D.min || 2) > N) continue; const R = Array.from({ length: K }, () => essai(fam, D.formats ? 'tous' : D.collectif ? 'collectif' : 'tous', fam === 'jamais' && Math.random() < 0.5)), g = R.flat();
  const solo = D.formats && D.formats.includes('solo') ? moy(Array.from({ length: K }, () => +essai(fam, 'solo')[0].ok)) : null;
  T[D.nom] = { 'cases par joueur': +moy(g.map((x) => x.gain)).toFixed(2), 'écart type': +ec(g.map((x) => x.gain)).toFixed(1), pénalités: +moy(g.map((x) => x.penalite)).toFixed(2), 'objectif battu': +moy(g.map((x) => +x.ok)).toFixed(2), 'réussite solo': solo === null ? '' : +solo.toFixed(2), 'le plus habile gagne': D.perf ? +moy(R.map((r) => +(r[0].place === 1))).toFixed(2) : '', manches: D.manches || 1, 'durée max (s)': duree(fam) };
}
console.table(T); process.exit();
