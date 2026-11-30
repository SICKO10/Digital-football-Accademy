import { typeMatch } from './sanctions.js'
import { bornesDatesSaison } from './saison.js'

// Bilan fair-play (bloc 11 du chantier Discipline).
// Cartons par match de l'équipe, début de saison comparé à la période récente.
// Règles :
//  - seuls les matchs officiels comptent (championnat, coupe) ; amical, tournoi
//    et texte libre sont écartés ;
//  - un match dont personne n'a de ligne de stats (feuille jamais saisie) est
//    écarté : sinon il ferait croire à zéro carton ;
//  - un rouge compte pour un carton, un jaune aussi.

// Sous ce nombre de matchs saisis, on n'affiche aucun chiffre de comparaison.
export const MIN_MATCHS_BILAN = 6

// matchs : [{ id, date, competition, club_categorie_id }]
// stats  : [{ match_id, carton_jaune, carton_rouge }] (une ligne par joueur)
export const bilanFairPlay = (matchs, stats, saison, { min = MIN_MATCHS_BILAN } = {}) => {
  const b = bornesDatesSaison(saison)
  const parMatch = new Map()
  for (const s of stats || []) {
    const m = parMatch.get(s.match_id) || { lignes: 0, jaunes: 0, rouges: 0 }
    m.lignes += 1
    if (s.carton_jaune) m.jaunes += 1
    if (s.carton_rouge) m.rouges += 1
    parMatch.set(s.match_id, m)
  }
  const retenus = []
  let ecartes = 0
  for (const m of matchs || []) {
    const d = String(m.date || '').slice(0, 10)
    if (!d || d < b.debut || d > b.fin) continue
    if (typeMatch(m.competition) !== 'officiel') { ecartes += 1; continue }
    const c = parMatch.get(m.id)
    if (!c) { ecartes += 1; continue }
    retenus.push({ id: m.id, date: d, jaunes: c.jaunes, rouges: c.rouges, cartons: c.jaunes + c.rouges })
  }
  retenus.sort((a, z) => a.date.localeCompare(z.date) || String(a.id).localeCompare(String(z.id)))
  const total = retenus.reduce((n, m) => n + m.cartons, 0)
  const moyenne = (liste) => liste.length ? liste.reduce((n, m) => n + m.cartons, 0) / liste.length : null
  const suffisant = retenus.length >= min
  const moitie = Math.floor(retenus.length / 2)
  const debut = suffisant ? retenus.slice(0, moitie) : []
  const recent = suffisant ? retenus.slice(retenus.length - moitie) : []
  const mDebut = moyenne(debut)
  const mRecent = moyenne(recent)
  let tendance = null
  if (suffisant) tendance = mRecent < mDebut ? 'baisse' : mRecent > mDebut ? 'hausse' : 'stable'
  return {
    matchs: retenus, nbMatchs: retenus.length, ecartes, total,
    jaunes: retenus.reduce((n, m) => n + m.jaunes, 0), rouges: retenus.reduce((n, m) => n + m.rouges, 0),
    moyenne: moyenne(retenus), suffisant, manque: suffisant ? 0 : min - retenus.length,
    moyenneDebut: mDebut, moyenneRecent: mRecent, nbParMoitie: moitie, tendance,
  }
}

export const formaterMoyenne = (n) => (n == null ? '' : n.toFixed(1).replace('.', ','))

// Charge matchs et stats (RLS : chacun ne voit que les siens). Deux lectures, par lots.
export const chargerBilanFairPlay = async (supabase, { educateurIds = [], categorieIds = [] } = {}) => {
  let q = supabase.from('matchs_equipe').select('id, date, competition, club_categorie_id, educateur_id')
  if (educateurIds.length) q = q.in('educateur_id', educateurIds)
  else if (categorieIds.length) q = q.in('club_categorie_id', categorieIds)
  else return { matchs: [], stats: [] }
  const { data: matchs, error } = await q.limit(2000)
  if (error) throw new Error(`matchs_equipe : ${error.message}`)
  const ids = (matchs || []).map(m => m.id)
  const stats = []
  for (let i = 0; i < ids.length; i += 150) {
    const { data, error: e2 } = await supabase.from('stats_match').select('match_id, carton_jaune, carton_rouge').in('match_id', ids.slice(i, i + 150))
    if (e2) throw new Error(`stats_match : ${e2.message}`)
    stats.push(...(data || []))
  }
  return { matchs: matchs || [], stats }
}
