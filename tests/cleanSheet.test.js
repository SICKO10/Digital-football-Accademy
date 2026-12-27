import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cleanSheetEffectif, scoreConnu } from '../src/lib/participation.js'

const joue = { minutes: 70 }
const coche = { a_participe: true }
const absent = { minutes: 0, a_participe: false }

test('victoire sans but encaissé : clean sheet pour ceux qui ont joué', () => {
  assert.equal(cleanSheetEffectif(joue, 0), true)
  assert.equal(cleanSheetEffectif(coche, '0'), true)
})

test('nul 0-0 : clean sheet aussi', () => {
  assert.equal(cleanSheetEffectif(joue, 0), true)
})

test('un but encaissé : pas de clean sheet, même si coché avant', () => {
  assert.equal(cleanSheetEffectif({ ...joue, clean_sheet: true }, 1), false)
})

test('joueur absent : jamais de clean sheet', () => {
  assert.equal(cleanSheetEffectif(absent, 0), false)
  assert.equal(cleanSheetEffectif({ ...absent, cs_manuel: true, clean_sheet: true }, 0), false)
})

test("correction à la main de l'éducateur : elle prime", () => {
  assert.equal(cleanSheetEffectif({ ...joue, cs_manuel: true, clean_sheet: false }, 0), false)
  assert.equal(cleanSheetEffectif({ ...joue, cs_manuel: true, clean_sheet: true }, 2), true)
})

test('score pas encore saisi : la valeur enregistrée est gardée', () => {
  assert.equal(cleanSheetEffectif({ ...joue, clean_sheet: true }, null), true)
  assert.equal(cleanSheetEffectif({ ...joue, clean_sheet: false }, ''), false)
})

test('scoreConnu : 0 est un score, le vide non', () => {
  assert.equal(scoreConnu(0), true)
  assert.equal(scoreConnu('0'), true)
  assert.equal(scoreConnu(''), false)
  assert.equal(scoreConnu(null), false)
})
