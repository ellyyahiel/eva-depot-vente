/*
 * ajouter.js
 * Onglet Ajouter : nouvelle valise à l'oral, à l'écrit ou en photos, puis la relecture (tableau compact) avant d'enregistrer.
 */

/* ---------- Ajouter une valise ---------- */
let etatAjout = { depId: null, step: 'start' };
function pageAjouter() {
  const d = etatAjout.depId && deposante(etatAjout.depId);
  if (!d || etatAjout.step === 'start') {
    const opts = [...donnees.deps].sort((a, b) => a.prenom.localeCompare(b.prenom, 'fr'));
    return `<h1>Ajouter une valise</h1>
    <label for="ad" style="margin-top:0">À qui est la valise ?</label>
    <div style="display:flex;gap:8px;align-items:center"><select id="ad" style="flex:1"><option value="">Choisir une déposante</option>${opts.map(o => `<option value="${echapperHtml(o.id)}" ${d && d.id === o.id ? 'selected' : ''}>${echapperHtml(o.prenom)} ${echapperHtml(o.nom)} · ${echapperHtml(o.code)}</option>`).join('')}</select><button class="btn" id="adNew" aria-label="Nouvelle déposante" title="Nouvelle déposante" style="min-height:52px;min-width:52px;padding:0 14px;font-size:1.6rem;line-height:1">+</button></div>
    ${d ? `<p>Premier code : <b>${echapperHtml(d.code)}${prochainNumero(d.code)}</b> ✓</p>` : '<p class="mute small">Choisissez d\'abord la déposante, puis :</p>'}
    <div class="big2"><button class="btn" id="voice">Écrire</button>
    <button class="btn ghost" id="photos">Photos</button></div>`;
  }
  if (etatAjout.step === 'text')
    return `<h1>Valise de ${echapperHtml(d.prenom)}</h1>
    <p class="mute">Dites ou écrivez chaque vêtement suivi de son prix. Pour dicter, touchez le micro du clavier.</p>
    <textarea id="tx" placeholder="jupe Balenciaga noire 590 shekels foulard Hermès 150 shekels…">${echapperHtml(etatAjout.text || '')}</textarea>
    <div style="margin-top:14px"><button class="btn" id="next">Relire</button></div>
    <p style="text-align:center"><button class="lnk" id="cancel">Annuler</button></p>`;
  /* relecture : tableau compact (maquette B, 13 déc.) */
  const L = etatAjout.lines,
    first = etatAjout.first;
  const tE = L.reduce((t, l) => t + (l.prix || 0), 0),
    tV = L.reduce((t, l) => t + ((l.vente ?? l.prix) || 0), 0);
  return `<h1>Valise de ${echapperHtml(d.prenom)}</h1>
  <p class="mute small vsub">${L.length} vêtement${L.length > 1 ? 's' : ''} · ${echapperHtml(d.code)}${first} → ${echapperHtml(d.code)}${first + L.length - 1} · <button class="lnk" id="chg">Changer les codes</button></p>
  <div class="vh"><span>Photo</span><span>Vêtement</span><span>Prix<br>estimé</span><span>Prix de<br>vente</span></div>
  <div id="ll">${L.map(
    (l, k) => `<div class="line vr" data-k="${k}">
    <div class="vph"><label class="thumb" style="${l.photo ? `background-image:url('${l.photo}')` : ''}" aria-label="Photo">${l.photo ? '' : ICONES.cam}<input type="file" accept="image/*" hidden data-f="photo"></label><button class="vdel" data-del aria-label="Supprimer cette ligne">${ICONES.x}</button></div>
    <div class="vds"><span class="code">${echapperHtml(d.code)}${first + k}</span><textarea data-f="lib" rows="1" placeholder="Décrire…" aria-label="Description">${echapperHtml(l.lib)}</textarea></div>
    <input data-f="prix" type="number" inputmode="numeric" value="${l.prix ?? ''}" placeholder="–" aria-label="Prix estimé" class="${l.prix == null && (l.lib || l.photo) ? 'miss' : ''}">
    <input data-f="vente" type="number" inputmode="numeric" value="${l.vente ?? ''}" placeholder="${l.prix ?? '–'}" aria-label="Prix de vente">
  </div>`,
  ).join('')}</div>
  <div class="vtot"><span>Total</span><b id="tE">${tE ? formatShekels(tE) : '–'}</b><b id="tV">${tV ? formatShekels(tV) : '–'}</b></div>
  <p style="margin:14px 0 18px"><button class="lnk" id="more">+ Ajouter une ligne</button></p>
  <div class="btnrow"><button class="btn" id="saveV">Enregistrer ${L.length} vêtement${L.length > 1 ? 's' : ''}</button></div>
  <p style="text-align:center"><button class="lnk" id="cancel">Annuler</button></p>`;
}
function totalValise(r) {
  const L = etatAjout.lines,
    e = L.reduce((t, l) => t + (l.prix || 0), 0),
    v = L.reduce((t, l) => t + ((l.vente ?? l.prix) || 0), 0);
  const a = r.querySelector('#tE'),
    b = r.querySelector('#tV');
  if (a) a.textContent = e ? formatShekels(e) : '–';
  if (b) b.textContent = v ? formatShekels(v) : '–';
}
/* demande confirmation avant de perdre une valise en cours (13 déc.) */
function valiseRemplie() {
  return !!(
    (etatAjout.text || '').trim() ||
    (etatAjout.step === 'review' &&
      (etatAjout.lines || []).some(l => (l.lib || '').trim() || l.prix != null || l.photo))
  );
}
function confirmerPerte(fn, titre, texte) {
  if (!valiseRemplie()) return fn();
  ouvrirPopup(
    `<h2>${titre || 'Voulez-vous vraiment annuler ?'}</h2>
  <p>${texte || 'Tout ce que vous avez écrit pour cette valise (descriptions, prix, photos) sera effacé.'}</p>
  <div class="big2"><button class="btn" id="keep">Non, je continue</button><button class="btn ghost" id="lose">Oui, tout effacer</button></div>`,
    (p, close) => {
      p.querySelector('#keep').onclick = close;
      p.querySelector('#lose').onclick = () => {
        close();
        fn();
      };
    },
  );
}
/* quitter une valise pas encore enregistrée (onglets, Réglages) : on prévient d'abord (20 déc.) */
function quitterValise(partir) {
  if (vue.tab !== 'add' || vue.fiche || vue.page || etatAjout.step === 'start' || !valiseRemplie())
    return partir();
  ouvrirPopup(
    `<h2>Valise non enregistrée</h2>
  <p>Si vous quittez cette page, tout ce que vous avez écrit pour cette valise (descriptions, prix, photos) sera perdu.</p>
  <div class="big2"><button class="btn" id="stay">Rester sur la valise</button><button class="btn ghost" id="go">Partir sans enregistrer</button></div>`,
    (p, close) => {
      p.querySelector('#stay').onclick = close;
      p.querySelector('#go').onclick = () => {
        close();
        etatAjout = { depId: etatAjout.depId, step: 'start' };
        partir();
      };
    },
  );
}
/* menu Photos : prendre, importer des photos, importer un dossier (13 déc.) */
function menuPhotos(onFiles) {
  const b = 'class="btn" style="margin:0;cursor:pointer;width:100%;max-width:320px"',
    g = 'class="btn ghost" style="margin:0;cursor:pointer;width:100%;max-width:320px"';
  ouvrirPopup(
    `<h2>Photos</h2><div class="big2">
  <label ${b}>Prendre des photos<input type="file" accept="image/*" capture="environment" hidden data-pm></label>
  <label ${g}>Importer des photos<input type="file" accept="image/*" multiple hidden data-pm></label>
  <label ${g}>Importer un dossier<input type="file" multiple webkitdirectory hidden data-pm></label></div>`,
    (p, close) => {
      p.querySelectorAll('[data-pm]').forEach(
        i =>
          (i.onchange = () => {
            const fs = [...i.files].filter(
              f =>
                (f.type || '').startsWith('image/') ||
                /\.(jpe?g|png|heic|heif|webp|gif)$/i.test(f.name),
            );
            close();
            if (fs.length) onFiles(fs);
            else messageBref('Aucune photo trouvée');
          }),
      );
    },
  );
}
/* enlève les virgules et les hésitations qu'ajoute la dictée de l'iPhone (14 déc.) */
function nettoyerDictee(t) {
  return String(t || '')
    .replace(/\s*,\s*/g, ' ')
    .replace(/(^|\s)(euh+|heu+|hum+)(?=\s|$)/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
function lireDictee(t) {
  t = t
    .replace(
      /(\d+)\s*(₪|shekels?|nis|euros?|€)?[.,]?(?=\s+(?!(?:shekels?|nis|euros?)\b)[A-Za-zÀ-ÿ])/gi,
      '$1 $2|',
    )
    .replace(/\s+puis\s+/gi, '|');
  return t
    /* les virgules ne coupent plus : la dictée en met à chaque hésitation (14 déc.).
       Un nouvel article commence après un prix, à la ligne, après « ; » ou « puis ». */
    .split(/[|\n;]+/)
    .map(s =>
      s
        .replace(/\s*,\s*/g, ' ')
        .replace(/(^|\s)(euh+|heu+|hum+)(?=\s|$)/gi, ' ')
        .replace(/\s+/g, ' ')
        .trim(),
    )
    .filter(Boolean)
    .map(s => {
      const m = s.match(/^(.*?)[\s:-]*(\d[\d\s]*)\s*(₪|shekels?|nis|sh|euros?|€)?\s*\.?$/i);
      let lib = (m ? m[1] : s).replace(/\s*(et|puis)$/i, '').trim();
      lib = lib.charAt(0).toUpperCase() + lib.slice(1);
      return { lib, prix: m ? +m[2].replace(/\s/g, '') : null, photo: null };
    })
    .filter(l => l.lib || l.prix);
}
function reduirePhoto(file) {
  return new Promise(ok => {
    const r = new FileReader();
    r.onload = () => {
      const im = new Image();
      im.onload = () => {
        const k = Math.min(1, 700 / Math.max(im.width, im.height));
        const c = document.createElement('canvas');
        c.width = im.width * k;
        c.height = im.height * k;
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        ok(c.toDataURL('image/jpeg', 0.72));
      };
      im.onerror = () => ok(null);
      im.src = r.result;
    };
    r.readAsDataURL(file);
  });
}
branchements.add = r => {
  const sel = r.querySelector('#ad');
  if (sel)
    sel.onchange = () => {
      if (sel.value === '__new')
        return popupNouvelleDeposante(d => {
          etatAjout = { depId: d.id, step: 'start' };
          allerA({ tab: 'add' });
        });
      etatAjout = { depId: sel.value || null, step: 'start' };
      afficher();
    };
  const an = r.querySelector('#adNew');
  if (an)
    an.onclick = () =>
      popupNouvelleDeposante(d => {
        etatAjout = { depId: d.id, step: 'start' };
        allerA({ tab: 'add' });
      });
  const v = r.querySelector('#voice');
  if (v)
    v.onclick = () => {
      if (!etatAjout.depId) {
        messageBref("Choisissez d'abord la déposante");
        r.querySelector('#ad').focus();
        return;
      }
      etatAjout = {
        ...etatAjout,
        step: 'review',
        text: '',
        lines: [{ lib: '', prix: null, photo: null }],
        first: prochainNumero(deposante(etatAjout.depId).code),
      };
      afficher();
    };
  const ph = r.querySelector('#photos');
  if (ph)
    ph.onclick = () => {
      if (!etatAjout.depId) {
        messageBref("Choisissez d'abord la déposante");
        r.querySelector('#ad').focus();
        return;
      }
      menuPhotos(async fs => {
        messageBref('Préparation des photos…');
        const lines = [];
        for (const f of fs) lines.push({ lib: '', prix: null, photo: await reduirePhoto(f) });
        etatAjout = {
          ...etatAjout,
          step: 'review',
          lines,
          first: prochainNumero(deposante(etatAjout.depId).code),
        };
        afficher();
      });
    };
  const tx = r.querySelector('#tx');
  if (tx) {
    tx.focus();
    tx.oninput = () => (etatAjout.text = tx.value);
    /* les virgules mises par la dictée disparaissent dès qu'on quitte la zone
       (pas pendant la dictée : la modifier en direct couperait le micro de l'iPhone) */
    tx.onblur = () => {
      const v = tx.value.replace(/[ \t]*,[ \t]*/g, ' ').replace(/[ \t]{2,}/g, ' ');
      if (v !== tx.value) tx.value = etatAjout.text = v;
    };
    r.querySelector('#next').onclick = () => {
      const lines = lireDictee(tx.value);
      if (!lines.length) return messageBref('Écrivez au moins un vêtement');
      etatAjout = {
        ...etatAjout,
        step: 'review',
        lines,
        first: prochainNumero(deposante(etatAjout.depId).code),
      };
      afficher();
    };
  }
  r.querySelectorAll('#cancel').forEach(
    b =>
      (b.onclick = () =>
        confirmerPerte(() => {
          etatAjout = { depId: etatAjout.depId, step: 'start' };
          afficher();
        })),
  );
  if (etatAjout.step !== 'review') return;
  r.querySelectorAll('.line').forEach(row => {
    const l = etatAjout.lines[+row.dataset.k];
    /* la case de la description grandit avec le texte : tout reste visible (maquette A, 20 déc.) */
    const lib = row.querySelector('[data-f=lib]');
    const ajuster = () => {
      lib.style.height = 'auto';
      lib.style.height = lib.scrollHeight + 3 + 'px';
    };
    ajuster();
    /* « Entrée » ne crée pas de nouvelle ligne dans la description : elle ferme le clavier */
    lib.onkeydown = e => {
      if (e.key === 'Enter') {
        e.preventDefault();
        lib.blur();
      }
    };
    lib.oninput = () => {
      l.lib = lib.value.replace(/\n/g, ' ');
      ajuster();
    };
    /* les virgules et « euh » de la dictée disparaissent quand on quitte la case (14 déc.) */
    lib.onblur = () => {
      const v = nettoyerDictee(lib.value);
      if (v !== lib.value) {
        lib.value = l.lib = v;
        ajuster();
      }
    };
    row.querySelector('[data-f=vente]').oninput = e => {
      l.vente = e.target.value === '' ? null : +e.target.value;
      totalValise(r);
    };
    row.querySelector('[data-f=prix]').oninput = e => {
      l.prix = e.target.value === '' ? null : +e.target.value;
      e.target.classList.remove('miss');
      row.querySelector('[data-f=vente]').placeholder = l.prix ?? '–';
      totalValise(r);
    };
    row.querySelector('[data-del]').onclick = () => {
      etatAjout.lines.splice(+row.dataset.k, 1);
      if (!etatAjout.lines.length) etatAjout.step = etatAjout.text ? 'text' : 'start';
      afficher();
    };
    row.querySelector('[data-f=photo]').onchange = async e => {
      const f = e.target.files[0];
      if (f) {
        l.photo = await reduirePhoto(f);
        afficher();
      }
    };
  });
  r.querySelector('#more').onclick = () => {
    etatAjout.lines.push({ lib: '', prix: null, photo: null });
    afficher();
  };
  const mph = r.querySelector('#morePh');
  if (mph)
    mph.onclick = () =>
      menuPhotos(async fs => {
        messageBref('Préparation des photos…');
        const L = etatAjout.lines;
        if (L.length === 1 && !L[0].lib.trim() && L[0].prix == null && !L[0].photo) L.pop();
        for (const f of fs) L.push({ lib: '', prix: null, photo: await reduirePhoto(f) });
        afficher();
      });
  r.querySelector('#chg').onclick = () => {
    const d = deposante(etatAjout.depId);
    ouvrirPopup(
      `<h2>Changer les codes</h2><label for="fc">Premier numéro</label><div style="display:flex;align-items:center;gap:8px"><b>${echapperHtml(d.code)}</b><input id="fc" type="number" inputmode="numeric" value="${etatAjout.first}"></div><div class="btnrow" style="margin-top:16px"><button class="btn" id="ok">Renuméroter</button></div>`,
      (p, close) => {
        p.querySelector('#ok').onclick = () => {
          const n = +p.querySelector('#fc').value;
          if (n > 0) {
            etatAjout.first = n;
            close();
            afficher();
          }
        };
      },
    );
  };
  r.querySelector('#saveV').onclick = () => {
    const d = deposante(etatAjout.depId),
      L = etatAjout.lines;
    if (L.some(l => l.prix == null || !l.lib.trim()))
      return messageBref('Il manque une description ou un prix');
    const codes = L.map((l, k) => d.code + (etatAjout.first + k));
    const reserves = new Set(codesEnCorbeille());
    const clash = codes.filter(c => donnees.items.some(i => i.code === c) || reserves.has(c));
    if (clash.length)
      return messageBref('Code déjà utilisé : ' + clash[0] + '. Changez les codes.');
    L.forEach((l, k) =>
      donnees.items.push({
        id: nouvelId(),
        depId: d.id,
        code: codes[k],
        libelle: l.lib.trim(),
        prix: l.prix,
        vente: l.vente ?? l.prix,
        echange: partDeposante(l.prix, d.pct),
        photo: l.photo,
        ajoute: aujourdhui(),
        vendu: null,
      }),
    );
    enregistrerDonnees();
    const relecture = JSON.parse(JSON.stringify(etatAjout)); /* pour pouvoir revenir en arrière */
    etatAjout = { depId: null, step: 'start' };
    messageBref(L.length + ' vêtements enregistrés');
    allerA({ tab: 'deps', fiche: d.id });
    const enregistres = donnees.items.filter(i => i.depId === d.id && codes.includes(i.code));
    popupRecap(enregistres, d, () => {
      /* « Modifier la valise » : on retire ces vêtements et on revient à la relecture, telle quelle */
      const ids = new Set(enregistres.map(i => i.id));
      donnees.items = donnees.items.filter(i => !ids.has(i.id));
      enregistrerDonnees();
      etatAjout = relecture;
      allerA({ tab: 'add' });
    });
  };
};
