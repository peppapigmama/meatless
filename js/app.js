import { analyser, normaliser } from './analyse.js';
import { chercherProduit, codeValide, TropDeDemandes } from './produits.js';
import { CATEGORIES, PROFILS } from './regles.js';
import { lireImage, Scanner } from './scanner.js';
import { lirePhoto, preparerLecture } from './lecture.js';
import { chargerLexique, LANGUES, lexiquePret } from './traduction.js';
import { expliquerCodes } from './additifs.js';
import { comparerSemblables } from './semblables.js';
import * as stockage from './stockage.js';

const ecran = document.getElementById('ecran');
const barre = document.getElementById('barre');
const annonce = document.getElementById('annonce');
let scanner = null;
let passage = 0; // change à chaque écran : une réponse arrivée trop tard est ignorée

const VERDICTS = {
  ok: { titre: 'OK pour toi', icone: 'oui' },
  non: { titre: 'Pas pour toi', icone: 'non' },
  doute: { titre: 'À vérifier', icone: 'doute' },
  vide: { titre: 'Liste manquante', icone: 'vide' }, // on ne sait rien : ce n'est pas un ingrédient douteux
};
const aspect = (r) => (r.sansListe && r.verdict === 'doute' ? 'vide' : r.verdict);
const ICONES = {
  vide: 'M6 3h9l4 4v14H6zM10 11h5M10 15h2',
  oui: 'M4 12.5 10 18 20 6.5',
  non: 'M5.5 5.5 18.5 18.5M18.5 5.5 5.5 18.5',
  doute: 'M8 8.5a4 4 0 1 1 5.6 3.7c-1 .5-1.6 1.2-1.6 2.3M12 19v.1',
  coeur: 'M12 20 4.5 12.4a4.6 4.6 0 0 1 6.5-6.5l1 1 1-1a4.6 4.6 0 0 1 6.5 6.5Z',
  lampe: 'M7.5 3h9v3.5L14 10.5V20a1 1 0 0 1-1 1h-2a1 1 0 0 1-1-1v-9.5L7.5 6.5ZM7.5 6.5h9M12 13v2',
  scan: 'M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M8 8.5v7M12 8.5v7M16 8.5v7',
  reseau: 'M4 9.5a12 12 0 0 1 16 0M7.5 13.2a7 7 0 0 1 9 0M12 17.5v.1M4 20 20 4',
  liste: 'M8 6h12M8 12h12M8 18h12M4 6v.1M4 12v.1M4 18v.1',
  reglages: 'M4 7h9M19 7h1M4 17h1M11 17h9M16 4.5v5M8 14.5v5',
};

/** Crée un élément. Les textes passent toujours par textContent, jamais par du HTML. */
function h(nom, options = {}, ...enfants) {
  const el = document.createElement(nom);
  for (const [cle, valeur] of Object.entries(options)) {
    if (valeur === undefined || valeur === null || valeur === false) continue;
    if (cle.startsWith('on')) el.addEventListener(cle.slice(2), valeur);
    else if (cle in el && typeof valeur !== 'string') el[cle] = valeur;
    else el.setAttribute(cle === 'classe' ? 'class' : cle, valeur === true ? '' : valeur);
  }
  el.append(...enfants.flat().filter((e) => e !== null && e !== undefined && e !== false));
  return el;
}

function icone(nom) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'icone');
  svg.setAttribute('aria-hidden', 'true');
  const trace = document.createElementNS(ns, 'path');
  trace.setAttribute('d', ICONES[nom]);
  svg.append(trace);
  return svg;
}

// L'adresse ne change jamais : sur iPhone, l'appli installée perd l'autorisation de la caméra quand elle change.
// L'écran est gardé dans l'historique du navigateur, donc le retour en arrière marche.
const ADRESSE = location.pathname + location.search;
const cheminActuel = () => history.state?.chemin ?? '#/scan';
function aller(chemin) {
  if (chemin !== cheminActuel()) history.pushState({ chemin }, '');
  router();
}
function lireAdresse() {
  if (location.hash) history.replaceState({ chemin: location.hash }, '', ADRESSE);
}
const nomCategorie = (id) => CATEGORIES.find((c) => c.id === id).nom;
const majuscule = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const enMinuscules = (t) => (/^E ?\d/i.test(t) ? t.toUpperCase() : t.toLowerCase());
// Une étiquette écrite tout en majuscules est pénible à lire : on garde seulement les sigles.
const adoucir = (t) => (/[a-zà-ÿ]/.test(t) || t.length < 4 || /^E ?-?\d/.test(t) ? t : t.toLowerCase().replace(/\b(ci|peg|ppg|edta|bht|bha|pvp)\b/g, (m) => m.toUpperCase()));
// Ces cases regroupent plusieurs choses : on nomme celle qui est vraiment dans le produit.
const PRECIS = {
  miel: [[/\b(cire|cera|bees ?wax|e ?-?901)\b/i, 'cire d’abeille'], [/lanol|laneth|wool|laine|e ?-?913/i, 'lanoline'], [/vitamine|cholecalciferol/i, 'vitamine D3'], [/\b(miels?|mel|honey|hydromel)\b/i, 'miel'], [/propolis/i, 'propolis'], [/gel[ée]e royale|royal jelly/i, 'gelée royale']],
  insectes: [[/carmin|cochen|cochin|e ?-?120\b|75470/i, 'carmin'], [/laque|shellac|e ?-?904/i, 'gomme-laque'], [/silk|serici|soie|fibroin|serica/i, 'soie']],
};
function nomPrecis({ cat, ingredients }) {
  const noms = ingredients.map((i) => PRECIS[cat]?.find(([motif]) => motif.test(i))?.[1]);
  return noms.length && noms.every(Boolean) ? [...new Set(noms)].join(', ') : nomCategorie(cat).toLowerCase();
}
function appliquerFond() {
  const sombre = stockage.lireSombre();
  document.documentElement.dataset.theme = sombre ? 'dark' : 'light';
  document.querySelector('meta[name="theme-color"]').content = sombre ? '#0f1f18' : '#f7f0e0';
}
const marque = () => h('p', { classe: 'marque' }, 'Meatless');

