/*
 * articles.js
 * Onglet Articles : recherche, liste rangée par groupes, mode Sélectionner, bloc des ventes du mois, panneau « Filtres » (déposantes, état, type, marque, tri).
 */

/* ---------- Recherche ---------- */
function rechercher(q, stockOnly) {
  q = q.trim();
  if (!q) return [];
  const pool = donnees.items.filter(i => !stockOnly || estEnStock(i));
  const c = normaliserCode(q);
  const byCode = pool.filter(i => i.code === c || (/^[A-Z]+\d*$/.test(c) && i.code.startsWith(c)));
  if (byCode.length) return byCode.slice(0, 8);
  const w = normaliser(q).split(/\s+/).filter(Boolean);
  return pool
    .filter(i => {
      const t = normaliser(i.libelle + ' ' + deposante(i.depId).prenom);
      return w.every(x => t.includes(x));
    })
    .slice(0, 12);
}
const ligneResultat = (
  i,
  sel,
) => `<button class="row" data-it="${echapperHtml(i.id)}" ${sel ? 'style="background:var(--blk)"' : ''}>
  <span class="thumb" style="width:56px;height:56px;flex:none;${i.photo ? `background-image:url('${i.photo}')` : ''}"></span>
  <span class="grow"><b>${echapperHtml(i.libelle)}</b><br><span class="small mute">${echapperHtml(i.code)} · ${echapperHtml(deposante(i.depId).prenom)}${i.vendu ? ' · déjà vendu' : i.etat && i.etat !== 'boutique' ? ' · ' + NOMS_ETATS[i.etat].toLowerCase() : ''}</span></span>
  <span class="amt">${formatShekels(i.vendu ? i.vendu.prix : prixVente(i))}</span></button>`;

/* ---------- Pièces : recherche + mode Sélectionner ----------
   La recherche reste utilisable pendant la sélection : on tape « car 22 »,
   on coche, on efface, et les pièces déjà cochées restent cochées. */
let selection = { on: false, ids: new Set(), q: '' };
let articlesAffiches = [];
const FILTRES_VIDES = () => ({ dep: [], type: [], marque: [], rendus: false, tri: '' });
/* onglet : 'boutique' ou 'vendus' (les deux mots soulignés de la page Articles) */
let filtresArticles = { onglet: 'boutique', mode: 'list', f: FILTRES_VIDES() };
function filtrerArticles(list, q) {
  q = q.trim();
  if (!q) return null;
  const c = normaliserCode(q);
  if (/^\d*[A-Z]+\d+$/.test(c)) {
    const ex = list.filter(i => i.code === c);
    if (ex.length) return new Set(ex.map(i => i.id));
    const pre = list.filter(i => i.code.startsWith(c));
    if (pre.length) return new Set(pre.map(i => i.id));
  }
  const w = normaliser(q).split(/\s+/).filter(Boolean);
  return new Set(
    list
      .filter(i => {
        const d = deposante(i.depId) || {};
        const t = normaliser(
          i.code + ' ' + i.libelle + ' ' + (d.prenom || '') + ' ' + (d.nom || ''),
        );
        return w.every(x => t.includes(x));
      })
      .map(i => i.id),
  );
}
const outilsArticles = () =>
  `<div class="pqrow"><input id="pq" type="search" placeholder="Chercher : CAR22, veste…" aria-label="Chercher une pièce" autocomplete="off" autocapitalize="characters" value="${echapperHtml(selection.q)}"><button class="pill grey" id="selBtn">Select</button></div>`;
/* liste des articles : code à la ligne, sans prénom ; avec « Tout », rangée par groupes (En boutique, …, Vendus) avec un tampon sur les vendus (maquette C, 13 déc.) */
const GROUPES = [
  ['boutique', 'En boutique'],
  ['rendu', 'Rendus à la déposante'],
  ['retire', 'Plus à vendre'],
  ['vendu', 'Vendus'],
];
function carteArticle(i, mode) {
  const mk = '<span class="pickmark" aria-hidden="true">✓</span>';
  if (mode === 'photos')
    return `<button class="card" data-it="${echapperHtml(i.id)}">${mk}
     <div class="ph" ${i.photo ? `style="background-image:url('${i.photo}')"` : ''}></div>
     ${i.vendu ? '<span class="sold-flag">Vendu</span>' : i.etat && i.etat !== 'boutique' ? `<span class="sold-flag" style="background:var(--mute)">${NOMS_ETATS[i.etat]}</span>` : ''}
     <div class="meta"><div style="font-weight:600;line-height:1.25">${echapperHtml(i.libelle)}</div><div class="small mute">${echapperHtml(i.code)} · <span class="nw">${formatShekels(i.vendu ? i.vendu.prix : prixVente(i))}</span></div></div></button>`;
  const sub = i.vendu
    ? ` · <span class="sdt">le ${dateCourte(i.vendu.date)}</span>`
    : i.etat && i.etat !== 'boutique'
      ? ' · ' + NOMS_ETATS[i.etat].toLowerCase()
      : '';
  return `<button class="row" data-it="${echapperHtml(i.id)}">${mk}<span class="thumb pthumb" style="${i.photo ? `background-image:url('${i.photo}')` : ''}">${i.vendu ? '<span class="mstamp">Vendu</span>' : ''}</span><span class="grow"><b class="pn">${echapperHtml(i.libelle)}</b><span class="small mute pc">${echapperHtml(i.code)}${sub}</span></span><span class="amt">${formatShekels(i.vendu ? i.vendu.prix : prixVente(i))}</span></button>`;
}
function listeArticles(list, mode, showDep, group) {
  articlesAffiches = list;
  const wrap = items =>
    mode === 'photos'
      ? `<div class="grid">${items.map(i => carteArticle(i, mode)).join('')}</div>`
      : items.map(i => carteArticle(i, mode)).join('');
  let body;
  if (group) {
    const g = GROUPES.map(([k, l]) => [l, list.filter(i => etatArticle(i) === k)]).filter(
      x => x[1].length,
    );
    body = g
      .map(
        ([l, items]) =>
          `<div class="grp"><div class="ghd"><span>${l}</span></div>${wrap(items)}</div>`,
      )
      .join('');
  } else body = wrap(list);
  return `<div id="pcs">${body}</div><p class="mute" id="pnone" hidden>Rien trouvé. Essayez un autre code ou un autre mot.</p>`;
}
const barreSelection = () =>
  `<div id="selsp" style="height:170px;display:none" aria-hidden="true"></div><div class="depfoot" id="selbar" style="display:none"><div class="in"><div class="selcount"><button type="button" class="selall" id="selAll" aria-pressed="false"><span class="pickmark" aria-hidden="true">✓</span><span>Tout sélectionner</span></button><div class="seltxt"><b id="seln">0</b> <span id="sellbl">sélectionné</span></div></div><div class="selbtns"><button class="btn ghost" id="selNo">Annuler</button><button class="btn" id="selGo" style="border-radius:10px">Continuer</button></div></div></div>`;

