import { useState, useEffect } from 'react'
import { useColors } from '../../lib/theme'
import { styleCarte } from '../../lib/identite'
import { police } from '../../tokens'
import { getStatsPoule } from '../../lib/competition'
import PastilleResultat from '../identite/PastilleResultat'

// Sous-onglet Statistiques : courbe du rang, moyennes, série, domicile / extérieur, objectifs.
// Tout vient de getStatsPoule (calculs purs) : rien n'est saisi en dur.
const LIBELLE_SERIE = {
  victoires: (n) => `${n} victoires de suite`,
  invaincu: (n) => `${n} matchs sans défaite`,
  defaites: (n) => `${n} défaites de suite`,
  sansVictoire: (n) => `${n} matchs sans victoire`,
}

function CourbeRang({ rangs, nbClubs, montee, releg, colors }) {
  const W = 560, H = 220, gauche = 34, droite = 14, haut = 14, bas = 28
  const n = rangs.length
  const x = (i) => gauche + (n <= 1 ? (W - gauche - droite) / 2 : (i / (n - 1)) * (W - gauche - droite))
  const y = (r) => haut + ((r - 1) / Math.max(nbClubs - 1, 1)) * (H - haut - bas) // rang 1 en haut
  const pts = rangs.map((r, i) => `${x(i)},${y(r)}`).join(' ')
  const limiteReleg = nbClubs - releg + 0.5
  const repere = [1, Math.ceil(nbClubs / 2), nbClubs]
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Rang après chaque journée : ${rangs.map((r, i) => `J${i + 1} ${r}e`).join(', ')}`} style={{ width: '100%', height: 'auto', maxHeight: 260 }}>
      {montee > 0 && <rect x={gauche} width={W - gauche - droite} y={y(1) - 6} height={y(montee + 0.5) - y(1) + 6} fill={colors.accent.green} opacity="0.12" />}
      {releg > 0 && <rect x={gauche} width={W - gauche - droite} y={y(limiteReleg)} height={y(nbClubs) + 6 - y(limiteReleg)} fill={colors.accent.red} opacity="0.12" />}
      {repere.map(r => (
        <g key={r}>
          <line x1={gauche} x2={W - droite} y1={y(r)} y2={y(r)} stroke={colors.border.subtle} strokeWidth="1" />
          <text x={gauche - 8} y={y(r) + 4} textAnchor="end" fill={colors.text.dim} fontSize="11" fontFamily={police.texte}>{r}e</text>
        </g>
      ))}
      <polyline points={pts} fill="none" stroke={colors.accent.blue} strokeWidth="2.5" strokeLinejoin="round" />
      {rangs.map((r, i) => (
        <g key={i}>
          <circle cx={x(i)} cy={y(r)} r="4" fill={colors.accent.blue} />
          {(i === n - 1 || i === 0 || n <= 12) && <text x={x(i)} y={H - 8} textAnchor="middle" fill={colors.text.dim} fontSize="10" fontFamily={police.texte}>J{i + 1}</text>}
        </g>
      ))}
      <text x={x(n - 1)} y={y(rangs[n - 1]) - 10} textAnchor="end" fill={colors.text.primary} fontSize="12" fontWeight="700" fontFamily={police.titre}>{rangs[n - 1]}e</text>
    </svg>
  )
}

export default function StatsEquipeCompetition({ poule }) {
  const colors = useColors()
  const carte = styleCarte(colors)
  const [stats, setStats] = useState(undefined) // undefined = chargement, null = erreur
  useEffect(() => {
    let annule = false
    getStatsPoule(poule.id).then(r => { if (!annule) setStats(r.equipes) }).catch(() => { if (!annule) setStats(null) })
    return () => { annule = true }
  }, [poule.id])

  const texte = { margin: 0, fontFamily: police.texte, fontSize: '14px', color: colors.text.secondary, lineHeight: 1.5 }
  const titre = { margin: '0 0 10px', fontFamily: police.titre, fontWeight: 700, fontSize: '16px', color: colors.text.primary }

  if (stats === undefined) return <p style={texte}>Chargement des statistiques...</p>
  const s = stats?.find(x => x.estClubConnecte)
  if (!s) return <div style={carte}><p style={texte}>Les statistiques ne sont pas disponibles pour cette équipe.</p></div>
  if (!s.J) return <div style={carte}><p style={texte}>Aucun match joué pour l'instant : les statistiques apparaîtront après le premier match.</p></div>

  const pluriel = (v, mot) => `${v} ${mot}${v >= 2 ? 's' : ''}`
  const grand = { margin: '2px 0 0', fontFamily: police.titre, fontWeight: 800, fontSize: '22px', color: colors.text.primary }
  const mini = { ...texte, fontSize: '12px', color: colors.text.dim }
  const tuile = (libelle, valeur, aide) => (
    <div style={{ ...carte, flex: '1 1 150px', minWidth: 0 }}>
      <p style={mini}>{libelle}</p>
      <p style={grand}>{valeur}</p>
      {aide && <p style={{ ...texte, fontSize: '13px' }}>{aide}</p>}
    </div>
  )
  const serie = s.series.principale
  const bloc = (libelle, b) => (
    <div style={{ flex: 1, minWidth: '140px' }}>
      <p style={mini}>{libelle} ({b.J} match{b.J > 1 ? 's' : ''})</p>
      <p style={{ margin: '2px 0 0', fontFamily: police.titre, fontWeight: 700, fontSize: '16px', color: colors.text.primary }}>{b.G} V · {b.N} N · {b.P} D</p>
      <p style={{ ...texte, fontSize: '13px' }}>Buts {b.BP} - {b.BC}</p>
    </div>
  )
  const o = s.objectifs

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={carte}>
        <p style={titre}>Ton rang, journée après journée</p>
        <CourbeRang rangs={s.rangParJournee} nbClubs={stats.length} montee={poule.placesMontee || 0} releg={poule.placesRelegation || 0} colors={colors} />
        <p style={{ ...texte, fontSize: '12px', marginTop: '6px' }}>
          Le 1er est en haut.{poule.placesMontee > 0 ? ' Zone verte : places de montée.' : ''}{poule.placesRelegation > 0 ? ' Zone rouge : places de relégation.' : ''}
        </p>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
        {tuile('Buts marqués par match', s.moyenneBP, `${s.total.BP} au total`)}
        {tuile('Buts encaissés par match', s.moyenneBC, `${s.total.BC} au total`)}
        {tuile('Série en cours', serie ? LIBELLE_SERIE[serie.type](serie.nb) : 'Aucune série', null)}
      </div>

      <div style={carte}>
        <p style={titre}>Forme récente</p>
        <span style={{ display: 'inline-flex', gap: '4px' }}>
          {s.forme.map((r, i) => <PastilleResultat key={i} resultat={r} taille={26} />)}
        </span>
      </div>

      <div style={carte}>
        <p style={titre}>À domicile et à l'extérieur</p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px' }}>
          {bloc('À domicile', s.domicile)}
          {bloc("À l'extérieur", s.exterieur)}
        </div>
      </div>

      {o && o.phrases.length > 0 && (
        <div style={carte}>
          <p style={titre}>Objectifs de la saison</p>
          <p style={{ ...texte, marginBottom: '8px' }}>
            {s.rang}e avec {pluriel(s.points, 'point')}. Il reste {pluriel(o.matchsRestants, 'match')} à jouer.
          </p>
          <ul style={{ ...texte, margin: 0, paddingLeft: '18px', color: colors.text.primary }}>
            {o.phrases.map((p, i) => <li key={i} style={{ marginBottom: '4px' }}>{p}</li>)}
          </ul>
        </div>
      )}
    </div>
  )
}
