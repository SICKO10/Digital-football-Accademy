import { CATEGORIES } from '../categories.js'

// Catégorie de compétition (« U13 », « U15F », « Seniors ») à partir du nom
// libre d'une équipe de club (« U13 C », « U15 Féminin », « Seniors A »).
// Renvoie null si le nom ne se lit pas : l'écran le dit clairement.
export function categorieDepuisNomEquipe(nom) {
  const texte = String(nom || '')
  const feminin = /f[eé]minin|f[eé]minine|\bU\s?-?\d{1,2}\s?F\b|s[eé]niors?\s?F\b/i.test(texte)
  let base = null
  if (/s[eé]niors?/i.test(texte)) base = 'Seniors'
  else {
    const m = texte.match(/U\s?-?(\d{1,2})/i)
    if (m) base = `U${parseInt(m[1], 10)}`
  }
  if (!base) return null
  const resultat = feminin ? base + 'F' : base
  return CATEGORIES.includes(resultat) ? resultat : null
}
