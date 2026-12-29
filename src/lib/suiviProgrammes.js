// Suivi des programmes physiques : calculs purs à partir des lignes déjà
// chargées (séances du programme, cochages des joueurs, liste des joueurs).
// Aucun appel Supabase ici : tout est testable seul.
//
// Règles :
// - une séance « à faire » est une séance qui n'est pas du repos ;
// - une séance est « échue » quand sa date prévue est passée (avant aujourd'hui) ;
// - un joueur est « en retard » quand il a au moins SEUIL_RETARD séances échues non cochées ;
// - seuls les cochages des joueurs actuellement dans l'équipe comptent.

export const SEUIL_RETARD = 1

const JOUR_MS = 24 * 3600 * 1000

// 'YYYY-MM-DD' (ou Date) -> numéro de jour UTC, pour compter sans décalage d'heure.
function numeroJour(d) {
  if (d == null || d === '') return null
  if (d instanceof Date) return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / JOUR_MS)
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d))
  if (!m) return null
  return Math.floor(Date.UTC(+m[1], +m[2] - 1, +m[3]) / JOUR_MS)
}

function versTexte(numero) {
  const d = new Date(numero * JOUR_MS)
  const p = n => String(n).padStart(2, '0')
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}`
}

// Jour de la semaine : 1 = lundi … 7 = dimanche.
function jourSemaine(numero) {
  const js = new Date(numero * JOUR_MS).getUTCDay() // 0 = dimanche
  return js === 0 ? 7 : js
}

// Lundi de la semaine qui contient la date donnée.
export function lundiDeLaSemaine(date) {
  const n = numeroJour(date)
  if (n == null) return null
  return versTexte(n - (jourSemaine(n) - 1))
}

// Date prévue d'une séance : lundi de la semaine de date_debut + (semaine - 1) × 7 + (jour - 1).
export function datePrevue(dateDebut, semaine, jour) {
  const lundi = numeroJour(lundiDeLaSemaine(dateDebut))
  if (lundi == null || !Number.isFinite(+semaine) || !Number.isFinite(+jour)) return null
  return versTexte(lundi + (semaine - 1) * 7 + (jour - 1))
}

export function estEchue(dateDebut, seance, aujourdhui) {
  const prevue = numeroJour(datePrevue(dateDebut, seance.semaine, seance.jour))
  const jourJ = numeroJour(aujourdhui)
  if (prevue == null || jourJ == null) return false
  return prevue < jourJ
}

export function seancesAFaire(seances) {
  return (seances || []).filter(s => s.type_seance !== 'repos')
}

/**
 * Calcule le suivi d'un programme.
 * @param {object} p
 * @param {string} p.dateDebut        date_debut du programme
 * @param {Array}  p.seances          lignes seances_prep du programme
 * @param {Array}  p.soumissions      lignes soumissions_prep ({ seance_id, joueur_id })
 * @param {Array}  p.joueurIds        joueurs actuellement dans l'équipe
 * @param {string} p.aujourdhui       'YYYY-MM-DD'
 * @param {number} [p.seuilRetard]
 * @returns {{ nbSeances, nbJoueurs, attendu, realise, taux, nbEchues, joueursEnRetard, nbRetard, etat }}
 *   taux : entier 0 à 100, ou null quand il n'y a rien à mesurer.
 *   etat : 'sans_seance' | 'sans_joueur' | 'ok'
 */
export function calculerSuivi({ dateDebut, seances, soumissions, joueurIds, aujourdhui, seuilRetard = SEUIL_RETARD }) {
  const aFaire = seancesAFaire(seances)
  const joueurs = [...new Set((joueurIds || []).filter(Boolean))]
  const base = { nbSeances: aFaire.length, nbJoueurs: joueurs.length, attendu: 0, realise: 0, taux: null, nbEchues: 0, joueursEnRetard: [], nbRetard: 0 }
  if (aFaire.length === 0) return { ...base, etat: 'sans_seance' }
  if (joueurs.length === 0) return { ...base, etat: 'sans_joueur' }

  const idsSeances = new Set(aFaire.map(s => s.id))
  const idsJoueurs = new Set(joueurs)
  const coches = new Set() // « seance|joueur », sans doublon
  for (const s of soumissions || []) {
    if (idsSeances.has(s.seance_id) && idsJoueurs.has(s.joueur_id)) coches.add(`${s.seance_id}|${s.joueur_id}`)
  }

  const echues = aFaire.filter(s => estEchue(dateDebut, s, aujourdhui))
  const attendu = aFaire.length * joueurs.length
  const enRetard = joueurs.filter(j => echues.filter(s => !coches.has(`${s.id}|${j}`)).length >= seuilRetard)

  return {
    ...base,
    attendu,
    realise: coches.size,
    taux: Math.round((coches.size / attendu) * 100),
    nbEchues: echues.length,
    joueursEnRetard: enRetard,
    nbRetard: enRetard.length,
    etat: 'ok',
  }
}
