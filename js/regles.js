// Les règles : quels mots, sur une étiquette, viennent d'un animal (ou peut-être).
// Tous les motifs s'appliquent à un texte normalisé : minuscules, sans accents, tirets remplacés par des espaces.

export const CATEGORIES = [
  { id: 'viande', nom: 'Viande', detail: 'Bœuf, porc, volaille, graisses animales', animal: true },
  { id: 'poisson', nom: 'Poisson', detail: 'Thon, saumon, anchois, sauce de poisson', animal: true },
  { id: 'mer', nom: 'Fruits de mer', detail: 'Crevettes, crabe, moules, calamar', animal: true },
  { id: 'lait', nom: 'Lait', detail: 'Beurre, crème, fromage, lactosérum', animal: true },
  { id: 'oeufs', nom: 'Œufs', detail: 'Blanc, jaune, lysozyme (E1105)', animal: true },
  { id: 'miel', nom: 'Miel, cire et lanoline', detail: 'Cire d’abeille (E901), vitamine D3, laine', animal: true },
  { id: 'gelatine', nom: 'Gélatine', detail: 'Peau et os de porc, de bœuf ou de poisson', animal: true },
  { id: 'presure', nom: 'Présure', detail: 'Enzyme d’estomac de veau, dans des fromages', animal: true },
  { id: 'insectes', nom: 'Colorants et additifs d’insectes', detail: 'Carmin (E120), gomme-laque (E904), soie', animal: true },
  { id: 'palme', nom: 'Huile de palme', detail: 'Végétale, à éviter si tu le souhaites', animal: false },
  { id: 'alcool', nom: 'Alcool', detail: 'Vin, rhum, liqueur dans la recette', animal: false },
];

const VEGETARIEN = ['viande', 'poisson', 'mer', 'gelatine', 'presure', 'insectes'];
const VEGAN = CATEGORIES.filter((c) => c.animal).map((c) => c.id);

export const PROFILS = {
  vegan: { nom: 'Vegan', detail: 'Rien qui vienne d’un animal', evite: VEGAN },
  vegetarien: { nom: 'Végétarien', detail: 'Ni viande ni poisson', evite: VEGETARIEN },
  pescetarien: { nom: 'Pescétarien', detail: 'Pas de viande, mais du poisson', evite: ['viande', 'gelatine', 'presure', 'insectes'] },
  perso: { nom: 'Personnalisé', detail: 'Tu choisis chaque case', evite: [] },
};

const mots = (liste) => new RegExp(`\\b(${liste.join('|')})\\b`);

