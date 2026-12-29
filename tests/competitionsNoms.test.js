import { test } from 'node:test'
import assert from 'node:assert/strict'
import { libelleCourtCompetition, cleCompetition, filtresCompetition, nettoyerNomCompetition } from '../src/lib/competitions.js'

test('garde ce qui précède le premier tiret', () => {
    assert.equal(libelleCourtCompetition('U17 D1 - U17 - U16'), 'U17 D1')
    assert.equal(libelleCourtCompetition('U18 Régional 2 - U19 - U18'), 'U18 Régional 2')
  })
test('remet en minuscules un nom tout en majuscules, sauf les codes', () => {
    assert.equal(libelleCourtCompetition('U18 RÉGIONAL 2 - POULE 0'), 'U18 Régional 2')
    assert.equal(libelleCourtCompetition('COUPE GAMBARDELLA CRÉDIT AGRICOLE - U19 - U18 1er Tour Fédéral'), 'Coupe Gambardella Crédit Agricole')
  })
test('garde le nom complet si le premier morceau n\'est qu\'une catégorie', () => {
    assert.equal(libelleCourtCompetition('U19 - U18 21'), 'U19 - U18 21')
  })
test('retire les espaces en trop', () => {
    assert.equal(nettoyerNomCompetition('  Amical  '), 'Amical')
    assert.equal(libelleCourtCompetition('Amical '), 'Amical')
    assert.equal(libelleCourtCompetition(''), '')
    assert.equal(libelleCourtCompetition(null), '')
  })
test('regroupe les écritures d\'une même compétition en un seul filtre', () => {
    const f = filtresCompetition([
      { competition: 'Amical' }, { competition: 'Amical ' }, { competition: 'U18 Régional 2 - U19 - U18' },
      { competition: 'U18 RÉGIONAL 2 - POULE 0' }, { competition: '' }, { competition: null },
    ])
    assert.deepEqual(f.map(x => x.libelle), ['Amical', 'U18 Régional 2'])
    assert.equal(cleCompetition('Amical '), cleCompetition('Amical'))
    assert.ok(f[1].titre.includes('POULE 0'))
  })