function afficher(titre, ...contenu) {
  document.title = `${titre} · Meatless`;
  ecran.replaceChildren(...contenu.filter(Boolean));
  window.scrollTo(0, 0);
  ecran.focus({ preventScroll: true });
}

function dire(texte) {
  annonce.textContent = texte;
  clearTimeout(dire.minuterie);
  dire.minuterie = setTimeout(() => { annonce.textContent = ''; }, 5000);
}

function message(nomIcone, titre, texte, ...actions) {
  return h('section', { classe: 'message' }, h('div', { classe: `message-icone ${nomIcone}` }, icone(nomIcone)), h('h1', {}, titre), h('p', {}, texte), h('div', { classe: 'actions' }, ...actions));
}

const bouton = (texte, onclick, classe = 'bouton') => h('button', { type: 'button', classe, onclick }, texte);

/* ---------- Questionnaire et réglages ---------- */

function ecranChoix(premier) {
  const choix = structuredClone(stockage.lireChoix() ?? { profil: 'vegetarien', evite: [...PROFILS.vegetarien.evite], strict: false });
  const erreur = h('p', { classe: 'erreur', role: 'alert' });
  const cases = new Map();
  const radios = new Map();

  const enregistrer = () => { if (!premier && choix.evite.length) stockage.ecrireChoix(choix); };
  const choisirProfil = (id) => {
    choix.profil = id;
    if (id !== 'perso') {
      const options = choix.evite.filter((c) => !CATEGORIES.find((x) => x.id === c).animal);
      choix.evite = [...PROFILS[id].evite, ...options];
    }
    for (const [cat, el] of cases) el.checked = choix.evite.includes(cat);
    enregistrer();
  };
  const cocher = (cat, coche) => {
    choix.evite = coche ? [...choix.evite, cat] : choix.evite.filter((c) => c !== cat);
    erreur.textContent = '';
    const animales = choix.evite.filter((c) => CATEGORIES.find((x) => x.id === c).animal).sort().join();
    choix.profil = Object.keys(PROFILS).find((p) => p !== 'perso' && [...PROFILS[p].evite].sort().join() === animales) ?? 'perso';
    radios.get(choix.profil).checked = true;
    if (!choix.evite.length) erreur.textContent = 'Coche au moins une chose, sinon tout sera marqué OK.';
    enregistrer();
  };

  const profils = Object.entries(PROFILS).map(([id, p]) => {
    const radio = h('input', { type: 'radio', name: 'profil', value: id, checked: choix.profil === id, onchange: () => choisirProfil(id) });
    radios.set(id, radio);
    return h('label', { classe: 'profil' }, radio, h('span', { classe: 'profil-nom' }, p.nom), h('span', { classe: 'detail' }, p.detail));
  });
  const ligne = (c) => {
    const entree = h('input', { type: 'checkbox', checked: choix.evite.includes(c.id), onchange: (e) => cocher(c.id, e.target.checked) });
    cases.set(c.id, entree);
    return h('label', { classe: 'case' }, entree, h('span', {}, h('span', { classe: 'case-nom' }, c.nom), h('span', { classe: 'detail' }, c.detail)));
  };
  const strict = h('label', { classe: 'case' },
    h('input', { type: 'checkbox', checked: choix.strict, onchange: (e) => { choix.strict = e.target.checked; enregistrer(); } }),
    h('span', {}, h('span', { classe: 'case-nom' }, 'Être strict sur les traces'), h('span', { classe: 'detail' }, '« Peut contenir des traces de lait » devient rouge')));

  const sombre = h('label', { classe: 'case' },
    h('input', { type: 'checkbox', checked: stockage.lireSombre(), onchange: (e) => { stockage.ecrireSombre(e.target.checked); appliquerFond(); } }),
    h('span', {}, h('span', { classe: 'case-nom' }, 'Fond sombre'), h('span', { classe: 'detail' }, 'Plus doux pour les yeux le soir')));

  const version = h('p', { classe: 'note' });
  if (!premier) afficherVersion(version);

  afficher(premier ? 'Bienvenue' : 'Mes choix',
    h('header', { classe: 'entete' },
      premier && marque(),
      h('h1', {}, premier ? 'Qu’est-ce que tu ne manges pas ?' : 'Mes choix'),
      h('p', {}, premier ? 'Choisis un profil, puis ajuste. Ça compte aussi pour les cosmétiques et les produits ménagers.' : 'Chaque changement est enregistré tout de suite.')),
    h('fieldset', { classe: 'profils' }, h('legend', { classe: 'cache' }, 'Profil'), profils),
    h('fieldset', { classe: 'cases' }, h('legend', {}, 'Je ne mange pas'), CATEGORIES.filter((c) => c.animal).map(ligne)),
    h('fieldset', { classe: 'cases' }, h('legend', {}, 'En option'), CATEGORIES.filter((c) => !c.animal).map(ligne), strict),
    !premier && h('fieldset', { classe: 'cases' }, h('legend', {}, 'Affichage'), sombre),
    erreur,
    premier && h('div', { classe: 'pied' }, bouton('C’est parti', () => {
      if (!choix.evite.length) { erreur.textContent = 'Coche au moins une chose, sinon tout sera marqué OK.'; return; }
      if (!stockage.ecrireChoix(choix)) { erreur.textContent = 'Ton téléphone refuse d’enregistrer. Quitte la navigation privée et réessaie.'; return; }
      aller('#/scan');
    })),
    !premier && !matchMedia('(display-mode: standalone)').matches && !navigator.standalone && h('section', { classe: 'cases' }, h('h2', {}, 'Garder Meatless sur ton téléphone'),
      h('p', { classe: 'detail' }, 'Sur iPhone : ouvre la page dans Safari, touche Partager, puis « Sur l’écran d’accueil ».'),
      h('p', { classe: 'detail' }, 'Sur Android : ouvre la page dans Chrome, touche le menu, puis « Ajouter à l’écran d’accueil ».')),
    !premier && h('p', { classe: 'note' }, 'Meatless n’est pas fait pour les allergies. Les ingrédients viennent d’',
      h('a', { href: 'https://fr.openfoodfacts.org', target: '_blank', rel: 'noopener' }, 'Open Food Facts'),
      ' et de ses bases sœurs pour les cosmétiques et les produits ménagers, remplies par des bénévoles (licence ODbL) : en cas de doute, l’étiquette a raison.'),
    !premier && version);
}

