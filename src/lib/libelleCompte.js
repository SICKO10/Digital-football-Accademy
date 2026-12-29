// Libellé lisible du type de compte, pour le menu et les écrans (PLAN-dashboard-joueur.md, lot 1).
// Remplace l'affichage brut de la valeur technique (ex. « JOUEUR_PRO »).
const LIBELLES = {
  joueur_starter: 'Joueur · Starter',
  starter: 'Joueur · Starter',
  joueur_pro: 'Joueur · Pro',
  educateur: 'Éducateur',
  club: 'Club',
  scout: 'Recruteur',
  sponsor: 'Sponsor',
  fan: 'Supporter',
}

export function libelleCompte(plan) {
  if (!plan) return ''
  if (LIBELLES[plan]) return LIBELLES[plan]
  // Valeur inconnue : on la rend au moins lisible (« mon_plan » devient « Mon plan »).
  const texte = String(plan).replace(/_/g, ' ').trim()
  return texte.charAt(0).toUpperCase() + texte.slice(1)
}
