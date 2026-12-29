import { Camera } from 'lucide-react'
import { police } from '../../tokens'
import { calculerPalette } from '../../lib/paletteClub'
import { fondSombre, voileBanniere } from '../../lib/voileBanniere'

export { voileBanniere }

// Bannière photo d'en-tête d'écran, réutilisable sur tous les dashboards.
// Même gabarit que la bannière de la page Stages : sur ordinateur, texte à gauche
// sur un voile sombre, photo à droite (220 px) ; sur téléphone (< 640 px), photo en
// haut (aucun texte dessus) puis le texte dessous. Affichage seulement : aucune requête.
//
// Props :
//  titre          texte du titre (le h1 de la page, en capitales)
//  sousTitre      ligne sous le titre (ex. « U18 A – AS CANNES »)
//  ecusson        élément React affiché à gauche du titre (logo du club)
//  couleur        couleur principale du club (hex) : teinte le voile et le filet ; null = neutre
//  photoUrl       photo personnalisée ; null = photo générique
//  onPersonnaliser  si fourni, un bouton appareil photo discret apparaît en bas à droite
//  libelleBouton  texte d'accessibilité du bouton photo
//  apercuMobile   force la disposition téléphone (aperçu dans l'éditeur de photo)
//  voileFort      voile plus couvrant (photo qui porte déjà un texte au centre)
//  filtre         réglage du voile par Digital Football (bannières clubs) :
//                 null = voile standard ; { mode: 'aucun' } = sans voile (ombre légère sous le texte) ;
//                 { mode: 'personnalise', couleur, intensite } = couleur (vide = celle du club) et intensité 0 à 100
//                 (100 = le voile standard). Sans effet sur téléphone, où le voile n'existe pas.

// Disposition téléphone : sous 640 px de large, ou forcée (aperçu dans l'éditeur de photo).
const MOBILE = (racine) => `
  ${racine} { height: auto; display: flex; flex-direction: column; }
  ${racine} .df-banniere-photo { position: relative; height: 150px; flex-shrink: 0; }
  ${racine} .df-banniere-photo img { object-position: 72% 30%; }
  ${racine} .df-banniere-voile { display: none; }
  ${racine} .df-banniere-texte { position: static; width: auto; padding: 18px 20px; }
`

export const PHOTO_GENERIQUE = '/images/banniere-equipe.jpg'

export default function BanniereEcran({
  titre, sousTitre, ecusson, couleur, photoUrl, onPersonnaliser, libelleBouton = 'Personnaliser la photo', apercuMobile = false, voileFort = false, filtre = null, style,
}) {
  const [r, g, b] = fondSombre(couleur)
  const fond = `rgb(${r}, ${g}, ${b})`
  const voile = voileBanniere({ couleurClub: couleur, voileFort, filtre })
  // Sans voile, le texte garde une ombre légère pour rester lisible sur la photo.
  const ombreTexte = filtre?.mode === 'aucun' ? '0 1px 3px rgba(0,0,0,0.65), 0 2px 12px rgba(0,0,0,0.45)' : undefined
  // Filet sous le titre : la couleur du club, éclaircie si besoin pour rester lisible sur fond sombre.
  const filet = calculerPalette(couleur, 'sombre').primary

  return (
    <section className={apercuMobile ? 'df-banniere df-banniere-mobile' : 'df-banniere'} style={{ marginBottom: '18px', fontFamily: police.texte, '--df-banniere-fond': fond, '--df-banniere-voile': voile, ...style }}>
      <style>{`
        .df-banniere { position: relative; height: 220px; border-radius: 12px; overflow: hidden; background: var(--df-banniere-fond); color: #ffffff; }
        .df-banniere .df-banniere-photo { position: absolute; inset: 0; }
        .df-banniere .df-banniere-photo img { width: 100%; height: 100%; object-fit: cover; object-position: 100% 30%; display: block; }
        .df-banniere .df-banniere-voile { position: absolute; inset: 0; background: var(--df-banniere-voile); }
        .df-banniere .df-banniere-texte { position: absolute; left: 0; top: 0; bottom: 0; width: 56%; padding: 24px 28px; display: flex; align-items: center; gap: 20px; box-sizing: border-box; }
        .df-banniere .df-banniere-ecusson { flex-shrink: 0; display: flex; filter: drop-shadow(0 2px 6px rgba(0,0,0,0.45)); }
        .df-banniere .df-banniere-bouton { position: absolute; right: 14px; bottom: 14px; width: 44px; height: 44px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; background: rgba(0,0,0,0.5); color: #ffffff; border: 1px solid rgba(255,255,255,0.45); cursor: pointer; padding: 0; backdrop-filter: blur(4px); -webkit-backdrop-filter: blur(4px); transition: background 0.15s; }
        .df-banniere .df-banniere-bouton:hover { background: rgba(0,0,0,0.72); }
        .df-banniere .df-banniere-bouton:focus-visible { outline: 2px solid #ffffff; outline-offset: 2px; }
        @media (max-width: 639px) { ${MOBILE('.df-banniere')} }
        ${MOBILE('.df-banniere.df-banniere-mobile')}
      `}</style>
      <>
        <div className="df-banniere-photo">
          <img src={photoUrl || PHOTO_GENERIQUE} alt="" loading="eager" decoding="async" />
          <div className="df-banniere-voile" />
          {onPersonnaliser && (
            <button type="button" className="df-banniere-bouton" onClick={onPersonnaliser} aria-label={libelleBouton} title={libelleBouton}>
              <Camera size={18} aria-hidden="true" />
            </button>
          )}
        </div>
        <div className="df-banniere-texte">
          {ecusson && <div className="df-banniere-ecusson">{ecusson}</div>}
          <div style={{ minWidth: 0 }}>
            <h1 style={{ margin: 0, fontFamily: police.titre, textTransform: 'uppercase', fontWeight: 700, lineHeight: 1.05, fontSize: 'clamp(28px, 4.4vw, 44px)', letterSpacing: '0.01em', color: '#ffffff', textShadow: ombreTexte }}>{titre}</h1>
            <div aria-hidden="true" style={{ width: '32px', height: '3px', background: filet, margin: '10px 0 8px', borderRadius: '2px' }} />
            {sousTitre && <p style={{ margin: 0, fontFamily: police.titre, textTransform: 'uppercase', fontWeight: 500, letterSpacing: '0.04em', fontSize: 'clamp(15px, 2vw, 20px)', color: 'rgba(255,255,255,0.88)', textShadow: ombreTexte }}>{sousTitre}</p>}
          </div>
        </div>
      </>
    </section>
  )
}
