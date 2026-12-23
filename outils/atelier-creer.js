// Fabrique un vrai jeu de bout en bout avec Claude, hors de LAIP, et garde tout : code, images, durées, défauts trouvés.
// node outils/atelier-creer.js <style> <ambiance> "<la demande>" <dossier de sortie> ["<une retouche>"]
// node outils/atelier-creer.js reprendre <dossier d'un jeu déjà rendu> "<une retouche>" <dossier de sortie>
// Chaque création passe par l'abonnement de la personne connectée à Claude Code : 4 à 8 appels.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { creerIA } from '../lib/ia.js';
import { garderImages, ouvrirBanc } from './atelier-banc.js';

const args = process.argv.slice(2), reprise = args[0] === 'reprendre' ? args[1] : null, [style, ambiance, demande, sortie, retouche] = reprise ? [null, null, null, args[3], args[2]] : args; if (!sortie) { console.log('node outils/atelier-creer.js <style> <ambiance> "<demande>" <dossier> ["<retouche>"]'); process.exit(2); }
const { a, fermer } = await ouvrirBanc(creerIA, reprise), moi = { id: 1, pseudo: 'Essai', emoji: '🦊' }, t0 = Date.now(), min = () => ((Date.now() - t0) / 60000).toFixed(1).padStart(5) + ' min ';
const id = reprise ? JSON.parse(readFileSync(join(reprise, 'jeu.json'), 'utf8')).id : a.agir(moi, { quoi: 'creer', demande, style, ambiance }).id, fiche = () => a.vue(1).miens.find((j) => j.id === id);
let vu = 0, reste = !!retouche;
for (;;) {
  const j = fiche(); for (const e of (j.etapes || []).filter((x) => x.t > vu)) { vu = e.t; console.log(min() + e.texte); }
  if (j.etat === 'echec') { console.log(min() + 'ÉCHEC : ' + j.echec); console.log('Appels : ' + (a.dossierDe(id).durees || []).map((x) => x.s + ' s ' + x.effort).join(', ')); break; }
  if (j.etat === 'questions') { console.log(min() + 'Questions : ' + j.questions.map((q) => q.question + ' → ' + q.choix[0]).join(' | ')); a.agir(moi, { quoi: 'repondre', id, reponses: [] }); }
  if (j.etat === 'essai') { if (!reste) { if (j.echec) console.log(min() + 'RETOUCHE RATÉE, version d’avant gardée : ' + j.echec); break; } reste = false; console.log(min() + 'Retouche : ' + retouche); a.agir(moi, { quoi: 'modifier', id, demande: retouche }); }
  await new Promise((o) => setTimeout(o, 500));
}
const j = fiche(); mkdirSync(sortie, { recursive: true });
if (j.version) {
  const c = a.code(id), d = a.dossierDe(id), r = await a.simuler(d, c); console.log(`\n${j.icone} ${j.nom} : ${j.accroche}\n${j.regles.map((x) => '- ' + x).join('\n')}\n${j.equilibre}\n${r.mesures}\nAppels à Claude : ${d.appels}, ${(d.durees || []).map((x) => x.s + ' s ' + x.effort).join(', ')}`);
  console.log('Défauts trouvés et corrigés en route :\n' + ((d.journal || []).map((x) => '- ' + x).join('\n') || 'aucun')); console.log('Défauts restants : ' + (r.erreurs.join(' | ') || 'aucun')); if ((d.refus || []).length) console.log('Copies refusées : ' + d.refus.map((x) => x.raison).join(' | '));
  for (const [f, x] of [['logique.js', c.logique], ['ecran.js', c.ecran], ['style.css', c.css], ['jeu.json', JSON.stringify(d, null, 1)]]) writeFileSync(join(sortie, f), x || ''); garderImages(sortie, 'image', r.images);
}
await fermer(); process.exit(j.version ? 0 : 1);
