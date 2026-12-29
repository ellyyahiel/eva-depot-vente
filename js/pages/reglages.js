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
    <button class="rgr" id="sx">${ICONES.dl}<span class="grow"><span>Sauvegarder en Excel ou PDF</span><span class="rgs">dernière copie : ${echapperHtml(texteDerniereCopie())}</span></span></button>
    <button class="rgr" id="vx">${ICONES.xlf}<span class="grow"><span>Voir les Excel sauvegardés</span><span class="rgs">${nC ? nC + (nC > 1 ? ' copies' : ' copie') : 'aucune copie'}</span></span>${ICONES.chr}</button>
    <label class="rgr" id="ix">${ICONES.importer}<span class="grow"><span>Importer des Excel</span><span class="rgs">les fichiers déjà faits pour ses déposantes</span></span>${ICONES.chr}<input type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" multiple hidden></label>
    <button class="rgr" id="cx">${ICONES.corbeille}<span class="grow"><span>Corbeille</span><span class="rgs">${(() => {
      const k = (donnees.corbeille || []).length;
      return k ? k + (k > 1 ? ' éléments' : ' élément') + ' · gardés 30 jours' : 'vide';
    })()}</span></span>${ICONES.chr}</button>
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
  ${
    estConnectee()
      ? `<div class="rgt">Compte</div>
  <div class="rgb">
    <div class="rgr">${ICONES.compte}<span class="grow"><span>${echapperHtml(emailConnecte())}</span><span class="rgs" id="syncTxt">${echapperHtml(phraseSynchro())}</span></span></div>
    <button class="rgr" id="chMdp">${ICONES.cadenas}<span class="grow">Changer mon mot de passe</span></button>
    <button class="rgr" id="logout">${ICONES.sortie}<span class="grow">Se déconnecter</span></button>
  </div>`
      : ''
  }
  ${donnees.exemple ? `<button class="lnk rgwipe" id="wipe"><span>Effacer les données d'exemple</span></button>` : ''}`,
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
        popupSauvegarder();
      };
      const ix = p.querySelector('#ix input');
      ix.onchange = () => {
        const f = [...ix.files];
        close();
        if (f.length) importerExcel(f);
      };
      p.querySelector('#vx').onclick = () => {
        close();
        allerA({ tab: vue.tab, page: 'copies' });
      };
      p.querySelector('#cx').onclick = () => {
        close();
        allerA({ tab: vue.tab, page: 'corbeille' });
      };
      p.querySelector('#em').onclick = () => {
        close();
        allerA({ tab: vue.tab, page: 'email' });
      };
      const cm = p.querySelector('#chMdp');
      if (cm)
        cm.onclick = () => {
          close();
          popupMotDePasse();
        };
      const lo = p.querySelector('#logout');
      if (lo)
        lo.onclick = () => {
          close();
          ouvrirPopup(
            `<h2>Se déconnecter ?</h2><p>Sur cet appareil, il faudra retaper l'e-mail et le mot de passe pour revenir. Les données restent enregistrées.</p>
            <div class="big2"><button class="btn" id="no">Non, je reste connectée</button><button class="btn ghost" id="yes">Oui, me déconnecter</button></div>`,
            (q, fermer) => {
              q.querySelector('#no').onclick = fermer;
              q.querySelector('#yes').onclick = async () => {
                fermer();
                await seDeconnecter();
                pageConnexion();
              };
            },
          );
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

/* « Sauvegarder » : Excel (comme ses fichiers) ou PDF (toutes les fiches, non modifiable) */
function popupSauvegarder() {
  preparerPdf().catch(() => {});
  const b = 'class="btn" style="margin:0;width:100%;max-width:320px"',
    g = 'class="btn ghost" style="margin:0;width:100%;max-width:320px"';
  ouvrirPopup(
    `<h2>Sauvegarder</h2>
  <div class="big2"><button ${b} id="svXl">Excel</button><button ${g} id="svPdf">PDF (non modifiable)</button></div>`,
    (p, close) => {
      p.querySelector('#svXl').onclick = () => {
        close();
        exporterExcel();
      };
      p.querySelector('#svPdf').onclick = () => {
        close();
        sauvegarderPdf();
      };
    },
  );
}
