// Les smileys de réaction : un seul choix pour toute la plateforme, gardé dans la base, que chaque joueur peut changer.
export const REACTIONS = ['🔥', '😂', '😱', '👏', '😴'];
// Dans La Bête, un smiley qui juge le mini-jeu change le goût qu'elle en a. Un avis négatif pèse 1,5 et non 1, parce qu'on réagit plus souvent pour rire que pour se plaindre.
// Les smileys qui parlent d'un joueur (👏, 💀, 🤡…) ou d'une surprise ne disent rien du mini-jeu : ils valent 0. Avec la barre d'origine, la moyenne reste donc celle d'avant, deux avis positifs pour un négatif.
const GOUTS = { '🔥': 1, '😂': 1, '🤣': 1, '😍': 1, '🤩': 1, '🥳': 1, '😴': -1.5, '🥱': -1.5, '👎': -1.5 };
export const gout = (e) => (Object.hasOwn(GOUTS, e) ? GOUTS[e] : 0);
// Un seul vrai smiley, ou null. Certains claviers oublient le caractère qui demande la version en couleurs (❤ au lieu de ❤️) : on le remet.
export function smiley(x) {
  if (typeof x !== 'string' || x.length > 40) return null; const t = x.trim();
  return [t, t + '\uFE0F'].find((e) => /^\p{RGI_Emoji}$/v.test(e)) || null;
}
export function lireReactions(db) { const l = db.reglage('reactions'); return Array.isArray(l) && l.length === REACTIONS.length && l.every((e) => smiley(e) === e) ? l : REACTIONS; }
export function changerReactions(db, liste) {
  if (!Array.isArray(liste) || liste.length !== REACTIONS.length) throw new Error(`Il faut ${REACTIONS.length} smileys.`);
  const l = liste.map(smiley); if (l.includes(null)) throw new Error('Ce n’est pas un smiley que LAIP reconnaît.');
  if (new Set(l).size !== l.length) throw new Error('Chaque smiley ne peut servir qu’une fois.');
  db.reglage('reactions', l); return l;
}
