// L'atelier : un joueur décrit un jeu, Claude le conçoit et le programme sur ce PC, LAIP l'essaie, le joueur confirme les règles.
// Une seule fabrication à la fois. Les jeux vivent dans <données>/jeux/<id>/ : jeu.json, puis un dossier par version.
import { spawn } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { Moteur } from './moteur.js';
import { AMBIANCES, concepteur, correcteur, decouper, developpeur, relecteur, retoucheur, STYLES } from './agents.js';
import { jugerPartie, jugerTalent, jugerTemps, lireEcran, part } from './controles.js';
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

function navigateur() {
  if (process.env.LAIP_NAVIGATEUR !== undefined) return process.env.LAIP_NAVIGATEUR || null;
  const w = ['ProgramFiles(x86)', 'ProgramFiles', 'LOCALAPPDATA'].map((k) => process.env[k]).filter(Boolean);
  const l = process.platform === 'win32' ? [...w.map((d) => join(d, 'Microsoft/Edge/Application/msedge.exe')), ...w.map((d) => join(d, 'Google/Chrome/Application/chrome.exe'))]
    : ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/microsoft-edge', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'];
  return l.find((f) => existsSync(f)) || null;
}

export function creerAtelier(pf, dossierDonnees) {
  const RACINE = join(dossierDonnees, 'jeux'), jeux = new Map(), essais = new Map(); mkdirSync(RACINE, { recursive: true });
  let n = 1, travail = null; const file = [];
  const reglages = () => ({ actif: true, modele: 'opus', parJour: 8, ...(pf.db.reglage('atelier') || {}) });
  const jour = () => { const j = new Date().toLocaleDateString('fr-CA'), c = pf.db.reglage('atelier-jour'); return c && c.jour === j ? c : { jour: j, n: 0 }; };
  const ecrire = (j) => { j.maj = Date.now(); const f = join(RACINE, j.id, 'jeu.json'); mkdirSync(join(RACINE, j.id), { recursive: true }); writeFileSync(f + '.tmp', JSON.stringify(j, null, 1)); renameSync(f + '.tmp', f); n++; pf.diffuser(); };
  const dossier = (j, v) => join(RACINE, j.id, 'v' + v);
  const code = (j, v = j.version) => { const d = dossier(j, v), l = (f) => (existsSync(join(d, f)) ? readFileSync(join(d, f), 'utf8') : ''); return { logique: l('logique.js'), ecran: l('ecran.js'), css: l('style.css') }; };
  // Les jeux offerts avec LAIP (offerts/<id>/) sont posés ici une fois, ou remis à jour. Supprimés dans /hote, ils ne reviennent pas.
  for (const id of readdirSync(OFFERTS)) try {
    const j = JSON.parse(readFileSync(join(OFFERTS, id, 'jeu.json'), 'utf8')), f = join(RACINE, id, 'jeu.json'), la = existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null;
    if (la && (la.etat === 'supprime' || la.version >= j.version)) continue;
    const d = join(RACINE, id, 'v' + j.version); mkdirSync(d, { recursive: true }); for (const x of ['logique.js', 'ecran.js', 'style.css']) copyFileSync(join(OFFERTS, id, x), join(d, x)); writeFileSync(f, JSON.stringify(j, null, 1));
  } catch (e) { console.log('Jeu offert ignoré,', id, ':', e.message); }
  for (const id of readdirSync(RACINE)) try {
    const j = JSON.parse(readFileSync(join(RACINE, id, 'jeu.json'), 'utf8')); if (j.id !== id) continue; jeux.set(id, j);
    if (['file', 'travail'].includes(j.etat)) Object.assign(j, { etat: 'echec', echec: 'LAIP s’est arrêté pendant la fabrication. Tu peux la reprendre.' });
  } catch { /* dossier étranger ou abîmé : ignoré */ }

  // ---------- essais automatiques ----------
  async function simuler(j, c) {
    const m = new Moteur(), erreurs = [], normales = [], neuf = j.contrat >= 2, o = { collectif: !!j.collectif }; let photos = [], joueurs = [], temps = [], fort = null, paresse = null; // les jeux d'avant la 0.7 n'ont pas de bilan : on ne le leur demande pas
    try {
      const { cadence } = await m.charger(c.logique);
      const min = Math.max(1, j.min), max = Math.max(min, j.max), nb = [...new Set([Math.max(2, min), Math.min(max, Math.max(4, min)), max])].filter((x) => x >= min && x <= max);
      const plans = []; for (const k of nb.length ? nb : [min]) for (const g of [11, 42]) plans.push(['normal', k, g]);
      const milieu = Math.min(max, Math.max(3, min)); plans.push(['bruit', milieu, 7], ['bruit', max, 8], ['inactif', milieu, 9]); if (max > min) plans.push(['depart', Math.max(min + 1, milieu), 10]);
      for (const [mode, k, graine] of plans) {
        try {
          const r = await m.appeler('simuler', { n: k, min, graine, mode, minutes: 20, controle: neuf }, 12000); if (neuf) { temps.push(...(mode === 'inactif' || mode === 'normal' ? r.temps : [])); }
          if (mode === 'normal') { normales.push({ k, ...r, photos: undefined }); if (k === milieu || !photos.length) { photos = r.photos; joueurs = r.joueurs; } }
        } catch (e) {
          const quoi = { normal: 'partie normale', bruit: 'partie où un joueur envoie des actions absurdes', inactif: 'partie où personne ne touche son écran', depart: 'partie où un joueur s’en va' }[mode];
          erreurs.push(`Simulation, ${quoi}, ${k} joueurs : ${e.message}`); if (m.mort) throw new Error(m.mort);
        }
        if (erreurs.length >= 4) break;
      }
      const sieges = {}, longues = normales.map((r) => r.duree / 60000);
      if (normales.length && !erreurs.length) {
        if (Math.max(...longues) > 14) erreurs.push(`Les parties durent jusqu'à ${Math.max(...longues).toFixed(1)} minutes en simulation. Vise ${j.minutes} minutes, 12 au plus.`);
        if (Math.min(...longues) < 0.5) erreurs.push(`Une partie simulée finit en ${Math.round(Math.min(...longues) * 60)} secondes : c'est trop court.`);
        else if (j.minutes && Math.max(...longues) < j.minutes * 0.5) erreurs.push(`Les parties simulées durent ${Math.max(...longues).toFixed(1)} minutes au plus, pour ${j.minutes} annoncées : allonge-les (manches, objectif) jusqu'à ${j.minutes} minutes environ.`);
        if (normales.every((r) => new Set(Object.values(r.scores)).size === 1) && milieu > 1) erreurs.push('Dans toutes les parties simulées, tous les joueurs finissent avec le même score : les robots ne jouent pas, ou les points ne comptent pas.');
        if (neuf) {
          for (const r of normales) for (const e of jugerPartie(r, o)) if (!erreurs.includes(e) && erreurs.length < 5) erreurs.push(e);
          erreurs.push(...jugerTemps(temps)); if (j.style === 'arcade' && !normales.every((r) => r.phases[0] === 'depart')) erreurs.push('Le jeu va vite et commence sans prévenir : ouvre-le par une phase « depart » de 3 secondes, avec kit.depart(vue.reste).');
        }
        const k = milieu; if (k > 1) for (let g = 100; g < 116; g++) { const r = await m.appeler('simuler', { n: k, min, graine: g, mode: 'normal', minutes: 20, niveaux: neuf ? Object.fromEntries(Array.from({ length: k }, (_, i) => [i + 1, 0.6])) : undefined }, 12000), v = Math.max(...Object.values(r.scores)), g1 = Object.keys(r.scores).filter((x) => r.scores[x] === v); for (const x of g1) sieges[x] = (sieges[x] || 0) + 1 / g1.length; }
        // Un robot habile contre des maladroits, puis un joueur qui ne touche à rien : le talent doit payer, la paresse non.
        if (neuf && k > 1 && !o.collectif && !erreurs.length) {
          const jouer = async (nb, f) => { let s = 0; for (let g = 0; g < nb; g++) { const id = String(1 + g % k), r = await m.appeler('simuler', { n: k, min, graine: 300 + g, minutes: 20, ...f(id) }, 12000); s += part(r.scores, id); } return s / nb; };
          fort = await jouer(60, (id) => ({ mode: 'talent', niveaux: Object.fromEntries(Array.from({ length: k }, (_, i) => [i + 1, String(i + 1) === id ? 1 : 0.15])) })); paresse = await jouer(16, (id) => ({ mode: 'paresse', paresseux: id })); erreurs.push(...jugerTalent(fort, paresse, j.style));
        }
      }
      const mesures = [`Cadence ${cadence}. ${normales.length} parties simulées jusqu'au bout.`, ...normales.map((r) => `${r.k} joueurs : ${(r.duree / 60000).toFixed(1)} min, scores ${Object.values(r.scores).join(' / ')}, ${r.penalites} pénalités.`), Object.keys(sieges).length ? `Victoires par place à la table sur 16 parties à ${milieu} joueurs : ${Array.from({ length: milieu }, (_, i) => (sieges[i + 1] || 0).toFixed(1)).join(' / ')}.` : '', fort !== null ? `Un robot habile bat ${Math.round(fort * 100)} % de ses adversaires maladroits, un joueur qui ne fait rien en bat ${Math.round(paresse * 100)} % (50 % = hasard).` : ''].filter(Boolean).join('\n');
      const ecran = erreurs.length ? { erreurs: [], fait: false } : await regarder(j, c, photos, joueurs, m);
      return { erreurs: [...erreurs, ...ecran.erreurs], mesures, images: ecran.images || [], talent: fort, ecranVerifie: ecran.fait, parties: (fort !== null ? 76 : 0) + normales.length + (Object.keys(sieges).length ? 16 : 0) + plans.length - normales.length, minutes: longues.length ? longues.reduce((a, b) => a + b, 0) / longues.length : 0 };
    } catch (e) { return { erreurs: [...erreurs, e.message.startsWith('logique') || erreurs.length ? e.message : 'Logique : ' + e.message], mesures: '', ecranVerifie: false, parties: 0 }; } finally { m.fermer(); }
  }

  // Ouvre les écrans du jeu dans un navigateur invisible et les examine : erreurs, vide, débordements, boutons sans effet.
  async function regarder(j, c, photos, joueurs, m) {
    const sansTexte = c.ecran.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\/|'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"/g, "''"); // «?.» et «??» dans un texte sont permis
    if (/\?\.(?!\d)|\?\?/.test(sansTexte)) return { fait: false, erreurs: ['Écran : « ?. » et « ?? » sont interdits (vieilles télés). Utilise && et ||.'] };
    const lus = j.contrat >= 2 ? lireEcran(c.ecran) : [];
    const exe = navigateur(); if (!exe || !photos.length) return { fait: false, erreurs: lus };
    const cle = randomBytes(18).toString('base64url'), profil = mkdtempSync(join(tmpdir(), 'laip-ecran-')); let p;
    const rapport = await new Promise((oui) => {
      const garde = setTimeout(() => oui(null), 120000);
      essais.set(cle, { donnees: { social: j.contrat >= 2, code: { ...c, logique: undefined, ambiance: j.ambiance }, joueurs, photos: photos.map(({ etat, ...x }) => x) }, rendre: (r) => { clearTimeout(garde); oui(r); } });
      p = spawn(exe, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--mute-audio', '--no-proxy-server', `--user-data-dir=${profil}`, '--window-size=1300,1700', '--remote-debugging-port=0', ...(process.env.LAIP_NAVIGATEUR_OPTIONS || '').split(' ').filter(Boolean), `http://127.0.0.1:${pf.port}/essai.html#${cle}`], { stdio: 'ignore', windowsHide: true });
      if (travail) travail.enfant = p; p.on('error', () => { clearTimeout(garde); oui(null); });
    });
    const images = rapport && j.contrat >= 2 ? await photographier(profil, moments(photos)).catch((e) => { console.log('Atelier, pas d’images :', e.message); return []; }) : [];
    essais.delete(cle); p.kill(); setTimeout(() => { try { rmSync(profil, { recursive: true, force: true, maxRetries: 5, retryDelay: 400 }); } catch { /* Windows le tient encore : dossier temporaire */ } }, 1500).unref();
    if (!rapport || !Array.isArray(rapport.vues)) return { fait: false, erreurs: lus };
    const err = new Set([...(rapport.erreurs || []).slice(0, 5).map((e) => 'Écran : ' + propre(e, 400)), ...lus]); let gestes = 0;
    for (const v of rapport.vues) {
      const ph = photos[v.photo], r = v.r, ou = `${v.moi ? 'Téléphone' + ({ social: ' en mode social', petit: ' de petite taille (360 × 560)' }[v.format] || '') : 'Télé'}, ${(ph.t / 1000).toFixed(0)} s, vue ${(v.moi ? ph.joueurs.find((x) => x.id === v.moi).vue : ph.tele).slice(0, 160)}…`; if (!r) continue;
      if (r.texte < 3 && !r.toiles && r.elements < 5) err.add(`${ou} : l'écran est vide.`);
      if (r.deborde.length) err.add(`${ou} : des éléments sortent de l'écran sur le côté (${r.deborde.map((x) => propre(x, 40)).join(', ')}).`);
      if (!v.moi && r.hauteur > r.cadre + 12) err.add(`${ou} : le contenu fait ${r.hauteur} pixels de haut pour un écran de ${r.cadre}. La télé ne défile pas : réduis ou réorganise.`);
      if (r.petit.length) err.add(`${ou} : texte trop petit pour être lu (${r.petit.map((x) => propre(x, 40)).join(', ')}).`);
      if (j.contrat >= 2) {
        // Sur un petit écran, une manche ou un bouton qu'on tient doit être visible ; des boutons, seulement s'il y en a peu (un vote à douze peut défiler).
        const bas = (r.bas || []).filter((x) => x.tenue || r.boutons <= 6); if (v.format === 'petit' && bas.length && !ph.fin) err.add(`${ou} : il faut défiler pour atteindre une commande (${bas.map((x) => propre(x.nom, 30)).slice(0, 3).join(', ')}). Réduis ce qui est au-dessus.`);
        if (v.moi && (r.serre || []).length) err.add(`${ou} : boutons trop petits pour un pouce (${r.serre.map((x) => propre(x, 30)).join(', ')}).`);
        if (v.format === 'social' && r.decor) err.add(`${ou} : le terrain est encore dessiné sur le téléphone. En mode social, il est seulement sur la télé.`);
        if (r.lent > 14) err.add(`${ou} : le dessin prend ${r.lent} millisecondes par image, il va ramer. Peins le décor et les halos une fois dans kit.calque.`);
      }
      if (v.moi && !v.format && !ph.fin && r.actions.length) {
        gestes++; const effets = await m.appeler('essayer', { joueurs, essais: r.actions.map((a) => ({ t: ph.t, etat: ph.etat, id: v.moi, action: a })) }, 12000).catch((e) => { err.add('Action envoyée par un bouton : ' + e.message); return [true]; });
        if (!effets.some(Boolean)) err.add(`${ou} : aucun bouton n'a d'effet sur le jeu. Actions envoyées : ${JSON.stringify(r.actions.slice(0, 3)).slice(0, 200)}.`);
      }
    }
    if (!gestes && !err.size) err.add('Écran : sur aucun écran de téléphone essayé un joueur ne peut agir (ni bouton, ni manche, ni toile).');
    return { fait: true, images, erreurs: [...err].slice(0, 8) };
  }

  // Les moments à montrer au relecteur : un par phase, le premier et le plus avancé, quatre au plus.
  function moments(photos) {
    const phase = (p) => { try { return JSON.parse(p.tele).phase; } catch { return ''; } }, vus = {}; photos.forEach((p, i) => { const k = p.fin ? 'fin' : phase(p); (vus[k] ||= []).push(i); });
    const jeu = Object.entries(vus).filter(([k]) => !['depart', 'fin'].includes(k)), l = jeu.map(([, t]) => t[t.length - 1]); for (const [, t] of jeu) if (l.length < 4 && !l.includes(t[0])) l.push(t[0]); return l.slice(0, 4).sort((a, b) => a - b);
  }

  // ---------- fabrication ----------
  const etape = (j, texte) => { j.etape = texte; j.etapes = [...(j.etapes || []), { t: Date.now(), texte }].slice(-12); ecrire(j); };
  async function claude(j, agent) {
    if (travail.stop) throw new Abandon();
    j.appels = (j.appels || 0) + 1;
    const r = await pf.ia.claude(agent.consigne, agent.schema, { modele: reglages().modele, effort: agent.effort, images: agent.images, delai: agent.schema ? 600 : 900, suivi: (p) => { travail.enfant = p; } }).catch((e) => { throw travail.stop ? new Abandon() : e; });
    if (travail.stop) throw new Abandon(); return r;
  }
  async function concevoir(j) {
    etape(j, 'Le concepteur imagine ton jeu');
    const r = await claude(j, concepteur(j));
    if (propre(r.refus, 300)) { Object.assign(j, { etat: 'echec', refuse: true, echec: propre(r.refus, 300) }); return ecrire(j); }
    const min = entre(r.min, 1, 12, 2);
    Object.assign(j, { nom: propre(r.nom, 30) || 'Sans nom', icone: propre(r.icone, 8) || '🎲', accroche: propre(r.accroche, 140), regles: phrases(r.regles), min, max: entre(r.max, min, 12, 8), minutes: entre(r.minutes, 2, 10, 5), equilibre: propre(r.equilibre, 700), adultes: r.adultes === true, collectif: r.collectif === true, plan: propre(r.plan, 9000), questions: questions(r.questions, 4) });
    if (j.adultes && !(pf.db.joueur(j.createur.id) || {}).majeur) { Object.assign(j, { etat: 'echec', refuse: true, echec: 'Ce jeu serait réservé aux majeurs, et ton profil n’indique pas que tu l’es.' }); return ecrire(j); }
    if (j.questions.length) { Object.assign(j, { etat: 'questions', moment: 'avant' }); return ecrire(j); }
    return fabriquer(j);
  }
  // Une copie refusée laisse une trace dans jeu.json : la raison, et le début et la fin de la réponse.
  function copie(j, brut, avant) {
    try { return decouper(brut, avant); } catch (e) { const t = String(brut ?? ''); j.refus = [...(j.refus || []), { t: Date.now(), raison: e.message, longueur: t.length, debut: t.slice(0, 300), fin: t.slice(-300) }].slice(-5); console.log(`Atelier, « ${j.nom || j.id} », copie refusée :`, e.message, `(${t.length} caractères)`); ecrire(j); throw e; }
  }
  // Le développeur écrit, LAIP essaie, le développeur corrige : jusqu'à ce que tout passe.
  async function mettreAuPoint(j, c) {
    let r, tour = 0, raison = '';
    for (;;) {
      etape(j, tour ? `Nouvel essai après correction ${tour}` : 'LAIP joue des parties simulées et regarde les écrans');
      r = await simuler(j, c); if (travail.stop) throw new Abandon();
      if (!r.erreurs.length || tour >= ESSAIS_MAX) break;
      tour++; etape(j, `Le développeur corrige ${r.erreurs.length > 1 ? r.erreurs.length + ' défauts' : 'un défaut'}`);
      j.journal = [...(j.journal || []), ...r.erreurs].slice(-40);
      try { c = copie(j, await claude(j, correcteur(j, c, raison ? [...r.erreurs, 'Ta correction précédente a été refusée : ' + raison] : r.erreurs)), c); raison = ''; } catch (e) { if (e instanceof Abandon || tour >= ESSAIS_MAX) throw e; raison = e.message; }
    }
    // Un détail d'affichage n'empêche pas de jouer ; une règle qui plante, si.
    const graves = r.erreurs.filter((e) => !/^(Télé|Téléphone|Écran)/.test(e));
    if (graves.length || r.erreurs.some((e) => /^Écran : (écran|la fonction|geste)/.test(e))) throw new Error('Le jeu n’est pas assez stable après plusieurs corrections. Dernier défaut : ' + (graves[0] || r.erreurs[0]).slice(0, 220));
    return { c, r };
  }
  function garder(j, c, r) {
    const v = Math.max(0, ...(j.versions || []).map((x) => x.v)) + 1, d = dossier(j, v); mkdirSync(d, { recursive: true });
    writeFileSync(join(d, 'logique.js'), c.logique); writeFileSync(join(d, 'ecran.js'), c.ecran); writeFileSync(join(d, 'style.css'), c.css || '');
    j.version = v; j.versions = [...(j.versions || []), { v, t: Date.now(), quoi: j.retouche || 'Première version', regles: j.regles }].slice(-10);
    j.verifie = { parties: r.parties, ecran: r.ecranVerifie, reste: r.erreurs.length, vu: r.images.length > 0, minutes: Math.round(r.minutes) || j.minutes };
  }
  async function fabriquer(j) {
    etape(j, 'Le développeur écrit le jeu, c’est le plus long');
    let c; try { c = copie(j, await claude(j, developpeur(j))); } catch (e) { if (e instanceof Abandon) throw e; etape(j, 'Le développeur recommence sa copie'); c = copie(j, await claude(j, developpeur(j))); }
    return finaliser(j, c, true);
  }
  async function retoucher(j) {
    etape(j, 'Le développeur fait tes changements');
    const avant = code(j); return finaliser(j, copie(j, await claude(j, retoucheur(j, avant, j.retouche)), avant), true);
  }
  async function finaliser(j, c, relire) {
    let { c: bon, r } = await mettreAuPoint(j, c); j.questions = [];
    if (relire) try {
      etape(j, 'Le relecteur compare le jeu à tes règles');
      const a = relecteur(j, bon, r.mesures, r.images), l = await claude(j, a).catch((e) => { if (e instanceof Abandon || !a.images.length) throw e; console.log('Atelier, relecture sans images :', e.message); return claude(j, relecteur(j, bon, r.mesures, [])); }), problemes = lignes(l.problemes, 6, 500);
      if (problemes.length) {
        etape(j, 'Le développeur règle les remarques du relecteur'); j.journal = [...(j.journal || []), ...problemes].slice(-40);
        const essai = await mettreAuPoint(j, copie(j, await claude(j, correcteur(j, bon, problemes)), bon)); bon = essai.c; r = essai.r;
      }
      if (phrases(l.regles).length >= 2) j.regles = phrases(l.regles);
      if (propre(l.equilibre, 700)) j.equilibre = propre(l.equilibre, 700);
      j.questions = questions(l.questions, 3);
    } catch (e) { if (e instanceof Abandon) throw e; console.log('Atelier, relecture ignorée :', e.message); } // le jeu a déjà passé les essais
    garder(j, bon, r); Object.assign(j, { etat: 'essai', moment: 'apres', retouche: null, plaintes: [], echec: null }); ecrire(j);
  }
  const METIERS = { concevoir, fabriquer, retoucher };
  function avancer() {
    if (travail || !file.length) return;
    const { j, quoi } = file.shift(); travail = { j, quoi, debut: Date.now(), stop: false, enfant: null };
    Object.assign(j, { etat: 'travail', quoi, echec: null, etapes: [], debut: Date.now() });
    METIERS[quoi](j).catch((e) => {
      if (!(e instanceof Abandon)) console.log(`Atelier, « ${j.nom || j.id} » :`, e.message);
      if (!jeux.has(j.id)) return;
      // Une retouche ratée laisse la version précédente jouable.
      const m = e instanceof Abandon ? 'Tu as arrêté la fabrication.' : e.message;
      Object.assign(j, { etat: j.version && quoi === 'retoucher' ? 'essai' : 'echec', echec: m }); ecrire(j);
    }).finally(() => { travail = null; n++; pf.diffuser(); avancer(); });
  }
  function lancer(j, quoi) {
    const r = reglages(); if (!r.actif) throw new Error('L’atelier est fermé dans les réglages du PC.');
    if (!pf.ia.claudeInstalle()) throw new Error('Claude Code n’est pas installé sur le PC : l’atelier ne peut pas travailler.');
    if (quoi !== 'fabriquer' || j.compte !== 'ouvert') { const c = jour(); if (c.n >= r.parJour) throw new Error(`L’atelier a déjà travaillé ${r.parJour} fois aujourd’hui. Reviens demain, ou change la limite dans les réglages du PC.`); c.n++; pf.db.reglage('atelier-jour', c); }
    j.compte = quoi === 'concevoir' ? 'ouvert' : null; // une création ne compte qu'une fois : l'idée, puis sa fabrication
    Object.assign(j, { etat: 'file', quoi, echec: null }); file.push({ j, quoi }); ecrire(j); avancer();
  }

  // ---------- ce que l'application demande ----------
  const publics = () => [...jeux.values()].filter((j) => j.etat !== 'supprime' && j.publie && j.version).sort((a, b) => b.publie - a.publie);
  const court = (j) => ({ id: 'cree:' + j.id, nom: j.nom, icone: j.icone, accroche: j.accroche, duree: `${j.min === j.max ? j.min : j.min + ' à ' + j.max} joueurs, ${(j.verifie && j.verifie.minutes) || j.minutes} min environ`, adultes: j.adultes, createur: j.createur, version: j.version, style: j.style, ambiance: j.ambiance, min: j.min, max: j.max, social: j.contrat >= 2 }); // social : l'écran sait se partager entre la télé et le téléphone
  const complet = (j) => ({ ...court(j), id: j.id, etat: j.etat, etape: j.etape, etapes: j.etapes, debut: j.debut, moment: j.moment, demande: j.demande, ambiance: j.ambiance, regles: j.regles, equilibre: j.equilibre, questions: j.questions, echec: j.echec, refuse: j.refuse, quoi: j.quoi, publie: !!j.publie, versionPublique: j.versionPublique, verifie: j.verifie, versions: (j.versions || []).map(({ v, t, quoi }) => ({ v, t, quoi })), plaintes: (j.plaintes || []).length, rang: file.findIndex((x) => x.j === j) + 1, retouche: j.retouche, cree: j.cree, inspire: j.inspire });
  const refus = (m) => { throw new Error(m); };

  return {
    simuler, code: (id, v) => code(jeux.get(id), v), dossierDe: (id) => jeux.get(id), reglages, essais,
    regler(o) { pf.db.reglage('atelier', { actif: o.actif !== false, modele: ['sonnet', 'opus', 'fable'].includes(o.modele) ? o.modele : 'opus', parJour: entre(o.parJour, 0, 50, 8) }); n++; pf.diffuser(); },
    etatPC: () => ({ reglages: reglages(), aujourdhui: jour().n, navigateur: !!navigateur(), jeux: [...jeux.values()].filter((j) => j.etat !== 'supprime').map(complet) }),
    // Le jeu tel que le salon le lance. En essai, le créateur joue la dernière version ; les autres, la version publiée.
    fiche(cle, joueur) {
      const j = typeof cle === 'string' && cle.startsWith('cree:') && jeux.get(cle.slice(5)); if (!j || j.etat === 'supprime' || !j.version) return null;
      const v = joueur === undefined || joueur === j.createur.id ? j.version : j.publie ? j.versionPublique : 0; if (!v) return null;
      const passe = (j.versions || []).find((x) => x.v === v);
      return { ...court(j), nom: j.nom, regles: (passe && passe.regles) || j.regles, min: j.min, max: j.max, ambiance: j.ambiance, jeu: j.id, version: v, classe: SalonCree.prototype, code: code(j, v) };
    },
    publics: () => publics().map(court), noms: () => Object.fromEntries([...jeux.values()].filter((j) => j.nom).map((j) => ['cree:' + j.id, j.nom])),
    renommer: (id, { pseudo, emoji }) => { for (const j of jeux.values()) if (j.createur.id === id) { Object.assign(j.createur, { pseudo, emoji }); ecrire(j); } },
    resume: (joueur) => ({ n, travail: travail && travail.j.nom ? { nom: travail.j.nom, createur: travail.j.createur.pseudo } : travail ? { nom: 'un nouveau jeu', createur: travail.j.createur.pseudo } : null, miens: joueur ? [...jeux.values()].filter((j) => j.createur.id === joueur && j.etat !== 'supprime').map((j) => ({ id: j.id, etat: j.etat, nom: j.nom })) : [] }),
    vue: (joueur) => ({ styles: Object.entries(STYLES).map(([id, s]) => ({ id, nom: s.nom, icone: s.icone, accroche: s.accroche })), ambiances: Object.keys(AMBIANCES), ouvert: reglages().actif && pf.ia.claudeInstalle(), reste: Math.max(0, reglages().parJour - jour().n), enCours: travail ? travail.j.createur.id !== joueur : false, miens: [...jeux.values()].filter((j) => j.createur.id === joueur && j.etat !== 'supprime').sort((a, b) => b.maj - a.maj).map(complet), moi: joueur, autres: publics().filter((j) => j.createur.id !== joueur).map(court) }),
    occupe: () => !!travail || file.length > 0,
    ecran(id, v) { const j = jeux.get(id); if (!j || !(j.versions || []).some((x) => x.v === v)) refus('Jeu introuvable.'); const c = code(j, v); return { ecran: c.ecran, css: c.css, ambiance: j.ambiance }; },
    plainte(cle, texte) { const j = jeux.get(cle); if (!j) return; j.plaintes = [...new Set([...(j.plaintes || []), propre(texte, 400)])].slice(-8); ecrire(j); },
    agir(qui, b, surPC) {
      if (b.quoi === 'creer') {
        const demande = propre(b.demande, 3000); if (demande.length < 10) refus('Décris ton jeu en une phrase ou deux.');
        if (!Object.hasOwn(STYLES, b.style) || !Object.hasOwn(AMBIANCES, b.ambiance)) refus('Choisis un style et une ambiance.');
        if (file.filter((x) => x.j.createur.id === qui.id).length || travail && travail.j.createur.id === qui.id) refus('Un de tes jeux est déjà en fabrication. Attends qu’il soit prêt.');
        const j = { id: randomBytes(5).toString('hex'), demande, style: b.style, ambiance: b.ambiance, createur: { id: qui.id, pseudo: qui.pseudo, emoji: qui.emoji }, nom: '', regles: [], reponses: [], version: 0, contrat: 2, cree: Date.now() };
        lancer(j, 'concevoir'); jeux.set(j.id, j); n++; return { id: j.id };
      }
      const j = jeux.get(b.id); if (!j || j.etat === 'supprime') refus('Jeu introuvable.');
      // Modifier le jeu d'un autre, ou un jeu livré avec LAIP : on en fait sa version. L'original ne bouge pas.
      if (b.quoi === 'adapter') {
        const t = propre(b.demande, 3000), v = j.versionPublique; if (j.createur.id === qui.id) return this.agir(qui, { ...b, quoi: 'modifier' });
        if (!j.publie || !v) refus('Ce jeu n’est pas publié.'); if (t.length < 4) refus('Dis ce que tu veux changer.');
        if (j.adultes && !(pf.db.joueur(qui.id) || {}).majeur) refus('Ce jeu est réservé aux majeurs.');
        if (file.some((x) => x.j.createur.id === qui.id) || travail && travail.j.createur.id === qui.id) refus('Un de tes jeux est déjà en fabrication. Attends qu’il soit prêt.');
        const passe = (j.versions || []).find((x) => x.v === v), regles = (passe && passe.regles) || j.regles, noms = new Set([...jeux.values()].filter((x) => x.etat !== 'supprime').map((x) => x.nom)); let k = 2; while (noms.has(`${j.nom} ${k}`)) k++;
        const n2 = { id: randomBytes(5).toString('hex'), demande: j.demande, style: j.style, ambiance: j.ambiance, createur: { id: qui.id, pseudo: qui.pseudo, emoji: qui.emoji }, inspire: { id: j.id, nom: j.nom, pseudo: j.createur.pseudo }, nom: `${j.nom} ${k}`, icone: j.icone, accroche: j.accroche, regles, min: j.min, max: j.max, minutes: j.minutes, equilibre: j.equilibre, adultes: j.adultes, collectif: j.collectif, contrat: j.contrat, plan: j.plan, questions: [], reponses: [], verifie: j.verifie, version: 1, versions: [{ v: 1, t: Date.now(), quoi: `Copie de « ${j.nom} »`, regles }], retouche: t, cree: Date.now() };
        const c = code(j, v), d = dossier(n2, 1); mkdirSync(d, { recursive: true }); writeFileSync(join(d, 'logique.js'), c.logique); writeFileSync(join(d, 'ecran.js'), c.ecran); writeFileSync(join(d, 'style.css'), c.css || '');
        try { lancer(n2, 'retoucher'); } catch (e) { rmSync(join(RACINE, n2.id), { recursive: true, force: true }); throw e; }
        jeux.set(n2.id, n2); n++; pf.diffuser(); return { id: n2.id };
      }
      if (j.createur.id !== qui.id && !(surPC && ['supprimer', 'retirer'].includes(b.quoi))) refus('Seule la personne qui a créé ce jeu peut faire ça.');
      const auTravail = ['file', 'travail'].includes(j.etat);
      if (b.quoi === 'annuler') { const i = file.findIndex((x) => x.j === j); if (i >= 0) { file.splice(i, 1); Object.assign(j, { etat: j.version ? 'essai' : 'echec', echec: 'Tu as arrêté la fabrication.' }); ecrire(j); } else if (travail && travail.j === j) { travail.stop = true; if (travail.enfant) travail.enfant.kill(); } return {}; }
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
        case 'modifier': { const t = propre(b.demande, 3000), p = b.reparer && (j.plaintes || []).length ? 'Erreurs vues pendant une vraie partie, à corriger :\n' + j.plaintes.join('\n') : ''; if (!j.version || t.length < 4 && !p) refus('Dis ce que tu veux changer.'); j.retouche = [t, p].filter(Boolean).join('\n'); lancer(j, 'retoucher'); return {}; }
        case 'reprendre': if (j.refuse) refus('Reformule plutôt ta demande dans une nouvelle création.'); lancer(j, !j.plan ? 'concevoir' : j.version && j.retouche ? 'retoucher' : 'fabriquer'); return {};
        case 'publier': if (!j.version) refus('Le jeu n’est pas encore prêt.'); Object.assign(j, { publie: j.publie || Date.now(), versionPublique: j.version, questions: [], echec: null }); ecrire(j); return {};
        case 'retirer': j.publie = 0; ecrire(j); return {};
        case 'revenir': { const v = (j.versions || []).find((x) => x.v === b.v); if (!v) refus('Version introuvable.'); j.version = v.v; j.regles = v.regles; j.questions = []; j.plaintes = []; ecrire(j); return {}; }
        case 'supprimer': j.etat = 'supprime'; j.publie = 0; ecrire(j); return {};
        default: refus('Action inconnue.');
      }
    },
    arreter() { if (travail) { travail.stop = true; if (travail.enfant) travail.enfant.kill(); } },
  };
}
