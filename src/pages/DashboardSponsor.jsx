import { useCallback, useEffect, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { supabase } from '../supabase'
import { police } from '../tokens'
import { useColors } from '../lib/theme'
import { assurerCompteSponsor } from '../lib/compteSponsor'
import { messageErreurSponsor } from '../lib/secteursSponsor'
import { ThemeToggleButton } from '../lib/ThemeProvider'
import { LogoSponsor } from '../components/espaceSponsor/PorteeSponsor'
import NavigationSponsor from '../components/espaceSponsor/NavigationSponsor'
import MesClubs from '../components/espaceSponsor/MesClubs'
import CompteSponsor from '../components/espaceSponsor/CompteSponsor'
import { TitreEcran } from '../components/identite'
import AccueilSponsor from '../components/espaceSponsor/AccueilSponsor'
import FicheClubSponsor from '../components/espaceSponsor/FicheClubSponsor'
import ComparaisonClubs from '../components/espaceSponsor/ComparaisonClubs'
import Vendeurs from '../components/espaceSponsor/Vendeurs'
import { jetonVendeurGarde, oublierJetonVendeur } from '../lib/invitationVendeur'

// Espace du sponsor : crée le compte entreprise si besoin, puis 5 entrées par adresse :
// /sponsor (accueil), /sponsor/clubs, /sponsor/vendeurs (gérant), /sponsor/compte, /caisse.
// La fiche d'un club s'ouvre par ?fiche=ID (utilisable par le lien d'invitation).
function DashboardSponsor() {
  const colors = useColors()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const section = pathname.replace(/\/+$/, '').split('/')[2] || 'accueil'
  const [large, setLarge] = useState(() => typeof window !== 'undefined' && window.matchMedia('(min-width: 900px)').matches)
  const [params, setParams] = useSearchParams()
  const ficheId = params.get('fiche')
  const [etat, setEtat] = useState('chargement')
  const [compte, setCompte] = useState(null)
  const [erreur, setErreur] = useState('')
  const [clubs, setClubs] = useState([])
  const [erreurClubs, setErreurClubs] = useState(false)

  const chargerClubs = useCallback(async () => {
    const { data, error } = await supabase.rpc('mes_clubs_sponsor')
    if (error) { setErreurClubs(true); return }
    setErreurClubs(false)
    setClubs(data || [])
  }, [])

  useEffect(() => {
    let actif = true
    ;(async () => {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) { navigate('/login', { replace: true }); return }
      const { data: profil } = await supabase.from('profiles').select('plan').eq('id', session.user.id).maybeSingle()
      if (profil?.plan !== 'sponsor') { navigate('/dashboard', { replace: true }); return }
      const { compte: c, erreur: e } = await assurerCompteSponsor()
      if (!actif) return
      // Un lien d'invitation ouvert avant la connexion : on y revient.
      let jetonAttente = null
      try { jetonAttente = sessionStorage.getItem('sponsor_invitation_jeton') } catch { /* stockage indisponible */ }
      if (jetonAttente && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(jetonAttente)) { navigate(`/sponsor/invitation/${jetonAttente}`, { replace: true }); return }
      if (e) { setErreur(messageErreurSponsor(e)); setEtat('erreur'); return }
      // Un vendeur n'a pas d'espace de gestion : il va droit à la caisse.
      if (c?.role === 'vendeur') { oublierJetonVendeur(); navigate('/caisse', { replace: true }); return }
      // Invitation vendeur ouverte avant l'inscription ou la connexion : on y revient.
      const jetonVendeur = jetonVendeurGarde()
      if (jetonVendeur && !c) { navigate(`/sponsor/vendeur/${jetonVendeur}`, { replace: true }); return }
      if (jetonVendeur) oublierJetonVendeur()
      setCompte(c)
      if (c?.statut === 'actif') await chargerClubs()
      if (!actif) return
      setEtat(c ? 'ok' : 'vide')
    })()
    return () => { actif = false }
  }, [navigate, chargerClubs])

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 900px)')
    const maj = () => setLarge(mq.matches)
    mq.addEventListener('change', maj)
    return () => mq.removeEventListener('change', maj)
  }, [])

  const deconnexion = async () => { await supabase.auth.signOut(); navigate('/login') }

  const actif = etat === 'ok' && compte?.statut === 'actif' && !erreurClubs
  const gerant = compte?.role === 'gerant'
  const ouvrirFiche = id => setParams({ fiche: id })
  const fermerFiche = () => { setParams({}); chargerClubs() }

  const messageCompte = (
    <>
      {etat === 'chargement' && <p style={{ color: colors.text.dim }}>Chargement...</p>}
      {etat === 'erreur' && <p style={{ color: colors.accent.red }}>{erreur}</p>}
      {etat === 'vide' && <p style={{ color: colors.text.secondary }}>Aucune entreprise n'est rattachée à cette connexion. Si votre employeur vous a envoyé un lien d'invitation, ouvrez-le. Sinon, contactez-nous.</p>}
      {etat === 'ok' && compte.statut === 'en_attente_validation' && (
        <>
          <h1 style={{ fontSize: '22px', margin: '0 0 8px' }}>{compte.raison_sociale}</h1>
          <p style={{ color: colors.accent.amber, lineHeight: 1.6 }}>Compte en cours de validation. Nous vérifions votre secteur d'activité. Vous verrez vos clubs dès que ce sera fait.</p>
        </>
      )}
      {etat === 'ok' && compte.statut === 'refuse' && (
        <>
          <h1 style={{ fontSize: '22px', margin: '0 0 8px' }}>{compte.raison_sociale}</h1>
          <p style={{ color: colors.accent.red, lineHeight: 1.6 }}>Votre compte n'a pas été validé.</p>
        </>
      )}
      {etat === 'ok' && compte.statut === 'actif' && erreurClubs && (
        <p style={{ color: colors.accent.red, lineHeight: 1.6 }}>Vos clubs n'ont pas pu être chargés. Rechargez la page dans un instant.</p>
      )}
    </>
  )

  // Pas encore de compte actif : page simple, sans navigation.
  if (!actif) {
    return (
      <div style={{ minHeight: '100vh', background: colors.background.base, color: colors.text.primary, fontFamily: police.texte, padding: '32px 16px' }}>
        <div style={{ maxWidth: '640px', margin: '0 auto' }}>
          <div style={{ fontSize: '20px', fontWeight: 700, marginBottom: '24px' }}>Digital<span style={{ color: colors.accent.green }}>Football</span></div>
          {messageCompte}
          <button onClick={deconnexion} style={{ marginTop: '24px', background: 'transparent', color: colors.text.dim, border: `1px solid ${colors.border.default}`, borderRadius: '8px', padding: '8px 16px', cursor: 'pointer' }}>Se déconnecter</button>
        </div>
      </div>
    )
  }

  let contenu
  if (ficheId) {
    contenu = (
      <FicheClubSponsor
        large={large}
        key={ficheId}
        sponsorId={ficheId}
        autresSaisons={clubs.flatMap(c => (c.sponsor_id === ficheId || (c.autres_saisons || []).some(s => s.sponsor_id === ficheId)) ? [{ sponsor_id: c.sponsor_id, saison: c.saison }, ...(c.autres_saisons || [])] : [])}
        onRetour={fermerFiche}
        onChangerFiche={id => setParams({ fiche: id })}
        onChange={chargerClubs}
      />
    )
  } else if (section === 'clubs') {
    contenu = (
      <div>
        <TitreEcran titre="Clubs" sousTitre={clubs.length > 1 ? `${clubs.length} clubs partenaires` : undefined} />
        <MesClubs clubs={clubs} onOuvrir={ouvrirFiche} />
        {gerant && clubs.length >= 2 && <div style={{ marginTop: '24px' }}><ComparaisonClubs onOuvrir={ouvrirFiche} /></div>}
      </div>
    )
  } else if (section === 'vendeurs' && gerant) {
    contenu = (
      <div>
        <TitreEcran titre="Vendeurs" sousTitre="Les personnes qui scannent les cartes en caisse." />
        <div style={{ maxWidth: '640px' }}><Vendeurs entreprise={compte.raison_sociale} /></div>
      </div>
    )
  } else if (section === 'compte') {
    contenu = <CompteSponsor compte={compte} onDeconnexion={deconnexion} afficherDeconnexion={!large} />
  } else {
    contenu = <AccueilSponsor compte={compte} clubs={clubs} onOuvrirFiche={ouvrirFiche} />
  }

  const etroit = !!ficheId || section === 'vendeurs' || section === 'compte'
  return (
    <div style={{ minHeight: '100vh', display: 'flex', background: colors.background.base, color: colors.text.primary, fontFamily: police.texte }}>
      <NavigationSponsor gerant={gerant} large={large} nomEntreprise={compte.raison_sociale} onDeconnexion={deconnexion} />
      <main style={{ flex: 1, minWidth: 0, padding: large ? '32px 32px 48px' : '20px 16px 96px' }}>
        <div style={{ maxWidth: etroit ? '720px' : '1100px', margin: '0 auto' }}>
          {!large && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                <LogoSponsor nom={compte.raison_sociale} taille={36} />
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: '16px', fontWeight: 700, lineHeight: 1.2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{compte.raison_sociale}</div>
                  <div style={{ fontSize: '11.5px', color: colors.text.dim }}>avec Digital Football</div>
                </div>
              </div>
              <ThemeToggleButton style={{ width: '44px', height: '44px' }} />
            </div>
          )}
          {contenu}
        </div>
      </main>
    </div>
  )
}

export default DashboardSponsor
