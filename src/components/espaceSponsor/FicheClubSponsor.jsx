import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../supabase'
import { useColors } from '../../lib/theme'
import { couleurClub, formatDate, formatEuros, lienSur, STATUTS_CONTRAT } from './formatSponsor'
import { Logo, Pastille } from './PetitsElements'
import OffreQr from './OffreQr'
import Chiffres from './Chiffres'
import EncartSponsor from './EncartSponsor'
import HistoriqueContrat from './HistoriqueContrat'
import { libelleAdherents } from '../../lib/chiffresSponsor'

const styles = colors => ({
  carte: { background: colors.background.surface, border: `1px solid ${colors.border.default}`, borderRadius: '14px', padding: '16px', marginBottom: '14px' },
  titre: { margin: '0 0 12px', fontSize: '15px', fontWeight: 700 },
  ligne: { display: 'flex', justifyContent: 'space-between', gap: '12px', padding: '6px 0', fontSize: '14px' },
  lienStyle: { color: colors.accent.blue, textDecoration: 'none' },
  boutonDiscret: { background: 'transparent', color: colors.text.secondary, border: `1px solid ${colors.border.strong}`, borderRadius: '8px', padding: '8px 14px', cursor: 'pointer', fontSize: '13px' },
})

const ONGLETS = [
  { id: 'contrat', label: 'Contrat' },
  { id: 'contreparties', label: 'Contreparties' },
  { id: 'documents', label: 'Documents' },
  { id: 'offre', label: 'Offre QR' },
  { id: 'encart', label: 'Mon encart' },
  { id: 'chiffres', label: 'Chiffres' },
]

function MessageErreur({ texte }) {
  const colors = useColors()
  return <p style={{ color: colors.accent.red, lineHeight: 1.6, fontSize: '14px' }}>{texte}</p>
}

