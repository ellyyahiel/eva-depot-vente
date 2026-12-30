/*
 * classeur.js : un petit fabricant de fichiers .xlsx, sans aucun outil extérieur.
 * Il comprend juste ce que js/excel.js demande à ExcelJS, en beaucoup plus rapide :
 * la fonction Supabase gratuite n'a que 2 secondes de calcul.
 */
const xml = t =>
  String(t)
    // deno-lint-ignore no-control-regex
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
const LETTRES = Array.from({ length: 703 }, (_, n) => {
  let s = '';
  for (let k = n; k > 0; k = Math.floor((k - 1) / 26)) s = String.fromCharCode(65 + ((k - 1) % 26)) + s;
  return s;
});
const numeroColonne = l => [...l].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0);
const lireAdresse = a => {
  const m = /^([A-Z]+)(\d+)$/.exec(a);
  return [+m[2], numeroColonne(m[1])];
};

class Case {
  constructor(r, c) {
    this.r = r;
    this.c = c;
    this.value = null;
    this.style = {};
  }
  get address() {
    return LETTRES[this.c] + this.r;
  }
}
for (const p of ['font', 'alignment', 'numFmt', 'border', 'fill'])
  Object.defineProperty(Case.prototype, p, {
    get() {
      return this.style[p];
    },
    set(v) {
      this.style[p] = v;
    },
  });

class Feuille {
  constructor(name, o) {
    this.name = name;
    this.vue = (o && o.views && o.views[0]) || null;
    this.cols = [];
    this.rangs = [];
    this.hauteurs = [];
    this.fusions = [];
  }
  set columns(l) {
    this.cols = l.map(x => ({ ...x }));
  }
  getColumn(n) {
    return (this.cols[n - 1] = this.cols[n - 1] || {});
  }
  getCell(a, b) {
    const [r, c] = b === undefined ? lireAdresse(a) : [a, b];
    const rang = (this.rangs[r] = this.rangs[r] || []);
    return (rang[c] = rang[c] || new Case(r, c));
  }
  getRow(r) {
    const h = this.hauteurs;
    return {
      set height(v) {
        h[r] = v;
      },
    };
  }
  /* comme ExcelJS : toutes les cases fusionnées prennent le style de la première */
  mergeCells(zone) {
    const [[r1, c1], [r2, c2]] = zone.split(':').map(lireAdresse),
      chef = this.getCell(r1, c1);
    for (let r = r1; r <= r2; r++)
      for (let c = c1; c <= c2; c++) {
        const x = this.getCell(r, c);
        if (x !== chef) {
          x.value = null;
          x.style = chef.style;
        }
      }
    this.fusions.push(zone);
  }
  eachRow(_o, f) {
    this.rangs.forEach((rang, r) => rang && f({ eachCell: (_p, g) => rang.forEach((x, c) => x && g(x, c)) }, r));
  }
}

