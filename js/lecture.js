// Lecture du texte d'une photo, faite sur le téléphone : la photo n'est envoyée nulle part.
import { normaliser } from './analyse.js';
import { MOT_CONNU, REGLES } from './regles.js';
import { chargerLexique, motsConnus } from './traduction.js';

// Deux lecteurs. Le premier (PaddleOCR) lit bien mieux. L'ancien (Tesseract) ne sert que de secours,
// sur les téléphones trop vieux pour le premier.

/* ---------- Lecteur principal ---------- */

/** Lance le lecteur dans un travailleur. Sans image : télécharge seulement ses fichiers. */
function demanderAuLecteur(image, surProgres) {
  return new Promise((ok, echec) => {
    const ouvrier = new Worker(new URL('./lecteur-ouvrier.js', import.meta.url), { type: 'module' });
    const finir = (suite, valeur) => { ouvrier.terminate(); suite(valeur); };
    ouvrier.onerror = (e) => finir(echec, new Error(e.message || 'Lecteur de texte en panne'));
    ouvrier.onmessage = ({ data }) => {
      if (data.erreur) finir(echec, new Error(data.erreur));
      else if (data.fini) finir(ok, data);
      else surProgres?.(data.progres);
    };
    ouvrier.postMessage({ image }, image ? [image] : []);
  });
}

// Lettres que le lecteur confond, parce qu'elles se ressemblent.
const SOSIES = ['mrn', 'mrm', 'mnn', 'nu', 'ec', 'eo', 'co', 'ao', 'ae', 'il', 'it', 'lt', 'ft', 'fl', 'gq', 'uv', 'vy', 'ij', 'hb', 'hn', 'bd', 'ct', 'rn', 'rt'];
const sosies = (a, b) => a === '' || b === '' || SOSIES.includes(a + b) || SOSIES.includes(b + a);

/** Deux mots qui ne diffèrent que d'une lettre facile à confondre ? Rend la place de la différence. */
function difference(lu, vrai) {
  const max = Math.min(lu.length, vrai.length);
  let p = 0;
  let s = 0;
  while (p < max && lu[p] === vrai[p]) p++;
  while (s < max - p && lu[lu.length - 1 - s] === vrai[vrai.length - 1 - s]) s++;
  const a = lu.slice(p, lu.length - s);
  const b = vrai.slice(p, vrai.length - s);
  const petite = (a.length <= 1 && b.length <= 1) || (a === 'm' && b === 'rn') || (a === 'rn' && b === 'm');
  const oubli = a === '' || b === ''; // une lettre en trop ou en moins : trop risqué dans un mot court
  return p >= 1 && s >= 2 && petite && sosies(a, b) && !(oubli && lu.length < 9) ? [p, s] : null;
}

/** Sépare les mots collés (« deblé ») et répare une lettre mal lue (« toumesol »), seulement s'il n'y a qu'une réponse possible. */
export function corrigerMots(texte, connus) {
  const propre = texte.replace(/æ/g, 'œ').replace(/Æ/g, 'Œ').replace(/(?<!\p{L})[cC]euf/gu, 'œuf');
  if (!connus) return propre;
  return propre.replace(/\p{L}{5,}/gu, (mot) => {
    const n = normaliser(mot);
    // Un mot que les règles reconnaissent ne bouge jamais : « seiches » ne doit pas devenir « sèches ».
    if (n.length !== mot.length || connus.has(n) || MOT_CONNU.test(n) || REGLES.some((regle) => regle.motif.test(n))) return mot;
    const petit = /^(de|du|en|et|au)/i.test(mot) && n.slice(2);
    if (petit && (connus.has(petit) || /^(ble|riz|sel|mais|lin|soja)$/.test(petit))) return `${mot.slice(0, 2)} ${mot.slice(2)}`;
    for (let k = 4; n.length >= 9 && k <= n.length - 4; k++) {
      if (connus.has(n.slice(0, k)) && connus.has(n.slice(k))) return `${mot.slice(0, k)} ${mot.slice(k)}`;
    }
    if (n.length < 7) return mot;
    let trouve = null;
    for (const vrai of connus) {
      if (vrai.length < 6 || Math.abs(vrai.length - n.length) > 1) continue;
      const place = difference(n, vrai);
      if (!place) continue;
      if (trouve) return mot; // deux réponses possibles : on n'invente pas
      trouve = [vrai, ...place];
    }
    if (!trouve) return mot;
    const [vrai, p, s] = trouve;
    return mot.slice(0, p) + vrai.slice(p, vrai.length - s) + mot.slice(mot.length - s);
  });
}

async function lireAvecPaddle(image, surProgres, zone) {
  const toile = decouperPhoto(image, zone, 3000, 1);
  const copie = await createImageBitmap(toile);
  toile.width = toile.height = 0;
  const [lu] = await Promise.all([demanderAuLecteur(copie, surProgres), chargerLexique(normaliser)]);
  const connus = motsConnus();
  const lecture = noter(garderIngredients(corrigerMots(lu.texte ?? '', connus)), connus, (lu.conf ?? 0) * 100);
  return { texte: lecture.texte, douteux: lecture.part < 0.45 || lu.conf < 0.88 };
}

