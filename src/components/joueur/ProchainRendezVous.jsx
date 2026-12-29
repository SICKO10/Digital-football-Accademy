import { useColors } from '../../lib/theme'
import { forme, spacing } from '../../tokens'
import { localeOf } from '../../lib/translations'
import Carte from './Carte'
import TitreSection from './TitreSection'
import AfficheMatch from './AfficheMatch'
import { choisirRendezVous } from '../../lib/rendezVous'

// « Ton prochain rendez-vous » : le bloc de tête de l'Accueil. Il montre le plus
// proche dans le temps entre le prochain match et le prochain entraînement.
//   - une convocation publiée : le match passe toujours en premier (c'est lui qui
//     attend une réponse présent / absent), même si un entraînement est plus proche ;
//   - un match seul, ou le plus proche : l'affiche du match (AfficheMatch), avec la
//     réponse à la convocation, inchangée ;
//   - un entraînement plus proche : une carte courte (jour, heure, lieu, bouton), et
//     une ligne « Ensuite » qui rappelle le match à venir ;
//   - rien : AfficheMatch gère déjà les deux états vides (« Rejoins ton club »,
//     « Aucun match annoncé »).
// Aucune requête : tout vient de ce que le dashboard a déjà chargé.
//   - `match`, `convocation`, `club`, `affilie`, `repConvoc`, `onRepondre`,
//     `onOuvrirEquipe`, `niveau` : voir AfficheMatch ;
//   - `entrainement` : { date, heure, lieu, description } ou null ;
//   - `onOuvrirEntrainement` : ouvre Progresser, Entraînement.

export default function ProchainRendezVous({
  match, convocation, entrainement, club, affilie = false, repConvoc, onRepondre, onOuvrirEquipe,
  onOuvrirEntrainement, niveau = 'standard', isMobile = false, lang = 'fr', style,
}) {
  const colors = useColors()
  const choix = affilie ? choisirRendezVous({ match, entrainement, convocation }) : null

  if (choix !== 'entrainement') {
    return (
      <AfficheMatch
        titre="Ton prochain rendez-vous"
        match={match} convocation={convocation} club={club} affilie={affilie}
        repConvoc={repConvoc} onRepondre={onRepondre} onOuvrirEquipe={onOuvrirEquipe}
        niveau={niveau} isMobile={isMobile} lang={lang} style={style}
      />
    )
  }

  const locale = localeOf(lang)
  const jour = new Date(`${entrainement.date}T12:00:00`).toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' })
  const heure = entrainement.heure ? entrainement.heure.slice(0, 5) : null
  const infos = [
    heure && { cle: 'Heure', valeur: heure },
    entrainement.lieu && { cle: 'Lieu', valeur: entrainement.lieu },
  ].filter(Boolean)
  const jourMatch = match?.date
    ? new Date(`${match.date}T12:00:00`).toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' })
    : null

  return (
    <Carte niveau={niveau} isMobile={isMobile} style={{ borderLeft: `${forme.lisere} solid ${colors.accent.brand}`, ...style }}>
      <TitreSection couleur={colors.accent.green} style={{ margin: 0 }}>Ton prochain rendez-vous · Entraînement</TitreSection>
      <p className="dj-display" style={{ margin: `${spacing.lg} 0 0`, fontSize: isMobile ? 30 : 40, lineHeight: 1.05, textTransform: 'uppercase', color: colors.text.primary }}>
        {jour}
      </p>
      {entrainement.description && (
        <p style={{ margin: `${spacing.md} 0 0`, fontSize: 15, color: colors.text.secondary }}>{entrainement.description}</p>
      )}
      {infos.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: `${spacing.base} ${spacing['3xl']}`, marginTop: spacing.lg }}>
          {infos.map(i => (
            <div key={i.cle} style={{ minWidth: 0 }}>
              <p className="dj-eyebrow" style={{ margin: 0, color: colors.text.faint }}>{i.cle}</p>
              <p className="dj-display" style={{ margin: '2px 0 0', fontSize: isMobile ? 22 : 26, color: colors.text.primary }}>{i.valeur}</p>
            </div>
          ))}
        </div>
      )}
      <button
        onClick={onOuvrirEntrainement}
        className="df-bouton"
        style={{
          marginTop: spacing['2xl'], minHeight: 44, padding: `0 ${spacing['3xl']}`, cursor: 'pointer', fontFamily: 'Barlow, sans-serif',
          fontWeight: 700, fontSize: 16, borderRadius: forme.rayonPastille, border: 'none',
          background: colors.accent.brand, color: colors.accent.onBrand,
        }}
      >
        Voir la séance
      </button>
      {match && jourMatch && (
        <p style={{ margin: `${spacing['2xl']} 0 0`, paddingTop: spacing.lg, borderTop: `1px solid ${colors.border.subtle}`, fontSize: 14, color: colors.text.secondary }}>
          Ensuite : match contre {match.adversaire || 'un adversaire à confirmer'}{match.domicile === false ? ' (à l’extérieur)' : ''}, {jourMatch}{match.heure ? ` à ${match.heure.slice(0, 5)}` : ''}.
        </p>
      )}
    </Carte>
  )
}
