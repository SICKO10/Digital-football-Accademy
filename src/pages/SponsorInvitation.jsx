import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../supabase'
import { useColors } from '../lib/theme'
import { assurerCompteSponsor } from '../lib/compteSponsor'
import { messageErreurSponsor } from '../lib/secteursSponsor'
import { formatDate, couleurClub } from '../components/espaceSponsor/formatSponsor'
import { Logo } from '../components/espaceSponsor/PetitsElements'

const CLE_JETON = 'sponsor_invitation_jeton'
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const garderJeton = (j) => { try { sessionStorage.setItem(CLE_JETON, j) } catch { /* stockage indisponible */ } }
const oublierJeton = () => { try { sessionStorage.removeItem(CLE_JETON) } catch { /* stockage indisponible */ } }

const MESSAGES_ETAT = {
  expiree: 'Ce lien d\'invitation a expiré. Demandez un nouveau lien au club.',
  utilisee: 'Cette invitation a déjà été utilisée.',
  annulee: 'Cette invitation a été annulée par le club. Demandez un nouveau lien.',
}


const styles = colors => ({
  bouton: { background: colors.accent.green, color: colors.black, border: 'none', padding: '12px 20px', borderRadius: '8px', fontSize: '14px', fontWeight: 700, cursor: 'pointer' },
  boutonDiscret: { background: 'transparent', color: colors.text.secondary, border: `1px solid ${colors.border.strong}`, padding: '12px 20px', borderRadius: '8px', fontSize: '14px', cursor: 'pointer' },
})

