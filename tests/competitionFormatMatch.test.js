import { test } from 'node:test'
import assert from 'node:assert/strict'
import { resultatPourClub, concerneClubConnecte, prochainMatch, heureCourte } from '../src/components/competition/formatMatch.js'

const clubs = new Map([
  ['a', { id: 'a', estClubConnecte: true }],
  ['b', { id: 'b', estClubConnecte: false }],
  ['c', { id: 'c', estClubConnecte: false }],
])
const m = (id, d, e, score) => ({ id, domicileId: d, exterieurId: e, score, statut: score ? 'joue' : 'a_venir', journee: 1 })

test('résultat du point de vue du club connecté, à domicile et à l\'extérieur', () => {
  assert.equal(resultatPourClub(m('1', 'a', 'b', { domicile: 2, exterieur: 1 }), clubs), 'V')
  assert.equal(resultatPourClub(m('2', 'b', 'a', { domicile: 2, exterieur: 1 }), clubs), 'D')
  assert.equal(resultatPourClub(m('3', 'b', 'a', { domicile: 1, exterieur: 1 }), clubs), 'N')
})

test('pas de résultat pour un match à venir ou entre deux autres clubs', () => {
  assert.equal(resultatPourClub(m('4', 'a', 'b', null), clubs), null)
  assert.equal(resultatPourClub(m('5', 'b', 'c', { domicile: 2, exterieur: 0 }), clubs), null)
  assert.equal(concerneClubConnecte(m('5', 'b', 'c', null), clubs), false)
})

test('prochain match = premier match à venir du club connecté', () => {
  const journees = [
    { numero: 1, matchs: [m('1', 'a', 'b', { domicile: 1, exterieur: 0 })] },
    { numero: 2, matchs: [m('2', 'b', 'c', null), m('3', 'c', 'a', null)] },
    { numero: 3, matchs: [m('4', 'a', 'b', null)] },
  ]
  assert.equal(prochainMatch(journees, clubs).id, '3')
  assert.equal(prochainMatch([journees[0]], clubs), null)
})

test('heure courte lue dans la date ISO locale', () => {
  assert.equal(heureCourte('2026-12-05T14:00:00'), '14:00')
})
