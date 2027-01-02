import { useState, useEffect } from 'react'
import { t, localeOf } from '../../lib/translations'
import { useColors } from '../../lib/theme'
import { police, forme } from '../../tokens'
import { Etiquette, EtiquetteStatut, Jauge } from '../identite'
import Avatar from '../Avatar'
import { styleCarte, styleEtiquette, styleChiffreHeros, couleurCraie, texteSur, CLASSE_CLIQUABLE } from '../../lib/identite'
import { ZONES_RPE, DEFINITION_RPE, zoneRpe, rpeDeReponse } from '../../lib/rpe'
import { saisonActuelle, libelleSaison, filtrerParSaison } from '../../lib/saison'
import { resumeDemande, niveauRessenti, NIVEAUX_RESSENTI, libelleReponses } from '../../lib/ressentiRpe'
import { estPreAnnulation, etatLigneSuivi, joursDepuis } from '../../lib/rpeAuto'

// Charge de travail > Par séance : le ressenti RPE de chaque séance et de chaque
// match de la saison (ancien onglet « Ressenti RPE » de Stats équipe, déplacé
// ici). Tous les chiffres viennent de lib/ressentiRpe (resumeDemande).

const chiffreCond = (colors, taille = 16) => ({
  fontFamily: police.titre, fontWeight: 700, fontSize: `${taille}px`, lineHeight: 1.1, fontVariantNumeric: 'tabular-nums', color: colors.text.primary,
})

const IcoChevronBas = ({ ouvert }) => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ transform: ouvert ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }}><polyline points="6 9 12 15 18 9"/></svg>

const LIBELLE_RESSENTI = { tres_bien: 'Très bien', bien: 'Bien', moyen: 'Moyen', difficile: 'Difficile' }

// Interrupteur « RPE automatique » de l'équipe (PLAN-rpe-automatique.md,
// décision D1 : réglé ici, là où l'éducateur suit les réponses).
// `rpeAuto` : { actif, depuis, basculer(valeur) -> Promise<bool> }.
function InterrupteurRpeAuto({ rpeAuto, lang }) {
  const colors = useColors()
  const [enCours, setEnCours] = useState(false)
  const [erreur, setErreur] = useState(false)
  const changer = async (valeur) => {
    setEnCours(true); setErreur(false)
    const ok = await rpeAuto.basculer(valeur)
    setEnCours(false)
    if (!ok) setErreur(true)
  }
  const depuis = rpeAuto.actif && rpeAuto.depuis
    ? new Date(rpeAuto.depuis).toLocaleDateString(localeOf(lang), { day: 'numeric', month: 'long', year: 'numeric' })
    : null
  return (
    <div style={{ ...styleCarte(colors), margin: '0 0 12px', padding: '14px 18px', boxShadow: rpeAuto.actif ? `inset 3px 0 0 ${colors.accent.success}` : undefined }}>
      <label style={{ display: 'flex', alignItems: 'flex-start', gap: '12px', cursor: enCours ? 'default' : 'pointer', minHeight: '44px' }}>
        <input type="checkbox" role="switch" checked={rpeAuto.actif} disabled={enCours} aria-checked={rpeAuto.actif}
          onChange={e => changer(e.target.checked)} style={{ width: '22px', height: '22px', marginTop: '1px', flexShrink: 0, cursor: 'inherit' }} />
        <span style={{ minWidth: 0 }}>
          <span style={{ display: 'block', fontSize: '15px', fontWeight: 700, color: colors.text.primary }}>{t('rpe_auto_interrupteur', lang)}</span>
          <span style={{ display: 'block', marginTop: '4px', fontSize: '13px', color: colors.text.secondary, lineHeight: 1.5 }}>{t('rpe_auto_interrupteur_aide', lang)}</span>
          {depuis && <span style={{ display: 'block', marginTop: '6px', fontSize: '12px', color: colors.text.secondary }}>{t('rpe_auto_actif_depuis', lang).replace('{d}', depuis)}</span>}
        </span>
      </label>
      {erreur && <p role="alert" style={{ margin: '8px 0 0', fontSize: '13px', fontWeight: 600, color: colors.text.primary, boxShadow: `inset 3px 0 0 ${colors.accent.red}`, paddingLeft: '8px' }}>{t('rpe_auto_erreur', lang)}</p>}
    </div>
  )
}