/* ---------- les styles : chacun n'est écrit qu'une fois ---------- */
class Styles {
  constructor() {
    this.listes = { font: [], fill: [], border: [], numFmt: [] };
    this.xf = [];
    this.rangXf = new Map();
    this.rang = { font: new Map(), fill: new Map(), border: new Map(), numFmt: new Map() };
    this.noms = new Map();
    this.no('font', '<font><sz val="11"/><name val="Calibri"/><family val="2"/></font>');
    this.no('fill', '<fill><patternFill patternType="none"/></fill>');
    this.no('fill', '<fill><patternFill patternType="gray125"/></fill>');
    this.no('border', '<border><left/><right/><top/><bottom/><diagonal/></border>');
    this.de({});
  }
  no(sorte, x) {
    const m = this.rang[sorte];
    if (!m.has(x)) {
      m.set(x, this.listes[sorte].length);
      this.listes[sorte].push(x);
    }
    return m.get(x);
  }
  de(s) {
    const b = s.border || {},
      a = s.alignment || {},
      f = s.font;
    const cle =
      (f ? f.name + f.size + (f.bold ? 'b' : '') + (f.color ? f.color.argb : '') : '') +
      '|' + (b.left ? b.left.style : '') + ',' + (b.right ? b.right.style : '') +
      ',' + (b.top ? b.top.style : '') + ',' + (b.bottom ? b.bottom.style : '') +
      '|' + (s.fill ? s.fill.fgColor.argb : '') + '|' + (s.numFmt || '') +
      '|' + (a.horizontal || '') + ',' + (a.vertical || '') + ',' + (a.wrapText ? 1 : '');
    const deja = this.rangXf.get(cle);
    if (deja !== undefined) return deja;
    const cote = n => (b[n] ? `<${n} style="${b[n].style}"><color auto="1"/></${n}>` : `<${n}/>`);
    const police = f
      ? this.no('font', `<font>${f.bold ? '<b/>' : ''}<sz val="${f.size}"/>${f.color ? `<color rgb="${f.color.argb}"/>` : ''}<name val="${f.name}"/></font>`)
      : 0;
    const fond = s.fill
      ? this.no('fill', `<fill><patternFill patternType="solid"><fgColor rgb="${s.fill.fgColor.argb}"/></patternFill></fill>`)
      : 0;
    const bord = s.border ? this.no('border', `<border>${['left', 'right', 'top', 'bottom'].map(cote).join('')}<diagonal/></border>`) : 0;
    /* « #,##0 » est le format n° 3 d'Excel ; les autres sont ajoutés à partir de 164 */
    const nf = !s.numFmt ? 0 : s.numFmt === '#,##0' ? 3 : 164 + this.no('numFmt', xml(s.numFmt));
    const al = s.alignment
      ? `<alignment${a.horizontal ? ` horizontal="${a.horizontal}"` : ''}${a.vertical ? ` vertical="${a.vertical === 'middle' ? 'center' : a.vertical}"` : ''}${a.wrapText ? ' wrapText="1"' : ''}/>`
      : '';
    this.xf.push(
      `<xf numFmtId="${nf}" fontId="${police}" fillId="${fond}" borderId="${bord}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"${al ? ` applyAlignment="1">${al}</xf>` : '/>'}`,
    );
    this.rangXf.set(cle, this.xf.length - 1);
    return this.xf.length - 1;
  }
  texte() {
    const L = this.listes,
      bloc = (n, l) => `<${n} count="${l.length}">${l.join('')}</${n}>`;
    return (
      TETE +
      `<styleSheet xmlns="${NS}">` +
      (L.numFmt.length ? bloc('numFmts', L.numFmt.map((x, k) => `<numFmt numFmtId="${164 + k}" formatCode="${x}"/>`)) : '') +
      bloc('fonts', L.font) +
      bloc('fills', L.fill) +
      bloc('borders', L.border) +
      '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
      bloc('cellXfs', this.xf) +
      '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'
    );
  }
}
const TETE = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n',
  NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main',
  REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
  PAQ = 'http://schemas.openxmlformats.org/package/2006';

function texteFeuille(ws, st, premiere) {
  const o = [TETE, `<worksheet xmlns="${NS}"><sheetViews><sheetView workbookViewId="0"${premiere ? ' tabSelected="1"' : ''}`];
  const v = ws.vue;
  if (v && v.state === 'frozen') {
    const coin = LETTRES[v.xSplit + 1] + (v.ySplit + 1);
    o.push(
      `><pane xSplit="${v.xSplit}" ySplit="${v.ySplit}" topLeftCell="${coin}" activePane="bottomRight" state="frozen"/><selection pane="bottomRight" activeCell="${coin}" sqref="${coin}"/></sheetView>`,
    );
  } else o.push('/>');
  o.push('</sheetViews><sheetFormatPr defaultRowHeight="15"/><cols>');
  ws.cols.forEach((c, k) =>
    o.push(`<col min="${k + 1}" max="${k + 1}" width="${c.width || 9}" customWidth="1"${c.hidden ? ' hidden="1"' : ''}/>`),
  );
  o.push('</cols><sheetData>');
  ws.rangs.forEach((rang, r) => {
    if (!rang) return;
    const h = ws.hauteurs[r];
    let t = `<row r="${r}"${h ? ` ht="${h}" customHeight="1"` : ''}>`;
    rang.forEach((x, c) => {
      if (!x) return;
      const val = x.value,
        d = `<c r="${LETTRES[c]}${r}" s="${st.de(x.style)}"`;
      if (val === null || val === undefined || val === '') t += d + '/>';
      else if (typeof val === 'number') t += Number.isFinite(val) ? `${d}><v>${val}</v></c>` : d + '/>';
      else if (typeof val === 'object') t += `${d}><f>${xml(val.formula)}</f><v>${val.result ?? 0}</v></c>`;
      else t += `${d} t="inlineStr"><is><t xml:space="preserve">${xml(val)}</t></is></c>`;
    });
    o.push(t + '</row>');
  });
  o.push('</sheetData>');
  if (ws.fusions.length)
    o.push(`<mergeCells count="${ws.fusions.length}">${ws.fusions.map(z => `<mergeCell ref="${z}"/>`).join('')}</mergeCells>`);
  o.push('</worksheet>');
  return o.join('');
}

