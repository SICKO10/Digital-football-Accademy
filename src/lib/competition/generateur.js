// Générateur de poules d'exemple (module Compétition, bloc 1).
// Fonctions pures : mêmes entrées = même poule, à chaque chargement.
// Seules les dates dépendent du jour (le dernier week-end joué est toujours
// celui qui vient de passer), pour que la maquette reste « vivante ».
//
// Aucune donnée réelle : les adversaires viennent de adversairesExemple.json
// (clubs fictifs).

import ADVERSAIRES from './adversairesExemple.json' with { type: 'json' }
import { CATEGORIES, labelCategorie } from '../categories.js'

export const PREFIXE_POULE = 'ex'
const SEP = '~'
const COULEURS_PAR_DEFAUT = ['#1e3a8a', '#ffffff']
const LETTRES = ['A', 'B', 'C', 'D']

// ── Hasard à graine ───────────────────────────────────────────────────
function hash32(texte) {
  let h = 2166136261
  for (let i = 0; i < texte.length; i++) {
    h ^= texte.charCodeAt(i)
    h = Math.imul(h, 16777619) >>> 0
  }
  h ^= h >>> 16
  h = Math.imul(h, 0x85ebca6b) >>> 0
  h ^= h >>> 13
  h = Math.imul(h, 0xc2b2ae35) >>> 0
  h ^= h >>> 16
  return h >>> 0
}