/* ---------- Scan ---------- */

function choisirPhoto(surFichier) {
  document.getElementById('photo')?.remove();
  const entree = h('input', { type: 'file', id: 'photo', hidden: true, accept: 'image/*', capture: 'environment', onchange: () => { if (entree.files[0]) surFichier(entree.files[0]); } });
  document.body.append(entree); // Safari ignore parfois un champ qui n'est pas dans la page
  entree.click();
}

const COINS = [['x1', 'y1', 'haut gauche'], ['x2', 'y1', 'haut droit'], ['x2', 'y2', 'bas droit'], ['x1', 'y2', 'bas gauche']];
const ECART_MIN = 0.06;

/** Montre la photo avec un cadre à ajuster : moins il y a de choses autour de la liste, mieux elle se lit. */
function recadrer(photo, surLire, surReprendre) {
  let image = photo;
  let zone;
  const toile = h('canvas', { role: 'img', 'aria-label': 'Ta photo' });
  const cadre = h('div', { classe: 'decoupe-cadre' });
  const placer = () => {
    cadre.style.inset = `${zone.y1 * 100}% ${(1 - zone.x2) * 100}% ${(1 - zone.y2) * 100}% ${zone.x1 * 100}%`;
  };
  const bouger = (x, y, cx, cy) => {
    const borner = (cle, v) => (cle.endsWith('1') ? Math.min(Math.max(0, v), zone[`${cle[0]}2`] - ECART_MIN) : Math.max(Math.min(1, v), zone[`${cle[0]}1`] + ECART_MIN));
    zone[cx] = borner(cx, x);
    zone[cy] = borner(cy, y);
    placer();
  };
  cadre.append(...COINS.map(([cx, cy, nom]) => {
    const coin = h('button', { type: 'button', classe: `coin ${cx} ${cy}`, 'aria-label': `Coin ${nom}, à déplacer avec les flèches` });
    let prise = null;
    coin.addEventListener('pointerdown', (e) => {
      const r = toile.getBoundingClientRect();
      coin.setPointerCapture(e.pointerId);
      prise = { r, dx: zone[cx] - (e.clientX - r.left) / r.width, dy: zone[cy] - (e.clientY - r.top) / r.height };
    });
    coin.addEventListener('pointermove', (e) => {
      if (prise) bouger((e.clientX - prise.r.left) / prise.r.width + prise.dx, (e.clientY - prise.r.top) / prise.r.height + prise.dy, cx, cy);
    });
    for (const fin of ['pointerup', 'pointercancel']) coin.addEventListener(fin, () => { prise = null; });
    coin.addEventListener('keydown', (e) => {
      const pas = { ArrowLeft: [-0.02, 0], ArrowRight: [0.02, 0], ArrowUp: [0, -0.02], ArrowDown: [0, 0.02] }[e.key];
      if (!pas) return;
      e.preventDefault();
      bouger(zone[cx] + pas[0], zone[cy] + pas[1], cx, cy);
    });
    return coin;
  }));
  const dessiner = () => {
    const echelle = Math.min(1, 1200 / Math.max(image.width, image.height));
    toile.width = Math.round(image.width * echelle);
    toile.height = Math.round(image.height * echelle);
    toile.getContext('2d').drawImage(image, 0, 0, toile.width, toile.height);
    zone = { x1: 0, y1: 0, x2: 1, y2: 1 };
    placer();
  };
  const tourner = () => {
    const echelle = Math.min(1, 4096 / Math.max(image.width, image.height));
    const tournee = h('canvas', { width: Math.round(image.height * echelle), height: Math.round(image.width * echelle) });
    const ctx = tournee.getContext('2d');
    ctx.translate(tournee.width, 0);
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(image, 0, 0, tournee.height, tournee.width);
    image = tournee;
    dessiner();
  };
  dessiner();
  return h('div', { classe: 'recadrage' },
    h('p', {}, 'Tire les coins pour ne garder que la liste. Le texte doit être droit.'),
    h('div', { classe: 'decoupe' }, toile, cadre),
    bouton('Lire la liste', () => surLire(image, zone)),
    h('div', { classe: 'rang' }, bouton('Tourner', tourner, 'bouton second'), bouton('Reprendre', surReprendre, 'bouton second')));
}

