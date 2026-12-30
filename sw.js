/*
 * sw.js — permet à l'appli de s'ouvrir tout de suite, même sans internet.
 * Les fichiers de l'appli sont gardés dans le téléphone (cache) et mis à jour en arrière-plan.
 * À chaque nouvelle version : augmenter le numéro ci-dessous (eva-v75 → eva-v76).
 */
const C = 'eva-v145';
const FICHIERS = [
  './',
  'index.html',
  'css/style.css',
  'images/logo.png',
  'images/email-photo.jpg',
  'images/email-instagram.png',
  'images/email-facebook.png',
  'images/email-enveloppe.png',
  'manifest.webmanifest',
  'icon-192.png',
  'icon-512.png',
  'apple-touch-icon.png',
  'js/outils.js',
  'js/icones.js',
  'js/donnees.js',
  'js/calculs.js',
  'js/navigation.js',
  'js/pages/deposantes.js',
  'js/pages/fiche.js',
  'js/pages/toute-la-fiche.js',
  'js/pages/achats.js',
  'js/pages/articles.js',
  'js/pages/vendre.js',
  'js/pages/ajouter.js',
  'js/pages/reverser.js',
  'js/pages/paiements-mois.js',
  'js/pages/fin-de-mois.js',
  'js/pages/bilan.js',
  'js/pages/reglages.js',
  'js/pages/copies-excel.js',
  'js/pages/email.js',
  'js/pages/envoi-emails.js',
  'js/pages/envoi-gmail.js',
  'js/pages/corbeille.js',
  'js/glisser.js',
  'js/retour.js',
  'js/excel.js',
  'js/pdf.js',
  'js/import.js',
  'js/synchro.js',
  'js/pages/connexion.js',
  'js/demarrage.js',
];
/* sites des outils (Excel, PDF, base partagée, police) : gardés aussi, pour marcher hors ligne */
const OUTILS = [
  'cdnjs.cloudflare.com',
  'cdn.jsdelivr.net',
  'fonts.googleapis.com',
  'fonts.gstatic.com',
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches
      .open(C)
      .then(c => c.addAll(FICHIERS.map(f => new Request(f, { cache: 'reload' }))))
      .catch(() => {})
      .then(() => self.skipWaiting()),
  );
});
self.addEventListener('activate', e => {
  e.waitUntil(
    caches
      .keys()
      .then(k => Promise.all(k.filter(x => x !== C).map(x => caches.delete(x))))
      .then(() => self.clients.claim()),
  );
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  const chezNous = u.origin === location.origin;
  if (!chezNous && !OUTILS.includes(u.hostname))
    return; /* la base Supabase n'est jamais mise en cache */
  e.respondWith(
    caches.open(C).then(async c => {
      const garde = await c.match(e.request, { ignoreSearch: chezNous });
      const reseau = fetch(e.request)
        .then(r => {
          if (r && (r.ok || r.type === 'opaque')) c.put(e.request, r.clone());
          return r;
        })
        .catch(() => garde);
      /* ce qui est gardé s'affiche tout de suite ; sinon on attend internet */
      return garde || reseau;
    }),
  );
});
