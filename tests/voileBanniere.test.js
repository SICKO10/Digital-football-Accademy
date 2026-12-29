// Tests de src/lib/voileBanniere.js et du choix du réglage dans src/lib/banniereClub.js (aucune base).
// Lancer : npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { voileBanniere, filtreDeRubrique } from '../src/lib/voileBanniere.js'

const CLUB = '#1e90ff'
// Voile d'avant le bloc 5, recopié tel quel : le rendu sans réglage ne doit pas bouger d'un caractère.
const ancien = (r, g, b) => `linear-gradient(90deg, rgba(${r},${g},${b},0.94) 0%, rgba(${r},${g},${b},0.84) 34%, rgba(${r},${g},${b},0) 62%)`
const ancienFort = (r, g, b) => `linear-gradient(90deg, rgba(${r},${g},${b},0.97) 0%, rgba(${r},${g},${b},0.95) 58%, rgba(${r},${g},${b},0) 84%)`
const sombre = [0x1e, 0x90, 0xff].map(v => Math.round(v * 0.18))

test('sans réglage : voile identique à celui d\'avant', () => {
  assert.equal(voileBanniere({ couleurClub: CLUB }), ancien(...sombre))
  assert.equal(voileBanniere({ couleurClub: CLUB, filtre: null }), ancien(...sombre))
  assert.equal(voileBanniere({ couleurClub: CLUB, voileFort: true }), ancienFort(...sombre))
  assert.equal(voileBanniere({ couleurClub: null }), ancien(14, 16, 20))
})

test('mode aucun : pas de voile', () => {
  assert.equal(voileBanniere({ couleurClub: CLUB, filtre: { mode: 'aucun' } }), 'none')
})

test('personnalisé 100 sans couleur = voile standard', () => {
  assert.equal(voileBanniere({ couleurClub: CLUB, filtre: { mode: 'personnalise', couleur: null, intensite: 100 } }), ancien(...sombre))
})

test('personnalisé 30 : mêmes couleurs, opacités à 30 %', () => {
  const v = voileBanniere({ couleurClub: CLUB, filtre: { mode: 'personnalise', couleur: null, intensite: 30 } })
  assert.match(v, /0\.282\) 0%/)
  assert.match(v, /0\.252\) 34%/)
  assert.match(v, /,0\) 62%/)
})

test('personnalisé 0 : voile entièrement transparent', () => {
  const v = voileBanniere({ couleurClub: CLUB, filtre: { mode: 'personnalise', couleur: null, intensite: 0 } })
  assert.equal(v.match(/,0\) /g).length, 3)
})

test('personnalisé avec une couleur : la couleur du réglage remplace celle du club', () => {
  const v = voileBanniere({ couleurClub: CLUB, filtre: { mode: 'personnalise', couleur: '#ff0000', intensite: 100 } })
  assert.equal(v, ancien(255, 0, 0))
})

test('intensité hors limites ou illisible : bornée, jamais de NaN', () => {
  assert.equal(voileBanniere({ couleurClub: CLUB, filtre: { mode: 'personnalise', couleur: null, intensite: 250 } }), ancien(...sombre))
  assert.ok(!voileBanniere({ couleurClub: CLUB, filtre: { mode: 'personnalise', couleur: null, intensite: 'x' } }).includes('NaN'))
})

test('filtreDeRubrique : la rubrique prime sur le défaut du club', () => {
  const r = { '*': { mode: 'aucun' }, profil: { mode: 'personnalise', couleur: '#000000', intensite: 40 } }
  assert.deepEqual(filtreDeRubrique(r, 'profil'), { mode: 'personnalise', couleur: '#000000', intensite: 40 })
  assert.deepEqual(filtreDeRubrique(r, 'taches'), { mode: 'aucun' })
})

test('filtreDeRubrique : aucun réglage ou réglage standard = null (voile standard)', () => {
  assert.equal(filtreDeRubrique({}, 'profil'), null)
  assert.equal(filtreDeRubrique(undefined, 'profil'), null)
  assert.equal(filtreDeRubrique({ profil: { mode: 'standard', couleur: null, intensite: null } }, 'profil'), null)
  assert.equal(filtreDeRubrique({ '*': { mode: 'aucun' }, profil: { mode: 'standard', couleur: null, intensite: null } }, 'profil'), null)
})

test('filtreDeRubrique : personnalisé sans intensité exploitable = null', () => {
  assert.equal(filtreDeRubrique({ profil: { mode: 'personnalise', couleur: null, intensite: null } }, 'profil'), null)
})
