// Le serveur de LAIP (Local AI Platform), lancé par server.js. Les téléphones et la télé n'ont besoin que d'un navigateur.
import http from 'node:http';
import https from 'node:https';
import { appendFileSync, renameSync, existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { createHash, randomBytes } from 'node:crypto';
import { dirname, extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import QRCode from 'qrcode';
import { ouvrir } from './lib/db.js';
import { corps as corpsDe, corpsNeuf, vueBete } from './lib/bete.js';
import { creerIA } from './lib/ia.js';
import { creerVoix, TIMBRES } from './lib/voix.js';
import { adresses, certificat } from './lib/reseau.js';
import { ouvrirPage } from './lib/navigateur.js';
import { passerDevant } from './lib/priorite.js';
import { portrait, TRAITS } from './lib/memoire.js';
import { bilan as bilanParis } from './lib/paris.js';
import { CARTES, JEUX, Salon } from './lib/salon.js';
import { racine, sectionDe, SECTIONS } from './lib/sections.js';
import { changerReactions, lireReactions, smiley } from './lib/reactions.js';
import './lib/evasion.js';
import './lib/zombies.js';
import './lib/ascenseur.js';
import './lib/spiritueux.js';
import './lib/toz.js';
import './lib/undercover.js';
import './lib/faussenote.js';
import './lib/comptoirs.js';
import './lib/colosse.js';
import './lib/noel.js';
import './lib/wagon.js';
import './lib/carnaval.js';
import './lib/volcan.js';
import './lib/porcelaine.js';
import './lib/comete.js';
import './lib/coquille.js';
import './lib/baston.js';
import './lib/flemme.js';
import './lib/vivante.js';
import './lib/bebe.js';
import './lib/criaturas.js';
import './lib/geant.js';
import './lib/dinos.js';
import './lib/marathon.js';
import './lib/ar.js';
import './lib/ar-nuit.js';
import { creerAgents } from './lib/agents.js';
import { creerAtelier } from './lib/atelier/index.js';

const ICI = dirname(fileURLToPath(import.meta.url)), PUBLIC = join(ICI, 'public');
const DONNEES = process.env.PARTY_DONNEES || join(ICI, 'donnees');
const PORT = +process.env.PARTY_PORT || 7777;

// L'empreinte des écrans servis. Une page ouverte avant une mise à jour voit qu'elle n'est plus la bonne et se recharge.
const versionSurDisque = () => { try { return JSON.parse(readFileSync(join(ICI, 'package.json'), 'utf8')).version; } catch { return NUMERO; } }, NUMERO = JSON.parse(readFileSync(join(ICI, 'package.json'), 'utf8')).version;
let pf = null;
const VERSION = NUMERO + '-' + readdirSync(PUBLIC).filter((f) => /\.(js|css|html)$/.test(f)).sort().reduce((x, f) => x.update(readFileSync(join(PUBLIC, f))), createHash('sha1')).digest('hex').slice(0, 8);
const voix = creerVoix(() => { if (pf && pf.diffuser) pf.diffuser(); }, DONNEES);

const db = ouvrir(DONNEES);
pf = { db, bete: db.bete(), salons: new Map(), flux: new Set() };
db.reglage('bete', pf.bete);
// Une seule fois : les étoiles données à Blitz et à Masques rejoignent celles de La Bête. Les anciennes restent en base, sans être montrées.
if (!db.reglage('modes-reunis')) { for (const id in JEUX) if (racine(JEUX, id) !== id) db.fondreNotes(id, racine(JEUX, id), true); db.reglage('modes-reunis', true); }
pf.ia = creerIA(pf);
pf.atelier = creerAtelier(pf, DONNEES);
// Des fichiers plus récents que le programme en marche : l'application propose de redémarrer.
let miseAJour = null;
setInterval(() => { const v = versionSurDisque(), m = v === NUMERO ? null : v; if (m !== miseAJour) { miseAJour = m; pf.diffuser(); } }, 10000).unref();
let reseau = await adresses();
const ports = { http: PORT, https: null };
const ip = () => { const c = db.reglage('ip'); return (reseau.find((r) => r.ip === c) || reseau[0] || { ip: '127.0.0.1' }).ip; };
const urls = () => ({ http: `http://${ip()}:${ports.http}`, https: ports.https ? `https://${ip()}:${ports.https}` : null });

// ---------- diffusion (Server-Sent Events) ----------
// Pas de WebSocket : Safari sur iPhone refuse souvent les WebSockets derrière un certificat fait maison.
// Une salle dans un état imprévu ne prive pas les autres écrans, et ne fait pas tomber LAIP.
const sans = (f) => { try { return f(); } catch (e) { panne('ERREUR DU SERVEUR', e); return null; } };
let prevu = false;
pf.diffuser = () => {
  if (prevu) return; prevu = true;
  setTimeout(() => { prevu = false; for (const f of pf.flux) sans(() => envoyer(f)); }, 25);
};
const connectes = () => [...new Set([...pf.flux].filter((f) => f.joueur).map((f) => f.joueur))];
function salonDe(f) {
  // La télé suit la partie en cours. Sinon, ce qui vient de bouger : un podium oublié ne cache pas la partie que l'on prépare ensuite.
  const enCours = (s) => !['attente', 'fin'].includes(s.phase);
  if (f.vue === 'tv') return pf.salons.get(f.salon) || [...pf.salons.values()].sort((a, b) => enCours(b) - enCours(a) || b.depuis - a.depuis)[0] || null;
  return [...pf.salons.values()].find((s) => s.joueur(f.joueur)) || null;
}
// Ce joueur a-t-il ouvert l'application LAIP AR (dossier ios/) ? Un iPhone qui perd le Wi-Fi garde son rôle quinze secondes.
const finAR = new Map();
pf.ar = (id) => [...pf.flux].some((x) => x.vue === 'ar' && x.joueur === id) || Date.now() - (finAR.get(id) || 0) < 15000;
// L'a-t-il ouverte il y a peu ? iOS endort l'application dès que l'on repasse sur la page : elle n'est pas perdue pour autant.
pf.arRecente = (id) => pf.ar(id) || Date.now() - (finAR.get(id) || 0) < 45 * 60000;
// Combien de télés montrent cette partie : le mode social en a besoin d'une.
pf.teles = (s) => [...pf.flux].filter((x) => x.vue === 'tv' && salonDe(x) === s).length;
// Agents dormants vit à côté des parties : il a besoin de savoir qui est là, et ce que montre chaque écran.
pf.connectes = connectes; pf.salonDe = salonDe; pf.agents = creerAgents(pf);
// Les parties d'un mode comptent pour son jeu, celles d'un jeu fondu dans un autre pour celui qui reste.
function parEntree(n) { const r = {}; for (const id in n) { const e = racine(JEUX, pf.atelier.heritier(id)); r[e] = (r[e] || 0) + n[id]; } return r; }
function envoyer(f) {
  const s = salonDe(f);
  const m = { type: 'etat', version: VERSION, profils: db.nombreJoueurs(), voix: voix.prete, timbres: voix.naturelle, poseVoix: voix.pose, maj: miseAJour, atelier: f.vue === 'tv' ? null : pf.atelier.resume(f.joueur), bete: vueBete(pf.bete),
    connectes: connectes().map((id) => { const j = db.joueur(id); return j && { id, pseudo: j.pseudo, emoji: j.emoji, couleur: j.couleur }; }).filter(Boolean),
    notes: db.notes(), miennes: db.notesDe(f.joueur), jouees: parEntree(db.jouees()), mesJouees: f.joueur ? parEntree(db.jouees(f.joueur)) : {}, reactions: lireReactions(db), pc: f.ici, proposes: f.ici ? pf.atelier.proposes() : 0, teles: [...pf.flux].filter((x) => x.vue === 'tv').length, ici: s ? pf.teles(s) : 0, salons: [...pf.salons.values()].map((x) => sans(() => x.resume())).filter(Boolean), salon: s ? sans(() => ({ ...s.vue(f.joueur), ...s.etatPause(), reagir: s.peutReagir(f.joueur) })) : null, agents: sans(() => pf.agents.vue(f)) };
  f.rep.write(`data: ${JSON.stringify(m)}\n\n`);
}
pf.evenement = (s, m, teleSeule) => { for (const f of pf.flux) if ((!teleSeule || f.vue === 'tv') && salonDe(f) === s) f.rep.write(`data: ${JSON.stringify(m)}\n\n`); };
// Les jeux en temps réel : vingt images par seconde. Un téléphone en retard saute des images au lieu de les empiler,
// sauf celles qui portent un événement (`garder`).
pf.trame = (s, m, garder) => {
  // m : un message pour tous, ou une fonction qui donne celui de chaque écran (les jeux créés ont des secrets).
  const pareil = typeof m === 'function' ? null : `data: ${JSON.stringify(m)}\n\n`;
  for (const f of pf.flux) if (salonDe(f) === s) {
    if (!garder && f.rep.writableLength >= 6000) { f.trame = null; continue; }
    const l = pareil || `data: ${JSON.stringify(m(f))}\n\n`; if (!pareil && l === f.trame) continue;
    f.trame = l; f.rep.write(l);
  }
};
pf.fermerSalon = (s) => { pf.salons.delete(s.id); pf.diffuser(); };
setInterval(() => { for (const f of pf.flux) f.rep.write('data: {"type":"pouls"}\n\n'); }, 8000).unref();
// Les pages d'avant la 0.5 ne savent pas toutes se recharger : on leur parle avec le seul message qu'elles affichent depuis toujours.
setInterval(() => { for (const f of pf.flux) if (f.version === 'ancienne') f.rep.write(`data: ${JSON.stringify({ type: 'carte', icone: '🔄', nom: 'LAIP', carte: 'une nouvelle version. Ferme complètement cette page ou l’application, puis rouvre-la' })}\n\n`); }, 15000).unref();

// ---------- outils HTTP ----------
class Refus extends Error { constructor(m, code = 400) { super(m); this.code = code; } }
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.json': 'application/json' };
const json = (rep, x, code = 200) => { rep.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); rep.end(JSON.stringify(x)); };
async function corps(req, max = 40000) {
  // Exiger du JSON empêche une page web quelconque d'agir ici à l'insu du joueur.
  if (!/^application\/json/.test(req.headers['content-type'] || '')) throw new Refus('Format attendu : JSON', 415);
  let s = ''; for await (const c of req) { s += c; if (s.length > max) throw new Refus('Message trop long', 413); }
  try { const x = JSON.parse(s || '{}'); if (x && typeof x === 'object') return x; } catch { /* refusé plus bas */ }
  throw new Refus('JSON illisible');
}
const moi = (req, url) => { const id = db.session(req.headers['x-jeton'] || url.searchParams.get('t')); if (!id) throw new Refus('Reconnecte-toi.', 401); return id; };
// Les réglages ne s'ouvrent que depuis le PC lui-même.
const surLePC = (req) => ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress) && /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host || '');
const fiche = (j) => ({ id: j.id, pseudo: j.pseudo, emoji: j.emoji, couleur: j.couleur, pin: !!j.pin, vu: j.vu, parties: j.memoire.parties, victoires: j.memoire.victoires, portrait: portrait(j.memoire).titre });
const prive = (j) => ({ ...fiche(j), majeur: j.majeur, boit: j.boit, limite: j.limite });
const limites = (b) => { const majeur = b.majeur === true; return { majeur, boit: majeur && b.boit === true, limite: Math.min(majeur ? 2 : 1, [0, 1, 2].includes(b.limite) ? b.limite : 0) }; };
const essais = new Map(), codes = new Map();
// Petit journal des connexions venues d'autres appareils, pour comprendre pourquoi un téléphone ne passe pas.
// À 1 Mo il repart à neuf (l'ancien reste dans journal-ancien.txt), et une même erreur d'un même appareil n'est écrite qu'une fois par 10 minutes.
const dejaNote = new Map();
function noter(req, quoi) {
  let ip = String(req.socket.remoteAddress).replace('::ffff:', '');
  // Derrière Tailscale Serve, tout arrive de 127.0.0.1 : la vraie adresse est dans l'en-tête.
  if (ip === '127.0.0.1' || ip === '::1') ip = String(req.headers['x-forwarded-for'] || '').replace(/[^0-9a-f.:, ]/gi, '').slice(0, 60);
  if (!ip) return;
  consigner(ip, quoi, ` [${String(req.headers['user-agent'] || '').slice(0, 160)}]`);
}
function consigner(ip, quoi, suite = '') {
  const f = join(DONNEES, 'journal.txt'), cle = ip + ' ' + quoi, vu = dejaNote.get(cle);
  if (quoi.startsWith('ERREUR')) {
    if (vu && Date.now() - vu.t < 6e5) { vu.n++; return false; }
    if (dejaNote.size > 500) dejaNote.clear();
    dejaNote.set(cle, { t: Date.now(), n: 0 }); if (vu && vu.n) quoi += ` (répétée ${vu.n} fois depuis la dernière ligne)`;
  }
  try {
    if (existsSync(f) && statSync(f).size >= 1e6) renameSync(f, join(DONNEES, 'journal-ancien.txt'));
    appendFileSync(f, `${new Date().toISOString()} ${ip} ${quoi}${suite}\n`);
  } catch { /* disque plein ou protégé */ }
  return true;
}
function panne(quoi, e) { if (consigner('PC', quoi + ' ' + String((e && e.stack) || e).replace(/\s+/g, ' ').slice(0, 700))) console.error(e); }
// Un plantage laisse sa cause dans le journal : la fenêtre de LAIP se ferme, le journal reste. server.js relance ensuite le serveur.
process.on('uncaughtExceptionMonitor', (e) => panne('PLANTAGE', e));

