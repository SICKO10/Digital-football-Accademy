import { useEffect, useState } from 'react'
import { supabase } from '../../supabase'
import { useSt } from '../../lib/useStFinance'
import { Icone } from '../identite'
import { TriangleAlert } from 'lucide-react'
import { useWindowWidth } from '../../hooks/useWindowWidth'
import { useColors } from '../../lib/theme'

// Clics sur le bandeau sponsor (bannière + bouton "Découvrir", cf.
// SponsorsBar.jsx / supabase_sponsors_clics.sql). Même approche que le
// seul autre écran d'analytics de l'app (Viewers.jsx, dashboard coach) :
// une seule requête sur ~12 mois, agrégation par semaine/mois/année faite
// côté client (pas de RPC de comptage), graphique en barres CSS fait
// main — pas de librairie de charts dans le projet.


const PERIODES = [
  { val: 'semaine', label: '7 jours' },
  { val: 'mois', label: '30 jours' },
  { val: 'annee', label: '12 mois' },
]

const debutISO = (joursOuMois, unite) => {
  const d = new Date()
  if (unite === 'jours') d.setDate(d.getDate() - joursOuMois)
  else d.setMonth(d.getMonth() - joursOuMois)
  d.setHours(0, 0, 0, 0)
  return d.toISOString()
}

// Buckets mensuels (vue "année") — même logique que moisEntre dans
// Viewers.jsx : 12 barres journalières seraient illisibles sur un an.
const moisEntre = (depuisMoisAgo) => {
  const mois = []
  const base = new Date()
  base.setDate(1)
  for (let i = depuisMoisAgo; i >= 0; i--) {
    const d = new Date(base.getFullYear(), base.getMonth() - i, 1)
    mois.push({ key: `${d.getFullYear()}-${d.getMonth()}`, label: d.toLocaleDateString('fr-FR', { month: 'short' }) })
  }
  return mois
}

