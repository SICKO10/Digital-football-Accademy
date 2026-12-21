// Vue joueur et parent des nouvelles fiches d'évaluation (bloc 9 de PLAN-fiches-evaluation.md).
// Le joueur voit les évaluations et tests TERMINÉS que l'éducateur a rendus visibles, et remplit son
// auto-évaluation quand l'éducateur l'a autorisée (et tant qu'elle n'est pas verrouillée).
// Le parent voit la même chose en lecture seule. Les notes de suivi ne sont jamais lues ici.
// Les droits sont tenus par la base (RLS du bloc 2) : cet écran ne fait que demander.
// S'il n'existe aucune nouvelle évaluation pour ce joueur, on ouvre l'ancienne fiche, inchangée.
import { useState, useEffect, useMemo, useCallback } from 'react'
import { supabase } from '../supabase'
import { useColors } from '../lib/theme'
import FicheEvaluationJoueur from './FicheEvaluationJoueur'
import { labelCategorie } from '../lib/categories'
import { LIBELLE_POSTE } from '../lib/ficheEvaluationPapier'
import { InfoRgpdJoueur, DemandeCorrection, telechargerEvaluations } from './RgpdJoueur'

const ECHELLE = [
  { v: 1, label: 'Non acquis' },
  { v: 2, label: 'En cours' },
  { v: 3, label: 'Acquis' },
]
const ORDRE_PILIERS = ['Tactique', 'Technique', 'Physique', 'Mental']
const COULEUR_PILIER = { Tactique: '#f59e0b', Technique: '#3b82f6', Physique: '#4ade80', Mental: '#a78bfa' }

const fr1 = (x) => (x == null ? '' : (Math.round(x * 10) / 10).toString().replace('.', ','))
const moyenne = (l) => (l.length ? l.reduce((s, x) => s + x, 0) / l.length : null)
const dateFr = (d) => { try { return new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) } catch { return d } }

function critereCorrespondant(c, anciens) {
  return anciens.find(p => c.critere_origine_id === p.id)
    || (c.bibliotheque_critere_id ? anciens.find(p => p.bibliotheque_critere_id === c.bibliotheque_critere_id) : null)
    || anciens.find(p => p.pilier === c.pilier && p.libelle.trim().toLowerCase() === c.libelle.trim().toLowerCase())
    || null
}

