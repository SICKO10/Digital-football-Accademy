import { useColors } from '../lib/theme'

// État vide générique (liste vide, fonctionnalité verrouillée, aucun résultat...).
// icon accepte soit un emoji (string — rendu à 40px, unifié), soit un composant
// icône déjà existant (ex: <IconSearch size={40} />) — dans ce second cas la
// taille reste celle passée par l'appelant, ce composant ne peut pas forcer la
// taille d'un SVG qu'il ne contrôle pas.
// Icone : composant lucide (ex. Dumbbell), rendu en 40 px trait fin. Préféré à `icon` (pas d'emoji).
// Le texte du bouton suit la couleur du club (accent.brand) et le thème clair ou sombre.
export default function EmptyState({ icon, Icone, title, subtitle, cta, dashed = false, compact = false, children }) {
  const colors = useColors()
  const ctaStyle = {
    background: colors.accent.brand,
    color: colors.accent.onBrand,
    border: 'none',
    padding: '10px 20px',
    minHeight: '44px',
    borderRadius: '10px',
    fontSize: '13px',
    fontWeight: 700,
    cursor: 'pointer',
    fontFamily: 'Barlow, sans-serif',
  }
  return (
    <div style={{
      background: compact ? 'transparent' : colors.background.surface,
      border: compact ? 'none' : `1px ${dashed ? 'dashed' : 'solid'} ${dashed ? '#222' : colors.border.subtle}`,
      borderRadius: compact ? 0 : '16px',
      padding: compact ? '24px 0' : '56px 24px',
      textAlign: 'center',
    }}>
      {Icone && (
        <div aria-hidden="true" style={{ display: 'flex', justifyContent: 'center', marginBottom: '12px', color: colors.icon.muted }}>
          <Icone size={40} strokeWidth={1.5} />
        </div>
      )}
      {!Icone && icon && (
        <div style={{
          display: 'flex',
          justifyContent: 'center',
          marginBottom: '12px',
          color: colors.icon.muted,
          fontSize: typeof icon === 'string' ? '40px' : undefined,
          lineHeight: 1,
        }}>
          {icon}
        </div>
      )}
      <p style={{
        margin: 0,
        fontWeight: subtitle ? 700 : 400,
        fontSize: compact ? '13px' : '14px',
        color: compact ? colors.text.disabled : colors.text.primary,
      }}>
        {title}
      </p>
      {subtitle && (
        <p style={{ margin: '6px 0 0', fontSize: '13px', color: colors.text.faint, lineHeight: 1.6 }}>
          {subtitle}
        </p>
      )}
      {cta && (
        <button onClick={cta.onClick} style={{ ...ctaStyle, marginTop: '16px' }}>
          {cta.label}
        </button>
      )}
      {/* Échappatoire non listée dans l'API demandée, ajoutée pour un seul cas
          réel (DashboardJoueur.jsx, formulaire "rejoindre une équipe" : input
          contrôlé + bouton dépendant d'un state local que ce composant ne
          peut pas posséder) plutôt que de dupliquer tout le composant pour ça. */}
      {children && <div style={{ marginTop: '16px', textAlign: 'left' }}>{children}</div>}
    </div>
  )
}
