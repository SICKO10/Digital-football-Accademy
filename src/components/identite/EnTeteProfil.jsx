import { useState } from 'react'
import { useColors } from '../../lib/theme'
import { police } from '../../tokens'
import { lireHex } from '../../lib/paletteClub'
import { fondSombre } from '../../lib/voileBanniere'

// En-tête de la page « Mon profil » : bannière basse (180 px, 140 px sur téléphone) puis photo ronde qui
// chevauche le bas de la bannière, avec prénom et nom, rôle et club écrits en texte (aux couleurs du thème).
// L'image est calée en bas : on y voit la scène du bureau, sans le titre dessiné dans l'image.
// Avec `couleurClub`, la bannière est un fond aux couleurs du club (pas de photo).
// Affichage seulement : le changement de photo reste dans le bloc « Informations ».
export default function EnTeteProfil({ src, titre, prenom, nom, avatarUrl, role, club, couleurClub }) {
  const colors = useColors()
  const [imageAbsente, setImageAbsente] = useState(false)
  const [avatarAbsent, setAvatarAbsent] = useState(false)
  const initiales = `${(prenom || '?')[0]}${(nom || '')[0] || ''}`.toUpperCase()
  const nomComplet = [prenom, nom].filter(Boolean).join(' ')
  // Éducateur rattaché à un club : la bannière prend la couleur du club (fond sombre teinté + trait de couleur),
  // à la place de la photo verte de la marque. Sans club ou sans couleur valide, la photo reste.
  const rgbClub = lireHex(couleurClub)
  const fondClub = rgbClub
    ? `linear-gradient(115deg, rgb(${fondSombre(couleurClub).join(',')}) 0%, rgba(${rgbClub.join(',')},0.62) 100%), repeating-linear-gradient(135deg, rgba(255,255,255,0.05) 0 2px, transparent 2px 22px)`
    : null
  return (
    <header className="df-entete-profil" style={{ marginBottom: '20px', fontFamily: police.texte }}>
      <style>{`
        .df-entete-profil .df-ep-banniere { height: 180px; border-radius: 12px; overflow: hidden; background: #050807; }
        .df-entete-profil .df-ep-banniere img { width: 100%; height: 100%; object-fit: cover; object-position: center bottom; display: block; }
        .df-entete-profil .df-ep-identite { display: flex; align-items: flex-start; gap: 18px; padding: 0 24px; }
        .df-entete-profil .df-ep-avatar { width: 96px; height: 96px; margin-top: -48px; flex-shrink: 0; border-radius: 50%; box-sizing: border-box; overflow: hidden; display: flex; align-items: center; justify-content: center; position: relative; }
        .df-entete-profil .df-ep-avatar img { width: 100%; height: 100%; object-fit: cover; display: block; }
        .df-entete-profil .df-ep-texte { min-width: 0; padding-top: 12px; }
        @media (max-width: 639px) {
          .df-entete-profil .df-ep-banniere { height: 140px; }
          .df-entete-profil .df-ep-identite { padding: 0 14px; gap: 14px; }
          .df-entete-profil .df-ep-avatar { width: 72px; height: 72px; margin-top: -36px; }
          .df-entete-profil .df-ep-texte { padding-top: 8px; }
        }
      `}</style>
      <h1 style={{ position: 'absolute', width: 1, height: 1, margin: -1, padding: 0, overflow: 'hidden', clip: 'rect(0,0,0,0)', whiteSpace: 'nowrap', border: 0 }}>{titre}</h1>
      <div className="df-ep-banniere" style={fondClub ? { background: fondClub } : undefined}>
        {!fondClub && src && !imageAbsente && <img src={src} alt="" loading="eager" decoding="async" onError={() => setImageAbsente(true)} />}
      </div>
      <div className="df-ep-identite">
        <div className="df-ep-avatar" style={{ border: `4px solid ${colors.background.base}`, background: colors.background.raised, color: colors.text.primary, fontFamily: police.titre, fontWeight: 700, fontSize: '28px' }}>
          {avatarUrl && !avatarAbsent
            ? <img src={avatarUrl} alt="" onError={() => setAvatarAbsent(true)} />
            : <span aria-hidden="true">{initiales}</span>}
        </div>
        <div className="df-ep-texte">
          <p style={{ margin: 0, fontFamily: police.titre, textTransform: 'uppercase', fontWeight: 700, lineHeight: 1.05, fontSize: 'clamp(22px, 3.2vw, 30px)', letterSpacing: '0.01em', color: colors.text.primary, overflowWrap: 'anywhere' }}>{nomComplet || titre}</p>
          <p style={{ margin: '4px 0 0', fontSize: '14px', color: colors.text.secondary }}>{[role, club].filter(Boolean).join(' · ')}</p>
        </div>
      </div>
    </header>
  )
}
