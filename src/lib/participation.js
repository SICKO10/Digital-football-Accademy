// Un joueur a "joué" un match s'il a des minutes OU si l'éducateur a coché
// « a participé » (cas où il ne compte pas les minutes, ou joueur sélectionné
// mais non entré). Colonne stats_match.a_participe (cf. supabase_a_participe.sql).
export const aJoue = (s) => (Number(s?.minutes) || 0) > 0 || s?.a_participe === true

// Un score est connu dès qu'un nombre est saisi, 0 compris.
export const scoreConnu = (v) => v !== null && v !== undefined && v !== '' && !Number.isNaN(Number(v))

// Clean sheet automatique : l'équipe n'a encaissé aucun but (victoire ou nul
// 0-0), et le joueur a participé au match. L'éducateur peut corriger à la main
// (cs_manuel, non enregistré en base : vaut pour la saisie en cours). Sans
// score connu, la valeur déjà enregistrée est gardée.
export const cleanSheetEffectif = (s, scoreEux) => {
  if (!aJoue(s)) return false
  if (s?.cs_manuel) return !!s.clean_sheet
  if (scoreConnu(scoreEux)) return Number(scoreEux) === 0
  return !!s?.clean_sheet
}
