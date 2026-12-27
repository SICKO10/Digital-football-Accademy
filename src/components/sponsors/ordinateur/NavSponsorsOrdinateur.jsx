import { useState } from 'react'
import { useColors } from '../../../lib/theme'
import { useSt } from '../../../lib/useStFinance'
import { styleBoutonPrincipal, styleBoutonSecondaire, CLASSE_BOUTON, CLASSE_BOUTON_SECONDAIRE } from '../../../lib/identite'
import { Icone } from '../../identite'
import { ChevronDown } from 'lucide-react'
import SousOngletsGroupe from '../../club/SousOngletsGroupe'

const ONGLETS = [
  { id: 'dashboard', label: 'Accueil' },
  { id: 'sponsors', label: 'Sponsors' },
  { id: 'prospects', label: 'Prospects' },
  { id: 'contreparties', label: 'Contreparties' },
  { id: 'stats', label: 'Statistiques' },
]
const REGLAGES = [
  { id: 'niveaux', label: 'Niveaux' },
  { id: 'offres', label: 'Offres' },
  { id: 'valorisation', label: 'Valorisation' },
]

// Navigation ordinateur de Finance > Sponsors : onglets soulignés, menu « Réglages »
// (rubriques réglées une fois par saison), saison et un seul bouton d'ajout.
export default function NavSponsorsOrdinateur({
  vue, onChoisir, saison, saisons, onSaison, nbProspects,
  readOnly, prospectsLectureSeule, onAjouterSponsor, onAjouterProspect, accentColor,
}) {
  const colors = useColors()
  const st = useSt()
  const [ouvert, setOuvert] = useState(false)
  const reglageActif = REGLAGES.find(r => r.id === vue)
  const onglets = ONGLETS.map(o => (o.id === 'prospects' && nbProspects ? { ...o, label: `Prospects (${nbProspects})` } : o))
  // Aucun onglet n'est actif quand on est dans un réglage.
  const actif = reglageActif ? '' : vue
  const sansAjout = ['offres', 'valorisation', 'stats'].includes(vue)
  const base = reglageActif ? styleBoutonPrincipal(colors) : styleBoutonSecondaire(colors)

  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '1.25rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
        <SousOngletsGroupe items={onglets} actif={actif} onChoisir={onChoisir} />
        {!readOnly && (
          <div style={{ position: 'relative' }}>
            <button type="button" aria-haspopup="menu" aria-expanded={ouvert} onClick={() => setOuvert(o => !o)}
              className={reglageActif ? CLASSE_BOUTON : CLASSE_BOUTON_SECONDAIRE}
              style={{ ...base, minHeight: '36px', padding: '0 12px', gap: '6px' }}>
              {reglageActif ? reglageActif.label : 'Réglages'} <Icone icone={ChevronDown} taille={14} />
            </button>
            {ouvert && (
              <>
                <div onClick={() => setOuvert(false)} style={{ position: 'fixed', inset: 0, zIndex: 20 }} />
                <div role="menu" style={{ ...st.card, position: 'absolute', top: 'calc(100% + 6px)', left: 0, zIndex: 21, padding: '6px', minWidth: '180px' }}>
                  {REGLAGES.map(r => (
                    <button key={r.id} type="button" role="menuitem" onClick={() => { setOuvert(false); onChoisir(r.id) }}
                      style={{ display: 'block', width: '100%', textAlign: 'left', padding: '9px 12px', background: vue === r.id ? colors.background.raised : 'none', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '14px', fontWeight: 600, color: colors.text.primary }}>
                      {r.label}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        )}
      </div>

      <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
        {vue === 'prospects' ? (
          !prospectsLectureSeule && <button onClick={onAjouterProspect} style={st.btnSolid(accentColor)}>+ Prospect</button>
        ) : sansAjout ? null : (
          <>
            <select style={{ ...st.input, width: 'auto' }} value={saison} onChange={e => onSaison(e.target.value)}>
              {saisons.map(s => <option key={s}>{s}</option>)}
            </select>
            {!readOnly && vue !== 'contreparties' && (
              <button onClick={onAjouterSponsor} style={st.btnSolid(accentColor)}>+ Sponsor</button>
            )}
          </>
        )}
      </div>
    </div>
  )
}