function ecranScan() {
  const moi = passage;
  const video = h('video', { muted: true, playsinline: '', 'aria-label': 'Image de la caméra' });
  const etat = h('p', { classe: 'viseur-texte', role: 'status' }, 'J’ouvre la caméra…');
  const lampe = h('button', { type: 'button', classe: 'lampe', hidden: true, 'aria-pressed': 'false', 'aria-label': 'Lampe' }, icone('lampe'));
  const viseur = h('div', { classe: 'viseur' }, video, h('div', { classe: 'cadre' }, h('span'), h('span'), h('span'), h('span')), etat, lampe);
  const code = h('input', { id: 'code', inputmode: 'numeric', autocomplete: 'off', placeholder: '13 chiffres', 'aria-describedby': 'code-erreur' });
  const erreur = h('p', { id: 'code-erreur', classe: 'erreur', role: 'alert' });

  const trouver = (c) => {
    navigator.vibrate?.(60); // l'iPhone ne vibre pas depuis une page web : le cadre vert fait le signal
    viseur.classList.add('trouve');
    etat.replaceChildren('Trouvé');
    setTimeout(() => { if (moi === passage) aller(`#/produit/${c}?scan`); }, 280);
  };
  const demarrer = async () => {
    scanner?.arreter();
    scanner = new Scanner(video, trouver);
    const actuel = scanner;
    viseur.classList.remove('arret');
    etat.replaceChildren('J’ouvre la caméra…');
    try {
      await actuel.demarrer();
      if (moi !== passage) { actuel.arreter(); return; }
      etat.replaceChildren('Vise le code-barres');
      if (actuel.aLampe) {
        lampe.hidden = false;
        lampe.onclick = async () => {
          const allumer = lampe.getAttribute('aria-pressed') !== 'true';
          try { await actuel.lampe(allumer); lampe.setAttribute('aria-pressed', String(allumer)); } catch { lampe.hidden = true; }
        };
      }
      garderLecteurHorsLigne();
    } catch (e) {
      actuel.arreter();
      if (moi !== passage) return;
      viseur.classList.add('arret');
      const texte = {
        NotAllowedError: 'La caméra est bloquée. Autorise-la dans les réglages du navigateur, ou tape le code dessous.',
        NotFoundError: 'Je ne trouve pas de caméra. Tape le code dessous.',
        NotSupportedError: 'La caméra ne marche que sur une adresse sécurisée (https). Tape le code dessous.',
      }[e.name] ?? 'La caméra ne s’ouvre pas. Ferme les autres applis qui l’utilisent, puis réessaie.';
      etat.replaceChildren(texte, bouton('Réessayer', demarrer, 'bouton clair'));
    }
  };

  const envoyer = (e) => {
    e.preventDefault();
    const c = code.value.replace(/\D/g, '');
    if (!codeValide(c)) {
      erreur.textContent = 'Ce code n’est pas bon. Recopie les 8 ou 13 chiffres écrits sous les barres.';
      code.setAttribute('aria-invalid', 'true');
      return;
    }
    aller(`#/produit/${c}?scan`);
  };
  const photoCode = () => choisirPhoto(async (fichier) => {
    try {
      const c = await lireImage(fichier);
      if (moi !== passage) return;
      if (c) trouver(c); else erreur.textContent = 'Je ne vois pas de code-barres net sur cette photo. Rapproche-toi et réessaie.';
    } catch { erreur.textContent = 'Je n’arrive pas à lire cette photo.'; }
  });

  afficher('Scanner', h('h1', { classe: 'cache' }, 'Scanner un produit'), marque(), viseur,
    h('form', { classe: 'saisie-code', onsubmit: envoyer },
      h('label', { for: 'code' }, 'Ou tape le code'),
      h('div', { classe: 'rang' }, code, h('button', { type: 'submit', classe: 'bouton' }, 'Chercher')),
      erreur),
    h('div', { classe: 'actions' },
      bouton('Photo du code-barres', photoCode, 'bouton second'),
      bouton('Photo des ingrédients', () => aller('#/texte'), 'bouton second')));
  demarrer();
}

function garderLecteurHorsLigne() {
  const connexion = navigator.connection;
  if (localStorage.getItem('meatless.lecteur') === '2' || !navigator.onLine || connexion?.saveData || !navigator.serviceWorker?.controller) return;
  setTimeout(() => preparerLecture().then(() => localStorage.setItem('meatless.lecteur', '2')).catch(() => {}), 4000);
}

/* ---------- Résultat ---------- */

async function ecranProduit(id, scan) {
  const moi = passage;
  let fiche = stockage.lireFiche(id);
  let ancien = false;
  if (!fiche || (scan && codeValide(id))) {
    afficher('Recherche', h('section', { classe: 'attente', role: 'status' }, h('div', { classe: 'attente-tete' }, h('h1', {}, 'Je cherche…')), h('div', { classe: 'os court' }), h('div', { classe: 'os' })));
    try {
      const produit = await chercherProduit(id);
      if (moi !== passage) return;
      if (produit) {
        if (fiche?.produit.corrige) Object.assign(produit, { texte: fiche.produit.texte, ingredients: [], corrige: true });
        if (!stockage.garderFiche(produit)) dire('Historique non enregistré : la mémoire est pleine.');
        fiche = stockage.lireFiche(id) ?? { produit, favori: false, date: Date.now() };
      } else if (!fiche) {
        afficher('Produit inconnu', message('vide', 'Je ne connais pas ce produit', `Le code ${id} n’est pas dans la base. Prends la liste d’ingrédients en photo et je l’analyse.`,
          bouton('Photo des ingrédients', () => aller(`#/texte/${id}`)), bouton('Scanner autre chose', () => aller('#/scan'), 'bouton second')));
        return;
      }
    } catch (e) {
      if (moi !== passage) return;
      if (!fiche) {
        const cause = e instanceof TropDeDemandes ? 'La base limite le nombre de recherches. Attends une minute et réessaie' : 'Le réseau passe mal ici. Réessaie';
        afficher('Pas de réseau', message('reseau', 'Pas de réponse', `${cause}, ou prends la liste d’ingrédients en photo : ça marche sans réseau.`,
          bouton('Photo des ingrédients', () => aller(`#/texte/${id}`)), bouton('Réessayer', router, 'bouton second')));
        return;
      }
      ancien = true;
    }
    history.replaceState({ chemin: `#/produit/${id}` }, '');
  }
  await attendreLexique();
  if (moi !== passage) return;
  montrerProduit(fiche, ancien, scan);
  if (lexiquePret()) return;
  // Réseau lent : le lexique arrive après le résultat. On traduit alors la liste, sans bouger l'écran.
  await chargerLexique(normaliser);
  if (moi !== passage || !lexiquePret()) return;
  const hauteur = scrollY;
  montrerProduit(stockage.lireFiche(id) ?? fiche, ancien, false);
  scrollTo(0, hauteur);
}

