// Noms des ingrédients en français, pour les étiquettes étrangères et les noms latins des cosmétiques.
// Le lexique vient d'Open Food Facts (licence ODbL). Tout se fait sur le téléphone.
const LEXIQUE = 'vendor/traduction/ingredients-1.json';
export const LANGUES = { en: 'l’anglais', de: 'l’allemand', es: 'l’espagnol', it: 'l’italien', nl: 'le néerlandais', pt: 'le portugais', pl: 'le polonais' };
const BIO = /\b(organic|bio|biologisch(e[rsn]?)?|biologic[oahe]+|ecologic[oa]s?|ekologiczn[a-z]+)\b/;
const ET = { en: / and | & /, de: / und | & /, es: / y | e | & /, it: / e | ed | & /, nl: / en | & /, pt: / e | & /, pl: / i | oraz | & / };
const TRACES = [
  [/^\s*((may (also )?contain|contains?)( traces? of)?|traces? of):?\s*/i, 'en'], [/^\s*kann( auch)?( spuren( von)?)?\s+|\s*enthalten\s*$/gi, 'de'],
  [/^\s*pued[eo]n?( contener)?( trazas( de)?)?\s*/i, 'es'], [/^\s*pu[oò]( contenere)?( tracce( di)?)?\s*/i, 'it'],
  [/^\s*kan( sporen( van)?)?\s+|\s*bevatten\s*$/gi, 'nl'], [/^\s*pode( conter)?( vest[ií]gios( de)?)?\s*/i, 'pt'], [/^\s*mo[zż]e zawiera[cć]\s*/i, 'pl'],
];

