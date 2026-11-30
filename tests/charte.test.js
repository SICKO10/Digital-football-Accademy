import { test } from 'node:test'
import assert from 'node:assert/strict'
import { modeleCharte, saisonsCharte, etatValidation, resumeValidations } from '../src/lib/charte.js'

test('modèle : nom du club et saison remplacés, aucun accolade restant', () => {
  const t = modeleCharte('FC Test', '2026-2027')
  assert.match(t, /FC Test · Saison 2026-2027/)
  assert.ok(!t.includes('{'))
  assert.match(t, /Le club s'engage à/)
})

test('saisons proposées : en cours puis suivante', () => {
  assert.deepEqual(saisonsCharte(new Date('2026-11-30')), ['2026-2027', '2027-2028'])
  assert.deepEqual(saisonsCharte(new Date('2027-03-01')), ['2026-2027', '2027-2028'])
})

test('validation : le clic d\'un joueur mineur reste « lu »', () => {
  assert.equal(etatValidation([]).etat, 'attente')
  assert.equal(etatValidation([{ qui: 'joueur', portee: 'lu' }]).etat, 'lu')
  assert.equal(etatValidation([{ qui: 'joueur', portee: 'lu' }, { qui: 'parent', portee: 'validation' }]).etat, 'valide')
  assert.equal(etatValidation([{ qui: 'papier', portee: 'validation' }]).par, 'papier')
})

test('résumé', () => {
  assert.deepEqual(resumeValidations(['valide', 'lu', 'attente']), { total: 3, valides: 1, restants: 2 })
})
