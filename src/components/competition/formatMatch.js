// Petits outils d'affichage communs au calendrier et à la fiche match.
// Un match a une date ISO locale (ex. 2026-11-14T15:00:00).
export function dateLongue(iso, locale = 'fr-FR') {
  const d = new Date(iso)
  const jour = d.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' })
  return jour.charAt(0).toUpperCase() + jour.slice(1)
}

export function heureCourte(iso) {
  return iso && iso.length >= 16 ? iso.slice(11, 16) : ''
}

// Résultat du point de vue du club connecté : 'V' | 'N' | 'D', ou null (match à venir
// ou match qui ne concerne pas le club connecté).
export function resultatPourClub(match, clubs) {
  if (match.statut !== 'joue' || !match.score) return null
  const dom = clubs.get(match.domicileId)
  const ext = clubs.get(match.exterieurId)
  if (!dom?.estClubConnecte && !ext?.estClubConnecte) return null
  const nous = dom?.estClubConnecte ? match.score.domicile : match.score.exterieur
  const eux = dom?.estClubConnecte ? match.score.exterieur : match.score.domicile
  return nous > eux ? 'V' : nous < eux ? 'D' : 'N'
}

export function concerneClubConnecte(match, clubs) {
  return !!(clubs.get(match.domicileId)?.estClubConnecte || clubs.get(match.exterieurId)?.estClubConnecte)
}

// Premier match à venir du club connecté, ou null.
export function prochainMatch(journees, clubs) {
  for (const j of journees) {
    for (const m of j.matchs) {
      if (m.statut === 'a_venir' && concerneClubConnecte(m, clubs)) return m
    }
  }
  return null
}