function FicheClubSponsor({ sponsorId, autresSaisons = [], large = false, onRetour, onChangerFiche, onChange }) {
  const colors = useColors()
  const { carte, titre, ligne, lienStyle, boutonDiscret } = styles(colors)
  const [fiche, setFiche] = useState(null)
  const [etat, setEtat] = useState('chargement')
  const [envoi, setEnvoi] = useState(false)
  const [message, setMessage] = useState(null) // { type: 'ok' | 'erreur', texte }
  const [onglet, setOnglet] = useState('contrat')
  const [ouvertes, setOuvertes] = useState({ contrat: true }) // sections repliables (téléphone)
  const [bilan, setBilan] = useState(null) // chiffres depuis le début du contrat, null si indisponible

  const charger = useCallback(async () => {
    const { data, error } = await supabase.rpc('fiche_club_sponsor', { p_sponsor_id: sponsorId })
    if (error) { setEtat('erreur'); return }
    if (!data || data.length === 0) { setEtat('introuvable'); return }
    setFiche(data[0])
    setEtat('ok')
  }, [sponsorId])

  useEffect(() => {
    let actif = true
    ;(async () => { await charger(); if (!actif) return })()
    return () => { actif = false }
  }, [charger])

  // Bilan depuis le début du contrat. Si la lecture est refusée (vendeur), l'encadré reste masqué.
  useEffect(() => {
    let actif = true
    ;(async () => {
      const { data, error } = await supabase.rpc('stats_partenariat', { p_sponsor_id: sponsorId, p_periode: 'contrat', p_debut: null, p_fin: null })
      if (!actif) return
      setBilan(!error && data && data.length > 0 ? data[0] : null)
    })()
    return () => { actif = false }
  }, [sponsorId])

  const confirmer = async () => {
    setEnvoi(true); setMessage(null)
    const { error } = await supabase.rpc('confirmer_contrat_sponsor', { p_sponsor_id: sponsorId, p_version: fiche.contrat_version })
    setEnvoi(false)
    if (error) {
      if (error.message === 'CONTRAT_MODIFIE') {
        setMessage({ type: 'erreur', texte: 'Le club a modifié le contrat pendant que vous le consultiez. Relisez les termes mis à jour ci-dessous, puis confirmez à nouveau.' })
        await charger()
      } else if (error.message === 'ACCES_REFUSE') {
        setMessage({ type: 'erreur', texte: 'Vous n\'avez plus accès à cette fiche.' })
      } else {
        setMessage({ type: 'erreur', texte: 'La confirmation n\'a pas pu être enregistrée. Réessayez dans un instant.' })
      }
      return
    }
    setMessage({ type: 'ok', texte: 'Termes confirmés. Le club peut le voir.' })
    await charger()
    if (onChange) onChange()
  }

  if (etat === 'chargement') return <p style={{ color: colors.text.dim }}>Chargement...</p>
  if (etat === 'erreur') return <><MessageErreur texte="La fiche n'a pas pu être chargée. Réessayez dans un instant." /><button onClick={onRetour} style={boutonDiscret}>Retour</button></>
  if (etat === 'introuvable') return <><p style={{ color: colors.text.secondary }}>Cette fiche n'est plus disponible pour votre compte.</p><button onClick={onRetour} style={boutonDiscret}>Retour à mes clubs</button></>

  const couleur = couleurClub(fiche.club_couleur)
  const st = STATUTS_CONTRAT[fiche.statut_contrat] || STATUTS_CONTRAT.actif
  const confirme = !!fiche.contrat_confirme_le
  const versements = Array.isArray(fiche.paiements) ? fiche.paiements : []
  const documents = Array.isArray(fiche.documents) ? fiche.documents : []
  const privileges = Array.isArray(fiche.privileges) ? fiche.privileges : []
  const inclus = Array.isArray(fiche.niveau_contreparties) ? fiche.niveau_contreparties : []
  // « Mon encart » : seulement quand le club a allumé l'interrupteur et que le partenariat n'est pas clôturé.
  const onglets = ONGLETS.filter(o => o.id !== 'encart' || (fiche.encarts_autorises && !fiche.cloture_le))
  const saisons = [{ sponsor_id: sponsorId, saison: fiche.saison }, ...autresSaisons.filter(s => s.sponsor_id !== sponsorId)]
    .sort((a, b) => String(b.saison).localeCompare(String(a.saison)))

  const blocTermes = (
        <div style={{ ...carte, borderColor: confirme ? `${colors.accent.green}66` : `${colors.accent.orange}66` }}>
          <h2 style={titre}>Termes du contrat · version {fiche.contrat_version}</h2>
          {confirme ? (
            <p style={{ margin: 0, color: colors.accent.green, fontSize: '14px', lineHeight: 1.6 }}>
              Vous avez confirmé ces termes le {formatDate(fiche.contrat_confirme_le)}.
            </p>
          ) : (
            <>
              <p style={{ margin: '0 0 12px', color: colors.text.secondary, fontSize: '14px', lineHeight: 1.6 }}>
                Relisez le contrat (onglet Contrat). Si tout est conforme à ce que vous avez signé, confirmez les termes : le club en sera informé. Si le club modifie le contrat plus tard, il vous sera demandé de confirmer à nouveau.
              </p>
              <button onClick={confirmer} disabled={envoi || !!fiche.cloture_le}
                style={{ background: couleur, color: colors.black, border: 'none', borderRadius: '8px', padding: '12px 20px', fontSize: '14px', fontWeight: 700, cursor: envoi ? 'default' : 'pointer', opacity: envoi ? 0.6 : 1 }}>
                {envoi ? 'Envoi...' : 'Confirmer les termes'}
              </button>
            </>
          )}
          {message && <p style={{ margin: '12px 0 0', fontSize: '14px', lineHeight: 1.6, color: message.type === 'ok' ? colors.accent.green : colors.accent.red }}>{message.texte}</p>}
        </div>
  )

  const contenuDe = id => {
    if (id === 'contrat') return (
      <>
        {confirme && blocTermes}
      <div style={carte}>
        <h2 style={titre}>Contrat</h2>
        {fiche.niveau_nom && <div style={ligne}><span style={{ color: colors.text.muted }}>Offre</span><span style={{ color: fiche.niveau_couleur || colors.text.primary, fontWeight: 700 }}>{fiche.niveau_nom}</span></div>}
        {fiche.date_signature && <div style={ligne}><span style={{ color: colors.text.muted }}>Signé le</span><span>{formatDate(fiche.date_signature)}</span></div>}
        {fiche.date_fin && <div style={ligne}><span style={{ color: colors.text.muted }}>Fin du contrat</span><span>{formatDate(fiche.date_fin)}</span></div>}
        <div style={ligne}><span style={{ color: colors.text.muted }}>Montant</span><span style={{ fontWeight: 700 }}>{formatEuros(fiche.montant_contrat)}</span></div>
        <div style={ligne}><span style={{ color: colors.text.muted }}>Déjà versé</span><span style={{ color: colors.accent.green, fontWeight: 700 }}>{formatEuros(fiche.total_verse)}</span></div>
        <div style={ligne}><span style={{ color: colors.text.muted }}>Reste dû</span><span style={{ fontWeight: 700, color: Number(fiche.reste_du) > 0 ? colors.accent.amber : colors.text.primary }}>{formatEuros(fiche.reste_du)}</span></div>
      </div>

      <div style={carte}>
        <h2 style={titre}>Versements</h2>
        {versements.length === 0 ? (
          <p style={{ margin: 0, color: colors.text.muted, fontSize: '14px' }}>Aucun versement enregistré pour le moment.</p>
        ) : versements.map((v, i) => (
          <div key={i} style={{ ...ligne, borderTop: i ? `1px solid ${colors.border.subtle}` : 'none' }}>
            <span style={{ color: colors.text.secondary }}>{formatDate(v.date) || 'Date non indiquée'}{v.mode ? ` · ${v.mode}` : ''}</span>
            <span style={{ fontWeight: 700 }}>{formatEuros(v.montant)}</span>
          </div>
        ))}
      </div>

      <HistoriqueContrat sponsorId={sponsorId} rafraichir={fiche.contrat_version + (fiche.contrat_confirme_le || '')} cote="sponsor" />
      </>
    )
    if (id === 'contreparties') return (
      <>
      <div style={carte}>
        <h2 style={titre}>Vos contreparties</h2>
        {privileges.length === 0 && inclus.length === 0 && (
          <p style={{ margin: 0, color: colors.text.muted, fontSize: '14px' }}>Le club n'a pas encore indiqué de contreparties.</p>
        )}
        {privileges.map((p, i) => {
          const fait = p.statut === 'fait'
          const preuve = lienSur(p.preuve_url)
          return (
            <div key={p.id || i} style={{ padding: '8px 0', borderTop: i ? `1px solid ${colors.border.subtle}` : 'none' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px', alignItems: 'flex-start' }}>
                <span style={{ fontSize: '14px', lineHeight: 1.5, overflowWrap: 'anywhere' }}>{p.label}</span>
                <Pastille texte={fait ? 'Fait' : 'À faire'} couleur={fait ? colors.accent.green : colors.accent.amber} />
              </div>
              <div style={{ fontSize: '12px', color: colors.text.muted, marginTop: '3px' }}>
                {p.echeance ? `Échéance : ${formatDate(p.echeance)}` : ''}
                {preuve && <>{p.echeance ? ' · ' : ''}<a href={preuve} target="_blank" rel="noopener noreferrer" style={lienStyle}>Voir la preuve</a></>}
              </div>
            </div>
          )
        })}
        {privileges.length === 0 && inclus.map((c, i) => (
          <div key={i} style={{ padding: '6px 0', fontSize: '14px' }}>{typeof c === 'string' ? c : c?.label}</div>
        ))}
      </div>

      </>
    )
    if (id === 'documents') return (
      <>
      <div style={carte}>
        <h2 style={titre}>Documents</h2>
        {documents.length === 0 ? (
          <p style={{ margin: 0, color: colors.text.muted, fontSize: '14px' }}>Aucun document pour le moment.</p>
        ) : documents.map((d, i) => {
          const url = lienSur(d.url)
          return (
            <div key={i} style={{ padding: '6px 0', fontSize: '14px' }}>
              {url ? <a href={url} target="_blank" rel="noopener noreferrer" style={lienStyle}>{d.label || 'Document'}</a> : <span>{d.label || 'Document'}</span>}
            </div>
          )
        })}
      </div>

      </>
    )
    if (id === 'offre') return <OffreQr key={sponsorId} sponsorId={sponsorId} />
    if (id === 'encart') return <EncartSponsor key={`encart-${sponsorId}`} sponsorId={sponsorId} entreprise={fiche.entreprise} />
    return <Chiffres key={`chiffres-${sponsorId}`} sponsorId={sponsorId} />
  }

  return (
    <div>
      <button onClick={onRetour} style={boutonDiscret}>← Mes clubs</button>

      <div style={{ display: 'flex', gap: '14px', alignItems: 'center', margin: '16px 0' }}>
        <Logo url={fiche.club_avatar_url} nom={fiche.club_nom} couleur={couleur} taille={56} />
        <div style={{ minWidth: 0 }}>
          <h1 style={{ margin: 0, fontSize: '20px', overflowWrap: 'anywhere' }}>{fiche.club_nom || 'Club'}</h1>
          <div style={{ marginTop: '6px', display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            <Pastille texte={st.label} couleur={st.couleur} />
            {fiche.demande_renouvellement && <Pastille texte="Renouvellement demandé" couleur={colors.accent.amber} />}
          </div>
        </div>
      </div>

      {saisons.length > 1 && (
        <div style={{ marginBottom: '14px' }}>
          <label style={{ display: 'block', fontSize: '12px', color: colors.text.muted, marginBottom: '4px' }}>Saison</label>
          <select value={sponsorId} onChange={e => onChangerFiche(e.target.value)}
            style={{ background: colors.background.raised, color: colors.text.primary, border: `1px solid ${colors.border.strong}`, borderRadius: '8px', padding: '8px 10px', fontSize: '14px' }}>
            {saisons.map(s => <option key={s.sponsor_id} value={s.sponsor_id}>{s.saison}</option>)}
          </select>
        </div>
      )}

      {fiche.cloture_le && (
        <div style={{ ...carte, borderColor: colors.border.strong }}>
          <h2 style={titre}>Partenariat clôturé le {formatDate(fiche.cloture_le)}</h2>
          <p style={{ margin: 0, color: colors.text.secondary, fontSize: '14px', lineHeight: 1.6 }}>
            Cette fiche est en lecture seule. L'offre QR et les encarts du bandeau sont coupés. Vous gardez l'accès aux termes, aux sommes versées, aux chiffres et à leur export.
          </p>
        </div>
      )}

      {!confirme && !fiche.cloture_le && blocTermes}

      {bilan && bilan.passages != null && (
        <div style={{ ...carte, borderColor: `${couleur}55`, background: `${couleur}0f` }}>
          <div style={{ fontSize: '12px', color: colors.text.muted, marginBottom: '6px' }}>Depuis le début du partenariat</div>
          {Number(bilan.passages) === 0 ? (
            <p style={{ margin: 0, fontSize: '14px', lineHeight: 1.6, color: colors.text.secondary }}>Aucun achat enregistré pour le moment. Les premiers apparaîtront ici dès qu'un adhérent présentera sa carte en caisse.</p>
          ) : (
            <>
              <div style={{ display: 'flex', gap: '24px', flexWrap: 'wrap', alignItems: 'baseline' }}>
                <div><span style={{ fontSize: '30px', fontWeight: 800 }}>{Number(bilan.passages).toLocaleString('fr-FR')}</span> <span style={{ fontSize: '14px', color: colors.text.secondary }}>achat{Number(bilan.passages) > 1 ? 's' : ''}</span></div>
                <div><span style={{ fontSize: '30px', fontWeight: 800 }}>{formatEuros(bilan.ca)}</span> <span style={{ fontSize: '14px', color: colors.text.secondary }}>apportés par les adhérents</span></div>
              </div>
              <p style={{ margin: '8px 0 0', fontSize: '12px', color: colors.text.muted, lineHeight: 1.5 }}>
                Adhérents concernés : {libelleAdherents(bilan)}. Montants des tickets avant remise, saisis en caisse.
              </p>
            </>
          )}
        </div>
      )}

      {large ? (
        <>
          <div role="tablist" aria-label="Sections de la fiche" style={{ display: 'flex', gap: '4px', borderBottom: `1px solid ${colors.border.default}`, marginBottom: '16px', flexWrap: 'wrap' }}>
            {onglets.map(o => {
              const actif = onglet === o.id
              return (
                <button key={o.id} role="tab" aria-selected={actif} onClick={() => setOnglet(o.id)}
                  style={{ background: 'transparent', border: 'none', borderBottom: `2px solid ${actif ? couleur : 'transparent'}`, color: actif ? colors.text.primary : colors.text.muted, padding: '10px 16px', minHeight: '44px', fontSize: '14px', fontWeight: actif ? 700 : 500, cursor: 'pointer', fontFamily: 'inherit', marginBottom: '-1px' }}>
                  {o.label}
                </button>
              )
            })}
          </div>
          <div role="tabpanel">{contenuDe(onglet)}</div>
        </>
      ) : (
        onglets.map(o => {
          const ouvert = !!ouvertes[o.id]
          return (
            <div key={o.id} style={{ marginBottom: '10px' }}>
              <button onClick={() => setOuvertes(v => ({ ...v, [o.id]: !v[o.id] }))} aria-expanded={ouvert}
                style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: colors.background.surface, color: colors.text.primary, border: `1px solid ${colors.border.default}`, borderRadius: '12px', padding: '0 16px', minHeight: '48px', fontSize: '15px', fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
                <span>{o.label}</span>
                <span aria-hidden="true" style={{ color: colors.text.muted, fontSize: '13px' }}>{ouvert ? 'Replier' : 'Ouvrir'}</span>
              </button>
              {ouvert && <div style={{ marginTop: '10px' }}>{contenuDe(o.id)}</div>}
            </div>
          )
        })
      )}
    </div>
  )
}


export default FicheClubSponsor
