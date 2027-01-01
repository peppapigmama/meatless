import test from 'node:test';
import assert from 'node:assert/strict';
import { analyser, decouper } from '../js/analyse.js';
import { PROFILS } from '../js/regles.js';
import { codeValide } from '../js/produits.js';

const vegan = { evite: PROFILS.vegan.evite };
const vege = { evite: PROFILS.vegetarien.evite };
const pour = (texte, choix = vegan, reste = {}) => analyser({ texte, ...reste }, choix);
const cats = (r, niveau) => r.constats.filter((c) => c.niveau === niveau).map((c) => c.cat).sort();

test('un produit végétal simple est OK', () => {
  const r = pour('Pois chiches 60%, eau, huile de colza, jus de citron, sel, ail, cumin.');
  assert.equal(r.verdict, 'ok');
  assert.equal(r.vegan, 'oui');
  assert.deepEqual(r.inconnus, []);
});

test('Nutella : lait et lactosérum bloquent un vegan, pas un végétarien', () => {
  const texte = 'Sucre, huile de palme, NOISETTES 13%, cacao maigre 7,4%, LAIT écrémé en poudre 6,6%, LACTOSERUM en poudre, émulsifiants: lécithines [SOJA), vanilline. Sans gluten.';
  const r = pour(texte);
  assert.equal(r.verdict, 'non');
  assert.deepEqual(cats(r, 'oui'), ['lait']);
  assert.equal(r.constats[0].ingredients.length, 2);
  assert.equal(pour(texte, vege).verdict, 'ok');
  assert.equal(r.vegetarien, 'oui');
});

test('les faux amis végétaux ne bloquent pas', () => {
  for (const t of ['lait de coco', "lait d'amande", 'beurre de cacao', 'beurre de cacahuète', 'crème de riz', 'crème de tartre', 'haricots beurre', 'steak végétal de soja', 'gélatine végétale', 'fromage végétal au soja', 'vinaigre de vin', 'tomates cœur de bœuf', 'acide lactique', 'laitue', 'cocoa butter', 'coconut milk']) {
    assert.equal(pour(`eau, ${t}, sel`).verdict, 'ok', t);
  }
});

test('les ingrédients animaux sont trouvés', () => {
  const attendu = {
    'bouillon de poulet': 'viande', saindoux: 'viande', 'lardons fumés': 'viande', 'gélatine de porc': 'gelatine',
    anchois: 'poisson', 'nuoc-mâm': 'poisson', 'œufs de lump': null, crevettes: 'mer', 'encre de seiche': 'mer',
    'beurre pâtissier': 'lait', caséinate: 'lait', 'jaunes d’œufs': 'oeufs', 'E1105': 'oeufs', miel: 'miel', 'E 901': 'miel',
    présure: 'presure', 'E120': 'insectes', carmin: 'insectes', 'E-904': 'insectes', 'crème au cacao': 'lait', "yaourt à l'amande": 'lait',
  };
  for (const [t, cat] of Object.entries(attendu)) {
    const r = pour(`eau, ${t}, sel`);
    if (!cat) { assert.notEqual(r.verdict, 'ok', t); continue; }
    assert.equal(r.verdict, 'non', t);
    assert.ok(cats(r, 'oui').includes(cat), `${t} : ${cats(r, 'oui')}`);
  }
});

test('les cas douteux donnent « à vérifier », sauf si la source est végétale', () => {
  for (const t of ['E471', 'mono- et diglycérides d’acides gras', 'arômes', 'arôme naturel', 'lécithine', 'E322', 'vitamine D3', 'E631']) {
    assert.equal(pour(`farine de blé, ${t}, sel`).verdict, 'doute', t);
  }
  for (const t of ['mono- et diglycérides d’acides gras d’origine végétale', 'lécithine de tournesol', 'émulsifiant : lécithines (soja)', 'arôme naturel de vanille', 'E471 (végétal)', 'bouillon de légumes']) {
    assert.equal(pour(`farine de blé, ${t}, sel`).verdict, 'ok', t);
  }
});

