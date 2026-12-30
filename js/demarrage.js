/*
 * demarrage.js
 * Démarrage de l'appli : branche les boutons fixes, charge les données, affiche la première page. Ce fichier est chargé en dernier.
 */

/* Boutons toujours présents à l'écran (onglets, retour, menu) et listes déroulantes */
document
  .querySelectorAll('nav.tabs button')
  .forEach(
    b =>
      (b.onclick = () => {
        if (b.dataset.tab === vue.tab && !vue.fiche && !vue.page) return;
        quitterValise(() => allerA({ tab: b.dataset.tab }));
      }),
  );
$('#backBtn').onclick = () => {
  if (vue.tab === 'add' && !vue.fiche && etatAjout.step !== 'start') {
    const back = () => {
      etatAjout.step = etatAjout.step === 'review' && etatAjout.text ? 'text' : 'start';
      afficher();
    };
    if (etatAjout.step === 'review')
      return confirmerPerte(
        back,
        'Revenir en arrière ?',
        'Les corrections, les prix ajoutés et les photos de la relecture seront perdus.',
      );
    return back();
  }
  reculer();
};
$('#menuBtn').onclick = () => quitterValise(popupReglages);
new MutationObserver(() => {
  dessinerToutesListes();
  /* tant qu'une pop-up est ouverte, la page derrière ne bouge plus (14 déc.) */
  document.documentElement.classList.toggle('popup-ouvert', !!document.querySelector('.ov'));
}).observe(document.documentElement, {
  childList: true,
  subtree: true,
});

/* ---------- démarrage ---------- */
(async () => {
  await chargerCopies();
  donnees = await chargerDonnees();
  if (!donnees) {
    donnees = donneesExemple();
    enregistrerDonnees();
  } else if (donnees.exemple && donnees.sampleV !== 2) {
    /* exemples d'une ancienne version : on recharge les exemples actuels (ceux de Figma) */ const fs =
      donnees.settings && donnees.settings.fs;
    donnees = donneesExemple();
    if (fs) donnees.settings.fs = fs;
    enregistrerDonnees();
  }
  if (!donnees.settings.v) {
    const f = donnees.settings.fs;
    donnees.settings.fs = f >= 21 ? 21 : 16;
    donnees.settings.v = 2;
    enregistrerDonnees();
  }
  if (donnees.settings.v < 3) {
    donnees.settings.pct = 50;
    donnees.deps.forEach(d => (d.pct = 50));
    donnees.items.forEach(i => {
      if (!i.vendu) i.echange = Math.round(i.prix * 0.5);
    });
    donnees.settings.v = 3;
    enregistrerDonnees();
  }
  if (donnees.settings.v < 4) {
    /* part = prix estimé sans TVA × % (13 déc.) */ donnees.items.forEach(i => {
      const o = donnees.deps.find(d => d.id === i.depId) || { pct: 50 };
      if (i.vendu) i.vendu.part = partDeposante(i.vendu.estime ?? i.prix, i.vendu.pct ?? o.pct);
      else i.echange = partDeposante(i.prix, o.pct);
    });
    (donnees.achats || []).forEach(a => {});
    donnees.settings.v = 4;
    enregistrerDonnees();
  }
  /* plus de réserve (20 déc.) : les articles « en réserve » reviennent simplement en boutique */
  if (donnees.items.some(i => i.etat === 'reserve')) {
    donnees.items.forEach(i => {
      if (i.etat === 'reserve') i.etat = null;
    });
    enregistrerDonnees();
  }
  /* Corbeille (20 déc.) : la liste existe toujours ; ce qui y est depuis plus de 30 jours s'efface */
  donnees.corbeille = donnees.corbeille || [];
  if (nettoyerCorbeille()) enregistrerDonnees();
  /* l'appli s'affiche tout de suite ; ensuite la base partagée :
     si l'appareil n'est pas encore connecté, on montre l'écran de connexion */
  afficher();
  const synchroOk = await preparerSynchro();
  if (synchroOk && !estConnectee()) return pageConnexion();
  if (estConnectee()) lancerSynchroAutomatique();
})();
/* clavier : dès qu'elle fait défiler la page pour chercher, le clavier de la recherche se referme.
   Le mot tapé et les résultats restent (29 déc.) */
(() => {
  let y = 0;
  document.addEventListener('touchstart', e => (y = e.touches[0].clientY), { passive: true });
  document.addEventListener(
    'touchmove',
    e => {
      const a = document.activeElement;
      if (!a || a.type !== 'search' || Math.abs(e.touches[0].clientY - y) < 12) return;
      a.blur();
    },
    { passive: true },
  );
})();
try {
  if (
    'serviceWorker' in navigator &&
    location.protocol === 'https:' &&
    !location.hostname.endsWith('claude.ai') &&
    !location.hostname.includes('claudeusercontent')
  ) {
    /* nouvelle version installée en arrière-plan : on recharge une fois pour l'afficher */
    const avait = !!navigator.serviceWorker.controller;
    let recharge = false,
      prete = false; /* une nouvelle version attend d'être affichée */
    const afficherNouvelle = () => {
      if (!prete || recharge || saisieEnCours() || document.querySelector('.ov')) return;
      recharge = true;
      location.reload();
    };
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      prete = avait;
      afficherNouvelle();
    });
    navigator.serviceWorker
      .register('sw.js')
      .then(r => {
        r.update().catch(() => {});
        /* quand on revient dans l'appli sans l'avoir fermée : on affiche la version qui attend,
           et on regarde s'il y en a une plus récente (une fois par minute au plus) — 29 déc. */
        let dernier = Date.now();
        document.addEventListener('visibilitychange', () => {
          if (document.hidden) return;
          afficherNouvelle();
          if (Date.now() - dernier < 60000) return;
          dernier = Date.now();
          r.update().catch(() => {});
        });
      })
      .catch(() => {});
  }
} catch (e) {}

/* La touche en bas à droite du clavier dit « OK » et referme le clavier (30 déc.).
   Dans un vrai formulaire (connexion, mot de passe), elle garde son rôle : valider. */
const caseSimple = c =>
  c.matches?.('input:not([type=checkbox]):not([type=file]):not([type=radio])') && !c.closest('form');
document.addEventListener('focusin', e => {
  if (caseSimple(e.target) && !e.target.enterKeyHint) e.target.enterKeyHint = 'done';
});
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && !e.isComposing && caseSimple(e.target)) e.target.blur();
});

/* Sur un téléphone, les flèches haut/bas au-dessus du clavier ne servent pas : elle touche elle-même la case.
   Sans autre case « accessible », l'iPhone les grise (30 déc.). Sur l'ordinateur, la touche Tab marche toujours. */
if (window.matchMedia('(pointer: coarse)').matches)
  document.addEventListener(
    'touchstart',
    e => {
      if (e.target.closest?.('input, textarea, label'))
        document.querySelectorAll('input, textarea, select').forEach(c => (c.tabIndex = -1));
    },
    { capture: true, passive: true },
  );
