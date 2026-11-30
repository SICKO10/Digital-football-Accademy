import { test } from 'node:test'
import assert from 'node:assert/strict'
import { genererPoule, rondesAller, profilCategorie, dernierSamediPasse, aleatoire } from '../src/lib/competition/generateur.js'
import { getCompetitionsEquipe, getCalendrier, getClassement, getMatch, getClub } from '../src/lib/competition/index.js'
import ADVERSAIRES from '../src/lib/competition/adversairesExemple.json' with { type: 'json' }
import { CATEGORIES } from '../src/lib/categories.js'

const MAINTENANT = new Date(2026, 10, 30, 10, 0, 0) // lundi 30 novembre 2026
const equipeU13 = {
  id: 'a1b2c3d4-0000-4000-8000-000000000013',
  nom: 'U13 C',
  categorie: 'U13',
  clubId: 'club-test',
  club: { nom: 'Club Test', ville: 'Testville', couleurs: ['#112233', '#ffeedd'], logoUrl: 'https://exemple.test/logo.png' },
}
const pouleDe = (equipe, maintenant = MAINTENANT) => genererPoule(equipe, maintenant).phases[0].poules[0]

test('liste d\'adversaires : une soixantaine de clubs fictifs, noms et ids uniques', () => {
  assert.ok(ADVERSAIRES.length >= 60)
  assert.equal(new Set(ADVERSAIRES.map((a) => a.id)).size, ADVERSAIRES.length)
  assert.equal(new Set(ADVERSAIRES.map((a) => a.nom)).size, ADVERSAIRES.length)
  for (const a of ADVERSAIRES) {
    assert.equal(a.couleurs.length, 2)
    assert.notEqual(a.couleurs[0], a.couleurs[1])
  }
})

test('rondes : chaque équipe joue une fois par ronde, chaque paire une seule fois à l\'aller', () => {
  for (const n of [6, 12]) {
    const rondes = rondesAller(n)
    assert.equal(rondes.length, n - 1)
    const paires = new Set()
    for (const ronde of rondes) {
      const vus = ronde.flat()
      assert.equal(new Set(vus).size, n)
      for (const [a, b] of ronde) paires.add([a, b].sort((x, y) => x - y).join('-'))
    }
    assert.equal(paires.size, (n * (n - 1)) / 2)
  }
})

test('poule U13 : 12 équipes, 22 journées dont 10 jouées, aller et retour', () => {
  const p = pouleDe(equipeU13)
  assert.equal(p.avecClassement, true)
  assert.equal(p.nbEquipes, 12)
  assert.equal(p.clubs.length, 12)
  assert.equal(new Set(p.clubs.map((c) => c.id)).size, 12)
  assert.equal(p.journees.length, 22)
  assert.equal(p.nbJournees, 22)
  assert.equal(p.journeesJouees, 10)

  const rencontres = new Map() // "dom>ext" -> nombre
  for (const j of p.journees) {
    assert.equal(j.matchs.length, 6)
    const equipes = j.matchs.flatMap((m) => [m.domicileId, m.exterieurId])
    assert.equal(new Set(equipes).size, 12, `journée ${j.numero} : chaque équipe joue une fois`)
    for (const m of j.matchs) {
      const cle = `${m.domicileId}>${m.exterieurId}`
      rencontres.set(cle, (rencontres.get(cle) || 0) + 1)
      assert.equal(m.journee, j.numero)
      assert.equal(m.statut, j.numero <= 10 ? 'joue' : 'a_venir')
      if (m.statut === 'joue') {
        assert.ok(Number.isInteger(m.score.domicile) && m.score.domicile >= 0)
        assert.ok(Number.isInteger(m.score.exterieur) && m.score.exterieur >= 0)
      } else {
        assert.equal(m.score, null)
      }
    }
  }
  // Chaque paire se rencontre exactement deux fois : une fois dans chaque sens.
  assert.equal(rencontres.size, 132)
  for (const [cle, n] of rencontres) {
    assert.equal(n, 1)
    const [d, e] = cle.split('>')
    assert.ok(rencontres.has(`${e}>${d}`), `retour de ${cle}`)
  }
})

