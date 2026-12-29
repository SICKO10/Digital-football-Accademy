// Bannière photo d'une rubrique du dashboard club : la photo seule, sans texte ni voile
// par-dessus, car ces photos portent déjà leur titre. Photos : public/images/bannieres-club/<cle>.jpg
// (1800 x 600, ratio 3:1).
export default function BanniereRubrique({ cle, alt = '', style }) {
  return (
    <div className="df-banniere-rubrique" style={{ marginBottom: '18px', borderRadius: '12px', overflow: 'hidden', background: '#0d0f12', ...style }}>
      <style>{`
        .df-banniere-rubrique { height: clamp(130px, 24vw, 300px); }
        .df-banniere-rubrique img { width: 100%; height: 100%; object-fit: cover; object-position: 50% 50%; display: block; }
      `}</style>
      <img src={`/images/bannieres-club/${cle}.jpg`} alt={alt} loading="eager" decoding="async" />
    </div>
  )
}
