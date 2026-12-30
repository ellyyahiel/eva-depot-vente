/*
 * navigation.js
 * Passer d'une page à l'autre, pop-ups, petits messages, listes déroulantes et calendrier dessinés par l'appli. « afficher() » redessine la page en cours.
 */

/* ---------- navigation ---------- */
let vue = { tab: 'deps' };
let historique = [];
let suite = []; /* les pages quittées par un retour, pour repartir en avant (29 déc.) */
function allerA(v, noHist) {
  if (!noHist) suite = [];
  if (!noHist && JSON.stringify(v) !== JSON.stringify(vue)) {
    historique.push(vue);
    if (historique.length > 30) historique.shift();
  }
  if (v.tab !== vue.tab || v.fiche !== vue.fiche || v.page !== vue.page)
    selection = { on: false, ids: new Set(), q: '' };
  vue = v;
  afficher();
  window.scrollTo(0, 0);
}

/* page précédente / repartir en avant : flèche retour et gestes du doigt */
function reculer() {
  const avant = vue;
  if (historique.length) allerA(historique.pop(), true);
  else if (vue.fiche || vue.page) allerA({ tab: vue.tab }, true);
  else return;
  suite.push(avant);
}
function avancer() {
  let v = suite.pop();
  while (v && v.fiche && !deposante(v.fiche)) v = suite.pop(); /* déposante supprimée entre-temps */
  if (!v) return;
  historique.push(vue);
  allerA(v, true);
}

function messageBref(t) {
  const e = document.createElement('div');
  e.className = 'toast';
  e.textContent = t;
  document.body.appendChild(e);
  setTimeout(() => e.remove(), 2600);
}
function ouvrirPopup(html, mount, top, bloquee) {
  if (top) {
    const old = document.querySelector('.ov.topsheet');
    if (old) {
      old.remove();
      return;
    }
  }
  const ov = document.createElement('div');
  ov.className = 'ov' + (top ? ' topsheet' : '');
  ov.innerHTML =
    '<div class="pop" role="dialog" aria-modal="true"><button class="icobtn x" aria-label="Fermer">' +
    ICONES.x +
    '</button>' +
    html +
    '</div>';
  const close = () => ov.remove();
  /* pop-up « bloquée » : sans croix, toucher à côté ne la ferme pas ; il faut choisir (20 déc.) */
  if (bloquee) ov.querySelector('.x').remove();
  else {
    ov.addEventListener('click', e => {
      if (e.target === ov) close();
    });
    ov.querySelector('.x').onclick = close;
  }
  /* sur iPhone : glisser sur le fond grisé ne fait pas défiler la page derrière */
  ov.addEventListener(
    'touchmove',
    e => {
      if (e.target === ov) e.preventDefault();
    },
    { passive: false },
  );
  if (!bloquee) fermerEnPoussant(ov, close);
  document.body.appendChild(ov);
  mount && mount(ov.querySelector('.pop'), close);
  return close;
}
/* toutes les fenêtres qui ont une croix (Réglages, vendre un article…) : quand on est DÉJÀ tout en bas, un nouveau grand coup de doigt vers le haut le referme (29 déc.).
   Le geste qui fait arriver en bas ne ferme rien : il fait seulement le petit rebond habituel.
   Si elle a commencé à écrire quelque chose, le geste ne ferme pas : rien ne se perd. */
function fermerEnPoussant(ov, close) {
  const p = ov.querySelector('.pop');
  let depart = null,
    ecrit = false;
  ov.addEventListener('input', () => (ecrit = true));
  ov.addEventListener(
    'touchstart',
    e => {
      depart = null;
      if (ecrit || e.target.closest('.ffmfond')) return;
      const enBas = p.scrollTop + p.clientHeight >= p.scrollHeight - 2;
      depart =
        enBas && e.touches.length === 1
          ? { x: e.touches[0].clientX, y: e.touches[0].clientY }
          : null;
    },
    { passive: true },
  );
  ov.addEventListener('touchend', e => {
    if (!depart) return;
    const t = e.changedTouches[0],
      monte = depart.y - t.clientY,
      cote = Math.abs(t.clientX - depart.x);
    depart = null;
    if (monte < 80 || monte < cote * 1.5) return;
    ov.classList.add('remonte');
    setTimeout(close, 220);
  });
}
const boutonOeil = () =>
  '<button class="eye" data-eye aria-label="' +
  (donnees.hide ? 'Montrer' : 'Masquer') +
  ' les montants">' +
  (donnees.hide ? ICONES.eyeoff : ICONES.eye) +
  '</button>';
