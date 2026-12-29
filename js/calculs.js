/*
 * calculs.js
 * Tous les calculs d'argent : part de la déposante (prix estimé ÷ 1,18 × 50 %), ce qui reste dû mois par mois, état d'un article, code proposé (CAR1, CAR2…).
 */

/* ---------- calculs ---------- */
const deposante = id => donnees.deps.find(d => d.id === id);
const articlesDe = id => donnees.items.filter(i => i.depId === id);
/* part de la déposante = prix estimé sans la TVA (÷ 1,18) × son % (50 %), comme dans ses Excel (13 déc.) */
const TVA = 1.18;
const partDeposante = (est, pct) => Math.round((((+est || 0) / TVA) * (pct ?? 50)) / 100);
/* solde repris de ses anciens Excel (ligne « Solde 31.12.AA ») : ce qu'on lui devait déjà */
const soldeDe = id => +(deposante(id)?.solde?.montant || 0);
const totalParts = id =>
  articlesDe(id)
    .filter(i => i.vendu)
    .reduce((s, i) => s + i.vendu.part, 0) + soldeDe(id);
const totalAchats = id =>
  donnees.achats.filter(a => a.buyerId === id).reduce((s, a) => s + a.used, 0);
const totalPaye = id =>
  donnees.paiements.filter(p => p.depId === id).reduce((s, p) => s + p.montant, 0);
/* ce qui reste dû des mois d'avant (le règlement se fait au mois) */
const moisActuel = () => aujourdhui().slice(0, 7);
/* ce qui reste dû, mois par mois (les paiements règlent d'abord les mois les plus anciens) */
function resteDuParMois(id) {
  const m = {};
  articlesDe(id)
    .filter(i => i.vendu)
    .forEach(i => {
      const k = i.vendu.date.slice(0, 7);
      m[k] = (m[k] || 0) + i.vendu.part;
    });
  {
    const so = deposante(id)?.solde;
    if (so && so.montant) {
      const k = String(so.date || '').slice(0, 7);
      m[k] = (m[k] || 0) + +so.montant;
    }
  }
  donnees.achats
    .filter(a => a.buyerId === id)
    .forEach(a => {
      const k = a.date.slice(0, 7);
      m[k] = (m[k] || 0) - a.used;
    });
  let pay = totalPaye(id);
  const ks = Object.keys(m).sort();
  for (const k of ks) {
    if (m[k] < 0) {
      let n = -m[k];
      m[k] = 0;
      for (const j of ks) {
        if (!m[j] || j === k) continue;
        const t = Math.min(n, m[j]);
        m[j] -= t;
        n -= t;
      }
    }
  }
  for (const k of ks) {
    const t = Math.min(pay, Math.max(0, m[k]));
    m[k] -= t;
    pay -= t;
  }
  return ks.filter(k => m[k] > 0).map(k => [k, Math.round(m[k])]);
}
/* ce qui n'a pas été payé pour les mois déjà terminés (0 si tout est réglé) : pastille de la fiche (29 déc.) */
const resteDuMoisPasses = id =>
  Math.min(
    resteDu(id),
    resteDuParMois(id)
      .filter(([mois]) => mois < moisActuel())
      .reduce((s, [, m]) => s + m, 0),
  );
/* pas affichée pour l'instant (14 déc. : Eva paie toujours à temps) ; gardée pour un futur rappel */
function phraseResteDu(id) {
  const L = resteDuParMois(id),
    cur = moisActuel();
  if (!L.length || (L.length === 1 && L[0][0] === cur)) return '';
  const nm = k => {
    const [y, mm] = k.split('-').map(Number);
    return NOMS_MOIS[mm - 1] + (y !== new Date().getFullYear() ? ' ' + y : '');
  };
  const c = L.find(x => x[0] === cur),
    old = L.filter(x => x[0] !== cur).reverse();
  return (
    (c ? montantAffiche(c[1]) + ' de ' + nm(cur) + ' + ' : '') +
    old.map(([k, v]) => montantAffiche(v) + ' de ' + nm(k)).join(' + ') +
    ' pas encore payés'
  );
}
const resteDuMoisPrecedents = id => {
  const m = moisActuel(),
    cur =
      articlesDe(id)
        .filter(i => i.vendu && i.vendu.date.slice(0, 7) === m)
        .reduce((s, i) => s + i.vendu.part, 0) -
      donnees.achats
        .filter(a => a.buyerId === id && a.date.slice(0, 7) === m)
        .reduce((s, a) => s + a.used, 0);
  return Math.max(0, resteDu(id) - Math.max(0, cur));
};
const resteDu = id => Math.max(0, totalParts(id) - totalAchats(id) - totalPaye(id));
const NOMS_ETATS = {
  boutique: 'En boutique',
  rendu: 'Rendue',
  retire: 'Plus à vendre',
};
const etatArticle = i => (i.vendu ? 'vendu' : i.etat || 'boutique');
const estEnStock = i => !i.vendu && (!i.etat || i.etat === 'boutique');
const prixVente = i => i.vente ?? i.prix;
const montantAffiche = v =>
  donnees.hide ? '<span class="hidden-num">•••• ₪</span>' : formatShekels(v);
function prochainNumero(code) {
  let mx = 0;
  /* les codes des articles en corbeille restent réservés (20 déc.) */
  const codes = donnees.items.map(i => i.code).concat(codesEnCorbeille());
  for (const c of codes) {
    const m = c.match(/^(\d*[A-Z]+?)(\d+)$/);
    if (m && m[1] === code) mx = Math.max(mx, +m[2]);
  }
  return mx + 1;
}
function proposerCode(prenom, nom) {
  const P = normaliser(prenom)
      .replace(/[^a-z]/g, '')
      .toUpperCase(),
    N = normaliser(nom)
      .replace(/[^a-z]/g, '')
      .toUpperCase();
  const taken = new Set(donnees.deps.map(d => d.code).concat(codesDeposantesEnCorbeille()));
  let c = P.slice(0, 3);
  if (c.length < 3) c = (P + N).slice(0, 3);
  if (taken.has(c) && N) c = P.slice(0, 3) + N[0];
  let k = 2;
  const base = c;
  while (taken.has(c)) {
    c = base + k;
    k++;
  }
  return c;
}
