// Agents dormants : le contenu. Des missions à accomplir dans la vraie vie, sans qu'on te remarque.
// Une mission est une phrase à l'infinitif, qui se lit partout : « Ta mission : faire dire… », « devait faire dire… », « a réussi à faire dire… ».
//   {C} la cible, {G} un petit groupe (deux à quatre personnes selon la table), {ce que lit l'agent|ce que lisent les autres}, {tu} = {tu|l'agent}.
//   Hors des guillemets, « ton, ta, tes, toi » parlent de l'agent et deviennent « son, sa, ses, l'agent » pour les autres.
// Règles d'écriture : rien de dangereux, rien d'humiliant, rien de volé, aucun téléphone fouillé, personne de touché sans être d'accord,
// et jamais un mot qui suppose le genre de quelqu'un. Un témoin doit pouvoir répondre « oui, je l'ai vu » ou « non ».
// Niveaux : 1 se fait en une bonne question, 2 demande un peu d'approche, 3 demande un vrai plan ou beaucoup de culot.
// ton : 0 pour tous, 1 soirée, 2 réservé aux majeurs. alcool : seulement si la nuit l'autorise et si la cible boit.

const MOTS = {
  1: 'pizza, fromage, vacances, réveil, chaussettes, coiffeur, dentiste, parapluie, canapé, lundi, bus, piscine, neige, chocolat, médecin, vélo, poubelle, lessive, printemps, crêpe, moustique, mariage, déménagement, sieste, mayonnaise, camping, permis, loyer, ascenseur, frigo, ronflement, collège, plage, valise, grand-mère, tomate',
  2: 'ananas, girafe, trottinette, brocoli, dinosaure, tracteur, pyjama, pingouin, trampoline, pirate, licorne, cactus, aspirateur, moustache, karaoké, vampire, raclette, escargot, crocodile, toboggan, igloo, pastèque, astronaute, lama, tondeuse, parachute, fantôme, couscous, perroquet, sorcière, autruche, tatouage, kangourou, volcan, sous-marin, dragon, chameau, tente, robot, citrouille',
  3: 'ornithorynque, saperlipopette, accordéon, clafoutis, hippopotame, périscope, tire-bouchon, moustiquaire, cornemuse, castagnettes, choucroute, catapulte, libellule, trombone, épouvantail, sarbacane, topinambour, harmonica, montgolfière, photocopieuse, marmotte, harpon, pantoufle, rhinocéros, xylophone, échafaudage, troubadour, mammouth, gargouille, paratonnerre, hélicoptère, moulin, squelette, boussole, trapèze, brouette',
};

// [niveau, phrase]
const PHRASES = [
  [1, 'n’importe quoi'], [1, 'j’ai faim'], [1, 'ça dépend'], [1, 'je te jure'], [1, 'je ne sais pas'], [1, 'c’est pas vrai'], [1, 'j’adore'], [1, 'ça va'], [1, 'pourquoi tu me demandes ça'],
  [2, 'tu as raison'], [2, 'laisse tomber'], [2, 'je suis d’accord'], [2, 'c’est pas moi'], [2, 'bonne idée'], [2, 'à mon âge'], [2, 'j’en ai marre'], [2, 'même pas peur'], [2, 'je te l’avais dit'], [2, 'on s’en va'], [2, 'c’est mon préféré'],
  [3, 'c’était mieux avant'], [3, 'je suis le meilleur, ou je suis la meilleure'], [3, 'pardon, j’avais tort'], [3, 'à table'], [3, 'il était une fois'], [3, 'tu es quelqu’un de formidable'], [3, 'dans mes bras'], [3, 'abracadabra'], [3, 'un jour, je serai célèbre'], [3, 'merci, chef'],
];

