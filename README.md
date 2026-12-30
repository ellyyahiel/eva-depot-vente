# Eva · Dépôt-vente

Appli web (installable sur iPhone et ordinateur) pour référencer les vêtements d'un dépôt-vente de seconde main.
Aucune donnée personnelle n'est stockée dans ce dossier : seulement le code de l'appli.

## Comment le dossier est rangé

```
index.html            la page de l'appli (la structure : en-tête, contenu, barre d'onglets)
css/style.css         toute l'apparence : couleurs, polices, boutons, pop-ups
images/logo.png       le logo Eva
js/                   le fonctionnement, un fichier par sujet
  outils.js             petits outils (dates, montants en ₪, texte)
  icones.js             les icônes (même famille : trait brun fin)
  donnees.js            où sont gardées les données (dans l'appareil) + exemples
  calculs.js            les calculs d'argent (part = prix estimé ÷ 1,18 × 50 %)
  navigation.js         passer d'une page à l'autre, pop-ups, listes déroulantes
  excel.js              fabrication des fichiers Excel, identiques à ceux d'Eva
  pdf.js                fiche d'une cliente en PDF (non modifiable), sauvegarde PDF
  import.js             importer les Excel déjà faits par Eva
  synchro.js            partage des données entre téléphone et ordinateur (Supabase)
  retour.js             glisser vers la droite = page précédente
  demarrage.js          lance l'appli (chargé en dernier)
  pages/                une page ou une pop-up par fichier
    deposantes.js         accueil : liste des déposantes
    fiche.js              fiche d'une déposante
    toute-la-fiche.js     « Voir toute la fiche » : ce qu'on lui doit, paiements, achats, coordonnées
    achats.js             achats en boutique
    articles.js           onglet Articles, filtres, ventes du mois
    vendre.js             pop-up Vendre
    ajouter.js            « Ajouter des articles » (valise, relecture), ouvert depuis Articles
    reverser.js           page Paiements (dans Fin de mois)
    bilan.js              Bilan du mois (dans Fin de mois)
    paiements-mois.js     paiements d'une déposante, mois par mois
    reglages.js           pop-up Réglages
    copies-excel.js       Excel sauvegardés
    email.js              e-mail mensuel
    envoi-emails.js       Fin de mois, E-mails : choisir à qui envoyer, relire, confirmer
    envoi-gmail.js        l'envoi lui-même, par la fonction Supabase « emails »
    corbeille.js          la Corbeille : ce qui est supprimé y reste 30 jours, « Remettre »
    connexion.js          écran de connexion (une fois par appareil)
sw.js                 garde l'appli dans le téléphone : elle s'ouvre tout de suite, même sans internet
manifest.webmanifest  nom et icône quand on l'installe sur l'écran d'accueil
supabase/functions/   la fonction « emails » : envoie avec le compte Google d'Eva (les clés sont dans Supabase, pas ici)
                      la fonction « excel » : chaque nuit, met à jour le fichier Excel dans le Drive d'Eva.
                      Après un changement de js/excel.js : lancer supabase/functions/excel/preparer.py, puis redéployer
gmail.html            page affichée après « Relier Gmail »
docs/                 cahier des charges, ancienne maquette, création de la base Supabase
```

## Pour modifier

- Une couleur : en haut de `css/style.css` (variables `--ink`, `--terra`, `--saf`…).
- Un calcul : `js/calculs.js`.
- La base partagée : `js/synchro.js` (adresse et clé publique en haut du fichier).
- Un texte d'une page : le fichier de la page dans `js/pages/`.
- Après chaque changement, augmenter le numéro dans `sw.js` (`eva-v84` → `eva-v85`) pour que les téléphones prennent la nouvelle version.

Les fichiers `js/` sont chargés dans l'ordre écrit en bas de `index.html` : ils partagent les mêmes noms (par exemple `donnees`, `afficher()`), donc l'ordre compte.
