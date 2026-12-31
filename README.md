# Meatless

Appli web qui scanne un aliment, un cosmétique ou un produit ménager et dit s'il contient ce que tu ne manges pas.
Elle marche sur iPhone et Android, sans store et sans compte. Les choix et l'historique restent sur le téléphone.

## L'essayer sur un ordinateur

Avec Node.js, depuis ce dossier :

```
node outils/serveur.mjs
```

Puis ouvrir http://localhost:8123. Sur un téléphone, il faut une adresse en https, sinon la caméra est bloquée.

## Vérifier l'analyse

```
node --test test/analyse.test.mjs
```

## Les fichiers

- `js/regles.js` : les mots à reconnaître, les additifs et les profils. C'est ici qu'on ajoute un ingrédient.
- `js/cosmetique.js` : la même chose pour les cosmétiques et les produits ménagers (noms latins et anglais).
- `js/analyse.js` : découpe la liste et décide vert, rouge ou orange.
- `js/produits.js` : cherche le produit dans Open Food Facts, Open Beauty Facts et Open Products Facts.
- `js/scanner.js` et `js/lecture.js` : lecture du code-barres et de la photo, sur le téléphone.
- `js/stockage.js` : choix, historique et favoris, gardés sur le téléphone.
- `sw.js` : ouverture sans réseau. **Changer `VERSION` à chaque mise en ligne.**
- `vendor/` : zxing-wasm, Tesseract.js et la police Bricolage Grotesque, avec leurs licences.

## À savoir

- Les données viennent d'[Open Food Facts](https://fr.openfoodfacts.org) (licence ODbL), une base remplie par des bénévoles.
- La base limite le nombre de recherches par minute.
- L'appli n'est pas prévue pour les allergies.
- Pour les cosmétiques, elle regarde les ingrédients, pas les tests sur les animaux ni la composition du parfum.
- Beaucoup de produits ménagers n'ont pas de liste d'ingrédients dans la base.

## Traduction

`js/traduction.js` affiche en français les étiquettes en anglais, allemand, espagnol, italien, néerlandais, portugais et polonais, et les noms latins courants des cosmétiques. Le lexique `vendor/traduction/ingredients-1.json` vient d’Open Food Facts (licence ODbL), complété à la main. Changer le numéro du fichier quand on le modifie.