// Noms INCI les plus courants, dits simplement.
const INCI = new Map(Object.entries({
  'aqua': 'eau', 'water': 'eau', 'eau': 'eau', 'parfum': 'parfum', 'fragrance': 'parfum', 'glycerin': 'glycérine', 'glycerine': 'glycérine',
  'cera alba': 'cire d’abeille', 'cera flava': 'cire d’abeille', 'beeswax': 'cire d’abeille', 'mel': 'miel', 'honey': 'miel', 'propolis extract': 'extrait de propolis',
  'lanolin': 'lanoline', 'lanolin alcohol': 'alcool de lanoline', 'shellac': 'gomme-laque', 'ci 75470': 'carmin (CI 75470)', 'carmine': 'carmin',
  'lac': 'lait', 'milk': 'lait', 'goat milk': 'lait de chèvre', 'caprae lac': 'lait de chèvre', 'hydrolyzed keratin': 'kératine', 'keratin': 'kératine',
  'collagen': 'collagène', 'hydrolyzed collagen': 'collagène', 'soluble collagen': 'collagène', 'silk': 'soie', 'hydrolyzed silk': 'soie', 'serica powder': 'poudre de soie',
  'sodium tallowate': 'savon de graisse animale', 'sodium palmate': 'savon de palme', 'sodium cocoate': 'savon de coco', 'sodium olivate': 'savon d’olive', 'sodium palm kernelate': 'savon de palmiste',
  'butyrospermum parkii butter': 'beurre de karité', 'butyrospermum parkii': 'karité', 'shea butter': 'beurre de karité', 'theobroma cacao seed butter': 'beurre de cacao',
  'cocos nucifera oil': 'huile de coco', 'coconut oil': 'huile de coco', 'olea europaea fruit oil': 'huile d’olive', 'helianthus annuus seed oil': 'huile de tournesol',
  'prunus amygdalus dulcis oil': 'huile d’amande douce', 'argania spinosa kernel oil': 'huile d’argan', 'simmondsia chinensis seed oil': 'huile de jojoba', 'ricinus communis seed oil': 'huile de ricin',
  'persea gratissima oil': 'huile d’avocat', 'glycine soja oil': 'huile de soja', 'rosa canina fruit oil': 'huile de rose musquée', 'elaeis guineensis oil': 'huile de palme', 'zea mays starch': 'amidon de maïs',
  'aloe barbadensis leaf juice': 'jus d’aloe vera', 'aloe barbadensis leaf extract': 'extrait d’aloe vera', 'aloe barbadensis leaf juice powder': 'poudre d’aloe vera',
  'chamomilla recutita flower extract': 'extrait de camomille', 'calendula officinalis flower extract': 'extrait de calendula', 'camellia sinensis leaf extract': 'extrait de thé vert', 'lavandula angustifolia oil': 'huile essentielle de lavande',
  'copernicia cerifera cera': 'cire de carnauba', 'euphorbia cerifera cera': 'cire de candelilla', 'candelilla cera': 'cire de candelilla', 'paraffinum liquidum': 'huile de paraffine', 'mineral oil': 'huile minérale', 'petrolatum': 'vaseline', 'paraffin': 'paraffine', 'squalane': 'squalane', 'squalene': 'squalène',
  'alcohol': 'alcool', 'alcohol denat': 'alcool dénaturé', 'cetyl alcohol': 'alcool cétylique', 'cetearyl alcohol': 'alcool cétéarylique', 'stearyl alcohol': 'alcool stéarylique', 'benzyl alcohol': 'alcool benzylique',
  'stearic acid': 'acide stéarique', 'palmitic acid': 'acide palmitique', 'myristic acid': 'acide myristique', 'oleic acid': 'acide oléique', 'lauric acid': 'acide laurique', 'citric acid': 'acide citrique', 'lactic acid': 'acide lactique', 'salicylic acid': 'acide salicylique', 'sorbic acid': 'acide sorbique', 'benzoic acid': 'acide benzoïque', 'ascorbic acid': 'vitamine C', 'hyaluronic acid': 'acide hyaluronique', 'sodium hyaluronate': 'acide hyaluronique',
  'glyceryl stearate': 'stéarate de glycérine', 'magnesium stearate': 'stéarate de magnésium', 'zinc stearate': 'stéarate de zinc',
  'tocopherol': 'vitamine E', 'tocopheryl acetate': 'vitamine E', 'panthenol': 'vitamine B5', 'niacinamide': 'vitamine B3', 'retinol': 'vitamine A', 'retinyl palmitate': 'vitamine A (palmitate)', 'biotin': 'vitamine B8', 'cholecalciferol': 'vitamine D3', 'caffeine': 'caféine', 'menthol': 'menthol', 'urea': 'urée', 'allantoin': 'allantoïne',
  'sodium chloride': 'sel', 'maris sal': 'sel de mer', 'sodium hydroxide': 'soude', 'potassium hydroxide': 'potasse', 'sodium bicarbonate': 'bicarbonate de soude', 'sodium benzoate': 'benzoate de sodium', 'potassium sorbate': 'sorbate de potassium', 'sodium citrate': 'citrate de sodium', 'sodium fluoride': 'fluor',
  'talc': 'talc', 'mica': 'mica', 'silica': 'silice', 'kaolin': 'argile blanche', 'charcoal powder': 'poudre de charbon', 'calcium carbonate': 'craie', 'titanium dioxide': 'dioxyde de titane', 'zinc oxide': 'oxyde de zinc', 'iron oxides': 'oxydes de fer', 'ci 77891': 'dioxyde de titane (CI 77891)', 'ci 77491': 'oxyde de fer (CI 77491)', 'ci 77492': 'oxyde de fer (CI 77492)', 'ci 77499': 'oxyde de fer (CI 77499)',
  'xanthan gum': 'gomme de xanthane', 'cellulose gum': 'gomme de cellulose', 'sucrose': 'sucre', 'sorbitol': 'sorbitol', 'lecithin': 'lécithine', 'butane': 'butane', 'propane': 'propane', 'isobutane': 'isobutane', 'sodium lauryl sulfate': 'laurylsulfate de sodium', 'sodium laureth sulfate': 'laurethsulfate de sodium', 'soap': 'savon',
}));

let lexique = null;
let chargement = null;

/** Charge le lexique une seule fois. Sans lui, l'appli marche, mais ne traduit pas la nourriture. */
export function chargerLexique(normaliser) {
  chargement ??= fetch(LEXIQUE).then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status)))).then(({ langues, noms }) => {
    const parLangue = Object.fromEntries(['fr', ...langues].map((l) => [l, new Map()]));
    for (const [fr, sorte, ...autres] of noms) {
      const fiche = { fr, sorte };
      parLangue.fr.set(normaliser(fr), fiche);
      langues.forEach((l, i) => { const cle = autres[i] && normaliser(autres[i]); if (cle && !parLangue[l].has(cle)) parLangue[l].set(cle, fiche); });
    }
    lexique = parLangue;
  }).catch(() => { chargement = null; });
  return chargement;
}
export const lexiquePret = () => lexique !== null;

let mots = null;
/** Tous les mots du lexique, toutes langues mêlées : ils disent si une photo a été bien lue. Null sans lexique. */
export function motsConnus() {
  if (lexique) mots ??= new Set(Object.values(lexique).flatMap((noms) => [...noms.keys()].flatMap((n) => n.match(/[a-z]{4,}/g) ?? [])));
  return mots;
}