// mulberry32 : renvoie une fonction qui donne un nombre dans [0, 1[.
export function aleatoire(graine) {
  let a = hash32(String(graine))
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function melanger(tableau, rand) {
  const t = [...tableau]
  for (let i = t.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[t[i], t[j]] = [t[j], t[i]]
  }
  return t
}

function poisson(lambda, rand) {
  const seuil = Math.exp(-lambda)
  let k = 0
  let p = 1
  do {
    k++
    p *= rand()
  } while (p > seuil)
  return Math.min(k - 1, 12)
}

// ── Identifiants ──────────────────────────────────────────────────────
export function nettoyerGraine(id) {
  return String(id ?? 'defaut').replace(/[^A-Za-z0-9_-]/g, '_')
}

export const idPoule = (categorie, graine) => [PREFIXE_POULE, categorie, nettoyerGraine(graine)].join(SEP)

// Retrouve catégorie et graine depuis un identifiant de poule (ou de match).
export function lirePoule(id) {
  const morceaux = String(id ?? '').split(SEP)
  if (morceaux.length < 3 || morceaux[0] !== PREFIXE_POULE) return null
  const [, categorie, graine] = morceaux
  if (!CATEGORIES.includes(categorie) || !graine) return null
  return { categorie, graine, pouleId: [PREFIXE_POULE, categorie, graine].join(SEP) }
}

// ── Profil d'une catégorie ────────────────────────────────────────────
export function profilCategorie(categorie) {
  if (!CATEGORIES.includes(categorie)) return null
  const socle = categorie.replace(/F$/, '')
  const numero = socle === 'Seniors' ? 99 : parseInt(socle.slice(1), 10)
  const plateaux = numero <= 11
  let butsParEquipe = 1.3
  if (numero <= 11) butsParEquipe = 2.2
  else if (numero <= 13) butsParEquipe = 2.0
  else if (numero <= 17) butsParEquipe = 1.7
  else if (numero <= 20) butsParEquipe = 1.5
  const nbEquipes = plateaux ? 6 : 12
  return {
    numero,
    plateaux,
    nbEquipes,
    nbJournees: (nbEquipes - 1) * 2,
    journeesJouees: plateaux ? 5 : 10,
    butsParEquipe,
    // Les grands joueurs et les seniors jouent plutôt le dimanche.
    jour: numero >= 17 ? 'dimanche' : 'samedi',
    horaires:
      numero >= 17 ? ['13:00', '15:00'] : numero >= 14 ? ['15:00', '16:30'] : ['10:00', '11:00', '14:00', '15:30'],
  }
}

// ── Calendrier aller-retour (méthode du cercle) ───────────────────────
// Renvoie, pour chaque journée de l'aller, la liste des paires [domicile, extérieur]
// (indices de 0 à n-1). Le retour reprend l'aller avec domicile et extérieur inversés.
export function rondesAller(n) {
  const rangee = [...Array(n).keys()]
  const rondes = []
  for (let r = 0; r < n - 1; r++) {
    const paires = []
    for (let k = 0; k < n / 2; k++) {
      const a = rangee[k]
      const b = rangee[n - 1 - k]
      // Une ronde sur deux, la moitié gauche du cercle reçoit : jamais plus de deux
      // matchs d'affilée au même endroit, raccord aller/retour compris.
      const aRecoit = r % 2 === 0
      paires.push(aRecoit ? [a, b] : [b, a])
    }
    rondes.push(paires)
    rangee.splice(1, 0, rangee.pop())
  }
  return rondes
}

// ── Dates ─────────────────────────────────────────────────────────────
const MS_JOUR = 86400000
const iso = (ms) => new Date(ms).toISOString().slice(0, 10)

// Samedi du dernier week-end entièrement passé (dimanche compris).
export function dernierSamediPasse(maintenant) {
  const aujourdhui = Date.UTC(maintenant.getFullYear(), maintenant.getMonth(), maintenant.getDate())
  const jourSemaine = new Date(aujourdhui).getUTCDay() // 6 = samedi
  let recul = (jourSemaine - 6 + 7) % 7
  if (recul < 2) recul += 7
  return aujourdhui - recul * MS_JOUR
}

function saisonDe(maintenant) {
  const an = maintenant.getFullYear()
  const debut = maintenant.getMonth() >= 6 ? an : an - 1
  return `${debut}-${debut + 1}`
}

// ── Stades fictifs ────────────────────────────────────────────────────
const deVille = (v) => (/^[AEIOUYÀÂÉÈÊÎÔÛ]/i.test(v) ? `d'${v}` : `de ${v}`)
const MODELES_STADES = [
  (v) => `Stade municipal ${deVille(v)}`,
  (v) => `Complexe sportif ${deVille(v)}`,
  () => 'Stade des Peupliers',
  () => 'Stade de la Plaine',
  () => 'Complexe des Aubépines',
  () => 'Stade du Vieux Chêne',
  () => 'Terrain de la Garenne',
  () => 'Stade du Moulin',
]
const nomStade = (club) => MODELES_STADES[hash32(club.id) % MODELES_STADES.length](club.ville)

// ── Génération d'une poule ────────────────────────────────────────────
// equipe : { id, nom, categorie, clubId, club?: { nom, ville?, couleurs?, logoUrl? } }
export function genererPoule(equipe, maintenant = new Date()) {
  const profil = profilCategorie(equipe?.categorie)
  if (!profil) return null
  const { categorie } = equipe
  const graine = nettoyerGraine(equipe.id)
  const pouleId = idPoule(categorie, graine)
  const semence = `${categorie}|${graine}`

  // Club connecté : garde son vrai nom et son logo.
  const infos = equipe.club || {}
  const clubConnecte = {
    id: String(equipe.clubId ?? 'mon-club'),
    nom: infos.nom || 'Mon club',
    ville: infos.ville || '',
    couleurs: Array.isArray(infos.couleurs) && infos.couleurs.length >= 2 ? infos.couleurs : COULEURS_PAR_DEFAUT,
    estClubConnecte: true,
    ...(infos.logoUrl ? { logoUrl: infos.logoUrl } : {}),
  }

  // Adversaires : tirés dans la liste fictive, sans homonyme du club connecté.
  const nomConnecte = clubConnecte.nom.trim().toLowerCase()
  const candidats = melanger(
    ADVERSAIRES.filter((a) => a.nom.toLowerCase() !== nomConnecte),
    aleatoire(`${semence}|adversaires`),
  )
  const adversaires = candidats.slice(0, profil.nbEquipes - 1).map((a) => ({
    id: a.id,
    nom: a.nom,
    ville: a.ville,
    couleurs: [...a.couleurs],
    estClubConnecte: false,
  }))
  const clubs = melanger([clubConnecte, ...adversaires], aleatoire(`${semence}|ordre`))

  // Niveau caché de chaque club : attaque et défense corrélées au niveau.
  const forces = new Map()
  for (const club of clubs) {
    const r = aleatoire(`${semence}|niveau|${club.id}`)
    const tire = (r() + r()) / 2 // plutôt au milieu, rarement extrême
    // Le club connecté reste dans la partie médiane du tableau : une maquette
    // où ton équipe finit toujours dernière serait peu parlante.
    const niveau = club.estClubConnecte ? 0.35 + 0.3 * tire : tire
    forces.set(club.id, {
      attaque: Math.exp((niveau - 0.5) * 1.1 + (r() - 0.5) * 0.3),
      defense: Math.exp(-(niveau - 0.5) * 1.1 + (r() - 0.5) * 0.3), // plus petit = meilleure défense
    })
  }

  // Libellé de compétition : « District, U13 Départemental 2, Poule B ».
  const rLibelle = aleatoire(`${semence}|libelle`)
  const lettre = LETTRES[Math.floor(rLibelle() * LETTRES.length)]
  const niveauDep = 1 + Math.floor(rLibelle() * 3)
  const libelleCompetition = profil.plateaux
    ? `District, Plateaux ${labelCategorie(categorie)}, Poule ${lettre}`
    : profil.numero === 99 && !categorie.endsWith('F')
      ? `District, Départemental ${niveauDep}, Poule ${lettre}`
      : `District, ${labelCategorie(categorie)} Départemental ${niveauDep}, Poule ${lettre}`

  // Matchs : aller puis retour inversé.
  const samedi = dernierSamediPasse(maintenant) - (profil.journeesJouees - 1) * 7 * MS_JOUR
  const aller = rondesAller(profil.nbEquipes)
  const nbAller = aller.length
  const journees = []
  for (let numero = 1; numero <= profil.nbJournees; numero++) {
    const retour = numero > nbAller
    const paires = aller[(numero - 1) % nbAller]
    const dateJournee = samedi + (numero - 1) * 7 * MS_JOUR
    const jourMatch = iso(dateJournee + (profil.jour === 'dimanche' ? MS_JOUR : 0))
    const joue = numero <= profil.journeesJouees
    const matchs = paires.map(([a, b], position) => {
      const domicile = clubs[retour ? b : a]
      const exterieur = clubs[retour ? a : b]
      const r = aleatoire(`${semence}|match|${numero}|${domicile.id}|${exterieur.id}`)
      const fd = forces.get(domicile.id)
      const fe = forces.get(exterieur.id)
      const horaire = profil.horaires[Math.floor(r() * profil.horaires.length)]
      const score = joue
        ? {
            domicile: poisson(profil.butsParEquipe * fd.attaque * fe.defense * 1.1, r),
            exterieur: poisson((profil.butsParEquipe * fe.attaque * fd.defense) / 1.1, r),
          }
        : null
      return {
        id: [pouleId, `J${numero}`, position + 1].join(SEP),
        pouleId,
        journee: numero,
        date: `${jourMatch}T${horaire}:00`,
        lieu: { nom: domicile.estClubConnecte ? 'Terrain du club' : nomStade(domicile), domicile: domicile.estClubConnecte },
        domicileId: domicile.id,
        exterieurId: exterieur.id,
        score,
        statut: joue ? 'joue' : 'a_venir',
      }
    })
    matchs.sort((x, y) => x.date.localeCompare(y.date) || x.id.localeCompare(y.id))
    journees.push({ numero, date: iso(dateJournee), matchs })
  }

  const nbMontee = profil.plateaux ? 0 : niveauDep === 1 ? 1 : 2
  const poule = {
    id: pouleId,
    libelle: `Poule ${lettre}`,
    competitionId: `${pouleId}${SEP}C`,
    avecClassement: !profil.plateaux,
    nbEquipes: profil.nbEquipes,
    nbJournees: profil.nbJournees,
    journeesJouees: profil.journeesJouees,
    placesMontee: nbMontee,
    placesRelegation: profil.plateaux ? 0 : 2,
    clubConnecteId: clubConnecte.id,
    clubs,
    journees,
  }

  return {
    id: poule.competitionId,
    libelle: libelleCompetition,
    organisateur: 'District',
    saison: saisonDe(maintenant),
    phases: [{ id: `${pouleId}${SEP}P1`, libelle: profil.plateaux ? 'Plateaux' : 'Phase unique', poules: [poule] }],
  }
}
