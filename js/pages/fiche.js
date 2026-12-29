/*
 * fiche.js
 * Fiche d'une déposante : son argent, ses articles, modifier ses infos, récap après une valise, impression des étiquettes.
 */

/* ---------- Fiche déposante ---------- */
let filtresFiche = { show: 'all', mode: 'photos' };
function pageFiche(id) {
  const d = deposante(id);
  if (!d) return '<p>Introuvable.</p>';
  const it = articlesDe(id),
    sold = it.filter(i => i.vendu);
  const shown = it.filter(
    i => filtresFiche.show === 'all' || (filtresFiche.show === 'stock' ? estEnStock(i) : i.vendu),
  );
  const sp = totalAchats(id),
    extra = donnees.achats.filter(a => a.buyerId === id).reduce((s, a) => s + a.extra, 0);
  return `<h1>${echapperHtml(d.prenom)} ${echapperHtml(d.nom)}</h1>
  <p class="mute small ficheSub">${echapperHtml(d.code)} · ${echapperHtml(d.pays)} · ${{ fr: 'Français', en: 'English', he: 'עברית' }[d.langue]} · <button class="lnk small" id="edit">Modifier</button></p>
  <div class="blk moneyblk">${resteDuMoisPasses(id) > 0 ? `<button type="button" class="pointRouge" id="pasPayee" aria-label="Attention, ${echapperHtml(d.prenom)} n'a pas été payée"></button>` : ''}
    <div class="duTitre"><span>À reverser à ${echapperHtml(d.prenom)} en ${NOMS_MOIS[new Date().getMonth()]}</span>${boutonOeil()}</div>
    <div class="money">${montantAffiche(resteDu(id))}</div>
    <div class="mute" style="margin-top:4px">${it.length} vêtements · ${sold.length} vendus pour ${montantAffiche(sold.reduce((s, i) => s + i.vendu.prix, 0))}</div>
    <div style="margin-top:3px"><button class="lnk" id="achats">${sp || extra ? montantAffiche(sp + extra) + ' dépensés en boutique' : 'Aucun achat en boutique'}</button></div>
    <div style="margin-top:3px"><button class="lnk" id="paiementsMois">Voir ses paiements</button></div>
  </div>
  ${outilsArticles()}
  <div class="filters">
    <select id="fs" aria-label="Afficher"><option value="all">Tous</option><option value="stock">En stock</option><option value="sold">Vendus</option></select>
    <button class="icobtn" id="pr" aria-label="Imprimer des étiquettes" style="color:var(--mute)">${ICONES.print}</button>
    <button class="icobtn" id="xlOne" aria-label="Envoyer sa fiche (Excel ou PDF)" style="color:var(--mute);margin-left:-22px">${ICONES.dl}</button>
    <span style="flex:1"></span>
    <button type="button" class="icobtn" id="vueFiche" style="color:var(--mute)" aria-label="${filtresFiche.mode === 'photos' ? 'Voir en liste' : 'Voir en photos'}">${filtresFiche.mode === 'photos' ? ICONES.list : ICONES.grid}</button>
  </div>
  ${shown.length ? '' : '<p class="mute">Aucun vêtement ici pour l\'instant.</p>'}
  ${listeArticles(shown, filtresFiche.mode, false, (filtresFiche.show || 'all') === 'all')}
  <div style="margin-top:22px"><button class="btn ghost" id="addHere">Ajouter une valise pour ${echapperHtml(d.prenom)}</button></div>${barreSelection()}`;
}
/* « À reverser à Alexandra en décembre » reste sur une seule ligne : si le prénom est long, le texte
   rétrécit un peu, mais jamais sous 15 px. Au-delà (prénom très long), il passe sur deux lignes (29 déc.) */
