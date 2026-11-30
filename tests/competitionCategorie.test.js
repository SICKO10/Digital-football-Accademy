import { test } from 'node:test'
import assert from 'node:assert/strict'
import { categorieDepuisNomEquipe } from '../src/lib/competition/categorie.js'

test('nom d\'équipe vers catégorie de compétition', () => {
  assert.equal(categorieDepuisNomEquipe('U13 C'), 'U13')
  assert.equal(categorieDepuisNomEquipe('U13'), 'U13')
  assert.equal(categorieDepuisNomEquipe('u15 A'), 'U15')
  assert.equal(categorieDepuisNomEquipe('U-11'), 'U11')
  assert.equal(categorieDepuisNomEquipe('U15 Féminin'), 'U15F')
  assert.equal(categorieDepuisNomEquipe('U14F'), 'U14F')
  assert.equal(categorieDepuisNomEquipe('Seniors A'), 'Seniors')
  assert.equal(categorieDepuisNomEquipe('Séniors F'), 'SeniorsF')
})

test('nom illisible : null', () => {
  assert.equal(categorieDepuisNomEquipe(''), null)
  assert.equal(categorieDepuisNomEquipe(null), null)
  assert.equal(categorieDepuisNomEquipe('Équipe fanion'), null)
  assert.equal(categorieDepuisNomEquipe('U25'), null)
})
