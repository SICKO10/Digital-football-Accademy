// Constantes de la navigation mobile Finance > Sponsors.

export const ENTREES = [
  { id: 'dashboard', label: 'Accueil' },
  { id: 'sponsors', label: 'Sponsors' },
  { id: 'prospects', label: 'Prospects' },
  { id: 'plus', label: 'Plus' },
]

// Rubriques rangées dans « Plus » (vue GestionSponsors -> libellé).
export const RUBRIQUES_PLUS = [
  { id: 'niveaux', label: 'Niveaux' },
  { id: 'offres', label: 'Offres' },
  { id: 'valorisation', label: 'Valorisation' },
  { id: 'stats', label: 'Statistiques' },
  { id: 'contreparties', label: 'Contreparties' },
]

// Quelle entrée de la barre est active pour une vue donnée.
export const entreeActive = (vue) => (['dashboard', 'sponsors', 'prospects'].includes(vue) ? vue : 'plus')

// 2026-2027 -> 2026-27
export const saisonCourte = (s) => (/^\d{4}-\d{4}$/.test(s) ? `${s.slice(0, 5)}${s.slice(7)}` : s)

