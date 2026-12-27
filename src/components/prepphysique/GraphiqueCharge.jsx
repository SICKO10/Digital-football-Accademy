import { localeOf, t } from '../../lib/translations'

// Graphique « 8 dernières semaines » : une barre par semaine (7 jours
// glissants) et une ligne pour la moyenne sur 4 semaines. La dernière barre
// prend la couleur du feu de la fiche. SVG maison, sans bibliothèque.
// `semaines` vient de semainesGraphique() : [{ debut, fin, charge, moyenne4 }].

const HAUTEUR = 200
const MARGE = { haut: 22, droite: 10, bas: 30, gauche: 44 }

// Plus petit « beau » maximum au-dessus de la valeur (1, 2, 2.5, 5 ou 10 × 10^n).
function maximumJoli(v) {
  if (!(v > 0)) return 10
  const p = 10 ** Math.floor(Math.log10(v))
  const m = v / p
  const f = m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10
  return f * p
}

export default function GraphiqueCharge({ semaines, couleurDerniere, couleurBarre, couleurLigne, couleurTexte, couleurTrait, largeur = 640, lang = 'fr' }) {
  if (!semaines || semaines.length === 0) return null
  const nf = (n) => Math.round(n).toLocaleString(localeOf(lang))
  const jourCourt = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString(localeOf(lang), { day: 'numeric', month: 'short' })

  const max = maximumJoli(Math.max(...semaines.map(s => Math.max(s.charge, s.moyenne4))))
  const zoneL = largeur - MARGE.gauche - MARGE.droite
  const zoneH = HAUTEUR - MARGE.haut - MARGE.bas
  const pas = zoneL / semaines.length
  const largeurBarre = Math.min(44, pas * 0.62)
  const y = (v) => MARGE.haut + zoneH - (v / max) * zoneH
  const cx = (i) => MARGE.gauche + pas * i + pas / 2
  const dernier = semaines.length - 1

  const resume = t('charge_fiche_graph_resume', lang)
    .replace('{a}', jourCourt(semaines[0].debut))
    .replace('{b}', jourCourt(semaines[dernier].fin))
    .replace('{c}', nf(semaines[dernier].charge))
    .replace('{u}', t('charge_unite', lang))

  const police = { fontSize: 11, fill: couleurTexte, fontVariantNumeric: 'tabular-nums' }

  return (
    <div>
      <svg role="img" aria-label={resume} viewBox={`0 0 ${largeur} ${HAUTEUR}`} width="100%" style={{ display: 'block', maxWidth: largeur }}>
        <line x1={MARGE.gauche} x2={largeur - MARGE.droite} y1={y(max)} y2={y(max)} stroke={couleurTrait} strokeWidth="1" strokeDasharray="3 4" />
        <line x1={MARGE.gauche} x2={largeur - MARGE.droite} y1={y(0)} y2={y(0)} stroke={couleurTrait} strokeWidth="1" />
        <text x={MARGE.gauche - 6} y={y(max) + 4} textAnchor="end" style={police}>{nf(max)}</text>
        <text x={MARGE.gauche - 6} y={y(0) + 4} textAnchor="end" style={police}>0</text>

        {semaines.map((s, i) => {
          const h = (s.charge / max) * zoneH
          return (
            <g key={s.fin}>
              {h > 0 && (
                <rect x={cx(i) - largeurBarre / 2} y={y(s.charge)} width={largeurBarre} height={h} rx="2"
                  fill={i === dernier ? couleurDerniere : couleurBarre} opacity={i === dernier ? 1 : 0.55} />
              )}
              {i % 2 === 1 && (
                <text x={cx(i)} y={HAUTEUR - 10} textAnchor="middle" style={police}>{jourCourt(s.fin)}</text>
              )}
            </g>
          )
        })}

        <polyline fill="none" stroke={couleurLigne} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round"
          points={semaines.map((s, i) => `${cx(i)},${y(s.moyenne4)}`).join(' ')} />
        {semaines.map((s, i) => <circle key={s.fin} cx={cx(i)} cy={y(s.moyenne4)} r="2.5" fill={couleurLigne} />)}

        <text x={cx(dernier)} y={Math.max(12, y(Math.max(semaines[dernier].charge, semaines[dernier].moyenne4)) - 8)} textAnchor="middle" style={{ ...police, fontWeight: 700 }}>
          {nf(semaines[dernier].charge)}
        </text>
      </svg>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 18px', marginTop: 8, fontSize: 12, color: couleurTexte }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <span aria-hidden="true" style={{ width: 10, height: 10, borderRadius: 2, background: couleurBarre, opacity: 0.55 }} />
          {t('charge_fiche_graph_barres', lang)}
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <span aria-hidden="true" style={{ width: 16, height: 2, background: couleurLigne }} />
          {t('charge_fiche_graph_ligne', lang)}
        </span>
      </div>
      <div style={{ fontSize: 12, color: couleurTexte, marginTop: 4 }}>{t('charge_fiche_graph_dates', lang)}</div>
    </div>
  )
}
