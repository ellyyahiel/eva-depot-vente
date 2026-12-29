/*
 * outils.js
 * Petits outils utilisés partout : chercher un élément de la page, échapper le texte, formater les dates et les montants en shekels.
 */

/* ---------- utilitaires ---------- */
const $ = s => document.querySelector(s);
const echapperHtml = v =>
  String(v ?? '').replace(
    /[&<>"']/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
/* « de Caroline », « d'Alexandra », « d'Hélène » : prêt à écrire dans la page (29 déc.) */
const dePrenom = prenom =>
  (/^([aeiouàâäéèêëîïôöùûü]|y(?![aeiouéèëïö])|h[eéèo])/i.test(String(prenom ?? '').trim()) ? "d'" : 'de ') + echapperHtml(prenom);
const nouvelId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const deuxChiffres = n => String(n).padStart(2, '0');
const aujourdhui = () => {
  const d = new Date();
  return d.getFullYear() + '-' + deuxChiffres(d.getMonth() + 1) + '-' + deuxChiffres(d.getDate());
};
const NOMS_MOIS = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
];
const MOIS_COURTS = [
  'janv.',
  'févr.',
  'mars',
  'avr.',
  'mai',
  'juin',
  'juil.',
  'août',
  'sept.',
  'oct.',
  'nov.',
  'déc.',
];
const dateCourte = iso => {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  return +d + ' ' + MOIS_COURTS[+m - 1];
};
const formatShekels = n => Math.round(n).toLocaleString('fr-FR').replace(/\s/g, ' ') + ' ₪';
const normaliser = s =>
  String(s || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
const normaliserCode = s => {
  const m = String(s)
    .toUpperCase()
    .replace(/\s+/g, '')
    .match(/^(\d*[A-Z]+)0*(\d+)$/);
  return m ? m[1] + m[2] : String(s).toUpperCase().replace(/\s+/g, '');
};
