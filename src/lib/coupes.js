// Coupes et parcours en coupe (PLAN-competition.md, blocs 14 à 17).
// Fonctions pures, sans accès à la base : elles lisent des lignes de matchs_equipe
// (competition, coupe, coupe_tour, coupe_nom_libre, date, heure, scores, tirs au but).
//
// En coupe il n'y a pas de points mais un parcours : tours passés, tour atteint,
// en lice ou éliminé. Les points ne se calculent que sur le championnat.
// Aucune structure officielle n'est supposée : la liste des tours est commune à
// toutes les coupes et se modifie ici, à un seul endroit.

import { resultatMatch, estCoupe } from './resultatMatch.js'

// Valeurs stockées dans matchs_equipe.coupe (contrainte SQL du bloc 13).
export const COUPES = [
  { code: 'france', label: 'Coupe de France' },
  { code: 'gambardella', label: 'Coupe Gambardella' },
  { code: 'regionale', label: 'Coupe régionale' },
  { code: 'district', label: 'Coupe du District' },
  { code: 'autre', label: 'Autre coupe' },
]

export const COUPE_NON_PRECISEE = 'Coupe (non précisée)'

// Tours, dans l'ordre du plus tôt au plus tard. `code` est ce qui est stocké dans
// matchs_equipe.coupe_tour ; `label` est ce qui s'affiche.
export const TOURS = [
  { code: 'tour1', label: '1er tour' },
  { code: 'tour2', label: '2e tour' },
  { code: 'tour3', label: '3e tour' },
  { code: 'tour4', label: '4e tour' },
  { code: 'tour5', label: '5e tour' },
  { code: 'tour6', label: '6e tour' },
  { code: 'tour7', label: '7e tour' },
  { code: 'tour8', label: '8e tour' },
  { code: '64es', label: '64es de finale' },
  { code: '32es', label: '32es de finale' },
  { code: '16es', label: '16es de finale' },
  { code: '8es', label: '8es de finale' },
  { code: 'quarts', label: 'Quarts de finale' },
  { code: 'demies', label: 'Demi-finales' },
  { code: 'finale', label: 'Finale' },
]

const CODE_FINALE = 'finale'

const coupeConnue = (code) => COUPES.some(c => c.code === code)
export const rangTour = (code) => TOURS.findIndex(t => t.code === code)

// Un texte de tour hors liste (donnée ancienne) s'affiche tel quel.
export const libelleTour = (code) => {
  if (!code) return ''
  const t = TOURS.find(x => x.code === code)
  return t ? t.label : String(code)
}

const normaliserNom = (s) => String(s || '').trim().replace(/\s+/g, ' ')

// Le match est-il un match de coupe ? Le type « Coupe » du formulaire, un texte
// de compétition contenant « coupe » (scanner), ou une coupe renseignée.
export const estMatchCoupe = (m) => estCoupe(m?.competition) || !!m?.coupe

// Clé de regroupement d'un parcours : une coupe précise = une clé ;
// « Autre coupe » est séparée par son nom ; le reste va dans « non précisée ».
export const cleCoupe = (m) => {
  const code = m?.coupe
  if (code === 'autre') {
    const nom = normaliserNom(m?.coupe_nom_libre).toLowerCase()
    return nom ? `autre:${nom}` : 'autre'
  }
  return coupeConnue(code) ? code : 'non_precisee'
}

export const nomCoupe = (m) => {
  const cle = cleCoupe(m)
  if (cle === 'non_precisee') return COUPE_NON_PRECISEE
  if (cle.startsWith('autre')) return normaliserNom(m?.coupe_nom_libre) || 'Autre coupe'
  return COUPES.find(c => c.code === cle).label
}

// « Coupe Gambardella · 32es de finale » ; sans tour : « Coupe Gambardella ».
export const libelleCoupeTour = (m) => {
  const nom = nomCoupe(m)
  const tour = libelleTour(m?.coupe_tour)
  return tour ? `${nom} · ${tour}` : nom
}

const nombre = (v) => (v === null || v === undefined || v === '' ? 0 : Number(v) || 0)

// Ordre chronologique d'un match : date, puis heure, puis rang du tour.
const cleTri = (m) => `${String(m?.date || '').slice(0, 10)}|${m?.heure || ''}|${String(Math.max(rangTour(m?.coupe_tour), 0)).padStart(2, '0')}`
const parDate = (a, b) => cleTri(a).localeCompare(cleTri(b))

