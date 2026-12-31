// Les caprices de la Bête dans Undercover : à partir du deuxième tour, une façon imposée de donner son indice.
// Écrits, ils sont tous vérifiables : le PC refuse l'indice qui ne respecte pas la consigne (lib/francais.js). À voix haute, c'est la table qui surveille.
import { decouper, est, lectures } from './francais.js';
import { lisser } from './undercover-regles.js';

const liste = (t) => new Set(t.split(',').map((x) => lisser(x)));
const EMOTIONS = liste('joie,peur,colère,tristesse,dégoût,surprise,amour,haine,honte,jalousie,envie,fierté,nostalgie,ennui,angoisse,anxiété,stress,panique,terreur,effroi,rage,fureur,bonheur,plaisir,désir,excitation,enthousiasme,euphorie,extase,sérénité,calme,apaisement,soulagement,espoir,désespoir,déception,frustration,regret,remords,culpabilité,embarras,gêne,timidité,mélancolie,chagrin,solitude,tendresse,affection,passion,admiration,gratitude,compassion,pitié,empathie,mépris,rancune,agacement,irritation,énervement,impatience,curiosité,étonnement,émerveillement,confusion,doute,méfiance,confiance,inquiétude,crainte,appréhension,trac,horreur,répulsion,amusement,satisfaction,gaieté,allégresse,béatitude,indifférence,lassitude,abattement,détresse,souffrance,douleur,humiliation,orgueil,vexation,indignation,stupeur,stupéfaction,trouble,émotion,bien-être,malaise,manque,spleen,cafard,hystérie,folie,ivresse,exaltation,ravissement,convoitise,gourmandise,frisson,frayeur,trouille,hâte,amertume,paix');
const MOMENTS = liste('matin,matinée,midi,après-midi,aprem,soir,soirée,nuit,minuit,aube,aurore,crépuscule,réveil,coucher,lever,petit-déjeuner,déjeuner,goûter,apéro,dîner,souper,pause,sieste,brunch,printemps,été,automne,hiver,week-end,lundi,mardi,mercredi,jeudi,vendredi,samedi,dimanche,janvier,février,mars,avril,mai,juin,juillet,août,septembre,octobre,novembre,décembre,noël,vacances,anniversaire,réveillon,pâques,halloween,rentrée,saint-valentin,nouvel an,veille,lendemain,récréation,récré');
const COULEURS = liste('rouge,bleu,vert,jaune,orange,violet,rose,noir,blanc,gris,marron,brun,beige,turquoise,mauve,bordeaux,doré,or,argent,argenté,cyan,magenta,indigo,lilas,kaki,crème,ivoire,saumon,corail,fuchsia,pourpre,écarlate,vermillon,carmin,ocre,châtain,blond,roux,bronze,cuivre,émeraude,olive,moutarde,caramel,chocolat,lavande,prune,aubergine,framboise,abricot,pêche,sable,taupe,anthracite,azur,marine,ciel,rubis,transparent,multicolore,arc-en-ciel,fluo,pastel,menthe,cerise,citron,rouille,acajou,safran,sépia,ébène,nacre');
const CORPS = liste('tête,cheveu,front,œil,yeux,sourcil,cil,nez,oreille,bouche,lèvre,langue,dent,joue,menton,barbe,moustache,cou,gorge,nuque,épaule,bras,coude,avant-bras,poignet,main,doigt,pouce,index,ongle,paume,poing,torse,poitrine,sein,téton,ventre,nombril,dos,colonne,hanche,taille,fesse,cul,cuisse,jambe,genou,mollet,cheville,pied,orteil,talon,peau,poil,cœur,cerveau,poumon,foie,rein,estomac,intestin,sang,os,muscle,veine,crâne,visage,mâchoire,gencive,palais,côte,aisselle,sexe,bassin,vessie,gosier,narine,paupière,tempe,ride');
const NOMBRES = liste('zéro,un,une,deux,trois,quatre,cinq,six,sept,huit,neuf,dix,onze,douze,treize,quatorze,quinze,seize,vingt,trente,quarante,cinquante,soixante,cent,mille,million,milliard,douzaine,dizaine,vingtaine,trentaine,centaine,millier,moitié,demi,tiers,quart,double,triple,infini');

