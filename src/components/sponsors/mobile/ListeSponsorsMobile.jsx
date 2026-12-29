import { useState } from 'react'
import { useColors } from '../../../lib/theme'
import { useSt } from '../../../lib/useStFinance'
import { Barre } from '../../club/UiFinance'
import AvatarSponsor from './AvatarSponsor'
import { totalDu } from '../../../lib/encartsSponsor'

const euros = (n) => `${Math.round(n).toLocaleString('fr-FR')}\u00A0€`
const dateFr = (d) => new Date(d).toLocaleDateString('fr-FR')

const remiseQr = (o) => {
  if (!o || o.statut !== 'publiee') return null
  if (o.type_remise === 'pourcentage') return `offre QR -${Number(o.valeur).toLocaleString('fr-FR')} %`
  if (o.type_remise === 'montant') return `offre QR -${Number(o.valeur).toLocaleString('fr-FR')} €`
  return 'offre QR'
}

// Liste mobile des sponsors : une ligne compacte, aucun bouton, un toucher ouvre la fiche.
export default function ListeSponsorsMobile({ sponsors, saison, getRecu, getStatut, etatsAcces, offresQr, onOuvrir }) {
  const colors = useColors()
  const st = useSt()
  const [filtre, setFiltre] = useState('tous')

  const estPaye = (s) => getStatut(s).label === 'Payé'
  const comptes = { tous: sponsors.length, encaisser: sponsors.filter(s => !estPaye(s)).length, payes: sponsors.filter(estPaye).length }
  const affiches = sponsors.filter(s => filtre === 'tous' || (filtre === 'payes' ? estPaye(s) : !estPaye(s)))
  const pastilles = [['tous', 'Tous'], ['encaisser', 'À encaisser'], ['payes', 'Payés']]

  if (sponsors.length === 0) {
    return <div style={{ ...st.card, textAlign: 'center', padding: '2rem 1rem', color: colors.text.secondary }}>
      Aucun sponsor pour la saison {saison}. Touche le bouton + pour commencer.
    </div>
  }

  return (
    <div>
      <div style={{ display: 'flex', gap: '8px', marginBottom: '12px', overflowX: 'auto' }}>
        {pastilles.map(([id, label]) => {
          const actif = filtre === id
          return (
            <button key={id} type="button" onClick={() => setFiltre(id)} aria-pressed={actif}
              style={{ flexShrink: 0, minHeight: '36px', padding: '0 14px', borderRadius: '999px', cursor: 'pointer', fontSize: '13px', fontWeight: 600, border: `1px solid ${actif ? colors.accent.brand : colors.border.default}`, background: actif ? colors.accent.brand : 'transparent', color: actif ? colors.accent.onBrand : colors.text.primary }}>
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
          {affiches.map((s, i) => {
            const recu = getRecu(s)
            const total = totalDu(s)
            const contratASaisir = total === 0 && recu > 0
            const pct = total > 0 ? Math.min(100, (recu / total) * 100) : 0
            const rattache = etatsAcces[s.id]?.etat === 'rattache'
            const qr = remiseQr(offresQr[s.id])
            const sous = s.cloture_le
              ? 'Clôturé'
              : rattache
              ? ['espace sponsor actif', qr].filter(Boolean).join(' · ')
              : [s.niveaux_partenariat?.nom, s.date_fin ? `fin ${dateFr(s.date_fin)}` : null].filter(Boolean).join(' · ')
            return (
              <button key={s.id} type="button" onClick={() => onOuvrir(s)}
                style={{ width: '100%', display: 'flex', alignItems: 'center', gap: '12px', padding: '12px 14px', background: 'none', border: 'none', borderTop: i ? `1px solid ${colors.border.subtle}` : 'none', textAlign: 'left', cursor: 'pointer', color: colors.text.primary }}>
                <AvatarSponsor sponsor={s} />
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', alignItems: 'baseline' }}>
                    <span style={{ fontSize: '15px', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.entreprise}</span>
                    <span style={{ fontSize: '13px', fontWeight: 600, flexShrink: 0, color: contratASaisir ? colors.accent.red : colors.text.primary }}>
                      {contratASaisir ? 'Contrat à saisir' : `${euros(recu)} / ${euros(total)}`}
                    </span>
                  </span>
                  {sous && <span style={{ display: 'block', fontSize: '12px', color: colors.text.secondary, margin: '2px 0 6px' }}>{sous}</span>}
                  {!contratASaisir && <Barre part={pct} couleur={getStatut(s).color} hauteur={4} />}
                </span>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
