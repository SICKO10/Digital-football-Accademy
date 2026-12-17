import { supabase } from '../supabase'

// Retire du stockage un fichier qui vient d'être remplacé (logo, bannière, preuve),
// pour ne pas accumuler d'anciennes versions que plus rien n'affiche.
// À appeler seulement APRÈS que la nouvelle adresse est bien enregistrée en base.
// Garde-fous : uniquement dans le dossier attendu (`prefixe`), jamais le nouveau fichier.
// La règle du stockage n'autorise que les fichiers envoyés par le compte connecté :
// sinon la suppression est simplement ignorée. Un échec ne bloque jamais l'utilisateur.
export async function retirerAncienFichier(bucket, ancienneUrl, nouveauChemin, prefixe) {
  if (!ancienneUrl || !prefixe) return
  const chemin = decodeURIComponent((ancienneUrl.split(`/object/public/${bucket}/`)[1] || '').split('?')[0])
  if (!chemin || chemin.includes('..') || chemin === nouveauChemin || !chemin.startsWith(prefixe)) return
  try {
    const { error } = await supabase.storage.from(bucket).remove([chemin])
    if (error) console.error('Ancien fichier non retiré :', error)
  } catch (e) {
    console.error('Ancien fichier non retiré :', e)
  }
}