// Le lexique est sur le téléphone. S'il tarde, on affiche le résultat sans traduction.
const attendreLexique = () => lexiquePret() || Promise.race([chargerLexique(normaliser), new Promise((ok) => setTimeout(ok, 1500))]);

function badge(nom, etat) {
  return h('li', { classe: `badge ${etat}` }, icone(etat === 'incertain' ? 'doute' : etat), etat === 'non' ? `Pas ${nom.toLowerCase()}` : nom,
    etat === 'incertain' && h('span', { classe: 'cache' }, ', pas sûr'));
}

function resumer(r) {
  if (r.sansListe) return 'La base n’a pas les ingrédients. Prends-les en photo sur l’emballage.';
  const forts = r.constats.filter((c) => c.compte);
  const cible = forts.filter((c) => c.niveau !== 'doute').length ? forts.filter((c) => c.niveau !== 'doute') : forts;
  const noms = [...new Set(cible.map(nomPrecis))];
  if (r.verdict === 'non') return `Contient ce que tu évites : ${noms.join(', ')}.`;
  if (cible.length) {
    const tous = [...new Set(cible.flatMap((c) => c.ingredients.map(enMinuscules)))];
    const montres = tous.slice(0, 3);
    while (montres.length > 1 && montres.join(', ').length > 45) montres.pop();
    const reste = tous.length - montres.length;
    const sens = !r.inconnus.length && new Set(cible.map((c) => c.vers)).size === 1 && cible[0].vers;
    const debut = { vegetal: 'Plutôt végétal, sans certitude', animal: 'Plutôt animal, sans certitude' }[sens] ?? 'Origine pas précisée';
    return `${debut} : ${montres.join(', ')}${reste ? ` et ${reste} autre${reste > 1 ? 's' : ''}` : ''}.`;
  }
  if (r.inconnus.length) return 'Je ne reconnais pas tous les ingrédients.';
  if (r.couverts.length) return `Déclaré ${r.declare}, même si l’origine d’un ingrédient n’est pas écrite.`;
  return 'Je ne vois rien de ce que tu évites.';
}

const TENDANCES = { vegetal: 'Plutôt végétal', animal: 'Plutôt animal' };

/** Pourcentages calculés sur les produits du même genre, quand la liste manque. */
async function montrerSemblables(boite, phrase, produit, choix) {
  const moi = passage;
  const s = await comparerSemblables(produit, choix);
  if (!s || moi !== passage) return;
  const pour = (n) => Math.round((n / s.total) * 100);
  const non = pour(s.non);
  const ligne = (type, n, texte) => n > 0 && h('li', {}, h('span', { classe: `point ${type}` }), h('strong', {}, `${pour(n)} %`), ` ${texte}`);
  const barre = h('div', { classe: 'part', 'aria-hidden': 'true' }, ['non', 'doute', 'ok'].filter((t) => s[t]).map((t) => {
    const el = h('span', { classe: t });
    el.style.flexGrow = s[t];
    return el;
  }));
  boite.replaceChildren(h('h2', {}, 'Produits du même genre'), barre,
    h('ul', { classe: 'parts' }, ligne('non', s.non, 'contiennent ce que tu évites'), ligne('doute', s.doute, 'sont à vérifier'), ligne('ok', s.ok, 'sont OK pour toi')),
    h('p', { classe: 'note' }, `Calculé sur ${s.total} produits qui ont une liste. C’est un indice, pas une preuve : regarde l’étiquette.`));
  if (non >= 80) phrase.textContent = 'Probablement pas pour toi : les produits du même genre contiennent presque tous ce que tu évites.';
  else if (pour(s.ok) >= 80) phrase.textContent = 'Probablement OK : les produits du même genre le sont presque tous. Vérifie l’étiquette.';
}

