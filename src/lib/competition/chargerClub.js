// Charge, pour chaque équipe d'un club, sa poule complète et son classement,
// au format attendu par agregerClub (bilanClub.js). Équipe sans catégorie
// reconnue ou sans poule : ignorée. Une erreur sur une équipe ne bloque pas les autres.
import { getCompetitionsEquipe, getClassement, getCalendrier } from './index.js'
import { categorieDepuisNomEquipe } from './categorie.js'

export async function chargerEntreesClub(equipes, club) {
  const sorties = await Promise.all((equipes || []).map(async (e) => {
    const categorie = categorieDepuisNomEquipe(e.nom)
    if (!categorie) return null
    try {
      const competitions = await getCompetitionsEquipe({ id: e.id, nom: e.nom, categorie, clubId: club?.id || 'mon-club', club: club || {} })
      const poule = competitions[0]?.phases?.[0]?.poules?.[0]
      if (!poule) return null
      const [classement, calendrier] = await Promise.all([getClassement(poule.id), getCalendrier(poule.id)])
      return { equipe: { id: e.id, nom: e.nom }, categorie, poule: { ...classement.poule, journees: calendrier.journees }, lignes: classement.lignes }
    } catch (err) {
      console.error('Bilan club compétition (exemple) :', err)
      return null
    }
  }))
  return sorties.filter(Boolean)
}
