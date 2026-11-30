import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../../supabase'
import { useColors } from '../../lib/theme'
import { saisonActuelle, libelleSaison } from '../../lib/saison'
import { etatValidation, resumeValidations, LIBELLE_PAR } from '../../lib/charte'

// Qui a validé la charte (bloc 9).
// mode 'equipe' : liste des joueurs de l'éducateur (joueurs = lignes equipe_joueurs),
//   avec la case « signée sur papier » pour les familles sans compte.
// mode 'club'   : résumé par catégorie (categories = club_categories du club).
// La base filtre ce que chaque rôle peut lire (RLS) ; ici on affiche seulement.
export default function ValidationsCharte({ mode = 'equipe', clubId = null, joueurs = [], categories = [] }) {
  const colors = useColors()
  const [charte, setCharte] = useState(undefined) // undefined = chargement, null = aucune
  const [validations, setValidations] = useState([])
  const [effectifClub, setEffectifClub] = useState([])
  const [erreur, setErreur] = useState('')
  const [enCours, setEnCours] = useState(null)

  const charger = useCallback(async () => {
    setErreur('')
    let q = supabase.from('chartes_discipline').select('id, saison, version, titre')
      .eq('statut', 'publiee').gte('saison', saisonActuelle()).order('saison', { ascending: true }).limit(1)
    q = clubId ? q.eq('club_id', clubId) : q.is('club_id', null)
    const { data: c, error } = await q
    if (error) { setErreur(`Impossible de charger la charte : ${error.message}`); setCharte(null); return }
    const ch = c?.[0] || null
    setCharte(ch)
    if (!ch) { setValidations([]); return }
    const { data: v, error: e2 } = await supabase.from('validations_charte')
      .select('equipe_joueur_id, club_categorie_id, qui, portee, valide_le').eq('charte_id', ch.id)
    if (e2) setErreur(`Impossible de charger les validations : ${e2.message}`)
    setValidations(v || [])
    if (mode === 'club') {
      const ids = categories.map(x => x.id)
      if (ids.length) {
        const { data: ej } = await supabase.from('equipe_joueurs').select('id, club_categorie_id').in('club_categorie_id', ids)
        setEffectifClub(ej || [])
      }
    }
  }, [clubId, mode, categories])

  useEffect(() => { charger() }, [charger])

  const parJoueur = useMemo(() => {
    const m = new Map()
    validations.forEach(v => { m.set(v.equipe_joueur_id, [...(m.get(v.equipe_joueur_id) || []), v]) })
    return m
  }, [validations])

  const papier = async (j) => {
    setEnCours(j.id); setErreur('')
    const { error } = await supabase.from('validations_charte').insert({ charte_id: charte.id, equipe_joueur_id: j.id, qui: 'papier' })
    setEnCours(null)
    if (error) setErreur(`Enregistrement impossible : ${error.message}`)
    else charger()
  }

  const carte = { background: colors.background.surface, border: `1px solid ${colors.border.subtle}`, borderRadius: 12, padding: 14, marginBottom: 12 }
  const nom = (j) => [j.prenom, j.nom].filter(Boolean).join(' ') || 'Joueur'

  if (charte === undefined) return <p style={{ color: colors.text.faint, fontSize: 13 }}>Chargement…</p>
  if (!charte) return (
    <div style={carte}>
      <p style={{ margin: 0, fontSize: 13, color: colors.text.faint }}>{erreur || 'Aucune charte publiée pour le moment : rien à valider.'}</p>
    </div>
  )

  if (mode === 'club') {
    const lignes = categories.map(cat => {
      const eff = effectifClub.filter(e => e.club_categorie_id === cat.id)
      const etats = eff.map(e => etatValidation(parJoueur.get(e.id)).etat)
      return { cat, ...resumeValidations(etats) }
    }).filter(l => l.total > 0)
    const tot = resumeValidations(lignes.flatMap(l => [...Array(l.valides).fill('valide'), ...Array(l.restants).fill('attente')]))
    return (
      <div style={carte}>
        <p style={{ margin: 0, fontWeight: 800, fontSize: 14, color: colors.text.primary }}>
          Validations de la charte {libelleSaison(charte.saison)} (version {charte.version})
        </p>
        <p style={{ margin: '4px 0 10px', fontSize: 12, color: colors.text.faint }}>{tot.valides} joueur{tot.valides > 1 ? 's' : ''} sur {tot.total} ont leur charte validée.</p>
        {erreur && <p role="alert" style={{ color: colors.accent.red, fontSize: 13, fontWeight: 700 }}>{erreur}</p>}
        {lignes.length === 0 && <p style={{ fontSize: 13, color: colors.text.faint, margin: 0 }}>Aucun joueur dans les catégories que tu peux consulter.</p>}
        {lignes.map(l => (
          <div key={l.cat.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: '8px 0', borderTop: `1px solid ${colors.border.subtle}`, fontSize: 13 }}>
            <span style={{ color: colors.text.primary, fontWeight: 600 }}>{l.cat.nom}</span>
            <span style={{ color: l.restants === 0 ? colors.accent.green : colors.text.secondary }}>{l.valides} sur {l.total}</span>
          </div>
        ))}
      </div>
    )
  }

  const etats = joueurs.map(j => etatValidation(parJoueur.get(j.id)).etat)
  const r = resumeValidations(etats)
  return (
    <div style={carte}>
      <p style={{ margin: 0, fontWeight: 800, fontSize: 14, color: colors.text.primary }}>
        Charte {libelleSaison(charte.saison)} : {r.valides} sur {r.total} validées
      </p>
      <p style={{ margin: '4px 0 10px', fontSize: 12, color: colors.text.faint }}>
        Un joueur mineur qui clique « J'ai lu » n'est pas validé : seul un parent, ou la charte signée sur papier, compte.
      </p>
      {erreur && <p role="alert" style={{ color: colors.accent.red, fontSize: 13, fontWeight: 700 }}>{erreur}</p>}
      {joueurs.length === 0 && <p style={{ fontSize: 13, color: colors.text.faint, margin: 0 }}>Aucun joueur dans l'équipe.</p>}
      {joueurs.map(j => {
        const e = etatValidation(parJoueur.get(j.id))
        return (
          <div key={j.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', padding: '8px 0', borderTop: `1px solid ${colors.border.subtle}` }}>
            <div style={{ minWidth: 0 }}>
              <p style={{ margin: 0, fontSize: 13, fontWeight: 600, color: colors.text.primary }}>{nom(j)}</p>
              <p style={{ margin: 0, fontSize: 12, color: e.etat === 'valide' ? colors.accent.green : colors.text.faint }}>
                {e.etat === 'valide' ? `Validée par ${LIBELLE_PAR[e.par]}` : e.etat === 'lu' ? 'Lue par le joueur, validation du parent attendue' : 'Pas encore validée'}
              </p>
            </div>
            {e.etat !== 'valide' && (
              <button type="button" disabled={enCours === j.id} onClick={() => papier(j)}
                style={{ minHeight: 36, padding: '6px 12px', borderRadius: 10, fontSize: 12, fontWeight: 700, cursor: 'pointer', border: `1px solid ${colors.text.secondary}`, background: 'transparent', color: colors.text.secondary }}>
                {enCours === j.id ? 'Enregistrement…' : 'Charte signée sur papier'}
              </button>
            )}
          </div>
        )
      })}
    </div>
  )
}
