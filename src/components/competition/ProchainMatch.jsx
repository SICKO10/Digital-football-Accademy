import { useColors } from '../../lib/theme'
import { styleCarteLiseree, styleEtiquette, couleurCraie } from '../../lib/identite'
import { police } from '../../tokens'
import { useIsMobileOrTablet } from '../../hooks/useIsMobileOrTablet'
import EtiquetteStatut from '../identite/EtiquetteStatut'
import EcussonGenere from './EcussonGenere'
import { heureCourte } from './formatMatch'

// Prochain match du club connecté, en tête du calendrier. Même langage visuel que
// CarteMatchAVenir (pavé date, liseré du club) mais les écussons viennent de la poule :
// CarteMatchAVenir attend une adresse d'image pour l'adversaire, que la source n'a pas.
export default function ProchainMatch({ match, clubs, mot = 'Journée', onOuvrir }) {
  const colors = useColors()
  const mobile = useIsMobileOrTablet()
  const dom = clubs.get(match.domicileId)
  const ext = clubs.get(match.exterieurId)
  const adversaire = dom?.estClubConnecte ? ext : dom
  const date = new Date(match.date)
  const aujourdhui = new Date(); aujourdhui.setHours(12, 0, 0, 0)
  const midi = new Date(date); midi.setHours(12, 0, 0, 0)
  const jours = Math.round((midi - aujourdhui) / 86400000)
  const echeance = jours <= 0 ? "Aujourd'hui" : jours === 1 ? 'Demain' : jours <= 7 ? `Dans ${jours} jours` : `J-${jours}`
  const craie = `1px solid ${couleurCraie(colors)}`
  const taille = mobile ? 30 : 38

  return (
    <button type="button" onClick={onOuvrir} aria-label={`Ouvrir la fiche du match contre ${adversaire?.nom}`}
      style={{ ...styleCarteLiseree(colors), padding: mobile ? '12px' : '16px 18px', paddingLeft: mobile ? '15px' : '21px', textAlign: 'left', cursor: 'pointer', width: '100%', font: 'inherit', color: 'inherit' }}>
      <p style={{ ...styleEtiquette(colors), margin: '0 0 10px', fontSize: '11px' }}>Prochain match</p>
      <div style={{ display: 'flex', alignItems: 'center', gap: mobile ? '12px' : '18px' }}>
        <div style={{ width: mobile ? '54px' : '64px', textAlign: 'center', border: craie, borderRadius: '4px', overflow: 'hidden', flexShrink: 0 }}>
          <p style={{ margin: 0, padding: '3px 0', ...styleEtiquette(colors), fontSize: '11px', color: colors.accent.onBrand, background: colors.accent.brand }}>
            {date.toLocaleDateString('fr-FR', { weekday: 'short' }).replace('.', '')}
          </p>
          <p style={{ margin: 0, padding: '5px 0 0', fontFamily: police.titre, fontWeight: 700, fontSize: mobile ? '24px' : '28px', lineHeight: 1, fontVariantNumeric: 'tabular-nums', color: colors.text.primary }}>{date.getDate()}</p>
          <p style={{ ...styleEtiquette(colors), margin: 0, padding: '2px 0 4px', fontSize: '11px' }}>{date.toLocaleDateString('fr-FR', { month: 'short' }).replace('.', '')}</p>
          <p style={{ margin: 0, padding: '3px 0', fontFamily: police.titre, fontSize: '15px', fontWeight: 600, borderTop: craie, fontVariantNumeric: 'tabular-nums', color: colors.text.primary }}>{heureCourte(match.date)}</p>
        </div>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: mobile ? '8px' : '12px', minWidth: 0 }}>
            <EcussonGenere nom={(dom?.estClubConnecte ? dom : ext)?.nom} couleurs={(dom?.estClubConnecte ? dom : ext)?.couleurs} logoUrl={(dom?.estClubConnecte ? dom : ext)?.logoUrl} taille={taille} />
            <span style={{ fontFamily: police.texte, fontSize: '13px', fontWeight: 600, color: colors.text.dim, flexShrink: 0 }}>vs</span>
            <EcussonGenere nom={adversaire?.nom} couleurs={adversaire?.couleurs} taille={taille} />
            <span style={{ fontFamily: police.titre, fontWeight: 700, fontSize: mobile ? '18px' : '22px', lineHeight: 1.1, textTransform: 'uppercase', letterSpacing: '0.02em', color: colors.text.primary, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}>
              {adversaire?.nom}
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', marginTop: '8px' }}>
            <EtiquetteStatut couleur={colors.accent.brand}>{echeance}</EtiquetteStatut>
            <EtiquetteStatut couleur={match.lieu.domicile ? colors.accent.success : colors.text.dim}>{match.lieu.domicile ? 'Domicile' : 'Extérieur'}</EtiquetteStatut>
            <span style={{ fontFamily: police.texte, fontSize: '13px', color: colors.text.secondary }}>{mot} {match.journee} · {match.lieu.nom}</span>
          </div>
        </div>
      </div>
    </button>
  )
}
