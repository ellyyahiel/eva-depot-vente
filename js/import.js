/*
 * import.js
 * Importer les Excel déjà faits par Eva (un fichier par déposante, « PRÉNOM NOM 2026.xlsx »).
 * On lit la 1re feuille : CODE · LIBELLE · Estimated Selling Price · … · jan → dec,
 * puis les lignes « Solde 31.12.AA », « PAYMENT TRANSFER / BIT / ... » et « EXCHANGE AMOUNT ».
 * Rien n'est enregistré avant que ta mère appuie sur « Importer » dans le récapitulatif.
 */

const MOIS_ANGLAIS = [
  'jan',
  'feb',
  'mar',
  'apr',
  'may',
  'jun',
  'jul',
  'aug',
  'sep',
  'oct',
  'nov',
  'dec',
];

/* valeur lisible d'une case ExcelJS (nombre, texte, formule déjà calculée, texte enrichi) */
function valeurCase(cell) {
  let v = cell ? cell.value : null;
  if (v && typeof v === 'object') {
    if ('result' in v) v = v.result;
    else if (v.richText) v = v.richText.map(x => x.text).join('');
    else if ('text' in v) v = v.text;
    else if ('formula' in v || 'sharedFormula' in v) v = null;
  }
  return v === undefined ? null : v;
}
const nombreCase = c => {
  const v = valeurCase(c);
  return typeof v === 'number' && isFinite(v) ? v : null;
};
const texteCase = c => {
  const v = valeurCase(c);
  return v === null ? '' : String(v).trim();
};

