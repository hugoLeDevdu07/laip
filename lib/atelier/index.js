// L'atelier : un joueur décrit un jeu, Claude le conçoit et le programme sur ce PC, LAIP l'essaie, le joueur confirme les règles.
// Plusieurs fabrications avancent ensemble (réglage du PC) ; leurs essais automatiques passent chacun leur tour, car ils mesurent aussi la vitesse du dessin. Les jeux vivent dans <données>/jeux/<id>/ : jeu.json, puis un dossier par version.
import { spawn } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { createHash, randomBytes } from 'node:crypto';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { Moteur } from './moteur.js';
import { nettoyerFond } from '../ia-fond.js';
import { sectionDe } from '../sections.js';
import { ceder } from '../priorite.js';
import { AMBIANCES, CAPTEURS, concepteur, conclusion, correcteur, decouper, developpeur, en3d, metteurEnScene, peintre, relecteur, retoucheur, STYLES } from './agents.js';
import { compiler, famillesDeReglages, jugerCamera, jugerDebutants, jugerPartie, jugerReglages, jugerRoles, jugerTalent, jugerTemps, lireEcran, mesurerRoles, part, REGLAGE } from './controles.js';
import { photographier } from './photos.js';
import { SalonCree } from './salon-cree.js';

const OFFERTS = fileURLToPath(new URL('offerts', import.meta.url));
const ESSAIS_MAX = 4, propre = (x, max) => String(x ?? '').replace(/[\u0000-\u0008\u000b-\u001f]/g, ' ').trim().slice(0, max);
const entre = (x, a, b, d) => (Number.isFinite(+x) ? Math.min(b, Math.max(a, Math.round(+x))) : d);
const lignes = (l, n, max) => (Array.isArray(l) ? l : []).map((x) => propre(x, max)).filter(Boolean).slice(0, n);
// Une règle trop longue s'arrête à la fin d'une phrase, jamais au milieu d'un mot.
const phrases = (l) => lignes(l, 7, 2000).map((x) => { if (x.length <= 420) return x; const c = x.slice(0, 420), p = Math.max(c.lastIndexOf('. '), c.lastIndexOf(' ; ')); return p > 120 ? c.slice(0, p) + '.' : c.slice(0, c.lastIndexOf(' ')) + '…'; });
const questions = (l, n) => (Array.isArray(l) ? l : []).slice(0, n).map((q) => ({ question: propre(q && q.question, 200), choix: lignes(q && q.choix, 4, 70) })).filter((q) => q.question && q.choix.length >= 2);
class Abandon extends Error {}
const METIERS_REPRIS = ['concevoir', 'fabriquer', 'retoucher'], MOINS = { xhigh: 'high', high: 'medium', medium: 'low' };
// Ce qui change d'une version à l'autre d'un même jeu. Le nom, lui, ne porte jamais de numéro.
const SELON_VERSION = ['regles', 'equilibre', 'min', 'max', 'minutes', 'contrat', 'collectif', 'accroche', 'icone', 'verifie'];
const releve = (j) => Object.fromEntries(SELON_VERSION.map((k) => [k, j[k] ?? null]));
const version = (j, v) => (j.versions || []).find((x) => x.v === v);
const suivante = (j) => Math.max(0, ...(j.versions || []).map((x) => x.v)) + 1;
// Le jeu tel qu'il était à la version v. Les versions d'avant la 0.7 n'ont gardé que leurs règles.
const enVersion = (j, v) => { const x = version(j, v) || {}; return { ...j, version: v, ...Object.fromEntries(SELON_VERSION.filter((k) => (x.min ? k in x : k === 'regles' && x.regles)).map((k) => [k, x[k] ?? undefined])) }; };
// Dix versions en mémoire, sans jamais oublier celle que tout le monde joue ni la dernière livrée avec LAIP.
const elaguer = (j) => { const l = j.versions, livree = l.filter((x) => x.livree).pop(); j.versions = l.filter((x, i) => i >= l.length - 10 || x.v === j.versionPublique || x === livree); };

function navigateur() {
  if (process.env.LAIP_NAVIGATEUR !== undefined) return process.env.LAIP_NAVIGATEUR || null;
  const w = ['ProgramFiles(x86)', 'ProgramFiles', 'LOCALAPPDATA'].map((k) => process.env[k]).filter(Boolean);
  const l = process.platform === 'win32' ? [...w.map((d) => join(d, 'Microsoft/Edge/Application/msedge.exe')), ...w.map((d) => join(d, 'Google/Chrome/Application/chrome.exe'))]
    : ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/microsoft-edge', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'];
  return l.find((f) => existsSync(f)) || null;
}

