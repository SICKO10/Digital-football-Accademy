// Charte du club (bloc 9 du chantier Discipline). Fonctions pures et textes.
// Le modèle vient de docs/discipline/bloc0-cadrage.md, section 7.
import { saisonActuelle, libelleSaison } from './saison.js'

export function modeleCharte(nomClub, saison) {
  const club = (nomClub || '').trim() || 'notre club'
  return [
    `Charte du joueur et de sa famille · ${club} · Saison ${libelleSaison(saison || saisonActuelle()).replace(' - ', '-')}`,
    '',
    'Le joueur s\'engage à :',
    '1. Arriver à l\'heure aux entraînements et aux matchs, et prévenir son éducateur en cas d\'absence.',
    '2. Respecter l\'arbitre, ses décisions et les adversaires, à chaque match, quel que soit le score.',
    '3. Respecter ses coéquipiers et ses éducateurs, dans les paroles comme dans les gestes.',
    '4. Venir avec sa tenue et son matériel, et prendre soin des équipements du club.',
    '5. Laisser le vestiaire propre et participer au rangement du matériel.',
    '6. Représenter le club avec fierté, au stade comme en déplacement.',
    '',
    'Les parents s\'engagent à :',
    '7. Encourager toute l\'équipe depuis la tribune, sans donner de consignes pendant le match.',
    '8. Respecter les choix de l\'éducateur et en parler avec lui en dehors du terrain.',
    '9. Respecter l\'arbitre, souvent un jeune du club ou un bénévole.',
    '',
    'Le club s\'engage à :',
    '10. Encadrer chaque joueur avec des éducateurs formés et bienveillants.',
    '11. Expliquer chaque décision au joueur et à sa famille.',
    '12. Faire progresser chaque joueur, quel que soit son niveau.',
    '',
    'En validant cette charte, je confirme l\'avoir lue et je m\'engage à la respecter pendant la saison.',
  ].join('\n')
}

// Saisons proposées à l'écriture : en cours et suivante (règle de la base).
export function saisonsCharte(d = new Date()) {
  const [a] = saisonActuelle(d).split('-').map(Number)
  return [saisonActuelle(d), `${a + 1}-${a + 2}`]
}

export const LIBELLE_STATUT_CHARTE = {
  brouillon: 'Brouillon', publiee: 'Publiée', remplacee: 'Remplacée', retiree: 'Retirée',
}

// État de validation d'un joueur pour une charte, à partir des validations lues.
// Mineur : seul le parent ou le papier valide ; le clic du joueur est « lu ».
export function etatValidation(validations) {
  const v = validations || []
  const valide = v.find(x => x.portee === 'validation')
  if (valide) return { etat: 'valide', par: valide.qui, le: valide.valide_le }
  const lu = v.find(x => x.qui === 'joueur')
  if (lu) return { etat: 'lu', par: 'joueur', le: lu.valide_le }
  return { etat: 'attente', par: null, le: null }
}

export const LIBELLE_PAR = { joueur: 'le joueur', parent: 'un parent', papier: 'signée sur papier' }

// Résumé « 8 sur 14 ». Un joueur sans validation qui compte est « à relancer ».
export function resumeValidations(etats) {
  const total = etats.length
  const valides = etats.filter(e => e === 'valide').length
  return { total, valides, restants: total - valides }
}
