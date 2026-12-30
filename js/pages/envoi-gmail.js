/*
 * envoi-gmail.js
 * L'envoi des récapitulatifs avec le compte Google d'Eva (30 déc.).
 * L'appli ne parle jamais à Google : elle demande à la fonction « emails » de Supabase (supabase/functions/emails),
 * qui garde la clé, retrouve elle-même l'adresse de la déposante et envoie un e-mail à la fois.
 */

const ENVOI_ERREURS = {
  pas_pret: "L'envoi n'est pas encore branché : rien ne peut partir pour l'instant.",
  connexion: "Connectez-vous d'abord à l'appli, avec votre e-mail et votre mot de passe.",
  internet: "Le service d'envoi ne répond pas. Vérifiez internet, puis réessayez.",
  a_relier: "Le compte Google d'Eva n'est plus relié. Il faut le relier à nouveau.",
  limite: "Le maximum d'e-mails pour aujourd'hui est atteint. Réessayez demain.",
  adresse: "L'adresse e-mail n'est pas valable.",
  inconnue: "Cette personne n'est pas encore enregistrée en ligne. Réessayez dans un instant.",
  en_cours: "Un envoi est déjà en cours pour cette personne. Attendez quelques minutes.",
  incertain: "Google n'a pas confirmé. Regardez dans les « Envoyés » de Gmail avant de recommencer.",
  google: "Google a refusé l'envoi.",
};
const phraseErreur = c => ENVOI_ERREURS[c] || "L'envoi n'a pas marché. Réessayez.";

/* pose une question à la fonction « emails » ; en cas de souci, l'erreur porte un des codes ci-dessus */
async function demanderEnvoi(corps) {
  if (!clientSupabase) throw new Error('pas_pret');
  if (!estConnectee()) throw new Error('connexion');
  const { data, error } = await clientSupabase.functions.invoke('emails', { body: corps });
  if (!error) return data;
  const rep = error.context;
  if (!rep || typeof rep.status !== 'number') throw new Error('internet');
  let code = '';
  try {
    code = (await rep.json()).erreur;
  } catch (e) {}
  throw new Error(code || (rep.status === 404 ? 'pas_pret' : rep.status === 401 ? 'connexion' : 'autre'));
}

/* le même e-mail sans dessin, pour les boîtes qui n'affichent que du texte */
function texteSimple(html) {
  const z = new DOMParser().parseFromString(
    html.replace(/<\/td>/g, ' </td>').replace(/<br>|<\/(div|tr)>/g, '$&\n'),
    'text/html',
  );
  return z.body.textContent.replace(/[ \t]+/g, ' ').replace(/ ?\n\s*/g, '\n').trim();
}
function emailAEnvoyer(d, mois) {
  const c = contenuEmail(d, mois, null, true, true);
  return {
    objet: c.objet,
    html: `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head><body style="margin:0;padding:0">${c.html}</body></html>`,
    texte: texteSimple(c.html),
  };
}

function popupConfirmerEnvoi() {
  const mois = envoi.mois,
    L = personnesEnvoi().filter(d => envoi.coches.has(d.id) && d.email);
  ouvrirPopup(
    `<h2>Envoyer ${combienEmails(L.length)} ?</h2>
    ${L.map(d => `<div class="kv"><span>${echapperHtml(nomComplet(d))}</span><span class="nw">${aVendu(d, mois) ? montantAffiche(recapDuMois(d.id, mois).aPayer) : ''}</span></div>`).join('')}
    <p class="mute" id="evInfo">Chacune reçoit seulement son récapitulatif.</p>
    <p class="cnxErr" id="evErr" role="alert" hidden></p>
    <div class="btnrow evBtns"><button class="btn" id="ok" disabled>Envoyer</button><button class="btn ghost" id="no">Annuler</button></div>`,
    async (p, close) => {
      const ok = p.querySelector('#ok'),
        info = p.querySelector('#evInfo'),
        err = p.querySelector('#evErr');
      const erreur = t => {
        err.textContent = t;
        err.hidden = !t;
      };
      p.querySelector('#no').onclick = close;
      const relier = () => {
        info.textContent = "Il faut d'abord relier le compte Google d'Eva. C'est à faire une seule fois.";
        ok.textContent = 'Relier Gmail';
        ok.disabled = false;
        ok.onclick = async () => {
          ok.disabled = true;
          try {
            location.href = (await demanderEnvoi({ action: 'relier' })).url;
          } catch (e) {
            erreur(phraseErreur(e.message));
            ok.disabled = false;
          }
        };
      };
      let etat;
      try {
        etat = await demanderEnvoi({ action: 'etat' });
      } catch (e) {
        return erreur(phraseErreur(e.message));
      }
      if (!etat.adresse) return relier();
      info.textContent = `Chacune reçoit seulement son récapitulatif, envoyé par ${etat.adresse}.`;
      ok.disabled = false;
      ok.onclick = async () => {
        ok.disabled = true;
        erreur('');
        p.querySelector('#no').textContent = 'Fermer';
        try {
          await synchroniser(); /* la fonction lit l'adresse dans la base : elle doit être à jour */
        } catch (e) {}
        const rates = [];
        let partis = 0;
        for (const [k, d0] of L.entries()) {
          info.textContent = `Envoi ${k + 1} sur ${L.length}… Gardez l'appli ouverte.`;
          try {
            const encore = !!dejaEnvoye(d0, mois),
              rep = await demanderEnvoi({ action: 'envoyer', id: d0.id, mois, encore, ...emailAEnvoyer(d0, mois) }),
              d = deposante(d0.id); /* la synchro a pu remplacer la fiche pendant l'envoi */
            if (d) d.envois = { ...(d.envois || {}), [mois]: rep.date || aujourdhui() };
            if (envoi.mois === mois) envoi.coches.delete(d0.id);
            await enregistrerDonnees();
            partis++;
          } catch (e) {
            rates.push([d0, e.message]);
            if (['limite', 'a_relier', 'connexion', 'pas_pret'].includes(e.message)) break;
          }
        }
        info.textContent = partis ? `${combienEmails(partis)} ${partis > 1 ? 'envoyés' : 'envoyé'}.` : "Aucun e-mail n'est parti.";
        if (rates.length) erreur(rates.map(([d, c]) => `${nomComplet(d)} : ${phraseErreur(c)}`).join(' '));
        ok.hidden = true;
        if (vue.page === 'envoi') rafraichirEnvoi();
      };
    },
  );
}
