// Tests de src/lib/modelesProgrammes.js (aucune base).
// Lancer : npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  MODELES, MENTION_MODELE, TYPES_VALIDES, dateDepartModele, dateFinProgramme,
  ageEquipe, equipeTropJeune, trouverModele, construireProgramme,
} from '../src/lib/modelesProgrammes.js'

test('4 modèles, identifiants uniques', () => {
  assert.equal(MODELES.length, 4)
  assert.equal(new Set(MODELES.map(m => m.id)).size, 4)
})

for (const m of MODELES) {
  test(`${m.id} : jours 1 à 7, semaines dans la durée, types valides`, () => {
    for (const s of m.seances) {
      assert.ok(Number.isInteger(s.jour) && s.jour >= 1 && s.jour <= 7, `jour ${s.jour}`)
      assert.ok(Number.isInteger(s.semaine) && s.semaine >= 1 && s.semaine <= m.nbSemaines, `semaine ${s.semaine}`)
      assert.ok(TYPES_VALIDES.includes(s.type_seance), `type ${s.type_seance}`)
      assert.ok(s.titre && s.description, 'titre et description renseignés')
      assert.ok(s.duree_cible > 0)
    }
  })
  test(`${m.id} : nombre de séances = semaines × séances par semaine, aucune en double`, () => {
    assert.equal(m.seances.length, m.nbSemaines * m.seancesParSemaine)
    const cles = m.seances.map(s => `${s.semaine}-${s.jour}`)
    assert.equal(new Set(cles).size, cles.length)
  })
  test(`${m.id} : la mention de prudence est dans la description`, () => {
    assert.ok(m.description.includes('Modèle à adapter par l\'éducateur'))
    assert.ok(m.description.includes(MENTION_MODELE))
  })
}

test('jours des séances conformes au plan', () => {
  const jours = id => [...new Set(trouverModele(id).seances.map(s => s.jour))].sort()
  assert.deepEqual(jours('reprise'), [2, 4, 6])
  assert.deepEqual(jours('ischios'), [2, 5])
  assert.deepEqual(jours('gainage'), [1, 3, 5])
  assert.deepEqual(jours('vitesse'), [2, 4])
})
test('durées : reprise 3 sem., ischios 6, gainage 4, vitesse 4', () => {
  assert.deepEqual(MODELES.map(m => m.nbSemaines), [3, 6, 4, 4])
})
test('vitesse : chaque consigne dit que c\'est avec l\'éducateur', () => {
  for (const s of trouverModele('vitesse').seances) assert.ok(s.description.includes('avec l\'éducateur'))
})
test('ischios : chaque séance rappelle de ne pas le faire en cas de douleur', () => {
  for (const s of trouverModele('ischios').seances) assert.ok(s.description.includes('douleur'))
})
test('gainage : durée de chaque exercice 20, 30, 40, 45 s', () => {
  const g = trouverModele('gainage').seances
  for (const [sem, sec] of [[1, 20], [2, 30], [3, 40], [4, 45]]) {
    assert.ok(g.filter(s => s.semaine === sem).every(s => s.description.includes(`${sec} s chacun`)))
  }
})
test('ischios : semaine 5 = 2 × 4, semaine 6 = 3 × 5 pour la descente lente', () => {
  const i = trouverModele('ischios').seances
  assert.ok(i.find(s => s.semaine === 5).description.includes('2 × 4'))
  assert.ok(i.find(s => s.semaine === 6).description.includes('3 × 5'))
})
test('aucun tiret long ou moyen dans les textes destinés aux clients', () => {
  for (const m of MODELES) {
    const textes = [m.titre, m.description, ...m.seances.flatMap(s => [s.titre, s.description])]
    for (const t of textes) assert.ok(!/[–—]/.test(t), t)
  }
})

test('départ : le lundi qui suit la date du jour', () => {
  assert.equal(dateDepartModele('2026-12-29'), '2027-01-04') // mardi
  assert.equal(dateDepartModele('2027-01-03'), '2027-01-04') // dimanche
  assert.equal(dateDepartModele('2027-01-04'), '2027-01-11') // lundi : le suivant
  assert.equal(dateDepartModele('abc'), null)
})
test('fin : dimanche de la dernière semaine', () => {
  assert.equal(dateFinProgramme('2027-01-04', 3), '2027-01-24')
  assert.equal(dateFinProgramme('2027-01-04', 1), '2027-01-10')
  assert.equal(dateFinProgramme('2027-01-04', 0), null)
})
test('âge lu dans le nom de l\'équipe', () => {
  assert.equal(ageEquipe('U13 A'), 13)
  assert.equal(ageEquipe('U 15 R2'), 15)
  assert.equal(ageEquipe('U9'), 9)
  assert.equal(ageEquipe('Seniors'), null)
  assert.equal(ageEquipe(null), null)
})
test('avertissement d\'âge : seulement si l\'équipe est plus jeune, jamais si l\'âge est inconnu', () => {
  const ischios = trouverModele('ischios') // dès U15
  assert.equal(equipeTropJeune(ischios, 'U13 A'), true)
  assert.equal(equipeTropJeune(ischios, 'U15'), false)
  assert.equal(equipeTropJeune(ischios, 'Seniors'), false)
  assert.equal(equipeTropJeune(ischios, null), false)
  assert.equal(equipeTropJeune(trouverModele('reprise'), 'U9'), false)
})
test('construireProgramme : dates, durée et séances', () => {
  const { programme, seances } = construireProgramme(trouverModele('reprise'), '2027-01-04')
  assert.equal(programme.date_debut, '2027-01-04')
  assert.equal(programme.date_fin, '2027-01-24')
  assert.equal(programme.nb_semaines, 3)
  assert.equal(seances.length, 9)
  assert.ok(programme.description.includes(MENTION_MODELE))
})
test('construireProgramme : ne modifie pas le modèle', () => {
  const m = trouverModele('gainage')
  const { seances } = construireProgramme(m, '2027-01-04')
  seances[0].titre = 'changé'
  assert.notEqual(m.seances[0].titre, 'changé')
})
