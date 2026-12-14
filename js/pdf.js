/*
 * pdf.js
 * La fiche d'une cliente en PDF (non modifiable), avec le même tableau que son Excel :
 * prix estimé, ce qu'elle reçoit (TVA enlevée, 50 %), les mois, le total restant dû.
 * Les outils PDF ne sont chargés que lorsqu'on en a besoin.
 */

const PDF_OUTILS = [
  'https://cdn.jsdelivr.net/npm/jspdf@4.2.1/dist/jspdf.umd.min.js',
  'https://cdn.jsdelivr.net/npm/jspdf-autotable@5.0.9/dist/jspdf.plugin.autotable.min.js',
];
let pdfPret = null;

function chargerScript(adresse) {
  return new Promise((ok, ko) => {
    const s = document.createElement('script');
    s.src = adresse;
    s.onload = ok;
    s.onerror = ko;
    document.head.appendChild(s);
  });
}
/* charge jsPDF puis son module de tableaux (une seule fois) */
function preparerPdf() {
  if (!pdfPret)
    pdfPret = (async () => {
      if (!window.jspdf) await chargerScript(PDF_OUTILS[0]);
      if (!window.jspdf?.jsPDF?.API?.autoTable) await chargerScript(PDF_OUTILS[1]);
    })().catch(e => {
      pdfPret = null;
      throw e;
    });
  return pdfPret;
}

/* nombre écrit comme dans ses tableaux : 1 038 (vide si rien) */
const nombrePdf = v =>
  v === null || v === undefined || v === ''
    ? ''
    : Math.round(v).toLocaleString('fr-FR').replace(/\s/g, ' ');

function pdfCliente(snap, d) {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  dessinerFichePdf(doc, snap, d);
  return doc.output('blob');
}
/* sauvegarde en PDF : toutes les fiches, une page (ou plus) par déposante */
function pdfToutesFiches(snap) {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  [...snap.deps]
    .sort((a, b) => a.prenom.localeCompare(b.prenom, 'fr'))
    .forEach((d, k) => {
      if (k) doc.addPage();
      dessinerFichePdf(doc, snap, d);
    });
  return doc.output('blob');
}
function dessinerFichePdf(doc, snap, d) {
  const c = donneesCliente(snap, d);
  const nom = (d.prenom + ' ' + (d.nom || '')).trim();
  const jour = new Date(snap.date);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(nom.toUpperCase() + ' · ' + c.y, 30, 40);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(110);
  doc.text(
    'Eva Circular Luxury · situation au ' +
      jour.getDate() +
      ' ' +
      NOMS_MOIS[jour.getMonth()] +
      ' ' +
      jour.getFullYear(),
    30,
    56,
  );
  doc.setTextColor(0);

  const ech = p => (p ? p / 1.18 / 2 : null);
  const corps = c.rows.map(r => {
    const tot = r.m.reduce((s, v) => s + (v || 0), 0);
    return [
      r.lib,
      nombrePdf(r.prix),
      nombrePdf(ech(r.prix)),
      ...r.m.map(nombrePdf),
      tot ? nombrePdf(tot) : '',
    ];
  });
  const sommeMois = k => c.rows.reduce((s, r) => s + (r.m[k] || 0), 0);
  const totMois = Array.from(
    { length: 12 },
    (_, k) => sommeMois(k) + (k === 0 ? c.soldeVal || 0 : 0),
  );
  const total = totMois.reduce((s, v) => s + v, 0),
    paye = c.pay.reduce((s, v) => s + v, 0),
    achats = c.ach.reduce((s, v) => s + v, 0);
  const lignesFin = [
    [
      'Solde 31.12.' + c.yy,
      '',
      '',
      nombrePdf(c.soldeVal),
      ...Array(11).fill(''),
      nombrePdf(c.soldeVal),
    ],
    [
      'TOTAL',
      nombrePdf(c.rows.reduce((s, r) => s + (+r.prix || 0), 0)),
      nombrePdf(c.rows.reduce((s, r) => s + (ech(r.prix) || 0), 0)),
      ...totMois.map(nombrePdf),
      nombrePdf(total),
    ],
    [
      'PAYMENT TRANSFER / BIT / ...',
      '',
      '',
      ...c.pay.map(v => (v ? nombrePdf(v) : '')),
      nombrePdf(paye),
    ],
    ['EXCHANGE AMOUNT', '', '', ...c.ach.map(v => (v ? nombrePdf(v) : '')), nombrePdf(achats)],
    [
      { content: 'TOTAL RESTANT DU', colSpan: 15, styles: { halign: 'right', fontStyle: 'bold' } },
      { content: nombrePdf(total - paye - achats), styles: { fontStyle: 'bold' } },
    ],
  ];
  const soldes = new Set(c.rows.map((r, k) => (r.sold ? k : -1)));
  doc.autoTable({
    startY: 72,
    margin: { left: 30, right: 30 },
    theme: 'grid',
    head: [
      [
        { content: 'LIBELLE', rowSpan: 2 },
        { content: 'Estimated Selling Price', rowSpan: 2 },
        { content: 'Estimated Exchange', rowSpan: 2 },
        { content: 'CONSIGNMENT / PAYMENT / PRICE', colSpan: 12 },
        'TOTAL',
      ],
      [...MOIS_EXCEL, 'jan-dec'],
    ],
    body: [...corps, ...lignesFin],
    styles: {
      font: 'helvetica',
      fontSize: 9,
      textColor: 0,
      lineColor: 0,
      lineWidth: 0.5,
      halign: 'center',
      valign: 'middle',
      cellPadding: 4,
    },
    headStyles: { fillColor: 255, textColor: 0, fontStyle: 'normal' },
    columnStyles: {
      0: { halign: 'left', cellWidth: 150 },
      1: { cellWidth: 58 },
      2: { cellWidth: 58 },
      ...Object.fromEntries(Array.from({ length: 12 }, (_, k) => [k + 3, { cellWidth: 38 }])),
      15: { cellWidth: 50 },
    },
    didParseCell: h => {
      if (h.section !== 'body') return;
      if (h.row.index < corps.length && soldes.has(h.row.index))
        h.cell.styles.fillColor = [255, 255, 0];
      if (h.row.index === corps.length + 1) h.cell.styles.fontStyle = 'bold';
    },
  });
}

async function partagerPdfDeposante(d) {
  try {
    await preparerPdf();
  } catch (e) {
    messageBref("Le PDF n'a pas pu se préparer. Vérifiez internet et réessayez.");
    return;
  }
  const snap = photographierDonnees(),
    nom = nomFichierDeposante(d, new Date().getFullYear()).replace(/\.xlsx$/, '.pdf');
  await partagerFichier(pdfCliente(snap, d), nom);
}

/* bouton « Sauvegarder en PDF » des Réglages */
async function sauvegarderPdf() {
  try {
    await preparerPdf();
  } catch (e) {
    messageBref("Le PDF n'a pas pu se préparer. Vérifiez internet et réessayez.");
    return;
  }
  const snap = photographierDonnees();
  await partagerFichier(pdfToutesFiches(snap), 'EVA SAUVEGARDE ' + aujourdhui() + '.pdf');
}
