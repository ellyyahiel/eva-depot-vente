/* Fichier fabriqué par preparer.py à partir de js/excel.js : ne pas modifier ici. */
import ExcelJS from './classeur.js';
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

export { classeurToutesClientes };
