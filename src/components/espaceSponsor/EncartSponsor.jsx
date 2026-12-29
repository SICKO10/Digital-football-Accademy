import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '../../supabase'
import { useColors } from '../../lib/theme'
import { styleCarte, styleBoutonPrincipal, styleBoutonSecondaire, styleChamp, CLASSE_BOUTON, CLASSE_BOUTON_SECONDAIRE, CLASSE_CHAMP } from '../../lib/identite'
import { formatDate } from './formatSponsor'
import { Pastille } from './PetitsElements'
import {
  verifierFichierVisuel, reduireLogoEncart, reduireBanniere, envoyerVisuelEncart, lienValide, messageErreurEncart,
} from '../../lib/encartVisuels'

// Aperçu : le bandeau tel que le verra un joueur sur téléphone (mêmes règles que SponsorsBar :
// la bannière prend le pas, sinon le logo, sinon le nom de l'entreprise).
function ApercuBandeau({ colors, entreprise, logo, banniere, accroche }) {
  const amber = colors.accent.amber
  return (
    <div>
      <div style={{ fontSize: '12px', color: colors.text.muted, marginBottom: '6px' }}>Aperçu sur téléphone (390 px de large)</div>
      <div style={{ maxWidth: '390px', height: '56px', display: 'flex', alignItems: 'center', gap: '8px', padding: '0 14px', boxSizing: 'border-box', overflow: 'hidden',
        background: `linear-gradient(to right, ${colors.background.sunken}, ${colors.background.surface}, ${colors.background.sunken})`, boxShadow: `0 -1px 0 0 ${amber}55`, borderRadius: '8px' }}>
        <div aria-hidden="true" style={{ width: 6, height: 6, borderRadius: '50%', background: amber, flexShrink: 0 }} />
        <div style={{ flex: 1, minWidth: 0, height: '100%', display: 'flex', justifyContent: 'center', alignItems: 'center', overflow: 'hidden' }}>
          {banniere ? (
            <img src={banniere} alt="Bannière" style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center', display: 'block' }} />
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, padding: '5px 14px', borderRadius: 12, background: colors.background.raised, border: `1px solid ${colors.border.subtle}` }}>
              {logo && <img src={logo} alt="Logo" style={{ height: 24, maxWidth: 80, objectFit: 'contain', opacity: 0.88 }} />}
              <span style={{ color: colors.text.primary, fontSize: 12, fontWeight: logo ? 600 : 900, textTransform: logo ? 'none' : 'uppercase', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {accroche || (!logo ? entreprise : '')}
              </span>
            </div>
          )}
        </div>
      </div>
      <p style={{ margin: '6px 0 0', fontSize: '12px', color: colors.text.muted, lineHeight: 1.5 }}>
        La bannière est recadrée pour remplir la barre (très large et basse). Le club valide l'encart avant sa mise en ligne.
      </p>
    </div>
  )
}

