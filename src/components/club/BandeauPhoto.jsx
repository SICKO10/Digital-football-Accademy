import { useState } from 'react'
import { police } from '../../tokens'

// Bandeau d'en-tête avec photo, partagé par Stages et Tournois.
// Ordinateur : texte à gauche sur un voile rouge foncé, photo à droite.
// Téléphone : photo en haut, texte dessous (aucun texte sur la photo).
// Sans image (ou image introuvable), le fond rouge foncé de la marque reste.
// `boutons` : éléments déjà construits (styles : styleBoutonBandeau.js).
export default function BandeauPhoto({ classe, image, surtitre, titre, texte, boutons }) {
  const [imageAbsente, setImageAbsente] = useState(false)
  return (
    <section className={`${classe}${image && !imageAbsente ? '' : ' df-bandeau-sans-image'}`} style={{ marginBottom: '18px', fontFamily: police.texte }}>
      <style>{`
        .${classe} { position: relative; height: 240px; border-radius: 12px; overflow: hidden; background: #2a0707; color: #ffffff; }
        .${classe} .df-bandeau-photo { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: right center; }
        .${classe} .df-bandeau-voile { position: absolute; inset: 0; background: linear-gradient(90deg, rgba(42,7,7,0.92) 0%, rgba(42,7,7,0.82) 34%, rgba(42,7,7,0) 58%); }
        .${classe} .df-bandeau-texte { position: absolute; left: 0; top: 0; bottom: 0; width: 42%; padding: 28px; display: flex; flex-direction: column; justify-content: center; gap: 10px; box-sizing: border-box; }
        .${classe}.df-bandeau-sans-image { height: auto; min-height: 200px; }
        .${classe}.df-bandeau-sans-image .df-bandeau-texte { position: static; width: auto; max-width: 640px; }
        @media (max-width: 639px) {
          .${classe} { height: auto; display: flex; flex-direction: column; }
          .${classe} .df-bandeau-photo { position: relative; height: 180px; flex-shrink: 0; object-position: 70% center; }
          .${classe} .df-bandeau-voile { display: none; }
          .${classe} .df-bandeau-texte { position: static; width: auto; padding: 20px; }
        }
      `}</style>
      {image && !imageAbsente && <img className="df-bandeau-photo" src={image} alt="" loading="eager" decoding="async" onError={() => setImageAbsente(true)} />}
      {image && !imageAbsente && <div className="df-bandeau-voile" />}
      <div className="df-bandeau-texte">
        <p style={{ margin: 0, fontSize: '11px', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', opacity: 0.85 }}>{surtitre}</p>
        <h2 style={{ margin: 0, fontFamily: police.titre, textTransform: 'uppercase', fontWeight: 700, lineHeight: 1.05, fontSize: 'clamp(24px, 4vw, 34px)', letterSpacing: '0.01em' }}>{titre}</h2>
        <p style={{ margin: 0, fontSize: '14px', lineHeight: 1.5, opacity: 0.92 }}>{texte}</p>
        {boutons && <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '6px' }}>{boutons}</div>}
      </div>
    </section>
  )
}
