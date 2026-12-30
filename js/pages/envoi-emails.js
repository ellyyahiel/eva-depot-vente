/*
 * envoi-emails.js
 * Fin de mois → E-mails (30 déc.) : deux choix (envoyer / changer le texte), puis la liste des personnes à qui envoyer.
 * Celles qui ont vendu dans le mois sont déjà cochées. Chacune reçoit son propre e-mail, sans voir les autres.
 * d.envois = { '2026-11': '2026-12-01' } : le récapitulatif d'un mois déjà envoyé, et quand.
 * L'envoi lui-même n'est pas encore branché (compte Google d'Eva) : rien ne part d'ici pour l'instant.
 */
function pageEmails() {
  return `<h1>E-mails</h1>
  ${[
    ['envoi', 'Envoyer les e-mails'],
    ['email', "Changer le texte de l'e-mail"],
  ]
    .map(([page, nom]) => `<button type="button" class="fdm" data-cat="${page}"><span>${nom}</span>${ICONES.chr}</button>`)
    .join('')}`;
}
branchements.emails = r => branchements.pay(r);

/* ---------- le contenu de l'e-mail d'une personne ---------- */
/* les textes modifiables sont ceux du français ; l'anglais et l'hébreu ont leurs propres textes */
const EMAIL_MOTS = {
  fr: { vendu: 'Vendu en [mois]', part: 'Votre part', achats: 'Vos achats en boutique', total: 'À vous reverser', rien: "Rien de vendu en [mois].", reste: n => (n ? `Il vous reste ${n} pièce${n > 1 ? 's' : ''} en boutique.` : '') },
  en: { objet: 'Eva Circular Luxury – Your sales in [mois]', bonjour: 'Hello [prénom],', intro: 'Here is the summary of your sales for [mois] at Eva Circular Luxury.', fin: 'Thank you for your trust,', vendu: 'Sold in [mois]', part: 'Your share', achats: 'Your purchases in the shop', total: 'Amount due to you', rien: 'Nothing sold in [mois].', reste: n => (n ? `You have ${n} item${n > 1 ? 's' : ''} left in the shop.` : '') },
  he: { objet: 'Eva Circular Luxury – המכירות שלך בחודש [mois]', bonjour: 'שלום [prénom],', intro: 'הנה סיכום המכירות שלך לחודש [mois] ב-Eva Circular Luxury.', fin: 'תודה על האמון,', vendu: 'נמכר בחודש [mois]', part: 'החלק שלך', achats: 'הקניות שלך בחנות', total: 'סכום לתשלום עבורך', rien: 'לא נמכרו פריטים בחודש [mois].', reste: n => (n ? `פריטים שנותרו בחנות: ${n}.` : '') },
};
function nomMoisLangue(mois, langue) {
  const [y, k] = mois.split('-').map(Number);
  return langue === 'fr' ? NOMS_MOIS[k - 1] : new Date(y, k - 1, 15).toLocaleDateString(langue === 'he' ? 'he-IL' : 'en-GB', { month: 'long' });
}
/* ce qu'elle a vendu ce mois-là. Le prix montré est le prix estimé avec elle, jamais le prix de vente en boutique. */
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
function contenuEmail(d, mois) {
  const langue = EMAIL_MOTS[d.langue] ? d.langue : 'fr',
    M = EMAIL_MOTS[langue],
    t = langue === 'fr' ? texteEmail() : { ...M, sign: texteEmail().sign },
    nom = nomMoisLangue(mois, langue),
    rep = s =>
      (langue === 'fr' && /^[ao]/.test(nom) ? s.replace(/\bde \[mois\]/g, "d'[mois]") : s)
        .replace(/\[prénom\]/g, d.prenom)
        .replace(/\[mois\]/g, nom),
    h = s => echapperHtml(rep(s)),
    r = recapDuMois(d.id, mois),
    kv = (a, b, gras) => `<div class="kv"${gras ? ' style="font-weight:700"' : ''}><span>${a}</span><span class="nw">${b}</span></div>`;
  const corps = r.ventes.length
    ? `<p>${h(t.intro)}</p><p style="font-weight:600;margin-bottom:4px">${h(M.vendu)}</p>
      ${r.ventes.map(i => kv(echapperHtml(i.libelle), formatShekels(i.prix))).join('')}
      <div class="emtrait"></div>${kv(M.part, formatShekels(r.part))}${r.achats ? kv(M.achats, '− ' + formatShekels(r.achats)) : ''}${kv(M.total, formatShekels(r.aPayer), true)}`
    : `<p>${h(M.rien)}</p>`;
  return {
    objet: rep(t.objet),
    html: `<div${langue === 'he' ? ' dir="rtl"' : ''}><p>${h(t.bonjour)}</p>${corps}${r.reste ? `<p>${M.reste(r.reste)}</p>` : ''}<p>${h(t.fin)}<br>${h(t.sign)}</p></div>`,
  };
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
  <div class="sblk bper"><div class="sttl"><button type="button" class="ddb ttl" id="emMois" aria-haspopup="dialog" aria-expanded="false"><span>${majuscule(nomDuMois(m, true))}</span>${ICONES.chev}</button></div></div>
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
};

function popupLireEmail(d) {
  const c = contenuEmail(d, envoi.mois);
  ouvrirPopup(
    `<h2>E-mail à ${echapperHtml(d.prenom)}</h2><p class="small mute">${d.email ? echapperHtml(d.email) : "Pas d'adresse"} · ${LANGUES[d.langue] || 'Français'}</p>
    <p class="small mute">Objet : ${echapperHtml(c.objet)}</p>${c.html}
    <div class="btnrow" style="margin-top:16px"><button class="btn" id="ok">Fermer</button></div>`,
    (p, close) => (p.querySelector('#ok').onclick = close),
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
