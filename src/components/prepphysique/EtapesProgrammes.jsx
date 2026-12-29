import { useState } from 'react'
import { t } from '../../lib/translations'
import { useStPalette as useSt } from '../../lib/useStFinance'
import { Icone } from '../identite'
import { CLASSE_BOUTON_SECONDAIRE } from '../../lib/identite'
import { LayoutTemplate, Send, ListChecks, ChevronDown, ChevronUp } from 'lucide-react'

// Bandeau des 3 étapes d'un programme physique : choisir ou créer, envoyer, suivre.
// Toujours ouvert tant qu'il y a moins de 2 programmes ; ensuite il se replie
// en une ligne « Comment ça marche », et le choix est gardé sur l'appareil.

const CLE_STOCKAGE = 'df_prog_etapes_replie'

const lireRepli = () => { try { return localStorage.getItem(CLE_STOCKAGE) !== 'ouvert' } catch { return true } }

export default function EtapesProgrammes({ nbProgrammes = 0, isMobile = false, lang = 'fr' }) {
  const st = useSt()
  const repliable = nbProgrammes >= 2
  const [replie, setReplieBrut] = useState(lireRepli)
  const ferme = repliable && replie
  const basculer = () => {
    const suivant = !replie
    setReplieBrut(suivant)
    try { localStorage.setItem(CLE_STOCKAGE, suivant ? 'replie' : 'ouvert') } catch { /* stockage indisponible : pas grave */ }
  }

  const etapes = [
    { icone: LayoutTemplate, titre: t('prepa_etape1_titre', lang), texte: t('prepa_etape1_texte', lang) },
    { icone: Send, titre: t('prepa_etape2_titre', lang), texte: t('prepa_etape2_texte', lang) },
    { icone: ListChecks, titre: t('prepa_etape3_titre', lang), texte: t('prepa_etape3_texte', lang) },
  ]

  return (
    <section aria-label={t('prepa_etapes_titre', lang)} style={{ marginBottom: 20 }}>
      {repliable && (
        <button type="button" onClick={basculer} aria-expanded={!ferme} className={CLASSE_BOUTON_SECONDAIRE}
          style={{ minHeight: 44, padding: '0 14px', background: 'transparent', border: `1px solid ${st.border}`, borderRadius: 6, color: st.text, cursor: 'pointer', fontSize: 14, fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 8, marginBottom: ferme ? 0 : 12 }}>
          {t('prepa_etapes_titre', lang)}
          <Icone icone={ferme ? ChevronDown : ChevronUp} />
        </button>
      )}
      {!ferme && (
        <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(3, minmax(0, 1fr))', gap: 12 }}>
          {etapes.map((e, i) => (
            <li key={e.titre} style={{ background: st.card, border: `1px solid ${st.border}`, borderRadius: 6, padding: 16, display: 'flex', gap: 12, minWidth: 0 }}>
              <span aria-hidden="true" style={{ width: 44, height: 44, borderRadius: 6, background: st.card2, border: `1px solid ${st.border}`, color: st.text, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <Icone icone={e.icone} />
              </span>
              <div style={{ minWidth: 0 }}>
                <h3 style={{ margin: 0, color: st.text, fontSize: 15, fontWeight: 800 }}>{i + 1}. {e.titre}</h3>
                <p style={{ margin: '4px 0 0', color: st.muted, fontSize: 13, lineHeight: 1.5 }}>{e.texte}</p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
