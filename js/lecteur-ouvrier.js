// Fait tourner le lecteur de texte à côté de l'appli, pour que l'écran ne se fige pas.
import * as ort from '../vendor/paddle/ort.wasm.min.mjs';
import { creerLecteur } from './lecteur.js';

const fichier = (nom) => new URL(`../vendor/paddle/${nom}`, import.meta.url).href;
ort.env.wasm.wasmPaths = fichier('');
ort.env.wasm.numThreads = 1;

async function prendre(nom) {
  const reponse = await fetch(fichier(nom));
  if (!reponse.ok) throw new Error(`Fichier introuvable : ${nom}`);
  return reponse;
}
const modele = async (nom) => new Uint8Array(await (await prendre(nom)).arrayBuffer());

onmessage = async ({ data: { image } }) => {
  try {
    const [det, rec, dico] = await Promise.all([modele('trouver.ort'), modele('lire.onnx'), prendre('lettres.txt').then((r) => r.text())]);
    const lecteur = await creerLecteur(ort, { det, rec, dico });
    if (!image) { postMessage({ fini: true }); return; }
    const toile = new OffscreenCanvas(image.width, image.height);
    toile.getContext('2d', { willReadFrequently: true }).drawImage(image, 0, 0);
    image.close();
    const { texte, conf } = await lecteur.lire(toile, (progres) => postMessage({ progres }));
    postMessage({ fini: true, texte, conf });
  } catch (e) {
    postMessage({ erreur: String(e?.message ?? e) });
  }
};
