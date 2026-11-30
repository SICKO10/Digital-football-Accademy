import { useEffect, useState, useCallback } from 'react'
import { supabase } from '../../supabase'
import { useColors } from '../../lib/theme'
import { chargerDecisionsASaisir } from '../../lib/sanctions'
import BlocDisciplineJoueur from './BlocDisciplineJoueur'

// Alertes « décision de la commission à saisir » (bloc 4 du chantier Discipline),
// pour l'accueil éducateur et l'accueil club. Un rouge, ou un match qui fait
// atteindre 3 jaunes encore comptés, donne une alerte tant que rien n'a été
// décidé. Deux sorties : saisir la sanction (formulaire pré-rempli) ou
// « Pas de sanction » (enregistré, l'alerte ne revient pas).
// onCount : reçoit le nombre d'alertes affichées (pour le badge du panneau).
// Aucune alerte, ou lecture impossible : rien n'est affiché.

const dateCourte = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })

export default function DecisionsASaisir({ onCount }) {
  const colors = useColors()
  const [alertes, setAlertes] = useState([])
  const [saisie, setSaisie] = useState(null) // alerte dont le formulaire est ouvert
  const [confirmation, setConfirmation] = useState(null) // alerte en attente de « Pas de sanction » confirmé
  const [erreur, setErreur] = useState('')
  const [enCours, setEnCours] = useState(false)
  const [rechargement, setRechargement] = useState(0)

  useEffect(() => {
    let annule = false
    chargerDecisionsASaisir(supabase)
      .then(liste => { if (!annule) setAlertes(liste) })
      .catch(e => { console.warn('Discipline : alertes indisponibles', e?.message); if (!annule) setAlertes([]) })
    return () => { annule = true }
  }, [rechargement])

  useEffect(() => { onCount?.(alertes.length) }, [alertes.length, onCount])

  const recharger = useCallback(() => { setSaisie(null); setConfirmation(null); setErreur(''); setRechargement(n => n + 1) }, [])

  const pasDeSanction = async (a) => {
    setEnCours(true); setErreur('')
    const { error } = await supabase.from('alertes_discipline_traitees')
      .insert({ equipe_joueur_id: a.equipe_joueur_id, nature: a.nature, match_id: a.match_id })
    setEnCours(false)
    if (error) {
      const droit = /droit insuffisant|row-level|permission denied/i.test(error.message || '')
      setErreur(droit ? 'Tu n\'as pas le droit de traiter cette alerte (lecture seule).' : `Enregistrement impossible : ${error.message}`)
      return
    }
    recharger()
  }

  if (!alertes.length) return null

  const bouton = (couleur, plein = false) => ({
    background: plein ? couleur : 'none', color: plein ? '#fff' : couleur, border: `1px solid ${couleur}`, borderRadius: '8px',
    padding: '6px 10px', fontSize: '12px', fontWeight: 700, cursor: 'pointer', minHeight: '36px', fontFamily: 'inherit',
  })

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '8px' }}>
      {alertes.map(a => {
        const cle = `${a.equipe_joueur_id}_${a.nature}_${a.match_id}`
        const titre = a.nature === 'rouge'
          ? `${a.nom} : carton rouge, décision de la commission à saisir`
          : `${a.nom} : 3 avertissements, décision de la commission à saisir`
        const sousTitre = `Match du ${dateCourte(a.date)}${a.adversaire ? ` contre ${a.adversaire}` : ''}`
        const enConfirmation = confirmation === cle
        return (
          <div key={cle} style={{ padding: '10px', background: colors.background.raised, border: `1px solid ${colors.accent.red}30`, borderLeft: `3px solid ${colors.accent.red}`, borderRadius: '10px', minWidth: 0 }}>
            <p style={{ margin: 0, fontSize: '13px', fontWeight: 600, color: colors.text.primary }}>{titre}</p>
            <p style={{ margin: '2px 0 8px', fontSize: '11px', color: colors.text.faint }}>{sousTitre}</p>
            {enConfirmation ? (
              <div>
                <p style={{ margin: '0 0 8px', fontSize: '12px', color: colors.text.secondary }}>Confirmer : la commission n'a prononcé aucune sanction pour ce match. L'alerte ne reviendra pas.</p>
                {erreur && <p role="alert" style={{ margin: '0 0 8px', fontSize: '12px', fontWeight: 700, color: colors.accent.red }}>{erreur}</p>}
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button type="button" disabled={enCours} onClick={() => pasDeSanction(a)} style={{ ...bouton(colors.accent.blue, true), opacity: enCours ? 0.6 : 1 }}>{enCours ? 'Enregistrement…' : 'Oui, pas de sanction'}</button>
                  <button type="button" disabled={enCours} onClick={() => { setConfirmation(null); setErreur('') }} style={bouton(colors.text.faint)}>Retour</button>
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button type="button" onClick={() => { setErreur(''); setSaisie(a) }} style={bouton(colors.accent.blue, true)}>Saisir la décision</button>
                <button type="button" onClick={() => { setErreur(''); setConfirmation(cle) }} style={bouton(colors.text.secondary)}>Pas de sanction</button>
              </div>
            )}
          </div>
        )
      })}

      {saisie && (
        <div onClick={() => setSaisie(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
          <div onClick={e => e.stopPropagation()} style={{ background: colors.background.surface, border: `1px solid ${colors.border.default}`, borderRadius: '16px', padding: '20px', width: '100%', maxWidth: '560px', maxHeight: '90vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
              <div style={{ minWidth: 0 }}>
                <p style={{ margin: 0, fontWeight: 700, fontSize: '15px', color: colors.text.primary }}>{saisie.nom}</p>
                <p style={{ margin: '2px 0 0', fontSize: '12px', color: colors.text.faint }}>
                  {saisie.nature === 'rouge' ? 'Carton rouge' : '3 avertissements'} · match du {dateCourte(saisie.date)}
                </p>
              </div>
              <button type="button" onClick={() => setSaisie(null)} aria-label="Fermer" style={{ background: 'none', border: 'none', color: colors.text.faint, fontSize: '20px', cursor: 'pointer', minWidth: '36px', minHeight: '36px' }}>✕</button>
            </div>
            <BlocDisciplineJoueur
              ficheId={saisie.equipe_joueur_id}
              prefill={{
                motif: saisie.nature === 'cumul' ? 'cumul_avertissements' : '',
                origineMatchId: saisie.match_id,
                origineNature: saisie.nature,
              }}
              onChange={recharger}
            />
          </div>
        </div>
      )}
    </div>
  )
}
