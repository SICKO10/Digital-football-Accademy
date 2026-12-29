// Nutrition : protection des joueurs mineurs (lot 6 de PLAN-dashboard-joueur.md).
//
// La règle de référence vit en base (supabase_nutrition_mineurs.sql,
// fonction nutrition_etat_chiffres) : âge saisi en Nutrition et date de la
// fiche d'effectif de l'éducateur, le plus jeune retenu, moins de 18 ans =
// mineur, aucun âge connu = inconnu. Un mineur (ou âge inconnu) ne voit pas
// les chiffres (calories, poids), sauf réactivation par son éducateur ou son
// club.
//
// Ce fichier n'affiche rien : il lit l'état, et sait retomber sur l'âge saisi
// en Nutrition si la base ne répond pas (fichier SQL pas encore lancé, réseau).

export const AGE_MAJORITE = 18
const AGE_MIN_VALIDE = 3
const AGE_MAX_VALIDE = 99

// Âge en années pleines à une date donnée ; null si la date est vide,
// illisible ou dans le futur.
export function ageDepuisDate(dateNaissance, aujourdhui = new Date()) {
  if (!dateNaissance) return null
  const [a, m, j] = String(dateNaissance).slice(0, 10).split('-').map(Number)
  if (!a || !m || !j) return null
  const annee = aujourdhui.getFullYear()
  const mois = aujourdhui.getMonth() + 1
  const jour = aujourdhui.getDate()
  if (a > annee || (a === annee && (m > mois || (m === mois && j > jour)))) return null
  let age = annee - a
  if (mois < m || (mois === m && jour < j)) age -= 1
  return age
}

// Même règle que joueur_est_mineur en base : 'oui', 'non' ou 'inconnu'.
// Les âges hors de 3 à 99 ans sont ignorés ; le plus jeune l'emporte.
export function statutMineur(ages) {
  const valides = (ages || [])
    .map(v => (v === null || v === undefined || v === '' ? NaN : Number(v)))
    .filter(v => Number.isInteger(v) && v >= AGE_MIN_VALIDE && v <= AGE_MAX_VALIDE)
  if (valides.length === 0) return 'inconnu'
  return Math.min(...valides) < AGE_MAJORITE ? 'oui' : 'non'
}

// État de repli quand la base ne répond pas : seul l'âge saisi en Nutrition.
export function etatDeRepli(ageNutrition) {
  const mineur = statutMineur([ageNutrition])
  return { mineur, reactive: false, visibles: mineur === 'non', repli: true }
}

// Normalise la réponse de nutrition_etat_chiffres ; toute réponse douteuse
// cache les chiffres (on ne montre jamais par défaut).
export function normaliserEtat(brut) {
  if (!brut || typeof brut !== 'object') return null
  const mineur = ['oui', 'non', 'inconnu'].includes(brut.mineur) ? brut.mineur : 'inconnu'
  const reactive = brut.reactive === true
  return { mineur, reactive, visibles: brut.visibles === true && (mineur === 'non' || reactive), repli: false }
}

// Lit l'état des chiffres pour le joueur connecté (joueurId absent) ou pour
// un joueur donné (éducateur, club). ageNutrition sert seulement au repli.
export async function lireEtatChiffres(supabase, { joueurId = null, ageNutrition = null } = {}) {
  try {
    const { data, error } = await supabase.rpc('nutrition_etat_chiffres', joueurId ? { p_joueur_id: joueurId } : {})
    if (error) {
      console.error('nutrition_etat_chiffres error:', error)
      return etatDeRepli(ageNutrition)
    }
    return normaliserEtat(data) || etatDeRepli(ageNutrition)
  } catch (e) {
    console.error('nutrition_etat_chiffres error:', e)
    return etatDeRepli(ageNutrition)
  }
}

// Éducateur ou club : active (true) ou coupe (false) les chiffres d'un joueur.
// Rend { etat } ou { erreur } (message lisible).
export async function reglerChiffres(supabase, joueurId, autorise) {
  const { data, error } = await supabase.rpc('nutrition_regler_chiffres', { p_joueur_id: joueurId, p_autorise: autorise === true })
  if (error) {
    console.error('nutrition_regler_chiffres error:', error)
    return { erreur: error.code === '42501' ? "Réservé à l'éducateur ou au club du joueur." : "Le réglage n'a pas pu être enregistré. Réessaie." }
  }
  return { etat: normaliserEtat(data) }
}
