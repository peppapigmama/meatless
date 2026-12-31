// Lecture du code-barres avec la caméra. zxing est utilisé partout : Safari n'a pas de lecteur intégré.
import { codeValide } from './produits.js';

const OPTIONS = { formats: ['EAN13', 'EAN8', 'UPCA', 'UPCE'], tryHarder: true, maxNumberOfSymbols: 1 };
const PAUSE_MS = 120;
let chargement = null;

// L'iPhone peut redemander l'autorisation à chaque ouverture de la caméra. On garde donc l'image
// en pause quelques minutes entre deux écrans. Ailleurs, l'autorisation est retenue : on coupe tout.
const GARDE_MS = 3 * 60 * 1000;
let reserve = null;
const couper = (flux) => flux.getTracks().forEach((t) => t.stop());

function mettreEnReserve(flux) {
  const [piste] = flux.getVideoTracks();
  if (!('standalone' in navigator) || piste?.readyState !== 'live') { couper(flux); return; }
  if (reserve) viderReserve();
  piste.enabled = false;
  reserve = { flux, fin: Date.now() + GARDE_MS, minuterie: setTimeout(viderReserve, GARDE_MS) };
}
function viderReserve() {
  if (!reserve) return;
  clearTimeout(reserve.minuterie);
  couper(reserve.flux);
  reserve = null;
}
function reprendreReserve() {
  if (!reserve) return null;
  const { flux, fin, minuterie } = reserve;
  const [piste] = flux.getVideoTracks();
  if (piste.readyState !== 'live' || Date.now() > fin) { viderReserve(); return null; }
  clearTimeout(minuterie);
  reserve = null;
  piste.enabled = true;
  return flux;
}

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
    const garde = reprendreReserve();
    if (garde) {
      if (await this.montrer(garde)) { this.boucler(); return; }
      if (!this.actif) return;
      couper(garde); // image restée noire : on en redemande une
      this.flux = null;
    }
    const flux = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
    });
    if (!this.actif) { mettreEnReserve(flux); return; }
    this.flux = flux;
    this.video.srcObject = flux;
    await this.video.play();
    this.boucler();
  }

  /** Affiche une image gardée en réserve. Renvoie false si elle ne repart pas vite : l'iPhone rend parfois une image noire ou figée. */
  async montrer(flux) {
    this.flux = flux;
    this.video.srcObject = flux;
    this.video.play().catch(() => {});
    let vues = this.video.requestVideoFrameCallback ? 0 : 3;
    const compter = () => { vues += 1; if (vues < 3) this.video.requestVideoFrameCallback(compter); };
    if (!vues) this.video.requestVideoFrameCallback(compter);
    for (let i = 0; i < 15 && this.actif; i += 1) {
      if (vues >= 3 && !this.video.paused && !this.piste.muted && !this.imageNoire()) return true;
      await new Promise((ok) => setTimeout(ok, 100));
    }
    return false;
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

  imageNoire() {
    const image = this.capturer();
    if (!image) return true;
    let min = 255;
    let max = 0;
    for (let i = 1; i < image.data.length; i += 4 * 997) { min = Math.min(min, image.data[i]); max = Math.max(max, image.data[i]); }
    return max < 8 || max === min;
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
  lampe(allumee) { this.allumee = allumee; return this.piste.applyConstraints({ advanced: [{ torch: allumee }] }); }

  arreter() {
    this.actif = false;
    if (this.allumee) this.lampe(false).catch(() => {});
    if (this.flux) mettreEnReserve(this.flux);
    this.flux = null;
    this.video.srcObject = null;
  }
}
