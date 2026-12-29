/*
 * corbeille.js
 * La Corbeille (20 déc.) : ce qui est supprimé (articles, déposantes avec leurs articles)
 * y reste 30 jours, puis s'efface tout seul. « Remettre » le remet exactement où il était.
 *
 * Chaque élément de la corbeille garde tout ce qu'il faut pour revenir :
 *   { id, type: 'article' | 'deposante', date: 'AAAA-MM-JJ',
 *     dep (seulement pour une déposante), items, achats, paiements }
 * Les éléments en corbeille ne comptent plus nulle part (totaux, à reverser, Excel),
 * mais leurs codes restent réservés.
 */

const JOURS_CORBEILLE = 30;
let selCorbeille = { on: false, ids: new Set() };

const listeCorbeille = () => (donnees.corbeille = donnees.corbeille || []);
const pluriel = (k, a, b) => (k > 1 ? b : a);

/* ---------- mettre dans la corbeille ---------- */
function corbeilleArticles(items) {
  const ids = new Set(items.map(i => i.id));
  const entrees = items.map(i => ({
    id: nouvelId(),
    type: 'article',
    date: aujourdhui(),
    items: [i],
    achats: donnees.achats.filter(a => a.itemId === i.id),
    paiements: [],
  }));
  const achatsPartis = new Set(entrees.flatMap(e => e.achats.map(a => a.id)));
  donnees.items = donnees.items.filter(i => !ids.has(i.id));
  donnees.achats = donnees.achats.filter(a => !achatsPartis.has(a.id));
  listeCorbeille().push(...entrees);
  return entrees;
}
function corbeilleDeposante(d) {
  const items = articlesDe(d.id),
    ids = new Set(items.map(i => i.id));
  const achats = donnees.achats.filter(a => a.buyerId === d.id || ids.has(a.itemId));
  const achIds = new Set(achats.map(a => a.id));
  const paiements = (donnees.paiements || []).filter(p => p.depId === d.id);
  const e = { id: nouvelId(), type: 'deposante', date: aujourdhui(), dep: d, items, achats, paiements };
  donnees.deps = donnees.deps.filter(x => x.id !== d.id);
  donnees.items = donnees.items.filter(i => !ids.has(i.id));
  donnees.achats = donnees.achats.filter(a => !achIds.has(a.id));
  donnees.paiements = (donnees.paiements || []).filter(p => p.depId !== d.id);
  listeCorbeille().push(e);
  return e;
}

/* ---------- remettre ---------- */
function remettreEntree(e) {
  const ajoute = (liste, el) => {
    if (!liste.some(x => x.id === el.id)) liste.push(el);
  };
  if (e.dep) ajoute(donnees.deps, e.dep);
  (e.items || []).forEach(i => ajoute(donnees.items, i));
  (e.achats || []).forEach(a => ajoute(donnees.achats, a));
  donnees.paiements = donnees.paiements || [];
  (e.paiements || []).forEach(p => ajoute(donnees.paiements, p));
  donnees.corbeille = listeCorbeille().filter(x => x.id !== e.id);
}
function remettreEntrees(ids) {
  const L = listeCorbeille().filter(e => ids.includes(e.id));
  L.forEach(remettreEntree);
  enregistrerDonnees();
  return L.length;
}

/* ---------- effacer pour de bon : après 30 jours, ou « Vider la corbeille » ---------- */
function nettoyerCorbeille() {
  const limite = new Date();
  limite.setDate(limite.getDate() - JOURS_CORBEILLE);
  const lim = limite.toISOString().slice(0, 10);
  const avant = listeCorbeille().length;
  donnees.corbeille = listeCorbeille().filter(e => e.date > lim);
  return avant !== donnees.corbeille.length;
}

/* codes encore réservés par la corbeille (pas de nouveau CAR12 tant que l'ancien y est) */
const codesEnCorbeille = () => listeCorbeille().flatMap(e => (e.items || []).map(i => i.code));
const codesDeposantesEnCorbeille = () =>
  listeCorbeille()
    .filter(e => e.dep)
    .map(e => e.dep.code);

/* ---------- message bref avec « Annuler » (quelques secondes) ---------- */
function messageAvecAnnuler(texte, annuler) {
  document.querySelectorAll('.toast').forEach(t => t.remove());
  const e = document.createElement('div');
  e.className = 'toast toastx';
  e.innerHTML = `<span>${echapperHtml(texte)}</span><button type="button" class="tundo">Annuler</button>`;
  document.body.appendChild(e);
  const t = setTimeout(() => e.remove(), 4000);
  e.querySelector('.tundo').onclick = () => {
    clearTimeout(t);
    e.remove();
    annuler();
  };
}

