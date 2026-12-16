// Compte entreprise d'un sponsor.
// À l'inscription, les données de l'entreprise sont gardées dans les
// métadonnées du compte (user_metadata.entreprise_sponsor). Le compte
// entreprise est créé dès qu'une session existe : juste après l'inscription,
// ou à la première connexion si l'e-mail devait d'abord être confirmé.
// creer_compte_sponsor est idempotente : un double appel ne crée rien de plus.
import { supabase } from '../supabase'

// Renvoie { compte, erreur }. compte = ligne de mon_compte_sponsor ou null.
export async function assurerCompteSponsor() {
  const { data: existant, error: errLecture } = await supabase.rpc('mon_compte_sponsor')
  if (errLecture) return { compte: null, erreur: errLecture }
  if (existant && existant.length > 0) return { compte: existant[0], erreur: null }

  const { data: { user } } = await supabase.auth.getUser()
  const e = user?.user_metadata?.entreprise_sponsor
  if (!e) return { compte: null, erreur: null }

  const { error } = await supabase.rpc('creer_compte_sponsor', {
    p_raison_sociale: e.raison_sociale,
    p_siret: e.siret,
    p_secteur: e.secteur,
    p_adresse: e.adresse || null,
    p_contact_nom: e.contact_nom || null,
    p_contact_email: e.contact_email || null,
    p_contact_telephone: e.contact_telephone || null,
  })
  if (error) return { compte: null, erreur: error }

  const { data: apres, error: errApres } = await supabase.rpc('mon_compte_sponsor')
  if (errApres) return { compte: null, erreur: errApres }
  return { compte: apres?.[0] || null, erreur: null }
}