// Suivi des réponses d'une demande (PLAN-rpe-automatique.md, lot 5) : qui a
// répondu, qui a déclaré Absent / Blessé / Malade, qui n'a pas répondu et
// depuis quand. `groupe` vient de resumerSuivi (lib/rpeAuto), `lignes` de la
// fonction SQL rpe_suivi_equipe. L'appel de l'éducateur fait foi.
const MOTIF_CLE = { A: 'rpe_suivi_st_absent', B: 'rpe_suivi_st_blesse', M: 'rpe_suivi_st_malade' }
const libelleAppel = (s, lang) => s ? t(`rpe_suivi_st_${s}`, lang) : ''
const ORDRE_ETAT = { sans_reponse: 0, declare: 1, repondu: 2, ecarte: 3, annule: 4 }

export function SuiviDemande({ groupe, ouverte, lang, detailOuvert = false }) {
  const colors = useColors()
  const [detail, setDetail] = useState(detailOuvert)
  const maintenant = new Date()
  const craie = `1px solid ${couleurCraie(colors)}`
  const lignes = groupe.lignes
    .map(l => ({ l, etat: etatLigneSuivi(l) }))
    // Les réponses normales sont déjà dans le tableau du dessous : on ne
    // les répète ici que si elles contredisent l'appel.
    .filter(({ l, etat }) => etat !== 'annule' && (etat !== 'repondu' || l.discordance))
    .sort((a, b) => ORDRE_ETAT[a.etat] - ORDRE_ETAT[b.etat] || `${a.l.nom} ${a.l.prenom}`.localeCompare(`${b.l.nom} ${b.l.prenom}`))
  const stat = (libelle, n) => (
    <span style={{ fontSize: '13px', color: colors.text.secondary }}>{libelle} : <strong style={{ color: colors.text.primary }}>{n}</strong></span>
  )
  const depuisTexte = (envoi) => {
    const n = joursDepuis(envoi, maintenant)
    return n === 0 ? t('rpe_suivi_depuis_0', lang) : n === 1 ? t('rpe_suivi_depuis_1', lang) : t('rpe_suivi_depuis_n', lang).replace('{n}', n)
  }
  return (
    <div style={{ borderTop: craie, padding: '12px 18px' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px 18px' }}>
        {stat(t('rpe_suivi_reponses', lang), groupe.repondu)}
        {stat(t('rpe_suivi_declares', lang), groupe.declares)}
        {ouverte && stat(t('rpe_suivi_sans', lang), groupe.sansReponse)}
        {lignes.length > 0 && (
          <button type="button" aria-expanded={detail} onClick={() => setDetail(v => !v)}
            style={{ marginLeft: 'auto', minHeight: '44px', padding: '0 4px', background: 'transparent', border: 'none', color: colors.text.primary, fontSize: '13px', fontWeight: 700, textDecoration: 'underline', cursor: 'pointer', fontFamily: police.texte }}>
            {detail ? t('rpe_suivi_masquer', lang) : t('rpe_suivi_voir', lang)}
          </button>
        )}
      </div>
      {detail && (
        <ul style={{ listStyle: 'none', margin: '8px 0 0', padding: 0 }}>
          {lignes.map(({ l, etat }) => {
            const declare = etat === 'declare' ? t(MOTIF_CLE[l.motif] || MOTIF_CLE.A, lang) : etat === 'repondu' ? t('rpe_suivi_st_present', lang) : null
            return (
              <li key={l.joueur_id} style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px 10px', padding: '8px 0', borderTop: craie }}>
                <span style={{ flex: '1 1 140px', minWidth: 0, fontSize: '14px', fontWeight: 700, overflowWrap: 'anywhere' }}>{l.prenom} {l.nom}</span>
                {etat === 'sans_reponse' && (
                  <EtiquetteStatut couleur={colors.accent.amber}>{t('rpe_suivi_sans', lang)} {depuisTexte(l.envoi_a)}</EtiquetteStatut>
                )}
                {etat === 'declare' && !l.discordance && <EtiquetteStatut couleur={colors.accent.info}>{declare}</EtiquetteStatut>}
                {etat === 'repondu' && <EtiquetteStatut couleur={colors.accent.success}>{t('rpe_suivi_repondu', lang)}</EtiquetteStatut>}
                {etat === 'ecarte' && <EtiquetteStatut couleur={colors.text.dim}>{t('rpe_suivi_ecarte', lang)}</EtiquetteStatut>}
                {l.discordance && (
                  <span style={{ display: 'inline-flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px' }}>
                    <EtiquetteStatut couleur={colors.accent.orange}>{t('rpe_suivi_declare_pastille', lang).replace('{s}', declare)}</EtiquetteStatut>
                    <EtiquetteStatut couleur={colors.text.dim}>{t('rpe_suivi_appel_pastille', lang).replace('{s}', libelleAppel(l.appel, lang))}</EtiquetteStatut>
                    <span style={{ fontSize: '12px', color: colors.text.secondary }}>{t('rpe_suivi_appel_fait_foi', lang)}</span>
                  </span>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

// Taux de réponse de l'équipe sur la saison (en tête de l'écran).
function TauxReponseSaison({ taux, lang }) {
  const colors = useColors()
  if (!taux || taux.pct == null) return null
  return (
    <div style={{ ...styleCarte(colors), margin: 0, padding: '14px 18px', display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
      <p style={{ ...styleChiffreHeros(colors, 32), margin: 0 }}>{taux.pct}<span style={{ fontFamily: police.texte, fontSize: '16px', color: colors.text.secondary, fontWeight: 600 }}> %</span></p>
      <div style={{ minWidth: 0, flex: '1 1 220px' }}>
        <Etiquette as="p" style={{ margin: 0 }}>{t('rpe_suivi_taux', lang)}</Etiquette>
        <p style={{ margin: '4px 0 0', fontSize: '13px', color: colors.text.primary, fontWeight: 600 }}>{t('rpe_suivi_taux_detail', lang).replace('{r}', taux.repondu).replace('{n}', taux.recu)}</p>
        <p style={{ margin: '4px 0 0', fontSize: '12px', color: colors.text.secondary, lineHeight: 1.5 }}>{t('rpe_suivi_taux_aide', lang)}</p>
      </div>
    </div>
  )
}

export default function RessentiParSeance({ demandes, reponses, absences, equipeActiveId, equipeUnique = true, demandeIdOuverte = null, isMobile = false, lang = 'fr', rpeAuto = null, suivi = null }) {
  const colors = useColors()
  const [ouverts, setOuverts] = useState({}) // { [demande.id]: bool } ; la plus récente est ouverte par défaut
  // Arrivée par « Voir le détail » depuis une séance : on amène la demande à l'écran.
  useEffect(() => {
    if (!demandeIdOuverte) return
    const id = setTimeout(() => document.getElementById(`ressenti-${demandeIdOuverte}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 150)
    return () => clearTimeout(id)
  }, [demandeIdOuverte])

  const couleurNiveau = {
    tres_bien: colors.accent.success, bien: colors.accent.amber, moyen: colors.accent.orange, difficile: colors.accent.red,
  }

  // Saison en cours, équipe active : une demande sans équipe renseignée reste
  // visible pour un éducateur à équipe unique (même règle que les programmes).
  const demandesTriees = filtrerParSaison(demandes || [], saisonActuelle(), d => d.date_seance)
    .filter(d => !equipeActiveId || d.club_categorie_id === equipeActiveId || (!d.club_categorie_id && equipeUnique))
    // « Ne pas demander le RPE » : ce n'est pas une demande envoyée, on ne la liste pas.
    .filter(d => !estPreAnnulation(d, (reponses || []).filter(r => r.demande_id === d.id).length))
    .sort((a, b) => (b.date_seance || '').localeCompare(a.date_seance || ''))

  const interrupteur = rpeAuto ? <InterrupteurRpeAuto rpeAuto={rpeAuto} lang={lang} /> : null
  const tauxSaison = suivi?.resume ? <TauxReponseSaison taux={suivi.resume.taux} lang={lang} /> : null
  const erreurSuivi = suivi?.erreur ? <p role="alert" style={{ margin: 0, fontSize: '13px', fontWeight: 600, color: colors.text.primary, boxShadow: `inset 3px 0 0 ${colors.accent.red}`, paddingLeft: '8px' }}>{t('rpe_suivi_erreur', lang)}</p> : null

  // Légende de l'échelle RPE — repliable, ouverte tant qu'il n'y a aucune demande.
  const legendeRpe = (
    <details open={demandesTriees.length === 0} style={{ ...styleCarte(colors), margin: '0 0 12px', padding: '14px 18px' }}>
      <summary style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', listStyle: 'none' }}>
        <span>
          <Etiquette as="span" style={{ display: 'block' }}>Échelle RPE · effort perçu</Etiquette>
          <span style={{ display: 'block', marginTop: '4px', fontSize: '13px', color: colors.text.secondary, lineHeight: 1.5 }}>{DEFINITION_RPE}</span>
        </span>
        <span style={{ fontSize: '13px', fontWeight: 700, color: colors.text.primary, textDecoration: 'underline', whiteSpace: 'nowrap' }}>Légende</span>
      </summary>
      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(3, minmax(0, 1fr))', gap: '8px', marginTop: '12px' }}>
        {ZONES_RPE.map(z => {
          const c = colors.accent[z.couleur]
          return (
            <div key={z.min} style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '8px 10px', borderRadius: forme.rayonCarte, background: colors.background.sunken, border: `1px solid ${couleurCraie(colors)}` }}>
              <span style={{ minWidth: '42px', padding: '2px 0', textAlign: 'center', borderRadius: forme.rayonPastille, background: c, color: texteSur(c), fontFamily: police.titre, fontWeight: 700, fontSize: '16px', fontVariantNumeric: 'tabular-nums' }}>{z.min === z.max ? z.min : `${z.min}-${z.max}`}</span>
              <span style={{ minWidth: 0 }}>
                <span style={{ display: 'block', fontSize: '13px', fontWeight: 700, color: colors.text.primary }}>{z.label}</span>
                {z.exemple && <span style={{ display: 'block', fontSize: '12px', color: colors.text.secondary }}>{z.exemple}</span>}
              </span>
            </div>
          )
        })}
      </div>
      <p style={{ margin: '10px 0 0', fontSize: '12px', color: colors.text.secondary }}>Le plaisir reste noté de 1 à 5. Les réponses données avant le passage au RPE (charge de travail sur 5) sont converties sur 10 et marquées « ≈ ».</p>
    </details>
  )

  if (demandesTriees.length === 0) {
    return (
      <>
        {interrupteur}
        <Etiquette as="p" style={{ marginBottom: '12px' }}>Saison {libelleSaison(saisonActuelle())}</Etiquette>
        {legendeRpe}
        <div style={{ ...styleCarte(colors), textAlign: 'center', padding: '40px 20px' }}>
          <p style={{ margin: 0, color: colors.text.primary, fontSize: '15px', fontWeight: 600 }}>Aucune demande de ressenti envoyée cette saison</p>
          <p style={{ margin: '6px 0 0', color: colors.text.secondary, fontSize: '13px' }}>Demande le ressenti RPE depuis une séance, dans l'onglet Entraînements.</p>
        </div>
      </>
    )
  }

  const couleurRpe = (v) => colors.accent[zoneRpe(v)?.couleur] || colors.text.dim
  // RPE d'une réponse : jauge sur 10 colorée selon la zone de l'échelle, « ≈ »
  // si convertie depuis l'ancienne charge sur 5.
  const jaugeRpe = (r) => {
    const rp = rpeDeReponse(r)
    if (!rp) return <span style={{ color: colors.text.dim, fontSize: '13px' }}>—</span>
    const c = couleurRpe(rp.valeur)
    return (
      <div title={rp.estime ? 'Converti depuis l’ancienne charge de travail sur 5' : zoneRpe(rp.valeur)?.label} role="img" aria-label={`RPE ${rp.estime ? '≈ ' : ''}${rp.valeur}/10${rp.estime ? ` (${t('ressenti_approx_aide', lang)})` : ''}`} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <div style={{ display: 'flex', gap: '2px' }}>
          {Array.from({ length: 10 }, (_, k) => <span key={k} style={{ width: '5px', height: '8px', borderRadius: '1px', background: k < rp.valeur ? c : colors.background.sunken }} />)}
        </div>
        <span style={chiffreCond(colors, 16)}>{rp.estime ? '≈' : ''}{rp.valeur}</span>
      </div>
    )
  }
  const couleurPlaisir = (v) => v >= 4 ? colors.accent.success : v >= 3 ? colors.accent.amber : colors.accent.red
  const jauge = (val, color) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
      <div style={{ display: 'flex', gap: '2px' }}>
        {[1, 2, 3, 4, 5].map(n => <span key={n} style={{ width: '9px', height: '8px', borderRadius: '1px', background: n <= val ? color : colors.background.sunken }} />)}
      </div>
      <span style={chiffreCond(colors, 16)}>{val}</span>
    </div>
  )
  const GRID_RESSENTI = 'minmax(170px, 1.1fr) minmax(0, 1.6fr) 110px 110px 104px'
  const craie = `1px solid ${couleurCraie(colors)}`
  const ouvertParDefaut = demandeIdOuverte || demandesTriees[0].id

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      {interrupteur}
      {erreurSuivi}
      {tauxSaison}
      <Etiquette as="p">Saison {libelleSaison(saisonActuelle())}</Etiquette>
      {legendeRpe}
      {demandesTriees.map(d => {
        const resume = resumeDemande(d, reponses, absences)
        const { reponses: reps, absents, rpe, plaisir } = resume
        const ouvert = ouverts[d.id] ?? d.id === ouvertParDefaut
        const dateD = new Date(`${d.date_seance}T12:00:00`)
        const ouverte = d.statut === 'ouverte'
        const estMatch = !!d.match_id
        const groupe = suivi?.resume?.parDemande?.[d.id] || null
        return (
          <div key={d.id} id={`ressenti-${d.id}`} style={{ ...styleCarte(colors), padding: 0, overflow: 'hidden' }}>
            <button type="button" aria-expanded={ouvert} className={CLASSE_CLIQUABLE} onClick={() => setOuverts(prev => ({ ...prev, [d.id]: !ouvert }))}
              style={{ width: '100%', display: 'grid', gridTemplateColumns: isMobile ? 'auto minmax(0,1fr) auto' : 'auto minmax(0,1fr) auto auto', alignItems: 'center', gap: isMobile ? '12px' : '20px', padding: isMobile ? '12px 14px' : '14px 18px', background: 'transparent', border: 'none', color: 'inherit', textAlign: 'left', cursor: 'pointer', fontFamily: police.texte }}>
              <div style={{ width: '52px', textAlign: 'center', border: `1px solid ${colors.border.strong}`, borderRadius: forme.rayonCarte, overflow: 'hidden', flexShrink: 0 }}>
                <p style={{ ...styleEtiquette(colors), margin: 0, padding: '2px 0', fontSize: '10px', color: ouverte ? texteSur(colors.accent.success) : colors.text.dim, background: ouverte ? colors.accent.success : colors.background.raised }}>{dateD.toLocaleDateString('fr-FR', { weekday: 'short' }).replace('.', '')}</p>
                <p style={{ ...chiffreCond(colors, 24), margin: 0, padding: '4px 0 0', lineHeight: 1 }}>{dateD.getDate()}</p>
                <p style={{ ...styleEtiquette(colors), margin: 0, padding: '1px 0 4px', fontSize: '10px' }}>{dateD.toLocaleDateString('fr-FR', { month: 'short' }).replace('.', '')}</p>
              </div>
              <div style={{ minWidth: 0 }}>
                <p style={{ margin: 0, fontWeight: 700, fontSize: '15px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{d.titre}</p>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '6px', flexWrap: 'wrap' }}>
                  {estMatch && <EtiquetteStatut couleur={colors.accent.info}>{t('ressenti_match', lang)}</EtiquetteStatut>}
                  <EtiquetteStatut couleur={ouverte ? colors.accent.success : colors.text.dim}>{ouverte ? 'En cours' : 'Fermée'}</EtiquetteStatut>
                  {groupe && ouverte && groupe.sansReponse > 0 && <EtiquetteStatut couleur={colors.accent.amber}>{t('rpe_suivi_sans', lang)} : {groupe.sansReponse}</EtiquetteStatut>}
                  <span style={{ fontSize: '13px', color: colors.text.secondary }}>{libelleReponses(resume)}{resume.nbAbsents > 0 ? ` · ${resume.nbAbsents} absent${resume.nbAbsents > 1 ? 's' : ''}` : ''}</span>
                </div>
                {reps.length > 0 && (
                  <Jauge hauteur={5} legende={false} style={{ marginTop: '8px', maxWidth: '260px' }}
                    segments={NIVEAUX_RESSENTI.map(n => ({ libelle: LIBELLE_RESSENTI[n], valeur: resume.repartition[n], couleur: couleurNiveau[n] }))} />
                )}
              </div>
              {!isMobile && reps.length > 0 && (
                <div style={{ display: 'flex', gap: '18px' }}>
                  {[['RPE', rpe?.valeur, 10, rpe?.estime], ['Plaisir', plaisir, 5, false]].filter(([, val]) => val != null).map(([lab, val, sur, estime]) => (
                    <div key={lab} style={{ textAlign: 'center' }}>
                      <p title={estime ? t('ressenti_approx_aide', lang) : undefined} style={{ ...styleChiffreHeros(colors, 26), margin: 0 }}>{estime ? '≈' : ''}{val.toFixed(1)}<span style={{ fontFamily: police.texte, fontSize: '12px', color: colors.text.secondary, fontWeight: 600 }}>/{sur}</span></p>
                      <Etiquette as="p" style={{ marginTop: '4px', fontSize: '11px' }}>{lab}</Etiquette>
                    </div>
                  ))}
                </div>
              )}
              <span aria-hidden="true" style={{ color: colors.text.dim, display: 'inline-flex' }}><IcoChevronBas ouvert={ouvert} /></span>
            </button>

            {ouvert && rpe?.estime && (
              <p role="note" style={{ margin: 0, padding: '12px 18px', borderTop: craie, fontSize: '13px', color: colors.text.secondary }}>
                <strong style={{ color: colors.text.primary }}>≈</strong> {t('ressenti_approx_aide', lang)}
              </p>
            )}

            {ouvert && !groupe && absents.length > 0 && (
              <p style={{ margin: 0, padding: '12px 18px', borderTop: craie, fontSize: '13px', color: colors.text.secondary }}>
                <strong style={{ color: colors.text.primary }}>Absents déclarés :</strong> {absents.map(a => `${a.profiles?.prenom || ''} ${a.profiles?.nom || ''}`.trim()).filter(Boolean).join(', ')}
              </p>
            )}

            {ouvert && groupe && <SuiviDemande groupe={groupe} ouverte={ouverte} lang={lang} />}

            {ouvert && (
              reps.length === 0 ? (
                <p style={{ margin: 0, padding: '16px 18px', borderTop: craie, fontSize: '14px', color: colors.text.secondary }}>Aucune réponse pour l'instant.</p>
              ) : isMobile ? (
                <div style={{ borderTop: craie }}>
                  <div style={{ display: 'flex', gap: '18px', padding: '12px 14px', borderBottom: craie }}>
                    {rpe && <span style={{ fontSize: '13px', color: colors.text.secondary }}>RPE moy. <strong style={{ color: colors.text.primary }}>{rpe.estime ? '≈' : ''}{rpe.valeur.toFixed(1)}/10</strong></span>}
                    <span style={{ fontSize: '13px', color: colors.text.secondary }}>Plaisir moy. <strong style={{ color: colors.text.primary }}>{plaisir.toFixed(1)}</strong></span>
                  </div>
                  {reps.map(r => {
                    const niveau = niveauRessenti(r)
                    return (
                      <div key={r.joueur_id} style={{ padding: '12px 14px', borderBottom: craie, display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <Avatar person={r.profiles || {}} size={30} />
                          <span style={{ flex: 1, minWidth: 0, fontSize: '14px', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.profiles?.prenom} {r.profiles?.nom}</span>
                          <EtiquetteStatut couleur={couleurNiveau[niveau]}>{LIBELLE_RESSENTI[niveau]}</EtiquetteStatut>
                        </div>
                        {r.mots_cles && r.mots_cles.replace(/[\s./]/g, '') && <p style={{ margin: 0, fontSize: '13px', color: colors.text.secondary, fontStyle: 'italic' }}>« {r.mots_cles} »</p>}
                        <div style={{ display: 'flex', gap: '18px' }}>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: colors.text.secondary }}>RPE {jaugeRpe(r)}</span>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: colors.text.secondary }}>Plaisir {jauge(r.notion_plaisir, couleurPlaisir(r.notion_plaisir))}</span>
                        </div>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <div style={{ borderTop: craie }}>
                  <div style={{ padding: '10px 18px', display: 'grid', gridTemplateColumns: GRID_RESSENTI, gap: '14px', background: colors.background.raised, borderBottom: craie }}>
                    {['Joueur', 'Thème retenu', 'RPE', 'Plaisir', 'Ressenti'].map(h => (
                      <Etiquette key={h} style={{ fontSize: '11px' }}>{h}</Etiquette>
                    ))}
                  </div>
                  {reps.map(r => {
                    const niveau = niveauRessenti(r)
                    const motsUtiles = r.mots_cles && r.mots_cles.replace(/[\s./]/g, '')
                    return (
                      <div key={r.joueur_id} className="ressenti-ligne" style={{ padding: '10px 18px', display: 'grid', gridTemplateColumns: GRID_RESSENTI, alignItems: 'center', gap: '14px', borderBottom: craie }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                          <Avatar person={r.profiles || {}} size={30} />
                          <span style={{ fontSize: '14px', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.profiles?.prenom} {r.profiles?.nom}</span>
                        </div>
                        <span title={r.mots_cles || ''} style={{ color: motsUtiles ? colors.text.secondary : colors.text.dim, fontSize: '13px', fontStyle: motsUtiles ? 'italic' : 'normal', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>{motsUtiles ? r.mots_cles : '–'}</span>
                        {jaugeRpe(r)}
                        {jauge(r.notion_plaisir, couleurPlaisir(r.notion_plaisir))}
                        <EtiquetteStatut couleur={couleurNiveau[niveau]} style={{ justifySelf: 'start' }}>{LIBELLE_RESSENTI[niveau]}</EtiquetteStatut>
                      </div>
                    )
                  })}
                </div>
              )
            )}
          </div>
        )
      })}
      <style>{`.ressenti-ligne:hover { background: ${colors.background.raised}; }`}</style>
    </div>
  )
}
