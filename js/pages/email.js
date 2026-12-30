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
let apercuOuvert = false; /* « Voir plus » touché dans l'aperçu */
function apercuEmail() {
  const ventes = [['Sac Chanel noir', 900], ['Manteau Max Mara camel', 520], ['Robe Zadig & Voltaire', 410], ['Jupe Balenciaga noire', 350], ['Escarpins Louboutin', 320], ['Veste Sandro', 240], ['Blazer Maje', 210], ['Sac Longchamp', 190], ['Foulard Hermès soie', 180], ['Pull Isabel Marant', 160], ['Jean Acne Studios', 130], ['Chemise Equipment', 110], ['Ceinture Gucci', 100], ['Top Ba&sh', 80], ['Lunettes Dior', 60]].map(([libelle, part]) => ({ libelle, vendu: { part } })),
    c = contenuEmail({ prenom: 'Caroline', langue: 'fr' }, moisPrecedent(), { ventes, part: 3960, achats: 160, aPayer: 3800, reste: 3 }, apercuOuvert);
  return `<p class="small mute" style="padding:0 18px">Objet : ${echapperHtml(c.objet)}</p>${c.html}`;
}
branchements.email = r => {
  const t = texteEmail(),
    pv = r.querySelector('#prev');
  apercuOuvert = false;
  pv.innerHTML = apercuEmail();
  pv.onclick = e => {
    if (!e.target.closest('[data-voirplus]')) return;
    apercuOuvert = true;
    pv.innerHTML = apercuEmail();
  };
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
