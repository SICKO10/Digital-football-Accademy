import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../../supabase'
import { useColors } from '../../lib/theme'
import { useIsMobileOrTablet } from '../../hooks/useIsMobileOrTablet'
import { labelCategorie } from '../../lib/categories'
import { calculerExpirationConvocation } from '../../lib/convocations'
import { regrouperEffectifCommun } from '../../lib/categoriesEffectif'
import {
  colonnesGrille, cochesInitiales, colonneModifiee, filtrerJoueurs, paginer, peutEtreConvoque, heureCourte,
  conflitsJoueur, texteConflit, indexerSondage, fusionnerSondageDate, statutSondage, absentDuMatch,
} from '../../lib/categoriesGrille'
import Avatar from '../Avatar'
import { styleCarte, styleChamp, styleTableau, styleEtiquette, styleBoutonPrincipal, styleBoutonSecondaire, CLASSE_BOUTON, CLASSE_BOUTON_SECONDAIRE, CLASSE_CHAMP } from '../../lib/identite'
import { police } from '../../tokens'
import { TitreEcran, Icone } from '../identite'
import { ArrowLeft, TriangleAlert } from 'lucide-react'
import { FilAriane, Message } from './UiCategories'
import FenetreForcage from '../discipline/FenetreForcage'
import {
  chargerLignesSuspension, chargerForcages, enregistrerForcages, lignesSuspensionJoueur,
  suspensionsNonForcees, libelleBlocage,
} from '../../lib/sanctions'

const aujourdhui = () => new Date().toISOString().slice(0, 10)

