// Charge de travail d'une équipe : calculs purs à partir des lignes renvoyées
// par la fonction SQL charge_travail_equipe (une ligne par joueur visé et par
// séance ou match). Aucun appel Supabase ici : tout est testable seul.
//
// Principe : charge d'une séance = RPE (0 à 10) × minutes, en unités
// arbitraires (UA). On compare la charge des 7 derniers jours à la moyenne
// hebdomadaire des 28 derniers jours (ratio aigu / chronique). Ce sont des
// repères indicatifs, pas un avis médical.
import { CATEGORIES } from './categories.js'

export const SEUIL_BAS = 0.8
export const SEUIL_HAUT = 1.3
export const SEUIL_ROUGE = 1.5
export const JOURS_AIGU = 7
export const JOURS_CHRONIQUE = 28
export const SEMAINES_MIN = 3
export const TAUX_REPONSE_MIN = 0.5
export const DUREE_DEFAUT = 90
export const CATEGORIE_MIN_ACTIVATION = 'U13'

const JOUR_MS = 24 * 3600 * 1000

// 'YYYY-MM-DD' ou Date -> numéro de jour (UTC), pour compter sans décalage d'heure.
function numeroJour(d) {
  if (d == null) return null
  if (d instanceof Date) return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / JOUR_MS)
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d))
  if (!m) return null
  return Math.floor(Date.UTC(+m[1], +m[2] - 1, +m[3]) / JOUR_MS)
}

function dateDepuisNumero(n) {
  return new Date(n * JOUR_MS).toISOString().slice(0, 10)
}

// RPE x minutes. RPE vide ou durée invalide : pas de charge (null, jamais 0).
export function chargeSeance(rpe, minutes) {
  if (rpe == null || rpe === '' || minutes == null || minutes === '') return null
  const r = Number(rpe), m = Number(minutes)
  if (!Number.isFinite(r) || !Number.isFinite(m) || r < 0 || m <= 0) return null
  return r * m
}

// Une ligne SQL -> { jour, charge } si elle compte (réponse avec RPE), sinon null.
function chargeDeLigne(l) {
  if (l?.statut && l.statut !== 'repondu') return null
  const jour = numeroJour(l?.date_activite)
  if (jour == null) return null
  const charge = chargeSeance(l.rpe, l.duree_minutes ?? DUREE_DEFAUT)
  if (charge == null) return null
  return { jour, charge }
}

// Charge de chaque jour sur les nbJours derniers jours (jusquAu inclus),
// du plus ancien au plus récent. Jour sans activité = 0.
export function chargesJournalieres(lignes, jusquAu, nbJours = JOURS_CHRONIQUE) {
  const fin = numeroJour(jusquAu)
  if (fin == null) return []
  const debut = fin - nbJours + 1
  const jours = Array.from({ length: nbJours }, (_, i) => ({ date: dateDepuisNumero(debut + i), charge: 0 }))
  for (const l of lignes || []) {
    const c = chargeDeLigne(l)
    if (c && c.jour >= debut && c.jour <= fin) jours[c.jour - debut].charge += c.charge
  }
  return jours
}

const somme = (t) => t.reduce((a, b) => a + b, 0)

// Somme des 7 derniers jours glissants.
export function chargeSemaine(lignes, jusquAu) {
  return somme(chargesJournalieres(lignes, jusquAu, JOURS_AIGU).map(j => j.charge))
}

// Charge 7 jours / (charge 28 jours / 4). Chronique à 0 : null.
export function ratioAiguChronique(lignes, jusquAu) {
  const aigu = chargeSemaine(lignes, jusquAu)
  const chronique = somme(chargesJournalieres(lignes, jusquAu, JOURS_CHRONIQUE).map(j => j.charge)) / (JOURS_CHRONIQUE / JOURS_AIGU)
  if (!(chronique > 0)) return null
  return aigu / chronique
}

