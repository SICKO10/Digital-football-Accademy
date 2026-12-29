// Règle unique de rattachement d'un joueur ou d'un match à une équipe du club
// (Catégories & Équipes et Stat équipe doivent compter la même chose).

// Joueur : club_categorie_id en priorité. Sinon, repli d'affichage par le texte
// libre « categorie » de sa fiche, parmi les équipes de SON éducateur : l'équipe A
// par défaut, ou la seule équipe portant ce nom. Retourne l'id de l'équipe ou null.
export function equipeDuJoueur(joueur, categories) {
  if (joueur.club_categorie_id) return joueur.club_categorie_id
  if (!joueur.categorie) return null
  const nom = joueur.categorie.trim().toLowerCase()
  const candidats = (categories || []).filter(c => c.educateur_id === joueur.educateur_id && (c.nom || '').toLowerCase() === nom)
  const cible = candidats.find(c => c.equipe === 'A') || (candidats.length === 1 ? candidats[0] : null)
  return cible?.id || null
}

// Match : club_categorie_id en priorité. Sinon, repli seulement si l'éducateur
// n'a qu'une seule équipe (rien à deviner dans ce cas). Retourne l'id ou null.
export function equipeDuMatch(match, categories) {
  if (match.club_categorie_id) return match.club_categorie_id
  const candidats = (categories || []).filter(c => c.educateur_id === match.educateur_id)
  return candidats.length === 1 ? candidats[0].id : null
}
