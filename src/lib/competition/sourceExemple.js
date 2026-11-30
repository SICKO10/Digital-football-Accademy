// Source « exemple » du module Compétition.
// Bloc 0 : elle répond à toute l'interface mais ne contient encore aucune
// donnée (le bloc 1 génère les poules et les matchs, le bloc 2 les calculs).
//
// Une source = un objet avec ces six fonctions asynchrones, mêmes noms et
// mêmes formes de retour que dans index.js.

export const SOURCE_EXEMPLE = {
  id: 'exemple',
  libelle: "Données d'exemple",
  estExemple: true,

  async getCompetitionsEquipe(_equipe) {
    return []
  },

  async getClassement(_poule) {
    return { poule: null, lignes: [] }
  },

  async getCalendrier(_poule) {
    return { poule: null, journees: [] }
  },

  async getMatch(_matchId) {
    return null
  },

  async getClub(_clubId) {
    return null
  },

  async getStatsPoule(_poule) {
    return { poule: null, equipes: [] }
  },
}
