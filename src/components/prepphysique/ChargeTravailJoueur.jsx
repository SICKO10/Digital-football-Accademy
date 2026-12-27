import { useMemo } from 'react'
import { t, localeOf } from '../../lib/translations'
import { useSt, useStPalette } from '../../lib/useStFinance'
import { TitreEcran, Etiquette, EtiquetteStatut, CarteChiffre, Icone } from '../identite'
import { CLASSE_BOUTON_SECONDAIRE } from '../../lib/identite'
import { ArrowLeft } from 'lucide-react'
import { semainesGraphique, chargeSeance, DUREE_DEFAUT } from '../../lib/chargeTravail'
import GraphiqueCharge from './GraphiqueCharge'

// Fiche d'un joueur dans la vue « Charge de travail » : 4 chiffres, graphique
// des 8 dernières semaines et dernières réponses. Réservée à l'éducateur ;
// le joueur ne voit jamais cet écran. `joueur` vient de ChargeTravailEquipe
// (lignes brutes + synthèse déjà calculée par syntheseJoueur).

const NB_REPONSES = 15

const fmt = (n, lang, decimales = 0) => n == null || !Number.isFinite(n)
  ? '–'
  : n.toLocaleString(localeOf(lang), { minimumFractionDigits: decimales, maximumFractionDigits: decimales })

