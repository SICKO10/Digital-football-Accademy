// Fiche d'évaluation imprimable (bloc 13 de PLAN-fiches-evaluation.md).
// Deux usages, un seul bouton :
//   mode « modele » : fiche vierge d'une catégorie (club ou éducateur) ;
//   mode « joueur » : fiche d'un joueur, vierge ou remplie.
// Le tableau d'équipe a été retiré le 2026-11-30 (demande de Kevin).
// L'éducateur ou le club décoche les critères à ne pas imprimer (impression seulement, le modèle ne change pas).
// Deux sorties : « Aperçu » (la fiche s'affiche à l'écran, comme sur papier) et « Imprimer / PDF » ;
// pour imprimer, la fiche est montée dans <body> (portail #eval-print) ; index.css cache le reste.
// Papier blanc, couleurs fixes. Jamais imprimées : les notes de suivi (privées ou staff) et l'auto-évaluation du joueur.
import { useState, useEffect, useMemo } from 'react'
import { createPortal } from 'react-dom'
import { Printer, Eye } from 'lucide-react'
import { supabase } from '../supabase'
import { useColors } from '../lib/theme'
import { saisonActuelle } from '../lib/saison'
import { labelCategorie } from '../lib/categories'
import {
  ECHELLE, COULEUR_PILIER, LIBELLE_POSTE, fr1, grouperCriteres, libellePeriode,
} from '../lib/ficheEvaluationPapier'

const AVERTISSEMENT = 'Document confidentiel. Ne pas remettre au joueur ou à sa famille sans l\'accord du club.'

const moyenne = (l) => (l.length ? l.reduce((s, x) => s + x, 0) / l.length : null)
const couleurPilier = (nom) => COULEUR_PILIER[nom] || '#475569'

// ── Fiche d'un joueur (A4 portrait) ─────────────────────────────────────────
const HEX = /^#[0-9a-fA-F]{6}$/
const NIVEAU = { 1: '#dc2626', 2: '#d97706', 3: '#16a34a' }

