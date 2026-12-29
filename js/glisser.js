/*
 * glisser.js
 * Listes des déposantes et des articles : glisser une ligne de droite à gauche découvre la case rouge « Supprimer » (29 déc.).
 * Rien n'est supprimé par le geste seul : il faut toucher « Supprimer », puis confirmer ; tout va dans la corbeille 30 jours.
 */
const LARGEUR_SUPPRIMER = 112;
let ligneGlissee = null; /* la ligne ouverte en ce moment (une seule à la fois) */

/* lignes concernées : déposantes de l'accueil, et articles en liste (pas en sélection, ni déjà vendus) */
function ligneSupprimable(cible) {
  const l = cible.closest && cible.closest('#dl .row[data-dep], #pcs:not(.selmode) .row[data-it]');
  if (!l) return null;
  if (l.dataset.it) {
    const i = donnees.items.find(x => x.id === l.dataset.it);
    if (!i || i.vendu) return null;
  }
  return l;
}
/* pose la case rouge derrière la ligne. La ligne elle-même ne change pas de place dans la page :
   sur iPhone, déplacer l'élément sous le doigt interrompt le geste. */
function poserCase(l) {
  document.querySelectorAll('.glsup').forEach(b => b.remove());
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'glsup';
  b.textContent = 'Supprimer';
  b.style.top = l.offsetTop + 'px';
  b.style.height = l.offsetHeight - 1 + 'px';
  b.onclick = () => {
    fermerLigne();
    if (l.dataset.dep) popupSupprimerDeposante(deposante(l.dataset.dep));
    else popupSupprimerArticle(donnees.items.find(i => i.id === l.dataset.it));
  };
  l.parentNode.insertBefore(b, l);
  l.classList.add('glligne');
}
function placerLigne(l, x) {
  l.style.transform = x ? `translateX(${x}px)` : '';
}
/* referme la ligne, puis enlève la case rouge une fois la ligne revenue */
function refermer(l) {
  placerLigne(l, 0);
  const b = l.previousElementSibling;
  if (b && b.classList.contains('glsup')) setTimeout(() => b.remove(), 220);
}
function fermerLigne() {
  if (ligneGlissee) refermer(ligneGlissee);
  ligneGlissee = null;
}

(() => {
  let g = null, /* le geste en cours */
    ignorerClic = false;
  document.addEventListener('pointerdown', e => {
    ignorerClic = false;
    if (ligneGlissee && !ligneGlissee.isConnected) ligneGlissee = null;
    if (e.button || !e.isPrimary || e.target.closest('.glsup')) return;
    const l = ligneSupprimable(e.target);
    /* une ligne est ouverte : toucher ailleurs la referme (et n'ouvre pas la ligne touchée) */
    const ouverte = ligneGlissee;
    if (ouverte && ouverte !== l) {
      fermerLigne();
      ignorerClic = !!e.target.closest('.row');
    }
    if (l) g = { l, x: e.clientX, y: e.clientY, depart: ouverte === l ? -LARGEUR_SUPPRIMER : 0 };
  });
  document.addEventListener('pointermove', e => {
    if (!g || !e.isPrimary) return;
    const dx = e.clientX - g.x,
      dy = e.clientY - g.y;
    if (!g.actif) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) return (g = null); /* elle fait défiler */
      if (Math.abs(dx) < 10 || (dx > 0 && !g.depart)) return;
      g.actif = true;
      if (!g.depart) poserCase(g.l);
      g.l.classList.add('gldoigt');
      try {
        g.l.setPointerCapture(e.pointerId);
      } catch (x) {}
    }
    g.pos = Math.min(0, Math.max(-LARGEUR_SUPPRIMER - 16, g.depart + dx));
    placerLigne(g.l, g.pos);
  });
  const fin = e => {
    if (!g || !e.isPrimary) return;
    const { l, actif, pos, depart } = g;
    g = null;
    if (!actif) {
      if (depart) {
        fermerLigne();
        ignorerClic = true;
      }
      return;
    }
    ignorerClic = true;
    l.classList.remove('gldoigt');
    const ouvrir = e.type === 'pointerup' && pos < -LARGEUR_SUPPRIMER / 2;
    if (ouvrir) placerLigne(l, -LARGEUR_SUPPRIMER);
    else refermer(l);
    ligneGlissee = ouvrir ? l : null;
  };
  document.addEventListener('pointerup', fin);
  document.addEventListener('pointercancel', fin);
  /* après un glissement, le doigt levé ne doit pas ouvrir la fiche */
  document.addEventListener(
    'click',
    e => {
      if (!ignorerClic) return;
      ignorerClic = false;
      if (e.target.closest('.row')) {
        e.preventDefault();
        e.stopPropagation();
      }
    },
    true,
  );
})();
