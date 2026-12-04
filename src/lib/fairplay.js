import { typeMatch } from './sanctions.js'
import { bornesDatesSaison } from './saison.js'
import { etatCartons } from './disciplineCartons.js'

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
// stats  : [{ match_id, joueur_id, carton_jaune, carton_rouge }] (une ligne par joueur)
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
  let q = supabase.from('matchs_equipe').select('id, date, competition, club_categorie_id, educateur_id, adversaire')
  if (educateurIds.length) q = q.in('educateur_id', educateurIds)
  else if (categorieIds.length) q = q.in('club_categorie_id', categorieIds)
  else return { matchs: [], stats: [] }
  const { data: matchs, error } = await q.limit(2000)
  if (error) throw new Error(`matchs_equipe : ${error.message}`)
  const ids = (matchs || []).map(m => m.id)
  const stats = []
  for (let i = 0; i < ids.length; i += 150) {
    const { data, error: e2 } = await supabase.from('stats_match').select('match_id, joueur_id, carton_jaune, carton_rouge').in('match_id', ids.slice(i, i + 150))
    if (e2) throw new Error(`stats_match : ${e2.message}`)
    stats.push(...(data || []))
  }
  return { matchs: matchs || [], stats }
}

// ---------------------------------------------------------------------------
// Cartons par joueur (page Discipline)
// Règles affichées au staff :
//  - un rouge : suspension immédiate (dès le prochain match officiel) ;
//  - trois jaunes dans la période de 3 mois : pas de suspension immédiate, le
//    joueur manque le DEUXIÈME match officiel qui suit le dernier match où il a
//    reçu un jaune.
// La commission peut décider plus ; la sanction saisie par le club prime
// (elle est affichée à part).
// ---------------------------------------------------------------------------

export const GRAVITE_STATUT = { rouge: 4, trois: 3, menace: 2, purge: 1, rouge_passe: 1, aucun: 0 }

// joueurs : Map ou objet id -> { prenom, nom, club_categorie_id }
export const bilanJoueurs = (matchs, stats, joueurs, saison, aujourdHui) => {
  const b = bornesDatesSaison(saison)
  const info = joueurs instanceof Map ? joueurs : new Map(Object.entries(joueurs || {}))
  const officiels = []
  const parId = new Map()
  for (const m of matchs || []) {
    const d = String(m.date || '').slice(0, 10)
    if (!d || d < b.debut || d > b.fin || typeMatch(m.competition) !== 'officiel') continue
    const x = { id: m.id, date: d, cat: m.club_categorie_id || null, adversaire: String(m.adversaire || '').trim() }
    officiels.push(x); parId.set(m.id, x)
  }
  const datesEquipe = (cat) => officiels.filter(x => x.cat === (cat || null)).map(x => x.date).sort()
  const cartons = new Map()
  for (const l of stats || []) {
    const m = parId.get(l.match_id)
    if (!m || !l.joueur_id || (!l.carton_jaune && !l.carton_rouge)) continue
    const c = cartons.get(l.joueur_id) || { jaunes: [], rouges: [], matchs: [] }
    if (l.carton_jaune) c.jaunes.push(m.date)
    if (l.carton_rouge) c.rouges.push(m.date)
    c.matchs.push({ date: m.date, adversaire: m.adversaire, jaune: !!l.carton_jaune, rouge: !!l.carton_rouge })
    cartons.set(l.joueur_id, c)
  }
  const lignes = []
  for (const [id, c] of cartons) {
    const j = info.get(id) || {}
    const calendrier = datesEquipe(j.club_categorie_id)
    const dernierRouge = [...c.rouges].sort().pop() || null
    const dernierJaune = [...c.jaunes].sort().pop() || null
    const etat = etatCartons(c.jaunes, aujourdHui)
    let statut = 'aucun', dateEffet = null, dateRef = null
    // Rouge : suspension immédiate, au prochain match officiel de l'équipe.
    if (dernierRouge) {
      const apres = calendrier.filter(d => d > dernierRouge)
      const prochain = apres[0] || null
      dateRef = dernierRouge
      if (!prochain || prochain > aujourdHui) { statut = 'rouge'; dateEffet = prochain } else statut = 'rouge_passe'
    }
    // Trois jaunes : le deuxième match officiel qui suit le dernier jaune.
    if (statut !== 'rouge' && etat.etat === 'trois' && dernierJaune) {
      const apres = calendrier.filter(d => d > dernierJaune)
      const second = apres[1] || null
      dateRef = dernierJaune
      if (second && second <= aujourdHui) statut = 'purge'
      else { statut = 'trois'; dateEffet = second }
    } else if (statut === 'aucun' && etat.etat === 'menace') {
      statut = 'menace'; dateRef = dernierJaune
    }
    lignes.push({
      id, nom: `${j.prenom || ''} ${j.nom || ''}`.trim() || 'Joueur', club_categorie_id: j.club_categorie_id || null,
      jaunes: c.jaunes.length, rouges: c.rouges.length, jaunesActifs: etat.actifs, statut, dateEffet, dateRef,
      matchsCartons: [...c.matchs].sort((a, z) => z.date.localeCompare(a.date)),
      dernierCarton: [dernierJaune, dernierRouge].filter(Boolean).sort().pop(),
    })
  }
  return lignes.sort((a, z) => (GRAVITE_STATUT[z.statut] - GRAVITE_STATUT[a.statut])
    || (z.rouges + z.jaunes) - (a.rouges + a.jaunes) || a.nom.localeCompare(z.nom, 'fr'))
}

// Noms et équipe des joueurs qui ont au moins un carton (une lecture par lots).
export const chargerJoueursCartons = async (supabase, stats = []) => {
  const ids = [...new Set(stats.filter(s => (s.carton_jaune || s.carton_rouge) && s.joueur_id).map(s => s.joueur_id))]
  const out = new Map()
  for (let i = 0; i < ids.length; i += 150) {
    const { data, error } = await supabase.from('equipe_joueurs').select('id, prenom, nom, club_categorie_id').in('id', ids.slice(i, i + 150))
    if (error) throw new Error(`equipe_joueurs : ${error.message}`)
    for (const j of data || []) out.set(j.id, j)
  }
  return out
}