function brancherOeil(root) {
  root.querySelectorAll('[data-eye]').forEach(
    b =>
      (b.onclick = e => {
        e.stopPropagation();
        donnees.hide = !donnees.hide;
        enregistrerDonnees();
        afficher();
      }),
  );
}

/* Listes déroulantes dessinées par l'appli (jamais par le téléphone) — voir docs/CAHIER_DES_CHARGES.md */
function dessinerListe(sel) {
  if (sel.dataset.dd) return;
  sel.dataset.dd = '1';
  const inSort = !!sel.closest('.sortrow'),
    ttl = sel.classList.contains('ttl'),
    grey = sel.id === 'fs' || sel.id === 'fm' || sel.classList.contains('grey');
  const w = document.createElement('div');
  w.className = 'dd' + (inSort ? ' right' : '') + (!inSort && !grey && !ttl ? ' full' : '');
  if (sel.style.flex) w.style.flex = sel.style.flex;
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'ddb' + (inSort ? ' link' : ttl ? ' ttl' : grey ? '' : ' big');
  b.setAttribute('aria-haspopup', 'menu');
  b.setAttribute('aria-expanded', 'false');
  const lab =
    sel.getAttribute('aria-label') ||
    ((sel.id && document.querySelector('label[for="' + sel.id + '"]')) || {}).textContent ||
    '';
  if (lab) b.setAttribute('aria-label', lab.trim());
  const m = document.createElement('div');
  m.className = 'ddm';
  m.setAttribute('role', 'menu');
  m.hidden = true;
  const cur = () => {
    const o = sel.options[sel.selectedIndex];
    return o ? o.text : '';
  };
  const paint = () => {
    b.innerHTML = inSort
      ? '<svg class="sorti" viewBox="0 0 28 28" aria-hidden="true"><circle cx="14" cy="14" r="13" fill="#EFEDEA"/><path d="M8.8 10.8h10.4M10.5 14h7M12.2 17.2h3.6" fill="none" stroke="#3B2416" stroke-width=".9" stroke-linecap="round"/></svg>'
      : ttl
        ? '<span>' +
          echapperHtml(
            sel.dataset.prefix +
              ' ' +
              cur()
                .replace(/ (\d{4})$/, (m, y) => (+y === new Date().getFullYear() ? '' : ' ' + y))
                .toLowerCase(),
          ) +
          '</span>' +
          ICONES.chev
        : '<span>' + echapperHtml(cur()) + '</span>' + ICONES.chev;
  };
  const close = () => {
    m.hidden = true;
    b.setAttribute('aria-expanded', 'false');
    document.removeEventListener('click', out, true);
  };
  const out = e => {
    if (!w.contains(e.target)) close();
  };
  b.onclick = () => {
    if (!m.hidden) return close();
    m.innerHTML = [...sel.options]
      .map(
        (o, k) =>
          `<button type="button" role="menuitem" data-k="${k}" class="${k === sel.selectedIndex ? 'on' : ''}"><span>${echapperHtml(o.text)}</span>${k === sel.selectedIndex ? '<span aria-hidden="true">✓</span>' : ''}</button>`,
      )
      .join('');
    m.querySelectorAll('[data-k]').forEach(
      x =>
        (x.onclick = () => {
          close();
          const k = +x.dataset.k;
          if (k !== sel.selectedIndex) {
            sel.selectedIndex = k;
            paint();
            sel.dispatchEvent(new Event('input', { bubbles: true }));
            sel.dispatchEvent(new Event('change', { bubbles: true }));
          }
        }),
    );
    m.hidden = false;
    b.setAttribute('aria-expanded', 'true');
    setTimeout(() => document.addEventListener('click', out, true), 0);
  };
  sel.addEventListener('change', paint);
  sel.style.display = 'none';
  sel.tabIndex = -1;
  sel.after(w);
  w.append(b, m);
  paint();
}
function dessinerToutesListes(root) {
  (root || document).querySelectorAll('select:not([data-dd])').forEach(dessinerListe);
}
/* une ligne « Date de la vente … Aujourd'hui » : on touche la date (en bleu, à droite) pour en choisir une autre (29 déc.) */
const ligneDate = (titre, date) =>
  `<button type="button" class="ligneDate" id="sdBtn" aria-expanded="false"><span>${titre}</span><span class="dateChoisie" id="dchip">${date === aujourdhui() ? "Aujourd'hui" : dateCourte(date)}</span></button>`;
