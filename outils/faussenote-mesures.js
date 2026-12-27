// L'équilibre de Fausse Note : combien trouvent, et ce que rapporte chaque rôle, de 3 à 12 joueurs. Le même moteur que la partie, joué par ses propres joueurs IA.
//   node outils/faussenote-mesures.js [bals]
// finesse : l'oreille de la table, de 0 (distraite) à 1 (fine). force : à quel point les fausses notes sont nombreuses, de 0 à 1.
import { pathToFileURL } from 'node:url';
import { Bal, regler } from '../lib/faussenote-bal.js';

const F = globalThis.FausseNote, AIRS = Object.keys(F.AIRS), f2 = (x) => Math.round(x * 100) / 100;
export function bal(n, { finesse = 0.5, ruse = 0.5, force = 0.5, sp = null, pas = 0.25, air = AIRS[Math.floor(Math.random() * AIRS.length)] } = {}) {
  const ids = Array.from({ length: n }, (_, i) => 'j' + i), coupables = sp === 'duo' ? ['j0', 'j1'] : ['j0'];
  const b = new Bal({ joueurs: ids.map((id) => ({ id, ia: true, finesse, ruse })), coupables, air, force, sp, graine: Math.floor(Math.random() * 1e9) });
  for (let t = 0; !b.fini; t += pas) b.pas(t);
  const accuse = Object.fromEntries(ids.map((id) => [id, b.accuser(id)])); return { b, accuse, ...b.points(accuse) };
}
export function mesurer(n, options = {}, bals = 400) {
  const s = { justes: 0, chasseurs: 0, chasseur: 0, faux: 0, nFaux: 0, flair: 0, maison: 0, demasque: 0 };
  for (let i = 0; i < bals; i++) {
    const r = bal(n, options); s.justes += r.justes; s.chasseurs += r.chasseurs; s.demasque += r.justes * 2 > r.chasseurs;
    for (const id in r.lignes) { const l = r.lignes[id]; if (l.role === 'faux') { s.faux += l.points; s.nFaux++; s.maison += r.b.partFausse(id); } else { s.chasseur += l.points; s.flair += l.flair; } }
  }
  return { trouvent: f2(s.justes / s.chasseurs), chasseur: f2(s.chasseur / s.chasseurs), flair: f2(s.flair / s.chasseurs), faux: s.nFaux ? f2(s.faux / s.nFaux) : null, demasque: f2(s.demasque / bals), maison: s.nFaux ? f2(s.maison / s.nFaux) : null };
}
// La force où la moitié de la table trouve : celle vers laquelle le jeu se règle tout seul.
export function equilibre(n, options = {}, bals = 1500) { let force = 0.5, somme = 0, k = 0; for (let i = 0; i < bals; i++) { const r = bal(n, { ...options, force }); force = regler(force, r.justes, r.chasseurs); if (i > 60) { somme += force; k++; } } return f2(somme / k); }

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const N = +process.argv[2] || 400, dit = (nom, o, L = [3, 4, 5, 6, 8, 10, 12]) => { console.log('\n' + nom); for (const n of L) console.log(String(n).padStart(3), JSON.stringify(mesurer(n, o, N))); };
  dit('Table normale', {}); dit('Oreilles fines, fausses notes criantes', { finesse: 0.9, force: 1 }); dit('Oreilles dures, fausses notes rares', { finesse: 0.2, force: 0 });
  dit('Deux fausses notes', { sp: 'duo' }, [7, 8, 10, 12]); dit('Le somnambule', { sp: 'somnambule' }); dit('L’emballement', { sp: 'emballement' }, [4, 8]);
}
