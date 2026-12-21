// Partage en une fois pour toute l'équipe : « le joueur voit mes notes » et « le joueur peut s'auto-évaluer ».
// Même effet que les deux interrupteurs de la fiche d'un joueur, appliqué à tout l'effectif affiché.
// Les fiches déjà terminées ne sont jamais touchées (elles sont verrouillées). Pour un joueur qui n'a pas encore
// de fiche pour cette évaluation, un brouillon vide est créé quand on active un réglage (rien quand on le coupe).
import { useState, useEffect, useMemo, useCallback } from 'react'
import { supabase } from '../supabase'
import { useColors } from '../lib/theme'
import { saisonActuelle } from '../lib/saison'
import { labelCategorie } from '../lib/categories'

// Modèle publié d'une catégorie : celui de l'éducateur d'abord, sinon celui du club (même règle que FicheEvaluationRouteur).
async function modelePourCategorie(cle, educateurId, toutesLignes) {
  const { data: modeles } = await supabase.from('modeles_evaluation')
    .select('*, modeles_evaluation_versions(*, criteres_evaluation(id))').eq('categorie_cle', cle).eq('archive', false)
  const liste = (modeles || []).slice().sort((a, b) => (b.educateur_id === educateurId) - (a.educateur_id === educateurId))
  for (const { modeles_evaluation_versions: vs, ...modele } of liste) {
    const publiees = (vs || []).filter(v => v.publiee_le && v.criteres_evaluation?.length).sort((a, b) => b.numero - a.numero)
    if (!publiees[0]) continue
    const proprios = [modele.club_id, modele.educateur_id, educateurId].filter(Boolean)
    const lignes = (toutesLignes || []).filter(l => proprios.includes(l.proprietaire_id))
    const params = lignes.find(l => l.proprietaire_id === modele.club_id) || lignes.find(l => l.proprietaire_id === educateurId) || null
    return { versionId: publiees[0].id, params }
  }
  return null
}

