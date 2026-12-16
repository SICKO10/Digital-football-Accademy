import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../supabase'
import { colors } from '../tokens'
import { messageErreurSponsor } from '../lib/secteursSponsor'
import { formatDate } from '../components/espaceSponsor/formatSponsor'
import { UUID, garderJetonVendeur, oublierJetonVendeur } from '../lib/invitationVendeur'

// Messages propres au vendeur (le texte de l'étape 1 parle du « club »).
const MESSAGES_VENDEUR = {
  INVITATION_INCONNUE: 'Ce lien d\'invitation n\'existe pas. Demandez un nouveau lien à votre employeur.',
  INVITATION_UTILISEE: 'Cette invitation a déjà été utilisée.',
  INVITATION_ANNULEE: 'Cette invitation a été annulée. Demandez un nouveau lien à votre employeur.',
  INVITATION_EXPIREE: 'Ce lien d\'invitation a expiré. Demandez un nouveau lien à votre employeur.',
  PAS_UN_COMPTE_SPONSOR: 'Ce lien s\'ouvre avec un compte vendeur. Créez-en un avec l\'adresse e-mail qui a reçu l\'invitation.',
  DEJA_MEMBRE: 'Ce compte est déjà rattaché à une entreprise : il ne peut pas devenir vendeur d\'une autre. Créez un compte vendeur avec une autre adresse e-mail.',
  COMPTE_INACTIF: 'Le compte de cette entreprise n\'est pas actif pour le moment. Réessayez plus tard.',
}
const message = (e) => MESSAGES_VENDEUR[e?.message] || messageErreurSponsor(e)

const ETATS_REFUS = {
  utilisee: MESSAGES_VENDEUR.INVITATION_UTILISEE,
  annulee: MESSAGES_VENDEUR.INVITATION_ANNULEE,
  expiree: MESSAGES_VENDEUR.INVITATION_EXPIREE,
  indisponible: MESSAGES_VENDEUR.COMPTE_INACTIF,
}

const bouton = { background: colors.accent.green, color: colors.background.base, border: 'none', padding: '14px 20px', borderRadius: '10px', fontSize: '15px', fontWeight: 700, cursor: 'pointer', minHeight: '48px' }
const boutonDiscret = { background: 'transparent', color: colors.text.secondary, border: '1px solid #333', padding: '14px 20px', borderRadius: '10px', fontSize: '15px', cursor: 'pointer', minHeight: '48px' }

