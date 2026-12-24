// La voix de la Bête, fabriquée sur le PC. Les écrans n'ont qu'à jouer un son : beaucoup de navigateurs
// (Firefox sous Linux, télés) n'ont aucune voix à eux.
// Deux moteurs : Supertonic 3, un modèle local au phrasé naturel et à dix voix, s'il est installé (dossier voix/, ou d'un clic : voix-modele.js) ;
// sinon, ou s'il tombe en panne, la voix française de Windows. Sous Linux et Mac, c'est alors le navigateur qui parle.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ordinaire } from './priorite.js';
import { ARCHIVE, MODELE, poserModele } from './voix-modele.js';

const ICI = dirname(fileURLToPath(import.meta.url));
// Dans l'ordre des voix du modèle. Les prénoms sont inventés.
export const TIMBRES = ['Lise', 'Inès', 'Rose', 'Maya', 'Jeanne', 'Hugues', 'Bastien', 'Marius', 'Théo', 'Octave'].map((nom, v) => ({ v, nom, genre: v < 5 ? 'f' : 'h' }));

// Un seul PowerShell reste ouvert ; le texte lui arrive encodé, jamais comme une commande.
const SCRIPT = `
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$s = New-Object System.Speech.Synthesis.SpeechSynthesizer
$v = $s.GetInstalledVoices() | Where-Object { $_.Enabled -and $_.VoiceInfo.Culture.Name -like 'fr*' } | Select-Object -First 1
if (-not $v) { [Console]::Out.WriteLine('AUCUNE'); exit }
$s.SelectVoice($v.VoiceInfo.Name)
[Console]::Out.WriteLine('PRET')
while ($null -ne ($l = [Console]::In.ReadLine())) {
  $p = $l.Split('|')
  try {
    $s.SetOutputToWaveFile([Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($p[1])))
    $s.SpeakSsml([Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($p[2])))
    $s.SetOutputToNull()
    [Console]::Out.WriteLine('OK|' + $p[0])
  } catch { try { $s.SetOutputToNull() } catch {}; [Console]::Out.WriteLine('NON|' + $p[0]) }
}`;

// ---------- le texte, tel qu'on le prononce ----------
const UNITES = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize', 'dix-sept', 'dix-huit', 'dix-neuf'], DIZAINES = ['', '', 'vingt', 'trente', 'quarante', 'cinquante', 'soixante', 'soixante', 'quatre-vingt', 'quatre-vingt'];
export function enLettres(n) {
  if (n < 20) return UNITES[n];
  if (n < 100) { const d = Math.floor(n / 10), base = d === 7 || d === 9 ? d - 1 : d, r = n - base * 10, dix = DIZAINES[d]; return !r ? (d === 8 ? 'quatre-vingts' : dix) : (r === 1 || r === 11) && d < 8 ? `${dix} et ${UNITES[r]}` : `${dix}-${UNITES[r]}`; }
  if (n < 1000) { const c = Math.floor(n / 100), r = n % 100; return `${c > 1 ? UNITES[c] + ' ' : ''}cent${r ? ' ' + enLettres(r) : c > 1 ? 's' : ''}`; }
  if (n < 1e6) { const m = Math.floor(n / 1000), r = n % 1000; return `${m > 1 ? enLettres(m).replace(/(vingt|cent)s$/, '$1') + ' ' : ''}mille${r ? ' ' + enLettres(r) : ''}`; }
  const M = Math.floor(n / 1e6), r = n % 1e6; return n < 1e9 ? `${enLettres(M)} million${M > 1 ? 's' : ''}${r ? ' ' + enLettres(r) : ''}` : String(n).split('').map((x) => UNITES[+x]).join(' ');
}
export function prononcer(t) {
  return t.replace(/œ/g, 'oe').replace(/Œ/g, 'Oe').replace(/(\d)[\u202f\u00a0 ](?=\d{3}(\D|$))/g, '$1')
    .replace(/\b1ers\b/g, 'premiers').replace(/\b1er\b/g, 'premier').replace(/\b1re\b/g, 'première').replace(/\b2e\b/g, 'deuxième').replace(/\b3e\b/g, 'troisième')
    .replace(/(\d)\s*%/g, '$1 pour cent').replace(/(\d)\s*°/g, '$1 degrés').replace(/(^|\s)\+(?=\d)/g, '$1plus ').replace(/(^|\s)[−-](?=\d)/g, '$1moins ')
    .replace(/\bIA\b/g, 'i a').replace(/\bvs\b/g, 'contre')
    .replace(/(^|[^\d,.])1 (case|carte|manche|gorgée|équipe|minute|seconde|voix|règle)\b/g, '$1une $2')
    .replace(/(\d+)[,.](\d+)/g, (x, a, b) => `${enLettres(+a)} virgule ${b.replace(/^0+(?=\d)/, (z) => 'zéro '.repeat(z.length)).replace(/\d+$/, (y) => enLettres(+y))}`)
    .replace(/\d+/g, (x) => (x.length > 9 ? x.split('').map((c) => UNITES[+c]).join(' ') : enLettres(+x)));
}