/* ---------- textes d'une ligne ---------- */
function titreEntree(e) {
  if (e.dep) return e.dep.prenom + ' ' + (e.dep.nom || '');
  return e.items[0] ? e.items[0].libelle : 'Article';
}
function sousTitreEntree(e) {
  if (e.dep) {
    const n = e.items.length;
    return n ? 'Déposante · avec ses ' + n + ' ' + pluriel(n, 'article', 'articles') : 'Déposante';
  }
  const i = e.items[0] || {},
    d = deposante(i.depId) || {};
  return (i.code || '') + (d.prenom ? ' · ' + d.prenom : '');
}

/* ---------- la page Corbeille (Réglages → Mes données → Corbeille) ---------- */
function pageCorbeille() {
  const L = [...listeCorbeille()].sort((a, b) => (a.date < b.date ? 1 : -1));
  const n = L.length;
  if (!n) selCorbeille = { on: false, ids: new Set() };
  const mk = '<span class="pickmark" aria-hidden="true">✓</span>';
  const lignes = L.map(
    e => `<div class="crow" data-c="${echapperHtml(e.id)}" role="button" tabindex="0">${mk}${
      e.dep
        ? ''
        : `<span class="thumb cthumb" style="${e.items[0] && e.items[0].photo ? `background-image:url('${e.items[0].photo}')` : ''}"></span>`
    }<span class="grow"><b>${echapperHtml(titreEntree(e))}</b><span class="small mute">${echapperHtml(sousTitreEntree(e))}</span></span><button type="button" class="btn ghost cback" data-r="${echapperHtml(e.id)}">Remettre</button></div>`,
  ).join('');
  return `<h1>Corbeille</h1><p class="mute pgsub">Ce qui est supprimé reste ici 30 jours, puis s'efface tout seul.</p>
  ${
    n
      ? `<div class="ctop"><span class="mute" id="cnb">${n} ${pluriel(n, 'élément', 'éléments')}</span><button class="pill" id="cSel">Select</button></div>
  <div id="clist" class="${selCorbeille.on ? 'selmode' : ''}">${lignes}</div>
  <div class="cvider" ${selCorbeille.on ? 'hidden' : ''}><button class="btn ghost cred" id="cVider">Vider la corbeille</button></div>
  <div id="csp" style="height:150px;${selCorbeille.on ? '' : 'display:none'}" aria-hidden="true"></div>
  <div class="depfoot" id="cbar" style="${selCorbeille.on ? '' : 'display:none'}"><div class="in"><div class="selcount"><button type="button" class="selall" id="cAll" aria-pressed="false"><span class="pickmark" aria-hidden="true">✓</span><span>Tout sélectionner</span></button><div class="seltxt" id="cTxt"></div></div><div class="selbtns"><button class="btn ghost" id="cNo">Annuler</button><button class="btn" id="cGo">Remettre</button></div></div></div>`
      : `<p class="mute cvide">La corbeille est vide.</p>`
  }`;
}
branchements.corbeille = r => {
  const list = r.querySelector('#clist');
  if (!list) return;
  const tous = () => listeCorbeille().map(e => e.id);
  const maj = () => {
    const k = selCorbeille.ids.size,
      on = selCorbeille.on;
    list.classList.toggle('selmode', on);
    list.querySelectorAll('.crow').forEach(b => b.classList.toggle('picked', selCorbeille.ids.has(b.dataset.c)));
    r.querySelector('#cbar').style.display = on ? '' : 'none';
    r.querySelector('#csp').style.display = on ? '' : 'none';
    r.querySelector('.cvider').hidden = on;
    const txt = k + ' ' + pluriel(k, 'sélectionné', 'sélectionnés');
    r.querySelector('#cTxt').innerHTML = `<b>${k}</b> ${pluriel(k, 'sélectionné', 'sélectionnés')}`;
    const n = tous().length;
    r.querySelector('#cnb').textContent = on ? txt : n + ' ' + pluriel(n, 'élément', 'éléments');
    const all = k > 0 && k === n;
    const ca = r.querySelector('#cAll');
    ca.classList.toggle('on', all);
    ca.setAttribute('aria-pressed', all ? 'true' : 'false');
    const go = r.querySelector('#cGo');
    go.textContent = k ? 'Remettre (' + k + ')' : 'Remettre';
    go.disabled = !k;
  };
  r.querySelector('#cSel').onclick = () => {
    selCorbeille.on = !selCorbeille.on;
    if (!selCorbeille.on) selCorbeille.ids.clear();
    maj();
  };
  r.querySelector('#cNo').onclick = () => {
    selCorbeille = { on: false, ids: new Set() };
    maj();
  };
  r.querySelector('#cAll').onclick = () => {
    const ids = tous();
    const all = ids.length && ids.every(id => selCorbeille.ids.has(id));
    selCorbeille.ids = new Set(all ? [] : ids);
    maj();
  };
  r.querySelector('#cGo').onclick = () => {
    const k = remettreEntrees([...selCorbeille.ids]);
    selCorbeille = { on: false, ids: new Set() };
    afficher();
    messageBref(k + ' ' + pluriel(k, 'élément remis', 'éléments remis'));
  };
  list.querySelectorAll('.crow').forEach(row => {
    const id = row.dataset.c;
    const toucher = () => {
      if (selCorbeille.on) {
        selCorbeille.ids.has(id) ? selCorbeille.ids.delete(id) : selCorbeille.ids.add(id);
        return maj();
      }
      popupRemettre(id);
    };
    row.onclick = ev => {
      if (ev.target.closest('.cback')) return;
      toucher();
    };
    row.onkeydown = ev => {
      if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        toucher();
      }
    };
  });
  list.querySelectorAll('.cback').forEach(
    b =>
      (b.onclick = () => {
        const e = listeCorbeille().find(x => x.id === b.dataset.r);
        if (!e) return;
        remettreEntrees([e.id]);
        afficher();
        messageBref(titreEntree(e) + ' ' + (e.dep ? 'est revenue' : 'est revenu'));
      }),
  );
  r.querySelector('#cVider').onclick = () => {
    const n = tous().length;
    ouvrirPopup(
      `<h2>Vider la corbeille ?</h2><p>${n > 1 ? 'Les ' + n + ' éléments' : "L'élément"} de la corbeille ${n > 1 ? 'seront définitivement effacés' : 'sera définitivement effacé'}.</p>
      <div class="big2"><button class="btn" id="keep">Non, garder</button><button class="btn ghost" id="vide">Oui, vider</button></div>`,
      (p, close) => {
        p.querySelector('#keep').onclick = close;
        p.querySelector('#vide').onclick = () => {
          close();
          donnees.corbeille = [];
          selCorbeille = { on: false, ids: new Set() };
          enregistrerDonnees();
          afficher();
          messageBref('Corbeille vidée');
        };
      },
    );
  };
  maj();
};

