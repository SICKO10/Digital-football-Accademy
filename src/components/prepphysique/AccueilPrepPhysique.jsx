import { t, localeOf } from '../../lib/translations'
import { useStPalette as useSt } from '../../lib/useStFinance'
import { TitreEcran, Icone } from '../identite'
import { CLASSE_BOUTON_SECONDAIRE } from '../../lib/identite'
import { Dumbbell, Activity, Gauge, Lock } from 'lucide-react'

// Accueil de Préparation physique : 3 gros blocs (Programmes, Tests, Charge de
// travail). Chaque bloc est entièrement cliquable ; les boutons secondaires à
// l'intérieur arrêtent la propagation pour ne pas ouvrir aussi le bloc.
// Les chiffres clés viennent de données déjà chargées par GestionPrepPhysique.

const dateCourte = (iso, lang) => {
  const d = new Date(`${String(iso).slice(0, 10)}T12:00:00`)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(localeOf(lang), { day: 'numeric', month: 'short' })
}

export default function AccueilPrepPhysique({
  programmes, tests, charge, chargeAcces, readOnly, scanLoading, isMobile, lang,
  onProgrammes, onCreer, onScanner, onTests, onCharge,
}) {
  const st = useSt()

  const nbEnCours = programmes.filter(p => p.statut === 'actif').length
  const nbArchives = programmes.length - nbEnCours
  const chiffreProgrammes = t(nbArchives === 1 ? 'prepa_prog_chiffre_un' : 'prepa_prog_chiffre', lang)
    .replace('{a}', nbEnCours).replace('{b}', nbArchives)

  let chiffreTests = t('prepa_tests_aucun', lang)
  if (tests && tests.length > 0) {
    const dernier = tests.reduce((m, x) => (!m || (x.date_test || '') > (m.date_test || '') ? x : m), null)
    const nbJoueurs = new Set(tests.map(x => x.joueur_id).filter(Boolean)).size
    chiffreTests = t(nbJoueurs === 1 ? 'prepa_tests_chiffre_un' : 'prepa_tests_chiffre', lang)
      .replace('{d}', dateCourte(dernier.date_test, lang)).replace('{n}', nbJoueurs)
  }

  let chiffreCharge = t('charge_chargement', lang)
  if (charge.erreur) chiffreCharge = t('prepa_charge_erreur', lang)
  else if (charge.analyse) {
    const a = charge.analyse
    chiffreCharge = a.nbFiables === 0 || a.demande === 0
      ? t('prepa_charge_pas_assez', lang)
      : t('prepa_charge_chiffre', lang).replace('{r}', a.nbMontee).replace('{o}', a.nbSurveiller).replace('{p}', Math.round((a.repondu / a.demande) * 100))
  }

  const bouton = (plein) => ({
    minHeight: 44, padding: '0 18px', borderRadius: 6, fontWeight: 700, fontSize: 14, cursor: 'pointer', fontFamily: 'inherit',
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8,
    background: plein ? st.brand : 'transparent', color: plein ? st.surBrand : st.text,
    border: plein ? '1px solid transparent' : `1px solid ${st.border}`,
  })

  const bloc = ({ cle, icone, titre, texte, chiffre, actions, onOuvrir, verrouille }) => (
    <div key={cle} role="button" tabIndex={verrouille ? -1 : 0} aria-disabled={verrouille || undefined}
      aria-label={`${titre}. ${texte}`}
      onClick={verrouille ? undefined : onOuvrir}
      onKeyDown={e => { if (!verrouille && e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onOuvrir() } }}
      onMouseEnter={e => { if (!verrouille) e.currentTarget.style.borderColor = st.brand }}
      onMouseLeave={e => { e.currentTarget.style.borderColor = st.border }}
      style={{
        background: st.card, border: `1px solid ${st.border}`, borderRadius: 6, padding: isMobile ? 18 : 24,
        display: 'flex', flexDirection: 'column', gap: 14, minWidth: 0, cursor: verrouille ? 'default' : 'pointer',
        opacity: verrouille ? 0.8 : 1,
      }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <span aria-hidden="true" style={{ width: 44, height: 44, borderRadius: 6, background: st.card2, border: `1px solid ${st.border}`, color: st.text, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          <Icone icone={icone} />
        </span>
        <h2 style={{ margin: 0, color: st.text, fontSize: 18, fontWeight: 800 }}>{titre}</h2>
      </div>
      <p style={{ margin: 0, color: st.muted, fontSize: 14, lineHeight: 1.5 }}>{texte}</p>
      <p style={{ margin: 0, color: st.text, fontSize: 15, fontWeight: 700, fontVariantNumeric: 'tabular-nums', lineHeight: 1.4 }}>{chiffre}</p>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginTop: 'auto' }} onClick={e => e.stopPropagation()}>
        {actions}
      </div>
    </div>
  )

  return (
    <div style={{ padding: 16 }}>
      <TitreEcran titre={t('phys_titre', lang)} sousTitre={t('phys_programmes_joueurs', lang)} />
      {readOnly && (
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: st.card2, border: `1px solid ${st.border}`, boxShadow: `inset 3px 0 0 ${st.blue}`, color: st.text, fontSize: 13, padding: '8px 12px', marginBottom: 16 }}>
          {t('equipe_mode_lecture', lang)}
        </div>
      )}
      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(auto-fit, minmax(260px, 1fr))', gap: 16, alignItems: 'stretch' }}>
        {bloc({
          cle: 'programmes', icone: Dumbbell, titre: t('prepa_prog_titre', lang), texte: t('prepa_prog_texte', lang), chiffre: chiffreProgrammes, onOuvrir: onProgrammes,
          actions: readOnly ? null : (
            <>
              <button type="button" onClick={onCreer} style={bouton(true)}>{t('prepa_prog_creer', lang)}</button>
              <label className={CLASSE_BOUTON_SECONDAIRE} style={{ ...bouton(false), opacity: scanLoading ? 0.6 : 1 }}>
                {t('phys_scanner_programme', lang)}
                <input type="file" accept="image/*,application/pdf" style={{ display: 'none' }} onChange={onScanner} disabled={scanLoading} />
              </label>
            </>
          ),
        })}
        {bloc({
          cle: 'tests', icone: Activity, titre: t('prepa_tests_titre', lang), texte: t('prepa_tests_texte', lang), chiffre: chiffreTests, onOuvrir: onTests,
          actions: <button type="button" onClick={onTests} style={bouton(true)}>{t('prepa_tests_bouton', lang)}</button>,
        })}
        {bloc({
          cle: 'charge', icone: chargeAcces ? Gauge : Lock, titre: t('charge_titre', lang), texte: t('prepa_charge_texte', lang),
          chiffre: chargeAcces ? chiffreCharge : t('prepa_charge_verrouille', lang), onOuvrir: onCharge, verrouille: !chargeAcces || readOnly,
          actions: chargeAcces && !readOnly ? <button type="button" onClick={onCharge} style={bouton(true)}>{t('prepa_charge_bouton', lang)}</button> : null,
        })}
      </div>
    </div>
  )
}
