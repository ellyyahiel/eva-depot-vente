/*
 * Fonction « excel » (Supabase Edge Function) : chaque nuit, met à jour UN fichier Excel dans le Google Drive d'Eva.
 *
 * - Toujours le même fichier, « Toutes les clientes 2026 - appli.xlsx » : mis à jour sur place, jamais recopié.
 *   Un nouveau fichier commence chaque année ; celui de l'année d'avant garde ses montants.
 * - Le droit demandé à Google (drive.file) ne donne accès qu'aux fichiers créés par l'appli :
 *   les anciens Excel d'Eva sont impossibles à lire ou à modifier d'ici.
 * - Si rien n'a changé, le fichier n'est pas touché.
 * - Google garde les versions précédentes, invisibles : une par mois est conservée sans limite.
 *
 * Qui peut l'appeler : l'horloge de la base (code à usage unique, tableau excel_appels),
 * ou une personne connectée à l'appli avec une adresse autorisée. « Verify JWT » : non, la vérification est ici.
 */
import { classeurToutesClientes } from './fabrique.js';

const env = (n: string) => Deno.env.get(n) ?? '';
const BASE = env('SUPABASE_URL');
const CLE = env('SUPABASE_SERVICE_ROLE_KEY');
const APPLI = env('APPLI') || 'https://ellyyahiel.github.io/eva-depot-vente/';
const TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const DRIVE = 'https://www.googleapis.com/drive/v3/files';
const DEPOT = 'https://www.googleapis.com/upload/drive/v3/files';
/* à augmenter quand la présentation du fichier change, pour qu'il soit refait même sans nouvelle vente */
const PRESENTATION = 1;

class Souci extends Error {
  constructor(public code: string, public statut = 400) {
    super(code);
  }
}
const ENTETES = {
  'Access-Control-Allow-Origin': new URL(APPLI).origin,
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  Vary: 'Origin',
};
const json = (corps: unknown, status = 200) =>
  new Response(JSON.stringify(corps), { status, headers: { ...ENTETES, 'Content-Type': 'application/json' } });
const q = encodeURIComponent;

/* ---------- la base ---------- */
async function base(chemin: string, options: RequestInit = {}) {
  const r = await fetch(BASE + '/rest/v1/' + chemin, {
    ...options,
    headers: {
      apikey: CLE,
      Authorization: 'Bearer ' + CLE,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
      ...(options.headers ?? {}),
    },
  });
  const texte = await r.text();
  if (!r.ok) {
    console.error('base', r.status, chemin.split('?')[0]);
    throw new Souci('base', 500);
  }
  return texte ? JSON.parse(texte) : [];
}
/* la base répond par paquets de 1 000 lignes ; les photos ne sont jamais demandées */
async function lire(sorte: string, champs: string) {
  const tout: Record<string, unknown>[] = [];
  for (let de = 0; ; de += 1000) {
    const l = await base(`elements?select=id,${champs}&sorte=eq.${sorte}&supprime=is.false&order=id&limit=1000&offset=${de}`);
    tout.push(...l);
    if (l.length < 1000) return tout;
  }
}
async function photographier(jour: string) {
  const t = (n: string) => `${n}:contenu->>${n}`,
    v = (n: string) => `${n}:contenu->${n}`;
  const [deps, items, paiements, achats] = await Promise.all([
    lire('deps', [t('prenom'), t('nom'), v('solde')].join()),
    lire('items', [t('depId'), t('code'), t('libelle'), v('prix'), v('vendu')].join()),
    lire('paiements', [t('depId'), v('montant'), t('date')].join()),
    lire('achats', ['depId:contenu->>buyerId', 'montant:contenu->used', t('date')].join()),
  ]);
  const ordre = new Intl.Collator('fr', { numeric: true });
  items.sort((a, b) => ordre.compare(String(a.code ?? ''), String(b.code ?? '')));
  return { date: jour + 'T12:00:00Z', deps, items, paiements, achats };
}

