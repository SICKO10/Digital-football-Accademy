import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../supabase'
import { police } from '../tokens'
import { useColors } from '../lib/theme'
import { ThemeToggleButton } from '../lib/ThemeProvider'
import { LogoSponsor } from '../components/espaceSponsor/PorteeSponsor'
import { useIdentiteSponsor } from '../lib/identiteSponsorContexte'
import { messageErreurSponsor } from '../lib/secteursSponsor'
import { formatEuros } from '../components/espaceSponsor/formatSponsor'
import Scanner from '../components/caisse/Scanner'

// Mode caisse : le commerçant (gérant ou vendeur) scanne la carte d'un adhérent,
// voit « valide, club X, remise Y », saisit le TICKET AVANT REMISE, la base calcule
// la remise et le reste à payer. Aucun nom d'adhérent n'est jamais affiché.
// Étapes : scan > montant > (confirmer au-dessus de 500 €) > fait, ou refus.

function libelleRemise(c) {
  if (!c) return ''
  if (c.type_remise === 'pourcentage') return `${Number(c.valeur).toLocaleString('fr-FR')} % de remise`
  if (c.type_remise === 'montant') return `${Number(c.valeur).toLocaleString('fr-FR')} € de remise`
  return 'Sans remise (avantage de partenariat)'
}

// « 12,5 », « 12.50 », « 12 » : renvoie un nombre ou null. Deux décimales au plus.
function lireMontant(texte) {
  const t = String(texte || '').trim().replace(/\s/g, '').replace(',', '.')
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null
  const n = Number(t)
  return n > 0 ? n : null
}

function heureCourte(d) {
  const x = new Date(d)
  if (Number.isNaN(x.getTime())) return ''
  return x.toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
}