// Ce que la cible fait. C'est elle qui confirmera.
const GESTES = [
  [1, 'obtenir un « tope là » de {C}'], [1, 'faire goûter quelque chose à {C}'], [1, 'recevoir un verre d’eau des mains de {C}'], [1, 'faire deviner ton âge à {C}'], [1, 'échanger ta place avec {C}'], [1, 'demander l’heure à {C} et l’obtenir, trois fois dans la soirée', { aide: 'À trois moments différents.' }],
  [1, 'faire montrer une photo de vacances par {C}'], [1, 'faire raconter à {C} son dernier rêve'], [1, 'faire dire à {C} son plat préféré, puis son pire plat'], [1, 'trinquer avec {C} deux fois de suite', { aide: 'De l’eau suffit.' }], [1, 'faire enlever ou remettre une veste ou un pull à {C}'], [1, 'faire rire {C} avec une blague de Toto'],
  [1, 'obtenir de {C} le nom de son premier animal ou de son premier doudou'], [1, 'faire applaudir {C}'], [1, 'faire essayer tes lunettes, ton chapeau ou ta bague à {C}'], [1, 'faire répéter la même phrase à {C} trois fois de suite'],
  [2, 'faire chanter {C}, au moins quelques mots'], [2, 'faire danser {C}, même dix secondes'], [2, 'faire imiter un animal par {C}'], [2, 'faire fermer les yeux à {C} pendant cinq secondes'], [2, 'faire toucher ses pieds à {C} sans plier les genoux'], [2, 'obtenir un compliment de {C} sur ta tenue'], [2, 'faire sortir {C} de la pièce avec toi, sous un faux prétexte'],
  [2, 'faire compter {C} jusqu’à dix à voix haute'], [2, 'faire tenir {C} sur un pied'], [2, 'obtenir une photo de toi prise par {C}'], [2, 'faire imiter une célébrité par {C}'], [2, 'faire porter à {C} un objet qui ne sert à rien d’une pièce à l’autre'], [2, 'faire jouer {C} à pierre, feuille, ciseaux'], [2, 'faire mimer quelque chose à {C} sans parler'],
  [2, 'faire dessiner quelque chose par {C}, sur papier ou du bout du doigt'], [2, 'faire parler {C} avec un accent'], [2, 'faire regarder sous la table à {C}'], [2, 'comparer la taille de ta main avec celle de {C}'], [2, 'faire raconter à {C} la pire coupe de cheveux de sa vie'], [2, 'faire vérifier par {C} s’il pleut dehors'], [2, 'faire renifler quelque chose à {C}', { aide: 'Rien de dégoûtant ni de dangereux.' }],
  [2, 'recevoir un massage des épaules de {C}, dix secondes', { ton: 1 }], [2, 'faire tenir une grimace à {C} pendant trois secondes'],
  [3, 'faire faire un discours à {C}, debout, devant {G}'], [3, 'faire faire trois pompes ou trois squats à {C}'], [3, 'faire mettre un objet sur la tête de {C}, de son plein gré'], [3, 'obtenir de {C} une promesse, main levée'], [3, 'faire réciter un poème, une fable ou une comptine à {C}'], [3, 'faire faire le tour de la table à {C}'], [3, 'faire défiler {C} comme sur un podium de mode'],
  [3, 'faire échanger une chaussure ou une chaussette à {C} avec quelqu’un'], [3, 'faire parler {C} à un objet, comme à une personne'], [3, 'faire dire l’alphabet à l’envers à {C}, au moins cinq lettres'], [3, 'faire faire un bruit d’animal à {C} et à une autre personne en même temps'], [3, 'faire signer un papier à {C} sans dire pourquoi'], [3, 'faire marcher {C} à reculons'], [3, 'faire inventer une chanson à {C} sur quelqu’un de la soirée'],
  [2, 'faire avouer à {C} son premier coup de cœur', { ton: 1 }], [2, 'faire raconter à {C} son pire rendez-vous', { ton: 1 }], [2, 'faire dire à {C} qui embrasse sûrement le mieux, ici', { ton: 1 }], [3, 'faire lire à {C} son dernier message envoyé, à voix haute', { ton: 1, aide: 'La cible lit elle-même, et choisit ce qu’elle lit.' }], [3, 'faire danser un slow à {C} avec quelqu’un d’autre que toi', { ton: 1 }], [2, 'faire donner à {C} une note sur dix à ta façon de draguer', { ton: 1 }], [3, 'faire faire à {C} une fausse demande en mariage', { ton: 1 }],
  [2, 'faire raconter à {C} l’endroit le plus insolite où ça s’est passé', { ton: 2 }], [2, 'faire avouer à {C} une chose que ses parents ne doivent jamais savoir', { ton: 2 }], [2, 'amener {C} à parler de sous-vêtements', { ton: 2 }], [3, 'faire imiter un gémissement par {C}, pour rire', { ton: 2 }], [3, 'faire citer à {C} trois positions', { ton: 2 }], [2, 'faire dire à {C} ce qui l’excite dans une voix', { ton: 2 }], [3, 'faire jouer à {C} une réplique de film osé', { ton: 2 }], [2, 'faire avouer à {C} la durée de sa plus longue sécheresse', { ton: 2 }], [3, 'faire mimer un effeuillage à {C}, sans rien enlever de gênant', { ton: 2, aide: 'Un gant, une veste ou une chaussette suffisent.' }],
  [1, '{te|se} faire servir un verre par {C}', { alcool: true }], [2, 'faire porter un toast à {C}', { alcool: true }], [2, 'faire goûter ton verre à {C}', { alcool: true }], [2, 'faire raconter à {C} sa pire cuite', { alcool: true, ton: 1 }], [3, 'faire trinquer {C} bras dessus, bras dessous avec quelqu’un', { alcool: true }], [2, 'faire promettre à {C} de ne plus jamais boire', { alcool: true, ton: 1 }],
];

