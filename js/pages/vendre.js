/*
 * vendre.js
 * Vendre un article : la pop-up avec la photo, le prix, « Vous toucherez », et la modification du prix estimé.
 */

/* ---------- Vendu ---------- */
function pageVendu() {
  return `<h1>Vendu</h1>
  <label for="sq" style="margin-top:0">Code de l'étiquette ou description du vêtement</label>
  <input id="sq" type="search" placeholder="CAR12 ou « veste camel »" autocomplete="off" autocapitalize="characters">
  <div id="sr"></div>`;
}
branchements.sell = r => {
  const q = r.querySelector('#sq');
  q.focus();
  q.oninput = () => {
    const res = rechercher(q.value);
    r.querySelector('#sr').innerHTML =
      res.length || !q.value.trim()
        ? res.map(i => ligneResultat(i)).join('')
        : '<p class="mute">Rien trouvé. Essayez un autre mot.</p>';
    r.querySelectorAll('#sr [data-it]').forEach(b => (b.onclick = () => popupVendre(b.dataset.it)));
  };
};
/* sous le nom de l'article : « CAR7 · Caroline » et, au bout, « Modifier le nom » (30 déc.) */
const ligneCode = (i, d, nom) =>
  `<div class="ligneCode"><span><b>${echapperHtml(i.code)}</b> · ${echapperHtml(d.prenom)}${nom ? ' ' + echapperHtml(d.nom) : ''}</span><button type="button" class="lnk" id="nomEdit">Modifier le nom</button></div>`;
function brancherNom(p, i) {
  p.querySelector('#nomEdit').onclick = () =>
    popupModifierNom(i, () => (p.querySelector('h2').textContent = i.libelle));
}
/* change le nom partout : article, et achat en boutique s'il y en a un. Le code et les prix ne bougent pas. */
function popupModifierNom(i, fait) {
  ouvrirPopup(
    `<h2>Modifier le nom</h2>
  <label for="nomA">Nom de l'article</label><textarea id="nomA" rows="3">${echapperHtml(i.libelle)}</textarea>
  <div class="btnrow" style="margin-top:20px"><button class="btn" id="ok">Enregistrer</button></div>`,
    (p, close) => {
      const c = p.querySelector('#nomA');
      c.focus();
      c.setSelectionRange(c.value.length, c.value.length);
      const changer = v => {
        i.libelle = v;
        donnees.achats.filter(a => a.itemId === i.id && a.libelle).forEach(a => (a.libelle = v));
        enregistrerDonnees();
        afficher();
        fait();
      };
      p.querySelector('#ok').onclick = () => {
        const v = nettoyerDictee(c.value.replace(/\s*\n\s*/g, ' ')).trim(),
          avant = i.libelle;
        if (!v) return messageBref('Écrivez un nom');
        close();
        if (v === avant) return;
        changer(v);
        messageAvecAnnuler('Nom modifié', () => changer(avant));
      };
    },
  );
}
/* article rendu à la déposante ou plus à vendre (29 déc.) : aucun montant à toucher, on ne peut pas le vendre.
   Pour le vendre, il faut d'abord le remettre en boutique. */
