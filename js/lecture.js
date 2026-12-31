// Lecture du texte d'une photo, faite sur le téléphone : la photo n'est envoyée nulle part.
const COTE_MAX = 2200;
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
  const lecteur = await creerLecteur();
  await lecteur.terminate();
}

/** Réduit la photo et la passe en gris contrasté : le petit texte des étiquettes se lit mieux. */
async function preparerPhoto(fichier) {
  const image = await createImageBitmap(fichier);
  const echelle = Math.min(1, COTE_MAX / Math.max(image.width, image.height));
  const toile = document.createElement('canvas');
  toile.width = Math.round(image.width * echelle);
  toile.height = Math.round(image.height * echelle);
  const ctx = toile.getContext('2d');
  ctx.drawImage(image, 0, 0, toile.width, toile.height);
  image.close();
  const pixels = ctx.getImageData(0, 0, toile.width, toile.height);
  const d = pixels.data;
  let min = 255;
  let max = 0;
  for (let i = 0; i < d.length; i += 4) {
    const gris = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    d[i] = gris;
    if (gris < min) min = gris;
    if (gris > max) max = gris;
  }
  const etendue = Math.max(1, max - min);
  for (let i = 0; i < d.length; i += 4) d[i] = d[i + 1] = d[i + 2] = ((d[i] - min) * 255) / etendue;
  ctx.putImageData(pixels, 0, 0);
  return toile;
}

/** Garde la partie « Ingrédients » quand la photo montre aussi le reste de l'étiquette. */
export function garderIngredients(texte) {
  const debut = texte.search(/ingr[ée]dients?\s*:?/i);
  const utile = debut >= 0 ? texte.slice(debut).replace(/^ingr[ée]dients?\s*:?\s*/i, '') : texte;
  const fin = utile.search(/(valeurs?|d[ée]claration|informations?|analyse)\s+nutritionnel|[àa] conserver|[àa] consommer|conservation\s*:|poids net/i);
  return (fin > 0 ? utile.slice(0, fin) : utile)
    .replace(/([a-zà-ÿ])-\s*\n\s*([a-zà-ÿ])/g, '$1$2')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function lirePhoto(fichier, surProgres) {
  const lecteur = await creerLecteur(surProgres);
  try {
    const { data } = await lecteur.recognize(await preparerPhoto(fichier));
    return garderIngredients(data.text);
  } finally {
    await lecteur.terminate();
  }
}