function EnTete({ club, kicker, titre, sous, pastilles = [] }) {
  const c1 = HEX.test(club?.couleur_principale || '') ? club.couleur_principale : '#1a3a6e'
  const initiales = (club?.club || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(m => m[0]).join('').toUpperCase()
  return (
    <header className="ev-entete" style={{ borderTopColor: c1, background: `linear-gradient(135deg, ${c1}2e 0%, ${c1}0f 60%, #ffffff 100%)` }}>
      <span className="ev-logo" style={{ borderColor: c1 }}>
        {club?.avatar_url
          ? <img src={club.avatar_url} alt="" crossOrigin="anonymous" />
          : <b>{initiales}</b>}
      </span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="ev-kicker" style={{ color: c1 }}>{club?.club || kicker}</div>
        <div className="ev-titre">{titre}</div>
        <div className="ev-sous">{kicker}{sous ? ` · ${sous}` : ''}</div>
        {pastilles.length > 0 && (
          <div className="ev-pastilles">
            {pastilles.map((t, i) => <span key={t} className={'ev-pastille' + (i === 0 ? ' ev-pastille-pleine' : '')} style={i === 0 ? { background: c1, borderColor: c1 } : null}>{t}</span>)}
          </div>
        )}
      </div>
    </header>
  )
}

function Case({ plein, children }) {
  return <span className={'ev-case' + (plein ? ' ev-case-pleine' : '')}>{children}</span>
}

function ControleCritere({ c, r, rempli }) {
  if (c.type === 'note') {
    const val = rempli ? r?.note : null
    if (val) {
      return (
        <span className="ev-controle ev-segments">
          <span className="ev-barres">{[1, 2, 3].map(i => <span key={i} style={{ background: val >= i ? NIVEAU[val] : '#e5e7eb' }} />)}</span>
          <b style={{ color: NIVEAU[val] }}>{ECHELLE[val - 1].label}</b>
        </span>
      )
    }
    return (
      <span className="ev-controle">
        {ECHELLE.map(e => <Case key={e.v} plein={val === e.v}>{e.v}</Case>)}
      </span>
    )
  }
  if (c.type === 'oui_non') {
    const val = rempli ? r?.oui_non : null
    return (
      <span className="ev-controle">
        <span className="ev-oui-non"><Case plein={val === true} />Oui</span>
        <span className="ev-oui-non"><Case plein={val === false} />Non</span>
      </span>
    )
  }
  if (c.type === 'test') {
    const val = rempli ? r?.valeur : null
    return (
      <span className="ev-controle ev-test">
        {val != null ? <strong>{fr1(Number(val))}</strong> : <span className="ev-trait" />}
        <span>{c.unite}</span>
        {c.objectif != null && <span className="ev-objectif">objectif {fr1(Number(c.objectif))}</span>}
      </span>
    )
  }
  return null
}

const Zone = ({ titre, texte, rempli, lignes = 2 }) => (
  <div className="ev-zone">
    <span className="ev-zone-titre">{titre}</span>
    {rempli && texte
      ? <p className="ev-texte">{texte}</p>
      : <div className="ev-lignes">{Array.from({ length: lignes }, (_, i) => <span key={i} />)}</div>}
  </div>
)

export function FicheJoueurPapier({ club, entete, groupes, resultats, rempli, evaluation }) {
  const dateEval = rempli && evaluation?.date_evaluation ? new Date(evaluation.date_evaluation + 'T12:00:00').toLocaleDateString('fr-FR') : ''
  const champs = [
    ['Joueur', '', 'ev-champ-large'],
    ['Poste', entete.poste || ''],
    ['N°', entete.numero || ''],
    ['Date', ''],
    ['Période', entete.periode || ''],
    ['Évaluateur', ''],
  ]
  const pastilles = rempli ? [entete.poste, entete.numero ? `N° ${entete.numero}` : '', entete.periode, dateEval].filter(Boolean) : []
  const apercuPiliers = rempli ? groupes.map(g => {
    const notes = g.criteres.filter(c => c.type === 'note' && resultats[c.id]?.note != null).map(c => resultats[c.id].note)
    return { nom: g.nom, moy: moyenne(notes) }
  }).filter(x => x.moy != null) : []
  return (
    <div className="ev-doc ev-portrait">
      <EnTete club={club} kicker="Fiche d'évaluation" titre={entete.titre} sous={entete.sous} pastilles={pastilles} />
      {!rempli && (
        <div className="ev-identite">
          {champs.map(([nom, valeur, classe]) => (
            <div key={nom} className={'ev-champ ' + (classe || '')}><span>{nom}</span><b>{valeur}</b></div>
          ))}
        </div>
      )}
      {apercuPiliers.length > 0 && (
        <div className="ev-synthese">
          {apercuPiliers.map(x => (
            <div key={x.nom} className="ev-synthese-carte" style={{ borderTopColor: couleurPilier(x.nom) }}>
              <span className="ev-synthese-nom" style={{ color: couleurPilier(x.nom) }}>{x.nom}</span>
              <span className="ev-synthese-val">{fr1(x.moy)}<small> / 3</small></span>
              <span className="ev-synthese-jauge"><i style={{ width: `${(x.moy / 3) * 100}%`, background: couleurPilier(x.nom) }} /></span>
            </div>
          ))}
        </div>
      )}
      <div className="ev-legende">
        <span className="ev-legende-titre">Échelle</span>
        {ECHELLE.map(e => <span key={e.v} className="ev-puce"><b>{e.v}</b>{e.label}</span>)}
        {rempli && evaluation?.statut !== 'terminee' && <span className="ev-brouillon">Brouillon, évaluation non terminée</span>}
      </div>
      {groupes.map(g => {
        const notes = g.criteres.filter(c => c.type === 'note' && rempli && resultats[c.id]?.note != null).map(c => resultats[c.id].note)
        const moy = moyenne(notes)
        const couleur = couleurPilier(g.nom)
        return (
          <section key={g.nom} className="ev-pilier" style={{ borderColor: couleur }}>
            <h4 style={{ background: `${couleur}1f`, color: couleur, borderColor: couleur }}>
              <span>{g.nom}</span>
              {moy != null && <span className="ev-moyenne" style={{ background: couleur }}>moyenne {fr1(moy)} / 3</span>}
            </h4>
            {g.criteres.map(c => (
              <div key={c.id} className={'ev-ligne' + (c.type === 'commentaire' ? ' ev-ligne-texte' : '')}>
                <div className="ev-ligne-haut">
                  <span className="ev-libelle">
                    {c.libelle}
                    {c.poste && <i>{LIBELLE_POSTE[c.poste]}</i>}
                    {c.acquis_quand && c.type === 'note' && <small>Acquis quand : {c.acquis_quand}</small>}
                  </span>
                  <ControleCritere c={c} r={resultats[c.id]} rempli={rempli} />
                </div>
                {c.type === 'commentaire' && (
                  rempli && resultats[c.id]?.texte
                    ? <p className="ev-texte">{resultats[c.id].texte}</p>
                    : <div className="ev-lignes"><span /><span /></div>
                )}
              </div>
            ))}
          </section>
        )
      })}
      <section className="ev-bas">
        <Zone titre="Objectif personnel" texte={evaluation?.objectif_personnel} rempli={rempli} />
        <Zone titre="Objectif collectif" texte={evaluation?.objectif_collectif} rempli={rempli} />
        <Zone titre="Commentaire général" texte={evaluation?.commentaire} rempli={rempli} lignes={3} />
      </section>
      <div className="ev-pied">
        <span>{rempli ? AVERTISSEMENT : ''}</span>
        <span>Digital Football</span>
      </div>
    </div>
  )
}

// ── Bouton + fenêtre d'options ──────────────────────────────────────────────
export default function BoutonImprimerEvaluation({
  mode, educateurId, cadre = null, equipeJoueurId = null, joueurNom = '', poste = null, numero = null,
  libelle = 'Imprimer la fiche', style = {},
}) {
  const colors = useColors()
  const saison = saisonActuelle()
  const [ouvert, setOuvert] = useState(false)
  const [base, setBase] = useState(cadre) // { modele, version, criteres, categorieCle, params }
  const [club, setClub] = useState(null)
  const [evals, setEvals] = useState(null)
  const [type, setType] = useState('vierge')
  const [choixEval, setChoixEval] = useState('') // joueur : id d'évaluation
  const [masques, setMasques] = useState(() => new Set())
  const [erreur, setErreur] = useState('')
  const [occupe, setOccupe] = useState(false)
  const [impression, setImpression] = useState(null)
  const [apercu, setApercu] = useState(null)
  const nb = base?.params?.nb_evaluations_saison || null
  // Aperçu : l'A4 mesure 794 px de large ; réduit pour tenir sur un téléphone.
  const [largeur, setLargeur] = useState(() => (typeof window === 'undefined' ? 1200 : window.innerWidth))
  useEffect(() => { const f = () => setLargeur(window.innerWidth); window.addEventListener('resize', f); return () => window.removeEventListener('resize', f) }, [])
  const zoomApercu = Math.min(1.15, Math.max(0.4, (largeur - 20) / 794))

  // Chargement à l'ouverture seulement : modèle (équipe), identité du club, évaluations (version remplie)
  useEffect(() => {
    if (!ouvert) return
    let annule = false
    ;(async () => {
      try {
        const b = cadre
        if (annule) return
        setBase(b)
        const idClub = b?.modele?.club_id || educateurId
        const [{ data: profil }, rEvals] = await Promise.all([
          idClub ? supabase.from('profiles').select('club, avatar_url, couleur_principale, couleur_secondaire').eq('id', idClub).maybeSingle() : { data: null },
          mode === 'modele' ? { data: [] }
            : supabase.from('evaluations')
              .select('id, equipe_joueur_id, numero, saison, statut, date_evaluation, version_id, objectif_personnel, objectif_collectif, commentaire, created_at, evaluation_resultats(critere_id, source, note, valeur, oui_non, texte)')
              .in('equipe_joueur_id', [equipeJoueurId]).eq('nature', 'evaluation').order('created_at', { ascending: false }),
        ])
        if (annule) return
        setClub(profil || null)
        const liste = (rEvals.data || []).map(({ evaluation_resultats: rs, ...e }) => ({ ...e, resultats: (rs || []).filter(r => r.source === 'educateur') }))
        setEvals(liste)
        setChoixEval(liste[0]?.id || '')
      } catch (e) {
        console.error('[ImprimerEvaluation]', e)
        if (!annule) setErreur("Impossible de préparer l'impression. Vérifie ta connexion et réessaie.")
      }
    })()
    return () => { annule = true }
  }, [ouvert]) // eslint-disable-line react-hooks/exhaustive-deps

  // Évaluation choisie (mode joueur) et critères de sa version (peut différer de la version publiée)
  const evalJoueur = mode === 'joueur' && type === 'remplie' ? (evals || []).find(e => e.id === choixEval) || null : null
  const [criteresAutreVersion, setCriteresAutreVersion] = useState(null) // { versionId, criteres }
  useEffect(() => {
    if (!evalJoueur || !base || evalJoueur.version_id === base.version.id) return
    if (criteresAutreVersion?.versionId === evalJoueur.version_id) return
    let annule = false
    supabase.from('criteres_evaluation').select('*').eq('version_id', evalJoueur.version_id).order('ordre', { ascending: true })
      .then(({ data }) => { if (!annule) setCriteresAutreVersion({ versionId: evalJoueur.version_id, criteres: data || [] }) })
    return () => { annule = true }
  }, [evalJoueur?.id, base?.version?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const criteresListe = useMemo(() => {
    if (!base) return []
    if (evalJoueur && evalJoueur.version_id !== base.version.id) return criteresAutreVersion?.versionId === evalJoueur.version_id ? criteresAutreVersion.criteres : []
    return base.criteres
  }, [base, evalJoueur, criteresAutreVersion])
  const groupesChoix = useMemo(() => grouperCriteres(criteresListe, mode === 'joueur' ? poste : null), [criteresListe, mode, poste])

  const basculer = (id) => setMasques(prev => { const s = new Set(prev); if (s.has(id)) s.delete(id); else s.add(id); return s })
  const basculerPilier = (g) => setMasques(prev => {
    const s = new Set(prev)
    const tousMasques = g.criteres.every(c => s.has(c.id))
    g.criteres.forEach(c => { if (tousMasques) s.delete(c.id); else s.add(c.id) })
    return s
  })
  const nbImprimes = groupesChoix.reduce((t, g) => t + g.criteres.filter(c => !masques.has(c.id)).length, 0)

  const preparer = async () => {
    setErreur('')
    if (nbImprimes === 0) { setErreur('Coche au moins un critère à imprimer.'); return }
    setOccupe(true)
    try {
      const rempli = type === 'remplie'
      const c = { club, rempli }
      const sousBase = [base.categorieCle ? labelCategorie(base.categorieCle) : null, `Saison ${saison}`, `${base.modele.nom} (version ${base.version.numero})`]
      if (mode === 'modele') {
        c.type = 'fiche'
        c.entete = { titre: base.modele.nom, sous: sousBase.join(' · '), joueurNom: '', poste: '', numero: '', periode: '' }
        c.groupes = grouperCriteres(base.criteres, null, masques)
        c.resultats = {}
        c.evaluation = null
      } else if (mode === 'joueur') {
        const ev = rempli ? evalJoueur : null
        if (rempli && !ev) throw new Error('aucune évaluation')
        const versionFiche = ev && ev.version_id !== base.version.id ? null : base.version
        c.type = 'fiche'
        c.entete = {
          titre: rempli ? joueurNom : "Fiche d'évaluation",
          sous: [base.categorieCle ? labelCategorie(base.categorieCle) : null, ev ? `Saison ${ev.saison}` : `Saison ${saison}`, versionFiche ? `${base.modele.nom} (version ${versionFiche.numero})` : base.modele.nom].filter(Boolean).join(' · '),
          joueurNom, poste: rempli && poste ? LIBELLE_POSTE[poste] : '', numero: rempli ? (numero || '') : '',
          periode: ev ? libellePeriode(ev.numero, nb) : '',
        }
        c.groupes = grouperCriteres(criteresListe, poste, masques)
        c.resultats = {}
        ;(ev?.resultats || []).forEach(r => { c.resultats[r.critere_id] = r })
        c.evaluation = ev
        if (rempli) supabase.rpc('noter_acces_evaluations', { p_equipe_joueur_id: equipeJoueurId, p_objet: 'evaluations' }).then(({ error }) => { if (error) console.warn('[journal]', error.message) })
      }
      return c
    } catch (e) {
      console.error('[ImprimerEvaluation]', e)
      setErreur("La fiche n'a pas pu être préparée.")
      return null
    }
  }

  const imprimer = async () => {
    const c = await preparer()
    if (c) setImpression(c)
    else setOccupe(false)
  }
  const voirApercu = async () => {
    const c = await preparer()
    setOccupe(false)
    if (c) setApercu(c)
  }
  // Depuis l'aperçu : on imprime exactement ce qui est affiché.
  const imprimerDepuisApercu = () => { setOccupe(true); setImpression(apercu) }
  // Une fois la fiche montée : attendre le logo, imprimer, puis démonter.
  useEffect(() => {
    if (!impression) return
    let fini = false
    const nettoyer = () => { if (!fini) { fini = true; setImpression(null); setOccupe(false) } }
    window.addEventListener('afterprint', nettoyer, { once: true })
    const lancer = async () => {
      const imgs = [...document.querySelectorAll('#eval-print img')]
      await Promise.all(imgs.map(i => i.complete ? null : new Promise(r => { i.onload = r; i.onerror = r; setTimeout(r, 3000) })))
      try { window.print() } catch { setErreur("L'impression n'a pas pu s'ouvrir.") }
      setTimeout(nettoyer, 1500)
    }
    const t = setTimeout(lancer, 50)
    return () => { clearTimeout(t); window.removeEventListener('afterprint', nettoyer) }
  }, [impression])

  const fermer = () => { setOuvert(false); setErreur(''); setApercu(null) }
  const pret = !!base && evals !== null
  const aucuneEval = pret && mode !== 'modele' && (evals || []).length === 0
  const rempliPossible = mode !== 'modele'

  const bouton = (actif) => ({
    padding: '8px 14px', borderRadius: 8, cursor: 'pointer', fontSize: 13, fontWeight: 700, fontFamily: 'Barlow, sans-serif', minHeight: 40,
    border: `1px solid ${actif ? colors.accent.green : colors.border.default}`, background: actif ? colors.accent.green + '1a' : 'transparent',
    color: actif ? colors.accent.green : colors.text.secondary,
  })
  const titreSection = { margin: '16px 0 8px', fontSize: 11, fontWeight: 700, color: colors.text.faint, textTransform: 'uppercase', letterSpacing: '0.5px' }
  const champ = { minHeight: 40, padding: '8px 10px', borderRadius: 8, border: `1px solid ${colors.border.default}`, background: colors.background.base, color: colors.text.primary, fontSize: 13, fontFamily: 'Barlow, sans-serif', width: '100%' }

  return (
    <>
      <button type="button" onClick={(e) => { e.stopPropagation(); setOuvert(true) }}
        style={{
          display: 'inline-flex', alignItems: 'center', gap: 8, minHeight: 40, padding: '8px 14px', borderRadius: 8, cursor: 'pointer',
          background: 'transparent', color: colors.text.primary, border: `1px solid ${colors.border.default}`, fontSize: 13, fontWeight: 700, fontFamily: 'Barlow, sans-serif', ...style,
        }}>
        <Printer size={14} aria-hidden="true" />
        {libelle}
      </button>
      {ouvert && createPortal(
        <div onClick={(e) => { e.stopPropagation(); fermer() }} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', zIndex: 400, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 12 }}>
          <div role="dialog" aria-modal="true" aria-label="Fiche d'évaluation" onClick={(e) => e.stopPropagation()}
            style={{ background: colors.background.surface, border: `1px solid ${colors.border.default}`, borderRadius: 16, padding: 20, maxWidth: 560, width: '100%', maxHeight: '90vh', display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
              <div style={{ minWidth: 0 }}>
                <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: colors.text.primary }}>
                  {mode === 'joueur' ? 'Fiche du joueur' : 'Fiche vierge'}
                </h3>
                <p style={{ margin: '4px 0 0', fontSize: 12, color: colors.text.faint }}>
                  {[mode === 'joueur' ? joueurNom : base?.modele?.nom, base?.categorieCle ? labelCategorie(base.categorieCle) : null].filter(Boolean).join(' · ')}
                </p>
              </div>
              <button type="button" onClick={fermer} aria-label="Fermer" style={{ background: 'transparent', border: 'none', color: colors.text.faint, fontSize: 20, cursor: 'pointer', minWidth: 36, minHeight: 36 }}>✕</button>
            </div>

            <div style={{ flex: 1, overflowY: 'auto', marginTop: 4 }}>
              {!pret && !erreur && <p style={{ fontSize: 13, color: colors.text.faint, marginTop: 16 }} role="status">Préparation…</p>}
              {pret && (
                <>
                  <p style={titreSection}>Version à imprimer</p>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button type="button" style={bouton(type === 'vierge')} onClick={() => setType('vierge')}>Vierge</button>
                    {rempliPossible && <button type="button" style={bouton(type === 'remplie')} onClick={() => setType('remplie')} disabled={aucuneEval}>Remplie</button>}
                  </div>
                  <p style={{ margin: '8px 0 0', fontSize: 12, color: colors.text.muted, lineHeight: 1.5 }}>
                    {type === 'vierge'
                      ? 'Aucune donnée de joueur : à remplir au stylo.'
                      : 'Notes et commentaires de l\'éducateur. Les notes de suivi privées et l\'auto-évaluation du joueur ne sont jamais imprimées. Document confidentiel, à ne pas remettre sans accord du club.'}
                  </p>
                  {aucuneEval && <p style={{ margin: '6px 0 0', fontSize: 12, color: colors.text.faint }}>Aucune évaluation enregistrée pour le moment : seule la version vierge est disponible.</p>}

                  {type === 'remplie' && mode === 'joueur' && (
                    <>
                      <p style={titreSection}>Évaluation</p>
                      <select value={choixEval} onChange={e => setChoixEval(e.target.value)} style={champ} aria-label="Évaluation à imprimer">
                        {(evals || []).map(e => (
                          <option key={e.id} value={e.id}>
                            {e.saison} · {libellePeriode(e.numero, e.saison === saison ? nb : null)}{e.date_evaluation ? ` · ${new Date(e.date_evaluation + 'T12:00:00').toLocaleDateString('fr-FR')}` : ''}{e.statut === 'terminee' ? '' : ' (brouillon)'}
                          </option>
                        ))}
                      </select>
                    </>
                  )}
                  <p style={titreSection}>Critères à imprimer ({nbImprimes})</p>
                  {groupesChoix.length === 0 && <p style={{ fontSize: 12, color: colors.text.faint }}>Chargement des critères…</p>}
                  {groupesChoix.map(g => (
                    <fieldset key={g.nom} style={{ border: `1px solid ${colors.border.subtle}`, borderRadius: 10, margin: '0 0 8px', padding: '8px 12px' }}>
                      <legend style={{ fontSize: 12, fontWeight: 800, color: couleurPilier(g.nom), padding: '0 6px' }}>{g.nom}</legend>
                      <button type="button" onClick={() => basculerPilier(g)} style={{ background: 'none', border: 'none', color: colors.text.faint, fontSize: 11, textDecoration: 'underline', cursor: 'pointer', padding: '2px 0 6px' }}>
                        {g.criteres.every(c => masques.has(c.id)) ? 'Tout cocher' : 'Tout décocher'}
                      </button>
                      {g.criteres.map(c => (
                        <label key={c.id} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', minHeight: 32, padding: '3px 0', fontSize: 13, color: colors.text.secondary, cursor: 'pointer' }}>
                          <input type="checkbox" checked={!masques.has(c.id)} onChange={() => basculer(c.id)} style={{ marginTop: 3, width: 16, height: 16, flexShrink: 0 }} />
                          <span>{c.libelle}</span>
                        </label>
                      ))}
                    </fieldset>
                  ))}
                </>
              )}
              {erreur && <p role="alert" style={{ margin: '12px 0 0', fontSize: 13, color: colors.accent.red }}>{erreur}</p>}
            </div>

            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 14 }}>
              <button type="button" onClick={fermer} style={bouton(false)}>Fermer</button>
              <button type="button" onClick={voirApercu} disabled={!pret || occupe || (type === 'remplie' && mode === 'joueur' && !evalJoueur)}
                style={{ ...bouton(false), opacity: (!pret || occupe) ? 0.6 : 1 }}>
                <Eye size={14} aria-hidden="true" style={{ verticalAlign: '-2px', marginRight: 6 }} />
                Aperçu
              </button>
              <button type="button" onClick={imprimer} disabled={!pret || occupe || (type === 'remplie' && mode === 'joueur' && !evalJoueur)}
                style={{ ...bouton(true), opacity: (!pret || occupe) ? 0.6 : 1, cursor: occupe ? 'wait' : 'pointer' }}>
                <Printer size={14} aria-hidden="true" style={{ verticalAlign: '-2px', marginRight: 6 }} />
                {occupe ? 'Préparation…' : 'Imprimer / PDF'}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
      {apercu && !impression && createPortal(
        <div onClick={(e) => e.stopPropagation()} style={{ position: 'fixed', inset: 0, zIndex: 450, background: 'rgba(8,8,12,0.88)', display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, padding: '10px 14px', background: colors.background.surface, borderBottom: `1px solid ${colors.border.default}`, flexWrap: 'wrap' }}>
            <div style={{ minWidth: 0 }}>
              <p style={{ margin: 0, fontSize: 14, fontWeight: 800, color: colors.text.primary }}>Aperçu de la fiche</p>
              <p style={{ margin: 0, fontSize: 11, color: colors.text.faint }}>Tel qu'il sera imprimé (A4). Les cases vides se remplissent au stylo.</p>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" onClick={() => setApercu(null)} style={bouton(false)}>Retour</button>
              <button type="button" onClick={imprimerDepuisApercu} disabled={occupe} style={{ ...bouton(true), opacity: occupe ? 0.6 : 1 }}>
                <Printer size={14} aria-hidden="true" style={{ verticalAlign: '-2px', marginRight: 6 }} />
                Imprimer / PDF
              </button>
            </div>
          </div>
          <div style={{ flex: 1, overflow: 'auto', padding: '18px 10px 40px' }}>
            <div className="ev-apercu-feuille" style={{ zoom: zoomApercu }}>
              <FicheJoueurPapier club={apercu.club} entete={apercu.entete} groupes={apercu.groupes} resultats={apercu.resultats} rempli={apercu.rempli} evaluation={apercu.evaluation} />
            </div>
          </div>
        </div>,
        document.body
      )}
      {impression && createPortal(
        <div id="eval-print">
          <FicheJoueurPapier club={impression.club} entete={impression.entete} groupes={impression.groupes} resultats={impression.resultats} rempli={impression.rempli} evaluation={impression.evaluation} />
        </div>,
        document.body
      )}
    </>
  )
}
