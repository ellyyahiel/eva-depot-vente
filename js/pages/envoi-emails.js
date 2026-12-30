/*
 * envoi-emails.js
 * Fin de mois → E-mails (30 déc.) : ouvre directement la liste des personnes à qui envoyer, avec « Changer le texte » en haut.
 * Celles qui ont vendu dans le mois sont déjà cochées. Chacune reçoit son propre e-mail, sans voir les autres.
 * d.envois = { '2026-11': '2026-12-01' } : le récapitulatif d'un mois déjà envoyé, et quand.
 * L'envoi lui-même n'est pas encore branché (compte Google d'Eva) : rien ne part d'ici pour l'instant.
 */

/* ---------- le contenu de l'e-mail d'une personne ---------- */
/* les textes modifiables sont ceux du français ; l'anglais et l'hébreu ont leurs propres textes */
const EMAIL_MOTS = {
  fr: { titre: 'Vos ventes du mois|de [mois]', resume: 'Résumé des ventes', solde: "Solde de l'année d'avant", total: 'Total', achats: 'Vos achats en boutique', touche: 'Pour le mois de [mois],|vous touchez', regler: 'Pour le mois de [mois],|il vous reste à régler', rien: 'Rien de vendu en [mois].', reste: n => `Il vous reste ${n} pièce${n > 1 ? 's' : ''} en boutique.`, voir: 'Voir', vendues: n => `${n} pièce${n > 1 ? 's' : ''} vendue${n > 1 ? 's' : ''}`, tout: 'Voir plus', pdf: 'Télécharger le PDF de mes ventes' },
  en: { objet: 'Eva Circular Luxury – Your sales in [mois]', bonjour: 'Hello [prénom],', fin: 'Thank you for your trust,', titre: 'Your sales|in [mois]', resume: 'Sales summary', solde: "Last year's balance", total: 'Total', achats: 'Your purchases in the shop', touche: 'For [mois],|you receive', regler: 'For [mois],|you have left to pay', rien: 'Nothing sold in [mois].', reste: n => `You have ${n} item${n > 1 ? 's' : ''} left in the shop.`, voir: 'View', vendues: n => `${n} item${n > 1 ? 's' : ''} sold`, tout: 'View more', pdf: 'Download the PDF of my sales' },
  he: { objet: 'Eva Circular Luxury – המכירות שלך בחודש [mois]', bonjour: 'שלום [prénom],', fin: 'תודה על האמון,', titre: 'המכירות שלך|בחודש [mois]', resume: 'סיכום המכירות', solde: 'יתרה מהשנה הקודמת', total: 'סה״כ', achats: 'הקניות שלך בחנות', touche: 'עבור חודש [mois]|מגיע לך', regler: 'עבור חודש [mois]|נותר לך לשלם', rien: 'לא נמכרו פריטים בחודש [mois].', reste: n => `פריטים שנותרו בחנות: ${n}.`, voir: 'לצפייה', vendues: n => (n > 1 ? `${n} פריטים נמכרו` : 'פריט אחד נמכר'), tout: 'לעוד מכירות', pdf: 'להורדת PDF של המכירות שלי' },
};
function nomMoisLangue(mois, langue) {
  const [y, k] = mois.split('-').map(Number);
  return langue === 'fr' ? NOMS_MOIS[k - 1] : new Date(y, k - 1, 15).toLocaleDateString(langue === 'he' ? 'he-IL' : 'en-GB', { month: 'long' });
}
/* ce qu'elle a vendu ce mois-là. À côté de chaque pièce : sa part, pour que la somme fasse bien le total
   (jamais le prix de vente en boutique). */
