import { useEffect, useState } from 'react'
import { supabase } from '../../supabase'
import { useSt } from '../../lib/useStFinance'

// File « Encarts à valider » (R15) : chaque soumission d'un sponsor est comparée
// à ce que le bandeau montre aujourd'hui. Valider ou refuser (motif obligatoire)
// passe par valider_encart / refuser_encart : la base contrôle droits, secteur et clôture.
const MESSAGES = {
  ACCES_REFUSE: 'Vous n\'avez pas le droit de valider les encarts de ce club.',
  PARTENARIAT_CLOTURE: 'Ce partenariat est clôturé.',
  ENCART_DEJA_TRAITE: 'Cet encart a déjà été traité.',
  MOTIF_OBLIGATOIRE: 'Indiquez le motif du refus, le sponsor le verra.',
  MOTIF_REQUIS: 'Indiquez le motif du refus, le sponsor le verra.',
  MOTIF_TROP_LONG: 'Le motif est trop long.',
  SECTEUR_EXCLU: 'Les encarts ne sont pas proposés pour ce secteur.',
  DECLARATION_REQUISE: 'Le sponsor n\'a pas fait la déclaration demandée pour l\'alcool : refusez l\'encart en le lui expliquant.',
  SPONSOR_DETACHE: 'Ce sponsor n\'a plus de compte actif rattaché à la fiche.',
  OUTIL_FERME: 'L\'outil Finances n\'est pas inclus dans votre formule.',
}
const messageErreur = (e) => MESSAGES[e?.message] || e?.details || e?.message || 'Une erreur est survenue.'
const jour = (d) => new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })
const euros = (n) => `${(Number(n) || 0).toLocaleString('fr-FR', { maximumFractionDigits: 2 })} €`

