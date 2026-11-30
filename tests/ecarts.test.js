import { test } from 'node:test'
import assert from 'node:assert/strict'
import { TYPES_ECART, CONSEQUENCES_ECART, libelleTypeEcart, libelleConsequenceEcart, trierEcarts } from '../src/lib/ecarts.js'

test('listes fermées : 8 types et 6 conséquences, comme la base', () => {
  assert.equal(TYPES_ECART.length, 8)
  assert.equal(CONSEQUENCES_ECART.length, 6)
  assert.equal(libelleTypeEcart('retard'), 'Retard')
  assert.equal(libelleConsequenceEcart('rappel_oral'), 'Rappel oral')
  assert.equal(libelleTypeEcart('inconnu'), 'Autre')
})

test('tri : récent d\'abord, annulés écartés à la demande', () => {
  const l = [
    { date_ecart: '2026-10-01', statut: 'actif' },
    { date_ecart: '2026-11-10', statut: 'annule' },
    { date_ecart: '2026-11-02', statut: 'actif' },
  ]
  assert.deepEqual(trierEcarts(l).map(e => e.date_ecart), ['2026-11-10', '2026-11-02', '2026-10-01'])
  assert.deepEqual(trierEcarts(l, { seulementActifs: true }).map(e => e.date_ecart), ['2026-11-02', '2026-10-01'])
})
