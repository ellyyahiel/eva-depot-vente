/*
 * deposantes.js
 * Page d'accueil : la liste des déposantes, les chiffres du haut et la pop-up « Nouvelle déposante ».
 */

/* ---------- Déposantes ---------- */
const triDeposantes = () => (['bag', 'payer'].includes(donnees.settings.sort) ? donnees.settings.sort : 'az');
function pageDeposantes() {
  /* trois façons de ranger : A → Z (par défaut), « Dernier arrivage » (dernière valise en haut) ou
     « À payer d'abord » (30 déc.) : point rouge en haut, puis celles à qui on doit le mois en cours, puis les autres */
  const sort = triDeposantes();
  const old = new Date();
  old.setDate(old.getDate() - 90);
  const oldIso =
    old.getFullYear() + '-' + deuxChiffres(old.getMonth() + 1) + '-' + deuxChiffres(old.getDate());
  const lastBag = id => articlesDe(id).reduce((m, i) => (i.ajoute > m ? i.ajoute : m), '');
  const byName = (a, b) => a.prenom.localeCompare(b.prenom, 'fr');
  const rang = Object.fromEntries(
    donnees.deps.map(d => [d.id, resteDuMoisPasses(d.id) > 0 ? 0 : resteDu(d.id) > 0 ? 1 : 2]),
  );
  const list = [...donnees.deps].sort(
    sort === 'bag'
      ? (a, b) => lastBag(b.id).localeCompare(lastBag(a.id)) || byName(a, b)
      : sort === 'payer'
        ? (a, b) => rang[a.id] - rang[b.id] || byName(a, b)
        : byName,
  );
  const stock = donnees.items.length,
    tot = donnees.deps.reduce((s, d) => s + resteDu(d.id), 0);
  return `<h1>Déposantes</h1>
  <div class="stats">
    <div class="stat"><b>${donnees.deps.length}</b><span class="l">déposante${donnees.deps.length > 1 ? 's' : ''}</span></div>
    <button class="stat" id="goPieces"><b>${stock.toLocaleString('fr-FR').replace(/\s/g, ' ')}</b><span class="l">article${stock > 1 ? 's' : ''}</span></button>
    <button class="stat" id="goPay"><b>${montantAffiche(tot)}</b><span class="l">à payer</span></button>
  </div>
  <div class="qsort"><input id="q" type="search" placeholder="Chercher une déposante" aria-label="Chercher une déposante">
  <div class="sortrow"><select id="srt" aria-label="Trier"><option value="az">A → Z</option><option value="bag">Dernier arrivage</option><option value="payer">À payer d'abord</option></select></div></div>
  ${list.length ? '<p class="small mute titreCol">à payer</p>' : ''}
  <div id="dl"${list.some(d => resteDuMoisPasses(d.id) > 0) ? ' class="avecPoints"' : ''}>${list
    .map(d => {
      const it = articlesDe(d.id),
        o = resteDu(d.id),
        nOld = it.filter(i => !i.vendu && i.ajoute && i.ajoute < oldIso).length;
      return `<button class="row" data-dep="${echapperHtml(d.id)}" data-n="${echapperHtml(normaliser(d.prenom + ' ' + d.nom + ' ' + d.code))}">
    <span class="grow"><b>${resteDuMoisPasses(d.id) > 0 ? '<i class="pointListe" role="img" aria-label="Un mois n\'a pas été payé"></i>' : ''}${echapperHtml(d.prenom)} ${echapperHtml(d.nom)}</b><br><span class="small mute">${echapperHtml(d.code)} · ${it.filter(i => etatArticle(i) === 'boutique').length} en boutique</span>${nOld ? `<br><span class="oldchip">${nOld} pièce${nOld > 1 ? 's' : ''} depuis + de 3 mois</span>` : ''}</span>
    <span class="amt${o ? '' : ' rien'}">${montantAffiche(o)}</span></button>`;
    })
    .join('')}</div>
  <div style="height:90px" aria-hidden="true"></div>
  <div class="depfoot"><div class="in"><button class="btn" id="newDep">Nouvelle déposante</button></div></div>`;
}
branchements.deps = r => {
  r.querySelectorAll('[data-dep]').forEach(
    b => (b.onclick = () => allerA({ tab: 'deps', fiche: b.dataset.dep })),
  );
  r.querySelector('#q').oninput = e => {
    fermerLigne();
    const q = normaliser(e.target.value);
    r.querySelectorAll('[data-dep]').forEach(
      b => (b.style.display = b.dataset.n.includes(q) ? '' : 'none'),
    );
  };
  const srt = r.querySelector('#srt');
  srt.value = triDeposantes();
  srt.onchange = () => {
    donnees.settings.sort = srt.value;
    enregistrerDonnees();
    afficher();
  };
  r.querySelector('#newDep').onclick = () => popupNouvelleDeposante();
  r.querySelector('#goPieces').onclick = () => allerA({ tab: 'pieces' });
  r.querySelector('#goPay').onclick = () => allerA({ tab: 'pay', page: 'paiements' });
};
function popupNouvelleDeposante(after) {
  ouvrirPopup(
    `<h2>Nouvelle déposante</h2>
  ${after ? '' : `<label class="lnk impLien" id="impDep">Importer d'un fichier Excel<input type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" multiple hidden></label>`}
  <label for="np">${motDiscret('Prénom')}</label><input id="np" ${SANS_AIDE} autocapitalize="words">
  <label for="nn">${motDiscret('Nom')}</label><input id="nn" ${SANS_AIDE} autocapitalize="words">
  <label for="npa">${motDiscret('Pays')}</label><input id="npa" value="France" ${SANS_AIDE}>
  <label for="nt">${motDiscret('Téléphone')}</label><input id="nt" type="text" inputmode="tel" ${SANS_AIDE}>
  <label for="ne">${motDiscret('E-mail')}</label><input id="ne" type="text" inputmode="email" autocapitalize="off" ${SANS_AIDE}>
  <label>Langue des e-mails</label><div class="seg" id="nl"><button data-l="fr" class="on">Français</button><button data-l="en">English</button><button data-l="he">עברית</button></div>
  <label for="npc">Part reversée (% du prix sans TVA)</label><input id="npc" type="number" inputmode="numeric" value="${donnees.settings.pct}">
  <label for="nc">Code proposé</label><input id="nc" style="text-transform:uppercase;font-weight:700">
  <p class="small mute" id="ncm"></p>
  <div class="btnrow" style="margin-top:18px"><button class="btn" id="ok">Enregistrer</button></div>`,
    (p, close) => {
      const imp = p.querySelector('#impDep input');
      if (imp)
        imp.onchange = () => {
          const f = [...imp.files];
          if (!f.length) return;
          close();
          importerExcel(f);
        };
      let lang = 'fr';
      p.querySelectorAll('#nl button').forEach(
        b =>
          (b.onclick = () => {
            lang = b.dataset.l;
            p.querySelectorAll('#nl button').forEach(x => x.classList.toggle('on', x === b));
          }),
      );
      let touched = false;
      const nc = p.querySelector('#nc');
      const upd = () => {
        if (!touched)
          nc.value = proposerCode(p.querySelector('#np').value, p.querySelector('#nn').value);
        chk();
      };
      const chk = () => {
        const c = nc.value.toUpperCase().trim();
        p.querySelector('#ncm').textContent = donnees.deps.some(d => d.code === c)
          ? 'Ce code est déjà pris.'
          : c
            ? 'Ses étiquettes : ' + c + '1, ' + c + '2, ' + c + '3…'
            : '';
      };
      p.querySelector('#np').oninput = upd;
      p.querySelector('#nn').oninput = upd;
      nc.oninput = () => {
        touched = true;
        chk();
      };
      p.querySelector('#np').focus();
      p.querySelector('#ok').onclick = () => {
        const prenom = p.querySelector('#np').value.trim(),
          code = nc.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
        if (!prenom) {
          p.querySelector('#np').focus();
          return messageBref('Il manque le prénom');
        }
        if (!code || donnees.deps.some(d => d.code === code))
          return messageBref('Choisissez un autre code');
        const d = {
          id: nouvelId(),
          prenom,
          nom: p.querySelector('#nn').value.trim(),
          pays: p.querySelector('#npa').value.trim(),
          tel: p.querySelector('#nt').value.trim(),
          email: p.querySelector('#ne').value.trim(),
          langue: lang,
          pct: +p.querySelector('#npc').value || donnees.settings.pct,
          code,
        };
        donnees.deps.push(d);
        enregistrerDonnees();
        close();
        messageBref(prenom + ' est ajoutée');
        after ? after(d) : allerA({ tab: 'deps', fiche: d.id });
      };
    },
  );
}