const b64 = (t) => Buffer.from(t, 'utf8').toString('base64'), xml = (t) => t.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);
const ECHEC = () => new Error('La voix est occupée.');

// Un moteur : un programme gardé ouvert, une phrase à la fois, une file d'attente où l'on peut renoncer.
function moteur(lancer, ligne, delai, surEtat) {
  const M = { pret: false, ferme: false }, file = []; let p, n = 0, relances = 0, courant = null, reste = '';
  const suivre = () => {
    if (courant || !M.pret) return; const d = file.shift(); if (!d) return; if (d.signal && d.signal.aborted) { d.non(ECHEC()); return suivre(); }
    courant = d; d.n = ++n; d.garde = setTimeout(() => { p.kill(); }, delai); p.stdin.write(ligne(d) + '\n');
  };
  const fini = (ok) => { const d = courant; if (!d) return; courant = null; clearTimeout(d.garde); if (ok) d.oui(); else d.non(new Error('Texte illisible.')); suivre(); };
  function ouvrir() {
    reste = ''; p = lancer(); ordinaire(p.pid); p.stdout.setEncoding('utf8'); p.stdin.on('error', () => {});
    p.stdout.on('data', (d) => { reste += d; const l = reste.split(/\r?\n/); reste = l.pop(); for (const x of l) { if (x === 'PRET') { M.pret = true; surEtat(); suivre(); } const [quoi, id] = x.split('|'); if (courant && +id === courant.n) fini(quoi === 'OK'); } });
    let clos = false; const fin = (c) => { if (clos) return; clos = true; M.pret = false; surEtat(); fini(false); while (file.length) file.shift().non(ECHEC()); if (M.ferme) return; if (c !== 0 && ++relances < 4) setTimeout(ouvrir, 3000).unref(); else { M.mort = true; surEtat(); } };
    p.on('error', () => fin(0)); p.on('exit', fin);
  }
  M.faire = (d) => new Promise((oui, non) => { if (!M.pret || file.length > 8) return non(ECHEC()); file.push({ ...d, oui, non }); suivre(); });
  M.fermer = () => { M.ferme = true; p.kill(); };
  ouvrir(); return M;
}

