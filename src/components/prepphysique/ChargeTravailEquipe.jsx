import { useState, useEffect, useCallback } from 'react'
import { supabase } from '../../supabase'
import { t, localeOf } from '../../lib/translations'
import { useSt, useStPalette } from '../../lib/useStFinance'
import { TitreEcran, Etiquette, EtiquetteStatut, Icone } from '../identite'
import { CLASSE_BOUTON_SECONDAIRE, CLASSE_CHAMP } from '../../lib/identite'
import { ArrowLeft } from 'lucide-react'
import ChargeTravailJoueur from './ChargeTravailJoueur'
import BoutonTutoriel from '../tutoriels/BoutonTutoriel'
import { TutorielCharge } from '../tutoriels/TutorielsEducateur'
import { tutorielDejaVu, marquerTutorielVu, useTutorielsVus } from '../../lib/tutoriels'
import { activeParDefaut } from '../../lib/chargeTravail'
import { jourLocal } from './useChargeEquipe'
import RessentiParSeance from './RessentiParSeance'
import { resumerSuivi } from '../../lib/rpeAuto'
import { saisonActuelle, bornesDatesSaison } from '../../lib/saison'

// Vue « Charge de travail » d'une équipe (Préparation physique).
// Les données viennent de la fonction SQL charge_travail_equipe (une ligne par
// joueur visé et par séance ou match) ; tous les calculs sont dans
// src/lib/chargeTravail.js. Le joueur ne voit jamais cet écran.

// Un chiffre arrondi, séparateur décimal selon la langue ; null -> « – ».
const fmt = (n, lang, decimales = 0) => n == null || !Number.isFinite(n)
  ? '–'
  : n.toLocaleString(localeOf(lang), { minimumFractionDigits: decimales, maximumFractionDigits: decimales })

const ORDRE_LEGENDE = ['pas_assez', 'sous_charge', 'rythme_habituel', 'a_surveiller', 'montee_trop_rapide']
const COULEUR_PAR_CLE = { pas_assez: 'gris', sous_charge: 'bleu', rythme_habituel: 'vert', a_surveiller: 'orange', montee_trop_rapide: 'rouge' }

