/*
 * fin-de-mois.js
 * Onglet « Fin de mois » (29 déc.) : la liste de ce qu'il y a à faire, une ligne par catégorie.
 */
const CATEGORIES_FIN_DE_MOIS = [
  ['paiements', 'Paiements'],
  ['envoi', 'E-mails'],
  ['bilan', 'Bilan du mois'],
  ['copies', 'Copie Excel du mois'],
];
function pageFinDeMois() {
  return `<h1>Fin de mois</h1>
  ${CATEGORIES_FIN_DE_MOIS.map(([page, nom]) => `<button type="button" class="fdm" data-cat="${page}"><span>${nom}</span>${ICONES.chr}</button>`).join('')}`;
}
branchements.pay = r => {
  r.querySelectorAll('[data-cat]').forEach(
    b => (b.onclick = () => allerA({ tab: 'pay', page: b.dataset.cat })),
  );
};