export default function ChargeTravailJoueur({ joueur, aujourdhui, couleurFeu, isMobile = false, lang = 'fr', onRetour }) {
  const st = useSt()
  const pal = useStPalette()

  const semaines = useMemo(() => semainesGraphique(joueur.lignes, aujourdhui, 8), [joueur, aujourdhui])
  const reponses = useMemo(() => [...joueur.lignes]
    .sort((a, b) => String(b.date_activite).localeCompare(String(a.date_activite)))
    .slice(0, NB_REPONSES), [joueur])

  const grise = joueur.feu.couleur === 'gris'
  const couleur = couleurFeu(joueur.feu.couleur)
  const jourCourt = (iso) => new Date(`${String(iso).slice(0, 10)}T12:00:00`).toLocaleDateString(localeOf(lang), { day: 'numeric', month: 'short' })
  const unite = t('charge_unite', lang)
  const carte = { ...st.card, marginBottom: 16 }

  // Une ligne de réponse prête à afficher.
  const detail = (l) => {
    const repondu = !l.statut || l.statut === 'repondu'
    const minutes = l.duree_minutes ?? DUREE_DEFAUT
    const estimee = l.duree_estimee || l.duree_minutes == null
    return {
      cle: `${l.demande_id}-${l.joueur_id}`,
      date: jourCourt(l.date_activite),
      type: t(l.type_activite === 'match' ? 'charge_type_match' : 'charge_type_seance', lang),
      titre: l.titre,
      mots: l.mots_cles,
      statut: repondu ? null : t(l.statut === 'absent' ? 'charge_statut_absent' : 'charge_statut_sans_reponse', lang),
      duree: `${minutes} ${t('charge_minutes', lang)}${estimee ? ` (${t('charge_duree_estimee', lang)})` : ''}`,
      rpe: l.rpe == null ? '–' : `${fmt(Number(l.rpe), lang)}${l.rpe_converti ? ` (${t('charge_rpe_converti', lang)})` : ''}`,
      charge: repondu ? fmt(chargeSeance(l.rpe, minutes), lang) : '–',
    }
  }
  const lignesAffichees = reponses.map(detail)

  return (
    <div style={{ padding: 16 }}>
      <TitreEcran titre={`${joueur.prenom || ''} ${joueur.nom || ''}`.trim()} sousTitre={t('charge_titre', lang)} actions={(
        <button onClick={onRetour} className={CLASSE_BOUTON_SECONDAIRE} style={{ minHeight: 44, padding: '0 16px', background: 'transparent', border: `1px solid ${st.border}`, borderRadius: 6, color: st.text, cursor: 'pointer', fontSize: 14, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <Icone icone={ArrowLeft} />{t('charge_fiche_retour', lang)}
        </button>
      )} />

      <div style={{ ...carte, display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', justifyContent: 'space-between' }}>
        <EtiquetteStatut couleur={couleur}>{t(`charge_feu_${joueur.feu.cle}`, lang)}</EtiquetteStatut>
        <span style={{ color: st.text, fontSize: 14 }}>
          {t('charge_taux_reponse', lang)} : <strong style={{ fontVariantNumeric: 'tabular-nums' }}>{joueur.taux ? `${joueur.taux.repondu} / ${joueur.taux.demande}` : '–'}</strong>
        </span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? 'repeat(2, minmax(0, 1fr))' : 'repeat(4, minmax(0, 1fr))', gap: 12, marginBottom: 16 }}>
        <CarteChiffre etiquette={t('charge_fiche_cette_semaine', lang)} valeur={fmt(joueur.chargeSemaine, lang)} unite={unite} taille={isMobile ? 28 : 36} />
        <CarteChiffre etiquette={t('charge_fiche_moyenne4', lang)} valeur={fmt(joueur.chargeMoyenne4Sem, lang)} unite={unite} taille={isMobile ? 28 : 36} />
        <CarteChiffre etiquette={t('charge_fiche_ratio', lang)} valeur={grise ? '–' : fmt(joueur.ratio, lang, 2)} taille={isMobile ? 28 : 36} />
        <CarteChiffre etiquette={t('charge_fiche_monotonie', lang)} valeur={grise ? '–' : fmt(joueur.monotonie, lang, 2)} taille={isMobile ? 28 : 36} />
      </div>
      {grise && <p style={{ color: pal.muted, fontSize: 13, margin: '-4px 0 16px' }}>{t('charge_legende_pas_assez', lang)}</p>}

      <div style={carte}>
        <Etiquette as="div">{t('charge_fiche_graph_titre', lang)}</Etiquette>
        <div style={{ marginTop: 12 }}>
          <GraphiqueCharge semaines={semaines} lang={lang} largeur={isMobile ? 320 : 880}
            couleurDerniere={couleur} couleurBarre={pal.muted} couleurLigne={pal.text} couleurTexte={pal.muted} couleurTrait={pal.border} />
        </div>
      </div>

      <div style={isMobile ? { marginBottom: 16 } : { ...st.card, padding: 0, overflowX: 'auto', marginBottom: 16 }}>
        <div style={{ padding: isMobile ? '0 0 8px' : '14px 14px 8px' }}>
          <Etiquette as="div">{t('charge_fiche_dernieres', lang)}</Etiquette>
        </div>
        {lignesAffichees.length === 0 && <div style={{ color: pal.muted, padding: isMobile ? 0 : '0 14px 14px', fontSize: 14 }}>{t('charge_fiche_aucune', lang)}</div>}

        {lignesAffichees.length > 0 && isMobile && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {lignesAffichees.map(r => (
              <div key={r.cle} style={{ ...st.card, padding: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'baseline' }}>
                  <span style={{ color: st.text, fontWeight: 700, fontSize: 14, minWidth: 0 }}>{r.type}{r.titre ? ` · ${r.titre}` : ''}</span>
                  <span style={{ color: pal.muted, fontSize: 13, flexShrink: 0 }}>{r.date}</span>
                </div>
                {r.statut ? (
                  <div style={{ marginTop: 8 }}><EtiquetteStatut couleur={pal.muted}>{r.statut}</EtiquetteStatut></div>
                ) : (
                  <div style={{ marginTop: 8, color: st.text, fontSize: 13, fontVariantNumeric: 'tabular-nums', display: 'flex', flexWrap: 'wrap', gap: '4px 14px' }}>
                    <span>{t('charge_fiche_col_rpe', lang)} {r.rpe}</span>
                    <span>{r.duree}</span>
                    <span>{t('charge_fiche_col_charge', lang)} {r.charge} {unite}</span>
                  </div>
                )}
                {r.mots && <div style={{ marginTop: 6, color: pal.muted, fontSize: 13 }}>{r.mots}</div>}
              </div>
            ))}
          </div>
        )}

        {lignesAffichees.length > 0 && !isMobile && (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <th style={{ ...st.th, textAlign: 'left', padding: '10px 14px' }}>{t('charge_fiche_col_date', lang)}</th>
                <th style={{ ...st.th, textAlign: 'left', padding: '10px 14px' }}>{t('charge_fiche_col_activite', lang)}</th>
                <th style={{ ...st.th, textAlign: 'left', padding: '10px 14px' }}>{t('charge_fiche_col_duree', lang)}</th>
                <th style={{ ...st.th, textAlign: 'right', padding: '10px 14px' }}>{t('charge_fiche_col_rpe', lang)}</th>
                <th style={{ ...st.th, textAlign: 'right', padding: '10px 14px' }}>{t('charge_fiche_col_charge', lang)}</th>
              </tr>
            </thead>
            <tbody>
              {lignesAffichees.map(r => (
                <tr key={r.cle}>
                  <td style={{ ...st.td, padding: '10px 14px', whiteSpace: 'nowrap' }}>{r.date}</td>
                  <td style={{ ...st.td, padding: '10px 14px' }}>
                    <div style={{ fontWeight: 600 }}>{r.type}{r.titre ? ` · ${r.titre}` : ''}</div>
                    {r.mots && <div style={{ color: pal.muted, fontSize: 12, marginTop: 2 }}>{r.mots}</div>}
                  </td>
                  {r.statut ? (
                    <td colSpan={3} style={{ ...st.td, padding: '10px 14px' }}><EtiquetteStatut couleur={pal.muted}>{r.statut}</EtiquetteStatut></td>
                  ) : (
                    <>
                      <td style={{ ...st.td, padding: '10px 14px' }}>{r.duree}</td>
                      <td style={{ ...st.td, padding: '10px 14px', textAlign: 'right' }}>{r.rpe}</td>
                      <td style={{ ...st.td, padding: '10px 14px', textAlign: 'right' }}>{r.charge} <span style={{ color: pal.muted, fontSize: 12 }}>{unite}</span></td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <p style={{ color: pal.muted, fontSize: 13, margin: '0 0 6px' }}>{t('charge_fiche_monotonie_aide', lang)}</p>
      <p style={{ color: st.text, fontSize: 13, fontWeight: 600, margin: 0 }}>{t('charge_repere', lang)}</p>
    </div>
  )
}