// Expressions végétales qui contiennent un mot « animal » : on les retire avant de chercher.
const PLANTES = '(coco|soja|soya|amandes?|avoine|riz|noisettes?|noix|cajou|cacao|cacahuetes?|arachides?|karite|marrons?|chataignes?|sesame|tartre|epeautre|chanvre|pois|pistaches?|sarrasin|tournesol|cassis|balsamique)';
export const VEGETAUX_TROMPEURS = [
  new RegExp(`\\b(laits?|boissons?|cremes?|beurres?|yaourts?|fromages?|tonyu) (de |d')(noix de )?${PLANTES}\\b`, 'g'),
  /\b(yaourts?|cremes?|laits?|fromages?) au (soja|soya)\b/g,
  /\b(coconut|soy|soya|almond|oat|rice|cashew|hazelnut) (milk|cream|butter|yogh?urt)\b/g,
  /\b(cocoa|peanut|shea|almond|cashew) butters?\b/g,
  /\bcream of tartar\b/g,
  /\b[a-z']+ (vegetale?s?|vegetaux|vegane?s?)\b/g,
  /\bharicots? beurre\b/g,
  /\bcoeurs? de boeuf\b/g,
  /\bpieds? de mouton\b/g,
  /\blangues? de chat\b/g,
  /\bvinaigres? (de |d')?(vin|alcool|cidre|xeres|biere)( (blanc|rouge))?\b/g,
  /\b(wine|spirit|cider|alcohol) vinegar\b/g,
  /\bsans (sucres? |matieres? |produits? )?(ajoutes? )?(lait|lactose|laitiers?|oeufs?|gelatine|alcool|viande|poisson|miel|huile de palme|palme|porc)( (ni|et|ou) [a-z]+)?\b/g,
];

const VIANDES = ['viandes?', 'boeuf', 'bovine?s?', 'porc', 'porcs', 'porcine?s?', 'veau', 'agneau', 'mouton', 'poulet', 'poulets', 'poule', 'dinde', 'dindes', 'dindonneau', 'volailles?', 'canard', 'canards', 'oie', 'lapin', 'cheval', 'sanglier', 'chevreuil', 'cerf', 'jambons?', 'lard', 'lardons?', 'bacon', 'saucisses?', 'saucissons?', 'chorizo', 'merguez', 'pancetta', 'prosciutto', 'coppa', 'salami', 'mortadelle', 'boudin', 'rillettes', 'andouille', 'andouillette', 'foies?', 'gesiers?', 'couennes?', 'sang', 'plasma', 'saindoux', 'suif', 'graisses? animales?', 'collagene', 'pepsine', 'e542', 'meat', 'beef', 'pork', 'chicken', 'turkey', 'ham', 'lamb', 'duck', 'lard', 'tallow'];
const POISSONS = ['poissons?', 'thons?', 'saumons?', 'cabillaud', 'morue', 'colin', 'merlu', 'merlan', 'lieu (noir|jaune|d\'alaska)', 'anchois', 'sardines?', 'maquereaux?', 'harengs?', 'truites?', 'eglefin', 'fletan', 'dorade', 'daurade', 'espadon', 'hoki', 'pangasius', 'surimi', 'nuoc mam', 'garum', 'caviar', 'tarama', 'ichtyocolle', 'bonite', 'dashi', 'fish', 'tuna', 'salmon', 'anchov(y|ies)', 'cod', 'herring', 'mackerel'];
const MER = ['crustaces?', 'crevettes?', 'crabes?', 'homard', 'langoustes?', 'langoustines?', 'ecrevisses?', 'moules', 'huitres?', 'saint jacques', 'petoncles?', 'calamars?', 'calmars?', 'encornets?', 'poulpes?', 'seiches?', 'palourdes?', 'bulots?', 'coques de mer', 'mollusques?', 'escargots?', 'krill', 'chitosane?', 'fruits de mer', 'shrimps?', 'prawns?', 'crab', 'lobster', 'mussels?', 'oysters?', 'squid', 'crustaceans?', 'molluscs?'];
const FROMAGES = ['fromages?', 'mozzarella', 'emmental', 'cheddar', 'parmesan', 'parmigiano', 'grana padano', 'pecorino', 'feta', 'ricotta', 'mascarpone', 'gouda', 'chevre', 'roquefort', 'camembert', 'brie', 'gorgonzola', 'comte', 'raclette', 'reblochon', 'edam', 'gruyere', 'cantal', 'provolone', 'cheeses?'];
const LAITS = ['laits?', 'laitiere?s?', 'lactose', 'lactoserum', 'whey', 'caseines?', 'caseinates?', 'lactalbumine', 'lactoglobuline', 'cremes?', 'beurres?', 'babeurre', 'yaourts?', 'yogh?ourts?', 'kefir', 'ghee', 'e966', 'lactitol', 'milk', 'butter', 'cream', 'casein', 'yogh?urts?', 'buttermilk', 'dairy', ...FROMAGES];
const ALCOOLS = ['alcools?', 'vins?', 'bieres?', 'rhums?', 'cognac', 'armagnac', 'calvados', 'kirsch', 'vodka', 'whisky', 'whiskey', 'marsala', 'madere', 'porto', 'liqueurs?', 'brandy', 'gin', 'amaretto', 'champagne', 'eau de vie', 'ethanol', 'alcohol', 'wine', 'beer', 'rum', 'e1510'];

const VEGETALE = /veget|vegan|soja|soya|tournesol|colza|palme|coco|mais|lin\b|algue|microb|synth/;
const HUILE_NOMMEE = /tournesol|colza|olive|soja|mais|coco|karite|arachide|pepins|carthame|palme|palmiste|sesame|lin\b|illipe|sal\b|mangue|coton/;

// sur : 'oui' = d'origine animale ; 'doute' = selon la fabrication.
// leve : si ce motif est dans l'ingrédient, ou dans la parenthèse qui suit, il n'y a plus de doute.
// brut : chercher dans le texte avant le retrait des expressions végétales.
export const REGLES = [
  { cat: 'viande', sur: 'oui', motif: mots(VIANDES), raison: 'Vient d’un animal.' },
  { cat: 'poisson', sur: 'oui', motif: mots(POISSONS), raison: 'Vient du poisson.' },
  { cat: 'mer', sur: 'oui', motif: mots(MER), raison: 'Vient de fruits de mer.' },
  { cat: 'lait', sur: 'oui', motif: mots(LAITS), raison: 'Vient du lait.' },
  { cat: 'oeufs', sur: 'oui', motif: mots(['oeufs?', 'ovoproduits?', 'ovalbumine', 'albumen', 'mayonnaise', 'lysozyme', 'e1105', 'eggs?']), sauf: /oeufs? de (saumon|lump|truite|cabillaud|poisson|caille de mer)/, raison: 'Vient de l’œuf.' },
  { cat: 'miel', sur: 'oui', motif: mots(['miels?', 'propolis', 'gelee royale', 'hydromel', 'cire d\'abeilles?', 'e901', 'lanoline', 'e913', 'honey', 'beeswax']), raison: 'Vient des abeilles ou de la laine de mouton.' },
  { cat: 'gelatine', sur: 'oui', motif: mots(['gelatines?', 'e441', 'gelatin']), raison: 'Fabriquée avec de la peau et des os d’animaux.' },
  { cat: 'presure', sur: 'oui', motif: mots(['presure', 'rennet']), leve: /veget|microb|vegan/, raison: 'Enzyme tirée de l’estomac de jeunes ruminants.' },
  { cat: 'presure', sur: 'oui', motif: mots(['parmesan', 'parmigiano', 'grana padano', 'comte', 'roquefort']), raison: 'Ce fromage est fait avec de la présure animale.' },
  { cat: 'insectes', sur: 'oui', motif: mots(['carmins?', 'cochenille', 'acide carminique', 'e120', 'gomme laque', 'shellac', 'e904', 'carmine', 'cochineal']), raison: 'Tiré d’insectes.' },
  { cat: 'palme', sur: 'oui', motif: mots(['palme', 'palmiste', 'palm']), brut: true, raison: 'Contient de l’huile de palme.' },
  { cat: 'alcool', sur: 'oui', motif: mots(ALCOOLS), raison: 'Contient de l’alcool.' },

  { cat: 'presure', sur: 'doute', motif: mots([...FROMAGES, 'coagulants?', 'enzymes? coagulantes?']), leve: /veget|microb|vegan/, raison: 'La présure du fromage peut être animale ou microbienne.' },
  { cat: 'viande', sur: 'doute', motif: mots(['e47[0-7][a-f]?', '(mono|di)glycerides?', 'e43[0-6]', 'polysorbates?', 'e48[1-3]', 'stearoyl[ a-z0-9]*', 'e49[1-5]', 'e570', 'e572', 'stearates?( de magnesium)?', 'acides? steariques?', 'acides? gras', 'e304', 'e422', 'glycerol', 'glycerine']), leve: VEGETALE, vers: 'vegetal', raison: 'Fait avec des graisses animales ou végétales : l’étiquette ne le dit pas.' },
  { cat: 'viande', sur: 'doute', motif: mots(['e63[0-5]', 'e62[6-9]', 'inosinates?[ a-z]*', 'guanylates?[ a-z]*', 'ribonucleotides?[ a-z]*']), leve: VEGETALE, raison: 'Exhausteur de goût tiré de viande, de poisson ou de levure.' },
  { cat: 'viande', sur: 'doute', motif: mots(['e920', 'e921', 'e910', 'l? ?cysteine', 'e640', 'glycine']), leve: VEGETALE, raison: 'Peut venir de plumes, d’os, ou être de synthèse.' },
  { cat: 'viande', sur: 'doute', motif: /\b(aromes?|flavou?rings?|flavou?rs?|saveur)\b/, leve: /(aromes?|saveur)( naturels?)?( de| d'| a la| au)? ?(vanille|citron|orange|fraise|framboise|menthe|agrumes?|fruits?|pomme|peche|cerise|amande|noisette|coco|cafe|cacao|bergamote|banane|mangue|cannelle|caramel|ail|oignon|truffe|the)\b|vegetal/, raison: 'La composition des arômes n’est pas écrite : elle peut être animale.' },
  { cat: 'viande', sur: 'doute', motif: mots(['bouillons?', 'boyaux?']), leve: /legumes?|veget|cellulose/, vers: 'animal', raison: 'Peut être fait avec de la viande.' },
  { cat: 'oeufs', sur: 'doute', motif: mots(['lecithines?', 'lecithins?', 'e322', 'albumine']), leve: VEGETALE, vers: 'vegetal', raison: 'Vient souvent du soja, mais parfois de l’œuf.' },
  { cat: 'lait', sur: 'doute', motif: mots(['ferments?( lactiques?)?', 'pesto']), leve: VEGETALE, raison: 'Peut contenir du lait ou être cultivé dessus.' },
  { cat: 'miel', sur: 'doute', motif: /\bvitamines? d3?\b/, leve: /veget|lichen|vegan/, vers: 'animal', raison: 'La vitamine D3 vient souvent de la laine de mouton.' },
  { cat: 'poisson', sur: 'doute', motif: mots(['omega 3', 'dha', 'worcester(shire)?', 'kimchi']), leve: /lin\b|colza|algue|veget|vegan/, vers: 'animal', raison: 'Peut contenir du poisson.' },
  { cat: 'insectes', sur: 'doute', motif: mots(['e161g', 'canthaxanthine']), leve: VEGETALE, raison: 'Ce colorant peut être d’origine animale.' },
  { cat: 'palme', sur: 'doute', motif: /\b(huiles?|graisses?|matieres? grasses?) vegetales?\b/, leve: HUILE_NOMMEE, brut: true, raison: 'L’huile utilisée n’est pas précisée.' },
];

// Mots courants d'origine végétale ou minérale : l'ingrédient est reconnu et ne pose pas de question.
const MOTS_CONNUS = [
  'eaux?', 'water', 'sels?', 'salt', 'sucres?', 'sugar', 'cassonade', 'sirops?', 'syrup', 'glucose', 'fructose', 'dextrose', 'saccharose', 'maltodextrines?', 'maltose', 'malt', 'melasse', 'caramel', 'inuline', 'stevia', 'steviol', 'sucralose', 'aspartame', 'acesulfame', 'saccharine', 'erythritol', 'xylitol', 'maltitol', 'sorbitol', 'isomalt',
  'farines?', 'flour', 'bles?', 'wheat', 'froment', 'seigle', 'orge', 'avoine', 'oats?', 'epeautre', 'sarrasin', 'quinoa', 'boulgour', 'millet', 'mais', 'corn', 'riz', 'rice', 'semoules?', 'sons?', 'gluten', 'amidons?', 'starch', 'fecules?', 'tapioca', 'manioc', 'cereales?', 'levures?', 'yeast', 'levain', 'chapelure', 'fibres?', 'germes?', 'pates?', 'pain',
  'huiles?', 'oil', 'margarine', 'graisses? vegetales?', 'matieres? grasses? vegetales?', 'olives?', 'tournesol', 'sunflower', 'colza', 'rapeseed', 'soja', 'soya', 'soy', 'palme', 'palm', 'coco', 'coprah', 'karite', 'sesame', 'lin', 'chia', 'courges?', 'pavot', 'graines?', 'seeds?',
  'legumes?', 'tomates?', 'tomato(es)?', 'oignons?', 'onions?', 'echalotes?', 'ail', 'garlic', 'carottes?', 'carrots?', 'poireaux?', 'celeri', 'courgettes?', 'aubergines?', 'poivrons?', 'piments?', 'pommes?', 'terre', 'potato(es)?', 'patates?', 'betteraves?', 'epinards?', 'choux?', 'brocolis?', 'concombres?', 'cornichons?', 'capres?', 'salade', 'laitue', 'champignons?', 'asperges?', 'artichauts?', 'radis', 'navets?', 'panais', 'potirons?', 'potimarron', 'avocats?', 'algues?', 'nori', 'spiruline',
  'pois', 'peas?', 'pois chiches', 'lentilles?', 'haricots?', 'beans?', 'feves?', 'lupin', 'tofu', 'tempeh', 'seitan', 'edamame', 'falafels?', 'houmous',
  'fruits?', 'citrons?', 'lemon', 'oranges?', 'pamplemousse', 'fraises?', 'framboises?', 'myrtilles?', 'mures?', 'cassis', 'groseilles?', 'cerises?', 'abricots?', 'peches?', 'poires?', 'prunes?', 'pruneaux', 'raisins?', 'bananes?', 'mangues?', 'ananas', 'kiwis?', 'grenades?', 'dattes?', 'figues?', 'melons?', 'passion', 'litchis?', 'goyaves?', 'cranberr(y|ies)', 'agrumes?', 'zestes?', 'ecorces?', 'jus', 'purees?', 'concentres?', 'pulpe',
  'amandes?', 'almonds?', 'noisettes?', 'hazelnuts?', 'noix', 'cajou', 'pistaches?', 'pecan', 'macadamia', 'cacahuetes?', 'arachides?', 'peanuts?', 'chataignes?', 'marrons?', 'cacao', 'cocoa', 'chocolats?( noir)?', 'cafe', 'coffee', 'the', 'thes', 'chicoree', 'guarana', 'cola', 'vanille', 'vanilla', 'vanilline', 'vanillin',
  'epices?', 'spices?', 'poivres?', 'pepper', 'paprika', 'curry', 'curcuma', 'cumin', 'coriandre', 'gingembre', 'cannelle', 'muscade', 'girofle', 'cardamome', 'anis', 'fenouil', 'safran', 'moutarde', 'mustard', 'basilic', 'persil', 'thym', 'romarin', 'origan', 'laurier', 'menthe', 'aneth', 'ciboulette', 'estragon', 'sauge', 'herbes?', 'aromates?', 'plantes?', 'houblon', 'raifort', 'wasabi', 'vinaigres?', 'vinegar', 'aceto', 'balsamico',
  'acidifiants?', 'acides? (citrique|ascorbique|malique|lactique|tartrique|phosphorique|acetique|sorbique|folique|pantothenique)', 'citric acid', 'antioxydants?', 'conservateurs?', 'emulsifiants?', 'stabilisants?', 'epaississants?', 'gelifiants?', 'colorants?', 'edulcorants?', 'correcteurs?', 'agents?', 'poudres? a lever', 'poudre a lever', 'exhausteurs?', 'pectines?', 'agar', 'carraghenanes?', 'alginates?', 'xanthane', 'guar', 'caroube', 'gomme arabique', 'cellulose', 'methylcellulose', 'psyllium', 'konjac',
  'bicarbonates?', 'carbonates?', 'phosphates?', 'diphosphates?', 'polyphosphates?', 'citrates?', 'chlorures?', 'sulfates?', 'sulfites?', 'sorbates?', 'benzoates?', 'nitrites?', 'nitrates?', 'ascorbates?', 'lactates?', 'acetates?', 'gluconates?', 'glutamates?', 'dioxyde', 'anhydride', 'gaz', 'azote', 'silice', 'calcium', 'sodium', 'potassium', 'magnesium', 'fer', 'zinc', 'iode', 'selenium', 'minerals?', 'mineraux', 'vitamines?( [abcek][0-9]*)?', 'niacine', 'thiamine', 'riboflavine', 'biotine', 'taurine', 'cafeine', 'caffeine', 'carotenes?', 'carotenoides?', 'lycopene', 'anthocyanes?', 'chlorophylles?', 'rocou', 'lutein[e]?', 'charbon', 'proteines? (de |d\')?(pois|soja|ble|riz|feve|lupin|tournesol|chanvre|pomme|vegetales?)', 'extraits? (de |d\')?(malt|levure|plantes?|epices?|romarin)',
  'e1[0-7][0-9][a-f]?', 'e2[0-9]{2}', 'e30[0-3]', 'e30[5-9]', 'e3[1-9][0-9][a-c]?', 'e4[01][0-9][a]?', 'e42[015]', 'e44[0-6]', 'e450', 'e451', 'e452', 'e46[0-9]', 'e5[0-3][0-9]', 'e55[0-9]', 'e57[4-9]', 'e62[0-5]', 'e9[3-6][0-9][a-e]?', 'e14[0-9]{2}', 'e1200',
].join('|');
export const CONNUS = new RegExp(`\\b(${MOTS_CONNUS})\\b`);
export const MOT_CONNU = new RegExp(`^(${MOTS_CONNUS})$`);
