/*
 * retour.js
 * Glisser le doigt de gauche à droite, n'importe où sur la page = la flèche retour en haut à gauche (29 déc.).
 * De droite à gauche = repartir en avant, sauf sur une ligne qui peut être supprimée (là, le geste montre « Supprimer »).
 * C'est la même action que la flèche : pendant une valise pas enregistrée, l'appli demande toujours avant de partir.
 */
(() => {
  let d = null, /* départ du doigt */
    ligneOuverte = false;
  document.addEventListener('pointerdown', () => (ligneOuverte = !!ligneGlissee), true);
  document.addEventListener(
    'touchstart',
    e => {
      d = null;
      const c = e.target;
      if (e.touches.length !== 1 || !c.closest) return;
      if (document.querySelector('.ov, .ddm:not([hidden])') || document.body.classList.contains('sans-onglets')) return; /* fenêtre ou menu ouvert */
      if (ligneOuverte) return; /* ce geste referme la case « Supprimer » */
      if (selection.on && selection.ids.size) return; /* ne pas perdre les articles cochés */
      if (c.closest('input:focus, textarea:focus')) return; /* elle déplace le curseur dans son texte */
      const large = c.closest('.xlwrap');
      if (large && large.scrollLeft > 0) return; /* elle fait glisser le tableau Excel */
      d = {
        x: e.touches[0].clientX,
        y: e.touches[0].clientY,
        t: Date.now(),
        avant: !ligneSupprimable(c) && !(large && large.scrollWidth > large.clientWidth),
      };
    },
    { passive: true },
  );
  document.addEventListener('touchcancel', () => (d = null));
  document.addEventListener('touchend', e => {
    if (!d) return;
    const f = e.changedTouches[0],
      dx = f.clientX - d.x,
      dy = Math.abs(f.clientY - d.y),
      duree = Date.now() - d.t,
      peutAvancer = d.avant;
    d = null;
    if (Math.abs(dx) < 70 || dy > Math.abs(dx) / 2 || duree > 800) return;
    if (document.querySelector('.ov')) return;
    if (dx > 0) $('#backBtn').click();
    else if (peutAvancer) quitterValise(avancer);
  });
})();
