import { t, localeOf } from '../../lib/translations'
import { useStPalette as useSt } from '../../lib/useStFinance'
import { TitreEcran, Icone } from '../identite'
import { CLASSE_BOUTON_SECONDAIRE } from '../../lib/identite'
import { ArrowLeft, Dumbbell, Archive } from 'lucide-react'
import EtapesProgrammes from './EtapesProgrammes'
import GrilleModelesProgrammes from './GrilleModelesProgrammes'

// Page « Programmes physiques » : en-tête, 3 étapes, cartes « En cours » avec
// jauge et joueurs en retard, liste des archivés, page vide guidée.
// Tout est affichage : les données (programmes, suivis calculés) et les actions
// (ouvrir, supprimer, scanner, créer) viennent de GestionPrepPhysique.

const dateCourte = (iso, lang) => {
  const d = new Date(`${String(iso).slice(0, 10)}T12:00:00`)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(localeOf(lang), { day: 'numeric', month: 'short' })
}

const avecN = (cle, n, lang) => t(cle, lang).replace('{n}', n)

export default function ListeProgrammesPhysiques({
  programmes, suivis, suiviEnCours, equipeNom, filtre, onFiltre, readOnly, isMobile, lang, scanLoading,
  onRetour, onCreer, onScanner, onChoisirModele, onOuvrir, onVoirSuivi, onSupprimer,
}) {
  const st = useSt()
  const enCours = programmes.filter(p => p.statut === 'actif')
  const archives = programmes.filter(p => p.statut !== 'actif')
  const archivesVue = filtre === 'archivees'
  const liste = archivesVue ? archives : enCours

  const boutonSecondaire = { minHeight: 44, padding: '0 16px', background: 'transparent', border: `1px solid ${st.border}`, borderRadius: 6, color: st.text, cursor: 'pointer', fontSize: 14, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 }
  const largeMobile = isMobile ? { flex: '1 1 100%' } : null

  const boutonSupprimer = (p) => !readOnly && (
    <button type="button" onClick={e => { e.stopPropagation(); onSupprimer(p.id) }} className={CLASSE_BOUTON_SECONDAIRE}
      style={{ ...boutonSecondaire, border: `1px solid ${st.red}`, padding: '0 14px' }}>
      {t('prepa_prog_supprimer', lang)}
    </button>
  )

  const carte = (p) => {
    const suivi = suivis[p.id]
    const actif = p.statut === 'actif'
    const nbSem = p.nb_semaines || 0
    const meta = []
    if (equipeNom) meta.push(equipeNom)
    if (actif && suivi && suivi.nbJoueurs > 0) meta.push(avecN(suivi.nbJoueurs === 1 ? 'prepa_carte_joueur_un' : 'prepa_carte_joueurs', suivi.nbJoueurs, lang))
    if (nbSem > 0) meta.push(avecN(nbSem === 1 ? 'prepa_carte_semaine_un' : 'prepa_carte_semaines', nbSem, lang))
    if (p.date_debut && p.date_fin) meta.push(`${dateCourte(p.date_debut, lang)} → ${dateCourte(p.date_fin, lang)}`)

    let corps = null
    let actionPrincipale = null
    if (actif) {
      if (!suivi) {
        corps = suiviEnCours ? <p role="status" style={{ margin: 0, color: st.muted, fontSize: 13 }}>{t('btn_chargement', lang)}</p> : null
      } else if (suivi.etat === 'sans_seance') {
        corps = <p style={{ margin: 0, color: st.text, fontSize: 14, fontWeight: 600 }}>{t('prepa_aucune_seance', lang)}</p>
        if (!readOnly) actionPrincipale = (
          <button type="button" onClick={e => { e.stopPropagation(); onOuvrir(p) }} className={CLASSE_BOUTON_SECONDAIRE} style={boutonSecondaire}>{t('prepa_remplir_grille', lang)}</button>
        )
      } else if (suivi.etat === 'sans_joueur') {
        corps = <p style={{ margin: 0, color: st.text, fontSize: 14, fontWeight: 600 }}>{t('prepa_aucun_joueur_equipe', lang)}</p>
      } else {
        const retard = suivi.nbRetard
        corps = (
          <>
            <div>
              <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={suivi.taux} aria-label={avecN('prepa_taux', suivi.taux, lang)}
                style={{ height: 8, background: st.border, borderRadius: 1, overflow: 'hidden' }}>
                <div style={{ width: `${suivi.taux}%`, height: '100%', background: st.brand }} />
              </div>
              <p style={{ margin: '8px 0 0', color: st.text, fontSize: 14, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{avecN('prepa_taux', suivi.taux, lang)}</p>
            </div>
            {suivi.nbEchues > 0 && (
              retard > 0 ? (
                <p style={{ margin: 0, color: st.text, fontSize: 14, fontWeight: 600, padding: '6px 10px', border: `1px solid ${st.border}`, boxShadow: `inset 3px 0 0 ${st.red}`, borderRadius: 4, alignSelf: 'flex-start' }}>
                  {avecN(retard === 1 ? 'prepa_en_retard_un' : 'prepa_en_retard', retard, lang)}
                </p>
              ) : (
                <p style={{ margin: 0, color: st.muted, fontSize: 14 }}>{t('prepa_a_jour', lang)}</p>
              )
            )}
          </>
        )
        actionPrincipale = (
          <button type="button" onClick={e => { e.stopPropagation(); onVoirSuivi(p) }} className={CLASSE_BOUTON_SECONDAIRE}
            style={{ ...boutonSecondaire, background: st.brand, border: '1px solid transparent', color: st.surBrand, fontWeight: 700 }}>
            {t('prepa_voir_suivi', lang)}
          </button>
        )
      }
    }

    return (
      <div key={p.id} role="button" tabIndex={0} aria-label={p.titre}
        onClick={() => onOuvrir(p)}
        onKeyDown={e => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onOuvrir(p) } }}
        onMouseEnter={e => { e.currentTarget.style.borderColor = st.brand }}
        onMouseLeave={e => { e.currentTarget.style.borderColor = st.border }}
        style={{ background: st.card, border: `1px solid ${st.border}`, borderRadius: 6, padding: isMobile ? 16 : 20, cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: 14, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
          <span aria-hidden="true" style={{ width: 44, height: 44, borderRadius: 6, background: st.card2, border: `1px solid ${st.border}`, color: st.text, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <Icone icone={actif ? Dumbbell : Archive} />
          </span>
          <div style={{ minWidth: 0, flex: 1 }}>
            <h3 style={{ margin: 0, color: st.text, fontSize: 16, fontWeight: 800, overflowWrap: 'anywhere' }}>{p.titre}</h3>
            {meta.length > 0 && <p style={{ margin: '4px 0 0', color: st.muted, fontSize: 13, lineHeight: 1.5 }}>{meta.join(' · ')}</p>}
          </div>
          {!actif && (
            <span style={{ background: st.card2, border: `1px solid ${st.border}`, color: st.text, padding: '4px 10px', borderRadius: 4, fontSize: 13, fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
              <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: 1, background: st.border }} />
              {t('phys_termine', lang)}
            </span>
          )}
        </div>
        {corps}
        {(actionPrincipale || !readOnly) && (
          <div style={{ display: 'flex', flexDirection: isMobile ? 'column' : 'row', flexWrap: 'wrap', gap: 10, alignItems: isMobile ? 'stretch' : 'center', justifyContent: 'flex-end' }}>
            {actionPrincipale}
            {boutonSupprimer(p)}
          </div>
        )}
      </div>
    )
  }

  return (
    <div style={{ padding: 16 }}>
      <TitreEcran titre={t('prepa_prog_titre', lang)} sousTitre={t('prepa_prog_sous_titre', lang)} actions={(
        <>
          <button type="button" onClick={onRetour} className={CLASSE_BOUTON_SECONDAIRE} style={{ ...boutonSecondaire, ...largeMobile }}>
            <Icone icone={ArrowLeft} />{t('nav_prep_physique', lang)}
          </button>
          {!readOnly && (
            <>
              <label className={CLASSE_BOUTON_SECONDAIRE} style={{ ...boutonSecondaire, fontWeight: 700, fontSize: 13, ...largeMobile, cursor: scanLoading ? 'default' : 'pointer' }}>
                {t('prepa_prog_scanner', lang)}
                <input type="file" accept="image/*,application/pdf" style={{ display: 'none' }} onChange={onScanner} disabled={scanLoading} />
              </label>
              <button type="button" onClick={onCreer}
                style={{ minHeight: 44, padding: '0 20px', background: st.brand, border: '1px solid transparent', borderRadius: 6, color: st.surBrand, fontWeight: 700, fontSize: 13, cursor: 'pointer', ...largeMobile }}>
                {t('prepa_prog_creer', lang)}
              </button>
            </>
          )}
        </>
      )} />

      {readOnly && (
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: st.card2, border: `1px solid ${st.border}`, boxShadow: `inset 3px 0 0 ${st.blue}`, color: st.text, fontSize: 13, fontWeight: 600, padding: '4px 12px', borderRadius: 4, marginBottom: 16 }}>
          {t('equipe_mode_lecture', lang)}
        </div>
      )}

      {!archivesVue && <EtapesProgrammes nbProgrammes={programmes.length} isMobile={isMobile} lang={lang} />}

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 12 }}>
        <h2 style={{ margin: 0, color: st.text, fontSize: 18, fontWeight: 800 }}>
          {archivesVue ? avecN('prepa_archives_n', archives.length, lang) : t('prepa_en_cours', lang)}
        </h2>
        {archivesVue ? (
          <button type="button" onClick={() => onFiltre('en_cours')} className={CLASSE_BOUTON_SECONDAIRE} style={boutonSecondaire}>
            <Icone icone={ArrowLeft} />{t('prepa_en_cours', lang)}
          </button>
        ) : archives.length > 0 && (
          <button type="button" onClick={() => onFiltre('archivees')} className={CLASSE_BOUTON_SECONDAIRE} style={boutonSecondaire}>
            <Icone icone={Archive} />{avecN('prepa_archives_n', archives.length, lang)}
          </button>
        )}
      </div>

      {liste.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '40px 20px', color: st.muted }}>
          {archivesVue ? (
            <div style={{ color: st.text }}>{t('prepa_aucun_archive', lang)}</div>
          ) : (
            <>
              <div style={{ color: st.text, marginBottom: 8 }}>{t('phys_aucun_programme', lang)}</div>
              {!readOnly && <div style={{ fontSize: 14 }}>{t('phys_creer_premier', lang)}</div>}
            </>
          )}
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(auto-fill, minmax(340px, 1fr))', gap: 12 }}>
          {liste.map(carte)}
        </div>
      )}

      {!archivesVue && !readOnly && (
        <GrilleModelesProgrammes equipeNom={equipeNom} readOnly={readOnly} isMobile={isMobile} lang={lang} onChoisir={onChoisirModele} />
      )}
    </div>
  )
}
