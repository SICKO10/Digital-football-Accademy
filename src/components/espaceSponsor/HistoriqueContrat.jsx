import { useEffect, useState } from 'react'
import { supabase } from '../../supabase'
import { useColors } from '../../lib/theme'
import { formatDate, formatEuros } from './formatSponsor'

// Historique des versions du contrat : lu par le club et par le gérant du sponsor
// (même fonction en base, mêmes données). `rafraichir` change quand la fiche change
// (ex. après une confirmation) pour relire la liste.
const LIBELLES = {
  montant_contrat: 'Montant du contrat',
  date_signature: 'Date de signature',
  date_fin: 'Fin du contrat',
  niveau: 'Offre',
  encarts_mode: 'Encarts',
  encarts_montant: 'Montant des encarts',
  contreparties: 'Contreparties',
}

const MODES = { offert: 'offerts', payant: 'payants' }

function resume(terme, v) {
  if (v === null || v === undefined || v === '') return 'non renseigné'
  if (terme === 'montant_contrat' || terme === 'encarts_montant') return formatEuros(v)
  if (terme === 'date_signature' || terme === 'date_fin') return formatDate(v) || 'non renseignée'
  if (terme === 'encarts_mode') return MODES[v] || String(v)
  if (terme === 'contreparties') {
    const n = Array.isArray(v) ? v.length : 0
    return n === 0 ? 'aucune' : `${n} ${n > 1 ? 'contreparties' : 'contrepartie'}`
  }
  return String(v)
}

// Pour les contreparties, un simple compte masquerait « une remplacée par une autre » : on détaille.
function detailContreparties(avant, apres) {
  const nom = e => (e && e.label) || 'Sans titre'
  const a = (Array.isArray(avant) ? avant : []).map(nom)
  const b = (Array.isArray(apres) ? apres : []).map(nom)
  const ajoutees = b.filter(x => !a.includes(x))
  const retirees = a.filter(x => !b.includes(x))
  const morceaux = []
  if (ajoutees.length) morceaux.push(`ajouté : ${ajoutees.join(', ')}`)
  if (retirees.length) morceaux.push(`retiré : ${retirees.join(', ')}`)
  return morceaux.length ? morceaux.join(' ; ') : 'échéance ou détail modifié'
}

function HistoriqueContrat({ sponsorId, rafraichir = 0, cote = 'club' }) {
  const colors = useColors()
  const [versions, setVersions] = useState(null)
  const [erreur, setErreur] = useState(false)
  const [toutes, setToutes] = useState(false)

  useEffect(() => {
    let actif = true
    ;(async () => {
      const { data, error } = await supabase.rpc('versions_contrat_fiche', { p_sponsor_id: sponsorId })
      if (!actif) return
      if (error) { setErreur(true); return }
      setErreur(false)
      setVersions(Array.isArray(data) ? data : [])
    })()
    return () => { actif = false }
  }, [sponsorId, rafraichir])

  const carte = { background: colors.background.surface, border: `1px solid ${colors.border.default}`, borderRadius: '14px', padding: '16px', marginBottom: '14px' }
  const titre = { margin: '0 0 12px', fontSize: '15px', fontWeight: 700 }

  if (erreur) return null // droits refusés (ex. vendeur) ou lecture impossible : on ne montre rien
  if (!versions || versions.length === 0) return null

  const actuelle = versions[0]
  const anciennes = versions.slice(1)
  const visibles = toutes ? versions : versions.slice(0, 3)

  return (
    <div style={carte}>
      <h2 style={titre}>Versions du contrat</h2>
      <p style={{ margin: '0 0 12px', fontSize: '13px', lineHeight: 1.6, color: colors.text.secondary }}>
        {actuelle.confirmee_le
          ? `La version ${actuelle.version} est confirmée ${cote === 'club' ? 'par le sponsor' : 'par vous'} depuis le ${formatDate(actuelle.confirmee_le)}.`
          : `La version ${actuelle.version} attend ${cote === 'club' ? 'la confirmation du sponsor' : 'votre confirmation'}.`}
        {anciennes.length === 0 ? ' Les termes n\'ont pas encore changé depuis la première confirmation.' : ''}
      </p>
      {visibles.map((v, i) => {
        const changements = Array.isArray(v.changements) ? v.changements : []
        return (
          <div key={`${v.version}-${v.actuelle}`} style={{ padding: '10px 0', borderTop: i ? `1px solid ${colors.border.subtle}` : 'none' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap', fontSize: '14px' }}>
              <strong>Version {v.version}{v.actuelle ? ' (en cours)' : ''}</strong>
              <span style={{ color: colors.text.muted, fontSize: '12px' }}>
                {v.modifiee_le ? `Modifiée le ${formatDate(v.modifiee_le)}` : ''}
                {!v.actuelle && v.remplacee_le ? ` · remplacée le ${formatDate(v.remplacee_le)}` : ''}
              </span>
            </div>
            <div style={{ fontSize: '12px', color: v.confirmee_le ? colors.accent.green : colors.accent.amber, marginTop: '2px' }}>
              {v.confirmee_le ? `Confirmée le ${formatDate(v.confirmee_le)}` : 'Pas encore confirmée'}
            </div>
            {changements.length > 0 ? (
              <ul style={{ margin: '8px 0 0', paddingLeft: '18px', fontSize: '13px', lineHeight: 1.6, color: colors.text.secondary }}>
                {changements.map((c, j) => (
                  <li key={j} style={{ overflowWrap: 'anywhere' }}>
                    {LIBELLES[c.terme] || 'Autre terme'} :{' '}
                    {c.terme === 'contreparties'
                      ? detailContreparties(c.avant, c.apres)
                      : <>{resume(c.terme, c.avant)} puis {resume(c.terme, c.apres)}</>}
                  </li>
                ))}
              </ul>
            ) : v.version > 1 || anciennes.length > 0 ? (
              <p style={{ margin: '6px 0 0', fontSize: '12px', color: colors.text.muted }}>Aucun terme changé par rapport à la version précédente.</p>
            ) : null}
          </div>
        )
      })}
      {versions.length > 3 && (
        <button type="button" onClick={() => setToutes(t => !t)}
          style={{ marginTop: '8px', background: 'transparent', color: colors.text.secondary, border: `1px solid ${colors.border.strong}`, borderRadius: '8px', padding: '10px 14px', minHeight: '44px', cursor: 'pointer', fontSize: '13px' }}>
          {toutes ? 'Réduire' : `Voir les ${versions.length - 3} versions plus anciennes`}
        </button>
      )}
    </div>
  )
}

export default HistoriqueContrat
