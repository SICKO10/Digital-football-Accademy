// Noms de compétition : le nom est un texte libre saisi sur chaque match
// (matchs_equipe.competition). Deux fonctions pour l'afficher proprement et
// regrouper les écritures différentes d'une même compétition.

// Espaces en trop (début, fin, doubles) retirés.
export const nettoyerNomCompetition = (nom) => String(nom || '').replace(/\s+/g, ' ').trim()

// Un code court (U17, D1, R2, 2, FFF...) garde ses majuscules quand on remet
// en minuscules un nom écrit tout en capitales.
const estCode = (mot) => /^(?:[A-Z]\d{1,2}|\d+|[A-ZÀ-Ý]{1,3})$/.test(mot)

const majusculesSeulement = (texte) => {
  const lettres = texte.replace(/[^\p{L}]/gu, '')
  return lettres.length > 0 && lettres === lettres.toLocaleUpperCase('fr-FR')
}

const adoucirMajuscules = (texte) => texte.split(' ').map(mot => {
  if (estCode(mot)) return mot
  const bas = mot.toLocaleLowerCase('fr-FR')
  return bas.charAt(0).toLocaleUpperCase('fr-FR') + bas.slice(1)
}).join(' ')

// « U17 D1 - U17 - U16 » → « U17 D1 ». On garde ce qui précède le premier « - » ;
// si ce morceau n'est qu'une catégorie (« U19 »), on garde le nom complet.
export function libelleCourtCompetition(nom) {
  const propre = nettoyerNomCompetition(nom)
  if (!propre) return ''
  const premier = propre.split(' - ')[0].trim()
  const court = !premier || /^U\d{1,2}$/i.test(premier) ? propre : premier
  return majusculesSeulement(court) ? adoucirMajuscules(court) : court
}

// Clé de regroupement : même libellé court, sans casse ni accents.
export const cleCompetition = (nom) => libelleCourtCompetition(nom)
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('fr-FR')

// Liste des filtres d'un ensemble de matchs : { cle, libelle, titre } où titre
// reprend les noms complets (affichés au survol).
export function filtresCompetition(matchs) {
  const parCle = new Map()
  ;(matchs || []).forEach(m => {
    const complet = nettoyerNomCompetition(m.competition)
    if (!complet) return
    const cle = cleCompetition(complet)
    if (!parCle.has(cle)) parCle.set(cle, { cle, libelle: libelleCourtCompetition(complet), complets: new Set() })
    parCle.get(cle).complets.add(complet)
  })
  return [...parCle.values()].map(f => ({ cle: f.cle, libelle: f.libelle, titre: [...f.complets].join('\n') }))
}
