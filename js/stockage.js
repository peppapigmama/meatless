// Tout est gardé sur le téléphone, rien n'est envoyé.
const CLE_CHOIX = 'meatless.choix';
const CLE_PRODUITS = 'meatless.produits';
const CLE_SOMBRE = 'meatless.sombre';
const MAX_HISTORIQUE = 300;

function lire(cle, defaut) {
  try {
    return JSON.parse(localStorage.getItem(cle)) ?? defaut;
  } catch {
    return defaut;
  }
}

/** Renvoie false si le téléphone refuse d'enregistrer (mémoire pleine, navigation privée). */
function ecrire(cle, valeur) {
  try {
    localStorage.setItem(cle, JSON.stringify(valeur));
    return true;
  } catch {
    return false;
  }
}

export const lireChoix = () => lire(CLE_CHOIX, null);
export const ecrireChoix = (choix) => ecrire(CLE_CHOIX, choix);

export const lireSombre = () => lire(CLE_SOMBRE, false);
export const ecrireSombre = (oui) => ecrire(CLE_SOMBRE, oui);

export const lireFiche = (id) => lire(CLE_PRODUITS, {})[id] ?? null;

export function lireFiches() {
  return Object.values(lire(CLE_PRODUITS, {})).sort((a, b) => b.date - a.date);
}

export function garderFiche(produit, { date = Date.now(), favori } = {}) {
  const fiches = lire(CLE_PRODUITS, {});
  fiches[produit.id] = { produit, date, favori: favori ?? fiches[produit.id]?.favori ?? false };
  const surplus = Object.values(fiches).filter((f) => !f.favori).sort((a, b) => b.date - a.date).slice(MAX_HISTORIQUE);
  for (const f of surplus) delete fiches[f.produit.id];
  return ecrire(CLE_PRODUITS, fiches);
}

export function basculerFavori(id) {
  const fiche = lireFiche(id);
  if (!fiche) return false;
  garderFiche(fiche.produit, { date: fiche.date, favori: !fiche.favori });
  return !fiche.favori;
}

/** Efface les scans mais garde les favoris. */
export function viderHistorique() {
  const fiches = lire(CLE_PRODUITS, {});
  ecrire(CLE_PRODUITS, Object.fromEntries(Object.entries(fiches).filter(([, f]) => f.favori)));
}
