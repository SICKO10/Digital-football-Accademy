import { test } from 'node:test'
import assert from 'node:assert/strict'
import { colonneTestPhysique, dernierTest, suggestionsTests } from '../src/lib/testsPhysiquesFiche.js'

test('libellés de la bibliothèque reliés aux colonnes de tests_physiques', () => {
  assert.equal(colonneTestPhysique('Sprint 10 m'), 'sprint_10m_s')
  assert.equal(colonneTestPhysique('Sprint 30 m'), 'sprint_30m_s')
  assert.equal(colonneTestPhysique('Détente verticale (CMJ)'), 'cmj_cm')
  assert.equal(colonneTestPhysique('detente verticale'), 'cmj_cm')
  assert.equal(colonneTestPhysique('30-15 IFT'), 'test_30_15_kmh')
  assert.equal(colonneTestPhysique('Yo-Yo test'), 'yoyo_ir1_m')
})

test('critères sans équivalent : aucun lien (VMA, jonglage, gainage, agilité)', () => {
  for (const l of ['VMA', 'Jonglage pieds', 'Gainage planche', 'Agilité (test en T ou Illinois)', 'Conduite en slalom', '']) {
    assert.equal(colonneTestPhysique(l), null, l)
  }
})

test('dernier test : le plus récent avec une valeur, les cases vides sont ignorées', () => {
  const lignes = [
    { date_test: '2026-09-10', cmj_cm: 38 },
    { date_test: '2026-12-01', cmj_cm: null, sprint_10m_s: 1.9 },
    { date_test: '2026-11-05', cmj_cm: 41 },
  ]
  assert.deepEqual(dernierTest(lignes, 'cmj_cm'), { valeur: 41, date: '2026-11-05' })
  assert.deepEqual(dernierTest(lignes, 'sprint_10m_s'), { valeur: 1.9, date: '2026-12-01' })
  assert.equal(dernierTest(lignes, 'sprint_30m_s'), null)
  assert.equal(dernierTest([], 'cmj_cm'), null)
})

test('suggestions : seulement les critères de type test qui ont une mesure', () => {
  const criteres = [
    { id: 'a', type: 'test', libelle: 'Sprint 10 m' },
    { id: 'b', type: 'test', libelle: 'Sprint 30 m' },
    { id: 'c', type: 'note', libelle: 'Sprint 10 m' },
    { id: 'd', type: 'test', libelle: 'Gainage planche' },
  ]
  const s = suggestionsTests(criteres, [{ date_test: '2026-12-01', sprint_10m_s: 1.9 }])
  assert.deepEqual(Object.keys(s), ['a'])
  assert.equal(s.a.valeur, 1.9)
})