function dossierModele(donnees) {
  for (const d of [process.env.LAIP_VOIX, donnees && join(donnees, 'voix'), join(ICI, '..', 'voix'), join(ICI, '..', '..', 'voix')]) if (d) for (const x of [d, join(d, MODELE)]) if (existsSync(join(x, 'voice.bin'))) return x;
  return null;
}
export function creerVoix(surEtat = () => {}, donnees = null) {
  const essai = process.env.PARTY_VOIX; // un faux moteur, pour les tests
  const dossier = mkdtempSync(join(tmpdir(), 'laip-voix-')), cache = new Map(), options = { stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true }; let nf = 0;
  const windows = process.platform === 'win32' || essai ? moteur(() => (essai ? spawn(process.execPath, [essai], options) : spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', Buffer.from(SCRIPT, 'utf16le').toString('base64')], options)),
    (d) => `${d.n}|${b64(d.fichier)}|${b64(`<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="fr-FR"><prosody pitch="${d.grave ? 'x-low' : 'default'}" rate="${Math.round((d.debit - 1) * 100) - 4}%">${xml(d.brut)}</prosody></speak>`)}`, 9000, surEtat) : null;
  let naturel = null, pose = null, moteurLa = false; try { createRequire(import.meta.url).resolve('sherpa-onnx-node'); moteurLa = process.env.LAIP_VOIX !== ''; } catch { /* le moteur n'est pas installé : l'autre voix suffira */ }
  function demarrer() {
    const modele = moteurLa && dossierModele(donnees); if (!modele || naturel) return;
    naturel = moteur(() => spawn(process.execPath, [join(ICI, 'voix-enfant.js'), modele], options), (d) => JSON.stringify({ n: d.n, fichier: d.fichier, texte: d.texte, timbre: d.timbre, vitesse: d.debit * 0.96, grave: d.grave }), 25000, surEtat);
  }
  demarrer();
  return {
    get prete() { return !!(naturel && naturel.pret || windows && windows.pret); },
    get naturelle() { return !!(naturel && naturel.pret); },
    // Où en est l'installation des dix voix : { etat, part, erreur }. absente : un clic les installe ; impossible : le moteur manque.
    get pose() { return pose || { etat: naturel ? (naturel.pret ? 'prete' : naturel.mort ? 'impossible' : 'demarre') : moteurLa && donnees ? 'absente' : 'impossible', mo: Math.round(ARCHIVE.taille / 1e6) }; },
    installer(archive) {
      if (naturel || pose && pose.etat === 'cours') return; if (!moteurLa || !donnees) throw new Error('Les voix naturelles ne peuvent pas s’installer sur cet ordinateur.');
      pose = { etat: 'cours', part: 0 }; surEtat();
      return poserModele(join(donnees, 'voix'), (x) => { const part = Math.floor(x * 100); if (pose.part !== part) { pose.part = part; surEtat(); } }, archive)
        .then(() => { pose = null; demarrer(); console.log('Voix : les dix voix naturelles sont installées.'); }, (e) => { console.log('Voix :', e.message); pose = { etat: 'absente', erreur: e.message, mo: Math.round(ARCHIVE.taille / 1e6) }; }).then(surEtat);
    },
    async dire(texte, { grave = false, timbre = 1, debit = 1, signal = null } = {}) {
      const brut = String(texte || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 700); if (!brut) throw new Error('Rien à lire.');
      const M = naturel && naturel.pret && timbre >= 0 ? naturel : windows && windows.pret ? windows : naturel; if (!M) throw new Error('Aucune voix sur ce PC.');
      if (timbre < 0) timbre = 1;
      const cle = [M === naturel ? timbre : 'w', debit, +grave, brut].join('|'); if (cache.has(cle)) return cache.get(cle);
      const d = { brut, texte: prononcer(brut), grave, timbre, debit, signal, fichier: join(dossier, ++nf + '.wav') };
      try { await M.faire(d); } catch (e) { if (M !== naturel || !windows || signal && signal.aborted) throw e; await windows.faire(d); }
      const son = readFileSync(d.fichier); rmSync(d.fichier, { force: true }); cache.set(cle, son); if (cache.size > 80) cache.delete(cache.keys().next().value); return son;
    },
    fermer() { for (const m of [naturel, windows]) if (m) m.fermer(); try { rmSync(dossier, { recursive: true, force: true }); } catch { /* dossier temporaire */ } },
  };
}
