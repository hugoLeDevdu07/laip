// Les dix voix naturelles, installées d'un clic : le modèle est pris chez son éditeur, vérifié, puis rangé dans le dossier des données.
// LAIP ne le redistribue pas : sa licence (OpenRAIL-M) lie directement la personne qui le télécharge à Supertone. Voir docs/DEVELOPPEMENT.md, « Voix ».
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, openSync, writeSync, closeSync, renameSync, rmSync } from 'node:fs';
import { join } from 'node:path';

export const MODELE = 'sherpa-onnx-supertonic-3-tts-int8-2026-05-11';
export const ARCHIVE = { url: `https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/${MODELE}.tar.bz2`, taille: 128774318, sha256: '82fa96f91c4ef8abaae3a14a3f4153facf88bed821d1f7331cec2700f432c427' };

// Le tar de Windows (depuis 2018) et celui du Mac lisent le bz2 seuls ; celui de Linux appelle bzip2.
const tar = () => (process.platform === 'win32' ? join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe') : 'tar');
const deballer = (f, vers) => new Promise((oui, non) => execFile(tar(), ['-xjf', f, '-C', vers], { windowsHide: true }, (e) => (e ? non(new Error('Les voix n’ont pas pu être décompressées. Sous Linux, installe « bzip2 », puis réessaie.')) : oui())));

// Télécharge et pose le modèle dans dossier/MODELE. avance(part) : de 0 à 1. Rien n'apparaît sous son vrai nom avant d'être complet et vérifié.
export async function poserModele(dossier, avance = () => {}, archive = ARCHIVE, silence = 30000) {
  const cours = join(dossier, 'en-cours'), f = join(cours, 'modele.tar.bz2'); rmSync(cours, { recursive: true, force: true }); mkdirSync(cours, { recursive: true });
  const stop = new AbortController(); let garde; const veiller = () => { clearTimeout(garde); garde = setTimeout(() => stop.abort(), silence); }; // un Wi-Fi coupé ne laisse pas la barre figée
  try {
    const somme = createHash('sha256'), fichier = openSync(f, 'w'); let n = 0;
    try {
      veiller(); const r = await fetch(archive.url, { signal: stop.signal }); if (!r.ok) throw new Error('réponse ' + r.status);
      for await (const m of r.body) { veiller(); n += m.length; if (n > archive.taille) throw new Error('trop long'); somme.update(m); writeSync(fichier, m); avance(n / archive.taille); }
    } catch (e) { console.log('Voix : téléchargement arrêté,', String(e.message || e)); throw new Error(e.code === 'ENOSPC' ? 'Il n’y a plus assez de place sur le disque.' : 'Le téléchargement s’est arrêté. Vérifie la connexion à Internet de l’ordinateur, puis réessaie.'); } finally { clearTimeout(garde); closeSync(fichier); }
    if (somme.digest('hex') !== archive.sha256) throw new Error('Le fichier reçu n’est pas le bon. Réessaie.');
    await deballer(f, cours); if (!existsSync(join(cours, MODELE, 'voice.bin'))) throw new Error('Le fichier reçu est incomplet. Réessaie.');
    rmSync(join(dossier, MODELE), { recursive: true, force: true }); renameSync(join(cours, MODELE), join(dossier, MODELE)); return join(dossier, MODELE);
  } finally { rmSync(cours, { recursive: true, force: true }); }
}