/* ---------- Lecteur de secours ---------- */

// Aucun réglage ne marche sur toutes les étiquettes : on lit deux fois, on garde la meilleure lecture,
// et on lit une troisième fois si elle reste douteuse. Réglages choisis sur 31 vraies photos.
const LECTURES = [
  { preparer: aplatir, cote: 1500, page: '6', part: [0, 0.25] },
  { preparer: etirer, cote: 2400, page: '3', part: [0.25, 0.65] },
  { preparer: aplatir, cote: 2400, page: '6', part: [0.65, 1] },
];
let chargement = null;

function charger() {
  chargement ??= new Promise((ok, echec) => {
    const s = document.createElement('script');
    s.src = 'vendor/tesseract/tesseract.min.js';
    s.onload = () => ok(globalThis.Tesseract);
    s.onerror = () => { chargement = null; echec(new Error('Lecteur de texte introuvable')); };
    document.head.append(s);
  });
  return chargement;
}

async function creerLecteur(surProgres) {
  const tesseract = await charger();
  const base = new URL('vendor/tesseract', document.baseURI).href;
  return tesseract.createWorker('fra', 1, {
    workerPath: `${base}/worker.min.js`,
    corePath: base,
    langPath: `${base}/lang`,
    workerBlobURL: false,
    logger: (m) => { if (m.status === 'recognizing text') surProgres?.(m.progress); },
  });
}

/** Télécharge le lecteur à l'avance, pour qu'il marche ensuite sans réseau. */
export async function preparerLecture() {
  try {
    await demanderAuLecteur();
  } catch {
    const lecteur = await creerLecteur();
    await lecteur.terminate();
  }
}

/** Découpe la zone choisie et la met à la bonne taille. */
function decouperPhoto(image, { x1, y1, x2, y2 }, cote, agrandir = 2) {
  const l = (x2 - x1) * image.width;
  const h = (y2 - y1) * image.height;
  const echelle = Math.min(agrandir, cote / Math.max(l, h));
  const toile = document.createElement('canvas');
  toile.width = Math.max(1, Math.round(l * echelle));
  toile.height = Math.max(1, Math.round(h * echelle));
  const ctx = toile.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, x1 * image.width, y1 * image.height, l, h, 0, 0, toile.width, toile.height);
  return toile;
}

function griser(d) {
  const gris = new Uint8ClampedArray(d.length / 4);
  for (let n = 0; n < gris.length; n++) gris[n] = 0.299 * d[n * 4] + 0.587 * d[n * 4 + 1] + 0.114 * d[n * 4 + 2];
  return gris;
}

/** Gris étiré du plus sombre au plus clair, sur toute la photo. */
function etirer(toile) {
  const ctx = toile.getContext('2d');
  const pixels = ctx.getImageData(0, 0, toile.width, toile.height);
  const d = pixels.data;
  const gris = griser(d);
  let min = 255;
  let max = 0;
  for (const g of gris) { if (g < min) min = g; if (g > max) max = g; }
  const etendue = Math.max(1, max - min);
  for (let n = 0; n < gris.length; n++) d[n * 4] = d[n * 4 + 1] = d[n * 4 + 2] = ((gris[n] - min) * 255) / etendue;
  ctx.putImageData(pixels, 0, 0);
  return toile;
}

/** Enlève les ombres et les reflets doux : chaque point est comparé au fond autour de lui. Texte clair sur fond foncé : inversé. */
function aplatir(toile) {
  const { width: l, height: h } = toile;
  const ctx = toile.getContext('2d');
  const pixels = ctx.getImageData(0, 0, l, h);
  const d = pixels.data;
  const gris = griser(d);
  const compte = new Uint32Array(256);
  for (const g of gris) compte[g]++;
  let mediane = 0;
  for (let vus = 0; vus < gris.length / 2; mediane++) vus += compte[mediane];
  if (mediane < 115) for (let n = 0; n < gris.length; n++) gris[n] = 255 - gris[n];

  // Le fond : la teinte claire de chaque petit carré, puis agrandie en douceur.
  const pas = Math.max(8, Math.round(Math.max(l, h) / 60));
  const petite = document.createElement('canvas');
  petite.width = Math.ceil(l / pas);
  petite.height = Math.ceil(h / pas);
  const petitCtx = petite.getContext('2d');
  const fond = petitCtx.createImageData(petite.width, petite.height);
  for (let cy = 0; cy < petite.height; cy++) {
    for (let cx = 0; cx < petite.width; cx++) {
      const valeurs = [];
      for (let y = cy * pas; y < Math.min(h, (cy + 1) * pas); y += 2) for (let x = cx * pas; x < Math.min(l, (cx + 1) * pas); x += 2) valeurs.push(gris[y * l + x]);
      valeurs.sort((a, b) => a - b);
      const i = (cy * petite.width + cx) * 4;
      fond.data[i] = fond.data[i + 1] = fond.data[i + 2] = valeurs[Math.floor(valeurs.length * 0.85)];
      fond.data[i + 3] = 255;
    }
  }
  petitCtx.putImageData(fond, 0, 0);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(petite, 0, 0, l, h);
  const clair = ctx.getImageData(0, 0, l, h).data;
  for (let n = 0; n < gris.length; n++) d[n * 4] = d[n * 4 + 1] = d[n * 4 + 2] = (((255 * gris[n]) / Math.max(40, clair[n * 4]) - 70) * 255) / 170;
  ctx.putImageData(pixels, 0, 0);
  return toile;
}