// Page ouverte par le lien que le gérant envoie à son vendeur.
// Non connecté : le lien est gardé, le vendeur crée son compte ou se connecte,
// puis l'accueil le ramène ici. Connecté : aperçu, puis acceptation, puis caisse.
export default function InvitationVendeur() {
  const { jeton } = useParams()
  const navigate = useNavigate()
  const [etat, setEtat] = useState('chargement') // chargement | deconnecte | apercu | refus | erreur
  const [apercu, setApercu] = useState(null)
  const [texte, setTexte] = useState('')
  const [envoi, setEnvoi] = useState(false)

  useEffect(() => {
    let actif = true
    ;(async () => {
      if (!UUID.test(jeton || '')) { setTexte(MESSAGES_VENDEUR.INVITATION_INCONNUE); setEtat('refus'); return }
      const { data: { session } } = await supabase.auth.getSession()
      if (!actif) return
      if (!session) { garderJetonVendeur(jeton); setEtat('deconnecte'); return }
      const { data: profil } = await supabase.from('profiles').select('plan').eq('id', session.user.id).maybeSingle()
      if (!actif) return
      if (profil?.plan !== 'sponsor') {
        setTexte('Cette invitation est réservée aux comptes vendeur. Vous êtes connecté avec un autre type de compte : déconnectez-vous, puis créez un compte vendeur avec l\'adresse e-mail qui a reçu l\'invitation.')
        setEtat('refus'); return
      }
      const { data, error } = await supabase.rpc('apercu_invitation_vendeur', { p_jeton: jeton })
      if (!actif) return
      if (error) { setTexte(message(error)); setEtat('erreur'); return }
      const ligne = data?.[0]
      if (!ligne) { oublierJetonVendeur(); setTexte(MESSAGES_VENDEUR.INVITATION_INCONNUE); setEtat('refus'); return }
      if (ligne.etat !== 'valide') { oublierJetonVendeur(); setTexte(ETATS_REFUS[ligne.etat] || 'Cette invitation n\'est plus valable.'); setEtat('refus'); return }
      setApercu(ligne)
      setEtat('apercu')
    })()
    return () => { actif = false }
  }, [jeton])

  const accepter = async () => {
    if (envoi) return
    setEnvoi(true); setTexte('')
    const { error } = await supabase.rpc('accepter_invitation_vendeur', { p_jeton: jeton })
    setEnvoi(false)
    if (error) {
      if (['INVITATION_UTILISEE', 'INVITATION_ANNULEE', 'INVITATION_EXPIREE', 'INVITATION_INCONNUE'].includes(error.message)) oublierJetonVendeur()
      setTexte(message(error))
      return
    }
    oublierJetonVendeur()
    navigate('/caisse', { replace: true })
  }

  const deconnexion = async () => {
    garderJetonVendeur(jeton)
    await supabase.auth.signOut()
    navigate('/login')
  }

  const mauvaiseAdresse = apercu && apercu.adresse_ok === false

  return (
    <div style={{ minHeight: '100vh', background: colors.background.base, color: 'white', fontFamily: 'sans-serif', padding: '32px 16px' }}>
      <div style={{ maxWidth: '520px', margin: '0 auto' }}>
        <div style={{ fontSize: '20px', fontWeight: 700, marginBottom: '24px' }}>
          Digital<span style={{ color: colors.accent.green }}>Football</span>
        </div>

        {etat === 'chargement' && <p style={{ color: colors.text.dim }}>Chargement...</p>}

        {etat === 'deconnecte' && (
          <>
            <h1 style={{ fontSize: '22px', margin: '0 0 12px' }}>Vous êtes invité à utiliser la caisse</h1>
            <p style={{ color: colors.text.secondary, lineHeight: 1.6 }}>
              Une entreprise partenaire vous ouvre l'accès à la caisse : vous scannerez les cartes avantage des adhérents des clubs et vous saisirez le montant de l'achat. Créez votre compte vendeur avec l'adresse e-mail qui a reçu l'invitation (ou connectez-vous si vous en avez déjà un), vous reviendrez ici automatiquement.
            </p>
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '20px' }}>
              <button onClick={() => navigate(`/register-vendeur?jeton=${encodeURIComponent(jeton)}`)} style={bouton}>Créer mon compte vendeur</button>
              <button onClick={() => navigate('/login')} style={boutonDiscret}>J'ai déjà un compte</button>
            </div>
          </>
        )}

        {etat === 'apercu' && apercu && (
          <>
            <h1 style={{ fontSize: '22px', margin: '0 0 12px' }}>{apercu.entreprise}</h1>
            <p style={{ color: colors.text.secondary, lineHeight: 1.6 }}>
              vous invite comme vendeur. En acceptant, vous pourrez scanner les cartes avantage en caisse. Vous ne verrez ni les contrats, ni les chiffres de l'entreprise.
            </p>
            <p style={{ color: colors.text.dim, fontSize: '13px' }}>Lien valable jusqu'au {formatDate(apercu.expire_le)}.</p>
            {mauvaiseAdresse && (
              <p style={{ color: colors.accent.amber, lineHeight: 1.6 }}>
                Ce lien est réservé à une autre adresse e-mail que celle de votre connexion. Déconnectez-vous, puis connectez-vous (ou créez un compte) avec l'adresse qui a reçu l'invitation.
              </p>
            )}
            {texte && <p role="alert" style={{ color: colors.accent.red, lineHeight: 1.6 }}>{texte}</p>}
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '20px' }}>
              {mauvaiseAdresse ? (
                <button onClick={deconnexion} style={bouton}>Me déconnecter</button>
              ) : (
                <button onClick={accepter} disabled={envoi} style={{ ...bouton, opacity: envoi ? 0.5 : 1, cursor: envoi ? 'default' : 'pointer' }}>
                  {envoi ? 'Un instant...' : 'Accepter l\'invitation'}
                </button>
              )}
              <button onClick={() => navigate('/sponsor')} style={boutonDiscret}>Plus tard</button>
            </div>
          </>
        )}

        {(etat === 'refus' || etat === 'erreur') && (
          <>
            <p style={{ color: etat === 'erreur' ? colors.accent.red : colors.text.secondary, lineHeight: 1.6 }}>{texte}</p>
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '16px' }}>
              <button onClick={() => { oublierJetonVendeur(); navigate('/sponsor') }} style={boutonDiscret}>Aller à mon espace</button>
              <button onClick={deconnexion} style={boutonDiscret}>Me déconnecter</button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