export default function ChargeTravailEquipe({ equipeId, equipeNom, educateurId, donnees, ressenti, mode = 'joueur', onMode, equipeUnique = true, isMobile = false, lang = 'fr', onRetour }) {
  const st = useSt()
  const pal = useStPalette()
  // Lignes de la fonction SQL : lues une seule fois par l'accueil (useChargeEquipe).
  const { lignes, erreur, recharger, analyse } = donnees
  const [reglage, setReglage] = useState(null) // ligne charge_travail_reglages ou null
  const [reglageCharge, setReglageCharge] = useState(false)
  const [form, setForm] = useState({ actif: true, envoi_auto_match: true, duree: '' })
  const [enreg, setEnreg] = useState(false)
  const [message, setMessage] = useState(null) // { ok: bool, texte }
  const [joueurOuvert, setJoueurOuvert] = useState(null) // id du joueur dont la fiche est ouverte
  // Tutoriel : à la demande, et seul à la première visite du compte.
  const [tutoOuvert, setTutoOuvert] = useState(false)
  const [, setTutoMaj] = useState(0)
  useTutorielsVus()
  const tutoAffiche = tutoOuvert || (educateurId && !tutorielDejaVu('charge', educateurId))
  const fermerTuto = () => { if (educateurId) marquerTutorielVu('charge', educateurId); setTutoOuvert(false); setTutoMaj(n => n + 1) }

  const parDefaut = activeParDefaut(equipeNom)

  // Réglages de l'équipe (lecture légère) ; les lignes de charge viennent de l'accueil.
  const charger = useCallback(async () => {
    if (!equipeId) { setReglageCharge(true); return }
    const reg = await supabase.from('charge_travail_reglages').select('id, actif, envoi_auto_match, duree_seance_defaut, rpe_auto, rpe_auto_depuis').eq('club_categorie_id', equipeId).maybeSingle()
    const r = reg.error ? null : reg.data
    setReglage(r)
    setForm({
      actif: r?.actif ?? parDefaut,
      envoi_auto_match: r?.envoi_auto_match ?? true,
      duree: r?.duree_seance_defaut != null ? String(r.duree_seance_defaut) : '',
    })
    setReglageCharge(true)
  }, [equipeId, parDefaut])

  useEffect(() => { charger() }, [charger])

  const aujourdhui = jourLocal(new Date())

  const debutSemaine = (() => { const d = new Date(); d.setDate(d.getDate() - 6); return d })()
  const dateCourte = (d) => d.toLocaleDateString(localeOf(lang), { day: 'numeric', month: 'short' })
  const titreSemaine = t('charge_semaine_du', lang).replace('{a}', dateCourte(debutSemaine)).replace('{b}', dateCourte(new Date()))

  // Un ratio calculé sur trop peu de réponses induirait en erreur : on ne l'affiche pas.
  const ratioAffiche = (j) => j.feu.couleur === 'gris' ? '–' : fmt(j.ratio, lang, 2)

  const couleurFeu = (couleur) => ({ rouge: pal.red, orange: pal.yellow, vert: pal.green, bleu: pal.blue, gris: pal.muted }[couleur])

  const ficheJoueur = joueurOuvert && analyse ? analyse.joueurs.find(j => j.id === joueurOuvert) : null
  // Suivi des réponses (lot 5) : la base renvoie une ligne par demande et par
  // joueur visé, et crée au passage les demandes automatiques arrivées à
  // échéance. Lu à l'ouverture de l'écran Par séance, pour la saison en cours.
  const [suivi, setSuivi] = useState({ resume: null, erreur: false })
  const demandesConnues = ressenti?.demandes
  const rechargerDemandes = ressenti?.onRecharger
  useEffect(() => {
    if (mode !== 'seance' || !equipeId) return undefined
    let annule = false
    ;(async () => {
      const { data, error } = await supabase.rpc('rpe_suivi_equipe', { p_club_categorie: equipeId, p_depuis: bornesDatesSaison(saisonActuelle()).debut })
      if (annule) return
      if (error) { console.error('rpe_suivi_equipe error:', error); setSuivi({ resume: null, erreur: true }); return }
      setSuivi({ resume: resumerSuivi(data || []), erreur: false })
      // Une demande créée par la base pendant cet appel n'est pas encore dans la liste de l'écran.
      const connues = new Set((demandesConnues || []).map(d => d.id))
      if ((data || []).some(l => !connues.has(l.demande_id))) rechargerDemandes?.()
    })()
    return () => { annule = true }
    // demandesConnues volontairement hors liste : ne relire qu'à l'ouverture, au changement d'équipe ou d'interrupteur.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, equipeId, reglage?.rpe_auto])

  if (ficheJoueur) {
    return <ChargeTravailJoueur joueur={ficheJoueur} aujourdhui={aujourdhui} couleurFeu={couleurFeu} isMobile={isMobile} lang={lang} onRetour={() => setJoueurOuvert(null)} />
  }

  const enregistrer = async () => {
    setMessage(null)
    const duree = form.duree === '' ? null : Number(form.duree)
    if (duree != null && (!Number.isInteger(duree) || duree < 30 || duree > 180)) {
      setMessage({ ok: false, texte: t('charge_duree_invalide', lang) }); return
    }
    setEnreg(true)
    const { data: auth } = await supabase.auth.getUser()
    const uid = auth?.user?.id
    // Valeur identique à la règle par défaut de la catégorie : on garde « vide ».
    const actif = form.actif === parDefaut ? null : form.actif
    const { error } = await supabase.from('charge_travail_reglages').upsert({
      educateur_id: uid,
      club_categorie_id: equipeId,
      actif,
      envoi_auto_match: form.envoi_auto_match,
      duree_seance_defaut: duree,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'educateur_id,club_categorie_id' })
    setEnreg(false)
    if (error) { setMessage({ ok: false, texte: t('charge_erreur_enreg', lang) }); return }
    setMessage({ ok: true, texte: t('charge_enregistre', lang) })
    charger()
    recharger() // la durée habituelle change les durées estimées
  }

  const equipeActive = reglage ? (reglage.actif ?? parDefaut) : parDefaut

  // RPE automatique (PLAN-rpe-automatique.md) : interrupteur de l'écran
  // Par séance. Seule la colonne rpe_auto est envoyée ; la base pose elle-même
  // la date d'activation (rpe_auto_depuis) et garde les autres réglages.
  const basculerRpeAuto = async (valeur) => {
    const { data: auth } = await supabase.auth.getUser()
    const uid = auth?.user?.id
    if (!uid || !equipeId) return false
    const { error } = await supabase.from('charge_travail_reglages').upsert({
      educateur_id: uid, club_categorie_id: equipeId, rpe_auto: valeur, updated_at: new Date().toISOString(),
    }, { onConflict: 'educateur_id,club_categorie_id' })
    if (error) { console.error('basculerRpeAuto error:', error); return false }
    await charger()
    ressenti?.onRpeAutoChange?.()
    return true
  }
  const rpeAuto = !!reglage?.rpe_auto

  const carte = { ...st.card, marginBottom: 16 }

  const pastille = (couleur, libelle, n, titre) => (
    <EtiquetteStatut key={libelle} couleur={couleur} style={{ minHeight: 28 }}>
      <span title={titre}>{libelle} · {n}</span>
    </EtiquetteStatut>
  )

  return (
    <div style={{ padding: 16 }}>
      {tutoAffiche && <TutorielCharge onFermer={fermerTuto} />}
      <TitreEcran titre={t('charge_titre', lang)} sousTitre={t('charge_sous_titre', lang)} actions={(
        <>
        <BoutonTutoriel onClick={() => setTutoOuvert(true)} />
        <button onClick={onRetour} className={CLASSE_BOUTON_SECONDAIRE} style={{ minHeight: 44, padding: '0 16px', background: 'transparent', border: `1px solid ${st.border}`, borderRadius: 6, color: st.text, cursor: 'pointer', fontSize: 14, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <Icone icone={ArrowLeft} />{t('phys_retour', lang)}
        </button>
        </>
      )} />

      {/* Deux vues : Par joueur (feux, fiches, réglages) et Par séance (ressenti RPE des séances et matchs) */}
      <div role="group" aria-label={t('charge_vue_aria', lang)} style={{ display: 'flex', gap: 6, background: pal.card2, borderRadius: 6, padding: 4, marginBottom: 16 }}>
        {[['joueur', t('charge_vue_joueur', lang)], ['seance', t('charge_vue_seance', lang)]].map(([cle, libelle]) => (
          <button key={cle} type="button" onClick={() => onMode?.(cle)} aria-pressed={mode === cle}
            style={{ flex: 1, minHeight: 44, borderRadius: 4, border: 'none', cursor: 'pointer', fontWeight: 600, fontSize: 14,
              background: mode === cle ? pal.brand : 'transparent', color: mode === cle ? pal.surBrand : pal.text, transition: 'all 0.15s' }}>
            {libelle}
          </button>
        ))}
      </div>

      {mode === 'seance' ? (
        <RessentiParSeance demandes={ressenti?.demandes} reponses={ressenti?.reponses} absences={ressenti?.absences}
          equipeActiveId={equipeId} equipeUnique={equipeUnique} demandeIdOuverte={ressenti?.demandeIdOuverte} isMobile={isMobile} lang={lang}
          suivi={suivi}
          rpeAuto={equipeId && reglageCharge ? { actif: rpeAuto, depuis: reglage?.rpe_auto_depuis || null, basculer: basculerRpeAuto } : null} />
      ) : (
      <>
      {!equipeId && <div style={{ ...carte, color: pal.muted }}>{t('charge_pas_equipe', lang)}</div>}

      {equipeId && (lignes === null || !reglageCharge) && <div style={{ color: pal.muted, padding: 24 }}>{t('charge_chargement', lang)}</div>}

      {equipeId && erreur && <div role="alert" style={{ ...carte, color: st.text, boxShadow: `inset 3px 0 0 ${pal.red}` }}>{t('charge_erreur', lang)}</div>}

      {equipeId && lignes !== null && reglageCharge && !erreur && (
        <>
          {!equipeActive && <div style={{ ...carte, color: st.text, boxShadow: `inset 3px 0 0 ${pal.yellow}` }}>{t('charge_inactive', lang)}</div>}

          {equipeActive && analyse.joueurs.length === 0 && <div style={{ ...carte, color: pal.muted }}>{t('charge_vide', lang)}</div>}

          {equipeActive && analyse.joueurs.length > 0 && (
            <>
              <div style={{ ...carte, display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'center', justifyContent: 'space-between' }}>
                <div>
                  <Etiquette as="div">{titreSemaine}</Etiquette>
                  <div style={{ marginTop: 6, color: st.text, fontSize: 14 }}>
                    {t('charge_taux_reponse', lang)} : <strong style={{ fontVariantNumeric: 'tabular-nums' }}>{analyse.repondu} / {analyse.demande}</strong>
                  </div>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {analyse.nbMontee > 0 && pastille(pal.red, t('charge_pastille_montee', lang), analyse.nbMontee)}
                  {analyse.nbSurveiller > 0 && pastille(pal.yellow, t('charge_pastille_surveiller', lang), analyse.nbSurveiller)}
                  {analyse.nbSansReponse > 0 && pastille(pal.muted, t('charge_pastille_sans_reponse', lang), analyse.nbSansReponse)}
                </div>
              </div>

              {isMobile ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 16 }}>
                  {analyse.joueurs.map(j => (
                    <button key={j.id} type="button" onClick={() => setJoueurOuvert(j.id)} aria-label={t('charge_ouvrir_fiche', lang).replace('{n}', `${j.prenom} ${j.nom}`)}
                      style={{ ...st.card, padding: 14, display: 'block', width: '100%', textAlign: 'left', font: 'inherit', cursor: 'pointer' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
                        <span style={{ color: st.text, fontWeight: 700, fontSize: 15, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{j.prenom} {j.nom}</span>
                        <span style={{ color: st.text, fontSize: 14, fontVariantNumeric: 'tabular-nums', flexShrink: 0 }}>{t('charge_col_ratio', lang)} {ratioAffiche(j)}</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                        <EtiquetteStatut couleur={couleurFeu(j.feu.couleur)}>{t(`charge_feu_${j.feu.cle}`, lang)}</EtiquetteStatut>
                        <span style={{ color: pal.muted, fontSize: 13, fontVariantNumeric: 'tabular-nums' }}>{fmt(j.chargeSemaine, lang)} {t('charge_unite', lang)}</span>
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <div style={{ ...st.card, padding: 0, overflowX: 'auto', marginBottom: 16 }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                    <thead>
                      <tr>
                        <th style={{ ...st.th, textAlign: 'left', padding: '10px 14px' }}>{t('charge_col_joueur', lang)}</th>
                        <th style={{ ...st.th, textAlign: 'right', padding: '10px 14px' }}>{t('charge_col_semaine', lang)}</th>
                        <th style={{ ...st.th, textAlign: 'right', padding: '10px 14px' }}>{t('charge_col_ratio', lang)}</th>
                        <th style={{ ...st.th, textAlign: 'left', padding: '10px 14px' }}>{t('charge_col_lecture', lang)}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {analyse.joueurs.map(j => (
                        <tr key={j.id}>
                          <td style={{ ...st.td, padding: '2px 14px', fontWeight: 600 }}>
                            <button type="button" onClick={() => setJoueurOuvert(j.id)} aria-label={t('charge_ouvrir_fiche', lang).replace('{n}', `${j.prenom} ${j.nom}`)}
                              style={{ background: 'none', border: 'none', padding: 0, minHeight: 44, font: 'inherit', fontWeight: 600, color: st.text, cursor: 'pointer', textAlign: 'left', textDecoration: 'underline', textDecorationColor: pal.border, textUnderlineOffset: 3 }}>
                              {j.prenom} {j.nom}
                            </button>
                          </td>
                          <td style={{ ...st.td, padding: '10px 14px', textAlign: 'right' }}>{fmt(j.chargeSemaine, lang)} <span style={{ color: pal.muted, fontSize: 12 }}>{t('charge_unite', lang)}</span></td>
                          <td style={{ ...st.td, padding: '10px 14px', textAlign: 'right' }}>{ratioAffiche(j)}</td>
                          <td style={{ ...st.td, padding: '10px 14px' }}><EtiquetteStatut couleur={couleurFeu(j.feu.couleur)}>{t(`charge_feu_${j.feu.cle}`, lang)}</EtiquetteStatut></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div style={carte}>
                <Etiquette as="div">{t('charge_legende_titre', lang)}</Etiquette>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 10 }}>
                  {ORDRE_LEGENDE.map(cle => (
                    <div key={cle} style={{ display: 'flex', alignItems: 'flex-start', gap: 10, flexWrap: 'wrap' }}>
                      <EtiquetteStatut couleur={couleurFeu(COULEUR_PAR_CLE[cle])}>{t(`charge_feu_${cle}`, lang)}</EtiquetteStatut>
                      <span style={{ color: pal.muted, fontSize: 13, flex: 1, minWidth: 180 }}>{t(`charge_legende_${cle}`, lang)}</span>
                    </div>
                  ))}
                </div>
                <p style={{ color: pal.muted, fontSize: 13, margin: '12px 0 0' }}>{t('charge_ratio_explication', lang)}</p>
                <p style={{ color: st.text, fontSize: 13, fontWeight: 600, margin: '6px 0 0' }}>{t('charge_repere', lang)}</p>
              </div>
            </>
          )}

          <div style={carte}>
            <Etiquette as="div">{t('charge_reglages_titre', lang)}</Etiquette>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginTop: 12 }}>
              <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, color: st.text, fontSize: 14, cursor: 'pointer', minHeight: 44 }}>
                <input type="checkbox" checked={form.actif} onChange={e => setForm(f => ({ ...f, actif: e.target.checked }))} style={{ width: 20, height: 20, marginTop: 1, flexShrink: 0 }} />
                <span>{t('charge_reglage_actif', lang)}<span style={{ display: 'block', color: pal.muted, fontSize: 12, marginTop: 2 }}>{t('charge_reglage_actif_aide', lang)}</span></span>
              </label>
              {/* Avec le RPE automatique, le match est déjà demandé : l'envoi au score est sans effet. */}
              <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, color: st.text, fontSize: 14, cursor: rpeAuto ? 'default' : 'pointer', minHeight: 44, opacity: rpeAuto ? 0.55 : 1 }}>
                <input type="checkbox" checked={rpeAuto || form.envoi_auto_match} disabled={rpeAuto} onChange={e => setForm(f => ({ ...f, envoi_auto_match: e.target.checked }))} style={{ width: 20, height: 20, marginTop: 1, flexShrink: 0 }} />
                <span>{t('charge_reglage_auto', lang)}{rpeAuto && <span style={{ display: 'block', color: pal.muted, fontSize: 12, marginTop: 2 }}>{t('rpe_auto_inclus', lang)}</span>}</span>
              </label>
              <div>
                <label htmlFor="charge-duree" style={{ ...st.label }}>{t('charge_reglage_duree', lang)}</label>
                <input id="charge-duree" type="number" inputMode="numeric" min={30} max={180} step={1} value={form.duree}
                  onChange={e => setForm(f => ({ ...f, duree: e.target.value }))}
                  className={CLASSE_CHAMP} style={{ ...st.input, width: 140, fontSize: 16 }} placeholder="90" />
                <div style={{ color: pal.muted, fontSize: 12, marginTop: 4 }}>{t('charge_reglage_duree_aide', lang)}</div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                <button onClick={enregistrer} disabled={enreg} style={{ ...st.btnSolid(), minHeight: 44, opacity: enreg ? 0.6 : 1, cursor: enreg ? 'default' : 'pointer' }}>{t('charge_enregistrer', lang)}</button>
                {message && <span role="status" style={{ color: st.text, fontSize: 13, fontWeight: 600, boxShadow: `inset 3px 0 0 ${message.ok ? pal.green : pal.red}`, paddingLeft: 8 }}>{message.texte}</span>}
              </div>
            </div>
          </div>
        </>
      )}
      </>
      )}
    </div>
  )
}
