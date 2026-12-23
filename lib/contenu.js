// Réserve de contenu utilisée quand l'IA générative est absente (ou pas encore prête).
// Les questions de culture générale et les estimations sont dans questions-base.js.

// niveau : 0 tranquille, 1 soirée, 2 +18
export const VOTES = [
  [0, 'Qui survivrait le plus longtemps à une attaque de zombies ?'],
  [0, 'Qui arriverait en retard à son propre mariage ?'],
  [0, 'Qui répond « j’arrive » alors qu’il est encore sous la douche ?'],
  [0, 'Qui pourrait vivre un mois sans téléphone ?'],
  [0, 'Qui pleure le plus facilement devant un film ?'],
  [0, 'Qui ferait le pire colocataire ?'],
  [0, 'Qui deviendrait célèbre par accident ?'],
  [0, 'Qui adopterait dix chats sans prévenir personne ?'],
  [0, 'Qui triche à ce jeu en ce moment même ?'],
  [1, 'Qui finira la soirée endormi sur le canapé ?'],
  [1, 'Qui commandera à manger à 3 h du matin ?'],
  [1, 'Qui a la pire excuse pour rentrer tôt ?'],
  [1, 'Qui danserait sur la table en premier ?'],
  [1, 'Qui garde les secrets le moins longtemps ?'],
  [1, 'Qui se ferait recaler à l’entrée d’une boîte ?'],
  [1, 'Qui enverrait un message gênant au mauvais groupe ?'],
  [2, 'Qui a le plus de choses à cacher dans son téléphone ?'],
  [2, 'Qui recontacterait son ex ce soir ?'],
  [2, 'Qui embrasse le mieux, à ton avis ?'],
  [2, 'Qui a déjà donné un faux prénom à un rendez-vous ?'],
  [2, 'Qui drague sans même s’en rendre compte ?'],
  [2, 'Qui aurait la vie amoureuse la plus gênante à raconter ?'],
];

export const GAGES = [
  [0, 'Imite un autre joueur jusqu’à ce que quelqu’un devine qui.'],
  [0, 'Raconte ta journée comme un commentateur sportif, pendant 30 secondes.'],
  [0, 'Vends-nous l’objet le plus proche de toi comme s’il coûtait 10 000 €.'],
  [0, 'Tiens en équilibre sur une jambe pendant 30 secondes, les yeux fermés.'],
  [0, 'Fais deviner un film sans parler, en moins de 45 secondes.'],
  [0, 'Parle avec l’accent choisi par le groupe pendant 30 secondes.'],
  [0, 'Chante le refrain d’une chanson choisie par ton voisin de gauche.'],
  [0, 'Dis l’alphabet à l’envers en moins de 45 secondes.'],
  [0, 'Fais rire quelqu’un en 30 secondes, sans le toucher.'],
  [1, 'Montre ta plus belle danse, sans musique, pendant 20 secondes.'],
  [1, 'Porte un toast solennel à la personne à ta droite.'],
  [1, 'Avoue ton pire achat, le groupe juge si c’est vraiment honteux.'],
  [1, 'Laisse le groupe choisir ta prochaine photo : tu prends la pose.'],
  [1, 'Raconte ta pire honte de soirée en moins d’une minute.'],
  [1, 'Fais une déclaration d’amour à un objet de la pièce.'],
  [1, 'Lis ton dernier message reçu avec une voix dramatique, si tu es d’accord.'],
  [2, 'Raconte ton pire rendez-vous amoureux.'],
  [2, 'Donne ta meilleure phrase d’approche à un joueur consentant, sans rire.'],
  [2, 'Dis au groupe ce qui te fait craquer chez quelqu’un, en trois mots.'],
  [2, 'Lis la recette d’un plat avec ta voix la plus sensuelle.'],
  [2, 'Avoue ton crush de célébrité le plus inavouable.'],
  [2, 'Deux vérités, un mensonge, version vie amoureuse : le groupe devine.'],
];