test('le label vegan lève les doutes mais jamais un ingrédient certain', () => {
  const labels = ['en:vegan'];
  assert.equal(pour('eau, arômes, E471', vegan, { labels }).verdict, 'ok');
  assert.equal(pour('eau, lait', vegan, { labels }).verdict, 'non');
});

test('les traces sont mentionnées sans changer la couleur, sauf en mode strict', () => {
  for (const t of ['Farine de blé, sucre, sel. Peut contenir des traces de lait et d’œufs.', 'Farine de blé, sucre, sel peut contenir : lait, œufs', 'Farine de blé, sucre. Traces éventuelles de lait, œufs.']) {
    const r = pour(t);
    assert.equal(r.verdict, 'ok', t);
    assert.deepEqual(cats(r, 'trace'), ['lait', 'oeufs'], t);
    assert.equal(pour(t, { ...vegan, strict: true }).verdict, 'non', t);
  }
  const off = pour('Farine de blé, sucre', vegan, { traces: ['en:milk', 'en:nuts'] });
  assert.equal(off.verdict, 'ok');
  assert.deepEqual(cats(off, 'trace'), ['lait']);
});

test('ce qui suit la phrase des traces est de nouveau analysé', () => {
  assert.equal(pour('Peut contenir des traces de soja. Farine, beurre').verdict, 'non');
});

test('jamais OK sans certitude : liste absente ou mot inconnu', () => {
  assert.equal(pour('').verdict, 'doute');
  assert.equal(pour('').sansListe, true);
  const r = pour('eau, zorgluberine, sel');
  assert.equal(r.verdict, 'doute');
  assert.deepEqual(r.inconnus, ['zorgluberine']);
});

test('fromage : présure à vérifier, certaine pour le parmesan', () => {
  assert.equal(pour('emmental', vege).verdict, 'doute');
  assert.equal(pour('parmesan', vege).verdict, 'non');
  assert.equal(pour('fromage (lait, présure microbienne)', vege).verdict, 'doute');
});

test('palme et alcool ne comptent que si on les coche', () => {
  const texte = 'farine de blé, huile de palme, rhum';
  assert.equal(pour(texte).verdict, 'ok');
  assert.deepEqual(cats(pour(texte, { evite: ['palme', 'alcool'] }), 'oui'), ['alcool', 'palme']);
  assert.equal(pour('eau, huiles végétales, sel', { evite: ['palme'] }).verdict, 'doute');
  assert.equal(pour('eau, huiles végétales (tournesol, colza), sel', { evite: ['palme'] }).verdict, 'ok');
});

test('les données Open Food Facts complètent un texte étranger ou absent', () => {
  const ingredients = [{ id: 'en:skimmed-milk-powder', text: 'Magermilchpulver', is_in_taxonomy: 1, vegan: 'no', vegetarian: 'yes' }];
  assert.equal(pour('', vegan, { ingredients }).verdict, 'non');
  assert.equal(pour('Zucker, Magermilchpulver', vegan, { ingredients }).verdict, 'non');
  const connu = [{ id: 'en:sugar', text: 'Zucker', is_in_taxonomy: 1, vegan: 'maybe', vegetarian: 'yes' }];
  assert.equal(pour('Zucker', vegan, { ingredients: connu }).verdict, 'ok');
});

test('un arôme reste douteux dans une liste étrangère', () => {
  const ingredients = [{ id: 'en:flavouring', text: 'Aroma', is_in_taxonomy: 1, vegan: 'maybe', vegetarian: 'maybe' }];
  assert.equal(pour('Wasser, Aroma', vegan, { ingredients }).verdict, 'doute');
});

