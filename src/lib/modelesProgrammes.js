// Modèles de programmes physiques : écrits dans le code (pas de table).
// Un modèle est un brouillon que l'éducateur adapte ensuite dans la grille.
// Jours : 1 = lundi … 7 = dimanche. Types de séance : ceux de la grille
// (course, renforcement, fractionne, circuit, gainage, repos).
// Aucun chiffre médical, aucune promesse de résultat.
// Contenu à faire valider par un préparateur physique avant la mise en ligne.

export const MENTION_MODELE = 'Modèle à adapter par l\'éducateur. Chaque joueur s\'arrête en cas de douleur. Ne pas faire ce programme avec une blessure en cours.'

export const TYPES_VALIDES = ['course', 'renforcement', 'fractionne', 'circuit', 'gainage', 'repos']

const JOUR_MS = 24 * 3600 * 1000

function numeroJour(d) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d ?? ''))
  return m ? Math.floor(Date.UTC(+m[1], +m[2] - 1, +m[3]) / JOUR_MS) : null
}
function versTexte(n) {
  const d = new Date(n * JOUR_MS)
  const p = x => String(x).padStart(2, '0')
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}`
}

// Le lundi qui suit la date du jour (si on est lundi : lundi suivant).
export function dateDepartModele(aujourdhui) {
  const n = numeroJour(aujourdhui)
  if (n == null) return null
  const js = new Date(n * JOUR_MS).getUTCDay() // 0 = dimanche
  const jour = js === 0 ? 7 : js
  return versTexte(n + (8 - jour))
}

// Fin d'un programme : le dimanche de sa dernière semaine, en partant d'un lundi.
export function dateFinProgramme(dateDebut, nbSemaines) {
  const n = numeroJour(dateDebut)
  if (n == null || !(nbSemaines >= 1)) return null
  return versTexte(n + nbSemaines * 7 - 1)
}

// Âge lu dans le nom d'une équipe : « U13 A » -> 13, « U 15 R2 » -> 15, « Seniors » -> null.
export function ageEquipe(nom) {
  const m = /\bU\s?(\d{1,2})\b/i.exec(String(nom ?? ''))
  return m ? parseInt(m[1], 10) : null
}

// Vrai quand l'équipe est plus jeune que l'âge conseillé du modèle (avertissement, jamais bloquant).
export function equipeTropJeune(modele, nomEquipe) {
  const age = ageEquipe(nomEquipe)
  return modele.ageMin != null && age != null && age < modele.ageMin
}

const SEANCE = (semaine, jour, type_seance, titre, description, duree_cible) => ({ semaine, jour, type_seance, titre, description, duree_cible })

// ── 1. Reprise après vacances ───────────────────────────────────────────────
const DOUX = 'Allure à laquelle tu peux parler sans être essoufflé.'
const REPRISE = [
  SEANCE(1, 2, 'course', 'Footing facile 20 min', DOUX, 20),
  SEANCE(1, 4, 'gainage', 'Gainage et mobilité 15 min', 'Planche 3 × 20 s, pont fessier 2 × 10, étirements doux.', 15),
  SEANCE(1, 6, 'course', 'Footing facile 25 min', DOUX, 25),
  SEANCE(2, 2, 'course', 'Footing facile 25 min', DOUX, 25),
  SEANCE(2, 4, 'circuit', 'Circuit poids du corps 20 min', 'Squats, fentes, pompes sur les genoux si besoin, planche. 30 s d\'effort, 30 s de récupération, 3 tours.', 20),
  SEANCE(2, 6, 'course', 'Footing 30 min avec 4 accélérations', 'Au milieu du footing, 4 accélérations de 30 s, avec de la marche entre chacune.', 30),
  SEANCE(3, 2, 'course', 'Footing 30 min', DOUX, 30),
  SEANCE(3, 4, 'circuit', 'Circuit poids du corps 25 min', 'Mêmes exercices que la semaine 2 (squats, fentes, pompes, planche). 30 s d\'effort, 30 s de récupération, 4 tours.', 25),
  SEANCE(3, 6, 'course', 'Footing 30 min avec 5 accélérations', 'Au milieu du footing, 5 accélérations de 30 s, avec de la marche entre chacune.', 30),
]

// ── 2. Prévention ischios ───────────────────────────────────────────────────
const ECHAUFFE = 'À faire après un échauffement. On ne le fait pas en cas de douleur à l\'arrière de la cuisse.'
const ISCHIOS_CONTENU = [
  { semaines: [1, 2], titre: 'Ischios, niveau 1', texte: 'Pont fessier 2 × 10. Bonjour (penché en avant, dos droit, jambes presque tendues, sans charge) 2 × 10. Mobilité des hanches 5 min.' },
  { semaines: [3, 4], titre: 'Ischios, niveau 2', texte: 'Pont fessier sur une jambe 3 × 8 par jambe. Curl en glissant les talons sur le sol (serviette ou chaussettes) 2 × 6. Bonjour sur une jambe, appui léger de la main, 2 × 8.' },
  { semaines: [5], titre: 'Ischios, niveau 3', texte: 'Curl en glissant 3 × 8. Descente lente vers l\'avant à genoux, un partenaire tient les chevilles, on se retient avec les mains (version nordique assistée) 2 × 4, descente sur 3 secondes. Pont fessier sur une jambe 3 × 10.' },
  { semaines: [6], titre: 'Ischios, niveau 3', texte: 'Curl en glissant 3 × 8. Descente lente vers l\'avant à genoux, un partenaire tient les chevilles, on se retient avec les mains (version nordique assistée) 3 × 5, descente sur 3 secondes. Pont fessier sur une jambe 3 × 10.' },
]
const ISCHIOS = ISCHIOS_CONTENU.flatMap(c => c.semaines.flatMap(sem => [2, 5].map(jour =>
  SEANCE(sem, jour, 'renforcement', c.titre, `${c.texte} ${ECHAUFFE}`, 15))))

// ── 3. Gainage ──────────────────────────────────────────────────────────────
const EXERCICES_GAINAGE = 'Planche sur les avant-bras, planche sur le côté (chaque côté), superman allongé sur le ventre (bras et jambes levés, dos non cambré).'
const CONSIGNE_GAINAGE = 'Dos droit, respiration normale, on s\'arrête quand le dos se creuse.'
const GAINAGE = [20, 30, 40, 45].flatMap((sec, i) => [1, 3, 5].map(jour =>
  SEANCE(i + 1, jour, 'gainage', `Gainage 15 min, ${sec} s par exercice`,
    `3 tours de 3 exercices, ${sec} s chacun, 30 s de récupération entre les tours. ${EXERCICES_GAINAGE}${i === 3 ? ' Variante : planche avec une jambe levée.' : ''} ${CONSIGNE_GAINAGE}`, 15)))

// ── 4. Vitesse et appuis (en séance avec l'éducateur) ───────────────────────
const EN_SEANCE = 'À faire pendant l\'entraînement, avec l\'éducateur, après l\'échauffement. Récupération complète entre les répétitions (retour en marchant, 45 secondes au moins).'
const VITESSE_CONTENU = [
  { type: 'circuit', titre: 'Appuis et premières courses', texte: 'Appuis sur une échelle de rythme ou des cerceaux : pas rapides, pieds joints, un pied sur deux (3 passages chacun). Puis 3 courses de 10 m à 80 %.' },
  { type: 'circuit', titre: 'Appuis et départs', texte: 'Appuis sur une échelle de rythme ou des cerceaux (2 passages chacun). Puis 4 départs de 10 m : debout, puis de profil, puis dos à la course.' },
  { type: 'fractionne', titre: 'Départs et changements de direction', texte: '4 départs de 10 m. Puis 4 courses avec changement de direction autour d\'un cône : course de 10 m, virage à 90°, 5 m.' },
  { type: 'fractionne', titre: 'Duels et conduite de balle', texte: '3 courses de 15 m en duel un contre un, départs variés. Puis 3 changements de direction en gardant le ballon au pied.' },
]
const VITESSE = VITESSE_CONTENU.flatMap((c, i) => [2, 4].map(jour =>
  SEANCE(i + 1, jour, c.type, c.titre, `${c.texte} ${EN_SEANCE}`, 15)))

export const MODELES = [
  { id: 'reprise', titre: 'Reprise après vacances', nbSemaines: 3, seancesParSemaine: 3, ageMin: null, enSeance: false,
    description: 'Remonter doucement après une coupure : footing facile, gainage, circuit au poids du corps. Rien d\'intense.', seances: REPRISE },
  { id: 'ischios', titre: 'Prévention ischios', nbSemaines: 6, seancesParSemaine: 2, ageMin: 15, enSeance: false,
    description: 'Renforcer l\'arrière des cuisses en 6 semaines, de plus en plus exigeant. 15 minutes par séance, après un échauffement.', seances: ISCHIOS },
  { id: 'gainage', titre: 'Gainage', nbSemaines: 4, seancesParSemaine: 3, ageMin: 13, enSeance: false,
    description: 'Renforcer le tronc : 3 exercices simples, 3 tours, un peu plus longs chaque semaine. 15 minutes par séance.', seances: GAINAGE },
  { id: 'vitesse', titre: 'Vitesse et appuis', nbSemaines: 4, seancesParSemaine: 2, ageMin: null, enSeance: true,
    description: 'Appuis, départs et changements de direction, à faire pendant l\'entraînement avec l\'éducateur. 15 minutes intégrées à la séance du club.', seances: VITESSE },
].map(m => ({ ...m, description: `${m.description} ${MENTION_MODELE}` }))

export function trouverModele(id) {
  return MODELES.find(m => m.id === id) || null
}

/**
 * Prépare ce qu'il faut enregistrer à partir d'un modèle et d'un lundi de départ.
 * Renvoie { programme, seances } : champs de programmes_prep (sans educateur,
 * équipe, saison, statut) et lignes de seances_prep (sans programme_id).
 */
export function construireProgramme(modele, dateDebut, options = {}) {
  const debut = dateDebut || null
  const nbSemaines = options.nbSemaines || modele.nbSemaines
  return {
    programme: {
      titre: options.titre || modele.titre,
      description: modele.description,
      date_debut: debut,
      date_fin: debut ? dateFinProgramme(debut, nbSemaines) : null,
      nb_semaines: nbSemaines,
    },
    seances: modele.seances.map(s => ({ ...s, distance_cible: null })),
  }
}
