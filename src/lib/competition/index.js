// Module Compétition : point d'entrée unique pour les écrans.
//
// ── Brancher une vraie source (FFF, Ligue, District) plus tard ────────
// 1. Créer un fichier à côté de sourceExemple.js (ex. sourceFFF.js) qui exporte un objet
//    { id, libelle, estExemple: false, getCompetitionsEquipe, getClassement, getCalendrier,
//      getMatch, getClub, getStatsPoule }, avec les formes décrites ci-dessous.
//    Il suffit de fournir les matchs : classement, forme, séries et stats se calculent
//    avec les fonctions de calculs.js (ne rien saisir en dur).
// 2. Dans ce fichier, remplacer SOURCE_EXEMPLE par la nouvelle source (ligne « sourceActive »).
// 3. Vérifier les droits d'usage des données auprès de la FFF / Ligue avant toute mise en ligne.
// 4. Retirer le garde `import.meta.env.DEV` dans DashboardEducateur.jsx et DashboardClub.jsx
//    seulement après validation de Kevin. Aucun écran n'est à modifier d'autre part.
// 5. La mention « Données d'exemple » disparaît d'elle-même quand estExemple vaut false.
//
// Les écrans n'importent QUE ce fichier, jamais une source directement.
// Toutes les fonctions sont asynchrones : une vraie source (FFF, Ligue,
// District) passera par le réseau.
//
// ── Forme des objets ──────────────────────────────────────────────────
// Equipe (entrée)  { id, nom, categorie, clubId,
//                    club?: { nom, ville?, couleurs?: [c1, c2], logoUrl? } }
//                  club sert à la source exemple pour garder le vrai nom et logo.
//                  Catégorie inconnue : getCompetitionsEquipe renvoie [].
//                  clubConnecteId dans Poule = id du club de l'équipe connectée.
// Competition      { id, libelle, organisateur, saison, phases: [Phase] }
//                  libelle ex. « District, Départemental 2, Poule B »
// Phase            { id, libelle, poules: [Poule] }
// Poule            { id, libelle, competitionId, avecClassement: bool,
//                    nbEquipes, nbJournees, journeesJouees,
//                    placesMontee, placesRelegation, clubConnecteId,
//                    clubs: [Club], journees: [Journee] }
// Journee          { numero, date (ISO, week-end), matchs: [Match] }
// Match            { id, pouleId, journee, date (ISO local, ex. 2026-11-14T15:00:00),
//                    lieu: { nom, domicile: bool (true = le club connecté reçoit) },
//                    domicileId, exterieurId,
//                    score: { domicile, exterieur } | null (match à venir),
//                    statut: 'joue' | 'a_venir' }
// Club             { id, nom, ville, couleurs: [c1, c2], estClubConnecte: bool,
//                    logoUrl? }
//
// ── Retours de l'interface ────────────────────────────────────────────
// getCompetitionsEquipe(equipe) -> [Competition]
// getClassement(pouleId)        -> { poule, lignes: [LigneClassement] }
// getCalendrier(pouleId)        -> { poule, journees: [Journee] }
// getMatch(matchId)             -> Match | null
// getClub(clubId)               -> Club | null
// getStatsPoule(pouleId)        -> { poule, equipes: [StatsEquipe] }
//   (classement et stats : [] pour les plateaux, poule.avecClassement = false)
//
// LigneClassement  { rang, clubId, nom, estClubConnecte, J, G, N, P, BP, BC, diff,
//                    points, forme: ['V'|'N'|'D', ... 5 derniers, du plus ancien au plus récent] }
// StatsEquipe      LigneClassement + { domicile, exterieur, total: {J,G,N,P,BP,BC,diff,points,
//                    moyenneBP, moyenneBC}, series: {victoires, invaincu, defaites, sansVictoire,
//                    principale}, rangParJournee: [rang après chaque journée jouée],
//                    objectifs: {rang, points, matchsRestants, pointsMax, montee, maintien, phrases} }
//
// Les fonctions de calcul pures (calculs.js) sont réexportées ci-dessous : les écrans
// qui ont déjà une poule en main (fiche adversaire, « Préparer ce match ») peuvent s'en servir.

import { SOURCE_EXEMPLE } from './sourceExemple.js'

export {
  POINTS,
  matchsDuClub,
  calculerClassement,
  rangParJournee,
  seriesEnCours,
  bilanDomExt,
  historiqueConfrontations,
  calculerObjectifs,
  calculerStatsPoule,
} from './calculs.js'

const FONCTIONS = [
  'getCompetitionsEquipe',
  'getClassement',
  'getCalendrier',
  'getMatch',
  'getClub',
  'getStatsPoule',
]

// Source active. Une seule à la fois ; pour en brancher une autre, changer
// cette ligne (ou appeler definirSource, utile aux tests).
let sourceActive = SOURCE_EXEMPLE

function verifier(source) {
  for (const nom of FONCTIONS) {
    if (typeof source?.[nom] !== 'function') {
      throw new Error(`Source de compétition invalide : « ${nom} » manquante`)
    }
  }
  return source
}

export function definirSource(source) {
  sourceActive = verifier(source)
}

export function sourceCourante() {
  return { id: sourceActive.id, libelle: sourceActive.libelle, estExemple: !!sourceActive.estExemple }
}

export const getCompetitionsEquipe = (equipe) => sourceActive.getCompetitionsEquipe(equipe)
export const getClassement = (pouleId) => sourceActive.getClassement(pouleId)
export const getCalendrier = (pouleId) => sourceActive.getCalendrier(pouleId)
export const getMatch = (matchId) => sourceActive.getMatch(matchId)
export const getClub = (clubId) => sourceActive.getClub(clubId)
export const getStatsPoule = (pouleId) => sourceActive.getStatsPoule(pouleId)