function recapDuMois(id, mois) {
  const x = repartitionPaiements(id).mois.find(m => m.mois === mois);
  return {
    ventes: articlesDe(id).filter(i => i.vendu && i.vendu.date.slice(0, 7) === mois),
    part: x ? x.du : 0,
    achats: x ? x.achats : 0,
    aPayer: x ? x.du - x.achats : 0,
    reste: articlesDe(id).filter(i => etatArticle(i) === 'boutique').length,
  };
}
/* tout = la version ouverte par « Voir plus » : le même mail, avec toutes les pièces */
function contenuEmail(d, mois, exemple, tout) {
  const langue = EMAIL_MOTS[d.langue] ? d.langue : 'fr',
    M = EMAIL_MOTS[langue],
    t = langue === 'fr' ? texteEmail() : { ...M, sign: texteEmail().sign },
    nom = nomMoisLangue(mois, langue),
    rep = s =>
      (langue === 'fr' && /^[ao]/.test(nom) ? s.replace(/\bde \[mois\]/g, "d'[mois]") : s)
        .replace(/\[prénom\]/g, d.prenom)
        .replace(/\[mois\]/g, nom),
    h = s => echapperHtml(rep(s)).replace(/\|/g, '<br>');
  return { objet: rep(t.objet), html: dessinEmail(M, t, h, { ...(exemple || recapDuMois(d.id, mois)), tout }, langue === 'he') };
}
/* le dessin choisi le 30 déc. : logo ; photo avec le titre ; la liste sur blanc ; l'addition sur une bande brune ;
   deux liens. Le tout dans un cadre blanc arrondi (8px) ; la signature en blanc dessous, sur le fond dégradé : beige en haut, brun très foncé en bas. Les styles sont dans le texte même, car une boîte mail ne lit pas les fichiers de style. */
