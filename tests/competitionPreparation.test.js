import test from 'node:test'
import assert from 'node:assert/strict'
import { getCompetitionsEquipe, getClassement, getCalendrier } from '../src/lib/competition/index.js'
import { preparationPourMatch } from '../src/lib/competition/preparation.js'

async function poule(nom, categorie) {
  const c = await getCompetitionsEquipe({ id: 'eq-test', nom, categorie, clubId: 'club-test', club: { nom: 'Mon Club' } })
  const p = c[0].phases[0].poules[0]
  const [cl, cal] = await Promise.all([getClassement(p.id), getCalendrier(p.id)])
  return { cl, cal }
}

test('préparer un match de poule : adversaire, rang, forme, date et lieu', async () => {
  const { cl, cal } = await poule('U13 C', 'U13')
  const match = cal.journees.flatMap(j => j.matchs).find(m => m.statut === 'a_venir' && (m.domicileId === cl.poule.clubConnecteId || m.exterieurId === cl.poule.clubConnecteId))
  const poulePleine = { ...cl.poule, journees: cal.journees }
  const p = preparationPourMatch(poulePleine, match)
  assert.ok(p.adversaire && p.adversaire !== 'Mon Club')
  assert.match(p.date_match, /^\d{4}-\d{2}-\d{2}$/)
  assert.match(p.heure_match, /^\d{2}:\d{2}$/)
  assert.ok(['domicile', 'exterieur'].includes(p.domicile_exterieur))
  const eux = cl.lignes.find(l => l.nom === p.adversaire)
  const nous = cl.lignes.find(l => l.estClubConnecte)
  assert.equal(p.adversaire_classement, eux.rang)
  assert.equal(p.notre_classement, nous.rang)
  assert.match(p.forme, /derniers matchs/)
})

test('match joué ou étranger au club : pas de préparation', async () => {
  const { cl, cal } = await poule('U13 C', 'U13')
  const poulePleine = { ...cl.poule, journees: cal.journees }
  const tous = cal.journees.flatMap(j => j.matchs)
  assert.equal(preparationPourMatch(poulePleine, tous.find(m => m.statut === 'joue')), null)
  const autre = tous.find(m => m.statut === 'a_venir' && m.domicileId !== cl.poule.clubConnecteId && m.exterieurId !== cl.poule.clubConnecteId)
  assert.equal(preparationPourMatch(poulePleine, autre), null)
})

test('plateaux : pas de classement ni de forme', async () => {
  const { cl, cal } = await poule('U9 A', 'U9')
  const poulePleine = { ...cl.poule, journees: cal.journees }
  const match = cal.journees.flatMap(j => j.matchs).find(m => m.statut === 'a_venir' && (m.domicileId === cl.poule.clubConnecteId || m.exterieurId === cl.poule.clubConnecteId))
  const p = preparationPourMatch(poulePleine, match)
  assert.ok(p.adversaire)
  assert.equal(p.adversaire_classement, undefined)
  assert.equal(p.forme, undefined)
})