// Miniature du bandeau, 390 px de large comme sur un téléphone.
function Apercu({ titre, v, entreprise, st }) {
  return (
    <div style={{ flex: '1 1 260px', minWidth: 0 }}>
      <p style={{ margin: '0 0 4px', fontSize: '12px', fontWeight: 700, color: st.textFaint }}>{titre}</p>
      <div style={{ height: '56px', borderRadius: '8px', overflow: 'hidden', background: st.bgRaised, border: `1px solid ${st.border || 'rgba(128,128,128,.3)'}`, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', padding: v.banniere_url ? 0 : '0 12px' }}>
        {v.banniere_url ? (
          <img src={v.banniere_url} alt={`Bannière ${entreprise}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        ) : v.logo_url ? (
          <>
            <img src={v.logo_url} alt={`Logo ${entreprise}`} style={{ height: '28px', maxWidth: '90px', objectFit: 'contain' }} />
            {v.accroche && <span style={{ fontSize: '12px', color: st.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{v.accroche}</span>}
          </>
        ) : (
          <span style={{ fontSize: '13px', fontWeight: 800, textTransform: 'uppercase', color: st.text }}>{entreprise}</span>
        )}
      </div>
      {v.banniere_url && v.accroche && <p style={{ margin: '4px 0 0', fontSize: '12px', color: st.text }}>{v.accroche}</p>}
      <p style={{ margin: '4px 0 0', fontSize: '12px', color: st.textFaint, wordBreak: 'break-all' }}>
        {v.lien_url ? `Lien : ${v.lien_url}` : 'Pas de lien'}
      </p>
    </div>
  )
}

function Carte({ e, onFait, readOnly }) {
  const st = useSt()
  const [busy, setBusy] = useState(false)
  const [refus, setRefus] = useState(false)
  const [motif, setMotif] = useState('')
  const [retour, setRetour] = useState(null)

  const valider = async () => {
    setBusy(true); setRetour(null)
    const { error } = await supabase.rpc('valider_encart', { p_encart_id: e.encart_id })
    setBusy(false)
    if (error) { setRetour(messageErreur(error)); return }
    onFait(e.encart_id, 'valide')
  }
  const refuser = async () => {
    if (!motif.trim()) { setRetour(MESSAGES.MOTIF_OBLIGATOIRE); return }
    setBusy(true); setRetour(null)
    const { error } = await supabase.rpc('refuser_encart', { p_encart_id: e.encart_id, p_motif: motif.trim() })
    setBusy(false)
    if (error) { setRetour(messageErreur(error)); return }
    onFait(e.encart_id, 'refuse')
  }

  return (
    <div style={{ ...st.card, padding: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <div>
        <p style={{ margin: 0, fontSize: '15px', fontWeight: 800, color: st.text }}>{e.entreprise}</p>
        <p style={{ margin: '2px 0 0', fontSize: '12px', color: st.textFaint }}>
          Soumis le {jour(e.soumis_le)}
          {e.encarts_mode === 'payant' && Number(e.encarts_montant) > 0 ? ` · encarts payants, ${euros(e.encarts_montant)}` : ' · encarts offerts'}
        </p>
      </div>
      <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
        <Apercu titre="Affiché aujourd'hui" v={e.avant} entreprise={e.entreprise} st={st} />
        <Apercu titre="Après validation" v={e.apres} entreprise={e.entreprise} st={st} />
      </div>
      {e.secteur_alcool && (
        <p style={{ margin: 0, fontSize: '13px', color: st.text, lineHeight: 1.5 }}>
          Secteur alcool : le sponsor {e.declaration_non_alcool ? 'a coché' : 'n\'a pas coché'} la déclaration « cet encart ne vise pas un public mineur ».
        </p>
      )}
      {!readOnly && !refus && (
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button type="button" onClick={valider} disabled={busy} style={{ ...st.btn(), minHeight: '44px', flex: 1 }}>Valider et mettre en ligne</button>
          <button type="button" onClick={() => { setRefus(true); setRetour(null) }} disabled={busy} style={{ ...st.btnSecondary, minHeight: '44px', flex: 1 }}>Refuser</button>
        </div>
      )}
      {!readOnly && refus && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <textarea value={motif} onChange={ev => setMotif(ev.target.value)} rows={3} maxLength={500} aria-label="Motif du refus"
            placeholder="Motif du refus (le sponsor le verra)" style={{ ...st.input, resize: 'vertical' }} />
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button type="button" onClick={refuser} disabled={busy} style={{ ...st.btn(), minHeight: '44px', flex: 1 }}>Confirmer le refus</button>
            <button type="button" onClick={() => { setRefus(false); setMotif(''); setRetour(null) }} disabled={busy} style={{ ...st.btnSecondary, minHeight: '44px', flex: 1 }}>Annuler</button>
          </div>
        </div>
      )}
      {retour && <p role="alert" style={{ margin: 0, fontSize: '13px', color: '#ef4444', lineHeight: 1.5 }}>{retour}</p>}
    </div>
  )
}

export default function EncartsAValider({ clubId, readOnly = false }) {
  const st = useSt()
  const [liste, setListe] = useState(null)
  const [ouvert, setOuvert] = useState(false)
  const [info, setInfo] = useState(null)

  useEffect(() => {
    if (!clubId) return
    let actif = true
    supabase.rpc('encarts_a_valider', { p_club_id: clubId })
      .then(({ data, error }) => { if (actif) setListe(error ? [] : (data || [])) })
    return () => { actif = false }
  }, [clubId])

  const fait = (id, issue) => {
    setListe(l => (l || []).filter(x => x.encart_id !== id))
    setInfo(issue === 'valide' ? 'Encart mis en ligne : il apparaît sur le bandeau du club.' : 'Encart refusé : le sponsor voit votre motif.')
  }

  if (!liste || (!liste.length && !info)) return null
  const n = liste.length

  return (
    <div style={{ marginBottom: '16px' }}>
      {n > 0 && (
        <button type="button" onClick={() => setOuvert(o => !o)} aria-expanded={ouvert}
          style={{ ...st.card, width: '100%', minHeight: '48px', padding: '10px 14px', textAlign: 'left', cursor: 'pointer', color: st.text, fontSize: '14px', fontWeight: 700, boxShadow: 'inset 3px 0 0 #f59e0b' }}>
          {n === 1 ? '1 encart à valider' : `${n} encarts à valider`}
          <span style={{ fontWeight: 500, color: st.textFaint }}> · {ouvert ? 'masquer' : 'voir'}</span>
        </button>
      )}
      {info && <p role="status" style={{ margin: '8px 0 0', fontSize: '13px', color: '#22c55e', lineHeight: 1.5 }}>{info}</p>}
      {ouvert && n > 0 && (
        <div style={{ marginTop: '10px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {liste.map(e => <Carte key={e.encart_id} e={e} onFait={fait} readOnly={readOnly} />)}
        </div>
      )}
    </div>
  )
}