/* ---------- le fichier .xlsx est un dossier compressé (zip) ---------- */
const CRC = new Uint32Array(256).map((_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});
function crc32(o) {
  let c = 0xffffffff;
  for (let i = 0; i < o.length; i++) c = CRC[(c ^ o[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
async function compresser(o) {
  const f = new Blob([o]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(f).arrayBuffer());
}
class Zip {
  constructor() {
    this.morceaux = [];
    this.index = [];
    this.pos = 0;
  }
  async ajouter(nom, texte) {
    const e = new TextEncoder(),
      n = e.encode(nom),
      brut = e.encode(texte),
      z = await compresser(brut),
      commun = new DataView(new ArrayBuffer(26));
    [[0, 20], [2, 0x0800], [4, 8], [6, 0], [8, 0x21]].forEach(([p, v]) => commun.setUint16(p, v, true));
    commun.setUint32(10, crc32(brut), true);
    commun.setUint32(14, z.length, true);
    commun.setUint32(18, brut.length, true);
    commun.setUint16(22, n.length, true);
    const c = new Uint8Array(commun.buffer);
    this.index.push([c, n, this.pos]);
    for (const m of [new Uint8Array([80, 75, 3, 4]), c, n, z]) {
      this.morceaux.push(m);
      this.pos += m.length;
    }
  }
  fin() {
    const debut = this.pos;
    for (const [c, n, pos] of this.index) {
      const q = new DataView(new ArrayBuffer(46));
      q.setUint32(0, 0x02014b50, true);
      q.setUint16(4, 20, true);
      new Uint8Array(q.buffer).set(c, 6);
      q.setUint32(42, pos, true);
      this.morceaux.push(new Uint8Array(q.buffer), n);
      this.pos += 46 + n.length;
    }
    const f = new DataView(new ArrayBuffer(22));
    f.setUint32(0, 0x06054b50, true);
    f.setUint16(8, this.index.length, true);
    f.setUint16(10, this.index.length, true);
    f.setUint32(12, this.pos - debut, true);
    f.setUint32(16, debut, true);
    this.morceaux.push(new Uint8Array(f.buffer));
    const tout = new Uint8Array(this.pos + 22);
    let p = 0;
    for (const m of this.morceaux) {
      tout.set(m, p);
      p += m.length;
    }
    return tout;
  }
}

class Workbook {
  constructor() {
    this.feuilles = [];
    this.xlsx = { writeBuffer: () => this.ecrire() };
  }
  addWorksheet(name, o) {
    const f = new Feuille(name, o);
    this.feuilles.push(f);
    return f;
  }
  eachSheet(f) {
    this.feuilles.forEach((x, k) => f(x, k + 1));
  }
  async ecrire() {
    const st = new Styles(),
      z = new Zip(),
      F = this.feuilles,
      T = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
    await z.ajouter(
      '[Content_Types].xml',
      `${TETE}<Types xmlns="${PAQ}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${T}sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${T}styles+xml"/>${F.map((_, k) => `<Override PartName="/xl/worksheets/sheet${k + 1}.xml" ContentType="${T}worksheet+xml"/>`).join('')}</Types>`,
    );
    await z.ajouter(
      '_rels/.rels',
      `${TETE}<Relationships xmlns="${PAQ}/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    );
    await z.ajouter(
      'xl/workbook.xml',
      `${TETE}<workbook xmlns="${NS}" xmlns:r="${REL}"><bookViews><workbookView activeTab="0"/></bookViews><sheets>${F.map((f, k) => `<sheet name="${xml(f.name)}" sheetId="${k + 1}" r:id="rId${k + 1}"/>`).join('')}</sheets><calcPr calcId="171027" fullCalcOnLoad="1"/></workbook>`,
    );
    await z.ajouter(
      'xl/_rels/workbook.xml.rels',
      `${TETE}<Relationships xmlns="${PAQ}/relationships">${F.map((_, k) => `<Relationship Id="rId${k + 1}" Type="${REL}/worksheet" Target="worksheets/sheet${k + 1}.xml"/>`).join('')}<Relationship Id="rId${F.length + 1}" Type="${REL}/styles" Target="styles.xml"/></Relationships>`,
    );
    for (let k = 0; k < F.length; k++) await z.ajouter(`xl/worksheets/sheet${k + 1}.xml`, texteFeuille(F[k], st, !k));
    await z.ajouter('xl/styles.xml', st.texte());
    return z.fin();
  }
}
export default { Workbook };
