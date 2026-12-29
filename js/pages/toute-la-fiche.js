/*
 * toute-la-fiche.js
 * « Voir toute la fiche » d'une déposante (29 déc.) : ce qu'on lui doit, paiements, achats, vêtements, coordonnées.
 * Sur cette page, tout ce qui est écrit en bleu se touche pour être changé.
 */
const LANGUES = { fr: 'Français', en: 'English', he: 'עברית' };

/* la ligne sous « Paiements » : un mois en cours est normal (gris) ; un mois terminé pas payé est signalé (orange) */
function phrasePaiements(id) {
  if (resteDu(id) <= 0) return ['cours', 'Rien à payer'];
  const dus = resteDuParMois(id).map(([m]) => m),
    passes = dus.filter(m => m < moisActuel());
  if (passes.length > 1) return ['du', passes.length + ' mois pas payés'];
  if (passes.length) return ['du', majuscule(nomDuMois(passes[0])) + ' pas payée'];
  return ['cours', majuscule(nomDuMois(moisActuel())) + ' en cours'];
}

function pageTouteLaFiche(id) {
  const d = deposante(id);
  if (!d) return '<p>Introuvable.</p>';
  const du = resteDu(id),
    it = articlesDe(id),
    nb = e => it.filter(i => etatArticle(i) === e).length,
    achats = donnees.achats
      .filter(a => a.buyerId === id)
      .sort((a, b) => b.date.localeCompare(a.date)),
    [k, phrase] = phrasePaiements(id);
  const n = (x, un, plusieurs) => x + ' ' + (x > 1 ? plusieurs : un);
  const ligne = (cle, titre, sous, classe, montant) =>
    `<button type="button" class="row tfl" data-tf="${cle}"><span class="grow"><b>${titre}</b><br><span class="small pm-${classe}">${sous}</span></span>${montant ? `<span class="amt">${montant}</span>` : ''}${ICONES.chr}</button>`;
  const info = (cle, titre, v) =>
    `<button type="button" class="tfi" data-tc="${cle}"><span>${titre}</span><span class="tfv">${v ? echapperHtml(v) : 'Ajouter'}</span></button>`;
  return `<h1>${echapperHtml(d.prenom)} ${echapperHtml(d.nom)}</h1>
  <p class="mute tfs">${echapperHtml(d.code)} · <button class="lnk" data-tc="pays">${d.pays ? echapperHtml(d.pays) : 'Ajouter le pays'}</button> · <button class="lnk" data-tc="langue">${LANGUES[d.langue] || 'Français'}</button></p>
  <div class="blk tfdu"><div class="grow"><div class="duTitre"><span>On lui doit</span>${boutonOeil()}</div><div class="money">${montantAffiche(du)}</div></div>${du > 0 ? '<button class="btn" id="tfPayer">Payer</button>' : ''}</div>
  ${ligne('paiements', 'Paiements', phrase, k)}
  ${ligne('achats', 'Achats en boutique', achats.length ? 'Dernier le ' + dateCourte(achats[0].date) : 'Aucun achat', 'cours', achats.length ? montantAffiche(achats.reduce((s, a) => s + a.prix, 0)) : '')}
  ${ligne('vetements', 'Vêtements', [nb('boutique') + ' en boutique', n(nb('vendu'), 'vendu', 'vendus'), ...(nb('rendu') ? [n(nb('rendu'), 'rendu', 'rendus')] : [])].join(' · '), 'cours')}
  ${info('tel', 'Téléphone', d.tel)}
  ${info('email', 'E-mail', d.email)}`;
}

branchements.toute = r => {
  const id = vue.fiche,
    d = deposante(id);
  if (!d) return;
  const pay = r.querySelector('#tfPayer');
  if (pay)
    pay.onclick = () => (resteDuMoisPasses(id) > 0 ? popupPasPayee(d) : popupPayer(d, resteDu(id)));
  const faire = {
    paiements: () => popupPaiementsMois(id),
    achats: () => popupAchats(id),
    vetements: () => {
      const avant = historique[historique.length - 1];
      if (avant && avant.fiche === id && !avant.page) reculer();
      else allerA({ tab: vue.tab, fiche: id });
    },
  };
  r.querySelectorAll('[data-tf]').forEach(b => (b.onclick = faire[b.dataset.tf]));
  r.querySelectorAll('[data-tc]').forEach(b => (b.onclick = () => popupCoordonnee(d, b.dataset.tc)));
};

/* « Écrire un e-mail » ouvre toujours Gmail (29 déc.) : l'appli Gmail sur iPhone, le site Gmail ailleurs */
function lienGmail(adresse) {
  const a = encodeURIComponent(adresse),
    iphone =
      /iPhone|iPad|iPod/.test(navigator.userAgent) ||
      (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  return iphone
    ? `href="googlegmail:///co?to=${a}"`
    : `href="https://mail.google.com/mail/?view=cm&amp;fs=1&amp;to=${a}" target="_blank" rel="noopener"`;
}

/* changer une seule information : pays, langue, téléphone ou e-mail */
function popupCoordonnee(d, cle) {
  const titres = { pays: 'Pays', langue: 'Langue des e-mails', tel: 'Téléphone', email: 'E-mail' };
  const enregistrer = (v, close) => {
    d[cle] = v;
    enregistrerDonnees();
    close();
    afficher();
  };
  if (cle === 'langue')
    return ouvrirPopup(
      `<h2>${titres.langue}</h2>${Object.entries(LANGUES)
        .map(
          ([k, l]) =>
            `<button type="button" class="ffl${d.langue === k ? ' on' : ''}" role="radio" aria-checked="${d.langue === k}" data-l="${k}"><span class="ffcase" aria-hidden="true">✓</span><span>${l}</span></button>`,
        )
        .join('')}`,
      (p, close) =>
        p.querySelectorAll('[data-l]').forEach(b => (b.onclick = () => enregistrer(b.dataset.l, close))),
    );
  const type = { tel: 'tel', email: 'email', pays: 'text' }[cle],
    v = d[cle] || '';
  const lien =
    cle === 'tel' && v
      ? `<a class="lnk" href="tel:${echapperHtml(v.replace(/[^+\d]/g, ''))}">Appeler</a>`
      : cle === 'email' && v
        ? `<a class="lnk" ${lienGmail(v)}>Écrire un e-mail</a>`
        : '';
  ouvrirPopup(
    `<h2>${titres[cle]} ${dePrenom(d.prenom)}</h2>
    <input id="tcv" type="${type}" value="${echapperHtml(v)}" aria-label="${titres[cle]}" autocomplete="off"${cle === 'email' ? ' autocapitalize="off" spellcheck="false"' : ''}>
    <p class="cnxErr" id="tce" role="alert" hidden></p>
    <div class="btnrow" style="margin-top:16px"><button class="btn" id="ok">Enregistrer</button></div>
    ${lien ? `<div class="horsVente">${lien}</div>` : ''}`,
    (p, close) => {
      p.querySelector('#ok').onclick = () => {
        const n = p.querySelector('#tcv').value.trim();
        if (cle === 'email' && n && !/^\S+@\S+\.\S+$/.test(n)) {
          const e = p.querySelector('#tce');
          e.textContent = "Cet e-mail n'est pas complet.";
          e.hidden = false;
          return;
        }
        enregistrer(n, close);
      };
    },
  );
}