// Parcours d'une seule coupe à partir de ses matchs.
const construireParcours = (matchs) => {
  const tries = [...matchs].sort(parDate)
  const joues = tries.filter(m => resultatMatch(m) !== null)
  const aVenir = tries.filter(m => resultatMatch(m) === null)

  const bilan = { joues: joues.length, v: 0, n: 0, d: 0, pour: 0, contre: 0 }
  joues.forEach(m => {
    const res = resultatMatch(m)
    if (res === 'V') bilan.v += 1
    else if (res === 'D') bilan.d += 1
    else bilan.n += 1
    bilan.pour += nombre(m.score_nous)
    bilan.contre += nombre(m.score_eux)
  })

  // Statut : décidé par le dernier match joué. Une défaite (tirs au but compris)
  // élimine, une victoire garde en lice (ou sacre en finale), un nul sans tirs au
  // but est à confirmer.
  const dernier = joues[joues.length - 1] || null
  const resDernier = dernier ? resultatMatch(dernier) : null
  let statut = 'en_lice'
  if (resDernier === 'D') statut = 'elimine'
  else if (resDernier === 'V' && dernier.coupe_tour === CODE_FINALE) statut = 'vainqueur'
  else if (resDernier === 'N') statut = 'a_confirmer'

  // Frise : un maillon par tour connu (joué ou à venir), dans l'ordre des tours.
  // Plusieurs matchs au même tour (match rejoué) : le plus récent décide.
  const parTour = new Map()
  tries.forEach(m => {
    const rang = rangTour(m.coupe_tour)
    if (rang < 0) return
    parTour.set(m.coupe_tour, [...(parTour.get(m.coupe_tour) || []), m])
  })
  const tours = [...parTour.entries()]
    .map(([code, ms]) => {
      const dernierDuTour = ms[ms.length - 1]
      return { code, label: libelleTour(code), rang: rangTour(code), resultat: resultatMatch(dernierDuTour), match: dernierDuTour, matchs: ms }
    })
    .sort((a, b) => a.rang - b.rang)

  const tourAtteint = tours.length ? tours[tours.length - 1] : null
  const tourElimination = statut === 'elimine' && dernier && rangTour(dernier.coupe_tour) >= 0
    ? { code: dernier.coupe_tour, label: libelleTour(dernier.coupe_tour) }
    : null

  // Prochain match : seulement s'il est déjà saisi, jamais un tour supposé.
  const prochainMatch = statut === 'en_lice' || statut === 'a_confirmer' ? (aVenir[0] || null) : null
  const prochainTour = prochainMatch && rangTour(prochainMatch.coupe_tour) >= 0 ? libelleTour(prochainMatch.coupe_tour) : null

  const reference = tries[tries.length - 1]
  return {
    cle: cleCoupe(reference),
    nom: nomCoupe(reference),
    coupe: coupeConnue(reference.coupe) ? reference.coupe : null,
    precisee: cleCoupe(reference) !== 'non_precisee',
    statut,
    tours,
    tourAtteint: tourAtteint ? { code: tourAtteint.code, label: tourAtteint.label } : null,
    tourElimination,
    prochainMatch,
    prochainTour,
    matchsSansTour: tries.filter(m => rangTour(m.coupe_tour) < 0),
    matchs: tries,
    dernierMatch: dernier,
    ...bilan,
  }
}

// Un parcours par coupe, la plus récemment jouée en premier.
export const parcoursCoupes = (matchs) => {
  const groupes = new Map()
  ;(matchs || []).filter(estMatchCoupe).forEach(m => {
    const cle = cleCoupe(m)
    groupes.set(cle, [...(groupes.get(cle) || []), m])
  })
  return [...groupes.values()]
    .map(construireParcours)
    .sort((a, b) => cleTri(b.matchs[b.matchs.length - 1]).localeCompare(cleTri(a.matchs[a.matchs.length - 1])))
}

const typeCompetition = (m) => String(m?.competition || '').trim().toLowerCase()

// Matchs du championnat seul : seuls ceux-là donnent des points.
export const matchsChampionnat = (matchs) => (matchs || []).filter(m => typeCompetition(m) === 'championnat' && !m?.coupe)

// Bilan championnat : 3 points la victoire, 1 le nul. Coupes et amicaux exclus.
export const bilanChampionnat = (matchs) => {
  const b = { joues: 0, v: 0, n: 0, d: 0, pour: 0, contre: 0 }
  matchsChampionnat(matchs).forEach(m => {
    const res = resultatMatch(m)
    if (res === null) return
    b.joues += 1
    if (res === 'V') b.v += 1
    else if (res === 'D') b.d += 1
    else b.n += 1
    b.pour += nombre(m.score_nous)
    b.contre += nombre(m.score_eux)
  })
  return { ...b, points: b.v * 3 + b.n, diff: b.pour - b.contre }
}

// Texte de compétition d'un match pour les listes et fiches : « Coupe Gambardella · 32es de
// finale » si la coupe est précisée, sinon le type saisi (« Championnat », « Coupe »...).
export const libelleCompetitionMatch = (m) => (m?.coupe ? libelleCoupeTour(m) : (m?.competition || ''))

// Champs coupe à enregistrer selon le type de match : hors coupe, tout est vidé.
export const champsCoupeAEnregistrer = (m) => {
  if (!estCoupe(m?.competition) || !m?.coupe) return { coupe: null, coupe_tour: null, coupe_nom_libre: null }
  return {
    coupe: m.coupe,
    coupe_tour: m.coupe_tour || null,
    coupe_nom_libre: m.coupe === 'autre' ? (normaliserNom(m.coupe_nom_libre) || null) : null,
  }
}