test('les notes et les codes HTML de l’étiquette ne sont pas des ingrédients', () => {
  assert.deepEqual(pour('farine de blé, sel. *Ingrédients issus de l’agriculture biologique. *en g pour 100 g').inconnus, []);
  assert.equal(pour('farine &quot;bio&quot;, eau').verdict, 'ok');
});

test('clé de contrôle des codes-barres', () => {
  for (const c of ['3017620422003', '80177173', '036000291452']) assert.ok(codeValide(c), c);
  for (const c of ['3017620422004', '123', '']) assert.ok(!codeValide(c), c);
});

test('le découpage garde les décimales', () => {
  assert.deepEqual(decouper('cacao 7,4%, sel').map((m) => m.texte.trim()), ['cacao 7,4%', 'sel']);
});

const cosmo = (texte, choix = vegan, reste = {}) => pour(`Aqua, Parfum, ${texte}`, choix, { type: 'beauty', ...reste });

test('cosmétique : les ingrédients animaux sont trouvés sous leur nom latin ou anglais', () => {
  const attendu = {
    'Cera Alba': 'miel', Mel: 'miel', 'PEG-75 Lanolin': 'miel', 'Lanolin Alcohol': 'miel', 'CI 75470': 'insectes', Carmine: 'insectes', 'Hydrolyzed Silk': 'insectes', Shellac: 'insectes',
    'Sodium Tallowate': 'viande', 'Hydrolyzed Keratin': 'viande', 'Soluble Collagen': 'viande', 'Snail Secretion Filtrate': 'mer', 'Caprae Lac': 'lait', 'Hydrolyzed Milk Protein': 'lait', 'Goat Milk': 'lait',
    'Egg Yolk Extract': 'oeufs', 'Marine Collagen': 'poisson', 'Lait d’ânesse': 'lait', Gelatin: 'gelatine',
  };
  for (const [t, cat] of Object.entries(attendu)) {
    const r = cosmo(t);
    assert.equal(r.verdict, 'non', t);
    assert.ok(cats(r, 'oui').includes(cat), `${t} : ${cats(r, 'oui')}`);
  }
  assert.equal(cosmo('Cera Alba', vege).verdict, 'ok');
});

test('cosmétique : les noms végétaux ou de synthèse ne bloquent pas', () => {
  for (const t of ['Butyrospermum Parkii Butter', 'Cocos Nucifera Oil', 'Cetearyl Alcohol', 'Avena Sativa Kernel Extract', 'Glycine Soja Oil', 'Sodium Laureth Sulfate', 'Lactic Acid', 'Caprylic/Capric Triglyceride', 'CI 77891', 'Synthetic Beeswax', 'Cocos Nucifera Milk', '1,2-Hexanediol']) {
    const r = cosmo(t);
    assert.equal(r.verdict, 'ok', `${t} ${JSON.stringify(r.constats)} ${r.inconnus}`);
  }
});

test('cosmétique : corps gras, savon et mots mal lus restent à vérifier', () => {
  for (const t of ['Glycerin', 'Stearic Acid', 'Glyceryl Stearate', 'Squalane', 'savon', 'agents de surface anioniques', 'Gtycergn']) assert.equal(cosmo(t).verdict, 'doute', t);
  assert.equal(cosmo('Vegetable Glycerin').verdict, 'ok');
  assert.equal(cosmo('Glycerin, Stearic Acid', vegan, { labels: ['en:vegan'] }).verdict, 'ok');
  // Liste recopiée sans virgules : l'huile de coco ne lève pas le doute sur le stéarate.
  assert.equal(pour('AQUA PARFUM COCOS NUCIFERA OIL GLYCERYL STEARATE LIMONENE LINALOOL GERANIOL', vegan, { type: 'beauty' }).verdict, 'doute');
});

test('cosmétique : « may contain » veut dire selon la teinte, pas une trace', () => {
  const r = cosmo('Mica, [+/- May Contain: CI 77491, CI 75470]');
  assert.equal(r.verdict, 'doute');
  assert.deepEqual(cats(r, 'doute'), ['insectes']);
});

