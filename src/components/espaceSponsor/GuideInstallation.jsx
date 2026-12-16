import { useEffect, useState } from 'react'
import { Download } from 'lucide-react'
import { useColors } from '../../lib/theme'
import { styleCarte, styleBoutonPrincipal, styleBoutonSecondaire, CLASSE_BOUTON, CLASSE_BOUTON_SECONDAIRE } from '../../lib/identite'
import { police } from '../../tokens'
import { Etiquette } from '../identite'
import { detecterPlateforme, estDejaInstallee } from '../../lib/pwaInstall'

// Guide « Installer sur l'écran d'accueil » pour le commerçant : 3 étapes selon
// l'appareil (détecté seul). Caché une fois l'app installée. Le bouton natif
// « Installer » apparaît quand le navigateur le propose (Chrome, Edge, Android).
const ETAPES = {
  ios: [
    'Ouvrez cette page dans Safari, puis touchez le bouton Partager (le carré avec une flèche vers le haut).',
    'Faites défiler le menu et touchez « Sur l\'écran d\'accueil ».',
    'Touchez « Ajouter ». L\'icône apparaît avec vos autres applications.',
  ],
  android: [
    'Dans Chrome, touchez les trois petits points en haut à droite.',
    'Touchez « Installer l\'application » ou « Ajouter à l\'écran d\'accueil ».',
    'Confirmez. L\'icône apparaît avec vos autres applications.',
  ],
  desktop: [
    'Dans Chrome ou Edge, repérez l\'icône d\'installation à droite de la barre d\'adresse.',
    'Cliquez dessus, puis sur « Installer ».',
    'L\'application s\'ouvre dans sa propre fenêtre, vous la retrouvez dans vos applications.',
  ],
}
const TITRES = { ios: 'iPhone', android: 'Android', desktop: 'Ordinateur' }

export default function GuideInstallation({ style }) {
  const colors = useColors()
  const [plateforme, setPlateforme] = useState(() => detecterPlateforme())
  const [installee, setInstallee] = useState(() => estDejaInstallee())
  const [invite, setInvite] = useState(null)

  useEffect(() => {
    const surInvite = e => { e.preventDefault(); setInvite(e) }
    const surInstallee = () => { setInstallee(true); setInvite(null) }
    window.addEventListener('beforeinstallprompt', surInvite)
    window.addEventListener('appinstalled', surInstallee)
    return () => {
      window.removeEventListener('beforeinstallprompt', surInvite)
      window.removeEventListener('appinstalled', surInstallee)
    }
  }, [])

  if (installee) return null

  const installer = async () => {
    if (!invite) return
    invite.prompt()
    try { await invite.userChoice } catch { /* choix ignoré */ }
    setInvite(null)
  }

  return (
    <section style={{ ...styleCarte(colors), ...style }} aria-label="Installer sur l'écran d'accueil">
      <Etiquette as="h2" style={{ display: 'block', marginBottom: '6px' }}>Installer sur l'écran d'accueil</Etiquette>
      <p style={{ margin: '0 0 12px', fontFamily: police.texte, fontSize: '14px', lineHeight: 1.5, color: colors.text.secondary }}>
        Une fois installée, l'application s'ouvre directement sur la caisse, prête à scanner.
      </p>
      {invite && (
        <button type="button" onClick={installer} className={CLASSE_BOUTON} style={{ ...styleBoutonPrincipal(colors), minHeight: '44px', marginBottom: '14px', display: 'inline-flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
          <Download size={18} aria-hidden="true" />Installer
        </button>
      )}
      <div role="group" aria-label="Choisir votre appareil" style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '12px' }}>
        {Object.keys(ETAPES).map(p => (
          <button key={p} type="button" onClick={() => setPlateforme(p)} aria-pressed={plateforme === p}
            className={p === plateforme ? CLASSE_BOUTON : CLASSE_BOUTON_SECONDAIRE}
            style={{ ...(p === plateforme ? styleBoutonPrincipal(colors) : styleBoutonSecondaire(colors)), minHeight: '44px', cursor: 'pointer' }}>
            {TITRES[p]}
          </button>
        ))}
      </div>
      <ol style={{ margin: 0, paddingLeft: '22px', fontFamily: police.texte, fontSize: '14px', lineHeight: 1.6 }}>
        {ETAPES[plateforme].map((t, i) => <li key={i} style={{ marginBottom: '6px' }}>{t}</li>)}
      </ol>
    </section>
  )
}
