import { useCallback, useEffect, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { supabase } from '../../supabase'
import { useColors } from '../../lib/theme'

// Avantages partenaires côté adhérent (étape 2, bloc 10).
// Données : mes_avantages() (état + offres en vigueur de ses clubs), activer_avantages(),
// desactiver_avantages(), jeton_carte(club). Le QR vit 5 minutes côté base : on le renouvelle
// toutes les 2 minutes, et à chaque retour sur l'onglet.
// Rien n'est affiché tant que la fonction est fermée ou sans club : aucun joueur ne voit de
// section vide avant l'allumage.
const RENOUVELLEMENT_MS = 2 * 60 * 1000

const MESSAGES = {
  FONCTION_FERMEE: 'Les avantages partenaires ne sont pas encore ouverts.',
  DATE_NAISSANCE_INCONNUE: 'Ta date de naissance n\'est pas renseignée. Demande à ton éducateur de l\'ajouter.',
  AGE_INSUFFISANT: 'Les avantages partenaires sont réservés aux 15 ans et plus.',
  PAS_DE_CLUB: 'Tu dois être rattaché à un club.',
  AVANTAGES_NON_ACTIVES: 'Active d\'abord tes avantages partenaires.',
  ACCES_REFUSE: 'Tu n\'es pas rattaché à ce club.',
}
const messageErreur = (e) => MESSAGES[e?.message] || e?.details || 'Une erreur est survenue. Réessaie dans un instant.'

function resume(o) {
  if (o.type_remise === 'pourcentage') return `${Number(o.valeur).toLocaleString('fr-FR')} % de remise`
  if (o.type_remise === 'montant') return `${Number(o.valeur).toLocaleString('fr-FR')} € de remise`
  return 'Avantage offert'
}
const date = (d) => (d ? new Date(d).toLocaleDateString('fr-FR') : '')

function Pastille({ nom, logo, colors }) {
  const initiales = String(nom || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(m => m[0]).join('').toUpperCase() || '?'
  const [casse, setCasse] = useState(false)
  if (logo && !casse) {
    return <img src={logo} alt="" onError={() => setCasse(true)} style={{ width: 48, height: 48, borderRadius: 10, objectFit: 'contain', background: '#fff', border: `1px solid ${colors.border.subtle}`, flexShrink: 0 }} />
  }
  return (
    <span aria-hidden="true" style={{ width: 48, height: 48, borderRadius: 10, background: colors.accent.blue, color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: 17, flexShrink: 0 }}>{initiales}</span>
  )
}

// Carte de fidélité : une offre = logo ou initiales, nom, remise en très gros, conditions, date de fin.
function OffreFidelite({ o, colors }) {
  const gros = o.type_remise === 'pourcentage' ? `${Number(o.valeur).toLocaleString('fr-FR')} %`
    : o.type_remise === 'montant' ? `${Number(o.valeur).toLocaleString('fr-FR')} €` : 'Offert'
  const legende = o.type_remise === 'pourcentage' || o.type_remise === 'montant' ? 'de remise' : 'avantage'
  return (
    <div style={{ background: colors.background.surface, border: `1px solid ${colors.border.subtle}`, borderRadius: 12, padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <Pastille nom={o.entreprise} logo={o.logo_url} colors={colors} />
        <p style={{ margin: 0, fontSize: 16, fontWeight: 700, color: colors.text.primary, minWidth: 0, overflowWrap: 'anywhere' }}>{o.entreprise}</p>
      </div>
      <p style={{ margin: 0, lineHeight: 1 }}>
        <span style={{ fontFamily: "'Barlow Condensed', 'Barlow', sans-serif", fontWeight: 800, fontSize: 56, color: colors.accent.blue }}>{gros}</span>
        <span style={{ marginLeft: 8, fontSize: 14, fontWeight: 600, color: colors.text.secondary }}>{legende}</span>
      </p>
      {o.conditions && <p style={{ margin: 0, fontSize: 13, color: colors.text.secondary, lineHeight: 1.5 }}>{o.conditions}</p>}
      <p style={{ margin: 0, fontSize: 12, color: colors.text.faint, borderTop: `1px dashed ${colors.border.default}`, paddingTop: 8 }}>
        {o.date_fin ? `Valable jusqu'au ${date(o.date_fin)}` : 'Sans date de fin'}{o.reservee_majeurs ? ' · 18 ans et plus' : ''}
      </p>
    </div>
  )
}

// page = true : version de la rubrique « Avantages » (carte en haut, offres en cartes de fidélité).
export default function CarteAvantage({ style, page = false, raccourci = false, onOuvrirPage }) {
  const colors = useColors()
  const [etat, setEtat] = useState(null) // ligne de mes_avantages, null = pas encore chargé
  const [chargeFait, setChargeFait] = useState(false)
  const [consent, setConsent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [erreur, setErreur] = useState('')
  const [clubIdx, setClubIdx] = useState(0)
  const [qr, setQr] = useState(null) // { jeton, code_court, expire_le }
  const [plein, setPlein] = useState(false) // carte plein écran
  const [economies, setEconomies] = useState([]) // lignes de mes_economies(), une par club

  const charger = useCallback(async () => {
    const { data, error } = await supabase.rpc('mes_avantages')
    if (!error) setEtat((data && data[0]) || null)
    setChargeFait(true)
  }, [])
  useEffect(() => {
    let annule = false
    supabase.rpc('mes_avantages').then(({ data, error }) => {
      if (annule) return
      if (!error) setEtat((data && data[0]) || null)
      setChargeFait(true)
    })
    return () => { annule = true }
  }, [])

  // « Ce que j'ai économisé » : seulement sur la rubrique, carte active. Erreur = encadré absent.
  const pageActive = page && etat?.etat === 'actif'
  useEffect(() => {
    if (!pageActive) return undefined
    let annule = false
    supabase.rpc('mes_economies').then(({ data, error }) => {
      if (annule) return
      setEconomies(!error && Array.isArray(data) ? data : [])
    })
    return () => { annule = true }
  }, [pageActive])

  const clubs = Array.isArray(etat?.clubs) ? etat.clubs : []
  const club = clubs[Math.min(clubIdx, Math.max(clubs.length - 1, 0))]
  const clubId = club?.club_id
  const actif = etat?.etat === 'actif'

  // QR renouvelé en arrière-plan, minuteur nettoyé au démontage et à chaque changement de club.
  useEffect(() => {
    if (!actif || !clubId || !(page || plein)) return undefined
    let annule = false
    const nouveau = async () => {
      if (document.visibilityState === 'hidden') return
      const { data, error } = await supabase.rpc('jeton_carte', { p_club_id: clubId })
      if (annule) return
      if (error) { setQr(null); setErreur(messageErreur(error)); return }
      setErreur('')
      setQr((data && data[0]) || null)
    }
    nouveau()
    const minuteur = setInterval(nouveau, RENOUVELLEMENT_MS)
    const auRetour = () => { if (document.visibilityState === 'visible') nouveau() }
    document.addEventListener('visibilitychange', auRetour)
    return () => {
      annule = true
      clearInterval(minuteur)
      document.removeEventListener('visibilitychange', auRetour)
    }
  }, [actif, clubId, page, plein])

  // Plein écran : Échap ferme, défilement du fond bloqué, écran gardé allumé si le navigateur le permet.
  useEffect(() => {
    if (!plein) return undefined
    let verrou = null
    let ferme = false
    const demander = async () => {
      try {
        if (navigator.wakeLock && document.visibilityState === 'visible') {
          const v = await navigator.wakeLock.request('screen')
          if (ferme) v.release().catch(() => {}); else verrou = v
        }
      } catch { /* non disponible : l'écran s'éteindra normalement */ }
    }
    demander()
    const auRetour = () => { if (document.visibilityState === 'visible') demander() }
    const auClavier = (e) => { if (e.key === 'Escape') setPlein(false) }
    document.addEventListener('visibilitychange', auRetour)
    document.addEventListener('keydown', auClavier)
    const avant = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      ferme = true
      if (verrou) verrou.release().catch(() => {})
      document.removeEventListener('visibilitychange', auRetour)
      document.removeEventListener('keydown', auClavier)
      document.body.style.overflow = avant
    }
  }, [plein])

  const activer = async () => {
    setBusy(true); setErreur('')
    const { error } = await supabase.rpc('activer_avantages')
    setBusy(false)
    if (error) { setErreur(messageErreur(error)); return }
    setConsent(false)
    await charger()
  }
  const desactiver = async () => {
    if (!confirm('Désactiver tes avantages partenaires ? Ta carte disparaît tout de suite. Tu pourras la réactiver quand tu veux.')) return
    setBusy(true); setErreur('')
    const { error } = await supabase.rpc('desactiver_avantages')
    setBusy(false)
    if (error) { setErreur(messageErreur(error)); return }
    setQr(null)
    await charger()
  }

  if (!chargeFait || !etat) return null
  if (etat.etat === 'fonction_fermee' || etat.etat === 'sans_club') return null

  const carte = { background: colors.background.surface, border: `1px solid ${colors.border.subtle}`, borderLeft: `3px solid ${colors.accent.blue}`, borderRadius: 12, padding: 14, ...style }
  const titre = <p style={{ margin: '0 0 8px', fontWeight: 800, fontSize: 15, color: colors.text.primary }}>Avantages partenaires</p>
  const texte = { margin: '0 0 8px', fontSize: 13, color: colors.text.secondary, lineHeight: 1.5 }
  const bouton = (plein) => ({ minHeight: 44, padding: '8px 16px', borderRadius: 10, fontSize: 14, fontWeight: 700, cursor: busy ? 'default' : 'pointer', border: `1px solid ${colors.accent.brand}`, background: plein ? colors.accent.brand : 'transparent', color: plein ? colors.accent.onBrand : colors.accent.brand, opacity: busy ? 0.6 : 1 })

  // Accueil : seul l'état actif ouvre la carte ; à activer renvoie vers la rubrique ; le reste n'affiche rien.
  if (raccourci && etat.etat !== 'actif' && etat.etat !== 'a_activer') return null
  if (raccourci && etat.etat === 'a_activer') {
    return (
      <button type="button" onClick={() => onOuvrirPage && onOuvrirPage()}
        style={{ ...carte, width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, cursor: 'pointer', textAlign: 'left', font: 'inherit', color: colors.text.primary }}>
        <span>
          <span style={{ display: 'block', fontWeight: 800, fontSize: 15 }}>Avantages partenaires</span>
          <span style={{ display: 'block', fontSize: 13, color: colors.text.secondary, marginTop: 2 }}>Activer ma carte et voir les offres</span>
        </span>
        <span aria-hidden="true" style={{ color: colors.accent.blue, fontWeight: 800, fontSize: 18 }}>›</span>
      </button>
    )
  }
  if (etat.etat === 'moins_de_15_ans') {
    return <div style={carte}>{titre}<p style={{ ...texte, margin: 0 }}>Les avantages partenaires sont réservés à partir de 15 ans.</p></div>
  }
  if (etat.etat === 'date_naissance_inconnue') {
    return <div style={carte}>{titre}<p style={{ ...texte, margin: 0 }}>Ta date de naissance n'est pas renseignée. Vois avec ton éducateur pour l'ajouter : les avantages s'ouvriront ensuite.</p></div>
  }

  const offres = club?.offres || []
  const listeOffres = (
    <div style={{ marginBottom: 10 }}>
      {offres.length === 0 && <p style={{ ...texte, color: colors.text.faint }}>Aucune offre en cours pour le moment.</p>}
      {offres.map(o => (
        <div key={o.offre_id} style={{ padding: '8px 0', borderTop: `1px solid ${colors.border.subtle}` }}>
          <p style={{ margin: 0, fontSize: 14, fontWeight: 700, color: colors.text.primary }}>{o.entreprise}</p>
          <p style={{ margin: '2px 0 0', fontSize: 13, color: colors.accent.blue, fontWeight: 700 }}>{resume(o)}</p>
          {o.conditions && <p style={{ margin: '2px 0 0', fontSize: 12, color: colors.text.secondary }}>{o.conditions}</p>}
          <p style={{ margin: '2px 0 0', fontSize: 12, color: colors.text.faint }}>
            {o.date_fin ? `Jusqu'au ${date(o.date_fin)}` : 'Sans date de fin'}{o.reservee_majeurs ? ' · 18 ans et plus' : ''}
          </p>
        </div>
      ))}
    </div>
  )
  const choixClub = clubs.length > 1 && (
    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
      {clubs.map((c, i) => (
        <button key={c.club_id} type="button" onClick={() => setClubIdx(i)}
          style={{ minHeight: 36, padding: '6px 12px', borderRadius: 18, fontSize: 13, fontWeight: 700, cursor: 'pointer', border: `1px solid ${colors.accent.blue}`, background: i === clubIdx ? colors.accent.blue : 'transparent', color: i === clubIdx ? '#fff' : colors.accent.blue }}>
          {c.club_nom || 'Club'}
        </button>
      ))}
    </div>
  )
  const messageErreurBloc = erreur && <p role="alert" style={{ margin: '0 0 8px', fontSize: 13, color: colors.accent.red || '#ef4444' }}>{erreur}</p>

  if (etat.etat === 'a_activer') {
    return (
      <div style={carte}>
        {titre}
        <p style={texte}>Ton club a des partenaires qui offrent des avantages aux adhérents. Active ta carte pour en profiter chez eux.</p>
        {choixClub}
        {listeOffres}
        <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', margin: '0 0 10px', fontSize: 13, color: colors.text.secondary, lineHeight: 1.5, cursor: 'pointer' }}>
          <input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} style={{ marginTop: 3, width: 18, height: 18, flexShrink: 0 }} />
          <span>
            J'accepte que mon club et ses partenaires enregistrent mes passages en caisse (date, montant) pour calculer les avantages. Les partenaires ne voient jamais mon nom. Je peux désactiver à tout moment.{' '}
            <a href="/confidentialite" target="_blank" rel="noopener noreferrer" style={{ color: colors.accent.blue }}>Politique de confidentialité</a>
          </span>
        </label>
        {messageErreurBloc}
        <button type="button" disabled={!consent || busy} onClick={activer} style={{ ...bouton(true), opacity: !consent || busy ? 0.5 : 1 }}>
          {busy ? 'Activation…' : 'Activer mes avantages'}
        </button>
      </div>
    )
  }

  const pleinEcran = plein && (
    <div role="dialog" aria-modal="true" aria-label={`Carte ${club?.club_nom || 'du club'}`}
      style={{ position: 'fixed', inset: 0, zIndex: 3000, background: '#f6f7f4', color: '#111', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 20, textAlign: 'center', overflowY: 'auto' }}>
      <button type="button" onClick={() => setPlein(false)} aria-label="Fermer la carte"
        style={{ position: 'absolute', top: 12, right: 12, minHeight: 44, minWidth: 44, padding: '8px 16px', borderRadius: 10, border: '1px solid #bbb', background: '#fff', color: '#111', fontSize: 15, fontWeight: 700, cursor: 'pointer' }}>Fermer</button>
      <p style={{ margin: '0 0 4px', fontSize: 13, letterSpacing: 1.5, textTransform: 'uppercase', color: '#555', fontWeight: 700 }}>Carte avantages</p>
      <p style={{ margin: '0 0 16px', fontSize: 24, fontWeight: 800 }}>{club?.club_nom || 'Mon club'}</p>
      {qr ? (
        <>
          <div style={{ background: '#fff', padding: 16, borderRadius: 16, boxShadow: '0 2px 12px rgba(0,0,0,0.12)' }}>
            <QRCodeSVG value={qr.jeton} size={Math.min(320, (typeof window !== 'undefined' ? window.innerWidth : 360) - 72)} level="M" />
          </div>
          <p style={{ margin: '18px 0 2px', fontSize: 13, color: '#555' }}>Code à donner en caisse si le scan ne marche pas</p>
          <p style={{ margin: 0, fontSize: 40, fontWeight: 800, letterSpacing: 6, fontFamily: 'monospace' }}>{qr.code_court}</p>
        </>
      ) : (
        <p style={{ fontSize: 15, color: '#555' }}>{erreur || 'Préparation de ta carte…'}</p>
      )}
      <p style={{ margin: '20px 0 0', maxWidth: 320, fontSize: 13, color: '#555', lineHeight: 1.5 }}>Monte la luminosité de l'écran pour faciliter le scan. Ce QR se renouvelle tout seul : une capture d'écran ne servira pas longtemps.</p>
    </div>
  )

  // raccourci de l'accueil : un bouton qui ouvre la carte en plein écran
  if (raccourci) {
    return (
      <>
        <button type="button" onClick={() => setPlein(true)}
          style={{ ...carte, width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, cursor: 'pointer', textAlign: 'left', font: 'inherit', color: colors.text.primary }}>
          <span>
            <span style={{ display: 'block', fontWeight: 800, fontSize: 15 }}>Ma carte avantages</span>
            <span style={{ display: 'block', fontSize: 13, color: colors.text.secondary, marginTop: 2 }}>{club?.club_nom || 'Mon club'} : à montrer en caisse</span>
          </span>
          <span aria-hidden="true" style={{ color: colors.accent.blue, fontWeight: 800, fontSize: 18 }}>›</span>
        </button>
        {pleinEcran}
      </>
    )
  }

  // actif, version rubrique
  const euros = (n) => Number(n || 0).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  const lignesEco = economies.filter(l => Number(l.nb_achats) > 0)
  const totalEco = lignesEco.reduce((t, l) => t + Number(l.total_remises || 0), 0)
  const encadreEconomies = lignesEco.length > 0 && (
    <div style={{ ...carte, borderLeft: `3px solid ${colors.accent.blue}`, margin: '0 0 20px' }}>
      <p style={{ margin: 0, fontSize: 13, color: colors.text.secondary }}>Cette saison, grâce aux partenaires de {lignesEco.length > 1 ? 'tes clubs' : 'ton club'}</p>
      <p style={{ margin: '4px 0', lineHeight: 1 }}>
        <span style={{ fontFamily: "'Barlow Condensed', 'Barlow', sans-serif", fontWeight: 800, fontSize: 48, color: colors.accent.blue }}>{euros(totalEco)} €</span>
        <span style={{ marginLeft: 8, fontSize: 14, fontWeight: 600, color: colors.text.secondary }}>économisés</span>
      </p>
      <p style={{ margin: 0, fontSize: 12, color: colors.text.faint }}>
        {lignesEco.reduce((t, l) => t + Number(l.nb_achats), 0)} achat{lignesEco.reduce((t, l) => t + Number(l.nb_achats), 0) > 1 ? 's' : ''} depuis le 1er juillet
        {lignesEco.length > 1 ? ` · ${lignesEco.map(l => `${l.club_nom || 'Club'} ${euros(l.total_remises)} €`).join(' · ')}` : ''}
      </p>
    </div>
  )

  if (page) {
    return (
      <div style={style}>
        {choixClub}
        <div style={{ ...carte, borderLeft: `1px solid ${colors.border.subtle}`, textAlign: 'center', padding: 20, maxWidth: 420, margin: '0 auto 20px' }}>
          <p style={{ margin: '0 0 12px', fontWeight: 800, fontSize: 18, color: colors.text.primary }}>Ma carte {club?.club_nom || 'du club'}</p>
          {qr && actif ? (
            <>
              <div style={{ display: 'inline-block', background: '#fff', padding: 12, borderRadius: 12 }}>
                <QRCodeSVG value={qr.jeton} size={Math.max(180, Math.min(280, (typeof window !== 'undefined' ? window.innerWidth : 360) - 110))} level="M" />
              </div>
              <p style={{ margin: '12px 0 0', fontSize: 13, color: colors.text.faint }}>Code à donner en caisse si le scan ne marche pas</p>
              <p style={{ margin: '2px 0 0', fontSize: 36, fontWeight: 800, letterSpacing: 4, color: colors.text.primary, fontFamily: 'monospace' }}>{qr.code_court}</p>
              <p style={{ margin: '6px 0 0', fontSize: 12, color: colors.text.faint }}>Ce QR se renouvelle tout seul. Une capture d'écran ne servira pas longtemps.</p>
            </>
          ) : (
            <p style={{ ...texte, color: colors.text.faint }}>{erreur ? '' : 'Préparation de ta carte…'}</p>
          )}
          <div><button type="button" onClick={() => setPlein(true)} style={{ ...bouton(true), marginTop: 12 }}>Afficher ma carte</button></div>
          {messageErreurBloc}
        </div>
        {pleinEcran}
        {encadreEconomies}
        <p style={{ margin: '0 0 10px', fontWeight: 800, fontSize: 15, color: colors.text.primary }}>Tes avantages chez les partenaires</p>
        {offres.length === 0 ? <p style={{ ...texte, color: colors.text.faint }}>Aucune offre en cours pour le moment.</p> : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 12, marginBottom: 20 }}>
            {offres.map(o => <OffreFidelite key={o.offre_id} o={o} colors={colors} />)}
          </div>
        )}
        <button type="button" disabled={busy} onClick={desactiver} style={bouton(false)}>Désactiver mes avantages</button>
      </div>
    )
  }

  // actif
  return (
    <div style={carte}>
      {titre}
      {choixClub}
      <div style={{ textAlign: 'center', margin: '4px 0 12px' }}>
        {qr && actif ? (
          <>
            <div style={{ display: 'inline-block', background: '#fff', padding: 12, borderRadius: 12 }}>
              <QRCodeSVG value={qr.jeton} size={176} level="M" />
            </div>
            <p style={{ margin: '8px 0 0', fontSize: 12, color: colors.text.faint }}>Code à donner en caisse si le scan ne marche pas</p>
            <p style={{ margin: '2px 0 0', fontSize: 22, fontWeight: 800, letterSpacing: 3, color: colors.text.primary, fontFamily: 'monospace' }}>{qr.code_court}</p>
            <p style={{ margin: '4px 0 0', fontSize: 12, color: colors.text.faint }}>Ce QR se renouvelle tout seul. Une capture d'écran ne servira pas longtemps.</p>
          </>
        ) : (
          <p style={{ ...texte, color: colors.text.faint }}>{erreur ? '' : 'Préparation de ta carte…'}</p>
        )}
      </div>
      {messageErreurBloc}
      {listeOffres}
      <button type="button" disabled={busy} onClick={desactiver} style={bouton(false)}>Désactiver mes avantages</button>
    </div>
  )
}
