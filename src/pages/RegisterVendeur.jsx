import { useNavigate, useSearchParams } from 'react-router-dom'
import { useState } from 'react'
import { supabase } from '../supabase'
import { colors } from '../tokens'
import { UUID, garderJetonVendeur } from '../lib/invitationVendeur'

// Inscription d'un vendeur invité par un gérant : aucun SIRET, aucune
// entreprise (le compte entreprise est celui du gérant). Sans « entreprise_sponsor »
// dans les métadonnées, aucun compte entreprise n'est créé à la première connexion.
const champ = { width: '100%', background: colors.background.raised, border: '1px solid #333', borderRadius: '8px', padding: '12px', color: 'white', fontSize: '15px', boxSizing: 'border-box' }
const etiquette = { fontSize: '13px', color: colors.text.secondary, display: 'block', marginBottom: '6px' }

export default function RegisterVendeur() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const jetonUrl = params.get('jeton')
  const jeton = UUID.test(jetonUrl || '') ? jetonUrl : null
  const [f, setF] = useState({ prenom: '', nom: '', email: '', password: '' })
  const [cgu, setCgu] = useState(false)
  const [loading, setLoading] = useState(false)
  const [erreur, setErreur] = useState('')
  const [emailAConfirmer, setEmailAConfirmer] = useState(false)

  const maj = (k) => (e) => setF(prev => ({ ...prev, [k]: e.target.value }))

  const inscrire = async () => {
    if (loading) return
    setErreur('')
    if (!f.prenom.trim() || !f.nom.trim() || !f.email.trim() || !f.password) { setErreur('Veuillez remplir tous les champs.'); return }
    if (f.password.length < 6) { setErreur('Le mot de passe doit contenir au moins 6 caractères.'); return }
    if (jeton) garderJetonVendeur(jeton)
    setLoading(true)
    const { data, error } = await supabase.auth.signUp({
      email: f.email.trim(),
      password: f.password,
      options: { data: { prenom: f.prenom.trim(), nom: f.nom.trim(), plan: 'sponsor' } },
    })
    setLoading(false)
    if (error) { setErreur(error.message); return }
    if (!data.session) { setEmailAConfirmer(true); return }
    navigate(jeton ? `/sponsor/vendeur/${jeton}` : '/sponsor')
  }

  const enveloppe = (contenu) => (
    <div style={{ minHeight: '100vh', background: colors.background.base, color: 'white', fontFamily: 'sans-serif', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px 16px' }}>
      <div style={{ background: colors.background.surface, border: '1px solid #222', borderRadius: '16px', padding: '2rem 1.5rem', width: '100%', maxWidth: '460px', boxSizing: 'border-box' }}>
        <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
          <div style={{ fontSize: '20px', fontWeight: 700, marginBottom: '8px' }}>
            Digital<span style={{ color: colors.accent.green }}>Football</span>
          </div>
        </div>
        {contenu}
      </div>
    </div>
  )

  if (emailAConfirmer) {
    return enveloppe(
      <div style={{ textAlign: 'center' }}>
        <h1 style={{ fontSize: '22px', fontWeight: 700, margin: 0 }}>Vérifiez votre boîte mail</h1>
        <p style={{ color: colors.text.secondary, fontSize: '14px', lineHeight: 1.6, marginTop: '12px' }}>
          Nous vous avons envoyé un message pour confirmer votre adresse. Une fois confirmée, connectez-vous : vous reviendrez automatiquement accepter l'invitation.
        </p>
        <button onClick={() => navigate('/login')} style={{ marginTop: '16px', background: colors.accent.green, color: colors.background.base, border: 'none', padding: '12px 20px', borderRadius: '8px', fontSize: '14px', fontWeight: 700, cursor: 'pointer', minHeight: '44px' }}>
          Aller à la connexion
        </button>
      </div>
    )
  }

  const bloque = loading || !cgu

  return enveloppe(
    <>
      <h1 style={{ fontSize: '22px', fontWeight: 700, margin: '0 0 6px', textAlign: 'center' }}>Créer mon compte vendeur</h1>
      <p style={{ color: colors.text.dim, fontSize: '14px', margin: '0 0 1.25rem', textAlign: 'center', lineHeight: 1.5 }}>
        {jeton
          ? 'Utilisez l\'adresse e-mail qui a reçu l\'invitation : le lien ne marche qu\'avec elle.'
          : 'Ouvrez d\'abord le lien d\'invitation reçu de votre employeur, puis revenez ici depuis ce lien.'}
      </p>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
          <div>
            <label htmlFor="v-prenom" style={etiquette}>Prénom *</label>
            <input id="v-prenom" value={f.prenom} onChange={maj('prenom')} autoComplete="given-name" style={champ} />
          </div>
          <div>
            <label htmlFor="v-nom" style={etiquette}>Nom *</label>
            <input id="v-nom" value={f.nom} onChange={maj('nom')} autoComplete="family-name" style={champ} />
          </div>
        </div>
        <div>
          <label htmlFor="v-email" style={etiquette}>E-mail *</label>
          <input id="v-email" type="email" value={f.email} onChange={maj('email')} autoComplete="email" style={champ} />
        </div>
        <div>
          <label htmlFor="v-mdp" style={etiquette}>Mot de passe * (6 caractères minimum)</label>
          <input id="v-mdp" type="password" value={f.password} onChange={maj('password')} autoComplete="new-password" style={champ} />
        </div>
      </div>

      {erreur && <p role="alert" style={{ color: '#ff4444', fontSize: '13px', textAlign: 'center', marginTop: '1rem' }}>{erreur}</p>}

      <label style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', margin: '1.25rem 0 1rem', cursor: 'pointer' }}>
        <input type="checkbox" checked={cgu} onChange={(e) => setCgu(e.target.checked)}
          style={{ marginTop: '2px', accentColor: colors.accent.green, width: '18px', height: '18px', flexShrink: 0 }} />
        <span style={{ fontSize: '13px', color: colors.text.secondary, lineHeight: 1.5 }}>
          J'ai lu et j'accepte les{' '}
          <a href="/cgu" target="_blank" rel="noopener noreferrer" style={{ color: colors.accent.green }}>conditions générales d'utilisation</a>.
        </span>
      </label>

      <button onClick={inscrire} disabled={bloque}
        style={{ width: '100%', minHeight: '48px', background: bloque ? colors.border.strong : colors.accent.green, color: bloque ? colors.text.dim : colors.background.base, border: 'none', padding: '13px', borderRadius: '8px', fontSize: '15px', fontWeight: 700, cursor: bloque ? 'not-allowed' : 'pointer' }}>
        {loading ? 'Création en cours...' : 'Créer mon compte vendeur'}
      </button>

      <p style={{ textAlign: 'center', fontSize: '13px', color: colors.text.dim, marginTop: '1rem' }}>
        <span onClick={() => navigate('/login')} style={{ color: colors.accent.green, cursor: 'pointer' }}>
          J'ai déjà un compte, me connecter
        </span>
      </p>
    </>
  )
}
