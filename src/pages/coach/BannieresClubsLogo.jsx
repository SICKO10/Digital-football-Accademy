import { useEffect, useRef, useState } from 'react'
import Card from '../../components/coachAdmin/Card'
import EcussonClub from '../../components/EcussonClub'
import BanniereEcran from '../../components/identite/BanniereEcran'
import { envoyerLogoClub, enregistrerLogoClub } from '../../lib/banniereClub'
import { evaluerLogo } from '../../lib/logoClub'

// Outil admin « Bannières clubs » (PLAN-bannieres-club.md, bloc 8) : logo du club.
// Kevin choisit un fichier, voit le logo dans la vraie bannière (et sur fond clair), puis l'enregistre :
// envoi chez Cloudinary dans le dossier du club, puis fonction SQL admin_logo_club (réservée aux admins).
// Rien n'est envoyé tant que Kevin n'a pas cliqué sur Enregistrer.
// Limite connue : le club garde son crayon sur l'écusson et peut remplacer le logo posé.

const PHOTO_APERCU = '/images/bannieres-club/planning.jpg'

// Dimensions d'une image locale (null si illisible).
function lireDimensions(url) {
  return new Promise(resolve => {
    const img = new Image()
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight })
    img.onerror = () => resolve(null)
    img.src = url
  })
}

