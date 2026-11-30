// Source « exemple » du module Compétition.
// Elle génère, pour chaque équipe du club connecté, une poule fictive stable
// (voir generateur.js). Rien n'est écrit nulle part : tout est recalculé en
// mémoire. Classement et statistiques sont calculés par calculs.js à partir
// des matchs, jamais saisis en dur.
//
// Une source = un objet avec ces six fonctions asynchrones, mêmes noms et
// mêmes formes de retour que dans index.js.

import ADVERSAIRES from './adversairesExemple.json' with { type: 'json' }
import { genererPoule, lirePoule } from './generateur.js'
import { calculerClassement, calculerStatsPoule } from './calculs.js'

// Mémoire des poules déjà générées, remplie par getCompetitionsEquipe.
// Les autres fonctions ne reçoivent qu'un identifiant : si la poule n'est pas
// en mémoire (rechargement direct d'une fiche), elle est regénérée à partir de
// l'identifiant lui-même, avec un club connecté générique.
const poules = new Map() // pouleId -> poule
const matchs = new Map() // matchId -> match
const clubsConnectes = new Map() // clubId -> club

function retenir(competition) {
  for (const phase of competition.phases) {
    for (const poule of phase.poules) {
      poules.set(poule.id, poule)
      for (const club of poule.clubs) if (club.estClubConnecte) clubsConnectes.set(club.id, club)
      for (const journee of poule.journees) for (const match of journee.matchs) matchs.set(match.id, match)
    }
  }
}

function pouleParId(id) {
  const lu = lirePoule(id)
  if (!lu) return null
  if (!poules.has(lu.pouleId)) {
    const competition = genererPoule({ id: lu.graine, categorie: lu.categorie })
    if (!competition) return null
    retenir(competition)
  }
  return poules.get(lu.pouleId) ?? null
}

export const SOURCE_EXEMPLE = {
  id: 'exemple',
  libelle: "Données d'exemple",
  estExemple: true,

  async getCompetitionsEquipe(equipe) {
    const competition = genererPoule(equipe)
    if (!competition) return []
    retenir(competition)
    return [competition]
  },

  async getClassement(pouleId) {
    const poule = pouleParId(pouleId)
    // Plateaux (U7 à U11) : pas de classement.
    return { poule, lignes: poule?.avecClassement ? calculerClassement(poule) : [] }
  },

  async getCalendrier(pouleId) {
    const poule = pouleParId(pouleId)
    return { poule, journees: poule ? poule.journees : [] }
  },

  async getMatch(matchId) {
    pouleParId(matchId)
    return matchs.get(matchId) ?? null
  },

  async getClub(clubId) {
    if (clubsConnectes.has(clubId)) return clubsConnectes.get(clubId)
    const a = ADVERSAIRES.find((x) => x.id === clubId)
    return a ? { id: a.id, nom: a.nom, ville: a.ville, couleurs: [...a.couleurs], estClubConnecte: false } : null
  },

  async getStatsPoule(pouleId) {
    const poule = pouleParId(pouleId)
    return { poule, equipes: poule?.avecClassement ? calculerStatsPoule(poule) : [] }
  },
}
