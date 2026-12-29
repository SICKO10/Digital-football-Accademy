// Tests de src/lib/suiviProgrammes.js (données fictives, aucune base).
// Lancer : npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { lundiDeLaSemaine, datePrevue, estEchue, calculerSuivi } from '../src/lib/suiviProgrammes.js'

test('lundi de la semaine : mercredi 6 janvier 2027 -> lundi 4 janvier', () => {
  assert.equal(lundiDeLaSemaine('2027-01-06'), '2027-01-04')
})
test('lundi de la semaine : dimanche reste dans la semaine qui finit', () => {
  assert.equal(lundiDeLaSemaine('2027-01-10'), '2027-01-04')
  assert.equal(lundiDeLaSemaine('2027-01-04'), '2027-01-04')
})
test('date prévue : semaine 1 jour 1 = lundi de départ', () => {
  assert.equal(datePrevue('2027-01-04', 1, 1), '2027-01-04')
})
test('date prévue : semaine 2 jour 3 = mercredi de la 2e semaine', () => {
  assert.equal(datePrevue('2027-01-04', 2, 3), '2027-01-13')
})
test('date prévue : départ en milieu de semaine, on part du lundi', () => {
  assert.equal(datePrevue('2027-01-06', 1, 2), '2027-01-05')
})
test('date prévue : passage de l’heure d’été sans décalage', () => {
  assert.equal(datePrevue('2027-03-22', 2, 1), '2027-03-29')
  assert.equal(datePrevue('2027-03-22', 2, 7), '2027-04-04')
})
test('une séance est échue seulement si sa date est passée', () => {
  const s = { semaine: 1, jour: 2 } // mardi 5 janvier
  assert.equal(estEchue('2027-01-04', s, '2027-01-05'), false)
  assert.equal(estEchue('2027-01-04', s, '2027-01-06'), true)
})
test('date invalide : jamais échue, jamais de plantage', () => {
  assert.equal(estEchue(null, { semaine: 1, jour: 1 }, '2027-01-06'), false)
  assert.equal(datePrevue('n’importe quoi', 1, 1), null)
})

const seances = [
  { id: 's1', semaine: 1, jour: 2, type_seance: 'course' },
  { id: 's2', semaine: 1, jour: 4, type_seance: 'gainage' },
  { id: 's3', semaine: 1, jour: 5, type_seance: 'repos' },
  { id: 's4', semaine: 2, jour: 2, type_seance: 'course' },
]
const base = { dateDebut: '2027-01-04', seances, joueurIds: ['a', 'b'], aujourdhui: '2027-01-08' }

test('taux : repos exclu, 3 séances x 2 joueurs, 3 cochages = 50 %', () => {
  const r = calculerSuivi({ ...base, soumissions: [
    { seance_id: 's1', joueur_id: 'a' }, { seance_id: 's2', joueur_id: 'a' }, { seance_id: 's1', joueur_id: 'b' },
  ] })
  assert.equal(r.attendu, 6)
  assert.equal(r.realise, 3)
  assert.equal(r.taux, 50)
  assert.equal(r.etat, 'ok')
})
test('un cochage sur une séance de repos ne compte pas', () => {
  const r = calculerSuivi({ ...base, soumissions: [{ seance_id: 's3', joueur_id: 'a' }] })
  assert.equal(r.realise, 0)
  assert.equal(r.taux, 0)
})
test('les doublons ne comptent qu’une fois', () => {
  const r = calculerSuivi({ ...base, soumissions: [
    { seance_id: 's1', joueur_id: 'a' }, { seance_id: 's1', joueur_id: 'a' },
  ] })
  assert.equal(r.realise, 1)
})
test('un joueur qui a quitté l’équipe ne compte pas', () => {
  const r = calculerSuivi({ ...base, soumissions: [
    { seance_id: 's1', joueur_id: 'parti' }, { seance_id: 's1', joueur_id: 'a' },
  ] })
  assert.equal(r.realise, 1)
  assert.equal(r.nbJoueurs, 2)
})
test('retard : 1 séance échue non cochée suffit (s1 mardi et s2 jeudi sont passées au 8 janvier)', () => {
  const r = calculerSuivi({ ...base, soumissions: [
    { seance_id: 's1', joueur_id: 'a' }, { seance_id: 's2', joueur_id: 'a' }, { seance_id: 's1', joueur_id: 'b' },
  ] })
  assert.equal(r.nbEchues, 2)
  assert.deepEqual(r.joueursEnRetard, ['b'])
  assert.equal(r.nbRetard, 1)
})
test('retard : une séance à venir non cochée n’est pas un retard', () => {
  const r = calculerSuivi({ ...base, aujourdhui: '2027-01-05', soumissions: [] })
  assert.equal(r.nbEchues, 0)
  assert.equal(r.nbRetard, 0)
})
test('seuil de retard à 2 : un seul oubli ne suffit plus', () => {
  const r = calculerSuivi({ ...base, seuilRetard: 2, soumissions: [
    { seance_id: 's1', joueur_id: 'a' }, { seance_id: 's2', joueur_id: 'a' }, { seance_id: 's1', joueur_id: 'b' },
  ] })
  assert.equal(r.nbRetard, 0)
})
test('aucune séance à faire : pas de jauge', () => {
  const r = calculerSuivi({ ...base, seances: [{ id: 'x', semaine: 1, jour: 1, type_seance: 'repos' }], soumissions: [] })
  assert.equal(r.etat, 'sans_seance')
  assert.equal(r.taux, null)
})
test('aucun joueur : pas de jauge', () => {
  const r = calculerSuivi({ ...base, joueurIds: [], soumissions: [] })
  assert.equal(r.etat, 'sans_joueur')
  assert.equal(r.taux, null)
})
test('listes absentes : pas de plantage', () => {
  const r = calculerSuivi({ dateDebut: '2027-01-04', seances: undefined, soumissions: undefined, joueurIds: undefined, aujourdhui: '2027-01-08' })
  assert.equal(r.etat, 'sans_seance')
})
