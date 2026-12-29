/*
 * paiements-mois.js
 * « Paiements d'Alexandra » (29 déc.) : tous ses mois, payés ou non. On touche un mois pour corriger :
 * payé en entier, en partie, ou pas payé. Le calcul mois par mois est dans calculs.js (repartitionPaiements).
 */

/* « novembre », ou « novembre 2025 » si ce n'est pas l'année en cours */
function nomDuMois(m, toujoursAnnee) {
  const [y, k] = m.split('-');
  return NOMS_MOIS[+k - 1] + (toujoursAnnee || y !== aujourdhui().slice(0, 4) ? ' ' + y : '');
}

/* noter un paiement : une ligne par mois payé, pour pouvoir corriger chaque mois séparément */
function noterPaiement(d, montant) {
  const avant = donnees.paiements.slice();
  let reste = montant;
  const ajoute = (m, mois) =>
    donnees.paiements.push({ id: nouvelId(), depId: d.id, montant: m, date: aujourdhui(), ...(mois ? { mois } : {}) });
  resteDuParMois(d.id).forEach(([mois, du]) => {
    const m = Math.min(reste, du);
    if (m > 0) ajoute(m, mois);
    reste -= m;
  });
  if (reste > 0) ajoute(reste);
  enregistrerDonnees();
  afficher();
  messageAvecAnnuler(d.prenom + ' est payée', () => {
    donnees.paiements = avant;
    enregistrerDonnees();
    afficher();
  });
}

/* change ce qui a été payé pour un seul mois ; les autres mois ne bougent pas */
function changerPaiementMois(d, mois, montant, date) {
  const r = repartitionPaiements(d.id),
    autres = donnees.paiements.filter(p => p.depId !== d.id),
    vus = new Set(),
    siens = [];
  /* chaque paiement est rangé dans ses mois ; le premier morceau garde son identifiant */
  const morceau = (p, m, k) => {
    siens.push({ ...p, id: vus.has(p.id) ? nouvelId() : p.id, montant: m, mois: k });
    vus.add(p.id);
  };
  r.mois.forEach(x => {
    if (x.mois !== mois) x.lignes.filter(l => l.p).forEach(l => morceau(l.p, l.montant, x.mois));
  });
  r.enPlus.forEach(l => morceau(l.p, l.montant, undefined));
  if (montant > 0) siens.push({ id: nouvelId(), depId: d.id, montant, date, mois });
  donnees.paiements = [...autres, ...siens];
  /* ses achats en boutique restent sur les mois qu'ils ont déjà réglés */
  donnees.achats = donnees.achats.map(a => {
    const repart = r.mois.flatMap(x => x.lignes.filter(l => l.a === a).map(l => [x.mois, l.montant]));
    return repart.length ? { ...a, repart } : a;
  });
}

function etatDuMois(x) {
  if (x.reste <= 0) {
    const dates = x.lignes.filter(l => l.p).map(l => l.p.date).sort();
    return ['ok', dates.length ? 'Payée le ' + dateCourte(dates[dates.length - 1]) : 'Réglée par ses achats en boutique'];
  }
  if (x.paye > 0) return ['du', 'Payée en partie · reste ' + formatShekels(x.reste)];
  const reste = x.achats > 0 ? ' · reste ' + formatShekels(x.reste) : '';
  return x.mois === moisActuel() ? ['cours', 'Mois en cours' + reste] : ['du', 'Pas payée' + reste];
}

function popupPaiementsMois(id) {
  const d = deposante(id),
    L = repartitionPaiements(id).mois.filter(x => x.du > 0 && /^\d{4}-\d{2}/.test(x.mois)).reverse();
  let annee = '';
  ouvrirPopup(
    `<h2>Paiements ${dePrenom(d.prenom)}</h2>
    ${L.length ? '<p class="mute">Touchez un mois pour le corriger.</p>' : '<p class="mute">Aucune vente pour l\'instant.</p>'}
    ${L.map(x => {
      const y = x.mois.slice(0, 4),
        titre = y !== annee ? `<div class="ghd"><span>${y}</span></div>` : '',
        [k, t] = etatDuMois(x);
      annee = y;
      return `${titre}<button type="button" class="row pmois" data-mois="${x.mois}"><span class="grow"><b>${majuscule(NOMS_MOIS[+x.mois.slice(5) - 1])}</b><br><span class="small pm-${k}">${t}</span></span><span class="amt">${montantAffiche(x.du)}</span></button>`;
    }).join('')}`,
    (p, close) => {
      p.querySelectorAll('[data-mois]').forEach(
        b =>
          (b.onclick = () => {
            close();
            popupUnMois(id, b.dataset.mois);
          }),
      );
    },
  );
}
const majuscule = t => t.charAt(0).toUpperCase() + t.slice(1);