function montrerProduit(fiche, ancien, anime) {
  const { produit } = fiche;
  const choix = stockage.lireChoix();
  const r = analyser(produit, choix);
  const v = VERDICTS[aspect(r)];
  const evites = new Set(choix.evite);

  const favori = h('button', { type: 'button', classe: 'favori', 'aria-pressed': String(fiche.favori), onclick: () => {
    const oui = stockage.basculerFavori(produit.id);
    favori.setAttribute('aria-pressed', String(oui));
    dire(oui ? 'Ajouté aux favoris' : 'Retiré des favoris');
  } }, icone('coeur'), h('span', { classe: 'cache' }, 'Favori'));

  const raison = (niveau, etiquette, titre, quoi, detail, ingredients = []) => h('li', { classe: `raison ${niveau}` },
    h('div', { classe: 'raison-tete' }, h('strong', {}, titre), h('span', { classe: 'niveau' }, etiquette)),
    quoi && h('p', { classe: 'quoi' }, quoi),
    expliquerCodes(ingredients).map((e) => h('p', { classe: 'code-e' }, h('strong', {}, e.code), ` : ${e.nom}. ${majuscule(e.role)}.`)),
    h('p', { classe: 'detail' }, detail));
  const raisons = r.constats.filter((c) => c.niveau !== 'trace').map((c) => (c.niveau === 'oui'
    ? raison('oui', 'Présent', majuscule(nomPrecis(c)), c.ingredients.map(adoucir).map(majuscule).join(', '), c.raison, c.ingredients)
    : c.ingredients.length > 3
      ? raison('doute', TENDANCES[c.vers] ?? 'Peut-être', `${c.ingredients.length} ingrédients à vérifier`, c.ingredients.map(adoucir).map(majuscule).join(', '), c.raison, c.ingredients)
      : raison('doute', TENDANCES[c.vers] ?? 'Peut-être', c.ingredients.map(adoucir).map(majuscule).join(', '), null, c.raison, c.ingredients)));
  if (r.inconnus.length) {
    raisons.push(raison('doute', 'À lire', 'Ingrédients non reconnus', r.inconnus.slice(0, 8).map(adoucir).join(', ') + (r.inconnus.length > 8 ? '…' : ''),
      'Un mot mal écrit ou absent de mon lexique. Vérifie-le sur l’étiquette.'));
  }
  const couverts = [...new Set(r.couverts.flatMap((c) => c.ingredients.map(adoucir).map(majuscule)))];
  if (couverts.length) {
    raisons.push(raison('trace', `Déclaré ${r.declare}`, couverts.join(', '), null,
      `Peut être d’origine animale, mais ce produit est déclaré ${r.declare} dans la base Open Food Facts. Pour être sûr, regarde le paquet.`, couverts));
  }
  const traces = [...new Set(r.constats.filter((c) => c.niveau === 'trace').map((c) => nomCategorie(c.cat).toLowerCase()))];
  if (traces.length) {
    raisons.push(raison(choix.strict ? 'oui' : 'trace', 'Traces', `Peut contenir : ${traces.join(', ')}`, null,
      choix.strict ? 'Tu as demandé à être strict sur les traces.' : 'Signalé par le fabricant. Ça ne change pas la couleur.'));
  }

  const toutEnMajuscules = !/[a-zà-ÿ]/.test(produit.texte);
  const ecrireListe = (enFrancais) => r.morceaux.map((m) => {
    const cat = m.cats?.find((c) => evites.has(c.cat));
    // Un ingrédient animal que la personne mange est aussi surligné, dans une couleur neutre.
    const autre = m.cats?.some((c) => c.niveau === 'oui' && CATEGORIES.find((x) => x.id === c.cat).animal) ? 'trace' : null;
    const couvert = cat?.niveau === 'doute' && r.couverts.some((c) => c.cat === cat.cat);
    const niveau = (couvert ? 'trace' : cat?.niveau) ?? (m.inconnu && r.inconnus.length ? 'doute' : autre);
    const [, debut, origine, fin] = m.texte.match(/^(\s*)(.*?)(\s*)$/s);
    const brut = (enFrancais && m.fr) || origine;
    const mot = toutEnMajuscules ? adoucir(brut) : brut;
    return [debut, niveau ? h('mark', { classe: niveau }, mot) : mot, fin, m.sep];
  });

  const etiquette = h('p', { classe: 'etiquette' }, ecrireListe(true).flat());
  let enFrancais = true;
  const basculer = bouton('Voir le texte de l’étiquette', () => {
    enFrancais = !enFrancais;
    etiquette.replaceChildren(...ecrireListe(enFrancais).flat().filter(Boolean));
    basculer.textContent = enFrancais ? 'Voir le texte de l’étiquette' : 'Voir en français';
  }, 'bouton texte');
  const traduction = r.langue && h('div', { classe: 'traduction' },
    h('p', { classe: 'note' }, r.langue === 'inci' ? 'Les noms compliqués que je connais sont en français.' : `${`Traduit de ${LANGUES[r.langue]}`.replace(/de le /, 'du ')}. Les mots que je ne connais pas restent comme sur l’étiquette.`), basculer);

  const phrase = h('p', {}, resumer(r));
  const semblables = r.sansListe && h('section', { classe: 'semblables', role: 'status' });
  const image = produit.image && h('img', { src: produit.image, alt: '', width: '72', height: '72', onerror: (e) => e.target.remove() });
  afficher(`${v.titre} : ${produit.nom}`,
    h('article', { classe: 'resultat' },
      h('header', { classe: `verdict ${aspect(r)}${anime ? ' arrive' : ''}` },
        h('div', { classe: 'verdict-haut' }, icone(v.icone), favori),
        h('h1', {}, v.titre),
        phrase),
      h('div', { classe: 'produit' }, image,
        h('div', {}, h('h2', {}, majuscule(produit.nom)), h('p', { classe: 'detail' }, [produit.marque.toLowerCase() !== produit.nom.toLowerCase() && produit.marque, produit.quantite?.replace(/ /g, '\u00a0')].filter(Boolean).join(', ')))),
      h('ul', { classe: `badges ${aspect(r)}` }, badge('Vegan', r.vegan), badge('Végétarien', r.vegetarien)),
      ancien && h('p', { classe: 'note' }, `Sans réseau : fiche enregistrée le ${new Date(fiche.date).toLocaleDateString('fr-FR')}.`),
      semblables,
      raisons.length > 0 && h('section', {}, h('h2', {}, r.verdict === 'ok' ? 'À savoir' : 'Ce qui peut bloquer'), h('ul', { classe: 'raisons' }, raisons)),
      r.autres.length > 0 && h('p', { classe: 'note' }, `Aussi d’origine animale, mais tu en manges : ${r.autres.map((c) => nomCategorie(c.cat).toLowerCase()).join(', ')}.`),
      r.morceaux.length > 0 && h('section', {}, h('h2', {}, 'La liste complète'), etiquette, traduction),
      r.cosmetique && !r.sansListe && h('p', { classe: 'note' }, 'Je regarde seulement les ingrédients, pas les tests sur les animaux. L’étiquette ne dit pas de quoi est fait le parfum.'),
      produit.corrige && h('p', { classe: 'note' }, 'Liste lue ou corrigée par toi.')),
    h('div', { classe: 'actions' },
      r.sansListe && bouton('Photo des ingrédients', () => aller(`#/texte/${produit.id}`)),
      bouton('Scanner un autre', () => aller('#/scan'), r.sansListe ? 'bouton second' : 'bouton'),
      !r.sansListe && bouton('Corriger la liste', () => aller(`#/texte/${produit.id}`), 'bouton second')));
  if (semblables) montrerSemblables(semblables, phrase, produit, choix);
}

