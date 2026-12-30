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

/* « Comment l'avez-vous payée ? » (29 déc.) : Bit, espèces ou virement */
const MOYENS = { bit: 'Bit', especes: 'Espèces', virement: 'Virement' };
const choixMoyen = (d, choisi) => `<div class="moyens"><p class="fflab">Comment avez-vous payé ${echapperHtml(d.prenom)} ?</p>
  <div class="ffpp" role="radiogroup" aria-label="Moyen de paiement">${Object.entries(MOYENS)
    .map(
      ([k, l]) =>
        `<button type="button" class="ffp${k === choisi ? ' on' : ''}" role="radio" aria-checked="${k === choisi}" data-moyen="${k}">${l}</button>`,
    )
    .join('')}</div></div>`;
function brancherMoyen(p, onChoix) {
  const B = [...p.querySelectorAll('[data-moyen]')];
  B.forEach(
    b =>
      (b.onclick = () => {
        B.forEach(x => {
          x.classList.toggle('on', x === b);
          x.setAttribute('aria-checked', x === b);
        });
        onChoix(b.dataset.moyen);
      }),
  );
}
/* le bouton « J'ai payé … » reste pâle tant qu'elle n'a pas dit comment */
function demanderMoyen(p, close, d, montant) {
  const ok = p.querySelector('#ok');
  let moyen = '';
  ok.disabled = true;
  ok.style.opacity = '.4';
  brancherMoyen(p, m => {
    moyen = m;
    ok.disabled = false;
    ok.style.opacity = '';
  });
  ok.onclick = () => {
    close();
    noterPaiement(d, montant, moyen);
  };
}

/* noter un paiement : une ligne par mois payé, pour pouvoir corriger chaque mois séparément */
function noterPaiement(d, montant, moyen) {
  const avant = donnees.paiements.slice();
  let reste = montant;
  const ajoute = (m, mois) =>
    donnees.paiements.push({ id: nouvelId(), depId: d.id, montant: m, date: aujourdhui(), ...(moyen ? { moyen } : {}), ...(mois ? { mois } : {}) });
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
function changerPaiementMois(d, mois, montant, date, moyen) {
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
  if (montant > 0) siens.push({ id: nouvelId(), depId: d.id, montant, date, mois, ...(moyen ? { moyen } : {}) });
  donnees.paiements = [...autres, ...siens];
  /* ses achats en boutique restent sur les mois qu'ils ont déjà réglés */
  donnees.achats = donnees.achats.map(a => {
    const repart = r.mois.flatMap(x => x.lignes.filter(l => l.a === a).map(l => [x.mois, l.montant]));
    return repart.length ? { ...a, repart } : a;
  });
}

function etatDuMois(x) {
  if (x.reste <= 0) {
    const pays = x.lignes.filter(l => l.p).map(l => l.p),
      dates = pays.map(p => p.date).sort(),
      moyens = [...new Set(pays.map(p => MOYENS[p.moyen]).filter(Boolean))].join(' et ');
    return ['ok', dates.length ? 'Payée le ' + dateCourte(dates[dates.length - 1]) + (moyens ? ' · ' + moyens : '') : 'Réglée par ses achats en boutique'];
  }
  if (x.paye > 0) return ['du', 'Payée en partie · reste ' + formatShekels(x.reste)];
  const reste = x.achats > 0 ? ' · reste ' + formatShekels(x.reste) : '';
  return x.mois === moisActuel() ? ['cours', 'Mois en cours' + reste] : ['du', 'Pas payée' + reste];
}

function popupPaiementsMois(id) {
  const d = deposante(id),
    du = resteDu(id),
    L = repartitionPaiements(id).mois.filter(x => x.du > 0 && /^\d{4}-\d{2}/.test(x.mois)).reverse();
  let annee = '';
  ouvrirPopup(
    `<h2>${echapperHtml(d.prenom)} ${echapperHtml(d.nom)}</h2>
    ${du > 0 ? `<div class="kv"><span>À payer</span><b class="nw">${montantAffiche(du)}</b></div><div class="btnrow" style="margin-top:14px"><button class="btn" id="pmPayer">Payer ${echapperHtml(d.prenom)}</button></div>` : ''}
    <h3 class="pmtitre">Historique des paiements</h3>
    ${L.length ? '' : '<p class="mute">Aucune vente pour l\'instant.</p>'}
    <div class="pmliste${du > 0 ? ' courte' : ''}">${L.map(x => {
      const y = x.mois.slice(0, 4),
        titre = y !== annee ? `<div class="ghd"><span>${y}</span></div>` : '',
        [k, t] = etatDuMois(x);
      annee = y;
      return `${titre}<button type="button" class="row pmois" data-mois="${x.mois}"><span class="grow"><b>${majuscule(NOMS_MOIS[+x.mois.slice(5) - 1])}</b><br><span class="small pm-${k}">${t}</span></span><span class="amt">${montantAffiche(x.du)}</span><span class="pmfl" aria-hidden="true">›</span></button>`;
    }).join('')}</div>
    ${vue.fiche === id ? '' : `<div class="horsVente"><button type="button" class="lnk" id="pmFiche">Voir la fiche ${dePrenom(d.prenom)}</button></div>`}`,
    (p, close) => {
      const pa = p.querySelector('#pmPayer');
      if (pa)
        pa.onclick = () => {
          close();
          popupPayer(d, du);
        };
      const fi = p.querySelector('#pmFiche');
      if (fi)
        fi.onclick = () => {
          close();
          allerA({ tab: vue.tab, fiche: id });
        };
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
    date = x.lignes.filter(l => l.p).map(l => l.p.date).sort().pop() || aujourdhui(),
    moyen = x.lignes.filter(l => l.p && l.p.moyen).map(l => l.p.moyen).pop() || '';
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
    <div id="pmMoyen">${choixMoyen(d, moyen)}</div>
    <div id="pmDate">${ligneDate('Date du paiement', date)}</div>
    <div class="btnrow" style="margin-top:18px"><button class="btn" id="ok">Enregistrer</button></div>
    ${x.paye > 0 ? '<div class="horsVente"><button type="button" class="lnk delDep" id="pmAnnuler">Annuler ce paiement</button></div>' : ''}</div>`,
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
        $('#pmDate').hidden = $('#pmMoyen').hidden = etat === 'non';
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
      brancherMoyen(p, m => (moyen = m));
      $('#sdBtn').onclick = () =>
        ouvrirCalendrier($('#sdBtn'), date, v => {
          date = v;
          peindre();
        });
      const garder = (montantMois, message) => {
        const avant = donnees.paiements.slice(),
          achatsAvant = donnees.achats.slice();
        changerPaiementMois(d, mois, montantMois, date, moyen);
        enregistrerDonnees();
        close();
        afficher();
        popupPaiementsMois(id);
        messageAvecAnnuler(message, () => {
          donnees.paiements = avant;
          donnees.achats = achatsAvant;
          enregistrerDonnees();
          document.querySelectorAll('.pop .x').forEach(b => b.click());
          afficher();
        });
      };
      $('#ok').onclick = () => garder(montant(), majuscule(nomDuMois(mois)) + ' corrigé');
      const an = $('#pmAnnuler');
      if (an) an.onclick = () => garder(0, 'Paiement annulé');
      peindre();
    },
  );
}
