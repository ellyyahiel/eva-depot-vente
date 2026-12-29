/*
 * bilan.js
 * Fin de mois → « Bilan du mois » (29 déc.) : les ventes mois par mois, ce qui marche le plus et le moins,
 * l'argent du mois (avec la TVA) et ce qui se passe en boutique.
 */
let periodeBilan = ''; /* '2026-12' ou '2026' ; vide = le mois en cours */
const RECUS_MINIMUM = 3; /* il faut au moins 3 articles reçus d'un type pour dire s'il marche */

/* total vendu, mois par mois, pour une année */
function ventesParMois(annee) {
  const t = Array(12).fill(0);
  donnees.items.forEach(i => {
    if (i.vendu && i.vendu.date.slice(0, 4) === annee) t[+i.vendu.date.slice(5, 7) - 1] += i.vendu.prix || 0;
  });
  return t;
}
/* moyenne des mois terminés, à partir du premier mois où il y a eu une vente (le mois en cours fausserait la moyenne) */
function moyenneParMois(annee, t) {
  const debut = t.findIndex(v => v > 0),
    cetteAnnee = aujourdhui().slice(0, 4),
    fin = annee < cetteAnnee ? 12 : +aujourdhui().slice(5, 7) - 1;
  if (debut < 0 || fin <= debut) return 0;
  return Math.round(t.slice(debut, fin).reduce((a, b) => a + b, 0) / (fin - debut));
}
/* graduations rondes : 0, 500, 1 000… */
function graduations(max) {
  const brut = Math.max(max, 4) / 4,
    p = 10 ** Math.floor(Math.log10(brut)),
    pas = [1, 2, 2.5, 5, 10].map(k => k * p).find(k => k >= brut);
  return Array.from({ length: Math.ceil(max / pas) + 1 }, (_, k) => k * pas);
}
function graphiqueVentes(per) {
  const annee = per.slice(0, 4),
    t = ventesParMois(annee),
    moy = moyenneParMois(annee, t),
    g = graduations(Math.max(...t, moy)),
    haut = g[g.length - 1] || 1,
    pc = v => ((v / haut) * 100).toFixed(2) + '%',
    nb = v => Math.round(v).toLocaleString('fr-FR').replace(/\s/g, ' '),
    maintenant = moisActuel();
  return `<div class="graf" role="group" aria-label="Ventes par mois en ${annee}">
    <div class="grafz">
      ${g.map(v => `<div class="grafl" style="bottom:${pc(v)}"><span>${donnees.hide ? '' : nb(v)}</span></div>`).join('')}
      <div class="grafc">${t
        .map((v, k) => {
          const m = annee + '-' + deuxChiffres(k + 1),
            nom = majuscule(NOMS_MOIS[k]);
          return `<button type="button" data-bm="${m}" class="${m === per ? 'on' : ''}" ${m > maintenant ? 'disabled' : ''} aria-label="${nom}${donnees.hide ? '' : ' : ' + nb(v) + ' ₪'}"><span class="grafb"><i style="height:${pc(v)}"></i></span><em>${NOMS_MOIS[k][0].toUpperCase()}</em></button>`;
        })
        .join('')}</div>
      ${moy ? `<div class="grafm" style="bottom:${pc(moy)}"></div>` : ''}
    </div>
    ${moy ? `<p class="small grafleg"><span aria-hidden="true"></span>Moyenne par mois : ${montantAffiche(moy)}</p>` : ''}
  </div>`;
}