/* Calendrier dessiné par l'appli (jamais par le téléphone) */
/* le calendrier s'ouvre en douceur PAR-DESSUS la fenêtre : rien ne bouge derrière (29 déc.) */
function ouvrirCalendrier(btn, iso, onPick) {
  const fond = document.createElement('div'),
    box = document.createElement('div');
  fond.className = 'ffmfond calfond';
  fond.appendChild(box);
  const fermer = () => {
    btn.setAttribute('aria-expanded', 'false');
    fond.classList.add('part');
    setTimeout(() => fond.remove(), 160);
  };
  fond.onclick = e => {
    if (e.target === fond) fermer();
  };
  btn.setAttribute('aria-expanded', 'true');
  let [y, m] = iso.split('-').map(Number);
  m--;
  const max = aujourdhui();
  const draw = () => {
    const f = new Date(y, m, 1),
      start = (f.getDay() + 6) % 7,
      n = new Date(y, m + 1, 0).getDate();
    let c = '';
    for (let k = 0; k < start; k++) c += '<span></span>';
    for (let d = 1; d <= n; d++) {
      const v = y + '-' + deuxChiffres(m + 1) + '-' + deuxChiffres(d);
      c += `<button type="button" data-v="${v}" class="${v === iso ? 'on' : ''} ${v === max ? 'td' : ''}">${d}</button>`;
    }
    box.innerHTML = `<div class="cal"><div class="ch"><button type="button" data-n="-1" aria-label="Mois précédent">‹</button><b>${NOMS_MOIS[m]} ${y}</b><button type="button" data-n="1" aria-label="Mois suivant">›</button></div><div class="cg">${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map(x => '<i>' + x + '</i>').join('')}${c}</div></div>`;
    box.querySelectorAll('[data-n]').forEach(
      b =>
        (b.onclick = () => {
          m += +b.dataset.n;
          if (m < 0) {
            m = 11;
            y--;
          }
          if (m > 11) {
            m = 0;
            y++;
          }
          draw();
        }),
    );
    box.querySelectorAll('[data-v]').forEach(
      b =>
        (b.onclick = () => {
          iso = b.dataset.v;
          onPick(iso);
          fermer();
        }),
    );
  };
  draw();
  (btn.closest('.ov') || document.body).appendChild(fond);
}
function afficher() {
  document.documentElement.style.setProperty('--fs', donnees.settings.fs + 'px');
  document
    .querySelectorAll('nav.tabs button')
    .forEach(b =>
      /* « Ajouter des articles » fait partie de l'onglet Articles (30 déc.) */
      b.classList.toggle('on', b.dataset.tab === (vue.tab === 'add' ? 'pieces' : vue.tab)),
    );
  {
    const can = !!(
      vue.fiche ||
      vue.page ||
      historique.length ||
      (vue.tab === 'add' && !vue.fiche && etatAjout.step !== 'start')
    );
    $('#backBtn').setAttribute('aria-disabled', can ? 'false' : 'true');
  }
  const app = $('#app');
  app.innerHTML =
    vue.page === 'email'
      ? pageEmail()
      : vue.page === 'corbeille'
        ? pageCorbeille()
      : vue.page === 'copies'
        ? pageCopies()
        : vue.page === 'copie'
          ? pageCopie()
          : vue.page === 'paiements'
            ? pagePaiements()
          : vue.page === 'emails'
            ? pageEmails()
          : vue.page === 'envoi'
            ? pageEnvoi()
          : vue.page === 'bilan'
            ? pageBilan()
          : vue.page === 'toute'
            ? pageTouteLaFiche(vue.fiche)
          : vue.page === 'pieces'
            ? pageArticles()
            : vue.fiche
              ? pageFiche(vue.fiche)
              : {
                  deps: pageDeposantes,
                  pieces: pageArticles,
                  add: pageAjouter,
                  sell: pageVendu,
                  pay: pageFinDeMois,
                }[vue.tab]();
  brancherOeil(app);
  (branchements[vue.page || (vue.fiche ? 'fiche' : vue.tab)] || (() => {}))(app);
}
const branchements = {};
