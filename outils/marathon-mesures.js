// Mesure le Marathon : des centaines de séries entières jouées en accéléré, sans réseau, par des joueurs de force égale.
// node outils/marathon-mesures.js [parties] [joueurs] [longueur]
process.env.PARTY_TEMPO = '0.0002';
const { DEFIS } = await import('../lib/defis.js'), { beteVierge } = await import('../lib/bete.js'), { profilVierge } = await import('../lib/memoire.js'), { Salon } = await import('../lib/salon.js'), { classer } = await import('../lib/salon.js');
for (const jeu of ['evasion', 'zombies', 'ascenseur', 'marathon']) await import(`../lib/${jeu}.js`);
const [N = 60, J = 4, longueur = 'e20'] = process.argv.slice(2), H = (t) => t[Math.floor(Math.random() * t.length)], rien = () => {};
const moyenne = (t) => t.reduce((a, b) => a + b, 0) / (t.length || 1), ecart = (t) => Math.sqrt(moyenne(t.map((x) => (x - moyenne(t)) ** 2)));
const gains = {}, joker = [], G = { series: 0, meneurAvantFinale: 0, meneurMiParcours: 0, ecartFin: [], epreuves: 0, gorgees: [], max: 0, verres: 0, formats: {} };

export function serie({ joueurs = +J, serie: reglages = {}, options = {}, surEtat = rien, surCree = rien, surFin = rien, humains = true, joker: miser = 0.3 } = {}) {
  return new Promise((fini) => {
    let s = null, prevu = false, faits = new Set();
    const pf = { bete: beteVierge(), salons: new Map(), flux: new Set(), evenement: rien, trame: rien, fermerSalon: rien, diffuser: () => { if (!prevu) { prevu = true; setImmediate(() => { prevu = false; jouer(); }); } }, db: { reglage: () => null, memoriser: rien, enregistrerPartie: () => 1 }, ia: { preparer: rien, inventer: rien, bilan: rien } };
    const j = (id) => ({ id, pseudo: 'J' + id, emoji: '🦊', couleur: '#fff', memoire: profilVierge(), majeur: true, boit: true, limite: 1 });
    s = new Salon('x', pf, j(1)); if (humains) for (let i = 2; i <= joueurs; i++) s.entrer(j(i)); else for (let i = 2; i <= Math.min(joueurs, 6); i++) s.ajouterBot(null);
    s.regler({ jeu: 'marathon' }); s.regler({ ...options, serie: { longueur, ...reglages } });
    if (reglages.jeux) s.reglages.jeux = reglages.jeux;
    const une = (k, f) => { k = (s.enfant || s).cle + k; if (!faits.has(k)) { faits.add(k); f(); } };
    function jouer() {
      const e = s.enfant || s; surEtat(s);
      if (s.phase === 'fin') { if (fini) { clearTimeout(s.minuteur); surFin(s); fini(s); fini = null; } return; }
      if (['programme', 'etape', 'bilan', 'intro', 'manche', 'resultat', 'annonce'].includes(e.phase)) {
        if (e.phase === 'intro' && s.miseOuverte()) for (const x of s.humains()) une('m' + x.id, () => { if (Math.random() < miser) s.miser(x.id); });
        if (e.phase === 'resultat' && s.offre && !s.offre.cible) s.offrir(s.offre.id, H(s.joueurs.filter((x) => x.id !== s.offre.id)).id);
        for (const x of s.humains()) une('ok' + x.id, () => setImmediate(() => s.pret(x.id)));
      }
      if (e.phase === 'defi') { const D = DEFIS[s.defi.fam], a = s.arene(); for (const x of a.joueurs) if (!x.bot && !s.defi.reps[x.id]) { if (D.botGeste) une('g' + x.id + Math.random(), () => D.botGeste(a, s.defi.d, x)); if (!D.attend || D.attend(s.defi.d, x.id)) { try { let r = D.bot(x, s.defi.d, a); une('b' + x.id + s.defi.d.public.etape, () => setImmediate(() => { const f = s.defi; if (f && f.fam === 'boss') D.geste(a, f.d, x.id, r = { n: 11 + Math.floor(Math.random() * 6) }); if (s.repondre(x.id, r) && f.reps[x.id]) f.reps[x.id].t = 1500 + Math.random() * 8000; })); } catch { /* rien à répondre */ } } } }
    }
    surCree(s); s.demarrer();
  });
}
if (process.argv[1] && process.argv[1].endsWith('marathon-mesures.js')) {
  const une = () => { let vu = 0, r80 = null, r50 = null; return serie({ options: { alcool: true }, surEtat(s) {
    if (s.phase !== 'resultat' || s.faites === vu) return; vu = s.faites; G.epreuves++;
    const f = s.defi, L = Object.values(s.resultat.lignes); G.formats[f.format] = (G.formats[f.format] || 0) + 1; (gains[f.fam] ||= []).push(...L.map((l) => l.base));
    for (const j of s.joueurs) { const l = s.resultat.lignes[j.id]; if (l.joker) joker.push(l.gain / (s.finale ? 2 : 1) - l.base); }
    const b = s.but().epreuves, tete = () => { const r = s.rangs(); return s.joueurs.filter((j) => r[j.id] === 1).map((j) => j.id); };
    if (s.faites === Math.round(b * 0.8)) r80 = tete(); if (s.faites === Math.round(b * 0.5)) r50 = tete();
  }, surFin(s) { const r = classer(Object.fromEntries(s.joueurs.map((j) => [j.id, j.pos]))), g = s.joueurs.filter((j) => r[j.id] === 1).map((j) => j.id), part = (t) => t.filter((i) => g.includes(i)).length / t.length; G.series++; G.meneurAvantFinale += part(r80); G.meneurMiParcours += part(r50); const p = s.joueurs.map((j) => j.pos); G.ecartFin.push(Math.max(...p) - Math.min(...p)); G.gorgees.push(...s.joueurs.map((j) => j.gorgees)); } }); };
  for (let i = 0; i < +N; i += 20) await Promise.all(Array.from({ length: Math.min(20, N - i) }, une));
  console.log(`${G.series} séries de ${longueur}, ${J} joueurs de force égale, ${G.epreuves} épreuves`, G.formats);
  console.table(Object.fromEntries(Object.entries(gains).sort((a, b) => moyenne(b[1]) - moyenne(a[1])).map(([k, t]) => [k, { classé: DEFIS[k].perf ? 'oui' : 'non', 'gain moyen': +moyenne(t).toFixed(2), dispersion: +ecart(t).toFixed(2), joueurs: t.length }])));
  console.log('Joker posé au hasard, gain net moyen :', moyenne(joker).toFixed(2), '±', (2 * ecart(joker) / Math.sqrt(joker.length)).toFixed(2), `(${joker.length} jokers)`);
  console.log('Le meneur à mi-parcours gagne', Math.round(G.meneurMiParcours / G.series * 100), '% des séries ; le meneur avant la finale,', Math.round(G.meneurAvantFinale / G.series * 100), '%');
  console.log('Écart final entre premier et dernier :', moyenne(G.ecartFin).toFixed(1), 'points. Gorgées par joueur :', moyenne(G.gorgees).toFixed(1), ', au plus', Math.max(...G.gorgees));
  process.exit();
}
