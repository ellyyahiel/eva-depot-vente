/*
 * reglages.js
 * Pop-up Réglages : sauvegarde Excel, taille du texte, e-mail mensuel, effacer les exemples.
 */

/* ---------- Réglages ---------- */
function popupReglages() {
  const nC = listeCopies().length;
  ouvrirPopup(
    `<h2>Réglages</h2>
  <div class="rgt">Mes données</div>
  <div class="rgb">
    <button class="rgr" id="sx">${ICONES.dl}<span class="grow"><span>Sauvegarder en Excel</span><span class="rgs">dernière copie : ${donnees.lastSave ? echapperHtml(donnees.lastSave) : 'jamais'}</span></span></button>
    <button class="rgr" id="vx">${ICONES.xlf}<span class="grow"><span>Voir les Excel sauvegardés</span><span class="rgs">${nC ? nC + (nC > 1 ? ' copies' : ' copie') : 'aucune copie'}</span></span>${ICONES.chr}</button>
  </div>
  <div class="rgt">Affichage</div>
  <div class="rgb"><div class="rgr">${ICONES.aa}<span class="grow">Taille du texte</span></div>
    <div class="seg" id="fsz">${[
      [16, 'Normal'],
      [18, 'Grand'],
      [21, 'Très grand'],
    ]
      .map(
        ([v, l]) =>
          `<button data-v="${v}" class="${donnees.settings.fs === v ? 'on' : ''}">${l}</button>`,
      )
      .join('')}</div></div>
  <div class="rgt">Boutique</div>
  <div class="rgb">
    <button class="rgr" id="em">${ICONES.mail}<span class="grow">E-mail mensuel et signature</span>${ICONES.chr}</button>
    <div class="rgr">${ICONES.print}<span class="grow"><span>Imprimante et étiquettes</span><span class="rgs">bientôt</span></span></div>
  </div>
  ${donnees.exemple ? `<button class="lnk rgwipe" id="wipe">${ICONES.undo}<span>Effacer les données d'exemple</span></button>` : ''}`,
    (p, close) => {
      p.querySelectorAll('#fsz button').forEach(
        b =>
          (b.onclick = () => {
            donnees.settings.fs = +b.dataset.v;
            enregistrerDonnees();
            afficher();
            p.querySelectorAll('#fsz button').forEach(x => x.classList.toggle('on', x === b));
          }),
      );
      p.querySelector('#sx').onclick = () => {
        close();
        exporterExcel();
      };
      p.querySelector('#vx').onclick = () => {
        close();
        allerA({ tab: vue.tab, page: 'copies' });
      };
      p.querySelector('#em').onclick = () => {
        close();
        allerA({ tab: vue.tab, page: 'email' });
      };
      const w = p.querySelector('#wipe');
      if (w)
        w.onclick = () => {
          w.outerHTML =
            '<span>Sûre ? </span><button class="lnk" id="wipe2" style="color:var(--red)">Oui, tout effacer</button>';
          p.querySelector('#wipe2').onclick = () => {
            const st = donnees.settings;
            donnees = {
              deps: [],
              items: [],
              achats: [],
              paiements: [],
              settings: st,
              hide: false,
              lastSave: null,
              exemple: false,
            };
            copiesExcel = copiesExcel.filter(c => !c.exemple);
            enregistrerCopies();
            enregistrerDonnees();
            close();
            allerA({ tab: 'deps' });
          };
        };
    },
    true,
  );
}