/* ---------- Photo ou saisie des ingrédients ---------- */

function ecranTexte(id) {
  const moi = passage;
  const existant = id ? stockage.lireFiche(id)?.produit : null;
  const zone = h('textarea', { id: 'liste', rows: 9, spellcheck: false, placeholder: 'Eau, pois chiches, huile de colza…' });
  zone.value = existant?.texte ?? '';
  const nom = h('input', { id: 'nom', autocomplete: 'off', placeholder: 'Biscuits du marché' });
  nom.value = existant && existant.nom !== 'Produit sans nom' ? existant.nom : '';
  const etat = h('p', { classe: 'note', role: 'status' });
  const erreur = h('p', { classe: 'erreur', role: 'alert' });
  const atelier = h('div', { hidden: true });
  const ILLISIBLE = 'Je n’arrive pas à lire cette photo. Cadre seulement la liste, bien à plat et bien éclairée.';
  const fermerAtelier = () => { atelier.replaceChildren(); atelier.hidden = true; photo.hidden = false; mettreEnAvant(); };
  const lire = async (image, cadre) => {
    fermerAtelier();
    photo.disabled = true;
    etat.textContent = 'Je prépare la lecture… La première fois, c’est plus long.';
    try {
      const { texte, douteux } = await lirePhoto(image, (p) => { etat.textContent = `Je lis la photo : ${Math.round(p * 100)} %`; }, cadre);
      if (moi !== passage) return;
      if (texte.length < 5) throw new Error('vide');
      zone.value = texte;
      mettreEnAvant();
      etat.textContent = douteux
        ? 'Beaucoup de mots sont mal lus. Reprends la photo de plus près, ou corrige la liste avant d’analyser.'
        : 'Relis et corrige les mots mal lus avant d’analyser.';
      zone.focus();
      zone.setSelectionRange(0, 0); // on relit depuis le début
      zone.scrollTop = 0;
    } catch {
      etat.textContent = '';
      erreur.textContent = ILLISIBLE;
    } finally { photo.disabled = false; }
  };
  const prendrePhoto = () => choisirPhoto(async (fichier) => {
    erreur.textContent = '';
    etat.textContent = '';
    try {
      const image = await createImageBitmap(fichier);
      if (moi !== passage) return;
      atelier.replaceChildren(recadrer(image, lire, prendrePhoto));
      atelier.hidden = false;
      photo.hidden = true;
      boutonAnalyser.className = 'bouton second';
      atelier.scrollIntoView({ block: 'start' });
    } catch { erreur.textContent = ILLISIBLE; }
  });
  const photo = bouton('Prendre la photo', prendrePhoto, zone.value ? 'bouton second' : 'bouton');
  const boutonAnalyser = h('button', { type: 'submit', classe: zone.value ? 'bouton' : 'bouton second' }, 'Analyser');
  let effacee = '';
  const effacer = bouton('Effacer la liste', () => {
    [zone.value, effacee] = [effacee, zone.value];
    erreur.textContent = '';
    etat.textContent = '';
    mettreEnAvant();
    if (!zone.value) effacer.textContent = 'Remettre la liste';
  }, 'bouton texte');
  // Le bouton plein est toujours la prochaine chose à faire : la photo d'abord, l'analyse ensuite.
  const mettreEnAvant = () => {
    const pret = zone.value.trim().length > 2;
    boutonAnalyser.className = pret ? 'bouton' : 'bouton second';
    photo.className = pret ? 'bouton second' : 'bouton';
    zone.rows = pret ? 9 : 4;
    if (zone.value) { effacee = ''; effacer.textContent = 'Effacer la liste'; }
    effacer.hidden = !zone.value && !effacee;
  };
  zone.addEventListener('input', mettreEnAvant);
  mettreEnAvant();

  const envoyer = (e) => {
    e.preventDefault();
    const texte = zone.value.trim();
    if (texte.length < 3) { erreur.textContent = 'Il me faut la liste d’ingrédients : prends-la en photo ou tape-la.'; return; }
    const produit = {
      quantite: '', image: '', marque: '', traces: [], labels: [], source: 'photo', ...existant,
      id: id ?? `photo-${Date.now()}`, nom: nom.value.trim() || 'Produit sans nom', texte, ingredients: [], corrige: true,
    };
    if (!stockage.garderFiche(produit)) { erreur.textContent = 'Ton téléphone refuse d’enregistrer : la mémoire est pleine.'; return; }
    aller(`#/produit/${produit.id}`);
  };

  afficher('Ingrédients',
    h('header', { classe: 'entete' }, h('h1', {}, 'La liste d’ingrédients'), h('p', {}, 'Approche-toi jusqu’à ce que les lettres soient grandes et nettes. La photo est lue sur ton téléphone et n’est envoyée nulle part.')),
    h('form', { classe: 'formulaire', onsubmit: envoyer }, photo, atelier, etat,
      h('label', { for: 'liste' }, existant?.texte ? 'La liste' : 'Ou tape la liste'), zone, effacer,
      h('label', { for: 'nom' }, 'Nom du produit (facultatif)'), nom, erreur,
      boutonAnalyser));
}

