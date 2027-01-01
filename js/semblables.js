// Quand un produit n'a pas de liste, on regarde les produits du même genre qui en ont une.
// C'est un indice calculé sur de vraies fiches, pas une preuve.
import { analyser } from './analyse.js';

const ADRESSE = 'https://search.openfoodfacts.org/search?';
const DELAI_MS = 7000;
const MINIMUM = 10; // en dessous, un pourcentage ne veut rien dire
const TROP_LARGE = 8000; // « snacks » ou « boissons » ne disent rien du produit
const MOTS_VIDES = /^(avec|sans|pour|with|from|the|and|les|des|bio|organic|original|classic|classique|nature|maison|pack|format|lot|mini|maxi)$/;
const memoire = new Map();

const premier = (v) => (typeof v === 'string' ? v : v?.fr ?? v?.main ?? Object.values(v ?? {})[0] ?? '');

async function demander(q) {
  const arret = new AbortController();
  const minuterie = setTimeout(() => arret.abort(), DELAI_MS);
  try {
    const params = new URLSearchParams({ q, page_size: '100', langs: 'fr,en', sort_by: '-unique_scans_n', fields: 'code,categories,ingredients_text,ingredients_text_fr,labels_tags' });
    const reponse = await fetch(ADRESSE + params, { signal: arret.signal });
    return reponse.ok ? await reponse.json() : null;
  } catch {
    return null;
  } finally {
    clearTimeout(minuterie);
  }
}

/** Recherches à essayer, de la plus précise à la plus large. */
export function recherches(produit) {
  const categories = (produit.categories ?? []).slice(-2).reverse().map((c) => ({ q: `categories:"${c.replace(/["\\]/g, '')}"`, genre: 'categorie' }));
  const marque = new Set(produit.marque.toLowerCase().split(/[^\p{L}]+/u));
  const mots = produit.nom.toLowerCase().split(/[^\p{L}]+/u).filter((m) => m.length > 3 && !MOTS_VIDES.test(m) && !marque.has(m));
  // Le mot le plus long est presque toujours le nom du produit : « stroopwafels », « brioche ».
  const nom = mots.sort((a, b) => b.length - a.length)[0];
  return [...categories, ...(nom ? [{ q: nom, genre: 'nom' }] : [])].slice(0, 3);
}

/** Un mot du nom ne suffit pas : « complet » mélange pain, riz et avoine. La moitié des résultats doit partager une catégorie précise. */
function memeGenre(hits = []) {
  const compte = new Map();
  let avec = 0;
  for (const p of hits) {
    const precises = new Set([p.categories ?? []].flat().slice(-2));
    if (precises.size) avec += 1;
    for (const c of precises) compte.set(c, (compte.get(c) ?? 0) + 1);
  }
  return avec >= MINIMUM && Math.max(...compte.values()) / avec >= 0.5;
}

/** Compte les verdicts des produits semblables, selon les choix de la personne. Renvoie null si on ne sait pas. */
export async function comparerSemblables(produit, choix) {
  if (produit.type !== 'food' || navigator.onLine === false) return null;
  for (const { q, genre } of recherches(produit)) {
    if (!memoire.has(q)) {
      const reponse = await demander(q);
      if (reponse) memoire.set(q, reponse);
    }
    const reponse = memoire.get(q);
    if (!reponse || reponse.count > TROP_LARGE) continue;
    if (genre === 'nom' && !memeGenre(reponse.hits)) continue;
    const compte = { ok: 0, doute: 0, non: 0 };
    for (const p of reponse.hits ?? []) {
      if (p.code === produit.id) continue;
      const fr = premier(p.ingredients_text_fr);
      const r = analyser({ texte: fr || premier(p.ingredients_text), enFrancais: Boolean(fr), ingredients: [], traces: [], labels: p.labels_tags ?? [], type: 'food' }, choix);
      if (!r.sansListe) compte[r.verdict] += 1;
    }
    const total = compte.ok + compte.doute + compte.non;
    if (total >= MINIMUM) return { ...compte, total };
  }
  return null;
}