export const MINI_GAGES = [
  'fais un compliment sincère à quelqu’un', 'parle comme un robot jusqu’à la prochaine manche',
  'applaudis tout seul pendant 5 secondes', 'lève-toi et fais une révérence',
  'fais ta meilleure grimace', 'dis « merci la Bête » bien fort',
  'interdiction de dire « oui » jusqu’à la prochaine manche', 'imite le cri d’un animal',
  'tiens sur une jambe jusqu’au prochain dé', 'chante trois mots de ta chanson préférée', 'raconte une blague en dix mots',
  'fais le bruit d’une voiture qui ne démarre pas', 'parle en chuchotant jusqu’à la prochaine manche', 'fais un clin d’œil à chaque joueur',
  'annonce la météo comme à la télé', 'invente un surnom à ton voisin de droite', 'garde les bras levés pendant 15 secondes',
  'dis une phrase entière sans la lettre « e »', 'fais une statue pendant 10 secondes', 'parle de toi à la troisième personne jusqu’à la prochaine manche',
];

// « Je n'ai jamais… », puis « Tu préfères ? » : [niveau, texte], [niveau, option A, option B]
export const JAMAIS = [
  [0, 'Je n’ai jamais fait semblant de ne pas voir un message.'], [0, 'Je n’ai jamais mangé quelque chose tombé par terre.'], [0, 'Je n’ai jamais raté un train ou un avion.'],
  [0, 'Je n’ai jamais parlé tout seul en public.'], [0, 'Je n’ai jamais fait semblant de connaître une chanson.'], [0, 'Je n’ai jamais recommandé un film que je n’ai pas vu.'],
  [0, 'Je n’ai jamais cassé un objet sans l’avouer.'], [0, 'Je n’ai jamais pleuré devant un dessin animé.'], [0, 'Je n’ai jamais triché à un jeu de société.'],
  [0, 'Je n’ai jamais offert un cadeau que j’avais reçu.'], [0, 'Je n’ai jamais oublié le prénom de quelqu’un en pleine conversation.'], [0, 'Je n’ai jamais ri au mauvais moment.'],
  [1, 'Je n’ai jamais appelé quelqu’un par le mauvais prénom en soirée.'], [1, 'Je n’ai jamais inventé une excuse pour partir plus tôt.'], [1, 'Je n’ai jamais dormi dans un endroit absurde après une fête.'],
  [1, 'Je n’ai jamais envoyé un message que j’ai regretté le lendemain.'], [1, 'Je n’ai jamais dansé sur une table.'], [1, 'Je n’ai jamais perdu mon téléphone en soirée.'],
  [1, 'Je n’ai jamais fini une soirée dans un kebab.'], [1, 'Je n’ai jamais menti sur mon âge.'], [1, 'Je n’ai jamais fouillé le profil d’un inconnu jusqu’à ses vieilles photos.'],
  [1, 'Je n’ai jamais été mis dehors de quelque part.'], [1, 'Je n’ai jamais chanté au karaoké.'], [1, 'Je n’ai jamais critiqué quelqu’un qui était juste derrière moi.'],
  [2, 'Je n’ai jamais recontacté un ex après minuit.'], [2, 'Je n’ai jamais embrassé quelqu’un dont j’ignorais le prénom.'], [2, 'Je n’ai jamais eu un faible pour quelqu’un autour de cette table.'],
  [2, 'Je n’ai jamais quitté un rendez-vous par la porte de derrière.'], [2, 'Je n’ai jamais menti sur mon passé amoureux.'], [2, 'Je n’ai jamais dragué quelqu’un pour un verre gratuit.'],
  [2, 'Je n’ai jamais eu deux rendez-vous le même jour.'], [2, 'Je n’ai jamais envoyé un message coquin à la mauvaise personne.'],
];
export const PREFERES = [
  [0, 'Parler à tous les animaux', 'Parler toutes les langues'], [0, 'Avoir toujours trop chaud', 'Avoir toujours trop froid'], [0, 'Vivre sans musique', 'Vivre sans films'],
  [0, 'Revivre la même journée cent fois', 'Perdre une année entière'], [0, 'Avoir dix minutes de retard à vie', 'Avoir deux heures d’avance à vie'], [0, 'Des spaghettis à la place des cheveux', 'Transpirer du sirop d’érable'],
  [0, 'Pouvoir voler, à 5 km/h', 'Être invisible, mais tout nu'], [0, 'Chanter tout ce que tu dis', 'Danser partout où tu marches'], [0, 'Ne plus jamais manger de fromage', 'Ne plus jamais manger de chocolat'],
  [0, 'Connaître la date de ta mort', 'Connaître sa cause'], [0, 'Te battre contre un canard géant', 'Te battre contre cent mini-chevaux'],
  [1, 'Que tes parents lisent tous tes messages', 'Que ton patron les lise'], [1, 'Perdre ton téléphone un mois', 'Perdre tes amis une semaine'], [1, 'Une gueule de bois chaque lundi', 'Plus jamais de soirée'],
  [1, 'Vomir à ton mariage', 'Oublier le prénom de ton conjoint à l’autel'], [1, 'Montrer ton historique de recherche', 'Montrer ta galerie photo'], [1, 'Être drôle mais jamais pris au sérieux', 'Être brillant mais jamais drôle'],
  [1, 'Dire tout ce que tu penses', 'Ne plus jamais parler'], [2, 'Croiser ton ex à chaque soirée', 'Croiser ton patron à chaque rendez-vous'], [2, 'Embrasser ton voisin de gauche', 'Laisser ton voisin de droite écrire à ton ex'],
  [2, 'Que tout le monde connaisse ton nombre d’ex', 'Que personne ne te croie jamais'], [2, 'Un premier rendez-vous avec tes parents', 'Un premier rendez-vous filmé'],
];

