import { supabase } from '../supabase'

// « Reprise possible ? » : une blessure non guérie pour laquelle le joueur a
// répondu « Présent » à un événement (entraînement, match ou sondage de
// catégorie) APRÈS que la blessure soit connue de l'éducateur, et après le
// dernier « Pas encore » (reprise_vue_le).
//
// Repère de comparaison : la date de la réponse (updated_at) contre le plus
// récent de created_at (la blessure existe côté éducateur) et reprise_vue_le.
// Une réponse « Présent » donnée AVANT la blessure ne déclenche donc jamais
// d'alerte. Aucune clôture automatique : l'éducateur décide.
//
// joueurs : lignes equipe_joueurs (id, joueur_id, prenom, nom).
// Renvoie [{ blessure, joueur, reponseLe }], une entrée par déclaration.
export async function chargerReprisesPossibles(joueurs) {
  const ids = (joueurs || []).map(j => j.id).filter(Boolean)
  if (ids.length === 0) return []

  const { data: blessures } = await supabase.from('blessures').select('*')
    .in('equipe_joueur_id', ids).neq('statut', 'gueri')
  if (!blessures?.length) return []

  const parEquipeJoueur = new Map(joueurs.map(j => [j.id, j]))
  const avecCompte = blessures.filter(b => parEquipeJoueur.get(b.equipe_joueur_id)?.joueur_id)
  if (avecCompte.length === 0) return []

  const seuilDe = (b) => {
    const t = [b.created_at, b.reprise_vue_le].filter(Boolean).map(d => new Date(d).getTime())
    return Math.max(...t)
  }
  const plusAncien = new Date(Math.min(...avecCompte.map(seuilDe))).toISOString()
  const comptes = [...new Set(avecCompte.map(b => parEquipeJoueur.get(b.equipe_joueur_id).joueur_id))]

  const [{ data: dispos }, { data: disposCat }] = await Promise.all([
    supabase.from('disponibilites').select('joueur_id, updated_at').eq('statut', 'present').in('joueur_id', comptes).gt('updated_at', plusAncien),
    supabase.from('disponibilites_categorie').select('joueur_id, updated_at').eq('statut', 'present').in('joueur_id', comptes).gt('updated_at', plusAncien),
  ])

  // Dernière réponse « Présent » de chaque compte.
  const derniere = new Map()
  for (const r of [...(dispos || []), ...(disposCat || [])]) {
    const t = new Date(r.updated_at).getTime()
    if (!derniere.has(r.joueur_id) || t > derniere.get(r.joueur_id)) derniere.set(r.joueur_id, t)
  }

  const vues = new Set()
  const resultat = []
  for (const b of avecCompte) {
    const joueur = parEquipeJoueur.get(b.equipe_joueur_id)
    const t = derniere.get(joueur.joueur_id)
    if (!t || t <= seuilDe(b)) continue
    const cle = b.declaration_id || b.id
    if (vues.has(cle)) continue
    vues.add(cle)
    resultat.push({ blessure: b, joueur, reponseLe: new Date(t).toISOString() })
  }
  return resultat.sort((a, b) => b.reponseLe.localeCompare(a.reponseLe))
}