async function autoriser(req: Request, d: Record<string, unknown>) {
  if (d.code) {
    const [a] = await base('excel_appels?code=eq.' + q(String(d.code)), { method: 'DELETE' });
    if (a && Date.now() - Date.parse(a.cree) < 10 * 60e3) return;
    throw new Souci('connexion', 401);
  }
  const jeton = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!jeton) throw new Souci('connexion', 401);
  const r = await fetch(BASE + '/auth/v1/user', { headers: { apikey: CLE, Authorization: 'Bearer ' + jeton } });
  if (!r.ok) throw new Souci('connexion', 401);
  const email = String((await r.json()).email ?? '').toLowerCase();
  if (!email || !(await base('autorisees?select=email&email=eq.' + q(email))).length) throw new Souci('connexion', 401);
}

/* ---------- Google Drive ---------- */
async function acces(): Promise<string> {
  if (!env('GOOGLE_CLIENT_ID') || !env('GOOGLE_CLIENT_SECRET')) throw new Souci('pas_pret', 503);
  const [c] = await base('emails_compte?select=jeton,droits&id=eq.1');
  if (!c || !String(c.droits ?? '').includes('drive.file')) throw new Souci('a_relier', 409);
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: env('GOOGLE_CLIENT_ID'),
      client_secret: env('GOOGLE_CLIENT_SECRET'),
      refresh_token: c.jeton,
      grant_type: 'refresh_token',
    }),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Souci(d.error === 'invalid_grant' ? 'a_relier' : 'google', 502);
  return d.access_token;
}
async function drive(jeton: string, url: string, options: RequestInit = {}) {
  const r = await fetch(url, { ...options, headers: { Authorization: 'Bearer ' + jeton, ...(options.headers ?? {}) } });
  const d = await r.json().catch(() => ({}));
  if (r.ok) return d;
  if (r.status === 404) return null;
  const raison = d?.error?.errors?.[0]?.reason ?? '';
  console.error('drive', r.status, raison);
  throw new Souci(raison === 'storageQuotaExceeded' ? 'drive_plein' : raison === 'accessNotConfigured' ? 'drive_eteint' : 'google', 502);
}
const enJson = (corps: unknown, method = 'PATCH') => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(corps),
});
/* verrouillé entre deux nuits : ce qu'Eva y écrirait serait effacé à la mise à jour suivante */
const verrou = (jeton: string, id: string, ferme: boolean) =>
  drive(
    jeton,
    `${DRIVE}/${id}?fields=id`,
    enJson({ contentRestrictions: [ferme ? { readOnly: true, reason: "Mis à jour chaque nuit par l'appli : ne pas écrire ici." } : { readOnly: false }] }),
  );

async function deposer(jeton: string, ancien: Record<string, string> | undefined, nom: string, fichier: Uint8Array, mois: string) {
  const champs = 'fields=id,md5Checksum,size';
  const avant = ancien?.fichier ? await drive(jeton, `${DRIVE}/${ancien.fichier}?fields=id,trashed,headRevisionId,md5Checksum`) : null;
  let f;
  if (avant && !avant.trashed) {
    /* on garde sans limite la dernière version de chaque mois, et toute version modifiée à la main */
    if (ancien!.mois !== mois || avant.md5Checksum !== ancien!.md5)
      await drive(jeton, `${DRIVE}/${avant.id}/revisions/${avant.headRevisionId}`, enJson({ keepForever: true })).catch(() => {});
    await verrou(jeton, avant.id, false).catch(() => {});
    f = await drive(jeton, `${DEPOT}/${avant.id}?uploadType=media&${champs}`, {
      method: 'PATCH',
      headers: { 'Content-Type': TYPE },
      body: fichier,
    });
  } else {
    const b = 'eva-' + crypto.randomUUID();
    f = await drive(jeton, `${DEPOT}?uploadType=multipart&${champs}`, {
      method: 'POST',
      headers: { 'Content-Type': 'multipart/related; boundary=' + b },
      body: new Blob([
        `--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name: nom, mimeType: TYPE })}\r\n--${b}\r\nContent-Type: ${TYPE}\r\n\r\n`,
        fichier,
        `\r\n--${b}--`,
      ]),
    });
  }
  if (!f || +f.size !== fichier.length) throw new Souci('incomplet', 502);
  await verrou(jeton, f.id, true).catch(() => {});
  return f;
}