// Mots à dessiner, puis mots pour l'Imposteur : [catégorie, mot, indices que donnerait un joueur IA]
export const DESSINS = ['un chat en colère', 'une licorne au travail', 'un dinosaure qui danse', 'la tour Eiffel fatiguée', 'un pingouin à la plage', 'un cactus amoureux', 'un robot qui pleure', 'une pizza volante',
  'un fantôme timide', 'un escargot de course', 'une vache astronaute', 'le réveil du lundi matin', 'un requin chez le dentiste', 'un vampire en vacances', 'une grand-mère pirate', 'un poulpe batteur',
  'une banane qui a peur', 'un frigo amoureux', 'un panda au foot', 'une girafe à la plage', 'une chaussette en colère', 'un lion qui prend sa douche', 'un mouton sous la pluie', 'une tortue en retard', 'un cochon ninja', 'un hibou sorcier',
  'un crabe à son anniversaire', 'un hamburger triste', 'une vache super-héros', 'un lapin en réunion', 'un bonhomme de neige à la plage', 'un éléphant qui danse', 'une grenouille rock star', 'un extraterrestre en vacances', 'une souris reine', 'un singe astronaute',
  'une maison qui a froid', 'un nuage timide', 'un tigre chez le dentiste', 'une poule en colère', 'un serpent amoureux', 'un gâteau qui pleure', 'une voiture fatiguée', 'un chien cuisinier', 'un renard au bureau', 'une araignée batteuse'];
export const MOTS = [
  ['Nourriture', 'fromage', ['odeur', 'trou', 'raclette']], ['Nourriture', 'chocolat', ['noir', 'tablette', 'fondre']], ['Nourriture', 'pizza', ['four', 'part', 'soirée']],
  ['Lieu', 'plage', ['serviette', 'vagues', 'soleil']], ['Lieu', 'cinéma', ['noir', 'écran', 'siège']], ['Lieu', 'hôpital', ['blanc', 'attente', 'couloir']],
  ['Animal', 'chat', ['sieste', 'griffes', 'indépendant']], ['Animal', 'pingouin', ['froid', 'costume', 'glisser']], ['Animal', 'moustique', ['nuit', 'bruit', 'piquer']],
  ['Objet', 'parapluie', ['oublier', 'vent', 'ouvrir']], ['Objet', 'miroir', ['matin', 'reflet', 'casser']], ['Objet', 'valise', ['roulettes', 'plein', 'départ']],
  ['Métier', 'pompier', ['rouge', 'échelle', 'urgence']], ['Métier', 'coiffeur', ['miroir', 'parler', 'ciseaux']], ['Fête', 'mariage', ['blanc', 'pleurer', 'danse']], ['Fête', 'karaoké', ['faux', 'micro', 'courage']],
];
