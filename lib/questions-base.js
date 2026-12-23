// Les questions de culture générale livrées avec le jeu. Elles suffisent sans IA ; celles que Claude écrit s'y ajoutent (questions.js).
// Une ligne : difficulté de 1 à 3 | question | bonne réponse | trois mauvaises. Que des faits stables, avec une seule réponse défendable.
const PAR_THEME = {
  'Géographie': `
1|Quelle est la capitale de l’Australie ?|Canberra|Sydney|Melbourne|Perth
1|Quel est le plus grand océan ?|Pacifique|Atlantique|Indien|Arctique
1|Quel pays a la forme d’une botte ?|L’Italie|La Grèce|Le Portugal|La Croatie
2|Quelle est la capitale du Canada ?|Ottawa|Toronto|Montréal|Vancouver
2|Dans quel pays se trouve le Machu Picchu ?|Pérou|Chili|Mexique|Bolivie
2|Quel est le plus petit pays du monde ?|Le Vatican|Monaco|Saint-Marin|Nauru
3|Quelle est la capitale de la Nouvelle-Zélande ?|Wellington|Auckland|Christchurch|Hamilton
3|Quel fleuve traverse Budapest ?|Le Danube|Le Rhin|L’Elbe|La Vistule
1|Quelle est la capitale du Portugal ?|Lisbonne|Porto|Madrid|Séville
1|Sur quel continent se trouve l’Égypte ?|Afrique|Asie|Europe|Océanie
2|Quelle est la capitale de la Turquie ?|Ankara|Istanbul|Izmir|Antalya
2|Quel détroit sépare l’Espagne du Maroc ?|Gibraltar|Le Bosphore|Ormuz|Béring
2|Quel est le plus long fleuve de France ?|La Loire|La Seine|Le Rhône|La Garonne
2|Quel pays compte le plus de fuseaux horaires, territoires compris ?|La France|La Russie|Les États-Unis|La Chine
3|Quelle est la capitale du Kazakhstan ?|Astana|Almaty|Tachkent|Bichkek
3|Lequel de ces pays n’a pas accès à la mer ?|La Bolivie|L’Équateur|L’Uruguay|Le Guyana
2|À quel pays appartient le Groenland ?|Danemark|Norvège|Islande|Canada
3|Quel est le lac le plus profond du monde ?|Le Baïkal|Le Tanganyika|Le lac Supérieur|Le Titicaca
2|Quelle ville est à cheval sur l’Europe et l’Asie ?|Istanbul|Athènes|Moscou|Le Caire`,
  'Science': `
2|Quel est le symbole chimique de l’or ?|Au|Or|Ag|Go
2|Quel gaz les plantes absorbent-elles pour la photosynthèse ?|Le dioxyde de carbone|L’oxygène|L’azote|L’hydrogène
2|Quel métal est liquide à température ambiante ?|Le mercure|Le plomb|L’étain|Le zinc
1|À quelle température l’eau gèle-t-elle, au niveau de la mer ?|0 °C|−10 °C|4 °C|10 °C
1|Quelle est la formule chimique de l’eau ?|H₂O|CO₂|O₂|NaCl
2|Quel gaz compose environ 78 % de l’air ?|L’azote|L’oxygène|L’argon|Le dioxyde de carbone
2|De quoi est fait un diamant ?|De carbone|De silice|De quartz|De calcium
3|Quelle est l’unité de mesure de la résistance électrique ?|L’ohm|Le volt|L’ampère|Le watt
3|Quel est l’élément chimique le plus léger ?|L’hydrogène|L’hélium|Le lithium|Le carbone
2|Qui a formulé la théorie de la relativité ?|Albert Einstein|Isaac Newton|Niels Bohr|Galilée
3|Quelle échelle mesure l’acidité ?|Le pH|Beaufort|Kelvin|Scoville
2|Dans quel milieu le son ne se propage-t-il pas ?|Le vide|L’eau|L’acier|Le bois
3|Quel élément a pour symbole chimique K ?|Le potassium|Le krypton|Le calcium|Le cobalt
2|Quel instrument mesure la pression de l’air ?|Le baromètre|L’hygromètre|L’anémomètre|Le thermomètre
3|Quelle scientifique a reçu deux prix Nobel, en physique et en chimie ?|Marie Curie|Rosalind Franklin|Irène Joliot-Curie|Ada Lovelace
1|Quelles couleurs mélange-t-on en peinture pour obtenir du vert ?|Bleu et jaune|Rouge et bleu|Rouge et jaune|Jaune et violet
3|Que mesure l’échelle de Mohs ?|La dureté des minéraux|La force du vent|Les séismes|La luminosité`,
  'Espace': `
1|Quelle planète est surnommée la planète rouge ?|Mars|Vénus|Jupiter|Mercure
1|Qui a marché le premier sur la Lune ?|Neil Armstrong|Buzz Aldrin|Youri Gagarine|Michael Collins
1|Combien de planètes compte le Système solaire ?|8|7|9|10
1|Quelle est la plus grande planète du Système solaire ?|Jupiter|Saturne|Neptune|La Terre
2|Quelle est la planète la plus proche du Soleil ?|Mercure|Vénus|Mars|La Terre
2|Qui a été le premier humain dans l’espace ?|Youri Gagarine|Neil Armstrong|Alan Shepard|Alexeï Leonov
2|Combien de temps la lumière du Soleil met-elle pour nous parvenir ?|Environ 8 minutes|Environ 8 secondes|Environ 8 heures|Environ 1 minute
2|Comment s’appelle notre galaxie ?|La Voie lactée|Andromède|Orion|Le Sombrero
3|Quelle planète est la plus chaude du Système solaire ?|Vénus|Mercure|Mars|Jupiter
3|Comment s’appelait la chienne envoyée dans l’espace en 1957 ?|Laïka|Belka|Strelka|Rintintin
3|Autour de quelle planète tourne la lune Titan ?|Saturne|Jupiter|Uranus|Neptune
3|Quelle planète tourne presque couchée sur le côté ?|Uranus|Neptune|Saturne|Vénus
2|Quel astre a perdu son titre de planète en 2006 ?|Pluton|Cérès|Neptune|Éris
3|Quel a été le premier satellite artificiel ?|Spoutnik 1|Explorer 1|Astérix|Telstar
2|Quelle mission a posé les premiers hommes sur la Lune ?|Apollo 11|Apollo 13|Gemini 4|Soyouz 1
3|Combien de personnes ont marché sur la Lune entre 1969 et 1972 ?|12|2|6|24`,
  'Corps humain': `
2|Quel est le plus grand organe du corps humain ?|La peau|Le foie|L’estomac|Le cœur
1|Combien de poumons a un être humain, normalement ?|2|1|3|4
2|Quel est l’os le plus long du corps ?|Le fémur|Le tibia|L’humérus|La colonne
3|Où se trouve le plus petit os du corps ?|Dans l’oreille|Dans le nez|Dans le petit doigt|Dans le poignet
2|Quel organe produit l’insuline ?|Le pancréas|Le foie|Les reins|La rate
2|Quels sont les donneurs de sang dits universels ?|Groupe O négatif|Groupe AB positif|Groupe A positif|Groupe B négatif
2|Quelle vitamine la peau fabrique-t-elle grâce au soleil ?|La vitamine D|La vitamine C|La vitamine A|La vitamine K
3|Où se trouve l’os appelé scaphoïde carpien ?|Au poignet|Au genou|À l’épaule|À la hanche
3|Comment s’appelle la peur du vide et des hauteurs ?|L’acrophobie|L’agoraphobie|La claustrophobie|L’hydrophobie
2|Quel organe filtre le sang et fabrique l’urine ?|Le rein|Le foie|La vessie|La rate
3|Quel muscle sépare la poitrine de l’abdomen et sert à respirer ?|Le diaphragme|Le grand droit|Le trapèze|Le psoas
1|Quelle partie de l’œil lui donne sa couleur ?|L’iris|La pupille|La rétine|La cornée
2|Combien de chromosomes compte une cellule humaine, en général ?|46|23|48|64
3|Quelle partie du corps n’a pas de vaisseaux sanguins ?|La cornée|La langue|Le nez|Le foie
2|Que signifie « avoir une myopie » ?|Voir mal de loin|Voir mal de près|Voir double|Ne pas voir les couleurs`,
  'Animaux': `
1|Combien de pattes a une araignée ?|8|6|10|12
2|Combien de cœurs a une pieuvre ?|3|1|2|8
3|De quelle couleur est le sang d’une pieuvre ?|Bleu|Vert|Rouge|Transparent
1|Quel est l’animal terrestre le plus rapide ?|Le guépard|Le lion|L’antilope|Le lévrier
1|Quel est le plus gros animal du monde ?|La baleine bleue|L’éléphant|Le cachalot|Le requin-baleine
2|Quel mammifère pond des œufs ?|L’ornithorynque|La chauve-souris|Le pangolin|Le tatou
2|Quel oiseau est le plus grand du monde ?|L’autruche|L’émeu|L’albatros|Le condor
2|Comment s’appelle le petit du sanglier ?|Le marcassin|Le faon|Le levraut|Le porcelet
2|Quel est le seul mammifère capable de voler vraiment ?|La chauve-souris|L’écureuil volant|Le lémurien|Le phalanger
2|Que mange presque uniquement le panda géant ?|Du bambou|De l’eucalyptus|Du poisson|Des fourmis
3|Chez quel animal le mâle porte-t-il les petits dans une poche ?|L’hippocampe|Le kangourou|Le koala|Le manchot
2|Où vivent les manchots empereurs ?|En Antarctique|Au pôle Nord|En Alaska|Au Groenland
1|Combien de bosses a un dromadaire ?|Une|Deux|Trois|Aucune
3|Comment s’appelle le cri du cerf ?|Le brame|Le barrissement|Le glapissement|Le hululement
2|Quel animal barrit ?|L’éléphant|Le rhinocéros|Le chameau|L’hippopotame
3|Quelle forme ont les crottes du wombat ?|Des cubes|Des spirales|Des étoiles|Des anneaux
3|Quel insecte transmet le paludisme ?|Le moustique anophèle|La mouche tsé-tsé|La tique|La puce
1|Quel animal est réputé changer de couleur ?|Le caméléon|L’iguane|Le gecko|Le crocodile`,
  'Nature': `
1|Quel arbre produit des glands ?|Le chêne|Le hêtre|Le pin|Le bouleau
1|Combien de saisons compte une année en France ?|4|2|3|5
2|Quel arbre perd ses aiguilles en automne ?|Le mélèze|Le sapin|L’épicéa|Le cèdre
2|Quel est le plus haut sommet du monde au-dessus de la mer ?|L’Everest|Le K2|Le mont Blanc|Le Kilimandjaro
2|Comment nomme-t-on un spécialiste des volcans ?|Un volcanologue|Un vulcain|Un séismologue|Un spéléologue
3|Dans une grotte, qu’est-ce qui monte du sol ?|La stalagmite|La stalactite|La draperie|Le siphon
2|Quel phénomène cause principalement les marées ?|L’attraction de la Lune|Le vent|Les courants chauds|Les séismes
3|Quel nuage annonce souvent l’orage ?|Le cumulonimbus|Le cirrus|Le stratus|L’altocumulus
2|Quel est le désert chaud le plus vaste du monde ?|Le Sahara|Le Gobi|L’Atacama|Le Kalahari
2|De quelle plante vient l’opium ?|Le pavot|Le chanvre|La digitale|La belladone
3|Quel champignon est mortel et très courant en Europe ?|L’amanite phalloïde|Le cèpe de Bordeaux|La girolle|La trompette de la mort
2|Quel gaz forme la couche qui nous protège des UV ?|L’ozone|Le méthane|L’hélium|Le néon
3|Quelle fleur a donné lieu à une folie spéculative en Hollande au XVIIe siècle ?|La tulipe|La rose|L’orchidée|Le lys
2|Que devient un têtard ?|Une grenouille|Un lézard|Une truite|Un poisson rouge
3|De quel arbre vient le caoutchouc naturel ?|L’hévéa|Le baobab|L’acajou|Le teck
1|Quelle est la couleur d’un rubis ?|Rouge|Bleu|Vert|Jaune`,
  'Histoire': `
1|En quelle année a eu lieu la prise de la Bastille ?|1789|1799|1804|1815
2|En quelle année le mur de Berlin est-il tombé ?|1989|1987|1991|1985
2|Sur quelle île Napoléon est-il mort ?|Sainte-Hélène|Elbe|Corse|Malte
1|Quel roi était surnommé le Roi-Soleil ?|Louis XIV|Louis XVI|François Iᵉʳ|Henri IV
3|En quelle année les Françaises ont-elles obtenu le droit de vote ?|1944|1936|1918|1958
2|Quelle ville s’appelait autrefois Constantinople ?|Istanbul|Athènes|Le Caire|Bagdad
1|Quelle reine a été guillotinée en 1793 ?|Marie-Antoinette|Catherine de Médicis|Anne d’Autriche|Joséphine
2|Quel président américain a été assassiné à Dallas ?|John F. Kennedy|Abraham Lincoln|Ronald Reagan|Richard Nixon
2|En quelle année a commencé la Première Guerre mondiale ?|1914|1912|1916|1918
2|Dans quelle ville Jeanne d’Arc a-t-elle été brûlée ?|Rouen|Orléans|Reims|Paris
3|Quel traité a mis fin à la guerre avec l’Allemagne en 1919 ?|Versailles|Verdun|Maastricht|Westphalie
3|Quel roi a promulgué l’édit de Nantes ?|Henri IV|Louis XIII|François Iᵉʳ|Louis XIV
2|Quelle bataille Napoléon a-t-il perdue en 1815 ?|Waterloo|Austerlitz|Iéna|Wagram
2|Qui a prononcé l’appel du 18 juin 1940 ?|Charles de Gaulle|Philippe Pétain|Jean Moulin|Winston Churchill
3|Qui a été le premier président de la Ve République ?|Charles de Gaulle|René Coty|Vincent Auriol|Georges Pompidou
3|Où l’empereur Hadrien a-t-il fait bâtir un célèbre mur ?|En Grande-Bretagne|En Germanie|En Égypte|En Espagne
3|Quelle épidémie a ravagé l’Europe vers 1348 ?|La peste noire|Le choléra|La grippe espagnole|La variole
2|Quel pays Vercingétorix défendait-il contre Jules César ?|La Gaule|L’Hispanie|La Germanie|La Bretagne`,
  'Antiquité et mythes': `
1|Qui était le roi des dieux chez les Grecs ?|Zeus|Poséidon|Hadès|Apollon
1|Quel peuple a construit les pyramides de Gizeh ?|Les Égyptiens|Les Mayas|Les Romains|Les Grecs
2|Quel dieu romain correspond à Poséidon ?|Neptune|Mars|Vulcain|Mercure
2|Quelle créature a un corps d’homme et une tête de taureau ?|Le Minotaure|Le Centaure|Le Cyclope|Le Satyre
2|Dans la mythologie nordique, qui manie le marteau Mjöllnir ?|Thor|Odin|Loki|Freyr
2|Qui a fondé Rome avec Rémus, selon la légende ?|Romulus|César|Énée|Néron
2|Quel volcan a enseveli Pompéi ?|Le Vésuve|L’Etna|Le Stromboli|Le Santorin
3|Quel dieu égyptien a une tête de chacal ?|Anubis|Horus|Thot|Sobek
3|Combien de travaux Hercule a-t-il accomplis ?|12|7|10|3
2|Qui se noie parce qu’il a volé trop près du Soleil ?|Icare|Persée|Orphée|Jason
3|Comment s’appelle le fleuve des Enfers le plus célèbre chez les Grecs ?|Le Styx|Le Tibre|L’Alphée|Le Nil
2|Que voit-on à la place des cheveux de Méduse ?|Des serpents|Des flammes|Des algues|Des plumes
3|Quelle reine d’Égypte a aimé Jules César et Marc Antoine ?|Cléopâtre|Néfertiti|Hatchepsout|Néfertari
3|Qui a rendu célèbre la phrase « Alea jacta est » ?|Jules César|Auguste|Cicéron|Brutus
2|Par quel cadeau piégé les Grecs ont-ils pris Troie ?|Un cheval de bois|Un bouclier d’or|Un navire|Une statue de Zeus
3|Quel roi changeait en or tout ce qu’il touchait ?|Midas|Crésus|Œdipe|Minos`,
  'Écrans': `
1|Dans quelle saga trouve-t-on Dark Vador ?|Star Wars|Star Trek|Dune|Matrix
1|Quel est le prénom du sorcier Potter ?|Harry|Ron|Percy|Larry
2|Qui a réalisé « Pulp Fiction » ?|Quentin Tarantino|Martin Scorsese|David Fincher|Guy Ritchie
3|Quel film a remporté 11 Oscars en 1998 ?|Titanic|Gladiator|Braveheart|Forrest Gump
2|Qui joue le Joker dans « The Dark Knight » ?|Heath Ledger|Joaquin Phoenix|Jack Nicholson|Jared Leto
1|Quel acteur joue Jack dans « Titanic » ?|Leonardo DiCaprio|Brad Pitt|Matt Damon|Johnny Depp
2|Qui a réalisé « Les Dents de la mer » ?|Steven Spielberg|George Lucas|James Cameron|Ridley Scott
2|Dans « Matrix », quelle pilule Neo choisit-il ?|La rouge|La bleue|La verte|La blanche
2|Quel film se passe dans l’hôtel Overlook ?|Shining|Psychose|L’Exorciste|Scream
2|Dans quelle ville Amélie Poulain vit-elle ?|Paris|Lyon|Bruxelles|Marseille
2|Quel film français met en scène Driss et Philippe ?|Intouchables|La Haine|Le Dîner de cons|Les Visiteurs
3|Qui a composé la musique de « Star Wars » ?|John Williams|Hans Zimmer|Ennio Morricone|Danny Elfman
3|Quel réalisateur apparaît brièvement dans presque tous ses films, dont « Psychose » ?|Alfred Hitchcock|Orson Welles|Stanley Kubrick|Billy Wilder
2|Dans « Retour vers le futur », quelle voiture voyage dans le temps ?|Une DeLorean|Une Mustang|Une Cadillac|Une Corvette
2|Quel objet Frodon doit-il détruire ?|L’Anneau unique|Une épée|Une couronne|Un grimoire
3|Quel film coréen a reçu l’Oscar du meilleur film en 2020 ?|Parasite|Old Boy|Dernier train pour Busan|The Host
2|Qui joue Jack Sparrow ?|Johnny Depp|Orlando Bloom|Tom Cruise|Geoffrey Rush
3|Dans « Le Dîner de cons », avec quoi François Pignon fait-il des maquettes ?|Des allumettes|Des bouchons|Des boîtes de camembert|Des Lego`,
  'Séries et télé': `
2|Dans « Friends », quel est le métier de Ross ?|Paléontologue|Cuisinier|Acteur|Avocat
1|Dans quelle série trouve-t-on Jon Snow ?|Game of Thrones|Vikings|The Witcher|Rome
2|Quel métier exerce Walter White au début de « Breaking Bad » ?|Professeur de chimie|Pharmacien|Policier|Avocat
2|Dans « Kaamelott », qui joue le roi Arthur ?|Alexandre Astier|Jean Dujardin|Alain Chabat|Kad Merad
2|Dans quelle ville vivent les Simpson ?|Springfield|South Park|Quahog|Riverdale
2|Quel est le prénom du docteur House ?|Gregory|James|Robert|Eric
3|Comment s’appelle l’entreprise de papier dans « The Office » version américaine ?|Dunder Mifflin|Wernham Hogg|Initech|Sterling Cooper
2|De quelle couleur est la combinaison des joueurs dans « Squid Game » ?|Verte|Rouge|Rose|Jaune
2|Quel masque portent les braqueurs de « La casa de papel » ?|Dalí|Picasso|Guy Fawkes|Zorro
3|Dans « Stranger Things », comment s’appelle le monde parallèle ?|Le Monde à l’envers|Le Néant noir|L’Autre Côté|La Zone
2|Dans quelle ville se passe « Peaky Blinders » ?|Birmingham|Londres|Liverpool|Manchester
3|Quel est le nom du bar des « Simpson » ?|Chez Moe|Chez Joe|Le Central Perk|Le MacLaren’s
2|Dans « Koh-Lanta », quel objet gagne-t-on à l’épreuve d’immunité ?|Un totem|Une boussole|Une couronne|Un trident
2|Quel détective vit au 221B Baker Street ?|Sherlock Holmes|Hercule Poirot|Columbo|Maigret
3|Quelle voiture conduit l’inspecteur Columbo ?|Une Peugeot 403|Une Citroën DS|Une Renault 4|Une Fiat 500`,
  'Jeux vidéo': `
1|Quel jeu vidéo met en scène un plombier moustachu ?|Super Mario|Zelda|Sonic|Tetris
1|De quelle couleur est Pikachu ?|Jaune|Rouge|Bleu|Vert
1|Dans quel jeu casse-t-on et pose-t-on des blocs cubiques ?|Minecraft|Fortnite|FIFA|Overwatch
2|Comment s’appelle le héros de « The Legend of Zelda » ?|Link|Zelda|Ganon|Epona
2|De quel pays vient Tetris ?|D’Union soviétique|Du Japon|Des États-Unis|De Finlande
2|Quel animal est Sonic ?|Un hérisson|Un renard|Un porc-épic|Un raton laveur
2|Quelle entreprise fabrique la PlayStation ?|Sony|Nintendo|Microsoft|Sega
3|Comment s’appelle le héros de « The Witcher » ?|Geralt|Ezio|Kratos|Nathan
3|Quelle aventurière explore des tombeaux depuis 1996 ?|Lara Croft|Samus Aran|Jill Valentine|Aloy
2|Quel jeu a popularisé la danse « floss » ?|Fortnite|Call of Duty|Les Sims|Roblox
3|Comment s’appelle le frère de Mario ?|Luigi|Wario|Toad|Yoshi
2|Dans « Among Us », comment appelle-t-on les traîtres ?|Les imposteurs|Les espions|Les saboteurs|Les intrus
3|En quelle décennie Pong est-il sorti ?|Les années 1970|Les années 1950|Les années 1980|Les années 1990
3|Quel studio français a créé « Assassin’s Creed » ?|Ubisoft|Dontnod|Ankama|Quantic Dream
2|Dans quel jeu dirige-t-on la vie de petits personnages qui parlent le simlish ?|Les Sims|Animal Crossing|SimCity|Stardew Valley`,
  'Musique': `
1|De quel pays vient le groupe ABBA ?|Suède|Danemark|Norvège|Pays-Bas
1|Combien de cordes a une guitare classique ?|6|4|5|8
2|Qui chantait « Bohemian Rhapsody » ?|Queen|Pink Floyd|The Who|Genesis
2|De quel duo français vient « Get Lucky » ?|Daft Punk|Justice|Air|Cassius
3|De quel instrument jouait Miles Davis ?|Trompette|Saxophone|Piano|Contrebasse
2|Qui a composé « Les Quatre Saisons » ?|Vivaldi|Mozart|Bach|Chopin
1|Qui était surnommé le « King of Pop » ?|Michael Jackson|Elvis Presley|Prince|Stevie Wonder
1|De quelle ville venaient les Beatles ?|Liverpool|Londres|Manchester|Dublin
2|Qui chantait « Ne me quitte pas » ?|Jacques Brel|Georges Brassens|Léo Ferré|Charles Aznavour
2|Quel chanteur français a interprété « Allumer le feu » ?|Johnny Hallyday|Eddy Mitchell|Renaud|Florent Pagny
3|Quel compositeur est devenu sourd ?|Beethoven|Mozart|Ravel|Debussy
2|Quelle chanteuse s’appelle en réalité Stefani Germanotta ?|Lady Gaga|Madonna|Katy Perry|Rihanna
3|Qui a composé le « Boléro » ?|Maurice Ravel|Claude Debussy|Erik Satie|Georges Bizet
2|De quelle île venait Bob Marley ?|La Jamaïque|Cuba|Haïti|La Barbade
3|Combien de touches noires a un piano de 88 touches ?|36|24|40|52
2|Quel groupe chante « Smells Like Teen Spirit » ?|Nirvana|Pearl Jam|Radiohead|Metallica
2|Qui chante « Rolling in the Deep » ?|Adele|Amy Winehouse|Beyoncé|Duffy
3|Dans quel opéra entend-on « L’amour est un oiseau rebelle » ?|Carmen|La Traviata|Tosca|Aïda
3|Quel instrument Django Reinhardt a-t-il rendu célèbre ?|La guitare|Le violon|L’accordéon|La clarinette`,
  'Arts': `
1|Qui a peint « La Joconde » ?|Léonard de Vinci|Michel-Ange|Raphaël|Botticelli
1|Dans quel musée peut-on voir « La Joconde » ?|Le Louvre|Le musée d’Orsay|Le Prado|Les Offices
2|Quel peintre s’est coupé une partie de l’oreille ?|Vincent van Gogh|Paul Gauguin|Claude Monet|Edvard Munch
2|Qui a peint « Guernica » ?|Pablo Picasso|Salvador Dalí|Joan Miró|Francisco de Goya
2|Qui a peint une série de Nymphéas ?|Claude Monet|Auguste Renoir|Edgar Degas|Édouard Manet
2|Qui a sculpté « Le Penseur » ?|Auguste Rodin|Camille Claudel|Alberto Giacometti|Donatello
2|Qui a peint le plafond de la chapelle Sixtine ?|Michel-Ange|Léonard de Vinci|Le Caravage|Titien
3|Qui a peint « Le Cri » ?|Edvard Munch|Gustav Klimt|Egon Schiele|James Ensor
3|Qui a peint « La Jeune Fille à la perle » ?|Vermeer|Rembrandt|Rubens|Frans Hals
2|Quel artiste a peint des montres molles ?|Salvador Dalí|René Magritte|Max Ernst|Marc Chagall
3|Quel artiste a écrit « Ceci n’est pas une pipe » ?|René Magritte|Marcel Duchamp|Man Ray|André Breton
2|Quel artiste de rue anonyme a peint la fillette au ballon ?|Banksy|Invader|JR|Basquiat
3|Qui a conçu la pyramide du Louvre ?|Ieoh Ming Pei|Jean Nouvel|Le Corbusier|Renzo Piano
3|Quel architecte a imaginé la Sagrada Família ?|Antoni Gaudí|Santiago Calatrava|Ricardo Bofill|Rafael Moneo
2|Quel artiste a multiplié les boîtes de soupe Campbell ?|Andy Warhol|Roy Lichtenstein|Keith Haring|Jackson Pollock
3|Quel peintre a fait « La Liberté guidant le peuple » ?|Eugène Delacroix|Jacques-Louis David|Théodore Géricault|Gustave Courbet`,
  'Littérature': `
1|Qui a écrit « Les Misérables » ?|Victor Hugo|Émile Zola|Honoré de Balzac|Stendhal
1|Qui a écrit « Le Petit Prince » ?|Antoine de Saint-Exupéry|Marcel Pagnol|Jules Verne|Jacques Prévert
2|Qui a écrit « Roméo et Juliette » ?|William Shakespeare|Molière|Oscar Wilde|Dante
2|Quel écrivain a créé le capitaine Nemo ?|Jules Verne|Alexandre Dumas|Robert Louis Stevenson|Herman Melville
2|Qui a écrit « L’Avare » ?|Molière|Racine|Corneille|Beaumarchais
2|Comment s’appelle le quatrième compagnon d’Athos, Porthos et Aramis ?|D’Artagnan|Rochefort|Planchet|Lagardère
2|Qui a écrit « 1984 » ?|George Orwell|Aldous Huxley|Ray Bradbury|Philip K. Dick
3|Qui a écrit « L’Étranger » ?|Albert Camus|Jean-Paul Sartre|André Malraux|Boris Vian
3|Quel gâteau fait remonter les souvenirs de Proust ?|La madeleine|Le macaron|Le financier|Le palmier
2|Qui a créé Hercule Poirot ?|Agatha Christie|Arthur Conan Doyle|Georges Simenon|Mary Higgins Clark
3|De quelle nationalité est Hercule Poirot ?|Belge|Française|Suisse|Anglaise
3|Qui a écrit « Germinal » ?|Émile Zola|Victor Hugo|Gustave Flaubert|Guy de Maupassant
3|Quel poète a écrit « Les Fleurs du mal » ?|Charles Baudelaire|Arthur Rimbaud|Paul Verlaine|Guillaume Apollinaire
2|Qui a écrit « Shining » et « Ça » ?|Stephen King|Dan Brown|Dean Koontz|Clive Barker
3|Dans quel pays se déroule « Don Quichotte » ?|L’Espagne|Le Portugal|L’Italie|Le Mexique
3|Dans quel roman trouve-t-on la baleine blanche poursuivie par Achab ?|Moby Dick|Vingt Mille Lieues sous les mers|Le Vieil Homme et la mer|L’Île au trésor`,
  'BD et animation': `
1|Comment s’appelle le chien d’Obélix ?|Idéfix|Milou|Rantanplan|Bill
1|Quel est le nom du chien de Tintin ?|Milou|Idéfix|Pif|Boule
1|Quel animal est Nemo ?|Un poisson-clown|Un requin|Une tortue|Un hippocampe
2|Comment s’appelle le lion héros de Disney, fils de Mufasa ?|Simba|Scar|Kovu|Timon
2|Dans « La Reine des neiges », comment s’appelle le bonhomme de neige ?|Olaf|Sven|Kristoff|Hans
2|Qui tire plus vite que son ombre ?|Lucky Luke|Blueberry|Joe Dalton|Billy the Kid
2|Quel est le nom du village de Naruto ?|Konoha|Suna|Kame House|Shiganshina
2|Combien de boules de cristal faut-il réunir dans « Dragon Ball » ?|7|5|9|12
2|Quel ogre vert vit dans un marais ?|Shrek|Hulk|Le Grinch|Bob Razowski
3|Quel est le métier de Gaston Lagaffe, officiellement ?|Garçon de bureau|Dessinateur|Facteur|Pompier
3|Qui a réalisé « Le Voyage de Chihiro » ?|Hayao Miyazaki|Isao Takahata|Satoshi Kon|Makoto Shinkai
2|Quelle est la véritable identité de Batman ?|Bruce Wayne|Clark Kent|Peter Parker|Tony Stark
2|Quelle ville protège Batman ?|Gotham City|Metropolis|New York|Star City
2|Quelle matière venue de sa planète affaiblit Superman ?|La kryptonite|L’adamantium|Le vibranium|Le mithril
2|Que mange Popeye pour devenir fort ?|Des épinards|Des carottes|Du brocoli|Des haricots
3|Combien y a-t-il de frères Dalton dans les albums de Lucky Luke ?|4|3|5|6`,
  'Gastronomie': `
1|De quel pays viennent les sushis ?|Du Japon|De Chine|De Corée|De Thaïlande
1|Quel est l’ingrédient principal du guacamole ?|L’avocat|Le concombre|Le petit pois|Le poivron vert
2|De quelle ville vient la bouillabaisse ?|Marseille|Nice|Bordeaux|Sète
2|Avec quel lait fait-on le roquefort ?|Du lait de brebis|Du lait de vache|Du lait de chèvre|Du lait de bufflonne
2|Quelle épice est la plus chère au poids ?|Le safran|La cannelle|Le poivre|Le curcuma
2|Quelle est la base du houmous ?|Le pois chiche|La lentille|La fève|Le haricot blanc
3|Quelle ville a donné son nom à une sauce à la viande et à la tomate ?|Bologne|Naples|Florence|Gênes
2|De quelle région vient la quiche au lard et à la crème ?|La Lorraine|La Bretagne|Le Périgord|La Savoie
3|Avec quoi fait-on traditionnellement le tofu ?|Du soja|Du riz|Du lait|Du blé
2|Avec quelle farine fait-on les galettes bretonnes salées ?|Sarrasin|Maïs|Seigle|Pois chiche
3|Que mesure l’échelle de Scoville ?|La force du piment|Le taux de sucre|L’amertume|Le gras
2|Quel fruit séché devient un pruneau ?|La prune|Le raisin|L’abricot|La datte
2|De quel pays vient la feta ?|De Grèce|De Turquie|D’Italie|De Bulgarie
3|Quel poisson fournit le caviar ?|L’esturgeon|Le saumon|Le cabillaud|La truite
2|De quelle ville vient la recette du « cannelé » ?|Bordeaux|Lyon|Toulouse|Nantes
3|Quel pays a inventé le croissant sous sa forme ancienne, le kipferl ?|L’Autriche|La France|La Belgique|La Turquie
1|Quel légume fait pleurer quand on le coupe ?|L’oignon|La carotte|Le navet|Le radis`,
  'Apéro': `
1|Avec quel fruit fait-on le cidre ?|La pomme|La poire|Le raisin|La prune
1|De quel pays vient la tequila ?|Mexique|Espagne|Cuba|Brésil
2|Quel alcool trouve-t-on dans un mojito ?|Rhum|Vodka|Gin|Tequila
2|Avec quoi parfume-t-on principalement le gin ?|Baies de genièvre|Anis|Menthe|Gentiane
2|Dans un Spritz, qu’ajoute-t-on à l’Aperol et à l’eau gazeuse ?|Du prosecco|Du gin|De la vodka|Du rhum
3|Quelle est la base du saké ?|Le riz|L’orge|Le soja|La patate douce
3|De quelle région française vient le calvados ?|Normandie|Bretagne|Alsace|Gascogne
2|Quel goût domine dans le pastis ?|L’anis|La menthe|Le citron|La cannelle
2|De quel pays vient la bière Guinness ?|D’Irlande|De Belgique|D’Allemagne|D’Écosse
2|Quel cocktail mélange vodka et jus de tomate ?|Le Bloody Mary|Le Cosmopolitan|Le Sex on the Beach|Le Margarita
3|Quel cocktail réunit gin, vermouth rouge et Campari ?|Le Negroni|Le Manhattan|Le Martini dry|L’Americano
2|Quel alcool est la base de la caïpirinha ?|La cachaça|Le pisco|La tequila|Le gin
3|Quelle plante donne la tequila ?|L’agave|L’aloès|La canne à sucre|Le maïs
2|Comment s’appelle la bouteille de champagne de 1,5 litre ?|Le magnum|Le jéroboam|Le nabuchodonosor|La fillette
3|Quel vin se fait avec des raisins atteints de pourriture noble ?|Le sauternes|Le beaujolais|Le muscadet|Le chablis
2|Quel ingrédient donne son amertume à la bière ?|Le houblon|Le malt|La levure|L’orge
2|Dans un kir, qu’ajoute-t-on au vin blanc ?|De la crème de cassis|Du sirop de menthe|De la grenadine|Du sirop d’orgeat`,
  'Sport': `
1|Combien de joueurs une équipe de foot aligne-t-elle sur le terrain ?|11|10|12|9
2|Sur quelle surface se joue Roland-Garros ?|Terre battue|Gazon|Dur|Moquette
1|Tous les combien d’années ont lieu les Jeux olympiques d’été ?|4 ans|2 ans|3 ans|5 ans
3|Combien de points rapporte le centre d’une cible de fléchettes ?|50|100|25|60
2|Combien de joueurs compte une équipe de rugby à XV ?|15|13|11|18
2|De quelle couleur est le maillot du leader du Tour de France ?|Jaune|Vert|Blanc|À pois
2|Quel maillot récompense le meilleur grimpeur du Tour de France ?|À pois rouges|Vert|Blanc|Jaune
2|Dans quel sport s’illustrait Muhammad Ali ?|La boxe|Le judo|Le basket|L’athlétisme
2|Combien y a-t-il d’anneaux sur le drapeau olympique ?|5|4|6|7
3|Contre quelle équipe la France a-t-elle gagné la finale du Mondial 1998 ?|Le Brésil|L’Italie|L’Allemagne|L’Argentine
2|Dans quel sport fait-on un « smash » et un « lob » avec une raquette ?|Le tennis|L’escrime|Le golf|Le curling
3|Combien de points vaut un essai au rugby à XV, sans la transformation ?|5|3|4|7
2|Qui a couru le 100 mètres en 9,58 secondes en 2009 ?|Usain Bolt|Yohan Blake|Asafa Powell|Carl Lewis
3|Dans quel art martial combat-on sur un dohyo ?|Le sumo|Le judo|Le kendo|Le karaté
3|Combien de trous compte un parcours de golf complet ?|18|9|12|21
3|Dans quelle ville ont eu lieu les premiers Jeux olympiques modernes ?|Athènes|Paris|Londres|Rome
2|Quelle nageuse française a gagné le 400 mètres nage libre aux Jeux de 2004 ?|Laure Manaudou|Camille Muffat|Coralie Balmy|Roxana Maracineanu
2|Au bowling, comment appelle-t-on dix quilles tombées au premier lancer ?|Un strike|Un spare|Un split|Un birdie`,
  'Langue française': `
2|Quel est le pluriel de « cheval » ?|Chevaux|Chevals|Chevaus|Chevales
2|Quel est le féminin de « bouc » ?|Chèvre|Brebis|Biche|Truie
2|Que signifie « poser un lapin » ?|Ne pas venir à un rendez-vous|Raconter un mensonge|Offrir un cadeau|Perdre au jeu
2|Que fait-on quand on « jette l’éponge » ?|On abandonne|On nettoie|On se fâche|On triche
3|Comment appelle-t-on un mot qui se lit dans les deux sens, comme « kayak » ?|Un palindrome|Une anagramme|Un homonyme|Un oxymore
3|Quelle figure de style trouve-t-on dans « un silence assourdissant » ?|Un oxymore|Une litote|Un pléonasme|Une ellipse
2|Lequel de ces mots est un synonyme de « ébahi » ?|Stupéfait|Fatigué|Vexé|Pressé
3|Quel mot est un pléonasme avec « monter » ?|En haut|En vitesse|En voiture|En scène
2|Complète : « Qui vole un œuf… »|vole un bœuf|casse la coquille|a faim|court toujours
2|Que veut dire « avoir le cafard » ?|Être triste|Avoir sommeil|Être malade du ventre|Avoir de la chance
3|Comment nomme-t-on les habitants de Saint-Étienne ?|Les Stéphanois|Les Étiennois|Les Saintongeais|Les Santons
3|Comment nomme-t-on les habitants de Besançon ?|Les Bisontins|Les Besançonnais|Les Bizuts|Les Burgondes
2|Combien de voyelles compte l’alphabet français, Y compris ?|6|5|7|8
3|De quelle langue vient le mot « algèbre » ?|De l’arabe|Du grec|Du latin|De l’italien
3|De quelle langue vient le mot « kiosque » ?|Du turc|Du suédois|Du russe|De l’anglais
2|Que signifie « se mettre sur son trente et un » ?|Bien s’habiller|Fêter le Nouvel An|Prendre sa retraite|Se dépêcher`,
  'Inventions': `
2|Qui a inventé le vaccin contre la rage ?|Louis Pasteur|Alexander Fleming|Robert Koch|Edward Jenner
2|Qui a découvert la pénicilline ?|Alexander Fleming|Louis Pasteur|Marie Curie|Robert Koch
2|Quel peuple a inventé la poudre noire ?|Les Chinois|Les Romains|Les Vikings|Les Perses
2|Quels frères français ont organisé une célèbre projection de cinéma en 1895 ?|Les frères Lumière|Les frères Montgolfier|Les frères Goncourt|Les frères Michelin
2|Qu’ont fait voler les frères Montgolfier en 1783 ?|Un ballon à air chaud|Un avion|Un planeur|Un dirigeable à moteur
3|Qui a mis au point l’imprimerie à caractères mobiles en Europe ?|Gutenberg|Copernic|Galilée|Érasme
3|Quel inventeur a donné son nom à un prix après avoir créé la dynamite ?|Alfred Nobel|Joseph Pulitzer|Thomas Edison|Nikola Tesla
3|Quel préfet a donné son nom à un objet qui contient des déchets ?|Eugène Poubelle|Georges Haussmann|Louis Lépine|Claude Rambuteau
2|Quels frères ont réussi le premier vol motorisé, en 1903 ?|Les frères Wright|Les frères Voisin|Les frères Dassault|Les frères Boeing
3|Pour qui Louis Braille a-t-il inventé son alphabet ?|Les aveugles|Les sourds|Les marins|Les espions
2|Quel tissu a rendu célèbre Levi Strauss ?|Le denim|Le velours|Le lin|La soie
3|Quel appareil de cuisine est né de recherches sur les radars ?|Le four à micro-ondes|Le réfrigérateur|Le mixeur|La cafetière
3|À quoi servait d’abord le papier bulle, dans l’idée de ses inventeurs ?|De papier peint|D’emballage|De matelas|De parapluie
3|Qui a inventé la pile électrique ?|Alessandro Volta|Luigi Galvani|André-Marie Ampère|Michael Faraday
2|Qui a breveté le téléphone en 1876 ?|Alexander Graham Bell|Thomas Edison|Samuel Morse|Guglielmo Marconi`,
  'Internet et technologie': `
1|Que signifie le « www » d’une adresse ?|World Wide Web|World Web Wire|Wide World Wi-Fi|Web Without Wires
1|Quel animal est le logo de X quand il s’appelait Twitter ?|Un oiseau|Un renard|Un panda|Un chat
2|Qui a cofondé Apple avec Steve Wozniak ?|Steve Jobs|Bill Gates|Tim Cook|Larry Page
2|Qui a fondé Facebook ?|Mark Zuckerberg|Jeff Bezos|Elon Musk|Jack Dorsey
2|Combien de bits y a-t-il dans un octet ?|8|4|10|16
2|Quel réseau français précédait Internet dans les foyers ?|Le Minitel|Le Bibop|Le Télex|Le Tam-Tam
3|Qui a inventé le Web au CERN ?|Tim Berners-Lee|Vint Cerf|Linus Torvalds|Alan Turing
3|Quel mathématicien a aidé à casser le code d’Enigma ?|Alan Turing|John von Neumann|Kurt Gödel|Blaise Pascal
2|Dans un courriel, que veut dire « Cc » ?|Copie carbone|Copie cachée|Courrier confidentiel|Contact commun
2|Quel raccourci annule une action sur un PC ?|Ctrl + Z|Ctrl + C|Ctrl + A|Ctrl + P
3|Que signifie l’abréviation GPS, en français ?|Système de positionnement mondial|Guide de parcours satellite|Grille de points stellaires|Géographie par signal
3|Quel est l’animal mascotte de Linux ?|Un manchot|Un gnou|Un éléphant|Un dauphin
3|Quel système code l’information avec seulement 0 et 1 ?|Le binaire|L’hexadécimal|Le morse|Le décimal
2|Quel langage donne leur mise en couleurs aux pages Web ?|CSS|SQL|Python|Java
2|De quoi la 4G et la 5G sont-elles des générations ?|De réseaux mobiles|De processeurs|De batteries|D’écrans`,
  'Vie quotidienne': `
1|Combien de minutes y a-t-il dans deux heures et demie ?|150|120|130|250
1|Nous sommes lundi : quel jour serons-nous dans trois jours ?|Jeudi|Mercredi|Vendredi|Dimanche
2|Combien de centimètres y a-t-il dans un pouce, environ ?|2,5|1|5|10
2|Quel est le numéro d’urgence valable dans toute l’Union européenne ?|112|911|18|119
2|Quel numéro français appelle le Samu ?|15|17|18|12
2|Combien de grammes y a-t-il dans une demi-livre ?|250|500|125|100
2|Quelle est la forme d’un panneau « stop » ?|Un octogone|Un hexagone|Un triangle|Un cercle
2|Que signifie un triangle barré sur l’étiquette d’un vêtement ?|Pas d’eau de Javel|Pas de repassage|Pas de sèche-linge|Lavage à la main
3|Combien de jours compte une année bissextile ?|366|365|364|367
2|Quel mois peut avoir 29 jours ?|Février|Avril|Juin|Novembre
3|Combien fait 15 % de 80 ?|12|8|15|18
2|Quelle pièce trouve-t-on au plus bas dans la série des pièces en euro ?|1 centime|2 centimes|5 centimes|10 centimes
2|De quelle couleur est le billet de 50 euros ?|Orange|Bleu|Vert|Rouge
2|De quelle couleur est le billet de 20 euros ?|Bleu|Rouge|Gris|Violet
2|Combien de carreaux compte un jeu de 32 cartes ?|8|4|13|16
2|Combien de faces a un dé classique ?|6|4|8|12`,
  'Fêtes et traditions': `
1|Quel jour fête-t-on la Saint-Valentin ?|Le 14 février|Le 1ᵉʳ mars|Le 21 juin|Le 14 janvier
1|Que cache-t-on dans la galette des rois ?|Une fève|Une bague|Un œuf|Une cerise
2|Dans quel pays fête-t-on la Saint-Patrick comme fête nationale ?|En Irlande|En Écosse|Au pays de Galles|En Islande
2|Quand a lieu la Fête de la musique en France ?|Le 21 juin|Le 14 juillet|Le 1ᵉʳ mai|Le 21 mars
2|Quelle fleur offre-t-on le 1ᵉʳ mai en France ?|Le muguet|La rose|Le mimosa|La violette
2|Quel pays célèbre le « Día de los Muertos » avec des crânes en sucre ?|Le Mexique|L’Argentine|L’Espagne|Le Portugal
2|Quel légume creuse-t-on pour Halloween ?|La citrouille|L’aubergine|La courgette|Le chou
3|Dans quelle ville a lieu l’Oktoberfest ?|Munich|Berlin|Hambourg|Vienne
3|Que se lance-t-on à la « Tomatina » de Buñol ?|Des tomates|Des oranges|Des œufs|De la farine
3|Quelle fête hindoue est connue pour ses poudres colorées ?|Holi|Diwali|Pongal|Navratri
2|Combien de temps de mariage fêtent les noces d’or ?|50 ans|25 ans|60 ans|10 ans
3|Combien de temps de mariage fêtent les noces d’argent ?|25 ans|10 ans|20 ans|40 ans
2|Que mange-t-on à la Chandeleur ?|Des crêpes|Des beignets|Du boudin|Des gaufres
3|Quel jour commémore l’armistice de la Première Guerre mondiale ?|Le 11 novembre|Le 8 mai|Le 6 juin|Le 14 juillet
2|Quel petit personnage passe chercher les dents de lait en France ?|La petite souris|Le marchand de sable|Le lutin|La cigogne
3|Quelle ville italienne est célèbre pour son carnaval masqué ?|Venise|Rome|Milan|Turin`,
  'Marques et logos': `
2|Quelle marque de voiture a un cheval cabré comme emblème ?|Ferrari|Lamborghini|Peugeot|Maserati
2|Quel animal figure sur le logo de Lacoste ?|Un crocodile|Un lézard|Un tigre|Un cheval
2|Quel animal représente Peugeot ?|Un lion|Un jaguar|Un taureau|Un aigle
1|Quelle entreprise a pour logo une pomme croquée ?|Apple|Samsung|Dell|Sony
2|De quel pays vient IKEA ?|De Suède|Du Danemark|De Finlande|D’Allemagne
2|De quel pays vient LEGO ?|Du Danemark|De Suède|Des Pays-Bas|D’Allemagne
2|De quel pays vient Samsung ?|De Corée du Sud|Du Japon|De Chine|De Taïwan
3|Quel animal figure sur le logo de Lamborghini ?|Un taureau|Un cheval|Un lion|Un serpent
2|Combien d’anneaux compte le logo d’Audi ?|4|3|5|2
2|Quel sportif donne son nom aux chaussures « Air Jordan » ?|Michael Jordan|Kobe Bryant|LeBron James|Magic Johnson
3|Comment s’appelle le bonhomme en pneus de Michelin ?|Bibendum|Culbuto|Pneumatix|Caspar
3|Quelle marque de luxe a pour créatrice Gabrielle Bonheur ?|Chanel|Dior|Hermès|Lanvin
2|De quelles couleurs sont les lettres du logo de Google ?|Bleu, rouge, jaune et vert|Bleu et blanc|Rouge et noir|Orange et violet
3|Quel pays a vu naître la marque Nokia ?|La Finlande|Le Japon|La Suède|La Corée du Sud`,
  'Insolite': `
2|Quelle tour penche à cause d’un sol trop mou ?|La tour de Pise|Big Ben|La tour Eiffel|La tour de Belém
2|Quel monument grandit de quelques centimètres quand il fait chaud ?|La tour Eiffel|Le Panthéon|L’Arc de triomphe|Notre-Dame
3|Quel animal est l’emblème national de l’Écosse ?|La licorne|Le cerf|Le chardonneret|Le lion
3|Quel aliment peut se conserver des siècles sans pourrir ?|Le miel|Le beurre|Le pain|La confiture
3|De quelle couleur est la boîte noire d’un avion ?|Orange|Noire|Jaune|Rouge
2|Quel fruit est, pour les botanistes, une baie ?|La banane|La fraise|La framboise|La mûre
3|Quel pays n’a pas de drapeau rectangulaire ou carré ?|Le Népal|La Suisse|Le Bhoutan|Le Qatar
2|Quel pays a un drapeau carré ?|La Suisse|L’Autriche|La Belgique|Le Danemark
3|De quoi sont remplies en grande partie les bosses du chameau ?|De graisse|D’eau|D’os|D’air
2|Quel doigt porte l’ongle qui pousse le plus vite, en général ?|Le majeur|Le pouce|L’auriculaire|L’index
3|Comment s’appelle la peur du nombre 13 ?|La triskaïdékaphobie|L’arachnophobie|L’arithmomanie|La tredicimanie
3|Quelle particularité a la rue Baldwin, à Dunedin en Nouvelle-Zélande ?|Sa pente très raide|Son absence de maisons|Sa largeur|Sa couleur bleue
3|Quel animal a gagné une « guerre » contre l’armée australienne en 1932 ?|L’émeu|Le kangourou|Le lapin|Le dingo
2|Quel jour est réputé porter malheur en Espagne ?|Mardi 13|Vendredi 13|Lundi 13|Samedi 13
3|Combien de temps a duré la guerre de Cent Ans ?|116 ans|100 ans|99 ans|87 ans`,
};
export const QUESTIONS = Object.entries(PAR_THEME).flatMap(([cat, t]) => t.trim().split('\n').map((l) => { const [diff, ...x] = l.split('|'); return [cat, +diff, ...x]; }));