const nommer = (x) => { const p = String(x || '').replace(/\s+/g, ' ').trim(); if (p.length < 1 || p.length > 16) throw new Refus('Choisis un pseudo de 1 à 16 caractères.'); return p; };
const emojiValide = (e) => typeof e === 'string' && /^\p{Extended_Pictographic}/u.test(e) && e.length <= 8, couleurValide = (c) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);
const API = {
  'GET /api/accueil': () => ({ urls: urls(), joueurs: db.joueurs().map(fiche), timbres: TIMBRES, jeux: Object.entries(JEUX).map(([id, j]) => ({ id, nom: j.nom, accroche: j.accroche, duree: j.duree, min: j.min || 2, max: j.max || null, section: sectionDe(j), mode: j.mode || null })), sections: SECTIONS, crees: pf.atelier.publics(), noms: pf.atelier.noms(), historique: db.historique(8), cartes: CARTES }),
  'POST /api/joueurs': async (req) => {
    const b = await corps(req), pseudo = nommer(b.pseudo);
    if (db.pseudoPris(pseudo)) throw new Refus('Ce pseudo existe déjà. Si c’est toi, choisis-le dans la liste.');
    if (b.pin && !/^\d{4}$/.test(b.pin)) throw new Refus('Le code doit faire 4 chiffres.');
    const id = db.creerJoueur({ pseudo, emoji: emojiValide(b.emoji) ? b.emoji : '🦊', couleur: couleurValide(b.couleur) ? b.couleur : '#ff6a4d', pin: b.pin || null, ...limites(b) });
    return { jeton: db.ouvrirSession(id), moi: prive(db.joueur(id)) };
  },
  'POST /api/connexion': async (req) => {
    const b = await corps(req), id = +b.id, j = Number.isInteger(id) && db.joueur(id);
    if (!j) throw new Refus('Joueur introuvable.', 404);
    const e = essais.get(id) || { n: 0, jusqua: 0 };
    if (e.jusqua > Date.now()) throw new Refus('Trop d’essais. Réessaie dans une minute.', 429);
    if (!db.pinValide(id, b.pin)) {
      e.n++; if (e.n >= 5) { e.n = 0; e.jusqua = Date.now() + 60000; } essais.set(id, e);
      throw new Refus(b.pin ? 'Code incorrect.' : 'Ce joueur est protégé par un code.', 403);
    }
    essais.delete(id);
    return { jeton: db.ouvrirSession(id), moi: prive(db.joueur(id)) };
  },
  'POST /api/deconnexion': async (req, url) => { moi(req, url); await corps(req); db.fermerSession(req.headers['x-jeton']); return {}; },
  'GET /api/moi': (req, url) => prive(db.joueur(moi(req, url))),
  'POST /api/moi': async (req, url) => {
    const id = moi(req, url), b = await corps(req), l = {}, avant = db.joueur(id);
    if ('majeur' in b) { Object.assign(l, limites(b)); db.limites(id, l); }
    if ('pseudo' in b || 'emoji' in b || 'couleur' in b) { // changer de nom, d'animal ou de couleur, même en pleine partie
      const pseudo = 'pseudo' in b ? nommer(b.pseudo) : avant.pseudo, autre = db.pseudoPris(pseudo); if (autre && autre !== id) throw new Refus('Ce pseudo est déjà pris.');
      const n = { pseudo, emoji: emojiValide(b.emoji) ? b.emoji : avant.emoji, couleur: couleurValide(b.couleur) ? b.couleur : avant.couleur };
      db.identite(id, n); pf.atelier.renommer(id, n); Object.assign(l, { nom: n.pseudo, emoji: n.emoji, couleur: n.couleur });
    }
    pf.agents.renommer(id, l);
    for (const s of pf.salons.values()) { const j = s.joueur(id); if (j) Object.assign(j, l); for (const c of s.classement || []) if (c.id === id && l.nom) Object.assign(c, { nom: l.nom, emoji: l.emoji }); }
    pf.diffuser();
    return prive(db.joueur(id));
  },
  'POST /api/oublier': async (req, url) => {
    const id = moi(req, url); await corps(req);
    if ([...pf.salons.values()].some((s) => s.joueur(id))) throw new Refus('Quitte d’abord la partie en cours.');
    db.oublier(id); return {};
  },
  // L'application LAIP AR : la page donne un code à usage unique, valable deux minutes, que l'application échange contre sa propre session.
  'POST /api/ar/code': async (req, url) => { const id = moi(req, url); await corps(req); for (const [k, x] of codes) if (x.fin < Date.now() || x.id === id) codes.delete(k); const code = randomBytes(12).toString('hex'); codes.set(code, { id, fin: Date.now() + 120000 }); return { code, serveur: urls().http }; },
  'POST /api/ar/entrer': async (req) => { const b = await corps(req), x = codes.get(String(b.code)); codes.delete(String(b.code)); if (!x || x.fin < Date.now() || !db.joueur(x.id)) throw new Refus('Ce lien a expiré. Touche encore « Ouvrir LAIP AR » sur la page.', 403); return { jeton: db.ouvrirSession(x.id), moi: prive(db.joueur(x.id)) }; },
  'POST /api/erreur': async (req) => { const b = await corps(req); noter(req, 'ERREUR ' + String(b.texte).replace(/\s+/g, ' ').slice(0, 500)); return {}; },
  'GET /api/heure': () => ({ t: performance.now() }), // l'heure du PC, pour que plusieurs écrans jouent un son ensemble (Fausse Note)
  'POST /api/action': async (req, url) => { const id = moi(req, url); agir(id, await corps(req)); return {}; },
  // Le dossier secret d'Agents dormants : ouvert de partout, même en pleine partie d'un autre jeu.
  'POST /api/agents': async (req, url) => { const id = moi(req, url); return pf.agents.agir(id, await corps(req)); },
  'POST /api/reactions': async (req, url) => { moi(req, url); const b = await corps(req); try { changerReactions(db, b.liste); } catch (e) { throw new Refus(e.message); } pf.diffuser(); return {}; },
  'POST /api/note': async (req, url) => { // de 1 à 5 étoiles, 0 pour retirer sa note
    const id = moi(req, url), b = await corps(req);
    if (typeof b.jeu !== 'string' || !Object.hasOwn(JEUX, b.jeu) && !pf.atelier.fiche(b.jeu, id)) throw new Refus('Jeu inconnu.', 404);
    if (![0, 1, 2, 3, 4, 5].includes(b.etoiles)) throw new Refus('Une note va de 1 à 5 étoiles.');
    db.noter(id, racine(JEUX, b.jeu), b.etoiles); pf.diffuser(); return { notes: db.notes(), miennes: db.notesDe(id) };
  },
  // ---------- atelier ----------
  'GET /api/atelier': (req, url) => pf.atelier.vue(moi(req, url)),
  'POST /api/atelier': async (req, url) => { const id = moi(req, url), j = db.joueur(id); return pf.atelier.agir({ id, pseudo: j.pseudo, emoji: j.emoji }, await corps(req), surLePC(req)) || {}; },
  'GET /api/atelier/ecran': (req, url) => pf.atelier.ecran(url.searchParams.get('id'), +url.searchParams.get('v')),
  'POST /api/atelier/plainte': async (req, url) => { const id = moi(req, url), b = await corps(req), s = [...pf.salons.values()].find((x) => x.joueur(id)); if (s && s.fiche && s.fiche.jeu === b.id) pf.atelier.plainte(b.id, b.texte); return {}; },
  // Le contrôle automatique des écrans : une page à usage unique, ouverte sur ce PC dans un navigateur invisible.
  'GET /api/atelier/essai': (req, url) => { const e = pf.atelier.essais.get(url.searchParams.get('c')); if (!e) throw new Refus('Essai terminé.', 404); return e.donnees; },
  'POST /api/atelier/essai': async (req) => { const b = await corps(req, 2e6), e = pf.atelier.essais.get(b.c); if (!e) throw new Refus('Essai terminé.', 404); e.rendre(b); return {}; },
  // Les dix voix se téléchargent une fois (129 Mo), à la demande de l'hôte d'une partie ou du PC.
  'POST /api/voix/installer': async (req, url) => {
    if (!surLePC(req)) { const id = moi(req, url); if (![...pf.salons.values()].some((s) => s.hote === id)) throw new Refus('Seul l’hôte de la partie peut installer les voix.', 403); }
    await corps(req); try { voix.installer(); } catch (e) { throw new Refus(e.message); } return {};
  },
  'POST /api/redemarrer': async (req, url) => {
    if (!surLePC(req)) moi(req, url); await corps(req);
    if (!miseAJour && !surLePC(req)) throw new Refus('Il n’y a pas de mise à jour à charger.');
    if ([...pf.salons.values()].some((s) => !['attente', 'fin'].includes(s.phase) && !oubliee(s))) throw new Refus('Une partie est en cours. Redémarre quand elle sera finie.');
    // Une fabrication en cours ne gêne pas : Claude continue à part, et l'atelier reprend la suite au démarrage.
    setTimeout(() => arreter(75), 400); return {};
  },
  // Le bouton « Arrêter LAIP » : l'application n'a pas toujours de fenêtre à fermer. Une partie en cours est enregistrée.
  'POST /api/arreter': async (req) => {
    if (!surLePC(req)) throw new Refus('LAIP s’arrête seulement depuis le PC qui l’héberge.', 403);
    await corps(req); setTimeout(() => arreter(), 400); return {};
  },
  'GET /api/hote': (req) => { if (!surLePC(req)) throw new Refus('Réglages accessibles seulement depuis le PC qui héberge le jeu.', 403); return vueHote(); },
  'POST /api/hote': async (req) => {
    if (!surLePC(req)) throw new Refus('Réglages accessibles seulement depuis le PC qui héberge le jeu.', 403);
    const b = await corps(req);
    if (b.ip) db.reglage('ip', String(b.ip));
    if (b.ia) pf.ia.regler(b.ia);
    if (b.atelier) pf.atelier.regler(b.atelier);
    if (b.promouvoir) pf.atelier.promouvoir(b.promouvoir, b.oui === true);
    if (b.tester) await pf.ia.tester(b.tester);
    if (b.actualiser) reseau = await adresses();
    if ('supprimer' in b) supprimerJoueur(b.supprimer);
    // La Bête redevient bébé, ou reprend le corps d'avant. Son ancien corps est gardé ; sa mémoire des joueurs et des questions n'est jamais touchée.
    if (b.renaitre && pf.bete.generation > 1) { db.reglage('bete-avant', { ...corpsDe(pf.bete), quand: Date.now() }); Object.assign(pf.bete, corpsNeuf(pf.bete)); db.reglage('bete', pf.bete); }
    if (b.ancienCorps && db.reglage('bete-avant')) { Object.assign(pf.bete, corpsDe(db.reglage('bete-avant'))); db.reglage('bete', pf.bete); }
    pf.diffuser();
    return vueHote();
  },
};

