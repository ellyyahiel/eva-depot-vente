/*
 * donnees.js
 * Où sont gardées les données : dans l'appareil (IndexedDB, clé « eva-v1 »). Contient aussi les données d'exemple.
 */

/* ---------- données (toujours gardées dans l'appareil ; partagées par synchro.js) ---------- */
const CLE_STOCKAGE = 'eva-v1';
let donnees = null;
const ouvrirBase = () =>
  new Promise((ok, ko) => {
    try {
      const r = indexedDB.open('eva', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onsuccess = () => ok(r.result);
      r.onerror = () => ko(r.error);
    } catch (e) {
      ko(e);
    }
  });
async function chargerDonnees() {
  try {
    const db = await ouvrirBase();
    return await new Promise(ok => {
      const q = db.transaction('kv').objectStore('kv').get(CLE_STOCKAGE);
      q.onsuccess = () => ok(q.result || null);
      q.onerror = () => ok(null);
    });
  } catch (e) {
    return null;
  }
}
/* enregistre dans l'appareil, puis envoie les changements à la base partagée (synchro.js) */
async function enregistrerDonnees() {
  await enregistrerDonneesSansSynchro();
  if (typeof planifierSynchro === 'function') planifierSynchro();
}
async function enregistrerDonneesSansSynchro() {
  try {
    const db = await ouvrirBase();
    db.transaction('kv', 'readwrite').objectStore('kv').put(donnees, CLE_STOCKAGE);
  } catch (e) {}
}
function donneesExemple() {
  const m = new Date();
  const y = m.getFullYear(),
    mo = m.getMonth() + 1;
  const prev = mo === 1 ? y - 1 + '-12' : y + '-' + deuxChiffres(mo - 1);
  const cur = y + '-' + deuxChiffres(mo);
  const d = [
    {
      id: 'd1',
      prenom: 'Caroline',
      nom: 'Sportes',
      pays: 'France',
      tel: '',
      email: 'caroline@exemple.fr',
      langue: 'fr',
      pct: 50,
      code: 'CAR',
    },
    {
      id: 'd2',
      prenom: 'Aurélie',
      nom: 'Martin',
      pays: 'France',
      tel: '',
      email: 'aurelie@exemple.fr',
      langue: 'fr',
      pct: 50,
      code: 'AUR',
    },
    {
      id: 'd3',
      prenom: 'Martine',
      nom: 'Cohen',
      pays: 'Israël',
      tel: '',
      email: '',
      langue: 'he',
      pct: 50,
      code: 'MAR',
    },
    {
      id: 'd4',
      prenom: 'Sarah',
      nom: 'Lévy',
      pays: 'Royaume-Uni',
      tel: '',
      email: 'sarah@exemple.co.uk',
      langue: 'en',
      pct: 50,
      code: 'SAR',
    },
  ];
  const L = [
    ['d1', 'Veste Sandro camel', 290],
    ['d1', 'Jupe Balenciaga noire', 590, cur + '-03'],
    ['d1', 'Foulard Hermès soie', 150, prev + '-18'],
    ['d1', 'Pull Sézane écru', 180],
    ['d1', 'Robe Zadig & Voltaire', 340, cur + '-06'],
    ['d1', 'Sac Chloé beige', 900],
    ['d2', 'Trench Burberry', 1200, prev + '-22'],
    ['d2', 'Chemise Equipment', 220],
    ['d2', 'Jean A.P.C.', 160],
    ['d3', 'Sac Chloé beige', 2000],
    ['d3', 'Blazer Maje', 380, cur + '-02'],
    ['d3', 'Ceinture Gucci', 450],
    ['d4', 'Robe Isabel Marant', 520],
    ['d4', 'Bottines Repetto', 300, prev + '-11'],
  ];
  const n = {};
  const items = L.map(([dep, lib, prix, sold]) => {
    n[dep] = (n[dep] || 0) + 1;
    const c = d.find(x => x.id === dep).code + n[dep];
    return {
      id: nouvelId(),
      depId: dep,
      code: c,
      libelle: lib,
      prix,
      photo: null,
      ajoute: prev + '-01',
      vendu: sold ? { date: sold, prix, pct: 50, part: partDeposante(prix, 50) } : null,
    };
  });
  return {
    deps: d,
    items,
    achats: [],
    paiements: [],
    corbeille: [],
    settings: { fs: 16, pct: 50, sign: 'Eva', v: 4 },
    hide: false,
    lastSave: null,
    exemple: true,
    sampleV: 2,
  };
}
