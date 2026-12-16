import { useState } from 'react'
import { supabase } from '../../supabase'
import { useSt } from '../../lib/useStFinance'
import { messageErreurSponsor } from '../../lib/secteursSponsor'

const STATUTS = {
  brouillon: { texte: 'Brouillon du sponsor', couleur: '#94a3b8' },
  soumise: { texte: 'À relire et publier', couleur: '#f59e0b' },
  publiee: { texte: 'Publiée', couleur: '#22c55e' },
  retiree: { texte: 'Retirée', couleur: '#ef4444' },
}

function resume(o) {
  if (o.type_remise === 'pourcentage') return `${Number(o.valeur).toLocaleString('fr-FR')} % de remise`
  if (o.type_remise === 'montant') return `${Number(o.valeur).toLocaleString('fr-FR')} € de remise`
  return 'Avantage sans remise chiffrée'
}

const date = (d) => (d ? new Date(d).toLocaleDateString('fr-FR') : '')

// Offre QR d'une fiche sponsor, côté club : relecture, publication, retrait.
// Rendu seulement si la fiche a une offre (la lecture vient d'un seul appel pour tout l'écran).
export default function OffreQrClub({ offre, onChange }) {
  const st = useSt()
  const [busy, setBusy] = useState(false)
  if (!offre) return null

  const statut = STATUTS[offre.statut] || STATUTS.brouillon
  const agir = async (fonction, texteConfirmation) => {
    if (texteConfirmation && !confirm(texteConfirmation)) return
    setBusy(true)
    const { error } = await supabase.rpc(fonction, { p_offre_id: offre.offre_id })
    setBusy(false)
    if (error) { alert(messageErreurSponsor(error)); return }
    await onChange()
  }

  const peutPublier = offre.statut === 'soumise' && offre.peut_publier
  const peutRetirer = offre.statut !== 'retiree'
  const lignes = [
    offre.date_debut || offre.date_fin
      ? `Du ${date(offre.date_debut) || 'maintenant'}${offre.date_fin ? ` au ${date(offre.date_fin)}` : ' sans date de fin'}`
      : null,
    offre.reservee_majeurs ? 'Réservée aux 18 ans et plus' : null,
    offre.declaration_non_alcool ? 'Le sponsor déclare que l\'offre ne porte pas sur de l\'alcool' : null,
  ].filter(Boolean)

  return (
    <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: `1px solid ${st.border}` }}>
      <p style={st.label}>Offre QR du sponsor</p>
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginBottom: '6px' }}>
        <span style={{ fontSize: '14px', fontWeight: 700, color: st.text }}>{resume(offre)}</span>
        <span style={{ fontSize: '12px', fontWeight: 700, color: statut.couleur }}>{statut.texte}</span>
        {offre.statut === 'publiee' && !offre.en_vigueur && (
          <span style={{ fontSize: '12px', color: st.textFaint }}>Hors des dates de l'offre</span>
        )}
      </div>
      {offre.conditions && <p style={{ margin: '0 0 4px', fontSize: '13px', color: st.text }}>Conditions : {offre.conditions}</p>}
      {lignes.map(l => <p key={l} style={{ margin: '0 0 4px', fontSize: '12px', color: st.textFaint }}>{l}</p>)}
      {offre.statut === 'soumise' && !offre.peut_publier && (
        <p style={{ margin: '4px 0', fontSize: '12px', color: st.textFaint }}>
          Vous pouvez relire cette offre, mais la publier demande le droit de modifier les sponsors et l'outil Finances.
        </p>
      )}
      {(peutPublier || peutRetirer) && (
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '8px' }}>
          {peutPublier && (
            <button disabled={busy} style={st.btn()}
              onClick={() => agir('publier_offre_qr', `Publier cette offre (${resume(offre)}) ? Les adhérents qui ont activé leurs avantages pourront l'utiliser en caisse dès l'ouverture de la fonction.`)}>
              Publier
            </button>
          )}
          {peutRetirer && (
            <button disabled={busy} style={st.btn('#ef4444')}
              onClick={() => agir('retirer_offre_qr', 'Retirer cette offre ? Elle ne sera plus utilisable et le sponsor devra en recréer une.')}>
              Retirer
            </button>
          )}
        </div>
      )}
    </div>
  )
}
