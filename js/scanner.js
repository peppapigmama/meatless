// Lecture du code-barres avec la caméra. zxing est utilisé partout : Safari n'a pas de lecteur intégré.
import { codeValide } from './produits.js';

const OPTIONS = { formats: ['EAN13', 'EAN8', 'UPCA', 'UPCE'], tryHarder: true, maxNumberOfSymbols: 1 };
const PAUSE_MS = 120;
let chargement = null;

function chargerZxing() {
  chargement ??= new Promise((ok, echec) => {
    const s = document.createElement('script');
    s.src = 'vendor/zxing/zxing.js';
    s.onload = () => {
      const zxing = globalThis.ZXingWASM;
      zxing.prepareZXingModule({ overrides: { locateFile: (f) => new URL(`vendor/zxing/${f}`, document.baseURI).href } });
      ok(zxing);
    };
    s.onerror = () => { chargement = null; echec(new Error('Lecteur de code-barres introuvable')); };
    document.head.append(s);
  });
  return chargement;
}

/** Code valide trouvé dans une image (ImageData ou fichier), sinon null. */
export async function lireImage(image) {
  const zxing = await chargerZxing();
  const [r] = await zxing.readBarcodes(image, OPTIONS);
  const code = r?.isValid ? r.text.replace(/\D/g, '') : '';
  return codeValide(code) ? code : null;
}

export class Scanner {
  constructor(video, surCode) {
    this.video = video;
    this.surCode = surCode;
    this.actif = false;
    this.toile = document.createElement('canvas');
  }

  async demarrer() {
    if (!navigator.mediaDevices?.getUserMedia) throw new DOMException('Caméra indisponible', 'NotSupportedError');
    this.actif = true;
    const flux = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
    });
    if (!this.actif) { flux.getTracks().forEach((t) => t.stop()); return; }
    this.flux = flux;
    this.video.srcObject = flux;
    await this.video.play();
    this.boucler();
  }

  async boucler() {
    let precedent = null;
    while (this.actif) {
      const image = this.capturer();
      const code = image ? await lireImage(image) : null;
      // Deux lectures identiques de suite évitent d'ouvrir le mauvais produit.
      if (this.actif && code && code === precedent) {
        this.actif = false; // l'image reste figée le temps du signal « Trouvé »
        this.video.pause();
        this.surCode(code);
        return;
      }
      if (code) precedent = code;
      await new Promise((ok) => setTimeout(ok, PAUSE_MS));
    }
  }

  capturer() {
    const { videoWidth: l, videoHeight: h } = this.video;
    if (!l) return null;
    const echelle = Math.min(1, 1280 / Math.max(l, h));
    this.toile.width = Math.round(l * echelle);
    this.toile.height = Math.round(h * echelle);
    const ctx = this.toile.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(this.video, 0, 0, this.toile.width, this.toile.height);
    return ctx.getImageData(0, 0, this.toile.width, this.toile.height);
  }

  get piste() { return this.flux?.getVideoTracks()[0]; }
  get aLampe() { return Boolean(this.piste?.getCapabilities?.().torch); }
  lampe(allumee) { return this.piste.applyConstraints({ advanced: [{ torch: allumee }] }); }

  arreter() {
    this.actif = false;
    this.flux?.getTracks().forEach((t) => t.stop());
    this.flux = null;
    this.video.srcObject = null;
  }
}