function dessinEmail(M, t, h, r, hebreu) {
  const fin = hebreu ? 'left' : 'right',
    ligne = (a, b, td = '') => `<tr><td style="width:100%;${td}">${a}</td><td style="${td};text-align:${fin};white-space:nowrap;padding-inline-start:12px">${b}</td></tr>`,
    table = l => `<table role="presentation" cellspacing="0" cellpadding="0" style="width:100%;border-collapse:collapse;text-align:start">${l}</table>`,
    lien = 'color:#1f5fa8;text-decoration:underline;text-underline-offset:3px',
    somme = r.ventes.reduce((s, i) => s + Math.round(+i.vendu.part || 0), 0),
    solde = Math.round(r.part) - somme,
    /* plus de 6 ventes : les 5 plus grosses, puis « Voir plus » (le nombre sous le titre et le total comptent tout) */
    montrees = r.ventes.length > 6 ? [...r.ventes].sort((a, b) => (+b.vendu.part || 0) - (+a.vendu.part || 0)).slice(0, r.tout ? undefined : 5) : r.ventes,
    cachees = r.ventes.length - montrees.length,
    pieces = montrees.map(i => [echapperHtml(i.libelle), i.vendu.part]);
  if (solde > 1) pieces.unshift([h(M.solde), solde]);
  const trait = i => `font-size:15px;padding:7px 0;${i ? 'border-top:1px solid #eee9e4' : ''}`;
  return `<div class="mail"${hebreu ? ' dir="rtl"' : ''} style="background-color:#8a6248;background-image:linear-gradient(to bottom,#cdb298 0%,#8a6248 45%,#230e06 100%);padding:28px 14px;color:#3b2416;font-size:16px;line-height:1.5"><div style="background:#fff;border-radius:8px;overflow:hidden">
  <div style="padding:6px 0;text-align:center;line-height:0"><img src="${document.querySelector('.logo').src}" alt="Eva Circular Luxury" width="68" height="68" style="width:68px;height:68px;border-radius:50%;display:inline-block;vertical-align:top"></div>
  <div style="position:relative;background:#230e06;padding-bottom:34px"><img src="images/email-photo.jpg" alt="" style="display:block;width:100%">
    <div style="position:absolute;left:0;right:0;bottom:33px;height:150px;background:linear-gradient(rgba(35,14,6,0),rgba(35,14,6,.6) 45%,#230e06)"></div>
    <div style="position:absolute;left:0;right:0;bottom:16px;text-align:center;color:#fff"><div style="font-size:17px;margin-bottom:6px">${h(t.bonjour.replace(/\s*,\s*$/, ''))}</div><div class="mailtitre" style="font-weight:300;line-height:1.3;text-transform:uppercase">${h(M.titre)}</div></div></div>
  ${
    pieces.length
      ? `<div style="margin:0 18px;padding:36px 0 26px"><div style="font-size:24px;font-weight:300;text-align:center">${h(M.resume)}</div><div style="font-size:14px;color:#7d6f66;text-align:center;margin:2px 0 20px">${r.ventes.length ? M.vendues(r.ventes.length) : ''}</div>${table(pieces.map(([a, b], i) => ligne(a, formatShekels(b), trait(i))).join(''))}${cachees ? `<div style="border-top:1px solid #eee9e4;margin-top:7px;padding-top:14px;text-align:center;font-size:14px"><span data-voirplus role="button" tabindex="0" style="${lien};cursor:pointer">${M.tout}</span></div>` : ''}</div>
  <div style="padding:22px 18px;background:#4b271a;color:#fff">${table(
    ligne(h(M.total), formatShekels(r.part), 'font-size:15px;color:#e9ddd3;padding:0 0 8px') +
      ligne(h(M.achats), '− ' + formatShekels(r.achats), 'font-size:15px;color:#e9ddd3;padding:0 0 14px') +
      ligne(h(r.aPayer < 0 ? M.regler : M.touche), `<span style="font-size:20px;font-weight:500">${formatShekels(Math.abs(r.aPayer))}</span>`, 'font-size:15px;border-top:1px solid rgba(255,255,255,.28);padding:14px 0 0'),
  )}</div>`
      : `<div style="margin:0 14px;padding:36px 0 0;text-align:center">${h(M.rien)}</div>`
  }
  <div style="padding:34px 12px;text-align:center;font-size:14px">${r.reste ? `<div style="margin-bottom:14px;white-space:nowrap">${M.reste(r.reste)} <span style="${lien}">${M.voir}</span></div>` : ''}<span style="${lien}">${M.pdf}</span></div>
  </div><div style="padding:34px 20px 8px;text-align:center;color:#fff">${h(t.fin)}<br>${h(t.sign)}<div style="margin-top:10px"><a href="https://www.instagram.com/eva_circularluxury/" target="_blank" rel="noopener" style="display:inline-block;padding:10px;line-height:0"><img src="data:image/png;base64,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" alt="Instagram" width="18" height="18" style="width:18px;height:18px;display:block;opacity:.75"></a><a href="https://www.facebook.com/evacircularluxury" target="_blank" rel="noopener" style="display:inline-block;padding:10px;line-height:0"><img src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEgAAABICAYAAABV7bNHAAAFQ0lEQVR42u2cW4hVVRjHf/89Xqa8ThJSKNlVIjTJB01MUYMGsjKzVFApughFaETUU/jSQw8RjFrUi4GlFWZRZGCWafUgiGY6aqZFhZe85XgpZ5yZfw97jYzjzDhnzzn7XOb84XCGM2dd9m+vvb5vfes7S6Qo2xXAXcBoYCRwG3AT0A+oCu8A54B/wvtvwC/APmAHsF1SU1p9VgpQhgGzgGnAJGBgN6usAzYD3wBrJB2k2GT7KtvzbX9tu8m5U6Pt9bbn2a4sBjD9bS+yfdDp66jtJbYHFSKY3rZfsn3C+dcJ2y/a7l0ocO6xvdOFp722780nmErby203u3DVbLvGdt9UrZjtEcCHwLgisRvbgNmS9uccUBi2n2TBXKetOmCmpG8zKRRlCOdh4IsihAMwCPjK9uycALL9DLAGqKR41QdYZfvprD5itmcEOBWUhpqBuZI+7jYg21OBdUBfSksNwAOS1icGZPtWYGue5px6YBewGzgCnAqvOqBXWNy2vIYBo4AbMxzldcBYSQeS+jnbUvZbztheYbva9tUJ+7wwwza3JvKTghOYlv6z/Zrtqiw4sNUJ2q/JtJHJKXrIP9m+PYsefnVCj3til8x8WOQtTyNWFOI6kyTtyfOELeAt27264gctBu5IoVO1wIOSTheIVRsFPN+VeM7xFB6retujcrSIru5Gv47b7t/ZCHoWGJLC3aqRtLMAfaMhwMLOwqRHUhg952xfm8MwTHU3+3eodfi29Qh6FBiawl36TNKxAvawrwNmtgdofkod+KgIliELLllqhK2ZPzINfyRQIzAkqeWyPQCYA0wl3lurahVdqAuLUAM3d7OfTcBwSYdb7P6sFOAA1HYDznTgvU6MSFUW+1kBPAIsa4EyLaWhuyshnLuBtSlZ2BZNBYjCdvDElBr9K2G5ZUDa2zhTbFdExHvlg1Nq9HSC0TMm9DFtDQbGRMCdKTZ6KkGZ8Xm0ZqMj4gwLCnUEEWd/5EsjI+I0lLR0NkGZgfkGNKLAnbZ8xsJHRMT7RWW1r0ERMKDMoUMNiID+ZQ4dA5Lthiw6YX9KuiFfV2M7CmuybN30hgj4t4Tu+C1ZfiLORMSZpKWibDu9ZyPgRAkBGp1tzz8Cfi8hQGOyXN+BMqDOtT8C9pQCGdvXECcxZB3QlvIE3aG2RMDOhIvIUgdUB9RG4YchP5Yt2GX6QVJTS0z68/IEfZm+bD3BXZ9SustDCSbflXlIQG+0PRTCVo+kQ8SpKGXF2iTp74uAgt4pc7moFS1/tAa0FjhWZsNBWm2PXwQkqR54s8yHpZIutDeCAGqAoz0YzjHg7dYfXAJI0jng9R4MaEnb3IH2EhaWknAPvci1F3i37YeXAQrP33PEaSQ9Rc3AU5IarwgoQNoc5qOeojcktbvc6iwn6GVgew+A8zPwakf/7BBQMPtzgJMlDOc4MEPS+YwBBUj7iDOtGkoQTiPwmKROI6pXTLuT9B3wZJjISkVNwAJJG6/0xS7lJUp6H5gXqJeCxXpC0uqufLnLiZuhwseBC0UMpx6YL2llVwtklNkq6QNgSpEuak8C90lalUmhjFN/g78wgfgsn2LRNmC8pE2ZFkyUGx1OMBgX1m2FPHk7OLwTJP2apILEyeOS6iW9QpxjXVugDuBkSYuCT0eqgNq4AWOAFyiMff4TxD+MGyvp+8Iaz3a/KxywlMug/ZGCPWCpnYuqtD3X9oY2R3RlG1Cj7XWhrT65uJZeuag0rG1WA6ttDwfuB6YD57NQ/SlgI7AB+FTS4VzebBXBaFxM/CO33cTb5DvSPCbwf/LAzl2U/utiAAAAAElFTkSuQmCC" alt="Facebook" width="18" height="18" style="width:18px;height:18px;display:block;opacity:.75"></a><a href="mailto:eva@circular-luxury.com" target="_blank" rel="noopener" style="display:inline-block;padding:10px;line-height:0"><img src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEgAAABICAYAAABV7bNHAAAEI0lEQVR42u2bXYhVVRSAv3Wd/AFNwlIiM0MTHwo1IslIUBPKijIiIqWnyiDCR3sMgqjHnqKwlyghQSpMSFJHUigEy5+XyqHUMrSyKK38G78ePLdmhjl3zv2dO/fuD+blHM7aa313n73PWfcOJBKJRCKRSCQSwxBDD6gTgLXAamABMAO4qkPrvwicAg4AHwDvRcT5XEHq/cAbwE1dOmGOAesiYnv5QGmAnOeArV0sh6z2beq6QTMomzlbgXFp1QGgH3ggIraHOhH4BpiVvAziKDC/BKxJcoZlNrCmJ9ut8rgAfAWc6VAJU4DbK+zSj6Aed3guqHd1+jRRl2S1Dscx1PM5J/d3y72kfpnj4HwJGJ9z3Vx1ehfImQ7MyTk9HitzSJ3XwXLmZTXmMpIg1T/VJzpQzmr195GKLyKozDvqpA4QM0F9vWjR1QhS3a/OGcNyZqmfV1NwtYJU/1AfG4NyHlJPV1tsLYJUL2fTdPwYENOjvqT211JorYLK7FNnt7GcmereegqsV5DqL1k3oN3kLFdP1ltcJUFfqBsLxulXX1bHtYGYcVkuRW+pjVmtVQvqzQZcq54tONhu9fpRlHOdur1grv+oT2fX9dYsKAswXz1ccOBT6spRkLNUPVEwx6/V2wZcW5+gLMgk9e2CCVzKdo5SC8SEur7CG/lQ3lUnD4lRv6ABwZ5S/yqYzA51RhPlTFO3FczlnLo+J07jBGUBF6lHCib2g3p3E+TcoX5XMIej6p0VYjVWUBZ0ivp+wQQvqhvUaJCcZyv0sYbyoXrNCPEaL6jGZD8aKdkRxrpa3dzoD6WpgmqY7sfUxTXIWaT2FRzjuLqkitjNFZQNMlXdUu+CWWFj+Ltg7I/VaVXm3nxBNW65W9SpFeJNVjc1+9GiZYJqfGj7Vl01cK1QS+qDVeyUJ9SldeTbWkHlZnj2HFSU0+qe7K+avs2Oer9cGBVBA265Ddn0bzSX1Vcb8YJcSVBTXwUiwoh4DVgJnGxg6F+BVRHxYkT0N7OGpr8rZaJ6ufJjrJ0NCLcHWBgRn7Qi95YIyiT9DNwHvAJcqiHEpeza5RFxopVtgqatQRXGXFjpvh+GXeqCJuaTm0vPaDS2IuIAsCwr+klgKXArUG5DnAUOA58BmyLi0Gg14XoYRSLiIHBwwCc5MTt+rl162z20Ee0kpuWL9FglCUqCkqAkKAlqc0F5P/G9oYs8zMw5fqYE/JRz8hb1+U43o74AzM05/WOobwHPVIjRx5Wf5XcisyvIAXgz1HuBT9NqMywryv/tsxNYnnwMYndELCsLuhnYB1ybvADwG7A4IvpK2Uvi98Cj2Ylu5zTwcET0DXoOiog9wGKgt4vl7Mpmzt7/vORsfSuAx4F7gBv5v5HVaZwFjnOlz705InalGyiRSCQSiUQiUYh/AUYXUaGNIHFtAAAAAElFTkSuQmCC" alt="E-mail" width="18" height="18" style="width:18px;height:18px;display:block;opacity:.75"></a></div></div></div>`;
}