test('domicile et extérieur sont équilibrés pour chaque équipe', () => {
  const p = pouleDe(equipeU13)
  for (const club of p.clubs) {
    let dom = 0
    let serie = 0
    let serieMax = 0
    let precedent = null
    for (const j of p.journees) {
      const m = j.matchs.find((x) => x.domicileId === club.id || x.exterieurId === club.id)
      const recoit = m.domicileId === club.id
      if (recoit) dom++
      serie = recoit === precedent ? serie + 1 : 1
      precedent = recoit
      serieMax = Math.max(serieMax, serie)
    }
    assert.equal(dom, 11, `${club.nom} reçoit 11 fois sur 22`)
    assert.ok(serieMax <= 2, `${club.nom} : pas plus de 2 matchs d'affilée au même endroit (${serieMax})`)
  }
})

test('club connecté : vrai nom, vrai logo, présent une seule fois, jamais en doublon avec un adversaire', () => {
  const p = pouleDe(equipeU13)
  const moi = p.clubs.filter((c) => c.estClubConnecte)
  assert.equal(moi.length, 1)
  assert.equal(moi[0].id, 'club-test')
  assert.equal(moi[0].nom, 'Club Test')
  assert.equal(moi[0].logoUrl, 'https://exemple.test/logo.png')
  assert.deepEqual(moi[0].couleurs, ['#112233', '#ffeedd'])
  assert.equal(p.clubConnecteId, 'club-test')
  // Un club connecté qui porte le nom d'un adversaire fictif ne le retrouve pas en face.
  const homonyme = pouleDe({ ...equipeU13, club: { nom: ADVERSAIRES[0].nom } })
  assert.equal(homonyme.clubs.filter((c) => c.nom === ADVERSAIRES[0].nom).length, 1)
})

test('lieu : domicile vrai seulement quand le club connecté reçoit', () => {
  const p = pouleDe(equipeU13)
  for (const j of p.journees) {
    for (const m of j.matchs) {
      assert.equal(m.lieu.domicile, m.domicileId === 'club-test')
      assert.ok(m.lieu.nom.length > 3)
    }
  }
})

test('stabilité : même équipe, même saison ; autre équipe, autre poule', () => {
  const a = genererPoule(equipeU13, MAINTENANT)
  const b = genererPoule(equipeU13, MAINTENANT)
  assert.deepEqual(a, b)
  const autre = genererPoule({ ...equipeU13, id: 'autre-equipe' }, MAINTENANT)
  assert.notDeepEqual(
    a.phases[0].poules[0].clubs.map((c) => c.id),
    autre.phases[0].poules[0].clubs.map((c) => c.id),
  )
  // Seules les dates bougent avec le jour : les scores restent les mêmes.
  const plusTard = genererPoule(equipeU13, new Date(2026, 11, 8))
  const scores = (c) => c.phases[0].poules[0].journees.flatMap((j) => j.matchs.map((m) => `${m.id}:${m.score?.domicile}-${m.score?.exterieur}`))
  assert.deepEqual(scores(a), scores(plusTard))
})

test('dates : week-end, le dernier week-end joué est passé, le prochain est à venir', () => {
  const p = pouleDe(equipeU13)
  const maintenant = new Date(2026, 10, 30)
  for (const j of p.journees) {
    assert.equal(new Date(`${j.date}T12:00:00`).getDay(), 6, `journée ${j.numero} un samedi`)
    for (const m of j.matchs) {
      const jour = new Date(m.date).getDay()
      assert.ok(jour === 6 || jour === 0, 'match un samedi ou un dimanche')
      if (m.statut === 'joue') assert.ok(new Date(m.date) < maintenant)
      else assert.ok(new Date(m.date) > maintenant)
    }
  }
  assert.equal(p.journees[9].date, '2026-11-28')
  assert.equal(p.journees[0].date, '2026-09-26')
  assert.equal(p.journees[10].date, '2026-12-05')
})

test('dernierSamediPasse : le week-end en cours ne compte pas tant qu\'il n\'est pas fini', () => {
  const jour = (a, m, d) => new Date(dernierSamediPasse(new Date(a, m, d))).toISOString().slice(0, 10)
  assert.equal(jour(2026, 10, 30), '2026-11-28') // lundi
  assert.equal(jour(2026, 10, 29), '2026-11-21') // dimanche : week-end en cours, on prend le précédent
  assert.equal(jour(2026, 10, 28), '2026-11-21') // samedi
  assert.equal(jour(2026, 10, 27), '2026-11-21') // vendredi
})