function popupHorsVente(i, d) {
  const rendu = i.etat === 'rendu';
  ouvrirPopup(
    `<h2>${echapperHtml(i.libelle)}</h2>
    ${ligneCode(i, d)}
    <div class="vphoto" style="${i.photo ? `background-image:url('${i.photo}')` : ''}"><span class="stamp">${rendu ? 'Rendu' : 'Retiré'}</span></div>
    <p>${rendu ? `Rendu à ${echapperHtml(d.prenom)}. Il n'est plus en vente.` : "Il n'est plus en vente."}</p>
    <div style="text-align:center;margin-top:20px"><button class="lnk" id="remettre">Remettre en boutique</button></div>`,
    (p, close) => {
      brancherNom(p, i);
      p.querySelector('#remettre').onclick = () => {
        i.etat = null;
        enregistrerDonnees();
        close();
        afficher();
        messageBref('1 pièce remise en boutique');
      };
    },
  );
}
function popupVendre(itemId, edit) {
  const i = donnees.items.find(x => x.id === itemId),
    d = deposante(i.depId);
  if (i.vendu && !edit) {
    const a = donnees.achats.find(x => x.itemId === i.id);
    return ouvrirPopup(
      `<h2>${echapperHtml(i.libelle)}</h2>
    ${ligneCode(i, d)}
    <div class="vphoto" style="${i.photo ? `background-image:url('${i.photo}')` : ''}"><span class="stamp">Vendu</span></div>
    <div class="kv"><span>Vendu le</span><b>${dateCourte(i.vendu.date)}</b></div>
    <div class="kv"><span>Prix estimé</span><b>${formatShekels(i.vendu.estime ?? i.prix)}</b></div>
    <div class="kv"><span>Prix de vente</span><b>${formatShekels(i.vendu.prix)}</b></div>
    <div class="kv"><span>Vous avez touché</span><b>${montantAffiche(i.vendu.prix - i.vendu.part)}</b></div>
    ${a ? `<p class="small mute" style="margin-top:14px">Acheté en boutique par ${echapperHtml(deposante(a.buyerId).prenom)}.</p>` : ''}<div style="display:flex;flex-direction:column;align-items:center;gap:14px;margin-top:20px"><button class="lnk" id="undo">Annuler cette vente</button><button class="lnk" id="mod">Modifier cette vente</button></div>`,
      (p, close) => {
        brancherNom(p, i);
        const u = p.querySelector('#undo');
        if (u)
          u.onclick = () => {
            if (!a) {
              i.vendu = null;
              enregistrerDonnees();
              close();
              afficher();
              messageBref('Vente annulée');
              return;
            }
            const b = deposante(a.buyerId);
            close();
            ouvrirPopup(
              `<h2>Voulez-vous vraiment annuler cette vente ?</h2>
        <p><b>${echapperHtml(i.libelle)}</b> · ${echapperHtml(i.code)} · ${formatShekels(a.prix)}</p>
        <p>Cet article a été acheté en boutique par ${echapperHtml(b.prenom)}. L'achat sera supprimé : le solde ${dePrenom(b.prenom)} repassera à <b class="nw">${formatShekels(Math.max(0, totalParts(b.id) - (totalAchats(b.id) - a.used) - totalPaye(b.id)))}</b>.</p>
        <p class="mute small">L'article revient en boutique.</p>
        <div class="big2"><button class="btn" id="keep">Non, garder la vente</button><button class="btn ghost" id="del">Oui, annuler la vente</button></div>`,
              (p2, close2) => {
                p2.querySelector('#keep').onclick = () => {
                  close2();
                  popupVendre(i.id);
                };
                p2.querySelector('#del').onclick = () => {
                  donnees.achats = donnees.achats.filter(x => x.id !== a.id);
                  i.vendu = null;
                  enregistrerDonnees();
                  close2();
                  afficher();
                  messageBref('Vente annulée');
                };
              },
            );
          };
        const m = p.querySelector('#mod');
        if (m)
          m.onclick = () => {
            close();
            popupVendre(i.id, true);
          };
      },
    );
  }
  if (!i.vendu && !estEnStock(i)) return popupHorsVente(i, d);
  const V = edit && i.vendu;
  let prix = V ? V.prix : prixVente(i),
    est = V ? (V.estime ?? i.prix) : i.prix,
    pct = V ? V.pct : d.pct,
    part = V ? V.part : partDeposante(est, pct),
    date = V ? V.date : aujourdhui();
  ouvrirPopup(
    `<h2>${echapperHtml(i.libelle)}</h2>
  ${i.photo ? `<img src="${i.photo}" alt="" style="width:100%;max-height:300px;object-fit:cover;margin-bottom:10px">` : ''}
  ${ligneCode(i, d, true)}
  <div class="blk estblk" style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:12px 14px"><div><div class="small mute">Prix estimé avec ${echapperHtml(d.prenom)}</div><b class="nw" id="estv" style="font-size:1.2rem">${formatShekels(est)}</b></div><button class="lnk small" id="estEdit">Modifier</button></div>
  <label for="sp">Prix de vente (₪)</label><input id="sp" type="number" inputmode="numeric" value="${prix}">
  <div id="partBox" ${V ? '' : 'hidden'}><label>Part ${dePrenom(d.prenom)} <span class="small mute" style="font-weight:400">· sur le prix estimé</span></label>
  <div style="display:grid;grid-template-columns:1fr 1.4fr;gap:10px;align-items:center"><div style="display:flex;align-items:center;gap:6px"><input id="spc" type="number" inputmode="numeric" value="${pct}"><span>%</span></div><div style="display:flex;align-items:center;gap:6px"><input id="spa" type="number" inputmode="numeric" value="${part}"><span>₪</span></div></div></div>
  <div class="blk recapblk" style="margin-top:14px;padding:12px 14px">
    <div class="kv" id="rvRow" ${V ? '' : 'hidden'}><span>Prix de vente</span><b class="nw" id="rv"></b></div>
    <div class="kv"><span>Part ${dePrenom(d.prenom)}</span><b class="nw" id="rp"></b></div>
    <div class="kv" style="border-top:1px solid var(--line);margin-top:6px;padding-top:10px"><span style="font-weight:600">Vous toucherez</span><b class="nw" id="rt" style="font-size:1.3rem"></b></div>
  </div>
  ${ligneDate('Date de la vente', date)}
  <div class="btnrow" style="margin-top:20px"><button class="btn" id="sv">${V ? 'Enregistrer les changements' : 'Marquer comme vendu'}</button></div>
  ${V ? '' : `<div class="horsVente"><button type="button" class="lnk" id="rendre">Rendre à ${echapperHtml(d.prenom)}</button><button type="button" class="lnk delDep" id="supprimer">Supprimer</button></div>`}`,
    (p, close) => {
      brancherNom(p, i);
      const sp = p.querySelector('#sp'),
        spc = p.querySelector('#spc'),
        spa = p.querySelector('#spa');
      const upd = () => {
        p.querySelector('#rv').textContent = formatShekels(prix);
        p.querySelector('#rp').textContent = '− ' + formatShekels(part);
        p.querySelector('#rt').textContent = formatShekels(prix - part);
      };
      sp.oninput = () => {
        prix = +sp.value || 0;
        upd();
      };
      spc.oninput = () => {
        pct = +spc.value || 0;
        part = partDeposante(est, pct);
        spa.value = part;
        upd();
      };
      spa.oninput = () => {
        part = +spa.value || 0;
        pct = est ? Math.round((part / (est / TVA)) * 1000) / 10 : 0;
        spc.value = pct;
        upd();
      };
      /* retirer de la vente sans passer par Select (29 déc.) */
      if (!V) {
        p.querySelector('#rendre').onclick = () => {
          const avant = i.etat;
          i.etat = 'rendu';
          enregistrerDonnees();
          close();
          afficher();
          messageAvecAnnuler('Rendu à ' + d.prenom, () => {
            i.etat = avant;
            enregistrerDonnees();
            afficher();
          });
        };
        p.querySelector('#supprimer').onclick = () => {
          close();
          popupSupprimerArticle(i);
        };
      }
      p.querySelector('#estEdit').onclick = () =>
        popupModifierEstimation(i, d, v => {
          est = v;
          p.querySelector('#partBox').hidden = false;
          p.querySelector('#rvRow').hidden = false;
          p.querySelector('#estv').textContent = formatShekels(est);
          part = partDeposante(est, pct);
          spa.value = part;
          upd();
        });
      p.querySelector('#sdBtn').onclick = () =>
        ouvrirCalendrier(p.querySelector('#sdBtn'), date, v => {
          date = v;
          p.querySelector('#dchip').textContent =
            date === aujourdhui() ? "Aujourd'hui" : dateCourte(date);
        });
      p.querySelector('#sv').onclick = () => {
        const ach = donnees.achats.find(x => x.itemId === i.id);
        /* gardé pour « Annuler » : la vente (et l'achat en boutique) tels qu'ils étaient avant */
        const venteAvant = i.vendu || null,
          achatAvant = ach && { ...ach };
        i.vendu = { date, prix, pct, part, estime: est };
        if (ach) {
          const budget = ach.used;
          ach.prix = prix;
          ach.used = Math.min(budget, prix);
          ach.extra = prix - ach.used;
          ach.date = date;
        }
        enregistrerDonnees();
        p.innerHTML = `<p style="text-align:center;margin:26px 0 10px"><span class="stamp">Vendu</span></p><p style="text-align:center"><b>${echapperHtml(i.code)}</b> · ${echapperHtml(i.libelle)}<br><span class="mute">${formatShekels(prix)} · part ${dePrenom(d.prenom)} ${montantAffiche(part)}<br>Vous touchez ${montantAffiche(prix - part)}</span></p><p style="text-align:center;margin:18px 0 4px"><button class="lnk" id="annulerVente">Annuler</button></p>`;
        /* la fenêtre se ferme toute seule après 5 secondes, le temps de pouvoir annuler (29 déc.) */
        afficher();
        const minuteur = setTimeout(close, 5000);
        p.querySelector('#annulerVente').onclick = () => {
          clearTimeout(minuteur);
          i.vendu = venteAvant;
          if (ach) Object.assign(ach, achatAvant);
          enregistrerDonnees();
          close();
          afficher();
          if (!venteAvant) messageBref('Vente annulée');
        };
      };
      upd();
    },
  );
}
/* modifier le prix estimé : on vérifie deux fois (13 déc.) */
function popupModifierEstimation(i, d, done) {
  const old = i.prix;
  ouvrirPopup(
    `<h2>Modifier le prix estimé ?</h2>
  <p>Ce prix (<b class="nw">${formatShekels(old)}</b>) a été défini à l'avance avec ${echapperHtml(d.prenom)}. Voulez-vous vraiment le modifier ?</p>
  <div class="big2"><button class="btn" id="no">Non, garder ${formatShekels(old)}</button><button class="btn ghost" id="yes">Oui, je veux le modifier</button></div>`,
    (p, close) => {
      p.querySelector('#no').onclick = close;
      p.querySelector('#yes').onclick = () => {
        close();
        ouvrirPopup(
          `<h2>Nouveau prix estimé</h2>
      <p class="small mute">Prix convenu avec ${echapperHtml(d.prenom)} : ${formatShekels(old)}</p>
      <label for="ne">Nouveau prix estimé (₪)</label><input id="ne" type="number" inputmode="numeric" value="${old}">
      <div class="btnrow" style="margin-top:16px"><button class="btn" id="ok">Continuer</button></div>`,
          (p2, close2) => {
            const ne = p2.querySelector('#ne');
            ne.focus();
            ne.select && ne.select();
            p2.querySelector('#ok').onclick = () => {
              const v = +ne.value || 0;
              if (!v) return messageBref('Écrivez un prix');
              if (v === old) {
                close2();
                return messageBref('Le prix estimé ne change pas');
              }
              close2();
              ouvrirPopup(
                `<h2>Êtes-vous sûre ?</h2>
          <p>Le prix estimé avec ${echapperHtml(d.prenom)} passe de <b class="nw">${formatShekels(old)}</b> à <b class="nw">${formatShekels(v)}</b>.</p>
          <p class="small mute">Sa part sera recalculée sur ce nouveau prix.</p>
          <div class="big2"><button class="btn" id="no">Non, annuler</button><button class="btn ghost" id="yes">Oui, je confirme ${formatShekels(v)}</button></div>`,
                (p3, close3) => {
                  p3.querySelector('#no').onclick = close3;
                  p3.querySelector('#yes').onclick = () => {
                    i.prix = v;
                    i.echange = partDeposante(v, d.pct);
                    enregistrerDonnees();
                    close3();
                    done(v);
                    messageBref('Prix estimé modifié');
                  };
                },
              );
            };
          },
        );
      };
    },
  );
}
