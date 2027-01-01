// Cosmétiques et produits ménagers : l'étiquette est en latin et en anglais (noms INCI), les règles de la cuisine ne marchent pas.
// Même format que js/regles.js. Tous les motifs s'appliquent à un texte normalisé.
const mots = (liste) => new RegExp(`\\b(${liste.join('|')})\\b`);
const VEGETALE = /veget|vegan|plant|soja|soya|soy\b|tournesol|helianthus|colza|coco|cocos|palm\b|palme|olive|olea\b|sugar|canne|synth/;
const LAIT_VEGETAL = /coco|cocos|avena|avoine|\boat\b|almond|amande|amygdal|soja|soya|\bsoy\b|oryza|\brice\b|\briz\b|veget/;

export const REGLES_COSMETIQUE = [
  { cat: 'viande', sur: 'oui', motif: /\b(tallow[a-z]*|suif|lard|saindoux|adeps( suillus| bovis)?|graisses? animales?|animal [a-z]+)\b/, sauf: /adeps lanae/, raison: 'Fait avec de la graisse animale.' },
  { cat: 'viande', sur: 'oui', motif: /\b(collagene?s?|procollagene?|atelocollagen|elastine?|keratine?s?|reticuline?|placentae?|placenta(l|ire)|glycosaminoglycans|spleen|thymus|bovine?|porcine?|bile|serum albumin)\b/, leve: /veget|vegan|plant\b|marin|fish|poisson/, raison: 'Vient de la peau, des os, des cornes ou des plumes d’animaux.' },
  { cat: 'viande', sur: 'oui', motif: /\b(mink|vison|emu|ostrich|autruche|tortue|turtle|equus|horse fat|graisse de cheval|castoreum|civet|civette|moschus|ambre gris|ambergris|snake|serpent|crocodile)\b/, raison: 'Vient d’un animal.' },
  { cat: 'poisson', sur: 'oui', motif: /\b(fish|piscum|poissons?|caviar|salmon|saumon|cod|shark|requin|marine collagen|collagene? marin|sodium dna)\b/, raison: 'Vient du poisson.' },
  { cat: 'mer', sur: 'oui', motif: /\b(chitosane?|chitine?|snail|escargots?|helix aspersa|hydrolyzed pearl|pearl (powder|extract)|nacre|mother of pearl|margarit[a-z]*|oyster|ostrea|huitres?|krill|coral powder|spongilla|haliotis|mussel)\b/, raison: 'Vient de fruits de mer, de coquillages ou d’escargots.' },
  { cat: 'lait', sur: 'oui', motif: /\b(milk|laits?|lac|lactis|whey|lactoserum|caseine?|caseinates?|colostrum|lactoferrine?|lactose|yogh?urt|yaourt|dairy)\b|^(butter|beurre|butyrum)$/, sauf: LAIT_VEGETAL, raison: 'Vient du lait.' },
  { cat: 'oeufs', sur: 'oui', motif: /\b(ovum|egg|eggs|oeufs?|albumen|vitellus|lysozyme|e1105)\b/, raison: 'Vient de l’œuf.' },
  { cat: 'miel', sur: 'oui', motif: /\b(mel|honey|miels?|cera (alba|flava)|bees ?wax|cire d'abeilles?|e901|propolis|royal jelly|gelee royale|bee (venom|pollen)|venin d'abeille|apis)\b/, sauf: /synth/, raison: 'Vient des abeilles.' },
  { cat: 'miel', sur: 'oui', motif: /\b(lanol[a-z]*|laneth|acetylated lanolin|wool|laine|adeps lanae|lanosterol|e913|cholecalciferol)\b/, leve: /lichen|vegan/, raison: 'Vient de la laine de mouton.' },
  { cat: 'gelatine', sur: 'oui', motif: mots(['gelatine?', 'e441']), leve: /veget|vegan/, raison: 'Fabriquée avec de la peau et des os d’animaux.' },
  { cat: 'insectes', sur: 'oui', motif: /\b(ci 75470|carmine?|carminic|acide carminique|cochineal|cochenille|e120|shellac|gomme laque|e904|silk|serica|sericine?|fibroine?|soie)\b/, sauf: /corn silk|silk tree|vegan silk/, raison: 'Vient d’insectes : cochenille, laque ou ver à soie.' },
  { cat: 'palme', sur: 'oui', motif: /\b(palm|palme|palmate|palmiste|elaeis)\b/, raison: 'Contient de l’huile de palme.' },
  { cat: 'alcool', sur: 'oui', motif: /^(sd )?(alcohol|alcool|ethanol)( denat| denature| [0-9a-z]{1,3})?$/, raison: 'Contient de l’alcool.' },

  { cat: 'viande', sur: 'doute', motif: /\b(agents? de surfaces?|tensioactifs?|surfactants?)\b/, leve: /vegan|(origine|base) vegetale/, raison: 'L’étiquette donne la famille du produit, pas son origine.' },
  { cat: 'viande', sur: 'doute', motif: /\b(savons?|soaps?)\b/, leve: VEGETALE, raison: 'Un savon se fait avec des huiles végétales ou de la graisse animale.' },
  { cat: 'viande', sur: 'doute', motif: /\b(glycerine?|glycerol|[a-z]*stear(?!eth)[a-z]*|steareth|[a-z]*palmit[a-z]*|[a-z]*myrist[a-z]*|oleic acid|[a-z]*oleate|(mono|di)?glycerides?|fatty acids?|acides? gras|polysorbate|e422|e47[0-7][a-f]?|e43[0-6]|e49[1-5]|e570|e572|e304)\b/, sauf: /palmitoyl|cocoglycerides|coco glycerides|caprylic|myristica/, leve: VEGETALE, vers: 'vegetal', raison: 'Souvent végétal, parfois fait avec de la graisse animale : l’étiquette ne le dit pas.' },
  { cat: 'viande', sur: 'doute', motif: /\b(l? ?cysteine|cystine|hydrolyzed proteins?|proteines? hydrolysees?)\b/, leve: VEGETALE, raison: 'Peut venir de plumes ou de poils.' },
  { cat: 'poisson', sur: 'doute', motif: /\b(squal[ae]ne|squalan|ci 75170|guanine)\b/, leve: VEGETALE, raison: 'Végétal ou tiré du poisson : l’étiquette ne le dit pas.' },
  { cat: 'miel', sur: 'doute', motif: /\bcholesterol\b/, leve: VEGETALE, vers: 'animal', raison: 'Vient souvent de la laine de mouton.' },
  { cat: 'oeufs', sur: 'doute', motif: /\b(lecithine?|phospholipids?|e322)\b/, leve: VEGETALE, vers: 'vegetal', raison: 'Vient souvent du soja, mais parfois de l’œuf.' },
];