function tenirSurUneLigne(t) {
  const px = parseFloat(getComputedStyle(t).fontSize),
    taille = Math.floor(((px * t.clientWidth) / t.scrollWidth) * 10) / 10;
  if (t.scrollWidth <= t.clientWidth) return;
  if (taille >= 15) t.style.fontSize = taille + 'px';
  else t.style.whiteSpace = 'normal';
}
/* point rouge dans l'angle du cadre : un mois terminé n'a pas été payé (29 déc.).
   En décembre, il prévient pour novembre ; pour décembre, il attend janvier. */
function popupPasPayee(d) {
  const annee = String(new Date().getFullYear());
  const mois = resteDuParMois(d.id)
    .map(([m]) => m)
    .filter(m => m < moisActuel())
    .map(m => {
      const [y, k] = m.split('-');
      return NOMS_MOIS[+k - 1] ? NOMS_MOIS[+k - 1] + (y !== annee ? ' ' + y : '') : '';
    })
    .filter(Boolean);
  const de = m => (/^[ao]/.test(m) ? "d'" : 'de ') + m;
  const quand = !mois.length
    ? ''
    : mois.length === 1
      ? ' pour son mois ' + de(mois[0])
      : ' pour ses mois ' + mois.slice(0, -1).map(de).join(', ') + ' et ' + de(mois[mois.length - 1]);
  ouvrirPopup(
    `<h2>Attention</h2><p>${echapperHtml(d.prenom)} n'a pas été payée${quand}.</p>
    <div class="kv"><span>À payer</span><b>${formatShekels(resteDuMoisPasses(d.id))}</b></div>
    <div class="btnrow" style="margin-top:16px"><button class="btn" id="ok">J'ai payé ${echapperHtml(d.prenom)}</button></div>`,
    (p, close) => {
      p.querySelector('#ok').onclick = () => {
        close();
        noterPaiement(d, resteDuMoisPasses(d.id));
      };
    },
  );
}
branchements.fiche = r => {
  const id = vue.fiche,
    d = deposante(id);
  tenirSurUneLigne(r.querySelector('.duTitre span'));
  const pp = r.querySelector('#pasPayee');
  if (pp) pp.onclick = () => popupPasPayee(d);
  r.querySelector('#fs').value = filtresFiche.show;
  r.querySelector('#fs').onchange = e => {
    filtresFiche.show = e.target.value;
    afficher();
  };
  /* une seule icône, comme sur la page Articles : elle montre la vue où on va (29 déc.) */
  r.querySelector('#vueFiche').onclick = () => {
    filtresFiche.mode = filtresFiche.mode === 'photos' ? 'list' : 'photos';
    afficher();
  };
  brancherArticles(r, popupVendre);
  r.querySelector('#achats').onclick = () => popupAchats(id);
  r.querySelector('#paiementsMois').onclick = () => popupPaiementsMois(id);
  r.querySelector('#pr').onclick = () =>
    popupEtiquettes(articlesDe(id).filter(i => etatArticle(i) === 'boutique'));
  r.querySelector('#xlOne').onclick = () => popupEnvoyerFiche(deposante(id));
  r.querySelector('#addHere').onclick = () => {
    etatAjout = { depId: id, step: 'start' };
    allerA({ tab: 'add' });
  };
  r.querySelector('#edit').onclick = () => popupModifierDeposante(d);
};
function popupModifierDeposante(d) {
  ouvrirPopup(
    `<h2>Modifier ${echapperHtml(d.prenom)}</h2>
  ${[
    ['prenom', 'Prénom'],
    ['nom', 'Nom'],
    ['pays', 'Pays'],
    ['tel', 'Téléphone'],
    ['email', 'E-mail'],
  ]
    .map(
      ([k, l]) =>
        `<label for="e_${k}">${l}</label><input id="e_${k}" value="${echapperHtml(d[k])}">`,
    )
    .join('')}
  <label for="e_l">Langue des e-mails</label><select id="e_l"><option value="fr">Français</option><option value="en">English</option><option value="he">עברית</option></select>
  <label for="e_p">Part reversée (%)</label><input id="e_p" type="number" value="${d.pct}">
  <p class="small mute">Le code ${echapperHtml(d.code)} ne change pas : il est déjà sur les étiquettes.</p>
  <div class="btnrow" style="margin-top:16px"><button class="btn" id="ok">Enregistrer</button></div>
  <p style="text-align:center;margin:18px 0 4px"><button class="lnk delDep" id="delDep">Supprimer ${echapperHtml(d.prenom)}</button></p>`,
    (p, close) => {
      p.querySelector('#e_l').value = d.langue;
      p.querySelector('#delDep').onclick = () => {
        close();
        popupSupprimerDeposante(d);
      };
      p.querySelector('#ok').onclick = () => {
        for (const k of ['prenom', 'nom', 'pays', 'tel', 'email'])
          d[k] = p.querySelector('#e_' + k).value.trim();
        d.langue = p.querySelector('#e_l').value;
        d.pct = +p.querySelector('#e_p').value || d.pct;
        enregistrerDonnees();
        close();
        afficher();
      };
    },
  );
}
/* récap après enregistrement d'une valise (13 déc.) */
function popupRecap(list, d, modifier) {
  const n = list.length;
  ouvrirPopup(
    `<h2>${n} vêtement${n > 1 ? 's' : ''} enregistré${n > 1 ? 's' : ''} pour ${echapperHtml(d.prenom)}</h2>
  ${list
    .map(
      i => `<div style="display:flex;gap:12px;align-items:center;padding:10px 0;border-bottom:1px solid var(--line)">
    ${i.photo ? `<img src="${i.photo}" alt="" style="width:64px;height:64px;object-fit:cover;border-radius:5px;flex:none">` : ''}
    <div style="flex:1"><b>${echapperHtml(i.libelle)}</b><div class="small mute">${echapperHtml(i.code)} · estimé ${formatShekels(i.prix)} · échange ${formatShekels(i.echange ?? partDeposante(i.prix, d.pct))}</div></div>
    <b class="nw">${formatShekels(prixVente(i))}</b></div>`,
    )
    .join('')}
  <div class="kv" style="font-weight:700;margin-top:8px"><span>Total des prix de vente</span><span class="nw">${formatShekels(list.reduce((s, i) => s + prixVente(i), 0))}</span></div>
  <div class="big2" style="margin-top:16px"><button class="btn" id="ok">OK</button>${modifier ? '<button class="btn ghost" id="modV">Modifier la valise</button>' : ''}</div>`,
    (p, close) => {
      p.querySelector('#ok').onclick = close;
      const m = p.querySelector('#modV');
      if (m)
        m.onclick = () => {
          close();
          modifier();
        };
    },
    false,
    true /* sans croix : on choisit OK ou « Modifier la valise » (20 déc.) */,
  );
}
function popupEtiquettes(list) {
  ouvrirPopup(
    `<h2>Étiquettes à imprimer (${list.length})</h2>
  <div class="ltab" role="table" aria-label="Étiquettes">
    <div class="lrow lhead" role="row"><span role="columnheader">Code</span><span role="columnheader">Vêtement</span><span role="columnheader" class="r">Prix de vente</span></div>
    ${list.map(i => `<div class="lrow" role="row"><b role="cell">${echapperHtml(i.code)}</b><span role="cell">${echapperHtml(i.libelle)}</span><b role="cell" class="r nw">${formatShekels(prixVente(i))}</b></div>`).join('')}
  </div>
  <p class="small mute" style="margin-top:14px">L'impression se branchera quand on aura le modèle de l'imprimante.</p>
  <div class="big2" style="margin-top:16px"><button class="btn" id="ok">OK</button>${modifier ? '<button class="btn ghost" id="modV">Modifier la valise</button>' : ''}</div>`,
    (p, close) => {
      p.querySelector('#ok').onclick = close;
      const m = p.querySelector('#modV');
      if (m)
        m.onclick = () => {
          close();
          modifier();
        };
    },
  );
}