// Question | réponse | unité | minimum et maximum du curseur
export const ESTIMATIONS = `
Combien de marches faut-il pour aller du sol au 2e étage de la tour Eiffel ?|674|marches|100|2000
Combien d’os a un corps humain adulte ?|206|os|50|500
Quelle est l’altitude officielle de l’Everest ?|8849|m|5000|12000
Combien de touches a un piano classique ?|88|touches|40|140
Combien de cases a un échiquier ?|64|cases|20|120
Quelle est la distance d’un marathon, en mètres ?|42195|m|30000|60000
En quelle année le premier iPhone est-il sorti ?|2007||1995|2015
En quelle année le Titanic a-t-il coulé ?|1912||1880|1945
Combien de départements compte la France, outre-mer compris ?|101|départements|60|150
Combien de cartes y a-t-il dans un tarot français ?|78|cartes|32|120
En quelle année la tour Eiffel a-t-elle été inaugurée ?|1889||1840|1930
Combien de dents a un adulte, dents de sagesse comprises ?|32|dents|16|48
Combien de minutes y a-t-il dans une semaine ?|10080|min|2000|20000
Combien d’étoiles y a-t-il sur le drapeau des États-Unis ?|50|étoiles|20|90
Combien de kilomètres la lumière parcourt-elle en une seconde, en milliers ?|300|milliers de km|50|900
En quelle année Christophe Colomb a-t-il atteint l’Amérique ?|1492||1350|1650
En quelle année Napoléon a-t-il été sacré empereur ?|1804||1770|1840
En quelle année les Beatles se sont-ils séparés ?|1970||1955|1990
En quelle année le premier homme a-t-il marché sur la Lune ?|1969||1945|1985
En quelle année le tunnel sous la Manche a-t-il été inauguré ?|1994||1970|2010
En quelle année l’euro est-il arrivé dans nos porte-monnaie ?|2002||1990|2012
En quelle année YouTube a-t-il été créé ?|2005||1995|2015
En quelle année la peine de mort a-t-elle été abolie en France ?|1981||1940|2000
En quelle année Louis XVI a-t-il été guillotiné ?|1793||1760|1830
En quelle année le premier film « Star Wars » est-il sorti ?|1977||1960|1995
En quelle année Marie Curie a-t-elle reçu son premier prix Nobel ?|1903||1870|1940
Combien de pays comptent les Nations unies ?|193|pays|100|260
Combien de pays bordent la France métropolitaine, Monaco et Andorre compris ?|8|pays|3|15
Combien de cartes compte un jeu classique, sans les jokers ?|52|cartes|24|90
Combien de pions a un joueur au début d’une partie de dames à cent cases ?|20|pions|8|40
Combien de lettres compte l’alphabet grec ?|24|lettres|14|40
Combien de lettres compte l’alphabet russe ?|33|lettres|18|50
Quelle est la hauteur de la tour Eiffel, antennes comprises ?|330|m|150|600
Quelle est l’altitude du mont Blanc, environ ?|4806|m|2500|7500
Quelle est la longueur d’une piscine olympique ?|50|m|15|100
Combien pèse au minimum un ballon de foot de match, en grammes ?|410|g|150|900
Quelle est la hauteur d’un panier de basket, en centimètres ?|305|cm|200|420
Combien de jours Vénus met-elle pour faire le tour du Soleil ?|225|jours|60|600
Combien de jours Mercure met-elle pour faire le tour du Soleil ?|88|jours|20|300
Combien de cordes a une harpe de concert ?|47|cordes|15|90
Sur combien d’îles Venise est-elle bâtie, environ ?|118|îles|20|300
Combien de semaines dure en moyenne la grossesse d’une éléphante ?|95|semaines|30|160
Combien de kilomètres mesure le canal de Suez ?|193|km|50|500
Combien de kilomètres mesure la Loire ?|1006|km|400|2000
Combien de minutes dure un match de rugby, sans les arrêts ?|80|min|40|140
Combien de secondes y a-t-il dans une journée ?|86400|s|20000|200000
Combien d’heures y a-t-il dans une année de 365 jours ?|8760|h|3000|20000
Combien de points vaut une partie de tarot, toutes cartes réunies ?|91|points|40|160
Combien de jetons rouges et jaunes contient un Puissance 4 ?|42|jetons|16|80
Combien de cases a un plateau de Monopoly ?|40|cases|20|80
Combien de cases a un plateau de Scrabble ?|225|cases|80|500
Quel est le total des points d’un dé à six faces, toutes faces additionnées ?|21|points|10|40
Combien de députés compte l’Assemblée nationale française ?|577|députés|200|1000
Combien de temps le Concorde mettait-il en moyenne pour relier Paris à New York, en minutes ?|210|min|90|500
À quelle température bout l’azote liquide, en degrés sous zéro ?|196|°C sous zéro|50|270
Quelle est la température moyenne à la surface de Vénus ?|465|°C|50|1200
Combien de symphonies Mozart a-t-il numérotées, selon le catalogue classique ?|41|symphonies|5|100
Combien d’albums d’Astérix René Goscinny a-t-il vus paraître de son vivant ?|23|albums|5|45
Combien d’enfants Jean-Sébastien Bach a-t-il eus ?|20|enfants|2|40
En quelle année l’Homme a-t-il atteint le pôle Sud pour la première fois ?|1911||1850|1960
En quelle année Internet a-t-il vu naître son premier site Web ?|1991||1970|2005
En quelle année a débuté la construction de Notre-Dame de Paris ?|1163||900|1500`
  .trim().split('\n').map((l) => { const [texte, v, unite, min, max] = l.split('|'); return [texte, +v, unite, +min, +max]; });
