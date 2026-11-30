import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  getCompetitionsEquipe, getClassement, getCalendrier, getMatch, getClub, getStatsPoule,
  definirSource, sourceCourante,
} from '../src/lib/competition/index.js'
import { SOURCE_EXEMPLE } from '../src/lib/competition/sourceExemple.js'

test('la source active par défaut est la source exemple', () => {
  const s = sourceCourante()
  assert.equal(s.id, 'exemple')
  assert.equal(s.estExemple, true)
})

test('chaque fonction de l\'interface répond (asynchrone) sur la source exemple', async () => {
  const comps = await getCompetitionsEquipe({ id: 'e1', categorie: 'U13' })
  assert.equal(comps.length, 1)
  assert.deepEqual(await getCompetitionsEquipe({ id: 'e1', categorie: 'Inconnue' }), [])
  assert.deepEqual(await getClassement('p1'), { poule: null, lignes: [] })
  assert.deepEqual(await getCalendrier('p1'), { poule: null, journees: [] })
  assert.equal(await getMatch('m1'), null)
  assert.equal(await getClub('c1'), null)
  assert.deepEqual(await getStatsPoule('p1'), { poule: null, equipes: [] })
})

test('une source incomplète est refusée', () => {
  assert.throws(() => definirSource({ id: 'x', getClub() {} }), /manquante/)
})

test('on peut brancher une autre source et les écrans passent par index.js', async () => {
  const autre = { ...SOURCE_EXEMPLE, id: 'autre', estExemple: false, async getClub(id) { return { id } } }
  definirSource(autre)
  try {
    assert.equal(sourceCourante().estExemple, false)
    assert.deepEqual(await getClub('c9'), { id: 'c9' })
  } finally {
    definirSource(SOURCE_EXEMPLE)
  }
  assert.equal(sourceCourante().id, 'exemple')
})