export default function PartageEvaluationsEquipe({ joueurs, educateurId, readOnly = false, onClose }) {
  const colors = useColors()
  const saison = saisonActuelle()
  const [etat, setEtat] = useState('chargement') // chargement | pret | occupe
  const [modeles, setModeles] = useState({}) // equipe_joueur_id -> { versionId, params, cle } | null
  const [evals, setEvals] = useState([])
  const [numero, setNumero] = useState(null)
  const [confirmer, setConfirmer] = useState(null) // { champ, valeur }
  const [message, setMessage] = useState('')
  const [erreur, setErreur] = useState('')

  const chargerEvals = useCallback(async () => {
    const ids = joueurs.map(j => j.id)
    const { data, error } = await supabase.from('evaluations')
      .select('id, equipe_joueur_id, numero, statut, visible_joueur, autorise_prefill_joueur, saison')
      .in('equipe_joueur_id', ids).eq('nature', 'evaluation').eq('saison', saison)
    if (error) throw error
    setEvals(data || [])
  }, [joueurs, saison])

  useEffect(() => {
    let annule = false
    ;(async () => {
      try {
        const [{ data: lignes }, cles] = await Promise.all([
          supabase.from('parametres_evaluation').select('*'),
          Promise.all(joueurs.map(async j => {
            const { data } = await supabase.rpc('secu_categorie_effectif', { p_equipe_joueur_id: j.id })
            return [j.id, data || null]
          })),
        ])
        const parCle = {}
        for (const cle of new Set(cles.map(c => c[1]).filter(Boolean))) parCle[cle] = await modelePourCategorie(cle, educateurId, lignes)
        const m = {}
        for (const [id, cle] of cles) m[id] = cle && parCle[cle] ? { ...parCle[cle], cle } : null
        if (annule) return
        setModeles(m)
        await chargerEvals()
        if (!annule) setEtat('pret')
      } catch (e) {
        console.error('[PartageEvaluationsEquipe]', e)
        if (!annule) { setErreur("Impossible de charger l'équipe."); setEtat('pret') }
      }
    })()
    return () => { annule = true }
  }, [joueurs, educateurId, chargerEvals])

  const equipes = joueurs.filter(j => modeles[j.id])
  const sansFiche = joueurs.length - equipes.length
  const nb = useMemo(() => {
    const v = equipes.map(j => modeles[j.id].params?.nb_evaluations_saison).filter(Boolean)
    return v.length ? Math.max(...v) : null
  }, [equipes, modeles])
  const options = nb ? Array.from({ length: nb }, (_, i) => i + 1) : [null]
  const numeroEff = numero ?? (nb ? (options.find(n => {
    const ouvertes = evals.filter(e => e.numero === n)
    return ouvertes.length < equipes.length || ouvertes.some(e => e.statut !== 'terminee')
  }) ?? 1) : null)

  const fichesDe = (j) => evals.find(e => e.equipe_joueur_id === j.id && (e.numero ?? null) === numeroEff && (nb || e.statut !== 'terminee')) || null
  const terminees = equipes.filter(j => fichesDe(j)?.statut === 'terminee').length
  const compte = (champ) => equipes.filter(j => fichesDe(j)?.[champ]).length
  const modifiables = equipes.length - terminees

  const appliquer = async (champ, valeur) => {
    setConfirmer(null); setMessage(''); setErreur(''); setEtat('occupe')
    try {
      const aMajour = [], aCreer = []
      for (const j of equipes) {
        const f = fichesDe(j)
        if (f?.statut === 'terminee') continue
        if (f) { if (f[champ] !== valeur) aMajour.push(f.id) }
        else if (valeur) {
          const m = modeles[j.id]
          aCreer.push({
            equipe_joueur_id: j.id, version_id: m.versionId, nature: 'evaluation', saison, numero: numeroEff, statut: 'brouillon',
            visible_joueur: champ === 'visible_joueur' ? true : !!m.params?.visible_joueur_defaut,
            autorise_prefill_joueur: champ === 'autorise_prefill_joueur' ? true : !!m.params?.prefill_joueur_defaut,
          })
        }
      }
      if (aMajour.length) {
        const { error } = await supabase.from('evaluations').update({ [champ]: valeur }).in('id', aMajour)
        if (error) throw error
      }
      if (aCreer.length) {
        const { error } = await supabase.from('evaluations').insert(aCreer)
        if (error) throw error
      }
      await chargerEvals()
      setMessage(`${aMajour.length + aCreer.length} joueur${aMajour.length + aCreer.length > 1 ? 's' : ''} mis à jour${terminees ? ` · ${terminees} fiche${terminees > 1 ? 's' : ''} terminée${terminees > 1 ? 's' : ''} non modifiée${terminees > 1 ? 's' : ''}` : ''}.`)
    } catch (e) {
      console.error('[PartageEvaluationsEquipe]', e)
      setErreur("Une partie du changement n'a pas pu être enregistrée. Recharge et vérifie, ou réessaie.")
      try { await chargerEvals() } catch { /* garde l'affichage actuel */ }
    }
    setEtat('pret')
  }

  const carteReglage = (champ, titre, texteOui, texteNon) => {
    const n = compte(champ)
    const confirmation = confirmer?.champ === champ
    return (
      <section style={{ background: colors.background.surface, border: `1px solid ${colors.border.subtle}`, borderRadius: 14, padding: 14, marginBottom: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', alignItems: 'baseline' }}>
          <h4 style={{ margin: 0, color: colors.text.primary, fontSize: 15, fontWeight: 800 }}>{titre}</h4>
          <span style={{ color: colors.text.faint, fontSize: 12 }}>{n} / {modifiables} {modifiables > 1 ? 'joueurs' : 'joueur'}</span>
        </div>
        <p style={{ margin: '4px 0 12px', color: colors.text.faint, fontSize: 12, lineHeight: 1.5 }}>{texteOui}</p>
        {!confirmation ? (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" disabled={etat !== 'pret' || readOnly || !modifiables} onClick={() => setConfirmer({ champ, valeur: true })}
              style={{ minHeight: 42, padding: '9px 18px', borderRadius: 999, border: 'none', background: colors.accent.blue, color: colors.accent.onBrand || '#0a0a0a', fontWeight: 800, fontSize: 13, cursor: 'pointer', opacity: modifiables ? 1 : 0.5 }}>
              Activer pour toute l'équipe
            </button>
            <button type="button" disabled={etat !== 'pret' || readOnly || !modifiables} onClick={() => setConfirmer({ champ, valeur: false })}
              style={{ minHeight: 42, padding: '9px 18px', borderRadius: 999, border: `1px solid ${colors.border.default}`, background: 'transparent', color: colors.text.secondary, fontWeight: 700, fontSize: 13, cursor: 'pointer', opacity: modifiables ? 1 : 0.5 }}>
              Couper pour toute l'équipe
            </button>
          </div>
        ) : (
          <div style={{ background: colors.background.sunken, border: `1px solid ${colors.border.default}`, borderRadius: 10, padding: 12 }}>
            <p style={{ margin: '0 0 10px', color: colors.text.primary, fontSize: 13, fontWeight: 700 }}>
              {confirmer.valeur ? 'Activer' : 'Couper'} « {titre} » pour {modifiables} joueur{modifiables > 1 ? 's' : ''} ?
            </p>
            <p style={{ margin: '0 0 10px', color: colors.text.faint, fontSize: 12, lineHeight: 1.5 }}>{confirmer.valeur ? texteOui : texteNon}</p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
              <button type="button" onClick={() => setConfirmer(null)}
                style={{ minHeight: 40, padding: '8px 16px', borderRadius: 999, border: `1px solid ${colors.border.default}`, background: 'transparent', color: colors.text.secondary, fontWeight: 700, cursor: 'pointer' }}>Annuler</button>
              <button type="button" onClick={() => appliquer(champ, confirmer.valeur)}
                style={{ minHeight: 40, padding: '8px 16px', borderRadius: 999, border: 'none', background: colors.accent.blue, color: colors.accent.onBrand || '#0a0a0a', fontWeight: 800, cursor: 'pointer' }}>Oui, confirmer</button>
            </div>
          </div>
        )}
      </section>
    )
  }

  const categorie = equipes[0] ? labelCategorie(modeles[equipes[0].id].cle) : ''

  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)', zIndex: 300, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 12 }}>
      <div onClick={e => e.stopPropagation()} role="dialog" aria-label="Partage de l'équipe"
        style={{ background: colors.background.sunken, border: `1px solid ${colors.border.default}`, borderRadius: 16, padding: 20, width: '100%', maxWidth: 620, maxHeight: '92vh', overflowY: 'auto', boxSizing: 'border-box' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'flex-start', marginBottom: 10 }}>
          <div>
            <h3 style={{ margin: 0, color: colors.text.primary, fontSize: 19, fontWeight: 800 }}>Partage de toute l'équipe</h3>
            <p style={{ margin: '4px 0 0', color: colors.text.faint, fontSize: 12, lineHeight: 1.5 }}>
              Règle en une fois ce que tu règles joueur par joueur dans chaque fiche. Tu pourras toujours changer un joueur seul ensuite.
            </p>
          </div>
          <button onClick={onClose} aria-label="Fermer" style={{ background: 'none', border: 'none', color: colors.text.faint, fontSize: 26, cursor: 'pointer', lineHeight: 1, minWidth: 40, minHeight: 40 }}>×</button>
        </div>

        {etat === 'chargement' && <p style={{ color: colors.text.faint, fontSize: 13 }}>Chargement…</p>}
        {erreur && <p role="alert" style={{ color: colors.accent.red, fontSize: 13 }}>{erreur}</p>}

        {etat !== 'chargement' && !equipes.length && !erreur && (
          <p style={{ color: colors.text.secondary, fontSize: 13, lineHeight: 1.5 }}>Aucun modèle de fiche publié pour la catégorie de cette équipe : il n'y a rien à partager pour l'instant.</p>
        )}

        {etat !== 'chargement' && equipes.length > 0 && (
          <>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', margin: '8px 0 14px' }}>
              <span style={{ color: colors.text.secondary, fontSize: 12, fontWeight: 700 }}>{categorie} · {equipes.length} joueur{equipes.length > 1 ? 's' : ''}</span>
              {options.map(n => (
                <button key={String(n)} type="button" onClick={() => { setNumero(n); setMessage('') }} disabled={options.length === 1}
                  style={{ minHeight: 38, padding: '7px 14px', borderRadius: 999, fontSize: 13, fontWeight: 700, cursor: options.length === 1 ? 'default' : 'pointer', fontFamily: 'Barlow, sans-serif',
                    background: numeroEff === n ? colors.accent.blue : colors.background.surface, color: numeroEff === n ? (colors.accent.onBrand || '#0a0a0a') : colors.text.secondary,
                    border: `1px solid ${numeroEff === n ? colors.accent.blue : colors.border.default}` }}>
                  {n ? `Évaluation ${n}` : 'Évaluation en cours'}
                </button>
              ))}
            </div>

            {carteReglage('visible_joueur', 'Les joueurs voient mes notes',
              "Chaque joueur verra tes notes, ton commentaire et tes objectifs, une fois que tu auras validé sa fiche. Rien n'est visible avant.",
              "Les joueurs ne verront plus rien de cette évaluation, même une fois terminée.")}
            {carteReglage('autorise_prefill_joueur', "Les joueurs peuvent s'auto-évaluer",
              "Chaque joueur sera prévenu sur son tableau de bord et pourra se noter avant toi, sans voir tes notes. Ses notes s'afficheront à côté des tiennes.",
              "Les joueurs ne pourront plus remplir leur auto-évaluation (ce qu'ils ont déjà rempli est conservé).")}

            {message && <p role="status" style={{ color: colors.accent.success || '#4ade80', fontSize: 13, fontWeight: 700 }}>{message}</p>}
            {etat === 'occupe' && <p style={{ color: colors.text.faint, fontSize: 12 }}>Enregistrement…</p>}
            <p style={{ color: colors.text.faint, fontSize: 11, lineHeight: 1.5, margin: '6px 0 0' }}>
              Les fiches déjà terminées ne sont pas modifiées{terminees ? ` (${terminees} pour cette évaluation)` : ''}.
              Activer un réglage crée une fiche vide (brouillon) pour les joueurs qui n'en ont pas encore.
              {sansFiche > 0 ? ` ${sansFiche} joueur${sansFiche > 1 ? 's' : ''} sans modèle de fiche pour leur catégorie ne sont pas concernés.` : ''}
            </p>
          </>
        )}
      </div>
    </div>
  )
}
