# Eva · Dépôt-vente — Cahier des charges

À relire avant chaque modification de l'appli.

## 1. Pour qui

- L'appli est faite pour Eva (environ 65 ans). Tout doit rester simple, grand et très lisible.
- Boutons larges (au moins 44 px de haut), texte de 15 px minimum, contrastes forts.
- Toute action qu'on ne peut pas défaire (annuler une valise, supprimer un achat, modifier un prix estimé…) demande une confirmation.

## 2. Un seul affichage, le nôtre, sur tous les téléphones

**Règle : c'est nous qui décidons de l'affichage, dans l'appli. Il ne doit jamais y avoir d'affichage différent selon le téléphone (iPhone, Android, ordinateur).**

Concrètement :

- **Pas de liste déroulante du téléphone.** Les menus de choix (Trier, Photos / Liste, Afficher, choix de la déposante, langue…) sont des menus dessinés par l'appli, sur le modèle du bouton « Tout » de la page Articles.
- **Pas de calendrier du téléphone.** Le choix d'une date se fait avec le calendrier de l'appli.
- **Pas de fenêtre d'alerte du téléphone** (« alert », « confirm »). Les confirmations sont des pop-ups de l'appli.
- **Même police partout** : Inter, chargée par l'appli.
- Toute nouvelle page ou tout nouveau bouton suit cette règle dès sa création.

Seules exceptions, imposées par les téléphones pour des raisons de sécurité : l'appareil photo, le choix de photos ou de dossiers dans la galerie, et le clavier. L'appli ouvre ces écrans, mais c'est le téléphone qui les affiche.

## 3. Données d'exemple

- Tant qu'Eva n'a rien enregistré, l'appli montre les mêmes exemples que Figma (Caroline Sportes, Aurélie Martin, Martine Cohen, Sarah Lévy et leurs articles), pour qu'on s'y retrouve.
- Les étiquettes à imprimer s'affichent en liste, une par ligne (code, vêtement, prix de vente), comme un tableau. Plus d'étiquettes kraft.

## 4. Figma est le modèle (depuis le 13 décembre, 17 h 40)

- Le fichier Figma « Eva · Squelette de l'appli » est le modèle de l'appli.
- On dessine et on modifie d'abord dans Figma ; quand on le demande, Claude met l'appli à jour d'après Figma.
- Si quelque chose change directement dans l'appli, Figma est mis à jour aussi, pour que les deux restent identiques.
- **Méthode de mise à jour obligatoire** : à chaque mise à jour de l'appli d'après Figma, Claude compare chaque écran de l'appli à son écran Figma, côte à côte, en images, texte par texte et espacement par espacement, et corrige jusqu'à ce qu'ils soient identiques. Eva et sa fille n'ont pas à vérifier les détails elles-mêmes.
- Chaque écran est construit en frames imbriquées (pas de rectangles), avec mise en page automatique quand c'est possible, pour pouvoir déplacer et ajouter des cases.
- Les menus ouverts (Trier, filtres, calendrier…) ont aussi leur écran dans Figma.
- Les propositions non retenues sont rangées à part, loin des écrans de l'appli.
- Tout bouton, case ou menu qui revient sur plusieurs écrans est un composant de la page Composants, relié à chaque écran : un changement sur le composant change tous les écrans.
- **Quand un bouton change quand on clique dessus, ses deux états (ou plus) sont dans les composants, côte à côte dans le même composant, pour pouvoir les modifier tous les deux.** Exemples : Select / Terminé, menu fermé / ouvert, case cochée / pas cochée, œil visible / masqué, liste / mosaïque, option choisie / pas choisie.
- Les écrans sont reliés entre eux en mode prototype : chaque bouton mène à l'écran qui correspond.

## 5. Mises à jour

**Règle : quand on modifie quelque chose dans l'appli, on le modifie aussi dans Figma, dans la même mise à jour. Une modification n'est pas terminée tant que Figma n'est pas à jour.**

Chaque modification va au même moment :

1. dans l'appli publiée sur GitHub (celle du téléphone), avec la mise à jour du fichier `sw.js` pour que le téléphone la reçoive ;
2. dans la copie de l'appli sur Claude ;
3. dans Figma : chaque écran touché est refait d'après l'appli, et chaque nouvel écran ou menu ouvert est ajouté.

Les anciennes versions d'écrans ne sont jamais supprimées sans l'accord d'Eva : elles sont rangées à part dans Figma.

## 6. Règles de calcul

- Prix estimé : le prix convenu avec la déposante.
- Estimation d'échange : 50 % du prix estimé (toutes les déposantes sont à 50 %).
- Prix de vente : le prix auquel l'article est vendu en boutique. C'est lui qui est imprimé sur les étiquettes.
- Part de la déposante : 50 % du prix estimé. « Vous toucherez » = prix de vente − part de la déposante.
- Dans l'export Excel, la colonne « Estimated Purchase Price » reste vide.