/* toucher une ligne : la remettre (écran H, 20 déc.) */
function popupRemettre(id) {
  const e = listeCorbeille().find(x => x.id === id);
  if (!e) return;
  const phrase = e.dep
    ? 'Elle revient exactement où elle était, avec tous ses articles.'
    : "L'article revient exactement où il était, avec son code, ses prix et ses ventes.";
  ouvrirPopup(
    `<h2>${echapperHtml(titreEntree(e))}</h2><p>${echapperHtml(sousTitreEntree(e))}<br>${phrase}</p>
    <div class="big2"><button class="btn" id="back">${e.dep ? 'Remettre la déposante' : "Remettre l'article"}</button><button class="btn ghost" id="stay">Laisser dans la corbeille</button></div>`,
    (p, close) => {
      p.querySelector('#stay').onclick = close;
      p.querySelector('#back').onclick = () => {
        close();
        remettreEntrees([e.id]);
        afficher();
        messageBref(titreEntree(e) + ' ' + (e.dep ? 'est revenue' : 'est revenu'));
      };
    },
  );
}

/* supprimer un article depuis sa ligne (glisser vers la gauche, puis « Supprimer ») */
function popupSupprimerArticle(i) {
  ouvrirPopup(
    `<h2>Supprimer cet article ?</h2><p><b>${echapperHtml(i.libelle)}</b> · ${echapperHtml(i.code)}<br>Il ira dans la corbeille pendant 30 jours.</p>
    <div class="big2"><button class="btn" id="del">Supprimer</button><button class="btn ghost" id="no">Annuler</button></div>`,
    (p, close) => {
      p.querySelector('#no').onclick = close;
      p.querySelector('#del').onclick = () => {
        const entrees = corbeilleArticles([i]);
        enregistrerDonnees();
        close();
        afficher();
        messageAvecAnnuler('1 article mis dans la corbeille', () => {
          entrees.forEach(remettreEntree);
          enregistrerDonnees();
          afficher();
        });
      };
    },
  );
}

/* supprimer une déposante (lien rouge en bas de « Modifier la déposante », écran G) */
function popupSupprimerDeposante(d) {
  const n = articlesDe(d.id).length;
  ouvrirPopup(
    `<h2>Supprimer ${echapperHtml(d.prenom)} ?</h2><p>${echapperHtml(d.prenom)}${n ? ' et ses ' + n + ' ' + pluriel(n, 'article', 'articles') : ''} ${n ? 'iront' : 'ira'} dans la corbeille pendant 30 jours.</p>
    <div class="big2"><button class="btn" id="del">Supprimer</button><button class="btn ghost" id="no">Annuler</button></div>`,
    (p, close) => {
      p.querySelector('#no').onclick = close;
      p.querySelector('#del').onclick = () => {
        close();
        const e = corbeilleDeposante(d);
        enregistrerDonnees();
        historique = [];
        allerA({ tab: 'deps' }, true);
        messageAvecAnnuler(d.prenom + ' mise dans la corbeille', () => {
          remettreEntree(e);
          enregistrerDonnees();
          allerA({ tab: 'deps', fiche: d.id });
        });
      };
    },
  );
}
