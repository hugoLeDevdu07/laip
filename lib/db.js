// Toute la mémoire de la plateforme tient dans un seul fichier SQLite : donnees/party.db
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { profilVierge } from './memoire.js';
import { beteVierge } from './bete.js';
import { compter } from './paris.js';

export function ouvrir(dossier) {
  mkdirSync(dossier, { recursive: true });
  const db = new DatabaseSync(join(dossier, 'party.db'));
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS joueurs (
      id INTEGER PRIMARY KEY, pseudo TEXT NOT NULL UNIQUE COLLATE NOCASE, emoji TEXT NOT NULL, couleur TEXT NOT NULL,
      pin TEXT, majeur INTEGER NOT NULL DEFAULT 0, boit INTEGER NOT NULL DEFAULT 0, limite INTEGER NOT NULL DEFAULT 0,
      memoire TEXT NOT NULL, cree INTEGER NOT NULL, vu INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS sessions (jeton TEXT PRIMARY KEY, joueur INTEGER NOT NULL REFERENCES joueurs(id) ON DELETE CASCADE);
    CREATE TABLE IF NOT EXISTS parties (
      id INTEGER PRIMARY KEY, jeu TEXT NOT NULL, debut INTEGER NOT NULL, fin INTEGER NOT NULL, manches INTEGER NOT NULL, regles TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS participations (
      partie INTEGER NOT NULL REFERENCES parties(id) ON DELETE CASCADE, joueur INTEGER REFERENCES joueurs(id) ON DELETE SET NULL,
      nom TEXT NOT NULL, emoji TEXT NOT NULL, bot INTEGER NOT NULL, place INTEGER NOT NULL, position INTEGER NOT NULL, lecon TEXT);
    CREATE INDEX IF NOT EXISTS i_part ON participations(joueur);
    CREATE TABLE IF NOT EXISTS questions (cle TEXT PRIMARY KEY, genre TEXT NOT NULL, contenu TEXT NOT NULL, cree INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS questions_vues (
      joueur INTEGER NOT NULL REFERENCES joueurs(id) ON DELETE CASCADE, cle TEXT NOT NULL, le INTEGER NOT NULL, PRIMARY KEY (joueur, cle)) WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS notes (
      joueur INTEGER NOT NULL REFERENCES joueurs(id) ON DELETE CASCADE, jeu TEXT NOT NULL, etoiles INTEGER NOT NULL, le INTEGER NOT NULL, PRIMARY KEY (joueur, jeu)) WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS decisions (
      id INTEGER PRIMARY KEY, joueur INTEGER NOT NULL REFERENCES joueurs(id) ON DELETE CASCADE, le INTEGER NOT NULL, jeu TEXT NOT NULL, quoi TEXT NOT NULL,
      options TEXT NOT NULL, choix TEXT NOT NULL, contexte TEXT NOT NULL, pari TEXT NOT NULL, hasard REAL NOT NULL);
    CREATE INDEX IF NOT EXISTS i_decisions ON decisions(joueur, quoi);
    CREATE TABLE IF NOT EXISTS reglages (cle TEXT PRIMARY KEY, valeur TEXT NOT NULL);
  `);
  const q = (sql) => db.prepare(sql);
  const hacher = (pin) => {
    const sel = randomBytes(12).toString('hex');
    return sel + ':' + scryptSync(pin, sel, 32).toString('hex');
  };

  let jouees = new Map(); // parties finies par jeu, pour tous (clé null) et par joueur ; vidé à chaque partie enregistrée
  let notes = null; // les moyennes partent dans chaque état envoyé aux écrans : on ne les recalcule que si une note change
  const api = {
    creerJoueur({ pseudo, emoji, couleur, pin, majeur, boit, limite }) {
      const t = Date.now();
      // Le numéro d'un joueur supprimé ne resert jamais : un nouveau venu hériterait sinon de ses jeux créés dans l'atelier.
      const id = Math.max(q('SELECT MAX(id) n FROM joueurs').get().n || 0, api.reglage('dernierJoueur') || 0) + 1;
      q('INSERT INTO joueurs (id,pseudo,emoji,couleur,pin,majeur,boit,limite,memoire,cree,vu) VALUES (?,?,?,?,?,?,?,?,?,?,?)')
        .run(id, pseudo, emoji, couleur, pin ? hacher(pin) : null, +majeur, +boit, limite, JSON.stringify(profilVierge()), t, t);
      return id;
    },
    // Tout ce qui décrit le joueur disparaît (profil, code, mémoire, questions vues, connexions). Les parties jouées restent, avec son nom : elles appartiennent aussi aux autres.
    supprimerJoueur(id) {
      db.exec('BEGIN');
      try {
        api.reglage('dernierJoueur', Math.max(id, api.reglage('dernierJoueur') || 0));
        q('UPDATE participations SET lecon=NULL WHERE joueur=?').run(id); q('DELETE FROM joueurs WHERE id=?').run(id);
        db.exec('COMMIT'); notes = null; jouees.clear();
      } catch (e) { db.exec('ROLLBACK'); throw e; }
    },
    nombreJoueurs: () => q('SELECT COUNT(*) n FROM joueurs').get().n,
    joueur(id) {
      const j = q('SELECT * FROM joueurs WHERE id=?').get(id);
      return j ? { ...j, majeur: !!j.majeur, boit: !!j.boit, memoire: { ...profilVierge(), ...JSON.parse(j.memoire) } } : null;
    },
    pseudoPris: (p) => (q('SELECT id FROM joueurs WHERE pseudo=?').get(p) || { id: 0 }).id,
    identite(id, { pseudo, emoji, couleur }) { // l'historique suit : les anciennes parties montrent le nouveau nom
      q('UPDATE joueurs SET pseudo=?, emoji=?, couleur=? WHERE id=?').run(pseudo, emoji, couleur, id); q('UPDATE participations SET nom=?, emoji=? WHERE joueur=?').run(pseudo, emoji, id);
    },
    joueurs: () => q('SELECT id FROM joueurs ORDER BY vu DESC').all().map((r) => api.joueur(r.id)),
    pinValide(id, pin) {
      const j = q('SELECT pin FROM joueurs WHERE id=?').get(id);
      if (!j) return false;
      if (!j.pin) return true;
      const [sel, h] = j.pin.split(':');
      return timingSafeEqual(Buffer.from(h, 'hex'), scryptSync(String(pin || ''), sel, 32));
    },
    limites: (id, { majeur, boit, limite }) =>
      q('UPDATE joueurs SET majeur=?, boit=?, limite=? WHERE id=?').run(+majeur, +boit, limite, id),
    memoriser: (id, memoire) => q('UPDATE joueurs SET memoire=? WHERE id=?').run(JSON.stringify(memoire), id),
    oublier(id) { api.memoriser(id, profilVierge()); q('DELETE FROM questions_vues WHERE joueur=?').run(id); q('DELETE FROM decisions WHERE joueur=?').run(id); },
    // Les vrais choix des joueurs et le pari secret de la Bête sur chacun (voir paris.js). hasard : la chance de tomber juste sans rien savoir.
    noterDecision: ({ joueur, jeu, quoi, options, choix, contexte, pari }) =>
      q('INSERT INTO decisions (joueur,le,jeu,quoi,options,choix,contexte,pari,hasard) VALUES (?,?,?,?,?,?,?,?,?)').run(joueur, Date.now(), jeu, quoi, JSON.stringify(options), choix, JSON.stringify(contexte), pari, 1 / options.length),
    decisions: (joueur, quoi, limite) => q('SELECT options, choix, contexte FROM decisions WHERE joueur=? AND quoi=? ORDER BY id DESC LIMIT ?').all(joueur, quoi, limite).reverse().map((r) => ({ choix: r.choix, options: JSON.parse(r.options), contexte: JSON.parse(r.contexte) })),
    decisionsDesAutres: (joueur, quoi) => Object.fromEntries(q('SELECT choix, COUNT(*) n FROM decisions WHERE quoi=? AND joueur<>? GROUP BY choix').all(quoi, joueur).map((r) => [r.choix, r.n])),
    // Par sorte de choix, d'un joueur ou de tous (null) : combien de paris, combien de justes, combien le hasard en aurait eu.
    parisDe: (joueur = null) => compter(q('SELECT joueur, quoi, options, choix, pari, hasard FROM decisions WHERE ? IS NULL OR joueur=? ORDER BY id').all(joueur, joueur).map((r) => ({ ...r, options: JSON.parse(r.options) }))),
    // Culture générale : les questions écrites par Claude, et ce que chacun a déjà vu (voir questions.js).
    questions: (genre) => q('SELECT contenu FROM questions WHERE genre=? ORDER BY cree, rowid').all(genre).map((r) => JSON.parse(r.contenu)),
    ajouterQuestion: (genre, x) => q('INSERT OR IGNORE INTO questions VALUES (?,?,?,?)').run(x.cle, genre, JSON.stringify(x), Date.now()),
    questionsVues: (ids) => new Map(ids.length ? q(`SELECT cle, MAX(le) le FROM questions_vues WHERE joueur IN (${ids.map(() => '?').join(',')}) GROUP BY cle`).all(...ids).map((r) => [r.cle, r.le]) : []),
    voirQuestion(ids, cle) { for (const id of ids) q('INSERT INTO questions_vues VALUES (?,?,?) ON CONFLICT(joueur, cle) DO UPDATE SET le=excluded.le').run(id, cle, Date.now()); },
    ouvrirSession(id) {
      const jeton = randomBytes(24).toString('base64url');
      q('INSERT INTO sessions VALUES (?,?)').run(jeton, id);
      q('UPDATE joueurs SET vu=? WHERE id=?').run(Date.now(), id);
      return jeton;
    },
    session(jeton) {
      const s = jeton && q('SELECT joueur FROM sessions WHERE jeton=?').get(String(jeton));
      return s ? s.joueur : null;
    },
    fermerSession: (jeton) => q('DELETE FROM sessions WHERE jeton=?').run(String(jeton)),
    // { jeu: nombre de parties finies }, de tout le serveur ou d'un joueur
    jouees(joueur = null) {
      if (!jouees.has(joueur)) jouees.set(joueur, Object.fromEntries((joueur ? q('SELECT p.jeu, COUNT(DISTINCT p.id) n FROM parties p JOIN participations x ON x.partie=p.id WHERE x.joueur=? GROUP BY p.jeu').all(joueur) : q('SELECT jeu, COUNT(*) n FROM parties GROUP BY jeu').all()).map((r) => [r.jeu, r.n])));
      return jouees.get(joueur);
    },
    enregistrerPartie({ jeu, debut, manches, regles, classement }) {
      db.exec('BEGIN');
      try {
        jouees.clear();
        const id = Number(q('INSERT INTO parties (jeu,debut,fin,manches,regles) VALUES (?,?,?,?,?)')
          .run(jeu, debut, Date.now(), manches, JSON.stringify(regles)).lastInsertRowid);
        for (const c of classement)
          q('INSERT INTO participations VALUES (?,?,?,?,?,?,?,?)').run(id, c.bot ? null : c.id, c.nom, c.emoji, +c.bot, c.place, c.pos, c.lecon || null);
        db.exec('COMMIT');
        return id;
      } catch (e) { db.exec('ROLLBACK'); throw e; }
    },
    ajouterLecon: (partie, joueur, lecon) => q('UPDATE participations SET lecon=? WHERE partie=? AND joueur=?').run(lecon, partie, joueur),
    historique(limite = 12, joueur = null) {
      const ps = joueur
        ? q('SELECT p.* FROM parties p JOIN participations x ON x.partie=p.id WHERE x.joueur=? ORDER BY p.fin DESC LIMIT ?').all(joueur, limite)
        : q('SELECT * FROM parties ORDER BY fin DESC LIMIT ?').all(limite);
      return ps.map((p) => ({ id: p.id, jeu: p.jeu, fin: p.fin, duree: p.fin - p.debut, manches: p.manches, regles: JSON.parse(p.regles),
        joueurs: q('SELECT joueur id,nom,emoji,bot,place,position,lecon FROM participations WHERE partie=? ORDER BY place').all(p.id) }));
    },
    // Les étoiles des jeux. Une note par joueur et par jeu, sous l'identifiant du jeu sans sa version : elle suit le jeu quand il évolue.
    noter(joueur, jeu, etoiles) {
      if (etoiles) q('INSERT INTO notes VALUES (?,?,?,?) ON CONFLICT(joueur, jeu) DO UPDATE SET etoiles=excluded.etoiles, le=excluded.le').run(joueur, jeu, etoiles, Date.now());
      else q('DELETE FROM notes WHERE joueur=? AND jeu=?').run(joueur, jeu);
      notes = null;
    },
    // { jeu: [moyenne arrondie au dixième, nombre d'avis] }
    notes: () => (notes ||= Object.fromEntries(q('SELECT jeu, ROUND(AVG(etoiles), 1) m, COUNT(*) n FROM notes GROUP BY jeu').all().map((r) => [r.jeu, [r.m, r.n]]))),
    notesDe: (joueur) => (joueur ? Object.fromEntries(q('SELECT jeu, etoiles FROM notes WHERE joueur=?').all(joueur).map((r) => [r.jeu, r.etoiles])) : {}),
    // Un jeu en devient un autre : ses notes le suivent. Qui avait noté les deux garde son avis le plus récent.
    fondreNotes(de, vers, garder) {
      q('INSERT INTO notes SELECT joueur, ?, etoiles, le FROM notes WHERE jeu=? ON CONFLICT(joueur, jeu) DO UPDATE SET etoiles=excluded.etoiles, le=excluded.le WHERE excluded.le > notes.le').run(vers, de);
      if (!garder) q('DELETE FROM notes WHERE jeu=?').run(de); notes = null;
    },
    reglage(cle, valeur) {
      if (valeur === undefined) { const r = q('SELECT valeur FROM reglages WHERE cle=?').get(cle); return r ? JSON.parse(r.valeur) : null; }
      q('INSERT INTO reglages VALUES (?,?) ON CONFLICT(cle) DO UPDATE SET valeur=excluded.valeur').run(cle, JSON.stringify(valeur));
    },
    bete: () => ({ ...beteVierge(), ...(api.reglage('bete') || {}) }),
    fermer: () => db.close(),
  };
  return api;
}
