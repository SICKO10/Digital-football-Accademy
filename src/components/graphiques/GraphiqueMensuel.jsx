import { useColors } from '../../lib/theme'
import { police } from '../../tokens'
import { libelleMois } from '../../lib/chiffresSponsor'
import { formatEuros } from '../espaceSponsor/formatSponsor'

// Graphique en barres du chiffre d'affaires par mois, en SVG fait main.
// donnees : [{ mois: '2026-03', ca, remises, passages }, ...]
// variante « accueil » : largeur fluide, une lettre par mois, la valeur du dernier mois.
// variante « detail »  : une barre de 44 px par mois (défilement si beaucoup), valeur au-dessus de chaque barre.
// Le tableau mois par mois reste disponible dans les deux cas (accessibilité, valeurs exactes).

function euroCourt(n) {
  const v = Number(n) || 0
  if (v >= 10000) return `${Math.round(v / 1000)} k€`
  if (v >= 1000) return `${(v / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} k€`
  return `${Math.round(v)} €`
}

const LETTRES = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D']

function Tableau({ donnees, colors }) {
  const entete = { padding: '4px 0', fontWeight: 600 }
  return (
    <details style={{ marginTop: '8px' }}>
      <summary style={{ cursor: 'pointer', fontSize: '12px', color: colors.text.dim, minHeight: '32px' }}>Voir les chiffres mois par mois</summary>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', marginTop: '6px', fontFamily: police.texte }}>
        <thead>
          <tr style={{ color: colors.text.muted, textAlign: 'left' }}>
            <th style={entete}>Mois</th>
            <th style={{ ...entete, textAlign: 'right' }}>Ventes</th>
            <th style={{ ...entete, textAlign: 'right' }}>Remises</th>
            <th style={{ ...entete, textAlign: 'right' }}>Achats</th>
          </tr>
        </thead>
        <tbody>
          {donnees.map(m => (
            <tr key={m.mois} style={{ borderTop: `1px solid ${colors.border.subtle}` }}>
              <td style={{ padding: '6px 0' }}>{libelleMois(m.mois)}</td>
              <td style={{ padding: '6px 0', textAlign: 'right' }}>{formatEuros(m.ca)}</td>
              <td style={{ padding: '6px 0', textAlign: 'right' }}>{formatEuros(m.remises)}</td>
              <td style={{ padding: '6px 0', textAlign: 'right' }}>{m.passages}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  )
}

export default function GraphiqueMensuel({ donnees, variante = 'detail', titre }) {
  const colors = useColors()
  const mois = Array.isArray(donnees) ? donnees : []
  if (mois.length === 0) return null
  const accueil = variante === 'accueil'
  const hauteur = 150
  const haut = 26
  const bas = 26
  const fente = accueil ? 40 : 44
  const largeur = accueil ? mois.length * fente : Math.max(mois.length * fente + 8, 280)
  const decalage = accueil ? 0 : 4
  const max = Math.max(...mois.map(m => Number(m.ca) || 0), 1)
  const resume = mois.map(m => `${libelleMois(m.mois)} : ${formatEuros(m.ca)}`).join(', ')
  const hautTotal = hauteur + haut + bas

  const barres = mois.map((m, i) => {
    const ca = Number(m.ca) || 0
    const h = ca > 0 ? Math.max(Math.round((ca / max) * hauteur), 3) : 0
    const x = decalage + i * fente
    const dernier = i === mois.length - 1
    const numero = Number(String(m.mois).slice(5, 7)) - 1
    const etiquette = accueil ? (LETTRES[numero] || '') : libelleMois(m.mois)
    const afficherValeur = accueil ? dernier && ca > 0 : ca > 0
    return (
      <g key={m.mois}>
        {ca === 0 && <rect x={x + 6} y={haut + hauteur - 3} width={fente - 12} height={3} rx="1.5" fill={colors.border.strong} />}
        {ca > 0 && <rect x={x + 6} y={haut + hauteur - h} width={fente - 12} height={h} rx="3" fill={colors.accent.brand} fillOpacity={accueil && !dernier ? 0.38 : 1} />}
        {afficherValeur && (
          <text x={x + fente / 2} y={haut + hauteur - h - 6} textAnchor={accueil && dernier ? 'end' : 'middle'} dx={accueil && dernier ? fente / 2 - 2 : 0} fontSize={accueil ? 16 : 11} fontWeight={accueil ? 700 : 500} fontFamily={police.texte} fill={accueil ? colors.text.primary : colors.text.secondary}>
            {euroCourt(ca)}
          </text>
        )}
        <text x={x + fente / 2} y={haut + hauteur + 17} textAnchor="middle" fontSize={accueil ? 15 : 11} fontFamily={police.texte} fontWeight={accueil && dernier ? 700 : 500} fill={accueil && dernier ? colors.text.primary : colors.text.muted}>
          {etiquette}
        </text>
      </g>
    )
  })

  const svg = accueil ? (
    <svg viewBox={`0 0 ${largeur} ${hautTotal}`} width="100%" role="img" aria-label={`Chiffre d'affaires par mois. ${resume}`} style={{ display: 'block' }}>
      <line x1="0" x2={largeur} y1={haut + hauteur} y2={haut + hauteur} stroke={colors.border.strong} strokeWidth="1" />
      {barres}
    </svg>
  ) : (
    <div style={{ overflowX: 'auto' }}>
      <svg width={largeur} height={hautTotal} viewBox={`0 0 ${largeur} ${hautTotal}`} role="img" aria-label={`Chiffre d'affaires par mois. ${resume}`} style={{ display: 'block', maxWidth: 'none' }}>
        <line x1="0" x2={largeur} y1={haut + hauteur} y2={haut + hauteur} stroke={colors.border.strong} strokeWidth="1" />
        {barres}
      </svg>
    </div>
  )

  return (
    <figure style={{ margin: accueil ? 0 : '16px 0 0' }}>
      {titre && <figcaption style={{ fontSize: '13px', fontWeight: 700, marginBottom: '8px', fontFamily: police.texte }}>{titre}</figcaption>}
      {svg}
      <Tableau donnees={mois} colors={colors} />
    </figure>
  )
}