function variantes(norme) {
  return [norme, norme.replace(/(es|s|n|en)$/, ''), norme.replace(/s$/, ''), `${norme}s`, `${norme}n`, `${norme}e`];
}

/** Nom français d'un ingrédient, ou null. On ne traduit que si tout le nom est compris. */
function nommer(norme, langue) {
  const dico = lexique[langue];
  for (const v of variantes(norme)) if (dico.has(v)) return dico.get(v);
  if (BIO.test(norme)) {
    const reste = nommer(norme.replace(BIO, ' ').replace(/\s+/g, ' ').trim(), langue);
    return reste && { ...reste, fr: `${reste.fr} bio` };
  }
  const mots = norme.split(' ');
  for (let i = mots.length - 1; i > 0; i -= 1) { // « émulsifiant lécithine de soja »
    const role = dico.get(mots.slice(0, i).join(' '));
    if (role?.sorte !== 'role') continue;
    const quoi = nommer(mots.slice(i).join(' '), langue);
    if (quoi) return { fr: `${role.fr} ${quoi.fr}`, sorte: quoi.sorte };
  }
  const parts = norme.split(ET[langue]);
  if (parts.length > 1) {
    const noms = parts.map((x) => nommer(x.trim(), langue));
    if (noms.every(Boolean)) return { fr: noms.map((n) => n.fr).join(' et '), sorte: noms.find((n) => n.sorte)?.sorte };
  }
  return null;
}

function detecter(normes) {
  const compter = (l) => normes.filter((n) => nommer(n, l)).length;
  const francais = normes.filter((n) => variantes(n).some((v) => lexique.fr.has(v)) || /\b(de|du|des|le|la|les|et)\b.*[a-z]/.test(n) && /\b(du|des|les|et|huile|sucre|farine|lait|eau|sel)\b/.test(n)).length;
  const [langue, score] = Object.keys(LANGUES).map((l) => [l, compter(l)]).sort((a, b) => b[1] - a[1])[0];
  return score > francais && (score >= 2 || normes.length <= 2) ? langue : null;
}

/** Ajoute `fr` aux morceaux qu'on sait traduire. Renvoie la langue de l'étiquette, 'inci', ou null si rien n'est à traduire. */
export function traduire(morceaux, { ingredients, cosmetique, normaliser }) {
  if (cosmetique) {
    let change = false;
    for (const m of morceaux) {
      const parties = m.texte.split('/').map((x) => INCI.get(normaliser(x)));
      const fr = INCI.get(m.norme) ?? (parties.length > 1 && parties.every(Boolean) ? [...new Set(parties)].join(' / ') : null);
      if (fr && normaliser(fr) !== m.norme) { m.fr = fr; change = true; }
    }
    return change ? 'inci' : null;
  }
  if (!lexique) return null;
  const langue = detecter(morceaux.map((m) => m.norme).filter((n) => n.length > 2));
  if (!langue) return null;
  const parOff = new Map();
  const visiter = (liste) => { for (const i of liste ?? []) { const f = parId(i.id, normaliser); if (f && i.text) parOff.set(normaliser(i.text), f); visiter(i.ingredients); } };
  visiter(ingredients);
  let change = false;
  for (const m of morceaux) {
    if (!m.norme) continue;
    let texte = m.texte;
    let debut = '';
    if (m.trace) {
      const phrase = TRACES.find(([, l]) => l === langue)[0];
      const reste = texte.replace(phrase, '');
      if (reste !== texte) { texte = reste; debut = /^\s*traces? of/i.test(m.texte) ? 'traces de ' : 'peut contenir '; }
    }
    const norme = normaliser(texte);
    const fiche = norme ? parOff.get(norme) ?? nommer(norme, langue) : { fr: '' };
    if (!fiche) {
      if (debut) m.fr = `${debut}${texte.trim()}`;
      continue;
    }
    const part = m.texte.match(/\d[\d.,]*\s*%/)?.[0];
    m.fr = `${debut}${fiche.fr}${part ? ` ${part}` : ''}`.trim();
    m.sorte = fiche.sorte;
    if (normaliser(m.fr) !== m.norme) change = true;
  }
  return change ? langue : null;
}

/** Nom français d'un ingrédient d'après son identifiant Open Food Facts (« en:whey-powder »). */
export function parId(id, normaliser) {
  if (!lexique || !id) return null;
  const [, langue, nom] = /^(\w\w):(.+)$/.exec(id) ?? [];
  return lexique[langue]?.get(normaliser(nom)) ?? null;
}