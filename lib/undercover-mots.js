// Les paires de mots d'Undercover, écrites pour LAIP. Une ligne par paire :
//   écart et ton | mot | mot voisin | indices vrais pour les deux | indices du premier | indices du second
// L'écart va de 1 (cousins éloignés) à 3 (presque jumeaux). Le ton : rien = tout public, b = soirée (alcool, drague), c = +18.
// Les indices servent aux joueurs IA. Aucun ne contient l'un des deux mots (vérifié par outils/undercover.test.js).
const TEXTE = `
# Cuisine
2|Café|Thé|tasse,chaud,matin,pause|expresso,grain|sachet,feuille
3|Croissant|Pain au chocolat|boulangerie,beurre,dimanche,miettes|lune,tremper|barre,débat
3|Raclette|Fondue|fromage,hiver,montagne,convivial|charcuterie,poêlon|pique,caquelon
2|Crêpe|Gaufre|sucre,fête foraine,pâte,goûter|sauter,Bretagne|quadrillage,Belgique
3|Ketchup|Sauce barbecue|frites,rouge,burger,flacon|tomate,enfants|fumé,travers de porc
2|Mayonnaise|Moutarde|pot,jaune,sandwich,condiment|œuf,monter|piquant,Dijon
3|Spaghettis|Tagliatelles|Italie,fourchette,eau bouillante,sauce|bolognaise,long|ruban,saumon
3|Nouilles|Vermicelles|Asie,bol,fin,soupe|baguettes,sauté|nem,cheveux
1|Pizza|Quiche|four,part,pâte,ronde|livreur,mozzarella|Lorraine,lardons
2|Hamburger|Kebab|gras,rapide,viande,frites|américain,étages|broche,sauce blanche
2|Sushi|Maki|Japon,riz,poisson,soja|tranche,wasabi|rouleau,algue
2|Chocolat|Caramel|fondre,sucré,brun,gourmand|cacao,Pâques|beurre salé,coller
3|Nutella|Beurre de cacahuète|tartine,pot,cuillère,calories|noisette,crêpe|Amérique,arachide
2|Confiture|Miel|pot,tartine,sucré,petit-déjeuner|fruits,grand-mère|ruche,gorge
2|Glace|Sorbet|froid,cornet,été,boule|crème,vanille|citron,sans lait
3|Pomme|Poire|verger,trognon,automne,compote|Ève,croquer|juteux,ampoule
3|Fraise|Framboise|rouge,été,dessert,petit|graines,chantilly|fragile,ronce
3|Orange|Clémentine|agrume,éplucher,quartiers,vitamine|jus,pressé|Noël,Corse
3|Pêche|Nectarine|noyau,été,juteux,peau|velours,duvet|lisse,brillant
2|Citron|Pamplemousse|acide,agrume,presser,jus|jaune,zeste|rose,amer
2|Melon|Pastèque|été,lourd,tranche,rafraîchissant|jambon,orangé|pépins,vert
3|Courgette|Concombre|vert,long,potager,rondelles|ratatouille,cuire|salade,yeux
2|Carotte|Navet|légume,racine,soupe,éplucher|lapin,vue|mauvais film,blanc
2|Oignon|Ail|bulbe,odeur,cuisine,haleine|pleurer,couches|vampire,gousse
1|Avocat|Kiwi|vert,moelleux,cuillère,peau|toast,noyau|poilu,vitamine
2|Petits pois|Lentilles|rond,cuillère,conserve,légume|vert,princesse|saucisse,fer
3|Riz|Semoule|grain,accompagnement,blanc,gonfler|Asie,cuiseur|couscous,taboulé
2|Omelette|Œufs brouillés|poêle,casser,jaune,battre|plier,champignons|brunch,crémeux
3|Purée|Gratin dauphinois|pomme de terre,fourchette,accompagnement,crémeux|bébé,volcan|crème,doré
2|Frites|Chips|sel,pomme de terre,gras,doigts|Belgique,cornet|paquet,croustillant
1|Bouillabaisse|Soupe à l’oignon|assiette creuse,cuillère,France,chaud|Marseille,poisson|gratinée,croûtons
3|Camembert|Brie|fromage,rond,pain,coulant|Normandie,boîte|Meaux,large
3|Comté|Gruyère|fromage,râper,montagne,dur|Jura,affinage|trous,Suisse
2|Jambon|Saucisson|cochon,tranche,apéro,sel|beurre,coquillettes|ficelle,rondelle
2|Foie gras|Caviar|luxe,fêtes,petite quantité,toast|canard,figue|œufs,Russie
3|Huître|Moule|coquille,mer,iode,ouvrir|vivante,perle|frites,marmite
2|Crevette|Homard|mer,carapace,rose,décortiquer|petit,mayonnaise|pinces,cher
3|Tiramisu|Panna cotta|Italie,dessert,frais,crémeux|biscuit,mascarpone|coulis,tremblant
3|Crème brûlée|Île flottante|dessert,cuillère,vanille,restaurant|chalumeau,craquer|blanc,nuage
2|Macaron|Cookie|biscuit,rond,offrir,croquer|coloré,Ladurée|pépites,américain
1|Bonbon|Chewing-gum|dents,sucre,poche,enfant|acidulé,Halloween|mâcher,bulle
2|Barbe à papa|Pomme d’amour|fête foraine,bâton,collant,sucre|nuage,rose|rouge,croquer
3|Bûche de Noël|Galette des rois|tradition,famille,dessert,hiver|roulé,décembre|fève,couronne
2|Couscous|Tajine|Maghreb,légumes,épices,partager|graine,merguez|plat conique,mijoter
3|Paella|Risotto|riz,Méditerranée,grande poêle,bouillon|Espagne,safran|Italie,remuer
2|Sel|Poivre|table,pincée,assaisonner,moulin|mer,blanc|éternuer,noir
2|Vinaigre|Huile|bouteille,salade,assaisonner,cuisine|acide,détartrer|olive,friture
1|Brunch|Pique-nique|dehors,amis,week-end,partager|bacon,tard|nappe,fourmis
3|Baguette|Brioche|boulangerie,mie,farine,frais|béret,croûte|tresse,moelleux
2|Yaourt|Fromage blanc|frigo,cuillère,lait,frais|pot,ferments|faisselle,herbes
# Bar et soirée
2b|Bière|Cidre|bulles,bouteille,frais,fermenté|mousse,pinte|pommes,bolée
3b|Vin rouge|Vin blanc|verre à pied,cave,bouteille,raisin|tache,viande|huîtres,frais
3b|Champagne|Prosecco|bulles,bouchon,fête,flûte|victoire,cher|Italie,spritz
3b|Vodka|Gin|alcool,transparent,shot,glaçons|Russie,congélateur|tonic,genièvre
3b|Rhum|Tequila|soleil,alcool fort,cocktail,shooter|pirate,canne|sel,cactus
2b|Whisky|Cognac|ambré,digestif,vieillir,fauteuil|Écosse,tourbe|Charente,ballon
3b|Mojito|Caïpirinha|citron vert,glace pilée,été,cocktail|menthe,Cuba|Brésil,cachaça
2b|Pastis|Absinthe|anis,eau,trouble,verre|pétanque,Marseille|fée verte,interdit
1b|Gueule de bois|Jet-lag|fatigue,lendemain,sommeil,lunettes noires|aspirine,regrets|avion,décalage
1b|Barman|DJ|nuit,ambiance,commande,comptoir|shaker,verres|platines,casque
3b|Boîte de nuit|Concert|musique forte,foule,danser,oreilles|videur,vestiaire|scène,rappel
1b|Karaoké|Blind test|chanson,soirée,rire,musique|micro,faux|deviner,buzzer
1b|Videur|Garde du corps|costaud,oreillette,costume noir,refuser|entrée,baskets|célébrité,protéger
2b|Apéro|Afterwork|verre,amis,détente,fin de journée|cacahuètes,pastis|collègues,cravate
1b|Enterrement de vie de garçon|Nouvel An|fête,excès,champagne,souvenirs|déguisement,marié|minuit,compte à rebours
2b|Tire-bouchon|Décapsuleur|ouvrir,bouteille,tiroir,chercher|vin,spirale|frigo,levier
3b|Cocktail|Smoothie|paille,mélange,fruits,verre|ombrelle,shaker|mixeur,santé
3b|Pinte|Demi|verre,comptoir,mousse,commander|grand,Irlande|petit,moitié
3b|Shooter|Digestif|petit verre,alcool,cul sec,fort|cadence,comptoir|fin de repas,ventre
1b|Ivresse|Vertige|tourner,équilibre,tomber,tête|verre,rire|hauteur,peur
1b|Beer pong|Fléchettes|viser,lancer,bar,adresse|gobelet,balle|cible,mur
1b|After|Grasse matinée|soleil,volets fermés,appartement,fatigue|musique,fin de nuit|draps,midi
3b|Bal|Discothèque|danser,rencontrer,musique,nuit|valse,pompiers|boule à facettes,années 80
2b|Déguisement|Uniforme|vêtement,rôle,reconnaître,porter|carnaval,ridicule|école,armée
3b|Boule à facettes|Stroboscope|lumière,danse,plafond,années 80|tourner,miroirs|flash,saccadé
2b|Slow|Tango|danse,deux,serrés,rythme|collège,lent|Argentine,rose
1b|Guirlande|Ballon|décoration,anniversaire,couleurs,accrocher|sapin,lumière|gonfler,éclater
3b|Confettis|Serpentins|papier,fête,lancer,balayer|petits ronds,mariage|spirale,souffler
3b|Feu d’artifice|Pétard|bruit,explosion,été,chien|ciel,14 juillet|mèche,gamins
1b|Selfie|Photomaton|visage,sourire,cliché,souvenir|bras,réseau|rideau,cabine
3b|Taxi|VTC|voiture,ville,chauffeur,rentrer|compteur,New York|appli,bouteille d’eau
1b|Terrasse|Balcon|dehors,soleil,chaises,été|café,parasol|étage,Roméo
1b|Vestiaire|Placard|manteau,ranger,porte,cintre|ticket,foot|cuisine,secret
1b|Playlist|Vinyle|musique,écouter,collection,soirée|aléatoire,téléphone|tourne-disque,craquer
1b|Festival|Camping|été,tente,douche,boue|scène,bracelet|sardines,réchaud
2b|Crémaillère|Baptême|invités,cadeau,famille,buffet|appartement,cartons|bébé,parrain
1b|Happy hour|Soldes|réduction,horaires,foule,affaire|verre,17 heures|vitrine,janvier
1b|Sam qui conduit|Baby-sitter|responsable,sobre,rentrer tard,confiance|clés,capitaine|enfants,histoire
3b|Panaché|Monaco|bar,limonade,léger,terrasse|blond,moitié|grenadine,rocher
1b|Glaçon|Iceberg|froid,flotter,fondre,eau|verre,bac|Titanic,immense
# Animaux
3|Chien|Loup|quatre pattes,crocs,meute,poils|laisse,fidèle|lune,Chaperon
2|Chat|Lynx|griffes,moustaches,félin,silencieux|canapé,ronron|forêt,oreilles pointues
3|Lion|Tigre|félin,sauvage,rugir,cirque|crinière,roi|rayures,Inde
3|Guépard|Léopard|taches,félin,Afrique,chasseur|vitesse,sprint|arbre,imprimé
3|Cheval|Âne|sabots,oreilles,selle,prairie|galop,course|têtu,carottes
3|Lapin|Lièvre|oreilles,bond,carottes,terrier|clapier,Pâques|tortue,champs
3|Souris|Rat|queue,rongeur,égout,peur|fromage,ordinateur|poubelle,Ratatouille
2|Hamster|Cochon d’Inde|cage,rongeur,enfant,animalerie|roue,joues|cobaye,siffler
2|Vache|Taureau|cornes,pré,ferme,bovin|lait,tache|arène,rouge
2|Mouton|Chèvre|ferme,troupeau,berger,fromage|laine,dormir|barbe,grimper
2|Cochon|Sanglier|groin,boue,charcuterie,grogner|rose,tirelire|forêt,Obélix
2|Poule|Canard|plumes,œufs,ferme,bec|caquet,picorer|mare,palmes
2|Coq|Paon|plumes,fier,crier,mâle|aube,France|roue,yeux
3|Corbeau|Pie|noir,oiseau,intelligent,malheur|renard,croasser|voleuse,brillant
3|Pigeon|Mouette|ville,oiseau,voler,fiente|place,roucouler|port,poisson
2|Hibou|Chauve-souris|nuit,voler,Halloween,forêt|plumes,sagesse|grotte,tête en bas
3|Aigle|Faucon|serres,rapace,planer,vue|emblème,royal|piqué,dressage
2|Perroquet|Toucan|coloré,bec,tropiques,oiseau|répéter,pirate|gros,fruits
2|Pingouin|Phoque|banquise,froid,poisson,glisser|costume,marcher drôle|moustaches,ballon
1|Dauphin|Requin|aileron,mer,nager,dents|intelligent,sauter|film,peur
2|Baleine|Orque|mer,énorme,souffle,mammifère|chant,Jonas|noir et blanc,Sauvez Willy
2|Pieuvre|Méduse|mer,mou,tentacules,nager|encre,huit|plage,piquer
1|Crabe|Scorpion|pinces,carapace,marcher,astrologie|plage,de côté|désert,venin
2|Escargot|Limace|lent,bave,pluie,jardin|coquille,beurre persillé|nue,salade
3|Abeille|Guêpe|jaune et noir,piquer,voler,été|miel,ruche|agressive,taille
2|Papillon|Libellule|ailes,léger,été,insecte|chenille,estomac|étang,hélicoptère
2|Moustique|Mouche|insecte,agaçant,bruit,écraser|sang,démanger|vitre,poubelle
3|Fourmi|Termite|minuscule,colonie,insecte,travail|cigale,file|bois,maison
2|Araignée|Mille-pattes|ramper,phobie,cave,frisson|toile,plafond|long,chaussures
1|Serpent|Ver de terre|ramper,long,sans pattes,sol|venin,Ève|pêche,jardin
2|Crocodile|Lézard|écailles,reptile,soleil,queue|rivière,sac à main|mur,petit
3|Grenouille|Crapaud|mare,sauter,coasser,vert|prince,cuisses|verrues,sorcière
1|Tortue|Hérisson|petit,se cacher,jardin,lent|carapace,longévité|piquants,route
1|Éléphant|Rhinocéros|Afrique,gris,lourd,savane|trompe,mémoire|corne,charger
1|Girafe|Autruche|long cou,Afrique,savane,grande|taches,feuilles|sable,courir
1|Zèbre|Panda|noir et blanc,zoo,mignon,sauvage|rayures,passage piéton|bambou,Chine
2|Singe|Gorille|arbres,main,cousin,malin|banane,grimaces|torse,musclé
3|Chameau|Dromadaire|désert,bosse,soif,caravane|deux,Asie|un seul,Sahara
1|Kangourou|Koala|Australie,poche,poils,animal|sauter,boxe|eucalyptus,dormir
1|Ours|Marmotte|hiberner,montagne,fourrure,dormir|miel,peluche|siffler,chocolat
2|Renard|Écureuil|roux,queue touffue,forêt,malin|poules,ruse|noisettes,arbre
3|Cerf|Renne|bois,forêt,quatre pattes,brame|Bambi,chasse|traîneau,Laponie
1|Dinosaure|Dragon|écailles,géant,griffes,enfants|disparu,fossile|feu,légende
2|Licorne|Pégase|cheval,légende,blanc,magie|front,arc-en-ciel|ailes,Grèce
1|Poisson rouge|Hippocampe|eau,aquarium,petit,nager|mémoire,bocal|vertical,mâle enceint
3|Saumon|Truite|rivière,poisson,filet,rose|remonter,fumé|amandes,pêcheur
# Lieux
2|Plage|Piscine|serviette,maillot,eau,crème solaire|sable,vagues|chlore,plongeoir
2|Montagne|Volcan|sommet,grimper,altitude,paysage|ski,chalet|lave,Auvergne
1|Forêt|Jungle|arbres,se perdre,animaux,vert|champignons,cabane|liane,moite
1|Désert|Banquise|immense,vide,extrême,explorateur|dunes,soif|glace,ours
3|Lac|Étang|eau douce,calme,barque,poisson|Annecy,montagne|nénuphar,canards
3|Rivière|Fleuve|eau,pont,couler,rive|petite,cailloux|Seine,mer
2|Hôtel|Auberge de jeunesse|dormir,clé,réception,voyage|étoiles,minibar|dortoir,sac à dos
2|Restaurant|Cantine|manger,menu,table,service|addition,réserver|plateau,école
2|Cinéma|Théâtre|fauteuils,noir,billet,acteurs|popcorn,écran|rideau,trois coups
3|Musée|Bibliothèque|silence,culture,rangé,visiter|tableaux,gardien|livres,étagères
1|Hôpital|Pharmacie|santé,blouse,médicaments,croix|urgences,lit|ordonnance,vert
1|École|Prison|cour,murs,horaires,enfermé|tableau,cartable|barreaux,parloir
2|Église|Mosquée|prier,silence,religion,architecture|cloches,mariage|tapis,minaret
2|Château|Manoir|vieux,pierre,riche,fantôme|roi,donjon|majordome,Cluedo
3|Gare|Aéroport|départ,valise,horaires,attendre|quai,train|avion,douane
3|Métro|Tramway|ville,rails,ticket,station|souterrain,Paris|rue,électrique
2|Supermarché|Marché|courses,légumes,panier,acheter|caisse,caddie|place,producteur
3|Boulangerie|Pâtisserie|vitrine,odeur,farine,gourmand|baguette,matin|gâteau,éclair
2|Coiffeur|Institut de beauté|miroir,fauteuil,rendez-vous,soin|ciseaux,papoter|cire,masque
3|Zoo|Cirque|animaux,enfants,spectacle,billet|cage,girafe|clown,chapiteau
3|Parc d’attractions|Fête foraine|manège,file,crier,barbe à papa|mascotte,journée|village,autotamponneuses
2|Cimetière|Église abandonnée|silence,vieux,pierre,frisson|tombe,fleurs|vitraux,ruine
3|Grotte|Mine|sombre,sous terre,casque,lampe|chauve-souris,préhistoire|charbon,wagonnet
1|Phare|Tour de contrôle|hauteur,guider,surveiller,lumière|marin,Bretagne|avion,radar
2|Ferme|Écurie|foin,animaux,campagne,bottes|tracteur,poules|chevaux,box
1|Jardin|Forêt vierge|plantes,vert,insectes,nature|tondeuse,potager|Amazonie,sauvage
1|Grenier|Cave|poussière,maison,cartons,sombre|toit,malle|bouteilles,humide
1|Salle de bains|Cuisine|évier,carrelage,eau,maison|miroir,serviette|frigo,four
2|Ascenseur|Escalier|étage,monter,immeuble,voisin|bouton,coincé|marches,rampe
3|Tente|Caravane|vacances,camping,nature,dormir|sardine,toile|remorque,roues
1|Igloo|Cabane|abri,petit,construire,dormir|neige,Inuit|arbre,planches
2|Paris|Londres|capitale,métro,touristes,fleuve|Eiffel,Seine|bus rouge,Big Ben
2|New York|Las Vegas|Amérique,lumières,film,hôtel|taxi jaune,gratte-ciel|casino,désert
2|Venise|Amsterdam|canaux,ponts,bateau,week-end|gondole,masques|vélos,tulipes
2|Rome|Athènes|antique,ruines,soleil,colonnes|gladiateur,pizza|Acropole,olives
1|Égypte|Mexique|pyramides,chaud,voyage,soleil|pharaon,Nil|sombrero,tacos
1|Suisse|Belgique|chocolat,voisin,français,petit pays|montre,neutre|frites,bande dessinée
2|Japon|Chine|Asie,baguettes,thé,voyage|sushi,cerisiers|muraille,panda
1|Corse|Bretagne|mer,caractère,indépendant,randonnée|maquis,Napoléon|crêpe,pluie
1|Île déserte|Oasis|palmier,isolé,eau,survivre|naufrage,cocotier|dunes,chameau
1|Tribunal|Commissariat|loi,justice,avouer,uniforme|juge,robe|police,garde à vue
1|Banque|Casino|argent,coffre,jetons,cambriolage|carte,guichet|roulette,bluff
1|Stade|Salle de sport|sueur,effort,vestiaire,équipe|tribune,ola|haltères,abonnement
2|Tour Eiffel|Statue de la Liberté|monument,visiter,métal,symbole|Paris,ascenseur|flamme,couronne
1|Pont|Tunnel|traverser,route,ingénieur,relier|rivière,Avignon|sombre,Manche
2|Rond-point|Feu rouge|voiture,route,priorité,attendre|tourner,sculpture|s’arrêter,couleur
2|Station-service|Garage|voiture,essence,odeur,payer|autoroute,sandwich|mécanicien,vidange
1|Salle d’attente|File d’attente|patience,ennui,téléphone,inconnus|magazines,docteur|debout,doubler
2|Laverie|Pressing|linge,propre,machine,vêtement|tambour,pièces|costume,cintre
# Objets
2|Parapluie|Parasol|ouvrir,toile,vent,s’abriter|averse,oublier|plage,sieste
3|Stylo|Crayon|écrire,trousse,école,main|encre,mâchouiller|gomme,tailler
1|Livre|Magazine|lire,pages,papier,couverture|roman,chapitre|coiffeur,kiosque
2|Montre|Réveil|heure,aiguilles,temps,retard|poignet,bijou|matin,détester
1|Lunettes|Lentilles de contact|voir,flou,opticien,perdre|nez,branches|doigt,étui
1|Miroir|Fenêtre|verre,regarder,nettoyer,cadre|reflet,sept ans|vue,courant d’air
1|Bougie|Lampe de poche|lumière,panne,nuit,ambiance|cire,anniversaire|piles,camping
2|Briquet|Allumette|feu,poche,flamme,bougie|gaz,emprunter|boîte,gratter
2|Couteau|Ciseaux|couper,lame,tiroir,danger|viande,trancher|papier,pierre
2|Fourchette|Cuillère|couvert,manger,table,métal|piquer,dents|soupe,yaourt
3|Assiette|Bol|vaisselle,cuisine,casser,manger|plate,pile|céréales,creux
2|Casserole|Poêle|cuisine,manche,feu,cuire|eau,lait|crêpe,adhérer
2|Grille-pain|Micro-ondes|cuisine,chauffer,bouton,rapide|sauter,tranches|tourner,bip
2|Frigo|Congélateur|froid,cuisine,porte,ranger|magnets,lait|glaçons,surgelé
2|Aspirateur|Balai|poussière,ménage,sol,manche|bruit,sac|sorcière,pelle
2|Lave-vaisselle|Lave-linge|machine,eau,programme,propre|assiettes,pastille|chaussettes,essorage
3|Canapé|Lit|s’allonger,confort,coussin,maison|télé,salon|nuit,draps
1|Oreiller|Peluche|doux,lit,serrer,enfant|plumes,bataille|ours,doudou
3|Couette|Couverture|chaud,lit,hiver,s’enrouler|housse,plumes|canapé,plaid
3|Chaise|Tabouret|s’asseoir,pieds,cuisine,bois|dossier,table|bar,traire
2|Échelle|Escabeau|monter,hauteur,ampoule,tomber|barreaux,pompier|trois marches,placard
3|Marteau|Tournevis|outil,bricolage,caisse,manche|clou,pouce|vis,cruciforme
2|Perceuse|Tronçonneuse|bruit,outil,voisin,puissant|trou,cheville|bois,film d’horreur
3|Clou|Vis|mur,métal,bricolage,pointu|marteau,taper|tourner,serrer
2|Scotch|Colle|fixer,bricolage,réparer,doigts|rouleau,cadeau|tube,maternelle
1|Ficelle|Élastique|attacher,tiroir,nouer,fin|rôti,cerf-volant|étirer,claquer
3|Valise|Sac à dos|voyage,remplir,porter,affaires|roulettes,soute|randonnée,bretelles
2|Portefeuille|Porte-monnaie|argent,poche,perdre,sac|carte,cuir|pièces,cliquetis
1|Clé|Mot de passe|ouvrir,oublier,secret,protéger|serrure,trousseau|clavier,majuscule
2|Téléphone|Talkie-walkie|parler,distance,poche,batterie|appli,sonnerie|antenne,terminé
2|Télévision|Ordinateur|écran,allumer,regarder,prise|télécommande,canapé|clavier,souris
1|Télécommande|Manette|boutons,piles,main,canapé|zapper,perdre|vibrer,joueur
3|Casque audio|Écouteurs|musique,oreilles,s’isoler,transports|gros,studio|petits,emmêlés
2|Appareil photo|Jumelles|objectif,voyage,zoom,regarder|flash,souvenir|oiseaux,espionner
3|Vélo|Trottinette|roues,guidon,piste,équilibre|pédales,Tour|debout,électrique
3|Moto|Scooter|casque,deux roues,vite,klaxon|cuir,grosse|ado,pizza
2|Voiture|Camion|volant,route,moteur,permis|famille,coffre|remorque,routier
2|Avion|Hélicoptère|voler,pilote,bruit,décoller|ailes,hublot|pales,sauvetage
2|Bateau|Sous-marin|mer,capitaine,naviguer,équipage|voile,port|périscope,profond
1|Fusée|Satellite|espace,ciel,technologie,lancer|décollage,compte à rebours|orbite,GPS
1|Robot|Drone|machine,télécommander,futur,batterie|métal,humanoïde|voler,caméra
1|Brosse à dents|Peigne|salle de bains,matin,main,poils|menthe,deux minutes|cheveux,démêler
1|Savon|Shampoing|douche,mousse,propre,odeur|mains,glisser|cheveux,yeux
2|Parfum|Déodorant|sentir,flacon,corps,vaporiser|cadeau,séduire|aisselles,sport
1|Papier toilette|Mouchoir|blanc,jetable,doux,s’essuyer|rouleau,pénurie|nez,rhume
3|Bague|Bracelet|bijou,offrir,métal,porter|doigt,fiançailles|poignet,amitié
3|Cravate|Nœud papillon|chic,cou,costume,mariage|bureau,longue|serveur,James Bond
3|Chapeau|Casquette|tête,soleil,porter,enlever|magicien,élégant|visière,à l’envers
3|Écharpe|Gants|hiver,laine,froid,tricoter|cou,enrouler|doigts,ski
2|Chaussettes|Collants|pieds,enfiler,tiroir,trou|orteils,dépareillées|filer,jambes
3|Baskets|Talons|chaussures,marcher,pointure,style|courir,lacets|soirée,mal aux pieds
2|Tongs|Pantoufles|pieds,confort,marcher,traîner|plage,claquer|maison,papi
2|Jean|Jogging|pantalon,porter,confort,lessive|bleu,poches|mou,canapé
3|Pyjama|Peignoir|maison,confort,matin,doux|dormir,rayures|douche,ceinture
1|Bouée|Gilet de sauvetage|flotter,eau,sécurité,gonfler|canard,ronde|orange,bateau
2|Cadenas|Coffre-fort|fermer,code,protéger,métal|vélo,pont|banque,lingots
2|Boussole|GPS|direction,se perdre,chemin,randonnée|nord,aiguille|satellite,demi-tour
2|Enveloppe|Colis|poste,envoyer,adresse,ouvrir|timbre,lettre|carton,livreur
2|Poubelle|Compost|déchets,jeter,odeur,cuisine|sac,camion|vers,épluchures
1|Puzzle|Lego|pièces,patience,enfant,assembler|image,bord|briques,pied nu
1|Trampoline|Balançoire|jardin,enfant,s’amuser,haut|sauter,ressorts|corde,pousser
1|Cerf-volant|Parachute|toile,vent,ciel,ficelles|plage,enfant|sauter,avion
2|Couronne|Diadème|tête,royal,briller,princesse|roi,galette|mariée,fin
2|Épée|Sabre|lame,combat,duel,métal|chevalier,rocher|pirate,courbe
3|Arc|Arbalète|flèche,viser,tirer,corde|Robin,elfe|Guillaume Tell,gâchette
# Métiers et personnages
2|Pompier|Policier|uniforme,sirène,urgence,secourir|échelle,feu|menottes,amende
3|Médecin|Infirmier|blouse,santé,hôpital,soigner|ordonnance,diagnostic|piqûre,pansement
3|Dentiste|Orthodontiste|bouche,fauteuil,peur,sourire|carie,roulette|bagues,ado
2|Professeur|Animateur de colonie|enfants,groupe,voix,vacances|tableau,notes|chansons,veillée
2|Orateur|Politicien|parler,convaincre,costume,mentir|micro,éloquence|élection,promesse
1|Boucher|Chirurgien|couper,précis,sang,couteau|viande,tablier|opération,masque
3|Boulanger|Pâtissier|farine,four,tôt,pétrir|pain,nuit|gâteau,concours
1|Cuisinier|Chimiste|mélanger,dosage,recette,blouse|toque,sauce|éprouvette,explosion
3|Serveur|Hôtesse de l’air|plateau,sourire,uniforme,debout|pourboire,commande|avion,gilet
2|Facteur|Livreur|tournée,colis,sonnette,adresse|vélo,chien|pizza,camionnette
3|Plombier|Électricien|dépannage,maison,facture,outils|fuite,Mario|courant,disjoncteur
2|Maçon|Architecte|maison,construire,chantier,casque|ciment,truelle|plan,crayon
1|Jardinier|Agriculteur|terre,plantes,dehors,saison|rosiers,taille|tracteur,récolte
1|Pêcheur|Chasseur|patience,nature,proie,tôt|canne,barque|fusil,chien
2|Berger|Cow-boy|troupeau,chapeau,solitude,prairie|moutons,bâton|lasso,saloon
3|Marin|Pirate|bateau,mer,tatouage,rhum|rayures,port|trésor,jambe de bois
1|Pilote|Astronaute|cockpit,combinaison,voler,entraînement|avion,annonce|fusée,apesanteur
1|Mannequin|Danseuse|corps,silhouette,podium,régime|défilé,mode|ballet,chausson
1|Acteur|Menteur|jouer,convaincre,rôle,émotion|film,Oscar|nez,trahir
1|Chanteur|Humoriste|scène,micro,public,tournée|tube,voix|blague,rire
2|Clown|Mime|maquillage,cirque,public,geste|nez rouge,peur|muet,mur invisible
3|Magicien|Hypnotiseur|spectacle,mystère,volontaire,truc|lapin,cartes|pendule,dormir
2|Sorcière|Fée|magie,baguette,conte,voler|balai,verrue|ailes,Clochette
2|Vampire|Zombie|mort-vivant,mordre,nuit,Halloween|sang,ail|cerveau,lent
1|Fantôme|Extraterrestre|apparition,peur,y croire,mystère|drap,manoir|soucoupe,vert
1|Sirène|Poséidon|mer,légende,nager,vagues|queue,chant|trident,colère
2|Ogre|Géant|conte,grand,enfants,effrayant|manger,Shrek|haricot,pas lourds
3|Prince|Chevalier|conte,monture,château,noble|crapaud,charmant|armure,tournoi
3|Roi|Président|pouvoir,palais,chef,discours|couronne,trône|élection,Élysée
2|Espion|Détective|secret,enquête,imperméable,suivre|gadget,double jeu|loupe,indice
3|Voleur|Cambrioleur|prendre,police,discret,fuir|poche,pickpocket|maison,pied-de-biche
1|Juge|Arbitre|décider,règles,sanction,neutre|marteau,tribunal|sifflet,carton
1|Psychologue|Voyante|écouter,conseils,rendez-vous,avenir|divan,enfance|boule de cristal,cartes
3|Coiffeuse|Esthéticienne|beauté,papoter,cliente,soin|brushing,couleur|ongles,épilation
3|Bibliothécaire|Libraire|livres,conseil,étagères,calme|emprunter,chut|vendre,vitrine
1|Influenceur|Vendeur|convaincre,produit,sourire,promo|abonnés,selfie|magasin,badge
1|Père Noël|Petite souris|cadeau,nuit,enfant,y croire|traîneau,barbe|dent,oreiller
3|Grand-père|Grand-mère|famille,rides,souvenirs,dimanche|sieste,bricoler|confiture,tricot
1|Belle-mère|Patron|respect,éviter,critiquer,poli|dimanche,gendre|bureau,augmentation
1|Voisin|Colocataire|bruit,partager,supporter,porte|palier,perceuse|loyer,vaisselle
3|Jumeau|Sosie|ressembler,confondre,identique,visage|naissance,frère|célébrité,imiter
1|Bébé|Chiot|mignon,pleurer,dormir,adopter|couche,biberon|laisse,mordiller
1|Touriste|Explorateur|voyage,découvrir,carte,sac|selfie,claquettes|jungle,expédition
2|Samouraï|Ninja|Japon,combat,sabre,honneur|armure,seigneur|discret,étoile
1|Gladiateur|Boxeur|combat,public,muscles,victoire|arène,Rome|gants,ring
1|Cléopâtre|Marie-Antoinette|reine,histoire,destin tragique,luxe|Égypte,nez|brioche,guillotine
2|Napoléon|Jules César|empereur,conquête,histoire,armée|bicorne,Corse|toge,Brutus
3|Robin des Bois|Zorro|justicier,héros,pauvres,agile|arc,Sherwood|masque,Z
3|Batman|Spider-Man|masque,super-héros,ville,costume|chauve-souris,riche|toile,ado
3|Superman|Hulk|force,comics,transformation,muscles|cape,Krypton|vert,colère
2|Astérix|Tintin|bande dessinée,petit,aventure,ami|potion,Gaulois|Milou,houppette
1|Dark Vador|Voldemort|méchant,peur,noir,puissance|casque,souffle|sans nez,baguette
3|Sherlock Holmes|Hercule Poirot|enquête,roman,déduire,détective|pipe,Londres|moustache,belge
2|James Bond|Indiana Jones|aventure,film,héros,séducteur|smoking,007|fouet,chapeau
3|Cendrillon|Blanche-Neige|princesse,conte,marâtre,prince|pantoufle,minuit|pomme,nains
2|Harry Potter|Gandalf|magie,saga,sorts,héros|lunettes,cicatrice|barbe,anneau
2|Mario|Sonic|jeu vidéo,sauter,courir,années 90|moustache,champignon|bleu,anneaux
# Sport et jeux
3|Football|Rugby|ballon,équipe,stade,crampons|but,hors-jeu|mêlée,ovale
3|Tennis|Badminton|raquette,filet,service,court|balle jaune,Roland-Garros|volant,léger
3|Ping-pong|Squash|raquette,balle,rebond,rapide|table,sous-sol|mur,salle fermée
2|Basket|Handball|ballon,équipe,mains,gymnase|panier,grand|but,gardien
3|Volley|Water-polo|ballon,équipe,filet,mains|sable,smash|bonnet,piscine
2|Natation|Plongée|eau,respirer,maillot,lunettes|longueurs,papillon|bouteille,corail
3|Ski|Snowboard|neige,station,descente,glisser|bâtons,chasse-neige|ado,une planche
2|Surf|Skateboard|planche,équilibre,cool,tomber|vague,combinaison|roulettes,rampe
3|Patinage|Roller|glisser,équilibre,lacets,chute|glace,lame|roues,trottoir
3|Judo|Karaté|kimono,ceinture,combat,Japon|tapis,prise|cri,briques
2|Boxe|Catch|ring,combat,coups,corde|gants,K.-O.|spectacle,masque
1|Escrime|Tir à l’arc|précision,viser,noble,concentration|masque,touche|cible,flèche
3|Yoga|Pilates|tapis,souplesse,respirer,posture|zen,chien tête en bas|abdos,gainage
1|Marathon|Sprint|courir,ligne d’arrivée,dossard,souffle|42 kilomètres,endurance|court,explosif
3|Randonnée|Pèlerinage|marcher,chemin,sac,ampoules|montagne,gourde|Compostelle,foi
3|Escalade|Accrobranche|baudrier,hauteur,corde,vertige|mur,magnésie|arbre,tyrolienne
2|Golf|Mini-golf|club,trou,balle,vert|riche,voiturette|vacances,moulin
3|Pétanque|Bowling|boules,viser,adresse,lancer|cochonnet,Sud|quilles,chaussures
2|Billard|Baby-foot|bar,table,pièce de monnaie,partenaire|queue,craie|joueurs en bois,gamelle
3|Échecs|Dames|plateau,noir et blanc,stratégie,pions|roi,mat|sauter,rond
2|Poker|Belote|cartes,as,table,tricher|bluff,jetons|atout,papi
2|Monopoly|La Bonne Paye|argent,plateau,famille,dispute|hôtel,prison|salaire,factures
2|Scrabble|Mots croisés|lettres,vocabulaire,grand-mère,cases|compte triple,chevalet|journal,définition
2|Uno|Jeu de l’oie|famille,enfants,couleurs,tricher|carte,+4|dés,puits
2|Cache-cache|Chat perché|courir,cour de récré,compter,enfant|placard,silence|toucher,hauteur
1|Loup-garou|Cluedo|mentir,accuser,jeu,meurtre|village,nuit|chandelier,colonel
2|Tarot|Horoscope|avenir,signes,croire,mystère|cartes,arcanes|journal,bélier
2|Loto|Tiercé|gagner,ticket,chance,rêver|boules,numéros|chevaux,ordre
1|Machine à sous|Flipper|pièces,lumières,bar,bruit|casino,cerises|tilt,ressort
1|Tetris|Pac-Man|jeu vidéo,ancien,score,simple|briques,ligne|fantômes,labyrinthe
1|Pokémon|Tamagotchi|Japon,années 90,créature,élever|Pikachu,attraper|œuf,porte-clés
1|Toboggan|Montagnes russes|descendre,crier,file,sensations|piscine,enfant|looping,estomac
1|Corde à sauter|Hula hoop|tourner,cour,rythme,cardio|pieds,boxeur|hanches,cerceau
2|Tour de France|Formule 1|course,virage,équipe,podium|maillot jaune,juillet|stand,pneus
2|Coupe du monde|Jeux olympiques|sport,drapeau,quatre ans,hymne|ballon,1998|flamme,médailles
2|Médaille|Trophée|gagner,briller,podium,fier|cou,bronze|vitrine,soulever
1|Entraîneur|Supporter|équipe,crier,match,stade|tactique,banc|écharpe,chants
# Nature et saisons
3|Soleil|Lune|ciel,rond,briller,astre|chaud,bronzer|nuit,marée
1|Étoile|Planète|ciel,espace,télescope,loin|filante,vœu|Mars,orbite
3|Pluie|Neige|tomber,ciel,froid,météo|imperméable,flaque|bonhomme,blanc
1|Orage|Tornade|ciel,peur,violent,abri|éclair,tonnerre|spirale,Kansas
2|Vent|Tempête|souffler,arbres,mer,bruit|cheveux,éolienne|vagues,dégâts
3|Brouillard|Fumée|gris,masquer,flou,épais|matin,phares|feu,cheminée
2|Arc-en-ciel|Aurore boréale|lever les yeux,couleurs,rare,magnifique|pluie,trésor|Nord,nuit
2|Été|Printemps|saison,soleil,dehors,léger|canicule,août|fleurs,allergies
2|Automne|Hiver|saison,froid,manteau,nuit tôt|feuilles,champignons|neige,cheminée
3|Mer|Océan|vagues,sel,horizon,bleu|vacances,Méditerranée|immense,Atlantique
3|Vague|Tsunami|mer,eau,puissance,hauteur|surf,écume|séisme,catastrophe
1|Cascade|Geyser|eau,jaillir,nature,spectaculaire|chute,rocher|chaud,Islande
1|Séisme|Avalanche|catastrophe,trembler,secours,soudain|échelle,Japon|neige,ski
3|Rose|Tulipe|fleur,bouquet,pétales,offrir|épines,amour|Pays-Bas,bulbe
2|Marguerite|Tournesol|fleur,pétales,été,champ|un peu beaucoup,blanche|huile,Van Gogh
1|Cactus|Palmier|chaud,plante,désert,exotique|piquer,arroser peu|noix de coco,plage
2|Sapin|Chêne|arbre,forêt,bois,haut|Noël,aiguilles|gland,centenaire
2|Champignon|Truffe|forêt,terre,cueillir,automne|vénéneux,pied|cochon,cher
2|Herbe|Foin|vache,pré,couper,odeur|pelouse,rosée|aiguille,grange
1|Sable|Terre|grains,sol,creuser,mains|château,plage|planter,boue
2|Diamant|Rubis|bijou,précieux,briller,cher|éternel,dur|rouge,sang
3|Or|Argent|métal,médaille,précieux,bijou|lingot,premier|deuxième,couverts
2|Charbon|Bois de chauffage|brûler,chaleur,cave,stock|mine,barbecue|bûche,hache
3|Feu de camp|Barbecue|flammes,été,griller,amis|guitare,chamallow|merguez,pinces
3|Lever de soleil|Coucher de soleil|horizon,orange,photo,romantique|tôt,rosée|plage,soir
2|Éclipse|Pleine lune|ciel,rare,astre,croyances|cacher,protéger ses yeux|loup-garou,insomnie
2|Canicule|Sécheresse|chaud,été,eau,alerte|ventilateur,ville|champ,fissures
3|Colline|Dune|monter,sommet,paysage,rouler|vert,mouton|sable,Pilat
2|Falaise|Gouffre|vide,vertige,rocher,danger|mer,craie|profond,spéléologue
# Culture et écrans
2|Titanic|Avatar|film,James Cameron,grand succès,amour|iceberg,Jack|bleu,planète
3|Star Wars|Star Trek|espace,saga,vaisseau,fans|sabre laser,Force|Spock,téléportation
2|Le Seigneur des anneaux|Game of Thrones|médiéval,épée,dragon,pouvoir|hobbit,précieux|hiver,mariage rouge
3|Koh-Lanta|Pékin Express|émission,aventure,épreuves,faim|totem,riz|autostop,sac
3|Top Chef|Le Meilleur Pâtissier|émission,cuisine,jury,chronomètre|brigade,assiette|gâteau,tente
3|The Voice|Danse avec les stars|émission,jury,samedi,direct|fauteuil,chant|paillettes,célébrités
2|Friends|How I Met Your Mother|série,New York,amis,canapé|café,Central Perk|parapluie jaune,bar
2|Les Simpson|South Park|dessin animé,Amérique,satire,famille|jaune,donut|bonnets,Kenny
2|Shrek|Moi, moche et méchant|animation,grognon,comédie,gentil au fond|âne,marais|Minions,lune
2|Le Roi lion|Bambi|Disney,animaux,pleurer,parent|savane,Simba|faon,forêt
2|La Joconde|La Nuit étoilée|tableau,célèbre,musée,peinture|sourire,Louvre|Van Gogh,tourbillons
3|Piano|Orgue|clavier,touches,musique,concert|noir et blanc,queue|église,tuyaux
3|Guitare|Violon|cordes,musique,bois,instrument|feu de camp,rock|archet,orchestre
3|Batterie|Tambour|taper,rythme,baguettes,bruit|cymbales,garage|armée,fanfare
2|Flûte|Harmonica|souffler,instrument,petit,musique|collège,bec|blues,poche
1|Accordéon|Cornemuse|soufflet,folklore,fête,instrument|bal musette,bretelles|Écosse,kilt
3|Rap|Slam|paroles,rime,micro,rythme|casquette,battle|poésie,lent
3|Rock|Métal|guitare,concert,cheveux longs,fort|Elvis,cuir|crier,noir
3|Opéra|Comédie musicale|chant,scène,costumes,orchestre|diva,aigu|Broadway,danser
1|Poème|Chanson|vers,rimes,émotion,refrain possible|école,Baudelaire|radio,mélodie
3|Roman|Biographie|livre,lire,chapitres,auteur|inventé,personnages|vraie vie,célèbre
2|Bande dessinée|Dessin animé|crayon,enfants,héros,couleurs|bulles,Belgique|télé,mercredi
2|Film d’horreur|Thriller|peur,suspense,crier,coussin|sang,tronçonneuse|enquête,rebondissement
2|Documentaire|Journal télévisé|vrai,écran,apprendre,voix|animaux,Arte|20 heures,présentateur
2|Podcast|Radio|écouter,voix,voiture,émission|épisode,télécharger|fréquence,matinale
1|Wikipédia|Dictionnaire|chercher,savoir,définition,article|internet,modifier|Larousse,alphabet
3|TikTok|Instagram|réseau,téléphone,défiler,abonnés|vidéos,danse|photos,filtre
3|Mail|SMS|écrire,envoyer,message,recevoir|pièce jointe,bureau|court,téléphone
2|Facebook|LinkedIn|réseau,profil,relations,bleu|anniversaires,parents|travail,CV
2|Wi-Fi|Bluetooth|sans fil,connecter,téléphone,ondes|box,mot de passe|enceinte,jumeler
3|Louis XIV|Louis XVI|roi,Versailles,perruque,histoire|soleil,longtemps|guillotine,serrures
1|Préhistoire|Moyen Âge|époque,ancien,sombre,école|mammouth,grotte|château,peste
1|Révolution française|Mai 68|histoire,rue,colère,peuple|Bastille,guillotine|pavés,étudiants
1|Noël|Halloween|fête,enfants,décorations,bonbons|sapin,cadeaux|citrouille,déguisement
2|Pâques|Mardi gras|fête,calendrier,enfants,gourmand|œufs,cloches|crêpes,masques
2|Saint-Valentin|Fête des mères|cadeau,fleurs,restaurant,aimer|février,cœur|poème,mai
# Quotidien et idées
1|Lundi|Dimanche|semaine,réveil,humeur,calendrier|travail,courage|grasse matinée,rôti
1|Noces|Enterrement|cérémonie,famille,costume,larmes|robe,alliances|noir,tombe
2|Anniversaire|Nouvel appartement|fête,cadeau,amis,changement|bougies,âge|clés,cartons
2|Déménagement|Voyage|bagages,partir,route,préparer|canapé,amis costauds|passeport,vacances
2|Vacances|Retraite|repos,temps libre,attendre,projets|plage,été|âge,jardiner
1|Grève|Embouteillage|retard,bloqué,patience,ville|syndicat,banderole|klaxon,pare-chocs
1|Impôts|Loyer|payer,argent,régulier,râler|déclaration,État|propriétaire,appartement
3|Salaire|Pourboire|argent,travail,recevoir,mérité|mois,virement|serveur,pièces
1|Entretien d’embauche|Premier rendez-vous|stress,impression,chemise,questions|CV,poste|restaurant,séduire
1|Réunion|Cours|assis,écouter,s’ennuyer,tableau|collègues,ordre du jour|élèves,sonnerie
1|Examen|Permis de conduire|stress,réussir,réviser,papier|stylo,note|créneau,vingt heures
3|Baccalauréat|Brevet|école,juin,mention,épreuve|philo,lycée|collège,troisième
1|Devoirs|Ménage|corvée,repousser,maison,finir|cahier,école|éponge,dimanche
1|Sieste|Hibernation|dormir,repos,couverture,ronfler|hamac,vingt minutes|ours,hiver
3|Rêve|Cauchemar|nuit,sommeil,oublier,étrange|voler,joli|sueur,monstre
2|Insomnie|Somnambulisme|nuit,sommeil,lit,fatigue|moutons,plafond|marcher,couloir
3|Rhume|Allergie|éternuer,nez,mouchoirs,yeux rouges|hiver,virus|pollen,chat
1|Fièvre|Coup de soleil|chaud,rouge,peau,repos|thermomètre,front|crème,plage
2|Régime|Jeûne|manger moins,volonté,faim,santé|balance,salade|eau,religion
3|Tatouage|Piercing|peau,aiguille,douleur,parents|encre,dessin|trou,nombril
3|Moustache|Barbe|poils,visage,homme,tailler|mousquetaire,novembre|hipster,menton
2|Perruque|Chignon|cheveux,tête,coiffure,élégant|fausse,juge|danseuse,épingles
2|Ongle|Cheveu|pousser,couper,corps,petit|vernis,ronger|soupe,blond
2|Coude|Genou|articulation,plier,bosse,se cogner|table,bras|jambe,demande
3|Main|Pied|cinq doigts,membre,ongles,par paire|serrer,écrire|chaussure,orteils
2|Rire|Sourire|joie,bouche,contagieux,dents|blague,bruit|photo,discret
1|Larme|Sueur|goutte,salé,visage,couler|triste,mouchoir|sport,chaleur
1|Hoquet|Bâillement|bouche,incontrôlable,bruit,corps|surprise,verre d’eau|ennui,contagieux
1|Ronflement|Alarme|bruit,nuit,réveiller,énervant|nez,couple|sirène,code
1|Secret|Surprise|cacher,chut,révéler,ami|confier,trahir|anniversaire,paquet
3|Mensonge|Blague|inventer,croire,sérieux,raconter|Pinocchio,trahir|avril,chute
3|Jalousie|Envie|émotion,comparer,autre,défaut|couple,fouiller|désir,voisin
3|Peur|Trac|ventre,cœur,trembler,respirer|araignée,noir|scène,public
3|Colère|Tristesse|émotion,visage,pleurer,passer|rouge,crier|mouchoir,pluie
1|Courage|Folie|oser,danger,limite,héros|peur,lion|asile,raison
3|Chance|Destin|hasard,vie,croire,étoile|trèfle,loto|écrit,inévitable
1|Superstition|Religion|croire,rituel,tradition,peur|chat noir,échelle|prière,livre
2|Paradis|Enfer|après la mort,religion,éternité,anges|nuages,auréole|flammes,diable
2|Ange|Diable|tentation,épaule,religion,conseil|auréole,blanc|fourche,rouge
3|Amitié|Amour|sentiment,confiance,cœur,partager|bracelet,bande|couple,papillons
1|Guerre|Dispute|conflit,ennemis,perdre,paix|soldat,front|couple,porte qui claque
1|Internat|Service militaire|discipline,dortoir,règlement,copains|lycée,dimanche soir|treillis,garde-à-vous
1|Héritage|Jackpot|argent,d’un coup,riche,surprise|notaire,meubles|numéros,yacht
1|Horloge|Calendrier|temps,mur,avancer,chiffres|tic-tac,aiguilles|mois,dates
2|Passé|Futur|temps,imaginer,ailleurs,différent|nostalgie,souvenir|robots,voyante
3|Enfance|Adolescence|grandir,souvenirs,parents,école|jouets,innocence|boutons,crise
3|Autostop|Covoiturage|route,partager,inconnu,trajet|pouce,panneau|appli,essence
2|Tour du monde|Croisière|voyage,valises,longtemps,escales|80 jours,sac à dos|buffet,cabine
3|Lettre|Carte postale|écrire,timbre,poste,recevoir|enveloppe,longue|vacances,image
# Amour et séduction
3b|Bisou|Câlin|tendre,proche,doux,couple|bouche,joue|bras,serrer
3b|Coup de foudre|Crush|amour,cœur,regard,soudain|éclair,premier regard|secret,ado
3b|Fiançailles|Pacs|couple,engagement,officiel,fêter|bague,genou|mairie,impôts
3b|Divorce|Rupture|fin,couple,larmes,séparation|avocat,garde|message,glace au pot
1b|Ex|Meilleur ami|souvenirs,confident,connaître par cœur,message|éviter,nostalgie|toujours là,secrets
3b|Tinder|Speed dating|rencontre,célibataire,choisir,vite|glisser,photo|table,cloche
3b|Drague|Flirt|séduire,regard,jeu,compliment|lourd,bar|léger,innocent
1b|Râteau|Porte fermée|refus,face,gêne,tentative|jardin,courage|clé,poignée
3b|Lune de miel|Week-end en amoureux|couple,voyage,hôtel,romantique|mariage,Maldives|deux jours,spa
3b|Demoiselle d’honneur|Témoin de mariage|cérémonie,discours,photo,tenue|bouquet,robe|alliances,meilleur ami
1b|Dîner aux chandelles|Panne de courant|bougies,ambiance,soir,obscurité|romantique,restaurant|disjoncteur,voisins
1b|Lettre d’amour|Journal intime|écrire,sentiments,secret,cacher|parfum,Roméo|cadenas,ado
1b|Bouquet|Boîte de chocolats|offrir,Saint-Valentin,s’excuser,invité|vase,fleuriste|gourmand,assortiment
1b|Surnom|Prénom|appeler,identité,choisir,court|mignon,chouchou|naissance,état civil
1b|Baiser volé|Main baladeuse|audace,surprise,limite,gêne|Truffaut,lèvres|claque,métro
1b|Coup d’un soir|Amour de vacances|bref,souvenir,rencontre,adieu|bar,matin gênant|plage,août
1b|Friendzone|Célibat|solitude,espérer,ami,séries|juste copain,sens unique|liberté,applis
3b|Infidélité|Trahison|secret,mentir,blesser,découvrir|couple,amant|Judas,dos
2b|Massage|Bain moussant|détente,corps,parfumé,spa|dos,mains|baignoire,bulles
3b|Jacuzzi|Sauna|chaud,détente,peu habillé,serviette|bulles,chalet|Finlande,transpirer
3b|Maillot de bain|Paréo|plage,tissu,été,vacances|piscine,deux pièces|nouer,tropical
2b|Rouge à lèvres|Vernis|maquillage,couleur,femme fatale,appliquer|bouche,trace|ongles,sécher
1b|Suçon|Bleu|marque,peau,cacher,quelques jours|cou,foulard|choc,genou
1b|Strip-poker|Action ou vérité|jeu,soirée,oser,gage|cartes,chaussette|question,bouteille
1b|Bouteille qui tourne|Roue de la fortune|suspense,hasard,s’arrêter,jeu|embrasser,cercle|lettres,télé
# Très corsé
3c|Lingerie|Nuisette|dentelle,chambre,séduire,léger|soutien-gorge,ensemble|soie,nuit
3c|String|Culotte|sous-vêtement,tiroir,fesses,élastique|ficelle,plage|coton,grand-mère
2c|Porte-jarretelles|Corset|séduction,attaches,ancien,burlesque|bas,cuisse|taille,respirer
3c|Menottes|Bandeau|jeu de couple,attendre,confiance,accessoire|police,clé|yeux,noir
3c|Fouet|Cravache|cuir,claquer,domination,main|Indiana Jones,pâtisserie|cheval,cavalière
3c|Strip-tease|Lap dance|danse,vêtement,musique,club|enlever,barre|genoux,interdit de toucher
2c|Préservatif|Pilule|contraception,pharmacie,précaution,protéger|latex,poche|chaque jour,plaquette
1c|Kamasutra|Manuel de yoga|positions,souplesse,Inde,images|couple,imagination|zen,respiration
1c|Orgasme|Éternuement|soudain,soulagement,bruit,incontrôlable|simuler,plaisir|nez,à tes souhaits
1c|Préliminaires|Apéritif|avant,prendre son temps,ouvrir l’appétit,à deux|caresse,chambre|olives,verre
2c|Libertin|Naturiste|sans tabou,adultes,club,nu|échange,soirée|plage,volley
3c|Plan à trois|Ménage à trois|partager,organisation,chambre,imagination|un soir,proposition|loyer,film français
3c|Sexto|Nude|téléphone,envoyer,risqué,intime|mots,chaud|photo,miroir
3c|Film érotique|Film X|adultes,volets fermés,scène,tard|suggéré,Emmanuelle|internet,plombier
1c|Quickie|Pause déjeuner|rapide,bureau,horaire,reprendre|ascenseur,passion|sandwich,ticket
2c|Bain de minuit|Plage naturiste|nu,mer,oser,vêtements|nuit,froid|soleil,bronzage intégral
1c|Fessée|Massage suédois|main,peau,allongé,rougir|punition,claquer|huile,table
1c|Fantasme|Souhait|imaginer,secret,réaliser,désir|chambre,uniforme|génie,bougies
1c|Tabou|Gros mot|interdit,oser,parents,choquer|sujet,silence|juron,savon
1c|Sex-shop|Magasin de déguisements|costume,accessoires,rire,vitrine|rideau,adultes|carnaval,perruque
1c|Lit à eau|Matelas gonflable|dormir,instable,crever,deux places|années 70,vagues|camping,pompe
2c|Speed-dating coquin|Soirée masquée|inconnus,mystère,séduire,adultes|chrono,table|loup,Venise
1c|Walk of shame|Lendemain de réveillon|matin,vêtements froissés,cernes,rentrer|talons à la main,chez un inconnu|janvier,restes
1c|Amant secret|Agent secret|discret,double vie,se cacher,rendez-vous|mari,placard|gadget,mission
1c|Vibromasseur|Brosse à dents électrique|vibrer,recharger,piles,personnel|plaisir,tiroir|deux minutes,caries
2c|Huile de massage|Lubrifiant|glisser,flacon,peau,mains|dos,parfum|pharmacie,intime
2c|Jeu de rôle coquin|Bal costumé|déguisement,personnage,s’amuser,uniforme|infirmière,chambre|valse,invitation
3c|Love hotel|Motel|chambre,discret,néons,clé|Japon,à l’heure|Amérique,parking
1c|Aphrodisiaque|Café serré|réveiller,énergie,effet,cœur|huître,gingembre|expresso,matin
`;

// Lit le texte une fois au démarrage. Chaque paire garde son thème, son écart, son ton et ses indices.
const TONS = { '': 0, b: 1, c: 2 };
export const THEMES = [];
export const PAIRES = [];
for (const l of TEXTE.trim().split('\n')) {
  if (l.startsWith('# ')) { THEMES.push(l.slice(2)); continue; }
  const [tete, a, b, deux, ia, ib] = l.split('|');
  PAIRES.push({ theme: THEMES[THEMES.length - 1], ecart: +tete[0], niveau: TONS[tete.slice(1)], a, b, deux: deux.split(','), ia: ia.split(','), ib: ib.split(',') });
}
