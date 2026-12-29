import { useState } from 'react'
import { useColors } from '../../../lib/theme'
import { useSt } from '../../../lib/useStFinance'
import { Barre } from '../../club/UiFinance'
import AvatarSponsor from '../mobile/AvatarSponsor'
import { totalDu } from '../../../lib/encartsSponsor'

const euros = (n) => `${Math.round(n).toLocaleString('fr-FR')}\u00A0€`
const dateFr = (d) => new Date(d).toLocaleDateString('fr-FR')
const COLONNES = 'minmax(0, 2.4fr) minmax(0, 1fr) minmax(0, 1.6fr) minmax(0, 1fr)'
const COLONNES_ETROIT = 'minmax(0, 1.6fr) minmax(0, 1.4fr)'

// Tableau des sponsors de la saison (ordinateur). Un clic ouvre la fiche dans le
// panneau latéral géré par GestionSponsors. Filtres Tous / À encaisser / Payés ;
// les en-têtes « Reçu / contrat » et « Fin de contrat » trient la liste (clic de
// nouveau pour revenir à l'ordre d'origine).
export default function ListeSponsorsOrdinateur({ sponsors, saison, getRecu, getStatut, ficheId, onOuvrir, tri, onTri, etroit = false }) {
  const colors = useColors()
  const st = useSt()
  const [filtre, setFiltre] = useState('tous')

  const estPaye = (s) => getStatut(s).label === 'Payé'
  const comptes = { tous: sponsors.length, encaisser: sponsors.filter(s => !estPaye(s)).length, payes: sponsors.filter(estPaye).length }
  const filtres = sponsors.filter(s => filtre === 'tous' || (filtre === 'payes' ? estPaye(s) : !estPaye(s)))
  const affiches = tri === 'date_fin'
    ? [...filtres].sort((a, b) => (!a.date_fin ? 1 : !b.date_fin ? -1 : new Date(a.date_fin) - new Date(b.date_fin)))
    : tri === 'montant'
      ? [...filtres].sort((a, b) => totalDu(b) - totalDu(a))
      : filtres
  const pastilles = [['tous', 'Tous'], ['encaisser', 'À encaisser'], ['payes', 'Payés']]

  if (sponsors.length === 0) {
    return <div style={{ ...st.card, textAlign: 'center', padding: '3rem', color: colors.text.secondary }}>
      Aucun sponsor pour la saison {saison}. Clique sur « + Sponsor » pour commencer.
    </div>
  }

  const colonnes = etroit ? COLONNES_ETROIT : COLONNES
  const enTete = { fontSize: '12px', color: colors.text.secondary, fontWeight: 600 }
  const boutonTri = (id, label) => (
    <button type="button" onClick={() => onTri(tri === id ? 'defaut' : id)} aria-pressed={tri === id}
      style={{ ...enTete, background: 'none', border: 'none', padding: 0, cursor: 'pointer', textAlign: 'left', color: tri === id ? colors.text.primary : colors.text.secondary }}>
      {label}{tri === id ? ' ↓' : ''}
    </button>
  )

  return (
    <div>
      <div style={{ display: 'flex', gap: '8px', marginBottom: '12px', flexWrap: 'wrap' }}>
        {pastilles.map(([id, label]) => {
          const actif = filtre === id
          return (
            <button key={id} type="button" onClick={() => setFiltre(id)} aria-pressed={actif}
              style={{ minHeight: '34px', padding: '0 14px', borderRadius: '999px', cursor: 'pointer', fontSize: '13px', fontWeight: 600, border: `1px solid ${actif ? colors.accent.brand : colors.border.default}`, background: actif ? colors.accent.brand : 'transparent', color: actif ? colors.accent.onBrand : colors.text.primary }}>
              {label} ({comptes[id]})
            </button>
          )
        })}
      </div>

      {affiches.length === 0 ? (
        <div style={{ ...st.card, textAlign: 'center', padding: '2rem 1rem', color: colors.text.secondary }}>
          {filtre === 'encaisser' ? 'Rien à encaisser, tout est à jour.' : 'Aucun sponsor payé en totalité pour le moment.'}
        </div>
      ) : (
        <div style={{ ...st.card, padding: 0, overflow: 'hidden' }}>
          <div style={{ display: 'grid', gridTemplateColumns: colonnes, gap: '14px', padding: '10px 16px', ...enTete }}>
            <span>Sponsor</span>{!etroit && <span>Niveau</span>}{boutonTri('montant', 'Reçu / contrat')}{!etroit && boutonTri('date_fin', 'Fin de contrat')}
          </div>
          {affiches.map(s => {
            const recu = getRecu(s)
            const total = totalDu(s)
            const part = total > 0 ? Math.min(100, (recu / total) * 100) : 0
            const actif = s.id === ficheId
            return (
              <button key={s.id} type="button" onClick={() => onOuvrir(s)} aria-current={actif ? 'true' : undefined}
                style={{ width: '100%', display: 'grid', gridTemplateColumns: colonnes, gap: '14px', alignItems: 'center', padding: '10px 16px', background: actif ? colors.background.raised : 'none', border: 'none', borderTop: `1px solid ${colors.border.subtle}`, boxShadow: actif ? `inset 3px 0 0 ${colors.accent.brand}` : 'none', textAlign: 'left', cursor: 'pointer', color: colors.text.primary }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                  <AvatarSponsor sponsor={s} taille={34} />
                  <span style={{ fontSize: '14px', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.entreprise}</span>
                  {s.cloture_le && <span style={{ flexShrink: 0, fontSize: '11px', fontWeight: 700, color: colors.text.secondary, border: `1px solid ${colors.border.strong}`, borderRadius: '10px', padding: '1px 8px' }}>Clôturé</span>}
                </span>
                {!etroit && <span style={{ fontSize: '13px', color: colors.text.secondary, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.niveaux_partenariat?.nom || '—'}</span>}
                <span>
                  {total === 0 ? (
                    <span style={{ fontSize: '13px', fontWeight: 600, color: colors.accent.red }}>Contrat à saisir</span>
                  ) : (
                    <>
                      <span style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '5px' }}>{euros(recu)} / {euros(total)}</span>
                      <Barre part={part} couleur={getStatut(s).color} hauteur={4} />
                    </>
                  )}
                </span>
                {!etroit && <span style={{ fontSize: '13px', color: colors.text.secondary }}>{s.date_fin ? dateFr(s.date_fin) : '—'}</span>}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
