/*
 * achats.js
 * Achats en boutique : quand une déposante achète avec l'argent qu'on lui doit.
 */

/* ---------- Achats en boutique ---------- */
function popupAchats(id) {
  const d = deposante(id),
    list = donnees.achats
      .filter(a => a.buyerId === id)
      .sort((a, b) => b.date.localeCompare(a.date));
  ouvrirPopup(
    `<h2>Achats de ${echapperHtml(d.prenom)} en boutique</h2>
  ${
    list.length
      ? list
          .map(a => {
            const i = donnees.items.find(x => x.id === a.itemId) || {};
            return `<div style="padding:10px 0;border-bottom:1px solid var(--line);display:flex;gap:6px;align-items:center"><div style="flex:1"><div class="kv" style="padding:0"><b>${echapperHtml(i.libelle)}</b><span class="amt">${montantAffiche(a.prix)}</span></div><div class="small" style="color:#A59A91">${echapperHtml(i.code)} · ${dateCourte(a.date)}${a.extra ? ' · a payé ' + formatShekels(a.extra) + ' en plus' : ''}</div></div><button class="icobtn" data-delach="${echapperHtml(a.id)}" aria-label="Supprimer cet achat" style="width:40px;height:40px;color:var(--mute);flex:none">${ICONES.x}</button></div>`;
          })
          .join('') +
        `<div class="kv" style="font-weight:700;margin-top:6px"><span>Total dépensé</span><span>${montantAffiche(list.reduce((s, a) => s + a.prix, 0))}</span></div>`
      : '<p class="mute">Aucun achat pour l\'instant.</p>'
  }
  <div class="btnrow" style="margin-top:16px"><button class="btn" id="add">+ Ajouter un achat</button></div>`,
    (p, close) => {
      p.querySelector('#add').onclick = () => {
        close();
        popupAchat(id);
      };
      p.querySelectorAll('[data-delach]').forEach(
        b =>
          (b.onclick = () => {
            const a = donnees.achats.find(x => x.id === b.dataset.delach),
              i = donnees.items.find(x => x.id === a.itemId) || {};
            close();
            ouvrirPopup(
              `<h2>Voulez-vous vraiment supprimer cet achat ?</h2>
      <p><b>${echapperHtml(i.libelle || '')}</b> · ${echapperHtml(i.code || '')} · ${formatShekels(a.prix)}</p>
      <p>Le solde de ${echapperHtml(d.prenom)} repassera à <b class="nw">${formatShekels(Math.max(0, totalParts(id) - (totalAchats(id) - a.used) - totalPaye(id)))}</b>.</p>
      <p class="mute small">L'article revient en boutique.</p>
      <div class="big2"><button class="btn" id="keep">Non, garder l'achat</button><button class="btn ghost" id="del">Oui, supprimer l'achat</button></div>`,
              (p2, close2) => {
                p2.querySelector('#keep').onclick = () => {
                  close2();
                  popupAchats(id);
                };
                p2.querySelector('#del').onclick = () => {
                  donnees.achats = donnees.achats.filter(x => x.id !== a.id);
                  if (i.id) i.vendu = null;
                  enregistrerDonnees();
                  close2();
                  afficher();
                  messageBref('Achat supprimé');
                  popupAchats(id);
                };
              },
            );
          }),
      );
    },
  );
}
function popupAchat(id) {
  const d = deposante(id);
  let pick = null;
  ouvrirPopup(
    `<h2>Achat de ${echapperHtml(d.prenom)}</h2>
  <label for="aq">Ce qu'elle achète</label><input id="aq" placeholder="Code ou description" autocomplete="off">
  <div id="ar"></div><div id="as"></div>`,
    (p, close) => {
      const q = p.querySelector('#aq');
      q.focus();
      q.oninput = () => {
        pick = null;
        p.querySelector('#as').innerHTML = '';
        p.querySelector('#ar').innerHTML = rechercher(q.value, true)
          .map(i => ligneResultat(i))
          .join('');
        p.querySelectorAll('#ar [data-it]').forEach(
          b =>
            (b.onclick = () => {
              pick = donnees.items.find(x => x.id === b.dataset.it);
              q.blur();
              q.value = pick.code;
              setTimeout(() => {
                q.value = pick.code;
              }, 60);
              setTimeout(() => {
                q.value = pick.code;
              }, 300);
              p.querySelector('#ar').innerHTML = ligneResultat(pick, true);
              showCalc();
            }),
        );
      };
      function showCalc() {
        const o = resteDu(id),
          pr = prixVente(pick),
          rest = o - pr;
        p.querySelector('#as').innerHTML = `<div class="blk achblk">
        <div class="kv"><span>On lui doit</span><b class="nw">${formatShekels(o)}</b></div>
        <div class="kv"><span>Achat</span><b class="nw">− ${formatShekels(pr)}</b></div>
        ${
          rest >= 0
            ? `<div class="kv" style="border-top:1px solid var(--line);margin-top:6px;padding:10px 0 6px"><span>Reste à lui reverser</span><b class="nw">${formatShekels(rest)}</b></div>`
            : `<div class="kv" style="border-top:1px solid var(--line);margin-top:6px;padding:10px 0 6px"><span>${echapperHtml(d.prenom)} doit encore payer</span><b class="nw">${formatShekels(-rest)}</b></div>`
        }
      </div><div style="text-align:center;margin-top:16px"><button class="btn narrow" id="val">Valider l'achat</button></div>`;
        p.querySelector('#val').onclick = () => {
          const used = Math.min(o, pr);
          const owner = deposante(pick.depId);
          pick.vendu = {
            date: aujourdhui(),
            prix: pr,
            pct: owner.pct,
            part: partDeposante(pick.prix, owner.pct),
            estime: pick.prix,
          };
          donnees.achats.push({
            id: nouvelId(),
            buyerId: id,
            itemId: pick.id,
            prix: pr,
            used,
            extra: pr - used,
            date: aujourdhui(),
          });
          enregistrerDonnees();
          close();
          afficher();
          messageBref('Achat enregistré');
        };
      }
    },
  );
}
