/*
 * email.js
 * L'e-mail mensuel envoyé aux déposantes : textes modifiables et aperçu.
 */

/* ---------- E-mail mensuel (textes modifiables) ---------- */
const EMAIL_PAR_DEFAUT = {
  objet: 'Eva Circular Luxury – Vos ventes de [mois]',
  bonjour: 'Bonjour [prénom],',
  intro: 'Voici le récapitulatif de vos ventes du mois de [mois] chez Eva Circular Luxury.',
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
  const f = (k, l, area) =>
    `<label for="e_${k}">${l}</label>${area ? `<textarea id="e_${k}" data-k="${k}" style="min-height:90px">${echapperHtml(t[k])}</textarea>` : `<input id="e_${k}" data-k="${k}" value="${echapperHtml(t[k])}">`}`;
  return `<h1>E-mail mensuel</h1>
  <p class="small mute" style="margin-top:-8px">[prénom] et [mois] sont remplacés automatiquement pour chaque déposante.</p>
  ${f('objet', 'Objet')}${f('bonjour', 'Salutation')}${f('intro', "Phrase d'introduction", 1)}${f('fin', 'Phrase de fin')}${f('sign', 'Signature')}
  <h2>Aperçu</h2>
  <div class="blk" id="prev"></div>
  <p style="text-align:center;margin-top:14px"><button class="lnk" id="reset">Remettre les textes d'origine</button></p>`;
}
function apercuEmail() {
  const t = texteEmail(),
    rep = s =>
      echapperHtml(s)
        .replace(/\[prénom\]/g, 'Caroline')
        .replace(/\[mois\]/g, 'novembre');
  return `<div class="small mute">Objet : ${rep(t.objet)}</div><div style="background:#000;margin:10px -18px;padding:10px;text-align:center"><img src="${document.querySelector('.logo').src}" alt="" style="width:56px;height:56px"></div>
  <p>${rep(t.bonjour)}</p><p>${rep(t.intro)}</p><p style="font-weight:600;margin-bottom:4px">Vendu en novembre</p>
  <div class="kv"><span>Jupe Balenciaga noire</span><span class="nw">590 ₪</span></div><div class="kv"><span>Foulard Hermès soie</span><span class="nw">150 ₪</span></div>
  <div class="kv" style="border-top:1px solid var(--line);margin-top:6px;padding-top:8px;font-weight:700"><span>À vous reverser</span><span class="nw">…</span></div>
  <p>${rep(t.fin)}<br>${rep(t.sign)}</p>`;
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
