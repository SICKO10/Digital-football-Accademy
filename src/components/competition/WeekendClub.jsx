import { useState, useEffect, useRef, useMemo } from 'react'
import { useColors } from '../../lib/theme'
import { police } from '../../tokens'
import { labelCategorie } from '../../lib/categories'
import { listerWeekends } from '../../lib/competition/weekends'
import { urlVersDataUrl, capturer, telecharger, partager, peutPartager } from '../../lib/exportCarte'
import EcussonGenere from './EcussonGenere'

// « Le week-end du club » : visuel carré (réseaux du club) avec tous les résultats
// d'un week-end, téléchargeable en PNG. Tout se passe sur l'appareil : rien n'est publié ni envoyé.
// Maquette locale (données d'exemple) : le parent ne l'affiche qu'en développement.
const LARGEUR_EXPORT = 1080
const NOMS_RESULTAT = { V: 'Victoire', N: 'Nul', D: 'Défaite' }

function luminance(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '')
  if (!m) return 0
  const n = parseInt(m[1], 16)
  const lin = (v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }
  return 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255)
}

function libelleWeekend(au) {
  const fin = new Date(au + 'T12:00:00')
  return fin.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
}

export default function WeekendClub({ bilan, club }) {
  const colors = useColors()
  const weekends = useMemo(() => listerWeekends(bilan?.equipes), [bilan])
  const [choix, setChoix] = useState(0)
  const [logo, setLogo] = useState(null)
  const [occupe, setOccupe] = useState(false)
  const [message, setMessage] = useState('')
  const [largeur, setLargeur] = useState(540)
  const carteRef = useRef(null)
  const logoUrl = club?.logoUrl

  // Logo du club converti en image locale pour que l'export le contienne (sinon écusson généré).
  useEffect(() => {
    let annule = false
    if (logoUrl) urlVersDataUrl(logoUrl).then(d => { if (!annule) setLogo(d) }).catch(() => {})
    return () => { annule = true }
  }, [logoUrl])

  useEffect(() => {
    const el = carteRef.current
    if (!el || typeof ResizeObserver === 'undefined') return undefined
    const obs = new ResizeObserver(() => setLargeur(el.offsetWidth || 540))
    obs.observe(el)
    return () => obs.disconnect()
  })

  if (!weekends.length) return null
  const w = weekends[Math.min(choix, weekends.length - 1)]
  const [c1 = '#1e3a8a', c2 = '#ffffff'] = club?.couleurs || []
  const surC1 = luminance(c1) > 0.4 ? '#111111' : '#ffffff'
  const nomClub = club?.nom || 'Mon club'
  const u = largeur / LARGEUR_EXPORT // une unité = 1 pixel de l'image finale
  const deuxColonnes = w.matchs.length > 8
  const lignesParColonne = deuxColonnes ? Math.ceil(w.matchs.length / 2) : w.matchs.length
  const hauteurLigne = Math.min(92, 640 / lignesParColonne)
  const tailleTexte = Math.max(15, Math.min(30, hauteurLigne * 0.36))

  async function exporter(action) {
    if (!carteRef.current || occupe) return
    setOccupe(true); setMessage('')
    try {
      const blob = await capturer(carteRef.current, { echelle: LARGEUR_EXPORT / carteRef.current.offsetWidth, fond: '#ffffff' })
      const nom = `weekend-${nomClub.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${w.au}.png`
      if (action === 'partager') {
        const ok = await partager(blob, nom, `Le week-end de ${nomClub}`)
        if (!ok) telecharger(blob, nom)
      } else telecharger(blob, nom)
    } catch (e) {
      console.error('Export week-end (exemple) :', e)
      setMessage("L'image n'a pas pu être créée. Réessaie dans un instant.")
    } finally { setOccupe(false) }
  }

  const ligne = (m) => (
    <li key={`${m.equipeId}-${m.matchId}`} style={{ display: 'flex', alignItems: 'center', gap: `${14 * u}px`, height: `${hauteurLigne * u}px`, borderBottom: `${Math.max(1, 2 * u)}px solid #e5e7eb`, minWidth: 0 }}>
      <span style={{ width: `${(deuxColonnes ? 78 : 110) * u}px`, flexShrink: 0, fontFamily: police.titre, fontWeight: 700, fontSize: `${tailleTexte * u}px`, color: '#111111' }}>{labelCategorie(m.categorie)}</span>
      <span style={{ flex: 1, minWidth: 0, fontFamily: police.texte, fontSize: `${tailleTexte * 0.9 * u}px`, color: '#374151', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
        {m.domicile ? 'contre' : 'chez'} {m.adversaireNom}
      </span>
      <span style={{ fontFamily: police.titre, fontWeight: 800, fontSize: `${tailleTexte * 1.1 * u}px`, color: '#111111', fontVariantNumeric: 'tabular-nums', flexShrink: 0 }}>{m.pour} - {m.contre}</span>
      <span title={NOMS_RESULTAT[m.resultat]} style={{ width: `${tailleTexte * 1.5 * u}px`, height: `${tailleTexte * 1.5 * u}px`, borderRadius: '50%', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: m.resultat === 'V' ? '#15803d' : m.resultat === 'N' ? '#6b7280' : '#b91c1c', color: '#fff', fontFamily: police.titre, fontWeight: 800, fontSize: `${tailleTexte * 0.8 * u}px` }}>{m.resultat === 'D' ? 'D' : m.resultat}</span>
    </li>
  )
  const moitie = Math.ceil(w.matchs.length / 2)
  const colonnes = deuxColonnes ? [w.matchs.slice(0, moitie), w.matchs.slice(moitie)] : [w.matchs]

  const texte = { margin: 0, fontFamily: police.texte, fontSize: '13px', color: colors.text.secondary, lineHeight: 1.4 }
  const bouton = (principal) => ({
    padding: '10px 18px', borderRadius: '10px', cursor: occupe ? 'wait' : 'pointer', fontFamily: police.texte, fontSize: '14px', fontWeight: 600,
    border: principal ? 'none' : `1px solid ${colors.border?.default || '#888'}`,
    background: principal ? colors.accent.green : 'transparent', color: principal ? '#0b0c0f' : colors.text.primary,
  })

  return (
    <section aria-label="Le week-end du club" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <p style={{ margin: 0, fontFamily: police.titre, fontWeight: 700, fontSize: '16px', color: colors.text.primary }}>Le week-end du club</p>
      <p style={texte}>Une image carrée avec tous les résultats, prête pour les réseaux du club. Elle est créée sur ton appareil, rien n'est publié.</p>

      {weekends.length > 1 && (
        <label style={{ ...texte, display: 'flex', flexDirection: 'column', gap: '4px', maxWidth: '320px' }}>
          Week-end
          <select value={choix} onChange={e => setChoix(Number(e.target.value))}
            style={{ padding: '8px 10px', borderRadius: '8px', fontFamily: police.texte, fontSize: '14px', background: colors.bg?.surface || 'transparent', color: colors.text.primary, border: `1px solid ${colors.border?.default || '#888'}` }}>
            {weekends.map((x, i) => <option key={x.au} value={i}>{i === 0 ? 'Dernier week-end, ' : ''}{libelleWeekend(x.au)}</option>)}
          </select>
        </label>
      )}

      <div ref={carteRef} style={{ width: '100%', maxWidth: '540px', aspectRatio: '1 / 1', background: '#ffffff', display: 'flex', flexDirection: 'column', overflow: 'hidden', border: '1px solid #e5e7eb', boxSizing: 'border-box' }}>
        <div style={{ background: c1, color: surC1, display: 'flex', alignItems: 'center', gap: `${22 * u}px`, padding: `${26 * u}px ${40 * u}px`, borderBottom: `${10 * u}px solid ${c2}`, flexShrink: 0 }}>
          <EcussonGenere nom={nomClub} couleurs={[c2, c1]} logoUrl={(logoUrl && logo) || undefined} taille={96 * u} />
          <div style={{ minWidth: 0 }}>
            <p style={{ margin: 0, fontFamily: police.titre, fontWeight: 800, fontSize: `${46 * u}px`, lineHeight: 1.05, textTransform: 'uppercase' }}>Le week-end du club</p>
            <p style={{ margin: `${4 * u}px 0 0`, fontFamily: police.texte, fontSize: `${26 * u}px`, opacity: 0.9, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{nomClub} · {libelleWeekend(w.au)}</p>
          </div>
        </div>
        <div style={{ flex: 1, minHeight: 0, display: 'flex', gap: `${40 * u}px`, padding: `${14 * u}px ${40 * u}px 0` }}>
          {colonnes.map((col, i) => <ul key={i} style={{ margin: 0, padding: 0, listStyle: 'none', flex: 1, minWidth: 0 }}>{col.map(ligne)}</ul>)}
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: `${16 * u}px`, padding: `${12 * u}px ${40 * u}px ${18 * u}px`, flexShrink: 0, fontFamily: police.texte, fontSize: `${24 * u}px`, color: '#111111' }}>
          <span style={{ fontWeight: 700 }}>{w.G} victoire{w.G > 1 ? 's' : ''}, {w.N} nul{w.N > 1 ? 's' : ''}, {w.P} défaite{w.P > 1 ? 's' : ''}</span>
          <span style={{ fontSize: `${20 * u}px`, color: '#6b7280' }}>Données d'exemple</span>
        </div>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
        <button type="button" onClick={() => exporter('telecharger')} disabled={occupe} style={bouton(true)}>{occupe ? 'Création...' : "Télécharger l'image"}</button>
        {peutPartager() && <button type="button" onClick={() => exporter('partager')} disabled={occupe} style={bouton(false)}>Partager</button>}
      </div>
      {message && <p role="alert" style={{ ...texte, color: colors.accent.red || colors.text.primary }}>{message}</p>}
    </section>
  )
}
