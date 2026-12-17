import { useEffect, useRef, useState } from 'react'
import { useColors } from '../../lib/theme'
import { styleCarte, styleBoutonPrincipal, styleBoutonSecondaire, CLASSE_BOUTON, CLASSE_BOUTON_SECONDAIRE, texteSur } from '../../lib/identite'
import { police } from '../../tokens'
import { Etiquette } from '../identite'
import ApercuCouleurClub from '../ApercuCouleurClub'
import {
  lireIdentiteSponsor, enregistrerIdentiteSponsor, messageErreurIdentite, verifierFichierLogo,
  reduireLogo, couleurDominante, envoyerLogo, retirerFichierLogo,
} from '../../lib/identiteSponsor'
import { useIdentiteSponsor } from '../../lib/identiteSponsorContexte'

const PASTILLES = ['#16A34A', '#2563EB', '#DC2626', '#EA580C', '#7C3AED', '#0891B2', '#DB2777', '#CA8A04', '#111827']
const initiales = nom => (nom || '').split(/\s+/).filter(Boolean).slice(0, 2).map(m => m[0]).join('').toUpperCase() || 'S'

// Carte « Votre identité » : logo et couleur de marque (gérant seulement).
export default function IdentiteSponsor({ compte }) {
  const colors = useColors()
  const { recharger } = useIdentiteSponsor()
  const entree = useRef(null)
  const [pret, setPret] = useState(false)
  const [enregistre, setEnregistre] = useState({ logo: null, couleur: null })
  const [logo, setLogo] = useState(null)
  const [couleur, setCouleur] = useState(null)
  const [saisie, setSaisie] = useState(null)
  const [suggestion, setSuggestion] = useState(null)
  const [envoi, setEnvoi] = useState(false)
  const [sauvegarde, setSauvegarde] = useState(false)
  const [message, setMessage] = useState(null) // { ton: 'ok' | 'erreur', texte }

  useEffect(() => {
    let actif = true
    lireIdentiteSponsor().then(({ identite, erreur }) => {
      if (!actif) return
      if (erreur) { setMessage({ ton: 'erreur', texte: 'Impossible de lire votre identité pour le moment.' }); return }
      const l = identite?.logo_url || null
      const c = identite?.couleur_marque || null
      setEnregistre({ logo: l, couleur: c }); setLogo(l); setCouleur(c); setPret(true)
    })
    return () => { actif = false }
  }, [])

  const modifie = pret && (logo !== enregistre.logo || (couleur || null) !== (enregistre.couleur || null))

  async function choisirFichier(e) {
    const fichier = e.target.files?.[0]
    e.target.value = ''
    if (!fichier) return
    const refus = verifierFichierLogo(fichier)
    if (refus) { setMessage({ ton: 'erreur', texte: refus }); return }
    setEnvoi(true); setMessage(null)
    try {
      const { blob, type, canvas } = await reduireLogo(fichier)
      const { url, erreur } = await envoyerLogo(compte.compte_id, blob, type)
      if (erreur) { setMessage({ ton: 'erreur', texte: 'L\'envoi du logo n\'a pas abouti. Réessayez.' }); return }
      // Un logo envoyé mais pas encore enregistré, puis remplacé : on le retire tout de suite.
      if (logo && logo !== enregistre.logo) await retirerFichierLogo(logo)
      setLogo(url)
      const dominante = couleurDominante(canvas)
      if (dominante && dominante !== (couleur || '').toUpperCase()) setSuggestion(dominante)
    } catch {
      setMessage({ ton: 'erreur', texte: 'Cette image ne peut pas être lue. Essayez un autre fichier.' })
    } finally { setEnvoi(false) }
  }

  async function retirerBrouillon() {
    if (logo && logo !== enregistre.logo) await retirerFichierLogo(logo)
    setLogo(null); setSuggestion(null)
  }

  async function enregistrer() {
    setSauvegarde(true); setMessage(null)
    const { erreur } = await enregistrerIdentiteSponsor(logo, couleur)
    if (erreur) { setSauvegarde(false); setMessage({ ton: 'erreur', texte: messageErreurIdentite(erreur) }); return }
    if (enregistre.logo && enregistre.logo !== logo) await retirerFichierLogo(enregistre.logo)
    setEnregistre({ logo, couleur: couleur ? couleur.toUpperCase() : null })
    setSauvegarde(false); setSuggestion(null)
    recharger()
    setMessage({ ton: 'ok', texte: 'Identité enregistrée.' })
  }

  const choisir = c => { setSaisie(null); setCouleur(c.toUpperCase()); setSuggestion(null) }
  const saisir = brut => {
    const t = brut.startsWith('#') ? brut : `#${brut}`
    setSaisie(t)
    if (/^#[0-9a-f]{6}$/i.test(t)) { setCouleur(t.toUpperCase()); setSuggestion(null) }
  }
  const fond = couleur || colors.accent.green
  const texteChamp = saisie ?? (couleur || '')

  return (
    <section style={{ ...styleCarte(colors), marginBottom: '14px' }} aria-label="Votre identité">
      <Etiquette as="h2" style={{ display: 'block', marginBottom: '4px' }}>Votre identité</Etiquette>
      <p style={{ margin: '0 0 16px', fontFamily: police.texte, fontSize: '14px', lineHeight: 1.5, color: colors.text.secondary }}>
        Votre logo et votre couleur apparaissent dans votre espace et dans la caisse, pour vous et vos vendeurs.
      </p>
      {!pret && !message ? (
        <p style={{ margin: 0, fontSize: '14px', color: colors.text.secondary }}>Chargement…</p>
      ) : (
        <>
          <div style={{ display: 'flex', gap: '16px', alignItems: 'center', flexWrap: 'wrap', marginBottom: '20px' }}>
            {logo ? (
              <img src={logo} alt={`Logo de ${compte.raison_sociale}`} style={{ width: 88, height: 88, objectFit: 'contain', borderRadius: 12, background: colors.background.sunken, border: `1px solid ${colors.border.subtle}` }} />
            ) : (
              <div aria-hidden="true" style={{ width: 88, height: 88, borderRadius: 12, background: fond, color: texteSur(fond), display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: police.titre, fontWeight: 800, fontSize: '28px' }}>
                {initiales(compte.raison_sociale)}
              </div>
            )}
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <input ref={entree} type="file" accept="image/png,image/jpeg,image/webp" onChange={choisirFichier} style={{ display: 'none' }} aria-label="Choisir le logo" />
              <button type="button" onClick={() => entree.current?.click()} disabled={envoi || sauvegarde} className={CLASSE_BOUTON_SECONDAIRE}
                style={{ ...styleBoutonSecondaire(colors), minHeight: '44px', cursor: 'pointer' }}>
                {envoi ? 'Envoi en cours…' : logo ? 'Remplacer le logo' : 'Déposer un logo'}
              </button>
              {logo && (
                <button type="button" onClick={retirerBrouillon} disabled={envoi || sauvegarde} className={CLASSE_BOUTON_SECONDAIRE}
                  style={{ ...styleBoutonSecondaire(colors), minHeight: '44px', cursor: 'pointer' }}>
                  Retirer
                </button>
              )}
            </div>
            <p style={{ flexBasis: '100%', margin: 0, fontSize: '12px', color: colors.text.secondary }}>PNG, JPEG ou WebP, 2 Mo au plus. L'image est réduite automatiquement.</p>
          </div>

          <p style={{ margin: '0 0 8px', fontFamily: police.texte, fontSize: '13px', fontWeight: 600, color: colors.text.primary }}>Couleur de marque</p>
          <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap', marginBottom: '12px' }}>
            <span style={{ position: 'relative', width: 48, height: 48, borderRadius: 10, flexShrink: 0, background: fond, boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.25)' }}>
              <input type="color" value={couleur || '#16A34A'} aria-label="Choisir une couleur libre" onChange={e => choisir(e.target.value)}
                style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0, cursor: 'pointer', border: 'none', padding: 0 }} />
            </span>
            <input type="text" value={texteChamp} maxLength={7} spellCheck={false} placeholder="#16A34A" aria-label="Code couleur hexadécimal"
              onChange={e => saisir(e.target.value.trim())} onBlur={() => setSaisie(null)}
              style={{ width: 120, minHeight: 44, padding: '0 12px', borderRadius: 8, border: `1px solid ${colors.border.subtle}`, background: colors.background.surface, color: colors.text.primary, fontFamily: 'monospace', fontWeight: 700, fontSize: '14px' }} />
            {couleur && (
              <button type="button" onClick={() => { setCouleur(null); setSaisie(null) }} className={CLASSE_BOUTON_SECONDAIRE}
                style={{ ...styleBoutonSecondaire(colors), minHeight: '44px', cursor: 'pointer' }}>
                Sans couleur
              </button>
            )}
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '12px' }}>
            {PASTILLES.map(c => {
              const actif = (couleur || '').toUpperCase() === c.toUpperCase()
              return (
                <button key={c} type="button" onClick={() => choisir(c)} aria-label={`Couleur ${c}`} aria-pressed={actif}
                  style={{ width: 32, height: 32, borderRadius: '50%', background: c, cursor: 'pointer', padding: 0, border: 'none', boxShadow: actif ? `0 0 0 2px ${colors.background.surface}, 0 0 0 4px ${colors.text.primary}` : 'inset 0 0 0 1px rgba(0,0,0,0.18)' }} />
              )
            })}
          </div>
          {suggestion && (
            <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap', marginBottom: '12px', fontSize: '13px', color: colors.text.secondary }}>
              <span aria-hidden="true" style={{ width: 20, height: 20, borderRadius: 5, background: suggestion, boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.25)' }} />
              <span>Couleur trouvée dans votre logo : {suggestion}</span>
              <button type="button" onClick={() => choisir(suggestion)} className={CLASSE_BOUTON_SECONDAIRE}
                style={{ ...styleBoutonSecondaire(colors), minHeight: '36px', cursor: 'pointer' }}>Utiliser cette couleur</button>
            </div>
          )}

          {couleur && (
            <div style={{ marginBottom: '16px' }}>
              <p style={{ margin: '0 0 8px', fontSize: '12px', fontWeight: 600, color: colors.text.secondary, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Aperçu de votre espace</p>
              <ApercuCouleurClub couleur={couleur} sansTitre qui="vous et vos vendeurs" />
            </div>
          )}

          <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
            <button type="button" onClick={enregistrer} disabled={!modifie || envoi || sauvegarde} className={CLASSE_BOUTON}
              style={{ ...styleBoutonPrincipal(colors), minHeight: '44px', cursor: modifie ? 'pointer' : 'default' }}>
              {sauvegarde ? 'Enregistrement…' : 'Enregistrer'}
            </button>
            {message && (
              <span role={message.ton === 'erreur' ? 'alert' : 'status'} style={{ fontSize: '14px', color: message.ton === 'erreur' ? colors.accent.red : colors.text.primary }}>{message.texte}</span>
            )}
          </div>
        </>
      )}
    </section>
  )
}
