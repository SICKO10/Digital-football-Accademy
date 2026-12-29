import { useState } from 'react'
import { supabase } from '../../supabase'
import { useSt } from '../../lib/useStFinance'

// Réglage des encarts du sponsor sur sa fiche (R6, R7) : le club choisit si le
// sponsor gère lui-même son encart du bandeau, et si c'est offert ou payant.
// Tout passe par regler_encarts_sponsor : la base contrôle droits, clôture et montant.
const MESSAGES = {
  ACCES_REFUSE: 'Vous n\'avez pas le droit de modifier ce partenariat.',
  OUTIL_FERME: 'L\'outil Finances n\'est pas inclus dans votre formule.',
  PARTENARIAT_CLOTURE: 'Ce partenariat est clôturé : il ne peut plus être modifié.',
  MODE_INVALIDE: 'Choisissez : encarts offerts ou payants.',
  MONTANT_INVALIDE: 'Indiquez un montant pour les encarts payants (plus de 0 €, au plus 1 000 000 €).',
}
const messageErreur = (e) => MESSAGES[e?.message] || e?.details || e?.message || 'Une erreur est survenue.'
const euros = (n) => `${(Number(n) || 0).toLocaleString('fr-FR', { maximumFractionDigits: 2 })} €`

export default function EncartsReglage({ sponsor, acces, readOnly, onChange }) {
  const st = useSt()
  const [mode, setMode] = useState(sponsor.encarts_mode || 'offert')
  const [montant, setMontant] = useState(Number(sponsor.encarts_montant) > 0 ? String(sponsor.encarts_montant) : '')
  const [busy, setBusy] = useState(false)
  const [retour, setRetour] = useState(null)

  const autorises = !!sponsor.encarts_autorises
  const cloture = !!sponsor.cloture_le
  const rattache = acces?.etat === 'rattache'
  const verrou = readOnly || cloture || busy

  const regler = async (p_autorises, p_mode, p_montant) => {
    setBusy(true)
    setRetour(null)
    const { data, error } = await supabase.rpc('regler_encarts_sponsor', {
      p_sponsor_id: sponsor.id, p_autorises, p_mode, p_montant,
    })
    setBusy(false)
    if (error) { setRetour({ ok: false, texte: messageErreur(error) }); return false }
    const l = Array.isArray(data) ? data[0] : data
    if (l) {
      onChange(sponsor.id, {
        encarts_autorises: l.encarts_autorises, encarts_mode: l.encarts_mode,
        encarts_montant: l.encarts_montant, contrat_version: l.contrat_version,
      })
      setMode(l.encarts_mode)
      setMontant(Number(l.encarts_montant) > 0 ? String(l.encarts_montant) : '')
      setRetour({
        ok: true,
        texte: l.termes_a_confirmer && rattache
          ? 'Réglage enregistré. Le sponsor doit confirmer de nouveau les termes du contrat.'
          : 'Réglage enregistré.',
      })
    }
    return true
  }

  const basculer = () => regler(!autorises, null, null)
  const choisirMode = async (m) => {
    if (m === mode || verrou) return
    if (m === 'offert') { await regler(null, 'offert', 0); return }
    setMode('payant') // le montant se saisit puis s'enregistre
  }
  const enregistrerMontant = () => {
    const v = Number(String(montant).replace(',', '.'))
    if (!(v > 0)) { setRetour({ ok: false, texte: MESSAGES.MONTANT_INVALIDE }); return }
    regler(null, 'payant', v)
  }

  const modifie = mode === 'payant' && !(Number(sponsor.encarts_montant) > 0 && Number(montant) === Number(sponsor.encarts_montant))
  const choix = (m, label) => (
    <button type="button" onClick={() => choisirMode(m)} disabled={verrou || !autorises} aria-pressed={mode === m}
      style={{ ...(mode === m ? st.btn() : st.btnSecondary), minHeight: '44px', flex: 1, fontWeight: mode === m ? 700 : 500, opacity: autorises ? 1 : 0.5 }}>
      {label}
    </button>
  )

  return (
    <div>
      <p style={st.label}>Encarts du sponsor</p>
      <p style={{ margin: '0 0 10px', fontSize: '13px', color: st.textFaint, lineHeight: 1.5 }}>
        Le sponsor prépare lui-même son logo, sa bannière et son accroche pour le bandeau. Vous validez chaque encart avant qu'il soit affiché.
      </p>

      <label style={{ display: 'flex', alignItems: 'center', gap: '10px', minHeight: '44px', cursor: verrou ? 'default' : 'pointer' }}>
        <input type="checkbox" checked={autorises} onChange={basculer} disabled={verrou}
          style={{ width: '20px', height: '20px', flexShrink: 0 }} />
        <span style={{ fontSize: '14px', fontWeight: 700, color: st.text }}>Le sponsor gère ses encarts</span>
      </label>

      {!autorises ? (
        <p style={{ margin: '4px 0 0', fontSize: '13px', color: st.textFaint, lineHeight: 1.5 }}>
          Éteint : le bandeau garde les visuels que vous avez enregistrés sur la fiche. {!rattache && 'Pour que le sponsor gère ses encarts, donnez-lui d\'abord accès à son espace.'}
        </p>
      ) : (
        <div style={{ marginTop: '8px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div style={{ display: 'flex', gap: '8px' }}>
            {choix('offert', 'Offerts')}
            {choix('payant', 'Payants')}
          </div>
          {mode === 'payant' && (
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
              <input type="number" inputMode="decimal" min="0" step="0.01" placeholder="Montant en €" value={montant}
                onChange={e => setMontant(e.target.value)} disabled={verrou} aria-label="Montant des encarts en euros"
                style={{ ...st.input, width: '150px', minHeight: '44px' }} />
              <button type="button" onClick={enregistrerMontant} disabled={verrou || !modifie} style={{ ...st.btn(), minHeight: '44px', opacity: modifie ? 1 : 0.5 }}>
                Enregistrer
              </button>
            </div>
          )}
          <p style={{ margin: 0, fontSize: '13px', color: st.textFaint, lineHeight: 1.5 }}>
            {Number(sponsor.encarts_montant) > 0 && sponsor.encarts_mode === 'payant'
              ? `Encarts payants : ${euros(sponsor.encarts_montant)}, ajoutés au total dû du sponsor.`
              : 'Encarts offerts : rien n\'est ajouté au total dû.'}
          </p>
        </div>
      )}

      {cloture && <p style={{ margin: '8px 0 0', fontSize: '13px', color: st.textFaint }}>Partenariat clôturé : réglage en lecture seule.</p>}
      {retour && (
        <p role="status" style={{ margin: '8px 0 0', fontSize: '13px', lineHeight: 1.5, color: retour.ok ? '#22c55e' : '#ef4444' }}>{retour.texte}</p>
      )}
    </div>
  )
}
