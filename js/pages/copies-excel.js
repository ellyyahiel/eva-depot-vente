/*
 * copies-excel.js
 * Les Excel sauvegardés : une copie gardée à chaque sauvegarde (chaque jour pendant 30 jours, puis une par mois), et leur aperçu.
 */

/* ---------- Excel sauvegardés : une copie gardée à chaque sauvegarde ---------- */
let copiesExcel = [];
async function chargerCopies() {
  try {
    const db = await ouvrirBase();
    copiesExcel = await new Promise(ok => {
      const q = db.transaction('kv').objectStore('kv').get('eva-copies');
      q.onsuccess = () => ok(q.result || []);
      q.onerror = () => ok([]);
    });
  } catch (e) {
    copiesExcel = [];
  }
}
async function enregistrerCopies() {
  try {
    const db = await ouvrirBase();
    db.transaction('kv', 'readwrite').objectStore('kv').put(copiesExcel, 'eva-copies');
  } catch (e) {}
}
const MOIS_TABLEAU = [
  'Jan.',
  'Fév.',
  'Mars',
  'Avr.',
  'Mai',
  'Juin',
  'Juil.',
  'Août',
  'Sept.',
  'Oct.',
  'Nov.',
  'Déc.',
];
function photographierDonnees(when) {
  return {
    id: nouvelId(),
    date: (when || new Date()).toISOString(),
    exemple: !!donnees.exemple,
    deps: donnees.deps.map(d => ({
      id: d.id,
      prenom: d.prenom,
      nom: d.nom,
      pct: d.pct,
      solde: d.solde || null,
    })),
    items: donnees.items.map(i => ({
      depId: i.depId,
      code: i.code,
      libelle: i.libelle,
      prix: i.prix,
      echange: i.echange,
      vendu: i.vendu ? { prix: i.vendu.prix, part: i.vendu.part, date: i.vendu.date } : null,
    })),
    paiements: (donnees.paiements || []).map(x => ({
      depId: x.depId,
      montant: x.montant,
      date: x.date,
    })),
    achats: (donnees.achats || []).map(x => ({ depId: x.buyerId, montant: x.used, date: x.date })),
  };
}
/* exemples : 4 copies fictives tant que ma mère n'a rien sauvegardé (comme dans Figma) */
function listeCopies() {
  if (copiesExcel.length || !donnees.exemple)
    return [...copiesExcel].sort((a, b) => b.date.localeCompare(a.date));
  const at = (dd, h, m) => {
    const d = new Date();
    d.setDate(d.getDate() - dd);
    d.setHours(h, m, 0, 0);
    return d;
  };
  return [
    [0, 18, 40],
    [1, 19, 5],
    [2, 17, 30],
    [3, 18, 12],
  ].map(([dd, h, m], k) => ({ ...photographierDonnees(at(dd, h, m)), id: 'ex' + k }));
}
function copiesAGarder() {
  /* chaque jour des 30 derniers jours, puis la dernière copie de chaque mois */
  const lim = Date.now() - 30 * 864e5,
    keep = [],
    months = {};
  [...copiesExcel]
    .sort((a, b) => b.date.localeCompare(a.date))
    .forEach(c => {
      if (new Date(c.date) >= lim) return keep.push(c);
      const k = c.date.slice(0, 7);
      if (!months[k]) {
        months[k] = 1;
        keep.push(c);
      }
    });
  copiesExcel = keep;
}
/* « aujourd'hui, 9 h 20 », « hier, 18 h 40 », « 24 déc., 9 h 20 »… (avant le 29 déc., l'heure seule était
   notée : on prend alors la date de la dernière copie gardée dans l'appareil) */
