// Ressenti RPE d'une séance ou d'un match : le seul endroit qui lit les
// réponses des joueurs et qui calcule les chiffres affichés (écran Par séance
// de Charge de travail, résumé dans la séance ouverte). Les fonctions de calcul
// sont pures (testées dans tests/ressentiRpe.test.js) ; seule
// chargerRessentiRpe parle à la base.
import { rpeDeReponse } from './rpe.js'
import { fetchToutesLignesIn } from './supabasePagination.js'

// Lit les réponses et les absences déclarées des demandes données (une seule
// requête par table, paginée). Un échec sur les absences (table absente) ne
// doit pas bloquer les réponses.
export async function chargerRessentiRpe(supabase, demandes) {
  const ids = (demandes || []).map(d => d.id)
  if (ids.length === 0) return { reponses: [], absences: [] }
  // ~25 réponses par demande : dépasse 1000 en une saison.
  const { data: reponses } = await fetchToutesLignesIn(ids, p => supabase.from('seances_notes_joueurs')
    .select('*, profiles:profiles_public!seances_notes_joueurs_joueur_id_fkey(prenom, nom, avatar_url)').in('demande_id', p).order('id'))
  const { data: absences } = await supabase.from('seances_notes_absences')
    .select('demande_id, joueur_id, profiles:profiles_public!seances_notes_absences_joueur_id_fkey(prenom, nom)').in('demande_id', ids)
  return { reponses: reponses || [], absences: absences || [] }
}

// Au plus une réponse par joueur : la plus récente gagne (created_at, à
// défaut le dernier lu). La base l'interdit déjà (index unique), l'écran ne
// dépend plus de cette garantie.
export function dedoublonnerReponses(reponses) {
  const parJoueur = new Map()
  for (const r of reponses || []) {
    const vu = parJoueur.get(r.joueur_id)
    if (!vu || String(r.created_at || '') >= String(vu.created_at || '')) parJoueur.set(r.joueur_id, r)
  }
  return [...parJoueur.values()]
}

// Au plus une absence par joueur ; une réponse prime sur une absence (même
// règle que la fonction SQL de la charge de travail).
export function dedoublonnerAbsences(absences, reponses) {
  const ontRepondu = new Set((reponses || []).map(r => r.joueur_id))
  const parJoueur = new Map()
  for (const a of absences || []) {
    if (!ontRepondu.has(a.joueur_id) && !parJoueur.has(a.joueur_id)) parJoueur.set(a.joueur_id, a)
  }
  return [...parJoueur.values()]
}

// Pas de colonne « humeur » en base : dérivée du plaisir (1 à 5), nuancée à la
// baisse quand l'effort était très dur (RPE 8 ou plus) et le plaisir bas (3 ou
// moins). Clés : tres_bien, bien, moyen, difficile.
export function niveauRessenti(r) {
  const effortDur = (rpeDeReponse(r)?.valeur ?? 0) >= 8 && r.notion_plaisir <= 3
  const score = r.notion_plaisir - (effortDur ? 1 : 0)
  return score >= 4 ? 'tres_bien' : score >= 3 ? 'bien' : score >= 2 ? 'moyen' : 'difficile'
}
export const NIVEAUX_RESSENTI = ['tres_bien', 'bien', 'moyen', 'difficile']

const moyenne = (valeurs) => valeurs.length ? valeurs.reduce((a, v) => a + v, 0) / valeurs.length : null

// Thèmes retenus : mots_cles est un texte libre ; on le découpe sur , ; / et
// retours à la ligne, on compte sans tenir compte de la casse et on garde les
// `max` plus cités (à égalité, le premier rencontré).
export function themesRetenus(reponses, max = 3) {
  const compte = new Map()
  for (const r of reponses || []) {
    const vus = new Set()
    for (const brut of String(r.mots_cles || '').split(/[,;/\n]+/)) {
      const mot = brut.trim().replace(/^[.\s]+|[.\s]+$/g, '')
      if (!mot) continue
      const cle = mot.toLowerCase()
      if (vus.has(cle)) continue // un joueur qui répète un mot ne compte qu'une fois
      vus.add(cle)
      const c = compte.get(cle)
      if (c) c.nb += 1; else compte.set(cle, { mot, nb: 1 })
    }
  }
  return [...compte.values()].sort((a, b) => b.nb - a.nb).slice(0, max).map(c => c.mot)
}

// Résumé d'une demande. `reponses` et `absences` peuvent contenir celles
// d'autres demandes : on garde celles de cette demande.
// - total : la liste figée des joueurs visés (joueurs_cibles). Sans liste
//   (anciennes demandes), null : on n'invente pas de total, et on ne retombe
//   jamais sur l'effectif du jour. Jamais un total plus petit que le nombre de
//   réponses.
// - rpe : { valeur, estime } ; estime = au moins une réponse convertie depuis
//   l'ancienne charge de travail sur 5.
export function resumeDemande(demande, reponses, absences) {
  const propres = dedoublonnerReponses((reponses || []).filter(r => r.demande_id === demande.id))
  const absents = dedoublonnerAbsences((absences || []).filter(a => a.demande_id === demande.id), propres)
  const rpes = propres.map(rpeDeReponse).filter(Boolean)
  const cibles = Array.isArray(demande.joueurs_cibles) ? demande.joueurs_cibles.length : 0
  const total = cibles > 0 && cibles >= propres.length ? cibles : null
  const repartition = Object.fromEntries(NIVEAUX_RESSENTI.map(n => [n, 0]))
  for (const r of propres) repartition[niveauRessenti(r)] += 1
  return {
    reponses: propres,
    absents,
    nbReponses: propres.length,
    nbAbsents: absents.length,
    total,
    rpe: rpes.length ? { valeur: moyenne(rpes.map(x => x.valeur)), estime: rpes.some(x => x.estime) } : null,
    plaisir: moyenne(propres.map(r => r.notion_plaisir)),
    themes: themesRetenus(propres),
    repartition,
  }
}

// Texte « 23 réponses » ou « 17 réponses / 21 » (sans total connu : pas de « / N »).
export function libelleReponses(resume) {
  const n = resume.nbReponses
  return `${n} réponse${n !== 1 ? 's' : ''}${resume.total != null ? ` / ${resume.total}` : ''}`
}