// Monotonie = moyenne journalière / écart-type sur 7 jours. Écart-type 0 : null.
export function monotonie(lignes, jusquAu) {
  const t = chargesJournalieres(lignes, jusquAu, JOURS_AIGU).map(j => j.charge)
  const moy = somme(t) / t.length
  const variance = somme(t.map(x => (x - moy) ** 2)) / t.length
  const ecart = Math.sqrt(variance)
  if (!(ecart > 1e-9)) return null
  return moy / ecart
}

// Contrainte = charge de la semaine x monotonie. Monotonie nulle : null.
export function contrainte(lignes, jusquAu) {
  const m = monotonie(lignes, jusquAu)
  if (m == null) return null
  return chargeSemaine(lignes, jusquAu) * m
}

// Part des demandes auxquelles le joueur a répondu sur les 28 derniers jours.
// Les absences déclarées sortent du calcul. Rien de demandé : null.
export function tauxReponse(lignes, jusquAu, nbJours = JOURS_CHRONIQUE) {
  const fin = numeroJour(jusquAu)
  if (fin == null) return null
  const debut = fin - nbJours + 1
  let demande = 0, repondu = 0
  for (const l of lignes || []) {
    const j = numeroJour(l?.date_activite)
    if (j == null || j < debut || j > fin) continue
    if (l.statut === 'absent') continue
    demande++
    if (l.statut === 'repondu') repondu++
  }
  if (demande === 0) return null
  return { repondu, demande, taux: repondu / demande }
}

// Nombre de jours entre la plus ancienne activité répondue et jusquAu.
export function historiqueJours(lignes, jusquAu) {
  const fin = numeroJour(jusquAu)
  if (fin == null) return 0
  let min = null
  for (const l of lignes || []) {
    const c = chargeDeLigne(l)
    if (c && c.jour <= fin && (min == null || c.jour < min)) min = c.jour
  }
  return min == null ? 0 : fin - min + 1
}

// Feu tricolore (+ gris et bleu). Bornes : 0,8 / 1,3 / 1,5 appartiennent à la
// zone du dessus pour 0,8 (vert) et à la zone du dessous pour 1,3 et 1,5.
export function feu(ratio, histJours, taux) {
  const assezHistorique = (histJours ?? 0) >= SEMAINES_MIN * JOURS_AIGU
  const assezReponses = taux != null && taux >= TAUX_REPONSE_MIN
  if (ratio == null || !assezHistorique || !assezReponses) {
    return { couleur: 'gris', cle: 'pas_assez', libelle: 'Pas assez de réponses' }
  }
  if (ratio < SEUIL_BAS) return { couleur: 'bleu', cle: 'sous_charge', libelle: 'Sous-charge' }
  if (ratio <= SEUIL_HAUT) return { couleur: 'vert', cle: 'rythme_habituel', libelle: 'Rythme habituel' }
  if (ratio <= SEUIL_ROUGE) return { couleur: 'orange', cle: 'a_surveiller', libelle: 'À surveiller' }
  return { couleur: 'rouge', cle: 'montee_trop_rapide', libelle: 'Montée trop rapide' }
}

// Charge par semaine (7 jours glissants se terminant à jusquAu, puis
// reculant), du plus ancien au plus récent, avec la moyenne des 4 dernières
// semaines (celle en cours comprise) pour chaque point.
export function semainesGraphique(lignes, jusquAu, nbSemaines = 8) {
  const fin = numeroJour(jusquAu)
  if (fin == null) return []
  const semaines = []
  for (let i = nbSemaines - 1; i >= 0; i--) {
    const finSem = fin - i * JOURS_AIGU
    const debutSem = finSem - JOURS_AIGU + 1
    let charge = 0
    for (const l of lignes || []) {
      const c = chargeDeLigne(l)
      if (c && c.jour >= debutSem && c.jour <= finSem) charge += c.charge
    }
    semaines.push({ debut: dateDepuisNumero(debutSem), fin: dateDepuisNumero(finSem), charge })
  }
  return semaines.map((s, i) => {
    const fenetre = semaines.slice(Math.max(0, i - 3), i + 1)
    return { ...s, moyenne4: somme(fenetre.map(x => x.charge)) / fenetre.length }
  })
}

const ORDRE_FEU = { rouge: 0, orange: 1, gris: 2, bleu: 3, vert: 4 }