export default function StatsSponsors({ clubId, sponsors, accentColor = '#4ade80' }) {
  const st = useSt()
  const colors = useColors()
  const isMobile = useWindowWidth() < 768
  const [clics, setClics] = useState(null) // null = pas encore chargé
  const [audience, setAudience] = useState(null) // null = pas encore chargé
  const [periodeGraph, setPeriodeGraph] = useState('mois')

  useEffect(() => {
    if (!clubId) return
    supabase.from('sponsor_clics_log').select('sponsor_id, type, created_at')
      .eq('club_id', clubId).gte('created_at', debutISO(12, 'mois'))
      .then(({ data, error }) => {
        // Table pas encore migrée (supabase_sponsors_clics.sql non exécuté)
        // — message dédié plutôt qu'une erreur muette, cf. tableMissing dans
        // GestionSponsors.jsx pour le même genre de garde-fou.
        if (error?.code === '42P01') { setClics('table_manquante'); return }
        setClics(data || [])
      })
    // Impressions (connexions au dashboard club/éducateur/joueur du club),
    // agrégées en base — cf. sponsors_audience_stats, supabase_stats_sponsors_phase1.sql.
    // '42883' = fonction pas encore créée, même garde-fou que la table de clics.
    supabase.rpc('sponsors_audience_stats', { p_club_id: clubId, p_depuis: debutISO(12, 'mois') })
      .then(({ data, error }) => {
        if (error?.code === '42883') { setAudience('fonction_manquante'); return }
        setAudience(data || [])
      })
  }, [clubId])

  if (clics === null || audience === null) return <p style={{ color: st.textFaint, fontSize: 13 }}>Chargement…</p>
  if (clics === 'table_manquante') {
    return (
      <div style={{ ...st.card, borderColor: '#f59e0b40' }}>
        <p style={{ margin: 0, color: st.text, fontSize: 14, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}><span style={{ display: 'inline-flex', color: '#f59e0b' }}><Icone icone={TriangleAlert} taille={16} /></span> Suivi des clics pas encore activé</p>
        <p style={{ margin: '6px 0 0', color: st.textFaint, fontSize: 12 }}>Migration supabase_sponsors_clics.sql à exécuter.</p>
      </div>
    )
  }

  const nomSponsor = (id) => sponsors.find(s => s.id === id)?.entreprise || 'Sponsor supprimé'
  const audienceOk = Array.isArray(audience)

  const depuisSemaine = debutISO(7, 'jours')
  const depuisMois = debutISO(30, 'jours')
  const depuisAnnee = debutISO(12, 'mois')

  // ── Tableau : par sponsor, 3 fenêtres glissantes simultanées ──
  const idsSponsors = [...new Set([...sponsors.map(s => s.id), ...clics.map(c => c.sponsor_id)])]
  const lignes = idsSponsors.map(id => ({
    id,
    nom: nomSponsor(id),
    semaine: clics.filter(c => c.sponsor_id === id && c.created_at >= depuisSemaine).length,
    mois: clics.filter(c => c.sponsor_id === id && c.created_at >= depuisMois).length,
    annee: clics.filter(c => c.sponsor_id === id && c.created_at >= depuisAnnee).length,
  })).filter(l => l.annee > 0 || sponsors.some(s => s.id === l.id)) // garde les sponsors actifs même à 0 clic, masque les IDs orphelins sans historique
    .sort((a, b) => b.annee - a.annee)

  const totalSemaine = lignes.reduce((s, l) => s + l.semaine, 0)
  const totalMois = lignes.reduce((s, l) => s + l.mois, 0)
  const totalAnnee = lignes.reduce((s, l) => s + l.annee, 0)

  // Impressions = somme des connexions (club + éducateurs + joueurs du club),
  // tous rôles confondus — le CTR rapporte les clics sponsor à cette audience.
  const impressions = (depuis) => audienceOk ? audience.filter(a => a.jour >= depuis.split('T')[0]).reduce((s, a) => s + Number(a.nb), 0) : null
  const impressionsSemaine = impressions(depuisSemaine)
  const impressionsMois = impressions(depuisMois)
  const impressionsAnnee = impressions(depuisAnnee)
  const ctr = (clics, imp) => (imp && imp > 0) ? `${((clics / imp) * 100).toFixed(1)}%` : '—'

  // ── Graphique : série selon la période choisie ──
  let serie
  if (periodeGraph === 'annee') {
    const buckets = moisEntre(11)
    const parBucket = Object.fromEntries(buckets.map(b => [b.key, 0]))
    clics.filter(c => c.created_at >= depuisAnnee).forEach(c => {
      const d = new Date(c.created_at)
      const key = `${d.getFullYear()}-${d.getMonth()}`
      if (key in parBucket) parBucket[key]++
    })
    serie = buckets.map(b => ({ key: b.key, label: b.label, count: parBucket[b.key] }))
  } else {
    const depuis = periodeGraph === 'semaine' ? depuisSemaine : depuisMois
    const nbJours = periodeGraph === 'semaine' ? 7 : 30
    const parJour = {}
    clics.filter(c => c.created_at >= depuis).forEach(c => {
      const jour = c.created_at.split('T')[0]
      parJour[jour] = (parJour[jour] || 0) + 1
    })
    serie = []
    for (let i = nbJours - 1; i >= 0; i--) {
      const d = new Date()
      d.setDate(d.getDate() - i)
      const key = d.toISOString().split('T')[0]
      serie.push({ key, label: d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }), count: parJour[key] || 0 })
    }
  }

  // ── Une période, une ligne de chiffres, un graphique, la liste par sponsor ──
  // Même contenu sur mobile et ordinateur ; sur ordinateur, graphique et liste côte à côte.
  const periode = PERIODES.some(p => p.val === periodeGraph) ? periodeGraph : 'mois'
  const parPeriode = { semaine: [totalSemaine, impressionsSemaine], mois: [totalMois, impressionsMois], annee: [totalAnnee, impressionsAnnee] }
  const [clicsPeriode, impPeriode] = parPeriode[periode]
  const detail = [...lignes].sort((a, b) => b[periode] - a[periode])
  const chiffre = (valeur, label) => (
    <div style={{ flex: 1, minWidth: 0 }}>
      <p style={{ margin: 0, fontSize: isMobile ? 22 : 28, fontWeight: 700, fontFamily: st.police.titre, fontVariantNumeric: 'tabular-nums' }}>{valeur}</p>
      <p style={{ margin: '2px 0 0', fontSize: isMobile ? 11 : 12, color: st.textFaint }}>{label}</p>
    </div>
  )
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: isMobile ? '14px' : '16px' }}>
      {audience === 'fonction_manquante' && (
        <p style={{ margin: 0, fontSize: 12, color: st.textFaint }}>Impressions et taux de clic pas encore disponibles : les clics restent affichés.</p>
      )}
      <div role="tablist" aria-label="Période" style={{ display: 'flex', background: colors.background.raised, border: `1px solid ${colors.border.subtle}`, borderRadius: '10px', padding: '3px', gap: '2px', maxWidth: isMobile ? 'none' : '380px' }}>
        {PERIODES.map(p => {
          const actif = periode === p.val
          return (
            <button key={p.val} type="button" role="tab" aria-selected={actif} onClick={() => setPeriodeGraph(p.val)}
              style={{ flex: 1, minHeight: isMobile ? '38px' : '34px', border: 'none', borderRadius: '8px', cursor: 'pointer', fontSize: '13px', fontWeight: actif ? 700 : 600, background: actif ? accentColor : 'transparent', color: actif ? colors.accent.onBrand : colors.text.secondary }}>
              {p.label}
            </button>
          )
        })}
      </div>
      <div style={{ ...st.card, display: 'flex', gap: '12px' }}>
        {chiffre(clicsPeriode, clicsPeriode === 1 ? 'clic' : 'clics')}
        {audienceOk && chiffre(impPeriode, impPeriode === 1 ? 'impression' : 'impressions')}
        {audienceOk && chiffre(ctr(clicsPeriode, impPeriode), 'taux de clic')}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'minmax(0, 3fr) minmax(0, 2fr)', gap: isMobile ? '14px' : '16px', alignItems: 'start' }}>
        <div style={st.card}>
          <p style={{ margin: '0 0 12px', fontWeight: 700, fontSize: 13, color: st.textDim }}>Évolution des clics</p>
          {clicsPeriode === 0 ? (
            <p style={{ color: st.textFaint, fontSize: 13, textAlign: 'center', padding: '20px 0', margin: 0 }}>Pas encore de clic sur cette période.</p>
          ) : (
            <ClicsChart data={serie} color={accentColor} textColor={st.textFaint} compact maxEtiquettes={isMobile ? 6 : 10} />
          )}
        </div>
        <div style={st.card}>
          <p style={{ margin: '0 0 8px', fontWeight: 700, fontSize: 13, color: st.textDim }}>Détail par sponsor</p>
          {detail.length === 0 ? (
            <p style={{ color: st.textFaint, fontSize: 13, margin: 0 }}>Aucun sponsor actif.</p>
          ) : detail.map((l, i) => (
            <div key={l.id} style={{ display: 'flex', justifyContent: 'space-between', gap: '10px', padding: '10px 0', borderTop: i ? `1px solid ${colors.border.subtle}` : 'none', fontSize: 14 }}>
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{l.nom}</span>
              <span style={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{l[periode]}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}


// Barres verticales CSS — même construction que VisitesChart (Viewers.jsx,
// dashboard coach), pas de librairie de graphique dans le projet.
function ClicsChart({ data, color, textColor, compact = false, maxEtiquettes = 0 }) {
  const max = Math.max(1, ...data.map(d => d.count))
  // Version compacte : au plus `maxEtiquettes` dates, jamais l'une sur l'autre.
  const pas = maxEtiquettes ? Math.ceil(data.length / maxEtiquettes) : 1
  const montrerValeurs = !compact || data.length <= 12
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: compact ? '2px' : '4px', height: '120px', overflowX: compact ? 'hidden' : 'auto' }}>
      {data.map((d, i) => (
        <div key={d.key} style={{ flex: 1, minWidth: compact ? 0 : '16px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', height: '100%' }}>
          <span style={{ fontSize: 9, color: textColor, marginBottom: 3, fontFamily: 'monospace' }}>{montrerValeurs ? (d.count || '') : ''}</span>
          <div style={{ width: '70%', minWidth: compact ? '3px' : '8px', height: `${Math.max((d.count / max) * 78, d.count > 0 ? 4 : 0)}%`, background: color, borderRadius: '3px 3px 0 0', transition: 'height 0.2s ease' }} />
          <span style={{ fontSize: 9, color: textColor, marginTop: 4, whiteSpace: 'nowrap', height: '11px', visibility: i % pas === 0 ? 'visible' : 'hidden' }}>{d.label}</span>
        </div>
      ))}
    </div>
  )
}
