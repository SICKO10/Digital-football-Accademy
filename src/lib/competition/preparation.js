// « Préparer ce match » : transforme un match à venir de la poule en valeurs de départ
// pour la causerie d'avant-match. Fonction pure : elle ne lit que la poule reçue.
// Les clés de l'objet renvoyé sont celles du formulaire de CauserieAvantMatch.
import { calculerStatsPoule, historiqueConfrontations } from './calculs.js'

const MOT_RESULTAT = { V: 'victoire', N: 'nul', D: 'défaite' }
const LIBELLE_FORME = { V: 'V', N: 'N', D: 'D' }

function phraseForme(nom, forme) {
  if (!forme?.length) return ''
  const compte = (r) => forme.filter(x => x === r).length
  const morceaux = ['V', 'N', 'D']
    .map(r => [r, compte(r)])
    .filter(([, n]) => n > 0)
    .map(([r, n]) => `${n} ${MOT_RESULTAT[r]}${n > 1 ? 's' : ''}`)
  return `Forme de ${nom} sur ses ${forme.length} derniers matchs : ${morceaux.join(', ')} (${forme.map(r => LIBELLE_FORME[r]).join(' ')}, du plus ancien au plus récent).`
}

// Renvoie null si le match ne concerne pas le club connecté ou n'est pas à venir.
export function preparationPourMatch(poule, match) {
  if (!poule || !match || match.statut !== 'a_venir') return null
  const moiId = poule.clubConnecteId
  if (match.domicileId !== moiId && match.exterieurId !== moiId) return null
  const domicile = match.domicileId === moiId
  const adversaireId = domicile ? match.exterieurId : match.domicileId
  const adversaire = poule.clubs.find(c => c.id === adversaireId)
  if (!adversaire) return null

  const prep = {
    adversaire: adversaire.nom,
    adversaireCouleurs: adversaire.couleurs || null,
    date_match: String(match.date).slice(0, 10),
    heure_match: String(match.date).slice(11, 16),
    domicile_exterieur: domicile ? 'domicile' : 'exterieur',
    type_match: 'championnat',
  }

  if (poule.avecClassement) {
    const stats = calculerStatsPoule(poule)
    const eux = stats.find(s => s.clubId === adversaireId)
    const nous = stats.find(s => s.clubId === moiId)
    if (nous) Object.assign(prep, { notre_classement: nous.rang, notre_points: nous.points, notre_buts_pour: nous.BP, notre_buts_contre: nous.BC })
    if (eux) {
      Object.assign(prep, { adversaire_classement: eux.rang, adversaire_points: eux.points, adversaire_buts_pour: eux.BP, adversaire_buts_contre: eux.BC })
      prep.forme = phraseForme(eux.nom, eux.forme)
    }
    const aller = historiqueConfrontations(poule, moiId, adversaireId).joues[0]
    if (aller) {
      const res = aller.butsA > aller.butsB ? 'Victoire' : aller.butsA < aller.butsB ? 'Défaite' : 'Nul'
      prep.match_aller_resultat = `${res} ${aller.butsA}-${aller.butsB}`
    }
  }
  return prep
}
