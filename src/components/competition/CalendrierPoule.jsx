import { useColors } from '../../lib/theme'
import { styleCarte, styleEtiquette, styleBoutonPrincipal } from '../../lib/identite'
import { police } from '../../tokens'
import PastilleResultat from '../identite/PastilleResultat'
import EcussonGenere from './EcussonGenere'
import ProchainMatch from './ProchainMatch'
import { dateLongue, heureCourte, resultatPourClub, concerneClubConnecte, prochainMatch } from './formatMatch'

// Calendrier d'une poule, journée par journée. La journée affichée vit dans le parent
// (EspaceCompetition) : fermer une fiche match ramène sur la même journée.
export default function CalendrierPoule({ poule, journees, journee, onChangerJournee, onOuvrirMatch, onPreparer = null }) {
  const colors = useColors()
  const carte = styleCarte(colors)
  const clubs = new Map(poule.clubs.map(c => [c.id, c]))
  const courante = journees.find(j => j.numero === journee) || journees[0]
  const prochain = prochainMatch(journees, clubs)
  const index = journees.findIndex(j => j.numero === courante.numero)
  const mot = poule.avecClassement ? 'Journée' : 'Plateau'
  const bouton = (actif) => ({
    fontFamily: police.texte, fontSize: '14px', fontWeight: 600, padding: '8px 12px', minHeight: '40px',
    borderRadius: '6px', border: `1px solid ${colors.border.strong}`, background: 'transparent',
    color: actif ? colors.text.primary : colors.text.dim, cursor: actif ? 'pointer' : 'not-allowed', opacity: actif ? 1 : 0.5,
  })

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {prochain && <ProchainMatch match={prochain} clubs={clubs} mot={mot} onOuvrir={() => onOuvrirMatch(prochain.id)} />}
      {prochain && onPreparer && (
        <button type="button" className="df-bouton" style={{ ...styleBoutonPrincipal(colors), alignSelf: 'flex-start' }} onClick={() => onPreparer(prochain)}>Préparer ce match</button>
      )}

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
        <button type="button" style={bouton(index > 0)} disabled={index <= 0}
          onClick={() => onChangerJournee(journees[index - 1].numero)} aria-label={`${mot} précédente`}>Précédente</button>
        <div style={{ textAlign: 'center', minWidth: 0 }} aria-live="polite">
          <p style={{ margin: 0, fontFamily: police.titre, fontWeight: 700, fontSize: '20px', color: colors.text.primary }}>{mot} {courante.numero}</p>
          <p style={{ ...styleEtiquette(colors), margin: '2px 0 0', fontSize: '11px' }}>
            sur {journees.length}{courante.numero === prochain?.journee ? ' · à venir' : ''}
          </p>
        </div>
        <button type="button" style={bouton(index < journees.length - 1)} disabled={index >= journees.length - 1}
          onClick={() => onChangerJournee(journees[index + 1].numero)} aria-label={`${mot} suivante`}>Suivante</button>
      </div>

      <div style={{ ...carte, padding: 0, overflow: 'hidden' }}>
        <p style={{ margin: 0, padding: '10px 14px', fontFamily: police.texte, fontSize: '13px', color: colors.text.dim, borderBottom: `1px solid ${colors.border.subtle}` }}>
          {dateLongue(courante.date)}
        </p>
        {courante.matchs.map(m => {
          const d = clubs.get(m.domicileId); const e = clubs.get(m.exterieurId)
          const nous = concerneClubConnecte(m, clubs)
          const res = resultatPourClub(m, clubs)
          const joue = m.statut === 'joue'
          return (
            <button key={m.id} type="button" onClick={() => onOuvrirMatch(m.id)}
              aria-label={`${d?.nom} contre ${e?.nom}, ouvrir la fiche du match`}
              style={{ display: 'flex', alignItems: 'center', gap: '8px', width: '100%', padding: '10px 14px', border: 'none', borderTop: `1px solid ${colors.border.subtle}`, background: nous ? colors.accent.blue + '22' : 'transparent', cursor: 'pointer', textAlign: 'left', font: 'inherit', color: colors.text.primary, minHeight: '56px' }}>
              <span style={{ width: '22px', flexShrink: 0 }}>{res && <PastilleResultat resultat={res} taille={22} />}</span>
              <span style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '8px', fontFamily: police.texte, fontSize: '14px', fontWeight: d?.estClubConnecte ? 700 : 500, textAlign: 'right' }}>
                <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{d?.nom}</span>
                <EcussonGenere nom={d?.nom} couleurs={d?.couleurs} logoUrl={d?.logoUrl} taille={24} />
              </span>
              <span style={{ minWidth: '64px', textAlign: 'center', fontFamily: police.titre, fontWeight: 700, fontSize: joue ? '18px' : '14px', fontVariantNumeric: 'tabular-nums', color: joue ? colors.text.primary : colors.text.dim, whiteSpace: 'nowrap' }}>
                {joue ? `${m.score.domicile} - ${m.score.exterieur}` : heureCourte(m.date)}
              </span>
              <span style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: '8px', fontFamily: police.texte, fontSize: '14px', fontWeight: e?.estClubConnecte ? 700 : 500 }}>
                <EcussonGenere nom={e?.nom} couleurs={e?.couleurs} logoUrl={e?.logoUrl} taille={24} />
                <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{e?.nom}</span>
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