/* « ALEXANDRA A. 2026 (1).xlsx » ou « ALEXANDRA A. 2026 - appli.xlsx » → prénom Alexandra, nom A., année 2026 */
function lireNomFichier(nom) {
  let base = nom
    .replace(/\.xlsx?$/i, '')
    .replace(/\(\d+\)/g, '')
    .replace(/\s*-\s*appli\b/i, '')
    .trim();
  const an = (base.match(/\b(20\d\d)\b/) || [])[1];
  base = base
    .replace(/\b20\d\d\b/, '')
    .replace(/\s+/g, ' ')
    .trim();
  const mots = base.split(' ');
  const joli = m =>
    m.toLowerCase().replace(/(^|[-'\s])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());
  return {
    prenom: joli(mots[0] || ''),
    nom: mots.slice(1).map(joli).join(' '),
    annee: an ? +an : null,
  };
}

/* lit un fichier : renvoie tout ce qu'on va importer, sans rien enregistrer */
function lireFichierDeposante(wb, nomFichier) {
  const ws = wb.worksheets.find(w => /code/i.test(texteCase(w.getCell(1, 1)))) || wb.worksheets[0];
  if (!ws) throw new Error('feuille introuvable');
  const qui = lireNomFichier(nomFichier);
  const annee = qui.annee || new Date().getFullYear();

  /* repérer les colonnes par leurs titres (lignes 1 et 2) */
  const col = { code: 1, lib: 2, prix: 3, mois: [] };
  for (let c = 1; c <= Math.min(ws.columnCount || 40, 40); c++) {
    const t1 = texteCase(ws.getCell(1, c)).toLowerCase(),
      t2 = texteCase(ws.getCell(2, c)).toLowerCase();
    if (t1 === 'code') col.code = c;
    if (t1.startsWith('libel')) col.lib = c;
    if (t1.includes('selling')) col.prix = c;
    const k = MOIS_ANGLAIS.findIndex(m => t2.startsWith(m));
    if (k >= 0 && col.mois[k] === undefined) col.mois[k] = c;
  }
  if (col.mois.filter(Boolean).length < 12) throw new Error('colonnes des mois introuvables');

  const res = {
    fichier: nomFichier,
    ...qui,
    annee,
    articles: [],
    solde: 0,
    paiements: [],
    achats: [],
  };
  const date = k => annee + '-' + deuxChiffres(k + 1) + '-01';
  const parMois = row =>
    col.mois.map((c, k) => [k, nombreCase(row.getCell(c))]).filter(([, v]) => v);

  for (let r = 3; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    const code = texteCase(row.getCell(col.code)).toUpperCase().replace(/\s+/g, '');
    const lib = texteCase(row.getCell(col.lib));
    const debut = (code + ' ' + lib).toUpperCase();
    if (/TOTAL\s+RESTANT/.test(debut)) break;
    if (/^SOLDE/.test(lib.toUpperCase()) || /^SOLDE/.test(code)) {
      res.solde += parMois(row).reduce((s, [, v]) => s + v, 0);
      continue;
    }
    if (/PAYMENT/.test(debut)) {
      parMois(row).forEach(([k, v]) => res.paiements.push({ montant: v, date: date(k) }));
      continue;
    }
    if (/EXCHANGE\s+AMOUNT/.test(debut)) {
      parMois(row).forEach(([k, v]) => res.achats.push({ montant: v, date: date(k) }));
      continue;
    }
    if (!/^\d*[A-Z]+\d+$/.test(code)) continue;
    const prix = nombreCase(row.getCell(col.prix));
    const vente = parMois(row)[0];
    const rendu = !vente && (prix === 0 || /\bback\b/i.test(lib));
    res.articles.push({
      code,
      lib,
      prix: prix || null,
      vente: vente ? { k: vente[0], part: vente[1] } : null,
      rendu,
    });
  }
  /* code de la déposante : les lettres les plus fréquentes (ALEX pour 1ALEX4, 2ALEX5…) */
  const compte = {};
  res.articles.forEach(a => {
    const l = (a.code.match(/^\d*([A-Z]+)/) || [])[1];
    if (l) compte[l] = (compte[l] || 0) + 1;
  });
  res.code =
    Object.entries(compte).sort((a, b) => b[1] - a[1])[0]?.[0] || proposerCode(res.prenom, res.nom);
  return res;
}

/* la déposante existe-t-elle déjà dans l'appli ? (même prénom + nom, ou même code) */
function deposanteExistante(f) {
  const n = normaliser(f.prenom + ' ' + f.nom).trim();
  return (
    donnees.deps.find(d => normaliser(d.prenom + ' ' + (d.nom || '')).trim() === n) ||
    donnees.deps.find(d => d.code === f.code)
  );
}

/* résumé d'un fichier pour le récapitulatif */
function resumeImport(f) {
  const exist0 = deposanteExistante(f);
  const liste = exist0 ? f.articles.filter(a => !donnees.items.some(i => i.code === a.code)) : f.articles;
  const vendus = liste.filter(a => a.vente).length,
    rendus = liste.filter(a => a.rendu).length;
  const vus = {},
    doublons = [];
  f.articles.forEach(a => (vus[a.code] = (vus[a.code] || 0) + 1));
  Object.entries(vus).forEach(([c, k]) => k > 1 && doublons.push(c));
  const parts = f.articles.reduce((s, a) => s + (a.vente ? a.vente.part : 0), 0);
  const paye = f.paiements.reduce((s, p) => s + p.montant, 0),
    achats = f.achats.reduce((s, p) => s + p.montant, 0);
  const moisCourt = d => MOIS_COURTS[+d.slice(5, 7) - 1];
  const exist = deposanteExistante(f);
  const nouveaux = exist
    ? f.articles.filter(a => !donnees.items.some(i => i.code === a.code))
    : f.articles;
  return {
    vendus,
    rendus,
    reste: parts + f.solde - paye - achats,
    paye,
    achats,
    moisCourt,
    exist,
    nouveaux,
    doublons,
  };
}

/* bouton « Importer des Excel » : choisir les fichiers, lire, montrer le récapitulatif */
async function importerExcel(fichiers) {
  if (!window.ExcelJS) return messageBref('Excel pas encore prêt, réessayez dans un instant');
  const lus = [];
  for (const f of fichiers) {
    try {
      const wb = new ExcelJS.Workbook();
      await wb.xlsx.load(await f.arrayBuffer());
      lus.push(lireFichierDeposante(wb, f.name));
    } catch (e) {
      lus.push({ fichier: f.name, erreur: true });
    }
  }
  popupImport(lus);
}

function popupImport(lus) {
  const ok = lus.filter(f => !f.erreur);
  const n = lus.length;
  const bloc = f => {
    if (f.erreur)
      return `<div class="impf"><b>${echapperHtml(f.fichier)}</b><div class="small" style="color:var(--red)">Ce fichier n'a pas été reconnu : il ne sera pas importé.</div></div>`;
    const r = resumeImport(f);
    const lignes = [];
    lignes.push(
      r.exist
        ? `<div class="small mute">Déjà dans l'appli : ${echapperHtml(r.exist.prenom)} ${echapperHtml(r.exist.nom || '')} · on ajoute seulement les articles qui manquent</div>`
        : `<div class="small mute">Nouvelle déposante : ${echapperHtml(f.prenom)} ${echapperHtml(f.nom)} · code ${echapperHtml(f.code)}</div>`,
    );
    lignes.push(
      `<div>${r.exist ? r.nouveaux.length + ' article' + (r.nouveaux.length > 1 ? 's' : '') + ' à ajouter' : f.articles.length + ' articles'} · ${r.vendus} vendu${r.vendus > 1 ? 's' : ''} · ${r.rendus} rendu${r.rendus > 1 ? 's' : ''}</div>`,
    );
    if (!r.exist) {
      if (f.solde)
        lignes.push(
          `<div>Solde 31.12.${String(f.annee - 1).slice(2)} : ${formatShekels(f.solde)}</div>`,
        );
      if (f.paiements.length || f.achats.length)
        lignes.push(
          `<div>${f.paiements.length} paiement${f.paiements.length > 1 ? 's' : ''}${f.paiements.length ? ' (' + f.paiements.map(p => r.moisCourt(p.date)).join(', ') + ')' : ''} · ${f.achats.length} achat${f.achats.length > 1 ? 's' : ''} en boutique${f.achats.length ? ' (' + f.achats.map(p => r.moisCourt(p.date)).join(', ') + ')' : ''}</div>`,
        );
      lignes.push(
        `<div style="color:var(--due);font-weight:600">Reste à lui reverser : ${formatShekels(Math.max(0, r.reste))}</div>`,
      );
    }
    if (r.doublons.length)
      lignes.push(
        `<div class="small" style="color:var(--due)">Même code utilisé deux fois : ${r.doublons.map(echapperHtml).join(', ')}. Les deux articles sont gardés ; pensez à changer l'un des codes.</div>`,
      );
    return `<div class="impf"><b>${echapperHtml(f.fichier)}</b>${lignes.join('')}</div>`;
  };
  ouvrirPopup(
    `<h2>Importer ${n} fichier${n > 1 ? 's' : ''} Excel</h2>
    ${lus.map(bloc).join('')}
    <p class="small mute" style="margin:12px 0 0">${donnees.exemple ? "Les données d'exemple seront effacées. " : ''}Rien n'est importé tant que vous n'avez pas appuyé sur « Importer ».</p>
    <div class="big2" style="margin-top:16px">${ok.length ? '<button class="btn" id="impGo">Importer</button>' : ''}<button class="btn ghost" id="impNo">Annuler</button></div>`,
    (p, close) => {
      p.querySelector('#impNo').onclick = close;
      const go = p.querySelector('#impGo');
      if (go)
        go.onclick = () => {
          close();
          const total = appliquerImport(ok);
          messageBref(
            total + ' article' + (total > 1 ? 's' : '') + ' importé' + (total > 1 ? 's' : ''),
          );
          allerA({ tab: 'deps' });
        };
    },
  );
}

/* enregistre pour de bon : déposantes, articles, ventes, solde, paiements, achats */
function appliquerImport(lus) {
  if (donnees.exemple) {
    const st = donnees.settings;
    donnees = {
      deps: [],
      items: [],
      achats: [],
      paiements: [],
      settings: st,
      hide: false,
      lastSave: null,
      exemple: false,
    };
    copiesExcel = copiesExcel.filter(c => !c.exemple);
    enregistrerCopies();
  }
  let total = 0;
  for (const f of lus) {
    let d = deposanteExistante(f);
    const nouvelle = !d;
    if (nouvelle) {
      d = {
        id: nouvelId(),
        prenom: f.prenom,
        nom: f.nom,
        pays: '',
        tel: '',
        email: '',
        langue: 'fr',
        pct: 50,
        code: f.code,
        solde: f.solde ? { montant: f.solde, date: f.annee + '-01-01' } : null,
      };
      donnees.deps.push(d);
    }
    /* on ne saute que les codes déjà présents AVANT l'import : si le fichier a deux fois
       le même code (ça arrive), on garde les deux articles, rien ne doit se perdre */
    const dejaLa = new Set(donnees.items.map(i => i.code));
    for (const a of f.articles) {
      if (dejaLa.has(a.code)) continue;
      donnees.items.push({
        id: nouvelId(),
        depId: d.id,
        code: a.code,
        libelle: a.lib,
        prix: a.prix,
        vente: a.prix,
        echange: partDeposante(a.prix, d.pct),
        photo: null,
        ajoute: null,
        etat: a.rendu ? 'rendu' : undefined,
        vendu: a.vente
          ? {
              date: f.annee + '-' + deuxChiffres(a.vente.k + 1) + '-01',
              prix: a.prix,
              pct: d.pct,
              part: a.vente.part,
              estime: a.prix,
            }
          : null,
      });
      total++;
    }
    /* l'argent n'est repris que pour une nouvelle déposante (pour ne jamais le compter deux fois) */
    if (nouvelle) {
      f.paiements.forEach(p =>
        donnees.paiements.push({ id: nouvelId(), depId: d.id, montant: p.montant, date: p.date }),
      );
      f.achats.forEach(p =>
        donnees.achats.push({
          id: nouvelId(),
          buyerId: d.id,
          itemId: null,
          prix: p.montant,
          used: p.montant,
          extra: 0,
          date: p.date,
        }),
      );
    }
  }
  enregistrerDonnees();
  return total;
}