const MARQUEURS = ['aqua', 'parfum', 'fragrance', 'glycerin', 'cetearyl', 'laureth', 'lauryl', 'phenoxyethanol', 'dimethicone', 'tocopheryl', 'limonene', 'linalool', 'cocamidopropyl', 'carbomer', 'disodium edta', 'tetrasodium edta', 'agents? de surface', 'tensioactifs?', 'sodium palmate', 'sodium tallowate', 'sodium cocoate', 'butyrospermum', 'paraffinum', 'petrolatum', 'glyceryl', 'citronellol', 'geraniol', 'phosphonates?', 'azurants', 'methylisothiazolinone', 'cera alba', 'ci 77891', 'helianthus annuus', 'cocos nucifera'].map((m) => new RegExp(`\\b${m}\\b`));

/** Vrai si la liste ressemble à une étiquette de cosmétique ou de produit ménager. La rubrique de la base se trompe parfois. */
export function listeCosmetique(norme, type) {
  const vus = MARQUEURS.filter((m) => m.test(norme)).length;
  return vus >= 2 || (vus === 1 && (type === 'beauty' || type === 'product'));
}

// Mots des ingrédients les plus courants d'Open Beauty Facts (licence ODbL), sans ceux d'origine animale.
const MOTS = new Set((
  'alcool cetylique cetearylique vaseline paraffine carbomere triglyceride caprylique caprique dipotassique tetrasodique disodique ethylhexylglycerine conservation anhydre aluminium chlorohydrate vitreoscilla ferment beheneth fructooligosaccharides dehydroxanthan cocamine beeswax collagen keratin elastin milk silk '
  + 'acacia acetate acetic acetique acetyl acetylated acetyloctahydronaphthalenes acid acide acides acids acrylamide acrylate acrylates acrylic '
  + 'acrylonitrile acryloyldimethyl acryloyldimethyltaurate adansonia added adenosine adipate adipic agar agent agents agriculture agua ainsi alanine alba '
  + 'album alcohol alcohols algae algin aliphatiques alkane alkanes alkyl allantoin allergenic almond aloe alpha alternifolia alum alumina aluminum amande '
  + 'american amidon amino aminomethyl aminophenol aminopropyl amla ammonia ammonium amodimethicone amp amphotere amphoteres amygdalus amyl amylase '
  + 'amylases ananas and anethole angustifolia anhydride anhydroxylitol anionique anioniques anionische anisate anise anisic annuus anthemis apple apricot '
  + 'aqua arachidic arachidyl arbutin are argan argania argile arginine armeniaca arnica aroma aromatiques arundinacea arvense arvensis ascorbate ascorbic '
  + 'ascorbyl asiatic asiatica asiaticoside aspartate aspartic astrocaryum atlantica aurantifolia aurantium autres aux avec avena avene avobenzone avocado '
  + 'avocat azadirachta azelaic azurant azurants bakuchiol bambusa barbadensis barium bark basil bean behenamidopropyl behenate behenic behentrimonium '
  + 'behenyl bentonite benzaldehyde benzalkonium benzisothiazolinone benzoate benzoic benzophenone benzotriazolyl benzyl bergamia bergamot berries beta '
  + 'betaine beurre bha bht bicarbonate biennis bifida biguanide biloba biologique biologiques biosaccharide biotin birrea bis bisabolol bismuth black '
  + 'blanche blanchiment blend blue blueberry bois boron borosilicate bran brassica bromelain bromide bromo butamido butane butanediol buteth butter '
  + 'butterate butyl butylated butylcarbamate butylene butyloctanol butyloctyl butylparaben butylphenyl butyral butyrospermum cablin cacao caffeine calcium '
  + 'calendula camellia camomile camomille campestris camphor cananga candelilla cane canina cannabis canola caprate capric capryl caprylate '
  + 'caprylhydroxamic caprylic capryloyl caprylyl caramel carbomer carbonate carboxaldehyde carboxamide carboxylate carica carnauba carnitine carnosine '
  + 'carota carotene carrageenan carrot carthamus carvone caryophyllene castor cationique cationiques cedrene cedrus cellulase cellulose centaurea centella '
  + 'cera ceramide cereal ceresin cerifera ceteareth cetearyl ceteth cetrimonium cetyl cetylpyridinium chamomile chamomilla charbon charcoal chenopodium '
  + 'chinensis chlore chlores chlorhexidine chloride chlorohydrate chlorphenesin chlorure cholecalciferol cholesterol chondrus chromium cicer cinnamal '
  + 'cinnamate cinnamyl citral citrate citric citrique citronellol citrus climbazole clove cocamide cocamidopropyl cocamidopropylamine coco cocoa '
  + 'cocoamphoacetate cocoamphodiacetate cocoate cocoglycerides coconut cocos cocoyl code coffee colloidal colorant colorants colour commiphora communis '
  + 'composant composants condiment conservateur conservateurs contact contain contains contenir contiennent contient control controlled copernicia '
  + 'copolymer copper corn cotton coumarin cranberry creatine cresol crispus crocus crosspolymer cubeba cucumber cucumis cucurbita culture curcuma '
  + 'cyamopsis cyanocobalamin cyanus cyclodextrin cyclohexasiloxane cyclohexene cyclohexylpentanol cyclomethicone cyclopentasiloxane cymbopogon cymen '
  + 'damascena daucus dea deceth decyl decylene dehydroacetate dehydroacetic deionized deminerale demineralisee denat denatonium derived des desinfectant '
  + 'desinfectants dextrin dextrose diacetate diacetone diamine diaminophenoxyethanol diatomaceous diazolidinyl dibehenate dibenzoate dibutyl dicalcium '
  + 'dicamphor dicaprate dicaprylate dicaprylyl dicarboxypyridine dicetyl dicetyldimonium didecyldimonium diethylamino diethylhexyl digitata digluconate '
  + 'diglycerin diglyceryl diheptanoate diheptyl dihydrochloride dihydroxyacetone diisopropyl diisostearate diisostearoyl diisostearyl dilaurate dilauryl '
  + 'dilinoleate dilinoleyl dimer dimethicone dimethiconol dimethyl dimethylamine dimonium dioica diol dioleate dioxide dipentaerythrityl '
  + 'dipolyhydroxystearate dipotassium dipropylene disaccharide disodium distarch distearate disteardimonium distearoylethyl distearyldimonium '
  + 'distyrylbiphenyl disuccinate disulfonate dit dmdm dodecenylsuccinate dodecyl dodecylbenzenesulfonate dont douce drometrizole duftstoffe dulcis earth '
  + 'eau ecklonia ectoin edta egalement eicosene elaeis entre enzyme enzymes eop equisetum equiv erucate erythorbic erythritol esculenta essential '
  + 'essentielle essentielles esters ethane ethanol ethanolamine ether ethoxydiglycol ethyl ethylcellulose ethylene ethylenediamine ethylhexanoate '
  + 'ethylhexyl ethylhexylglycerin ethylhexyloxyphenol ethylparaben etidronate etidronic eucalyptol eucalyptus eugenol euphorbia europaea euterpe evening '
  + 'ext extract extracts extrait extraits faex fargcreme farming farnesol fat fenoxietanol ferdinandiana ferment ferments ferric ferrocyanide feuille '
  + 'feuilles fiber fil filtered flavor flavour flavouring fleur fleurs florida flour flower fluoride fluorphlogopite folic for formaldehyde formic formula '
  + 'formule fragance fragrance fragrances from fructooligosaccharide fructose fruit fruits fucus fumaric galactoarabinan gardenia gaz gellan geraniol '
  + 'geranyl germ get ginger ginkgo ginseng glabra globulus glucan gluceth glucomannan gluconate gluconolactone glucose glucoside glutamate glutamic '
  + 'glutathione gly glycereth glyceride glycerides glycerin glycerine glycerophosphate glyceryl glycinate glycine glycol glycolate glycolic glycolipids '
  + 'glycosaminoglycans glycyrrhetinic glycyrrhiza glycyrrhizate gomme gossypium graine graines granatum grandiflorum grandis grape grapefruit gratissima '
  + 'graveolens green greens guajava guar guineensis gum hamamelis hazel hci hcl hectorite helianthus help henna herb herbaceum hexadecanolactone '
  + 'hexadecene hexadimethrine hexametaphosphate hexamethylindanopyran hexanal hexanediol hexapeptide hexyl hexyldecanol hexylene hexyllactone hibiscus '
  + 'hippophae histidine homosalate horsetail huile huiles hyaluronate hyaluronic hybrid hybrida hydantoin hydrated hydrocarbures hydrogen hydrogenated '
  + 'hydrolysate hydrolysed hydrolyzed hydroxide hydroxy hydroxyacetophenone hydroxyapatite hydroxybenzoyl hydroxycitronellal hydroxyde hydroxyethyl '
  + 'hydroxyethylaminophenol hydroxyethylcellulose hydroxyethylmonium hydroxyethylpiperazine hydroxyhydrocinnamate hydroxyisohexyl hydroxypropyl '
  + 'hydroxypropylammonium hydroxypropyltrimonium hydroxystearic hydroxystearoyl hydroxysultaine hydroxytoluene hypochlorite idaeus iii illite '
  + 'imidazolidinyl imide iminodisuccinate incarnata inci indica indicum inflata ingredient ingrediente ingredientes ingredients inositol integrifolia '
  + 'inulin iodopropynyl ionique ioniques ionone irish iron isethionate isoamyl isobutane isobutyrate isoceteth isodecyl isododecane isoeugenol isoeugenyl '
  + 'isohexadecane isoleucine isomerate isomethyl isononanoate isononyl isoparaffin isopentane isopentyldiol isopropyl isosorbide isostearate isostearic '
  + 'isostearyl issu issus japan japonica jasminum jojoba juice juniperus kaolin karite kernel kernelate ketones kommer lactate lactic lactique '
  + 'lactobacillus lactococcus lactose lactylate lake laminaria lauramidopropyl lauramine laurate laureth lauric lauroamphoacetate lauroyl lauryl '
  + 'laurylpyridinium lavande lavandula lavender leaf lecithin legume lemon lens lentil les less leucine leuconostoc levulinate levulinic licorice lime '
  + 'limnanthes limon limonene limonum linalool linalyl linoleamidopropyl linoleate linoleic linolenate linolenic linseed linum lipase liquidum liquorice '
  + 'lithium litsea longa lonone lyase lysate lysine macadamia madecassic madecassoside magnesium magnolia mais malate malic maltodextrin maltodextrins '
  + 'maltol maltose malus mandarin mandelic manganese mangifera mango mannanase mannitol mannose maranta marigold maris martini matricaria may mays mea '
  + 'meadowfoam medica melaleuca melia melon mentha menthe menthol menthyl metabisulfite metasilicate methacrylate methicone methosulfate methoxy '
  + 'methoxycinnamate methoxydibenzoylmethane methoxyphenyl methyl methylacrylate methylcellulose methylchloroisothiazolinone methylene methylglucose '
  + 'methylhydantoin methylisopentenol methylisothiazolinone methylparaben methylpropanediol methylpropional methylresorcinol mica microbial '
  + 'microcristallina microcrystalline mineral minerale minerals mint mipa moins monofluorophosphate monosaccharide monostearate montana montmorillonite '
  + 'moringa moschata moss murumuru myreth myristate myristic myristyl myrrha myrtillus myrtrimonium nano naphthol natriumfluorid natural naturally naturel '
  + 'naturelle naturelles naturels neem nelumbo neodecanoate neopentanoate neopentyl nettle ngredients niacinamide nichtionische nitrate nitride '
  + 'nitrocellulose nitrogen nitropropane nobilis non nucifera nut nylon oat oatmeal octachlorohydrex octadecanediol octadecyl octenidine octenylsuccinate '
  + 'octocrylene octyldodecanol octyldodecyl octylisothiazolinone octynoate odorata oenothera officinale officinalis officinarum oil oils olaflur olamine '
  + 'olea oleamido oleanolic oleate olefin oleic oleifera oleoyl oleracea oleth oleyl olivate olive olives olus only optique optiques orange orbignya '
  + 'organic origine oryza our out oxide oxides oxychloride oxyde oxydes oxygene oxygenes ozokerite palm palmate palmitamidopropyltrimonium palmitate '
  + 'palmitic palmitoyl panax panthenol panthenyl pantolactone pantothenate pantothenic papain papaya par parabens paradisi paraffin paraffinum pareth '
  + 'parfum parfums parki parkii passiflora pca pea peach pectate pectin peel peg pelargonium pentaerythrityl pentapeptide pentasodium pentetate pentylene '
  + 'pepo peppermint perborate percarbonate perfume perisostearate perlite peroxide persea persica petrolatum peut phenethyl phenoxyethanol phenyl '
  + 'phenylalanine phenylbenzimidazole phenylenediamine phenylpropanol phosphate phosphates phospholipids phosphonate phosphonates phosphoric phthalic '
  + 'phytate phytic phytosphingosine phytosterols phytosteryl pinene piperita piroctone planifolia plant plastics plus pogostemon poloxamer poloxamine poly '
  + 'polyacrylamide polyacrylate polyacryloyldimethyl polyacyladipate polyaminopropyl polybutene polybutylene polycarboxylate polycarboxylates polydecene '
  + 'polydimethylsiloxyethyl polyester polyethylene polyglutamic polyglycerin polyglyceryl polyhydroxystearic polyisobutene polymethyl '
  + 'polymethylsilsesquioxane polymnia polynaphthalenesulfonate polypropylene polyquaternium polyricinoleate polysilicone polysorbate '
  + 'polytrimethylsiloxymethacrylate polyurethane polyvinyl pomegranate potassium potato pour powder ppg preservative primrose pro products profumo proline '
  + 'propane propanediol propanol propionamide propulseur propylene propylheptyl propylparaben protease proteases protein proteins prunus psidium pullulan '
  + 'pulse pumice punica purified purifiee pvm pvp pyrazolone pyridoxine pyrithione pyrophosphate pyrus quaternium que quinoa racine racines radiata radish '
  + 'rapeseed rapeseedamide raspberry rayon rebaudiana rebaudioside recutita red releasers resin resorcinol reticulata retinol retinyl rhamnoides rhamnose '
  + 'riboflavin rice ricin ricinoleate ricinus romarin root rosa rose rosehip rosemary rosinate rosmarinus rubus sabdariffa saccharide saccharin '
  + 'saccharomyces saccharum safflower sage sal salicylate salicylic salt salts salvia sans santalum sarcosinate sastojci sativa sativus savon sclerocarya '
  + 'sclerotium sea seaweed sebacate seed senegal senere sequestrant serine serrulata sesame sesamum sesquichlorohydrate sesquioleate sesquistearate shea '
  + 'shoot silane silica silicate silicones silsesquioxane silylate simethicone simmondsia sinensis sitosterol sodium soja solvant solvants sonchifolia '
  + 'sorbate sorbic sorbitan sorbitol soy soya soybean spearmint species sphingolipids sphingomonas spice spinosa spring stannate stannous starch '
  + 'stearalkonium stearamide stearamidopropyl stearate steareth stearic stearoyl stearyl stem sterols stevia strawberry styrene succinate sucralose '
  + 'sucrose sugar sulfamique sulfate sulfates sulfite sulfoacetate sulfolaurate sulfonate sulfonic sulfosuccinate sunflower surface sweet sweetener '
  + 'synthetic syringylidenemalonate taitensis talc tapioca tartaric taurate taurine tea tenside tensioactif tensioactifs terephthalate terephthalylidene '
  + 'terminalia ternifolia terpinene terpineol terpinolene tetra tetrachlorohydrex tetraethylhexanoate tetragonoloba tetrahexyldecyl tetrahydropyrantriol '
  + 'tetrahydroxystearate tetraisopalmitate tetraisostearate tetramethyl tetramethylbutylphenol tetrapeptide tetrapotassium tetrasodium tetrastearate than '
  + 'that the theobroma thermal thiodipropionate thioglycerin threonine thyme thymol tin tinctorius titane titanium tocopherol tocopheryl toluene '
  + 'tranexamic tree trehalose triacetate triacetin triacontanyl triazine triazone tribehenin tributyl triclosan tridecane trideceth tridecyl '
  + 'triethanolamine triethoxycaprylylsilane triethyl triethylene triethylhexanoin triglyceride triglycerides trihydroxystearin triisostearate '
  + 'triisostearin trimellitate trimellitic trimethicone trimethylbenzenepropanol trimethylcyclopentenyl trimethylol trimethylpentanediyl '
  + 'trimethylsiloxysilicate trioleate triolein tripeptide triphosphate trisiloxane trisodium tristearate triticum tromethamine tropolone turmeric tyrosine '
  + 'ubiquinone ultramarines undecane undecylenate undecylenoyl une unsaponifiables urea urtica use usitatissimum vaccinium valine vanilla vanillin '
  + 'varietal vegetable vegetal vegetale vegetales vegetaux vera verte verveine vesiculosus vinegar vinifera vinyl vinylidene violet virginiana viridis '
  + 'vitamin vitamine vitamins vitis vulgare vulgaris water watermelon wax wheat willow wine witch with xanthan xylenesulfonate xylitol xylitylglucoside '
  + 'yeast yellow zea zeolites zeolithes zinc zingiber zirconium'
).split(' '));

/** Vrai si chaque mot de l'ingrédient est connu : un mot mal lu par la photo reste donc « à lire ». */
export function connuCosmetique(norme, motDeCuisine) {
  return norme.split(/[^a-z]+/).every((m) => m.length < 3 || MOTS.has(m) || motDeCuisine.test(m));
}
