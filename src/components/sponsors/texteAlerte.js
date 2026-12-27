// Phrase affichée pour une alerte sponsor (accueils mobile et ordinateur).
export const texteAlerte = (a) => {
  const nom = a.sponsor.entreprise
  if (a.type === 'expiration') return `Contrat ${nom} : fin dans moins de 30 jours`
  if (a.type === 'retard') return `Paiement en retard : ${nom}`
  if (a.type === 'anniversaire') return `Anniversaire du partenariat avec ${nom} cette semaine`
  if (a.type === 'contrepartie_retard') return `${a.nb} contrepartie${a.nb > 1 ? 's' : ''} en retard : ${nom}`
  if (a.type === 'demande_renouvellement') return `${nom} a demandé un renouvellement`
  return nom
}
