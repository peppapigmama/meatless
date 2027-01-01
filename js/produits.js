// Recherche d'un produit dans Open Food Facts et ses bases sœurs : Open Beauty Facts et Open Products Facts (licence ODbL).
// Avec product_type=all, le serveur renvoie lui-même vers la bonne base.
const ADRESSE = 'https://world.openfoodfacts.org/api/v2/product/';
const CHAMPS = 'code,product_type,product_name,product_name_fr,brands,quantity,image_front_small_url,ingredients_text,ingredients_text_fr,ingredients,traces_tags,labels_tags,categories_tags';
const DELAI_MS = 10000;

export class HorsLigne extends Error {}
export class TropDeDemandes extends HorsLigne {}

/** Vérifie la longueur et la clé de contrôle d'un code-barres EAN-8, UPC-A ou EAN-13. */
export function codeValide(code) {
  if (!/^(\d{8}|\d{12}|\d{13})$/.test(code)) return false;
  const chiffres = [...code].map(Number).reverse();
  const somme = chiffres.slice(1).reduce((s, n, i) => s + n * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (somme % 10)) % 10 === chiffres[0];
}

function alleger(ingredients) {
  return (ingredients ?? []).map(({ id, text, vegan, vegetarian, is_in_taxonomy, ingredients: sous }) => ({
    id, text, vegan, vegetarian, is_in_taxonomy, ...(sous?.length ? { ingredients: alleger(sous) } : {}),
  }));
}

export function depuisOff(code, p) {
  return {
    id: code,
    nom: (p.product_name_fr || p.product_name || '').trim() || 'Produit sans nom',
    marque: (p.brands ?? '').split(',')[0].trim(),
    quantite: p.quantity ?? '',
    image: p.image_front_small_url ?? '',
    texte: p.ingredients_text_fr || p.ingredients_text || '',
    enFrancais: Boolean(p.ingredients_text_fr),
    ingredients: alleger(p.ingredients),
    traces: p.traces_tags ?? [],
    labels: p.labels_tags ?? [],
    categories: (p.categories_tags ?? []).slice(-2),
    type: p.product_type ?? 'food',
    source: 'off',
  };
}

/** Renvoie le produit, ou null s'il est absent de la base. Lève HorsLigne si le réseau ou la base ne répond pas. */
export async function chercherProduit(code) {
  const arret = new AbortController();
  const minuterie = setTimeout(() => arret.abort(), DELAI_MS);
  try {
    const reponse = await fetch(`${ADRESSE}${encodeURIComponent(code)}.json?product_type=all&lc=fr&fields=${CHAMPS}`, { signal: arret.signal });
    if (reponse.status === 404) return null;
    if (reponse.status === 429) throw new TropDeDemandes('Trop de demandes');
    if (!reponse.ok) throw new HorsLigne(`Réponse ${reponse.status}`);
    const donnees = await reponse.json();
    const p = donnees.status === 1 ? donnees.product : null;
    // Certaines fiches existent mais sont vides : pour nous, le produit est inconnu.
    const vide = !p || !(p.product_name_fr || p.product_name || p.ingredients_text_fr || p.ingredients_text || p.ingredients?.length);
    return vide ? null : depuisOff(code, p);
  } catch (e) {
    throw e instanceof HorsLigne ? e : new HorsLigne(e.message);
  } finally {
    clearTimeout(minuterie);
  }
}
