/*
 * reverser.js
 * Page Paiements (dans « Fin de mois », 29 déc. ; s'appelait « À reverser ») : ce qu'on doit à chaque déposante.
 */

/* ---------- Paiements ---------- */
function pagePaiements() {
  const m = new Date().getMonth();
  const list = donnees.deps
    .map(d => ({
      d,
      o: resteDu(d.id),
      paid: donnees.paiements.filter(
        p => p.depId === d.id && p.date.slice(0, 7) === aujourdhui().slice(0, 7),
      ),
    }))
    .filter(x => x.o > 0 || x.paid.length)
    .sort((a, b) => b.o - a.o);
  const tot = list.reduce((s, x) => s + x.o, 0);
  return `<h1>Paiements</h1>
  <div class="blk"><div style="font-weight:600">Total à payer en ${NOMS_MOIS[m]} ${boutonOeil()}</div><div class="money">${montantAffiche(tot)}</div>
  <p style="margin:10px 0 0"><button class="lnk" id="recap">Envoyer les récapitulatifs</button></p></div>
  ${
    list.length
      ? list
          .map(
            x => `<div class="row" style="cursor:default"><button class="lnk grow" style="color:var(--ink);text-align:left" data-dep="${echapperHtml(x.d.id)}"><b>${echapperHtml(x.d.prenom)} ${echapperHtml(x.d.nom)}</b></button>
    <span class="amt">${x.o ? montantAffiche(x.o) : ''}</span>${x.o ? `<button class="due" data-pay="${echapperHtml(x.d.id)}">À payer</button>` : '<span class="paid" aria-label="Payé">✓</span>'}</div>`,
          )
          .join('')
      : '<p class="mute" style="margin-top:16px">Rien à payer pour l\'instant.</p>'
  }`;
}
/* noter qu'une déposante a été payée (page Paiements, et pastille « n'a pas été payée » de sa fiche) */
function popupPayer(d, montant) {
  ouvrirPopup(
    `<h2>Payer ${echapperHtml(d.prenom)}</h2><div class="kv"><span>Montant</span><b>${formatShekels(montant)}</b></div>${montant === resteDu(d.id) ? `<p class="mute">Une fois payée, ${echapperHtml(d.prenom)} passe en ✓ vert.</p>` : ''}<div class="btnrow" style="margin-top:16px"><button class="btn" id="ok">J'ai payé ${echapperHtml(d.prenom)}</button></div>`,
    (p, close) => {
      p.querySelector('#ok').onclick = () => {
        donnees.paiements.push({ id: nouvelId(), depId: d.id, montant, date: aujourdhui() });
        enregistrerDonnees();
        close();
        afficher();
        messageBref(d.prenom + ' est payée');
      };
    },
  );
}
branchements.paiements = r => {
  r.querySelectorAll('[data-dep]').forEach(
    b => (b.onclick = () => allerA({ tab: 'pay', fiche: b.dataset.dep })),
  );
  r.querySelectorAll('[data-pay]').forEach(
    b =>
      (b.onclick = () => {
        const d = deposante(b.dataset.pay);
        popupPayer(d, resteDu(d.id));
      }),
  );
  r.querySelector('#recap').onclick = () =>
    ouvrirPopup(
      `<h2>Récapitulatifs du mois</h2><p>Les e-mails « Vos ventes du mois » arrivent à l'étape suivante, avec l'aperçu et le bouton « Envoyer ».</p>`,
    );
};