const virgule = (x) => x.toFixed(1).replace('.', ',');
export function creerAtelier(pf, dossierDonnees) {
  const RACINE = join(dossierDonnees, 'jeux'), jeux = new Map(), essais = new Map(); mkdirSync(RACINE, { recursive: true });
  let n = 1, banc = Promise.resolve(); const file = [], travaux = new Map(); // travaux : id du jeu → fabrication en cours
  // L'ancienne limite, 8 par jour, datait d'une fabrication à la fois : sans autre choix depuis, elle passe à 20.
  const reglages = () => { const r = pf.db.reglage('atelier') || {}; return { actif: true, modele: 'opus', parJour: 20, ensemble: 3, ...r, ...(r.ensemble === undefined && r.parJour === 8 ? { parJour: 20 } : {}) }; };
  const jour = () => { const j = new Date().toLocaleDateString('fr-CA'), c = pf.db.reglage('atelier-jour'); return c && c.jour === j ? c : { jour: j, n: 0 }; };
  const sauver = (j) => { j.maj = Date.now(); const f = join(RACINE, j.id, 'jeu.json'); mkdirSync(join(RACINE, j.id), { recursive: true }); writeFileSync(f + '.tmp', JSON.stringify(j, null, 1)); renameSync(f + '.tmp', f); };
  const ecrire = (j) => { sauver(j); n++; pf.diffuser(); };
  const dossier = (j, v) => join(RACINE, j.id, 'v' + v);
  const code = (j, v = j.version) => { const d = dossier(j, v), l = (f) => (existsSync(join(d, f)) ? readFileSync(join(d, f), 'utf8') : ''); return { logique: l('logique.js'), ecran: l('ecran.js'), css: l('style.css') }; };
  // Les jeux offerts avec LAIP (offerts/<id>/) sont posés ici une fois. Supprimés dans /hote, ils ne reviennent pas.
  // Une mise à jour de LAIP arrive comme une version de plus : elle prend la place si personne n'a fait évoluer le jeu, sinon elle attend dans la liste.
  for (const id of readdirSync(OFFERTS)) try {
    const o = JSON.parse(readFileSync(join(OFFERTS, id, 'jeu.json'), 'utf8')), f = join(RACINE, id, 'jeu.json'), la = existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null;
    const poser = (v) => { const d = join(RACINE, id, 'v' + v); mkdirSync(d, { recursive: true }); for (const x of ['logique.js', 'ecran.js', 'style.css']) copyFileSync(join(OFFERTS, id, x), join(d, x)); };
    const garderJeu = (j) => { writeFileSync(f + '.tmp', JSON.stringify(j, null, 1)); renameSync(f + '.tmp', f); };
    const neuve = { ...version(o, o.version), ...releve(o), livree: o.version };
    if (!la) { poser(o.version); garderJeu({ ...o, standard: o.officiel || 0, livree: o.version, versionPublique: o.version, versions: [neuve] }); continue; }
    // Une version publique sans aucun fichier (la 0.6.51 annonçait la 4 de Plume contre Gomme en ne posant que la 5) : on revient à la courante, sinon le jeu ne démarre pas.
    if (la.versionPublique && !existsSync(join(RACINE, id, 'v' + la.versionPublique)) && existsSync(join(RACINE, id, 'v' + la.version))) { la.versionPublique = la.version; garderJeu(la); }
    if (la.etat === 'supprime') continue;
    // Un jeu né ici, puis livré avec LAIP : la même version, au code près, est déjà là. On la reconnaît, sans rien ajouter ni publier. De même si la version à l'essai est déjà celle que LAIP apporte.
    const pareille = (v) => ['logique.js', 'ecran.js', 'style.css'].every((x) => { const g = join(RACINE, id, 'v' + v, x); return existsSync(g) && readFileSync(g, 'utf8') === readFileSync(join(OFFERTS, id, x), 'utf8'); });
    const deja = la.livree === undefined ? (la.versions || []).findLast((y) => pareille(y.v)) : la.livree < o.version && pareille(la.version) && version(la, la.version); if (deja) { deja.livree = la.livree = o.version; garderJeu(la); continue; }
    // Au début, rien ne notait la version livrée : c'est la plus récente que personne n'a demandée.
    if (la.livree === undefined) { const x = (la.versions || []).filter((y) => y.par === undefined).pop(); la.livree = x ? x.v : la.version; if (x) x.livree = x.v; garderJeu(la); }
    const connue = la.livree; if (connue >= o.version) continue;
    const v = suivante(la), publique = version(la, la.versionPublique), fidele = la.version === la.versionPublique && !!publique && publique.livree === connue;
    poser(v); la.versions = [...(la.versions || []), { ...neuve, v }]; la.livree = o.version;
    if (fidele) Object.assign(la, releve(o), { nom: o.nom, version: v, versionPublique: la.versionPublique ? v : 0 }); else la.proposee = v;
    elaguer(la); garderJeu(la);
  } catch (e) { console.log('Jeu offert ignoré,', id, ':', e.message); }
  // Un jeu offert devenu officiel (`officiel`, la date de sa sortie) rejoint les jeux de LAIP, une seule fois : l'hôte peut ensuite le remettre avec les créations.
  // La version livrée devient celle de tous, sauf si quelqu'un a fait évoluer le jeu ici sans être passé à une version de LAIP : la sienne reste, l'autre est proposée. Un jeu retiré ou jamais publié le reste.
  for (const id of readdirSync(OFFERTS)) try {
    const o = JSON.parse(readFileSync(join(OFFERTS, id, 'jeu.json'), 'utf8')), f = join(RACINE, id, 'jeu.json'); if (!o.officiel || !existsSync(f)) continue;
    const la = JSON.parse(readFileSync(f, 'utf8')); if (la.etat === 'supprime' || la.officiel) continue; la.officiel = o.officiel;
    if (la.publie) {
      la.standard = la.standard || o.officiel; la.promotion = null; const x = (la.versions || []).findLast((y) => y.livree === o.version), deLaip = (v) => !!(version(la, v) || {}).livree || ['logique.js', 'ecran.js', 'style.css'].every((y) => { const g = join(RACINE, id, 'v' + v, y); return existsSync(g) && readFileSync(g, 'utf8') === readFileSync(join(OFFERTS, id, y), 'utf8'); });
      if (x && x.v !== la.versionPublique && existsSync(join(RACINE, id, 'v' + x.v, 'logique.js')) && (deLaip(la.version) || deLaip(la.versionPublique))) {
        if (deLaip(la.version) && !['file', 'travail'].includes(la.etat)) { Object.assign(la, enVersion(la, x.v)); if (la.proposee === x.v) la.proposee = null; la.questions = []; }
        la.versionPublique = x.v;
      }
    }
    writeFileSync(f + '.tmp', JSON.stringify(la, null, 1)); renameSync(f + '.tmp', f);
  } catch (e) { console.log('Sortie officielle ignorée,', id, ':', e.message); }
  for (const id of readdirSync(RACINE)) try {
    const j = JSON.parse(readFileSync(join(RACINE, id, 'jeu.json'), 'utf8')); if (j.id !== id) continue; jeux.set(id, j);
    const x = version(j, j.version); if (x && !x.min) Object.assign(x, releve(j));
    if (['file', 'travail'].includes(j.etat)) { // LAIP s'est arrêté pendant la fabrication : elle reprend toute seule à la dernière étape gardée, trois fois au plus
      if (METIERS_REPRIS.includes(j.quoi) && (j.reprises || 0) < 3 && pf.ia.claudeInstalle()) { j.reprises = (j.reprises || 0) + 1; j.avance = j.etat === 'travail'; j.etat = 'file'; if (j.quoi === 'concevoir' && j.plan) j.quoi = 'fabriquer'; file.push({ j, quoi: j.quoi }); }
      else Object.assign(j, { etat: 'echec', echec: 'LAIP s’est arrêté pendant la fabrication. Tu peux la reprendre.' });
    }
  } catch { /* dossier étranger ou abîmé : ignoré */ }

  file.sort((a, b) => b.j.avance - a.j.avance || a.j.maj - b.j.maj); // les plus avancés d'abord
  if (file.length) setTimeout(() => avancer(), 5000).unref(); // le temps que LAIP écoute : les essais ouvrent ses pages

  // Avant la 0.7, modifier le jeu d'un autre en faisait une copie numérotée. Sa dernière version devient la nouvelle version du jeu d'origine, avec les questions
  // encore ouvertes, et la copie quitte la liste (ses fichiers restent). C'est fait d'office au démarrage quand la copie est partie de la version jouée aujourd'hui.
  function fondre(j, o) {
    const v = suivante(o), c = code(j), d = dossier(o, v), x = version(j, j.version), qui = j.createur.id; mkdirSync(d, { recursive: true });
    writeFileSync(join(d, 'logique.js'), c.logique); writeFileSync(join(d, 'ecran.js'), c.ecran); writeFileSync(join(d, 'style.css'), c.css);
    Object.assign(o, releve(j), { version: v, versionPublique: v, etat: 'essai', echec: null, moment: 'apres', questions: j.questions || [], versions: [...(o.versions || []), { v, t: (x && x.t) || Date.now(), quoi: (x && x.quoi) || j.nom, par: qui, ...releve(j) }], pilote: qui });
    if (o.createur.id !== qui) o.mains = [...new Set([...(o.mains || []), qui])];
    elaguer(o); sauver(o); Object.assign(j, { etat: 'supprime', publie: 0, fondu: o.id }); sauver(j); pf.db.fondreNotes('cree:' + j.id, 'cree:' + o.id);
  }
  for (const j of [...jeux.values()].sort((a, b) => a.cree - b.cree)) try {
    const o = j.inspire && jeux.get(j.inspire.id); if (!o || j.etat !== 'essai' || j.version < 2 || o.etat !== 'essai' || !o.publie || o.version !== o.versionPublique) continue;
    const a = code(j, 1), b = code(o); if (a.logique && ['logique', 'ecran', 'css'].every((k) => a[k] === b[k])) { fondre(j, o); console.log(`Atelier : « ${j.nom} » devient la version ${o.version} de « ${o.nom} ».`); }
  } catch (e) { console.log('Atelier, copie laissée à part :', j.nom, e.message); }

  // ---------- essais automatiques ----------
  async function simuler(j, c) {
    const m = new Moteur(), erreurs = [], normales = [], neuf = j.contrat >= 2, o = { collectif: !!j.collectif }; let photos = [], table = [], joueurs = [], temps = [], fort = null, paresse = null; // les jeux d'avant la 0.7 n'ont pas de bilan : on ne le leur demande pas
    try {
      const { cadence } = await m.charger(c.logique);
      const min = Math.max(1, j.min), max = Math.max(min, j.max), nb = [...new Set([Math.max(2, min), Math.min(max, Math.max(4, min)), max])].filter((x) => x >= min && x <= max);
      const plans = []; for (const k of nb.length ? nb : [min]) for (const g of [11, 42]) plans.push(['normal', k, g]);
      const milieu = Math.min(max, Math.max(3, min)); plans.push(['bruit', milieu, 7], ['bruit', max, 8], ['inactif', milieu, 9]); if (max > min) plans.push(['depart', Math.max(min + 1, milieu), 10]);
      for (const [mode, k, graine] of plans) {
        try {
          const r = await m.appeler('simuler', { n: k, min, graine, mode, minutes: 20, controle: neuf }, 12000); if (neuf) { temps.push(...(mode === 'inactif' || mode === 'normal' ? r.temps : [])); }
          if (mode === 'normal') { normales.push({ k, ...r, photos: undefined }); if (k === milieu || !photos.length) { photos = r.photos; joueurs = r.joueurs; } if (neuf && k === max && max > milieu && graine === 11) table = pleines(r.photos).map((x) => ({ ...x, vif: false, plein: true, equipe: r.joueurs })); }
        } catch (e) {
          const quoi = { normal: 'partie normale', bruit: 'partie où un joueur envoie des actions absurdes', inactif: 'partie où personne ne touche son écran', depart: 'partie où un joueur s’en va' }[mode];
          erreurs.push(`Simulation, ${quoi}, ${k} joueurs : ${e.message}`); if (m.mort) throw new Error(m.mort);
        }
        if (erreurs.length >= 4) break;
      }
      // Une table de six, la plus courante : chacun y a encore son nom à côté de son score, et c'est là que les longs débordent.
      if (neuf && min <= 6 && max >= 8 && !erreurs.length) try { const r = await m.appeler('simuler', { n: 6, min, graine: 12, mode: 'normal', minutes: 20, controle: true }, 12000); table.push(...pleines(r.photos).slice(0, 4).map((x) => ({ ...x, vif: false, plein: true, equipe: r.joueurs }))); } catch (e) { erreurs.push(`Simulation, partie normale, 6 joueurs : ${e.message}`); }
      let roles = []; const sieges = {}, longues = normales.map((r) => r.duree / 60000);
      if (normales.length && !erreurs.length) {
        if (Math.max(...longues) > 14) erreurs.push(`Les parties durent jusqu'à ${Math.max(...longues).toFixed(1)} minutes en simulation. Vise ${j.minutes} minutes, 12 au plus.`);
        if (Math.min(...longues) < 0.5) erreurs.push(`Une partie simulée finit en ${Math.round(Math.min(...longues) * 60)} secondes : c'est trop court.`);
        else if (j.minutes && Math.max(...longues) < j.minutes * 0.5) erreurs.push(`Les parties simulées durent ${Math.max(...longues).toFixed(1)} minutes au plus, pour ${j.minutes} annoncées : allonge-les (manches, objectif) jusqu'à ${j.minutes} minutes environ.`);
        if (normales.every((r) => new Set(Object.values(r.scores)).size === 1) && milieu > 1) erreurs.push('Dans toutes les parties simulées, tous les joueurs finissent avec le même score : les robots ne jouent pas, ou les points ne comptent pas.');
        if (neuf) {
          for (const r of normales) for (const e of jugerPartie(r, o)) if (!erreurs.includes(e) && erreurs.length < 5) erreurs.push(e);
          erreurs.push(...jugerTemps(temps)); if (j.style === 'arcade' && !normales.every((r) => r.phases.slice(0, 2).includes('depart'))) erreurs.push('Le jeu va vite et commence sans prévenir : ouvre-le par une phase « depart » de 3 secondes, avec kit.depart(vue.reste).');
        }
        const k = milieu, tous = normales.flatMap((r) => r.bilans || []); if (k > 1) for (let g = 100; g < 116; g++) { const r = await m.appeler('simuler', { n: k, min, graine: g, mode: 'normal', minutes: 20, niveaux: neuf ? Object.fromEntries(Array.from({ length: k }, (_, i) => [i + 1, 0.6])) : undefined }, 12000), v = Math.max(...Object.values(r.scores)), g1 = Object.keys(r.scores).filter((x) => r.scores[x] === v); tous.push(...(r.bilans || [])); for (const x of g1) sieges[x] = (sieges[x] || 0) + 1 / g1.length; }
        if (neuf && !o.collectif && !erreurs.length) { roles = mesurerRoles(tous); erreurs.push(...jugerRoles(roles, c.logique)); }
        // Un robot habile contre des maladroits, puis un joueur qui ne touche à rien : le talent doit payer, la paresse non.
        if (neuf && k > 1 && !o.collectif && !erreurs.length) {
          const jouer = async (nb, f) => { let s = 0; for (let g = 0; g < nb; g++) { const id = String(1 + g % k), r = await m.appeler('simuler', { n: k, min, graine: 300 + g, minutes: 20, ...f(id) }, 12000); s += part(r.scores, id); } return s / nb; };
          fort = await jouer(60, (id) => ({ mode: 'talent', niveaux: Object.fromEntries(Array.from({ length: k }, (_, i) => [i + 1, String(i + 1) === id ? 1 : 0.15])) })); paresse = await jouer(16, (id) => ({ mode: 'paresse', paresseux: id })); erreurs.push(...jugerTalent(fort, paresse, j.style));
        }
      }
      // Une table qui débute : c'est souvent elle qui joue, et elle doit voir la fin.
      let novices = null; if (neuf && !erreurs.length && normales.length) try { novices = await m.appeler('simuler', { n: milieu, min, graine: 31, mode: 'normal', minutes: 60, niveaux: Object.fromEntries(Array.from({ length: milieu }, (_, i) => [i + 1, 0.05])) }, 12000); erreurs.push(...(o.collectif ? [] : jugerDebutants(novices.duree, longues.reduce((a, b) => a + b, 0) / longues.length * 60000, novices.bilans))); } catch (e) { erreurs.push('Simulation, partie entre joueurs maladroits : ' + e.message); }
      const mesures = [`Cadence ${cadence}. ${normales.length} parties simulées jusqu'au bout.`, ...normales.map((r) => `${r.k} joueurs : ${(r.duree / 60000).toFixed(1)} min, scores ${Object.values(r.scores).join(' / ')}, ${r.penalites} pénalités.`), Object.keys(sieges).length ? `Victoires par place à la table sur 16 parties à ${milieu} joueurs : ${Array.from({ length: milieu }, (_, i) => (sieges[i + 1] || 0).toFixed(1)).join(' / ')}.` : '', fort !== null ? `Un robot habile bat ${Math.round(fort * 100)} % de ses adversaires maladroits, un joueur qui ne fait rien en bat ${Math.round(paresse * 100)} % (50 % = hasard).` : '', novices ? `Entre joueurs maladroits : ${virgule(novices.duree / 60000)} min.` : '', roles.length ? 'Gain moyen par manche selon le rôle, entre robots de même force : ' + roles.map((x) => `${x.role} ${x.gain.toFixed(1)}`).join(', ') + '.' : ''].filter(Boolean).join('\n');
      const ecran = erreurs.length || !c.ecran ? { erreurs: [], fait: false } : await regarder(j, c, [...table, ...photos], joueurs, m);
      return { erreurs: [...erreurs, ...ecran.erreurs], mesures: [mesures, ...(ecran.notes || [])].join('\n'), photos, images: ecran.images || [], talent: fort, ecranVerifie: ecran.fait, parties: (fort !== null ? 76 : 0) + normales.length + (Object.keys(sieges).length ? 16 : 0) + plans.length - normales.length, minutes: longues.length ? longues.reduce((a, b) => a + b, 0) / longues.length : 0 };
    } catch (e) { return { erreurs: [...erreurs, e.message.startsWith('logique') || erreurs.length ? e.message : 'Logique : ' + e.message], mesures: '', ecranVerifie: false, parties: 0 }; } finally { m.fermer(); }
  }

  // Ce que le plan a promis et que l'écran doit brancher.
  const BRANCHES = { micro: 'micro', camera: 'camera', inclinaison: 'incliner|pencher', volant: 'volant', rotation: 'tourner', secousse: 'incliner' };
  function promesses(j, ecran) {
    const l = (j.capteurs || []).filter((x) => BRANCHES[x] && !new RegExp(`kit\\.(${BRANCHES[x]})\\b`).test(ecran)).map((x) => `Écran : le jeu promet un capteur (${x}), et kit.${BRANCHES[x].replace('|', ' ou kit.')} n'est jamais appelé.`);
    if (en3d(j) && !/kit\.scene3d\b/.test(ecran)) l.push('Écran : le jeu est demandé en 3D, et kit.scene3d n’est jamais appelé.'); return l;
  }
  // Ouvre les écrans du jeu dans un navigateur invisible et les examine : erreurs, vide, débordements, boutons sans effet.
  async function regarder(j, c, photos, joueurs, m, encore = true) {
    const sansTexte = c.ecran.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\/|'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"/g, "''"); // «?.» et «??» dans un texte sont permis
    if (/\?\.(?!\d)|\?\?/.test(sansTexte)) return { fait: false, erreurs: ['Écran : « ?. » et « ?? » sont interdits (vieilles télés). Utilise && et ||.'] };
    const casse = compiler(c.ecran); if (casse.length) return { fait: false, erreurs: casse };
    const lus = j.contrat >= 2 ? [...lireEcran(c.ecran), ...promesses(j, c.ecran)] : [];
    const exe = navigateur(); if (!exe || !photos.length) return { fait: false, erreurs: lus };
    const cle = randomBytes(18).toString('base64url'), profil = mkdtempSync(join(tmpdir(), 'laip-ecran-')); let p, panne = false;
    const rapport = await new Promise((oui) => {
      const garde = setTimeout(() => oui(null), 120000);
      essais.set(cle, { donnees: { social: j.contrat >= 2, code: { ...c, logique: undefined, ambiance: j.ambiance }, joueurs, photos: photos.map(({ etat, ...x }) => x) }, rendre: (r) => { clearTimeout(garde); oui(r); } });
      p = spawn(exe, ['--headless=new', '--disable-gpu', '--enable-unsafe-swiftshader', '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--mute-audio', '--no-proxy-server', `--user-data-dir=${profil}`, '--window-size=1300,1700', '--remote-debugging-port=0', ...(process.env.LAIP_NAVIGATEUR_OPTIONS || '').split(' ').filter(Boolean), `http://127.0.0.1:${pf.port}/essai.html#${cle}`], { stdio: 'ignore', windowsHide: true }); ceder(p.pid);
      const t = travaux.get(j.id); if (t) t.enfant = p; p.on('error', () => { panne = true; clearTimeout(garde); oui(null); });
    });
    const images = rapport && j.contrat >= 2 ? await photographier(profil, moments(photos)).catch((e) => { console.log('Atelier, pas d’images :', e.message); return []; }) : [];
    essais.delete(cle); p.kill(); setTimeout(() => { try { rmSync(profil, { recursive: true, force: true, maxRetries: 5, retryDelay: 400 }); } catch { /* Windows le tient encore : dossier temporaire */ } }, 1500).unref();
    // Un écran que l'on n'a pas pu regarder n'est pas un écran sans défaut. Un second essai écarte un PC trop chargé.
    if (panne) return { fait: false, erreurs: lus };
    if (!rapport || !Array.isArray(rapport.vues) || rapport.vues.length && rapport.vues.every((v) => !v.r)) { if (travaux.get(j.id) && travaux.get(j.id).stop) return { fait: false, erreurs: lus }; if (encore) return regarder(j, c, photos, joueurs, m, false); return { fait: false, erreurs: [...((rapport && rapport.erreurs) || []).slice(0, 4).map((e) => 'Écran : ' + propre(e, 400)), 'Écran : écran muet, il ne répond pas dans le navigateur après deux minutes. Cherche une boucle sans fin, un dessin beaucoup trop lourd ou une erreur au chargement.', ...lus] }; }
    const err = new Set([...(rapport.erreurs || []).slice(0, 5).map((e) => 'Écran : ' + propre(e, 400)), ...lus]); let gestes = 0, bandes = false; const muets = new Map(); let tranche = false, lourd = false, cache = false, creux = false; const cameras = { tele: [], tel: [] }, reglages = [], notes = [];
    const debut = String((JSON.parse((photos.find((x) => !x.plein) || photos[0]).tele) || {}).phase);
    for (const v of rapport.vues) {
      const ph = photos[v.photo], r = v.r, ou = `${v.moi ? 'Téléphone' + ({ social: ' en mode social', petit: ' de petite taille (360 × 560)' }[v.format] || '') : 'Télé'}, ${(ph.t / 1000).toFixed(0)} s, vue ${(v.moi ? ph.joueurs.find((x) => x.id === v.moi).vue : ph.tele).slice(0, 160)}…`; if (!r) continue;
      if (r.texte < 3 && !r.toiles && r.elements < 5) err.add(`${ou} : l'écran est vide.`);
      if (r.deborde.length) err.add(`${ou} : des éléments sortent de l'écran sur le côté (${r.deborde.map((x) => propre(x, 40)).join(', ')}).`);
      if (!v.moi && r.hauteur > r.cadre + 12) err.add(`${ou} : le contenu fait ${r.hauteur} pixels de haut pour un écran de ${r.cadre}. La télé ne défile pas : réduis ou réorganise.`);
      if ((r.coupe || []).length) err.add(`${ou} : texte coupé par des points de suspension (${r.coupe.map((x) => propre(x, 40)).join(', ')}). Raccourcis-le ou donne-lui la place.`);
      if ((r.sortis || []).length) err.add(`${ou} : un texte sort de sa case et passe sur ses voisins (${r.sortis.map((x) => propre(x, 40)).join(', ')}). Un nom de douze lettres et un score à deux chiffres doivent y tenir.`);
      if ((r.caches || []).length) err.add(`${ou} : du contenu est caché par le bord de sa boîte (${r.caches.map((x) => propre(x, 40)).join(', ')}). Réduis les lignes ou passe sur deux colonnes : tout le monde doit voir son résultat.`);
      if (r.petit.length) err.add(`${ou} : texte trop petit pour être lu (${r.petit.map((x) => propre(x, 40)).join(', ')}).`);
      if (j.contrat >= 2) {
        if (!v.moi && !ph.fin && r.large < 82 && !bandes && (bandes = true)) err.add(`${ou} : la scène n'occupe que ${r.large} % de la largeur, avec des bandes vides sur les côtés. Mets la toile (16/9) dans div.plein, ou remplis les côtés avec les scores.`);
        const n = (ph.equipe || joueurs).length; if (!v.moi && !ph.fin && r.bandes && r.bandes[0] > 24 && !cache && (cache = true)) err.add(`${ou} : à ${n} joueurs, le bandeau du haut (temps, scores) couvre ${r.bandes[0]} % de l'écran et cache le terrain. Fais-le tenir sur une ligne à ce nombre de joueurs : kit.scores(points) le fait.`);
        if (v.moi && (ph.vif || ph.plein) && !JSON.parse(ph.tele).bilan && r.vide > (['arcade', 'equipe'].includes(j.style) ? 28 : 45) && !creux && (creux = true)) err.add(`${ou} : les ${r.vide} % du bas du téléphone sont vides en plein jeu. Agrandis le terrain ou les commandes ; un joueur qui a fini ou qui attend voit en grand la suite de la partie.`);
        if (v.moi && !ph.fin && r.tranche > 12 && !tranche && (tranche = true)) err.add(`${ou} : le dessin est tranché par le bas de l'écran (${r.tranche} pixels dessous). Réduis-le : il doit se voir en entier.`);
        // Sur un petit écran, une manche ou un bouton qu'on tient doit être visible ; des boutons, seulement s'il y en a peu (un vote à douze peut défiler).
        const bas = (r.bas || []).filter((x) => x.tenue || r.boutons <= 6); if (v.format === 'petit' && bas.length && !ph.fin) err.add(`${ou} : il faut défiler pour atteindre une commande (${bas.map((x) => propre(x.nom, 30)).slice(0, 3).join(', ')}). Réduis ce qui est au-dessus.`);
        if (v.moi && (r.serre || []).length) err.add(`${ou} : boutons trop petits pour un pouce (${r.serre.map((x) => propre(x, 30)).join(', ')}).`);
        if (v.format === 'social' && r.decor) err.add(`${ou} : le terrain est encore dessiné sur le téléphone. En mode social, il est seulement sur la télé.`);
        if (r.lourd && (r.lourd[0] > 260 || r.lourd[1] > 220000) && !lourd && (lourd = true)) err.add(`${ou} : le monde 3D est trop lourd pour un téléphone (${r.lourd[0]} objets dessinés, ${r.lourd[1]} triangles ; 260 et 220000 au plus). Regroupe les objets répétés avec s.semer.`);
        if (!ph.fin && v.format !== 'social' && !JSON.parse(ph.tele).bilan && (r.regard || []).length) cameras[v.moi ? 'tel' : 'tele'].push({ ou, dit: jugerCamera(r.regard, !v.moi) });
        if (r.lent > 14) err.add(`${ou} : le dessin prend ${r.lent} millisecondes par image, il va ramer. Peins le décor et les halos une fois dans kit.calque.`);
      }
      if (v.moi && !v.format && !ph.fin && r.actions.length) {
        const avant = JSON.parse(ph.tele); if (j.contrat >= 2 && avant.phase === debut && REGLAGE.test(debut)) reglages.push(...r.actions);
        gestes++; const effets = await m.appeler('essayer', { joueurs: ph.equipe || joueurs, essais: r.actions.map((a) => ({ t: ph.t, etat: ph.etat, id: v.moi, action: a })) }, 12000).catch((e) => { err.add('Action envoyée par un bouton : ' + e.message); return [true]; });
        // Un seul moment sans effet peut être normal (réserve vide, déjà à fond) : c'est toute une phase sans effet qui est un défaut.
        const qui = String((JSON.parse(ph.joueurs.find((x) => x.id === v.moi).vue) || {}).phase); if (effets.some(Boolean)) muets.set(qui, null); else if (!muets.has(qui)) muets.set(qui, `${ou} : aucun bouton n'a d'effet sur le jeu. Actions envoyées : ${JSON.stringify(r.actions.slice(0, 3)).slice(0, 200)}.`);
      }
    }
    // Une seule vue peut être voulue (regarder les autres une fois arrivé) : c'est quand cela se répète que la caméra est perdue.
    for (const l of Object.values(cameras)) { const mal = l.filter((x) => x.dit); if (mal.length >= 2 && mal.length > l.length * 0.4) err.add(`${mal[0].ou} : ${mal[0].dit}`); }
    for (const x of muets.values()) if (x) err.add(x);
    if (!gestes && !err.size) err.add('Écran : sur aucun écran de téléphone essayé un joueur ne peut agir (ni bouton, ni manche, ni toile).');
    // Chaque réglage d'avant-partie est joué pour de vrai : la même partie, où toute la table a choisi pareil.
    const familles = []; for (const l of famillesDeReglages(reglages).slice(0, 3)) {
      const essais = []; for (const action of l) try { const s = await m.appeler('simuler', { n: joueurs.length, min: j.min, graine: 21, mode: 'normal', minutes: 90, regle: action }, 12000); essais.push({ action, duree: s.duree, marque: s.marque, resultat: JSON.stringify([s.scores, s.bilans]) }); } catch (e) { if (m.mort) break; if (/jamais finie/.test(e.message)) err.add(`Avec le réglage ${JSON.stringify(action)}, la partie ne finit pas en 90 minutes.`); }
      if (essais.length > 1) { familles.push(essais); notes.push('Durée selon le réglage choisi par toute la table : ' + essais.map((x) => `${JSON.stringify(x.action)} ${virgule(x.duree / 60000)} min`).join(', ') + '.'); }
    }
    for (const e of jugerReglages(familles)) err.add(e);
    return { fait: true, images, notes, erreurs: [...err].slice(0, 8) };
  }

  // À table pleine : une photo par phase, cinq au plus, en commençant par le plein jeu. C'est là que les scores débordent et que les noms se gênent.
  function pleines(photos) {
    const vues = new Set(), l = []; for (const p of [...photos.filter((x) => x.vif).reverse(), ...photos.filter((x) => !x.fin)]) { let v; try { v = JSON.parse(p.tele); } catch { continue; } const cle = v.bilan ? 'bilan' : v.phase; if (v.phase === 'depart' || vues.has(cle) || l.length >= 5) continue; vues.add(cle); l.push(p); } return l;
  }
  // Les moments à montrer au relecteur, huit au plus : un seul bilan, le plein jeu de la première et de la dernière manche, puis une image par phase.
  function moments(photos) {
    const lu = (p) => { try { return JSON.parse(p.tele); } catch { return {}; } }, l = [], vifs = photos.filter((p) => p.vif), prendre = (p) => { const i = photos.indexOf(p); if (i >= 0 && l.length < 8 && !l.includes(i) && !l.some((k) => photos[k].tele === p.tele)) l.push(i); };
    prendre(vifs[0]); prendre(vifs[vifs.length - 1]); photos.filter((p) => p.plein).slice(0, 2).forEach(prendre); prendre(photos.filter((p) => !p.fin && lu(p).bilan).pop());
    const vues = new Set(l.map((i) => lu(photos[i]).phase)); for (const p of photos) { const o = lu(p); if (!p.fin && !o.bilan && o.phase !== 'depart' && !vues.has(o.phase)) { vues.add(o.phase); prendre(photos.filter((q) => !q.fin && !lu(q).bilan && lu(q).phase === o.phase).sort((x, y) => y.tele.length - x.tele.length)[0]); } }
    if (l.length < 4) vifs.forEach(prendre); for (const p of photos) { const o = lu(p); if (l.length < 4 && !p.fin && !o.bilan && o.phase !== 'depart') prendre(p); } return l.sort((x, y) => x - y);
  }

  // ---------- fabrication ----------
  const etape = (j, texte) => { j.etape = texte; j.etapes = [...(j.etapes || []), { t: Date.now(), texte }].slice(-12); ecrire(j); };
  // Les limites de l'abonnement se rouvrent toutes seules : on attend au lieu de perdre le travail déjà fait.
  const PATIENCE = +process.env.LAIP_PATIENCE || 600000, ATTENTE_MAX = 36;
  async function patienter(travail) { for (let i = 0; i < 20 && !travail.stop; i++) await new Promise((o) => setTimeout(o, PATIENCE / 20)); if (travail.stop) throw new Abandon(); }
  // Chaque appel à Claude vit dans son propre processus, et sa réponse dans un fichier : une mise à jour de LAIP ne coupe rien, la suite se reprend où elle en était.
  // Il se reconnaît à ce qu'on lui donne (le jeu, le code, les défauts), pas aux fiches de savoir-faire, qui ont pu changer avec la mise à jour.
  const fondDe = (j) => join(RACINE, j.id, 'appels');
  const pour = (faire, j, ...x) => ({ ...faire(j, ...x), cle: faire.name + JSON.stringify([j.demande, j.style, j.plan, j.regles, j.reponses, j.retouche, ...x.filter((y) => !Array.isArray(y) || !(y[0] || '').length || y[0].length < 20000)]) });
  // La même demande, en plus direct : elle suit un premier essai trop long.
  const enBref = (agent, pleine) => ({ ...agent, presse: true, effort: MOINS[agent.effort] || 'low', consigne: agent.consigne + '\n\nTa première tentative a dépassé ' + (pleine ? 'la longueur permise : la réflexion avait pris toute la place.' : 'le temps permis.') + ' Décide plus vite et écris tout de suite, sans rien retirer de ce qui fait le jeu.' });
  const marque = (agent) => createHash('sha256').update(agent.cle || agent.consigne).digest('hex').slice(0, 24);
  async function claude(j, agent, attentes = 0) {
    const travail = travaux.get(j.id); if (travail.stop) throw new Abandon();
    // Après un redémarrage de LAIP, une demande déjà passée en plus direct ne repart pas de son premier essai : elle retrouve l'appel en cours.
    const relance = !agent.presse && (j.relances || {})[marque(agent)]; if (relance) return claude(j, enBref(agent, relance === 'pleine'), attentes);
    j.appels = (j.appels || 0) + 1; const t0 = Date.now(), base = (agent.cle || agent.consigne) + (agent.presse ? ' pressé' : ''), nb = (travail.vus.get(base) || 0) + 1, cle = base + ' n° ' + nb; travail.vus.set(base, nb); // la deuxième demande identique veut une autre réponse
    // Un fichier riche demande souvent plus de 30 minutes d'écriture : la limite n'est là que pour un Claude bloqué.
    const r = await pf.ia.claude(agent.consigne, agent.schema, { modele: reglages().modele, effort: agent.effort, images: agent.images, delai: agent.schema ? 1500 : 3600, suivi: (p) => { travail.enfant = p; }, fond: { dossier: fondDe(j), cle } }).catch((e) => { if (travail.stop) throw new Abandon(); return Promise.reject(e); })
      .finally(() => { j.durees = [...(j.durees || []), { effort: agent.effort, s: Math.round((Date.now() - t0) / 1000) }].slice(-20); })
      .catch(async (e) => { // Recommencer à l'identique échouerait pareil : la seconde fois, il réfléchit moins et écrit plus court.
        travail.vus.set(base, nb - 1);
        if (e.limite && attentes < ATTENTE_MAX) { if (!attentes) etape(j, 'La limite de l’abonnement Claude est atteinte. La fabrication reprend toute seule dès que possible'); await patienter(travail); return claude(j, agent, attentes + 1); }
        // Un appel raté laisse sa trace dans jeu.json, comme une copie refusée.
        j.refus = [...(j.refus || []), { t: Date.now(), raison: e.message, detail: e.brut, longueur: e.ecrit || 0, effort: agent.effort }].slice(-5); console.log(`Atelier, « ${j.nom || j.id} », appel raté :`, e.brut || e.message); ecrire(j);
        if (!e.lent && !e.pleine || agent.presse) throw e; etape(j, e.pleine ? 'Claude a trop préparé sans écrire, il recommence en écrivant tout de suite' : 'Claude a été trop long, il recommence en allant plus droit au but');
        j.relances = { ...j.relances, [marque(agent)]: e.pleine ? 'pleine' : 'lente' }; ecrire(j); return claude(j, enBref(agent, e.pleine));
      });
    if (travail.stop) throw new Abandon(); return r;
  }
  async function concevoir(j) {
    etape(j, 'Le concepteur imagine ton jeu');
    const r = await claude(j, pour(concepteur, j));
    if (propre(r.refus, 300)) { Object.assign(j, { etat: 'echec', refuse: true, echec: propre(r.refus, 300) }); return ecrire(j); }
    const min = entre(r.min, 1, 12, 2);
    Object.assign(j, { nom: propre(r.nom, 30) || 'Sans nom', icone: propre(r.icone, 8) || '🎲', accroche: propre(r.accroche, 140), regles: phrases(r.regles), min, max: entre(r.max, min, 12, 8), minutes: entre(r.minutes, 2, 10, 5), equilibre: propre(r.equilibre, 700), adultes: r.adultes === true, collectif: r.collectif === true, plan: propre(r.plan, 14000), rendu: r.rendu === '3d' ? '3d' : '2d', capteurs: CAPTEURS.filter((x) => (r.capteurs || []).includes(x)), exigences: lignes(r.exigences, 12, 240), questions: questions(r.questions, 4) });
    if (j.adultes && !(pf.db.joueur(j.createur.id) || {}).majeur) { Object.assign(j, { etat: 'echec', refuse: true, echec: 'Ce jeu serait réservé aux majeurs, et ton profil n’indique pas que tu l’es.' }); return ecrire(j); }
    if (j.questions.length) { Object.assign(j, { etat: 'questions', moment: 'avant' }); return ecrire(j); }
    return fabriquer(j);
  }
  // Une copie refusée laisse une trace dans jeu.json : la raison, et le début et la fin de la réponse.
  function copie(j, brut, avant) {
    try { return decouper(brut, avant); } catch (e) { const t = String(brut ?? ''); j.refus = [...(j.refus || []), { t: Date.now(), raison: e.message, longueur: t.length, debut: t.slice(0, 300), fin: t.slice(-300) }].slice(-5); console.log(`Atelier, « ${j.nom || j.id} », copie refusée :`, e.message, `(${t.length} caractères)`); ecrire(j); throw e; }
  }
  // Le développeur écrit, LAIP essaie, le développeur corrige : jusqu'à ce que tout passe.
  function essayer(j, c) {
    const passe = banc.then(() => { if (travaux.get(j.id).stop) throw new Abandon(); return simuler(j, c); }); banc = passe.catch(() => {}); return passe;
  }
  async function mettreAuPoint(j, c) {
    let r, tour = 0, raison = '';
    for (;;) {
      etape(j, tour ? `Nouvel essai après correction ${tour}` : 'LAIP joue des parties simulées et regarde les écrans');
      r = await essayer(j, c); if (travaux.get(j.id).stop) throw new Abandon();
      if (!r.erreurs.length || tour >= ESSAIS_MAX) break;
      tour++; etape(j, `Le développeur corrige ${r.erreurs.length > 1 ? r.erreurs.length + ' défauts' : 'un défaut'}`);
      j.journal = [...(j.journal || []), ...r.erreurs].slice(-40);
      try { c = copie(j, await claude(j, pour(correcteur, j, c, raison ? [...r.erreurs, 'Ta correction précédente a été refusée : ' + raison] : r.erreurs)), c); raison = ''; } catch (e) { if (e instanceof Abandon || tour >= ESSAIS_MAX) throw e; raison = e.message; }
    }
    // Un détail d'affichage n'empêche pas de jouer ; une règle qui plante, si.
    const graves = r.erreurs.filter((e) => !/^(Télé|Téléphone|Écran)/.test(e));
    if (graves.length || r.erreurs.some((e) => /^Écran : (écran|la fonction|geste)/.test(e))) throw new Error('Le jeu n’est pas assez stable après plusieurs corrections. Dernier défaut : ' + (graves[0] || r.erreurs[0]).slice(0, 220));
    return { c, r };
  }
  function garder(j, c, r) {
    const v = suivante(j), d = dossier(j, v); mkdirSync(d, { recursive: true });
    writeFileSync(join(d, 'logique.js'), c.logique); writeFileSync(join(d, 'ecran.js'), c.ecran); writeFileSync(join(d, 'style.css'), c.css || '');
    j.verifie = { parties: r.parties, ecran: r.ecranVerifie, reste: r.erreurs.length, vu: r.images.length > 0, minutes: Math.round(r.minutes) || j.minutes };
    j.version = v; j.versions = [...(j.versions || []), { v, t: Date.now(), quoi: j.retouche || 'Première version', par: j.pilote, ...releve(j) }]; elaguer(j);
  }
  // Le travail en cours, gardé à chaque étape : un arrêt de LAIP ou un échec ne fait refaire que l'étape interrompue.
  function brouillon(j, pas, c) { const d = join(RACINE, j.id, 'brouillon'); mkdirSync(d, { recursive: true }); writeFileSync(join(d, 'logique.js'), c.logique); writeFileSync(join(d, 'ecran.js'), c.ecran || ''); writeFileSync(join(d, 'style.css'), c.css || ''); j.pas = pas; ecrire(j); return c; }
  function repris(j) { const d = join(RACINE, j.id, 'brouillon'), l = (f) => (existsSync(join(d, f)) ? readFileSync(join(d, f), 'utf8') : ''); return j.pas && l('logique.js') ? { logique: l('logique.js'), ecran: l('ecran.js'), css: l('style.css') } : null; }
  async function ecrireCopie(j, agent, avant) { // une copie illisible a droit à un second essai
    try { return copie(j, await claude(j, agent), avant); } catch (e) { if (e instanceof Abandon || e.lent || e.pleine || e.limite) throw e; etape(j, 'Le développeur recommence sa copie'); return copie(j, await claude(j, agent), avant); }
  }
  // Deux programmeurs plutôt qu'un : les règles d'abord, essayées seules, puis les écrans, écrits d'après de vraies vues de parties simulées. Chacun a tout son temps.
  async function fabriquer(j) {
    let c = repris(j);
    if (!c) {
      etape(j, 'Le développeur programme les règles et les robots'); c = await ecrireCopie(j, pour(developpeur, j), { ecran: '' }); c.ecran = '';
      c = brouillon(j, 'logique', { ...(await mettreAuPoint(j, c)).c, ecran: '' });
    }
    if (j.pas === 'logique') {
      etape(j, 'Le dessinateur crée le décor, les personnages et les écrans'); const r = await essayer(j, { ...c, ecran: '' });
      c = brouillon(j, 'ecran', await ecrireCopie(j, pour(peintre, j, c, apercus(r.photos || [])), { logique: c.logique }));
    }
    return finaliser(j, c, true);
  }
  // Une vue de la télé et une d'un téléphone par phase, telles que le jeu les enverra : l'écran s'écrit d'après elles.
  function apercus(photos) {
    const vus = new Set(), l = []; for (const p of photos) { let ph; try { const v = JSON.parse(p.tele); ph = v.bilan ? 'bilan' : v.phase; } catch { continue; } if (vus.has(ph) || l.length >= 7) continue; vus.add(ph); l.push({ phase: ph, tele: p.tele.slice(0, 3500), joueur: p.joueurs[0].vue.slice(0, 3500) }); } return l;
  }
  async function retoucher(j) {
    let c = repris(j);
    if (!c) { etape(j, 'Le développeur fait tes changements'); const avant = code(j); c = brouillon(j, 'ecran', await ecrireCopie(j, pour(retoucheur, j, avant, j.retouche), avant)); }
    return finaliser(j, c, true);
  }
  async function finaliser(j, c, relire) {
    let { c: bon, r } = await mettreAuPoint(j, c); j.questions = [];
    // Le jeu marche : une passe entière pour le rendre beau et nerveux. Si elle casse quelque chose que l'on n'arrive pas à réparer, on garde le jeu d'avant.
    if (relire && j.pas === 'ecran' && j.contrat >= 2 && (j.quoi !== 'retoucher' || (j.retouche || '').length > 160)) try {
      brouillon(j, 'ecran', bon); etape(j, 'Le metteur en scène soigne le dessin, le rythme et les sensations');
      const e = await mettreAuPoint(j, copie(j, await claude(j, pour(metteurEnScene, j, bon, r.mesures, r.images)), bon)); bon = e.c; r = e.r;
    } catch (e) { if (e instanceof Abandon) throw e; console.log('Atelier, mise en scène ignorée :', e.message); }
    if (relire) brouillon(j, 'scene', bon);
    if (relire) try {
      etape(j, 'Le relecteur compare le jeu à tes règles');
      const a = pour(relecteur, j, bon, r.mesures, r.images), l = await claude(j, a).catch((e) => { if (e instanceof Abandon || e.lent || !a.images.length) throw e; console.log('Atelier, relecture sans images :', e.message); return claude(j, pour(relecteur, j, bon, r.mesures, [])); }), problemes = lignes(l.problemes, 6, 500); let dit = l;
      if (problemes.length) {
        etape(j, 'Le développeur règle les remarques du relecteur'); j.journal = [...(j.journal || []), ...problemes].slice(-40);
        const essai = await mettreAuPoint(j, copie(j, await claude(j, pour(correcteur, j, bon, problemes)), bon)); bon = essai.c; r = essai.r;
        // Le jeu vient de changer : ce que le relecteur en disait peut être devenu faux.
        etape(j, 'Le relecteur met les règles à jour'); dit = await claude(j, pour(conclusion, j, bon, r.mesures, problemes));
      }
      if (phrases(dit.regles).length >= 2) j.regles = phrases(dit.regles);
      if (propre(dit.equilibre, 700)) j.equilibre = propre(dit.equilibre, 700);
      j.questions = questions(dit.questions, 3);
    } catch (e) { if (e instanceof Abandon) throw e; console.log('Atelier, relecture ignorée :', e.message); } // le jeu a déjà passé les essais
    if (/kit\.scene3d\b/.test(bon.ecran)) j.rendu = '3d'; garder(j, bon, r); Object.assign(j, { etat: 'essai', moment: 'apres', retouche: null, plaintes: [], echec: null, pas: null, reprises: 0, relances: null }); rmSync(join(RACINE, j.id, 'brouillon'), { recursive: true, force: true }); ecrire(j);
  }
  const METIERS = { concevoir, fabriquer, retoucher }; let ferme = false;
  function avancer() {
    while (file.length && travaux.size < reglages().ensemble) demarrer(file.shift());
  }
  function demarrer({ j, quoi }) {
    travaux.set(j.id, { j, quoi, debut: Date.now(), stop: false, enfant: null, vus: new Map() });
    Object.assign(j, { etat: 'travail', quoi, echec: null, etapes: [], debut: j.avance && j.debut || Date.now(), avance: false }); ecrire(j);
    METIERS[quoi](j).catch((e) => {
      if (ferme) return; // LAIP s'arrête : la fiche reste « en fabrication », et la suite se fera au prochain démarrage
      if (!(e instanceof Abandon)) console.log(`Atelier, « ${j.nom || j.id} » :`, e.message);
      if (!jeux.has(j.id)) return;
      // Une retouche ratée laisse la version précédente jouable.
      const m = e instanceof Abandon ? 'Tu as arrêté la fabrication.' : e.message;
      Object.assign(j, { etat: j.version && quoi === 'retoucher' ? 'essai' : 'echec', echec: m }); ecrire(j);
    }).finally(() => { if (ferme) return; nettoyerFond(fondDe(j)); travaux.delete(j.id); n++; pf.diffuser(); avancer(); });
  }
  function lancer(j, quoi, reprise) {
    const r = reglages(); if (!r.actif) throw new Error('L’atelier est fermé dans les réglages du PC.');
    if (!pf.ia.claudeInstalle()) throw new Error('Claude Code n’est pas installé sur le PC : l’atelier ne peut pas travailler.');
    if (!reprise) j.pas = null; j.reprises = 0; j.relances = null; // relancé par un joueur : chaque étape retrouve sa pleine réflexion
    if (!reprise && (quoi !== 'fabriquer' || j.compte !== 'ouvert')) { const c = jour(); if (c.n >= r.parJour) throw new Error(`L’atelier a déjà travaillé ${r.parJour} fois aujourd’hui. Reviens demain, ou change la limite dans les réglages du PC.`); c.n++; pf.db.reglage('atelier-jour', c); }
    j.compte = quoi === 'concevoir' ? 'ouvert' : null; // une création ne compte qu'une fois : l'idée, puis sa fabrication
    Object.assign(j, { etat: 'file', quoi, echec: null }); file.push({ j, quoi }); ecrire(j); avancer();
  }

  // ---------- ce que l'application demande ----------
  const publics = () => [...jeux.values()].filter((j) => j.etat !== 'supprime' && j.publie && j.version).sort((a, b) => b.publie - a.publie).map((j) => enVersion(j, j.versionPublique));
  // Un jeu publié évolue sur place, quel que soit celui qui le demande. Le pilote, le dernier à l'avoir fait évoluer, essaie sa version avant les autres.
  const pilote = (j) => j.pilote ?? j.createur.id, sien = (j, id) => j.createur.id === id || (j.mains || []).includes(id), livre = (j) => j.createur.id === 0;
  const prendre = (j, qui) => { j.pilote = qui.id; if (!sien(j, qui.id)) j.mains = [...(j.mains || []), qui.id]; };
  const enCours = () => [...travaux.values()], enChantier = (id) => [...file, ...enCours()].filter((x) => pilote(x.j) === id).length >= 5;
  const revenir = (j, v) => { Object.assign(j, enVersion(j, v)); };
  const court = (j) => ({ id: 'cree:' + j.id, nom: j.nom, icone: j.icone, accroche: j.accroche, duree: `${j.min === j.max ? j.min : j.min + ' à ' + j.max} joueurs, ${(j.verifie && j.verifie.minutes) || j.minutes} min environ`, adultes: j.adultes, createur: j.createur, version: j.version, style: j.style, section: sectionDe(j), ambiance: j.ambiance, min: j.min, max: j.max, social: j.contrat >= 2, standard: !!j.standard }); // social : l'écran sait se partager entre la télé et le téléphone
  const complet = (j) => ({ ...court(j), id: j.id, etat: j.etat, etape: j.etape, etapes: j.etapes, debut: j.debut, moment: j.moment, demande: j.demande, ambiance: j.ambiance, regles: j.regles, equilibre: j.equilibre, questions: j.questions, echec: j.echec, refuse: j.refuse, quoi: j.quoi, publie: !!j.publie, versionPublique: j.versionPublique, promotion: j.promotion || null, verifie: j.verifie, versions: (j.versions || []).map(({ v, t, quoi }) => ({ v, t, quoi })), plaintes: (j.plaintes || []).length, rang: file.findIndex((x) => x.j === j) + 1, retouche: j.retouche, cree: j.cree, proposee: j.proposee, inspire: j.inspire && { ...j.inspire, la: !!(jeux.get(j.inspire.id) || {}).publie && jeux.get(j.inspire.id).etat !== 'supprime' } });
  const arreter = (t) => { t.stop = true; if (t.enfant) t.enfant.kill(); };
  // Ce que l'écran demande au téléphone : l'accord et l'essai se font pendant la lecture des règles, avant le départ.
  const besoins = (ecran) => [/kit\.micro\b/.test(ecran) && 'micro', /kit\.(incliner|pencher|volant|tourner)\b/.test(ecran) && 'mouvement', /kit\.camera\b/.test(ecran) && 'camera', /kit\.camera\b/.test(ecran) && /avant: *true/.test(ecran) && 'selfie'].filter(Boolean);
  const refus = (m) => { throw new Error(m); };

  return {
    simuler, code: (id, v) => code(jeux.get(id), v), dossierDe: (id) => jeux.get(id), reglages, essais,
    regler(o) { pf.db.reglage('atelier', { actif: o.actif !== false, modele: ['sonnet', 'opus', 'fable'].includes(o.modele) ? o.modele : 'opus', parJour: entre(o.parJour, 0, 50, 20), ensemble: entre(o.ensemble, 1, 5, 3) }); n++; pf.diffuser(); avancer(); },
    // Un jeu publié peut rejoindre les jeux de LAIP dans le hall. N'importe lequel de ses auteurs le propose, seul le PC hôte décide, dans les deux sens.
    proposes: () => [...jeux.values()].filter((j) => j.etat !== 'supprime' && j.publie && (j.promotion || {}).etat === 'demande').length,
    promouvoir(id, oui) {
      const j = typeof id === 'string' && jeux.get(id); if (!j || j.etat === 'supprime' || !j.publie) refus('Ce jeu n’est pas publié.');
      j.promotion = oui || j.standard ? null : { ...j.promotion, etat: 'refus' }; j.standard = oui ? j.standard || Date.now() : 0; ecrire(j);
    },
    etatPC: () => ({ reglages: reglages(), aujourdhui: jour().n, navigateur: !!navigateur(), jeux: [...jeux.values()].filter((j) => j.etat !== 'supprime').map(complet) }),
    // Le jeu tel que le salon le lance. En essai, le créateur et le pilote jouent la dernière version ; les autres, la version publiée.
    fiche(cle, joueur) {
      const j = typeof cle === 'string' && cle.startsWith('cree:') && jeux.get(cle.slice(5)); if (!j || j.etat === 'supprime' || !j.version) return null;
      const v = joueur === undefined || joueur === j.createur.id || joueur === pilote(j) ? j.version : j.publie ? j.versionPublique : 0; if (!v) return null;
      const x = enVersion(j, v); return { ...court(x), regles: x.regles, jeu: j.id, version: v, classe: SalonCree.prototype, code: code(j, v), besoins: besoins(code(j, v).ecran) };
    },
    // Les mêmes règles dites plus court : le code ne change pas, les questions restent ouvertes, le texte d'avant reste dans la version d'avant.
    recrireRegles(id, texte) {
      const j = jeux.get(id), l = phrases(texte); if (!j || j.etat !== 'essai' || !j.version) refus('Jeu introuvable, ou en fabrication.'); if (l.length < 2) refus('Il faut au moins deux règles.');
      const v = suivante(j), c = code(j), d = dossier(j, v), publiee = j.version === j.versionPublique; mkdirSync(d, { recursive: true }); writeFileSync(join(d, 'logique.js'), c.logique); writeFileSync(join(d, 'ecran.js'), c.ecran); writeFileSync(join(d, 'style.css'), c.css);
      Object.assign(j, { regles: l, version: v }); if (publiee) j.versionPublique = v; j.versions.push({ v, t: Date.now(), quoi: 'Règles raccourcies', par: pilote(j), ...releve(j) }); elaguer(j); ecrire(j); return j;
    },
    heritier: (id) => { for (let k = 0, j; k < 9 && /^cree:/.test(id) && (j = jeux.get(id.slice(5))) && j.fondu; k++) id = 'cree:' + j.fondu; return id; },
    publics: () => publics().map(court), noms: () => Object.fromEntries([...jeux.values()].filter((j) => j.nom).map((j) => ['cree:' + j.id, (jeux.get(j.fondu) || j).nom])),
    renommer: (id, { pseudo, emoji }) => { for (const j of jeux.values()) if (j.createur.id === id) { Object.assign(j.createur, { pseudo, emoji }); ecrire(j); } },
    resume: (joueur) => ({ n, travail: enCours().length ? { nom: enCours().map((t) => t.j.nom || 'un nouveau jeu').join(', '), nombre: travaux.size } : null, miens: joueur ? [...jeux.values()].filter((j) => sien(j, joueur) && j.etat !== 'supprime').map((j) => ({ id: j.id, etat: j.etat, nom: j.nom, icone: j.icone, publie: !!(j.publie && j.version === j.versionPublique), etape: j.etat === 'travail' ? j.etape : null })) : [], autres: joueur ? enCours().filter((t) => !sien(t.j, joueur)).map((t) => t.j.nom || 'Un nouveau jeu') : [] }),
    vue: (joueur) => ({ styles: Object.entries(STYLES).map(([id, s]) => ({ id, nom: s.nom, icone: s.icone, accroche: s.accroche })), ambiances: Object.keys(AMBIANCES), ouvert: reglages().actif && pf.ia.claudeInstalle(), reste: Math.max(0, reglages().parJour - jour().n), enCours: travaux.size, ensemble: reglages().ensemble, miens: [...jeux.values()].filter((j) => sien(j, joueur) && j.etat !== 'supprime').sort((a, b) => b.maj - a.maj).map(complet), moi: joueur, autres: publics().filter((j) => !sien(j, joueur)).map((j) => (livre(j) ? { ...complet(jeux.get(j.id)), livre: true } : { ...court(j), id: j.id })) }),
    occupe: () => travaux.size > 0 || file.length > 0,
    ecran(id, v) { const j = jeux.get(id); if (!j || !(j.versions || []).some((x) => x.v === v)) refus('Jeu introuvable.'); const c = code(j, v); return { ecran: c.ecran, css: c.css, ambiance: j.ambiance }; },
    plainte(cle, texte) { const j = jeux.get(cle); if (!j) return; j.plaintes = [...new Set([...(j.plaintes || []), propre(texte, 400)])].slice(-8); ecrire(j); },
    agir(qui, b, surPC) {
      if (b.quoi === 'creer') {
        const demande = propre(b.demande, 3000); if (demande.length < 10) refus('Décris ton jeu en une phrase ou deux.');
        if (!Object.hasOwn(STYLES, b.style) || !Object.hasOwn(AMBIANCES, b.ambiance)) refus('Choisis un style et une ambiance.');
        if (enChantier(qui.id)) refus('Tu as déjà cinq jeux en fabrication. Attends que l’un d’eux soit prêt.');
        const j = { id: randomBytes(5).toString('hex'), demande, style: b.style, ambiance: b.ambiance, createur: { id: qui.id, pseudo: qui.pseudo, emoji: qui.emoji }, pilote: qui.id, nom: '', regles: [], reponses: [], version: 0, contrat: 2, cree: Date.now() };
        lancer(j, 'concevoir'); jeux.set(j.id, j); n++; return { id: j.id };
      }
      const j = jeux.get(b.id); if (!j || j.etat === 'supprime') refus('Jeu introuvable.');
      // Faire évoluer un jeu publié est ouvert à tous : la version d'avant reste dans la liste. Le retirer ou le supprimer revient à son créateur, ou au PC.
      if (b.quoi === 'adapter') b = { ...b, quoi: 'modifier' }; // le nom de cette demande avant la 0.7
      const droit = sien(j, qui.id) || (livre(j) || b.quoi === 'modifier') && j.publie;
      if (['supprimer', 'retirer'].includes(b.quoi) ? j.createur.id !== qui.id && !surPC : !droit) refus('Seule la personne qui a créé ce jeu peut faire ça.');
      if (j.adultes && j.createur.id !== qui.id && !surPC && !(pf.db.joueur(qui.id) || {}).majeur) refus('Ce jeu est réservé aux majeurs.');
      const auTravail = ['file', 'travail'].includes(j.etat);
      if (b.quoi === 'annuler') { const i = file.findIndex((x) => x.j === j); if (i >= 0) { file.splice(i, 1); Object.assign(j, { etat: j.version ? 'essai' : 'echec', echec: 'Tu as arrêté la fabrication.' }); ecrire(j); } else if (travaux.has(j.id)) arreter(travaux.get(j.id)); return {}; }
      if (auTravail) refus('Le jeu est en fabrication.');
      const rep = (l) => (j.questions || []).map((q, i) => ({ question: q.question, reponse: propre(l && l[i], 300) || q.choix[0], defaut: !propre(l && l[i], 300) || propre(l[i], 300) === q.choix[0] }));
      switch (b.quoi) {
        case 'repondre': {
          if (!(j.questions || []).length) return {};
          const r = rep(b.reponses), autres = r.filter((x) => !x.defaut), remarque = propre(b.remarque, 1500);
          if (j.moment === 'avant') { j.reponses.push(...r.map(({ question, reponse }) => ({ question, reponse }))); if (remarque) j.reponses.push({ question: 'Autre précision', reponse: remarque }); j.questions = []; return lancer(j, 'fabriquer'), {}; }
          if (!autres.length && !remarque) { j.questions = []; j.confirme = true; ecrire(j); return {}; } // les règles sont confirmées telles quelles
          j.reponses.push(...autres.map(({ question, reponse }) => ({ question, reponse }))); j.retouche = [...autres.map((x) => `${x.question} → ${x.reponse}`), remarque].filter(Boolean).join('\n'); j.questions = []; return lancer(j, 'retoucher'), {};
        }
        case 'modifier': { const t = propre(b.demande, 3000), p = b.reparer && (j.plaintes || []).length ? 'Erreurs vues pendant une vraie partie, à corriger :\n' + j.plaintes.join('\n') : ''; if (!j.version || t.length < 4 && !p) refus('Dis ce que tu veux changer.');
          if (pilote(j) !== qui.id && enChantier(qui.id)) refus('Tu as déjà cinq jeux en fabrication. Attends que l’un d’eux soit prêt.');
          const avant = { ...j }; if (!sien(j, qui.id) && j.version !== j.versionPublique) revenir(j, j.versionPublique); // on part de ce que tout le monde joue, pas de l'essai d'un autre
          prendre(j, qui); Object.assign(j, { retouche: [t, p].filter(Boolean).join('\n'), questions: [] });
          try { lancer(j, 'retoucher'); } catch (e) { for (const k of Object.keys(j)) delete j[k]; Object.assign(j, avant); throw e; } return { id: j.id };
        }
        case 'reprendre': if (j.refuse) refus('Reformule plutôt ta demande dans une nouvelle création.'); lancer(j, !j.plan ? 'concevoir' : j.version && j.retouche ? 'retoucher' : 'fabriquer', true); return {};
        case 'publier': if (!j.version) refus('Le jeu n’est pas encore prêt.'); Object.assign(j, { publie: j.publie || Date.now(), versionPublique: j.version, questions: [], echec: null }); if (j.proposee === j.version) j.proposee = null; ecrire(j); return {};
        case 'proposer': if (!j.publie) refus('Publie d’abord ce jeu.'); if (j.standard) refus('Ce jeu est déjà avec les jeux de LAIP.'); j.promotion = { etat: 'demande', par: qui.pseudo, t: Date.now() }; ecrire(j); return {};
        case 'deproposer': j.promotion = null; ecrire(j); return {};
        case 'retirer': Object.assign(j, { publie: 0, standard: 0, promotion: null }); ecrire(j); return {};
        case 'revenir': { if (!version(j, b.v) || !existsSync(join(dossier(j, b.v), 'logique.js'))) refus('Version introuvable.'); revenir(j, b.v); prendre(j, qui); j.questions = []; j.plaintes = []; ecrire(j); return {}; }
        case 'ignorer': j.proposee = null; ecrire(j); return {};
        // Une copie faite avant la 0.7 (« Sumo Néon 2 ») devient une version du jeu d'où elle vient, puis disparaît de la liste.
        case 'fondre': {
          const o = j.inspire && jeux.get(j.inspire.id); if (j.createur.id !== qui.id || !j.version) refus('Seule la personne qui a créé ce jeu peut faire ça.');
          if (!o || o.etat === 'supprime' || !o.publie) refus('Le jeu d’origine n’est plus là.'); if (['file', 'travail'].includes(o.etat)) refus('Le jeu d’origine est en fabrication.');
          fondre(j, o); n++; pf.diffuser(); return { id: o.id };
        }
        case 'supprimer': Object.assign(j, { etat: 'supprime', publie: 0, standard: 0, promotion: null }); ecrire(j); return {};
        default: refus('Action inconnue.');
      }
    },
    // LAIP s'arrête proprement (mise à jour, redémarrage) : cet arrêt-là n'use pas une des trois reprises.
    arreter: () => { for (const { j } of [...file, ...enCours()]) if (jeux.has(j.id)) { j.reprises = (j.reprises || 0) - 1; sauver(j); } ferme = true; for (const t of enCours()) if (t.enfant && !t.enfant.enFond) t.enfant.kill(); },
  };
}
