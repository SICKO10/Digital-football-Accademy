import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../../supabase'
import { useColors } from '../../lib/theme'
import { saisonActuelle, libelleSaison, dateFr } from '../../lib/saison'
import { bilanFairPlay, bilanJoueurs, chargerBilanFairPlay, chargerJoueursCartons, formaterMoyenne, MIN_MATCHS_BILAN } from '../../lib/fairplay'
import { chargerSanctions, libelleSuspension } from '../../lib/sanctions'

// Page Discipline de l'équipe (Stats équipe > Discipline, et onglet Discipline du
// club). Staff et club seulement : jamais montré aux joueurs ni aux parents.
// Aucun SQL : lit matchs_equipe, stats_match, equipe_joueurs et les sanctions,
// avec les droits déjà en place. Chaque lecture secondaire est facultative : si
// elle échoue, le reste de la page s'affiche quand même.
// educateurId : le staff voit ses matchs ; categories : le club voit ses
// catégories (filtre par équipe).

const JAUNE = '#E8B931'

const dateLongue = (iso) => dateFr(iso, { day: 'numeric', month: 'long' })

export default function BilanFairPlay({ educateurId = null, categories = [], isMobile = false }) {
  const colors = useColors()
  const [donnees, setDonnees] = useState(null)
  const [joueursInfo, setJoueursInfo] = useState(new Map())
  const [sanctions, setSanctions] = useState([])
  const [erreur, setErreur] = useState('')
  const [categorie, setCategorie] = useState('toutes')
  const saison = saisonActuelle()
  const cleCats = categories.map(c => c.id).join(',')
  const aujourdHui = new Date().toISOString().slice(0, 10)

  useEffect(() => {
    let annule = false
    ;(async () => {
      try {
        const d = await chargerBilanFairPlay(supabase, educateurId ? { educateurIds: [educateurId] } : { categorieIds: categories.map(c => c.id) })
        if (annule) return
        setDonnees(d)
        chargerJoueursCartons(supabase, d.stats).then(m => { if (!annule) setJoueursInfo(m) }).catch(e => console.warn('Discipline : noms indisponibles', e?.message))
        chargerSanctions(supabase).then(l => { if (!annule) setSanctions(l) }).catch(e => console.warn('Discipline : sanctions indisponibles', e?.message))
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

  const matchsFiltres = useMemo(() => {
    if (!donnees) return []
    return categorie === 'toutes' ? donnees.matchs : donnees.matchs.filter(m => m.club_categorie_id === categorie)
  }, [donnees, categorie])

  const bilan = useMemo(() => (donnees ? bilanFairPlay(matchsFiltres, donnees.stats, saison) : null), [donnees, matchsFiltres, saison])

  const parCategorie = useMemo(() => {
    if (!donnees || idsCategories.length < 2) return []
    return idsCategories.map(id => ({ id, nom: nomCategorie(id), b: bilanFairPlay(donnees.matchs.filter(m => m.club_categorie_id === id), donnees.stats, saison) }))
      .sort((a, z) => a.nom.localeCompare(z.nom, 'fr'))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [donnees, idsCategories, saison])

  const joueurs = useMemo(() => {
    if (!donnees) return []
    const toutes = bilanJoueurs(donnees.matchs, donnees.stats, joueursInfo, saison, aujourdHui)
    return categorie === 'toutes' ? toutes : toutes.filter(j => j.club_categorie_id === categorie)
  }, [donnees, joueursInfo, categorie, saison, aujourdHui])

  const suspendus = useMemo(() => {
    return sanctions.filter(s => s.statutAffiche === 'suspendu' && (categorie === 'toutes' || s.club_categorie_id === categorie))
  }, [sanctions, categorie])

  const carte = { background: colors.background.surface, border: `1px solid ${colors.border.faint}`, borderRadius: '14px', padding: isMobile ? '14px' : '18px 20px' }
  const etiquette = { margin: 0, fontSize: '11px', fontWeight: 700, color: colors.text.dim, textTransform: 'uppercase', letterSpacing: '0.8px' }
  const titreCarte = { margin: '0 0 12px', fontSize: '15px', fontWeight: 800, color: colors.text.primary }
  const pastille = (couleur) => ({ display: 'inline-block', width: '10px', height: '14px', borderRadius: '2px', background: couleur, flexShrink: 0 })

  if (erreur) return <p role="alert" style={{ color: colors.accent.red, fontSize: '14px' }}>{erreur}</p>
  if (!bilan) return <p style={{ color: colors.text.muted, fontSize: '14px' }}>Chargement de la discipline…</p>

  const maxCartons = Math.max(1, ...bilan.matchs.map(m => m.cartons))
  const phrase = () => {
    if (!bilan.suffisant) return `Pas assez de matchs pour comparer : encore ${bilan.manque} match${bilan.manque > 1 ? 's' : ''} officiel${bilan.manque > 1 ? 's' : ''} avec feuille saisie (minimum ${MIN_MATCHS_BILAN}).`
    const d = formaterMoyenne(bilan.moyenneDebut), r = formaterMoyenne(bilan.moyenneRecent)
    if (bilan.tendance === 'baisse') return `Moins de cartons : ${d} par match au début de saison, ${r} sur les derniers matchs.`
    if (bilan.tendance === 'hausse') return `Plus de cartons : ${d} par match au début de saison, ${r} sur les derniers matchs.`
    return `Stable : ${d} carton par match au début de saison comme sur les derniers matchs.`
  }

  const statutJoueur = (j) => {
    switch (j.statut) {
      case 'rouge': return { couleur: colors.accent.red, titre: 'Suspendu : rouge', detail: j.dateEffet ? `Manque le match du ${dateLongue(j.dateEffet)} (rouge du ${dateLongue(j.dateRef)})` : `Manque le prochain match officiel (rouge du ${dateLongue(j.dateRef)})` }
      case 'trois': return { couleur: colors.accent.red, titre: 'Trois jaunes', detail: j.dateEffet ? `Peut jouer le match suivant, suspendu le ${dateLongue(j.dateEffet)} (2e match après le jaune du ${dateLongue(j.dateRef)})` : `Peut jouer le match suivant, suspendu au 2e match qui suit le jaune du ${dateLongue(j.dateRef)}` }
      case 'menace': return { couleur: JAUNE, titre: 'Deux jaunes', detail: 'Un jaune de plus et il sera suspendu' }
      case 'purge': return { couleur: colors.accent.green || colors.accent.blue, titre: 'Cumul purgé', detail: `Suspension des trois jaunes passée (jaune du ${dateLongue(j.dateRef)})` }
      case 'rouge_passe': return { couleur: colors.text.faint, titre: 'Rouge purgé', detail: `Rouge du ${dateLongue(j.dateRef)}, match suivant passé` }
      default: return { couleur: colors.text.faint, titre: 'Rien à signaler', detail: '' }
    }
  }

  const tuile = (libelle, valeur, sous, couleur, testid) => (
    <div style={{ ...carte, padding: isMobile ? '12px' : '14px 16px', borderTop: `3px solid ${couleur}` }}>
      <p style={etiquette}>{libelle}</p>
      <p data-testid={testid} style={{ margin: '4px 0 0', fontSize: '28px', fontWeight: 800, lineHeight: 1.1, color: colors.text.primary }}>{valeur}</p>
      {sous && <p style={{ margin: '4px 0 0', fontSize: '12px', color: colors.text.faint }}>{sous}</p>}
    </div>
  )

  const fleche = bilan.tendance === 'baisse' ? 'En baisse' : bilan.tendance === 'hausse' ? 'En hausse' : 'Stable'
  const couleurTendance = bilan.tendance === 'hausse' ? colors.accent.red : bilan.tendance === 'baisse' ? (colors.accent.green || colors.accent.blue) : colors.text.faint

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', maxWidth: '1040px' }}>
      <p style={{ margin: 0, fontSize: '13px', color: colors.text.secondary, lineHeight: 1.5 }}>
        Saison {libelleSaison(saison)}, matchs officiels seulement (championnat et coupe) dont la feuille a été saisie. Visible du staff et du club, jamais des joueurs ni des familles.
      </p>

      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: '12px' }}>
        <div style={{ ...carte, borderLeft: `4px solid ${colors.accent.red}` }}>
          <p style={{ margin: '0 0 6px', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '15px', fontWeight: 800, color: colors.text.primary }}><span style={pastille(colors.accent.red)} />Carton rouge</p>
          <p style={{ margin: 0, fontSize: '13px', lineHeight: 1.5, color: colors.text.secondary }}><strong style={{ color: colors.text.primary }}>Suspension immédiate</strong> : le joueur manque le prochain match officiel. La commission peut ajouter des matchs.</p>
        </div>
        <div style={{ ...carte, borderLeft: `4px solid ${JAUNE}` }}>
          <p style={{ margin: '0 0 6px', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '15px', fontWeight: 800, color: colors.text.primary }}><span style={pastille(JAUNE)} />Trois cartons jaunes</p>
          <p style={{ margin: 0, fontSize: '13px', lineHeight: 1.5, color: colors.text.secondary }}><strong style={{ color: colors.text.primary }}>Pas de suspension immédiate</strong> : le joueur peut jouer le match suivant. Il est suspendu pour le <strong style={{ color: colors.text.primary }}>deuxième match qui suit le dernier match</strong> où il a reçu un jaune (trois jaunes en moins de trois mois, remis à zéro en fin de saison).</p>
        </div>
      </div>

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
          <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr 1fr' : 'repeat(5, 1fr)', gap: '12px' }}>
            {tuile('Matchs', bilan.nbMatchs, 'officiels saisis', colors.border.default, 'fp-matchs')}
            {tuile('Jaunes', bilan.jaunes, null, JAUNE, 'fp-jaunes')}
            {tuile('Rouges', bilan.rouges, null, colors.accent.red, 'fp-rouges')}
            {tuile('Par match', formaterMoyenne(bilan.moyenne), `${bilan.total} carton${bilan.total > 1 ? 's' : ''} au total`, colors.accent.blue, 'fp-moyenne')}
            {bilan.suffisant
              ? tuile('Tendance', fleche, `${formaterMoyenne(bilan.moyenneDebut)} puis ${formaterMoyenne(bilan.moyenneRecent)} par match`, couleurTendance, 'fp-comparaison')
              : tuile('Tendance', '-', `Dès ${MIN_MATCHS_BILAN} matchs saisis`, colors.border.default, 'fp-comparaison')}
          </div>

          {suspendus.length > 0 && (
            <div style={{ ...carte, borderColor: `${colors.accent.red}55` }}>
              <h4 style={titreCarte}>Suspendus en ce moment</h4>
              <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {suspendus.map(s => (
                  <li key={s.id} style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '6px 12px', fontSize: '13px', paddingTop: '8px', borderTop: `1px solid ${colors.border.faint}` }}>
                    <strong style={{ color: colors.text.primary }}>{s.joueur_nom || 'Joueur'}</strong>
                    <span style={{ color: colors.accent.red, fontWeight: 700 }}>{libelleSuspension(s, 'staff')}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div style={carte}>
            <h4 style={titreCarte}>Cartons par joueur</h4>
            {joueurs.length === 0 ? (
              <p style={{ margin: 0, fontSize: '13px', color: colors.text.muted }}>Aucun joueur n'a reçu de carton cette saison.</p>
            ) : (
              <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                {joueurs.map(j => {
                  const st = statutJoueur(j)
                  return (
                    <li key={j.id} style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'minmax(150px, 1.1fr) 110px minmax(0, 2fr) minmax(0, 1.6fr)', alignItems: 'center', gap: isMobile ? '6px' : '14px', padding: '10px 0', borderTop: `1px solid ${colors.border.faint}` }}>
                      <div style={{ minWidth: 0 }}>
                        <p style={{ margin: 0, fontSize: '14px', fontWeight: 700, color: colors.text.primary, overflow: 'hidden', textOverflow: 'ellipsis' }}>{j.nom}</p>
                        {idsCategories.length > 1 && j.club_categorie_id && <p style={{ margin: 0, fontSize: '11px', color: colors.text.faint }}>{nomCategorie(j.club_categorie_id)}</p>}
                      </div>
                      <div style={{ display: 'flex', gap: '14px', fontSize: '13px', color: colors.text.secondary }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}><span style={pastille(JAUNE)} /><strong style={{ color: colors.text.primary }}>{j.jaunes}</strong></span>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}><span style={pastille(colors.accent.red)} /><strong style={{ color: colors.text.primary }}>{j.rouges}</strong></span>
                      </div>
                      <div style={{ minWidth: 0 }}>
                        {j.statut !== 'aucun' ? (
                          <>
                            <span style={{ display: 'inline-block', padding: '2px 9px', borderRadius: '999px', fontSize: '11px', fontWeight: 800, color: st.couleur, border: `1px solid ${st.couleur}`, background: `${st.couleur}1f` }}>{st.titre}</span>
                            <p style={{ margin: '4px 0 0', fontSize: '12px', lineHeight: 1.4, color: colors.text.secondary }}>{st.detail}</p>
                          </>
                        ) : (
                          <span style={{ fontSize: '12px', color: colors.text.faint }}>{j.jaunesActifs} jaune{j.jaunesActifs > 1 ? 's' : ''} compté{j.jaunesActifs > 1 ? 's' : ''} sur 3 mois{j.dernierCarton ? `, dernier carton le ${dateLongue(j.dernierCarton)}` : ''}</span>
                        )}
                      </div>
                      <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: '3px' }}>
                        {(j.matchsCartons || []).map((m, i) => (
                          <p key={i} style={{ margin: 0, fontSize: '12px', lineHeight: 1.4, color: colors.text.secondary, display: 'flex', alignItems: 'center', gap: '6px' }}>
                            {m.jaune && <span style={pastille(JAUNE)} />}
                            {m.rouge && <span style={pastille(colors.accent.red)} />}
                            <span>{dateFr(m.date)}{m.adversaire ? ` contre ${m.adversaire}` : ''}</span>
                          </p>
                        ))}
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>

          <div style={carte}>
            <h4 data-testid="fp-phrase" style={{ ...titreCarte, marginBottom: '4px' }}>{phrase()}</h4>
            {bilan.suffisant && <p style={{ margin: '0 0 12px', fontSize: '12px', color: colors.text.faint }}>Début de saison : les {bilan.nbParMoitie} premiers matchs. Récent : les {bilan.nbParMoitie} derniers.</p>}
            <ul style={{ listStyle: 'none', margin: bilan.suffisant ? 0 : '12px 0 0', padding: 0, display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {bilan.matchs.map(m => (
                <li key={m.id} style={{ display: 'grid', gridTemplateColumns: '64px 1fr 56px', alignItems: 'center', gap: '10px', fontSize: '13px', color: colors.text.secondary }}>
                  <span>{dateFr(m.date)}</span>
                  <span style={{ display: 'flex', background: colors.background.sunken, borderRadius: '4px', height: '10px', overflow: 'hidden' }}>
                    <span style={{ width: `${(m.jaunes / maxCartons) * 100}%`, background: JAUNE }} />
                    <span style={{ width: `${(m.rouges / maxCartons) * 100}%`, background: colors.accent.red }} />
                  </span>
                  <span style={{ textAlign: 'right', fontWeight: 700, color: colors.text.primary }}>{m.cartons}</span>
                </li>
              ))}
            </ul>
            {bilan.ecartes > 0 && <p style={{ margin: '12px 0 0', fontSize: '12px', color: colors.text.faint }}>{bilan.ecartes} match{bilan.ecartes > 1 ? 's' : ''} non compté{bilan.ecartes > 1 ? 's' : ''} (amical, tournoi ou feuille non saisie).</p>}
          </div>

          {categorie === 'toutes' && parCategorie.length > 0 && (
            <div style={carte}>
              <h4 style={titreCarte}>Par équipe</h4>
              <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: '4px' }}>
                {parCategorie.map(g => (
                  <li key={g.id} style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '4px 10px', fontSize: '13px', color: colors.text.secondary, borderTop: `1px solid ${colors.border.faint}`, paddingTop: '6px' }}>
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
