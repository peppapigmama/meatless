// Ce que veulent dire les codes E que l'appli peut signaler. Les autres sont sans rapport avec les animaux.
import { normaliser } from './analyse.js';

const EMULSIFIANT = 'aide l’eau et le gras à se mélanger';
const GOUT = 'renforce le goût';
const NOMS = {
  e120: ['carmin', 'colorant rouge tiré de la cochenille, un insecte'],
  e161g: ['canthaxanthine', 'colorant orange'],
  e304: ['esters de vitamine C et d’acides gras', 'évite que le gras rancisse'],
  e322: ['lécithine', EMULSIFIANT],
  e422: ['glycérol, ou glycérine', 'garde le produit moelleux'],
  e430: ['stéarate de polyoxyéthylène', EMULSIFIANT],
  e431: ['stéarate de polyoxyéthylène', EMULSIFIANT],
  e432: ['polysorbate 20', EMULSIFIANT],
  e433: ['polysorbate 80', EMULSIFIANT],
  e434: ['polysorbate 40', EMULSIFIANT],
  e435: ['polysorbate 60', EMULSIFIANT],
  e436: ['polysorbate 65', EMULSIFIANT],
  e441: ['gélatine', 'gélifie, fabriquée avec de la peau et des os'],
  e470: ['sels d’acides gras', 'évite que la poudre colle'],
  e471: ['mono- et diglycérides d’acides gras', EMULSIFIANT],
  e472: ['esters de mono- et diglycérides d’acides gras', EMULSIFIANT],
  e473: ['esters de sucre et d’acides gras', EMULSIFIANT],
  e474: ['sucroglycérides', EMULSIFIANT],
  e475: ['esters de polyglycérol et d’acides gras', EMULSIFIANT],
  e476: ['polyricinoléate de polyglycérol', 'rend le chocolat plus fluide'],
  e477: ['esters de propylène glycol et d’acides gras', EMULSIFIANT],
  e481: ['stéaroyl-lactylate de sodium', 'rend la mie de pain plus souple'],
  e482: ['stéaroyl-lactylate de calcium', 'rend la mie de pain plus souple'],
  e483: ['tartrate de stéaryle', 'améliore la pâte à pain'],
  e491: ['monostéarate de sorbitane', EMULSIFIANT],
  e492: ['tristéarate de sorbitane', EMULSIFIANT],
  e493: ['monolaurate de sorbitane', EMULSIFIANT],
  e494: ['mono-oléate de sorbitane', EMULSIFIANT],
  e495: ['monopalmitate de sorbitane', EMULSIFIANT],
  e542: ['phosphate d’os', 'évite que la poudre colle, fabriqué avec des os'],
  e570: ['acides gras, dont l’acide stéarique', 'évite que la poudre colle'],
  e572: ['stéarate de magnésium', 'évite que la poudre colle'],
  e626: ['acide guanylique', GOUT],
  e627: ['guanylate disodique', GOUT],
  e628: ['guanylate dipotassique', GOUT],
  e629: ['guanylate de calcium', GOUT],
  e630: ['acide inosinique', GOUT],
  e631: ['inosinate disodique', GOUT],
  e632: ['inosinate dipotassique', GOUT],
  e633: ['inosinate de calcium', GOUT],
  e634: ['ribonucléotides de calcium', GOUT],
  e635: ['ribonucléotides disodiques', GOUT],
  e640: ['glycine', GOUT],
  e901: ['cire d’abeille', 'fait briller et protège'],
  e904: ['gomme-laque, ou shellac', 'fait briller, tirée d’un insecte'],
  e910: ['L-cystéine', 'assouplit la pâte à pain'],
  e913: ['lanoline', 'fait briller, tirée de la laine de mouton'],
  e920: ['L-cystéine', 'assouplit la pâte à pain'],
  e921: ['L-cystine', 'assouplit la pâte à pain'],
  e966: ['lactitol', 'édulcorant fait à partir du lait'],
  e1105: ['lysozyme', 'conservateur tiré du blanc d’œuf'],
  e1510: ['éthanol', 'alcool'],
};

/** Codes E écrits dans ces ingrédients, avec leur nom et leur rôle : [{ code: 'E471', nom, role }]. */
export function expliquerCodes(ingredients) {
  const vus = new Map();
  for (const [, code] of normaliser(ingredients.join(', ')).matchAll(/\b(e\d{3,4}[a-g]?)\b/g)) {
    const infos = NOMS[code] ?? NOMS[code.replace(/[a-g]$/, '')];
    if (infos && !vus.has(code)) vus.set(code, { code: code.replace('e', 'E'), nom: infos[0], role: infos[1] });
  }
  return [...vus.values()];
}
