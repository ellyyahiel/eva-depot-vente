/*
 * synchro.js
 * Partage des données entre le téléphone et l'ordinateur, grâce à la base Supabase.
 *
 * Principe :
 * - l'appli garde toujours tout dans l'appareil (elle marche sans internet) ;
 * - chaque déposante, article, achat, paiement et les réglages de la boutique sont une ligne
 *   dans le tableau « elements » de la base ;
 * - à chaque enregistrement, on envoie ce qui a changé ; puis on récupère ce que l'autre
 *   appareil a changé ;
 * - rien n'est jamais effacé pour de bon : une suppression est seulement « marquée ».
 * Tant que les données d'exemple sont là, on n'envoie rien (pour ne pas mettre de faux
 * vêtements dans la vraie base).
 */

const SUPABASE_ADRESSE = 'https://yupirzcpnryfuuxmmpwm.supabase.co';
/* clé publique : elle peut être visible, la base est protégée par le verrou (RLS) */
const SUPABASE_CLE = 'sb_publishable_hz5IvS_QeU6Fm7oD2ya2FA_5XV-60pM';
const CLE_SYNCHRO = 'eva-synchro';

/* les listes partagées (chaque élément a un « id ») */
const LISTES_PARTAGEES = ['deps', 'items', 'achats', 'paiements', 'corbeille'];
/* réglages propres à chaque appareil, jamais partagés */
const REGLAGES_DE_L_APPAREIL = ['fs', 'artMonth', 'v', 'sort'];

let clientSupabase = null;
let sessionActuelle = null;
let synchroEnCours = false;
let synchroDemandee = false;
let minuteurSynchro = null;
let affichageEnAttente = false;
/* ce qui a déjà été envoyé ou reçu, et ce qui attend d'être envoyé */
let etatSynchro = { vu: {}, attente: {}, dernierTirage: null, derniereReussite: null };

/* Vrai si la synchro peut fonctionner ici (pas dans l'aperçu Claude, bibliothèque chargée) */
function synchroPossible() {
  const h = location.hostname;
  return (
    typeof supabase !== 'undefined' && !h.endsWith('claude.ai') && !h.includes('claudeusercontent')
  );
}

const SUPABASE_OUTIL =
  'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js';

async function preparerSynchro() {
  /* l'outil Supabase est chargé à part, sans bloquer l'ouverture de l'appli (5 s au plus) */
  if (typeof supabase === 'undefined' && !/claude\.ai|claudeusercontent/.test(location.hostname)) {
    try {
      await Promise.race([
        chargerScript(SUPABASE_OUTIL),
        new Promise((_, ko) => setTimeout(() => ko(new Error('trop long')), 5000)),
      ]);
    } catch (e) {}
  }
  if (!synchroPossible()) return false;
  try {
    clientSupabase = supabase.createClient(SUPABASE_ADRESSE, SUPABASE_CLE, {
      auth: { persistSession: true, autoRefreshToken: true, storageKey: 'eva-connexion' },
    });
    const { data } = await clientSupabase.auth.getSession();
    sessionActuelle = data.session;
    clientSupabase.auth.onAuthStateChange((_evt, session) => (sessionActuelle = session));
  } catch (e) {
    clientSupabase = null;
    return false;
  }
  etatSynchro = (await lireCle(CLE_SYNCHRO)) || etatSynchro;
  return true;
}

const estConnectee = () => !!(clientSupabase && sessionActuelle);
const emailConnecte = () => sessionActuelle?.user?.email || '';

async function seConnecter(email, motDePasse) {
  const { data, error } = await clientSupabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password: motDePasse,
  });
  if (error) throw error;
  sessionActuelle = data.session;
  /* un nouvel appareil (ou un autre compte) repart de zéro pour la comparaison */
  etatSynchro = { vu: {}, attente: {}, dernierTirage: null, derniereReussite: null };
  await ecrireCle(CLE_SYNCHRO, etatSynchro);
}

/* nouveau mot de passe, depuis un appareil déjà connecté : sans e-mail ni ancien mot de passe (29 déc.) */
async function changerMotDePasse(nouveau) {
  const { error } = await clientSupabase.auth.updateUser({ password: nouveau });
  if (error) throw error;
}

async function seDeconnecter() {
  try {
    await synchroniser();
  } catch (e) {}
  await clientSupabase.auth.signOut();
  sessionActuelle = null;
}

