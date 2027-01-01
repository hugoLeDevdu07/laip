// Mesure La Bête sur des centaines de parties entières jouées en accéléré : attaques, défi spécial, pénalités, durée.
// node outils/bete-mesures.js [parties] [joueurs] [court|normal|long]
process.env.PARTY_TEMPO = '0.002';
const { Salon } = await import('../lib/salon.js'), { DEFIS } = await import('../lib/defis.js'), { beteVierge } = await import('../lib/bete.js'), { profilVierge } = await import('../lib/memoire.js');
const [N = 100, J = 4, duree = 'court'] = process.argv.slice(2), H = (t) => t[Math.floor(Math.random() * t.length)];
function partie(corse) {
  return new Promise((fini) => {
    const M = { tours: 0, attaques: 0, pieges: 0, reussis: 0, verres: [], refus: 0, max: 0, avant: 0, vu: 0, gainPiege: 0, distance: 0, formats: {} }; let s = null, faits = new Set(), prevu = false;
    const rien = () => {}, pf = { bete: beteVierge(), salons: new Map(), flux: new Set(), evenement: rien, fermerSalon: rien, diffuser: () => { if (!prevu) { prevu = true; setImmediate(() => { prevu = false; jouer(); }); } }, db: { reglage: () => null, memoriser: rien, enregistrerPartie: () => 1 }, ia: { preparer: rien, inventer: rien, bilan: rien } };
    const j = (id) => ({ id, pseudo: 'J' + id, emoji: '🦊', couleur: '#fff', memoire: profilVierge(), majeur: true, boit: true, limite: 1 });
    s = new Salon('x', pf, j(1)); for (let i = 2; i <= +J; i++) s.entrer(j(i));
    s.regler({ duree, alcool: true, corse });
    const une = (k, f) => { k = s.cle + k; if (!faits.has(k)) { faits.add(k); f(); } };
    function jouer() {
      for (const v of s.verres) if (v.n > M.vu) { M.vu = v.n; M.verres.push(v.nombre); M.max = Math.max(M.max, v.nombre); }
      if (s.phase === 'tour') { une('t', () => { M.tours++; }); une('d', () => setTimeout(() => s.lancer(s.actif, H(['sage', 'normal', 'normal', 'fou'])), 1)); }
      if (s.phase === 'de') une('p', () => { if (s.piege) M.pieges++; });
      if (s.defi && ['intro', 'depart', 'defi'].includes(s.phase) && M.formatVu !== s.manche) { M.formatVu = s.manche; const d = s.defi, k = d.piege ? 'griffes de la Bête' : d.fam === 'boss' ? 'contre la Bête' : d.fam === 'gage' ? 'gage' : d.format; M.formats[k] = (M.formats[k] || 0) + 1; }
      if (['intro', 'manche', 'evenement', 'regle', 'resultat'].includes(s.phase)) {
        if (s.phase === 'resultat') { une('r', () => { if (s.defi.piege) { const l = s.resultat.lignes[s.defi.participants[0]]; if (l.ok) M.reussis++; M.gainPiege += l.gain; } }); if (s.offre && !s.offre.cible) s.offrir(s.offre.id, H(s.joueurs.filter((x) => x.id !== s.offre.id)).id); }
        for (const x of s.joueurs) une('ok' + x.id, () => setImmediate(() => s.pret(x.id)));
      }
      if (s.phase === 'mutation') for (const x of s.joueurs) une('v' + x.id, () => setImmediate(() => s.voter(x.id, H([0, 1]))));
      if (s.phase === 'defi') { const D = DEFIS[s.defi.fam], a = s.arene(); for (const x of a.joueurs) if (!s.defi.reps[x.id]) { if (D.botGeste) une('g' + x.id + Math.random(), () => D.botGeste(a, s.defi.d, x)); if (!D.attend || D.attend(s.defi.d, x.id)) { try { const r = D.bot(x, s.defi.d, a); une('b' + x.id, () => setImmediate(() => s.repondre(x.id, r))); } catch { /* rien à répondre */ } } } }
      if (s.phase === 'fin' && fini) { clearTimeout(s.minuteur); const t = s.joueurs.map((x) => x.gorgees), p = s.joueurs.map((x) => x.pos).sort((a, b) => b - a); M.gorgees = t; M.ecart = p[0] - p[p.length - 1]; fini(M); fini = null; }
    }
    s.demarrer();
  });
}
const m = (t) => t.reduce((a, b) => a + b, 0) / (t.length || 1), q = (t, p) => [...t].sort((a, b) => a - b)[Math.floor(t.length * p)];
export async function mesurer(corse, n) {
  const R = []; for (let i = 0; i < n; i += 25) R.push(...await Promise.all(Array.from({ length: Math.min(25, n - i) }, () => partie(corse))));
  const som = (k) => R.reduce((a, r) => a + r[k], 0), g = R.flatMap((r) => r.gorgees);
  const F = {}; for (const r of R) for (const k in r.formats) F[k] = (F[k] || 0) + r.formats[k]; const joues = Object.values(F).reduce((a, b) => a + b, 0);
  return { mode: corse ? 'corsé' : 'normal', tours: m(R.map((r) => r.tours)).toFixed(1), 'pièges par tour': (som('pieges') / som('tours')).toFixed(3), 'pièges par partie': (som('pieges') / n).toFixed(1), 'réussite au piège': (som('reussis') / som('pieges')).toFixed(2), 'gain moyen au piège': (som('gainPiege') / som('pieges')).toFixed(2), 'pénalités par joueur': (R.flatMap((r) => r.verres).length / n / J).toFixed(1), 'gorgées par joueur': m(g).toFixed(1), médiane: q(g, 0.5), 'neuf sur dix sous': q(g, 0.9), max: Math.max(...g), 'max d’un coup': Math.max(...R.map((r) => r.max)), ...Object.fromEntries(Object.entries(F).sort((a, b) => b[1] - a[1]).map(([k, n]) => ['format : ' + k, (100 * n / joues).toFixed(1) + ' %'])) };
}
console.table([await mesurer(false, +N), await mesurer(true, +N)].reduce((o, r) => { const { mode, ...x } = r; for (const k in x) (o[k] ||= {})[mode] = x[k]; return o; }, {}));
process.exit();