// Joueurs à regarder en premier : rouge, orange, gris, bleu, vert, puis ratio décroissant.
// Chaque joueur : { feu: { couleur }, ratio }.
export function trierParPreoccupation(joueurs) {
  return [...(joueurs || [])].sort((a, b) => {
    const d = (ORDRE_FEU[a.feu?.couleur] ?? 9) - (ORDRE_FEU[b.feu?.couleur] ?? 9)
    if (d !== 0) return d
    return (b.ratio ?? -1) - (a.ratio ?? -1)
  })
}

// Active par défaut à partir des U13 (garçons et filles) et pour les Seniors.
export function activeParDefaut(categorie) {
  const i = CATEGORIES.indexOf(String(categorie || ''))
  if (i < 0) return false
  const base = categorie.endsWith('F') ? categorie.slice(0, -1) : categorie
  if (base === 'Seniors') return true
  const n = parseInt(base.replace(/^U/, ''), 10)
  const min = parseInt(CATEGORIE_MIN_ACTIVATION.replace(/^U/, ''), 10)
  return Number.isFinite(n) && n >= min
}

// Un joueur à partir de toutes ses lignes : tous les chiffres d'un coup.
export function syntheseJoueur(lignes, jusquAu) {
  const ratio = ratioAiguChronique(lignes, jusquAu)
  const taux = tauxReponse(lignes, jusquAu)
  const hist = historiqueJours(lignes, jusquAu)
  return {
    chargeSemaine: chargeSemaine(lignes, jusquAu),
    chargeMoyenne4Sem: somme(chargesJournalieres(lignes, jusquAu, JOURS_CHRONIQUE).map(j => j.charge)) / (JOURS_CHRONIQUE / JOURS_AIGU),
    ratio,
    monotonie: monotonie(lignes, jusquAu),
    contrainte: contrainte(lignes, jusquAu),
    taux,
    feu: feu(ratio, hist, taux?.taux ?? null),
  }
}

// Analyse d'une équipe à partir des lignes de la fonction SQL charge_travail_equipe :
// une synthèse par joueur (feu, ratio, taux de réponse), triée par préoccupation,
// plus les compteurs de l'écran. Partagée par l'accueil de Préparation physique
// (chiffre clé) et par la vue Charge de travail (un seul calcul).
export function analyserEquipe(lignes, jusquAu) {
  const parJoueur = new Map()
  for (const l of lignes || []) {
    if (!parJoueur.has(l.joueur_id)) parJoueur.set(l.joueur_id, { id: l.joueur_id, prenom: l.prenom, nom: l.nom, lignes: [] })
    parJoueur.get(l.joueur_id).lignes.push(l)
  }
  const joueurs = [...parJoueur.values()].map(j => ({ ...j, ...syntheseJoueur(j.lignes, jusquAu) }))
  // Dernier match demandé : celui dont la date est la plus récente.
  let dernierMatch = null
  for (const l of lignes || []) {
    if (l.type_activite !== 'match') continue
    if (!dernierMatch || l.date_activite > dernierMatch.date || (l.date_activite === dernierMatch.date && l.demande_id > dernierMatch.demande)) {
      dernierMatch = { date: l.date_activite, demande: l.demande_id }
    }
  }
  const sansReponseMatch = dernierMatch
    ? new Set((lignes || []).filter(l => l.demande_id === dernierMatch.demande && l.statut === 'sans_reponse').map(l => l.joueur_id))
    : new Set()
  let repondu = 0, demande = 0
  for (const j of joueurs) { if (j.taux) { repondu += j.taux.repondu; demande += j.taux.demande } }
  const tries = trierParPreoccupation(joueurs.map(j => ({ ...j, sansReponseMatch: sansReponseMatch.has(j.id) })))
  return {
    joueurs: tries,
    repondu, demande,
    nbMontee: tries.filter(j => j.feu.couleur === 'rouge').length,
    nbSurveiller: tries.filter(j => j.feu.couleur === 'orange').length,
    nbFiables: tries.filter(j => j.feu.couleur !== 'gris').length,
    nbSansReponse: sansReponseMatch.size,
  }
}