const TITRE = /(?:ingr[eéèë](?:d|cl)i[eéèë]n[a-zë]*|zutaten|składniki|sk[lł]adniki)(?![a-zë])(?!\s*(?:\*|issus?|d['’]origine|biologiques?|agricoles?|provenant|from|aus|van|uit|de origen|da agricoltura))\s*(:?)\s*/gi;
const FIN = /(valeurs?|d[ée]claration|informations?|analyse)\s+nutritionnel|[àa] conserver|[àa] consommer|conservation\s*:|poids net|voedingswaarde|ten minste houdbaar|n[äa]hrwert|mindestens haltbar|nutrition(al)? (information|facts|values)|best before/i;
const PUCE = /^[ \t]*(?:[✓✔•·►▪-]|[vVyY](?=\s))\s*(?=\S)/gm;

/** Garde la partie « Ingrédients » quand la photo montre aussi le reste de l'étiquette. */
export function garderIngredients(texte) {
  // « * Ingrédients issus de l'agriculture biologique » est un renvoi, pas le début de la liste.
  const titres = [...texte.matchAll(TITRE)].filter((m) => !/[*“”"'’°]\s*$/.test(texte.slice(Math.max(0, m.index - 4), m.index)));
  const titre = titres.find((m) => m[1]) ?? titres[0];
  let utile = titre ? texte.slice(titre.index + titre[0].length) : texte;
  const fin = utile.search(FIN);
  if (fin > 20) utile = utile.slice(0, fin);
  if ((utile.match(PUCE) ?? []).length > 2) utile = utile.replace(PUCE, ', ').replace(/([,:(])?\s*, /g, (_, avant) => (avant ? avant + ' ' : ', ')).replace(/^[\s,]+/, '');
  return utile
    .replace(/([a-zà-ÿ])-\s*\n\s*([a-zà-ÿ])/g, '$1$2')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Une bonne lecture contient beaucoup de vrais mots d'ingrédients, et peu de mots inventés. */
function noter(texte, connus, confiance) {
  const mots = normaliser(texte).match(/[a-z]{4,}/g) ?? [];
  if (!connus) return { texte, points: confiance * Math.min(mots.length, 5), part: confiance / 100 };
  let points = 0;
  let bons = 0;
  for (const mot of mots) {
    if (connus.has(mot)) { points += mot.length; bons++; } else points -= mot.length / 2;
  }
  return { texte, points, part: mots.length ? bons / mots.length : 0 };
}

const ENTIERE = { x1: 0, y1: 0, x2: 1, y2: 1 };

/** Lit la zone choisie d'une image. Rend le texte, et « douteux » quand trop de mots sont inconnus. */
export async function lirePhoto(image, surProgres, zone = ENTIERE) {
  try {
    return await lireAvecPaddle(image, surProgres, zone);
  } catch (e) {
    console.warn('Lecteur principal impossible, lecteur de secours :', e);
    return lireAvecTesseract(image, surProgres, zone);
  }
}

async function lireAvecTesseract(image, surProgres, zone) {
  let debut = 0;
  let largeur = 0;
  const [lecteur] = await Promise.all([
    creerLecteur((p) => surProgres?.(debut + p * largeur)),
    chargerLexique(normaliser),
  ]);
  try {
    const connus = motsConnus();
    let meilleure = null;
    for (const { preparer, cote, page, part } of LECTURES) {
      if (part[1] === 1 && meilleure.part >= 0.92 && meilleure.confiance >= 70) break;
      debut = part[0];
      largeur = part[1] - part[0];
      await lecteur.setParameters({ tessedit_pageseg_mode: page });
      const toile = preparer(decouperPhoto(image, zone, cote));
      const { data } = await lecteur.recognize(toile);
      toile.width = toile.height = 0; // l'iPhone garde sinon la mémoire des images
      const lecture = { ...noter(garderIngredients(data.text), connus, data.confidence), confiance: data.confidence };
      if (!meilleure || lecture.points > meilleure.points) meilleure = lecture;
    }
    return { texte: meilleure.texte, douteux: meilleure.part < 0.75 };
  } finally {
    await lecteur.terminate();
  }
}
