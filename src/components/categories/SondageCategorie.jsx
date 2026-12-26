import { useEffect, useState } from 'react'
import { supabase } from '../../supabase'
import { useColors } from '../../lib/theme'
import { fontSize, radius, spacing } from '../../tokens'
import { labelCategorie } from '../../lib/categories'
import { localeOf } from '../../lib/translations'
import { grouperAgendaParDate, indexerReponses, cleReponse } from '../../lib/categoriesJoueur'
import Carte from '../joueur/Carte'
import TitreSection from '../joueur/TitreSection'
import ChoixZoneBlessure from '../ChoixZoneBlessure'

// Espace joueur, catégorie en effectif commun (bloc 6 du chantier catégories) :
// le joueur répond à la DATE (« Je suis là samedi 21 » / « Absent »), l'éducateur
// le répartit ensuite. Il voit les séances et matchs de toutes les équipes de sa
// catégorie ce jour-là. Rien ne s'affiche en mode par équipe (agenda vide) ni si
// la fonction de la base n'est pas encore en place.
export default function SondageCategorie({ userId, readOnly = false, isMobile = false, lang = 'fr' }) {
  const colors = useColors()
  const [groupes, setGroupes] = useState([])
  const [reponses, setReponses] = useState({})
  const [enCours, setEnCours] = useState(null)
  const [erreur, setErreur] = useState('')
  const [blessureG, setBlessureG] = useState(null) // date pour laquelle la fenêtre « Où as-tu mal ? » est ouverte
  const [envoiBlessure, setEnvoiBlessure] = useState(false)
  const [erreurBlessure, setErreurBlessure] = useState('')
  const [infoBlessure, setInfoBlessure] = useState('')

  useEffect(() => {
    if (!userId) return
    let annule = false
    ;(async () => {
      const { data: agenda, error } = await supabase.rpc('categories_joueur_agenda', { p_jours: 30 })
      if (annule || error || !agenda?.length) return
      const liste = grouperAgendaParDate(agenda)
      const { data: rep } = await supabase.from('disponibilites_categorie')
        .select('categorie_id, date, statut').eq('joueur_id', userId)
        .gte('date', liste[0].date)
      if (annule) return
      setReponses(indexerReponses(rep))
      setGroupes(liste)
    })()
    return () => { annule = true }
  }, [userId])

  if (groupes.length === 0) return null

  const repondre = async (g, statut) => {
    if (readOnly) return
    const cle = cleReponse(g.categorie_id, g.date)
    const avant = reponses[cle]
    setErreur('')
    setEnCours(cle)
    setReponses(prev => ({ ...prev, [cle]: statut }))
    const { error } = await supabase.from('disponibilites_categorie').upsert(
      { joueur_id: userId, categorie_id: g.categorie_id, date: g.date, statut, updated_at: new Date().toISOString() },
      { onConflict: 'joueur_id,categorie_id,date' }
    )
    setEnCours(null)
    if (error) {
      setReponses(prev => ({ ...prev, [cle]: avant }))
      setErreur('Ta réponse n\'a pas été envoyée. Réessaie dans un instant.')
    }
  }

  const confirmerBlessure = async ({ zone, gravite }) => {
    const g = blessureG
    const cle = cleReponse(g.categorie_id, g.date)
    setEnvoiBlessure(true)
    setErreurBlessure('')
    const { data: reponse, error } = await supabase.from('disponibilites_categorie').upsert(
      { joueur_id: userId, categorie_id: g.categorie_id, date: g.date, statut: 'blesse', updated_at: new Date().toISOString() },
      { onConflict: 'joueur_id,categorie_id,date' }
    ).select('id').single()
    if (error || !reponse?.id) {
      setErreurBlessure("Ta réponse n'a pas pu être enregistrée. Réessaie.")
      setEnvoiBlessure(false)
      return
    }
    setReponses(prev => ({ ...prev, [cle]: 'blesse' }))
    const { data, error: errDecl } = await supabase.rpc('declarer_blessure', {
      p_zone: zone,
      p_gravite: gravite,
      p_origine: 'sondage',
      p_reponse_id: reponse.id,
      p_reponse_table: 'disponibilites_categorie',
    })
    setEnvoiBlessure(false)
    if (errDecl) {
      setErreurBlessure("Ta réponse est enregistrée, mais la blessure n'a pas pu être transmise. Réessaie.")
      return
    }
    setBlessureG(null)
    setInfoBlessure(
      !data?.equipes_total ? "Réponse enregistrée. Tu n'es dans aucune équipe, aucune blessure n'a été transmise."
      : !data.copies_creees ? 'Cette blessure est déjà signalée.'
      : 'Blessure transmise à ton éducateur.'
    )
    setTimeout(() => setInfoBlessure(''), 6000)
  }

  const jourLong = (d) => new Date(`${d}T12:00:00`).toLocaleDateString(localeOf(lang), { weekday: 'long', day: 'numeric', month: 'long' })
  const vert = colors.accent.green
  const rouge = colors.accent.red
  const orange = colors.accent.orange

  const bouton = (actif, couleur) => ({
    flex: 1, minHeight: '44px', padding: `${spacing.base} ${spacing.lg}`, borderRadius: radius.base,
    border: `1px solid ${actif ? couleur : colors.border.subtle}`,
    background: actif ? couleur : 'transparent',
    color: actif ? colors.background.base : colors.text.primary,
    fontSize: fontSize.xl, fontWeight: 700, cursor: readOnly ? 'default' : 'pointer', fontFamily: 'inherit',
  })

  return (
    <Carte isMobile={isMobile} style={{ marginBottom: isMobile ? spacing['2xl'] : spacing['3xl'] }}>
      <TitreSection style={{ margin: `0 0 ${spacing.md}` }}>
        Ta catégorie {labelCategorie(groupes[0].categorie_nom)}
      </TitreSection>
      <p style={{ margin: `0 0 ${spacing.lg}`, color: colors.text.secondary, fontSize: fontSize.base, lineHeight: 1.5 }}>
        Réponds à la date : ton éducateur te place ensuite dans l'équipe qui joue ou s'entraîne.
      </p>
      {groupes.map((g, i) => {
        const cle = cleReponse(g.categorie_id, g.date)
        const rep = reponses[cle]
        return (
          <div key={cle} style={{ padding: `${spacing.lg} 0`, borderTop: i === 0 ? 'none' : `1px solid ${colors.border.subtle}` }}>
            <div style={{ fontSize: fontSize.xl, fontWeight: 700, color: colors.text.primary, textTransform: 'capitalize' }}>{jourLong(g.date)}</div>
            <ul style={{ listStyle: 'none', margin: `${spacing.sm} 0 ${spacing.base}`, padding: 0, color: colors.text.secondary, fontSize: fontSize.base, lineHeight: 1.6 }}>
              {g.evenements.map(e => (
                <li key={`${e.type}${e.id}`}>
                  {e.heure ? `${String(e.heure).slice(0, 5)} · ` : ''}
                  {e.type === 'match' ? `Match ${e.titre ? `contre ${e.titre}` : ''}` : 'Entraînement'}
                  {e.equipe ? ` · ${e.equipe}` : ''}
                  {e.lieu ? ` · ${e.lieu}` : ''}
                </li>
              ))}
            </ul>
            {!readOnly && (
              <div style={{ display: 'flex', gap: spacing.base }}>
                <button type="button" disabled={enCours === cle} aria-pressed={rep === 'present'} onClick={() => repondre(g, 'present')} style={bouton(rep === 'present', vert)}>
                  Je suis là {jourLong(g.date).split(' ').slice(0, 2).join(' ')}
                </button>
                <button type="button" disabled={enCours === cle} aria-pressed={rep === 'absent'} onClick={() => repondre(g, 'absent')} style={bouton(rep === 'absent', rouge)}>
                  Absent
                </button>
                <button type="button" disabled={enCours === cle} aria-pressed={rep === 'blesse'} onClick={() => { setErreurBlessure(''); setBlessureG(g) }} style={bouton(rep === 'blesse', orange)}>
                  Blessé
                </button>
              </div>
            )}
            {readOnly && rep && (
              <div style={{ fontSize: fontSize.base, color: rep === 'present' ? vert : rep === 'blesse' ? orange : rouge, fontWeight: 700 }}>
                {rep === 'present' ? 'Présent' : rep === 'blesse' ? 'Blessé' : 'Absent'}
              </div>
            )}
          </div>
        )
      })}
      {infoBlessure && <p role="status" style={{ margin: `${spacing.base} 0 0`, color: orange, fontSize: fontSize.base, fontWeight: 600 }}>{infoBlessure}</p>}
      {blessureG && (
        <ChoixZoneBlessure envoiEnCours={envoiBlessure} erreur={erreurBlessure}
          onConfirmer={confirmerBlessure} onAnnuler={() => setBlessureG(null)} />
      )}
      {erreur && <p role="alert" style={{ margin: `${spacing.base} 0 0`, color: rouge, fontSize: fontSize.base }}>{erreur}</p>}
    </Carte>
  )
}