// Page ouverte par le lien d'invitation envoyé par le club.
// Non connecté : le jeton est gardé, le sponsor se connecte ou crée son compte,
// puis /sponsor le ramène ici. Connecté : aperçu, puis acceptation.
function SponsorInvitation() {
  const colors = useColors()
  const { bouton, boutonDiscret } = styles(colors)
  const { jeton } = useParams()
  const navigate = useNavigate()
  const [etat, setEtat] = useState('chargement') // chargement | deconnecte | apercu | refus | erreur
  const [apercu, setApercu] = useState(null)
  const [compte, setCompte] = useState(null)
  const [message, setMessage] = useState('')
  const [envoi, setEnvoi] = useState(false)

  useEffect(() => {
    let actif = true
    ;(async () => {
      if (!UUID.test(jeton || '')) { setMessage(messageErreurSponsor({ message: 'INVITATION_INCONNUE' })); setEtat('refus'); return }
      const { data: { session } } = await supabase.auth.getSession()
      if (!actif) return
      if (!session) { garderJeton(jeton); setEtat('deconnecte'); return }
      const { data: profil } = await supabase.from('profiles').select('plan').eq('id', session.user.id).maybeSingle()
      if (!actif) return
      if (profil?.plan !== 'sponsor') {
        setMessage('Cette invitation est réservée aux comptes sponsor. Vous êtes connecté avec un autre type de compte : déconnectez-vous puis créez un compte sponsor gratuit.')
        setEtat('refus'); return
      }
      const { compte: c, erreur: e } = await assurerCompteSponsor()
      if (!actif) return
      if (e) { setMessage(messageErreurSponsor(e)); setEtat('erreur'); return }
      setCompte(c)
      const { data, error } = await supabase.rpc('apercu_invitation_sponsor', { p_jeton: jeton })
      if (!actif) return
      if (error) { setMessage(messageErreurSponsor(error)); setEtat('erreur'); return }
      const ligne = data?.[0]
      if (!ligne) { oublierJeton(); setMessage(messageErreurSponsor({ message: 'INVITATION_INCONNUE' })); setEtat('refus'); return }
      if (ligne.etat !== 'valide') { oublierJeton(); setMessage(MESSAGES_ETAT[ligne.etat] || 'Cette invitation n\'est plus valable.'); setEtat('refus'); return }
      setApercu(ligne)
      setEtat('apercu')
    })()
    return () => { actif = false }
  }, [jeton])

  const accepter = async () => {
    setEnvoi(true); setMessage('')
    const { data, error } = await supabase.rpc('accepter_invitation_sponsor', { p_jeton: jeton })
    setEnvoi(false)
    if (error) {
      if (['INVITATION_UTILISEE', 'INVITATION_ANNULEE', 'INVITATION_EXPIREE', 'INVITATION_INCONNUE'].includes(error.message)) oublierJeton()
      setMessage(messageErreurSponsor(error))
      return
    }
    oublierJeton()
    const sponsorId = data?.[0]?.sponsor_id
    navigate(sponsorId ? `/sponsor?fiche=${encodeURIComponent(sponsorId)}` : '/sponsor', { replace: true })
  }

  const enAttente = compte?.statut === 'en_attente_validation'

  return (
    <div style={{ minHeight: '100vh', background: colors.background.base, color: colors.text.primary, fontFamily: 'sans-serif', padding: '32px 16px' }}>
      <div style={{ maxWidth: '520px', margin: '0 auto' }}>
        <div style={{ fontSize: '20px', fontWeight: 700, marginBottom: '24px' }}>
          Digital<span style={{ color: colors.accent.green }}>Football</span>
        </div>

        {etat === 'chargement' && <p style={{ color: colors.text.dim }}>Chargement...</p>}

        {etat === 'deconnecte' && (
          <>
            <h1 style={{ fontSize: '22px', margin: '0 0 12px' }}>Vous êtes invité à rejoindre votre espace sponsor</h1>
            <p style={{ color: colors.text.secondary, lineHeight: 1.6 }}>
              Un club vous a ouvert un accès à son espace sponsor : votre contrat, vos contreparties et vos versements au même endroit. Connectez-vous ou créez un compte sponsor gratuit, vous reviendrez ici automatiquement pour accepter.
            </p>
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '20px' }}>
              <button onClick={() => navigate('/login')} style={bouton}>Me connecter</button>
              <button onClick={() => navigate('/register-sponsor')} style={boutonDiscret}>Créer mon compte sponsor</button>
            </div>
          </>
        )}

        {etat === 'apercu' && apercu && (
          <>
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '16px' }}>
              <Logo url={apercu.club_avatar_url} nom={apercu.club_nom} couleur={couleurClub(null)} taille={56} />
              <div>
                <h1 style={{ fontSize: '20px', margin: 0 }}>{apercu.club_nom || 'Un club'}</h1>
                <p style={{ margin: '4px 0 0', color: colors.text.dim, fontSize: '13px' }}>vous invite à rejoindre son espace sponsor</p>
              </div>
            </div>
            <p style={{ color: colors.text.secondary, lineHeight: 1.6 }}>
              Fiche concernée : <strong style={{ color: colors.text.primary }}>{apercu.entreprise}</strong>. En acceptant, cette fiche sera rattachée à votre compte{compte?.raison_sociale ? ` (${compte.raison_sociale})` : ''} et vous pourrez consulter votre contrat, vos versements et vos contreparties.
            </p>
            <p style={{ color: colors.text.dim, fontSize: '13px' }}>Lien valable jusqu'au {formatDate(apercu.expire_le)}.</p>
            {enAttente && (
              <p style={{ color: colors.accent.amber, lineHeight: 1.6 }}>
                Votre compte est en cours de validation. Vous pourrez accepter cette invitation dès qu'il sera validé : revenez sur ce lien à ce moment-là.
              </p>
            )}
            {message && <p style={{ color: colors.accent.red, lineHeight: 1.6 }}>{message}</p>}
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '20px' }}>
              <button onClick={accepter} disabled={envoi || enAttente} style={{ ...bouton, opacity: envoi || enAttente ? 0.5 : 1, cursor: envoi || enAttente ? 'default' : 'pointer' }}>
                {envoi ? 'Un instant...' : 'Accepter l\'invitation'}
              </button>
              <button onClick={() => { oublierJeton(); navigate('/sponsor') }} style={boutonDiscret}>Plus tard</button>
            </div>
          </>
        )}

        {(etat === 'refus' || etat === 'erreur') && (
          <>
            <p style={{ color: etat === 'erreur' ? colors.accent.red : colors.text.secondary, lineHeight: 1.6 }}>{message}</p>
            <button onClick={() => { oublierJeton(); navigate('/sponsor') }} style={{ ...boutonDiscret, marginTop: '16px' }}>Aller à mon espace</button>
          </>
        )}
      </div>
    </div>
  )
}

export default SponsorInvitation