function texteDerniereCopie() {
  const s = donnees.lastSave;
  if (!s) return 'jamais';
  const iso = /^\d{4}-/.test(s)
    ? s
    : copiesExcel.map(c => c.date).sort().pop();
  if (!iso) return 'date non notée';
  const t = nomJour(iso);
  return t[0].toLowerCase() + t.slice(1);
}
function nomJour(iso) {
  const d = new Date(iso),
    n = new Date(),
    y = new Date();
  y.setDate(n.getDate() - 1);
  const same = (a, b) => a.toDateString() === b.toDateString(),
    t = d.getHours() + ' h ' + deuxChiffres(d.getMinutes());
  if (same(d, n)) return "Aujourd'hui, " + t;
  if (same(d, y)) return 'Hier, ' + t;
  return (
    jourCourt(iso) + (d.getFullYear() !== n.getFullYear() ? ' ' + d.getFullYear() : '') + ', ' + t
  );
}
function jourCourt(iso) {
  const d = new Date(iso),
    m = NOMS_MOIS[d.getMonth()].toLowerCase();
  return (
    d.getDate() +
    ' ' +
    (m.length > 5
      ? (m.startsWith('juil') ? 'juil' : m.slice(0, m.startsWith('sept') ? 4 : 3)) + '.'
      : m)
  );
}
function pageCopies() {
  const L = listeCopies();
  return `<h1>Excel sauvegardés</h1><p class="mute pgsub">Toutes les copies, de la plus récente à la plus ancienne.</p>
  ${
    L.length
      ? `<div class="rgb">${L.map(c => `<button class="rgr" data-c="${c.id}">${ICONES.xlf}<span class="grow"><span>${echapperHtml(nomJour(c.date))}</span><span class="rgs">${c.deps.length} déposante${c.deps.length > 1 ? 's' : ''} · ${c.items.length} article${c.items.length > 1 ? 's' : ''}</span></span>${ICONES.chr}</button>`).join('')}</div>
  <p class="small mute" style="margin-top:12px">Une copie est gardée à chaque sauvegarde : une par jour pendant 30 jours, puis une par mois.</p>`
      : `<p class="mute">Aucune copie pour l'instant. Touchez « Sauvegarder en Excel » dans les Réglages.</p>`
  }`;
}
branchements.copies = r =>
  r
    .querySelectorAll('[data-c]')
    .forEach(b => (b.onclick = () => allerA({ tab: vue.tab, page: 'copie', id: b.dataset.c })));
function lignesCopie(c, d) {
  return c.items.filter(i => i.depId === d.id);
}
function pageCopie() {
  const c = listeCopies().find(x => x.id === vue.id);
  if (!c) return '<h1>Copie introuvable</h1>';
  const deps = [...c.deps].sort((a, b) => a.prenom.localeCompare(b.prenom, 'fr'));
  const d =
    deps.find(x => x.id === vue.dep) ||
    [...deps].sort((a, b) => lignesCopie(c, b).length - lignesCopie(c, a).length)[0];
  if (!d) return '<h1>Copie vide</h1>';
  const mo = vue.mois === undefined ? new Date().getMonth() : vue.mois,
    all = mo === 'all',
    yr = new Date(c.date).getFullYear(),
    dt = new Date(c.date);
  const ms = all ? [...Array(12).keys()] : [mo];
  const rows = lignesCopie(c, d).map(i => {
    const m = Array(12).fill(null);
    if (i.vendu && +i.vendu.date.slice(0, 4) === yr)
      m[+i.vendu.date.slice(5, 7) - 1] = i.vendu.part;
    return {
      i,
      m,
      ech: i.vendu ? i.vendu.part : (i.echange ?? partDeposante(i.prix, d.pct || 50)),
    };
  });
  const n = v => (v == null ? '' : Math.round(v).toLocaleString('fr-FR').replace(/\s/g, ' '));
  const sum = f => rows.reduce((t, r) => t + (f(r) || 0), 0);
  return `<h1>Sauvegarde du ${jourCourt(c.date)}</h1><p class="mute pgsub">${dt.getHours()} h ${deuxChiffres(dt.getMinutes())} · aperçu seulement</p>
  <div class="xlsel"><select id="xd" class="grey" aria-label="Déposante">${deps.map(x => `<option value="${x.id}"${x.id === d.id ? ' selected' : ''}>${echapperHtml(x.prenom + ' ' + x.nom)}</option>`).join('')}</select>
  <select id="xm" class="grey" aria-label="Mois"><option value="all"${all ? ' selected' : ''}>Toute l'année</option>${NOMS_MOIS.map((m, k) => `<option value="${k}"${k === mo ? ' selected' : ''}>${m[0].toUpperCase() + m.slice(1)}</option>`).join('')}</select></div>
  <div class="xlwrap"><table class="xlt${all ? ' year' : ''}"><thead><tr><th class="c">Code</th><th>Libellé</th><th class="n">Prix<br>estimé</th><th class="n">Échange</th>${ms.map(k => `<th class="n m">${MOIS_TABLEAU[k]}</th>`).join('')}</tr></thead><tbody>
  ${rows.map(r => `<tr class="${r.i.vendu ? 'sold' : ''}"><td class="c">${echapperHtml(r.i.code)}</td><td class="l">${echapperHtml(r.i.libelle)}</td><td class="n">${n(r.i.prix)}</td><td class="n">${n(r.ech)}</td>${ms.map(k => `<td class="n m">${n(r.m[k])}</td>`).join('')}</tr>`).join('')}
  <tr class="tot"><td class="c">TOTAL</td><td></td><td class="n">${n(sum(r => r.i.prix))}</td><td class="n">${n(sum(r => r.ech))}</td>${ms.map(k => `<td class="n m">${n(sum(r => r.m[k]) || null)}</td>`).join('')}</tr></tbody></table></div>
  ${all ? '<p class="small mute xlhint">Glissez le tableau pour voir tous les mois ›</p>' : ''}
  <p class="small mute xlnote">${ICONES.eye}<span>C'est une image du fichier : on ne peut rien modifier ici.</span></p>
  <p style="text-align:center;margin:0"><button class="btn" id="xdl">Télécharger pour ouvrir dans Excel</button></p>`;
}
branchements.copie = r => {
  r.querySelector('#xd')?.addEventListener('change', e => {
    vue = { ...vue, dep: e.target.value };
    afficher();
  });
  r.querySelector('#xm')?.addEventListener('change', e => {
    const v = e.target.value;
    vue = { ...vue, mois: v === 'all' ? 'all' : +v };
    afficher();
  });
  const b = r.querySelector('#xdl');
  if (b)
    b.onclick = async () => {
      const c = listeCopies().find(x => x.id === vue.id);
      if (c && (await telechargerExcel(c)))
        messageBref('Fichier téléchargé : ouvrez-le avec Excel');
    };
};
