// Analyse d'une liste d'ingrédients selon ce que la personne évite.
import { connuCosmetique, listeCosmetique, REGLES_COSMETIQUE } from './cosmetique.js';
import { parId, traduire } from './traduction.js';
import { CATEGORIES, CONNUS, MOT_CONNU, PROFILS, REGLES, VEGETAUX_TROMPEURS } from './regles.js';

const ANIMALES = new Set(CATEGORIES.filter((c) => c.animal).map((c) => c.id));
const TRACES_OFF = {
  'en:milk': ['lait', 'Lait'], 'en:eggs': ['oeufs', 'Œufs'], 'en:fish': ['poisson', 'Poisson'],
  'en:crustaceans': ['mer', 'Crustacés'], 'en:molluscs': ['mer', 'Mollusques'],
};
const ANNONCE_TRACES = /\b(peu(t|vent) (aussi |egalement )?contenir|traces?|presence (eventuelle|possible|fortuite)|may contain|spuren|kann .*enthalten|puede contener|trazas|puo contenere|tracce|kan .*bevatten|sporen van|pode conter|vestigios|moze zawierac|(fabrique|elabore|produit|conditionne)e?s? dans un)\b/;
const TITRE = /^(ingredients?|composition|liste des ingredients)\b/;
// Petites phrases d'étiquette qui ne sont pas des ingrédients.
const NOTE_COSMETIQUE = /hors de portee|precaution|www|consult|made in|medecin|allergique|du total|ingredients (sont|issus)|\bcas\b|^ce \d/;
const NOTE = /^(en g |pour 100|(produits?|ingredients?) (issus?|bio)|issus? d|pourcentages? |teneur )/;

