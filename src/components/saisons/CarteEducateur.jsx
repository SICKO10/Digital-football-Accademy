import { calculerPalette, COULEUR_DEFAUT } from '../../lib/paletteClub'
import { fondSombre } from '../../lib/voileBanniere'

// Carte éducateur partageable, aux couleurs du club (inspirée de la carte joueur).
// Composant de présentation autonome : aucune donnée, aucun thème clair/sombre (la carte est toujours
// sombre, comme la carte joueur) ; tout arrive par les paramètres. Elle est aussi dessinée hors écran
// par ExportCarte pour produire l'image à partager.
//
// Paramètres : perimetre (ex. « Saison 2026-2027 » ou « Carrière »), prenom, nom, photo (URL, facultative),
// club, equipes (texte), chiffres [{ cle, label, valeur, unite }], couleur (hex du club, facultatif),
// largeur (px), fixe (export : pas d'ombre portée).
const POLICE_TITRE = "'Barlow Condensed', 'Barlow', sans-serif"

const formater = (v, unite = '') => (v === null || v === undefined ? '—' : `${String(v).replace('.', ',')}${unite}`)

export default function CarteEducateur({ perimetre, prenom, nom, photo, club, equipes, chiffres, couleur, largeur = 340, fixe = false }) {
  const k = largeur / 340
  const base = couleur || COULEUR_DEFAUT
  const accent = calculerPalette(base, 'sombre').primary
  const [r, g, b] = fondSombre(base)
  const accentCss = typeof accent === 'string' ? accent : `rgb(${accent.join(',')})`
  const initiales = `${(prenom || '?')[0]}${(nom || '')[0] || ''}`.toUpperCase()
  const nomComplet = [prenom, nom].filter(Boolean).join(' ')
  const sousTitre = [club, equipes].filter(Boolean).join(' · ')
  return (
    <div style={{
      width: largeur, boxSizing: 'border-box', padding: `${22 * k}px ${22 * k}px ${18 * k}px`, borderRadius: 18 * k, color: '#ffffff',
      background: `linear-gradient(165deg, rgb(${Math.min(255, r + 14)}, ${Math.min(255, g + 14)}, ${Math.min(255, b + 14)}) 0%, rgb(${r}, ${g}, ${b}) 55%, #0b0c0f 100%)`,
      border: `1px solid ${accentCss}`, boxShadow: fixe ? 'none' : `0 10px 30px rgba(0,0,0,0.35)`, fontFamily: "Barlow, sans-serif",
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
        <span style={{ fontFamily: POLICE_TITRE, fontWeight: 700, fontSize: 15 * k, letterSpacing: '0.16em', textTransform: 'uppercase', color: accentCss }}>Éducateur</span>
        <span style={{ fontSize: 12 * k, fontWeight: 600, opacity: 0.85, textAlign: 'right' }}>{perimetre}</span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', margin: `${16 * k}px 0 ${18 * k}px` }}>
        <div style={{ width: 104 * k, height: 104 * k, borderRadius: '50%', overflow: 'hidden', border: `${3 * k}px solid ${accentCss}`, background: 'rgba(255,255,255,0.08)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: POLICE_TITRE, fontWeight: 700, fontSize: 38 * k }}>
          {photo ? <img src={photo} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} /> : <span aria-hidden="true">{initiales}</span>}
        </div>
        <p style={{ margin: `${12 * k}px 0 0`, fontFamily: POLICE_TITRE, fontWeight: 700, fontSize: 30 * k, lineHeight: 1.05, letterSpacing: '0.01em', textTransform: 'uppercase', overflowWrap: 'anywhere' }}>{nomComplet || 'Éducateur'}</p>
        {sousTitre && <p style={{ margin: `${5 * k}px 0 0`, fontSize: 13 * k, opacity: 0.85, lineHeight: 1.3 }}>{sousTitre}</p>}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: `${10 * k}px` }}>
        {chiffres.map(c => (
          <div key={c.cle} style={{ background: 'rgba(0,0,0,0.28)', borderRadius: 10 * k, padding: `${10 * k}px ${12 * k}px`, border: '1px solid rgba(255,255,255,0.1)' }}>
            <p style={{ margin: 0, fontFamily: POLICE_TITRE, fontWeight: 700, fontSize: 36 * k, lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>{formater(c.valeur, c.unite)}</p>
            <p style={{ margin: `${4 * k}px 0 0`, fontSize: 11 * k, letterSpacing: '0.1em', textTransform: 'uppercase', opacity: 0.8 }}>{c.label}</p>
          </div>
        ))}
      </div>

      <p style={{ margin: `${14 * k}px 0 0`, textAlign: 'center', fontFamily: POLICE_TITRE, fontWeight: 700, fontSize: 12 * k, letterSpacing: '0.2em', textTransform: 'uppercase', opacity: 0.7 }}>Digital Football</p>
    </div>
  )
}
