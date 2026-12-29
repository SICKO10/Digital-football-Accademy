import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../../supabase'
import { useColors } from '../../lib/theme'
import { police, forme } from '../../tokens'
import { TitreEcran, Etiquette, PastilleResultat, Icone } from '../identite'
import { Plus, TriangleAlert, Ellipsis, Info, Mail, Users, X } from 'lucide-react'
import {
  styleCarte, styleBoutonPrincipal, styleBoutonSecondaire, couleurCraie, texteSur, styleChamp,
  CLASSE_BOUTON, CLASSE_BOUTON_SECONDAIRE, CLASSE_CLIQUABLE, CLASSE_CHAMP,
} from '../../lib/identite'
import { CATEGORIES as CATEGORIES_STANDARD, labelCategorie } from '../../lib/categories'
import { regrouperCategories } from '../../lib/categoriesClub'
import { equipeDuJoueur, equipeDuMatch } from '../../lib/equipeDuJoueur'
import { resultatMatch } from '../../lib/resultatMatch'
import { BoutonHistoriqueSaison } from '../saisons/HistoriqueClub'

const LETTRES = ['A', 'B', 'C', 'D', 'E']

const nomComplet = (p) => `${p?.prenom || ''} ${p?.nom || ''}`.trim()
const aUnScore = (m) => !(m.score_nous === '' || m.score_nous == null || m.score_eux === '' || m.score_eux == null)