// Un mensonge à faire avaler. La cible découvrira la vérité en confirmant : « oui, je l'ai cru ».
const HISTOIRES = [
  [2, 'faire croire à {C} que {tu} {es|est} allergique à quelque chose d’absurde'], [2, 'faire croire à {C} que {tu} {as|a} rencontré une célébrité cette année'], [2, 'faire croire à {C} que {tu} {pars|part} bientôt vivre à l’étranger'], [2, 'faire croire à {C} que {tu} {parles|parle} une langue rare'], [2, 'faire croire à {C} que {tu} {as|a} arrêté le sucre'], [2, 'faire croire à {C} que {tu} {prépares|prépare} un marathon'],
  [2, 'faire croire à {C} que {tu} {as|a} vu une souris'], [2, 'faire croire à {C} que quelqu’un d’autre arrive bientôt'], [2, 'faire croire à {C} qu’un de ses cheveux est blanc'], [2, 'faire croire à {C} que {tu} {as|a} peur des pigeons'], [2, 'faire croire à {C} que {tu} {apprends|apprend} la magie'], [2, 'faire croire à {C} que {tu} ne {sais|sait} pas nager'],
  [3, 'faire croire à {C} que {tu} {as|a} failli passer à la télé'], [3, 'faire croire à {C} que {tu} {as|a} un jumeau, ou une jumelle'], [3, 'faire croire à {C} que {tu} {as|a} eu un poney ou un lama'], [3, 'faire croire à {C} que {tu} {as|a} déjà dormi dans un igloo'], [3, 'faire croire à {C} que {tu} {as|a} gagné un concours de cri de mouette'], [3, 'faire croire à {C} que {tu} {as|a} un ancêtre pirate'], [3, 'faire croire à {C} que {tu} {détiens|détient} un record'], [3, 'faire croire à {C} un faux mot de la langue française', { aide: 'Invente un mot et sa définition, sans rire.' }],
  [3, 'faire croire à {C} que {tu} ne {dors|dort} que quatre heures par nuit'], [2, 'faire croire à {C} que {tu} {as|a} revu ton ex cette semaine', { ton: 1 }], [2, 'faire croire à {C} qu’il y a une histoire d’amour cachée ici', { ton: 1, aide: 'Sans donner de nom.' }], [3, 'faire croire à {C} que {tu} {as|a} tourné dans un film de charme', { ton: 2 }],
];