const vueHote = () => ({ reseau, ip: ip(), ports, ia: pf.ia.etat(), atelier: pf.atelier.etatPC(), maj: miseAJour, voix: { prete: voix.prete, pose: voix.pose }, joueurs: db.joueurs().map(fiche), bete: { ...vueBete(pf.bete), avant: !!db.reglage('bete-avant') } });
function supprimerJoueur(id) {
  const j = Number.isInteger(id) && db.joueur(id); if (!j) throw new Refus('Joueur introuvable.', 404);
  const salons = [...pf.salons.values()].filter((s) => s.joueur(id));
  if (salons.some((s) => !['attente', 'fin'].includes(s.phase))) throw new Refus(`${j.pseudo} joue en ce moment. Attends la fin de la partie.`);
  for (const s of salons) s.sortir(id); pf.agents.oublier(id);
  db.supprimerJoueur(id); essais.delete(id);
  for (const f of pf.flux) if (f.joueur === id) { f.joueur = null; f.rep.write('data: {"type":"dehors"}\n\n'); } // ses écrans reviennent à l'entrée
}

const GESTES_JOUEUR = new Set(['de', 'reponse', 'geste', 'direct', 'pari', 'carte', 'vote', 'offrir']); // ce qui prouve qu'un joueur joue, et pas seulement que son téléphone est resté ouvert
function agir(id, a) {
  const j = db.joueur(id); let s = [...pf.salons.values()].find((x) => x.joueur(id));
  if (a.type === 'creer' || a.type === 'rejoindre') {
    const cible = a.type === 'rejoindre' ? pf.salons.get(a.salon) : null;
    if (a.type === 'rejoindre' && !cible) throw new Refus('Cette partie n’existe plus.');
    if (a.type === 'creer' && !Object.hasOwn(JEUX, a.jeu ?? '') && !pf.atelier.fiche(a.jeu, id)) throw new Refus('Jeu inconnu.');
    if (s && s === cible) return;
    if (cible) cible.entrer(j);           // d'abord entrer : en cas de refus, on reste où l'on était
    const neuf = cible ? null : new Salon(Math.random().toString(36).slice(2, 7), pf, j); if (neuf) neuf.regler({ jeu: a.jeu });
    if (s) s.sortir(id);
    if (neuf) pf.salons.set(neuf.id, neuf);
    return pf.diffuser();
  }
  if (!s) throw new Refus('Tu n’es dans aucune partie.');
  const chef = () => { if (s.hote !== id) throw new Refus('Seul l’hôte de la partie peut faire ça.', 403); };
  if (GESTES_JOUEUR.has(a.type) && s.present && [...pf.flux].some((f) => f.joueur === id)) s.present();
  switch (a.type) {
    case 'quitter': return s.sortir(id);
    case 'regler': chef(); return s.regler(a);
    case 'bot': chef(); s.ajouterBot(a.fantome ? db.joueur(+a.fantome) || (() => { throw new Refus('Joueur introuvable.'); })() : null); return s.change();
    case 'virer': chef(); if (a.id !== id) s.sortir(a.id); return;
    case 'demarrer': chef(); s.demarrer(); pf.agents.partieLancee(s); return;
    case 'pause': return s.demanderPause(id, a.v);
    case 'terminer': chef(); if (!['attente', 'fin'].includes(s.phase)) s.finir(); return;
    case 'rejouer': chef(); return s.rejouer();
    case 'de': return s.lancer(id, a.de);
    case 'reponse': return void s.repondre(id, a.rep);
    case 'geste': return s.geste(id, a.v);
    case 'jeu': if (s.action) s.action(id, a.v); return;
    case 'direct': return s.direct(id, a.v);
    case 'mouvement': return s.mouvement(id, a.v);
    case 'pari': return s.parier(id, a.v);
    case 'carte': return s.jouerCarte(id, a.i | 0, a.cible);
    case 'vote': return s.voter(id, a.c);
    case 'pret': return s.pret(id);
    case 'offrir': return s.offrir(id, a.cible);
    case 'echanger': return s.echanger(id, a.n | 0);
    case 'reaction': { const e = smiley(a.emoji); if (e) s.reagir(id, e); return; }
    default: throw new Refus('Action inconnue.');
  }
}

