// Garde l'appli sur le téléphone pour l'ouvrir sans réseau.
// Changer VERSION à chaque mise en ligne, sinon les téléphones gardent l'ancienne.
const VERSION = 'meatless-8';
const VENDOR = 'meatless-vendor-1'; // lecteurs de code-barres et de texte : gros fichiers qui changent rarement
const APPLI = [
  './', 'index.html', 'manifest.webmanifest', 'css/style.css',
  'js/app.js', 'js/analyse.js', 'js/regles.js', 'js/cosmetique.js', 'js/traduction.js', 'js/semblables.js', 'js/additifs.js', 'js/produits.js', 'js/stockage.js', 'js/scanner.js', 'js/lecture.js', 'js/lecteur.js', 'js/lecteur-ouvrier.js',
  'icones/icone-180.png', 'icones/icone-192.png',
];
const LECTEUR = ['vendor/polices/bricolage.woff2', 'vendor/zxing/zxing.js', 'vendor/zxing/zxing_reader.wasm', 'vendor/traduction/ingredients-1.json'];

self.addEventListener('install', (e) => {
  e.waitUntil(Promise.all([
    caches.open(VERSION).then((c) => c.addAll(APPLI.map((u) => new Request(u, { cache: 'reload' })))),
    // Déjà sur le téléphone : inutile de retélécharger ces gros fichiers à chaque version.
    caches.open(VENDOR).then((c) => Promise.all(LECTEUR.map(async (u) => (await c.match(u)) ?? c.add(u)))),
  ]).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((noms) => Promise.all(noms.filter((n) => n.startsWith('meatless-') && n !== VERSION && n !== VENDOR).map((n) => caches.delete(n))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith((async () => {
    const trouve = await caches.match(e.request, { ignoreSearch: true });
    if (trouve) return trouve;
    const reponse = await fetch(e.request);
    if (reponse.ok && url.pathname.includes('/vendor/')) {
      const copie = reponse.clone();
      e.waitUntil(caches.open(VENDOR).then((c) => c.put(e.request, copie)));
    }
    return reponse;
  })());
});