function popupUnMois(id, mois) {
  const d = deposante(id),
    x = repartitionPaiements(id).mois.find(m => m.mois === mois);
  let etat = x.reste <= 0 ? 'tout' : x.paye > 0 ? 'partie' : 'non',
    date = x.lignes.filter(l => l.p).map(l => l.p.date).sort().pop() || aujourdhui();
  const aPayer = x.du - x.achats,
    solde = deposante(id).solde,
    avecSolde = solde && solde.montant && String(solde.date).slice(0, 7) === mois;
  ouvrirPopup(
    `<h2>${majuscule(nomDuMois(mois, true))}</h2>
    ${avecSolde ? `<p class="small mute">Avec le solde de l'année d'avant : ${formatShekels(solde.montant)}</p>` : ''}
    ${x.achats ? `<div class="kv"><span>Sa part sur les ventes</span><span class="nw">${formatShekels(x.du)}</span></div><div class="kv"><span>Achats en boutique</span><span class="nw">− ${formatShekels(x.achats)}</span></div>` : ''}
    <div class="kv"><span>À payer à ${echapperHtml(d.prenom)}</span><b class="nw">${formatShekels(aPayer)}</b></div>
    <div ${aPayer > 0 ? '' : 'hidden'}>
    <div class="pmchoix" role="radiogroup" aria-label="Paiement">
      ${[
        ['tout', 'Payée en entier'],
        ['partie', 'Payée en partie'],
        ['non', 'Pas payée'],
      ]
        .map(
          ([k, l]) =>
            `<button type="button" class="ffl" role="radio" data-e="${k}"><span class="ffcase" aria-hidden="true">✓</span><span>${l}</span></button>`,
        )
        .join('')}
    </div>
    <div id="pmPartie"><label for="pmMontant">Montant déjà payé (₪)</label><input id="pmMontant" type="number" inputmode="numeric" value="${etat === 'partie' ? x.paye : ''}">
      <p class="small mute" id="pmReste"></p></div>
    <div id="pmDate"><p class="pmlab">Payée le</p>
      <div style="display:flex;gap:10px;align-items:center"><span class="okchip" id="dchip"></span><button type="button" class="icobtn rond" id="sdBtn" aria-label="Choisir une autre date" aria-expanded="false">${ICONES.cal}</button></div><div id="sdCal"></div></div>
    <div class="btnrow" style="margin-top:18px"><button class="btn" id="ok">Enregistrer</button></div></div>`,
    (p, close) => {
      const $ = s => p.querySelector(s),
        champ = $('#pmMontant');
      const montant = () => (etat === 'tout' ? aPayer : etat === 'non' ? 0 : Math.round(+champ.value || 0));
      const peindre = () => {
        p.querySelectorAll('[data-e]').forEach(b => {
          const on = b.dataset.e === etat;
          b.classList.toggle('on', on);
          b.setAttribute('aria-checked', on);
        });
        $('#pmPartie').hidden = etat !== 'partie';
        $('#pmDate').hidden = etat === 'non';
        $('#dchip').textContent = date === aujourdhui() ? "Aujourd'hui" : dateCourte(date);
        const m = montant(),
          bon = etat !== 'partie' || (m > 0 && m < aPayer);
        $('#pmReste').textContent =
          etat !== 'partie' || !m ? '' : bon ? 'Reste à payer : ' + formatShekels(aPayer - m) : 'Le montant doit être plus petit que ' + formatShekels(aPayer) + '.';
        $('#ok').disabled = !bon;
        $('#ok').style.opacity = bon ? '' : '.4';
      };
      p.querySelectorAll('[data-e]').forEach(
        b =>
          (b.onclick = () => {
            etat = b.dataset.e;
            peindre();
          }),
      );
      champ.oninput = peindre;
      $('#sdBtn').onclick = () =>
        ouvrirCalendrier($('#sdCal'), $('#sdBtn'), date, v => {
          date = v;
          peindre();
        });
      $('#ok').onclick = () => {
        const avant = donnees.paiements.slice(),
          achatsAvant = donnees.achats.slice();
        changerPaiementMois(d, mois, montant(), date);
        enregistrerDonnees();
        close();
        afficher();
        popupPaiementsMois(id);
        messageAvecAnnuler(majuscule(nomDuMois(mois)) + ' corrigé', () => {
          donnees.paiements = avant;
          donnees.achats = achatsAvant;
          enregistrerDonnees();
          document.querySelectorAll('.pop .x').forEach(b => b.click());
          afficher();
        });
      };
      peindre();
    },
  );
}