function flux(req, rep, url) {
  const tv = url.searchParams.get('vue') === 'tv';
  const joueur = tv ? null : db.session(url.searchParams.get('t'));
  rep.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', 'x-accel-buffering': 'no' });
  rep.write('retry: 1000\n\n');
  if (!tv && url.searchParams.get('t') && !joueur) { rep.write('data: {"type":"dehors"}\n\n'); }
  // Tailscale Serve passe par 127.0.0.1 : un appareil à distance n'est pas ce PC.
  const f = { rep, ici: !req.headers['x-forwarded-for'] && [...reseau.map((r) => r.ip), '127.0.0.1', '::1'].includes(String(req.socket.remoteAddress).replace('::ffff:', '')), vue: tv ? 'tv' : url.searchParams.get('vue') === 'ar' ? 'ar' : 'tel', joueur, salon: url.searchParams.get('salon'), version: String(url.searchParams.get('version') || 'ancienne').slice(0, 20) };
  if (f.vue === 'ar') f.version = VERSION; else if (f.version !== VERSION) noter(req, `PAGE PÉRIMÉE ${f.version}`);
  pf.flux.add(f);
  const s = joueur && salonDe(f); if (s) { s.vide = null; s.presence(joueur, true); }
  pf.diffuser();
  req.on('close', () => {
    pf.flux.delete(f); if (f.vue === 'ar') { finAR.set(joueur, Date.now()); setTimeout(() => pf.diffuser(), 15100).unref(); } pf.diffuser();
    // Un écran qui se verrouille coupe la connexion : on laisse 4 secondes avant de considérer le joueur absent.
    if (joueur) setTimeout(() => { if (!connectes().includes(joueur)) for (const x of pf.salons.values()) { x.presence(joueur, false); if (x.joueur(joueur) && !connectes().some((i) => x.joueur(i))) x.vide = Date.now(); } }, 4000).unref();
  });
}