const ANIMAUX = liste('chien,chat,cheval,vache,cochon,mouton,chèvre,âne,poule,coq,canard,oie,dinde,lapin,souris,rat,hamster,lion,tigre,panthère,léopard,guépard,ours,loup,renard,cerf,biche,sanglier,éléphant,girafe,zèbre,hippopotame,rhinocéros,singe,gorille,chimpanzé,kangourou,koala,panda,paresseux,serpent,vipère,cobra,lézard,caméléon,crocodile,alligator,tortue,grenouille,crapaud,escargot,limace,ver,fourmi,abeille,guêpe,mouche,moustique,araignée,papillon,coccinelle,sauterelle,cafard,scorpion,poisson,requin,baleine,dauphin,phoque,otarie,pieuvre,poulpe,calamar,méduse,crabe,homard,crevette,huître,moule,saumon,thon,sardine,truite,pingouin,manchot,aigle,faucon,vautour,hibou,chouette,corbeau,pie,pigeon,moineau,mouette,cygne,paon,perroquet,flamant,autruche,hérisson,écureuil,taupe,castor,loutre,marmotte,blaireau,putois,chameau,dromadaire,lama,buffle,bison,taureau,bœuf,veau,agneau,poney,mulet,hyène,puma,lynx,jaguar,oiseau,insecte,reptile,poussin,chaton,chiot,colombe,cigale,mammouth,dinosaure,licorne,dragon,puce,pou,tique,anguille,hippocampe,morse,renne,belette,furet,suricate,lémurien');
const HABITS = liste('pantalon,jean,short,jupe,robe,chemise,chemisier,tee-shirt,t-shirt,pull,gilet,veste,manteau,blouson,imperméable,cape,costume,smoking,cravate,nœud papillon,ceinture,bretelle,chaussette,collant,bas,slip,culotte,caleçon,boxer,string,soutien-gorge,maillot,bikini,pyjama,peignoir,chaussure,basket,botte,sandale,tong,talon,escarpin,mocassin,pantoufle,chausson,chapeau,casquette,bonnet,béret,cagoule,casque,écharpe,foulard,châle,gant,moufle,lunettes,montre,bracelet,collier,bague,boucle,sac,parapluie,masque,tablier,uniforme,débardeur,polo,sweat,jogging,legging,combinaison,salopette,kimono,toge,poncho,doudoune,parka,trench,corset,jarretelle,perruque,couronne,diadème,voile,bandana,mitaine,blouse,cardigan,tunique,porte-jarretelles,salopette,sabot,espadrille,mouchoir');
const PETITS = new Set(['le', 'la', 'les', 'l', 'un', 'une', 'des', 'du', 'de', 'd', 'en', 'au', 'aux', 'a', 'ce', 'cette', 'ces', 'mon', 'ma', 'mes', 'ton', 'ta', 'tes', 'son', 'sa', 'ses']);
const compter = (t) => t.trim().split(/\s+/).filter((m) => /[\p{L}\p{N}]/u.test(m)).length;
const seul = (t) => (compter(t) === 1 ? t.trim().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '') : null);
const lettres = (t) => lisser(t).replace(/[^a-z]/g, '');
// Un mot d'une liste fermée, avec ou sans article, au pluriel ou non : « les cheveux » compte comme « cheveu ».
const parmi = (l) => (t) => { const m = lisser(t).split(' ').filter((x) => !PETITS.has(x) || l.has(x)); if (!m.length) return false; const tout = m.join(' '); return l.has(tout) || m.every((y) => l.has(y) || lectures(y).some((x) => l.has(lisser(x.lemme)))); };
const nature = (n) => (t) => { const m = seul(t); return !!m && est(m, n); };

// Un seul vrai mot, dont les lettres (sans accents) passent l'épreuve ; et le refus qui va avec.
const vrai = (t, f) => { const m = seul(t); return !!m && f(lettres(m)) && lectures(m).length > 0; };
const refus = (quoi) => (t) => (seul(t) && !lectures(seul(t)).length ? `« ${t} » n’est pas dans le dictionnaire.` : `« ${t} » ne va pas. Il faut un seul mot, ${quoi}.`);

