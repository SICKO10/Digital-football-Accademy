import test from 'node:test'
import assert from 'node:assert/strict'
import { getCompetitionsEquipe, getClassement, getCalendrier } from '../src/lib/competition/index.js'
import { agregerClub } from '../src/lib/competition/bilanClub.js'

async function entree(id, nom, categorie) {
  const c = await getCompetitionsEquipe({ id, nom, categorie, clubId: 'club-test', club: { nom: 'Mon Club' } })
  const p = c[0].phases[0].poules[0]
  const [cl, cal] = await Promise.all([getClassement(p.id), getCalendrier(p.id)])
  return { equipe: { id, nom }, categorie, poule: { ...cl.poule, journees: cal.journees }, lignes: cl.lignes }
}

test('le bilan du club est la somme des bilans des équipes', async () => {
  const entrees = await Promise.all([entree('a', 'U13 C', 'U13'), entree('b', 'U15 A', 'U15'), entree('c', 'U9 A', 'U9')])
  const bilan = agregerClub(entrees)
  assert.equal(bilan.equipes.length, 3)
  for (const k of ['J', 'G', 'N', 'P', 'BP', 'BC']) {
    assert.equal(bilan.total[k], bilan.equipes.reduce((s, e) => s + e[k], 0))
  }
  assert.equal(bilan.total.J, bilan.total.G + bilan.total.N + bilan.total.P)
  // Les chiffres d'une équipe collent à son classement.
  const u13 = bilan.equipes.find(e => e.id === 'a')
  const ligne = entrees[0].lignes.find(l => l.estClubConnecte)
  assert.equal(u13.J, ligne.J)
  assert.equal(u13.G, ligne.G)
  assert.equal(u13.BP, ligne.BP)
  assert.equal(u13.rang, ligne.rang)
})

test('meilleure attaque et défense : équipes à classement seulement, cohérent avec les moyennes', async () => {
  const entrees = await Promise.all([entree('a', 'U13 C', 'U13'), entree('b', 'U15 A', 'U15'), entree('c', 'U9 A', 'U9')])
  const bilan = agregerClub(entrees)
  const avec = bilan.equipes.filter(e => e.avecClassement)
  assert.ok(bilan.meilleureAttaque.equipe.avecClassement)
  assert.equal(bilan.meilleureAttaque.moyenne, Math.max(...avec.map(e => e.BP / e.J)))
  assert.equal(bilan.meilleureDefense.moyenne, Math.min(...avec.map(e => e.BC / e.J)))
  // Plateaux : jamais dans montée ni danger.
  assert.ok(![...bilan.enCourse, ...bilan.enDanger].some(e => e.id === 'c'))
})

test('week-end : sous-ensemble des matchs joués, bilan cohérent', async () => {
  const bilan = agregerClub(await Promise.all([entree('a', 'U13 C', 'U13'), entree('b', 'U15 A', 'U15')]))
  assert.ok(bilan.weekend.J > 0 && bilan.weekend.J <= bilan.total.J)
  assert.equal(bilan.weekend.J, bilan.weekend.G + bilan.weekend.N + bilan.weekend.P)
  assert.equal(bilan.weekend.J, bilan.weekend.matchs.length)
})

test('aucune équipe : bilan vide sans erreur', () => {
  const bilan = agregerClub([])
  assert.equal(bilan.total.J, 0)
  assert.equal(bilan.weekend, null)
  assert.equal(bilan.meilleureAttaque, null)
})