/* ---------- lecture / écriture d'une clé dans la mémoire de l'appareil ---------- */
async function lireCle(cle) {
  try {
    const db = await ouvrirBase();
    return await new Promise(ok => {
      const q = db.transaction('kv').objectStore('kv').get(cle);
      q.onsuccess = () => ok(q.result || null);
      q.onerror = () => ok(null);
    });
  } catch (e) {
    return null;
  }
}
async function ecrireCle(cle, valeur) {
  try {
    const db = await ouvrirBase();
    db.transaction('kv', 'readwrite').objectStore('kv').put(valeur, cle);
  } catch (e) {}
}

/* ---------- les données vues comme une liste de lignes « sorte / id » ---------- */
function reglagesPartages() {
  const r = { ...(donnees.settings || {}) };
  REGLAGES_DE_L_APPAREIL.forEach(k => delete r[k]);
  return r;
}
function lignesLocales() {
  const L = {};
  LISTES_PARTAGEES.forEach(sorte =>
    (donnees[sorte] || []).forEach(el => (L[sorte + '/' + el.id] = el)),
  );
  L['reglages/boutique'] = reglagesPartages();
  return L;
}

/* compare l'état actuel avec ce qui a déjà été partagé, et met de côté ce qui a changé */
function noterChangements() {
  const L = lignesLocales();
  for (const [cle, el] of Object.entries(L)) {
    const json = JSON.stringify(el);
    if (etatSynchro.vu[cle] !== json) etatSynchro.attente[cle] = { contenu: el, supprime: false };
  }
  for (const cle of Object.keys(etatSynchro.vu)) {
    if (!(cle in L)) etatSynchro.attente[cle] = { contenu: null, supprime: true };
  }
}

/* applique une ligne reçue de la base aux données de l'appareil */
function appliquerLigne(ligne) {
  const cle = ligne.sorte + '/' + ligne.id;
  if (etatSynchro.attente[cle]) return false; /* un changement local plus récent attend */
  const json = ligne.supprime ? null : JSON.stringify(ligne.contenu);
  if ((etatSynchro.vu[cle] ?? null) === json) return false;
  if (ligne.sorte === 'reglages') {
    if (!ligne.supprime) {
      const local = {};
      REGLAGES_DE_L_APPAREIL.forEach(k => {
        if (k in donnees.settings) local[k] = donnees.settings[k];
      });
      donnees.settings = { ...ligne.contenu, ...local };
    }
  } else if (LISTES_PARTAGEES.includes(ligne.sorte)) {
    const liste = (donnees[ligne.sorte] = donnees[ligne.sorte] || []);
    const k = liste.findIndex(el => el.id === ligne.id);
    if (ligne.supprime) {
      if (k >= 0) liste.splice(k, 1);
    } else if (k >= 0) liste[k] = ligne.contenu;
    else liste.push(ligne.contenu);
  } else return false;
  if (json === null) delete etatSynchro.vu[cle];
  else etatSynchro.vu[cle] = json;
  return true;
}

/* quelqu'un est-il en train de remplir quelque chose ? (on ne redessine pas sous ses doigts) */
function saisieEnCours() {
  const a = document.activeElement;
  return (
    !!document.querySelector('.ov') ||
    (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) ||
    (vue.tab === 'add' && etatAjout.step !== 'start')
  );
}

