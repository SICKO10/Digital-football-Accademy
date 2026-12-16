import { useColors } from '../../lib/theme'
import { styleCarte, CLASSE_CLIQUABLE } from '../../lib/identite'
import { police } from '../../tokens'
import { formatDate, STATUTS_CONTRAT, couleurClub } from './formatSponsor'
import { Logo, Pastille } from './PetitsElements'

// Une carte par club, comme sur l'accueil. Le clic ouvre la fiche (saison en cours, ou la plus récente).
function MesClubs({ clubs, onOuvrir }) {
  const colors = useColors()
  if (!clubs.length) {
    return (
      <div style={{ ...styleCarte(colors), textAlign: 'center', padding: '28px 20px' }}>
        <p style={{ margin: '0 0 8px', fontFamily: police.texte, fontSize: '16px', fontWeight: 700 }}>Aucun club ne vous a encore invité</p>
        <p style={{ margin: 0, fontFamily: police.texte, color: colors.text.secondary, lineHeight: 1.6, fontSize: '14px' }}>
          Quand un club vous enverra un lien d'invitation, il apparaîtra ici.
        </p>
      </div>
    )
  }
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '10px' }}>
      {clubs.map(c => {
        const couleur = couleurClub(c.club_couleur)
        const st = STATUTS_CONTRAT[c.statut_contrat] || STATUTS_CONTRAT.actif
        return (
          <button key={c.sponsor_id} type="button" onClick={() => onOuvrir(c.sponsor_id)} className={CLASSE_CLIQUABLE} aria-label={`Ouvrir la fiche de ${c.club_nom || 'ce club'}`}
            style={{ ...styleCarte(colors), textAlign: 'left', width: '100%', display: 'flex', gap: '14px', alignItems: 'center', cursor: 'pointer', color: 'inherit', font: 'inherit', boxSizing: 'border-box' }}>
            <Logo url={c.club_avatar_url} nom={c.club_nom} couleur={couleur} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontFamily: police.texte, fontSize: '15px', fontWeight: 600, overflowWrap: 'anywhere' }}>{c.club_nom || 'Club'}</div>
              <div style={{ fontFamily: police.texte, fontSize: '12.5px', color: colors.text.secondary, marginTop: '2px' }}>
                {c.saison ? `Saison ${c.saison}` : ''}{c.saison && c.date_fin ? ' · ' : ''}{c.date_fin ? `jusqu'au ${formatDate(c.date_fin)}` : ''}
              </div>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '8px' }}>
                <Pastille texte={st.label} couleur={st.couleur} />
                {c.contrat_a_confirmer && <Pastille texte="À confirmer" couleur={colors.accent.orange} />}
              </div>
            </div>
          </button>
        )
      })}
    </div>
  )
}

export default MesClubs