test('un aliment mal rangé dans les cosmétiques garde les règles des aliments', () => {
  assert.equal(pour('farine de blé, beurre, arômes', vegan, { type: 'beauty' }).verdict, 'non');
  assert.equal(pour('eau, sucre, arômes', vegan, { type: 'product' }).verdict, 'doute');
  assert.equal(pour('0639312644').sansListe, true);
});

test('étiquette étrangère : traduite, et jugée comme en français', async () => {
  const { chargerLexique } = await import('../js/traduction.js');
  const { analyser: juger, normaliser } = await import('../js/analyse.js');
  const vrai = globalThis.fetch;
  const { readFileSync } = await import('node:fs');
  globalThis.fetch = async (u) => ({ ok: true, json: async () => JSON.parse(readFileSync(new URL('../' + u, import.meta.url), 'utf8')) });
  await chargerLexique(normaliser);
  globalThis.fetch = vrai;
  const evite = ['viande', 'poisson', 'mer', 'lait', 'oeufs', 'miel', 'gelatine', 'presure', 'insectes'];
  const lire = (texte) => juger({ texte, traces: [], labels: [] }, { evite });
  const cats = (r) => [...new Set(r.constats.filter((c) => c.niveau === 'oui').map((c) => c.cat))].sort().join();
  const de = lire('Weizenmehl, Wasser, Salz, Schweineschmalz, Speisegelatine, Honig');
  assert.equal(de.langue, 'de');
  assert.equal(cats(de), 'gelatine,miel,viande');
  const nl = lire('Tarwebloem, suiker, zout, eieren, magere melkpoeder');
  assert.equal(nl.langue, 'nl');
  assert.equal(cats(nl), 'lait,oeufs');
  const it = lire('Farina di frumento, zucchero, olio di oliva, sale. Può contenere tracce di latte');
  assert.equal(it.langue, 'it');
  assert.equal(it.verdict, 'ok');
  assert.ok(it.constats.some((c) => c.niveau === 'trace' && c.cat === 'lait'));
  assert.equal(lire('Wheat flour, sugar, zorblax').verdict, 'doute');
  assert.equal(lire('farine de blé, sucre, sel, eau').langue, null);
});

