/*
 * excel.js
 * Fabrication des fichiers Excel, construits exactement comme ceux d'Eva : un fichier par déposante, la version pour la cliente (sans codes ni prix de vente), et le tableau d'une sélection.
 */

/* ---------- Export Excel (format de son tableau) ---------- */
/* ---------- Export Excel : un fichier par déposante, construit exactement comme les siens ----------
   Feuille « stock au 31.12.AA » : ligne 1 titres (+ CONSIGNMENT / PAYMENT / PRICE au-dessus des mois), ligne 2 mois en anglais,
   ligne 3 vide, articles à partir de la ligne 4 (D = C/1,18×30 % masquée, E = C/1,18×0,5, mois = part de la déposante, ligne jaune = vendu),
   puis Solde 31.12.AA, TOTAL, PAYMENT TRANSFER / BIT / ..., EXCHANGE AMOUNT (achats en boutique), TOTAL RESTANT DU.
   + « onglet 2 », « onglet 3 », « onglet 4 » : modèles vides VAL1 à VAL50. */
const MOIS_EXCEL = [
  'jan',
  'feb',
  'march',
  'april',
  'may',
  'june',
  'july',
  'august',
  'sept',
  'oct',
  'nov',
  'dec',
];
function feuilleExcel(wb, name, rows, o) {
  const ws = wb.addWorksheet(name, { views: [{ state: 'frozen', xSplit: 4, ySplit: 3 }] });
  const F = { name: 'Arial', size: 14, color: { argb: 'FF171616' } },
    C = 'center',
    M = { style: 'medium' },
    T = { style: 'thin' };
  ws.columns = [11.66, 30.33, 15, 12.91, 12.91, ...Array(12).fill(8.33), 10.66].map(w => ({
    width: w,
  }));
  ws.getColumn(4).hidden = true;
  const L = c => String.fromCharCode(64 + c);
  const set = (r, c, v, st) => {
    const x = ws.getCell(r, c);
    if (v !== undefined && v !== null) x.value = v;
    x.font = F;
    x.alignment = {
      vertical: 'middle',
      ...(st.h ? { horizontal: st.h } : {}),
      ...(st.w ? { wrapText: true } : {}),
    };
    if (st.nf) x.numFmt = st.nf;
    if (st.b) x.border = st.b;
    if (st.fill) x.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFF00' } };
    return x;
  };
  const bd = (l, r, t, b) => ({
    ...(l ? { left: l } : {}),
    ...(r ? { right: r } : {}),
    ...(t ? { top: t } : {}),
    ...(b ? { bottom: b } : {}),
  });
  // lignes 1 à 3
  set(1, 1, 'CODE', { h: C, b: bd(M, T, M, M) });
  set(1, 2, 'LIBELLE', { h: C, b: bd(T, 0, M, M) });
  set(1, 3, 'Estimated Selling Price', { h: C, w: 1, nf: '#,##0', b: bd(M, M, M, M) });
  set(1, 4, 'Estimated Purchase Price', { h: C, w: 1, nf: '#,##0', b: bd(0, M, M, M) });
  set(1, 5, 'Estimated Exchange', { h: C, w: 1, nf: '#,##0', b: bd(0, M, M, M) });
  set(1, 6, 'CONSIGNMENT / PAYMENT / PRICE', { h: C, nf: '#,##0', b: bd(M, M, M, T) });
  for (let c = 7; c <= 17; c++) ws.getCell(1, c).border = bd(0, c === 17 ? M : 0, M, T);
  [
    [1, bd(M, T, 0, M)],
    [2, bd(T, 0, 0, M)],
    [3, bd(M, M, 0, M)],
    [4, bd(0, M, 0, M)],
    [5, bd(0, M, 0, M)],
  ].forEach(([c, b]) => (ws.getCell(2, c).border = b));
  MOIS_EXCEL.forEach((m, k) =>
    set(2, 6 + k, m, { h: C, nf: '#,##0', b: bd(k ? T : M, k === 11 ? M : T, T, M) }),
  );
  set(3, 1, null, { h: 'right', b: bd(T, T, T, T) });
  ws.getCell(3, 2).border = bd(0, T, T, T);
  for (let c = 3; c <= 17; c++)
    set(3, c, null, {
      nf: c <= 5 ? '[$-40C]mmm\\-yy' : undefined,
      b: bd(c === 3 ? T : 0, c === 17 ? T : 0, M, T),
    });
  ws.mergeCells('A1:A2');
  ws.mergeCells('B1:B2');
  ws.mergeCells('C1:C2');
  ws.mergeCells('D1:D2');
  ws.mergeCells('E1:E2');
  ws.mergeCells('F1:Q1');
  ws.mergeCells('A3:B3');
  // articles
  let r = 4;
  for (const it of rows) {
    const y = !!it.sold,
      b = bd(T, T, y ? T : 0, T);
    set(r, 1, it.code, { b, fill: y });
    set(r, 2, it.lib, { b, fill: y });
    set(r, 3, it.prix ?? null, { h: C, nf: '#,##0', b, fill: y });
    set(r, 4, { formula: `C${r}/1.18*30%` }, { h: C, nf: '#,##0', b: bd(T, T, 0, T), fill: y });
    set(r, 5, { formula: `C${r}/1.18*0.5` }, { h: C, nf: '#,##0', b: bd(T, T, 0, T), fill: y });
    for (let k = 0; k < 12; k++)
      set(r, 6 + k, it.m ? it.m[k] : null, { h: k < 7 ? C : undefined, nf: '#,##0', b, fill: y });
    if (y) set(r, 18, null, { fill: 1 });
    r++;
  }
  if (o.solde) {
    const b = bd(T, T, T, T);
    set(r, 1, null, { b });
    set(r, 2, o.solde, { b });
    set(r, 3, null, { h: C, nf: '#,##0', b });
    set(r, 4, { formula: `C${r}/1.18*30%` }, { h: C, nf: '#,##0', b: bd(T, T, 0, T) });
    set(r, 5, { formula: `C${r}/1.18*0.5` }, { h: C, nf: '#,##0', b: bd(T, T, 0, T) });
    for (let k = 0; k < 12; k++)
      set(r, 6 + k, k === 0 && o.soldeVal ? o.soldeVal : null, {
        h: k < 7 ? C : undefined,
        nf: '#,##0',
        b,
      });
    r++;
  }
  const last = r - 1,
    tr = r;
  set(tr, 1, 'TOTAL', { h: C, b: bd(M, M, M, M) });
  ws.getCell(tr, 2).border = bd(0, M, M, M);
  for (let c = 3; c <= 17; c++)
    set(
      tr,
      c,
      { formula: `SUM(${L(c)}4:${L(c)}${last})` },
      { h: C, nf: '#,##0', b: bd(0, c >= 5 ? M : 0, M, c === 5 ? M : 0) },
    );
  set(tr, 18, { formula: `SUM(F${tr}:Q${tr})` }, { h: C, nf: '#,##0', b: bd(M, M, M, M) });
  ws.mergeCells(`A${tr}:B${tr}`);
  const pr = tr + 1,
    er = tr + 2,
    rr = tr + 3;
  set(pr, 2, 'PAYMENT  TRANSFER / BIT / ...', { h: C, b: bd(M, M, M, M) });
  ws.getCell(pr, 3).border = bd(0, 0, M, M);
  ws.getCell(pr, 4).border = bd(0, M, M, M);
  ws.mergeCells(`B${pr}:D${pr}`);
  for (let k = 0; k < 12; k++)
    set(pr, 6 + k, o.pay ? o.pay[k] || null : null, {
      h: C,
      nf: '#,##0',
      b: k ? bd(0, M, M, 0) : bd(M, M, M, M),
    });
  set(pr, 18, { formula: `SUM(F${pr}:Q${pr})` }, { h: C, nf: '#,##0', b: bd(M, M, M, M) });
  set(er, 2, 'EXCHANGE AMOUNT', { h: C, b: bd(M, M, 0, M) });
  ws.getCell(er, 3).border = bd(0, 0, 0, M);
  ws.getCell(er, 4).border = bd(0, M, 0, M);
  ws.mergeCells(`B${er}:D${er}`);
  for (let k = 0; k < 12; k++)
    set(er, 6 + k, o.ach ? o.ach[k] || null : null, { h: C, nf: '#,##0', b: bd(M, M, M, M) });
  set(er, 18, { formula: `SUM(F${er}:Q${er})` }, { h: C, nf: '#,##0', b: bd(M, M, M, M) });
  set(rr, 15, 'TOTAL RESTANT DU', { nf: '#,##0', b: bd(M, M, M, M) });
  ws.getCell(rr, 16).border = bd(0, 0, M, M);
  ws.getCell(rr, 17).border = bd(0, M, M, M);
  ws.mergeCells(`O${rr}:Q${rr}`);
  set(rr, 18, { formula: `R${tr}-R${pr}-R${er}` }, { h: C, nf: '#,##0', b: bd(M, M, M, M) });
  for (let i = 1; i <= rr; i++) ws.getRow(i).height = 27;
  return ws;
}
/* Version pour la cliente (13 déc.) : même présentation, sans la colonne Code, sans la colonne Purchase, sans les onglets modèles.
   Colonnes : A libellé · B prix estimé · C sa part (B/1,18×0,5) · D à O mois (sa part, dans le mois de la vente) · P total. */