/* ---------- le cycle : envoyer, puis recevoir ---------- */
async function synchroniser() {
  if (!estConnectee() || !donnees) return;
  if (synchroEnCours) {
    synchroDemandee = true;
    return;
  }
  synchroEnCours = true;
  try {
    let change = false;

    if (donnees.exemple) {
      /* données d'exemple : on regarde seulement si la base contient déjà les vraies données */
      const { data, error } = await clientSupabase
        .from('elements')
        .select('sorte,id,contenu,supprime,maj')
        .eq('supprime', false)
        .order('maj');
      if (error) throw error;
      if (!data.length) return;
      const st = donnees.settings;
      donnees = {
        deps: [],
        items: [],
        achats: [],
        paiements: [],
        corbeille: [],
        settings: st,
        hide: donnees.hide,
        lastSave: donnees.lastSave,
        exemple: false,
      };
      etatSynchro = { vu: {}, attente: {}, dernierTirage: null, derniereReussite: null };
      data.forEach(appliquerLigne);
      etatSynchro.dernierTirage = data[data.length - 1].maj;
      change = true;
    } else {
      /* 1. envoyer ce qui a changé ici */
      noterChangements();
      const envoi = Object.entries(etatSynchro.attente);
      for (let i = 0; i < envoi.length; i += 200) {
        const paquet = envoi.slice(i, i + 200);
        const { error } = await clientSupabase.from('elements').upsert(
          paquet.map(([cle, v]) => {
            const [sorte, id] = cle.split('/');
            return { sorte, id, contenu: v.contenu, supprime: v.supprime };
          }),
        );
        if (error) throw error;
        paquet.forEach(([cle, v]) => {
          if (etatSynchro.attente[cle] !== v) return; /* changé de nouveau entre-temps */
          if (v.supprime) delete etatSynchro.vu[cle];
          else etatSynchro.vu[cle] = JSON.stringify(v.contenu);
          delete etatSynchro.attente[cle];
        });
      }

      /* 2. recevoir ce que l'autre appareil a changé (par paquets de 1000, avec 1 minute de marge) */
      for (let tour = 0; tour < 50; tour++) {
        let q = clientSupabase
          .from('elements')
          .select('sorte,id,contenu,supprime,maj')
          .order('maj')
          .limit(1000);
        if (etatSynchro.dernierTirage) {
          const marge = tour === 0 ? 60000 : 0;
          const depuis = new Date(lireDate(etatSynchro.dernierTirage).getTime() - marge);
          q =
            tour === 0
              ? q.gt('maj', depuis.toISOString())
              : q.gte('maj', etatSynchro.dernierTirage);
        }
        const { data, error } = await q;
        if (error) throw error;
        data.forEach(l => {
          if (appliquerLigne(l)) change = true;
        });
        if (data.length) etatSynchro.dernierTirage = data[data.length - 1].maj;
        if (data.length < 1000) break;
      }
    }

    etatSynchro.derniereReussite = new Date().toISOString();
    await ecrireCle(CLE_SYNCHRO, etatSynchro);
    if (change) {
      await enregistrerDonneesSansSynchro();
      if (saisieEnCours()) affichageEnAttente = true;
      else afficher();
    }
  } finally {
    synchroEnCours = false;
    if (synchroDemandee) {
      synchroDemandee = false;
      planifierSynchro(500);
    }
  }
}

/* demande une synchro un peu plus tard (on regroupe les changements rapprochés) */
function planifierSynchro(delai = 1500) {
  if (!estConnectee()) return;
  clearTimeout(minuteurSynchro);
  minuteurSynchro = setTimeout(
    () =>
      synchroniser().catch(() => {
        /* pas d'internet ou souci passager : on réessaie dans 20 secondes */
        planifierSynchro(20000);
      }),
    delai,
  );
}

/* redessine la page si une mise à jour reçue attendait la fin d'une saisie */
function afficherSiEnAttente() {
  if (affichageEnAttente && !saisieEnCours()) {
    affichageEnAttente = false;
    afficher();
  }
}

/* synchro quand l'appli revient à l'écran, quand internet revient, et chaque minute */
function lancerSynchroAutomatique() {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') planifierSynchro(200);
  });
  window.addEventListener('online', () => planifierSynchro(200));
  setInterval(() => {
    if (document.visibilityState === 'visible') planifierSynchro(0);
    afficherSiEnAttente();
  }, 60000);
  planifierSynchro(0);
}

/* lit une date de la base (qui peut avoir 6 chiffres après la seconde, mal compris par Safari) */
function lireDate(iso) {
  return new Date(String(iso).replace(/(\.\d{3})\d+/, '$1'));
}

/* texte de l'état, pour les Réglages */
function phraseSynchro() {
  const n = Object.keys(etatSynchro.attente || {}).length;
  if (donnees.exemple) return "données d'exemple : rien n'est partagé";
  if (n && !navigator.onLine)
    return n + (n > 1 ? ' changements' : ' changement') + " à envoyer dès le retour d'internet";
  if (!etatSynchro.derniereReussite) return 'pas encore synchronisé';
  const d = new Date(etatSynchro.derniereReussite);
  const memeJour = d.toDateString() === new Date().toDateString();
  const h = deuxChiffres(d.getHours()) + ':' + deuxChiffres(d.getMinutes());
  return (
    'synchronisé ' +
    (memeJour ? 'à ' + h : 'le ' + dateCourte(d.toISOString().slice(0, 10)) + ' à ' + h)
  );
}