async function traiter(req, rep) {
  const url = new URL(req.url, 'http://local');
  try {
    if (['/', '/tv', '/api/flux', '/api/accueil'].includes(url.pathname)) noter(req, url.pathname + (req.socket.encrypted ? ' (https)' : ''));
    if (url.pathname === '/api/flux') return flux(req, rep, url);
    if (url.pathname === '/qr.svg') {
      const svg = await QRCode.toString(urls().http + '/', { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#10231f', light: '#f6efdc' } });
      rep.writeHead(200, { 'content-type': TYPES['.svg'], 'cache-control': 'no-store' }); return rep.end(svg);
    }
    if (url.pathname === '/api/voix' && req.method === 'GET') {
      const q = url.searchParams, v = q.get('v'), d = +q.get('d'), stop = new AbortController(); rep.on('close', () => stop.abort()); // l'écran est passé à la suite
      const son = await voix.dire(q.get('t'), { grave: q.get('g') === '1', timbre: /^(-1|[0-9])$/.test(v || '') ? +v : undefined, debit: [0.85, 1, 1.15].includes(d) ? d : 1, signal: stop.signal });
      rep.writeHead(200, { 'content-type': 'audio/wav', 'cache-control': 'max-age=3600' }); return rep.end(son);
    }
    const profil = url.pathname.match(/^\/api\/joueurs\/(\d+)$/);
    if (profil && req.method === 'GET') {
      const j = db.joueur(+profil[1]); if (!j) throw new Refus('Joueur introuvable.', 404);
      const m = j.memoire;
      return json(rep, { ...fiche(j), traits: Object.entries(TRAITS).map(([k, [bas, haut]]) => ({ id: k, bas, haut, v: m.traits[k].v, n: m.traits[k].n })), journal: m.journal, categories: m.categories, familles: m.familles, choix: m.choix.length, paris: bilanParis(db.parisDe(j.id)), historique: db.historique(10, j.id) });
    }
    const route = API[`${req.method} ${url.pathname}`];
    if (route) return json(rep, await route(req, url));
    if (url.pathname.startsWith('/api/')) throw new Refus('Adresse inconnue.', 404);
    if (req.method !== 'GET' && req.method !== 'HEAD') throw new Refus('Méthode refusée.', 405);
    const chemin = ['/', '/tv', '/hote'].includes(url.pathname) ? 'index.html' : decodeURIComponent(url.pathname);
    const f = normalize(join(PUBLIC, chemin));
    if (!f.startsWith(PUBLIC + sep) || !extname(f) || !existsSync(f)) throw new Refus('Page introuvable.', 404);
    rep.writeHead(200, { 'content-type': TYPES[extname(f)] || 'application/octet-stream', 'cache-control': ['.woff2', '.webp'].includes(extname(f)) ? 'max-age=86400' : 'no-store', ...(extname(f) === '.woff2' ? { 'access-control-allow-origin': '*' } : {}) });
    rep.end(chemin === 'index.html' ? readFileSync(f, 'utf8').replaceAll('__VERSION__', VERSION) : readFileSync(f));
  } catch (e) {
    const code = e.code >= 400 && e.code < 600 ? e.code : e instanceof URIError ? 400 : 400;
    if (!(e instanceof Refus) && e.constructor !== Error) console.error(e);
    if (!rep.headersSent) json(rep, { erreur: e.message }, code); else rep.end();
  }
}

// ---------- démarrage ----------
passerDevant(process.pid);
function ecouter(serveur, port) {
  return new Promise((oui, non) => {
    let essai = 0;
    serveur.on('error', (e) => { if (e.code === 'EADDRINUSE' && ++essai < 10) serveur.listen(port + essai * 10); else non(e); });
    serveur.on('listening', () => oui(serveur.address().port));
    serveur.listen(port);
  });
}
ports.http = pf.port = await ecouter(http.createServer(traiter), PORT);
try {
  const c = await certificat(DONNEES, reseau.map((r) => r.ip));
  ports.https = await ecouter(https.createServer({ key: c.cle, cert: c.cert }, traiter), PORT + 1);
} catch (e) { console.log('Capteurs indisponibles (pas de HTTPS) :', e.message); }

const u = urls();
console.log(`\n  LAIP est lancé\n\n  Téléphones : ${u.http}   (ou scanne le QR code)\n  Télé       : ${u.http}/tv\n  Réglages   : http://localhost:${ports.http}/hote\n\n  Garde cette fenêtre ouverte pendant la soirée. Ctrl+C pour arrêter.\n`);
console.log(await QRCode.toString(u.http + '/', { type: 'terminal', small: true }));
// Au lancement, le PC montre l'écran télé. S'il est déjà ouvert ici, il se rebranche tout seul en une seconde ou deux : pas d'onglet de plus.
if (process.argv.includes('--ouvrir')) setTimeout(() => { if (![...pf.flux].some((f) => f.ici && f.vue === 'tv')) ouvrirPage(`http://localhost:${ports.http}/tv`); }, 4000);
// Une partie que tous ses joueurs ont quittée sans la finir n'empêche plus un redémarrage : elle est enregistrée, comme à l'arrêt.
const OUBLI = +process.env.LAIP_OUBLI || 15 * 60000, oubliee = (s) => !!s.vide && !connectes().some((i) => s.joueur(i)) && Date.now() - s.vide > OUBLI;
const arreter = (code = 0) => { pf.atelier.arreter(); for (const s of pf.salons.values()) if (s.debut) s.sauver(); voix.fermer(); db.fermer(); process.exit(code); };
for (const x of ['SIGINT', 'SIGTERM', 'SIGHUP', 'disconnect']) process.on(x, () => arreter());
