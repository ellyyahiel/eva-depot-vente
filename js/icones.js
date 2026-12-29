/*
 * icones.js
 * Les icônes de l'appli (dessins SVG). Toutes de la même famille : trait brun fin (1,6), bouts arrondis, grille de 24.
 */

const ICONES = {
  eye: '<svg class="i" viewBox="0 0 24 24"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  eyeoff:
    '<svg class="i" viewBox="0 0 24 24"><path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3 3.9M6.6 6.6C3.8 8.4 2 12 2 12s3.5 7 10 7a9.6 9.6 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>',
  print:
    '<svg class="i" viewBox="0 0 24 24"><path d="M6 9V3h12v6M6 18H4v-7h16v7h-2"/><rect x="6" y="14" width="12" height="7"/></svg>',
  cam: '<svg class="i" viewBox="0 0 24 24"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
  x: '<svg class="i" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  search:
    '<svg class="i" viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>',
  chev: '<svg class="i" viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg>',
  grid: '<svg class="i" viewBox="0 0 24 24"><rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/></svg>',
  list: '<svg class="i" viewBox="0 0 24 24"><rect x="4" y="5" width="4" height="4" rx="1"/><rect x="4" y="15" width="4" height="4" rx="1"/><path d="M11 7h9M11 17h9"/></svg>',
  cal: '<svg class="i" viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="15"/><path d="M4 10h16M9 3v4M15 3v4"/></svg>',
  dl: '<svg class="i" viewBox="0 0 24 24"><path d="M12 4v10M8 10l4 4 4-4M4 17v3h16v-3"/></svg>',
  xlf: '<svg class="i" viewBox="0 0 24 24"><path d="M14 3H6v18h12V7z"/><path d="M14 3v4h4M8 11h8M8 14.5h8M8 18h8M11.5 11v7"/></svg>',
  aa: '<svg class="i" viewBox="0 0 24 24"><path d="M3 18l4-11 4 11M4.5 14h5M14 18l3-7 3 7M15 16h4"/></svg>',
  mail: '<svg class="i" viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="13"/><path d="M3 7l9 6 9-6"/></svg>',
  undo: '<svg class="i" viewBox="0 0 24 24"><path d="M4 12a8 8 0 1 0 2.5-5.8M4 4v4h4"/></svg>',
  importer:
    '<svg class="i" viewBox="0 0 24 24"><path d="M12 15V5M8 9l4-4 4 4M4 17v3h16v-3"/></svg>',
  compte:
    '<svg class="i" viewBox="0 0 24 24"><circle cx="12" cy="8.5" r="3.5"/><path d="M5 20c0-3.9 3.1-7 7-7s7 3.1 7 7"/></svg>',
  cadenas:
    '<svg class="i" viewBox="0 0 24 24"><path d="M5 10h14v10H5zM8 10V7a4 4 0 0 1 8 0v3"/></svg>',
  sortie: '<svg class="i" viewBox="0 0 24 24"><path d="M14 4H5v16h9M10 12h10M17 9l3 3-3 3"/></svg>',
  corbeille:
    '<svg class="i" viewBox="0 0 24 24"><path d="M4 7h16M9.5 7V5.2c0-.66.54-1.2 1.2-1.2h2.6c.66 0 1.2.54 1.2 1.2V7M6.2 7l.85 11.6c.06.8.73 1.4 1.53 1.4h6.84c.8 0 1.47-.6 1.53-1.4L17.8 7M10 11v5.5M14 11v5.5"/></svg>',
  chr: '<svg class="i chr" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>',
};