/* ---------- la mise à jour ---------- */
async function mettreAJour(anneeAvant: boolean) {
  /* juste après minuit, on range la journée qui vient de finir */
  let jour = new Date(Date.now() - 3600e3).toLocaleDateString('sv-SE', { timeZone: 'Asia/Jerusalem' });
  if (anneeAvant) jour = +jour.slice(0, 4) - 1 + '-12-31';
  const annee = +jour.slice(0, 4);
  const [ancien] = await base('excel_fichiers?annee=eq.' + annee);
  /* l'année d'avant : seulement si son fichier existe déjà (une vente corrigée en janvier, par exemple) */
  if (anneeAvant && !ancien?.fichier) return { etat: 'rien' };
  const noter = (x: Record<string, unknown>) =>
    base('excel_fichiers?on_conflict=annee', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify({ annee, vu: new Date().toISOString(), ...x }),
    });
  try {
    const snap = await photographier(jour);
    if (!snap.deps.length) throw new Souci(ancien?.fichier ? 'base_vide' : 'aucune_deposante', 409);
    const lu = { ...snap, date: annee, presentation: PRESENTATION };
    const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(lu)));
    const empreinte = Array.from(new Uint8Array(h), x => x.toString(16).padStart(2, '0')).join('');
    const jeton = await acces();
    if (ancien?.fichier && ancien.empreinte === empreinte) {
      const f = await drive(jeton, `${DRIVE}/${ancien.fichier}?fields=trashed,md5Checksum`);
      if (f && !f.trashed && f.md5Checksum === ancien.md5) {
        await noter({ etat: 'ok', souci: null });
        return { etat: 'pareil' };
      }
    }
    const fichier = await classeurToutesClientes(snap);
    const f = await deposer(jeton, ancien, `Toutes les clientes ${annee} - appli.xlsx`, fichier, jour.slice(0, 7));
    await noter({
      fichier: f.id, md5: f.md5Checksum, empreinte, mois: jour.slice(0, 7), maj: new Date().toISOString(),
      deposantes: snap.deps.length, articles: snap.items.length, etat: 'ok', souci: null,
    });
    return { etat: 'fait', deposantes: snap.deps.length, articles: snap.items.length };
  } catch (e) {
    const code = e instanceof Souci ? e.code : 'autre';
    if (!(e instanceof Souci)) console.error('excel', (e as Error).message);
    await noter({ etat: 'souci', souci: code }).catch(() => {});
    throw e;
  }
}

export async function repondre(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: ENTETES });
  if (req.method !== 'POST') return json({ erreur: 'demande' }, 405);
  try {
    const d = await req.json().catch(() => ({}));
    await autoriser(req, d);
    if (d.action === 'etat')
      return json({ fichiers: await base('excel_fichiers?select=annee,maj,vu,etat,souci,deposantes,articles&order=annee.desc') });
    /* vérification sans Google : fabrique le fichier et donne seulement sa taille */
    if (d.action === 'essai') {
      const s = await photographier(new Date().toISOString().slice(0, 10));
      const x = await classeurToutesClientes(s);
      return json({ deposantes: s.deps.length, articles: s.items.length, octets: x.length, google: !!env('GOOGLE_CLIENT_ID') && !!env('GOOGLE_CLIENT_SECRET') });
    }
    if (d.action === 'maj') return json(await mettreAJour(d.avant === true));
    throw new Souci('demande');
  } catch (e) {
    if (e instanceof Souci) return json({ erreur: e.code }, e.statut);
    console.error('excel', (e as Error).message);
    return json({ erreur: 'autre' }, 500);
  }
}
Deno.serve(repondre);
