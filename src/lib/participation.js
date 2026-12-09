// Un joueur a "joué" un match s'il a des minutes OU si l'éducateur a coché
// « a participé » (cas où il ne compte pas les minutes, ou joueur sélectionné
// mais non entré). Colonne stats_match.a_participe (cf. supabase_a_participe.sql).
export const aJoue = (s) => (Number(s?.minutes) || 0) > 0 || s?.a_participe === true
