// Alertes d'évaluation en haut du tableau de bord joueur (et parent, en lecture) :
//  - « pré-remplis ta fiche » : l'éducateur a autorisé l'auto-évaluation, elle n'est ni verrouillée ni commencée ;
//  - « ta fiche est prête » : l'éducateur a terminé une évaluation et l'a rendue visible, pas encore consultée.
// Rien n'est stocké en base : « déjà vu » est retenu sur l'appareil (localStorage, un repère par fiche terminée).
// Les droits sont tenus par la base : le joueur ne reçoit que les évaluations qu'il a le droit de lire.
import { useState, useEffect, useCallback } from 'react'
import { supabase } from '../supabase'
import { useColors } from '../lib/theme'

const cle = (id) => `df_eval_vue_${id}`
const lireVu = (id) => { try { return localStorage.getItem(cle(id)) } catch { return null } }
const ecrireVu = (id, v) => { try { localStorage.setItem(cle(id), v) } catch { /* sans stockage : l'alerte reste, sans gravité */ } }

export default function AlerteEvaluationJoueur({ joueurId, parent = false, rafraichir, onOuvrir }) {
  const colors = useColors()
  const [alertes, setAlertes] = useState([])
  const [vus, setVus] = useState(0) // force le rendu après « fermer »

  const charger = useCallback(async () => {
    if (!joueurId) return
    const { data, error } = await supabase.from('evaluations')
      .select('id, equipe_joueur_id, educateur_id, numero, nature, statut, termine_le, updated_at, visible_joueur, autorise_prefill_joueur, verrouillee_joueur, evaluation_resultats(source)')
      .eq('joueur_id', joueurId).eq('nature', 'evaluation')
    if (error || !data) return
    const liste = []
    for (const e of data) {
      const nom = e.numero ? `Évaluation ${e.numero}` : 'Une évaluation'
      const aCommence = (e.evaluation_resultats || []).some(r => r.source === 'joueur')
      if (!parent && e.statut !== 'terminee' && e.autorise_prefill_joueur && !e.verrouillee_joueur && !aCommence) {
        liste.push({ id: e.id, type: 'remplir', nom, e })
      } else if (e.statut === 'terminee' && e.visible_joueur) {
        const repere = e.termine_le || e.updated_at || 'x'
        if (lireVu(e.id) !== repere) liste.push({ id: e.id, type: 'prete', nom, e, repere })
      }
    }
    setAlertes(liste)
  }, [joueurId, parent])

  useEffect(() => { charger() }, [charger, rafraichir])

  const visibles = alertes.filter(a => a.type === 'remplir' || lireVu(a.id) !== a.repere)
  void vus
  if (!visibles.length) return null

  const ouvrir = (a) => {
    if (a.type === 'prete') { ecrireVu(a.id, a.repere); setVus(v => v + 1) }
    onOuvrir?.({ equipeJoueurId: a.e.equipe_joueur_id, educateurId: a.e.educateur_id })
  }
  const fermer = (a) => { ecrireVu(a.id, a.repere); setVus(v => v + 1) }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, margin: '0 0 16px' }}>
      {visibles.map(a => {
        const couleur = a.type === 'remplir' ? colors.accent.amber : (colors.accent.success || '#4ade80')
        return (
          <div key={a.id + a.type} role="status" style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', background: couleur + '15', border: `1px solid ${couleur}66`, borderLeft: `4px solid ${couleur}`, borderRadius: 12, padding: '12px 14px' }}>
            <div style={{ flex: '1 1 220px', minWidth: 0 }}>
              <div style={{ color: colors.text.primary, fontWeight: 800, fontSize: 14 }}>
                {a.type === 'remplir' ? `${a.nom} : à toi de jouer` : (parent ? `${a.nom} : la fiche est prête` : `${a.nom} : ta fiche est prête`)}
              </div>
              <div style={{ color: colors.text.secondary, fontSize: 12, marginTop: 2, lineHeight: 1.45 }}>
                {a.type === 'remplir'
                  ? "Ton éducateur te demande de te noter avant lui. Pré-remplis ta fiche d'évaluation : ça prend quelques minutes."
                  : "L'éducateur a terminé l'évaluation. Tu peux la consulter."}
              </div>
            </div>
            <button type="button" onClick={() => ouvrir(a)}
              style={{ minHeight: 40, padding: '8px 16px', borderRadius: 999, border: 'none', background: couleur, color: '#0a0a0a', fontWeight: 800, fontSize: 13, cursor: 'pointer', fontFamily: 'Barlow, sans-serif' }}>
              {a.type === 'remplir' ? 'Remplir ma fiche' : 'Voir la fiche'}
            </button>
            {a.type === 'prete' && (
              <button type="button" onClick={() => fermer(a)} aria-label="Masquer cette alerte"
                style={{ background: 'none', border: 'none', color: colors.text.faint, fontSize: 22, cursor: 'pointer', lineHeight: 1, minWidth: 36, minHeight: 36 }}>×</button>
            )}
          </div>
        )
      })}
    </div>
  )
}