// Liste « Catégories & Équipes » de l'espace club : une ligne par équipe, regroupées
// par catégorie. Aucune requête de données en plus : tout vient de ce que le tableau
// de bord a déjà chargé (équipes, joueurs, matchs). Seule exception : le mode
// d'organisation des catégories (une petite requête, pour les menus des catégories
// de deux équipes ou plus).
export default function ListeEquipesClub({
  clubId, categories, educateursAcceptes, joueursClub, matchsClub,
  peutEditer, peutOrganiser, isMobile,
  couleurEquipe, Photo,
  onAjouterCategorie, onAjouterEquipe, onOuvrirEffectif, onSupprimer, onChange,
  onOrganisation, onConvocations, onHistorique,
  children,
}) {
  const colors = useColors()
  const [filtre, setFiltre] = useState('toutes')
  const [aide, setAide] = useState(false)
  const [menu, setMenu] = useState(null)
  const [changement, setChangement] = useState(null)
  const [organisation, setOrganisation] = useState([])

  // Mode d'organisation (effectif propre ou commun) : sert aux menus de catégorie.
  useEffect(() => {
    if (!clubId) return
    let actif = true
    supabase.from('categories').select('id, nom, mode, created_at').eq('club_id', clubId)
      .then(({ data }) => { if (actif) setOrganisation(data || []) })
    return () => { actif = false }
  }, [clubId, categories.length])

  useEffect(() => {
    const fermer = (e) => { if (!e.target.closest('.eq-menu-wrapper')) setMenu(null) }
    const echap = (e) => { if (e.key === 'Escape') setMenu(null) }
    document.addEventListener('mousedown', fermer)
    document.addEventListener('keydown', echap)
    return () => { document.removeEventListener('mousedown', fermer); document.removeEventListener('keydown', echap) }
  }, [])

  // Chiffres par équipe : mêmes règles de rattachement que Stat équipe.
  const stats = useMemo(() => {
    const s = {}
    categories.forEach(c => { s[c.id] = { joueurs: 0, v: 0, n: 0, d: 0 } })
    joueursClub.forEach(j => { const id = equipeDuJoueur(j, categories); if (s[id]) s[id].joueurs++ })
    matchsClub.forEach(m => {
      const id = equipeDuMatch(m, categories)
      if (!s[id] || !aUnScore(m)) return
      const res = resultatMatch(m)
      if (res === 'V') s[id].v++; else if (res === 'D') s[id].d++; else s[id].n++
    })
    return s
  }, [categories, joueursClub, matchsClub])

  const infoEducateur = (id) => educateursAcceptes.find(e => e.educateur_id === id)?.educateur || null
  const aCompleter = (c) => !c.educateur_id || (stats[c.id]?.joueurs || 0) === 0
  const nbACompleter = categories.filter(aCompleter).length
  const groupesOrganisation = useMemo(() => regrouperCategories(organisation, categories), [organisation, categories])

  const visibles = filtre === 'a_completer' ? categories.filter(aCompleter) : categories
  const nomsAffiches = [
    ...CATEGORIES_STANDARD.filter(nom => visibles.some(c => c.nom === nom)),
    ...[...new Set(visibles.map(c => c.nom))].filter(nom => !CATEGORIES_STANDARD.includes(nom)),
  ]

  const petit = { ...styleBoutonSecondaire(colors), minHeight: '34px', padding: '0 12px', fontSize: '13px' }
  const carreIcone = { ...styleBoutonSecondaire(colors), minHeight: '36px', minWidth: '36px', padding: 0, justifyContent: 'center' }

  const relancer = (c) => {
    const edu = infoEducateur(c.educateur_id)
    if (!edu?.email) return null
    const sujet = `Effectif ${labelCategorie(c.nom)} ${c.equipe}`
    const corps = `Bonjour ${edu.prenom || ''},\n\nPouvez-vous ajouter les joueurs de l'équipe ${labelCategorie(c.nom)} ${c.equipe} dans Digital Football ?\nVotre effectif est vide pour le moment.\n\nMerci.`
    return `mailto:${edu.email}?subject=${encodeURIComponent(sujet)}&body=${encodeURIComponent(corps)}`
  }

  const itemMenu = (item) => (
    <button key={item.label} role="menuitem" onClick={() => { setMenu(null); item.action() }}
      style={{ display: 'flex', alignItems: 'center', width: '100%', minHeight: '40px', padding: '0 14px', background: 'transparent', border: 'none', color: item.danger ? colors.accent.red : colors.text.primary, fontSize: '14px', fontWeight: item.danger ? 700 : 500, cursor: 'pointer', fontFamily: police.texte, textAlign: 'left' }}
      onMouseEnter={ev => ev.currentTarget.style.background = colors.background.sunken}
      onMouseLeave={ev => ev.currentTarget.style.background = 'transparent'}>
      {item.label}
    </button>
  )

  const boiteMenu = (cle, libelle, items) => (
    <div className="eq-menu-wrapper" style={{ position: 'relative', flexShrink: 0 }}>
      <button type="button" className={CLASSE_BOUTON_SECONDAIRE} onClick={() => setMenu(menu === cle ? null : cle)}
        aria-label={libelle} aria-haspopup="menu" aria-expanded={menu === cle} style={carreIcone}>
        <Icone icone={Ellipsis} />
      </button>
      {menu === cle && (
        <div role="menu" style={{ position: 'absolute', right: 0, top: '110%', background: colors.background.raised, border: `1px solid ${colors.border.strong}`, borderRadius: forme.rayonCarte, zIndex: 100, minWidth: '220px', overflow: 'hidden' }}>
          {items.map(itemMenu)}
        </div>
      )}
    </div>
  )

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px', paddingBottom: 'calc(100px + env(safe-area-inset-bottom, 0px))' }}>
      <TitreEcran
        titre="Catégories & Équipes"
        sousTitre={<>
          {categories.length} équipe{categories.length > 1 ? 's' : ''} · {educateursAcceptes.length} éducateur{educateursAcceptes.length > 1 ? 's' : ''} · {joueursClub.length} joueur{joueursClub.length > 1 ? 's' : ''}
          {nbACompleter > 0 && (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', marginLeft: '8px', verticalAlign: 'bottom' }}>
              <span style={{ color: colors.accent.orange, display: 'inline-flex' }}><Icone icone={TriangleAlert} taille={16} /></span>
              {nbACompleter} à compléter
            </span>
          )}
        </>}
        style={{ marginBottom: 0 }}
        actions={<>
          <button type="button" className={CLASSE_BOUTON_SECONDAIRE} onClick={() => setAide(v => !v)} aria-expanded={aide} style={styleBoutonSecondaire(colors)}>
            <Icone icone={Info} />Comment ça marche
          </button>
          <BoutonHistoriqueSaison onClick={onHistorique} />
          {peutEditer && (
            <button className={CLASSE_BOUTON} onClick={onAjouterCategorie} style={styleBoutonPrincipal(colors)}>
              <Icone icone={Plus} />Ajouter une catégorie
            </button>
          )}
        </>}
      />

      {aide && (
        <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: '12px' }}>
          <div style={styleCarte(colors)}>
            <Etiquette as="p">Les équipes</Etiquette>
            <p style={{ margin: '8px 0 0', fontSize: '14px', color: colors.text.secondary, lineHeight: 1.5 }}>
              Chaque ligne est une équipe (U13 A, U13 B…) avec son éducateur et ses joueurs. Cliquez sur une ligne pour voir son effectif. Le menu ··· permet d'ajouter une équipe, de changer l'éducateur ou de supprimer.
            </p>
          </div>
          <div style={styleCarte(colors)}>
            <Etiquette as="p">L'organisation des catégories</Etiquette>
            <p style={{ margin: '8px 0 0', fontSize: '14px', color: colors.text.secondary, lineHeight: 1.5 }}>
              Quand une catégorie a plusieurs équipes, choisissez si chaque équipe garde sa propre liste de joueurs, ou si toutes partagent une seule liste (effectif commun).
            </p>
            {peutEditer && (
              <button className={CLASSE_BOUTON_SECONDAIRE} onClick={onOrganisation} style={{ ...styleBoutonSecondaire(colors), marginTop: '12px' }}>
                Choisir l'organisation des catégories
              </button>
            )}
          </div>
        </div>
      )}

      {children}

      {categories.length > 0 && (
        <div role="group" aria-label="Filtrer les équipes" style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          {[{ id: 'toutes', label: `Toutes (${categories.length})` }, { id: 'a_completer', label: `À compléter (${nbACompleter})` }].map(f => {
            const actif = filtre === f.id
            return (
              <button key={f.id} type="button" aria-pressed={actif} className={actif ? CLASSE_BOUTON : CLASSE_BOUTON_SECONDAIRE} onClick={() => setFiltre(f.id)}
                style={{ ...(actif ? styleBoutonPrincipal(colors) : styleBoutonSecondaire(colors)), minHeight: '38px', padding: '0 14px', fontWeight: actif ? 700 : 600 }}>
                {f.label}
              </button>
            )
          })}
        </div>
      )}

      {categories.length === 0 ? (
        <div style={{ ...styleCarte(colors), textAlign: 'center', padding: '3rem 1.5rem' }}>
          <p style={{ margin: 0, color: colors.text.secondary, fontWeight: 600 }}>Aucune équipe pour le moment. Ajoutez une catégorie pour commencer.</p>
        </div>
      ) : visibles.length === 0 ? (
        <div style={{ ...styleCarte(colors), textAlign: 'center', padding: '2rem 1.5rem' }}>
          <p style={{ margin: 0, color: colors.text.secondary, fontWeight: 600 }}>Rien à compléter : chaque équipe a un éducateur et des joueurs.</p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(auto-fill, minmax(380px, 1fr))', gap: '14px', alignItems: 'start' }}>
          {nomsAffiches.map(nom => {
            const toutes = categories.filter(c => c.nom === nom).sort((a, b) => (a.equipe || '').localeCompare(b.equipe || ''))
            const cats = visibles.filter(c => c.nom === nom).sort((a, b) => (a.equipe || '').localeCompare(b.equipe || ''))
            const couleur = couleurEquipe(nom)
            const prochaine = LETTRES.find(l => !toutes.some(c => c.equipe === l))
            const totalJoueurs = toutes.reduce((acc, c) => acc + (stats[c.id]?.joueurs || 0), 0)
            const groupe = groupesOrganisation.find(g => g.nom === nom)
            const itemsCategorie = toutes.length >= 2 && groupe ? [
              ...(peutOrganiser ? [{ label: "Organisation de l'effectif", action: () => onOrganisation(groupe) }] : []),
              ...(groupe.mode === 'commun' ? [{ label: 'Convocations', action: () => onConvocations(groupe) }] : []),
            ] : []
            return (
              <div key={nom} style={{ ...styleCarte(colors), padding: 0, overflow: 'visible' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '14px 16px 12px', borderBottom: `1px solid ${couleurCraie(colors)}` }}>
                  <p style={{ margin: 0, flex: 1, fontFamily: police.titre, fontWeight: 700, fontSize: '22px', lineHeight: 1.1, letterSpacing: '0.01em', textTransform: 'uppercase' }}>{labelCategorie(nom)}</p>
                  <Etiquette style={{ fontVariantNumeric: 'tabular-nums' }}>{toutes.length} équipe{toutes.length > 1 ? 's' : ''} · {totalJoueurs} joueur{totalJoueurs > 1 ? 's' : ''}</Etiquette>
                  {itemsCategorie.length > 0 && boiteMenu(`cat-${nom}`, `Actions de la catégorie ${labelCategorie(nom)}`, itemsCategorie)}
                </div>
                <div style={{ padding: '4px 16px 12px' }}>
                  {cats.map((c, i) => {
                    const sEq = stats[c.id] || { joueurs: 0, v: 0, n: 0, d: 0 }
                    const nbMatchs = sEq.v + sEq.n + sEq.d
                    const infos = infoEducateur(c.educateur_id)
                    const edu = c.educateur ? { ...c.educateur, avatar_url: infos?.avatar_url } : null
                    const sansJoueur = sEq.joueurs === 0
                    const lienRelance = c.educateur_id && sansJoueur ? relancer(c) : null
                    const itemsEquipe = [
                      { label: 'Effectif', action: () => onOuvrirEffectif(c.id) },
                      ...(peutEditer && prochaine ? [{ label: `Ajouter une équipe ${prochaine}`, action: () => onAjouterEquipe(nom, prochaine) }] : []),
                      ...(peutEditer ? [{ label: "Changer l'éducateur", action: () => setChangement({ equipe: c, educateurId: c.educateur_id || '' }) }] : []),
                      ...(peutEditer ? [{ label: 'Supprimer', danger: true, action: () => onSupprimer(c.id) }] : []),
                    ]
                    return (
                      <div key={c.id} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 0', borderTop: i ? `1px solid ${couleurCraie(colors)}` : 'none', minWidth: 0, flexWrap: isMobile ? 'wrap' : 'nowrap' }}>
                        <button type="button" className={CLASSE_CLIQUABLE} onClick={() => onOuvrirEffectif(c.id)} aria-label={`Voir l'effectif ${labelCategorie(nom)} ${c.equipe}`}
                          style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1, minWidth: 0, background: 'none', border: 'none', padding: '4px 0', cursor: 'pointer', textAlign: 'left', color: colors.text.primary, fontFamily: police.texte }}>
                          <span aria-hidden="true" style={{ width: '32px', height: '32px', borderRadius: forme.rayonPastille, display: 'flex', alignItems: 'center', justifyContent: 'center', background: couleur, color: texteSur(couleur), fontFamily: police.titre, fontWeight: 700, fontSize: '19px', lineHeight: 1, flexShrink: 0 }}>{c.equipe}</span>
                          <span style={{ flex: 1, minWidth: 0, display: 'block' }}>
                            <span style={{ display: 'flex', alignItems: 'center', gap: '7px', minWidth: 0 }}>
                              {edu ? <Photo personne={edu} taille={20} /> : <span style={{ color: colors.accent.orange, display: 'inline-flex' }}><Icone icone={TriangleAlert} taille={16} /></span>}
                              <span style={{ fontSize: '14px', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textTransform: edu ? 'capitalize' : 'none' }}>
                                {edu ? nomComplet(edu).toLowerCase() : "Pas d'éducateur assigné"}
                              </span>
                            </span>
                            <span style={{ margin: '5px 0 0', display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', fontSize: '13px', color: colors.text.secondary, fontVariantNumeric: 'tabular-nums' }}>
                              <span style={sansJoueur ? { color: colors.accent.red, fontWeight: 700 } : undefined}>{sEq.joueurs} joueur{sEq.joueurs > 1 ? 's' : ''}</span>
                              {nbMatchs > 0 && (
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }} title={`${sEq.v} victoire${sEq.v > 1 ? 's' : ''}, ${sEq.n} nul${sEq.n > 1 ? 's' : ''}, ${sEq.d} défaite${sEq.d > 1 ? 's' : ''}`}>
                                  {[['V', sEq.v], ['N', sEq.n], ['D', sEq.d]].map(([r, nb]) => (
                                    <span key={r} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                      <PastilleResultat resultat={r} taille={16} />
                                      <span style={{ fontFamily: police.titre, fontWeight: 700, fontSize: '15px', color: colors.text.primary }}>{nb}</span>
                                    </span>
                                  ))}
                                </span>
                              )}
                            </span>
                          </span>
                        </button>
                        <span style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0, marginLeft: isMobile ? 'auto' : 0 }}>
                          {!c.educateur_id && peutEditer && (
                            <button type="button" className={CLASSE_BOUTON_SECONDAIRE} onClick={() => setChangement({ equipe: c, educateurId: '' })} style={petit}>
                              <Icone icone={Users} taille={16} />Assigner un éducateur
                            </button>
                          )}
                          {lienRelance && (
                            <a className={CLASSE_BOUTON_SECONDAIRE} href={lienRelance} style={{ ...petit, textDecoration: 'none' }}>
                              <Icone icone={Mail} taille={16} />Relancer l'éducateur
                            </a>
                          )}
                          {boiteMenu(`eq-${c.id}`, `Actions de l'équipe ${labelCategorie(nom)} ${c.equipe}`, itemsEquipe)}
                        </span>
                      </div>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {changement && (
        <DialogueEducateur
          equipe={changement.equipe}
          educateurs={educateursAcceptes}
          valeurInitiale={changement.educateurId}
          onFermer={() => setChangement(null)}
          onTermine={async () => { setChangement(null); await onChange() }}
        />
      )}
    </div>
  )
}

// Fenêtre « Changer l'éducateur » : le club peut modifier educateur_id (règle d'accès
// et droit sur la colonne déjà en place en base).
function DialogueEducateur({ equipe, educateurs, valeurInitiale, onFermer, onTermine }) {
  const colors = useColors()
  const [educateurId, setEducateurId] = useState(valeurInitiale || '')
  const [enCours, setEnCours] = useState(false)
  const [erreur, setErreur] = useState('')
  const avait = !!equipe.educateur_id

  useEffect(() => {
    const echap = (e) => { if (e.key === 'Escape') onFermer() }
    document.addEventListener('keydown', echap)
    return () => document.removeEventListener('keydown', echap)
  }, [onFermer])

  const valider = async () => {
    if ((educateurId || null) === (equipe.educateur_id || null)) { onFermer(); return }
    setEnCours(true); setErreur('')
    const { data, error } = await supabase.from('club_categories').update({ educateur_id: educateurId || null }).eq('id', equipe.id).select('id')
    setEnCours(false)
    if (error || !data?.length) { setErreur(error?.message || "Le changement n'a pas pu être enregistré."); return }
    await onTermine()
  }

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 1000, background: (colors.background.overlay || 'rgba(0,0,0,0.6)'), display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}
      onMouseDown={(e) => { if (e.target === e.currentTarget) onFermer() }}>
      <div role="dialog" aria-modal="true" aria-labelledby="eq-dlg-titre" style={{ ...styleCarte(colors), width: '100%', maxWidth: '460px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <h2 id="eq-dlg-titre" style={{ margin: 0, flex: 1, fontFamily: police.titre, fontWeight: 700, fontSize: '22px', textTransform: 'uppercase' }}>
            {avait ? "Changer l'éducateur" : 'Assigner un éducateur'} · {labelCategorie(equipe.nom)} {equipe.equipe}
          </h2>
          <button type="button" className={CLASSE_BOUTON_SECONDAIRE} onClick={onFermer} aria-label="Fermer" style={{ ...styleBoutonSecondaire(colors), minHeight: '36px', minWidth: '36px', padding: 0, justifyContent: 'center' }}><Icone icone={X} /></button>
        </div>
        <div>
          <label htmlFor="eq-dlg-educateur" style={{ display: 'block', marginBottom: '6px', fontSize: '13px', fontWeight: 600, color: colors.text.secondary }}>Éducateur responsable</label>
          <select id="eq-dlg-educateur" className={CLASSE_CHAMP} style={styleChamp(colors)} value={educateurId} onChange={e => setEducateurId(e.target.value)}>
            <option value="">Aucun éducateur pour l'instant</option>
            {educateurs.map(e => <option key={e.educateur_id} value={e.educateur_id}>{nomComplet(e.educateur)}</option>)}
          </select>
        </div>
        {avait && (
          <div role="note" style={{ display: 'flex', gap: '10px', alignItems: 'flex-start', padding: '10px 12px', borderRadius: forme.rayonCarte, background: colors.background.sunken, boxShadow: `inset ${forme.lisere} 0 0 ${colors.accent.orange}`, fontSize: '13.5px', lineHeight: 1.5, color: colors.text.primary }}>
            <span style={{ color: colors.accent.orange, display: 'inline-flex', marginTop: '2px' }}><Icone icone={TriangleAlert} taille={16} /></span>
            <span>Les joueurs et les matchs saisis par l'ancien éducateur restent dans son compte. Si l'ancien éducateur n'encadre plus aucune équipe, l'effectif de cette équipe peut sembler se vider.</span>
          </div>
        )}
        {erreur && <p role="alert" style={{ margin: 0, color: colors.accent.red, fontSize: '13.5px' }}>{erreur}</p>}
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
          <button type="button" className={CLASSE_BOUTON_SECONDAIRE} onClick={onFermer} style={styleBoutonSecondaire(colors)}>Annuler</button>
          <button type="button" className={CLASSE_BOUTON} onClick={valider} disabled={enCours} style={styleBoutonPrincipal(colors)}>{enCours ? 'Enregistrement…' : 'Enregistrer'}</button>
        </div>
      </div>
    </div>
  )
}
