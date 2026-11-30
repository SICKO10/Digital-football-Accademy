import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../../supabase'
import { useColors } from '../../lib/theme'
import { saisonActuelle, libelleSaison, dateFr } from '../../lib/saison'
import { bilanFairPlay, chargerBilanFairPlay, formaterMoyenne, MIN_MATCHS_BILAN } from '../../lib/fairplay'

// Bilan fair-play (bloc 11 du chantier Discipline). Staff et club seulement :
// jamais montré aux joueurs ni aux parents. Aucun SQL : lit matchs_equipe et
// stats_match, avec les droits déjà en place.
// educateurId : le staff voit ses matchs ; categories + clubId : le club voit
// ses catégories (une ligne chacune, plus le total du club).

export default function BilanFairPlay({ educateurId = null, categories = [], isMobile = false }) {
  const colors = useColors()
  const [donnees, setDonnees] = useState(null)
  const [erreur, setErreur] = useState('')
  const [categorie, setCategorie] = useState('toutes')
  const saison = saisonActuelle()
  const cleCats = categories.map(c => c.id).join(',')

  useEffect(() => {
    let annule = false
    ;(async () => {
      try {
        const d = await chargerBilanFairPlay(supabase, educateurId ? { educateurIds: [educateurId] } : { categorieIds: categories.map(c => c.id) })
        if (!annule) setDonnees(d)
      } catch (e) {
        if (!annule) setErreur(`Impossible de charger le bilan : ${e.message}`)
      }
    })()
    return () => { annule = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [educateurId, cleCats])

  const nomCategorie = (id) => categories.find(c => c.id === id)?.nom || 'Équipe'
  const idsCategories = useMemo(() => {
    if (!donnees) return []
    return [...new Set(donnees.matchs.map(m => m.club_categorie_id).filter(Boolean))]
  }, [donnees])

  const bilan = useMemo(() => {
    if (!donnees) return null
    const matchs = categorie === 'toutes' ? donnees.matchs : donnees.matchs.filter(m => m.club_categorie_id === categorie)
    return bilanFairPlay(matchs, donnees.stats, saison)
  }, [donnees, categorie, saison])

  const parCategorie = useMemo(() => {
    if (!donnees || idsCategories.length < 2) return []
    return idsCategories.map(id => ({ id, nom: nomCategorie(id), b: bilanFairPlay(donnees.matchs.filter(m => m.club_categorie_id === id), donnees.stats, saison) }))
      .sort((a, z) => a.nom.localeCompare(z.nom, 'fr'))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [donnees, idsCategories, saison])

  const carte = { background: colors.background.surface, border: `1px solid ${colors.border.faint}`, borderRadius: '12px', padding: isMobile ? '12px' : '14px 16px' }
  const grandChiffre = { margin: '2px 0 0', fontSize: '26px', fontWeight: 800, color: colors.text.primary }
  const etiquette = { margin: 0, fontSize: '12px', color: colors.text.dim, textTransform: 'uppercase', letterSpacing: '0.5px' }

  if (erreur) return <p role="alert" style={{ color: colors.accent.red, fontSize: '14px' }}>{erreur}</p>
  if (!bilan) return <p style={{ color: colors.text.muted, fontSize: '14px' }}>Chargement du bilan fair-play…</p>

  const maxCartons = Math.max(1, ...bilan.matchs.map(m => m.cartons))
  const phrase = () => {
    if (!bilan.suffisant) return `Pas assez de matchs pour comparer : encore ${bilan.manque} match${bilan.manque > 1 ? 's' : ''} officiel${bilan.manque > 1 ? 's' : ''} avec feuille saisie (minimum ${MIN_MATCHS_BILAN}).`
    const d = formaterMoyenne(bilan.moyenneDebut), r = formaterMoyenne(bilan.moyenneRecent)
    if (bilan.tendance === 'baisse') return `Moins de cartons : ${d} par match au début de saison, ${r} sur les derniers matchs.`
    if (bilan.tendance === 'hausse') return `Plus de cartons : ${d} par match au début de saison, ${r} sur les derniers matchs.`
    return `Stable : ${d} carton par match au début de saison comme sur les derniers matchs.`
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', maxWidth: '980px' }}>
      <p style={{ margin: 0, fontSize: '13px', color: colors.text.secondary, lineHeight: 1.5 }}>
        Cartons par match de la saison {libelleSaison(saison)}, matchs officiels seulement (championnat et coupe) dont la feuille a été saisie. Visible du staff et du club, jamais des joueurs ni des familles.
      </p>

      {idsCategories.length > 1 && (
        <label style={{ maxWidth: '320px' }}>
          <span style={{ ...etiquette, display: 'block', marginBottom: '4px' }}>Équipe</span>
          <select value={categorie} onChange={e => setCategorie(e.target.value)} style={{ padding: '9px 10px', borderRadius: '8px', border: `1px solid ${colors.border.default}`, background: colors.background.sunken, color: colors.text.primary, fontSize: '14px', minHeight: '44px', width: '100%', boxSizing: 'border-box' }}>
            <option value="toutes">Toutes les équipes</option>
            {idsCategories.map(id => <option key={id} value={id}>{nomCategorie(id)}</option>)}
          </select>
        </label>
      )}

      {bilan.nbMatchs === 0 ? (
        <div style={carte}><p style={{ margin: 0, fontSize: '14px', color: colors.text.muted }}>Aucun match officiel avec feuille saisie cette saison.</p></div>
      ) : (
        <>
          <div style={{ ...carte, display: 'grid', gridTemplateColumns: isMobile ? '1fr 1fr' : 'repeat(4, 1fr)', gap: '12px' }}>
            <div><p style={etiquette}>Matchs</p><p data-testid="fp-matchs" style={grandChiffre}>{bilan.nbMatchs}</p></div>
            <div><p style={etiquette}>Cartons</p><p data-testid="fp-cartons" style={grandChiffre}>{bilan.total}</p><p style={{ margin: 0, fontSize: '12px', color: colors.text.faint }}>{bilan.jaunes} jaune{bilan.jaunes > 1 ? 's' : ''}, {bilan.rouges} rouge{bilan.rouges > 1 ? 's' : ''}</p></div>
            <div><p style={etiquette}>Par match</p><p data-testid="fp-moyenne" style={grandChiffre}>{formaterMoyenne(bilan.moyenne)}</p></div>
            {bilan.suffisant && <div><p style={etiquette}>Début → récent</p><p data-testid="fp-comparaison" style={grandChiffre}>{formaterMoyenne(bilan.moyenneDebut)} → {formaterMoyenne(bilan.moyenneRecent)}</p></div>}
          </div>

          <div style={carte}>
            <p data-testid="fp-phrase" style={{ margin: '0 0 10px', fontSize: '14px', fontWeight: 700, color: colors.text.primary }}>{phrase()}</p>
            {bilan.suffisant && <p style={{ margin: '0 0 10px', fontSize: '12px', color: colors.text.faint }}>Début de saison : les {bilan.nbParMoitie} premiers matchs. Récent : les {bilan.nbParMoitie} derniers.</p>}
            <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {bilan.matchs.map(m => (
                <li key={m.id} style={{ display: 'grid', gridTemplateColumns: '64px 1fr 24px', alignItems: 'center', gap: '10px', fontSize: '13px', color: colors.text.secondary }}>
                  <span>{dateFr(m.date)}</span>
                  <span style={{ background: colors.background.sunken, borderRadius: '4px', height: '10px' }}>
                    <span style={{ display: 'block', width: `${(m.cartons / maxCartons) * 100}%`, minWidth: m.cartons ? '4px' : 0, height: '100%', borderRadius: '4px', background: m.rouges ? colors.accent.red : colors.accent.orange || colors.accent.red }} />
                  </span>
                  <span style={{ textAlign: 'right', fontWeight: 700, color: colors.text.primary }}>{m.cartons}</span>
                </li>
              ))}
            </ul>
            {bilan.ecartes > 0 && <p style={{ margin: '10px 0 0', fontSize: '12px', color: colors.text.faint }}>{bilan.ecartes} match{bilan.ecartes > 1 ? 's' : ''} non compté{bilan.ecartes > 1 ? 's' : ''} (amical, tournoi ou feuille non saisie).</p>}
          </div>

          {categorie === 'toutes' && parCategorie.length > 0 && (
            <div style={carte}>
              <p style={{ ...etiquette, marginBottom: '8px' }}>Par équipe</p>
              <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: '4px' }}>
                {parCategorie.map(g => (
                  <li key={g.id} style={{ display: 'flex', justifyContent: 'space-between', gap: '10px', fontSize: '13px', color: colors.text.secondary, borderTop: `1px solid ${colors.border.faint}`, paddingTop: '4px' }}>
                    <span>{g.nom} · {g.b.nbMatchs} match{g.b.nbMatchs > 1 ? 's' : ''}</span>
                    <strong style={{ color: colors.text.primary }}>
                      {g.b.nbMatchs ? `${formaterMoyenne(g.b.moyenne)} par match` : 'aucun match saisi'}
                      {g.b.suffisant ? `, ${g.b.tendance === 'baisse' ? 'en baisse' : g.b.tendance === 'hausse' ? 'en hausse' : 'stable'}` : ''}
                    </strong>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </div>
  )
}
