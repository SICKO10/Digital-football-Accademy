// Nettoyage planifié du stockage (PLAN-nettoyage-stockage.md, bloc 4).
//
// Appelée chaque nuit par la tâche pg_cron `nettoyage-stockage-fiches`
// (supabase_nettoyage_planifie_bloc4.sql), sans jeton : verify_jwt = false.
// Pas de secret à protéger : la fonction n'agit que selon les réglages en base
// (table nettoyage_stockage_reglages), une seule fois par jour et par cible
// (verrou en base), et ne renvoie que des compteurs. Un appel venu d'ailleurs
// ne peut donc rien faire de plus que lancer en avance le passage du jour.
//
// Mode « a_blanc » : les fichiers repérés sont seulement notés au journal.
// Mode « reel » : pour chaque PDF, les séances qui pointent encore vers lui
// sont détachées (fichier_url vide, l'app recrée un PDF léger au partage),
// puis le fichier est supprimé par l'API Storage. Si la suppression échoue,
// le PDF devient orphelin et sera repris au passage suivant.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const CIBLES_CONNUES = ['fiches']
const BUCKET = 'documents'

const reponse = (corps: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(corps), { status, headers: { 'Content-Type': 'application/json' } })

const texteErreur = (e: unknown) =>
  String((e as { message?: string })?.message ?? e).slice(0, 500)

type Passage = { passage_id: number; mode: 'a_blanc' | 'reel'; delai_jours: number; max_par_passage: number }
type Candidat = { chemin: string; octets: number; fichier_cree_le: string; seance_ids: string[]; raison: 'orphelin' | 'ancien' }

Deno.serve(async (req) => {
  if (req.method !== 'POST') return reponse({ error: 'Méthode non autorisée' }, 405)

  let cible = 'fiches'
  try {
    const corps = await req.json()
    if (typeof corps?.cible === 'string') cible = corps.cible
  } catch { /* corps vide : cible par défaut */ }
  if (!CIBLES_CONNUES.includes(cible)) return reponse({ error: 'Cible inconnue' }, 400)

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    { auth: { persistSession: false } },
  )

  const { data: debut, error: errDebut } = await supabase.rpc('nettoyage_commencer', { p_cible: cible })
  if (errDebut) {
    console.error('nettoyage_commencer:', errDebut)
    return reponse({ error: 'Démarrage impossible' }, 500)
  }
  const passage: Passage | undefined = Array.isArray(debut) ? debut[0] : debut
  if (!passage) return reponse({ ok: true, deja_fait: true })

  let nbCandidats = 0
  let nbSupprimes = 0
  let nbErreurs = 0
  let octetsLiberes = 0
  let message: string | null = null

  const noter = async (ligne: Record<string, unknown>) => {
    const { error } = await supabase.from('nettoyage_stockage_journal').insert(ligne)
    if (error) console.error('journal:', error)
  }

  try {
    const { data, error } = await supabase.rpc('nettoyage_fiches_candidats', {
      p_delai: passage.delai_jours,
      p_limite: passage.max_par_passage,
    })
    if (error) throw error
    const candidats = (data ?? []) as Candidat[]
    nbCandidats = candidats.length

    for (const c of candidats) {
      const ligne = {
        passage_id: passage.passage_id,
        bucket: BUCKET,
        chemin: c.chemin,
        octets: c.octets,
        fichier_cree_le: c.fichier_cree_le,
        seance_ids: c.seance_ids ?? [],
        raison: c.raison,
      }

      if (passage.mode !== 'reel') {
        await noter({ ...ligne, action: 'a_blanc' })
        continue
      }

      try {
        const { error: errDetache } = await supabase.rpc('nettoyage_fiches_detacher', { p_chemin: c.chemin })
        if (errDetache) throw errDetache
        const { error: errSuppr } = await supabase.storage.from(BUCKET).remove([c.chemin])
        if (errSuppr) throw errSuppr
        nbSupprimes++
        octetsLiberes += Number(c.octets) || 0
        await noter({ ...ligne, action: 'supprime' })
      } catch (e) {
        nbErreurs++
        await noter({ ...ligne, action: 'erreur', erreur: texteErreur(e) })
      }
    }
  } catch (e) {
    nbErreurs++
    message = texteErreur(e)
    console.error('nettoyage:', e)
  }

  const { error: errFin } = await supabase
    .from('nettoyage_stockage_passages')
    .update({
      termine_le: new Date().toISOString(),
      nb_candidats: nbCandidats,
      nb_supprimes: nbSupprimes,
      octets_liberes: octetsLiberes,
      nb_erreurs: nbErreurs,
      message,
    })
    .eq('id', passage.passage_id)
  if (errFin) console.error('fin du passage:', errFin)

  return reponse({ ok: nbErreurs === 0, mode: passage.mode, candidats: nbCandidats, supprimes: nbSupprimes, erreurs: nbErreurs })
})