export default function EncartSponsor({ sponsorId, entreprise }) {
  const colors = useColors()
  const carte = styleCarte(colors)
  const champ = styleChamp(colors)
  const entreeLogo = useRef(null)
  const entreeBanniere = useRef(null)
  const [etat, setEtat] = useState('chargement') // chargement | ok | erreur | absent
  const [info, setInfo] = useState(null)
  const [logo, setLogo] = useState('')
  const [banniere, setBanniere] = useState('')
  const [accroche, setAccroche] = useState('')
  const [lien, setLien] = useState('')
  const [decl, setDecl] = useState(false)
  const [envoiVisuel, setEnvoiVisuel] = useState(null) // 'logo' | 'banniere' | null
  const [envoi, setEnvoi] = useState(false)
  const [message, setMessage] = useState(null) // { ton: 'ok' | 'erreur', texte }

  const remplir = useCallback(e => {
    setLogo(e?.logo_url || ''); setBanniere(e?.banniere_url || '')
    setAccroche(e?.accroche || ''); setLien(e?.lien_url || ''); setDecl(!!e?.declaration_non_alcool)
  }, [])

  const charger = useCallback(async () => {
    const { data, error } = await supabase.rpc('mon_encart_sponsor', { p_sponsor_id: sponsorId })
    if (error) {
      setEtat(`${error.message}`.includes('RESERVE_GERANT') || `${error.message}`.includes('ACCES_REFUSE') ? 'absent' : 'erreur')
      return null
    }
    const r = data?.[0]
    if (!r) { setEtat('absent'); return null }
    setInfo(r); setEtat('ok')
    return r
  }, [sponsorId])

  useEffect(() => {
    let actif = true
    ;(async () => {
      const r = await charger()
      if (actif && r) remplir(r.soumis || r.en_ligne || null)
    })()
    return () => { actif = false }
  }, [charger, remplir])

  async function choisir(e, type) {
    const fichier = e.target.files?.[0]
    e.target.value = ''
    if (!fichier) return
    const refus = verifierFichierVisuel(fichier)
    if (refus) { setMessage({ ton: 'erreur', texte: refus }); return }
    setEnvoiVisuel(type); setMessage(null)
    try {
      const { blob, type: mime } = await (type === 'logo' ? reduireLogoEncart(fichier) : reduireBanniere(fichier))
      const { url, erreur } = await envoyerVisuelEncart(info.dossier_visuels, type, blob, mime)
      if (erreur) { setMessage({ ton: 'erreur', texte: erreur.message === 'TROP_LOURD' ? messageErreurEncart(erreur) : 'L\'envoi de l\'image n\'a pas abouti. Réessayez.' }); return }
      if (type === 'logo') setLogo(url); else setBanniere(url)
    } catch {
      setMessage({ ton: 'erreur', texte: 'Cette image ne peut pas être lue. Essayez un autre fichier.' })
    } finally { setEnvoiVisuel(null) }
  }

  async function soumettre() {
    setMessage(null)
    if (!lienValide(lien)) { setMessage({ ton: 'erreur', texte: messageErreurEncart({ message: 'LIEN_INVALIDE' }) }); return }
    if (!logo && !banniere && !accroche.trim() && !lien.trim()) { setMessage({ ton: 'erreur', texte: messageErreurEncart({ message: 'ENCART_VIDE' }) }); return }
    setEnvoi(true)
    const { error } = await supabase.rpc('soumettre_encart', {
      p_sponsor_id: sponsorId, p_logo_url: logo || null, p_banniere_url: banniere || null,
      p_accroche: accroche.trim() || null, p_lien_url: lien.trim() || null, p_declaration_non_alcool: decl,
    })
    setEnvoi(false)
    if (error) { setMessage({ ton: 'erreur', texte: messageErreurEncart(error) }); return }
    const r = await charger()
    if (r) remplir(r.soumis || null)
    setMessage({ ton: 'ok', texte: 'Encart envoyé. Le club doit le valider avant sa mise en ligne.' })
  }

  if (etat === 'chargement') return <p style={{ color: colors.text.dim }}>Chargement...</p>
  if (etat === 'absent') return <div style={carte}><p style={{ margin: 0, color: colors.text.secondary, fontSize: '14px' }}>Seul le gérant du compte peut gérer les encarts.</p></div>
  if (etat === 'erreur') return <p style={{ color: colors.accent.red, lineHeight: 1.6, fontSize: '14px' }}>Votre encart n'a pas pu être chargé. Réessayez dans un instant.</p>

  const p = { margin: 0, fontSize: '14px', lineHeight: 1.6, color: colors.text.secondary }
  const eti = { display: 'block', fontSize: '12px', color: colors.text.muted, marginBottom: '4px' }

  if (info.cloture) return <div style={carte}><h2 style={titreStyle}>Mon encart</h2><p style={p}>Ce partenariat est clôturé : l'encart n'est plus modifiable.</p></div>
  if (info.secteur_exclu) return <div style={carte}><h2 style={titreStyle}>Mon encart</h2><p style={p}>Les encarts ne sont pas proposés pour les jeux d'argent.</p></div>
  if (!info.encarts_autorises) {
    return (
      <div style={carte}>
        <h2 style={titreStyle}>Mon encart</h2>
        <p style={p}>Le club n'a pas ouvert la gestion des encarts pour ce partenariat. Demandez-lui de l'activer si vous souhaitez gérer vous-même votre encart dans le bandeau.</p>
      </div>
    )
  }

  const actuel = info.actuel || {}
  const refus = info.dernier_refus
  const verrou = envoi || !!envoiVisuel
  const boutonVisuel = (type, valeur, ref, libelle) => (
    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
      <input ref={ref} type="file" accept="image/png,image/jpeg,image/webp" onChange={e => choisir(e, type)} style={{ display: 'none' }} aria-label={libelle} />
      <button type="button" onClick={() => ref.current?.click()} disabled={verrou} className={CLASSE_BOUTON_SECONDAIRE}
        style={{ ...styleBoutonSecondaire(colors), minHeight: '44px', cursor: 'pointer' }}>
        {envoiVisuel === type ? 'Envoi en cours…' : valeur ? 'Remplacer' : 'Choisir une image'}
      </button>
      {valeur && (
        <button type="button" onClick={() => (type === 'logo' ? setLogo('') : setBanniere(''))} disabled={verrou} className={CLASSE_BOUTON_SECONDAIRE}
          style={{ ...styleBoutonSecondaire(colors), minHeight: '44px', cursor: 'pointer' }}>Retirer</button>
      )}
    </div>
  )

  return (
    <>
      <div style={carte}>
        <h2 style={titreStyle}>Mon encart</h2>
        <p style={{ ...p, marginBottom: '12px' }}>
          Votre encart apparaît dans le bandeau « Partenaire officiel » du club. Chaque nouvelle version est relue par le club avant d'être mise en ligne ; en attendant, le bandeau actuel reste affiché.
        </p>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
          <span style={{ fontSize: '13px', color: colors.text.muted }}>Actuellement dans le bandeau :</span>
          <Pastille texte={actuel.source === 'encart' ? 'Votre encart validé' : 'Visuel choisi par le club'} couleur={actuel.source === 'encart' ? colors.accent.green : colors.text.muted} />
        </div>
        {info.soumis && (
          <div style={{ marginTop: '12px', display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
            <Pastille texte="En attente de validation par le club" couleur={colors.accent.amber} />
            <span style={{ fontSize: '12px', color: colors.text.muted }}>Envoyé le {formatDate(info.soumis.soumis_le)}. Un nouvel envoi remplace celui-ci.</span>
          </div>
        )}
        {refus && !info.soumis && (
          <div style={{ marginTop: '12px', padding: '10px 12px', border: `1px solid ${colors.accent.red}66`, borderRadius: '10px' }}>
            <div style={{ fontSize: '14px', fontWeight: 700, color: colors.accent.red }}>Encart refusé par le club</div>
            <p style={{ ...p, marginTop: '4px', overflowWrap: 'anywhere' }}>{refus.motif_refus || 'Aucun motif indiqué.'}</p>
            <p style={{ margin: '4px 0 0', fontSize: '12px', color: colors.text.muted }}>Modifiez votre encart ci-dessous puis envoyez-le à nouveau.</p>
          </div>
        )}
        {info.encarts_mode === 'payant' && (
          <p style={{ margin: '12px 0 0', fontSize: '12px', color: colors.text.muted, lineHeight: 1.5 }}>Les encarts sont payants pour ce partenariat : le montant est compté dans votre total dû.</p>
        )}
      </div>

      <div style={carte}>
        <h2 style={titreStyle}>{info.soumis ? 'Modifier l\'encart envoyé' : 'Préparer un encart'}</h2>

        <span style={eti}>Logo</span>
        {logo && <img src={logo} alt="Logo de l'encart" style={{ display: 'block', width: 72, height: 72, objectFit: 'contain', borderRadius: 10, background: colors.background.sunken, border: `1px solid ${colors.border.subtle}`, marginBottom: '8px' }} />}
        {boutonVisuel('logo', logo, entreeLogo, 'Choisir le logo de l\'encart')}

        <span style={{ ...eti, marginTop: '16px' }}>Bannière (image très large, par exemple 1600 x 280)</span>
        {banniere && <img src={banniere} alt="Bannière de l'encart" style={{ display: 'block', width: '100%', maxWidth: 390, height: 'auto', borderRadius: 10, border: `1px solid ${colors.border.subtle}`, marginBottom: '8px' }} />}
        {boutonVisuel('banniere', banniere, entreeBanniere, 'Choisir la bannière de l\'encart')}
        <p style={{ margin: '6px 0 0', fontSize: '12px', color: colors.text.muted }}>PNG, JPEG ou WebP, 10 Mo au plus avant réduction. L'image est réduite automatiquement.</p>

        <label style={{ ...eti, marginTop: '16px' }} htmlFor="encart-accroche">Accroche ({accroche.length}/80)</label>
        <input id="encart-accroche" className={CLASSE_CHAMP} style={champ} value={accroche} maxLength={80} onChange={e => setAccroche(e.target.value)} placeholder="Une ligne courte" />

        <label style={{ ...eti, marginTop: '16px' }} htmlFor="encart-lien">Lien du bouton (commence par https://)</label>
        <input id="encart-lien" className={CLASSE_CHAMP} style={champ} value={lien} inputMode="url" autoCapitalize="none" onChange={e => setLien(e.target.value)} placeholder="https://votre-site.fr" />
        {lien.trim() && !lienValide(lien) && <p style={{ margin: '4px 0 0', fontSize: '12px', color: colors.accent.red }}>Le lien doit commencer par https:// et viser un site.</p>}

        {info.declaration_requise && (
          <label style={{ display: 'flex', gap: '10px', alignItems: 'flex-start', marginTop: '16px', fontSize: '14px', lineHeight: 1.5, color: colors.text.secondary, cursor: 'pointer' }}>
            <input type="checkbox" checked={decl} onChange={e => setDecl(e.target.checked)} style={{ marginTop: '3px', width: '18px', height: '18px', flexShrink: 0 }} />
            <span>Je confirme que cet encart ne fait pas de publicité pour une boisson alcoolique.</span>
          </label>
        )}

        <div style={{ marginTop: '18px' }}>
          <ApercuBandeau colors={colors} entreprise={entreprise} logo={logo} banniere={banniere} accroche={accroche.trim()} />
        </div>

        <div style={{ marginTop: '18px' }}>
          <button type="button" onClick={soumettre} disabled={verrou || info.soumissions_restantes <= 0} className={CLASSE_BOUTON}
            style={{ ...styleBoutonPrincipal(colors), minHeight: '44px', cursor: verrou ? 'default' : 'pointer', opacity: verrou ? 0.6 : 1 }}>
            {envoi ? 'Envoi...' : 'Soumettre au club'}
          </button>
          {info.soumissions_restantes <= 2 && <span style={{ marginLeft: '12px', fontSize: '12px', color: colors.text.muted }}>{info.soumissions_restantes} envoi{info.soumissions_restantes > 1 ? 's' : ''} restant{info.soumissions_restantes > 1 ? 's' : ''} aujourd'hui</span>}
        </div>
        {message && <p role="status" style={{ margin: '12px 0 0', fontSize: '14px', lineHeight: 1.6, color: message.ton === 'ok' ? colors.accent.green : colors.accent.red }}>{message.texte}</p>}
      </div>
    </>
  )
}

const titreStyle = { margin: '0 0 12px', fontSize: '15px', fontWeight: 700 }