// Tout le monde s'y met sans savoir que c'est toi.
const GROUPE = [
  [1, 'faire trinquer toute la table', { aide: 'De l’eau suffit.' }], [1, 'lancer un selfie de groupe'], [1, 'faire dire « santé » à {G}'], [1, 'faire parler {G} de la météo en même temps'], [1, 'faire lever la main à {G}'], [1, 'faire goûter la même chose à {G}'], [1, 'faire changer la musique par quelqu’un d’autre'], [1, 'faire ouvrir une fenêtre ou une porte par quelqu’un d’autre'], [1, 'faire débarrasser la table par quelqu’un d’autre'], [1, 'faire chercher le même objet à {G}'],
  [2, 'lancer un applaudissement général', { aide: 'Au moins trois personnes, ou tout le monde si vous êtes trois.' }], [2, 'faire chanter {G} en même temps'], [2, 'faire bâiller {G}'], [2, 'faire se lever {G} en même temps'], [2, 'faire taire toute la pièce pendant cinq secondes'], [2, 'faire faire « oooh » à {G}'], [2, 'faire compter {G} à voix haute'], [2, 'faire crier {G}'], [2, 'faire changer trois personnes de place'], [2, 'faire tenir {G} sur un pied'],
  [2, 'faire imiter le même animal à {G}'], [2, 'lancer un concours de grimaces avec {G}'], [2, 'faire regarder le plafond à {G}'], [2, 'faire chuchoter toute la conversation pendant dix secondes'], [2, 'faire taper {G} en rythme sur la table'], [2, 'lancer un tour de table où chacun répond à la même question'], [2, 'faire raconter une blague à {G}, l’une après l’autre'],
  [3, 'lancer une ola avec {G}'], [3, 'faire chanter un générique de dessin animé à {G}'], [3, 'faire faire une minute de silence à la table, pour rire'], [3, 'faire danser {G} en même temps'], [3, 'faire faire une chenille à {G}'], [3, 'faire scander un prénom à {G}'], [3, 'faire faire une photo où {G} font la même pose ridicule'], [3, 'lancer un bras de fer entre deux autres personnes'], [3, 'faire chanter « Joyeux anniversaire » alors que ce n’est l’anniversaire de personne'], [3, 'faire mettre les mains sur la tête à {G}'], [3, 'faire se prendre dans les bras deux autres personnes'],
  [2, 'faire dire à {G} leur pire défaut en amour', { ton: 1 }], [3, 'faire voter la table pour la personne la plus séduisante', { ton: 1 }], [3, 'faire danser un slow à deux autres personnes', { ton: 1 }], [2, 'faire compter à {G} leurs ex, à voix haute', { ton: 1 }], [3, 'lancer un « je n’ai jamais » très osé avec {G}', { ton: 2 }], [3, 'faire comparer leurs premières fois à {G}', { ton: 2 }],
  [1, 'faire remplir tous les verres par quelqu’un d’autre', { alcool: true }], [2, 'faire boire {G} exactement en même temps', { alcool: true, aide: 'Une gorgée, pas plus.' }], [3, 'faire chanter une chanson à boire à {G}', { alcool: true }], [2, 'faire porter un toast à quelqu’un qui n’est pas là', { alcool: true }],
];

const DEBATS = [
  [1, 'lancer un débat : pain au chocolat ou chocolatine'], [1, 'lancer un débat : le meilleur fromage'], [1, 'lancer un débat : la mer ou la montagne'], [1, 'lancer un débat : les pieds sur la table basse, oui ou non'], [2, 'lancer un débat : l’ananas sur la pizza'], [2, 'lancer un débat : le papier toilette, vers l’avant ou vers l’arrière'], [2, 'lancer un débat : un hot-dog est-il un sandwich'], [2, 'lancer un débat : qui gagnerait, un requin ou un ours'],
  [2, 'lancer un débat : les céréales avant le lait, ou le lait avant'], [2, 'lancer un débat : dort-on avec des chaussettes'], [2, 'faire parler {G} de leur pire voisin'], [2, 'faire parler {G} de leur première voiture ou de leur premier vélo'], [3, 'faire parler {G} des extraterrestres pendant deux minutes'], [3, 'faire débattre {G} sur le nom idéal d’un hamster'], [3, 'faire dresser à {G} la liste de ce qu’on emporte contre des zombies'], [3, 'faire chercher à {G} comment on vivrait sans pouces'],
  [2, 'lancer un débat : peut-on rester proche de son ex', { ton: 1 }], [2, 'lancer un débat : qui paie au premier rendez-vous', { ton: 1 }], [3, 'lancer un débat : lumière allumée ou éteinte', { ton: 2 }], [3, 'lancer un débat : la taille, est-ce que ça compte', { ton: 2 }],
];

