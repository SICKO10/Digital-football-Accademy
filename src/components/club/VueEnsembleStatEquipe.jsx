import { useMemo, useState } from 'react'
import { useColors } from '../../lib/theme'
import { police, forme } from '../../tokens'
import { TitreEcran, CarteChiffre, Etiquette } from '../identite'
import { styleCarte, styleTableau, couleurCraie, texteSur, styleChamp, CLASSE_CLIQUABLE, CLASSE_CHAMP } from '../../lib/identite'
import { labelCategorie } from '../../lib/categories'
import { equipeDuMatch } from '../../lib/equipeDuJoueur'
import { resultatMatch } from '../../lib/resultatMatch'
import { filtrerParSaison, libelleSaison } from '../../lib/saison'

// En dessous de ce nombre de matchs, un pourcentage de victoires ne dit rien.
const MATCHS_MINI_POUR_POURCENTAGE = 3

const aUnScore = (m) => !(m.score_nous === '' || m.score_nous == null || m.score_eux === '' || m.score_eux == null)
const pct = (a, b) => (b > 0 ? Math.round((a / b) * 100) : null)
const nb = (v) => parseInt(v, 10) || 0

// Écran d'arrivée de « Stat équipe » : une ligne par équipe, sur la saison en cours.
// Aucune requête : les matchs viennent du tableau de bord, les présences de
// statsParCategorie (déjà calculées pour toutes les équipes). Tant que ces
// présences ne sont pas prêtes, la colonne affiche « … » et le reste est déjà là.
export default function VueEnsembleStatEquipe({
  nomClub, saison, categories, matchsClub, statsParCategorie, presencesPretes,
  couleurEquipe, isMobile, onOuvrir,
}) {
  const colors = useColors()
  const [tri, setTri] = useState({ cle: 'equipe', sens: 'asc' })

  const lignes = useMemo(() => {
    const matchsSaison = filtrerParSaison(matchsClub, saison)
    const parEquipe = {}
    categories.forEach(c => { parEquipe[c.id] = { v: 0, n: 0, d: 0, pour: 0, contre: 0 } })
    matchsSaison.forEach(m => {
      const id = equipeDuMatch(m, categories)
      const e = parEquipe[id]
      if (!e || !aUnScore(m)) return
      const res = resultatMatch(m)
      if (res === 'V') e.v++; else if (res === 'D') e.d++; else e.n++
      e.pour += nb(m.score_nous)
      e.contre += nb(m.score_eux)
    })
    return categories.map(c => {
      const e = parEquipe[c.id]
      const matchs = e.v + e.n + e.d
      const joueurs = statsParCategorie[c.id]?.joueurs || []
      const seances = joueurs.reduce((s, j) => s + (j.stats.presenceEffectifTotal || 0), 0)
      const presents = joueurs.reduce((s, j) => s + (j.stats.presenceEffectifPresents || 0), 0)
      return {
        cat: c, nom: `${labelCategorie(c.nom)} ${c.equipe || ''}`.trim(),
        matchs, v: e.v, n: e.n, d: e.d, pour: e.pour, contre: e.contre,
        pctV: matchs >= MATCHS_MINI_POUR_POURCENTAGE ? pct(e.v, matchs) : null,
        troTot: matchs > 0 && matchs < MATCHS_MINI_POUR_POURCENTAGE,
        seances, presents, presence: pct(presents, seances),
      }
    })
  }, [categories, matchsClub, statsParCategorie, saison])

  const total = useMemo(() => {
    const t = lignes.reduce((a, l) => ({
      matchs: a.matchs + l.matchs, v: a.v + l.v, pour: a.pour + l.pour, contre: a.contre + l.contre,
      seances: a.seances + l.seances, presents: a.presents + l.presents,
    }), { matchs: 0, v: 0, pour: 0, contre: 0, seances: 0, presents: 0 })
    return { ...t, pctV: pct(t.v, t.matchs), presence: pct(t.presents, t.seances) }
  }, [lignes])

  const COLONNES = [
    { cle: 'equipe', label: 'Équipe', sens: 'asc' },
    { cle: 'matchs', label: 'Matchs', sens: 'desc' },
    { cle: 'bilan', label: 'Bilan', sens: 'desc' },
    { cle: 'pctV', label: 'Victoires', sens: 'desc' },
    { cle: 'buts', label: 'Buts', sens: 'desc' },
    { cle: 'presence', label: 'Présence', sens: 'desc' },
  ]

  // Valeur de tri d'une ligne ; null = « pas de valeur », toujours rangé en dernier.
  const valeurTri = (l, cle) => {
    if (cle === 'equipe') return l.nom
    if (cle === 'matchs') return l.matchs
    if (cle === 'bilan') return l.matchs ? l.v * 1000 + l.n * 10 - l.d : null
    if (cle === 'pctV') return l.pctV
    if (cle === 'buts') return l.matchs ? l.pour - l.contre : null
    if (cle === 'presence') return l.presence
    return null
  }

  const triees = useMemo(() => {
    const dir = tri.sens === 'asc' ? 1 : -1
    return [...lignes].sort((a, b) => {
      const va = valeurTri(a, tri.cle), vb = valeurTri(b, tri.cle)
      if (va === null && vb === null) return a.nom.localeCompare(b.nom, 'fr', { numeric: true })
      if (va === null) return 1
      if (vb === null) return -1
      const diff = typeof va === 'string' ? va.localeCompare(vb, 'fr', { numeric: true }) : va - vb
      return diff !== 0 ? diff * dir : a.nom.localeCompare(b.nom, 'fr', { numeric: true })
    })
  }, [lignes, tri])

  const choisirTri = (cle) => {
    const col = COLONNES.find(c => c.cle === cle)
    setTri(t => t.cle === cle ? { cle, sens: t.sens === 'asc' ? 'desc' : 'asc' } : { cle, sens: col.sens })
  }

  const tab = styleTableau(colors)
  const craie = `1px solid ${couleurCraie(colors)}`
  const texteSecondaire = { fontFamily: police.texte, fontSize: '13px', color: colors.text.secondary, fontVariantNumeric: 'tabular-nums' }

  const Pastille = ({ l }) => {
    const couleur = couleurEquipe(l.cat.nom)
    return <span aria-hidden="true" style={{ width: '32px', height: '32px', borderRadius: forme.rayonPastille, display: 'flex', alignItems: 'center', justifyContent: 'center', background: couleur, color: texteSur(couleur), fontFamily: police.titre, fontWeight: 700, fontSize: '19px', lineHeight: 1, flexShrink: 0 }}>{l.cat.equipe}</span>
  }
  const texteBilan = (l) => `${l.v} V · ${l.n} N · ${l.d} D`
  const textePresence = (l) => (!presencesPretes ? '…' : l.presence === null ? '–' : `${l.presence} %`)
  const texteVictoires = (l) => (l.pctV !== null ? `${l.pctV} %` : l.troTot ? 'trop tôt' : '–')

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px', paddingBottom: 'calc(100px + env(safe-area-inset-bottom, 0px))' }}>
      <TitreEcran style={{ marginBottom: 0 }} titre="Stat équipe"
        surTitre={`${nomClub ? `${nomClub} · ` : ''}${libelleSaison(saison)}`}
        sousTitre={categories.length > 0 ? `${categories.length} équipe${categories.length > 1 ? 's' : ''}. Cliquez sur une équipe pour voir son détail.` : null} />

      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? 'repeat(2, minmax(0,1fr))' : 'repeat(4, minmax(0,1fr))', gap: '12px' }}>
        <CarteChiffre etiquette="Matchs joués" valeur={total.matchs} taille={32} detail="avec un score saisi" />
        <CarteChiffre etiquette="Victoires" valeur={total.pctV === null ? '–' : total.pctV} unite={total.pctV === null ? undefined : '%'} taille={32}
          detail={total.matchs ? `${total.v} sur ${total.matchs} matchs` : 'aucun match saisi'} />
        <CarteChiffre etiquette="Buts" valeur={total.matchs ? `${total.pour} – ${total.contre}` : '–'} taille={32} detail="marqués – encaissés" />
        <CarteChiffre etiquette="Présence" valeur={!presencesPretes ? '…' : total.presence === null ? '–' : total.presence} unite={presencesPretes && total.presence !== null ? '%' : undefined} taille={32}
          detail={!presencesPretes ? 'calcul en cours' : total.presence === null ? 'aucune présence saisie' : 'aux entraînements, toutes équipes'} />
      </div>

      {categories.length === 0 ? null : isMobile ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <label htmlFor="stat-equipe-tri" style={{ ...texteSecondaire, flexShrink: 0 }}>Trier par</label>
            <select id="stat-equipe-tri" className={CLASSE_CHAMP} style={{ ...styleChamp(colors), flex: 1 }} value={tri.cle}
              onChange={e => { const col = COLONNES.find(c => c.cle === e.target.value); setTri({ cle: col.cle, sens: col.sens }) }}>
              {COLONNES.map(c => <option key={c.cle} value={c.cle}>{c.label}</option>)}
            </select>
            <button type="button" className={CLASSE_CLIQUABLE} onClick={() => setTri(t => ({ ...t, sens: t.sens === 'asc' ? 'desc' : 'asc' }))}
              aria-label={tri.sens === 'asc' ? 'Ordre croissant, inverser' : 'Ordre décroissant, inverser'}
              style={{ ...styleCarte(colors), padding: 0, minWidth: '44px', minHeight: '44px', cursor: 'pointer', font: 'inherit', color: colors.text.primary }}>
              {tri.sens === 'asc' ? '↑' : '↓'}
            </button>
          </div>
          <div style={{ ...styleCarte(colors), padding: '4px 14px' }}>
            {triees.map((l, i) => (
              <button key={l.cat.id} type="button" className={CLASSE_CLIQUABLE} onClick={() => onOuvrir(l.cat.id)}
                aria-label={`Voir le détail de ${l.nom}`}
                style={{ display: 'flex', alignItems: 'center', gap: '12px', width: '100%', minHeight: '56px', padding: '10px 0', background: 'none', border: 'none', borderTop: i ? craie : 'none', cursor: 'pointer', textAlign: 'left', color: colors.text.primary, fontFamily: police.texte }}>
                <Pastille l={l} />
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '8px' }}>
                    <span style={{ fontFamily: police.titre, fontWeight: 700, fontSize: '18px', textTransform: 'uppercase' }}>{l.nom}</span>
                    {l.matchs > 0 && <span style={{ fontFamily: police.titre, fontWeight: 700, fontSize: '18px', fontVariantNumeric: 'tabular-nums' }}>{texteVictoires(l)}</span>}
                  </span>
                  <span style={{ ...texteSecondaire, display: 'flex', flexWrap: 'wrap', gap: '2px 10px', marginTop: '3px' }}>
                    {l.matchs > 0 ? (<><span>{texteBilan(l)}</span><span>{l.pour} – {l.contre} buts</span></>) : <span>Aucun match saisi</span>}
                    <span>Présence {textePresence(l)}</span>
                  </span>
                </span>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div style={{ ...styleCarte(colors), padding: '4px 8px', overflowX: 'auto' }}>
          <table style={tab.tableau}>
            <thead>
              <tr>
                {COLONNES.map(col => {
                  const actif = tri.cle === col.cle
                  const chiffre = col.cle !== 'equipe'
                  return (
                    <th key={col.cle} scope="col" aria-sort={actif ? (tri.sens === 'asc' ? 'ascending' : 'descending') : 'none'}
                      style={{ ...(chiffre ? tab.enteteChiffre : tab.entete), padding: 0 }}>
                      <button type="button" className={CLASSE_CLIQUABLE} onClick={() => choisirTri(col.cle)}
                        style={{ all: 'unset', boxSizing: 'border-box', display: 'inline-flex', alignItems: 'center', gap: '4px', cursor: 'pointer', padding: '10px', width: '100%', justifyContent: chiffre ? 'flex-end' : 'flex-start', font: 'inherit', textTransform: 'inherit', letterSpacing: 'inherit', color: actif ? colors.text.primary : 'inherit' }}>
                        {col.label}<span aria-hidden="true" style={{ width: '10px', opacity: actif ? 1 : 0 }}>{tri.sens === 'asc' ? '↑' : '↓'}</span>
                      </button>
                    </th>
                  )
                })}
              </tr>
            </thead>
            <tbody>
              {triees.map(l => (
                <tr key={l.cat.id} onClick={() => onOuvrir(l.cat.id)} style={{ cursor: 'pointer' }}
                  onMouseEnter={e => { e.currentTarget.style.background = colors.background.sunken }}
                  onMouseLeave={e => { e.currentTarget.style.background = 'transparent' }}>
                  <td style={tab.cellule}>
                    <button type="button" className={CLASSE_CLIQUABLE} onClick={e => { e.stopPropagation(); onOuvrir(l.cat.id) }} aria-label={`Voir le détail de ${l.nom}`}
                      style={{ display: 'flex', alignItems: 'center', gap: '12px', background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: colors.text.primary, fontFamily: police.titre, fontWeight: 700, fontSize: '18px', textTransform: 'uppercase' }}>
                      <Pastille l={l} />{l.nom}
                    </button>
                  </td>
                  {l.matchs === 0 ? (
                    <>
                      <td style={tab.celluleChiffre}>0</td>
                      <td colSpan={3} style={{ ...tab.cellule, textAlign: 'right', color: colors.text.secondary, fontFamily: police.texte, fontSize: '14px' }}>Aucun match saisi</td>
                    </>
                  ) : (
                    <>
                      <td style={tab.celluleChiffre}>{l.matchs}</td>
                      <td style={{ ...tab.celluleChiffre, fontSize: '14px', fontFamily: police.texte, fontWeight: 500, whiteSpace: 'nowrap' }}>{texteBilan(l)}</td>
                      <td style={{ ...tab.celluleChiffre, ...(l.pctV === null ? { fontFamily: police.texte, fontWeight: 400, fontSize: '13px', color: colors.text.secondary } : null) }}>{texteVictoires(l)}</td>
                      <td style={{ ...tab.celluleChiffre, whiteSpace: 'nowrap' }}>{l.pour} – {l.contre}</td>
                    </>
                  )}
                  <td style={{ ...tab.celluleChiffre, ...(!presencesPretes || l.presence === null ? { fontFamily: police.texte, fontWeight: 400, color: colors.text.secondary } : null) }}>{textePresence(l)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {categories.length > 0 && <Etiquette as="p" style={{ margin: 0 }}>Pourcentage de victoires affiché à partir de {MATCHS_MINI_POUR_POURCENTAGE} matchs.</Etiquette>}
    </div>
  )
}