export default function Caisse() {
  const colors = useColors()
  const { identite } = useIdentiteSponsor()
  // Avec une couleur de marque, l'en-tête est peint à cette couleur (texte blanc ou encre calculé).
  const marque = !!identite?.couleur_marque
  const encre = marque ? colors.accent.onBrand : null
  const navigate = useNavigate()
  const [etat, setEtat] = useState('chargement') // chargement | ok | inactif | pas_compte | erreur
  const [compte, setCompte] = useState(null)
  const [erreurAcces, setErreurAcces] = useState('')

  const [etape, setEtape] = useState('scan') // scan | montant | confirmer | fait | refus
  const [code, setCode] = useState('')
  const [saisieManuelle, setSaisieManuelle] = useState(false)
  const [messageCamera, setMessageCamera] = useState('')
  const [codeTape, setCodeTape] = useState('')
  const [infoCarte, setInfoCarte] = useState(null)
  const [montantTexte, setMontantTexte] = useState('')
  const [resultat, setResultat] = useState(null)
  const [refus, setRefus] = useState('')
  const [erreur, setErreur] = useState('')
  const [occupe, setOccupe] = useState(false)
  const occupeRef = useRef(false)
  const [passages, setPassages] = useState([])
  const [erreurListe, setErreurListe] = useState(false)
  const [aAnnuler, setAAnnuler] = useState(null)
  const [cleScanner, setCleScanner] = useState(0)

  // Écran large : liste des achats à droite ; téléphone : liste dans un volet.
  const [large, setLarge] = useState(() => typeof window !== 'undefined' && window.matchMedia('(min-width: 900px)').matches)
  const [voletAchats, setVoletAchats] = useState(false)
  const [reste, setReste] = useState(null) // secondes avant retour automatique au scan
  const recommencerRef = useRef(null)

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 900px)')
    const f = e => setLarge(e.matches)
    mq.addEventListener('change', f)
    return () => mq.removeEventListener('change', f)
  }, [])

  // Écran gardé allumé pendant la caisse, si le navigateur le permet.
  useEffect(() => {
    let verrou = null
    let fini = false
    const demander = async () => {
      try { if (!fini && document.visibilityState === 'visible') verrou = await navigator.wakeLock?.request('screen') } catch { /* sans verrou */ }
    }
    demander()
    document.addEventListener('visibilitychange', demander)
    return () => { fini = true; document.removeEventListener('visibilitychange', demander); try { verrou?.release() } catch { /* déjà libéré */ } }
  }, [])


  const chargerPassages = useCallback(async () => {
    const { data, error } = await supabase.rpc('mes_passages_recents')
    if (error) { setErreurListe(true); return }
    setErreurListe(false)
    setPassages(data || [])
  }, [])

  useEffect(() => {
    let actif = true
    ;(async () => {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) { navigate('/login', { replace: true }); return }
      const { data, error } = await supabase.rpc('mon_compte_sponsor')
      if (!actif) return
      if (error) { setErreurAcces(messageErreurSponsor(error)); setEtat('erreur'); return }
      const c = data?.[0]
      if (!c) { setEtat('pas_compte'); return }
      setCompte(c)
      if (c.statut !== 'actif') { setEtat('inactif'); return }
      setEtat('ok')
      chargerPassages()
    })()
    return () => { actif = false }
  }, [navigate, chargerPassages])

  const recommencer = () => {
    setCode('')
    setCodeTape('')
    setInfoCarte(null)
    setMontantTexte('')
    setResultat(null)
    setRefus('')
    setErreur('')
    setEtape('scan')
    setReste(null)
    setCleScanner(k => k + 1)
  }

  // Un code arrive (caméra ou saisie) : on vérifie la carte, sans consommer le QR.
  const verifier = useCallback(async (valeur) => {
    if (occupeRef.current) return
    occupeRef.current = true
    setOccupe(true)
    setErreur('')
    const { data, error } = await supabase.rpc('verifier_carte', { p_code: valeur })
    occupeRef.current = false
    setOccupe(false)
    if (error) {
      setErreur(messageErreurSponsor(error))
      setCleScanner(k => k + 1) // la caméra repart pour un nouvel essai
      return
    }
    const r = data?.[0]
    if (r?.resultat === 'valide') {
      setCode(valeur)
      setInfoCarte(r)
      setEtape('montant')
    } else {
      setRefus(r?.message || 'Carte non valable.')
      setEtape('refus')
    }
  }, [])

  const valider = async (confirmer) => {
    if (occupeRef.current) return
    const montant = lireMontant(montantTexte.replace(/[,.]$/, ''))
    if (montant === null) { setErreur('Saisissez le montant du ticket, par exemple 24,90.'); return }
    occupeRef.current = true
    setOccupe(true)
    setErreur('')
    const { data, error } = await supabase.rpc('valider_passage', { p_code: code, p_montant: montant, p_confirmer: confirmer })
    occupeRef.current = false
    setOccupe(false)
    if (error) {
      if (error.message === 'MONTANT_A_CONFIRMER') { setEtape('confirmer'); return }
      setErreur(messageErreurSponsor(error))
      setEtape('montant')
      return
    }
    const r = data?.[0]
    if (r?.resultat === 'valide') {
      setResultat(r)
      setReste(8)
      setEtape('fait')
      chargerPassages()
    } else {
      setRefus(r?.message || 'Carte non valable.')
      setEtape('refus')
    }
  }

  const annuler = async (id) => {
    if (occupeRef.current) return
    occupeRef.current = true
    setOccupe(true)
    setErreur('')
    const { error } = await supabase.rpc('annuler_passage', { p_passage_id: id })
    occupeRef.current = false
    setOccupe(false)
    setAAnnuler(null)
    if (error) { setErreur(messageErreurSponsor(error)); return false }
    chargerPassages()
    return true
  }

  useEffect(() => { recommencerRef.current = recommencer })

  // Après un achat enregistré : retour automatique au scan au bout de 8 secondes (reste part de 8).
  useEffect(() => {
    if (etape !== 'fait' || reste === null) return undefined
    const t = setTimeout(() => {
      if (reste <= 1) recommencerRef.current?.()
      else setReste(reste - 1)
    }, 1000)
    return () => clearTimeout(t)
  }, [etape, reste])

  // Pavé numérique : touches du clavier sur ordinateur, boutons à l'écran sur téléphone.
  const taper = useCallback((c) => {
    setErreur('')
    setMontantTexte(t => {
      if (c === 'effacer') return t.slice(0, -1)
      if (c === ',') return t.includes(',') ? t : (t || '0') + ','
      if (t.replace(',', '').length >= 7) return t
      if (t.includes(',') && t.split(',')[1].length >= 2) return t
      return t === '0' ? c : t + c
    })
  }, [])

  const enValidation = useRef(null)
  useEffect(() => {
    if (etape !== 'montant') return undefined
    const f = (e) => {
      if (e.target instanceof HTMLElement && ['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return
      if (/^\d$/.test(e.key)) taper(e.key)
      else if (e.key === ',' || e.key === '.') taper(',')
      else if (e.key === 'Backspace') taper('effacer')
      else if (e.key === 'Enter' && !(e.target instanceof HTMLElement && e.target.tagName === 'BUTTON')) enValidation.current?.()
    }
    window.addEventListener('keydown', f)
    return () => window.removeEventListener('keydown', f)
  }, [etape, taper])

  const montantNombre = lireMontant(montantTexte.replace(/[,.]$/, ''))
  const estGerant = compte?.role === 'gerant'


  useEffect(() => { enValidation.current = () => { if (montantNombre !== null) valider(false) } })

  const gros = { width: '100%', minHeight: 60, borderRadius: 14, border: 'none', fontSize: 18, fontWeight: 700, cursor: 'pointer', fontFamily: police.texte }
  const principal = { ...gros, background: colors.accent.green, color: '#000' }
  const secondaire = { ...gros, minHeight: 52, fontSize: 16, fontWeight: 600, background: 'transparent', color: colors.text.primary, border: `1px solid ${colors.border.strong}` }
  const carte = { background: colors.background.surface, border: `1px solid ${colors.border.default}`, borderRadius: 16, padding: 16 }
  const petit = { background: 'transparent', color: colors.text.secondary, border: `1px solid ${colors.border.strong}`, borderRadius: 10, padding: '8px 14px', fontSize: 14, cursor: 'pointer', minHeight: 44, fontFamily: police.texte }

  const petitEntete = marque ? { ...petit, color: encre, border: `1px solid ${encre}` } : petit

  const listeAchats = (
    <div>
      <h2 style={{ fontFamily: police.titre, fontSize: 18, margin: '0 0 6px' }}>{estGerant ? 'Achats des 7 derniers jours' : 'Mes achats des dernières 24 heures'}</h2>
      <p style={{ margin: '0 0 12px', fontSize: 13, color: colors.text.secondary, lineHeight: 1.5 }}>
        Une erreur de saisie se corrige dans les 24 heures avec « Annuler ». Aucun nom de client n'est affiché.
      </p>
      {erreurListe && <p style={{ color: colors.accent.red, fontSize: 14 }}>La liste n'a pas pu être chargée. <button type="button" onClick={chargerPassages} style={{ ...petit, minHeight: 36, padding: '4px 10px' }}>Réessayer</button></p>}
      {!erreurListe && passages.length === 0 && <p style={{ color: colors.text.dim, fontSize: 14 }}>Aucun achat pour le moment.</p>}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {passages.map(p => (
          <div key={p.passage_id} style={{ ...carte, padding: '12px 14px', opacity: p.annule_le ? 0.6 : 1 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'baseline' }}>
              <span style={{ fontSize: 14, fontWeight: 600, minWidth: 0, overflowWrap: 'anywhere' }}>{p.club_nom || 'Club'}</span>
              <span style={{ fontSize: 17, fontWeight: 700, flexShrink: 0, textDecoration: p.annule_le ? 'line-through' : 'none' }}>{formatEuros(p.montant_a_payer)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, marginTop: 2, fontSize: 13, color: colors.text.secondary }}>
              <span>{heureCourte(p.cree_le)}{p.annule_le && <span style={{ fontWeight: 700, color: colors.accent.red }}> · Annulé</span>}</span>
              <span>ticket {formatEuros(p.montant)}, remise {formatEuros(p.remise_appliquee)}</span>
            </div>
            {p.annulable && aAnnuler !== p.passage_id && (
              <button onClick={() => setAAnnuler(p.passage_id)} disabled={occupe} style={{ marginTop: 4, marginLeft: -8, background: 'transparent', color: colors.text.secondary, border: 'none', borderRadius: 8, padding: '10px 8px', fontSize: 13, textDecoration: 'underline', cursor: 'pointer', minHeight: 44 }}>
                Annuler cet achat
              </button>
            )}
            {p.annulable && aAnnuler === p.passage_id && (
              <div style={{ marginTop: 8, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button onClick={() => annuler(p.passage_id)} disabled={occupe} style={{ flex: 1, minWidth: 140, background: colors.accent.red, color: '#fff', border: 'none', borderRadius: 10, padding: '10px 14px', fontSize: 14, fontWeight: 700, cursor: 'pointer', minHeight: 44 }}>
                  {occupe ? 'Annulation...' : 'Oui, annuler'}
                </button>
                <button onClick={() => setAAnnuler(null)} disabled={occupe} style={{ flex: 1, minWidth: 100, background: 'transparent', color: colors.text.primary, border: `1px solid ${colors.border.strong}`, borderRadius: 10, padding: '10px 14px', fontSize: 14, cursor: 'pointer', minHeight: 44 }}>
                  Non
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )

  const touches = ['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', 'effacer']
  const montantAffiche = montantTexte || ''
  const codeValide = codeTape.replace(/[^A-Za-z0-9]/g, '').length >= 8

  return (
    <div style={{ position: 'fixed', inset: 0, display: 'flex', flexDirection: 'column', background: colors.background.base, color: colors.text.primary, fontFamily: police.texte }}>
      <header style={{ flexShrink: 0, display: 'flex', alignItems: 'center', gap: 10, minHeight: 60, padding: '0 14px', paddingTop: 'env(safe-area-inset-top)', borderBottom: `1px solid ${colors.border.default}`, boxShadow: marque ? 'none' : `inset 0 -3px 0 ${colors.accent.brand}`, background: marque ? colors.accent.brand : colors.background.surface, color: encre || undefined }}>
        {estGerant && (
          <button type="button" onClick={() => navigate('/sponsor')} aria-label="Retour à mon espace" style={petitEntete}>Mon espace</button>
        )}
        {etat === 'ok' && <LogoSponsor nom={compte.raison_sociale} taille={40} surMarque={marque} />}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontFamily: police.titre, fontSize: 19, fontWeight: 700, lineHeight: 1.1 }}>Caisse</div>
          {etat === 'ok' && <div style={{ fontSize: 13, color: encre || colors.text.secondary, opacity: marque ? 0.9 : 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{compte.raison_sociale} · avec Digital Football</div>}
        </div>
        {etat === 'ok' && !large && (
          <button type="button" onClick={() => setVoletAchats(true)} style={petitEntete}>Achats</button>
        )}
        <ThemeToggleButton style={{ width: 44, height: 44, flexShrink: 0, ...(marque ? { color: encre, border: `1px solid ${encre}` } : {}) }} />
      </header>

      <div style={{ flex: 1, minHeight: 0, display: 'flex' }}>
        <main style={{ flex: 1, minWidth: 0, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', padding: 16, paddingBottom: 'max(16px, env(safe-area-inset-bottom))' }}>
          <div style={{ width: '100%', maxWidth: 560, margin: '0 auto', flex: 1, display: 'flex', flexDirection: 'column', gap: 12, minHeight: 0 }}>
            {etat === 'chargement' && <p style={{ color: colors.text.dim }}>Chargement...</p>}
            {etat === 'erreur' && (
              <div>
                <p style={{ color: colors.accent.red, lineHeight: 1.6 }}>{erreurAcces}</p>
                <button type="button" onClick={() => window.location.reload()} style={secondaire}>Réessayer</button>
              </div>
            )}
            {etat === 'pas_compte' && (
              <p style={{ color: colors.text.secondary, lineHeight: 1.6 }}>
                Aucun commerce n'est rattaché à cette connexion. Si on vous a envoyé un lien d'invitation, ouvrez-le d'abord.
              </p>
            )}
            {etat === 'inactif' && (
              <p style={{ color: colors.accent.amber, lineHeight: 1.6 }}>
                Le compte de votre commerce n'est pas encore actif : la caisse sera disponible après sa validation.
              </p>
            )}

            {etat === 'ok' && erreur && (
              <div role="alert" style={{ background: `${colors.accent.red}14`, border: `1px solid ${colors.accent.red}55`, color: colors.accent.red, borderRadius: 12, padding: '12px 14px', lineHeight: 1.5, fontSize: 15 }}>
                {erreur}
              </div>
            )}

            {etat === 'ok' && etape === 'scan' && (
              <>
                {!saisieManuelle && (
                  <>
                    <div style={{ position: 'relative', flex: 1, minHeight: 280, maxHeight: large ? 560 : undefined }}>
                      <Scanner
                        key={cleScanner}
                        plein
                        onCode={verifier}
                        onIndisponible={m => { setMessageCamera(m); setSaisieManuelle(true) }}
                      />
                    </div>
                    <p style={{ margin: 0, color: colors.text.secondary, fontSize: 16, textAlign: 'center' }}>
                      {occupe ? 'Vérification...' : 'Visez le QR affiché sur le téléphone du client.'}
                    </p>
                    <button onClick={() => setSaisieManuelle(true)} style={secondaire}>Taper le code à la place</button>
                  </>
                )}
                {saisieManuelle && (
                  <div style={carte}>
                    {messageCamera && <p style={{ margin: '0 0 12px', color: colors.accent.amber, fontSize: 14, lineHeight: 1.5 }}>{messageCamera}</p>}
                    <label htmlFor="code-court" style={{ display: 'block', fontSize: 15, color: colors.text.secondary, marginBottom: 8 }}>
                      Code de 8 caractères affiché sous le QR
                    </label>
                    <input
                      id="code-court"
                      value={codeTape}
                      onChange={e => setCodeTape(e.target.value.toUpperCase())}
                      onKeyDown={e => { if (e.key === 'Enter' && codeValide && !occupe) verifier(codeTape) }}
                      autoCapitalize="characters"
                      autoComplete="off"
                      autoCorrect="off"
                      spellCheck={false}
                      maxLength={12}
                      placeholder="ABCD EFGH"
                      style={{ width: '100%', boxSizing: 'border-box', minHeight: 68, fontSize: 28, letterSpacing: 5, textAlign: 'center', fontFamily: 'monospace', background: colors.background.raised, color: colors.text.primary, border: `1px solid ${colors.border.strong}`, borderRadius: 12, marginBottom: 12 }}
                    />
                    <button onClick={() => verifier(codeTape)} disabled={occupe || !codeValide} style={{ ...principal, opacity: (occupe || !codeValide) ? 0.5 : 1 }}>
                      {occupe ? 'Vérification...' : 'Vérifier la carte'}
                    </button>
                    <button onClick={() => { setSaisieManuelle(false); setMessageCamera(''); setCleScanner(k => k + 1) }} style={{ ...secondaire, marginTop: 10 }}>
                      Utiliser la caméra
                    </button>
                  </div>
                )}
              </>
            )}

            {etat === 'ok' && (etape === 'montant' || etape === 'confirmer') && infoCarte && (
              <>
                <div style={{ ...carte, padding: 14, borderColor: `${colors.accent.green}66`, background: `${colors.accent.green}12` }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
                    <p style={{ margin: 0, fontSize: 18, fontWeight: 800, color: colors.accent.green }}>Carte valable</p>
                    <button type="button" onClick={recommencer} disabled={occupe} style={{ ...petit, minHeight: 36, padding: '4px 10px', fontSize: 13 }}>Autre carte</button>
                  </div>
                  <p style={{ margin: '4px 0 0', fontSize: 15 }}>{infoCarte.club_nom || 'Club'}</p>
                  <p style={{ margin: '2px 0 0', fontSize: 20, fontWeight: 800 }}>{libelleRemise(infoCarte)}</p>
                  {infoCarte.conditions && <p style={{ margin: '6px 0 0', fontSize: 13, color: colors.text.secondary, lineHeight: 1.5 }}>Conditions : {infoCarte.conditions}</p>}
                  {infoCarte.reservee_majeurs && <p style={{ margin: '6px 0 0', fontSize: 13, color: colors.accent.amber }}>Offre réservée aux majeurs : la carte a été contrôlée.</p>}
                </div>

                {etape === 'montant' && (
                  <>
                    <div>
                      <div style={{ fontSize: 14, color: colors.text.secondary, marginBottom: 4 }}>Montant du ticket avant remise</div>
                      <div aria-live="polite" style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'flex-end', gap: 8, minHeight: 72, padding: '4px 16px', background: colors.background.raised, border: `1px solid ${colors.border.strong}`, borderRadius: 14 }}>
                        <span style={{ fontFamily: police.titre, fontSize: 'clamp(44px, 9dvh, 64px)', fontWeight: 800, lineHeight: 1.2, color: montantAffiche ? colors.text.primary : colors.text.dim }}>{montantAffiche || '0,00'}</span>
                        <span style={{ fontSize: 30, fontWeight: 700 }}>€</span>
                      </div>
                      <p style={{ margin: '6px 0 0', fontSize: 13, color: colors.text.secondary }}>Saisissez le total sans la remise : le calcul se fait pour vous.</p>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                      {touches.map(t => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => taper(t)}
                          aria-label={t === 'effacer' ? 'Effacer le dernier chiffre' : t === ',' ? 'Virgule' : t}
                          style={{ minHeight: 'clamp(50px, 8.5dvh, 72px)', borderRadius: 12, border: `1px solid ${colors.border.strong}`, background: colors.background.surface, color: colors.text.primary, fontSize: t === 'effacer' ? 15 : 28, fontWeight: 700, fontFamily: police.titre, cursor: 'pointer' }}
                        >
                          {t === 'effacer' ? 'Effacer' : t}
                        </button>
                      ))}
                    </div>
                    <button onClick={() => valider(false)} disabled={occupe || montantNombre === null} style={{ ...principal, minHeight: 64, fontSize: 20, opacity: (occupe || montantNombre === null) ? 0.5 : 1 }}>
                      {occupe ? 'Enregistrement...' : 'Valider l\'achat'}
                    </button>
                  </>
                )}

                {etape === 'confirmer' && (
                  <div style={{ ...carte, borderColor: `${colors.accent.amber}77` }}>
                    <p style={{ margin: '0 0 6px', fontSize: 17, fontWeight: 700, color: colors.accent.amber }}>Montant élevé : vérifiez-le</p>
                    <p style={{ margin: '0 0 14px', fontFamily: police.titre, fontSize: 48, fontWeight: 800 }}>{formatEuros(montantNombre)}</p>
                    <p style={{ margin: '0 0 14px', fontSize: 15, color: colors.text.secondary, lineHeight: 1.5 }}>Ce montant dépasse 500 €. Est-ce bien le total du ticket, sans faute de frappe ?</p>
                    <button onClick={() => valider(true)} disabled={occupe} style={{ ...principal, opacity: occupe ? 0.5 : 1 }}>
                      {occupe ? 'Enregistrement...' : 'Oui, le montant est exact'}
                    </button>
                    <button onClick={() => setEtape('montant')} disabled={occupe} style={{ ...secondaire, marginTop: 10 }}>Corriger le montant</button>
                  </div>
                )}
              </>
            )}

            {etat === 'ok' && etape === 'fait' && resultat && (
              <>
                <div style={{ ...carte, padding: 24, borderColor: `${colors.accent.green}66`, background: `${colors.accent.green}12`, textAlign: 'center' }}>
                  <p style={{ margin: 0, fontSize: 20, fontWeight: 800, color: colors.accent.green }}>
                    {resultat.deja_enregistre ? 'Achat déjà enregistré' : 'Achat enregistré'}
                  </p>
                  <p style={{ margin: '18px 0 0', fontSize: 16, color: colors.text.secondary }}>À encaisser</p>
                  <p style={{ margin: '2px 0 0', fontFamily: police.titre, fontSize: 'clamp(56px, 16vw, 84px)', fontWeight: 800, lineHeight: 1.1 }}>{formatEuros(resultat.montant_a_payer)}</p>
                  <p style={{ margin: '14px 0 0', fontSize: 16, color: colors.text.secondary, lineHeight: 1.6 }}>
                    Ticket {formatEuros(resultat.montant)}, remise {formatEuros(resultat.remise_appliquee)}.
                  </p>
                </div>
                <button onClick={recommencer} style={principal}>
                  Client suivant{reste !== null ? ` (${reste})` : ''}
                </button>
                {reste !== null && <button onClick={() => setReste(null)} style={secondaire}>Rester sur cet écran</button>}
                {resultat.passage_id && !resultat.deja_enregistre && (aAnnuler === resultat.passage_id ? (
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button onClick={async () => { if (await annuler(resultat.passage_id)) recommencer() }} disabled={occupe} style={{ ...secondaire, color: '#fff', background: colors.accent.red, border: 'none' }}>{occupe ? 'Annulation...' : 'Oui, annuler'}</button>
                    <button onClick={() => setAAnnuler(null)} disabled={occupe} style={secondaire}>Non</button>
                  </div>
                ) : (
                  <button onClick={() => { setReste(null); setAAnnuler(resultat.passage_id) }} disabled={occupe} style={{ ...secondaire, color: colors.accent.red, borderColor: `${colors.accent.red}55` }}>Annuler cet achat (erreur de saisie)</button>
                ))}
              </>
            )}

            {etat === 'ok' && etape === 'refus' && (
              <>
                <div style={{ ...carte, padding: 24, borderColor: `${colors.accent.red}66`, background: `${colors.accent.red}12` }}>
                  <p style={{ margin: 0, fontSize: 24, fontWeight: 800, color: colors.accent.red }}>Carte refusée</p>
                  <p style={{ margin: '10px 0 0', fontSize: 18, lineHeight: 1.5 }}>{refus}</p>
                </div>
                <button onClick={recommencer} style={principal}>Scanner une autre carte</button>
              </>
            )}
          </div>
        </main>

        {etat === 'ok' && large && (
          <aside style={{ width: 380, flexShrink: 0, overflowY: 'auto', padding: 20, borderLeft: `1px solid ${colors.border.default}`, background: colors.background.surface }}>
            {listeAchats}
          </aside>
        )}
      </div>

      {etat === 'ok' && !large && voletAchats && (
        <div role="dialog" aria-label="Achats récents" style={{ position: 'fixed', inset: 0, zIndex: 30, display: 'flex', flexDirection: 'column', background: colors.background.base }}>
          <div style={{ flexShrink: 0, display: 'flex', justifyContent: 'flex-end', padding: 10, paddingTop: 'max(10px, env(safe-area-inset-top))', borderBottom: `1px solid ${colors.border.default}`, background: colors.background.surface }}>
            <button type="button" onClick={() => setVoletAchats(false)} style={petit}>Fermer</button>
          </div>
          <div style={{ flex: 1, overflowY: 'auto', padding: 16, paddingBottom: 'max(24px, env(safe-area-inset-bottom))' }}>{listeAchats}</div>
        </div>
      )}
    </div>
  )
}
