/*
 * Fonction « emails » (Supabase Edge Function) : envoie les récapitulatifs avec le compte Google d'Eva.
 *
 * - Droits demandés à Google : « envoyer » (impossible de lire la boîte d'Eva) et « les fichiers créés par
 *   l'appli » dans le Drive (impossible de voir ses autres fichiers), pour la fonction « excel ».
 * - Les clés Google sont dans les « Secrets » de Supabase, jamais dans ce dossier.
 * - Il faut être connecté à l'appli avec une adresse autorisée (tableau « autorisees »).
 * - L'appli donne le numéro de la déposante, jamais une adresse : l'adresse est lue ici, dans la base.
 * - Maximum MAX_PAR_JOUR e-mails par 24 heures.
 *
 * La vérification automatique du jeton doit être désactivée pour cette fonction (« Verify JWT » : non) :
 * Google y revient sans jeton. La vérification est faite ici, par personneConnectee().
 */
const env = (n: string) => Deno.env.get(n) ?? '';
const BASE = env('SUPABASE_URL');
const CLE = env('SUPABASE_SERVICE_ROLE_KEY');
const GOOGLE_ID = env('GOOGLE_CLIENT_ID');
const GOOGLE_SECRET = env('GOOGLE_CLIENT_SECRET');
const EXPEDITEUR = (env('EXPEDITEUR') || 'eva@circular-luxury.com').toLowerCase();
const APPLI = env('APPLI') || 'https://ellyyahiel.github.io/eva-depot-vente/';
const RETOUR = BASE + '/functions/v1/emails';
const MAX_PAR_JOUR = 150;
/* drive.file : seulement les fichiers créés par l'appli (pour la fonction « excel ») */
const DROITS = 'openid email https://www.googleapis.com/auth/gmail.send https://www.googleapis.com/auth/drive.file';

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
  if (r.status === 409) throw new Souci('en_cours', 409);
  if (!r.ok) {
    console.error('base', r.status, chemin.split('?')[0]);
    throw new Souci('base', 500);
  }
  return texte ? JSON.parse(texte) : [];
}
const q = encodeURIComponent;

async function personneConnectee(req: Request): Promise<string> {
  const jeton = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!jeton) throw new Souci('connexion', 401);
  const r = await fetch(BASE + '/auth/v1/user', { headers: { apikey: CLE, Authorization: 'Bearer ' + jeton } });
  if (!r.ok) throw new Souci('connexion', 401);
  const email = String((await r.json()).email ?? '').toLowerCase();
  if (!email || !(await base('autorisees?select=email&email=eq.' + q(email))).length) throw new Souci('connexion', 401);
  return email;
}

/* ---------- Google ---------- */
async function jetonGoogle(params: Record<string, string>) {
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: GOOGLE_ID, client_secret: GOOGLE_SECRET, ...params }),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) {
    console.error('google jeton', r.status, d.error);
    throw new Souci(d.error === 'invalid_grant' ? 'a_relier' : 'google', 502);
  }
  return d;
}
const compte = async () => (await base('emails_compte?select=adresse,jeton&id=eq.1'))[0];

async function relier(qui: string) {
  const code = crypto.randomUUID() + crypto.randomUUID();
  await base('emails_liens?cree=lt.' + q(new Date(Date.now() - 3600e3).toISOString()), { method: 'DELETE' });
  await base('emails_liens', { method: 'POST', body: JSON.stringify({ code, qui }) });
  const url =
    'https://accounts.google.com/o/oauth2/v2/auth?' +
    new URLSearchParams({
      client_id: GOOGLE_ID,
      redirect_uri: RETOUR,
      response_type: 'code',
      scope: DROITS,
      access_type: 'offline',
      prompt: 'consent',
      login_hint: EXPEDITEUR,
      state: code,
    });
  return { url };
}

/* Google ramène ici après « Autoriser » */
async function retourGoogle(u: URL): Promise<Response> {
  const fini = (r: string) => Response.redirect(APPLI + 'gmail.html?r=' + r, 302);
  try {
    const state = u.searchParams.get('state') ?? '';
    const code = u.searchParams.get('code');
    /* le lien ne sert qu'une fois, pendant 15 minutes */
    const [lien] = state ? await base('emails_liens?code=eq.' + q(state), { method: 'DELETE' }) : [];
    if (!lien || Date.now() - Date.parse(lien.cree) > 15 * 60e3) return fini('expire');
    if (!code) return fini('refus');
    const d = await jetonGoogle({ code, grant_type: 'authorization_code', redirect_uri: RETOUR });
    if (!String(d.scope ?? '').includes('gmail.send') || !d.refresh_token) return fini('droit');
    const r = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: { Authorization: 'Bearer ' + d.access_token },
    });
    const adresse = String((await r.json()).email ?? '').toLowerCase();
    if (adresse !== EXPEDITEUR) return fini('compte');
    await base('emails_compte?on_conflict=id', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify({ id: 1, adresse, jeton: d.refresh_token, droits: String(d.scope), maj: new Date().toISOString() }),
    });
    return fini('ok');
  } catch (e) {
    console.error('retour', (e as Error).message);
    return fini('souci');
  }
}

