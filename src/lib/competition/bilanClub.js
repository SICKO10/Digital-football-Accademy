// Bilan d'un club : agrégation des poules de toutes ses équipes.
// Fonction pure : elle ne lit que ce qu'on lui donne (poules complètes avec leurs
// journées, plus le classement), sans réseau ni écran.
//
// entree : { equipe: { id, nom }, categorie, poule (avec journees), lignes (classement) }
// Les plateaux (poule.avecClassement = false) comptent dans le bilan des matchs
// mais pas dans les meilleures attaque / défense ni dans montée / danger.

import { matchsDuClub, calculerObjectifs } from './calculs.js'

const JOUR = 24 * 3600 * 1000
// Un « week-end » = les matchs joués dans les 3 jours qui précèdent le dernier match joué.
const FENETRE_WEEKEND = 3 * JOUR

function totalDe(matchs) {
  const t = { J: 0, G: 0, N: 0, P: 0, BP: 0, BC: 0 }
  for (const m of matchs) {
    t.J++
    t.BP += m.pour
    t.BC += m.contre
    if (m.resultat === 'V') t.G++
    else if (m.resultat === 'N') t.N++
    else t.P++
  }
  return t
}

function sommer(liste) {
  const t = { J: 0, G: 0, N: 0, P: 0, BP: 0, BC: 0 }
  for (const x of liste) for (const k of Object.keys(t)) t[k] += x[k]
  return t
}

export function agregerClub(entrees) {
  const equipes = []
  for (const e of entrees) {
    if (!e?.poule) continue
    const clubId = e.poule.clubConnecteId
    const noms = new Map((e.poule.clubs || []).map(c => [c.id, c.nom]))
    const matchs = matchsDuClub(e.poule, clubId).map(m => ({ ...m, adversaireNom: noms.get(m.adversaireId) || 'Adversaire' }))
    const ligne = e.poule.avecClassement ? (e.lignes || []).find(l => l.clubId === clubId) || null : null
    const objectifs = ligne ? calculerObjectifs(e.poule, e.lignes, clubId) : null
    equipes.push({
      id: e.equipe.id,
      nom: e.equipe.nom,
      categorie: e.categorie,
      avecClassement: !!e.poule.avecClassement,
      ...totalDe(matchs),
      rang: ligne?.rang ?? null,
      points: ligne?.points ?? null,
      nbEquipes: e.poule.nbEquipes ?? (e.lignes || []).length,
      objectifs,
      matchs,
    })
  }

  const total = sommer(equipes)

  // Meilleure attaque et meilleure défense : par moyenne de buts par match, équipes à classement seulement.
  const avecStats = equipes.filter(e => e.avecClassement && e.J > 0)
  let meilleureAttaque = null
  let meilleureDefense = null
  for (const e of avecStats) {
    const att = e.BP / e.J
    const def = e.BC / e.J
    if (!meilleureAttaque || att > meilleureAttaque.moyenne) meilleureAttaque = { equipe: e, moyenne: att }
    if (!meilleureDefense || def < meilleureDefense.moyenne) meilleureDefense = { equipe: e, moyenne: def }
  }

  // Montée : à l'intérieur des places, ou encore atteignable, ou assurée. Pas d'opinion en plus.
  const enCourse = equipes.filter(e => ['assure', 'dans', 'hors'].includes(e.objectifs?.montee?.etat))
  // Danger : dans la zone de relégation, ou relégation certaine.
  const enDanger = equipes.filter(e => ['zone', 'perdu'].includes(e.objectifs?.maintien?.etat))

  // Dernier week-end.
  const tousMatchs = equipes.flatMap(e => e.matchs.map(m => ({ ...m, equipeId: e.id, equipeNom: e.nom })))
  let weekend = null
  if (tousMatchs.length) {
    const dernier = Math.max(...tousMatchs.map(m => new Date(m.date).getTime()))
    const dedans = tousMatchs.filter(m => dernier - new Date(m.date).getTime() <= FENETRE_WEEKEND)
    weekend = { ...totalDe(dedans), matchs: dedans, au: new Date(dernier).toISOString().slice(0, 10) }
  }

  return { equipes, total, meilleureAttaque, meilleureDefense, enCourse, enDanger, weekend }
}