// t : la consigne. ok(texte) : respectée ? non : ce qu'on répond sinon.
export const ECRITS = [
  { id: 'verbe', t: 'Un seul verbe, à l’infinitif', ok: (t) => { const m = seul(t.replace(/^\s*(se\s+|s['’]\s*)/i, '')); return !!m && est(m, 'i'); }, non: (t) => `« ${t} » n’est pas un verbe à l’infinitif. Il faut un seul mot, comme « courir ».` },
  { id: 'adjectif', t: 'Un seul mot : un adjectif', ok: nature('a'), non: (t) => `« ${t} » n’est pas un adjectif. Il faut un seul mot, comme « joyeux ».` },
  { id: 'nom', t: 'Un seul nom, sans article', ok: nature('n'), non: (t) => `« ${t} » n’est pas un nom seul. Il faut un seul mot, comme « voyage ».` },
  { id: 'adverbe', t: 'Un seul mot qui finit par « ment »', ok: (t) => { const m = seul(t); return !!m && /ment$/.test(lisser(m)) && est(m, 'dna'); }, non: (t) => `« ${t} » ne va pas. Il faut un vrai mot français en « ment », comme « doucement ».` },
  { id: 'un', t: 'Un seul mot, pas un de plus', ok: (t) => !!seul(t), non: () => 'Un seul mot, pas un de plus.' },
  { id: 'trois', t: 'Exactement trois mots', ok: (t) => compter(t) === 3, non: (t) => `Il faut trois mots, et tu en as mis ${compter(t)}.` },
  { id: 'cinq', t: 'Un seul mot de cinq lettres', ok: (t) => { const m = seul(t); return !!m && lettres(m).length === 5 && lectures(m).length > 0; }, non: (t) => (seul(t) ? lettres(t).length === 5 ? `« ${t} » n’est pas dans le dictionnaire.` : `« ${t} » a ${lettres(t).length} lettres, il en faut cinq.` : 'Il faut un seul mot, de cinq lettres.') },
  { id: 'long', t: 'Un seul mot d’au moins neuf lettres', ok: (t) => { const m = seul(t); return !!m && lettres(m).length >= 9 && lectures(m).length > 0; }, non: (t) => (seul(t) ? lettres(t).length >= 9 ? `« ${t} » n’est pas dans le dictionnaire.` : `« ${t} » a ${lettres(t).length} lettres, il en faut au moins neuf.` : 'Il faut un seul mot, d’au moins neuf lettres.') },
  { id: 'sansE', t: 'Un indice sans aucune lettre E', ok: (t) => lettres(t).length > 1 && !lettres(t).includes('e'), non: () => 'Il y a un E dans ton indice, avec ou sans accent.' },
  { id: 'question', t: 'Un indice en forme de question', ok: (t) => compter(t) >= 2 && /\?\s*$/.test(t), non: () => 'Il faut une question de deux mots au moins, avec « ? » à la fin.' },
  { id: 'emotion', t: 'Une émotion', ok: parmi(EMOTIONS), non: (t) => `Je ne connais pas l’émotion « ${t} ». Essaie avec un seul nom, comme « joie » ou « peur ».` },
  { id: 'moment', t: 'Un moment de la journée ou de l’année', ok: parmi(MOMENTS), non: (t) => `« ${t} » n’est pas un moment que je connais. Essaie « midi », « été » ou « lundi ».` },
  { id: 'couleur', t: 'Une couleur', ok: parmi(COULEURS), non: (t) => `Je ne connais pas la couleur « ${t} ».` },
  { id: 'corps', t: 'Une partie du corps', ok: parmi(CORPS), non: (t) => `« ${t} » n’est pas une partie du corps que je connais.` },
  { id: 'nombre', t: 'Un nombre', ok: (t) => /^\d{1,9}([.,]\d+)?\s*%?$/.test(t.trim()) || parmi(NOMBRES)(t), non: () => 'Il faut un nombre, en chiffres ou en lettres.' },
  { id: 'deux', t: 'Exactement deux mots', ok: (t) => compter(t) === 2, non: (t) => `Il faut deux mots, et tu en as mis ${compter(t)}.` },
  { id: 'quatre', t: 'Un seul mot de quatre lettres', ok: (t) => vrai(t, (m) => m.length === 4), non: refus('de quatre lettres') },
  { id: 'court', t: 'Un seul mot, cinq lettres au plus', ok: (t) => vrai(t, (m) => m.length <= 5), non: refus('de cinq lettres au plus') },
  { id: 'sansA', t: 'Un indice sans aucune lettre A', ok: (t) => lettres(t).length > 1 && !lettres(t).includes('a'), non: () => 'Il y a un A dans ton indice, avec ou sans accent.' },
  { id: 'accent', t: 'Un seul mot avec un accent', ok: (t) => { const m = seul(t); return !!m && /[àâéèêëîïôùûü]/i.test(m.normalize('NFC')) && lectures(m).length > 0; }, non: refus('avec un accent bien écrit, comme « fête »') },
  { id: 'voyelle', t: 'Un seul mot qui commence par une voyelle', ok: (t) => vrai(t, (m) => /^[aeiouy]/.test(m)), non: refus('qui commence par une voyelle') },
  { id: 'double', t: 'Un seul mot avec une lettre doublée', ok: (t) => vrai(t, (m) => /(.)\1/.test(m)), non: refus('avec deux fois la même lettre à la suite, comme « pomme »') },
  { id: 'finit', t: 'Un seul mot qui ne finit pas par E', ok: (t) => vrai(t, (m) => !/e$/.test(m)), non: refus('qui ne finit pas par E, avec ou sans accent') },
  { id: 'animal', t: 'Un animal qui t’y fait penser', ok: parmi(ANIMAUX), non: (t) => `Je ne connais pas l’animal « ${t} ». Essaie avec un animal plus courant.` },
  { id: 'habit', t: 'Un vêtement ou un accessoire', ok: parmi(HABITS), non: (t) => `Je ne connais pas le vêtement « ${t} ». Essaie avec un plus courant.` },
  // Les lettres sont tirées sans regarder les mots secrets : la consigne n'apprend rien à personne, et tout le monde a la même.
  ...'abcdefglmprstv'.split('').map((l) => ({ id: 'commence' + l, lettre: true, t: `Un seul mot qui commence par ${l.toUpperCase()}`, ok: (t) => vrai(t, (m) => m[0] === l), non: refus(`qui commence par ${l.toUpperCase()}`) })),
  ...'bcdfghlmpv'.split('').map((l) => ({ id: 'contient' + l, lettre: true, t: `Un seul mot avec un ${l.toUpperCase()} dedans`, ok: (t) => vrai(t, (m) => m.includes(l)), non: refus(`avec un ${l.toUpperCase()} dedans`) })),
];
// n : le ton de la soirée qu'il faut au moins (1 soirée, 2 plus de 18 ans).
// En dessin. Le téléphone impose la contrainte, et le PC la vérifie : traits (au plus), encre (0 à 4), secondes, aveugle (on ne voit son dessin qu'à la fin), miroir (chaque trait est recopié de l'autre côté).
// Ce que coupe le réglage « sans les lettres » : toute consigne qui porte sur l'orthographe du mot.
export const surLesLettres = (c) => !!c.lettre || /\blettres?\b|\bcommence|\bfinit\b|mot avec un/i.test(c.t);
export const DESSINES = [
  { id: 'untrait', t: 'Un seul trait continu', traits: 1 },
  { id: 'troistraits', t: 'Trois traits, pas un de plus', traits: 3 },
  { id: 'sixtraits', t: 'Six traits, pas un de plus', traits: 6 },
  { id: 'rouge', t: 'Tout en rouge', encre: 1 },
  { id: 'bleu', t: 'Tout en bleu', encre: 2 },
  { id: 'vert', t: 'Tout en vert', encre: 3 },
  { id: 'aveugle', t: 'Un dessin à l’aveugle', aveugle: true },
  { id: 'miroir', t: 'Un dessin en miroir', miroir: true },
  { id: 'eclair', t: 'Vingt secondes, pas plus', secondes: 20 },
];

export const ORAUX = [
  ...ECRITS.filter((c) => c.lettre || ['trois', 'deux', 'animal'].includes(c.id)),
  { t: 'Un seul mot, pas un de plus' }, { t: 'Seulement un verbe' }, { t: 'Seulement un adjectif' }, { t: 'Une émotion' }, { t: 'Un lieu où on le trouve' }, { t: 'Un moment de la journée' },
  { t: 'Une célébrité que ça t’évoque' }, { t: 'Le titre d’un film qui pourrait en parler' }, { t: 'Ce que ta grand-mère en dirait' }, { t: 'Un indice qui commence par la première lettre de ton prénom' },
  { t: 'Une odeur ou une texture' }, { t: 'Ce qu’on ne fait jamais avec' }, { t: 'Un reproche qu’on pourrait lui faire' },
  { t: 'Un bruit, sans un seul mot' }, { t: 'Un geste, sans un seul mot' }, { t: 'En chuchotant' }, { t: 'En chantant' }, { t: 'Avec l’accent de ton choix' }, { t: 'Comme une déclaration d’amour', n: 1 },
  { t: 'Comme un présentateur du journal' }, { t: 'En fixant ton voisin de gauche' }, { t: 'Comme une excuse pour rentrer tard', n: 1 }, { t: 'Comme une réplique de drague', n: 1 }, { t: 'Comme un message envoyé à ton ex', n: 2 }, { t: 'Avec un sous-entendu', n: 2 },
];
// Ce qu'un joueur IA peut dire quand il n'a plus d'indice à lui : assez vague pour coller à presque tout.
export const VAGUES = 23; // les premiers vont avec tout, même sans caprice
export const PASSE_PARTOUT = ('souvenir,classique,habitude,famille,simple,populaire,quotidien,plaisir,mystère,aimer,partager,oublier,chercher,garder,montrer,essayer,choisir,utiliser,retrouver,attendre,profiter,préférer,apprécier,'
  + 'agréable,pratique,moderne,ancien,étrange,commun,important,intéressant,différent,original,typique,personnel,banal,utile,souvent,rarement,parfois,sûrement,facilement,simplement,tranquillement,rapidement,généralement,habituellement,discrètement,probablement,seulement,vraiment,totalement,'
  + 'bien trop souvent,pas toujours simple,chacun son goût,une bonne idée,un peu partout,jamais sans raison,on en veut,ça dépend,surtout pour toi,comme chez soi,tout un art,encore un classique,'
  + 'monde,temps,chose,image,sujet,envie,style,genre,usage,choix,moyen,partie,bout,truc,machin,bazar,besoin,bonus,base,budget,balade,bricole,style,surprise,sortie,sensation,situation,service,secret,tradition,tendance,trésor,tranquille,total,type,passion,projet,pause,pratique,présence,petit,paix,cadeau,curiosité,confort,culture,caractère,classe,moment,mode,manière,matière,magie,mélange,'
  + 'expérience,impression,découverte,imagination,atmosphère,occasion,collection,convivial,indispensable,traditionnel,'
  + 'tu connais ?,c’est à toi ?,qui n’en veut pas ?,on en parle ?,ça te dit ?,pourquoi pas ?,tu en as ?,déjà vu ça ?,on partage ?,c’est cher ?,ça se prête ?,'
  + 'joie,calme,nostalgie,amusement,tendresse,impatience,stress,bonheur,fierté,ennui,satisfaction,gourmandise,midi,soir,matin,été,hiver,samedi,dimanche,vacances,week-end,automne,printemps,vendredi,noël,'
  + 'rouge,noir,blanc,bleu,vert,gris,jaune,marron,beige,rose,orange,doré,main,œil,bouche,tête,doigt,pied,ventre,dos,oreille,bras,peau,cœur,un,deux,trois,quatre,dix,cent,mille,7,12,20,50,100,'
  + 'chien,chat,cheval,ours,lion,oiseau,poisson,lapin,singe,renard,papillon,tortue,chapeau,robe,montre,chemise,gants,manteau,sac,lunettes,bonnet,ceinture,écharpe,veste,'
  + 'forme,facile,fréquent,fragile,fidèle,force,façon,futur,goût,grand,gentil,général,groupe,garantie,global,liberté,luxe,logique,loisir,léger,large,limite,réel,rapide,rare,réussite,repos,rêve,routine,résultat,débat,détail,durée,défi,douceur,délicat,dehors,différence,valeur,vie,vrai,vivant,varié,version,vieux,volonté,vitesse,visible,avis,ambiance,accès,avantage,ami,activité,ailleurs,aventure,effet,énergie,espace,effort,élégant,équilibre,ensemble,histoire,humain,honnête,heureux,horaire,bruit,belle affaire,grand classique,petit plaisir,bon souvenir,vraie passion,sans fin,mauvaise idée,toujours pareil,comme avant,bien connu,idée,note,rang,effectif,homme,parmi').split(',').filter((x, i, l) => l.indexOf(x) === i);
