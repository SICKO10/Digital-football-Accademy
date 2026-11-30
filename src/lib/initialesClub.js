// Initiales d'un club pour un écusson : premières lettres des deux premiers
// mots, articles ignorés sauf en tête (« La Bocca » → LB, « Cagnes Le cros »
// → CC, « GAP FOOT 05 » → GF), deux premières lettres pour un mot seul
// (« SMUC » → SM).
const ARTICLES = new Set(['le', 'la', 'les', 'de', 'du', 'des', 'd', 'l', 'et'])

export function initialesClub(nom) {
  const mots = (nom || '').split(/[\s\-'’.]+/).filter(m => /[a-zA-ZÀ-ÿ]/.test(m))
  const utiles = mots.filter((m, i) => i === 0 || !ARTICLES.has(m.toLowerCase()))
  if (!utiles.length) return '?'
  if (utiles.length === 1) return utiles[0].replace(/[^a-zA-ZÀ-ÿ]/g, '').slice(0, 2).toUpperCase()
  return (utiles[0][0] + utiles[1][0]).toUpperCase()
}