/* bouton « télécharger » de la fiche : quels vêtements + format, deux menus (maquette 3, 20 déc.) */
function popupEnvoyerFiche(d) {
  preparerPdf().catch(
    () => {},
  ); /* on prépare le PDF tout de suite, pour qu'il parte sans attendre */
  const tous = articlesDe(d.id),
    vendus = tous.filter(i => i.vendu);
  const derniere = tous.reduce((m, i) => (i.ajoute && i.ajoute > m ? i.ajoute : m), '');
  const valise = derniere ? tous.filter(i => i.ajoute === derniere) : [];
  const nb = n => n + ' article' + (n > 1 ? 's' : '');
  const choix = [['tout', 'Toute la fiche · ' + nb(tous.length), tous]];
  if (valise.length && valise.length < tous.length)
    choix.push(['valise', 'Dernière valise · ' + dateCourte(derniere) + ' · ' + nb(valise.length), valise]);
  choix.push(['vendus', 'Vendus · ' + nb(vendus.length), vendus]);
  ouvrirPopup(
    `<h2>Télécharger la fiche ${dePrenom(d.prenom)}</h2>
  <label for="ficheQuoi">Quels vêtements ?</label>
  <select id="ficheQuoi">${choix.map(([k, l]) => `<option value="${k}">${echapperHtml(l)}</option>`).join('')}</select>
  <label for="ficheFormat">Format</label>
  <select id="ficheFormat"><option value="xl">Excel (modifiable)</option><option value="pdf">PDF (non modifiable)</option></select>
  <button type="button" class="selall ficheCodes" id="ficheCodes" aria-pressed="false"><span class="pickmark" aria-hidden="true">✓</span><span>Avec les codes, pour mes Excel</span></button>
  <div class="btnrow" style="margin-top:18px"><button class="btn" id="ficheGo">Télécharger</button></div>`,
    (p, close) => {
      const fmt = p.querySelector('#ficheFormat'),
        quoi = p.querySelector('#ficheQuoi'),
        codes = p.querySelector('#ficheCodes');
      const maj = () => (codes.hidden = fmt.value !== 'xl');
      fmt.addEventListener('change', maj);
      codes.onclick = () => {
        const on = !codes.classList.contains('on');
        codes.classList.toggle('on', on);
        codes.setAttribute('aria-pressed', on ? 'true' : 'false');
      };
      p.querySelector('#ficheGo').onclick = () => {
        const c = choix.find(x => x[0] === quoi.value) || choix[0];
        if (!c[2].length) return messageBref('Aucun article à mettre dans la fiche');
        const o = {
          items: c[0] === 'tout' ? null : c[2],
          suffixe: { valise: 'derniere valise', vendus: 'vendus' }[c[0]] || '',
          codes: fmt.value === 'xl' && codes.classList.contains('on'),
        };
        close();
        if (fmt.value === 'xl') partagerExcelDeposante(d, o);
        else partagerPdfDeposante(d, o);
      };
      maj();
    },
  );
}
/* une partie seulement de la fiche (dernière valise, vendus) : seulement ces vêtements,
   sans les paiements, achats et solde (qui concernent toute la fiche) */
function photoFiche(d, o) {
  const snap = photographierDonnees();
  if (!o || !o.items) return snap;
  const ids = new Set(o.items.map(i => i.id)),
    codes = new Set(o.items.map(i => i.code));
  return {
    ...snap,
    items: snap.items.filter(i => i.depId !== d.id || codes.has(i.code)),
    paiements: [],
    achats: [],
    deps: snap.deps.map(x => (x.id === d.id ? { ...x, solde: null } : x)),
    _ids: ids,
  };
}
function nomFiche(d, o, ext) {
  let n = nomFichierDeposante(d, new Date().getFullYear());
  if (o && o.suffixe) n = n.replace(' - appli.xlsx', ' - ' + o.suffixe + ' - appli.xlsx');
  if (o && o.codes) n = n.replace(' - appli.xlsx', ' - avec codes - appli.xlsx');
  return ext === 'pdf' ? n.replace(/\.xlsx$/, '.pdf') : n;
}