export default function MesEvaluationsJoueur({ equipeJoueurId, educateurId, role = 'joueur', readOnly = false, onClose }) {
  const colors = useColors()
  const [etat, setEtat] = useState('chargement') // chargement | ancienne | pret
  const [evals, setEvals] = useState([])
  const [criteres, setCriteres] = useState([]) // tous critères des versions concernées
  const [res, setRes] = useState({}) // evaluation_id -> { 'educateur:critere' | 'joueur:critere' -> ligne }
  const [choisie, setChoisie] = useState(null)
  const [message, setMessage] = useState('')
  const [club, setClub] = useState(null)

  const charger = useCallback(async () => {
    const { data: ev, error } = await supabase.from('evaluations').select('*')
      .eq('equipe_joueur_id', equipeJoueurId).order('date_evaluation', { ascending: false }).order('created_at', { ascending: false })
    if (error) { setMessage('Impossible de charger tes évaluations.'); setEtat('pret'); return }
    const liste = ev || []
    if (!liste.length) { setEtat('ancienne'); return }
    const versionIds = [...new Set(liste.map(e => e.version_id))]
    const [{ data: crit }, { data: rs }] = await Promise.all([
      supabase.from('criteres_evaluation').select('*').in('version_id', versionIds).order('ordre', { ascending: true }),
      supabase.from('evaluation_resultats').select('*').in('evaluation_id', liste.map(e => e.id)),
    ])
    const m = {}
    for (const r of rs || []) { (m[r.evaluation_id] ||= {})[`${r.source}:${r.critere_id}`] = r }
    setEvals(liste); setCriteres(crit || []); setRes(m)
    setChoisie(c => c && liste.some(e => e.id === c) ? c : liste[0].id)
    setEtat('pret')
  }, [equipeJoueurId])

  useEffect(() => { charger() }, [charger])

  const ev = evals.find(e => e.id === choisie) || null
  const clubId = ev?.club_id || null
  useEffect(() => {
    if (!clubId) return undefined
    let annule = false
    supabase.from('profiles_public').select('club, avatar_url, couleur_principale').eq('id', clubId).maybeSingle()
      .then(({ data }) => { if (!annule) setClub(data || null) })
    return () => { annule = true }
  }, [clubId])
  const critDeLaFiche = useMemo(() => (ev ? criteres.filter(c => c.version_id === ev.version_id) : []), [ev, criteres])
  const resEv = (ev && res[ev.id]) || {}
  const resultatsVisibles = !!ev && ev.visible_joueur && ev.statut === 'terminee'
  const peutAuto = !!ev && !readOnly && role === 'joueur' && ev.autorise_prefill_joueur && !ev.verrouillee_joueur

  const enregistrer = async (c, champs) => {
    if (!ev) return
    setMessage('')
    const cle = `joueur:${c.id}`
    const vide = Object.values(champs).every(v => v == null)
    let erreur = null
    if (vide) {
      ;({ error: erreur } = await supabase.from('evaluation_resultats').delete().eq('evaluation_id', ev.id).eq('critere_id', c.id).eq('source', 'joueur'))
    } else {
      ;({ error: erreur } = await supabase.from('evaluation_resultats')
        .upsert({ evaluation_id: ev.id, critere_id: c.id, source: 'joueur', ...champs }, { onConflict: 'evaluation_id,critere_id,source' }))
    }
    if (erreur) { setMessage("Ce n'est pas enregistré : l'évaluation a peut-être été verrouillée par ton éducateur."); return }
    setRes(prev => {
      const copie = { ...prev, [ev.id]: { ...(prev[ev.id] || {}) } }
      if (vide) delete copie[ev.id][cle]; else copie[ev.id][cle] = { ...(copie[ev.id][cle] || {}), ...champs }
      return copie
    })
  }

  // Évaluation précédente de même nature (pour montrer l'évolution)
  const precedente = useMemo(() => {
    if (!ev) return null
    return evals.filter(e => e.nature === ev.nature && e.id !== ev.id && e.statut === 'terminee' && e.visible_joueur
      && (e.date_evaluation < ev.date_evaluation || (e.date_evaluation === ev.date_evaluation && e.created_at < ev.created_at)))
      .sort((a, b) => (b.date_evaluation + b.created_at).localeCompare(a.date_evaluation + a.created_at))[0] || null
  }, [ev, evals])

  if (etat === 'ancienne') {
    return <FicheEvaluationJoueur equipeJoueurId={equipeJoueurId} educateurId={educateurId} role={role === 'parent' ? 'joueur' : role} readOnly={readOnly} onClose={onClose} />
  }

  const OK = colors.accent.success || '#4ade80'
  const NIV = { 1: colors.accent.red, 2: colors.accent.amber, 3: OK }
  const accent = /^#[0-9a-fA-F]{6}$/.test(club?.couleur_principale || '') ? club.couleur_principale : colors.accent.blue
  const surface = colors.background.surface
  const fine = `1px solid ${colors.border.subtle}`
  const carte = { background: surface, border: fine, borderRadius: 16, padding: 16, marginBottom: 12 }
  const libelleEval = (e) => e.nature === 'tests' ? `Tests du ${dateFr(e.date_evaluation)}` : (e.numero ? `Évaluation ${e.numero}` : 'Évaluation') + ` · ${dateFr(e.date_evaluation)}`
  const titreSection = { margin: 0, fontSize: 12, fontWeight: 800, textTransform: 'uppercase', letterSpacing: 1.4 }

  const notes = critDeLaFiche.filter(c => c.type === 'note' && (!c.poste || resEv[`educateur:${c.id}`] || resEv[`joueur:${c.id}`]))
  const piliers = [...new Set(notes.map(c => c.pilier))].sort((a, b) => {
    const ia = ORDRE_PILIERS.indexOf(a), ib = ORDRE_PILIERS.indexOf(b)
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib)
  })
  const tests = critDeLaFiche.filter(c => c.type === 'test')
  const ouiNon = critDeLaFiche.filter(c => c.type === 'oui_non')
  const moyPilier = (p, source) => moyenne(notes.filter(c => c.pilier === p).map(c => resEv[`${source}:${c.id}`]?.note).filter(n => n != null))
  const nomJoueur = ev?.joueur_nom || ''
  const initiales = (club?.club || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(m => m[0]).join('').toUpperCase()

  // Trois segments : lecture seule (note de l'éducateur ou du joueur)
  const segments = (note, couleur) => (
    <span style={{ display: 'inline-flex', gap: 3 }} aria-hidden="true">
      {[1, 2, 3].map(i => <span key={i} style={{ width: 22, height: 6, borderRadius: 3, background: note >= i ? couleur : colors.border.default, opacity: note >= i ? 1 : 0.5 }} />)}
    </span>
  )
  const puce = (texte, plein) => (
    <span key={texte} style={{ fontSize: 11, fontWeight: 700, padding: '4px 10px', borderRadius: 999, background: plein ? accent : surface, color: plein ? (colors.accent.onBrand || '#0a0a0a') : colors.text.secondary, border: plein ? `1px solid ${accent}` : fine, whiteSpace: 'nowrap' }}>{texte}</span>
  )
  const jauge = (valeur, couleur, taille = 6) => (
    <span style={{ display: 'block', height: taille, borderRadius: taille, background: colors.border.subtle, overflow: 'hidden' }}>
      <span style={{ display: 'block', height: '100%', width: `${Math.max(0, Math.min(1, (valeur || 0) / 3)) * 100}%`, background: couleur, borderRadius: taille }} />
    </span>
  )

  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)', zIndex: 300, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 12 }}>
      <div onClick={e => e.stopPropagation()} role="dialog" aria-label="Mes évaluations"
        style={{ background: colors.background.sunken, border: `1px solid ${colors.border.default}`, borderRadius: 20, width: '100%', maxWidth: 720, maxHeight: '92vh', overflowY: 'auto', boxSizing: 'border-box' }}>

        {/* En-tête nominatif aux couleurs du club */}
        <div style={{ position: 'relative', padding: '20px 20px 18px', background: `linear-gradient(135deg, ${accent}2e 0%, ${accent}0f 60%, transparent 100%)`, borderBottom: fine, borderTop: `4px solid ${accent}`, borderRadius: '20px 20px 0 0' }}>
          <button onClick={onClose} aria-label="Fermer" style={{ position: 'absolute', top: 10, right: 10, background: 'none', border: 'none', color: colors.text.faint, fontSize: 26, cursor: 'pointer', lineHeight: 1, minWidth: 40, minHeight: 40 }}>×</button>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, paddingRight: 36 }}>
            <div style={{ width: 64, height: 64, flexShrink: 0, borderRadius: '50%', background: '#fff', border: `2px solid ${accent}`, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
              {club?.avatar_url
                ? <img src={club.avatar_url} alt={club.club || 'Club'} style={{ width: '82%', height: '82%', objectFit: 'contain' }} />
                : <span style={{ fontWeight: 800, fontSize: 20, color: '#0f172a' }}>{initiales}</span>}
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ color: accent, fontSize: 11, fontWeight: 800, letterSpacing: 1.6, textTransform: 'uppercase' }}>{club?.club || 'Fiche d\'évaluation'}</div>
              <h3 style={{ color: colors.text.primary, margin: '2px 0 0', fontSize: 22, fontWeight: 800, lineHeight: 1.15, wordBreak: 'break-word' }}>
                {nomJoueur || (role === 'joueur' ? 'Mes évaluations' : 'Évaluations du joueur')}
              </h3>
              <div style={{ color: colors.text.secondary, fontSize: 13, marginTop: 2 }}>Fiche d'évaluation{ev?.saison ? ` · Saison ${ev.saison.replace('-', '/')}` : ''}</div>
            </div>
          </div>
          {ev && (
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 14 }}>
              {ev.categorie_cle && puce(labelCategorie(ev.categorie_cle), true)}
              {ev.poste && puce(LIBELLE_POSTE[ev.poste] || ev.poste)}
              {puce(ev.nature === 'tests' ? 'Séance de tests' : (ev.numero ? `Évaluation ${ev.numero}` : 'Évaluation'))}
              {puce(dateFr(ev.date_evaluation))}
            </div>
          )}
        </div>

        <div style={{ padding: 18 }}>
          {etat === 'chargement' && <p style={{ color: colors.text.faint, fontSize: 13 }}>Chargement...</p>}
          {message && <p role="alert" style={{ color: colors.accent.red, fontSize: 13 }}>{message}</p>}

          {etat === 'pret' && <InfoRgpdJoueur role={role} />}

          {etat === 'pret' && evals.length > 1 && (
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', margin: '0 0 14px' }}>
              {evals.map(e => (
                <button key={e.id} onClick={() => setChoisie(e.id)} style={{
                  padding: '8px 14px', borderRadius: 999, cursor: 'pointer', fontSize: 12, fontWeight: 700, fontFamily: 'Barlow, sans-serif', minHeight: 38,
                  background: choisie === e.id ? accent : surface,
                  color: choisie === e.id ? (colors.accent.onBrand || '#0a0a0a') : colors.text.secondary,
                  border: `1px solid ${choisie === e.id ? accent : colors.border.default}`,
                }}>{libelleEval(e)}</button>
              ))}
            </div>
          )}

          {etat === 'pret' && ev && (
            <>
              {!resultatsVisibles && (
                <div style={{ ...carte, borderColor: colors.accent.amber, background: colors.accent.amber + '12' }}>
                  <p style={{ margin: 0, color: colors.text.primary, fontSize: 13, lineHeight: 1.55 }}>
                    <strong>{ev.statut !== 'terminee' ? "Évaluation en cours de préparation." : "Résultats non partagés."}</strong>{' '}
                    {ev.statut !== 'terminee'
                      ? "Ton éducateur n'a pas encore terminé cette évaluation."
                      : "Ton éducateur n'a pas rendu les résultats visibles."}
                    {peutAuto ? ' Tu peux remplir ton auto-évaluation ci-dessous : il la verra à côté de sa note.' : ''}
                  </p>
                </div>
              )}
              {ev.verrouillee_joueur && ev.autorise_prefill_joueur && (
                <p style={{ color: colors.text.faint, fontSize: 12, margin: '0 0 12px' }}>Ton auto-évaluation est verrouillée par ton éducateur.</p>
              )}

              {/* Vue d'ensemble : une carte par pilier */}
              {ev.nature === 'evaluation' && piliers.length > 0 && (resultatsVisibles || peutAuto || piliers.some(p => moyPilier(p, 'joueur') != null)) && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 10, marginBottom: 14 }}>
                  {piliers.map(p => {
                    const couleur = COULEUR_PILIER[p] || accent
                    const mEdu = resultatsVisibles ? moyPilier(p, 'educateur') : null
                    const mMoi = moyPilier(p, 'joueur')
                    const principal = mEdu ?? mMoi
                    return (
                      <div key={p} style={{ background: surface, border: fine, borderRadius: 14, padding: '12px 14px', borderTop: `3px solid ${couleur}` }}>
                        <div style={{ ...titreSection, color: couleur }}>{p}</div>
                        <div style={{ color: colors.text.primary, fontSize: 24, fontWeight: 800, margin: '6px 0 6px', lineHeight: 1 }}>
                          {principal != null ? fr1(principal) : '–'}<span style={{ fontSize: 13, color: colors.text.faint, fontWeight: 600 }}> / 3</span>
                        </div>
                        {jauge(principal, couleur)}
                        {mEdu != null && mMoi != null && <div style={{ fontSize: 11, color: colors.text.faint, marginTop: 6 }}>Moi : {fr1(mMoi)} / 3</div>}
                        {mEdu == null && mMoi != null && <div style={{ fontSize: 11, color: colors.text.faint, marginTop: 6 }}>Mon auto-évaluation</div>}
                      </div>
                    )
                  })}
                </div>
              )}

              {resultatsVisibles && (ev.objectif_personnel || ev.objectif_collectif || ev.commentaire) && (
                <div style={{ ...carte, borderLeft: `4px solid ${accent}` }}>
                  {ev.commentaire && (
                    <>
                      <h4 style={{ ...titreSection, color: accent, marginBottom: 6 }}>Le mot de ton éducateur</h4>
                      <p style={{ margin: '0 0 12px', color: colors.text.primary, fontSize: 14, lineHeight: 1.6 }}>{ev.commentaire}</p>
                    </>
                  )}
                  {(ev.objectif_personnel || ev.objectif_collectif) && (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 10 }}>
                      {ev.objectif_personnel && (
                        <div style={{ background: colors.background.sunken, borderRadius: 10, padding: '10px 12px' }}>
                          <div style={{ ...titreSection, color: colors.text.faint, fontSize: 11 }}>Ton objectif</div>
                          <div style={{ color: colors.text.primary, fontSize: 13, marginTop: 4, lineHeight: 1.5 }}>{ev.objectif_personnel}</div>
                        </div>
                      )}
                      {ev.objectif_collectif && (
                        <div style={{ background: colors.background.sunken, borderRadius: 10, padding: '10px 12px' }}>
                          <div style={{ ...titreSection, color: colors.text.faint, fontSize: 11 }}>Objectif collectif</div>
                          <div style={{ color: colors.text.primary, fontSize: 13, marginTop: 4, lineHeight: 1.5 }}>{ev.objectif_collectif}</div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Critères rangés par catégorie */}
              {ev.nature === 'evaluation' && piliers.map(p => {
                const lignes = notes.filter(c => c.pilier === p)
                const couleur = COULEUR_PILIER[p] || accent
                const mEdu = resultatsVisibles ? moyPilier(p, 'educateur') : null
                return (
                  <section key={p} style={{ ...carte, padding: 0, overflow: 'hidden' }}>
                    <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '12px 16px', background: couleur + '1a', borderBottom: fine }}>
                      <h4 style={{ ...titreSection, color: couleur, fontSize: 13 }}>{p}</h4>
                      <span style={{ color: colors.text.faint, fontSize: 12 }}>{lignes.length} critère{lignes.length > 1 ? 's' : ''}{mEdu != null ? ` · moyenne ${fr1(mEdu)} / 3` : ''}</span>
                    </header>
                    {lignes.map((c, i) => {
                      const rEdu = resultatsVisibles ? resEv[`educateur:${c.id}`] : null
                      const rMoi = resEv[`joueur:${c.id}`]
                      const ecart = rEdu?.note != null && rMoi?.note != null && Math.abs(rEdu.note - rMoi.note) >= 2
                      return (
                        <div key={c.id} style={{ padding: '12px 16px', borderTop: i ? fine : 'none' }}>
                          <div style={{ color: colors.text.primary, fontSize: 15, fontWeight: 700 }}>{c.libelle}</div>
                          {c.acquis_quand && <div style={{ color: colors.text.faint, fontSize: 12, margin: '2px 0 0', lineHeight: 1.45 }}>Acquis quand : {c.acquis_quand}</div>}
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 10 }}>
                            {resultatsVisibles && (
                              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                                <span style={{ width: 70, fontSize: 11, fontWeight: 800, textTransform: 'uppercase', letterSpacing: 1, color: colors.text.faint }}>Éducateur</span>
                                {rEdu?.note
                                  ? <>{segments(rEdu.note, NIV[rEdu.note])}<span style={{ fontSize: 13, fontWeight: 700, color: NIV[rEdu.note] }}>{ECHELLE[rEdu.note - 1].label}</span></>
                                  : <span style={{ fontSize: 13, color: colors.text.faint }}>Pas noté</span>}
                              </div>
                            )}
                            {peutAuto ? (
                              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                                <span style={{ width: 70, fontSize: 11, fontWeight: 800, textTransform: 'uppercase', letterSpacing: 1, color: colors.text.faint }}>Moi</span>
                                <span style={{ display: 'inline-flex', gap: 6, flexWrap: 'wrap' }}>
                                  {ECHELLE.map(o => {
                                    const actif = rMoi?.note === o.v
                                    return (
                                      <button key={o.v} onClick={() => enregistrer(c, { note: actif ? null : o.v })} aria-pressed={actif}
                                        style={{
                                          padding: '8px 14px', minHeight: 40, borderRadius: 999, cursor: 'pointer', fontSize: 13, fontWeight: 700, fontFamily: 'Barlow, sans-serif',
                                          background: actif ? NIV[o.v] : 'transparent',
                                          color: actif ? '#0a0a0a' : colors.text.secondary,
                                          border: `1.5px solid ${actif ? NIV[o.v] : colors.border.default}`,
                                        }}>{o.label}</button>
                                    )
                                  })}
                                </span>
                              </div>
                            ) : rMoi?.note ? (
                              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                                <span style={{ width: 70, fontSize: 11, fontWeight: 800, textTransform: 'uppercase', letterSpacing: 1, color: colors.text.faint }}>Moi</span>
                                {segments(rMoi.note, NIV[rMoi.note])}<span style={{ fontSize: 13, fontWeight: 700, color: colors.text.secondary }}>{ECHELLE[rMoi.note - 1].label}</span>
                              </div>
                            ) : null}
                            {ecart && <div style={{ fontSize: 12, fontWeight: 700, color: colors.accent.amber }}>Gros écart avec ton éducateur : à en discuter avec lui.</div>}
                          </div>
                        </div>
                      )
                    })}
                  </section>
                )
              })}

              {(resultatsVisibles || peutAuto) && tests.length > 0 && (
                <section style={{ ...carte, padding: 0, overflow: 'hidden' }}>
                  <header style={{ padding: '12px 16px', background: accent + '1a', borderBottom: fine }}>
                    <h4 style={{ ...titreSection, color: accent, fontSize: 13 }}>Tests</h4>
                  </header>
                  {tests.map((c, i) => {
                    const r = resultatsVisibles ? resEv[`educateur:${c.id}`] : null
                    const rMoi = resEv[`joueur:${c.id}`]
                    const cPrec = precedente ? critereCorrespondant(c, criteres.filter(x => x.version_id === precedente.version_id && x.type === 'test')) : null
                    const rPrec = cPrec ? res[precedente.id]?.[`educateur:${cPrec.id}`] : null
                    const delta = r?.valeur != null && rPrec?.valeur != null ? r.valeur - rPrec.valeur : null
                    const bon = delta == null ? null : (c.sens === 'plus_bas' ? delta < 0 : delta > 0)
                    return (
                      <div key={c.id} style={{ padding: '12px 16px', borderTop: i ? fine : 'none', display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                        <div>
                          <div style={{ color: colors.text.primary, fontSize: 15, fontWeight: 700 }}>{c.libelle}</div>
                          {resultatsVisibles && c.objectif != null && <div style={{ color: colors.text.faint, fontSize: 12 }}>Objectif : {fr1(c.objectif)} {c.unite || ''}</div>}
                        </div>
                        <div style={{ display: 'inline-flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
                          {resultatsVisibles && (
                            <span style={{ display: 'inline-flex', alignItems: 'baseline', gap: 8 }}>
                              {r?.valeur != null
                                ? <span style={{ color: colors.text.primary, fontSize: 20, fontWeight: 800 }}>{fr1(r.valeur)}<span style={{ fontSize: 12, color: colors.text.faint, fontWeight: 600 }}> {c.unite || ''}</span></span>
                                : <span style={{ fontSize: 13, color: colors.text.faint }}>Pas mesuré</span>}
                              {delta != null && Math.abs(delta) > 0.0001 && (
                                <span style={{ fontSize: 12, fontWeight: 800, color: bon ? OK : colors.accent.red }}>{delta > 0 ? '▲' : '▼'} {fr1(Math.abs(delta))}</span>
                              )}
                            </span>
                          )}
                          {peutAuto ? (
                            <label style={{ display: 'inline-flex', gap: 6, alignItems: 'center', fontSize: 12, color: colors.text.secondary }}>
                              Ma mesure
                              <input type="text" inputMode="decimal" defaultValue={rMoi?.valeur != null ? fr1(rMoi.valeur) : ''}
                                onBlur={e => {
                                  const t = e.target.value.trim().replace(',', '.')
                                  const n = t === '' ? null : Number(t)
                                  if (t !== '' && (!Number.isFinite(n) || n < 0)) { setMessage('Entre un nombre positif.'); return }
                                  if ((n ?? null) !== (rMoi?.valeur ?? null)) enregistrer(c, { valeur: n })
                                }}
                                style={{ width: 80, background: colors.background.raised, border: `1px solid ${colors.border.default}`, borderRadius: 10, padding: '8px 10px', color: colors.text.primary, fontSize: 14, minHeight: 40, boxSizing: 'border-box' }} />
                              {c.unite}
                            </label>
                          ) : (rMoi?.valeur != null ? <span style={{ fontSize: 13, color: colors.text.secondary }}>Moi : <strong style={{ color: colors.text.primary }}>{fr1(rMoi.valeur)} {c.unite || ''}</strong></span> : null)}
                        </div>
                      </div>
                    )
                  })}
                </section>
              )}

              {resultatsVisibles && ouiNon.length > 0 && ev.nature === 'evaluation' && (
                <section style={{ ...carte, padding: 0, overflow: 'hidden' }}>
                  <header style={{ padding: '12px 16px', background: accent + '1a', borderBottom: fine }}>
                    <h4 style={{ ...titreSection, color: accent, fontSize: 13 }}>Points de suivi</h4>
                  </header>
                  {ouiNon.map((c, i) => {
                    const r = resEv[`educateur:${c.id}`]
                    const v = r?.oui_non
                    return (
                      <div key={c.id} style={{ padding: '12px 16px', borderTop: i ? fine : 'none', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, fontSize: 14 }}>
                        <span style={{ color: colors.text.primary, fontWeight: 600 }}>{c.libelle}</span>
                        <span style={{ fontSize: 12, fontWeight: 800, padding: '4px 12px', borderRadius: 999, background: v == null ? 'transparent' : (v ? OK + '26' : colors.accent.red + '22'), color: v == null ? colors.text.faint : (v ? OK : colors.accent.red) }}>
                          {v == null ? '—' : (v ? 'Oui' : 'Non')}
                        </span>
                      </div>
                    )
                  })}
                </section>
              )}

              {resultatsVisibles && ev.nature === 'evaluation' && !piliers.length && !tests.length && (
                <p style={{ color: colors.text.faint, fontSize: 13 }}>Cette évaluation ne contient pas encore de critère noté.</p>
              )}

              {resultatsVisibles && <DemandeCorrection key={ev.id} cible={{ evaluation_id: ev.id }} role={role} libelle={libelleEval(ev)} />}
            </>
          )}

          {etat === 'pret' && evals.some(e => e.visible_joueur && e.statut === 'terminee') && (
            <div style={{ marginTop: 14 }}>
              <button onClick={() => { const n = telechargerEvaluations({ evals, criteres, res }); setMessage(n ? '' : "Aucune évaluation visible à télécharger.") }}
                style={{ padding: '8px 16px', minHeight: 40, borderRadius: 999, cursor: 'pointer', fontSize: 12, fontWeight: 700, fontFamily: 'Barlow, sans-serif', background: 'transparent', color: colors.text.secondary, border: `1px solid ${colors.border.default}` }}>
                Télécharger {role === 'joueur' ? 'mes évaluations' : 'les évaluations'}
              </button>
              <p style={{ color: colors.text.ghost, fontSize: 11, margin: '6px 0 0', lineHeight: 1.5 }}>Un fichier avec toutes les évaluations, tests et auto-évaluations qui {role === 'joueur' ? 'te' : 'vous'} sont visibles. Pour recevoir aussi les notes de l'éducateur, faites la demande à {role === 'joueur' ? 'ton' : 'votre'} club.</p>
            </div>
          )}
          <p style={{ color: colors.text.ghost, fontSize: 11, margin: '14px 0 0', lineHeight: 1.5 }}>
            Ces informations sont visibles par toi{role === 'joueur' ? ', par tes parents si tu les as invités,' : ' et par le joueur'} et par le club. Les notes de travail de l'éducateur ne sont jamais affichées ici. Pour toute autre question sur tes données, parles-en à ton club.
          </p>
        </div>
      </div>
    </div>
  )
}
