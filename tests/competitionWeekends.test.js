import { test } from 'node:test'
import assert from 'node:assert/strict'
import { listerWeekends } from '../src/lib/competition/weekends.js'

const m = (date, pour, contre, resultat) => ({ date, pour, contre, resultat, adversaireNom: 'X' })

test('regroupe par week-end, le plus récent en premier, totaux justes', () => {
  const equipes = [
    { id: 'a', nom: 'U13 A', categorie: 'U13', matchs: [m('2026-10-03T14:00:00Z', 1, 0, 'V'), m('2026-10-10T14:00:00Z', 2, 2, 'N')] },
    { id: 'b', nom: 'U11 B', categorie: 'U11', matchs: [m('2026-10-04T10:00:00Z', 0, 3, 'D'), m('2026-10-11T10:00:00Z', 4, 1, 'V')] },
  ]
  const w = listerWeekends(equipes)
  assert.equal(w.length, 2)
  assert.equal(w[0].au, '2026-10-11')
  assert.equal(w[0].matchs.length, 2)
  assert.deepEqual([w[0].G, w[0].N, w[0].P, w[0].BP, w[0].BC], [1, 1, 0, 6, 3])
  assert.equal(w[1].matchs.length, 2)
  assert.equal(w[0].matchs[0].equipeNom, 'U11 B')
})

test('aucun match : liste vide', () => {
  assert.deepEqual(listerWeekends([]), [])
  assert.deepEqual(listerWeekends([{ id: 'a', nom: 'U9', matchs: [] }]), [])
})
