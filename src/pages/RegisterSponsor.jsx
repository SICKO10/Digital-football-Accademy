import { useNavigate } from 'react-router-dom'
import { useState } from 'react'
import { supabase } from '../supabase'
import { colors } from '../tokens'
import { SECTEURS_SPONSOR, MESSAGE_TABAC, MESSAGE_VALIDATION, secteurParCode, messageErreurSponsor } from '../lib/secteursSponsor'
import { assurerCompteSponsor } from '../lib/compteSponsor'

// Inscription gratuite d'un sponsor : aucun paiement, aucun Stripe.
const champ = { width: '100%', background: colors.background.raised, border: '1px solid #333', borderRadius: '8px', padding: '10px 12px', color: 'white', fontSize: '14px', boxSizing: 'border-box' }
const etiquette = { fontSize: '13px', color: colors.text.secondary, display: 'block', marginBottom: '6px' }

function RegisterSponsor() {
  const navigate = useNavigate()
  const [f, setF] = useState({
    prenom: '', nom: '', email: '', password: '',
    raison_sociale: '', siret: '', secteur: '', adresse: '',
    contact_nom: '', contact_telephone: '',
  })
  const [cgu, setCgu] = useState(false)
  const [loading, setLoading] = useState(false)
  const [erreur, setErreur] = useState('')
  const [emailAConfirmer, setEmailAConfirmer] = useState(false)

  const maj = (k) => (e) => setF(prev => ({ ...prev, [k]: e.target.value }))
  const secteur = secteurParCode(f.secteur)
  const tabac = secteur?.refuse === true

  const inscrire = async () => {
    setErreur('')
    if (tabac) { setErreur(MESSAGE_TABAC); return }
    const siret = f.siret.replace(/\s/g, '')
    if (!f.prenom.trim() || !f.nom.trim() || !f.email.trim() || !f.password || !f.raison_sociale.trim() || !f.secteur) {
      setErreur('Veuillez remplir tous les champs obligatoires.')
      return
    }
    if (!/^[0-9]{14}$/.test(siret)) { setErreur('Le SIRET doit contenir 14 chiffres.'); return }
    if (f.password.length < 6) { setErreur('Le mot de passe doit contenir au moins 6 caractères.'); return }

    setLoading(true)
    const { data, error } = await supabase.auth.signUp({
      email: f.email.trim(),
      password: f.password,
      options: {
        data: {
          prenom: f.prenom.trim(),
          nom: f.nom.trim(),
          plan: 'sponsor',
          club: f.raison_sociale.trim(),
          // Gardé pour créer le compte entreprise à la première session.
          entreprise_sponsor: {
            raison_sociale: f.raison_sociale.trim(),
            siret,
            secteur: f.secteur,
            adresse: f.adresse.trim(),
            contact_nom: f.contact_nom.trim() || `${f.prenom.trim()} ${f.nom.trim()}`,
            contact_email: f.email.trim(),
            contact_telephone: f.contact_telephone.trim(),
          },
        },
      },
    })
    if (error) { setErreur(error.message); setLoading(false); return }

    if (!data.session) {
      // Confirmation de l'e-mail demandée : le compte entreprise sera créé à la première connexion.
      setEmailAConfirmer(true)
      setLoading(false)
      return
    }

    const { erreur: errCompte } = await assurerCompteSponsor()
    setLoading(false)
    if (errCompte) { setErreur(messageErreurSponsor(errCompte)); return }
    navigate('/sponsor')
  }

  const carte = (contenu) => (
    <div style={{ minHeight: '100vh', background: colors.background.base, color: 'white', fontFamily: 'sans-serif', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px 16px' }}>
      <div style={{ background: colors.background.surface, border: '1px solid #222', borderRadius: '16px', padding: '2rem 1.5rem', width: '100%', maxWidth: '520px', boxSizing: 'border-box' }}>
        <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
          <div style={{ fontSize: '20px', fontWeight: 700, marginBottom: '8px' }}>
            Digital<span style={{ color: colors.accent.green }}>Football</span>
          </div>
          {contenu}
        </div>
      </div>
    </div>
  )

  if (emailAConfirmer) {
    return carte(
      <>
        <h1 style={{ fontSize: '22px', fontWeight: 700 }}>Vérifiez votre boîte mail</h1>
        <p style={{ color: colors.text.secondary, fontSize: '14px', lineHeight: 1.6, marginTop: '12px' }}>
          Nous vous avons envoyé un message pour confirmer votre adresse. Une fois confirmée, connectez-vous : votre espace sponsor se créera automatiquement.
        </p>
        <button onClick={() => navigate('/login')} style={{ marginTop: '16px', background: colors.accent.green, color: colors.background.base, border: 'none', padding: '12px 20px', borderRadius: '8px', fontSize: '14px', fontWeight: 700, cursor: 'pointer' }}>
          Aller à la connexion
        </button>
      </>
    )
  }

  const bloque = loading || !cgu || tabac

  return (
    <div style={{ minHeight: '100vh', background: colors.background.base, color: 'white', fontFamily: 'sans-serif', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px 16px' }}>
      <div style={{ background: colors.background.surface, border: '1px solid #222', borderRadius: '16px', padding: '2rem 1.5rem', width: '100%', maxWidth: '520px', boxSizing: 'border-box' }}>
        <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
          <div style={{ fontSize: '20px', fontWeight: 700, marginBottom: '8px' }}>
            Digital<span style={{ color: colors.accent.green }}>Football</span>
          </div>
          <h1 style={{ fontSize: '22px', fontWeight: 700, margin: 0 }}>Créer mon espace sponsor</h1>
          <p style={{ color: colors.text.dim, fontSize: '14px', marginTop: '6px' }}>Gratuit. Suivez vos contrats avec les clubs que vous soutenez.</p>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <p style={{ margin: 0, fontSize: '12px', fontWeight: 700, color: colors.text.faint, textTransform: 'uppercase', letterSpacing: '1px' }}>Vous</p>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
            <div>
              <label style={etiquette}>Prénom *</label>
              <input value={f.prenom} onChange={maj('prenom')} autoComplete="given-name" style={champ} />
            </div>
            <div>
              <label style={etiquette}>Nom *</label>
              <input value={f.nom} onChange={maj('nom')} autoComplete="family-name" style={champ} />
            </div>
          </div>
          <div>
            <label style={etiquette}>E-mail *</label>
            <input type="email" value={f.email} onChange={maj('email')} autoComplete="email" style={champ} />
          </div>
          <div>
            <label style={etiquette}>Mot de passe * (6 caractères minimum)</label>
            <input type="password" value={f.password} onChange={maj('password')} autoComplete="new-password" style={champ} />
          </div>

          <p style={{ margin: '0.5rem 0 0', fontSize: '12px', fontWeight: 700, color: colors.text.faint, textTransform: 'uppercase', letterSpacing: '1px' }}>Votre entreprise</p>
          <div>
            <label style={etiquette}>Raison sociale *</label>
            <input value={f.raison_sociale} onChange={maj('raison_sociale')} autoComplete="organization" style={champ} />
          </div>
          <div>
            <label style={etiquette}>SIRET * (14 chiffres)</label>
            <input value={f.siret} onChange={maj('siret')} inputMode="numeric" placeholder="123 456 789 01234" style={champ} />
          </div>
          <div>
            <label style={etiquette}>Secteur d'activité *</label>
            <select value={f.secteur} onChange={maj('secteur')} style={champ}>
              <option value="">Choisir un secteur</option>
              {SECTEURS_SPONSOR.map(s => <option key={s.code} value={s.code}>{s.label}</option>)}
            </select>
          </div>
          {tabac && (
            <p style={{ margin: 0, color: colors.accent.red, fontSize: '13px', lineHeight: 1.5 }}>{MESSAGE_TABAC}</p>
          )}
          {secteur?.sensible && (
            <p style={{ margin: 0, color: colors.accent.amber, fontSize: '13px', lineHeight: 1.5 }}>{MESSAGE_VALIDATION}</p>
          )}
          <div>
            <label style={etiquette}>Adresse</label>
            <input value={f.adresse} onChange={maj('adresse')} autoComplete="street-address" style={champ} />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
            <div>
              <label style={etiquette}>Contact (si autre que vous)</label>
              <input value={f.contact_nom} onChange={maj('contact_nom')} style={champ} />
            </div>
            <div>
              <label style={etiquette}>Téléphone</label>
              <input type="tel" value={f.contact_telephone} onChange={maj('contact_telephone')} autoComplete="tel" style={champ} />
            </div>
          </div>
        </div>

        {erreur && <p style={{ color: '#ff4444', fontSize: '13px', textAlign: 'center', marginTop: '1rem' }}>{erreur}</p>}

        <label style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', margin: '1.5rem 0 1rem', cursor: 'pointer' }}>
          <input type="checkbox" checked={cgu} onChange={(e) => setCgu(e.target.checked)}
            style={{ marginTop: '2px', accentColor: colors.accent.green, width: '16px', height: '16px', flexShrink: 0 }} />
          <span style={{ fontSize: '13px', color: colors.text.secondary, lineHeight: 1.5 }}>
            J'ai lu et j'accepte les{' '}
            <span onClick={(e) => { e.preventDefault(); window.open('/cgu', '_blank') }}
              style={{ color: colors.accent.green, cursor: 'pointer', textDecoration: 'underline' }}>
              conditions générales d'utilisation
            </span>.
          </span>
        </label>

        <button onClick={inscrire} disabled={bloque}
          style={{ width: '100%', background: bloque ? colors.border.strong : colors.accent.green, color: bloque ? colors.text.dim : colors.background.base, border: 'none', padding: '13px', borderRadius: '8px', fontSize: '15px', fontWeight: 700, cursor: bloque ? 'not-allowed' : 'pointer' }}>
          {loading ? 'Création en cours...' : 'Créer mon compte sponsor gratuit'}
        </button>

        <p style={{ textAlign: 'center', fontSize: '13px', color: colors.text.dim, marginTop: '1rem' }}>
          <span onClick={() => navigate('/login')} style={{ color: colors.accent.green, cursor: 'pointer' }}>
            J'ai déjà un compte, me connecter
          </span>
        </p>
      </div>
    </div>
  )
}

export default RegisterSponsor