// Produits du même genre (réponses simulées, aucun accès réseau)
const { comparerSemblables } = await import('../js/semblables.js');
const VEGAN = { profil: 'vegan', evite: ['viande', 'poisson', 'mer', 'lait', 'oeufs', 'miel', 'gelatine', 'presure', 'insectes'], strict: false };
const faux = (n, categorie, texte) => Array.from({ length: n }, (_, i) => ({ code: categorie + i, categories: [categorie], ingredients_text_fr: texte }));
const avecReponse = async (hits, produit) => {
  const avant = globalThis.fetch;
  globalThis.fetch = async () => ({ ok: true, json: async () => ({ count: hits.length, hits }) });
  try { return await comparerSemblables({ type: 'food', marque: '', categories: [], id: 'x', ...produit }, VEGAN); } finally { globalThis.fetch = avant; }
};
test('produits du même genre : compte selon les choix', async () => {
  const s = await avecReponse([...faux(18, 'gaufres', 'farine de blé, beurre, sucre'), ...faux(2, 'gaufres-vegan', 'farine de blé, sucre, sel')], { nom: 'Gaufrettes', categories: ['en:essai-un'] });
  assert.deepEqual(s, { ok: 2, doute: 0, non: 18, total: 20 });
});
test('produits du même genre : un mot trop vague ne donne aucun pourcentage', async () => {
  const hits = ['pain', 'riz', 'avoine'].flatMap((c) => faux(10, c, 'farine de blé, sel'));
  assert.equal(await avecReponse(hits, { nom: 'Pain de mie complet' }), null);
});
test('produits du même genre : trop peu de listes, aucun pourcentage', async () => {
  assert.equal(await avecReponse(faux(6, 'rare', 'sucre, sel'), { nom: 'Rareté', categories: ['en:essai-deux'] }), null);
});
test('ingrédient incertain : tendance quand elle est connue', () => {
  const r = (texte) => analyser({ texte, enFrancais: true, ingredients: [], traces: [], labels: [], type: 'food' }, VEGAN).constats[0];
  assert.equal(r('sucre, E471').vers, 'vegetal');
  assert.equal(r('sucre, arômes').vers, undefined);
});
test('un doute levé par le label est expliqué, jamais caché', () => {
  const r = pour('farine de blé, émulsifiant (E471), sel', vege, { labels: ['en:vegan'] });
  assert.equal(r.verdict, 'ok');
  assert.deepEqual(r.couverts.map((c) => c.ingredients), [['E471']]);
  assert.equal(r.declare, 'vegan');
  assert.equal(pour('farine de blé, sel', vege, { labels: ['en:vegan'] }).couverts.length, 0);
});
test('photo : la partie ingrédients est gardée sur une étiquette néerlandaise', async () => {
  const { garderIngredients } = await import('../js/lecture.js');
  assert.equal(garderIngredients('390 g Ingrediënten: tarwebloem, suiker. Kan melk bevatten. Ten minste houdbaar tot: zie'), 'tarwebloem, suiker. Kan melk bevatten.');
});
test('photo : le renvoi « ingrédients issus de l’agriculture biologique » n’est pas le début de la liste', async () => {
  const { garderIngredients } = await import('../js/lecture.js');
  assert.equal(garderIngredients('Ingrédients : farine de blé*, sel.\n* Ingrédients issus de l’agriculture biologique'), 'farine de blé*, sel. * Ingrédients issus de l’agriculture biologique');
  assert.equal(garderIngredients('*Ingrédients biologiques\nIngrédients : lait, sel'), 'lait, sel');
});
test('photo : une liste à puces devient une liste à virgules', async () => {
  const { garderIngredients } = await import('../js/lecture.js');
  assert.equal(garderIngredients('Ingrédients :\nv lait entier\nV sucre\n✓ crème'), 'lait entier, sucre, crème');
});
test('photo : les mots mal lus sont réparés, jamais les vrais mots', async () => {
  const { corrigerMots } = await import('../js/lecture.js');
  const connus = new Set(['farine', 'lait', 'ecreme', 'tournesol', 'emulsifiant', 'seches', 'poules', 'vanille', 'vanilla']);
  assert.equal(corrigerMots('Farine deblé, laitécrémé, toumesol, émulsifant, ceufs', connus), 'Farine de blé, lait écrémé, tournesol, émulsifiant, œufs');
  assert.equal(corrigerMots('seiches, poulpes, crevettes', connus), 'seiches, poulpes, crevettes');
  assert.equal(corrigerMots('vanillo', connus), 'vanillo'); // vanille ou vanilla ? on n'invente pas
});
test('chaque code E signalé a une explication', async () => {
  const { expliquerCodes } = await import('../js/additifs.js');
  const tout = { evite: Object.values(PROFILS).flatMap((p) => p.evite).concat('alcool', 'palme') };
  const sans = [];
  let signales = 0;
  for (let n = 100; n < 1600; n += 1) for (const lettre of ['', 'a', 'b', 'c', 'e', 'g']) {
    const code = `E${n}${lettre}`;
    if (!pour(`sucre, ${code}, sel`, tout).constats.length) continue;
    signales += 1;
    if (!expliquerCodes([code]).length) sans.push(code);
  }
  assert.ok(signales > 50);
  assert.deepEqual(sans, []);
  assert.equal(expliquerCodes(['E 471', 'E471', 'E472e']).map((e) => e.code).join(), 'E471,E472e');
});
