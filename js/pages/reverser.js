/*
 * reverser.js
 * Page Paiements (dans « Fin de mois », 29 déc. ; s'appelait « À reverser ») : ce qu'on doit à chaque déposante.
 */

/* ---------- Paiements ---------- */
/* Deux mots au milieu, « À payer 4 · À jour 8 » : une liste à la fois (choisi le 30 déc.).
   vue.liste = 'jour' quand on regarde celles qui sont à jour ; la page s'ouvre toujours sur « À payer ». */
function pagePaiements() {
  const m = new Date().getMonth(),
    jour = vue.liste === 'jour',
    toutes = donnees.deps.map(d => ({ d, o: resteDu(d.id), tard: resteDuMoisPasses(d.id) })),
    payer = toutes.filter(x => x.o > 0).sort((a, b) => (b.tard > 0) - (a.tard > 0) || b.o - a.o),
    ajour = toutes.filter(x => x.o <= 0).sort((a, b) => (a.d.prenom + a.d.nom).localeCompare(b.d.prenom + b.d.nom, 'fr')),
    tot = payer.reduce((s, x) => s + x.o, 0),
    mot = (k, t, n, on) =>
      `<button type="button" data-liste="${k}" class="${on ? 'on' : ''}" aria-pressed="${on}">${t} <i>${n}</i></button>`;
  return `<h1>Paiements</h1>
  <div class="blk"><div style="font-weight:600">Total à payer en ${NOMS_MOIS[m]} ${boutonOeil()}</div><div class="money">${montantAffiche(tot)}</div>
  <p style="margin:10px 0 0"><button class="lnk" id="recap">Envoyer les récapitulatifs</button></p></div>
  <div class="artong payong">${mot('payer', 'À payer', payer.length, !jour)}${mot('jour', 'À jour', ajour.length, jour)}</div>
  ${(jour ? ajour : payer).map(lignePaiement).join('') || `<p class="mute" style="margin-top:20px;text-align:center">${jour ? "Personne pour l'instant." : 'Tout le monde est à jour.'}</p>`}`;
}
function lignePaiement({ d, o, tard }) {
  const mois = resteDuParMois(d.id)
      .map(([k]) => k)
      .filter(k => k < moisActuel() && /^\d{4}-\d{2}/.test(k)),
    dernier = donnees.paiements
      .filter(p => p.depId === d.id)
      .map(p => p.date)
      .sort()
      .pop();
  let sous = '';
  if (tard > 0) {
    const quand = mois.length === 1 ? dePrenom(nomDuMois(mois[0])) : 'des mois passés';
    sous = `<span class="small pm-du">${tard < o ? 'Dont ' + montantAffiche(tard) + ' ' + quand : 'Pas payée : ' + (mois.length === 1 ? nomDuMois(mois[0]) : mois.length + ' mois')}</span>`;
  } else if (o <= 0 && dernier) sous = `<span class="small pm-ok">Payée le ${dateCourte(dernier)}</span>`;
  return `<button type="button" class="row" data-dep="${echapperHtml(d.id)}"><span class="grow"><b>${echapperHtml(d.prenom)} ${echapperHtml(d.nom)}</b>${sous ? '<br>' + sous : ''}</span><span class="amt${o > 0 ? '' : ' rien'}">${montantAffiche(Math.max(0, o))}</span></button>`;
}
/* noterPaiement est dans paiements-mois.js */
function popupPayer(d, montant) {
  ouvrirPopup(
    `<h2>Payer ${echapperHtml(d.prenom)}</h2><div class="kv"><span>Montant</span><b>${formatShekels(montant)}</b></div><p class="mute">Une fois payée, ${echapperHtml(d.prenom)} passe dans « À jour ».</p>${choixMoyen(d)}<div class="btnrow" style="margin-top:16px"><button class="btn" id="ok">J'ai payé ${echapperHtml(d.prenom)}</button></div>`,
    (p, close) => {
      demanderMoyen(p, close, d, montant);
    },
  );
}
branchements.paiements = r => {
  r.querySelectorAll('[data-dep]').forEach(
    b => (b.onclick = () => popupPaiementsMois(b.dataset.dep)), /* son historique, sur place (30 déc.) */
  );
  r.querySelectorAll('[data-liste]').forEach(
    b =>
      (b.onclick = () => {
        vue.liste = b.dataset.liste;
        afficher();
      }),
  );
  r.querySelector('#recap').onclick = () => allerA({ tab: 'pay', page: 'envoi' });
};