// À placer sans que ça sonne faux. Le témoin dira s'il l'a entendue.
const PLACER = [
  [1, 'placer « comme disait ma grand-mère » dans une conversation'], [1, 'placer « c’est pas faux » dans une conversation'], [1, 'placer « à consommer avec modération » dans une conversation'], [1, 'placer « j’ai lu ça quelque part » dans une conversation'], [1, 'placer « entre toi et moi » dans une conversation'], [1, 'placer « si j’étais ministre » dans une conversation'], [1, 'placer « rien ne sert de courir » dans une conversation'], [1, 'placer « scientifiquement prouvé » dans une conversation'],
  [2, 'placer « un poisson hors de l’eau » dans une conversation'], [2, 'placer « la vengeance d’une brebis » dans une conversation'], [2, 'placer « mon comptable va être furieux » dans une conversation'], [2, 'placer « c’est exactement ce que dirait un espion » dans une conversation'], [2, 'placer « au temps des dinosaures » dans une conversation'], [2, 'placer « je préfère les loutres » dans une conversation'], [2, 'placer « à cheval ou à vélo » dans une conversation'], [2, 'placer « mon avocat me déconseille d’en parler » dans une conversation'], [2, 'placer « et là, c’est le drame » dans une conversation'], [2, 'placer le nom d’un président dans une conversation sur la nourriture'], [2, 'placer trois noms de légumes dans la même phrase'], [2, 'placer « comme en quatorze » dans une conversation'],
  [3, 'placer « les pingouins, eux, au moins, se taisent » dans une conversation'], [3, 'placer « mon royaume pour une biscotte » dans une conversation'], [3, 'placer « j’ai connu un homme-grenouille » dans une conversation'], [3, 'placer « la moustache, c’est un métier » dans une conversation'], [3, 'placer « on ne ment pas à un concombre » dans une conversation'], [3, 'placer « la lune me doit de l’argent » dans une conversation'], [3, 'placer « jamais sans ma brouette » dans une conversation'], [3, 'placer cinq marques différentes dans la même phrase'], [3, 'placer une phrase entière en alexandrins', { aide: 'Douze syllabes, avec une rime si tu l’oses.' }], [3, 'placer « demandez au caniche » dans une conversation'],
  [2, 'placer « on m’a déjà dit ça au lit » dans une conversation', { ton: 1 }], [2, 'placer « avec ou sans menottes » dans une conversation', { ton: 1 }], [3, 'placer « ça glisse tout seul » trois fois dans la soirée', { ton: 1 }], [3, 'placer « moi, je le fais avec les chaussettes » dans une conversation', { ton: 2 }], [3, 'placer « orgasme » dans une conversation sérieuse', { ton: 2 }],
];