/* ---------- l'e-mail ---------- */
const enBase64 = (t: string) => {
  const o = new TextEncoder().encode(t);
  let s = '';
  for (let i = 0; i < o.length; i += 8192) s += String.fromCharCode(...o.subarray(i, i + 8192));
  return btoa(s);
};
const enLignes = (t: string) => enBase64(t).replace(/.{76}/g, '$&\r\n');
/* un titre avec des accents ou de l'hébreu, coupé en petits morceaux comme le demande la norme */
const entete = (t: string) => {
  const morceaux: string[] = [];
  let m = '';
  for (const c of t.replace(/[\r\n]+/g, ' ')) {
    if (new TextEncoder().encode(m + c).length > 42) {
      morceaux.push(m);
      m = '';
    }
    m += c;
  }
  morceaux.push(m);
  return morceaux.map(x => '=?UTF-8?B?' + enBase64(x) + '?=').join('\r\n ');
};
export function composer(de: string, a: string, objet: string, html: string, texte: string) {
  const b = 'eva-' + crypto.randomUUID();
  return [
    `From: ${entete('Eva Circular Luxury')} <${de}>`,
    `To: <${a}>`,
    `Subject: ${entete(objet)}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/alternative; boundary="${b}"`,
    '',
    `--${b}`,
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    enLignes(texte),
    `--${b}`,
    'Content-Type: text/html; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    enLignes(html),
    `--${b}--`,
    '',
  ].join('\r\n');
}

async function envoyer(d: Record<string, unknown>, qui: string) {
  const id = String(d.id ?? ''),
    mois = String(d.mois ?? ''),
    objet = String(d.objet ?? ''),
    html = String(d.html ?? ''),
    texte = String(d.texte ?? '');
  if (!id || !/^\d{4}-\d{2}$/.test(mois) || !objet || objet.length > 300 || !html || html.length > 300000 || texte.length > 100000)
    throw new Souci('demande');

  const [fiche] = await base('elements?select=contenu&sorte=eq.deps&supprime=is.false&id=eq.' + q(id));
  if (!fiche?.contenu) throw new Souci('inconnue', 422);
  const adresse = String(fiche.contenu.email ?? '').trim();
  if (!/^[^\s@<>,;:"()\\]+@[^\s@<>,;:"()\\]+\.[^\s@<>,;:"()\\]+$/.test(adresse)) throw new Souci('adresse', 422);

  const c = await compte();
  if (!c) throw new Souci('a_relier', 409);

  const cible = `deposante=eq.${q(id)}&mois=eq.${mois}`;
  /* un envoi coupé en plein milieu : on ne sait pas s'il est parti */
  await base(`emails_envois?${cible}&statut=eq.en_cours&quand=lt.${q(new Date(Date.now() - 5 * 60e3).toISOString())}`, {
    method: 'PATCH',
    body: JSON.stringify({ statut: 'incertain' }),
  });
  if (d.encore !== true) {
    const [fait] = await base(`emails_envois?select=quand&${cible}&statut=eq.envoye&order=quand.desc&limit=1`);
    if (fait) return { ok: true, deja: true, date: String(fait.quand).slice(0, 10) };
  }
  const depuis = new Date(Date.now() - 24 * 3600e3).toISOString();
  const jour = await base(`emails_envois?select=id&statut=neq.rate&quand=gte.${q(depuis)}&limit=${MAX_PAR_JOUR}`);
  if (jour.length >= MAX_PAR_JOUR) throw new Souci('limite', 429);

  const acces = (await jetonGoogle({ refresh_token: c.jeton, grant_type: 'refresh_token' })).access_token;
  /* la base refuse deux envois en même temps pour la même personne et le même mois */
  const [ligne] = await base('emails_envois', {
    method: 'POST',
    body: JSON.stringify({ deposante: id, mois, adresse, qui, statut: 'en_cours' }),
  });
  const noter = (statut: string) =>
    base('emails_envois?id=eq.' + ligne.id, { method: 'PATCH', body: JSON.stringify({ statut }) });

  let r: Response;
  try {
    r = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + acces, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        raw: btoa(composer(c.adresse, adresse, objet, html, texte)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
      }),
    });
  } catch (_) {
    await noter('incertain').catch(() => {});
    throw new Souci('incertain', 502);
  }
  await r.body?.cancel();
  if (!r.ok) {
    console.error('gmail', r.status);
    await noter(r.status >= 500 ? 'incertain' : 'rate').catch(() => {});
    throw new Souci(r.status === 429 ? 'limite' : r.status >= 500 ? 'incertain' : 'google', 502);
  }
  await noter('envoye').catch(() => {}); /* il est parti : ne jamais annoncer un échec ici */
  return { ok: true, date: new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Jerusalem' }) };
}

export async function repondre(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: ENTETES });
  if (req.method === 'GET') return retourGoogle(new URL(req.url));
  if (req.method !== 'POST') return json({ erreur: 'demande' }, 405);
  try {
    const qui = await personneConnectee(req);
    if (!GOOGLE_ID || !GOOGLE_SECRET) throw new Souci('pas_pret', 503);
    const d = await req.json().catch(() => ({}));
    if (d.action === 'etat') return json({ adresse: (await compte())?.adresse ?? '' });
    if (d.action === 'relier') return json(await relier(qui));
    if (d.action === 'envoyer') return json(await envoyer(d, qui));
    throw new Souci('demande');
  } catch (e) {
    if (e instanceof Souci) return json({ erreur: e.code }, e.statut);
    console.error('emails', (e as Error).message);
    return json({ erreur: 'autre' }, 500);
  }
}
Deno.serve(repondre);