// Grille de convocation d'une catégorie en effectif commun (bloc 4 du chantier
// catégories) : toute la catégorie en lignes, un match par colonne pour la
// date choisie. L'envoi passe par la fonction de la base
// categories_publier_convocation (éducateur : son équipe ; club : toutes).
export default function GrilleConvocations({ categorie, userId, estClub, accentColor, filAriane, onRetour }) {
  const colors = useColors()
  const isMobile = useIsMobileOrTablet()
  const [date, setDate] = useState(null)
  const [joueurs, setJoueurs] = useState(null)
  const [colonnes, setColonnes] = useState([])
  const [coches, setCoches] = useState({})
  const [initial, setInitial] = useState({})
  const [sondage, setSondage] = useState({})
  const [recherche, setRecherche] = useState('')
  const [page, setPage] = useState(1)
  const [colMobile, setColMobile] = useState(0)
  const [envoiEnCours, setEnvoiEnCours] = useState(null)
  const [message, setMessage] = useState(null) // { texte, erreur }
  const [chargement, setChargement] = useState(true)
  // Discipline (bloc 5) : suspensions à la date du match, forçages déjà notés en
  // base, forçages confirmés à l'écran et pas encore enregistrés.
  const [lignesSusp, setLignesSusp] = useState([])
  const [suspOk, setSuspOk] = useState(true)
  const [forcesBase, setForcesBase] = useState({}) // { [matchId]: Set(sanction_id) }
  const [forcages, setForcages] = useState({}) // { [matchId]: { [compte]: { raison, precision } } }
  const [enAttente, setEnAttente] = useState({}) // { [matchId]: true } : forçage à noter après un échec
  const [fenetre, setFenetre] = useState(null) // { matchId, joueurs: [{ cle, nom, lignes }], suite }

  const libelleCategorie = labelCategorie(categorie.nom)
  const accent = accentColor || colors.accent.green

  // Effectif commun (une ligne par compte) : fiches lisibles par la règle du
  // bloc 3. Date de départ : le prochain match de la catégorie.
  useEffect(() => {
    let annule = false
    ;(async () => {
      const [{ data: fiches, error }, { data: prochaine }] = await Promise.all([
        supabase.from('equipe_joueurs').select('id, prenom, nom, poste, joueur_id, club_categorie_id, created_at').eq('categorie_id', categorie.id).order('nom'),
        supabase.rpc('categories_grille_prochaine_date', { p_categorie_id: categorie.id }),
      ])
      if (annule) return
      if (error) setMessage({ texte: `Effectif non chargé : ${error.message}`, erreur: true })
      const { joueurs: liste } = regrouperEffectifCommun(fiches || [], null)
      const ids = [...new Set(liste.map(j => j.joueur_id).filter(Boolean))]
      let avatars = {}
      if (ids.length > 0) {
        const { data: profils } = await supabase.from('profiles_public').select('id, avatar_url').in('id', ids)
        avatars = Object.fromEntries((profils || []).map(p => [p.id, p.avatar_url]))
      }
      if (annule) return
      setJoueurs(liste.map(j => ({ ...j, avatar_url: j.joueur_id ? avatars[j.joueur_id] || null : null })))
      setDate(prochaine || aujourdhui())
    })()
    return () => { annule = true }
  }, [categorie.id])

  // Matchs de la date et déjà convoqués.
  useEffect(() => {
    if (!date) return undefined
    let annule = false
    ;(async () => {
      const [{ data: matchs, error }, { data: convoques }] = await Promise.all([
        supabase.rpc('categories_grille_matchs', { p_categorie_id: categorie.id, p_date: date }),
        supabase.rpc('categories_grille_convoques', { p_categorie_id: categorie.id, p_date: date }),
      ])
      if (annule) return
      if (error) setMessage({ texte: `Matchs non chargés : ${error.message}`, erreur: true })
      const cols = colonnesGrille(matchs || [], { userId, estClub })
      const depart = cochesInitiales(cols, convoques || [])
      // Réponses au sondage de chaque match (lisibles par la règle du bloc 3).
      const matchIds = cols.map(c => c.match_id)
      let reponses = []
      if (matchIds.length > 0) {
        const { data } = await supabase.from('disponibilites').select('joueur_id, match_id, statut').in('match_id', matchIds)
        reponses = data || []
      }
      // Réponse à la date, donnée par le joueur depuis son espace (bloc 6).
      const { data: reponsesDate } = await supabase.from('disponibilites_categorie').select('joueur_id, statut').eq('categorie_id', categorie.id).eq('date', date)
      // Suspensions évaluées à la date du match convoqué, pas à aujourd'hui. Si la
      // lecture échoue, l'envoi est bloqué : on ne convoque pas à l'aveugle.
      let susp = []
      let forces = {}
      let discOk = true
      try {
        ;[susp, forces] = await Promise.all([chargerLignesSuspension(supabase, date), chargerForcages(supabase, matchIds)])
      } catch (e) {
        discOk = false
        setMessage({ texte: `Suspensions non chargées, envoi bloqué : ${e.message}`, erreur: true })
      }
      if (annule) return
      setLignesSusp(susp); setForcesBase(forces); setSuspOk(discOk); setForcages({}); setEnAttente({})
      setSondage(fusionnerSondageDate(indexerSondage(reponses), cols, reponsesDate))
      setColonnes(cols)
      setInitial(depart)
      setCoches(Object.fromEntries(Object.entries(depart).map(([k, v]) => [k, new Set(v)])))
      setColMobile(0)
      setChargement(false)
    })()
    return () => { annule = true }
  }, [date, categorie.id, userId, estClub])

  const filtres = useMemo(() => filtrerJoueurs(joueurs, recherche), [joueurs, recherche])
  const pagination = paginer(filtres, page)
  const colonnesAffichees = isMobile ? colonnes.slice(colMobile, colMobile + 1) : colonnes

  const joueurDuCompte = (compte) => joueurs?.find(j => j.joueur_id === compte)
  const nomJoueur = (j) => `${j?.prenom || ''} ${j?.nom || ''}`.trim() || 'Joueur'
  // Sanctions qui bloquent ce joueur pour ce match (hors forçages déjà notés).
  const bloquantes = (matchId, j) => suspensionsNonForcees(
    lignesSuspensionJoueur(lignesSusp, { joueur_id: j.joueur_id, ids: [j.id] }),
    forcesBase[matchId] || new Set())
  const forceAEcran = (matchId, compte) => forcages[matchId]?.[compte]

  const basculer = (matchId, compte) => {
    setMessage(null)
    const dejaCoche = coches[matchId]?.has(compte)
    if (!dejaCoche) {
      const j = joueurDuCompte(compte)
      const lignes = j ? bloquantes(matchId, j) : []
      if (lignes.length > 0 && !forceAEcran(matchId, compte)) {
        const col = colonnes.find(c => c.match_id === matchId)
        setFenetre({ matchId, titreMatch: col?.libelle, joueurs: [{ cle: compte, nom: nomJoueur(j), lignes }], suite: null })
        return
      }
    } else {
      setForcages(prev => {
        if (!prev[matchId]?.[compte]) return prev
        const { [compte]: _retire, ...reste } = prev[matchId]
        return { ...prev, [matchId]: reste }
      })
    }
    cocher(matchId, compte, dejaCoche)
  }

  const cocher = (matchId, compte, dejaCoche) => {
    if (!dejaCoche) {
      const col = colonnes.find(c => c.match_id === matchId)
      const conflit = conflitsJoueur(compte, matchId, colonnes, coches)
      const prevenir = [
        conflit.length > 0 && `${texteConflit(conflit)}.`,
        absentDuMatch(compte, matchId, sondage) && 'Il a répondu absent à ce match.',
      ].filter(Boolean)
      if (prevenir.length > 0 && !window.confirm(`${prevenir.join(' ')}\n\nLe convoquer quand même en ${col?.libelle || 'cette équipe'} ?`)) return
    }
    setCoches(prev => {
      const suivant = new Set(prev[matchId] || [])
      if (suivant.has(compte)) suivant.delete(compte); else suivant.add(compte)
      return { ...prev, [matchId]: suivant }
    })
  }

  // Le forçage confirmé dans la fenêtre : noté à l'écran, enregistré à l'envoi.
  const confirmerForcage = (choix) => {
    const f = fenetre
    setFenetre(null)
    if (!f) return
    setForcages(prev => ({ ...prev, [f.matchId]: { ...(prev[f.matchId] || {}), ...choix } }))
    if (f.suite === 'envoi') {
      const col = colonnes.find(c => c.match_id === f.matchId)
      if (col) envoyer(col, choix)
    } else {
      f.joueurs.forEach(x => cocher(f.matchId, x.cle, false))
    }
  }

  const envoyer = async (col, ajouts) => {
    const selection = coches[col.match_id] || new Set()
    if (!suspOk) { setMessage({ texte: 'Les suspensions n\'ont pas pu être vérifiées : recharge la page avant d\'envoyer.', erreur: true }); return }
    const fc = { ...(forcages[col.match_id] || {}), ...(ajouts || {}) }
    // Un joueur suspendu resté coché (sanction saisie après la convocation) doit
    // être forcé explicitement ou décoché avant l'envoi.
    const aConfirmer = [...selection].map(compte => {
      const j = joueurDuCompte(compte)
      const lignes = j ? bloquantes(col.match_id, j) : []
      return lignes.length > 0 && !fc[compte] ? { cle: compte, nom: nomJoueur(j), lignes } : null
    }).filter(Boolean)
    if (aConfirmer.length > 0) {
      setFenetre({ matchId: col.match_id, titreMatch: col.libelle, joueurs: aConfirmer, suite: 'envoi' })
      return
    }
    setEnvoiEnCours(col.match_id); setMessage(null)
    const { error } = await supabase.rpc('categories_publier_convocation', {
      p_match_id: col.match_id,
      p_joueur_ids: [...selection],
      p_expire_at: calculerExpirationConvocation(date),
    })
    if (error) { setEnvoiEnCours(null); setMessage({ texte: `Convocation non envoyée : ${error.message}`, erreur: true }); return }
    setInitial(prev => ({ ...prev, [col.match_id]: new Set(selection) }))
    setColonnes(prev => prev.map(c => c.match_id === col.match_id ? { ...c, convocation_publiee: true } : c))
    // Notation des forçages (qui, quand, pourquoi) pour les joueurs encore cochés.
    const aNoter = []
    for (const compte of selection) {
      const choix = fc[compte]
      const j = joueurDuCompte(compte)
      if (!choix || !j) continue
      for (const l of bloquantes(col.match_id, j)) aNoter.push({ sanction_id: l.sanction_id, raison: choix.raison, precision: choix.precision })
    }
    try {
      await enregistrerForcages(supabase, col.match_id, aNoter)
      setForcesBase(prev => ({ ...prev, [col.match_id]: new Set([...(prev[col.match_id] || []), ...aNoter.map(f => f.sanction_id)]) }))
      setForcages(prev => ({ ...prev, [col.match_id]: {} }))
      setEnAttente(prev => ({ ...prev, [col.match_id]: false }))
      setMessage({ texte: `Convocation ${col.libelle} publiée : ${selection.size} joueur${selection.size > 1 ? 's' : ''}${aNoter.length ? `, dont ${aNoter.length} forçage${aNoter.length > 1 ? 's' : ''} noté${aNoter.length > 1 ? 's' : ''}` : ''}.`, erreur: false })
    } catch (e) {
      setForcages(prev => ({ ...prev, [col.match_id]: fc }))
      setEnAttente(prev => ({ ...prev, [col.match_id]: true }))
      setMessage({ texte: `Convocation publiée, mais le forçage n'a pas pu être noté (${e.message}). Clique sur « Mettre à jour » pour réessayer.`, erreur: true })
    }
    setEnvoiEnCours(null)
  }

  const tab = styleTableau(colors)
  const cellule = { ...tab.cellule, padding: '10px 12px', verticalAlign: 'middle' }
  const petit = { ...styleBoutonSecondaire(colors), minHeight: '36px', padding: '0 14px', fontSize: '13px' }
  const largeurColonne = isMobile ? '110px' : '150px'

  const jourLisible = date ? new Date(`${date}T00:00:00`).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }) : ''

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', minWidth: 0, maxWidth: '100%' }}>
      <FilAriane etapes={(filAriane || []).map(e => ({ label: e.label, onClick: e.onClick }))} courant={`Convocations ${libelleCategorie}`} />
      <TitreEcran
        titre={`Convocations ${libelleCategorie}`}
        sousTitre={joueurs ? `Effectif commun · ${joueurs.length} joueur${joueurs.length > 1 ? 's' : ''}` : 'Chargement'}
        style={{ marginBottom: 0 }}
        actions={onRetour && (
          <button className={CLASSE_BOUTON_SECONDAIRE} onClick={onRetour} style={styleBoutonSecondaire(colors)}>
            <Icone icone={ArrowLeft} />Retour
          </button>
        )}
      />

      <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: '10px', ...styleEtiquette(colors) }}>
          Date
          <input type="date" className={CLASSE_CHAMP} value={date || ''} onChange={e => { if (e.target.value) { setChargement(true); setDate(e.target.value); setMessage(null) } }} style={{ ...styleChamp(colors), width: 'auto' }} />
        </label>
        <input type="search" className={CLASSE_CHAMP} aria-label="Rechercher un joueur" placeholder="Rechercher" value={recherche} onChange={e => { setRecherche(e.target.value); setPage(1) }}
          style={{ ...styleChamp(colors), flex: 1, minWidth: '160px', width: 'auto' }} />
      </div>
      {date && <p style={{ margin: 0, fontSize: '14px', fontWeight: 600, color: colors.text.secondary, textTransform: 'capitalize' }}>{jourLisible}</p>}

      {message && <Message ton={message.erreur ? 'erreur' : 'succes'}>{message.texte}</Message>}

      {!chargement && colonnes.length === 0 && joueurs && (
        <div style={{ ...styleCarte(colors), padding: '2rem 1.5rem', textAlign: 'center', color: colors.text.secondary }}>
          <p style={{ margin: 0, fontWeight: 700, color: colors.text.primary }}>Aucun match de {libelleCategorie} ce jour-là.</p>
          <p style={{ margin: '6px 0 0', fontSize: '14px', color: colors.text.secondary }}>Choisis une autre date, ou crée le match dans le calendrier de l'équipe.</p>
        </div>
      )}

      {isMobile && colonnes.length > 1 && (
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {colonnes.map((c, i) => (
            <button key={c.match_id} onClick={() => setColMobile(i)} className={CLASSE_BOUTON_SECONDAIRE} aria-pressed={i === colMobile}
              style={{ ...petit, ...(i === colMobile ? { borderColor: colors.text.primary, borderWidth: '2px', background: colors.background.sunken } : {}) }}>
              {c.libelle}
            </button>
          ))}
        </div>
      )}

      {colonnes.length > 0 && joueurs && (
        <div style={{ ...styleCarte(colors), padding: 0, overflowX: 'auto' }}>
          <table style={{ borderCollapse: 'separate', borderSpacing: 0, width: '100%', tableLayout: 'fixed', minWidth: isMobile ? 0 : `${220 + colonnesAffichees.length * 150}px` }}>
            <colgroup>
              <col />
              {colonnesAffichees.map(c => <col key={c.match_id} style={{ width: largeurColonne }} />)}
            </colgroup>
            <thead>
              <tr>
                <th style={{ ...cellule, ...styleEtiquette(colors), position: 'sticky', left: 0, zIndex: 1, background: colors.background.surface, textAlign: 'left', minWidth: 0, verticalAlign: 'top' }}>
                  Joueur
                </th>
                {colonnesAffichees.map(c => {
                  const selection = coches[c.match_id] || new Set()
                  const modifiee = colonneModifiee(selection, initial[c.match_id])
                  const bloque = !suspOk || envoiEnCours === c.match_id || (c.convocation_publiee ? !modifiee && !enAttente[c.match_id] : selection.size === 0)
                  return (
                    <th key={c.match_id} style={{ ...cellule, textAlign: 'left', verticalAlign: 'top', width: largeurColonne, minWidth: largeurColonne, background: colors.background.surface }}>
                      <p style={{ margin: 0, fontFamily: police.titre, fontSize: '19px', fontWeight: 700, lineHeight: 1.1, letterSpacing: '0.01em', textTransform: 'uppercase', color: colors.text.primary }}>{c.libelle}</p>
                      <p style={{ margin: '3px 0 0', fontSize: '12px', fontWeight: 500, color: colors.text.secondary }}>
                        {[heureCourte(c.heure), c.adversaire && `${c.domicile ? 'vs' : '@'} ${c.adversaire}`].filter(Boolean).join(' · ')}
                      </p>
                      <p style={{ margin: '8px 0 10px', fontSize: '13px', fontWeight: 600, color: colors.text.primary, fontVariantNumeric: 'tabular-nums' }}>
                        {selection.size} convoqué{selection.size > 1 ? 's' : ''}
                        {c.convocation_publiee && !modifiee ? ' · publiée' : ''}
                        {modifiee ? ' · à envoyer' : ''}
                      </p>
                      {c.peutEnvoyer ? (
                        <button onClick={() => envoyer(c)} disabled={bloque} className={CLASSE_BOUTON}
                          style={{ ...styleBoutonPrincipal(colors), width: '100%', minHeight: '36px', padding: '6px 10px', fontSize: '13px', whiteSpace: 'normal', textAlign: 'center' }}>
                          {envoiEnCours === c.match_id ? 'Envoi...' : `${c.convocation_publiee ? 'Mettre à jour' : 'Envoyer'} · ${c.libelle}`}
                        </button>
                      ) : (
                        <span style={{ fontSize: '12px', color: colors.text.secondary }}>Lecture seule</span>
                      )}
                    </th>
                  )
                })}
              </tr>
            </thead>
            <tbody>
              {pagination.items.map(j => {
                const convocable = peutEtreConvoque(j)
                const sond = statutSondage(j.joueur_id, colonnes, sondage)
                // Coché dans au moins deux colonnes : on signale toutes les colonnes concernées.
                const cochees = colonnes.filter(c => j.joueur_id && coches[c.match_id]?.has(j.joueur_id))
                const conflitsDuJoueur = cochees.length > 1 ? cochees : []
                const suspDuJoueur = lignesSuspensionJoueur(lignesSusp, { joueur_id: j.joueur_id, ids: [j.id] })
                return (
                  <tr key={j.id}>
                    <td style={{ ...cellule, position: 'sticky', left: 0, zIndex: 1, background: colors.background.surface }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <Avatar person={j} size={30} bg={colors.background.raised} border="none" textColor={colors.text.secondary} />
                        <div style={{ minWidth: 0 }}>
                          <p style={{ margin: 0, fontSize: '13px', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{j.prenom} {j.nom}</p>
                          <p style={{ margin: 0, fontSize: '12px', color: colors.text.secondary }}>{convocable ? (j.poste || '') : 'Sans compte : ne peut pas être convoqué'}</p>
                          {sond.texte && (
                            <p style={{ margin: '2px 0 0', display: 'flex', alignItems: 'center', gap: '4px', fontSize: '12px', fontWeight: 600, color: sond.ton === 'alerte' ? colors.text.primary : colors.text.secondary }}>
                              {sond.ton === 'alerte' && <span style={{ color: colors.accent.red, display: 'inline-flex' }}><Icone icone={TriangleAlert} taille={14} /></span>}{sond.texte}
                            </p>
                          )}
                          {suspDuJoueur.length > 0 && (
                            <p style={{ margin: '2px 0 0', display: 'flex', alignItems: 'center', gap: '4px', fontSize: '12px', fontWeight: 700, color: colors.accent.red }}>
                              <Icone icone={TriangleAlert} taille={14} />{libelleBlocage(suspDuJoueur)}
                            </p>
                          )}
                          {texteConflit(conflitsDuJoueur) && (
                            <p style={{ margin: '2px 0 0', display: 'flex', alignItems: 'center', gap: '4px', fontSize: '12px', fontWeight: 600, color: colors.text.primary }}>
                              <span style={{ color: colors.accent.orange, display: 'inline-flex' }}><Icone icone={TriangleAlert} taille={14} /></span>{texteConflit(conflitsDuJoueur)}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>
                    {colonnesAffichees.map(c => {
                      const coche = !!j.joueur_id && (coches[c.match_id]?.has(j.joueur_id) || false)
                      const actif = convocable && c.peutEnvoyer
                      const lignesBloc = j.joueur_id ? bloquantes(c.match_id, j) : []
                      const suspendu = lignesBloc.length > 0
                      const force = coche && lignesSuspensionJoueur(lignesSusp, { joueur_id: j.joueur_id, ids: [j.id] }).length > 0 && !suspendu || (coche && !!forceAEcran(c.match_id, j.joueur_id))
                      return (
                        <td key={c.match_id} style={{ ...cellule, textAlign: 'center' }}>
                          <input type="checkbox" checked={coche} disabled={!actif}
                            aria-label={`${j.prenom} ${j.nom}, ${c.libelle}${suspendu ? ', suspendu' : ''}`}
                            onChange={() => basculer(c.match_id, j.joueur_id)}
                            style={{ width: '18px', height: '18px', accentColor: suspendu ? colors.accent.red : accent, cursor: actif ? (suspendu && !coche ? 'not-allowed' : 'pointer') : 'default', opacity: suspendu && !coche ? 0.4 : 1 }} />
                          {suspendu && coche && <div style={{ fontSize: '11px', fontWeight: 700, color: colors.accent.red }}>À confirmer</div>}
                          {force && <div style={{ fontSize: '11px', fontWeight: 700, color: colors.accent.orange }}>Forcé</div>}
                        </td>
                      )
                    })}
                  </tr>
                )
              })}
              {pagination.items.length === 0 && (
                <tr><td colSpan={colonnesAffichees.length + 1} style={{ ...cellule, textAlign: 'center', color: colors.text.secondary, fontSize: '14px' }}>Aucun joueur ne correspond.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {colonnes.length > 0 && joueurs && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap', fontSize: '14px', color: colors.text.secondary, fontVariantNumeric: 'tabular-nums' }}>
          <span>{pagination.debut}–{pagination.fin} sur {pagination.total}</span>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button className={CLASSE_BOUTON_SECONDAIRE} onClick={() => setPage(pagination.page - 1)} disabled={pagination.page <= 1} style={petit}>Précédent</button>
            <button className={CLASSE_BOUTON_SECONDAIRE} onClick={() => setPage(pagination.page + 1)} disabled={pagination.page >= pagination.pages} style={petit}>Suivant</button>
          </div>
        </div>
      )}
      {fenetre && (
        <FenetreForcage joueurs={fenetre.joueurs} titreMatch={fenetre.titreMatch}
          onConfirmer={confirmerForcage} onAnnuler={() => setFenetre(null)} />
      )}
    </div>
  )
}
