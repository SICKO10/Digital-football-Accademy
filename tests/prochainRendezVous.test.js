// Tests du lot 2 du dashboard joueur (PLAN-dashboard-joueur.md) : règle « le plus proche dans le temps ».
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { choisirRendezVous, momentDe } from '../src/lib/rendezVous.js'

const match = { date: '2027-01-10', heure: '15:00:00' }
const entrainement = { date: '2027-01-08', heure: '18:30:00' }

test('entraînement plus proche que le match : on montre l\'entraînement', () => {
  assert.equal(choisirRendezVous({ match, entrainement, convocation: null }), 'entrainement')
})
test('match plus proche : on montre le match', () => {
  assert.equal(choisirRendezVous({ match, entrainement: { date: '2027-01-12', heure: '18:00' }, convocation: null }), 'match')
})
test('convocation publiée : le match reste en premier', () => {
  assert.equal(choisirRendezVous({ match, entrainement, convocation: { id: 1 } }), 'match')
})
test('un seul des deux : celui-là ; aucun : null', () => {
  assert.equal(choisirRendezVous({ match, entrainement: null, convocation: null }), 'match')
  assert.equal(choisirRendezVous({ match: null, entrainement, convocation: null }), 'entrainement')
  assert.equal(choisirRendezVous({ match: null, entrainement: null, convocation: null }), null)
})
test('même jour : l\'heure départage, un événement sans heure passe après', () => {
  assert.equal(choisirRendezVous({ match: { date: '2027-01-10', heure: '15:00' }, entrainement: { date: '2027-01-10', heure: '10:00' }, convocation: null }), 'entrainement')
  assert.equal(choisirRendezVous({ match: { date: '2027-01-10', heure: '15:00' }, entrainement: { date: '2027-01-10' }, convocation: null }), 'match')
})
test('momentDe ignore les secondes', () => {
  assert.equal(momentDe(match), '2027-01-10T15:00')
})