// Ce que toi, tu fais. Plus c'est voyant, plus ça paie, et plus on se doute.
const ABSURDE = [
  [1, 'boire un verre d’eau d’un trait, debout, sans raison'], [1, 'appeler deux personnes par le mauvais prénom'], [1, 'complimenter les chaussures de deux personnes'], [1, 'renouer tes lacets, ou faire semblant, trois fois'], [1, 'raconter la même anecdote deux fois à {G}'], [1, 'applaudir quelqu’un pour quelque chose de banal'], [1, 'demander à deux personnes si elles ont bien dormi'], [1, 'fredonner la même chanson à trois moments de la soirée'],
  [2, 'finir trois phrases par « voilà, voilà »'], [2, 'faire un baisemain à quelqu’un qui est d’accord'], [2, 'parler tout bas pendant une minute entière'], [2, 'faire un clin d’œil à trois personnes différentes'], [2, 'garder un œil fermé pendant une conversation'], [2, 'féliciter quelqu’un pour un exploit inventé'], [2, 'faire une révérence en entrant dans une pièce'], [2, 'tenir ton verre à deux mains pendant dix minutes'], [2, 'raconter une blague sans jamais donner la chute'], [2, 'demander la permission de {t’|s’}asseoir'], [2, 'dire « à tes souhaits » alors que personne n’a éternué'], [2, 'ajouter « dans l’espace » à la fin de trois phrases'],
  [3, 'faire semblant de recevoir un appel très important devant {G}'], [3, 'rester immobile comme une statue pendant dix secondes au milieu de tout le monde'], [3, 'parler de {toi|soi} à la troisième personne pendant deux minutes'], [3, 'garder un objet sur la tête pendant une minute'], [3, 'répondre à trois questions par un proverbe'], [3, 'marcher au ralenti sur toute la longueur de la pièce'], [3, 'faire un discours de remerciement comme aux Oscars'], [3, 'commenter ce que fait quelqu’un comme un documentaire animalier'], [3, 'porter une chaussette ou un gant à une seule main pendant cinq minutes'], [3, 'finir une phrase en chantant devant {G}'], [3, 'saluer quelqu’un comme après dix ans sans nouvelles'],
  [2, 'faire un compliment beaucoup trop long à quelqu’un', { ton: 1 }], [3, 'faire une déclaration d’amour à un meuble', { ton: 1 }], [3, 'draguer un aliment devant {G}', { ton: 1 }], [3, 'manger quelque chose de façon beaucoup trop sensuelle devant {G}', { ton: 2 }], [2, 'raconter une rumeur coquine sur {toi|soi}-même', { ton: 2 }],
  [2, 'renifler ton verre comme un œnologue et le décrire', { alcool: true }], [3, 'inventer le nom et la recette d’un cocktail devant {G}', { alcool: true }],
];

// Seulement le 31 décembre au soir et dans la nuit. Une cible si le texte en a une.
const NOUVEL_AN = [
  [1, 'faire dire à {C} une bonne résolution'], [1, 'faire dire « bonne année » à {C} avant tout le monde', { aide: 'Avant minuit, ou avant les autres.' }], [1, 'faire dire à {C} son meilleur souvenir de l’année'], [2, 'faire dire à {C} une résolution qui ne sera jamais tenue'], [2, 'faire avouer à {C} une résolution déjà ratée'], [2, 'faire dire à {C} une prédiction pour toi'], [2, 'faire dire à {C} ce qu’on ne regrettera pas de cette année'], [3, 'faire prendre à {C} une résolution que {tu} {as|a} choisie'], [3, 'faire promettre un repas à {C} pour l’an prochain'],
  [1, 'faire vérifier l’heure à {G}'], [1, 'demander à {G} leur meilleur moment de l’année'], [2, 'lancer un faux compte à rebours avec {G}'], [2, 'faire parler {G} du réveillon le plus raté de leur vie'], [2, 'dire « bonne année » deux fois avant l’heure, l’air de rien'], [2, 'placer « l’année prochaine, je m’y mets » deux fois'], [2, 'faire inventer l’horoscope de quelqu’un par quelqu’un d’autre'], [3, 'faire lever le verre à toute la table pour l’année passée'], [3, 'faire chanter « Ce n’est qu’un au revoir » à {G}'], [3, 'faire un discours de président de la République devant {G}'], [3, 'faire danser {G} avant minuit moins le quart, ou après minuit et quart'], [3, 'faire répéter à {G} qu’il est déjà minuit alors que c’est faux'],
];

const GENRES = {
  mots: { cible: true, poids: 34 }, phrases: { cible: true, poids: 14 }, gestes: { cible: true, poids: 34 }, histoires: { cible: true, poids: 18 },
  groupe: { cible: false, poids: 36 }, debats: { cible: false, poids: 14 }, placer: { cible: false, poids: 26 }, absurde: { cible: false, poids: 24 },
  fete: { poids: 45 }, // nouvel an : avec ou sans cible
};
const SANS_LE_DIRE = 'Sans dire le mot toi-même.', SANS_LA_DIRE = 'Sans dire la phrase toi-même.';
// Un identifiant court et stable : il ne change que si le texte change. Les missions déjà vues sont retenues d'une soirée à l'autre.
const empreinte = (s) => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };
const fiche = (genre, [n, texte, o = {}]) => ({ id: genre[0] + empreinte(texte), genre, n, texte, cible: texte.includes('{C}'), ton: o.ton || 0, alcool: !!o.alcool, aide: o.aide || null });