/* types de vêtements, du meilleur au moins bon : vendus sur reçus, depuis le début */
function typesQuiMarchent() {
  const c = {};
  donnees.items.forEach(i => {
    const t = typeArticle(i);
    if (t === 'Autre') return;
    const x = (c[t] = c[t] || { type: t, recus: 0, vendus: 0, photo: '' });
    x.recus++;
    if (i.vendu) x.vendus++;
    if (i.photo && (!x.photo || i.vendu)) x.photo = i.photo;
  });
  const L = Object.values(c)
    .filter(x => x.recus >= RECUS_MINIMUM)
    .sort((a, b) => b.vendus / b.recus - a.vendus / a.recus || b.vendus - a.vendus || b.recus - a.recus);
  const n = Math.min(3, Math.ceil(L.length / 2));
  return { plus: L.slice(0, n), moins: L.slice(n).reverse().slice(0, 3), assez: L.length > 1 };
}
const vignettesTypes = L =>
  `<div class="bty">${L.map(x => `<div><span class="btyp" style="${x.photo ? `background-image:url('${x.photo}')` : ''}"></span><b>${x.type}</b><span class="small mute">${x.vendus} vendu${x.vendus > 1 ? 's' : ''} sur ${x.recus}</span></div>`).join('')}</div>`;

function pageBilan() {
  const per = periodeBilan || moisActuel(),
    R = bornesPeriode(per),
    ventes = donnees.items.filter(i => venduDansPeriode(i, R)),
    vendu = ventes.reduce((s, i) => s + i.vendu.prix, 0),
    parts = ventes.reduce((s, i) => s + (i.vendu.part || 0), 0),
    arrives = donnees.items.filter(i => i.ajoute && i.ajoute >= R.a && i.ajoute < R.b).length,
    il90 = new Date();
  il90.setDate(il90.getDate() - 90);
  const limite = il90.getFullYear() + '-' + deuxChiffres(il90.getMonth() + 1) + '-' + deuxChiffres(il90.getDate()),
    vieux = donnees.items.filter(i => etatArticle(i) === 'boutique' && i.ajoute && i.ajoute < limite).length,
    T = typesQuiMarchent(),
    kv = (l, v) => `<div class="bkv"><span>${l}</span><b class="nw">${v}</b></div>`;
  return `<h1>Bilan</h1>
  <div class="sblk bper"><div class="sttl"><button type="button" class="ddb ttl" id="bPer" aria-haspopup="dialog" aria-expanded="false"><span>${per.length === 4 ? 'Année ' + per : majuscule(nomDuMois(per, true))}</span>${ICONES.chev}</button>${boutonOeil()}</div></div>
  <h2 class="bh">Ventes par mois</h2>
  <p class="mute bsous">${per.length === 4 ? 'Année ' + per : majuscule(nomDuMois(per))} : ${montantAffiche(vendu)}</p>
  ${graphiqueVentes(per)}
  <h2 class="bh">L'argent ${per.length === 4 ? "de l'année" : 'du mois'}</h2>
  ${kv('Vendu', montantAffiche(vendu))}
  ${kv('Part des déposantes', (parts && !donnees.hide ? '− ' : '') + montantAffiche(parts))}
  <div class="blk bvous"><span>Pour vous</span><b class="nw">${montantAffiche(vendu - parts)}</b></div>
  <p class="small mute btva">dont TVA (18 %) : ${montantAffiche(Math.round(vendu - vendu / TVA))}</p>
  <h2 class="bh">En boutique</h2>
  ${kv("Total en boutique aujourd'hui", donnees.items.filter(i => etatArticle(i) === 'boutique').length)}
  ${kv('Articles vendus', ventes.length)}
  ${kv('Articles arrivés', arrives)}
  ${kv('En boutique depuis plus de 3 mois', vieux)}
  <h2 class="bh">Ce qui marche le plus</h2>
  ${
    T.assez
      ? `<p class="mute bsous">Tous les mois ensemble</p>${vignettesTypes(T.plus)}<h2 class="bh">Ce qui marche le moins</h2>${vignettesTypes(T.moins)}`
      : '<p class="mute bsous">Pas encore assez d\'articles pour comparer.</p>'
  }`;
}
branchements.bilan = r => {
  const choisir = v => {
    periodeBilan = v;
    const y = window.scrollY;
    afficher();
    window.scrollTo(0, y);
  };
  const b = r.querySelector('#bPer');
  b.onclick = () => ouvrirChoixPeriode(b, periodeBilan || moisActuel(), choisir);
  r.querySelectorAll('[data-bm]').forEach(x => (x.onclick = () => choisir(x.dataset.bm)));
};
