import { useState } from 'react'
import { useColors } from '../../lib/theme'
import { RAISONS_FORCAGE, forcageValide, questionForcage, libelleBlocage } from '../../lib/sanctions'

// Fenêtre « Il est suspendu. Le convoquer quand même ? » (chantier Discipline,
// bloc 5). Une ligne par joueur suspendu, avec la raison du forçage (liste
// fermée ; « Autre » demande une précision). Rien n'est enregistré ici : la
// fenêtre rend les choix, l'écran appelant les note après la publication.
//
// joueurs : [{ cle, nom, lignes }]  (lignes = suspensions du joueur à la date du match)
// onConfirmer(choix) : choix = { [cle]: { raison, precision } }
export default function FenetreForcage({ joueurs, titreMatch, onConfirmer, onAnnuler }) {
  const colors = useColors()
  const [choix, setChoix] = useState({})
  const complet = joueurs.every(j => forcageValide(choix[j.cle]))
  const maj = (cle, patch) => setChoix(prev => ({ ...prev, [cle]: { ...prev[cle], ...patch } }))
  const champ = { width: '100%', boxSizing: 'border-box', padding: '10px', borderRadius: '8px', border: `1px solid ${colors.border.default}`, background: colors.background.sunken, color: colors.text.primary, fontSize: '14px', minHeight: '44px' }

  return (
    <div onClick={onAnnuler} role="presentation" style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
      <div onClick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Convoquer un joueur suspendu"
        style={{ background: colors.background.surface, border: `1px solid ${colors.border.default}`, borderRadius: '16px', padding: '20px', width: '100%', maxWidth: '520px', maxHeight: '90vh', overflowY: 'auto' }}>
        <p style={{ margin: 0, fontWeight: 700, fontSize: '16px', color: colors.text.primary }}>
          {joueurs.length > 1 ? 'Joueurs suspendus' : 'Joueur suspendu'}
        </p>
        {titreMatch && <p style={{ margin: '2px 0 0', fontSize: '12px', color: colors.text.faint }}>{titreMatch}</p>}
        <p style={{ margin: '10px 0 14px', fontSize: '13px', color: colors.text.secondary }}>
          Le club est informé de chaque forçage : qui, quand et pour quelle raison.
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {joueurs.map(j => {
            const c = choix[j.cle] || {}
            return (
              <div key={j.cle} style={{ border: `1px solid ${colors.border.default}`, borderRadius: '10px', padding: '12px' }}>
                <p style={{ margin: 0, fontSize: '14px', fontWeight: 700, color: colors.text.primary }}>{j.nom}</p>
                <p style={{ margin: '2px 0 4px', fontSize: '13px', color: colors.accent.red, fontWeight: 600 }}>{libelleBlocage(j.lignes)}</p>
                <p style={{ margin: '0 0 8px', fontSize: '13px', color: colors.text.secondary }}>{questionForcage(j.lignes)}</p>
                <select value={c.raison || ''} onChange={e => maj(j.cle, { raison: e.target.value })} aria-label={`Raison du forçage pour ${j.nom}`} style={champ}>
                  <option value="">Choisir la raison</option>
                  {RAISONS_FORCAGE.map(r => <option key={r.code} value={r.code}>{r.libelle}</option>)}
                </select>
                {c.raison === 'autre' && (
                  <textarea value={c.precision || ''} maxLength={300} rows={2} placeholder="Précise la raison"
                    onChange={e => maj(j.cle, { precision: e.target.value })} aria-label={`Précision pour ${j.nom}`}
                    style={{ ...champ, marginTop: '8px', resize: 'vertical' }} />
                )}
              </div>
            )
          })}
        </div>

        <div style={{ display: 'flex', gap: '10px', marginTop: '16px', flexWrap: 'wrap' }}>
          <button type="button" onClick={() => onConfirmer(choix)} disabled={!complet}
            style={{ flex: 1, minHeight: '44px', padding: '0 14px', borderRadius: '8px', border: 'none', background: colors.accent.red, color: '#fff', fontWeight: 700, fontSize: '14px', cursor: complet ? 'pointer' : 'not-allowed', opacity: complet ? 1 : 0.5 }}>
            Convoquer quand même
          </button>
          <button type="button" onClick={onAnnuler}
            style={{ flex: 1, minHeight: '44px', padding: '0 14px', borderRadius: '8px', border: `1px solid ${colors.border.strong}`, background: 'transparent', color: colors.text.primary, fontWeight: 600, fontSize: '14px', cursor: 'pointer' }}>
            Ne pas le convoquer
          </button>
        </div>
      </div>
    </div>
  )
}
