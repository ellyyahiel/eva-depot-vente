/*
 * reverser.js
 * Page Paiements (dans « Fin de mois », 29 déc. ; s'appelait « À reverser ») : ce qu'on doit à chaque déposante.
 */

/* ---------- Paiements ---------- */
/* Deux grands carrés à toucher, « À payer » et « À jour » : une liste à la fois, sans traits (choisi le 30 déc.).
   vue.liste = 'jour' quand on regarde celles qui sont à jour ; la page s'ouvre toujours sur « À payer ». */
function pagePaiements() {
  const jour = vue.liste === 'jour',
    toutes = donnees.deps.map(d => ({ d, o: resteDu(d.id), tard: resteDuMoisPasses(d.id) })),
    payer = toutes.filter(x => x.o > 0).sort((a, b) => (b.tard > 0) - (a.tard > 0) || b.o - a.o),
    ajour = toutes.filter(x => x.o <= 0).sort((a, b) => (a.d.prenom + a.d.nom).localeCompare(b.d.prenom + b.d.nom, 'fr')),
    tot = payer.reduce((s, x) => s + x.o, 0),
    personnes = n => (n > 1 ? 'personnes' : 'personne'),
    carre = (k, titre, gros, petit, on) =>
      `<button type="button" data-liste="${k}" class="${on ? 'on' : ''}" aria-pressed="${on}"><span>${titre}</span><b>${gros}</b><small>${petit}</small></button>`;
  return `<h1>Paiements</h1>
  <div class="carres"><div class="carre${jour ? '' : ' on'}">${carre('payer', 'À payer', montantAffiche(tot), payer.length + ' ' + personnes(payer.length), !jour)}${boutonOeil()}</div><div class="carre${jour ? ' on' : ''}">${carre('jour', 'À jour', ajour.length, personnes(ajour.length), jour)}</div></div>
  <div class="listepay">${(jour ? listeAJour(ajour) : payer.map(x => lignePaiement(x)).join('')) || `<p class="mute" style="margin-top:28px;text-align:center">${jour ? "Personne pour l'instant." : 'Tout le monde est à jour.'}</p>`}</div>`;
}
/* Celles dont les achats en boutique ont tout réglé (mois dernier ou mois en cours) : rien à payer, mais un
   récapitulatif à envoyer. Elles sont à part, en haut de « À jour » (30 déc.). */
function moisRegleParAchats(id) {
  return repartitionPaiements(id)
    .mois.filter(x => x.mois >= moisPrecedent() && x.du > 0 && x.reste <= 0 && x.achats > 0 && !x.paye)
    .map(x => nomDuMois(x.mois));
}
function listeAJour(L) {
  const achats = [],
    payees = [],
    rien = [];
  L.forEach(x => {
    const m = moisRegleParAchats(x.d.id);
    if (m.length) achats.push(lignePaiement(x, majuscule(m.join(' et '))));
    else (donnees.paiements.some(p => p.depId === x.d.id) ? payees : rien).push(lignePaiement(x));
  });
  /* chaque catégorie a son titre, son nombre et son propre bloc gris */
  return [
    ['Réglées en achats boutique', achats],
    ['Payées', payees],
    ['Rien à payer', rien],
  ]
    .filter(([, l]) => l.length)
    .map(([t, l]) => `<section class="paygroupe"><h3><span>${t}</span><i>${l.length}</i></h3><div>${l.join('')}</div></section>`)
    .join('');
}
/* « Novembre et décembre » ; au-delà de deux mois : « 3 mois » */
function moisAPayer(id) {
  const L = resteDuParMois(id)
    .filter(([, m]) => m > 0)
    .map(([k]) => (/^\d{4}-\d{2}/.test(k) ? nomDuMois(k) : "l'année d'avant"));
  return L.length > 2 ? L.length + ' mois' : majuscule(L.join(' et '));
}
function lignePaiement({ d, o, tard }, note) {
  const dernier = donnees.paiements
    .filter(p => p.depId === d.id)
    .map(p => p.date)
    .sort()
    .pop();
  const sous = note || (o > 0 ? moisAPayer(d.id) : dernier ? 'Payée le ' + dateCourte(dernier) : '');
  return `<button type="button" class="row" data-dep="${echapperHtml(d.id)}"><span class="grow"><b>${echapperHtml(d.prenom)} ${echapperHtml(d.nom)}</b>${sous ? `<span class="${o <= 0 ? 'pm-ok' : tard > 0 ? 'pm-du' : 'pm-cours'}">${sous}</span>` : ''}</span><span class="amt${o > 0 ? '' : ' rien'}">${montantAffiche(Math.max(0, o))}</span></button>`;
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
};
