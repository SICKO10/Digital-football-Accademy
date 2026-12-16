// Secteurs d'activité proposés à l'inscription d'un sponsor.
// La base fait foi (fonction sponsor_secteur_regle) : cette liste n'en est
// qu'une copie pour l'affichage. Codes identiques à ceux de la base.
// 'tabac' n'est jamais enregistré : il est refusé avant la création du compte.

export const SECTEURS_SPONSOR = [
  { code: 'restauration', label: 'Restauration' },
  { code: 'commerce_detail', label: 'Commerce de détail' },
  { code: 'equipement_sportif', label: 'Équipement sportif' },
  { code: 'sante_bien_etre', label: 'Santé et bien-être' },
  { code: 'automobile', label: 'Automobile' },
  { code: 'immobilier_btp', label: 'Immobilier et BTP' },
  { code: 'banque_assurance', label: 'Banque et assurance' },
  { code: 'numerique_telecoms', label: 'Numérique et télécoms' },
  { code: 'services_entreprises', label: 'Services aux entreprises' },
  { code: 'energie', label: 'Énergie' },
  { code: 'agriculture_alimentation', label: 'Agriculture et alimentation' },
  { code: 'alcool', label: 'Alcool', sensible: true },
  { code: 'jeux_argent', label: 'Jeux d\'argent et paris', sensible: true },
  { code: 'tabac', label: 'Tabac et cigarette électronique', refuse: true },
  { code: 'autre', label: 'Autre' },
]

export const MESSAGE_TABAC =
  'Le parrainage et la publicité pour le tabac et la cigarette électronique sont interdits : nous ne pouvons pas ouvrir de compte pour ce secteur.'

export const MESSAGE_VALIDATION =
  'Pour ce secteur, votre compte sera ouvert après une validation de notre part. Vous pourrez vous connecter tout de suite, mais vous ne verrez aucun club avant cette validation.'

export function secteurParCode(code) {
  return SECTEURS_SPONSOR.find(s => s.code === code) || null
}

// Messages en français pour les codes d'erreur renvoyés par la base.
const MESSAGES_ERREUR = {
  NON_CONNECTE: 'Vous devez être connecté.',
  PAS_UN_COMPTE_SPONSOR: 'Ce compte n\'a pas été créé comme compte sponsor.',
  SECTEUR_REFUSE: MESSAGE_TABAC,
  SECTEUR_INCONNU: 'Secteur d\'activité non reconnu.',
  RAISON_SOCIALE_INVALIDE: 'La raison sociale doit contenir entre 2 et 120 caractères.',
  SIRET_INVALIDE: 'Le SIRET doit contenir 14 chiffres.',
  EMAIL_INVALIDE: 'L\'adresse e-mail de contact n\'est pas valide.',
  CHAMP_TROP_LONG: 'Un des champs est trop long (adresse 300 caractères, nom 120, téléphone 40).',
  ACCES_REFUSE: 'Vous n\'avez pas le droit de faire cette action.',
  OUTIL_FERME: 'L\'outil Finances est fermé pour ce club.',
  DEJA_RATTACHEE: 'Cette fiche sponsor est déjà rattachée à un compte.',
  PAS_DE_COMPTE_SPONSOR: 'Aucun compte entreprise n\'est associé à votre connexion.',
  COMPTE_EN_ATTENTE: 'Votre compte est en cours de validation. Vous pourrez accepter cette invitation dès qu\'il sera validé.',
  COMPTE_REFUSE: 'Votre compte n\'a pas été validé.',
  INVITATION_INCONNUE: 'Ce lien d\'invitation n\'existe pas. Demandez un nouveau lien au club.',
  INVITATION_UTILISEE: 'Cette invitation a déjà été utilisée.',
  INVITATION_ANNULEE: 'Cette invitation a été annulée par le club. Demandez un nouveau lien.',
  INVITATION_EXPIREE: 'Ce lien d\'invitation a expiré. Demandez un nouveau lien au club.',
  // Offre QR (étape 2)
  RESERVE_GERANT: 'Seul le gérant du compte peut gérer les offres.',
  CGU_A_ACCEPTER: 'Acceptez d\'abord les conditions d\'utilisation de l\'espace sponsor.',
  SECTEUR_JEUX_ARGENT: 'Les offres en caisse ne sont pas possibles pour les jeux d\'argent : le public des clubs compte de nombreux mineurs.',
  DECLARATION_ALCOOL_REQUISE: 'Cochez la case « cette offre ne porte pas sur de l\'alcool » : la remise ne peut pas concerner une boisson alcoolisée.',
  MAJEURS_OBLIGATOIRE: 'Pour ce secteur, l\'offre est obligatoirement réservée aux majeurs.',
  CONTRAT_TERMINE: 'Le contrat avec ce club est terminé : plus d\'offre possible.',
  FICHE_NON_RATTACHEE: 'Ce contrat n\'est plus rattaché à votre compte sponsor.',
  COMPTE_INACTIF: 'Le compte de votre entreprise n\'est pas actif.',
  TYPE_REMISE_INVALIDE: 'Choisissez : sans remise, pourcentage ou montant.',
  VALEUR_INVALIDE: 'La remise doit être supérieure à 0 (au plus 100 % ou 10 000 €).',
  CONDITIONS_TROP_LONGUES: 'Les conditions font au plus 500 caractères.',
  DATES_INVALIDES: 'Les dates de l\'offre ne sont pas valides (fin avant début, fin déjà passée, ou début dans plus d\'un an).',
  OFFRE_INCONNUE: 'Cette offre n\'existe pas.',
  OFFRE_EXPIREE: 'La date de fin de l\'offre est déjà passée.',
  // Caisse (étape 2)
  FONCTION_FERMEE: 'Les avantages partenaires ne sont pas encore ouverts : la caisse n\'est pas disponible.',
  MONTANT_INVALIDE: 'Le montant doit être compris entre 0,01 € et 10 000 €, avec au plus deux décimales.',
  MONTANT_A_CONFIRMER: 'Montant de plus de 500 € : vérifiez-le, puis confirmez.',
  PASSAGE_INCONNU: 'Cet achat est introuvable.',
  ANNULATION_EXPIREE: 'Un achat ne peut plus être annulé après 24 heures.',
  // Vendeurs (étape 2)
  DEJA_MEMBRE: 'Cette adresse fait déjà partie d\'un compte entreprise.',
  LIMITE_VENDEURS: 'Un compte peut avoir au plus 20 vendeurs et invitations en cours. Retirez-en un avant d\'inviter.',
  VENDEUR_INCONNU: 'Ce vendeur ne fait pas partie de votre compte.',
  ADRESSE_DIFFERENTE: 'Ce lien est réservé à une autre adresse e-mail. Connectez-vous avec l\'adresse qui a reçu l\'invitation.',
  EMAIL_NON_CONFIRME: 'Confirmez d\'abord votre adresse e-mail (message reçu à l\'inscription), puis rouvrez ce lien.',
}

export function messageErreurSponsor(error) {
  const code = error?.message
  return MESSAGES_ERREUR[code] || error?.details || 'Une erreur est survenue. Réessayez dans un instant.'
}
