// Bannière photo d'une rubrique (Bibliothèque, Entraînements, etc.) : la photo seule, sans
// texte ni voile par-dessus, car ces photos portent déjà leurs propres inscriptions.
// Le titre de l'écran reste dessous, dans l'en-tête habituel (TitreEcran).
// Photos : public/images/bannieres/<cle>.jpg (1800 x 600, ratio 3:1).
export default function BanniereRubrique({ cle, alt = '', style }) {
  return (
    <div className="df-banniere-rubrique" style={{ marginBottom: '18px', borderRadius: '12px', overflow: 'hidden', background: '#0d0f12', ...style }}>
      <style>{`
        .df-banniere-rubrique { height: clamp(150px, 25vw, 300px); }
        .df-banniere-rubrique img { width: 100%; height: 100%; object-fit: cover; object-position: 50% 55%; display: block; }
      `}</style>
      <img src={`/images/bannieres/${cle}.jpg`} alt={alt} loading="eager" decoding="async" />
    </div>
  )
}