export default function LogoClub({ club, c, onEnregistre }) {
  const [fichier, setFichier] = useState(null)
  const [apercu, setApercu] = useState(null) // adresse locale du fichier choisi
  const [verdict, setVerdict] = useState(null) // { erreur, avertissements }
  const [envoi, setEnvoi] = useState(false)
  const [message, setMessage] = useState(null)
  const champ = useRef(null)

  const effacerChoix = () => {
    setFichier(null); setVerdict(null)
    setApercu(ancien => { if (ancien) URL.revokeObjectURL(ancien); return null })
    if (champ.current) champ.current.value = ''
  }

  // Autre club choisi : on repart de zéro.
  useEffect(() => { effacerChoix(); setMessage(null) }, [club.id]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { if (apercu) URL.revokeObjectURL(apercu) }, [apercu])

  const choisir = async (e) => {
    const f = e.target.files?.[0]
    setMessage(null)
    if (!f) { effacerChoix(); return }
    const url = URL.createObjectURL(f)
    // Format et poids d'abord : inutile de lire les dimensions d'un fichier déjà refusé.
    let v = evaluerLogo({ type: f.type, size: f.size })
    if (!v.erreur) {
      const dim = await lireDimensions(url)
      v = dim ? evaluerLogo({ type: f.type, size: f.size, ...dim }) : { erreur: 'Cette image est illisible. Choisis un autre fichier.', avertissements: [] }
    }
    setApercu(ancien => { if (ancien) URL.revokeObjectURL(ancien); return url })
    setFichier(f)
    setVerdict(v)
  }

  const enregistrer = async () => {
    if (!fichier || verdict?.erreur || envoi) return
    setEnvoi(true); setMessage(null)
    try {
      const adresse = await envoyerLogoClub(club.id, fichier)
      const ecrite = await enregistrerLogoClub(club.id, adresse)
      onEnregistre(ecrite)
      effacerChoix()
      setMessage({ type: 'ok', texte: 'Logo enregistré. Le club le voit dès qu\'il recharge son dashboard.' })
    } catch (e) {
      console.error('Bannières clubs : logo', e)
      const refus = e?.code === '22023'
      setMessage({ type: 'erreur', texte: refus
        ? 'Logo refusé par la base (adresse ou club non valide). Vérifie que ce compte est bien un club payant, puis réessaie.'
        : 'Enregistrement impossible. Vérifie ta connexion et que ce compte est bien un club payant, puis réessaie. Le logo actuel n\'a pas changé.' })
    } finally { setEnvoi(false) }
  }

  const titre = { margin: '0 0 4px', fontSize: '15px', fontWeight: 800, color: c.text }
  const aide = { margin: '0 0 14px', fontSize: '12px', color: c.textMuted, lineHeight: 1.6, maxWidth: '760px' }
  const pret = !!fichier && !!verdict && !verdict.erreur && !envoi
  const nom = club.club || 'Club sans nom'
  const logoMontre = apercu || club.avatar_url || null

  return (
    <Card style={{ padding: '16px', marginBottom: '16px' }}>
      <h3 style={titre}>Logo du club</h3>
      <p style={aide}>
        Le logo s'affiche partout : bannière du dashboard, menu, documents PDF, espace sponsor. Image carrée, fond transparent de préférence (PNG ou WebP), 512 px de côté ou plus, 5 Mo au maximum.
        Un nouveau logo remplace l'ancien. Le club garde son crayon sur l'écusson et peut le changer de son côté.
      </p>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '18px', alignItems: 'center', marginBottom: '14px' }}>
        <div>
          <p style={{ margin: '0 0 6px', fontSize: '11px', color: c.textMuted, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Logo actuel</p>
          <EcussonClub nom={club.club} logo={club.avatar_url || null} taille={64} />
          {!club.avatar_url && <p style={{ margin: '4px 0 0', fontSize: '11px', color: c.textMuted }}>Pas encore de logo</p>}
        </div>
        <div style={{ flex: '1 1 260px' }}>
          <label htmlFor="logo-club-fichier" style={{ display: 'block', fontSize: '11px', color: c.textMuted, textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '6px' }}>
            {club.avatar_url ? 'Remplacer par' : 'Ajouter un logo'}
          </label>
          <input
            ref={champ}
            id="logo-club-fichier"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={choisir}
            disabled={envoi}
            style={{ fontSize: '13px', color: c.text, maxWidth: '100%' }}
          />
        </div>
      </div>

      {club.image_hero_url && (
        <div role="note" style={{ display: 'flex', gap: '12px', alignItems: 'center', margin: '0 0 14px', padding: '10px 12px', borderRadius: '8px', border: `1px solid ${c.warn}`, maxWidth: '760px' }}>
          <img src={club.image_hero_url} alt="" style={{ width: 48, height: 48, objectFit: 'cover', borderRadius: '8px', flexShrink: 0 }} />
          <p style={{ margin: 0, fontSize: '12px', color: c.text, lineHeight: 1.5 }}>
            Ce club a aussi choisi une grande image de logo (Mon club, Identité). Elle passe avant le logo ci-dessus dans le menu et l'en-tête de l'accueil, chez le club, ses éducateurs et ses joueurs. Le logo posé ici s'affiche partout ailleurs (bannières, cartes, documents).
          </p>
        </div>
      )}

      {verdict?.erreur && <p role="alert" style={{ margin: '0 0 12px', fontSize: '13px', fontWeight: 600, color: c.danger }}>{verdict.erreur}</p>}
      {verdict && !verdict.erreur && verdict.avertissements.map(a => (
        <p key={a} role="status" style={{ margin: '0 0 8px', fontSize: '12px', color: c.warn, lineHeight: 1.5 }}>{a}</p>
      ))}

      {apercu && !verdict?.erreur && (
        <div style={{ marginTop: '10px' }}>
          <p style={{ margin: '0 0 8px', fontSize: '11px', color: c.textMuted, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Aperçu avant enregistrement</p>
          <BanniereEcran
            titre="Planning"
            sousTitre={nom}
            ecusson={<EcussonClub nom={club.club} logo={logoMontre} taille={56} />}
            couleur={club.couleur_principale || null}
            photoUrl={PHOTO_APERCU}
          />
          <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '11px', color: c.textMuted }}>Sur fond clair (documents, menus) :</span>
            <span style={{ background: '#ffffff', border: `1px solid ${c.border}`, borderRadius: '8px', padding: '8px', display: 'inline-flex' }}>
              <EcussonClub nom={club.club} logo={apercu} taille={40} />
            </span>
          </div>
        </div>
      )}

      <div style={{ marginTop: '14px', display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
        <button type="button" disabled={!pret} onClick={enregistrer} style={{ minHeight: '44px', padding: '0 16px', borderRadius: '8px', fontSize: '13px', fontWeight: 700, fontFamily: 'Barlow, sans-serif', border: 'none', background: c.accent, color: '#fff', opacity: pret ? 1 : 0.5, cursor: pret ? 'pointer' : 'default' }}>
          {envoi ? 'Envoi du logo...' : 'Enregistrer le logo'}
        </button>
        {fichier && !envoi && (
          <button type="button" onClick={() => { effacerChoix(); setMessage(null) }} style={{ minHeight: '44px', padding: '0 16px', borderRadius: '8px', fontSize: '13px', fontWeight: 700, fontFamily: 'Barlow, sans-serif', background: 'transparent', color: c.text, border: `1px solid ${c.border}`, cursor: 'pointer' }}>
            Annuler
          </button>
        )}
      </div>

      {message && (
        <p role={message.type === 'ok' ? 'status' : 'alert'} style={{ margin: '12px 0 0', fontSize: '13px', fontWeight: 600, color: message.type === 'ok' ? c.success : c.danger }}>
          {message.texte}
        </p>
      )}
    </Card>
  )
}
