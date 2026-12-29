// Tests du lot 1 du dashboard joueur (PLAN-dashboard-joueur.md) : libellé du compte et cadre de page.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { libelleCompte } from '../src/lib/libelleCompte.js'
import { cadrePage, LARGEUR_PAGE } from '../src/lib/cadrePage.js'

test('libellé du compte : plus de valeur technique brute', () => {
  assert.equal(libelleCompte('joueur_pro'), 'Joueur · Pro')
  assert.equal(libelleCompte('joueur_starter'), 'Joueur · Starter')
  assert.equal(libelleCompte('educateur'), 'Éducateur')
  assert.equal(libelleCompte('scout'), 'Recruteur')
  assert.equal(libelleCompte('plan_inconnu'), 'Plan inconnu')
  assert.equal(libelleCompte(null), '')
  assert.equal(libelleCompte(undefined), '')
})

test('cadre de page : une seule largeur de 1200 px, centrée, marges identiques', () => {
  assert.equal(LARGEUR_PAGE, '1200px')
  const ordi = cadrePage(false)
  const tel = cadrePage(true)
  assert.equal(ordi.maxWidth, '1200px')
  assert.equal(tel.maxWidth, '1200px')
  assert.equal(ordi.margin, '0 auto')
  assert.equal(ordi.padding, '24px 40px')
  assert.equal(tel.padding, '16px')
  assert.equal(cadrePage(false, { bas: false }).padding, '24px 40px 0')
  assert.equal(cadrePage(true, { bas: false }).padding, '16px 16px 0')
})
