import { useState, useEffect, useCallback, useMemo } from 'react'
import { supabase } from '../../supabase'
import { analyserEquipe } from '../../lib/chargeTravail'

// Lecture unique de la charge d'une équipe (fonction SQL charge_travail_equipe,
// 60 derniers jours). Partagée par l'accueil de Préparation physique (chiffre
// clé du bloc Charge de travail) et par la vue Charge de travail : un seul
// appel, pas de second chargement à l'ouverture du bloc.
export const JOURS_HISTORIQUE = 60

export const jourLocal = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export function useChargeEquipe(equipeId, actif = true) {
  const [lignes, setLignes] = useState(null) // null = chargement
  const [erreur, setErreur] = useState(false)

  const recharger = useCallback(async () => {
    if (!equipeId) { setLignes([]); setErreur(false); return }
    setLignes(null); setErreur(false)
    const depuis = new Date(); depuis.setDate(depuis.getDate() - JOURS_HISTORIQUE)
    const { data, error } = await supabase.rpc('charge_travail_equipe', { p_club_categorie_id: equipeId, p_depuis: jourLocal(depuis) })
    if (error) { setErreur(true); setLignes([]) } else setLignes(data || [])
  }, [equipeId])

  useEffect(() => { if (actif) recharger() }, [actif, recharger])

  const analyse = useMemo(() => (lignes ? analyserEquipe(lignes, jourLocal(new Date())) : null), [lignes])
  return { lignes, erreur, recharger, analyse }
}
