// Règle de « Ton prochain rendez-vous » (Accueil joueur) : lequel montrer en premier entre le
// prochain match et le prochain entraînement. Fichier sans React, pour être testé seul.

// Date et heure sous forme comparable (AAAA-MM-JJTHH:MM). Sans heure : fin de journée,
// pour qu'un événement « toute la journée » ne passe pas avant un autre le même jour.
export const momentDe = (evt) => (evt?.date ? `${evt.date}T${(evt.heure || '23:59').slice(0, 5)}` : null)

// 'match' ou 'entrainement' : lequel montrer en premier. null s'il n'y a ni l'un ni l'autre.
// Une convocation publiée met toujours le match en tête (c'est lui qui attend une réponse).
export const choisirRendezVous = ({ match, entrainement, convocation }) => {
  if (match && convocation) return 'match'
  const mMatch = momentDe(match)
  const mEnt = momentDe(entrainement)
  if (mMatch && mEnt) return mEnt < mMatch ? 'entrainement' : 'match'
  if (mEnt) return 'entrainement'
  if (mMatch) return 'match'
  return null
}