function feuilleExcelCliente(wb, name, rows, o) {
  /* H = 2 lignes en haut pour le nom de la personne (une seule fois), puis le tableau (14 déc.) */
  const H = 2;
  const ws = wb.addWorksheet(name, { views: [{ state: 'frozen', xSplit: 1, ySplit: H + 3 }] });
  const F = { name: 'Arial', size: 14, color: { argb: 'FF171616' } },
    C = 'center',
    M = { style: 'medium' },
    T = { style: 'thin' };
  ws.columns = [40, 15, 12.91, ...Array(12).fill(8.33), 11.5].map(w => ({ width: w }));
  const L = c => String.fromCharCode(64 + c);
  const set = (r, c, v, st) => {
    const x = ws.getCell(r, c);
    if (v !== undefined && v !== null) x.value = v;
    x.font = F;
    x.alignment = {
      vertical: 'middle',
      ...(st.h ? { horizontal: st.h } : {}),
      ...(st.w ? { wrapText: true } : {}),
    };
    if (st.nf) x.numFmt = st.nf;
    if (st.b) x.border = st.b;
    if (st.fill) x.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFF00' } };
    return x;
  };
  const bd = (l, r, t, b) => ({
    ...(l ? { left: l } : {}),
    ...(r ? { right: r } : {}),
    ...(t ? { top: t } : {}),
    ...(b ? { bottom: b } : {}),
  });
  set(H + 1, 1, 'LIBELLE', { h: C, b: bd(M, 0, M, M) });
  set(H + 1, 2, 'Estimated Selling Price', { h: C, w: 1, nf: '#,##0', b: bd(M, M, M, M) });
  set(H + 1, 3, 'Estimated Exchange', { h: C, w: 1, nf: '#,##0', b: bd(0, M, M, M) });
  set(H + 1, 4, 'CONSIGNMENT / PAYMENT / PRICE', { h: C, nf: '#,##0', b: bd(M, M, M, T) });
  for (let c = 5; c <= 15; c++) ws.getCell(H + 1, c).border = bd(0, c === 15 ? M : 0, M, T);
  [
    [1, bd(M, 0, 0, M)],
    [2, bd(M, M, 0, M)],
    [3, bd(0, M, 0, M)],
  ].forEach(([c, b]) => (ws.getCell(H + 2, c).border = b));
  MOIS_EXCEL.forEach((m, k) =>
    set(H + 2, 4 + k, m, { h: C, nf: '#,##0', b: bd(k ? T : M, k === 11 ? M : T, T, M) }),
  );
  for (let c = 1; c <= 15; c++)
    set(H + 3, c, null, { b: bd(c === 1 ? T : 0, c === 15 ? T : 0, M, T) });
  ws.mergeCells(`A${H + 1}:A${H + 2}`);
  ws.mergeCells(`B${H + 1}:B${H + 2}`);
  ws.mergeCells(`C${H + 1}:C${H + 2}`);
  ws.mergeCells(`D${H + 1}:O${H + 1}`);
  /* colonne TOTAL (après « dec ») avec un titre, pour qu'elle fasse partie du tableau (14 déc.) */
  set(H + 1, 16, 'TOTAL', { h: C, b: bd(M, M, M, T) });
  set(H + 2, 16, 'jan-dec', { h: C, b: bd(M, M, T, M) });
  set(H + 3, 16, null, { b: bd(M, M, M, T) });
  let r = H + 4;
  for (const it of rows) {
    const y = !!it.sold,
      b = bd(T, T, y ? T : 0, T);
    set(r, 1, it.lib, { b, fill: y });
    set(r, 2, it.prix ?? null, { h: C, nf: '#,##0', b, fill: y });
    set(r, 3, { formula: `B${r}/1.18*0.5` }, { h: C, nf: '#,##0', b: bd(T, T, 0, T), fill: y });
    for (let k = 0; k < 12; k++)
      set(r, 4 + k, it.m ? it.m[k] : null, { h: C, nf: '#,##0', b, fill: y });
    set(r, 16, null, { b: bd(M, M, 0, T) });
    r++;
  }
  {
    const b = bd(T, T, T, T);
    set(r, 1, o.solde, { b });
    set(r, 2, null, { h: C, nf: '#,##0', b });
    set(r, 3, null, { h: C, nf: '#,##0', b });
    for (let k = 0; k < 12; k++)
      set(r, 4 + k, k === 0 && o.soldeVal ? o.soldeVal : null, { h: C, nf: '#,##0', b });
    set(r, 16, null, { b: bd(M, M, 0, T) });
    r++;
  }
  const last = r - 1,
    tr = r,
    pr = tr + 1,
    er = tr + 2,
    rr = tr + 3;
  set(tr, 1, 'TOTAL', { h: C, b: bd(M, M, M, M) });
  for (let c = 2; c <= 15; c++)
    set(
      tr,
      c,
      { formula: `SUM(${L(c)}${H + 4}:${L(c)}${last})` },
      { h: C, nf: '#,##0', b: bd(0, c >= 3 ? M : 0, M, c === 3 ? M : 0) },
    );
  set(tr, 16, { formula: `SUM(D${tr}:O${tr})` }, { h: C, nf: '#,##0', b: bd(M, M, M, M) });
  set(pr, 1, 'PAYMENT  TRANSFER / BIT / ...', { h: C, b: bd(M, M, M, M) });
  for (let k = 0; k < 12; k++)
    set(pr, 4 + k, o.pay[k] || null, { h: C, nf: '#,##0', b: k ? bd(0, M, M, 0) : bd(M, M, M, M) });
  set(pr, 16, { formula: `SUM(D${pr}:O${pr})` }, { h: C, nf: '#,##0', b: bd(M, M, M, M) });
  set(er, 1, 'EXCHANGE AMOUNT', { h: C, b: bd(M, M, 0, M) });
  for (let k = 0; k < 12; k++)
    set(er, 4 + k, o.ach[k] || null, { h: C, nf: '#,##0', b: bd(M, M, M, M) });
  set(er, 16, { formula: `SUM(D${er}:O${er})` }, { h: C, nf: '#,##0', b: bd(M, M, M, M) });
  set(rr, 12, 'TOTAL RESTANT DU', { h: C, nf: '#,##0', b: bd(M, M, M, M) });
  ws.getCell(rr, 13).border = bd(0, 0, M, M);
  ws.getCell(rr, 14).border = bd(0, 0, M, M);
  ws.getCell(rr, 15).border = bd(0, M, M, M);
  ws.mergeCells(`L${rr}:O${rr}`);
  set(rr, 16, { formula: `P${tr}-P${pr}-P${er}` }, { h: C, nf: '#,##0', b: bd(M, M, M, M) });
  for (let i = H + 1; i <= rr; i++) ws.getRow(i).height = 27;
  /* le nom de la personne, une seule fois, en haut à gauche */
  const t = ws.getCell(1, 1);
  t.value = o.titre || '';
  t.font = { ...F, size: 16, bold: true };
  t.alignment = { vertical: 'middle', horizontal: 'left' };
  ws.mergeCells('A1:G1');
  ws.getRow(1).height = 30;
  ws.getRow(2).height = 10;
}
/* « Solde 31.12.AA » : ce qu'on devait encore à la déposante au début de l'année y (30 déc.).
   = le solde repris de son ancien Excel, plus ses ventes, moins ses paiements et ses achats des années d'avant. */
