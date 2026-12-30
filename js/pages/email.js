/*
 * email.js
 * L'e-mail mensuel envoyé aux déposantes : textes modifiables et aperçu.
 */

/* ---------- E-mail mensuel (textes modifiables) ---------- */
const EMAIL_PAR_DEFAUT = {
  objet: 'Eva Circular Luxury – Vos ventes de [mois]',
  bonjour: 'Bonjour [prénom],',
  fin: 'Merci pour votre confiance,',
  sign: 'Eva',
};
function texteEmail() {
  donnees.settings.email = donnees.settings.email || {
    ...EMAIL_PAR_DEFAUT,
    sign: donnees.settings.sign || 'Eva',
  };
  return donnees.settings.email;
}
function pageEmail() {
  const t = texteEmail();
  const f = (k, l) => `<label for="e_${k}">${l}</label><input id="e_${k}" data-k="${k}" value="${echapperHtml(t[k])}">`;
  return `<h1>E-mail mensuel</h1>
  <p class="small mute" style="margin-top:-8px">[prénom] et [mois] sont remplacés automatiquement pour chaque déposante.</p>
  ${f('objet', 'Objet')}${f('bonjour', 'Salutation')}${f('fin', 'Phrase de fin')}${f('sign', 'Signature')}
  <h2>Aperçu</h2>
  <div id="prev" class="mailcadre"></div>
  <p style="text-align:center;margin-top:14px"><button class="lnk" id="reset">Remettre les textes d'origine</button></p>`;
}
/* aperçu avec un exemple : le même dessin que le vrai e-mail */
function apercuEmail() {
  const vente = (libelle, part) => ({ libelle, vendu: { part } }),
    c = contenuEmail({ prenom: 'Caroline', langue: 'fr' }, moisPrecedent(), {
      ventes: [vente('Jupe Balenciaga noire', 250), vente('Foulard Hermès soie', 64), vente('Robe Zadig & Voltaire', 144)],
      part: 458,
      achats: 160,
      aPayer: 298,
      reste: 3,
    });
  return `<p class="small mute" style="padding:0 18px">Objet : ${echapperHtml(c.objet)}</p>${c.html}`;
}
branchements.email = r => {
  const t = texteEmail(),
    pv = r.querySelector('#prev');
  pv.innerHTML = apercuEmail();
  r.querySelectorAll('[data-k]').forEach(
    i =>
      (i.oninput = () => {
        t[i.dataset.k] = i.value;
        if (i.dataset.k === 'sign') donnees.settings.sign = i.value;
        enregistrerDonnees();
        pv.innerHTML = apercuEmail();
      }),
  );
  r.querySelector('#reset').onclick = () => {
    donnees.settings.email = { ...EMAIL_PAR_DEFAUT };
    enregistrerDonnees();
    afficher();
  };
};
