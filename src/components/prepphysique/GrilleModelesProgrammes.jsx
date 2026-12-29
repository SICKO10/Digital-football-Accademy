import { t } from '../../lib/translations'
import { useStPalette as useSt } from '../../lib/useStFinance'
import { Icone } from '../identite'
import { CLASSE_BOUTON_SECONDAIRE } from '../../lib/identite'
import { MODELES, equipeTropJeune } from '../../lib/modelesProgrammes'
import { LayoutTemplate } from 'lucide-react'

// Les 4 modèles de programme, sous forme de cartes. Un clic sur « Utiliser ce modèle »
// ouvre la fenêtre de création préremplie (c'est GestionPrepPhysique qui la gère).

const avecN = (cle, n, lang) => t(cle, lang).replace('{n}', n)

export default function GrilleModelesProgrammes({ equipeNom, readOnly, isMobile, lang, onChoisir }) {
  const st = useSt()
  return (
    <section aria-labelledby="prepa-modeles-titre" style={{ marginTop: 28 }}>
      <h2 id="prepa-modeles-titre" style={{ margin: 0, color: st.text, fontSize: 18, fontWeight: 800 }}>{t('prepa_modeles_titre', lang)}</h2>
      <p style={{ margin: '4px 0 12px', color: st.muted, fontSize: 14, lineHeight: 1.5 }}>{t('prepa_modeles_texte', lang)}</p>
      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(auto-fill, minmax(280px, 1fr))', gap: 12 }}>
        {MODELES.map(m => {
          const etiquettes = [
            avecN(m.nbSemaines === 1 ? 'prepa_carte_semaine_un' : 'prepa_carte_semaines', m.nbSemaines, lang),
            avecN('prepa_modele_rythme', m.seancesParSemaine, lang),
            m.ageMin != null ? avecN('prepa_modele_age', m.ageMin, lang) : t('prepa_modele_tous_ages', lang),
          ]
          if (m.enSeance) etiquettes.push(t('prepa_modele_en_seance', lang))
          const alerte = equipeTropJeune(m, equipeNom)
          return (
            <article key={m.id} style={{ background: st.card, border: `1px solid ${st.border}`, borderRadius: 6, padding: isMobile ? 16 : 20, display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                <span aria-hidden="true" style={{ width: 44, height: 44, borderRadius: 6, background: st.card2, border: `1px solid ${st.border}`, color: st.text, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <Icone icone={LayoutTemplate} />
                </span>
                <h3 style={{ margin: 0, color: st.text, fontSize: 16, fontWeight: 800, overflowWrap: 'anywhere', alignSelf: 'center' }}>{m.titre}</h3>
              </div>
              <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {etiquettes.map(e => (
                  <li key={e} style={{ background: st.card2, border: `1px solid ${st.border}`, color: st.text, padding: '3px 8px', borderRadius: 4, fontSize: 12, fontWeight: 600 }}>{e}</li>
                ))}
              </ul>
              <p style={{ margin: 0, color: st.muted, fontSize: 13, lineHeight: 1.5, flex: 1 }}>{m.description}</p>
              {alerte && (
                <p role="note" style={{ margin: 0, color: st.text, fontSize: 13, lineHeight: 1.5, padding: '6px 10px', border: `1px solid ${st.border}`, boxShadow: `inset 3px 0 0 ${st.yellow}`, borderRadius: 4 }}>
                  {t('prepa_modele_age_alerte', lang).replace('{n}', m.ageMin).replace('{equipe}', equipeNom)}
                </p>
              )}
              {!readOnly && (
                <button type="button" onClick={() => onChoisir(m)} className={CLASSE_BOUTON_SECONDAIRE}
                  style={{ minHeight: 44, padding: '0 16px', background: st.brand, border: '1px solid transparent', borderRadius: 6, color: st.surBrand, fontWeight: 700, fontSize: 14, cursor: 'pointer' }}>
                  {t('prepa_modele_utiliser', lang)}
                </button>
              )}
            </article>
          )
        })}
      </div>
    </section>
  )
}