function soldeDebut(snap, dep, y) {
  if (dep.partiel) return null; /* une partie de la fiche seulement : pas de solde */
  const so = dep.solde,
    depuis = String((so && so.date) || ''),
    avant = date => {
      const j = String(date || '');
      return j && +j.slice(0, 4) < y && j >= depuis;
    },
    somme = (liste, date, montant) =>
      (liste || [])
        .filter(x => x.depId === dep.id && avant(date(x)))
        .reduce((t, x) => t + (+montant(x) || 0), 0);
  const total =
    (so && +depuis.slice(0, 4) <= y ? +so.montant || 0 : 0) +
    somme(snap.items, i => i.vendu && i.vendu.date, i => i.vendu.part) -
    somme(snap.paiements, x => x.date, x => x.montant) -
    somme(snap.achats, x => x.date, x => x.montant);
  return Math.round(total) || null;
}
/* les chiffres de la fiche d'une cliente pour une année (utilisés par l'Excel et le PDF) */
function donneesCliente(snap, d) {
  const y = new Date(snap.date).getFullYear(),
    yy = String(y - 1).slice(2);
  const rows = snap.items
    .filter(x => x.depId === d.id)
    .map(i => {
      const m = Array(12).fill(null);
      if (i.vendu && +i.vendu.date.slice(0, 4) === y)
        m[+i.vendu.date.slice(5, 7) - 1] = i.vendu.part;
      return { lib: (i.libelle || '').toUpperCase(), prix: i.prix, m, sold: !!i.vendu };
    });
  const byMonth = list => {
    const a = Array(12).fill(0);
    (list || [])
      .filter(x => x.depId === d.id && +String(x.date).slice(0, 4) === y)
      .forEach(x => (a[+x.date.slice(5, 7) - 1] += Math.round(x.montant || 0)));
    return a;
  };
  const dep = (snap.deps || []).find(x => x.id === d.id) || d;
  const soldeVal = soldeDebut(snap, dep, y);
  return { y, yy, rows, soldeVal, pay: byMonth(snap.paiements), ach: byMonth(snap.achats) };
}
async function classeurCliente(snap, d) {
  const c = donneesCliente(snap, d);
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Eva Circular Luxury';
  feuilleExcelCliente(wb, 'stock au 31.12.' + c.yy, c.rows, {
    titre: ((d.prenom || '') + ' ' + (d.nom || '')).trim().toUpperCase() + ' · ' + c.y,
    solde: 'Solde 31.12.' + c.yy,
    soldeVal: c.soldeVal,
    pay: c.pay,
    ach: c.ach,
  });
  calculerFormules(wb);
  return wb.xlsx.writeBuffer();
}
/* « CAROLINE SPORTES 2026 - appli.xlsx » : « - appli » montre que le fichier vient de l'appli,
   pour ne jamais le confondre avec (ni écraser) les Excel d'Eva du même nom (19 déc.) */