/* ---------- Historique ---------- */

function nommerJour(date) {
  const minuit = (d) => new Date(d).setHours(0, 0, 0, 0);
  const ecart = Math.round((minuit(Date.now()) - minuit(date)) / 86400000);
  if (ecart <= 1) return ecart === 1 ? 'Hier' : 'Aujourd’hui';
  return majuscule(new Date(date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }));
}

async function ecranHistorique(favoris) {
  const moi = passage;
  await attendreLexique();
  if (moi !== passage) return;
  const choix = stockage.lireChoix();
  const toutes = stockage.lireFiches();
  const fiches = favoris ? toutes.filter((f) => f.favori) : toutes;
  const onglet = (texte, chemin, actif) => h('a', { href: chemin, 'aria-current': actif ? 'page' : undefined }, texte);
  const jours = new Map();
  for (const { produit, date } of fiches) {
    const v = VERDICTS[aspect(analyser(produit, choix))];
    const type = Object.keys(VERDICTS).find((k) => VERDICTS[k] === v);
    const ligne = h('li', {}, h('a', { classe: 'ligne', href: `#/produit/${produit.id}` },
      h('span', { classe: `pastille ${type}` }, icone(v.icone)),
      h('span', { classe: 'ligne-texte' }, h('strong', {}, majuscule(produit.nom)), h('span', { classe: 'detail' }, [v.titre, produit.marque.toLowerCase() !== produit.nom.toLowerCase() && produit.marque].filter(Boolean).join(', ')))));
    const jour = nommerJour(date);
    jours.set(jour, [...(jours.get(jour) ?? []), ligne]);
  }
  const groupes = [...jours].map(([jour, lignes]) => h('section', { classe: 'jour' }, h('h2', {}, jour), h('ul', {}, lignes)));
  afficher(favoris ? 'Favoris' : 'Historique',
    h('header', { classe: 'entete' }, h('h1', {}, 'Mes produits')),
    h('nav', { classe: 'onglets', 'aria-label': 'Filtre' }, onglet('Tous', '#/historique', !favoris), onglet('Favoris', '#/favoris', favoris)),
    ...(groupes.length ? groupes : [message(favoris ? 'coeur' : 'scan', favoris ? 'Pas encore de favori' : 'Rien pour le moment', favoris ? 'Touche le cœur sur un produit pour le retrouver ici.' : 'Les produits que tu scannes arrivent ici.', bouton('Scanner un produit', () => aller('#/scan')))]),
    !favoris && groupes.length > 0 && bouton('Effacer l’historique', () => {
      if (confirm('Effacer tous les scans ? Tes favoris restent.')) { stockage.viderHistorique(); router(); }
    }, 'bouton texte'));
}

/* ---------- Mises à jour ---------- */

let installation = null;
let nouvelleVersion = false; // prête, mais on attend de ne rien faire perdre pour recharger

async function suivreMisesAJour() {
  if (!('serviceWorker' in navigator) || !window.isSecureContext) return;
  const dejaInstallee = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!dejaInstallee || nouvelleVersion) return;
    nouvelleVersion = true;
    const enTrainDEcrire = !stockage.lireChoix() || cheminActuel().startsWith('#/texte') || document.getElementById('code')?.value;
    if (!enTrainDEcrire) location.reload();
  });
  try {
    installation = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
    if (dejaInstallee) await installation.update();
  } catch { /* sans réseau, on garde la version du téléphone */ }
}

async function afficherVersion(el) {
  const noms = await globalThis.caches?.keys().catch(() => []) ?? [];
  const numero = Math.max(0, ...noms.map((n) => Number(/^meatless-(\d+)$/.exec(n)?.[1] ?? 0)));
  if (numero) el.textContent = `Version ${numero}`;
}

/* ---------- Navigation ---------- */

function router() {
  if (nouvelleVersion) { location.reload(); return; }
  passage += 1;
  annonce.textContent = '';
  scanner?.arreter();
  scanner = null;
  const [chemin, requete] = cheminActuel().slice(2).split('?');
  const [page, id] = chemin.split('/').map(decodeURIComponent);
  const premier = !stockage.lireChoix();
  barre.hidden = premier;
  if (premier) { ecranChoix(true); return; }
  const actif = requete === 'scan' ? 'scan' : { produit: 'historique', texte: 'scan', favoris: 'historique' }[page] ?? (page || 'scan');
  for (const lien of barre.querySelectorAll('a')) {
    if (lien.dataset.page === actif) lien.setAttribute('aria-current', 'page');
    else lien.removeAttribute('aria-current');
  }
  if (page === 'produit' && id) ecranProduit(id, requete === 'scan');
  else if (page === 'texte') ecranTexte(id);
  else if (page === 'historique' || page === 'favoris') ecranHistorique(page === 'favoris');
  else if (page === 'choix') ecranChoix(false);
  else ecranScan();
}

for (const lien of barre.querySelectorAll('a')) lien.prepend(icone(lien.dataset.icone));
addEventListener('popstate', () => { lireAdresse(); router(); });
addEventListener('hashchange', () => { if (location.hash) { lireAdresse(); router(); } });
document.addEventListener('click', (e) => {
  const lien = e.target.closest?.('a[href^="#/"]');
  if (!lien || e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault();
  aller(lien.getAttribute('href'));
});
document.addEventListener('visibilitychange', () => {
  const surScan = ['#/', '#/scan'].includes(cheminActuel());
  if (document.hidden) scanner?.arreter();
  else {
    installation?.update().catch(() => {});
    if (surScan && stockage.lireChoix()) router();
  }
});
chargerLexique(normaliser);
suivreMisesAJour();
navigator.storage?.persist?.().catch(() => {});
appliquerFond();
lireAdresse();
router();
