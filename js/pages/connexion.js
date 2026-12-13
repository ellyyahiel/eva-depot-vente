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