function nomFichierDeposante(d, y) {
  return (
    (d.prenom + ' ' + (d.nom || ''))
      .trim()
      .toUpperCase()
      .replace(/[\\/:*?"<>|]/g, '') +
    ' ' +
    y +
    ' - appli.xlsx'
  );
}
/* ajoute dans le classeur wb la feuille d'une déposante, construite comme ses Excel :
   articles (code, libellé, prix estimé, part, mois de la vente, jaune = vendu), solde, TOTAL, paiements, achats, reste dû */
function feuilleDeposante(wb, snap, d, nomFeuille) {
  const y = new Date(snap.date).getFullYear(),
    yy = String(y - 1).slice(2);
  const rows = snap.items
    .filter(x => x.depId === d.id)
    .map(i => {
      const m = Array(12).fill(null);
      if (i.vendu && +i.vendu.date.slice(0, 4) === y)
        m[+i.vendu.date.slice(5, 7) - 1] = i.vendu.part;
      return {
        code: i.code,
        lib: (i.libelle || '').toUpperCase(),
        prix: i.prix,
        m,
        sold: !!i.vendu,
      };
    });
  while (rows.length < 50) rows.push({ code: null, lib: null, prix: null });
  const byMonth = list => {
    const a = Array(12).fill(0);
    (list || [])
      .filter(x => x.depId === d.id && +String(x.date).slice(0, 4) === y)
      .forEach(x => (a[+x.date.slice(5, 7) - 1] += Math.round(x.montant || 0)));
    return a;
  };
  const dep = (snap.deps || []).find(x => x.id === d.id) || d;
  feuilleExcel(wb, nomFeuille || 'stock au 31.12.' + yy, rows, {
    solde: 'Solde 31.12.' + yy,
    soldeVal: soldeDebut(snap, dep, y),
    pay: byMonth(snap.paiements),
    ach: byMonth(snap.achats),
  });
}
/* fichier d'une seule déposante, avec codes (comme ses Excel, + onglets modèles) */
async function classeurDeposante(snap, d) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Eva';
  feuilleDeposante(wb, snap, d);
  for (const n of ['onglet 2 ', 'onglet 3', 'onglet 4'])
    feuilleExcel(
      wb,
      n,
      Array.from({ length: 50 }, (_, k) => ({ code: 'VAL' + (k + 1), lib: null, prix: null })),
      {},
    );
  calculerFormules(wb);
  return wb.xlsx.writeBuffer();
}
/* nom d'onglet Excel : 31 caractères au plus, sans : \ / ? * [ ], jamais deux fois le même */
function nomOnglet(d, dejaPris) {
  let base =
    ((d.prenom || '') + ' ' + (d.nom || ''))
      .trim()
      .toUpperCase()
      .replace(/[:\\/?*\[\]]/g, '')
      .replace(/^'+|'+$/g, '')
      .slice(0, 31)
      .trim() || 'DEPOSANTE';
  let nom = base,
    k = 2;
  while (dejaPris.has(nom.toLowerCase())) {
    const suffixe = ' (' + k++ + ')';
    nom = base.slice(0, 31 - suffixe.length).trim() + suffixe;
  }
  dejaPris.add(nom.toLowerCase());
  return nom;
}
/* sauvegarde complète (24 déc.) : UN seul fichier, un onglet par déposante (A → Z),
   chaque onglet construit comme ses Excel ; plus de zip, plus d'onglets VAL vides */
async function classeurToutesClientes(snap) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Eva';
  const pris = new Set();
  const deps = [...snap.deps].sort((a, b) =>
    ((a.prenom || '') + ' ' + (a.nom || '')).localeCompare((b.prenom || '') + ' ' + (b.nom || ''), 'fr'),
  );
  for (const d of deps) feuilleDeposante(wb, snap, d, nomOnglet(d, pris));
  if (!deps.length) feuilleExcel(wb, 'Aucune déposante', [], {});
  calculerFormules(wb);
  return wb.xlsx.writeBuffer();
}
/* Excel d'une seule déposante, depuis sa fiche : partage direct (Mail, WhatsApp…) sur le téléphone, sinon téléchargement */
async function partagerFichier(blob, name) {
  try {
    const f = new File([blob], name, { type: blob.type });
    if (navigator.canShare && navigator.canShare({ files: [f] })) {
      await navigator.share({ files: [f], title: name });
      return true;
    }
  } catch (e) {
    if (e && e.name === 'AbortError') return false;
  }
  let dl = null;
  try {
    dl =
      window.claude && window.claude.use
        ? await Promise.race([
            window.claude.use('downloads'),
            new Promise(r => setTimeout(() => r(null), 3000)),
          ])
        : null;
  } catch (e) {}
  if (dl) {
    try {
      await dl.save({ filename: name, data: blob });
    } catch (e) {
      messageBref('Téléchargement annulé');
      return false;
    }
  } else {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }
  return true;
}
/* tableau Excel d'une sélection, même contenu que les étiquettes : Code · Vêtement · Prix de vente (13 déc.) */
async function excelSelection(list) {
  if (!window.ExcelJS) return messageBref('Excel pas encore prêt, réessayez dans un instant');
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Eva';
  const ws = wb.addWorksheet('Sélection');
  const F = { name: 'Arial', size: 14, color: { argb: 'FF171616' } },
    T = { style: 'thin' },
    M = { style: 'medium' };
  ws.columns = [{ width: 14 }, { width: 38 }, { width: 16 }];
  const hd = ws.addRow(['CODE', 'VÊTEMENT', 'PRIX DE VENTE']);
  hd.eachCell(c => {
    c.font = F;
    c.alignment = { horizontal: 'center', vertical: 'middle' };
    c.border = { top: M, bottom: M, left: M, right: M };
  });
  for (const i of list) {
    const r = ws.addRow([i.code, (i.libelle || '').toUpperCase(), prixVente(i)]);
    r.eachCell({ includeEmpty: true }, (c, k) => {
      c.font = F;
      c.alignment = { vertical: 'middle', ...(k === 3 ? { horizontal: 'center' } : {}) };
      c.border = { top: T, bottom: T, left: T, right: T };
      if (k === 3) c.numFmt = '#,##0';
    });
  }
  const n = list.length + 1,
    t = ws.addRow(['TOTAL', '', { formula: `SUM(C2:C${n})` }]);
  t.eachCell({ includeEmpty: true }, (c, k) => {
    c.font = F;
    c.alignment = { vertical: 'middle', horizontal: 'center' };
    c.border = { top: M, bottom: M, left: M, right: M };
    if (k === 3) c.numFmt = '#,##0';
  });
  ws.eachRow(r => (r.height = 27));
  calculerFormules(wb);
  const blob = new Blob([await wb.xlsx.writeBuffer()], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const d = new Date();
  if (
    await partagerFichier(
      blob,
      'Sélection ' +
        deuxChiffres(d.getDate()) +
        '-' +
        deuxChiffres(d.getMonth() + 1) +
        '-' +
        d.getFullYear() +
        '.xlsx',
    )
  )
    messageBref(
      'Tableau Excel de ' + list.length + ' article' + (list.length > 1 ? 's' : '') + ' prêt',
    );
}
async function partagerExcelDeposante(d, o) {
  if (!window.ExcelJS) {
    messageBref('Excel pas encore prêt, réessayez dans un instant');
    return;
  }
  /* o (20 déc.) : quels vêtements, et « avec les codes » = même présentation que les Excel d'Eva */
  const snap = photoFiche(d, o),
    name = nomFiche(d, o, 'xlsx');
  const fichier = o && o.codes ? await classeurDeposante(snap, d) : await classeurCliente(snap, d);
  const blob = new Blob([fichier], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  await partagerFichier(blob, name);
}
async function telechargerExcel(snap) {
  if (!window.ExcelJS) {
    messageBref('Excel pas encore prêt, réessayez dans un instant');
    return false;
  }
  const blob = new Blob([await classeurToutesClientes(snap)], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
    name = 'Toutes les clientes - ' + snap.date.slice(0, 10) + ' - appli.xlsx';
  let dl = null;
  try {
    dl =
      window.claude && window.claude.use
        ? await Promise.race([
            window.claude.use('downloads'),
            new Promise(r => setTimeout(() => r(null), 3000)),
          ])
        : null;
  } catch (e) {}
  if (dl) {
    try {
      await dl.save({ filename: name, data: blob });
    } catch (e) {
      messageBref('Téléchargement annulé');
      return false;
    }
  } else {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }
  return true;
}
async function exporterExcel() {
  const snap = photographierDonnees();
  if (!(await telechargerExcel(snap))) return;
  copiesExcel.push(snap);
  copiesAGarder();
  enregistrerCopies();
  donnees.lastSave = new Date().toISOString();
  enregistrerDonnees();
  if (vue.page === 'copies') afficher();
  messageBref('Sauvegarde Excel prête');
}

/* Les formules gardent leur résultat dans le fichier : sans ça, l'aperçu de WhatsApp,
   de l'iPhone ou de Gmail montre des cases vides (ils ne recalculent pas). (14 déc.)
   Formules utilisées ici : A1/1.18*0.5, A1/1.18*30%, SUM(A1:B9), A1-B1-C1. */
function calculerFormules(wb) {
  wb.eachSheet(ws => {
    const vu = new Map();
    const valeur = adr => {
      const cell = ws.getCell(adr);
      const v = cell.value;
      if (v && typeof v === 'object' && 'formula' in v) return resultat(cell);
      return typeof v === 'number' ? v : 0;
    };
    const resultat = cell => {
      if (vu.has(cell.address)) return vu.get(cell.address);
      vu.set(cell.address, 0);
      let f = String(cell.value.formula).replace(/\$/g, '');
      f = f.replace(/SUM\(([A-Z]+)(\d+):([A-Z]+)(\d+)\)/g, (_, c1, r1, c2, r2) => {
        const col = c => c.split('').reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0);
        let t = 0;
        for (let r = +r1; r <= +r2; r++)
          for (let c = col(c1); c <= col(c2); c++) t += valeur(ws.getCell(r, c).address);
        return '(' + t + ')';
      });
      f = f.replace(/(\d+(?:\.\d+)?)%/g, '($1/100)');
      f = f.replace(/[A-Z]+\d+/g, a => '(' + valeur(a) + ')');
      let r = 0;
      if (/^[\d+\-*/(). ]*$/.test(f)) {
        try {
          r = Function('return (' + f + ')')();
        } catch (e) {
          r = 0;
        }
      }
      r = Math.round(r * 100) / 100;
      vu.set(cell.address, r);
      cell.value = { formula: cell.value.formula, result: r };
      return r;
    };
    ws.eachRow({ includeEmpty: false }, row =>
      row.eachCell({ includeEmpty: false }, cell => {
        const v = cell.value;
        if (v && typeof v === 'object' && 'formula' in v) resultat(cell);
      }),
    );
  });
}