/* ---------- la liste des personnes ---------- */
let envoi = null; /* { mois, coches: Set, ajoutes: Set } */
const aVendu = (d, mois) => articlesDe(d.id).some(i => i.vendu && i.vendu.date.slice(0, 7) === mois);
const dejaEnvoye = (d, mois) => (d.envois || {})[mois] || '';
const nomComplet = d => (d.prenom + ' ' + (d.nom || '')).trim();
function preparerEnvoi(mois) {
  envoi = { mois, ajoutes: new Set(), coches: new Set() };
  donnees.deps.forEach(d => {
    if (aVendu(d, mois) && d.email && !dejaEnvoye(d, mois)) envoi.coches.add(d.id);
  });
}
function moisPrecedent() {
  const d = new Date();
  d.setDate(0);
  return d.getFullYear() + '-' + deuxChiffres(d.getMonth() + 1);
}
const personnesEnvoi = () =>
  donnees.deps
    .filter(d => aVendu(d, envoi.mois) || envoi.ajoutes.has(d.id))
    .sort((a, b) => nomComplet(a).localeCompare(nomComplet(b), 'fr'));
const combienEmails = n => n + ' e-mail' + (n > 1 ? 's' : '');

function pageEnvoi() {
  if (!envoi) preparerEnvoi(moisPrecedent());
  const m = envoi.mois,
    L = personnesEnvoi(),
    vendu = L.filter(d => aVendu(d, m)).length,
    prets = L.filter(d => d.email && !dejaEnvoye(d, m)),
    n = L.filter(d => envoi.coches.has(d.id) && d.email).length,
    tous = prets.length > 0 && prets.every(d => envoi.coches.has(d.id));
  const ligne = d => {
    const date = dejaEnvoye(d, m),
      on = envoi.coches.has(d.id) && !!d.email;
    return `<div class="row eml"><button type="button" class="emc${on ? ' on' : ''}" role="checkbox" aria-checked="${on}" data-coche="${echapperHtml(d.id)}" aria-label="Envoyer à ${echapperHtml(nomComplet(d))}" ${d.email ? '' : 'disabled'}><span class="ffcase" aria-hidden="true">✓</span></button>
      <span class="grow"><button type="button" class="emn" data-lire="${echapperHtml(d.id)}"><b>${echapperHtml(nomComplet(d))}</b></button><br>${
        !d.email
          ? `<button type="button" class="lnk small" data-adresse="${echapperHtml(d.id)}">Pas d'adresse · Ajouter</button>`
          : `<span class="small ${date ? 'pm-ok' : 'mute'} emsous">${date ? 'Déjà envoyé le ' + dateCourte(date) : aVendu(d, m) ? echapperHtml(d.email) : 'Rien vendu ce mois-ci'}</span>`
      }</span><span class="amt">${aVendu(d, m) ? montantAffiche(recapDuMois(d.id, m).aPayer) : ''}</span></div>`;
  };
  return `<h1>Envoyer les e-mails</h1>
  <div class="sblk bper"><div class="sttl"><button type="button" class="ddb ttl" id="emMois" aria-haspopup="dialog" aria-expanded="false"><span>${majuscule(nomDuMois(m, true))}</span>${ICONES.chev}</button><button type="button" class="lnk emtexte" id="emTexte">Changer le texte</button></div></div>
  <p class="mute bsous">${vendu ? vendu + (vendu > 1 ? ' personnes ont' : ' personne a') + ' vendu ce mois-ci' : "Personne n'a vendu ce mois-ci."}</p>
  ${prets.length > 1 ? `<button type="button" class="ffl emtous${tous ? ' on' : ''}" id="emTous" role="checkbox" aria-checked="${tous}"><span class="ffcase" aria-hidden="true">✓</span><span>Tout sélectionner</span></button>` : ''}
  ${L.map(ligne).join('')}
  <p style="margin:6px 0"><button type="button" class="lnk emaj" id="emAjouter">Ajouter une personne</button></p>
  <div style="height:90px" aria-hidden="true"></div>
  <div class="depfoot"><div class="in"><button class="btn" id="emGo" ${n ? '' : 'disabled style="opacity:.4"'}>${n ? 'Envoyer ' + combienEmails(n) : 'Envoyer'}</button></div></div>`;
}
/* redessine sans perdre sa place dans la liste */
function rafraichirEnvoi() {
  const y = window.scrollY;
  afficher();
  window.scrollTo(0, y);
}
branchements.envoi = r => {
  const m = envoi.mois;
  const b = r.querySelector('#emMois');
  b.onclick = () =>
    ouvrirChoixPeriode(
      b,
      m,
      v => {
        preparerEnvoi(v);
        rafraichirEnvoi();
      },
      true,
    );
  r.querySelectorAll('[data-coche]').forEach(
    x =>
      (x.onclick = () => {
        const d = deposante(x.dataset.coche);
        if (envoi.coches.has(d.id)) envoi.coches.delete(d.id);
        else if (dejaEnvoye(d, m)) return popupDejaEnvoye(d);
        else envoi.coches.add(d.id);
        rafraichirEnvoi();
      }),
  );
  r.querySelectorAll('[data-lire]').forEach(x => (x.onclick = () => popupLireEmail(deposante(x.dataset.lire))));
  r.querySelectorAll('[data-adresse]').forEach(
    x =>
      (x.onclick = () => {
        const d = deposante(x.dataset.adresse);
        popupCoordonnee(d, 'email', () => {
          if (d.email && !dejaEnvoye(d, m)) envoi.coches.add(d.id);
        });
      }),
  );
  const t = r.querySelector('#emTous');
  if (t)
    t.onclick = () => {
      const prets = personnesEnvoi().filter(d => d.email && !dejaEnvoye(d, m)),
        tous = prets.every(d => envoi.coches.has(d.id));
      prets.forEach(d => (tous ? envoi.coches.delete(d.id) : envoi.coches.add(d.id)));
      rafraichirEnvoi();
    };
  r.querySelector('#emAjouter').onclick = popupAjouterPersonnes;
  r.querySelector('#emGo').onclick = popupConfirmerEnvoi;
  r.querySelector('#emTexte').onclick = () => allerA({ tab: 'pay', page: 'email' });
};

function popupLireEmail(d) {
  const c = contenuEmail(d, envoi.mois);
  ouvrirPopup(
    `<h2>E-mail à ${echapperHtml(d.prenom)}</h2><p class="small mute">${d.email ? echapperHtml(d.email) : "Pas d'adresse"} · ${LANGUES[d.langue] || 'Français'}</p>
    <p class="small mute">Objet : ${echapperHtml(c.objet)}</p><div id="mailLu">${c.html}</div>
    <div class="btnrow" style="margin-top:16px"><button class="btn" id="ok">Fermer</button></div>`,
    (p, close) => {
      p.querySelector('#ok').onclick = close;
      const lu = p.querySelector('#mailLu');
      lu.onclick = e => {
        if (e.target.closest('[data-voirplus]')) lu.innerHTML = contenuEmail(d, envoi.mois, null, true).html;
      };
    },
  );
}
function popupDejaEnvoye(d) {
  ouvrirPopup(
    `<h2>Déjà envoyé</h2><p>Le récapitulatif ${(nomDuMois(envoi.mois).match(/^[ao]/) ? "d'" : 'de ') + nomDuMois(envoi.mois)} a déjà été envoyé à ${echapperHtml(d.prenom)} le ${dateCourte(dejaEnvoye(d, envoi.mois)).replace(/\.$/, '')}.</p>
    <div class="btnrow" style="margin-top:16px"><button class="btn" id="no">Ne pas renvoyer</button><button class="btn ghost" id="oui">Envoyer encore une fois</button></div>`,
    (p, close) => {
      p.querySelector('#no').onclick = close;
      p.querySelector('#oui').onclick = () => {
        envoi.coches.add(d.id);
        close();
        rafraichirEnvoi();
      };
    },
  );
}
/* toutes les autres personnes, avec recherche et « Tout sélectionner » */
function popupAjouterPersonnes() {
  const autres = donnees.deps
      .filter(d => !aVendu(d, envoi.mois) && !envoi.ajoutes.has(d.id))
      .sort((a, b) => nomComplet(a).localeCompare(nomComplet(b), 'fr')),
    choix = new Set();
  if (!autres.length) return ouvrirPopup('<h2>Ajouter une personne</h2><p>Toutes vos déposantes sont déjà dans la liste.</p>');
  ouvrirPopup(
    `<h2>Ajouter une personne</h2>
    <input type="search" id="apq" placeholder="Chercher une déposante" aria-label="Chercher une déposante" autocomplete="off">
    <button type="button" class="ffl emtous" id="apTous" role="checkbox"><span class="ffcase" aria-hidden="true">✓</span><span>Tout sélectionner</span></button>
    <div class="apliste">${autres
      .map(
        d =>
          `<button type="button" class="ffl" role="checkbox" data-ap="${echapperHtml(d.id)}"><span class="ffcase" aria-hidden="true">✓</span><span>${echapperHtml(nomComplet(d))}${d.email ? '' : '<br><span class="small mute">Pas d\'adresse</span>'}</span></button>`,
      )
      .join('')}<p class="mute" id="aprien" hidden>Aucune déposante trouvée.</p></div>
    <div class="btnrow" style="margin-top:14px"><button class="btn" id="ok">Ajouter</button></div>`,
    (p, close) => {
      const B = [...p.querySelectorAll('[data-ap]')],
        tous = p.querySelector('#apTous'),
        ok = p.querySelector('#ok');
      const visibles = () => B.filter(b => !b.hidden);
      const peindre = () => {
        B.forEach(b => {
          const on = choix.has(b.dataset.ap);
          b.classList.toggle('on', on);
          b.setAttribute('aria-checked', on);
        });
        const v = visibles(),
          tout = v.length > 0 && v.every(b => choix.has(b.dataset.ap));
        tous.hidden = !v.length;
        tous.classList.toggle('on', tout);
        tous.setAttribute('aria-checked', tout);
        p.querySelector('#aprien').hidden = v.length > 0;
        ok.textContent = choix.size > 1 ? `Ajouter ${choix.size} personnes` : 'Ajouter';
        ok.disabled = !choix.size;
        ok.style.opacity = choix.size ? '' : '.4';
      };
      p.querySelector('#apq').oninput = e => {
        const q = normaliser(e.target.value.trim());
        B.forEach(b => (b.hidden = !!q && !normaliser(nomComplet(deposante(b.dataset.ap))).includes(q)));
        peindre();
      };
      B.forEach(
        b =>
          (b.onclick = () => {
            const id = b.dataset.ap;
            choix.has(id) ? choix.delete(id) : choix.add(id);
            peindre();
          }),
      );
      tous.onclick = () => {
        const v = visibles(),
          tout = v.every(b => choix.has(b.dataset.ap));
        v.forEach(b => (tout ? choix.delete(b.dataset.ap) : choix.add(b.dataset.ap)));
        peindre();
      };
      ok.onclick = () => {
        choix.forEach(id => {
          const d = deposante(id);
          envoi.ajoutes.add(id);
          if (d.email && !dejaEnvoye(d, envoi.mois)) envoi.coches.add(id);
        });
        close();
        rafraichirEnvoi();
      };
      peindre();
    },
  );
}
function popupConfirmerEnvoi() {
  const L = personnesEnvoi().filter(d => envoi.coches.has(d.id) && d.email);
  ouvrirPopup(
    `<h2>Envoyer ${combienEmails(L.length)} ?</h2>
    ${L.map(d => `<div class="kv"><span>${echapperHtml(nomComplet(d))}</span><span class="nw">${aVendu(d, envoi.mois) ? montantAffiche(recapDuMois(d.id, envoi.mois).aPayer) : ''}</span></div>`).join('')}
    <p class="mute">Chacune reçoit seulement son récapitulatif.</p>
    <p class="cnxErr">L'envoi n'est pas encore branché : rien ne peut partir pour l'instant.</p>
    <div class="btnrow" style="margin-top:16px"><button class="btn" id="ok" disabled style="opacity:.4">Envoyer</button><button class="btn ghost" id="no">Annuler</button></div>`,
    (p, close) => (p.querySelector('#no').onclick = close),
  );
}