export function normaliser(texte) {
  return String(texte ?? '')
    .toLowerCase()
    .replace(/œ/g, 'oe').replace(/æ/g, 'ae')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[’`´]/g, "'")
    .replace(/\d+([.,]\d+)?\s*%/g, ' ')
    .replace(/[-_*°/]/g, ' ')
    .replace(/\be ?(\d{3,4}) ?(i{1,3}|iv|v)?\b/g, 'e$1')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Découpe une liste en ingrédients, en gardant la ponctuation pour pouvoir la réafficher. */
export function decouper(texte) {
  const propre = String(texte ?? '')
    .replace(/_/g, '')
    .replace(/&quot;?/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#0?39;/g, "'")
    .replace(/([a-zà-ÿ])-\s*\n\s*([a-zà-ÿ])/g, '$1$2')
    .replace(/\s+/g, ' ')
    .replace(/([^\s.,;:([])\s+(?=(peut|peuvent|may) (aussi |également )?cont)/gi, '$1\u0001')
    .replace(/([^\s.,;:([])\s+(?=traces? )/gi, (m, c, pos, tout) => (/(des|de|les|éventuelles|contenir)$/i.test(tout.slice(0, pos + 1)) ? m : `${c}\u0001`))
    .trim();
  const morceaux = [];
  let courant = '';
  const finir = (sep) => {
    if (courant.trim() || sep.trim()) morceaux.push({ texte: courant, sep });
    courant = '';
  };
  for (let i = 0; i < propre.length; i += 1) {
    const c = propre[i];
    const entreChiffres = /[.,]/.test(c) && /\d/.test(propre[i - 1] ?? '') && /\d/.test(propre[i + 1] ?? '');
    if (c === '\u0001') finir(' ');
    else if (/[,;:.()[\]{}•·]/.test(c) && !entreChiffres) finir(c);
    else courant += c;
  }
  finir('');

  let trace = false;
  for (const m of morceaux) {
    m.norme = normaliser(m.texte);
    if (ANNONCE_TRACES.test(m.norme)) trace = true;
    m.trace = trace;
    if (m.sep === '.') trace = false;
  }
  return morceaux;
}

function retirerVegetaux(norme) {
  return VEGETAUX_TROMPEURS.reduce((t, motif) => t.replace(motif, ' '), norme);
}

/** Règles qui s'appliquent à un ingrédient. `suite` est la parenthèse qui le suit, s'il y en a une. */
function chercher(norme, suite = '', cosmetique = false) {
  // Liste sans virgules : un mot végétal plus loin ne doit pas lever le doute sur un autre ingrédient.
  const colle = cosmetique && norme.split(' ').length > 8;
  const nettoye = cosmetique ? norme : retirerVegetaux(norme);
  return (cosmetique ? REGLES_COSMETIQUE : REGLES).filter((r) => {
    if (!r.motif.test(r.brut ? norme : nettoye)) return false;
    if (colle) return true;
    if (r.sauf && r.sauf.test(norme)) return false;
    return !(r.leve && (r.leve.test(norme) || r.leve.test(suite)));
  });
}

/** Vrai si l'ingrédient est dans le lexique, ou si c'est une expression végétale connue (« crème de tartre »). */
function estConnu(norme, cosmetique = false) {
  if (cosmetique) return connuCosmetique(norme, MOT_CONNU);
  return CONNUS.test(norme) || /\bveget(al|ale|ales|aux)\b/.test(norme) || retirerVegetaux(norme) !== norme;
}

function estVide(norme) {
  return norme.replace(/\b(de|du|des|la|le|les|et|ou|en|a|au|d|l|dont|max|min|bio|issus?|agriculture|biologique)\b|[^a-z]/g, '').length < 3;
}

function aplatir(liste, sortie = []) {
  for (const i of liste ?? []) {
    if (i.ingredients?.length) aplatir(i.ingredients, sortie);
    else sortie.push(i);
  }
  return sortie;
}

/** Tous les constats possibles sur un produit, sans tenir compte des choix de la personne. */
export function inspecter(produit) {
  const morceaux = decouper(produit.texte);
  const cosmetique = listeCosmetique(normaliser(produit.texte), produit.type);
  let selonTeinte = false; // « may contain » sur un maquillage : des colorants présents dans certaines teintes
  const langue = traduire(morceaux, { ingredients: produit.ingredients, cosmetique, normaliser });
  const constats = [];
  const inconnus = [];
  const ajouter = (cat, niveau, ingredient, raison, vers) => {
    const nom = ingredient.replace(/^\s*(moins de |[<>]\s*)?\d[\d.,]*\s*(-\s*<?\s*\d[\d.,]*\s*)?%\s*/i, '').trim() || ingredient.trim();
    const deja = constats.find((c) => c.cat === cat && c.niveau === niveau && c.raison === raison);
    if (!deja) constats.push({ cat, niveau, raison, vers, ingredients: [nom] });
    else if (!deja.ingredients.some((i) => normaliser(i) === normaliser(nom))) deja.ingredients.push(nom);
  };

  morceaux.forEach((m, i) => {
    m.cats = [];
    if (cosmetique) {
      m.trace = false;
      if (/\+\s*\/\s*-|may contain|peut contenir/i.test(m.texte)) selonTeinte = true;
    }
    if (!m.norme || TITRE.test(m.norme)) return;
    const suite = /[([:]/.test(m.sep) ? morceaux[i + 1]?.norme ?? '' : '';
    // Étiquette étrangère : on juge le texte d'origine et sa traduction, le plus prudent l'emporte.
    const traduit = m.fr && !cosmetique ? normaliser(m.fr) : '';
    const regles = [...new Set([...chercher(m.norme, suite, cosmetique), ...(traduit ? chercher(traduit, suite) : [])])];
    const nomAffiche = m.fr ?? m.texte;
    const surs = new Set(regles.filter((r) => r.sur === 'oui').map((r) => r.cat));
    for (const r of regles) {
      if (r.sur === 'doute' && (surs.has(r.cat) || m.trace)) continue;
      const niveau = m.trace ? 'trace' : selonTeinte ? 'doute' : r.sur;
      m.cats.push({ cat: r.cat, niveau });
      ajouter(r.cat, niveau, m.trace ? nomTrace(nomAffiche) : nomAffiche, m.trace ? 'Traces possibles, signalées par le fabricant.' : selonTeinte && r.sur === 'oui' ? `${r.raison} Présent selon la teinte ou la version.` : r.raison, r.vers);
    }
    const annonceUneListe = /[([:]/.test(m.sep);
    if (!regles.length && !m.trace && !annonceUneListe && !estVide(m.norme) && !NOTE.test(m.norme) && !(cosmetique && NOTE_COSMETIQUE.test(m.norme)) && !estConnu(m.norme, cosmetique) && !(traduit && (m.sorte !== 'verifier' || estConnu(traduit)))) {
      m.inconnu = true;
      inconnus.push(m.texte.trim());
    }
  });

  // Données déjà triées par Open Food Facts : elles complètent le texte.
  // Pas pour un cosmétique : la base y confond parfois des noms latins avec des aliments.
  const feuilles = cosmetique ? [] : aplatir(produit.ingredients);
  const certain = new Set(constats.filter((c) => c.niveau === 'oui').map((c) => c.cat));
  const vusOff = [];
  for (const f of feuilles) {
    const nom = (langue && parId(f.id, normaliser)?.fr) || String(f.text ?? f.id ?? '').replace(/_/g, '');
    const norme = `${normaliser(nom)} ${langue ? normaliser(f.text) : ''} ${normaliser(String(f.id ?? '').replace(/^\w\w:/, ''))}`;
    const regles = chercher(norme);
    for (const r of regles) {
      if (r.sur === 'oui' && !certain.has(r.cat)) ajouter(r.cat, 'oui', nom, r.raison);
      // Texte en français : nos règles l'ont déjà lu. Sinon, on garde aussi les doutes d'Open Food Facts.
      if (r.sur === 'doute' && !produit.enFrancais && !certain.has(r.cat)) ajouter(r.cat, 'doute', nom, r.raison, r.vers);
    }
    if (f.vegan === 'no' && !regles.some((r) => ANIMALES.has(r.cat))) {
      const cat = f.vegetarian === 'yes' ? 'lait' : 'viande';
      if (!certain.has(cat)) ajouter(cat, 'oui', nom, 'Classé d’origine animale par Open Food Facts.');
    }
    vusOff.push({ nom: String(f.text ?? nom).replace(/_/g, ''), reconnu: regles.length > 0 || estConnu(norme) || (f.is_in_taxonomy === 1 && f.vegan !== undefined) });
  }
  // Un mot que nos règles ignorent est accepté si Open Food Facts le connaît.
  const reconnusOff = vusOff.filter((v) => v.reconnu).map((v) => normaliser(v.nom));
  const restants = inconnus.filter((nom) => !reconnusOff.includes(normaliser(nom)));
  if (!morceaux.length) restants.push(...vusOff.filter((v) => !v.reconnu).map((v) => v.nom));
  for (const m of morceaux) if (m.inconnu && !restants.includes(m.texte.trim())) m.inconnu = false;

  for (const t of produit.traces ?? []) {
    const [cat, nom] = TRACES_OFF[t] ?? [];
    if (cat && !constats.some((c) => c.cat === cat && c.niveau === 'trace')) {
      ajouter(cat, 'trace', nom, 'Traces possibles, signalées par le fabricant.');
    }
  }

  return { morceaux, langue, constats, inconnus: [...new Set(restants)], cosmetique, sansListe: morceaux.every((m) => estVide(m.norme)) && feuilles.every((f) => estVide(normaliser(f.text ?? f.id))) };
}

function nomTrace(texte) {
  const nom = texte.replace(/.*?(contenir|contain|traces?)( éventuelles?| possibles?)?( (des|de) traces?)?( (de|d['’]|des|du|of))?\s*/i, '').trim();
  return nom || texte;
}

function juger(vue, labels, evite, strict = false) {
  const evites = new Set(evite);
  // Un label végétarien suffit pour lever un doute sur un arôme, même pour un vegan : en Europe,
  // le lait, l'œuf et le poisson doivent être écrits sur l'étiquette, y compris dans un arôme.
  const leves = new Set(labels.includes('en:vegan') ? PROFILS.vegan.evite : labels.includes('en:vegetarian') ? PROFILS.vegetarien.evite : []);
  const constats = vue.constats
    .filter((c) => c.niveau !== 'doute' || !leves.has(c.cat))
    .map((c) => ({ ...c, compte: evites.has(c.cat) && (c.niveau !== 'trace' || strict) }));
  const surveilleAnimal = [...evites].some((c) => ANIMALES.has(c));
  const inconnus = surveilleAnimal && !labels.includes('en:vegan') ? vue.inconnus : [];
  let verdict = 'ok';
  if (constats.some((c) => c.compte && c.niveau === 'doute') || inconnus.length || (vue.sansListe && evites.size)) verdict = 'doute';
  if (constats.some((c) => c.compte && c.niveau !== 'doute')) verdict = 'non';
  const couverts = vue.constats.filter((c) => c.niveau === 'doute' && leves.has(c.cat) && evites.has(c.cat));
  return { verdict, constats, inconnus, couverts };
}

/** Résultat complet pour une personne : verdict, raisons, badges vegan et végétarien. */
export function analyser(produit, choix) {
  const vue = inspecter(produit);
  const labels = produit.labels ?? [];
  const pourMoi = juger(vue, labels, choix.evite, choix.strict);
  const badge = { ok: 'oui', doute: 'incertain', non: 'non' };
  const evites = new Set(choix.evite);
  const ordre = { oui: 0, doute: 1, trace: 2 };
  return {
    verdict: pourMoi.verdict,
    constats: pourMoi.constats.filter((c) => evites.has(c.cat)).sort((a, b) => ordre[a.niveau] - ordre[b.niveau]),
    autres: pourMoi.constats.filter((c) => !evites.has(c.cat) && ANIMALES.has(c.cat) && c.niveau === 'oui'),
    inconnus: pourMoi.inconnus,
    // Ingrédients douteux, mais acceptés parce que le produit est déclaré vegan ou végétarien.
    couverts: pourMoi.couverts,
    declare: labels.includes('en:vegan') ? 'vegan' : 'végétarien',
    morceaux: vue.morceaux,
    langue: vue.langue,
    sansListe: vue.sansListe,
    cosmetique: vue.cosmetique || produit.type === 'beauty' || produit.type === 'product',
    vegan: badge[juger(vue, labels, PROFILS.vegan.evite).verdict],
    vegetarien: badge[juger(vue, labels, PROFILS.vegetarien.evite).verdict],
  };
}
