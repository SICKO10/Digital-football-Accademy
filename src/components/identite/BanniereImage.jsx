import { useState } from 'react'

// Bannière faite d'une image qui porte déjà son titre (aucun texte superposé).
// Ordinateur : bande basse (ratio 4,4 / 1), recadrée en gardant le haut (logo, titre, icônes). Téléphone (< 640 px) : hauteur fixe, recadrée au centre,
// là où se trouvent le titre et les icônes. `titre` reste dans la page pour les lecteurs d'écran.
// Si l'image est introuvable, la bannière disparaît (le titre texte s'affiche à la place).
export default function BanniereImage({ src, titre, style }) {
  const [absente, setAbsente] = useState(false)
  if (absente) {
    return <h1 style={{ margin: '0 0 18px', fontWeight: 800, fontSize: '28px', ...style }}>{titre}</h1>
  }
  return (
    <section className="df-banniere-image" style={{ marginBottom: '18px', ...style }}>
      <style>{`
        .df-banniere-image { border-radius: 12px; overflow: hidden; background: #050807; line-height: 0; }
        .df-banniere-image img { width: 100%; aspect-ratio: 4.4 / 1; object-fit: cover; object-position: center 15%; display: block; }
        @media (max-width: 639px) { .df-banniere-image img { aspect-ratio: auto; height: 140px; object-position: center; } }
      `}</style>
      <h1 style={{ position: 'absolute', width: 1, height: 1, margin: -1, padding: 0, overflow: 'hidden', clip: 'rect(0,0,0,0)', whiteSpace: 'nowrap', border: 0 }}>{titre}</h1>
      <img src={src} alt="" loading="eager" decoding="async" onError={() => setAbsente(true)} />
    </section>
  )
}
