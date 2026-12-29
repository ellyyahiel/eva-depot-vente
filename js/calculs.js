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
/* mois par mois : ce qui est dû, réglé par des achats en boutique, payé, et ce qui reste (29 déc.).
   Paiements et achats sont pris dans l'ordre des dates et règlent d'abord les mois les plus anciens,
   comme dans ses Excel (ex. Alexandra : paiement de mai = janvier + février, achat de novembre = mai à
   septembre, donc il reste novembre). Un paiement noté pour un mois précis (p.mois), ou un achat déjà
   réparti (a.repart), va d'abord à son mois. enPlus = payé au-delà de ce qui est dû. */
function repartitionPaiements(id) {
  const m = {};
  const du = (date, montant) => {
    const k = String(date || '').slice(0, 7);
    m[k] = (m[k] || 0) + montant;
  };
  articlesDe(id)
    .filter(i => i.vendu)
    .forEach(i => du(i.vendu.date, i.vendu.part));
  const so = deposante(id)?.solde;
  if (so && so.montant) du(so.date, +so.montant);
  const mois = Object.keys(m)
    .sort()
    .map(k => ({ mois: k, du: m[k], achats: 0, paye: 0, reste: m[k], lignes: [] }));
  const regler = (x, l, max = Infinity) => {
    const t = Math.min(l.reste, x.reste, max);
    if (t <= 0) return;
    x.reste -= t;
    x[l.p ? 'paye' : 'achats'] += t;
    l.reste -= t;
    const deja = x.lignes.find(y => (l.p ? y.p === l.p : y.a === l.a));
    deja ? (deja.montant += t) : x.lignes.push({ p: l.p, a: l.a, montant: t });
  };
  const credits = [
    ...donnees.paiements
      .filter(p => p.depId === id)
      .map(p => ({ p, date: p.date, reste: +p.montant || 0, vers: p.mois && [[p.mois, Infinity]] })),
    ...donnees.achats
      .filter(a => a.buyerId === id)
      .map(a => ({ a, date: a.date, reste: +a.used || 0, vers: a.repart })),
  ].sort((x, y) => String(x.date).localeCompare(String(y.date)));
  credits.forEach(l =>
    l.vers
      ? l.vers.forEach(([k, max]) => {
          const x = mois.find(y => y.mois === k);
          if (x) regler(x, l, max);
        })
      : mois.forEach(x => regler(x, l)),
  );
  credits.forEach(l => mois.forEach(x => regler(x, l)));
  return {
    mois,
    enPlus: credits.filter(l => l.p && l.reste > 0).map(l => ({ p: l.p, montant: l.reste })),
  };
}
/* ce qui reste dû, mois par mois */
const resteDuParMois = id =>
  repartitionPaiements(id)
    .mois.filter(x => x.reste > 0)
    .map(x => [x.mois, Math.round(x.reste)]);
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
/* moins d'un demi-shekel (centimes des anciens Excel) = rien */
const resteDu = id => {
  const r = totalParts(id) - totalAchats(id) - totalPaye(id);
  return r < 0.5 ? 0 : r;
};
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