export const MISSIONS = [
  ...Object.entries(MOTS).flatMap(([n, l]) => l.split(', ').map((m) => fiche('mots', [+n, `faire dire « ${m} » à {C}`, { aide: SANS_LE_DIRE }]))),
  ...PHRASES.map(([n, p]) => fiche('phrases', [n, `faire dire « ${p} » à {C}`, { aide: SANS_LA_DIRE }])),
  ...GESTES.map((m) => fiche('gestes', m)), ...HISTOIRES.map((m) => fiche('histoires', m)), ...GROUPE.map((m) => fiche('groupe', m)),
  ...DEBATS.map((m) => fiche('debats', m)), ...PLACER.map((m) => fiche('placer', m)), ...ABSURDE.map((m) => fiche('absurde', m)), ...NOUVEL_AN.map((m) => fiche('fete', m)),
];
export const compter = () => MISSIONS.length;

// ---------- écrire une mission pour cette table ----------
const VOYELLE = /^[aeiouyâàäéèêëîïôöùûüœæ]/i;
export const GROUPES = ['', '', 'deux personnes', 'trois personnes', 'quatre personnes'];
export const tailleGroupe = (agents) => (agents <= 3 ? 2 : agents <= 7 ? 3 : 4);
const AUTRE = { ton: 'son', ta: 'sa', tes: 'ses', toi: 'l’agent' };
// `agent` : le texte est lu par celui qui a la mission. Sinon, il parle de l'agent à la troisième personne.
export function ecrire(texte, { nom = '', agents = 4, agent = true } = {}) {
  const e = VOYELLE.test(nom); let t = texte.replaceAll('{tu}', '{tu|l’agent}').replace(/\{([^{}|]*)\|([^{}|]*)\}/g, agent ? '$1' : '$2');
  if (!agent) t = t.split(/(«[^»]*»)/).map((x) => (x[0] === '«' ? x : x.replace(/(?<![\p{L}-])(ton|ta|tes|toi)(?![\p{L}])/gu, (m) => AUTRE[m]))).join('');
  return t.replaceAll('de {C}', (e ? 'd’' : 'de ') + nom).replaceAll('{C}', nom).replaceAll('{G}', GROUPES[tailleGroupe(agents)]);
}
export const majuscule = (s) => s.charAt(0).toLocaleUpperCase('fr') + s.slice(1);

// Du 31 décembre à 17 h au 1er janvier à 5 h, à l'heure du PC.
export function reveillon(t) { const d = new Date(t), h = d.getHours(); return (d.getMonth() === 11 && d.getDate() === 31 && h >= 17) || (d.getMonth() === 0 && d.getDate() === 1 && h < 5); }

// ---------- tirage ----------
// `avecCible` impose une mission qui vise quelqu'un, ou qui ne vise personne. `ton` est le plus haut permis ici. Le genre est tiré d'abord :
// sinon les mots, les plus nombreux, prendraient toute la place. Une mission au ton choisi pour la nuit sort plus souvent qu'une mission sage.
export function piocher({ n, avecCible, ton = 0, alcool = false, fete = false, vus = new Set(), alea = Math.random, sauf = new Set() }) {
  const ok = MISSIONS.filter((m) => m.n === n && m.cible === avecCible && m.ton <= ton && (!m.alcool || alcool) && (fete || m.genre !== 'fete') && !sauf.has(m.id));
  let l = ok.filter((m) => !vus.has(m.id)); if (l.length < 3) l = ok;
  if (!l.length) return null;
  const genres = [...new Set(l.map((m) => m.genre))], g = tirerPoids(genres, (x) => GENRES[x].poids, alea);
  return tirerPoids(l.filter((m) => m.genre === g), (m) => (ton && m.ton === ton ? 3 : m.ton ? 2 : 1) * (m.alcool ? 2 : 1), alea);
}
export function tirerPoids(liste, poids, alea = Math.random) {
  let r = alea() * liste.reduce((s, x) => s + poids(x), 0);
  for (const x of liste) { r -= poids(x); if (r < 0) return x; } return liste[liste.length - 1];
}