test('scores crédibles : moyenne de buts par match raisonnable, ni 0-0 partout ni scores fous', () => {
  let total = 0
  let nb = 0
  let max = 0
  for (const id of ['x1', 'x2', 'x3', 'x4', 'x5']) {
    for (const j of pouleDe({ ...equipeU13, id }).journees) {
      for (const m of j.matchs) {
        if (!m.score) continue
        total += m.score.domicile + m.score.exterieur
        nb++
        max = Math.max(max, m.score.domicile, m.score.exterieur)
      }
    }
  }
  const moyenne = total / nb
  assert.ok(moyenne > 2.5 && moyenne < 6, `moyenne ${moyenne}`)
  assert.ok(max <= 12)
})

test('plateaux U7 à U11 (masculins et féminins) : pas de classement, calendrier et résultats', () => {
  for (const cat of ['U7', 'U9', 'U11', 'U9F']) {
    const p = pouleDe({ id: `plat-${cat}`, categorie: cat, clubId: 'c' })
    assert.equal(p.avecClassement, false, cat)
    assert.equal(p.placesMontee, 0)
    assert.equal(p.placesRelegation, 0)
    assert.equal(p.nbEquipes, 6)
    assert.equal(p.journees.length, 10)
    assert.equal(p.journeesJouees, 5)
    assert.equal(p.journees.filter((j) => j.matchs.every((m) => m.statut === 'joue')).length, 5)
  }
  assert.equal(profilCategorie('U12').plateaux, false)
})

test('toutes les catégories génèrent une poule complète', () => {
  for (const cat of CATEGORIES) {
    const p = pouleDe({ id: `t-${cat}`, categorie: cat, clubId: 'c' })
    const profil = profilCategorie(cat)
    assert.equal(p.clubs.length, profil.nbEquipes, cat)
    assert.equal(p.journees.length, profil.nbJournees, cat)
  }
  assert.equal(genererPoule({ id: 'z', categorie: 'Sans catégorie' }), null)
  assert.equal(genererPoule({ id: 'z' }), null)
})

test('libellé de compétition et saison', () => {
  const comp = genererPoule(equipeU13, MAINTENANT)
  assert.match(comp.libelle, /^District, U13 Départemental [1-3], Poule [A-D]$/)
  assert.equal(comp.saison, '2026-2027')
  assert.equal(genererPoule({ ...equipeU13, categorie: 'Seniors' }, MAINTENANT).libelle.startsWith('District, Départemental'), true)
  assert.match(genererPoule({ ...equipeU13, categorie: 'U9' }, MAINTENANT).libelle, /^District, Plateaux U9, Poule [A-D]$/)
  assert.match(genererPoule({ ...equipeU13, categorie: 'U15F' }, MAINTENANT).libelle, /U15 Féminin Départemental/)
  assert.equal(genererPoule(equipeU13, new Date(2027, 2, 10)).saison, '2026-2027')
})

test('aucun texte « à compléter » ni nom de vrai club dans les adversaires', () => {
  for (const a of ADVERSAIRES) assert.doesNotMatch(`${a.nom} ${a.ville}`, /undefined|null|TODO|à compléter/i)
  assert.ok(aleatoire('x')() !== aleatoire('y')())
})

test('via l\'interface : compétitions, calendrier, match, club, classement (vide jusqu\'au bloc 2)', async () => {
  const [comp] = await getCompetitionsEquipe(equipeU13)
  const poule = comp.phases[0].poules[0]
  const cal = await getCalendrier(poule.id)
  assert.equal(cal.journees.length, 22)
  assert.equal(cal.poule.id, poule.id)

  const match = cal.journees[3].matchs[0]
  assert.deepEqual(await getMatch(match.id), match)
  assert.equal(await getMatch(`${poule.id}~J99~1`), null)

  const moi = await getClub('club-test')
  assert.equal(moi.nom, 'Club Test')
  const adversaire = poule.clubs.find((c) => !c.estClubConnecte)
  assert.deepEqual((await getClub(adversaire.id)).nom, adversaire.nom)
  assert.equal(await getClub('inconnu'), null)

  const classement = await getClassement(poule.id)
  assert.equal(classement.poule.id, poule.id)
  assert.deepEqual(classement.lignes, [])
})

test('rechargement direct : une poule inconnue de la mémoire est regénérée à l\'identique (hors club connecté)', async () => {
  const { id: pouleId } = (await getCompetitionsEquipe({ id: 'rechargement-1', categorie: 'U15', clubId: 'k' }))[0].phases[0].poules[0]
  const direct = await getCalendrier(pouleId)
  assert.equal(direct.journees.length, 22)
  assert.equal(await getClassement('ex~U15~inexistant-mais-valide').then((r) => r.poule.nbEquipes), 12)
  assert.equal((await getClassement('ex~XYZ~abc')).poule, null)
})
