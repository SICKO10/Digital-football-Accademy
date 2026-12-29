// Réduit un poste précis (profiles.poste — 10 valeurs, cf. DashboardJoueur.jsx
// `postes`) à l'une des 4 familles utilisées pour les jeux de stats et le
// profil caractéristique (caracteristiquesParPoste).
export const getPosteFamille = (poste) => {
  if (!poste) return 'Milieu'
  const p = poste.toLowerCase()
  if (p.includes('gardien')) return 'Gardien'
  if (p.includes('défenseur') || p.includes('latéral')) return 'Défenseur'
  if (p.includes('attaquant') || p.includes('ailier')) return 'Attaquant'
  return 'Milieu'
}

// Source unique du poste à AFFICHER. Le poste donné par l'éducateur (fiche
// d'effectif, equipe_joueurs.poste) passe avant celui que le joueur a saisi
// sur son profil (profiles.poste). Jamais de poste inventé : si rien n'est
// renseigné, on rend une chaîne vide (l'écran choisit quoi dire).
// Les valeurs en base ne sont pas modifiées, seul l'affichage change.
export const posteAffiche = (posteEquipe, posteProfil) => {
  const nettoyer = (v) => (typeof v === 'string' ? v.trim() : '')
  return nettoyer(posteEquipe) || nettoyer(posteProfil) || ''
}

// Valeur du menu « Poste » de la Nutrition (gardien, defenseur, milieu,
// attaquant) à partir d'un poste précis. Vide si le poste est inconnu, pour
// ne pas préremplir « milieu » à la place du joueur.
export const posteNutrition = (poste) => {
  if (!poste || !String(poste).trim()) return ''
  return getPosteFamille(poste).toLowerCase().replace('é', 'e')
}