/* page Articles : met à jour « En boutique 8 · Vendus 6 » et dit quel onglet montrer.
   Si la recherche ne trouve rien dans l'onglet choisi mais trouve dans l'autre, on montre l'autre :
   elle tape un code, elle voit l'article, qu'il soit vendu ou pas. */
function ongletAffiche(r, box, trouves) {
  const boutons = [...r.querySelectorAll('[data-onglet-btn]')];
  if (!boutons.length) return null;
  const nb = (o, sansTitre) =>
    [...box.querySelectorAll(`[data-onglet=${o}]${sansTitre ? ':not(.apart)' : ''} [data-it]`)].filter(
      b => !trouves || trouves.has(b.dataset.it),
    ).length;
  const choisi = filtresArticles.onglet,
    autre = choisi === 'vendus' ? 'boutique' : 'vendus';
  const montre = (trouves || nombreFiltres()) && !nb(choisi) && nb(autre) ? autre : choisi;
  boutons.forEach(b => {
    const on = b.dataset.ongletBtn === montre;
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', on);
    b.querySelector('i').textContent = nb(b.dataset.ongletBtn, true); /* sans les articles rendus */
  });
  return montre;
}
function brancherArticles(r, open) {
  const box = r.querySelector('#pcs'),
    pq = r.querySelector('#pq');
  if (!box || !pq) return;
  const list = articlesAffiches,
    byId = new Map(list.map(i => [i.id, i]));
  const picked = () => [...selection.ids].map(id => byId.get(id)).filter(Boolean);
  const apply = () => {
    fermerLigne();
    selection.q = pq.value;
    const f = filtrerArticles(list, pq.value);
    const onglet = ongletAffiche(r, box, f);
    let n = 0;
    box.querySelectorAll('[data-it]').forEach(b => {
      const g = b.closest('[data-onglet]');
      const ok = (!f || f.has(b.dataset.it)) && (!g || g.dataset.onglet === onglet);
      b.style.display = ok ? '' : 'none';
      if (ok) n++;
    });
    box.querySelectorAll('.grp').forEach(g => {
      g.style.display = [...g.querySelectorAll('[data-it]')].some(b => b.style.display !== 'none')
        ? ''
        : 'none';
    });
    r.querySelector('#pnone').hidden = n > 0 || !list.length;
  };
  const upd = () => {
    box.classList.toggle('selmode', selection.on);
    box
      .querySelectorAll('[data-it]')
      .forEach(b => b.classList.toggle('picked', selection.ids.has(b.dataset.it)));
    const k = picked().length;
    r.querySelector('#selbar').style.display = selection.on ? '' : 'none';
    r.querySelector('#selsp').style.display = selection.on ? '' : 'none';
    r.querySelector('#seln').textContent = k;
    r.querySelector('#sellbl').textContent =
      k > 1 ? 'sélectionnés' : 'sélectionné';
    const g = r.querySelector('#selGo');
    g.disabled = !k;
    g.style.opacity = k ? '' : '.4';
    const vis = visibles(),
      tous = vis.length > 0 && vis.every(id => selection.ids.has(id));
    const sa = r.querySelector('#selAll');
    sa.classList.toggle('on', tous);
    sa.setAttribute('aria-pressed', tous ? 'true' : 'false');
  };
  /* les articles visibles (avec la recherche en cours) */
  const visibles = () =>
    [...box.querySelectorAll('[data-it]')]
      .filter(b => b.style.display !== 'none')
      .map(b => b.dataset.it);
  pq.oninput = apply;
  pq.onkeydown = e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      pq.blur();
    }
  };
  r.querySelector('#selBtn').onclick = () => {
    selection.on = !selection.on;
    if (!selection.on) selection.ids.clear();
    /* « Select » n'ouvre pas le clavier : seulement si elle touche la recherche (29 déc.) */
    afficher();
  };
  box.querySelectorAll('[data-it]').forEach(
    b =>
      (b.onclick = () => {
        const id = b.dataset.it;
        if (!selection.on) return open(id);
        selection.ids.has(id) ? selection.ids.delete(id) : selection.ids.add(id);
        upd();
      }),
  );
  r.querySelector('#selGo').onclick = () => popupActions(picked());
  /* « Tout » : coche tous les articles visibles, ou les décoche s'ils l'étaient déjà (14 déc.) */
  r.querySelector('#selAll').onclick = () => {
    const vis = visibles();
    const tous = vis.length > 0 && vis.every(id => selection.ids.has(id));
    vis.forEach(id => (tous ? selection.ids.delete(id) : selection.ids.add(id)));
    upd();
  };
  r.querySelector('#selNo').onclick = () => {
    selection.on = false;
    selection.ids.clear();
    afficher();
  };
  apply();
  upd();
}
function popupActions(all) {
  const l = all.filter(i => !i.vendu),
    nSold = all.length - l.length;
  if (!l.length) return messageBref('Ces pièces sont déjà vendues');
  const pl = (k, a, b) => (k > 1 ? b : a),
    n = l.length,
    codes = x => x.map(i => echapperHtml(i.code)).join(', ');
  ouvrirPopup(
    `<h2>${n} ${pl(n, 'article sélectionné', 'articles sélectionnés')}</h2>
  ${nSold ? `<p class="small mute" style="margin-top:-6px">${nSold} ${pl(nSold, 'pièce déjà vendue est laissée', 'pièces déjà vendues sont laissées')} de côté.</p>` : ''}
  <div id="acts">
    <button class="row" data-a="sold" ${l.every(estEnStock) ? '' : 'hidden'}><span class="grow"><b>${pl(n, 'Vendue', 'Vendues')} au prix affiché</b><br><span class="small mute">${formatShekels(l.reduce((s, i) => s + prixVente(i), 0))} · touchez pour voir ou modifier les prix</span></span><span class="mute">›</span></button>
    <button class="row" data-a="out"><span class="grow"><b>Retirer de la vente</b><br><span class="small mute">Rendue à la déposante ou plus à vendre</span></span><span class="mute">›</span></button>
    <button class="row" data-a="boutique"><span class="grow"><b>Remettre en boutique</b></span><span class="mute">›</span></button>
    <button class="row" data-a="del"><span class="grow"><b style="color:var(--red)">Supprimer de l'appli</b><br><span class="small mute">Pour un article entré par erreur</span></span><span class="mute">›</span></button>
    <p style="text-align:center;margin-top:14px;display:flex;flex-direction:column;align-items:center;gap:14px"><button class="lnk" id="lab">Imprimer les étiquettes</button><button class="lnk" id="selXL">Créer un tableau Excel</button></p>
  </div>
  <div id="step"></div>`,
    (p, close) => {
      const acts = p.querySelector('#acts'),
        step = p.querySelector('#step');
      const show = html => {
        acts.style.display = 'none';
        step.innerHTML =
          '<p style="margin:0 0 10px"><button class="lnk" id="bk">Retour</button></p>' + html;
        step.querySelector('#bk').onclick = () => {
          step.innerHTML = '';
          acts.style.display = '';
        };
      };
      const done = msg => {
        enregistrerDonnees();
        selection = { on: false, ids: new Set(), q: '' };
        close();
        afficher();
        messageBref(msg);
      };
      p.querySelector('#lab').onclick = () => {
        close();
        popupEtiquettes(l);
      };
      p.querySelector('#selXL').onclick = () => {
        close();
        excelSelection(l);
      };
      p.querySelector('[data-a=sold]').onclick = () => {
        show(`<p style="font-weight:600;margin:0 0 6px">Prix de vente</p>${l.map((i, k) => `<div class="kv" style="align-items:center"><span><b>${echapperHtml(i.code)}</b> · ${echapperHtml(i.libelle)}</span><span style="display:flex;align-items:center;gap:6px"><input data-k="${k}" type="number" inputmode="numeric" value="${prixVente(i)}" aria-label="Prix de ${echapperHtml(i.code)}" class="casePrix"><span>₪</span></span></div>`).join('')}
      <div class="kv" style="border-top:1px solid var(--line);margin-top:6px;padding-top:10px;font-weight:700"><span>Total</span><span class="nw" id="tot"></span></div>
      <p class="small mute">${pl(n, 'Vendue', 'Vendues')} aujourd'hui.</p>
      <div class="btnrow" style="margin-top:14px"><button class="btn" id="ok">${pl(n, 'Marquer vendue', 'Marquer les ' + n + ' vendues')}</button></div>`);
        const ins = [...step.querySelectorAll('input[data-k]')];
        const tot = () => {
          step.querySelector('#tot').textContent = formatShekels(
            ins.reduce((s, x) => s + (+x.value || 0), 0),
          );
        };
        ins.forEach(x => (x.oninput = tot));
        tot();
        step.querySelector('#ok').onclick = () => {
          l.forEach((i, k) => {
            const pr = +ins[k].value || 0,
              o = deposante(i.depId);
            i.vendu = {
              date: aujourdhui(),
              prix: pr,
              pct: o.pct,
              part: partDeposante(i.prix, o.pct),
              estime: i.prix,
            };
          });
          done(n + ' ' + pl(n, 'pièce vendue', 'pièces vendues'));
        };
      };
      p.querySelector('[data-a=out]').onclick = () => {
        show(
          `<p style="margin:0 0 12px">${pl(n, 'Cette pièce est', 'Ces ' + n + ' pièces sont')} :</p><div class="big2"><button class="btn" data-o="rendu">${pl(n, 'Rendue', 'Rendues')} à la déposante</button><button class="btn ghost" data-o="retire">Plus à vendre</button></div>`,
        );
        step.querySelectorAll('[data-o]').forEach(
          b =>
            (b.onclick = () => {
              const etat = b.dataset.o;
              const msg = n + ' ' + pl(n, 'pièce retirée', 'pièces retirées') + ' de la vente';
              /* on propose aussi de les supprimer (ex. articles entrés pour s'entraîner) — 14 déc. */
              demanderSuppression(
                pl(
                  n,
                  "Retiré de la vente. Voulez-vous aussi le supprimer de l'appli ?",
                  "Retirés de la vente. Voulez-vous aussi les supprimer de l'appli ?",
                ),
                () => {
                  l.forEach(i => (i.etat = etat));
                  done(msg);
                },
                etat,
              );
            }),
        );
      };
      const move = to => {
        const deja = 'en boutique';
        const already = l.filter(i => etatArticle(i) === to),
          todo = l.filter(i => etatArticle(i) !== to);
        const msg = k =>
          k +
          ' ' +
          pl(k, 'pièce remise', 'pièces remises') +
          ' en boutique';
        const apply = () => {
          todo.forEach(i => (i.etat = null));
          done(msg(todo.length));
        };
        if (!already.length) return apply();
        if (!todo.length) {
          show(
            `<p>${pl(n, 'Cette pièce est', 'Ces pièces sont')} déjà ${deja} : <b>${codes(already)}</b>.</p><div class="btnrow"><button class="btn" id="ok">D'accord</button></div>`,
          );
          step.querySelector('#ok').onclick = close;
          return;
        }
        show(`<p><b>${already.length} ${pl(already.length, 'pièce était', 'pièces étaient')} déjà ${deja}</b> : ${codes(already)}.</p>
      <p>${pl(todo.length, "L'autre pièce", 'Les ' + todo.length + ' autres')} : ${codes(todo)}.</p>
      <div class="btnrow" style="margin-top:14px"><button class="btn" id="ok">Remettre ${pl(todo.length, "l'autre", 'les ' + todo.length + ' autres')} ${deja}</button></div>`);
        step.querySelector('#ok').onclick = apply;
      };
      /* supprimer = mettre dans la corbeille pendant 30 jours (20 déc.) */
      const demanderSuppression = (titre, sinon, etatAvant) => {
        show(`<p style="font-weight:600;margin:0 0 6px">${titre}</p>
      <p class="small mute" style="margin:0 0 14px">${codes(l)} · ${pl(n, 'Cet article ira', 'Ces articles iront')} dans la corbeille pendant 30 jours.</p>
      <div class="big2"><button class="btn" id="keepIt">${sinon ? 'Non, ' + pl(n, 'le garder', 'les garder') : 'Non, annuler'}</button><button class="btn ghost" id="delIt" style="color:var(--red);border-color:var(--red)">Oui, ${pl(n, 'le supprimer', 'les supprimer')}</button></div>`);
        step.querySelector('#keepIt').onclick = sinon || close;
        step.querySelector('#delIt').onclick = () => {
          if (etatAvant) l.forEach(i => (i.etat = etatAvant)); /* retirées puis supprimées */
          const entrees = corbeilleArticles(l);
          enregistrerDonnees();
          selection = { on: false, ids: new Set(), q: '' };
          close();
          afficher();
          messageAvecAnnuler(
            n + ' ' + pl(n, 'article mis', 'articles mis') + ' dans la corbeille',
            () => {
              entrees.forEach(remettreEntree);
              enregistrerDonnees();
              afficher();
            },
          );
        };
      };
      p.querySelector('[data-a=del]').onclick = () =>
        demanderSuppression(pl(n, 'Supprimer cet article ?', 'Supprimer ces ' + n + ' articles ?'));
      p.querySelector('[data-a=boutique]').onclick = () => move('boutique');
    },
  );
}
/* type et marque reconnus tout seuls dans la description (13 déc.) : aucune case en plus à remplir */
const sansAccents = t =>
  String(t || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
const TYPES = [
  ['Manteaux', ['manteau', 'trench', 'parka', 'doudoune', 'caban', 'duffle']],
  ['Vestes', ['veste', 'blazer', 'blouson', 'perfecto', 'tailleur']],
  ['Robes', ['robe']],
  ['Jupes', ['jupe']],
  ['Pantalons', ['pantalon', 'jean', 'short', 'legging', 'salopette']],
  ['Pulls', ['pull', 'gilet', 'cardigan', 'sweat', 'chandail', 'maille']],
  [
    'Hauts',
    [
      'chemise',
      'chemisier',
      'top',
      't-shirt',
      'tee-shirt',
      'tshirt',
      'blouse',
      'debardeur',
      'body',
      'polo',
      'tunique',
    ],
  ],
  ['Sacs', ['sac', 'pochette', 'cabas', 'besace', 'cartable']],
  [
    'Chaussures',
    [
      'chaussure',
      'botte',
      'bottine',
      'escarpin',
      'sandale',
      'basket',
      'mocassin',
      'ballerine',
      'mule',
      'derby',
      'espadrille',
    ],
  ],
  [
    'Accessoires',
    [
      'foulard',
      'echarpe',
      'ceinture',
      'chapeau',
      'bonnet',
      'casquette',
      'lunette',
      'eyewear',
      'bijou',
      'collier',
      'bracelet',
      'montre',
      'gant',
      'carre',
      'etole',
      'portefeuille',
      'boucle',
    ],
  ],
];
const MARQUES = [
  'Hermès',
  'Chanel',
  'Louis Vuitton',
  'Dior',
  'Gucci',
  'Prada',
  'Saint Laurent',
  'YSL',
  'Céline',
  'Chloé',
  'Balenciaga',
  'Burberry',
  'Max Mara',
  'Sandro',
  'Maje',
  'Zadig & Voltaire',
  'Isabel Marant',
  'Sézane',
  'A.P.C.',
  'Equipment',
  'The Kooples',
  'Ba&sh',
  'Fendi',
  'Givenchy',
  'Valentino',
  'Bottega Veneta',
  'Loewe',
  'Miu Miu',
  'Jacquemus',
  'Ganni',
  'Acne Studios',
  'Comptoir des Cotonniers',
  'Claudie Pierlot',
  'Kenzo',
  'Lanvin',
  'Moncler',
  'Ralph Lauren',
  'Tommy Hilfiger',
  'Lacoste',
  "Levi's",
  'Zara',
  'Mango',
  'COS',
  'Massimo Dutti',
  'Vanessa Bruno',
  'Paul & Joe',
  'Armani',
  'Versace',
  'Dolce & Gabbana',
  'Michael Kors',
  'Longchamp',
  'Furla',
  "Tod's",
  'Ferragamo',
  'Ray-Ban',
  'Le Specs',
  'Dsquared2',
  'Hugo Boss',
  'Repetto',
  'Golden Goose',
  'Veja',
  'Converse',
  'Nike',
  'Adidas',
  'New Balance',
  'Birkenstock',
  'Rag & Bone',
  'Alaïa',
  'Courrèges',
  'Marni',
  'Proenza Schouler',
  'Self-Portrait',
  'Rouje',
  'American Vintage',
  'Bash',
  'Maison Margiela',
  'Off-White',
  'Stella McCartney',
  'Tory Burch',
  'Kate Spade',
  'Coach',
  'Mulberry',
  'Jimmy Choo',
  'Manolo Blahnik',
  'Christian Louboutin',
  'Sergio Rossi',
  'Stuart Weitzman',
  'Uniqlo',
  'H&M',
];
const MARQUES_TRIEES = MARQUES.map(b => [b, sansAccents(b)]).sort(
  (a, b) => b[1].length - a[1].length,
);
function typeArticle(i) {
  const t = ' ' + sansAccents(i.libelle).replace(/[^a-z0-9&'-]+/g, ' ') + ' ';
  for (const [n, ks] of TYPES) if (ks.some(k => t.includes(' ' + k))) return n;
  return 'Autre';
}
function marqueArticle(i) {
  const t = sansAccents(i.libelle);
  for (const [b, k] of MARQUES_TRIEES) {
    const rx = new RegExp('(^|[^a-z])' + k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^a-z])');
    if (rx.test(t)) return b === 'YSL' ? 'Saint Laurent' : b === 'Bash' ? 'Ba&sh' : b;
  }
  return null;
}
/* bloc des ventes en haut de la page Articles (maquette B, 13 déc.) */
const MOIS_ABREGES = [
  'janv.',
  'févr.',
  'mars',
  'avr.',
  'mai',
  'juin',
  'juil.',
  'août',
  'sept.',
  'oct.',
  'nov.',
  'déc.',
];
const venduDansPeriode = (i, R) => i.vendu && i.vendu.date >= R.a && i.vendu.date < R.b;
/* la période choisie : un mois (« 2026-12 ») ou toute une année (« 2026 »), et la période d'avant pour comparer */
function bornesPeriode(per) {
  const cetteAnnee = new Date().getFullYear();
  if (per.length === 4) {
    const y = +per;
    return {
      a: y + '-01-01',
      b: y + 1 + '-01-01',
      pa: y - 1 + '-01-01',
      /* l'année en cours n'est pas finie : on la compare à l'année d'avant arrêtée au même jour */
      pb: y === cetteAnnee ? y - 1 + aujourdhui().slice(4) + '~' : y + '-01-01',
      lab: String(y),
      cmp: String(y - 1),
    };
  }
  const [y, m] = per.split('-').map(Number),
    p = new Date(y, m - 2, 1);
  const iso = d => d.getFullYear() + '-' + deuxChiffres(d.getMonth() + 1) + '-01';
  return {
    a: iso(new Date(y, m - 1, 1)),
    b: iso(new Date(y, m, 1)),
    pa: iso(p),
    pb: iso(new Date(y, m - 1, 1)),
    lab: NOMS_MOIS[m - 1].toLowerCase() + (y !== cetteAnnee ? ' ' + y : ''),
    cmp: MOIS_ABREGES[p.getMonth()],
  };
}
function moisEnCours() {
  const n = new Date();
  return n.getFullYear() + '-' + deuxChiffres(n.getMonth() + 1);
}
function moisChoisiArticles() {
  return donnees.settings.artMonth || moisEnCours();
}
/* petit calendrier des mois (maquette A, 29 déc.) : l'année en haut avec ses flèches, 12 mois, « Toute l'année » */
function ouvrirChoixPeriode(bouton, choisi, onChoix, moisSeulement) {
  const deja = document.querySelector('.permenu');
  if (deja) return deja.fermer();
  const maintenant = moisEnCours(),
    max = +maintenant.slice(0, 4),
    premiere = donnees.items
      .filter(i => i.vendu)
      .map(i => +i.vendu.date.slice(0, 4))
      .reduce((a, b) => Math.min(a, b), max - 1);
  let annee = +choisi.slice(0, 4);
  const box = document.createElement('div');
  box.className = 'permenu';
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-label', 'Choisir le mois ou l’année');
  const dessiner = () => {
    const mois = MOIS_ABREGES.map((n, k) => {
      const v = annee + '-' + deuxChiffres(k + 1);
      return `<button type="button" data-per="${v}" class="${v === choisi ? 'on' : ''}" ${v > maintenant ? 'disabled' : ''}>${n[0].toUpperCase() + n.slice(1)}</button>`;
    }).join('');
    box.innerHTML = `<div class="perh"><button type="button" data-an="-1" aria-label="Année précédente" ${annee <= premiere ? 'disabled' : ''}>‹</button><b>${annee}</b><button type="button" data-an="1" aria-label="Année suivante" ${annee >= max ? 'disabled' : ''}>›</button></div>
    <div class="perg">${mois}${moisSeulement ? '' : `<button type="button" data-per="${annee}" class="pertout ${String(annee) === choisi ? 'on' : ''}">Toute l'année ${annee}</button>`}</div>`;
    box.querySelectorAll('[data-an]').forEach(
      b =>
        (b.onclick = e => {
          e.stopPropagation();
          annee += +b.dataset.an;
          dessiner();
        }),
    );
    box.querySelectorAll('[data-per]').forEach(
      b =>
        (b.onclick = () => {
          box.fermer();
          onChoix(b.dataset.per);
        }),
    );
  };
  const dehors = e => {
    if (!box.contains(e.target) && !bouton.contains(e.target)) box.fermer();
  };
  box.fermer = () => {
    box.remove();
    bouton.setAttribute('aria-expanded', 'false');
    document.removeEventListener('click', dehors, true);
  };
  dessiner();
  bouton.closest('.sblk').appendChild(box);
  bouton.setAttribute('aria-expanded', 'true');
  document.addEventListener('click', dehors, true);
}
function blocVentes() {
  const R = bornesPeriode(moisChoisiArticles());
  const cur = donnees.items.filter(i => venduDansPeriode(i, R)),
    prev = donnees.items.filter(i => venduDansPeriode(i, { a: R.pa, b: R.pb }));
  const tot = cur.reduce((t, i) => t + i.vendu.prix, 0),
    ptot = prev.reduce((t, i) => t + i.vendu.prix, 0),
    kept = cur.reduce((t, i) => t + i.vendu.prix - (i.vendu.part || 0), 0);
  const pc = ptot ? Math.round(((tot - ptot) / ptot) * 100) : null;
  return `<div class="blk sblk"><div class="sttl"><button type="button" class="ddb ttl" id="perBtn" aria-haspopup="dialog" aria-expanded="false"><span>Vendu en ${R.lab}</span>${ICONES.chev}</button>${boutonOeil()}</div>
  <div class="money">${montantAffiche(tot)}${pc !== null && !donnees.hide ? `<span class="cmp ${pc < 0 ? 'down' : ''}">${pc >= 0 ? '+ ' : '− '}${Math.abs(pc)} % vs ${R.cmp}</span>` : ''}</div>
  <div class="stri"><div><b>${cur.length}</b><span>vendu${cur.length > 1 ? 's' : ''}</span></div><div><b>${donnees.items.filter(i => etatArticle(i) === 'boutique').length}</b><span>en boutique</span></div><div><b>${montantAffiche(kept)}</b><span>pour vous</span></div></div></div>`;
}
/* « Trier par » : sans choix, les articles sont rangés par code.
   Les articles venus des anciens Excel n'ont pas de date d'ajout : ils comptent comme les plus anciens. */
const TRIS = [
  ['prixMoins', 'Prix croissant'],
  ['prixPlus', 'Prix décroissant'],
  ['recent', 'Plus récentes'],
  ['ancien', 'Plus anciennes'],
];
const prixAffiche = i => (i.vendu ? i.vendu.prix : prixVente(i)) || 0;
function comparerArticles(tri) {
  const parCode = (a, b) => a.code.localeCompare(b.code, 'fr', { numeric: true });
  const date = i => i.ajoute || '';
  const ordre = {
    prixMoins: (a, b) => prixAffiche(a) - prixAffiche(b),
    prixPlus: (a, b) => prixAffiche(b) - prixAffiche(a),
    recent: (a, b) => date(b).localeCompare(date(a)),
    ancien: (a, b) => date(a).localeCompare(date(b)),
  }[tri];
  return (a, b) => (ordre && ordre(a, b)) || parCode(a, b);
}
function correspondFiltres(i, F) {
  return (
    (!F.rendus || etatArticle(i) === 'rendu') &&
    (!F.dep.length || F.dep.includes(i.depId)) &&
    (!F.type.length || F.type.includes(typeArticle(i))) &&
    (!F.marque.length || F.marque.includes(marqueArticle(i) || 'Autre'))
  );
}
function articlesFiltres(F) {
  return donnees.items.filter(i => correspondFiltres(i, F)).sort(comparerArticles(F.tri));
}
function nombreFiltres() {
  const F = filtresArticles.f;
  return F.dep.length + F.type.length + F.marque.length + (F.rendus ? 1 : 0);
}
/* les deux listes de la page Articles. « Vendus » : les dernières ventes en haut (sauf si un tri est choisi).
   Les articles rendus ou plus à vendre restent en bas de « En boutique », avec leur titre. */
function listeOnglets(list, mode) {
  articlesAffiches = list;
  const groupe = (onglet, titre, items) =>
    items.length
      ? `<div class="grp${titre ? ' apart' : ''}" data-onglet="${onglet}">${titre ? `<div class="ghd"><span>${titre}</span></div>` : ''}${mode === 'photos' ? '<div class="grid">' : ''}${items.map(i => carteArticle(i, mode)).join('')}${mode === 'photos' ? '</div>' : ''}</div>`
      : '';
  const html = GROUPES.map(([k, l]) => {
    const items = list.filter(i => etatArticle(i) === k);
    if (k === 'vendu' && !filtresArticles.f.tri)
      items.sort((a, b) => b.vendu.date.localeCompare(a.vendu.date));
    const titre = !filtresArticles.f.rendus && (k === 'rendu' || k === 'retire') ? l : '';
    return groupe(k === 'vendu' ? 'vendus' : 'boutique', titre, items);
  }).join('');
  return `<div id="pcs">${html}</div><p class="mute" id="pnone" hidden>Rien trouvé. Essayez un autre code ou un autre mot.</p>`;
}
function pageArticles() {
  const F = filtresArticles.f;
  /* une déposante supprimée entre-temps ne reste pas dans les filtres */
  F.dep = F.dep.filter(id => deposante(id));
  const list = articlesFiltres(F);
  const n = list.length,
    k = nombreFiltres(),
    photos = filtresArticles.mode === 'photos';
  const chips = [
    ...F.dep.map(v => ['dep', v, deposante(v).prenom]),
    ...F.type.map(v => ['type', v, v]),
    ...F.marque.map(v => ['marque', v, v]),
    ...(F.rendus ? [['rendus', '1', 'Pièces rendues']] : []),
    ...(F.tri ? [['tri', F.tri, TRIS.find(x => x[0] === F.tri)[1]]] : []),
  ];
  return `<h1>Articles</h1>
  ${blocVentes()}
  <div class="atb"><label class="asearch">${ICONES.search}<input id="pq" type="search" placeholder="Chercher : CAR22, veste…" aria-label="Chercher un article" autocomplete="off" autocapitalize="characters" value="${echapperHtml(selection.q)}"><button type="button" class="ffb" id="fBtn" aria-label="Filtres" aria-haspopup="dialog"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4"/></svg>${k ? `<b>${k}</b>` : ''}</button></label>
    <button class="pill grey" id="selBtn">Select</button></div>
  ${chips.length ? `<div class="fchips">${chips.map(([g, v, l]) => `<button class="fchip" data-g="${g}" data-v="${echapperHtml(v)}">${echapperHtml(l)} ×</button>`).join('')}</div>` : ''}
  <div class="artong">${F.rendus ? '<button type="button" data-onglet-btn="boutique">Rendues <i></i></button>' : '<button type="button" data-onglet-btn="boutique">En boutique <i></i></button><button type="button" data-onglet-btn="vendus">Vendus <i></i></button>'}
    <button type="button" class="icobtn" id="vueBtn" aria-label="${photos ? 'Voir en liste' : 'Voir en photos'}">${photos ? ICONES.list : ICONES.grid}</button></div>
  ${selection.on ? '<p class="hint arthint">Touchez les articles à sélectionner</p>' : ''}
  ${n ? '' : '<p class="mute">Aucun article ici pour l\'instant.</p>'}
  ${listeOnglets(list, filtresArticles.mode)}${
    selection.on
      ? ''
      : '<div style="height:90px" aria-hidden="true"></div><div class="depfoot"><div class="in"><button class="btn" id="ajArt">Ajouter des articles</button></div></div>'
  }${barreSelection()}`;
}
/* Panneau « Filtres » (Figma, section 6 · Articles) : chaque choix agit tout de suite sur la liste derrière.
   Fermer avec la croix ou « Voir les N articles » revient donc au même : ce qui est coché est ce qui est appliqué (29 déc.) */
function popupFiltres(onDone) {
  const F = JSON.parse(JSON.stringify(filtresArticles.f));
  const deps = [...donnees.deps]
    .sort((a, b) => (a.prenom + ' ' + a.nom).localeCompare(b.prenom + ' ' + b.nom, 'fr'))
    .map(d => [d.id, (d.prenom + ' ' + (d.nom || '')).trim()]);
  const presents = (cle, ordre) =>
    [...new Set(donnees.items.map(cle))]
      .sort(
        (a, b) => (a === 'Autre') - (b === 'Autre') || (ordre ? ordre(a, b) : a.localeCompare(b, 'fr')),
      )
      .map(x => [x, x]);
  const rang = t => TYPES.findIndex(x => x[0] === t);
  const types = presents(typeArticle, (a, b) => rang(a) - rang(b)),
    marques = presents(i => marqueArticle(i) || 'Autre');
  const pastilles = (g, vals) =>
    `<div class="ffpp">${vals
      .map(([k, l]) => {
        const on = g === 'tri' ? F.tri === k : F[g].includes(k);
        return `<button type="button" class="ffp${on ? ' on' : ''}" data-g="${g}" data-k="${echapperHtml(k)}" aria-pressed="${on}">${echapperHtml(l)}</button>`;
      })
      .join('')}</div>`;
  const champ = (g, texte) =>
    `<button type="button" class="ffchamp" data-menu="${g}" aria-haspopup="dialog"><span>${echapperHtml(texte)}</span>${ICONES.chev}</button>`;
  const groupe = (titre, html) => `<div class="ffg"><p class="fflab">${titre}</p>${html}</div>`;
  ouvrirPopup('<h2>Filtres</h2><div id="ffc"></div>', (p, close) => {
    p.classList.add('ffpop');
    /* un choix a changé : la liste derrière suit tout de suite */
    const change = () => {
      filtresArticles.f = JSON.parse(JSON.stringify(F));
      onDone();
      paint();
    };
    const paint = () => {
      const n = articlesFiltres(F).length;
      p.querySelector('#ffc').innerHTML =
        groupe(
          'Déposante',
          champ(
            'dep',
            F.dep.map(id => deposante(id).prenom).join(', ') || 'Toutes les déposantes',
          ),
        ) +
        (types.length ? groupe('Type', pastilles('type', types)) : '') +
        (marques.length
          ? groupe('Marque', champ('marque', F.marque.join(', ') || 'Toutes les marques'))
          : '') +
        `<div class="ffg"><button type="button" class="ffl ffrendus${F.rendus ? ' on' : ''}" id="ffRendus" role="checkbox" aria-checked="${F.rendus}"><span class="ffcase" aria-hidden="true">✓</span><span>Seulement les pièces rendues</span></button></div>` +
        groupe('Trier par', pastilles('tri', TRIS)) +
        `<div class="ffbas"><button type="button" class="btn" id="ffOk">${n ? 'Voir ' + (n > 1 ? 'les ' + n + ' articles' : "l'article") : 'Aucun article'}</button><button type="button" class="lnk" id="ffClr">Effacer la sélection</button></div>`;
      p.querySelectorAll('.ffp').forEach(
        b =>
          (b.onclick = () => {
            const g = b.dataset.g,
              k = b.dataset.k;
            if (g === 'tri') F.tri = F.tri === k ? '' : k;
            else basculer(F[g], k);
            change();
          }),
      );
      p.querySelectorAll('.ffchamp').forEach(
        b =>
          (b.onclick = () =>
            b.dataset.menu === 'dep'
              ? menuCocher(b, deps, F.dep, 'Chercher une déposante', 'Toutes les déposantes', change)
              : menuCocher(b, marques, F.marque, 'Chercher une marque', 'Toutes les marques', change)),
      );
      p.querySelector('#ffRendus').onclick = () => {
        F.rendus = !F.rendus;
        change();
      };
      p.querySelector('#ffClr').onclick = () => {
        Object.assign(F, FILTRES_VIDES());
        change();
      };
      p.querySelector('#ffOk').onclick = close;
    };
    paint();
  });
}
const basculer = (liste, k) => {
  const ix = liste.indexOf(k);
  ix < 0 ? liste.push(k) : liste.splice(ix, 1);
};
/* Menu à cocher (plusieurs choix) : recherche, « Toutes… », une case carrée par ligne, « Terminé ».
   « choisis » est modifié directement ; liste vide = tout. */
function menuCocher(bouton, vals, choisis, chercher, toutes, onChange) {
  const pop = bouton.closest('.pop'),
    fond = document.createElement('div');
  fond.className = 'ffmfond';
  const ligne = (k, l) =>
    `<button type="button" class="ffl" role="checkbox" data-k="${echapperHtml(k)}"><span class="ffcase" aria-hidden="true">✓</span><span>${echapperHtml(l)}</span></button>`;
  fond.innerHTML = `<div class="ffmenu" role="dialog" aria-label="${toutes}"><input type="search" placeholder="${chercher}" aria-label="${chercher}" autocomplete="off">
    <div class="ffliste">${ligne('', toutes)}<div class="fftrait"></div>${vals.map(([k, l]) => ligne(k, l)).join('')}<p class="mute" hidden>Rien trouvé. Essayez un autre mot.</p></div>
    <div class="ffmbas"><button type="button" class="btn">Terminé</button></div></div>`;
  const menu = fond.firstChild,
    lignes = [...menu.querySelectorAll('.ffl')];
  const cocher = () =>
    lignes.forEach(b => {
      const on = b.dataset.k ? choisis.includes(b.dataset.k) : !choisis.length;
      b.classList.toggle('on', on);
      b.setAttribute('aria-checked', on);
    });
  lignes.forEach(
    b =>
      (b.onclick = () => {
        b.dataset.k ? basculer(choisis, b.dataset.k) : choisis.splice(0);
        cocher();
        onChange();
      }),
  );
  menu.querySelector('input').oninput = e => {
    const mots = normaliser(e.target.value).split(/\s+/).filter(Boolean);
    let n = 0;
    lignes.forEach(b => {
      const t = normaliser(b.textContent);
      const ok = b.dataset.k ? mots.every(m => t.includes(m)) : !mots.length;
      b.hidden = !ok;
      if (ok) n++;
    });
    menu.querySelector('.fftrait').hidden = !!mots.length;
    menu.querySelector('.ffliste p').hidden = n > 0;
  };
  const fermer = () => fond.remove();
  fond.onclick = e => {
    if (e.target === fond) fermer();
  };
  menu.querySelector('.btn').onclick = fermer;
  pop.parentNode.appendChild(fond);
  cocher();
  /* juste sous la case touchée, sans jamais dépasser de l'écran */
  const c = bouton.getBoundingClientRect(),
    q = pop.getBoundingClientRect();
  menu.style.left = q.left + 16 + 'px';
  menu.style.width = q.width - 32 + 'px';
  menu.style.top =
    Math.max(12, Math.min(c.bottom + 8, window.innerHeight - menu.offsetHeight - 12)) + 'px';
}
branchements.pieces = r => {
  r.querySelector('#fBtn').onclick = e => {
    e.preventDefault();
    e.stopPropagation();
    popupFiltres(afficher);
  };
  r.querySelectorAll('.fchip').forEach(
    c =>
      (c.onclick = () => {
        if (c.dataset.g === 'tri') filtresArticles.f.tri = '';
        else if (c.dataset.g === 'rendus') filtresArticles.f.rendus = false;
        else basculer(filtresArticles.f[c.dataset.g], c.dataset.v);
        afficher();
      }),
  );
  r.querySelectorAll('[data-onglet-btn]').forEach(
    b =>
      (b.onclick = () => {
        filtresArticles.onglet = b.dataset.ongletBtn;
        afficher();
      }),
  );
  r.querySelector('#vueBtn').onclick = () => {
    filtresArticles.mode = filtresArticles.mode === 'photos' ? 'list' : 'photos';
    afficher();
  };
  /* une seule déposante choisie dans les filtres : on la propose directement */
  const aj = r.querySelector('#ajArt');
  if (aj)
    aj.onclick = () => {
      const dep = filtresArticles.f.dep;
      etatAjout = { depId: dep.length === 1 ? dep[0] : '', step: 'start' };
      allerA({ tab: 'add' });
    };
  const per = r.querySelector('#perBtn');
  per.onclick = () =>
    ouvrirChoixPeriode(per, moisChoisiArticles(), v => {
      donnees.settings.artMonth = v;
      enregistrerDonnees();
      afficher();
    });
  brancherArticles(r, popupVendre);
};
