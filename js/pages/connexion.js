/*
 * connexion.js
 * Écran de connexion : une seule fois par appareil, avec l'e-mail et le mot de passe
 * créés dans Supabase. Ensuite l'appli reste connectée.
 */

function pageConnexion() {
  document.body.classList.add('sans-onglets');
  $('#app').innerHTML = `<div class="connexion">
    <h1>Bienvenue</h1>
    <p class="mute">Connectez-vous une seule fois sur cet appareil. Vos déposantes et vos articles seront les mêmes sur le téléphone et sur l'ordinateur.</p>
    <form id="cnx" autocomplete="on" novalidate>
      <label for="cnxMail">E-mail</label>
      <input id="cnxMail" type="email" autocomplete="username" autocapitalize="off" spellcheck="false" placeholder="votre@adresse.com">
      <label for="cnxMdp">Mot de passe</label>
      <div class="mdp">
        <input id="cnxMdp" type="password" autocomplete="current-password" placeholder="Votre mot de passe">
        <button type="button" class="icobtn" id="cnxOeil" aria-label="Voir le mot de passe">${ICONES.eye}</button>
      </div>
      <p class="cnxErr" id="cnxErr" role="alert" hidden></p>
      <button class="btn" id="cnxGo" type="submit">Se connecter</button>
      <p class="cnxOubli"><button type="button" class="lnk" id="cnxOubli">Mot de passe oublié ?</button></p>
    </form>
  </div>`;

  const mail = $('#cnxMail'),
    mdp = $('#cnxMdp'),
    err = $('#cnxErr'),
    go = $('#cnxGo');
  $('#cnxOeil').onclick = () => {
    const voir = mdp.type === 'password';
    mdp.type = voir ? 'text' : 'password';
    $('#cnxOeil').innerHTML = voir ? ICONES.eyeoff : ICONES.eye;
  };
  $('#cnxOubli').onclick = () =>
    ouvrirPopup(
      `<h2>Mot de passe oublié ?</h2>
      <p>Prenez un téléphone où l'appli est déjà ouverte avec votre adresse.</p>
      <p>Touchez les trois traits en haut, puis « Changer mon mot de passe ».</p>
      <p>Revenez ensuite ici avec le nouveau.</p>
      <div class="btnrow" style="margin-top:16px"><button class="btn" id="ok">D'accord</button></div>`,
      (p, close) => (p.querySelector('#ok').onclick = close),
    );
  const erreur = t => {
    err.textContent = t;
    err.hidden = false;
  };
  $('#cnx').onsubmit = async e => {
    e.preventDefault();
    err.hidden = true;
    if (!mail.value.trim() || !mdp.value)
      return erreur('Écrivez votre e-mail et votre mot de passe.');
    go.disabled = true;
    go.textContent = 'Connexion…';
    try {
      await seConnecter(mail.value, mdp.value);
      document.body.classList.remove('sans-onglets');
      allerA({ tab: 'deps' }, true);
      lancerSynchroAutomatique();
    } catch (x) {
      go.disabled = false;
      go.textContent = 'Se connecter';
      erreur(
        !navigator.onLine
          ? "Pas d'internet. La connexion demande internet la première fois."
          : /invalid/i.test(x?.message || '')
            ? 'E-mail ou mot de passe incorrect.'
            : 'La connexion n’a pas marché. Réessayez dans un instant.',
      );
    }
  };
}

/* Réglages → Compte → « Changer mon mot de passe » (29 déc.). Le mot de passe s'affiche en clair
   pendant qu'on l'écrit, pour ne pas se tromper ; l'œil le cache. */
function popupMotDePasse() {
  ouvrirPopup(
    `<h2>Nouveau mot de passe</h2>
    <p>Pour <b>${echapperHtml(emailConnecte())}</b>. Il servira aussi sur l'ordinateur.</p>
    <form id="nvForm" class="connexion nvForm" novalidate>
      <input type="email" autocomplete="username" value="${echapperHtml(emailConnecte())}" hidden>
      <div class="mdp">
        <input id="nvMdp" type="text" autocomplete="new-password" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="8 caractères ou plus" aria-label="Nouveau mot de passe">
        <button type="button" class="icobtn" id="nvOeil" aria-label="Cacher ou voir le mot de passe">${ICONES.eyeoff}</button>
      </div>
      <p class="cnxErr" id="nvErr" role="alert" hidden></p>
      <div class="btnrow"><button class="btn" id="ok" type="submit">Enregistrer</button></div>
    </form>`,
    (p, close) => {
      const champ = p.querySelector('#nvMdp'),
        err = p.querySelector('#nvErr'),
        ok = p.querySelector('#ok');
      const erreur = t => {
        err.textContent = t;
        err.hidden = false;
      };
      p.querySelector('#nvOeil').onclick = () => {
        const cache = champ.type === 'password';
        champ.type = cache ? 'text' : 'password';
        p.querySelector('#nvOeil').innerHTML = cache ? ICONES.eyeoff : ICONES.eye;
      };
      p.querySelector('#nvForm').onsubmit = async e => {
        e.preventDefault();
        err.hidden = true;
        const v = champ.value;
        if (v.length < 8) return erreur('Il faut au moins 8 caractères.');
        if (v !== v.trim()) return erreur("Enlevez l'espace au début ou à la fin.");
        ok.disabled = true;
        ok.textContent = 'Un instant…';
        try {
          await changerMotDePasse(v);
          close();
          messageBref('Mot de passe changé');
        } catch (x) {
          ok.disabled = false;
          ok.textContent = 'Enregistrer';
          const c = (x?.code || '') + ' ' + (x?.message || '');
          erreur(
            !navigator.onLine
              ? "Pas d'internet. Réessayez une fois connectée."
              : /same_password|different from the old/i.test(c)
                ? "C'est déjà votre mot de passe actuel. Vous pouvez vous en servir."
                : /weak/i.test(c)
                  ? 'Ce mot de passe est trop simple. Ajoutez des lettres et des chiffres.'
                  : /reauth|current_password/i.test(c)
                    ? "Supabase demande une vérification en plus. Le mot de passe n'a pas changé."
                    : "Le mot de passe n'a pas changé. Réessayez dans un instant.",
          );
        }
      };
    },
  );
}
