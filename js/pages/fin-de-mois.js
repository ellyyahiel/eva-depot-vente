/*
 * fin-de-mois.js
 * Onglet « Fin de mois » (29 déc.) : la liste de ce qu'il y a à faire, une ligne par catégorie.
 */
const CATEGORIES_FIN_DE_MOIS = [
  ['paiements', 'Paiements'],
  ['emails', 'E-mails'],
  ['bilan', 'Bilan du mois'],
  ['copies', 'Copie Excel du mois'],
];
function pageFinDeMois() {
  const d = new Date(),
    mois = NOMS_MOIS[d.getMonth()];
  return `<h1>Fin de mois</h1>
  <p class="fdmois">${mois[0].toUpperCase() + mois.slice(1)} ${d.getFullYear()}</p>
  ${CATEGORIES_FIN_DE_MOIS.map(([page, nom]) => `<button type="button" class="fdm" data-cat="${page}"><span>${nom}</span>${ICONES.chr}</button>`).join('')}`;
}
branchements.pay = r => {
  r.querySelectorAll('[data-cat]').forEach(
    b => (b.onclick = () => allerA({ tab: 'pay', page: b.dataset.cat })),
  );
};
