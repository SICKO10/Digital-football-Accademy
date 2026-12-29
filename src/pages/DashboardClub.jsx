import { menuLateralCss, BORDURE_MENU, coqueVars } from '../lib/menuLateral'
import { resultatMatch, scoreAffiche } from '../lib/resultatMatch'
import { libelleCompetitionMatch } from '../lib/coupes'
import { useCouleurChargement } from '../lib/couleurChargement'
import EnTeteMenu from '../components/EnTeteMenu'
import { demanderSignatureImage, ajouterChampsSignes } from '../lib/signatureUpload'
import { voitParDefaut, ecritParDefaut } from '../lib/permissionsClub'
import { ROLES_STAFF } from '../lib/rolesClub'
import { useOutils } from '../lib/useOutils'
import OutilNonActive from '../components/outils/OutilNonActive'
import MesOutils from '../components/outils/MesOutils'
import PaiementForfaitClub from '../components/outils/PaiementForfaitClub'
import { retourDuPortail } from '../lib/outilsApi'
import { useEffect, useState, Fragment, lazy, Suspense } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase, signOutSafe } from '../supabase'
import MoteurRecrutement from './MoteurRecrutement'
import { CRITERES_EDU } from '../lib/criteresEdu'
import { ModalGrilleSeance } from '../components/GrilleSeance'
import { CATEGORIES as CATEGORIES_STANDARD, CATEGORIES_MASCULIN, CATEGORIES_FEMININ, labelCategorie } from '../lib/categories'
import GestionSponsors from '../components/sponsors/GestionSponsors'
import SponsorsBar from '../components/SponsorsBar'
import Deplacements from '../components/Deplacements'
import PlanningTerrains from '../components/PlanningTerrains'
import Planning from './Planning'
import TerrainsLiberesWidget from '../components/TerrainsLiberesWidget'
import PlanningSemaineWidget from '../components/PlanningSemaineWidget'
import { useLang } from '../hooks/useLang'
import { t, LANGS, localeOf } from '../lib/translations'
import { STRIPE_LINKS_CLUB, PALIERS_QUOTA_EQUIPES, CONTACT_EMAIL, stripeUrl } from '../lib/stripeLinks'
import OnboardingGuide from '../components/OnboardingGuide'
import ListeCategories from '../components/categories/ListeCategories'
import CreerCategorie from '../components/categories/CreerCategorie'
import GrilleConvocations from '../components/categories/GrilleConvocations'
import ChangerModeCategorie from '../components/categories/ChangerModeCategorie'
import FicheJoueurCategorie from '../components/categories/FicheJoueurCategorie'
import BlocDisciplineJoueur from '../components/discipline/BlocDisciplineJoueur'
import EcartsInternes from '../components/discipline/EcartsInternes'
import DecisionsASaisir from '../components/discipline/DecisionsASaisir'
import RegistreDiscipline from '../components/discipline/RegistreDiscipline'
import BilanFairPlay from '../components/discipline/BilanFairPlay'
import CharteEditeur from '../components/discipline/CharteEditeur'
import ValidationsCharte from '../components/discipline/ValidationsCharte'
const BudgetPrevisionnel = lazy(() => import('../components/club/BudgetPrevisionnel'))
const BudgetReel = lazy(() => import('../components/club/BudgetReel'))
const AudienceSponsors = lazy(() => import('../components/club/AudienceSponsors'))
// Maquette Compétition : seulement en local, le code n'est pas inclus dans le site en ligne.
const VueClubCompetition = import.meta.env.DEV ? lazy(() => import('../components/competition/VueClubCompetition')) : null
const EncartBilanClub = import.meta.env.DEV ? lazy(() => import('../components/competition/EncartBilanClub')) : null
import BoutonTutoriel from '../components/tutoriels/BoutonTutoriel'
import { TutorielClub, PAGES_TUTORIEL_CLUB } from '../components/tutoriels/TutorielsClub'
import { tutorielDejaVu, marquerTutorielVu, useTutorielsVus } from '../lib/tutoriels'
import FloatingHelper from '../components/FloatingHelper'
import ParrainageWidget from '../components/ParrainageWidget'
import { libelleStatutGroq } from '../lib/groqQueue'
import { colors, alpha, police, forme } from '../tokens'
import { TitreEcran, BanniereEcran, Etiquette, CarteChiffre, PastilleResultat, Jauge, Icone, EtiquetteStatut } from '../components/identite'
import { Plus, TriangleAlert, LayoutGrid, List, X, Star, ClipboardList, ChartColumn, Pencil, Check, CircleCheck, Lock, Ellipsis, Minus, Trash2, Package, ChevronRight, GraduationCap, Shirt, Eye, Trophy } from 'lucide-react'
import { GroupeChoix, Etoiles } from '../components/club/UiFinance'
import { Message, Pastille } from '../components/categories/UiCategories'
import { styleMontant } from '../lib/identiteFinance'
import { styleTitreEcran, styleCarte, styleCarteLiseree, styleEtiquette, styleChiffreHeros, styleBoutonPrincipal, styleBoutonSecondaire, styleLigneCraie, couleurCraie, texteSur, couleurClub, styleChamp, styleTableau, CLASSE_BOUTON, CLASSE_BOUTON_SECONDAIRE, CLASSE_CLIQUABLE, CLASSE_CHAMP } from '../lib/identite'
import { useColors } from '../lib/theme'
import { chargerMesRoles } from '../lib/multiRole'
import { useAlertesMasquees } from '../hooks/useAlertesMasquees'
import { ThemeToggleButton } from '../lib/ThemeProvider'
import { useDonnerCouleurClub, useClubPalette } from '../lib/clubTheme'
import StatsEquipe from '../components/StatsEquipe'
import DemandesClub from '../components/saisons/DemandesClub'
import ClotureSaisonClub from '../components/saisons/ClotureSaisonClub'
import ResponsableClub from '../components/club/ResponsableClub'
import HistoriqueClub, { BoutonHistoriqueSaison } from '../components/saisons/HistoriqueClub'
import RessentiCollectifEquipe from '../components/club/RessentiCollectifEquipe'
import ProjetDetail from '../components/club/ProjetDetail'
import Newsletter from '../components/club/Newsletter'
import TachesClub from '../components/club/TachesClub'
import ProjetSportif from '../components/club/ProjetSportif'
import ProjetClubCFF4 from '../components/ProjetClubCFF4'
import TournoiClub from '../components/club/TournoiClub'
import PlanificationSeances from '../components/club/PlanificationSeances'
import NotificationBanner from '../components/NotificationBanner'
import StagesModule from '../components/stages/StagesModule'
import { useIsMobileOrTablet } from '../hooks/useIsMobileOrTablet'
import { statutPresenceEffectif, estStatutPresent, seanceComptable } from '../lib/presence'
import { fetchToutesLignes, fetchToutesLignesIn } from '../lib/supabasePagination'
import MonClub from '../components/monclub/MonClub'
import Configuration from '../components/monclub/Configuration'
import BandeauPlaces from '../components/monclub/BandeauPlaces'
import { precharger, memoriserVue } from '../lib/prechargement'
import SousOngletsGroupe from '../components/club/SousOngletsGroupe'
import EcussonClub from '../components/EcussonClub'
import BibliothequeClub from '../components/bibliotheque-club/BibliothequeClub'
import { aJoue } from '../lib/participation'
import { GROUPES_CLUB, sousOngletsAccessibles, entreeDeLOnglet, etapeMonClubDeLOnglet, monClubVisible, etapesMonClubVisibles, configurationVisible, etapesConfigurationVisibles, etapeConfigurationDeLOnglet } from '../lib/menuClubGroupes'

// Photo d'en-tête par onglet (public/images/bannieres-club/<nom>.jpg). Les onglets absents n'en ont pas.
// Photos qui portent déjà leur grand titre au centre : affichées seules, sans titre par-dessus.
const PHOTO_SEULE = ['configuration', 'profil', 'mon_club']
const BANNIERE_PAR_ONGLET = {
  newsletter: 'newsletter', taches: 'taches', evenements: 'evenements', mon_club: 'mon-club',
  categories: 'categories', planning: 'planning', classements: 'stats-equipe', bibliotheque: 'bibliotheque', deplacements: 'deplacements', discipline: 'discipline',
  educateurs: 'educateurs', projet_sportif: 'projet-sportif', budget: 'finance', sponsors: 'finance',
  configuration: 'configuration', profil: 'profil',
}


const CLUB_FAQ = [
  { q: "Comment ajouter une catégorie (équipe) ?", a: "Dans Sportif → Catégories → \"+ Ajouter\". Choisis la tranche d'âge, l'équipe (A, B...) et affecte un éducateur." },
  { q: "Comment affilier un éducateur à mon club ?", a: "Dans Sportif → Éducateurs, recherche-le par nom ou envoie une invitation par email. Il doit accepter pour rejoindre officiellement le club." },
  { q: "Comment gérer le planning des terrains ?", a: "Dans Sportif → Organisation → Planning des terrains, importe ton fichier Excel/CSV ou saisis les créneaux manuellement pour chaque catégorie." },
  { q: "Comment mettre en place le projet sportif du club ?", a: "Dans Sportif → Projet Sportif, choisis le pôle (la tranche d'âge) puis avance onglet par onglet : Plan de jeu (pour chaque phase, tu dessines les zones sur le terrain et tu écris tes principes, reliés par des numéros), Planification annuelle, puis Règles du jeu. Tes joueurs retrouvent ensuite ce projet dans leur Préparation tactique. Dans Sportif → Éducateurs, tu choisis aussi si chaque éducateur peut ajouter les consignes de son équipe : ton plan de jeu reste protégé, seul son ajout est visible par ses joueurs." },
  { q: "Pourquoi bien régler l'Accès du bureau ?", a: "Dans Administratif → Mon club → Staff, tu invites les membres du club par email et tu leur donnes un rôle (directeur sportif, secrétaire, trésorier...). Dans l'étape Accès du bureau, tu choisis, rubrique par rubrique, ce qu'ils peuvent voir ou modifier. C'est ce qui protège les données sensibles du club : le budget, les sponsors ou les déplacements ne sont pas faits pour tout le monde. Sans réglage de ta part, seul le président a accès aux rubriques récentes (Événements, Organigramme, Inventaire, Newsletter...). Donne à chacun uniquement ce dont il a besoin." },
];


// ── Icônes SVG menu/widgets (même convention que DashboardEducateur.jsx :
// 16x16, viewBox 0 0 24 24, stroke=currentColor, strokeWidth=2, round caps/joins) ──
const IcoHome      = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z"/><path d="M9 22V12h6v10"/></svg>
const IcoUsers     = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87"/><path d="M16 3.13a4 4 0 010 7.75"/></svg>
const IcoTrophy    = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="8 17 12 21 16 17"/><line x1="12" y1="12" x2="12" y2="21"/><path d="M20.88 18.09A5 5 0 0018 9h-1.26A8 8 0 103 16.29"/></svg>
const IcoCalendar  = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
const IcoBallon    = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 7l3.5 2.5-1.3 4.1h-4.4L8.5 9.5z"/><path d="M12 2v5M8.5 9.5L4 8M15.5 9.5L20 8M9.8 13.6l-2.3 4.6M14.2 13.6l2.3 4.6"/></svg>
const IcoHorloge   = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
const IcoClipboard = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2"/><rect x="9" y="3" width="6" height="4" rx="1"/><path d="M9 12l2 2 4-4"/></svg>
const IcoSearch    = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
const IcoTerrain   = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><line x1="12" y1="4" x2="12" y2="20"/><circle cx="12" cy="12" r="3"/></svg>
const IcoStar      = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
const IcoWallet    = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 6.5v11M15 9.5c0-1.4-1.5-2.3-3-2.3s-3 .9-3 2.3 1.5 1.8 3 2.3 3 .9 3 2.3-1.5 2.3-3 2.3-3-.9-3-2.3"/></svg>
const IcoBibliotheque = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19.5A2.5 2.5 0 016.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15A2.5 2.5 0 016.5 2z"/></svg>
const IcoRegistre  = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/></svg>
const IcoBox       = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 8l-9-5-9 5 9 5 9-5z"/><path d="M3 8v8l9 5 9-5V8"/><path d="M12 13v8"/></svg>
const IcoMegaphone = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 11l18-5v12L3 13z"/><path d="M11.6 16.8a3 3 0 01-5.8-1.6"/></svg>
const IcoBuilding  = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 22V12h6v10"/><path d="M9 7h1M14 7h1M9 11h1M14 11h1"/></svg>
const IcoPlus      = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
const IcoMail      = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><polyline points="22 6 12 13 2 6"/></svg>
const IcoChevronD  = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
const IcoEclair    = () => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
const IcoCorbeilleClub = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/></svg>

const svgClub = (d, t = 14) => <svg width={t} height={t} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{d}</svg>
const IcoCrayonClub = () => svgClub(<><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z"/></>)
const IcoCleClub = () => svgClub(<><circle cx="7.5" cy="15.5" r="5.5"/><path d="M21 2l-9.6 9.6M15.5 7.5l3 3L22 7l-3-3"/></>, 15)
const IcoCopieClub = () => svgClub(<><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></>)
const IcoDroitsClub = () => svgClub(<><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></>)
const IcoSortieClub = () => svgClub(<><path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></>)
const IcoEtoileClub = () => svgClub(<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>)
const IcoMicroClub = () => svgClub(<><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0014 0"/><line x1="12" y1="17" x2="12" y2="22"/></>, 12)
const IcoCibleClub = () => svgClub(<><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/></>, 15)
const IcoChevronBasClub = ({ ouvert }) => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ transform: ouvert ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }}><polyline points="6 9 12 15 18 9"/></svg>

// Photo ronde ou initiales colorées (même palette que le reste du dashboard club).
const PhotoPersonne = ({ personne, taille = 32 }) => {
  const p = personne || {}
  const c = couleurAvatarPersonne(p.prenom, p.nom)
  const initiales = `${p.prenom?.[0] || ''}${p.nom?.[0] || ''}`.toUpperCase() || '?'
  return p.avatar_url
    ? <img src={p.avatar_url} alt="" style={{ width: taille, height: taille, borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }} />
    : <span style={{ width: taille, height: taille, borderRadius: '50%', background: c.bg, color: c.text, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: Math.round(taille * 0.36), fontWeight: 800, flexShrink: 0 }}>{initiales}</span>
}

const IcoCheckAlerte = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>

const EQUIPES = ['A', 'B', 'C', 'D', 'E']

// Couleur repère par tranche d'âge sur les cartes "Catégories & Équipes" —
// purement visuel (regroupement rapide à l'œil), aucun lien avec
// couleurPrincipale (identité du club) ni les tokens de thème clair/sombre.
const getCategoryColor = (nom) => {
  const n = (nom || '').toLowerCase()
  if (n.includes('u9') || n.includes('u10') || n.includes('u11')) return colors.accent.green
  if (n.includes('u12') || n.includes('u13')) return '#60a5fa'
  if (n.includes('u14') || n.includes('u15')) return '#f97316'
  if (n.includes('u16') || n.includes('u17')) return '#a78bfa'
  if (n.includes('u18') || n.includes('u19')) return '#f472b6'
  if (n.includes('u20') || n.includes('senior')) return '#34d399'
  return '#888'
}


const ROLE_STAFF_LABEL = (role) => ROLES_STAFF.find(r => r.val === role)?.label || role

// Style de badge par famille de rôle (cf. ROLES_STAFF) — président en doré,
// direction sportive en bleu, finances en vert, communication/secrétariat en
// violet, le reste en gris neutre.
const ROLE_BADGE_STYLE = (role) => {
  if (role === 'president') return { bg: '#f59e0b15', border: '#f59e0b40', color: '#f59e0b' }
  if (['directeur_sportif', 'responsable_formation', 'responsable_ecole_foot', 'responsable_preformation'].includes(role)) return { bg: '#60a5fa10', border: '#60a5fa30', color: '#60a5fa' }
  if (['tresorier', 'comptable'].includes(role)) return { bg: colors.accent.green + '10', border: colors.accent.green + '30', color: colors.accent.green }
  if (['secretaire', 'responsable_communication', 'marketing'].includes(role)) return { bg: '#a78bfa10', border: '#a78bfa30', color: '#a78bfa' }
  return { bg: '#6b728015', border: '#6b728040', color: '#6b7280' }
}

// Couleur d'avatar par personne (pas par rôle, déjà couvert par
// ROLE_BADGE_STYLE) — simple hash nom+prénom sur une petite palette, pour
// distinguer les membres au premier coup d'œil dans une longue liste.
const PALETTE_AVATAR = [
  { bg: colors.accent.green + '15', text: colors.accent.green },
  { bg: '#60a5fa15', text: '#60a5fa' },
  { bg: '#a78bfa15', text: '#a78bfa' },
  { bg: '#f9731615', text: '#f97316' },
  { bg: '#f59e0b15', text: '#f59e0b' },
  { bg: '#22d3ee15', text: '#22d3ee' },
]
const couleurAvatarPersonne = (prenom, nom) => {
  const s = `${prenom || ''}${nom || ''}`
  let hash = 0
  for (let i = 0; i < s.length; i++) hash = (hash * 31 + s.charCodeAt(i)) & 0xffffffff
  return PALETTE_AVATAR[Math.abs(hash) % PALETTE_AVATAR.length]
}

// Rôles de l'organigramme (annuaire de contacts) — texte libre, distinct de
// ROLES_STAFF (rôles d'accès à l'app, valeurs contraintes utilisées par la RLS).
const ROLES_ORGANIGRAMME = [
  'Président', 'Vice-Président', 'Secrétaire', 'Trésorier',
  'Directeur Sportif', 'Éducateur', 'Éducateur Gardiens',
  'Kinésithérapeute', 'Médecin', 'Préparateur Physique',
  'Responsable Mini-Bus', 'Responsable Buvette',
  'Responsable Marketing', 'Responsable Réseaux Sociaux',
  'Responsable Recrutement', 'Délégué', 'Autre',
]
// Organigramme V2 : département (regroupement visuel, indépendant des catégories
// ci-dessus qui servaient à l'ancien affichage en grille) et couleur associée pour
// l'arbre hiérarchique. `colors` doit être le résultat d'un useColors() local à
// l'appelant (pas l'import statique en tête de fichier) — bg dérivé en teinte
// transparente de la couleur d'accent plutôt qu'un hex sombre fixe, pour rester
// lisible dans les deux thèmes sans dupliquer une table claire/sombre séparée.
const DEPT_NOMS = ['Direction', 'Sportif', 'Administration', 'Communication', 'Finance', 'Médical', 'Autre']
const getDeptColor = (dept, colors) => {
  const accents = {
    'Direction': '#818cf8',
    'Sportif': colors.accent.green,
    'Administration': colors.accent.amber,
    'Communication': '#c084fc',
    'Finance': colors.accent.cyan,
    'Médical': '#f87171',
    'Autre': '#6b7280',
  }
  const accent = accents[dept] || accents['Autre']
  return { bg: accent + '15', border: accent, text: dept === 'Autre' ? '#9ca3af' : accent, dot: accent }
}

// Construit l'arbre hiérarchique à partir de la liste plate organigramme_club, en
// reliant chaque membre à son "superieur" via la clé "Nom Prénom" (même convention
// que la colonne du template Excel et que le prompt de scan IA).
const construireArbreOrganigramme = (membres) => {
  const map = {}
  const roots = []
  membres.forEach(m => { map[`${m.nom} ${m.prenom}`.trim()] = { ...m, children: [] } })
  membres.forEach(m => {
    const node = map[`${m.nom} ${m.prenom}`.trim()]
    const sup = m.superieur?.trim()
    if (sup && map[sup] && map[sup] !== node) map[sup].children.push(node)
    else roots.push(node)
  })
  return roots
}

// Trois listes de tailles séparées (plutôt qu'une seule liste fourre-tout
// enfant+adulte+pointures) : un vêtement enfant et un vêtement adulte n'ont
// pas les mêmes options, et une pointure (chaussures/chaussettes) n'a rien à
// voir avec une taille de vêtement. Volontairement courtes — un club choisit
// rarement plus de 6-7 tailles par article, cf. réduction demandée.
const TAILLES_ENFANT = ['6 ans', '8 ans', '10 ans', '12 ans', '14 ans', '16 ans']
const TAILLES_ADULTE = ['XS', 'S', 'M', 'L', 'XL', 'XXL']
const POINTURES = ['33', '34', '35', '36', '37', '38', '39', '40', '41', '42', '43', '44', '45', '46']
// Préremplissage par défaut du champ Options à la création manuelle d'un
// champ de taille (modifiable ensuite) — pas une liste imposée : chaque
// champ garde ses propres options telles qu'enregistrées.
const TAILLES_DISPONIBLES = [...TAILLES_ENFANT, ...TAILLES_ADULTE]

// Suggestions à cocher dans la modale pack (pas de création automatique :
// rien n'est inséré en base tant que le club ne coche pas explicitement).
// type détermine les options attribuées automatiquement (cf. optionsPourSuggestion) :
// - 'unique'   : pas de taille à choisir (ex: un sac)
// - 'pointure' : POINTURES, indépendant de la catégorie d'âge du pack
// - 'adulte'   : TAILLES_ADULTE toujours (le staff n'est jamais "enfant")
// - 'vetement' : TAILLES_ENFANT ou TAILLES_ADULTE selon packForm.categorie_age
const CHAMPS_SUGGERES = [
  { nom: 'Maillot', cible: 'joueur', type: 'vetement' },
  { nom: 'Short', cible: 'joueur', type: 'vetement' },
  { nom: 'Chaussettes', cible: 'joueur', type: 'pointure' },
  { nom: 'Chaussures', cible: 'joueur', type: 'pointure' },
  { nom: 'Survêtement veste', cible: 'joueur', type: 'vetement' },
  { nom: 'Survêtement pantalon', cible: 'joueur', type: 'vetement' },
  { nom: 'Kway', cible: 'joueur', type: 'vetement' },
  { nom: 'Sac', cible: 'joueur', type: 'unique' },
  { nom: 'Veste staff', cible: 'educateur', type: 'adulte' },
  { nom: 'Pantalon staff', cible: 'educateur', type: 'adulte' },
  { nom: 'Polo', cible: 'educateur', type: 'adulte' },
  { nom: 'Parka', cible: 'les deux', type: 'adulte' },
]
const optionsPourSuggestion = (suggestion, categorieAge) => {
  if (suggestion.type === 'unique') return { taille_unique: true, options: [] }
  if (suggestion.type === 'pointure') return { taille_unique: false, options: POINTURES }
  if (suggestion.type === 'adulte') return { taille_unique: false, options: TAILLES_ADULTE }
  return { taille_unique: false, options: categorieAge === 'enfant' ? TAILLES_ENFANT : TAILLES_ADULTE }
}


// PERMISSION_DEFAULTS : déplacée dans src/lib/permissionsClub.js (partagée
// avec le serveur, cf. api/upload-image.js) — contenu inchangé.

const TYPES_EVENEMENT = [
  { val: 'tournoi', label: 'Tournoi', emoji: '🏆' },
  { val: 'soiree', label: 'Soirée', emoji: '🎉' },
  { val: 'reunion', label: 'Réunion', emoji: '📋' },
  { val: 'autre', label: 'Autre', emoji: '📌' },
]
const TYPE_EVENEMENT_INFO = (val) => TYPES_EVENEMENT.find(t => t.val === val) || TYPES_EVENEMENT[3]

const STATUTS_PROJET = [
  { val: 'en_attente', label: 'En attente', color: '#f97316', icon: '⏳' },
  { val: 'en_cours', label: 'En cours', color: colors.accent.blue, icon: '🔄' },
  { val: 'termine', label: 'Terminé', color: colors.accent.green, icon: '✅' },
]
const MOIS_LABEL = (dateStr) => {
  const d = new Date(dateStr + 'T12:00:00')
  const label = d.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })
  return label.charAt(0).toUpperCase() + label.slice(1)
}

const STAT_CARD_COLORS = { green: colors.accent.green, orange: '#f59e0b', red: colors.accent.red, blue: colors.accent.blue }
function StatCard({ label, valeur, couleur }) {
  const colors = useColors()
  const color = STAT_CARD_COLORS[couleur] || colors.text.primary
  return (
    <div style={{ background: colors.background.surface, border: `1px solid ${colors.border.faint}`, borderRadius: '12px', padding: '14px', textAlign: 'center' }}>
      <p style={{ margin: '0 0 4px', fontSize: '10px', color: colors.text.dim, textTransform: 'uppercase', letterSpacing: '0.5px' }}>{label}</p>
      <p style={{ margin: 0, fontSize: '20px', fontWeight: 800, color }}>{valeur}</p>
    </div>
  )
}

// ── Budget club ──
const CATEGORIES_DEPENSE = [
  { label: 'Équipement', emoji: '👕' },
  { label: 'Transport', emoji: '🚌' },
  { label: 'Arbitrage', emoji: '🟡' },
  { label: 'Licences', emoji: '📋' },
  { label: 'Infrastructure', emoji: '🏟️' },
  { label: 'Matériel', emoji: '⚽' },
  { label: 'Médical', emoji: '🏥' },
  { label: 'Communication', emoji: '📣' },
  { label: 'Éducateur', emoji: '🧑‍🏫' },
  { label: 'Équipes', emoji: '⚽' },
  { label: 'Tournoi', emoji: '🏆' },
  { label: 'Divers', emoji: '📦' },
]

const CATEGORIES_RECETTE = [
  { label: 'Cotisations', emoji: '💳' },
  { label: 'Subvention', emoji: '🏛️' },
  { label: 'Sponsor', emoji: '🤝' },
  { label: 'Tournoi', emoji: '🏆' },
  { label: 'Vente', emoji: '🛒' },
  { label: 'Don', emoji: '🎁' },
  { label: 'Divers', emoji: '📦' },
]

const COULEURS_BUDGET = [
  colors.accent.green, colors.accent.blue, '#f59e0b', colors.accent.purpleLight,
  '#f472b6', '#34d399', '#fb923c', '#38bdf8', '#e879f9',
]

// Onglet "Recrutement" masqué le temps de le préparer pour tout le monde sauf
// le compte test (AS CANNES) — pas supprimé, juste retiré de la nav ailleurs.
const recrutementActif = (email) => email === 'asclubtest@gmail.com'

// Panneau d'alertes de l'accueil club, remplace "Nouveaux joueurs" (peu
// actionnable — juste un historique). Adapté au vrai schéma de chaque table
// plutôt qu'aux noms suggérés (grep fait avant d'écrire les requêtes) :
// - vehicules a déjà prochain_ct/dernier_ct, pas de table CT séparée.
// - deplacements.vehicule est un texte de plaque(s) ("PLAQUE1 + PLAQUE2"),
//   pas de vehicule_id — même logique que capaciteVehicule (Deplacements.jsx).
// - matchs_equipe a bien terrain_id.
// - Pas de table materiel_pret : le vrai système est materiel_distribution,
//   alerté ici sur les demandes de remise en attente (statut='remise_demandee').
// - sponsors existe déjà avec un tout autre schéma (montant_contrat, date_fin,
//   paiements en jsonb) — pas de colonne "echeance", date_fin s'en rapproche
//   le plus (fin de contrat, pas une échéance de paiement individuelle).
// - projets_club n'a pas de colonne date : alerté sur le statut (actif tant
//   que != 'termine'), pas une échéance.
// Volontairement absent : les créneaux terrain libérés ont déjà
// TerrainsLiberesWidget juste au-dessus dans AccueilClub — les répéter ici
// ferait cohabiter deux implémentations du même signal.
function AlertesClub({ clubId, educateursAcceptes, setActiveCategorie, setActiveTab, peutVoir = () => true }) {
  const colors = useColors()
  const { masquees, masquer } = useAlertesMasquees()
  const [alertes, setAlertes] = useState([])
  const [loading, setLoading] = useState(true)
  const [popup, setPopup] = useState(null)
  const [nbDecisions, setNbDecisions] = useState(0)

  useEffect(() => {
    const charger = async () => {
      if (!clubId) { setLoading(false); return }
      const aujourdhui = new Date()
      const aujourdhuiStr = aujourdhui.toISOString().slice(0, 10)
      const dans14j = new Date(aujourdhui); dans14j.setDate(aujourdhui.getDate() + 14)
      const dans30j = new Date(aujourdhui); dans30j.setDate(aujourdhui.getDate() + 30)
      const dans60j = new Date(aujourdhui); dans60j.setDate(aujourdhui.getDate() + 60)
      const educateurIds = educateursAcceptes.map(e => e.educateur_id)

      const [
        { data: vehicules }, { data: deplacements }, { data: matchsSansTerrain },
        { data: projets }, { data: evenements }, { data: materielEnAttente }, { data: sponsorsData },
      ] = await Promise.all([
        supabase.from('vehicules').select('id, plaque, prochain_ct').eq('club_id', clubId).not('prochain_ct', 'is', null).lte('prochain_ct', dans30j.toISOString().slice(0, 10)),
        supabase.from('deplacements').select('id, lieu_destination, date_depart').eq('club_id', clubId).is('vehicule', null).gte('date_depart', aujourdhuiStr).lte('date_depart', dans14j.toISOString().slice(0, 10)).order('date_depart'),
        educateurIds.length
          ? supabase.from('matchs_equipe').select('id, adversaire, date').in('educateur_id', educateurIds).eq('domicile', true).is('terrain_id', null).gte('date', aujourdhuiStr).order('date').limit(3)
          : Promise.resolve({ data: [] }),
        supabase.from('projets_club').select('id, titre, nom, objectif').eq('club_id', clubId).neq('statut', 'termine'),
        supabase.from('evenements_club').select('id, titre, description, date, heure, lieu').eq('club_id', clubId).eq('type', 'evenement').gte('date', aujourdhuiStr).order('date').limit(3),
        supabase.from('materiel_distribution').select('id, nom_materiel, equipe_nom').eq('club_id', clubId).eq('statut', 'remise_demandee'),
        supabase.from('sponsors').select('id, entreprise, date_fin').eq('club_id', clubId).not('date_fin', 'is', null).gte('date_fin', aujourdhuiStr).lte('date_fin', dans60j.toISOString().slice(0, 10)).order('date_fin'),
      ])

      const toutes = []

      vehicules?.forEach(v => {
        const jours = Math.ceil((new Date(v.prochain_ct) - aujourdhui) / (1000 * 60 * 60 * 24))
        const urgent = jours <= 7
        toutes.push({
          id: `ct_${v.id}`, couleur: urgent ? colors.accent.red : colors.accent.amber,
          titre: `Contrôle technique ${v.plaque} — ${jours <= 0 ? 'expiré' : `dans ${jours} jour${jours > 1 ? 's' : ''}`}`,
          sousTitre: `Prochain CT : ${new Date(v.prochain_ct).toLocaleDateString('fr-FR')}`,
          onClick: () => { setActiveCategorie('administratif'); setActiveTab('deplacements') },
        })
      })

      deplacements?.forEach(d => {
        toutes.push({
          id: `deplacement_${d.id}`, couleur: colors.accent.orange,
          titre: `Transport à assigner — ${d.lieu_destination || 'déplacement'}`,
          sousTitre: `Départ le ${new Date(`${d.date_depart}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })}`,
          onClick: () => { setActiveCategorie('administratif'); setActiveTab('deplacements') },
        })
      })

      matchsSansTerrain?.forEach(m => {
        toutes.push({
          id: `terrain_${m.id}`, couleur: colors.accent.orange,
          titre: `Terrain à planifier — vs ${m.adversaire || 'adversaire'}`,
          sousTitre: `Match à domicile le ${new Date(`${m.date}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })}`,
          onClick: () => { setActiveCategorie('administratif'); setActiveTab('terrains') },
        })
      })

      materielEnAttente?.forEach(m => {
        toutes.push({
          id: `materiel_${m.id}`, couleur: colors.accent.amber,
          titre: `Remise demandée — ${m.nom_materiel}`,
          sousTitre: m.equipe_nom || 'Matériel',
          onClick: () => { setActiveCategorie('administratif'); setActiveTab('inventaire') },
        })
      })

      sponsorsData?.forEach(s => {
        const jours = Math.ceil((new Date(s.date_fin) - aujourdhui) / (1000 * 60 * 60 * 24))
        toutes.push({
          id: `sponsor_${s.id}`, menu: 'sponsors', couleur: jours <= 14 ? colors.accent.red : colors.accent.success,
          titre: `Fin de contrat sponsor — ${s.entreprise}`,
          sousTitre: `Dans ${jours} jour${jours > 1 ? 's' : ''}`,
          onClick: () => { setActiveCategorie('administratif'); setActiveTab('sponsors') },
        })
      })

      projets?.forEach(p => {
        const titre = p.nom || p.titre || 'Projet'
        toutes.push({
          id: `projet_${p.id}`, menu: 'evenements', couleur: colors.accent.blue,
          titre: `Projet en cours — ${titre}`,
          sousTitre: 'Voir le détail',
          onClick: () => setPopup({ titre, description: p.objectif }),
        })
      })

      evenements?.forEach(e => {
        toutes.push({
          id: `evenement_${e.id}`, menu: 'evenements', couleur: colors.accent.purpleLight,
          titre: e.titre,
          sousTitre: new Date(`${e.date}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }),
          onClick: () => setPopup({ titre: e.titre, description: e.description, date: e.date, heure: e.heure, lieu: e.lieu }),
        })
      })

      setAlertes(toutes)
      setLoading(false)
    }
    charger()
  }, [clubId, educateursAcceptes])

  // `menu` : entrée de menu dont dépend l'alerte (outil payant), filtrée au rendu
  // pour suivre le chargement des outils du club.
  const alertesVisibles = alertes.filter(a => !masquees.has(a.id) && (!a.menu || peutVoir(a.menu)))

  if (loading) return null

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
        <Etiquette as="p">Alertes & infos</Etiquette>
        {alertesVisibles.length + nbDecisions > 0 && (
          <span style={{ background: colors.background.raised, color: colors.text.primary, fontFamily: police.titre, fontSize: '15px', fontWeight: 700, fontVariantNumeric: 'tabular-nums', padding: '1px 8px', borderRadius: forme.rayonPastille }}>{alertesVisibles.length + nbDecisions}</span>
        )}
      </div>

      <DecisionsASaisir onCount={setNbDecisions} />

      {alertesVisibles.length === 0 ? (
        nbDecisions > 0 ? null : <p style={{ margin: 0, padding: '14px 0', color: colors.text.secondary, fontSize: '13px' }}>Rien à signaler pour le moment.</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {alertesVisibles.map(a => (
            <div key={a.id} onClick={a.onClick} className={CLASSE_CLIQUABLE}
              style={{ ...styleCarte(colors), display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 12px 10px 15px', background: colors.background.base, boxShadow: `inset ${forme.lisere} 0 0 ${a.couleur}`, cursor: 'pointer' }}>
              <div style={{ minWidth: 0, flex: 1 }}>
                <p style={{ margin: 0, fontSize: '13px', fontWeight: 600, color: colors.text.primary, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.titre}</p>
                <p style={{ margin: '2px 0 0', fontSize: '12px', color: colors.text.secondary }}>{a.sousTitre}</p>
              </div>
              <button onClick={e => { e.stopPropagation(); masquer(a.id) }} title="Valider" aria-label="Valider l'alerte"
                style={{ flexShrink: 0, width: '28px', height: '28px', borderRadius: forme.rayonPastille, border: `1px solid ${colors.border.strong}`, background: colors.background.surface, color: colors.text.secondary, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', padding: 0 }}>
                <IcoCheckAlerte />
              </button>
            </div>
          ))}
        </div>
      )}

      {popup && (
        <div onClick={() => setPopup(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>
          <div onClick={e => e.stopPropagation()} style={{ background: colors.background.surface, border: `1px solid ${colors.border.default}`, borderRadius: '16px', padding: '24px', width: '100%', maxWidth: '420px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px' }}>
              <p style={{ margin: 0, fontWeight: 700, fontSize: '16px' }}>{popup.titre}</p>
              <button onClick={() => setPopup(null)} style={{ background: 'none', border: 'none', color: colors.text.faint, fontSize: '20px', lineHeight: 1, cursor: 'pointer' }}>×</button>
            </div>
            {popup.date && (
              <p style={{ color: colors.accent.purpleLight, fontSize: '13px', margin: '0 0 12px' }}>
                {new Date(`${popup.date}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}
                {popup.heure ? ` · ${popup.heure.slice(0, 5)}` : ''}
                {popup.lieu ? ` · ${popup.lieu}` : ''}
              </p>
            )}
            <p style={{ color: colors.text.secondary, fontSize: '14px', lineHeight: 1.6, margin: 0 }}>{popup.description || 'Aucune description.'}</p>
          </div>
        </div>
      )}
    </div>
  )
}

function AccueilClub({ clubId, categories, educateursAcceptes, educateursEnAttente, joueursClub, matchsClub, evenementsClub, setActiveCategorie, setActiveTab, lang, isMobile, couleurPrincipale = colors.accent.green, email, peutVoir = () => true, slogan = '', imageFond = null, imageLogo = null, competition = null }) {
  const colors = useColors()
  const aujourdHui = new Date().toISOString().split('T')[0]

  const totalLicencies = joueursClub.length
  const nbEquipes = categories.length
  const nbEducateurs = educateursAcceptes.length
  const nbEnAttente = educateursEnAttente.length

  // club_categorie_id (fiable) en priorité — un même éducateur peut gérer
  // plusieurs catégories (ex. U18 réelle + U11 de test), educateur_id seul
  // mélangerait leurs matchs et afficherait le mauvais nom de catégorie
  // (même bug déjà corrigé pour le classement, cf. chargerMatchsCategorie).
  // Repli sur educateur_id seul uniquement si ce coach n'a qu'UNE catégorie.
  const catLabel = (m) => {
    let cat = m.club_categorie_id ? categories.find(c => c.id === m.club_categorie_id) : null
    if (!cat) {
      const candidats = categories.filter(c => c.educateur_id === m.educateur_id)
      if (candidats.length === 1) cat = candidats[0]
    }
    return cat ? `${labelCategorie(cat.nom)}${cat.equipe ? ` ${cat.equipe}` : ''}` : null
  }

  // Week-end (samedi+dimanche, semaine lundi-dimanche) décalé de `decalageSemaines`
  // par rapport à la semaine en cours (0 = cette semaine, -1 = précédente...).
  const weekendDecale = (decalageSemaines) => {
    const d = new Date()
    const jour = d.getDay() // 0 = dimanche ... 6 = samedi
    const diffLundi = jour === 0 ? -6 : 1 - jour
    d.setDate(d.getDate() + diffLundi + decalageSemaines * 7) // d = lundi de la semaine visée
    const samedi = new Date(d); samedi.setDate(d.getDate() + 5)
    const dimanche = new Date(d); dimanche.setDate(d.getDate() + 6)
    return { samedi: samedi.toISOString().split('T')[0], dimanche: dimanche.toISOString().split('T')[0] }
  }
  const weekendCetteSemaine = weekendDecale(0)
  // Dernier week-end joué : celui de cette semaine si déjà atteint (on est
  // samedi ou dimanche), sinon celui de la semaine précédente — un résultat
  // du samedi matin apparaît donc sans attendre le dimanche soir.
  const dernierWeekend = weekendCetteSemaine.samedi <= aujourdHui ? weekendCetteSemaine : weekendDecale(-1)
  // Prochain week-end : toujours celui de la semaine en cours (à venir, ou
  // déjà en cours si on y est) — un match daté aujourd'hui reste exclu par
  // le filtre `date > aujourdHui` ci-dessous.
  const prochainWeekend = weekendCetteSemaine

  const derniersResultats = matchsClub
    .filter(m => m.date >= dernierWeekend.samedi && m.date <= dernierWeekend.dimanche && m.date <= aujourdHui && m.score_nous !== '' && m.score_nous !== null && m.score_nous !== undefined)
    .sort((a, b) => b.date.localeCompare(a.date))

  const prochainsMatchs = matchsClub
    .filter(m => m.date >= prochainWeekend.samedi && m.date <= prochainWeekend.dimanche && m.date > aujourdHui)
    .sort((a, b) => a.date.localeCompare(b.date))

  // V2 : chiffres clés avec contexte, demandes d'affiliation en bandeau,
  // colonne principale (terrains libres, planning, matchs) + colonne latérale
  // (alertes, actions rapides). Si le week-end ne contient aucun match, on
  // retombe sur les derniers / prochains matchs pour ne pas laisser de vide.
  const resultatsAffiches = derniersResultats.length ? derniersResultats : matchsClub
    .filter(m => m.date < aujourdHui && m.score_nous !== '' && m.score_nous !== null && m.score_nous !== undefined)
    .sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4)
  const matchsAffiches = prochainsMatchs.length ? prochainsMatchs : matchsClub
    .filter(m => m.date > aujourdHui).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 4)
  const nbComptesLies = joueursClub.filter(j => j.joueur_id).length
  const lundi = new Date(); lundi.setDate(lundi.getDate() - ((lundi.getDay() + 6) % 7))
  const dimanche = new Date(lundi); dimanche.setDate(lundi.getDate() + 6)
  const matchsSemaine = matchsClub.filter(m => m.date >= lundi.toISOString().split('T')[0] && m.date <= dimanche.toISOString().split('T')[0])
  const equipesSansEducateur = categories.filter(c => !c.educateur_id).length

  const ACTIONS = [
    { Icone: IcoPlus, label: t('club_action_ajouter_categorie', lang), categorie: 'sportif', tab: 'categories' },
    { Icone: IcoMail, label: t('club_inviter_educateur_titre', lang), categorie: 'sportif', tab: 'educateurs' },
    { Icone: IcoCalendar, label: 'Planning général', categorie: 'sportif', tab: 'planning' },
    { Icone: IcoTerrain, label: 'Planning des terrains', categorie: 'sportif', tab: 'terrains' },
    ...(recrutementActif(email) ? [{ Icone: IcoSearch, label: t('club_tab_recrutement', lang), categorie: 'sportif', tab: 'recrutement' }] : []),
    { Icone: IcoBuilding, label: t('club_administratif', lang), categorie: 'administratif', tab: 'sponsors' },
  ]
  const carte = { ...styleCarte(colors), padding: isMobile ? '14px' : '18px 20px' }
  const craie = `1px solid ${couleurCraie(colors)}`
  const paveDate = (iso) => {
    const d = new Date(`${iso}T12:00:00`)
    return (
      <div style={{ width: '44px', textAlign: 'center', border: `1px solid ${colors.border.strong}`, borderRadius: forme.rayonPastille, overflow: 'hidden', flexShrink: 0, fontFamily: police.titre }}>
        <p style={{ margin: 0, padding: '2px 0', fontSize: '11px', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: colors.text.secondary, background: colors.background.raised }}>{d.toLocaleDateString(localeOf(lang), { weekday: 'short' }).replace('.', '')}</p>
        <p style={{ margin: 0, padding: '3px 0 0', fontSize: '20px', fontWeight: 700, lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>{d.getDate()}</p>
        <p style={{ margin: 0, padding: '1px 0 3px', fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', color: colors.text.secondary }}>{d.toLocaleDateString(localeOf(lang), { month: 'short' }).replace('.', '')}</p>
      </div>
    )
  }
  // Liste de matchs séparée par des lignes de craie (pas de boîte par ligne).
  const ligneMatch = (m, avecScore, dernier) => {
    const label = catLabel(m)
    const res = resultatMatch(m)
    return (
      <div key={m.id} style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '10px 0', borderBottom: dernier ? 'none' : craie, minWidth: 0 }}>
        {paveDate(m.date)}
        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{ margin: 0, fontSize: '14px', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.domicile ? 'vs' : '@'} {m.adversaire || '—'}</p>
          <p style={{ margin: '2px 0 0', fontSize: '12px', color: colors.text.secondary, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {[label, !avecScore && m.heure ? m.heure.slice(0, 5) : null, libelleCompetitionMatch(m)].filter(Boolean).join(' · ')}
          </p>
        </div>
        {avecScore ? (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '10px', flexShrink: 0 }}>
            <span style={{ ...styleChiffreHeros(colors, 20), whiteSpace: 'nowrap' }}>{scoreAffiche(m, ' - ')}</span>
            {res && <PastilleResultat resultat={res} />}
          </span>
        ) : (
          <span style={{ ...styleEtiquette(colors), display: 'inline-flex', alignItems: 'center', gap: '6px', whiteSpace: 'nowrap', flexShrink: 0 }}>
            <span aria-hidden="true" style={{ width: '8px', height: '8px', borderRadius: '1px', background: m.domicile ? couleurPrincipale : colors.accent.blue }} />
            {m.domicile ? t('comp_domicile', lang) : t('club_deplacement', lang)}
          </span>
        )}
      </div>
    )
  }
  const videMessage = (texte) => <p style={{ margin: 0, padding: '14px 0', color: colors.text.secondary, fontSize: '13px' }}>{texte}</p>
  const bilan = ['V', 'N', 'D'].map(r => ({ libelle: { V: 'Victoires', N: 'Nuls', D: 'Défaites' }[r], valeur: resultatsAffiches.filter(m => resultatMatch(m) === r).length }))
  const dateDuJour = new Date().toLocaleDateString(localeOf(lang), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px', fontFamily: police.texte }}>
      {/* En-tête personnalisé : photo de fond, logo grand format et slogan du club. */}
      {imageFond || imageLogo ? (
        <div style={{
          display: 'flex', alignItems: 'center', gap: '16px',
          ...(imageFond ? {
            borderRadius: forme.rayonCarte, padding: isMobile ? '24px 16px' : '32px 28px', minHeight: isMobile ? '120px' : '150px',
            backgroundImage: `linear-gradient(90deg, rgba(0,0,0,0.78), rgba(0,0,0,0.3)), url("${imageFond}")`,
            backgroundSize: 'cover', backgroundPosition: 'center',
          } : {}),
        }}>
          {imageLogo && <img src={imageLogo} alt="" style={{ width: isMobile ? '56px' : '84px', height: isMobile ? '56px' : '84px', objectFit: 'cover', borderRadius: forme.rayonCarte, flexShrink: 0 }} />}
          <div style={{ minWidth: 0 }}>
            <h1 style={{ ...styleTitreEcran(colors), color: imageFond ? '#fff' : colors.text.primary }}>{t('club_accueil', lang)}</h1>
            <p style={{ color: imageFond ? 'rgba(255,255,255,0.85)' : colors.text.secondary, fontSize: '14px', margin: '6px 0 0', textTransform: 'capitalize' }}>{dateDuJour}</p>
            {slogan && <p style={{ color: imageFond ? '#fff' : colors.text.primary, fontSize: '15px', fontWeight: 600, margin: '8px 0 0' }}>{slogan}</p>}
          </div>
        </div>
      ) : (
        <TitreEcran titre={t('club_accueil', lang)} surTitre={slogan || undefined} sousTitre={<span style={{ textTransform: 'capitalize' }}>{dateDuJour}</span>} style={{ marginBottom: 0 }} />
      )}

      {nbEnAttente > 0 && (
        <div style={{ ...styleCarteLiseree(colors), display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap', padding: '12px 16px 12px 19px' }}>
          <span style={{ display: 'flex', color: colors.text.secondary }}><IcoHorloge /></span>
          <p style={{ margin: 0, flex: 1, fontSize: '14px', fontWeight: 600 }}>{nbEnAttente} demande{nbEnAttente > 1 ? 's' : ''} d'affiliation en attente</p>
          <button className={CLASSE_BOUTON} onClick={() => { setActiveCategorie('sportif'); setActiveTab('educateurs') }} style={{ ...styleBoutonPrincipal(colors), minHeight: '36px' }}>Traiter <IcoChevronD /></button>
        </div>
      )}

      {/* Chiffres clés */}
      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? 'repeat(2, minmax(0,1fr))' : 'repeat(4, minmax(0,1fr))', gap: '12px' }}>
        <CarteChiffre liseree etiquette="Joueurs" valeur={totalLicencies} detail={`${nbComptesLies} compte${nbComptesLies > 1 ? 's' : ''} lié${nbComptesLies > 1 ? 's' : ''}`} />
        <CarteChiffre etiquette={t('club_equipes_actives', lang)} valeur={nbEquipes} detail={equipesSansEducateur > 0 ? `${equipesSansEducateur} sans éducateur` : 'toutes encadrées'} alerte={equipesSansEducateur > 0} />
        <CarteChiffre etiquette={t('club_tab_educateurs', lang)} valeur={nbEducateurs} detail={nbEnAttente > 0 ? `${nbEnAttente} en attente` : (nbEducateurs > 1 ? t('club_educateur_affilie_plur', lang) : t('club_educateur_affilie_sing', lang))} alerte={nbEnAttente > 0} />
        <CarteChiffre etiquette="Matchs cette semaine" valeur={matchsSemaine.length} detail={`${matchsSemaine.filter(m => m.domicile).length} à domicile`} />
      </div>

      {/* Bilan du dernier week-end (maquette Compétition, local uniquement) */}
      {EncartBilanClub && competition && (
        <Suspense fallback={null}>
          <EncartBilanClub equipes={competition.equipes} club={competition.club} onOuvrir={competition.onOuvrir} />
        </Suspense>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'minmax(0,1.8fr) minmax(0,1fr)', gap: '16px', alignItems: 'start' }}>
        {/* Colonne principale */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', minWidth: 0 }}>
          <TerrainsLiberesWidget clubId={clubId} accentColor={couleurPrincipale} titre="Terrains disponibles cette semaine" />

          {/* Planning club : matchs de toutes les équipes affiliées + événements club
              (tournois, soirées, réunions...) — volontairement pas les séances
              d'entraînement, qui restent une vue éducateur. */}
          <div style={carte}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
              <Etiquette as="p">Planning du club</Etiquette>
              <button onClick={() => { setActiveCategorie('sportif'); setActiveTab('planning') }} className={CLASSE_CLIQUABLE} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', background: 'none', border: 'none', color: colors.text.secondary, fontSize: '13px', fontWeight: 600, cursor: 'pointer', fontFamily: police.texte, padding: '6px 0' }}>Tout le planning <IcoChevronD /></button>
            </div>
            <PlanningSemaineWidget matchs={matchsClub.map(m => ({ ...m, categorie: catLabel(m) }))} evenements={evenementsClub.filter(e => e.sur_planning !== false)} accentColor={couleurPrincipale} onClickEvenement={() => { setActiveCategorie('administratif'); setActiveTab('evenements') }} />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'minmax(0,1fr) minmax(0,1fr)', gap: '16px' }}>
            <div style={carte}>
              <Etiquette as="p">{t('club_prochains_matchs', lang)}</Etiquette>
              <p style={{ margin: '4px 0 6px', fontSize: '13px', color: colors.text.secondary }}>{prochainsMatchs.length ? 'Ce week-end' : 'Les prochains au calendrier'}</p>
              {matchsAffiches.length === 0
                ? videMessage(t('club_aucun_match_venir', lang))
                : <div style={{ display: 'flex', flexDirection: 'column' }}>{matchsAffiches.map((m, i) => ligneMatch(m, false, i === matchsAffiches.length - 1))}</div>}
            </div>
            <div style={carte}>
              <Etiquette as="p">{t('club_derniers_resultats', lang)}</Etiquette>
              <p style={{ margin: '4px 0 6px', fontSize: '13px', color: colors.text.secondary }}>{derniersResultats.length ? 'Dernier week-end' : 'Les plus récents'}</p>
              {resultatsAffiches.length === 0
                ? videMessage(t('club_aucun_resultat_accueil', lang))
                : (
                  <>
                    <div style={{ display: 'flex', flexDirection: 'column' }}>{resultatsAffiches.map((m, i) => ligneMatch(m, true, i === resultatsAffiches.length - 1))}</div>
                    <div style={{ ...styleLigneCraie(colors), margin: '4px 0 14px' }} />
                    <Jauge libelle="Bilan" segments={bilan} />
                  </>
                )}
            </div>
          </div>
        </div>

        {/* Colonne latérale */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', minWidth: 0 }}>
          <div style={carte}>
            <AlertesClub clubId={clubId} educateursAcceptes={educateursAcceptes} setActiveCategorie={setActiveCategorie} setActiveTab={setActiveTab} peutVoir={peutVoir} />
          </div>
          <div style={carte}>
            <Etiquette as="p" style={{ marginBottom: '10px' }}>{t('club_actions_rapides', lang)}</Etiquette>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              {ACTIONS.filter(a => peutVoir(a.tab)).map((a, i, liste) => (
                <button key={a.label} className={CLASSE_CLIQUABLE} onClick={() => { setActiveCategorie(a.categorie); setActiveTab(a.tab) }}
                  style={{ display: 'flex', alignItems: 'center', gap: '12px', width: '100%', background: 'transparent', border: 'none', borderBottom: i === liste.length - 1 ? 'none' : craie, padding: '10px 0', minHeight: '44px', cursor: 'pointer', textAlign: 'left', color: colors.text.primary, fontFamily: police.texte }}>
                  <span style={{ width: '32px', height: '32px', borderRadius: forme.rayonPastille, display: 'flex', alignItems: 'center', justifyContent: 'center', background: colors.background.raised, color: colors.text.primary, flexShrink: 0 }}><a.Icone /></span>
                  <span style={{ flex: 1, fontSize: '14px', fontWeight: 600 }}>{a.label}</span>
                  <span style={{ color: colors.text.secondary, display: 'flex' }}><IcoChevronD /></span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

// Carte d'un membre de l'organigramme + ses subordonnés, en arbre récursif. Composant
// à part (comme StatCard/AccueilClub/PermissionsModal ci-dessus) plutôt que
// défini à l'intérieur de DashboardClub : une fonction composant redéfinie à chaque
// rendu du parent changerait d'identité et forcerait React à démonter/remonter tout
// le sous-arbre à chaque frappe dans la barre de recherche.
function OrgNode({ node, depth = 0, expandedNodes, onToggle, searchQuery, canEdit, onEdit, onDelete }) {
  const colors = useColors()
  const hasChildren = node.children && node.children.length > 0
  const nodeKey = `${node.nom} ${node.prenom}`.trim()
  const isExpanded = expandedNodes.has(nodeKey)
  // Nommé différemment du `colors` importé (tokens de design) : {bg, border,
  // text, dot} n'a pas la même forme (pas de .accent, .text est une string
  // et non {primary}) — les confondre plante dès qu'un nœud existe (colors
  // .accent.red devient undefined.red), invisible tant que l'organigramme
  // était vide.
  const deptColors = getDeptColor(node.departement, colors)

  const matchSearch = !searchQuery ||
    `${node.nom} ${node.prenom} ${node.role} ${node.departement}`.toLowerCase().includes(searchQuery.toLowerCase())

  if (!matchSearch && !hasChildren) return null

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', marginBottom: hasChildren && isExpanded ? '0' : '8px' }}>
        {depth > 0 && (
          <div style={{ width: '28px', minWidth: '28px', display: 'flex', flexDirection: 'column', alignItems: 'center', marginRight: '8px', paddingTop: '16px' }}>
            <div style={{ width: '1px', flex: 1, background: colors.border.default, minHeight: '16px' }} />
            <div style={{ width: '20px', height: '1px', background: colors.border.default }} />
          </div>
        )}

        <div style={{
          background: colors.background.surface, border: `1px solid ${colors.border.subtle}`, borderLeft: `3px solid ${deptColors.dot}`, borderRadius: forme.rayonCarte,
          padding: '10px 14px', minWidth: '210px', maxWidth: '270px', position: 'relative',
          opacity: matchSearch ? 1 : 0.3, transition: 'opacity 0.2s',
        }}>
          <div style={{ position: 'absolute', top: '10px', right: '10px', width: '8px', height: '8px', borderRadius: '50%', background: deptColors.dot }} />

          <p style={{ margin: '0 0 2px', color: colors.text.primary, fontWeight: 700, fontSize: '14px', paddingRight: '16px' }}>{node.prenom} {node.nom}</p>
          <p style={{ margin: '0 0 4px', color: deptColors.text, fontSize: '12px', fontWeight: 500 }}>{node.role}</p>
          <p style={{ margin: 0, color: colors.text.dim, fontSize: '11px' }}>{node.departement}</p>

          {(node.email || node.telephone) && (
            <div style={{ marginTop: '6px', borderTop: `1px solid ${colors.border.subtle}`, paddingTop: '6px' }}>
              {node.email && <p style={{ margin: 0, color: colors.text.dim, fontSize: '11px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{node.email}</p>}
              {node.telephone && <p style={{ margin: 0, color: colors.text.dim, fontSize: '11px' }}>{node.telephone}</p>}
            </div>
          )}

          {canEdit && (
            <div style={{ display: 'flex', gap: '6px', marginTop: '8px', borderTop: `1px solid ${colors.border.subtle}`, paddingTop: '6px' }}>
              <button onClick={() => onEdit(node)} style={{ flex: 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '5px', padding: '5px', background: 'transparent', border: `1px solid ${colors.border.default}`, color: colors.text.secondary, borderRadius: '6px', fontSize: '11px', fontWeight: 600, cursor: 'pointer' }}><IcoCrayonClub /> Modifier</button>
              <button onClick={() => onDelete(node.id)} title="Supprimer" style={{ display: 'flex', alignItems: 'center', padding: '5px 8px', background: 'transparent', border: `1px solid ${colors.accent.red}40`, color: colors.accent.red, borderRadius: '6px', cursor: 'pointer' }}><IcoCorbeilleClub /></button>
            </div>
          )}

          {hasChildren && (
            <div
              onClick={() => onToggle(nodeKey)}
              style={{
                position: 'absolute', bottom: '-10px', left: '50%', transform: 'translateX(-50%)',
                background: deptColors.dot, borderRadius: forme.rayonCarte, minWidth: '22px', height: '20px', padding: '0 5px', boxSizing: 'border-box',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '11px', color: colors.black, fontWeight: 700, zIndex: 1,
                boxShadow: `0 0 0 3px ${colors.background.base}`, cursor: 'pointer',
              }}
            >
              {isExpanded ? '−' : `+${node.children.length}`}
            </div>
          )}
        </div>
      </div>

      {hasChildren && isExpanded && (
        <div style={{ marginLeft: depth === 0 ? '0' : '36px', paddingLeft: '20px', borderLeft: `1px solid ${colors.border.subtle}`, marginTop: '16px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {node.children.map((child, i) => (
            <OrgNode
              key={child.id || `${child.nom}-${child.prenom}-${i}`}
              node={child} depth={depth + 1}
              expandedNodes={expandedNodes} onToggle={onToggle} searchQuery={searchQuery}
              canEdit={canEdit} onEdit={onEdit} onDelete={onDelete}
            />
          ))}
        </div>
      )}
    </div>
  )
}

export default function DashboardClub() {
  const navigate = useNavigate()
  const colors = useColors()
  const { lang, setLang } = useLang()
  const [club, setClub] = useState(null)
  const [clubId, setClubId] = useState(null)
  const [cancelling, setCancelling] = useState(false)
  const [cancelDone, setCancelDone] = useState(false)
  const [moi, setMoi] = useState(null) // { id, prenom, nom } — le compte réellement connecté (club OU staff délégué), distinct de clubId (portée des données)
  const [loading, setLoading] = useState(true)
  const isMobile = useIsMobileOrTablet()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [onboardingKey, setOnboardingKey] = useState(0)
  const replayOnboarding = () => setOnboardingKey(k => k + 1)
  // ?onglet=stages (lien de retour depuis la page publique d'un stage) ouvre Événements sportifs › Stages.
  const [activeTabBrut, setActiveTabEtat] = useState(() => {
    if (retourDuPortail()) return 'configuration'
    const onglet = new URLSearchParams(window.location.search).get('onglet')
    return onglet === 'stages' ? 'stages' : 'accueil'
  })
  // Staff et Organigramme sont des étapes de Mon club : les anciens liens qui les ouvrent
  // (raccourcis, tutoriels) arrivent sur Mon club, à la bonne étape.
  const setActiveTab = (id) => {
    const etape = etapeMonClubDeLOnglet(id)
    if (etape) setMonClubEtape(etape)
    // Ancien « Mes outils » : Configuration, sur Mon forfait.
    if (etapeConfigurationDeLOnglet(id)) { setConfigEtape('forfait'); setActiveTabEtat('configuration'); return }
    if (id !== 'projet_sportif') setVueProjetSportif('poles')
    setActiveTabEtat(etape ? 'mon_club' : id)
  }
  // Outils à la carte (comptes `modele_outils` seulement) : les outils sont ceux
  // du compte club (clubId), que le président ou un membre du staff soit
  // connecté. Une page dont l'outil n'est pas actif devient 'outil_verrouille'
  // et affiche la carte « outil non activé ». Autres clubs : valeur brute.
  const outils = useOutils({ role: 'club', userId: clubId, modeleOutils: club?.modele_outils })
  // « Événements & Projets » reste ouverte si seul le projet club CFF4 est actif :
  // il en est un sous-onglet.
  const activeTab = outils.verrouillee(activeTabBrut) && !(activeTabBrut === 'evenements' && !outils.verrouillee('projet_club_cff4')) ? 'outil_verrouille' : activeTabBrut
  // Tutoriel de la page courante (cf. components/tutoriels/TutorielsClub) :
  // ouvert par le bouton « Tutoriel » de la barre du haut, ou tout seul à la
  // première visite de la page (une fois par compte, cf. lib/tutoriels).
  const [tutoOuvert, setTutoOuvert] = useState(null)
  const [, setTutoMaj] = useState(0)
  useTutorielsVus()
  // Le getter n'est plus lu directement (sidebar affiche tous les groupes en
  // permanence) — seul le setter reste, transmis aux enfants (AccueilClub,
  // AlertesClub) pour leurs callbacks de navigation existants.
  const [, setActiveCategorie] = useState('accueil')
  const [monRole, setMonRole] = useState(null)
  const [monUserId, setMonUserId] = useState(null)
  const [nbDemandesSaison, setNbDemandesSaison] = useState(0) // demandes coach → club en attente (saison_demandes)
  const [mesRoles, setMesRoles] = useState(null) // autres rôles de ce compte (éducateur/joueur/parent), cf. lib/multiRole
  const [saisonActuelle] = useState(() => {
    const now = new Date()
    const y = now.getFullYear()
    return now.getMonth() >= 6 ? `${y}-${y + 1}` : `${y - 1}-${y}` // saison sportive : 1er juillet → 30 juin
  })

  // Staff du club
  const [staffMembers, setStaffMembers] = useState([])
  const [searchStaff, setSearchStaff] = useState('')
  const [resultatsStaff, setResultatsStaff] = useState([])
  const [roleAAssigner, setRoleAAssigner] = useState('directeur_sportif')
  const [addingStaffId, setAddingStaffId] = useState(null)
  const [inviteEmail, setInviteEmail] = useState('')
  const [invitingStaff, setInvitingStaff] = useState(false)
  const [inviteMessage, setInviteMessage] = useState(null) // { type: 'ok' | 'erreur', texte }

  // Organigramme du club (annuaire de contacts, table organigramme_club — distincte de staff_club)
  const [organigramme, setOrganigramme] = useState([])
  const [parentsClub, setParentsClub] = useState([])
  const [parentsSearchQuery, setParentsSearchQuery] = useState('')
  const [parentDetail, setParentDetail] = useState(null)
  // Section "Joueurs" de l'organigramme — groupe joueursInventaire (déjà chargé
  // pour l'onglet Équipement, cf. chargerInventaire) par catégorie, pas de
  // nouvelle requête. Set des catégories repliées (vide par défaut = tout
  // ouvert), plutôt qu'une liste figée type { U17: true, U18: true } qui ne
  // correspondrait pas forcément aux vraies catégories de ce club.
  const [categoriesJoueursFermees, setCategoriesJoueursFermees] = useState(new Set())
  const [joueurOrgDetail, setJoueurOrgDetail] = useState(null)
  const [educateurOrgDetail, setEducateurOrgDetail] = useState(null)
  const [modalOrganigramme, setModalOrganigramme] = useState(false)
  const [membreOrganigrammeEdite, setMembreOrganigrammeEdite] = useState(null)
  const [formOrganigramme, setFormOrganigramme] = useState({ prenom: '', nom: '', role: '', telephone: '', email: '', ordre: 0, departement: 'Autre', superieur: '' })
  const [savingOrganigramme, setSavingOrganigramme] = useState(false)

  // Organigramme V2 : import Excel + scan IA + arbre hiérarchique
  const [orgImportMode, setOrgImportMode] = useState(null) // null | 'excel' | 'scan'
  const [orgSearchQuery, setOrgSearchQuery] = useState('')
  const [orgExpandedNodes, setOrgExpandedNodes] = useState(new Set())
  const [orgFiltreDepart, setOrgFiltreDepart] = useState(null)
  const [orgScanFile, setOrgScanFile] = useState(null)
  const [orgScanLoading, setOrgScanLoading] = useState(false)
  const [orgScanStatus, setOrgScanStatus] = useState(null)
  const [orgImportLoading, setOrgImportLoading] = useState(false)

  // Permissions par rôle (section Staff → "Gérer les permissions")
  const [rolePermissions, setRolePermissions] = useState([]) // [{ role, section, can_view, can_edit }]
  const [roleCategoriesAccess, setRoleCategoriesAccess] = useState([]) // [{ role, categories, acces_complet }]
  const [monClubEtape, setMonClubEtape] = useState('identite')
  const [configEtape, setConfigEtape] = useState('forfait')
  const [savingPermissions, setSavingPermissions] = useState(false)

  // Catégories & équipes
  const [categories, setCategories] = useState([])
  // Fenêtre Historique saison : { vue: 'equipe' | 'educateurs' | 'projet', equipeId? }
  const [historiqueSaison, setHistoriqueSaison] = useState(null)
  const [showAddCategorie, setShowAddCategorie] = useState(false)
  const [vueCategories, setVueCategories] = useState('equipes') // 'equipes' | 'liste' | 'creer' | 'grille' | 'mode'
  const [categorieGrille, setCategorieGrille] = useState(null)
  const [categorieMode, setCategorieMode] = useState(null)
  const [newCategorie, setNewCategorie] = useState({ nom: 'U13', equipe: 'A', educateur_id: '' })
  const [savingCategorie, setSavingCategorie] = useState(false)

  // equipe_joueurs.categorie est un champ texte libre, pas toujours fiable
  // (mêmes causes que le fix "Effectif U17 A vide" de chargerClassements) —
  // la source de vérité est club_categorie_id, avec le même repli par
  // correspondance de nom (équipe 'A' par défaut, ou candidat unique) que
  // chargerClassements. Partagée par l'onglet Équipement ET la section
  // Joueurs de l'Organigramme — dupliquer cette logique localement à chaque
  // endroit est exactement ce qui a fait dériver l'Organigramme (categorie
  // brute affichée telle quelle) de l'Équipement (déjà résolue).
  const resoudreCategorie = (j) => {
    if (j.club_categorie_id) return categories.find(c => c.id === j.club_categorie_id)?.nom || null
    if (!j.categorie) return null
    const candidats = categories.filter(c => c.educateur_id === j.educateur_id && c.nom.toLowerCase() === j.categorie.trim().toLowerCase())
    const cat = candidats.find(c => c.equipe === 'A') || (candidats.length === 1 ? candidats[0] : null)
    return cat?.nom || null
  }

  // Éducateurs affiliés
  const [educateursAffilies, setEducateursAffilies] = useState([])
  // Places du forfait renvoyées par le garde-fou en base quand une acceptation est refusée.
  const [limiteEducateursServeur, setLimiteEducateursServeur] = useState(null)
  const [modalModifEdu, setModalModifEdu] = useState(null) // { educateur_id, prenom, nom, telephone }
  const [modalDroitsEdu, setModalDroitsEdu] = useState(null) // { id (club_educateurs), nom, peut_editer_projet_sportif, peut_editer_planification } — null = suit le réglage global
  const [savingModifEdu, setSavingModifEdu] = useState(false)
  const [savingDroitsEdu, setSavingDroitsEdu] = useState(false)
  const [openEduMenu, setOpenEduMenu] = useState(null) // id de la carte éducateur dont le menu "⋯" est ouvert
  const [searchEducateur, setSearchEducateur] = useState('')
  const [resultatsEducateurs, setResultatsEducateurs] = useState([])
  const [invitingId, setInvitingId] = useState(null)
  const [codeClub, setCodeClub] = useState('')
  // Ajout manuel d'un éducateur sans compte existant — invitation par email
  // (cf. envoyer-invitation, role='educateur'), même mécanisme que
  // l'invitation staff mais scopé club_id/club_educateurs au lieu de staff_club.
  const [ajoutEducateurForm, setAjoutEducateurForm] = useState({ prenom: '', nom: '', email: '' })
  const [invitingEducateur, setInvitingEducateur] = useState(false)
  const [inviteEducateurMessage, setInviteEducateurMessage] = useState(null) // { type: 'ok' | 'avertissement' | 'erreur', texte }
  const [invitationsEducateurEnvoyees, setInvitationsEducateurEnvoyees] = useState([])
  const [renvoyantInvitationId, setRenvoyantInvitationId] = useState(null)

  // Profil club
  const [profilClubEdit, setProfilClubEdit] = useState({ club: '', region: '', ville: '', description: '', stades: [] })
  // Choix d'offre en libre-service depuis le profil — mêmes clés que
  // STRIPE_LINKS_CLUB, palier actuel du club présélectionné s'il existe déjà.
  const [palierChoisiProfil, setPalierChoisiProfil] = useState('')
  const [cycleChoisiProfil, setCycleChoisiProfil] = useState('mensuel')
  const [savingProfilClub, setSavingProfilClub] = useState(false)
  const [avatarClubUploading, setAvatarClubUploading] = useState(false)
  const [avisRecus, setAvisRecus] = useState([])

  // Thème visuel du club (couleurs, photo de fond, logo/photo hero, slogan)
  // — persisté sur profiles (pas de table clubs dans ce projet), affiché sur
  // le hero banner et repris sur la nav + les stats de l'Accueil.
  const [themeEdit, setThemeEdit] = useState({ couleur_principale: colors.accent.green, couleur_secondaire: colors.accent.cyan, slogan: '' })
  const [savingTheme, setSavingTheme] = useState(false)
  const [themeUploading, setThemeUploading] = useState(null) // 'image_fond_url' | 'image_hero_url' | null

  // Notation générale éducateur
  const [eduNoteModal, setEduNoteModal] = useState(null) // affiliation en cours de notation
  const [eduNoteCriteres, setEduNoteCriteres] = useState({})
  const [eduNoteCommentaire, setEduNoteCommentaire] = useState('')
  const [eduNoteSaison, setEduNoteSaison] = useState('2025-2026')
  const [savingEduNote, setSavingEduNote] = useState(false)

  // Séances reçues
  const [seancesRecues, setSeancesRecues] = useState([])
  const [seanceEvalModal, setSeanceEvalModal] = useState(null) // séance en cours d'évaluation
  const [saisonsOuvertes, setSaisonsOuvertes] = useState({})

  const toggleSaison = (saison) => {
    setSaisonsOuvertes(prev => ({ ...prev, [saison]: prev[saison] === false ? true : false }))
  }

  // Classements
  const [statsParCategorie, setStatsParCategorie] = useState({})
  const [loadingClassements, setLoadingClassements] = useState(false)
  const [categorieActive, setCategorieActive] = useState(null)
  const [triClassement, setTriClassement] = useState('buts')
  const [effectifModal, setEffectifModal] = useState(null) // categorieId en cours d'affichage
  const [effectifVue, setEffectifVue] = useState('poste') // 'poste' | 'liste'
  const [joueurDetail, setJoueurDetail] = useState(null) // id du joueur affiché en fiche individuelle
  const [clubMatchs, setClubMatchs] = useState({}) // { categorieId: [matchs] }
  const [, setLoadingMatchs] = useState(false)
  const [ligueUrls, setLigueUrls] = useState({}) // { categorieId: url }

  // Accueil (club-wide, tous éducateurs affiliés confondus)
  const [matchsClub, setMatchsClub] = useState([])
  const [joueursClub, setJoueursClub] = useState([])

  // Inventaire (onglet Administratif) — Équipement (tailles par personne) + Matériel (stock/distribution)
  const [inventaireVue, setInventaireVue] = useState('equipement')
  const [groupesEquipementOuverts, setGroupesEquipementOuverts] = useState(() => new Set()) // Inventaire : catégories dépliées (toutes repliées à l'ouverture)
  const [reglagesEquipementOuverts, setReglagesEquipementOuverts] = useState(false) // Inventaire : champs de taille + packs repliés par défaut
  const [joueursInventaire, setJoueursInventaire] = useState([]) // colonnes complètes (categorie, numero_maillot) — joueursClub n'a pas assez de colonnes pour ça
  const [equipementChamps, setEquipementChamps] = useState([])
  const [equipementTailles, setEquipementTailles] = useState([])
  const [equipementCommandes, setEquipementCommandes] = useState([])
  const [modaleChampOuverte, setModaleChampOuverte] = useState(false)
  const [nouveauChamp, setNouveauChamp] = useState({ nom: '', options: TAILLES_DISPONIBLES.join(', '), cible: 'les deux', taille_unique: false })
  const [modalePreparation, setModalePreparation] = useState(null) // { userId, nom, items: [{champ_id, champ_nom, valeur}], jours, heure_debut, heure_fin }
  const [materielCatalogue, setMaterielCatalogue] = useState([])
  const [materielStock, setMaterielStock] = useState([])
  const [materielDistribution, setMaterielDistribution] = useState([])
  const [distribModale, setDistribModale] = useState(null) // { cle, items: [{ id, nom_materiel, quantite }] } — copie éditable d'un lot, cf. sauvegarderDistribModale
  const [savingDistribModale, setSavingDistribModale] = useState(false)
  const [modalRendu, setModalRendu] = useState(null) // { cle, items: [{ id, nom_materiel, quantite, catalogue_id, rendu, quantite_rendue }] } — cf. ouvrirModaleRendu/validerRendu
  const [savingRendu, setSavingRendu] = useState(false)
  // undefined = pas encore touché par l'utilisateur (la saison la plus
  // récente s'ouvre par défaut) ; null = tout explicitement replié ; sinon
  // le nom de la saison ouverte.
  const [saisonOuverte, setSaisonOuverte] = useState(undefined)
  const [distributionForm, setDistributionForm] = useState({ educateur_id: '', equipe_nom: '', saison: '' })
  const [panierMateriel, setPanierMateriel] = useState([]) // [{ catalogue_id, nom, categorie, unite, quantite }]
  const [articleAjoutForm, setArticleAjoutForm] = useState({ catalogue_id: '', quantite: 1 })
  const [modalCatalogue, setModalCatalogue] = useState(false)
  const [nouvelArticleCatalogue, setNouvelArticleCatalogue] = useState({ categorie: '', nom: '', unite: 'unité' })
  const [categorieEstNouvelle, setCategorieEstNouvelle] = useState(false)
  const [rechercheArticle, setRechercheArticle] = useState('')
  const [showSuggestionsArticle, setShowSuggestionsArticle] = useState(false)
  // Packs équipement configurables — regroupements nommés de champs déjà créés
  // (distinct des boutons "Pack Joueur/Éducateur" qui, eux, créent les champs).
  const [equipementPacks, setEquipementPacks] = useState([])
  const [equipementAttributions, setEquipementAttributions] = useState([]) // [{ id, user_id, pack_id }]
  const [equipementRecuperations, setEquipementRecuperations] = useState([]) // historique des validations "J'ai récupéré"
  const [historiqueEquipementOuvert, setHistoriqueEquipementOuvert] = useState(false)
  const [modalPack, setModalPack] = useState(false)
  const [packEnEdition, setPackEnEdition] = useState(null) // null → nouveau pack, sinon pack existant
  const [packForm, setPackForm] = useState({ nom: '', cible: 'joueur', champs_ids: [], couleur: colors.accent.green, icone: '👕', categorie_age: 'adulte' })
  const [packMenuOuvert, setPackMenuOuvert] = useState(null) // id du pack dont le menu ⋮ est ouvert
  const [nouveauChampNom, setNouveauChampNom] = useState('')
  const [nouveauChampOptions, setNouveauChampOptions] = useState(TAILLES_DISPONIBLES.join(', '))
  const [creationChampLoading, setCreationChampLoading] = useState(false)
  const [nouveauChampTailleUnique, setNouveauChampTailleUnique] = useState(false)
  const [filtreCategorieEquipement, setFiltreCategorieEquipement] = useState('tous')

  // Événements & Projets (onglet Administratif)
  const [evenementsClub, setEvenementsClub] = useState([])
  const [showEvenementForm, setShowEvenementForm] = useState(false)
  const [editingEvenementId, setEditingEvenementId] = useState(null)
  const [evenementForm, setEvenementForm] = useState({ titre: '', date: '', heure: '', lieu: '', type: 'autre', description: '', participants: [], ressources_materielles: [], missions: [], referents: [], visible_educateurs: true, visible_joueurs: false, recurrent: false, frequence: 'hebdomadaire', sur_planning: true })
  // Saisie libre prénom/nom du responsable/participant en cours, par mission —
  // { [missionId]: { prenom, nom } } — remplace la liste de badges
  // tousParticipants (50+ personnes) pour le responsable et les participants
  // d'une mission, trop lourde pour ce cas (cf. groupesParticipants/
  // tousParticipants, toujours utilisés par le sélecteur de participants au
  // niveau de l'événement, différent, pas concerné par ce changement).
  const [saisieResponsableMission, setSaisieResponsableMission] = useState({})
  const [saisieParticipantMission, setSaisieParticipantMission] = useState({})
  // Saisie libre prénom/nom des participants invités à l'événement — même
  // raison que pour les missions (cf. note plus haut) : la liste de badges
  // (éducateurs/staff/joueurs, 50+ personnes) était trop lourde pour ce cas.
  const [saisieParticipant, setSaisieParticipant] = useState({ prenom: '', nom: '' })
  const [saisieReferent, setSaisieReferent] = useState({ prenom: '', nom: '' })
  const [savingEvenement, setSavingEvenement] = useState(false)
  const [exportingPdfId, setExportingPdfId] = useState(null)

  const [projetsClub, setProjetsClub] = useState([])
  const [projetDetailOuvert, setProjetDetailOuvert] = useState(null) // id du projet affiché en vue détail, ou null
  const [showProjetForm, setShowProjetForm] = useState(false)
  const [editingProjetId, setEditingProjetId] = useState(null)
  const [projetForm, setProjetForm] = useState({ nom: '', description: '', objectif: '', date_debut: '', date_fin: '', responsable_id: '', responsable_nom: '', statut: 'en_attente', referents: [] })
  const [savingProjet, setSavingProjet] = useState(false)
  // Référents du projet — même saisie libre nom/prénom que pour les
  // événements (cf. ajouterReferent), en plus du responsable existant
  // (sélectionné parmi le staff, inchangé).
  const [saisieReferentProjet, setSaisieReferentProjet] = useState({ prenom: '', nom: '' })
  const [sousVueEvenements, setSousVueEvenements] = useState('evenements') // 'evenements' | 'projets' | 'cff4'
  const [vueProjetSportif, setVueProjetSportif] = useState('poles') // 'poles' ou l'onglet ouvert d'un pôle

  // Budget
  const [budgetEntries, setBudgetEntries] = useState([])
  const [budgetPeriode, setBudgetPeriode] = useState('mois') // 'mois' | 'saison' | 'tout'
  const [budgetForm, setBudgetForm] = useState({
    type: 'depense', categorie: '', libelle: '', montant: '', date: new Date().toISOString().split('T')[0], note: '',
  })
  const [budgetFormOuvert, setBudgetFormOuvert] = useState(false)
  const [budgetVue, setBudgetVue] = useState('previsionnel') // 'previsionnel' | 'reel' (journal historique, alimenté par les tournois)
  const [budgetSaving, setBudgetSaving] = useState(false)

  const chargerLigueUrl = async (categorieId) => {
    const cat = categories.find(c => c.id === categorieId)
    if (!cat || !cat.educateur_id || ligueUrls[categorieId] !== undefined) return
    const { data } = await supabase.from('profil_educateur').select('ligue_url').eq('user_id', cat.educateur_id).maybeSingle()
    setLigueUrls(prev => ({ ...prev, [categorieId]: data?.ligue_url || null }))
  }

  // Le président a toujours tout, et ne peut pas être restreint (cf. sauvegarderPermissions
  // qui n'écrit jamais de ligne pour 'president'). Pour les autres rôles : la ligne explicite
  // configurée par le président fait foi ; à défaut, on retombe sur PERMISSION_DEFAULTS pour
  // ne rien changer au comportement des clubs qui n'ont pas encore ouvert la matrice.
  const permissionRow = (section) => rolePermissions.find(p => p.role === monRole && p.section === section)
  const canViewSection = (section) => {
    if (monRole === 'president') return true
    const row = permissionRow(section)
    if (row) return row.can_view
    return voitParDefaut(section, monRole)
  }
  // Registre discipline : pas de ligne dans la matrice de permissions (elle demanderait
  // un changement de la base). La base filtre déjà les lignes selon le rôle (secu_discipline_droit) :
  // ici on choisit seulement qui voit l'entrée de menu.
  const ROLES_REGISTRE_DISCIPLINE = ['president', 'directeur_sportif', 'responsable_formation', 'responsable_ecole_foot', 'responsable_preformation', 'secretaire', 'tresorier']
  const peutRegistreDiscipline = ROLES_REGISTRE_DISCIPLINE.includes(monRole)
  const canEditSection = (section) => {
    if (monRole === 'president') return true
    const row = permissionRow(section)
    if (row) return row.can_view && row.can_edit
    return ecritParDefaut(section, monRole)
  }

  // Couleur du club, ajustée si besoin pour rester lisible (garde-fou de paletteClub.js).
  useDonnerCouleurClub(club?.couleur_principale, club?.couleur_secondaire)
  const couleurChargement = useCouleurChargement()
  const palette = useClubPalette()
  const couleurPrincipale = palette.primary
  const couleurSecondaire = club?.couleur_secondaire || colors.accent.cyan

  const st = {
    page: { background: colors.background.base, minHeight: '100vh', color: colors.text.primary, fontFamily: 'Barlow, sans-serif' },
    content: { padding: isMobile ? '1rem' : '1.5rem 2rem', width: '100%', boxSizing: 'border-box' },
    tab: (active) => ({
      padding: isMobile ? '8px 14px' : '10px 20px', borderRadius: '8px', fontWeight: active ? 700 : 400, cursor: 'pointer', fontSize: '13px', whiteSpace: 'nowrap', flexShrink: 0,
      ...(active ? { background: couleurPrincipale, color: colors.accent.onBrand, border: 'none' } : { background: 'transparent', color: colors.text.muted, border: `1px solid ${colors.border.default}` }),
    }),
    card: { background: colors.background.surface, border: `1px solid ${colors.border.faint}`, borderRadius: '12px', padding: isMobile ? '1rem' : '1.25rem' },
    btnSolid: { background: couleurPrincipale, color: colors.accent.onBrand, border: 'none', padding: '9px 18px', borderRadius: '8px', fontSize: '13px', fontWeight: 700, cursor: 'pointer' },
    btnSecondary: { background: 'transparent', border: `1px solid ${palette.secondaryChoisie ? palette.secondaryText : colors.border.strong}`, color: palette.secondaryChoisie ? palette.secondaryText : colors.text.secondary, borderRadius: '8px', padding: '8px 14px', cursor: 'pointer', fontSize: '13px' },
    input: { background: colors.background.raised, border: `1px solid ${colors.border.strong}`, borderRadius: '8px', color: colors.text.primary, padding: '9px 12px', fontSize: '13px', boxSizing: 'border-box', width: '100%' },
    label: { fontSize: '11px', color: colors.text.dim, textTransform: 'uppercase', letterSpacing: '0.5px', display: 'block', marginBottom: '6px' },
  }
  // Kit d'identité (bloc 11) pour Inventaire et ses fenêtres : mêmes clés que `st`.
  const fondModaleInv = { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }
  const titreModaleInv = { fontFamily: police.titre, fontWeight: 700, fontSize: '22px', textTransform: 'uppercase', letterSpacing: '0.01em', lineHeight: 1.1, color: colors.text.primary, margin: 0 }
  const croixModaleInv = (libelle, action, desactive = false) => (
    <button type="button" onClick={action} disabled={desactive} className={CLASSE_BOUTON_SECONDAIRE}
      style={{ ...styleBoutonSecondaire(colors), minHeight: '36px', minWidth: '36px', padding: 0, border: '1px solid transparent', color: colors.text.dim, flexShrink: 0 }}>
      <Icone icone={X} seule libelle={libelle} />
    </button>
  )
  const kitClub = {
    card: { ...styleCarte(colors), padding: isMobile ? '14px' : '16px 18px' },
    input: styleChamp(colors),
    label: { ...styleEtiquette(colors), display: 'block', marginBottom: '6px' },
    btnSolid: styleBoutonPrincipal(colors),
    btnSecondary: styleBoutonSecondaire(colors),
  }

  useEffect(() => { init() }, [])

  // Vue habituelle mémorisée pour la prochaine connexion ; l'autre vue du compte
  // (éducateur) est téléchargée d'avance pour que le changement de vue soit rapide.
  useEffect(() => { memoriserVue('/club') }, [])
  useEffect(() => { if (mesRoles?.educateur) precharger('/educateur') }, [mesRoles])

  // Menu ⋯ des cartes éducateur — fermé au clic en dehors, même pattern que
  // les menus ⋯ des cartes match/résultat/joueur (DashboardEducateur.jsx).
  useEffect(() => {
    if (!openEduMenu) return
    const fermerSiClicDehors = (e) => { if (!e.target.closest('.edu-menu-wrapper')) setOpenEduMenu(null) }
    document.addEventListener('click', fermerSiClicDehors)
    return () => document.removeEventListener('click', fermerSiClicDehors)
  }, [openEduMenu])

  // Corrige l'onglet actif si le rôle (ou les permissions configurées par le
  // président) ne permet(tent) plus de voir la sélection courante — au chargement
  // initial, mais aussi si le président modifie la matrice pendant que ce membre
  // est connecté (rolePermissions en dépendance). Liste construite localement
  // (pas de référence aux tableaux NAV_* du rendu, déclarés plus bas dans le
  // composant) pour rester sûre même sur un render qui retourne tôt (loading).
  useEffect(() => {
    if (!monRole) return
    const idsSportif = canViewSection('sportif') ? ['categories', 'planning', 'projet_sportif', 'tournoi', 'classements', ...(recrutementActif(club?.email) ? ['recrutement'] : []), 'educateurs'] : []
    if (canViewSection('seances')) idsSportif.push('seances')
    if (canViewSection('terrains')) idsSportif.push('terrains')
    if (canViewSection('stages')) idsSportif.push('stages')
    if (ROLES_REGISTRE_DISCIPLINE.includes(monRole)) idsSportif.push('discipline')
    const idsAdministratif = ['sponsors', 'deplacements', 'profil', 'budget', 'evenements', 'inventaire', 'newsletter', 'taches', 'projet_club_cff4', 'bibliotheque'].filter(canViewSection)
    if (monClubVisible({ peutReglages: canEditSection('mon_club'), estPresident: monRole === 'president', peutStaff: canViewSection('staff'), peutOrganigramme: canViewSection('organigramme') })) idsAdministratif.push('mon_club')
    if (canEditSection('mon_club') || (outils.actif && canViewSection('mes_outils'))) idsAdministratif.push('configuration')
    const idsVisibles = ['accueil', ...idsSportif, ...idsAdministratif]
    if (!idsVisibles.includes(activeTab)) setActiveTab('accueil')
  }, [monRole, rolePermissions])

  useEffect(() => {
    if (activeTab === 'classements' && Object.keys(statsParCategorie).length === 0) {
      chargerClassements()
    }
  }, [activeTab, categories])

  useEffect(() => {
    if (activeTab === 'classements' && categorieActive) {
      chargerMatchsCategorie(categorieActive)
      chargerLigueUrl(categorieActive)
    }
  }, [activeTab, categorieActive])

  // Chargement à la demande (retirés du Promise.all initial de init(), qui
  // bloquait l'affichage de tout le dashboard derrière ces deux requêtes —
  // cf. audit perf 2026-10-27, supabase_perf_dashboard_club_index.sql) :
  // projetsClub n'est affiché que dans les onglets Planning et Événements,
  // seancesRecues seulement dans l'onglet Éducateurs. Même pattern que
  // chargerClassements ci-dessus (déclenché par l'onglet, pas rechargé une
  // fois déjà en mémoire).
  useEffect(() => {
    if ((activeTab === 'planning' || activeTab === 'evenements') && clubId && projetsClub.length === 0) {
      chargerProjets(clubId)
    }
  }, [activeTab, clubId])

  useEffect(() => {
    if (activeTab === 'educateurs' && clubId && seancesRecues.length === 0) {
      chargerSeancesRecues(clubId)
    }
  }, [activeTab, clubId])

  const init = async () => {
    // getSession lit la session présente sur l'appareil (pas d'appel réseau) ; la base
    // vérifie les droits à chaque requête.
    const { data: { session } } = await supabase.auth.getSession()
    const user = session?.user
    if (!user) { navigate('/login'); return }
    const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle()
    if (!profile) { navigate('/'); return }

    let resolvedClubId, clubProfile, role

    if (profile.plan === 'club') {
      // Le compte connecté est le club lui-même
      resolvedClubId = user.id
      clubProfile = profile
      role = 'president'
    } else {
      // Sinon, cherche un rattachement staff vers un club
      const { data: staffRow } = await supabase.from('staff_club').select('role, club_id').eq('user_id', user.id).maybeSingle()
      if (!staffRow) { navigate('/'); return }
      const { data: cp } = await supabase.from('profiles').select('*').eq('id', staffRow.club_id).maybeSingle()
      if (!cp) { navigate('/'); return }
      resolvedClubId = staffRow.club_id
      clubProfile = cp
      role = staffRow.role || 'president'
    }

    setClubId(resolvedClubId)
    setMonUserId(user.id)
    // Log de connexion (audience sponsors, cf. supabase_stats_sponsors_phase1.sql)
    // — même pattern que DashboardEducateur/DashboardJoueur. user_id = le
    // club (resolvedClubId), pas l'identité du staff qui ouvre la page : on
    // compte une visite du dashboard club, peu importe qui l'a ouverte.
    supabase.from('connexions_log').insert({ user_id: resolvedClubId, role: 'club' }).then(() => {})
    setClub(clubProfile)
    setMoi({ id: user.id, prenom: profile.prenom || '', nom: profile.nom || '' })
    setMonRole(role)
    // Tous les autres rôles de ce compte (éducateur/joueur/parent), pas
    // qu'un seul à la fois — cf. lib/multiRole. club_educateurs vérifié en
    // plus de plan === 'educateur' : un compte 'club' invité comme éducateur
    // garde ce plan (cf. 341b631, ne plus jamais l'écraser).
    // Lancé en parallèle des autres chargements (plus d'attente avant eux).
    const rolesEnCours = chargerMesRoles(user.id).then(setMesRoles).catch(() => {})
    setProfilClubEdit({ club: clubProfile.club || '', region: clubProfile.region || '', ville: clubProfile.ville || '', description: clubProfile.description || '', stades: clubProfile.stades || [] })
    setThemeEdit({
      couleur_principale: clubProfile.couleur_principale || colors.accent.green,
      couleur_secondaire: clubProfile.couleur_secondaire || colors.accent.cyan,
      slogan: clubProfile.slogan || '',
    })

    // Génère un code club s'il n'existe pas encore (seulement le club lui-même, pas le staff)
    if (profile.plan === 'club') {
      if (!clubProfile.code_club) {
        const code = generateCode()
        await supabase.from('profiles').update({ code_club: code }).eq('id', resolvedClubId)
        setCodeClub(code)
      } else {
        setCodeClub(clubProfile.code_club)
      }
    } else {
      setCodeClub(clubProfile.code_club || '')
    }

    // chargerProjets et chargerSeancesRecues retirés d'ici : chargées à la
    // demande selon l'onglet ouvert (cf. les deux useEffect juste après la
    // déclaration de activeTab plus haut) — elles ne bloquaient auparavant
    // l'affichage de tout le dashboard que pour des onglets pas forcément
    // ouverts (audit perf 2026-10-27).
    await Promise.all([rolesEnCours, chargerCategories(resolvedClubId), chargerEducateurs(resolvedClubId), chargerAvisClub(resolvedClubId), chargerStaff(resolvedClubId), chargerBudget(resolvedClubId), chargerAccueilData(resolvedClubId), chargerRolePermissions(resolvedClubId), chargerRoleCategoriesAccess(resolvedClubId), chargerEvenements(resolvedClubId), chargerOrganigramme(resolvedClubId), chargerParentsClub(), chargerInventaire(resolvedClubId), chargerInvitationsEducateurEnvoyees(resolvedClubId), chargerNbDemandesSaison(resolvedClubId)])
    setLoading(false)
  }

  // Auto-suffisante (ne dépend pas de l'état categories/educateursAffilies, potentiellement
  // pas encore résolu vu qu'elle tourne en parallèle des autres chargements dans init()).
  const chargerAccueilData = async (uid) => {
    const { data: educs } = await supabase.from('club_educateurs').select('educateur_id').eq('club_id', uid).eq('statut', 'accepte')
    const educateurIds = [...new Set((educs || []).map(e => e.educateur_id).filter(Boolean))]
    if (educateurIds.length === 0) { setMatchsClub([]); setJoueursClub([]); return }

    // Paginées (lib/supabasePagination) : tout le club, toutes saisons confondues —
    // dépasse vite le plafond silencieux de 1000 lignes de PostgREST.
    const [{ data: matchs }, { data: joueurs }] = await Promise.all([
      fetchToutesLignes(() => supabase.from('matchs_equipe').select('*').in('educateur_id', educateurIds).order('date', { ascending: false }).order('id')),
      fetchToutesLignes(() => supabase.from('equipe_joueurs').select('id, prenom, nom, poste, educateur_id, club_categorie_id, joueur_id, created_at').in('educateur_id', educateurIds).order('created_at', { ascending: false }).order('id')),
    ])
    setMatchsClub(matchs || [])
    setJoueursClub(joueurs || [])
  }

  // Inventaire (Équipement + Matériel) — joueursClub n'a pas categorie/numero_maillot
  // (colonnes non chargées par chargerAccueilData), d'où une requête équipe_joueurs
  // dédiée ici avec toutes les colonnes utiles à l'affichage des tailles.
  const chargerInventaire = async (uid) => {
    const { data: educs } = await supabase.from('club_educateurs').select('educateur_id').eq('club_id', uid).eq('statut', 'accepte')
    const educateurIds = [...new Set((educs || []).map(e => e.educateur_id).filter(Boolean))]
    const [{ data: joueurs }, { data: champs }, { data: tailles }, { data: commandes }, { data: catalogue }, { data: masque }, { data: stock }, { data: distribution }, { data: packs }, { data: attributions }, { data: recuperations }] = await Promise.all([
      // Paginées : une ligne par joueur × champ (tailles) ou par article
      // remis, sur tout le club — au-delà de 1000, des joueurs perdaient
      // leurs tailles/attributions sans aucune erreur (cf. lib/supabasePagination).
      educateurIds.length ? fetchToutesLignes(() => supabase.from('equipe_joueurs').select('id, joueur_id, prenom, nom, poste, categorie, numero_maillot, educateur_id, club_categorie_id').in('educateur_id', educateurIds).order('nom').order('id')) : Promise.resolve({ data: [] }),
      supabase.from('equipement_champs').select('*').eq('club_id', uid).eq('actif', true).order('ordre'),
      fetchToutesLignes(() => supabase.from('equipement_tailles').select('*').eq('club_id', uid).order('id')),
      fetchToutesLignes(() => supabase.from('equipement_commandes').select('*').eq('club_id', uid).order('id')),
      supabase.from('materiel_catalogue').select('*').eq('actif', true).or(`club_id.is.null,club_id.eq.${uid}`).order('categorie').order('nom'),
      supabase.from('materiel_catalogue_masque').select('catalogue_id').eq('club_id', uid),
      supabase.from('materiel_stock').select('*').eq('club_id', uid),
      fetchToutesLignes(() => supabase.from('materiel_distribution').select('*').eq('club_id', uid).order('date_distribution', { ascending: false }).order('id')),
      supabase.from('equipement_packs').select('*').eq('club_id', uid).eq('actif', true).order('created_at'),
      fetchToutesLignes(() => supabase.from('equipement_attributions').select('*').eq('club_id', uid).order('id')),
      fetchToutesLignes(() => supabase.from('equipement_recuperations').select('*').eq('club_id', uid).order('valide_le', { ascending: false }).order('id')),
    ])
    setJoueursInventaire(joueurs || [])
    setEquipementChamps(champs || [])
    setEquipementTailles(tailles || [])
    setEquipementCommandes(commandes || [])
    setEquipementAttributions(attributions || [])
    setEquipementRecuperations(recuperations || [])
    // Articles globaux masqués par ce club (materiel_catalogue_masque) — retirés
    // ici une bonne fois pour toutes plutôt que filtrés à chaque endroit qui lit
    // materielCatalogue (stock, recherche de distribution, modale catalogue...).
    const idsMasques = new Set((masque || []).map(m => m.catalogue_id))
    setMaterielCatalogue((catalogue || []).filter(c => !idsMasques.has(c.id)))
    setMaterielStock(stock || [])
    setMaterielDistribution(distribution || [])
    setEquipementPacks(packs || [])
  }

  const ajouterChampEquipement = async () => {
    const nom = nouveauChamp.nom.trim()
    if (!nom) return
    const options = nouveauChamp.taille_unique ? [] : nouveauChamp.options.split(',').map(o => o.trim()).filter(Boolean)
    if (!nouveauChamp.taille_unique && options.length === 0) return
    await supabase.from('equipement_champs').insert({ club_id: clubId, nom, options, cible: nouveauChamp.cible, taille_unique: nouveauChamp.taille_unique, ordre: equipementChamps.length })
    setNouveauChamp({ nom: '', options: TAILLES_DISPONIBLES.join(', '), cible: 'les deux', taille_unique: false })
    setModaleChampOuverte(false)
    chargerInventaire(clubId)
  }

  // Packs configurables (equipement_packs) — regroupement nommé de champs déjà
  // créés, distinct des boutons ci-dessus qui créent les champs eux-mêmes.
  const ouvrirNouveauPack = () => {
    setPackEnEdition(null)
    setPackForm({ nom: '', cible: 'joueur', champs_ids: [], couleur: colors.accent.green, icone: '👕', categorie_age: 'adulte' })
    setNouveauChampNom('')
    setNouveauChampOptions(TAILLES_DISPONIBLES.join(', '))
    setNouveauChampTailleUnique(false)
    setModalPack(true)
  }
  const ouvrirEditionPack = (pack) => {
    setPackEnEdition(pack)
    setPackForm({ nom: pack.nom, cible: pack.cible, champs_ids: pack.champs_ids || [], couleur: pack.couleur, icone: pack.icone, categorie_age: pack.categorie_age || 'adulte' })
    setNouveauChampNom('')
    setNouveauChampOptions(TAILLES_DISPONIBLES.join(', '))
    setNouveauChampTailleUnique(false)
    setModalPack(true)
  }
  // Coche une suggestion (CHAMPS_SUGGERES) : rien n'est créé tant que le club
  // ne coche pas explicitement. Si un champ de même nom existe déjà pour ce
  // club, on ne le recrée pas — on bascule juste son inclusion dans le pack.
  const toggleChampSuggere = async (suggestion) => {
    const existant = equipementChamps.find(c => c.nom.trim().toLowerCase() === suggestion.nom.toLowerCase())
    if (existant) {
      setPackForm(p => ({ ...p, champs_ids: p.champs_ids.includes(existant.id) ? p.champs_ids.filter(id => id !== existant.id) : [...p.champs_ids, existant.id] }))
      return
    }
    const { taille_unique, options } = optionsPourSuggestion(suggestion, packForm.categorie_age)
    const { data: newChamp, error } = await supabase.from('equipement_champs').insert({
      club_id: clubId,
      nom: suggestion.nom,
      cible: suggestion.cible,
      options,
      taille_unique,
      ordre: equipementChamps.length,
      actif: true,
    }).select().single()
    if (!error && newChamp) {
      setEquipementChamps(prev => [...prev, newChamp])
      setPackForm(p => ({ ...p, champs_ids: [...p.champs_ids, newChamp.id] }))
    }
  }

  // Créer un champ à la volée depuis la modale pack, et l'ajouter directement
  // à la sélection en cours — évite l'aller-retour "fermer la modale pack →
  // créer le champ ailleurs → rouvrir la modale pack pour le cocher". Pas de
  // tailles par défaut imposées : chaque club définit ses propres champs et
  // ses propres options, rien de préréglé côté plateforme.
  const ajouterNouveauChamp = async () => {
    const options = nouveauChampTailleUnique ? [] : nouveauChampOptions.split(',').map(o => o.trim()).filter(Boolean)
    if (!nouveauChampNom.trim() || (!nouveauChampTailleUnique && options.length === 0)) return
    setCreationChampLoading(true)
    // equipement_champs.cible n'accepte que joueur/educateur/les deux — la
    // cible d'un pack peut être plus large (ex: 'dirigeant', une simple
    // étiquette), donc on retombe sur 'educateur' pour le champ créé dans ce cas.
    const cibleChamp = ['joueur', 'educateur', 'les deux'].includes(packForm.cible) ? packForm.cible : 'educateur'
    const { data: newChamp, error } = await supabase.from('equipement_champs').insert({
      club_id: clubId,
      nom: nouveauChampNom.trim(),
      cible: cibleChamp,
      options,
      taille_unique: nouveauChampTailleUnique,
      ordre: equipementChamps.length,
      actif: true,
    }).select().single()
    if (!error && newChamp) {
      setPackForm(p => ({ ...p, champs_ids: [...p.champs_ids, newChamp.id] }))
      setEquipementChamps(prev => [...prev, newChamp])
      setNouveauChampNom('')
      setNouveauChampOptions(TAILLES_DISPONIBLES.join(', '))
      setNouveauChampTailleUnique(false)
    }
    setCreationChampLoading(false)
  }
  const sauvegarderPack = async () => {
    if (!packForm.nom.trim() || packForm.champs_ids.length === 0) return
    if (packEnEdition) {
      await supabase.from('equipement_packs').update({ nom: packForm.nom.trim(), cible: packForm.cible, champs_ids: packForm.champs_ids, couleur: packForm.couleur, icone: packForm.icone, categorie_age: packForm.categorie_age }).eq('id', packEnEdition.id)
    } else {
      await supabase.from('equipement_packs').insert({ club_id: clubId, nom: packForm.nom.trim(), cible: packForm.cible, champs_ids: packForm.champs_ids, couleur: packForm.couleur, icone: packForm.icone, categorie_age: packForm.categorie_age })
    }
    setModalPack(false)
    chargerInventaire(clubId)
  }
  const supprimerPack = async (packId) => {
    await supabase.from('equipement_packs').delete().eq('id', packId)
    setModalPack(false)
    setPackMenuOuvert(null)
    chargerInventaire(clubId)
  }
  const supprimerPackDepuisMenu = (pack) => {
    setPackMenuOuvert(null)
    if (!confirm(`Supprimer le pack "${pack.nom}" ? Les champs qu'il contient ne seront pas supprimés.`)) return
    supprimerPack(pack.id)
  }

  const supprimerChampEquipement = async (champId) => {
    if (!confirm('Supprimer ce champ de taille ? Les tailles déjà renseignées pour ce champ seront perdues.')) return
    await supabase.from('equipement_champs').delete().eq('id', champId)
    chargerInventaire(clubId)
  }

  // Attribution d'un pack à une personne (joueur ou staff) — vue rapide côté
  // club, distincte des tailles précises que chacun déclare pour lui-même
  // depuis son propre dashboard (equipement_tailles, inchangée).
  const attribuerPack = async (userId, packId) => {
    if (!packId) {
      const { error } = await supabase.from('equipement_attributions').delete().eq('club_id', clubId).eq('user_id', userId)
      if (error) { alert('Erreur : ' + error.message); return }
      setEquipementAttributions(prev => prev.filter(a => a.user_id !== userId))
      return
    }
    const { data, error } = await supabase.from('equipement_attributions').upsert(
      { club_id: clubId, user_id: userId, pack_id: packId },
      { onConflict: 'club_id, user_id' }
    ).select().single()
    // Ne jamais mettre à jour l'état local sans confirmation d'écriture réelle
    // (l'ancien code le faisait même en cas d'échec — l'attribution semblait
    // fonctionner à l'écran, mais disparaissait au rechargement de la page
    // car rien n'avait été réellement enregistré).
    if (error) { alert('Erreur : ' + error.message); return }
    setEquipementAttributions(prev => {
      const idx = prev.findIndex(a => a.user_id === userId)
      if (idx === -1) return [...prev, data]
      const next = [...prev]
      next[idx] = data
      return next
    })
  }

  // Compose un texte lisible pour un ou deux créneaux horaires (horaires
  // coupés, ex : 8h-12h le matin et 14h-17h l'après-midi) — réutilisé pour le
  // message de notification par défaut, éditable ensuite.
  const formatCreneaux = (hd, hf, hd2, hf2) => {
    const creneaux = []
    if (hd && hf) creneaux.push(`de ${hd} à ${hf}`)
    if (hd2 && hf2) creneaux.push(`de ${hd2} à ${hf2}`)
    return creneaux.join(' et ')
  }

  const ouvrirPreparation = (personne) => {
    // Scopé aux champs du pack attribué à cette personne — sinon (pas encore
    // de pack attribué) on retombe sur tous les champs du club, comme avant.
    const packId = equipementAttributions.find(a => a.user_id === personne.id)?.pack_id
    const champsIds = packId ? equipementPacks.find(p => p.id === packId)?.champs_ids : null
    const champsPertinents = champsIds ? equipementChamps.filter(c => champsIds.includes(c.id)) : equipementChamps
    const items = champsPertinents.map(c => ({
      champ_id: c.id,
      champ_nom: c.nom,
      valeur: c.taille_unique ? 'Taille unique' : (equipementTailles.find(t => t.user_id === personne.id && t.champ_id === c.id)?.valeur || ''),
    }))
    const existante = equipementCommandes.find(c => c.destinataire_id === personne.id)
    const jours = existante?.jours || ''
    const heure_debut = existante?.heure_debut || ''
    const heure_fin = existante?.heure_fin || ''
    const heure_debut_2 = existante?.heure_debut_2 || ''
    const heure_fin_2 = existante?.heure_fin_2 || ''
    setModalePreparation({
      userId: personne.id,
      nom: personne.nom,
      type: personne.type,
      items,
      jours, heure_debut, heure_fin, heure_debut_2, heure_fin_2,
      creneauCoupe: !!(heure_debut_2 || heure_fin_2),
      // Composé à partir de jours/heures par défaut, mais librement modifiable
      // avant l'envoi — pas figé dans marquerEquipementPret.
      message: [jours, formatCreneaux(heure_debut, heure_fin, heure_debut_2, heure_fin_2)].filter(Boolean).join(' — ') || 'Passe le récupérer auprès du club.',
    })
  }

  const marquerEquipementPret = async () => {
    if (!modalePreparation) return
    const { userId, nom, type, items, jours, heure_debut, heure_fin, message, creneauCoupe } = modalePreparation
    const heure_debut_2 = creneauCoupe ? modalePreparation.heure_debut_2 : null
    const heure_fin_2 = creneauCoupe ? modalePreparation.heure_fin_2 : null
    // .select().single() : un simple .upsert() sans lecture du résultat ne
    // remonte aucune erreur si la policy RLS (inventaire_ecriture_commandes,
    // a_permission_inventaire) filtre la ligne — le popup se fermait et
    // l'inventaire se rechargeait comme si tout s'était bien passé, sans que
    // rien n'ait réellement été enregistré (même défaut déjà corrigé sur
    // marquerEquipementAttribue juste au-dessus).
    const { error } = await supabase.from('equipement_commandes').upsert({
      club_id: clubId,
      responsable_id: clubId,
      destinataire_id: userId,
      destinataire_nom: nom,
      items,
      statut: 'pret',
      jours, heure_debut, heure_fin, heure_debut_2, heure_fin_2,
    }, { onConflict: 'club_id, destinataire_id' }).select().single()
    if (error) { alert('Erreur : ' + error.message); return }
    await supabase.from('notifications').insert({
      user_id: userId,
      type: 'equipement_pret',
      titre: 'Ton équipement est prêt !',
      contenu: message?.trim() || 'Passe le récupérer auprès du club.',
      lien: type === 'educateur' ? '/educateur' : '/dashboard-joueur',
      lu: false,
    })
    setModalePreparation(null)
    chargerInventaire(clubId)
  }

  const marquerEquipementRecupere = async (commande) => {
    const maintenant = new Date().toISOString()
    await supabase.from('equipement_commandes').update({ statut: 'recupere', recupere_le: maintenant }).eq('id', commande.id)
    // Historique séparé (insert-only) : equipement_commandes est upserted par
    // personne, une prochaine préparation écraserait recupere_le sans laisser
    // de trace de cette remise — cf. supabase_equipement_historique_recuperation.sql.
    await supabase.from('equipement_recuperations').insert({
      club_id: clubId, destinataire_id: commande.destinataire_id,
      destinataire_nom: commande.destinataire_nom,
      valide_le: maintenant,
    })
    setEquipementCommandes(prev => prev.map(c => c.id === commande.id ? { ...c, statut: 'recupere', recupere_le: maintenant } : c))
  }

  const mettreAJourStockMateriel = async (catalogueId, quantite) => {
    await supabase.from('materiel_stock').upsert(
      { club_id: clubId, catalogue_id: catalogueId, quantite_totale: quantite, updated_at: new Date().toISOString() },
      { onConflict: 'club_id, catalogue_id' }
    )
    setMaterielStock(prev => {
      const idx = prev.findIndex(s => s.catalogue_id === catalogueId)
      if (idx === -1) return [...prev, { club_id: clubId, catalogue_id: catalogueId, quantite_totale: quantite }]
      const next = [...prev]
      next[idx] = { ...next[idx], quantite_totale: quantite }
      return next
    })
  }

  // Panier — plusieurs articles ajoutés avant une distribution unique, plutôt
  // qu'un aller-retour au formulaire par article. Toutes les lignes créées
  // partagent un lot_id commun pour pouvoir être affichées/validées/refusées
  // ensemble côté club et côté éducateur.
  const ajouterAuPanierMateriel = () => {
    const item = materielCatalogue.find(c => c.id === articleAjoutForm.catalogue_id)
    const quantite = Number(articleAjoutForm.quantite) || 1
    if (!item || quantite < 1) return
    setPanierMateriel(prev => {
      const existant = prev.find(p => p.catalogue_id === item.id)
      if (existant) return prev.map(p => p.catalogue_id === item.id ? { ...p, quantite: p.quantite + quantite } : p)
      return [...prev, { catalogue_id: item.id, nom: item.nom, categorie: item.categorie, unite: item.unite, quantite }]
    })
    setArticleAjoutForm({ catalogue_id: '', quantite: 1 })
    setRechercheArticle('')
  }

  const retirerDuPanierMateriel = (catalogueId) => {
    setPanierMateriel(prev => prev.filter(p => p.catalogue_id !== catalogueId))
  }

  const distribuerMateriel = async () => {
    const { educateur_id, equipe_nom, saison } = distributionForm
    if (!educateur_id || !saison.trim() || panierMateriel.length === 0) return
    const educ = educateursAffilies.find(e => e.educateur_id === educateur_id)
    const educateur_nom = `${educ?.educateur?.prenom || ''} ${educ?.educateur?.nom || ''}`.trim()
    const lot_id = crypto.randomUUID()
    const rows = panierMateriel.map(item => ({
      club_id: clubId,
      educateur_id,
      educateur_nom,
      equipe_nom: equipe_nom.trim() || null,
      catalogue_id: item.catalogue_id,
      nom_materiel: item.nom,
      categorie: item.categorie,
      quantite: item.quantite,
      saison: saison.trim(),
      statut: 'distribue',
      lot_id,
    }))
    await supabase.from('materiel_distribution').insert(rows)
    setPanierMateriel([])
    setDistributionForm({ educateur_id: '', equipe_nom: '', saison: '' })
    chargerInventaire(clubId)
  }

  // Ouvre la modale "Rendu" : une ligne par article du lot, cochée et à la
  // quantité distribuée par défaut (le club décoche/ajuste ce qui n'a pas
  // été physiquement rendu — matériel_distribution a déjà une ligne par
  // article, la granularité existe donc nativement, pas besoin d'une table
  // articles séparée).
  const ouvrirModaleRendu = (lot) => setModalRendu({
    cle: lot.cle,
    items: lot.items.map(it => ({ id: it.id, nom_materiel: it.nom_materiel, quantite: it.quantite, catalogue_id: it.catalogue_id, rendu: true, quantite_rendue: it.quantite })),
  })

  // Valide le rendu article par article : marque chaque ligne cochée comme
  // "remis" avec la quantité réellement rendue, et réintègre cette quantité
  // dans materiel_stock (le stock club existant, pas un système d'inventaire
  // saisonnier séparé). Les articles décochés restent "remise_demandee" —
  // le lot peut donc être rendu en plusieurs fois.
  const validerRendu = async () => {
    if (!modalRendu) return
    setSavingRendu(true)
    const maintenant = new Date().toISOString()
    const articlesRendus = modalRendu.items.filter(it => it.rendu)
    const stockCourant = {}
    materielStock.forEach(s => { stockCourant[s.catalogue_id] = s.quantite_totale })

    for (const item of articlesRendus) {
      const qteRendue = Math.min(Math.max(0, Number(item.quantite_rendue) || 0), item.quantite)
      const { error } = await supabase.from('materiel_distribution')
        .update({ statut: 'remis', date_remise: maintenant, quantite_rendue: qteRendue })
        .eq('id', item.id)
      if (error) { alert('Erreur : ' + error.message); setSavingRendu(false); return }

      if (item.catalogue_id && qteRendue > 0) {
        stockCourant[item.catalogue_id] = (stockCourant[item.catalogue_id] || 0) + qteRendue
        await mettreAJourStockMateriel(item.catalogue_id, stockCourant[item.catalogue_id])
      }
    }

    setSavingRendu(false)
    setModalRendu(null)
    chargerInventaire(clubId)
  }

  const refuserRemiseMateriel = async (dist) => {
    const query = supabase.from('materiel_distribution').update({ statut: 'distribue' })
    await (dist.lot_id ? query.eq('lot_id', dist.lot_id) : query.eq('id', dist.id))
    chargerInventaire(clubId)
  }

  // materiel_distribution a une ligne par article (pas de colonne articles en
  // JSON) — un lot regroupe plusieurs lignes via lot_id (cf. le groupement
  // dans le rendu ci-dessous). Modifier un lot = mettre à jour la quantité de
  // chaque ligne restante + supprimer les lignes retirées, jamais un UPDATE
  // unique sur une colonne "articles" qui n'existe pas.
  const ouvrirModaleDistrib = (lot) => setDistribModale({ cle: lot.cle, items: lot.items.map(it => ({ id: it.id, nom_materiel: it.nom_materiel, quantite: it.quantite })) })

  const modifierQuantiteDistribModale = (idx, quantite) => {
    setDistribModale(m => ({ ...m, items: m.items.map((it, i) => i === idx ? { ...it, quantite } : it) }))
  }

  const supprimerArticleDistribModale = (idx) => {
    setDistribModale(m => ({ ...m, items: m.items.filter((_, i) => i !== idx) }))
  }

  const sauvegarderDistribModale = async () => {
    if (!distribModale) return
    setSavingDistribModale(true)
    const idsRestants = distribModale.items.map(it => it.id)
    const idsOriginaux = (materielDistribution.filter(d => (d.lot_id || d.id) === distribModale.cle)).map(d => d.id)
    const idsSupprimes = idsOriginaux.filter(id => !idsRestants.includes(id))

    if (idsSupprimes.length > 0) {
      await supabase.from('materiel_distribution').delete().in('id', idsSupprimes)
    }
    await Promise.all(distribModale.items.map(it =>
      supabase.from('materiel_distribution').update({ quantite: Math.max(1, Number(it.quantite) || 1) }).eq('id', it.id)
    ))

    setSavingDistribModale(false)
    setDistribModale(null)
    chargerInventaire(clubId)
  }

  // Catalogue matériel — articles globaux (club_id NULL, en lecture seule)
  // et articles personnalisés par club (club_id = ce club, éditables).
  const ajouterArticleCatalogue = async () => {
    if (!nouvelArticleCatalogue.nom.trim() || !nouvelArticleCatalogue.categorie.trim()) return
    await supabase.from('materiel_catalogue').insert({
      categorie: nouvelArticleCatalogue.categorie.trim(),
      nom: nouvelArticleCatalogue.nom.trim(),
      unite: nouvelArticleCatalogue.unite.trim() || 'unité',
      club_id: clubId,
      actif: true,
    })
    setNouvelArticleCatalogue({ categorie: '', nom: '', unite: 'unité' })
    setCategorieEstNouvelle(false)
    chargerInventaire(clubId)
  }

  // Retirer un article : "actif: false" pour un article personnalisé de ce
  // club (sa propre ligne, sans impact ailleurs), ou une ligne de masquage
  // pour un article global (club_id NULL, partagé par tous les clubs — le
  // désactiver directement le masquerait pour tout le monde, pas seulement
  // ce club). Dans les deux cas la donnée reste intacte pour l'historique
  // des distributions déjà enregistrées.
  const retirerArticleCatalogue = async (item) => {
    if (item.club_id) {
      await supabase.from('materiel_catalogue').update({ actif: false }).eq('id', item.id).eq('club_id', clubId)
    } else {
      await supabase.from('materiel_catalogue_masque').insert({ club_id: clubId, catalogue_id: item.id })
    }
    chargerInventaire(clubId)
  }

  const generateCode = () => Math.random().toString(36).substring(2, 8).toUpperCase()

  const chargerCategories = async (uid) => {
    const { data } = await supabase
      .from('club_categories')
      .select('*, educateur:profiles_public!club_categories_educateur_id_fkey(prenom, nom)')
      .eq('club_id', uid)
      .order('nom')
    setCategories(data || [])
  }

  const chargerAvisClub = async (uid) => {
    const { data } = await supabase
      .from('avis')
      .select('*, auteur:profiles_public!avis_auteur_id_fkey(prenom, nom, plan)')
      .eq('cible_id', uid)
      .order('created_at', { ascending: false })
    setAvisRecus(data || [])
  }

  // Compteur de l'onglet Éducateurs : demandes des coachs à traiter (circuit saisons).
  const chargerNbDemandesSaison = async (uid) => {
    const { count } = await supabase.from('saison_demandes').select('id', { count: 'exact', head: true }).eq('club_id', uid).eq('statut', 'en_attente')
    setNbDemandesSaison(count || 0)
  }

  const chargerEducateurs = async (uid) => {
    const { data } = await supabase
      .from('club_educateurs')
      .select('*, educateur:educateur_id(prenom, nom, email, avatar_url)')
      .eq('club_id', uid)
      .order('created_at', { ascending: false })
    // Le téléphone vit sur profil_educateur (pas profiles, d'où le join
    // ci-dessus) : deuxième requête + fusion dans .educateur, pour que la
    // modale détail (educateurOrgDetail.educateur?.telephone) le lise pareil
    // que email/avatar_url sans changer sa structure.
    const educateurIds = [...new Set((data || []).map(e => e.educateur_id).filter(Boolean))]
    const { data: tels } = educateurIds.length
      ? await supabase.from('profil_educateur').select('user_id, telephone').in('user_id', educateurIds)
      : { data: [] }
    const telParId = {}
    tels?.forEach(t => { telParId[t.user_id] = t.telephone })
    const enrichi = (data || []).map(e => ({ ...e, educateur: e.educateur ? { ...e.educateur, telephone: telParId[e.educateur_id] || null } : e.educateur }))
    setEducateursAffilies(enrichi)
  }

  // Via RPC (pas de .update() direct) : profiles n'autorise en écriture que
  // le titulaire du compte, pas le club — club_modifier_educateur vérifie
  // elle-même l'affiliation acceptée avant de toucher prenom/nom + telephone.
  const sauvegarderModifEdu = async () => {
    if (!modalModifEdu) return
    setSavingModifEdu(true)
    const { error } = await supabase.rpc('club_modifier_educateur', {
      p_educateur_id: modalModifEdu.educateur_id,
      p_prenom: modalModifEdu.prenom.trim(),
      p_nom: modalModifEdu.nom.trim(),
      p_telephone: modalModifEdu.telephone?.trim() || null,
    })
    setSavingModifEdu(false)
    if (error) { alert('Erreur : ' + error.message); return }
    setModalModifEdu(null)
    await chargerEducateurs(clubId)
  }

  const sauvegarderDroitsEdu = async () => {
    if (!modalDroitsEdu) return
    setSavingDroitsEdu(true)
    const { error } = await supabase.from('club_educateurs').update({
      peut_editer_projet_sportif: modalDroitsEdu.peut_editer_projet_sportif,
      peut_editer_planification: modalDroitsEdu.peut_editer_planification,
    }).eq('id', modalDroitsEdu.id)
    setSavingDroitsEdu(false)
    if (error) { alert('Erreur : ' + error.message); return }
    setModalDroitsEdu(null)
    await chargerEducateurs(clubId)
  }

  // ── Budget ──
  const chargerBudget = async (uid) => {
    const { data } = await supabase
      .from('budget_club')
      .select('*')
      .eq('club_id', uid)
      .order('date', { ascending: false })
    setBudgetEntries(data || [])
  }

  const ajouterEntreeBudget = async () => {
    if (!budgetForm.libelle.trim() || !budgetForm.montant || !budgetForm.categorie) return
    setBudgetSaving(true)
    const { error } = await supabase.from('budget_club').insert({
      club_id: clubId,
      type: budgetForm.type,
      categorie: budgetForm.categorie,
      libelle: budgetForm.libelle.trim(),
      montant: parseFloat(budgetForm.montant),
      date: budgetForm.date,
      note: budgetForm.note.trim() || null,
    })
    if (!error) {
      await chargerBudget(clubId)
      setBudgetForm({ type: 'depense', categorie: '', libelle: '', montant: '', date: new Date().toISOString().split('T')[0], note: '' })
      setBudgetFormOuvert(false)
    }
    setBudgetSaving(false)
  }

  const supprimerEntreeBudget = async (id) => {
    if (!confirm('Supprimer cette entrée ?')) return
    await supabase.from('budget_club').delete().eq('id', id)
    await chargerBudget(clubId)
  }

  // ── Événements club ──────────────────────────────────────────────────────────
  const chargerEvenements = async (uid) => {
    const { data } = await supabase.from('evenements_club').select('*').eq('club_id', uid).order('date')
    setEvenementsClub(data || [])
  }

  const ouvrirNouvelEvenement = () => {
    setEditingEvenementId(null)
    setEvenementForm({ titre: '', date: '', heure: '', lieu: '', type: 'autre', description: '', participants: [], ressources_materielles: [], missions: [], referents: [], visible_educateurs: true, visible_joueurs: false, recurrent: false, frequence: 'hebdomadaire', sur_planning: true })
    setShowEvenementForm(true)
  }

  const ouvrirEditionEvenement = (ev) => {
    setEditingEvenementId(ev.id)
    setEvenementForm({ titre: ev.titre || '', date: ev.date || '', heure: ev.heure || '', lieu: ev.lieu || '', type: ev.type || 'autre', description: ev.description || '', participants: ev.participants || [], ressources_materielles: ev.ressources_materielles || [], missions: ev.missions || [], referents: ev.referents || [], visible_educateurs: ev.visible_educateurs ?? true, visible_joueurs: ev.visible_joueurs ?? false, recurrent: ev.recurrent ?? false, frequence: ev.frequence || 'hebdomadaire', sur_planning: ev.sur_planning ?? true })
    setShowEvenementForm(true)
  }

  const ajouterParticipant = () => {
    const nom = `${saisieParticipant.prenom} ${saisieParticipant.nom}`.trim()
    if (!nom) return
    setEvenementForm(f => {
      if (f.participants.some(p => p.nom.toLowerCase() === nom.toLowerCase())) return f
      return { ...f, participants: [...f.participants, { id: crypto.randomUUID(), nom }] }
    })
    setSaisieParticipant({ prenom: '', nom: '' })
  }
  const retirerParticipant = (id) => {
    setEvenementForm(f => ({ ...f, participants: f.participants.filter(p => p.id !== id) }))
  }

  const ajouterReferent = () => {
    const nom = `${saisieReferent.prenom} ${saisieReferent.nom}`.trim()
    if (!nom) return
    setEvenementForm(f => {
      if (f.referents.some(r => r.nom.toLowerCase() === nom.toLowerCase())) return f
      return { ...f, referents: [...f.referents, { id: crypto.randomUUID(), nom }] }
    })
    setSaisieReferent({ prenom: '', nom: '' })
  }
  const retirerReferent = (id) => {
    setEvenementForm(f => ({ ...f, referents: f.referents.filter(r => r.id !== id) }))
  }

  // ── Ressources matérielles d'un événement ──
  const ajouterRessource = () => {
    setEvenementForm(f => ({ ...f, ressources_materielles: [...f.ressources_materielles, { item: '', quantite: 1 }] }))
  }
  const modifierRessource = (index, champ, valeur) => {
    setEvenementForm(f => ({ ...f, ressources_materielles: f.ressources_materielles.map((r, i) => i === index ? { ...r, [champ]: valeur } : r) }))
  }
  const supprimerRessource = (index) => {
    setEvenementForm(f => ({ ...f, ressources_materielles: f.ressources_materielles.filter((_, i) => i !== index) }))
  }

  // ── Missions d'un événement — responsable_id/responsable_nom, même
  // convention que projetForm (responsable de projet), pas "référent". ──
  const ajouterMission = () => {
    setEvenementForm(f => ({ ...f, missions: [...f.missions, { id: crypto.randomUUID(), titre: '', responsable_id: '', responsable_nom: '', participants: [], objectif: '', comment: '' }] }))
  }
  const modifierMission = (id, champ, valeur) => {
    setEvenementForm(f => ({ ...f, missions: f.missions.map(m => m.id === id ? { ...m, [champ]: valeur } : m) }))
  }
  const supprimerMission = (id) => {
    setEvenementForm(f => ({ ...f, missions: f.missions.filter(m => m.id !== id) }))
  }
  // Saisie libre (plus de sélection dans tousParticipants, cf. note plus haut) :
  // responsable_id n'a plus de sens (aucun profil réel n'est lié), seul
  // responsable_nom est renseigné.
  const validerResponsableMission = (missionId) => {
    const s = saisieResponsableMission[missionId] || {}
    const nom = `${s.prenom || ''} ${s.nom || ''}`.trim()
    if (!nom) return
    setEvenementForm(f => ({ ...f, missions: f.missions.map(m => m.id === missionId ? { ...m, responsable_id: null, responsable_nom: nom } : m) }))
    setSaisieResponsableMission(prev => ({ ...prev, [missionId]: { prenom: '', nom: '' } }))
  }
  const effacerResponsableMission = (missionId) => {
    setEvenementForm(f => ({ ...f, missions: f.missions.map(m => m.id === missionId ? { ...m, responsable_id: null, responsable_nom: '' } : m) }))
  }
  const ajouterParticipantMission = (missionId) => {
    const s = saisieParticipantMission[missionId] || {}
    const nom = `${s.prenom || ''} ${s.nom || ''}`.trim()
    if (!nom) return
    setEvenementForm(f => ({
      ...f,
      missions: f.missions.map(m => {
        if (m.id !== missionId) return m
        if (m.participants.some(p => p.nom.toLowerCase() === nom.toLowerCase())) return m
        return { ...m, participants: [...m.participants, { id: crypto.randomUUID(), nom }] }
      }),
    }))
    setSaisieParticipantMission(prev => ({ ...prev, [missionId]: { prenom: '', nom: '' } }))
  }
  const retirerParticipantMission = (missionId, participantId) => {
    setEvenementForm(f => ({ ...f, missions: f.missions.map(m => m.id === missionId ? { ...m, participants: m.participants.filter(p => p.id !== participantId) } : m) }))
  }

  const sauvegarderEvenement = async () => {
    if (!evenementForm.titre.trim() || !evenementForm.date) return
    const payload = {
      club_id: clubId,
      titre: evenementForm.titre.trim(),
      date: evenementForm.date,
      heure: evenementForm.heure || null,
      lieu: evenementForm.lieu.trim() || null,
      type: evenementForm.type,
      description: evenementForm.description.trim() || null,
      participants: evenementForm.participants,
      referents: evenementForm.referents,
      ressources_materielles: evenementForm.ressources_materielles,
      missions: evenementForm.missions,
      visible_educateurs: evenementForm.visible_educateurs,
      visible_joueurs: evenementForm.visible_joueurs,
      recurrent: evenementForm.recurrent,
      frequence: evenementForm.recurrent ? evenementForm.frequence : null,
      sur_planning: evenementForm.sur_planning,
    }
    // Optimistic : formulaire fermé tout de suite, réouvert avec la saisie
    // intacte en cas d'erreur.
    const idEnEdition = editingEvenementId
    const snapshot = { ...evenementForm }
    setSavingEvenement(true)
    setShowEvenementForm(false)
    setEditingEvenementId(null)
    const { error } = idEnEdition
      ? await supabase.from('evenements_club').update(payload).eq('id', idEnEdition)
      : await supabase.from('evenements_club').insert(payload)
    setSavingEvenement(false)
    if (error) {
      alert('Erreur : ' + error.message)
      setEvenementForm(snapshot)
      setEditingEvenementId(idEnEdition)
      setShowEvenementForm(true)
      return
    }
    await chargerEvenements(clubId)
  }

  const supprimerEvenement = async (id) => {
    if (!confirm("Supprimer cet événement ?")) return
    await supabase.from('evenements_club').delete().eq('id', id)
    await chargerEvenements(clubId)
  }

  // Export PDF d'un événement complet (infos, référents, participants,
  // ressources, missions) — même approche que Deplacements.jsx
  // (exporterPlanningPDF) : import dynamique de jsPDF, positionnement
  // manuel du texte avec vérification de saut de page, pas d'autoTable.
  const exporterEvenementPDF = async (ev) => {
    setExportingPdfId(ev.id)
    try {
      const { jsPDF } = await import('jspdf')
      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
      const margin = 14
      const largeurPage = doc.internal.pageSize.getWidth()
      const hauteurPage = doc.internal.pageSize.getHeight()
      const NOIR = [30, 30, 30]
      const GRIS = [110, 110, 110]
      const VERT = [22, 101, 52]
      let y = 18

      const sautDePage = (marge = 20) => { if (y > hauteurPage - marge) { doc.addPage(); y = 18 } }
      const titreSection = (texte) => {
        sautDePage(30)
        doc.setFontSize(12)
        doc.setFont('helvetica', 'bold')
        doc.setTextColor(...NOIR)
        doc.text(texte, margin, y)
        y += 5
        doc.setDrawColor(210, 210, 210)
        doc.line(margin, y, largeurPage - margin, y)
        y += 6
      }
      const ligne = (texte, { gras = false, couleur = NOIR, taille = 10, indent = 0 } = {}) => {
        sautDePage(18)
        doc.setFontSize(taille)
        doc.setFont('helvetica', gras ? 'bold' : 'normal')
        doc.setTextColor(...couleur)
        const largeurUtile = largeurPage - margin * 2 - indent
        const lignes = doc.splitTextToSize(texte, largeurUtile)
        lignes.forEach(l => { sautDePage(18); doc.text(l, margin + indent, y); y += 5 })
      }

      const info = TYPE_EVENEMENT_INFO(ev.type)
      doc.setFontSize(17)
      doc.setFont('helvetica', 'bold')
      doc.setTextColor(...NOIR)
      doc.text(ev.titre || 'Événement', margin, y)
      y += 7

      doc.setFontSize(10)
      doc.setFont('helvetica', 'normal')
      doc.setTextColor(...GRIS)
      const dateLabel = ev.date ? new Date(`${ev.date}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : ''
      doc.text(`${info.emoji} ${info.label}  ·  ${dateLabel}${ev.heure ? `  ·  ${ev.heure.slice(0, 5)}` : ''}${ev.lieu ? `  ·  ${ev.lieu}` : ''}`, margin, y)
      y += 10

      if (ev.description) { titreSection('Description'); ligne(ev.description); y += 4 }

      if (ev.referents?.length > 0) {
        titreSection('Référents')
        ev.referents.forEach(r => ligne(`⭐ ${r.nom}`))
        y += 4
      }

      if (ev.participants?.length > 0) {
        titreSection(`Participants invités (${ev.participants.length})`)
        ligne(ev.participants.map(p => p.nom).join(', '))
        y += 4
      }

      if (ev.ressources_materielles?.length > 0) {
        titreSection('Ressources matérielles')
        ev.ressources_materielles.forEach(r => ligne(`•  ${r.quantite}× ${r.item}`))
        y += 4
      }

      if (ev.missions?.length > 0) {
        titreSection(`Missions (${ev.missions.length})`)
        ev.missions.forEach(m => {
          sautDePage(30)
          ligne(m.titre || 'Mission', { gras: true, taille: 11 })
          if (m.responsable_nom) ligne(`Responsable : ${m.responsable_nom}`, { couleur: VERT, indent: 3 })
          if (m.participants?.length > 0) ligne(`Participants : ${m.participants.map(p => p.nom).join(', ')}`, { couleur: GRIS, indent: 3 })
          if (m.objectif) ligne(`Objectif : ${m.objectif}`, { indent: 3 })
          if (m.comment) ligne(`Comment : ${m.comment}`, { indent: 3 })
          y += 3
        })
      }

      doc.save(`evenement-${(ev.titre || 'sans-titre').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.pdf`)
    } finally {
      setExportingPdfId(null)
    }
  }

  // ── Projets club ─────────────────────────────────────────────────────────────
  // Étapes → Missions → Actions chargées d'un coup en imbriqué (même
  // convention que l'ancien taches_projet(*)) : ProjetDetail n'a plus besoin
  // de son propre fetch, et la carte Kanban peut calculer son % d'avancement
  // à partir de ces mêmes données (cf. calculerAvancementProjet).
  const chargerProjets = async (uid) => {
    const { data } = await supabase.from('projets_club')
      .select('*, projet_etapes(*, etape_missions(*, mission_actions(*))), projet_budget(*)')
      .eq('club_id', uid).order('created_at', { ascending: false })
    setProjetsClub(data || [])
  }

  const ouvrirNouveauProjet = () => {
    setEditingProjetId(null)
    setProjetForm({ nom: '', description: '', objectif: '', date_debut: '', date_fin: '', responsable_id: '', responsable_nom: '', statut: 'en_attente', referents: [] })
    setShowProjetForm(true)
  }

  const ouvrirEditionProjet = (p) => {
    setEditingProjetId(p.id)
    setProjetForm({ nom: p.nom || '', description: p.description || '', objectif: p.objectif || '', date_debut: p.date_debut || '', date_fin: p.date_fin || '', responsable_id: p.responsable_id || '', responsable_nom: p.responsable_nom || '', statut: p.statut || 'en_attente', referents: p.referents || [] })
    setShowProjetForm(true)
  }

  const ajouterReferentProjet = () => {
    const nom = `${saisieReferentProjet.prenom} ${saisieReferentProjet.nom}`.trim()
    if (!nom) return
    setProjetForm(f => {
      if (f.referents.some(r => r.nom.toLowerCase() === nom.toLowerCase())) return f
      return { ...f, referents: [...f.referents, { id: crypto.randomUUID(), nom }] }
    })
    setSaisieReferentProjet({ prenom: '', nom: '' })
  }
  const retirerReferentProjet = (id) => {
    setProjetForm(f => ({ ...f, referents: f.referents.filter(r => r.id !== id) }))
  }

  const sauvegarderProjet = async () => {
    if (!projetForm.nom.trim()) return
    const payload = {
      club_id: clubId,
      nom: projetForm.nom.trim(),
      description: projetForm.description.trim() || null,
      objectif: projetForm.objectif.trim() || null,
      date_debut: projetForm.date_debut || null,
      date_fin: projetForm.date_fin || null,
      responsable_id: projetForm.responsable_id || null,
      responsable_nom: projetForm.responsable_nom || null,
      statut: projetForm.statut,
      referents: projetForm.referents,
    }
    // Optimistic : formulaire fermé tout de suite, réouvert avec la saisie
    // intacte en cas d'erreur.
    const idEnEdition = editingProjetId
    const snapshot = { ...projetForm }
    setSavingProjet(true)
    setShowProjetForm(false)
    setEditingProjetId(null)
    const { error } = idEnEdition
      ? await supabase.from('projets_club').update(payload).eq('id', idEnEdition)
      : await supabase.from('projets_club').insert(payload)
    setSavingProjet(false)
    if (error) {
      alert('Erreur : ' + error.message)
      setProjetForm(snapshot)
      setEditingProjetId(idEnEdition)
      setShowProjetForm(true)
      return
    }
    await chargerProjets(clubId)
  }

  const changerStatutProjet = async (id, statut) => {
    // Optimistic : le statut change dans la liste locale tout de suite.
    const avant = projetsClub.find(p => p.id === id)?.statut
    setProjetsClub(prev => prev.map(p => (p.id === id ? { ...p, statut } : p)))
    const { error } = await supabase.from('projets_club').update({ statut }).eq('id', id)
    if (error) {
      setProjetsClub(prev => prev.map(p => (p.id === id ? { ...p, statut: avant } : p)))
      alert('Erreur : ' + error.message)
    }
  }

  const supprimerProjet = async (id) => {
    if (!confirm('Supprimer ce projet et toutes ses tâches ?')) return
    await supabase.from('projets_club').delete().eq('id', id)
    await chargerProjets(clubId)
  }

  // Export PDF d'un projet — même construction que exporterEvenementPDF.
  const exporterProjetPDF = async (p) => {
    setExportingPdfId(p.id)
    try {
      const { jsPDF } = await import('jspdf')
      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
      const margin = 14
      const largeurPage = doc.internal.pageSize.getWidth()
      const hauteurPage = doc.internal.pageSize.getHeight()
      const NOIR = [30, 30, 30]
      const GRIS = [110, 110, 110]
      let y = 18

      const sautDePage = (marge = 20) => { if (y > hauteurPage - marge) { doc.addPage(); y = 18 } }
      const titreSection = (texte) => {
        sautDePage(30)
        doc.setFontSize(12)
        doc.setFont('helvetica', 'bold')
        doc.setTextColor(...NOIR)
        doc.text(texte, margin, y)
        y += 5
        doc.setDrawColor(210, 210, 210)
        doc.line(margin, y, largeurPage - margin, y)
        y += 6
      }
      const ligne = (texte, { couleur = NOIR, taille = 10, indent = 0 } = {}) => {
        sautDePage(18)
        doc.setFontSize(taille)
        doc.setFont('helvetica', 'normal')
        doc.setTextColor(...couleur)
        const lignes = doc.splitTextToSize(texte, largeurPage - margin * 2 - indent)
        lignes.forEach(l => { sautDePage(18); doc.text(l, margin + indent, y); y += 5 })
      }

      doc.setFontSize(17)
      doc.setFont('helvetica', 'bold')
      doc.setTextColor(...NOIR)
      doc.text(p.nom || 'Projet', margin, y)
      y += 7

      doc.setFontSize(10)
      doc.setFont('helvetica', 'normal')
      doc.setTextColor(...GRIS)
      const statutLabel = STATUTS_PROJET.find(s => s.val === p.statut)?.label || p.statut
      const dates = (p.date_debut || p.date_fin)
        ? `${p.date_debut ? new Date(`${p.date_debut}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : '?'} → ${p.date_fin ? new Date(`${p.date_fin}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : '?'}`
        : null
      doc.text([statutLabel, dates].filter(Boolean).join('  ·  '), margin, y)
      y += 10

      if (p.description) { titreSection('Description'); ligne(p.description); y += 4 }

      if (p.responsable_nom) { titreSection('Responsable'); ligne(`👤 ${p.responsable_nom}`); y += 4 }

      if (p.referents?.length > 0) {
        titreSection('Référents')
        p.referents.forEach(r => ligne(`⭐ ${r.nom}`))
        y += 4
      }

      const etapes = [...(p.projet_etapes || [])].sort((a, b) => a.ordre - b.ordre)
      etapes.forEach(etape => {
        const missions = [...(etape.etape_missions || [])].sort((a, b) => a.ordre - b.ordre)
        if (missions.length === 0) return
        titreSection(`Étape — ${etape.titre}`)
        missions.forEach(mission => {
          ligne(mission.titre, { taille: 11 })
          const actions = [...(mission.mission_actions || [])].sort((a, b) => a.ordre - b.ordre)
          actions.forEach(a => ligne(`${a.fait ? '☑' : '☐'}  ${a.quoi}`, { couleur: a.fait ? GRIS : NOIR, indent: 4 }))
        })
        y += 4
      })

      doc.save(`projet-${(p.nom || 'sans-nom').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.pdf`)
    } finally {
      setExportingPdfId(null)
    }
  }

  // % d'avancement du projet = actions cochées / total des actions, toutes
  // missions et étapes confondues — remonte ensuite au niveau étape et
  // mission dans ProjetDetail avec le même calcul restreint à leur portée.
  const calculerAvancementProjet = (p) => {
    const actions = (p.projet_etapes || []).flatMap(e => (e.etape_missions || []).flatMap(m => m.mission_actions || []))
    if (actions.length === 0) return 0
    return Math.round((actions.filter(a => a.fait).length / actions.length) * 100)
  }

  const chargerSeancesRecues = async (uid) => {
    // Colonnes explicites plutôt que '*' : fiche_seance (JSON complet de la
    // séance, potentiellement volumineux) n'est lu nulle part dans cet écran
    // — seule la liste (theme/date/statut/saison/video_url + nom éducateur +
    // note d'évaluation) est affichée. .limit() en filet de sécurité, pas un
    // vrai plafond métier (cf. audit perf 2026-10-27).
    const { data } = await supabase
      .from('seances_uploadees')
      .select('id, theme, date_seance, statut, saison, video_url, created_at, educateur_id, club_id, educateur:profiles_public!seances_uploadees_educateur_id_fkey(prenom, nom), evaluation:evaluations_seance(*)')
      .eq('club_id', uid)
      .order('created_at', { ascending: false })
      .limit(200)
    setSeancesRecues(data || [])
  }

  // ── Staff du club ──
  // Lu par la fonction annuaire (secu_staff_annuaire) : club et staff du club
  // seulement, sans email ni téléphone des collègues (PLAN-securite-novembre,
  // bloc 4). Même forme qu'avant ({ id, user_id, role, membre: { prenom, nom } })
  // pour ne rien changer aux écrans qui s'en servent.
  const chargerStaff = async (uid) => {
    const { data, error } = await supabase.rpc('secu_staff_annuaire', { p_club_id: uid })
    if (error) { console.error('Staff du club :', error.message); setStaffMembers([]); return }
    setStaffMembers((data || []).map(({ prenom, nom, ...ligne }) => ({ ...ligne, membre: { prenom, nom } })))
  }

  const chargerRolePermissions = async (uid) => {
    const { data } = await supabase
      .from('role_permissions')
      .select('role, section, can_view, can_edit')
      .eq('club_id', uid)
    setRolePermissions(data || [])
  }

  const chargerRoleCategoriesAccess = async (uid) => {
    const { data } = await supabase
      .from('role_categories_access')
      .select('role, categories, acces_complet')
      .eq('club_id', uid)
    setRoleCategoriesAccess(data || [])
  }

  // Sauvegarde toute la matrice en une fois (upsert ligne par ligne, clé (club_id, role, section)),
  // et si fourni, la config d'accès par catégorie (clé (club_id, role)) en une seconde passe.
  // Le président n'a jamais de ligne : il garde tout, en dur, quoi qu'il arrive (cf. canViewSection).
  // Rend true si la base a tout enregistré, false sinon (l'état local est alors restauré).
  const sauvegarderPermissions = async (matrice, catMatrice) => {
    if (!clubId) return false
    const rows = []
    for (const role of Object.keys(matrice)) {
      if (role === 'president') continue
      for (const section of Object.keys(matrice[role])) {
        rows.push({ club_id: clubId, role, section, can_view: matrice[role][section].can_view, can_edit: matrice[role][section].can_edit })
      }
    }
    const catRows = catMatrice ? Object.keys(catMatrice).map(role => ({
      club_id: clubId, role, acces_complet: catMatrice[role].acces_complet, categories: catMatrice[role].categories,
    })) : []
    // Optimistic : on connaît déjà exactement ce que seront les matrices, donc
    // l'état local se met à jour tout de suite, sans attendre la réponse Supabase.
    const avant = rolePermissions
    const avantCat = roleCategoriesAccess
    setRolePermissions(rows)
    if (catMatrice) setRoleCategoriesAccess(catRows)
    setSavingPermissions(true)
    const [{ error }, { error: errorCat }] = await Promise.all([
      supabase.from('role_permissions').upsert(rows, { onConflict: 'club_id,role,section' }),
      catMatrice ? supabase.from('role_categories_access').upsert(catRows, { onConflict: 'club_id,role' }) : Promise.resolve({ error: null }),
    ])
    setSavingPermissions(false)
    if (error || errorCat) {
      alert('Erreur : ' + (error?.message || errorCat?.message))
      setRolePermissions(avant)
      setRoleCategoriesAccess(avantCat)
      return false
    }
    return true
  }

  const rechercherUtilisateurs = async (query) => {
    setSearchStaff(query)
    if (query.length < 2) { setResultatsStaff([]); return }
    // rechercher_utilisateurs_staff : nom/prénom, ou email EXACT — l'email
    // des autres comptes n'est ni lisible ni renvoyé (policy profiles).
    const { data } = await supabase.rpc('rechercher_utilisateurs_staff', { p_recherche: query })
    setResultatsStaff(data || [])
  }

  const ajouterStaff = async (userId) => {
    setAddingStaffId(userId)
    const dejaMembre = staffMembers.some(m => m.user_id === userId)
    if (!dejaMembre) {
      await supabase.from('staff_club').insert({ club_id: clubId, user_id: userId, role: roleAAssigner })
      await chargerStaff(clubId)
    }
    setSearchStaff('')
    setResultatsStaff([])
    setAddingStaffId(null)
  }

  const inviterStaff = async () => {
    if (!inviteEmail.trim()) return
    setInvitingStaff(true)
    setInviteMessage(null)
    const { data, error } = await supabase.functions.invoke('inviter-staff', {
      body: { email: inviteEmail.trim(), role: roleAAssigner, clubId, clubNom: club?.club || '' },
    })
    setInvitingStaff(false)
    if (error || data?.error) {
      setInviteMessage({ type: 'erreur', texte: error?.message || data?.error })
      return
    }
    setInviteMessage({ type: 'ok', texte: `${t('club_invitation_envoyee', lang)} ${inviteEmail}` })
    setInviteEmail('')
  }

  const modifierRoleStaff = async (staffId, role) => {
    await supabase.from('staff_club').update({ role }).eq('id', staffId)
    setStaffMembers(prev => prev.map(m => (m.id === staffId ? { ...m, role } : m)))
  }

  const retirerStaff = async (staffId) => {
    if (!confirm('Retirer ce membre du staff ?')) return
    await supabase.from('staff_club').delete().eq('id', staffId)
    setStaffMembers(prev => prev.filter(m => m.id !== staffId))
  }

  // ── Organigramme du club (annuaire de contacts) ──
  const chargerOrganigramme = async (uid) => {
    const { data } = await supabase
      .from('organigramme_club')
      .select('*')
      .eq('club_id', uid)
      .order('ordre', { ascending: true })
    setOrganigramme(data || [])
  }

  // Parents des joueurs du club (profil_parent) — pas de club_id sur cette
  // table, la RLS club_lit_profils_parents scope déjà le résultat aux
  // joueurs affiliés à l'un des éducateurs de CE club (club_educateurs/
  // staff_club), donc aucun filtre supplémentaire nécessaire ici. Jointure
  // manuelle en 2 requêtes plutôt que joueur:joueur_id(...) : profil_parent
  // référence auth.users(id), pas profiles(id), l'alias d'embed PostgREST
  // n'est pas garanti de résoudre vers profiles dans ce cas.
  const chargerParentsClub = async () => {
    const { data: parents } = await fetchToutesLignes(() => supabase.from('profil_parent').select('*').eq('profil_complet', true).order('id'))
    if (!parents?.length) { setParentsClub([]); return }
    const joueurIds = [...new Set(parents.map(p => p.joueur_id))]
    const { data: joueurs } = await fetchToutesLignesIn(joueurIds, ids => supabase.from('profiles_public').select('id, prenom, nom, categorie, niveau_equipe, club').in('id', ids).order('id'))
    const joueurMap = {}
    joueurs?.forEach(j => { joueurMap[j.id] = j })
    setParentsClub(parents.map(p => ({ ...p, joueur: joueurMap[p.joueur_id] })))
  }

  const ouvrirModalOrganigramme = (membre) => {
    setMembreOrganigrammeEdite(membre)
    if (membre) {
      setFormOrganigramme({ prenom: membre.prenom || '', nom: membre.nom || '', role: membre.role || '', telephone: membre.telephone || '', email: membre.email || '', ordre: membre.ordre || 0, departement: membre.departement || 'Autre', superieur: membre.superieur || '' })
    } else {
      setFormOrganigramme({ prenom: '', nom: '', role: '', telephone: '', email: '', ordre: 0, departement: 'Autre', superieur: '' })
    }
    setModalOrganigramme(true)
  }

  const sauvegarderMembreOrganigramme = async () => {
    const role = formOrganigramme.role.trim()
    if (!role || !formOrganigramme.prenom.trim()) return
    const payload = { ...formOrganigramme, role, club_id: clubId, ordre: Number(formOrganigramme.ordre) || 0 }
    // Optimistic : la modale se ferme tout de suite sans attendre la réponse
    // Supabase. Erreur → réouverte avec la saisie intacte (aucune vérification
    // d'erreur n'existait avant, on en ajoute a minima).
    const membreSnapshot = membreOrganigrammeEdite
    const formSnapshot = { ...formOrganigramme }
    setSavingOrganigramme(true)
    setModalOrganigramme(false)
    let error
    if (membreSnapshot) {
      ;({ error } = await supabase.from('organigramme_club').update(payload).eq('id', membreSnapshot.id))
    } else {
      ;({ error } = await supabase.from('organigramme_club').insert(payload))
    }
    setSavingOrganigramme(false)
    if (error) {
      alert('Erreur : ' + error.message)
      setFormOrganigramme(formSnapshot)
      setMembreOrganigrammeEdite(membreSnapshot)
      setModalOrganigramme(true)
      return
    }
    await chargerOrganigramme(clubId)
  }

  const supprimerMembreOrganigramme = async (id) => {
    if (!confirm('Supprimer ce membre de l\'organigramme ?')) return
    await supabase.from('organigramme_club').delete().eq('id', id)
    setOrganigramme(prev => prev.filter(m => m.id !== id))
  }

  const toggleOrgNode = (key) => {
    setOrgExpandedNodes(prev => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  const telechargerTemplateOrganigramme = async () => {
    const XLSX = await import('xlsx')
    const wb = XLSX.utils.book_new()
    const ws = XLSX.utils.aoa_to_sheet([
      ['Nom', 'Prénom', 'Rôle', 'Département', 'Supérieur (Nom Prénom)', 'Email', 'Téléphone'],
      ['Dupont', 'Jean', 'Président', 'Direction', '', 'president@club.fr', '06 00 00 00 00'],
      ['Martin', 'Pierre', 'Directeur Sportif', 'Sportif', 'Dupont Jean', 'sport@club.fr', ''],
      ['Bernard', 'Sophie', 'Secrétaire', 'Administration', 'Dupont Jean', '', ''],
      ['Leclerc', 'Marc', 'Éducateur U17', 'Sportif', 'Martin Pierre', '', ''],
    ])
    ws['!cols'] = [{ wch: 14 }, { wch: 12 }, { wch: 22 }, { wch: 18 }, { wch: 22 }, { wch: 24 }, { wch: 14 }]
    XLSX.utils.book_append_sheet(wb, ws, 'Organigramme')
    XLSX.writeFile(wb, 'template_organigramme.xlsx')
  }

  // Remplace tout l'organigramme du club par le contenu du fichier — cohérent avec
  // l'usage attendu (réimporter après mise à jour du fichier source), signalé à
  // l'utilisateur dans le panneau d'import.
  const importerOrganigrammeExcel = async (e) => {
    const file = e.target.files[0]
    if (!file || !clubId) return
    setOrgImportLoading(true)
    try {
      const XLSX = await import('xlsx')
      const buffer = await file.arrayBuffer()
      const wb = XLSX.read(buffer)
      const ws = wb.Sheets[wb.SheetNames[0]]
      const rows = XLSX.utils.sheet_to_json(ws, { defval: '' })
      const membres = rows.map((row, i) => ({
        club_id: clubId,
        nom: String(row['Nom'] || '').trim(),
        prenom: String(row['Prénom'] || '').trim(),
        role: String(row['Rôle'] || '').trim() || 'Autre',
        departement: String(row['Département'] || 'Autre').trim() || 'Autre',
        superieur: String(row['Supérieur (Nom Prénom)'] || '').trim(),
        email: String(row['Email'] || '').trim(),
        telephone: String(row['Téléphone'] || '').trim(),
        ordre: i,
      })).filter(m => m.nom && m.role)
      if (membres.length === 0) throw new Error('Aucune ligne valide trouvée (Nom et Rôle sont obligatoires).')

      await supabase.from('organigramme_club').delete().eq('club_id', clubId)
      const { data, error } = await supabase.from('organigramme_club').insert(membres).select()
      if (error) throw error
      setOrganigramme(data || [])
      setOrgImportMode(null)
      alert(`${membres.length} membre${membres.length > 1 ? 's' : ''} importé${membres.length > 1 ? 's' : ''} avec succès !`)
    } catch (err) {
      alert('Erreur import : ' + err.message)
    } finally {
      setOrgImportLoading(false)
      e.target.value = ''
    }
  }

  // Scan d'un organigramme papier — Gemini Vision via l'Edge Function
  // scan-organigramme (prompt + clé API côté serveur).
  const scannerOrganigramme = async () => {
    if (!orgScanFile || !clubId) return
    setOrgScanLoading(true)
    setOrgScanStatus(null)
    try {
      const base64 = await new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(reader.result.split(',')[1])
        reader.onerror = reject
        reader.readAsDataURL(orgScanFile)
      })
      const { data: scanData, error: scanError } = await supabase.functions.invoke('scan-organigramme', {
        body: { imageBase64: base64, mimeType: orgScanFile.type },
      })
      if (scanError || scanData?.error) throw new Error(scanError?.message || scanData?.error)
      const extraits = scanData.membres || []
      const membres = extraits.map((m, i) => ({
        club_id: clubId,
        nom: (m.nom || '').trim(),
        prenom: (m.prenom || '').trim(),
        role: (m.role || 'Autre').trim() || 'Autre',
        departement: (m.departement || 'Autre').trim() || 'Autre',
        superieur: (m.superieur || '').trim(),
        email: '',
        telephone: '',
        ordre: i,
      })).filter(m => m.nom)
      if (membres.length === 0) throw new Error('Aucun membre détecté sur ce document.')

      await supabase.from('organigramme_club').delete().eq('club_id', clubId)
      const { data: inserted, error } = await supabase.from('organigramme_club').insert(membres).select()
      if (error) throw error
      setOrganigramme(inserted || [])
      setOrgImportMode(null)
      setOrgScanFile(null)
      alert(`${membres.length} membre${membres.length > 1 ? 's' : ''} extrait${membres.length > 1 ? 's' : ''} depuis le document !`)
    } catch (err) {
      alert('Erreur scan : ' + err.message)
    } finally {
      setOrgScanLoading(false)
      setOrgScanStatus(null)
    }
  }

  const chargerClassements = async () => {
    if (categories.length === 0) return
    setLoadingClassements(true)
    const educateurIds = [...new Set(categories.map(c => c.educateur_id).filter(Boolean))]
    if (educateurIds.length === 0) { setLoadingClassements(false); return }

    const { data: joueurs } = await fetchToutesLignes(() => supabase
      .from('equipe_joueurs')
      .select('id, joueur_id, prenom, nom, poste, categorie, educateur_id, club_categorie_id, numero_maillot, photo_url')
      .in('educateur_id', educateurIds)
      .order('id'))

    if (!joueurs || joueurs.length === 0) { setStatsParCategorie({}); setLoadingClassements(false); return }

    const joueurIds = joueurs.map(j => j.id)

    // Toutes ces requêtes portent sur tout le club : elles dépassent vite le
    // plafond de 1000 lignes de PostgREST, d'où la pagination (lib/supabasePagination) —
    // sans elle, des mois entiers manquaient au hasard selon les joueurs.
    // Les réponses au sondage (disponibilites, rattachées au compte du joueur
    // = equipe_joueurs.joueur_id) servent de repli quand l'éducateur n'a pas
    // validé la séance, comme dans DashboardEducateur — sinon le taux du club
    // ne comptait que les séances pointées et différait de celui du coach.
    const profilIds = [...new Set(joueurs.map(j => j.joueur_id).filter(Boolean))]
    // Photos du classement : celle saisie par l'éducateur (equipe_joueurs.photo_url)
    // en priorité, sinon celle du compte du joueur — même règle que DashboardEducateur.
    const { data: profilsPhotos } = profilIds.length
      ? await fetchToutesLignesIn(profilIds, ids => supabase.from('profiles_public').select('id, avatar_url').in('id', ids).order('id'))
      : { data: [] }
    const photoProfil = Object.fromEntries((profilsPhotos || []).map(p => [p.id, p.avatar_url]))
    const [{ data: statsMatch }, { data: presences }, { data: notes }, { data: dispos }, { data: entrainementsClub }] = await Promise.all([
      fetchToutesLignesIn(joueurIds, ids => supabase.from('stats_match').select('joueur_id, match_id, buts, passes_dec, minutes, a_participe, clean_sheet, carton_jaune, carton_rouge, matchs_equipe(score_nous, score_eux, tab_nous, tab_eux)').in('joueur_id', ids).order('match_id').order('joueur_id')),
      fetchToutesLignesIn(joueurIds, ids => supabase.from('presences_entrainement').select('entrainement_id, joueur_id, statut, present, point_seance').in('joueur_id', ids).order('entrainement_id').order('joueur_id')),
      // Moyenne des notes de match de chaque joueur (sur 10), comme le classement « Note » de l'éducateur.
      supabase.rpc('notes_moyennes_equipe_club', { p_club_id: clubId }),
      profilIds.length
        ? fetchToutesLignesIn(profilIds, ids => supabase.from('disponibilites').select('id, joueur_id, seance_id, statut').in('joueur_id', ids).not('seance_id', 'is', null).order('id'))
        : Promise.resolve({ data: [] }),
      fetchToutesLignes(() => supabase.from('entrainements').select('id, date, educateur_id').in('educateur_id', educateurIds).order('id')),
    ])

    const entrainementParId = {}
    ;(entrainementsClub || []).forEach(e => { entrainementParId[e.id] = e })

    const buildStats = (joueur) => {
      const joueurId = joueur.id
      const sm = (statsMatch || []).filter(s => s.joueur_id === joueurId)
      const noteMatch = (notes || []).find(n => n.equipe_joueur_id === joueurId)

      // Une ligne par séance de l'éducateur du joueur (déjà passée) ayant une
      // saisie OU une réponse au sondage — mêmes règles que tauxPresence côté
      // éducateur (statutPresenceEffectif + seanceComptable).
      const presenceParSeance = {}
      ;(presences || []).forEach(p => { if (p.joueur_id === joueurId) presenceParSeance[p.entrainement_id] = p })
      const sondageParSeance = {}
      if (joueur.joueur_id) (dispos || []).forEach(d => { if (d.joueur_id === joueur.joueur_id) sondageParSeance[d.seance_id] = d.statut })
      const pr = [...new Set([...Object.keys(presenceParSeance), ...Object.keys(sondageParSeance)])]
        .map(id => entrainementParId[id])
        .filter(e => e && e.educateur_id === joueur.educateur_id && seanceComptable(e.date))
        .map(e => ({
          date: e.date,
          statut: statutPresenceEffectif(presenceParSeance[e.id], sondageParSeance[e.id]),
          point_seance: !!presenceParSeance[e.id]?.point_seance,
        }))
      const totalPresences = pr.filter(p => p.statut).length
      const presents = pr.filter(p => estStatutPresent(p.statut)).length
      const points = (presences || []).filter(p => p.joueur_id === joueurId && p.point_seance).length
      const noteGlobale = noteMatch ? Number(noteMatch.moyenne) : null

      // Matchs réellement joués (minutes > 0) — le résultat V/N/D vient du match lié, pas d'une
      // colonne stats_match.victoire (existe en base mais jamais renseignée par l'app).
      const smJoues = sm.filter(aJoue)
      const victoires = smJoues.filter(r => {
        const me = r.matchs_equipe
        return me && resultatMatch(me) === 'V'
      }).length

      // Présence par mois (pour les barres horizontales de la fiche individuelle)
      const moisMap = {}
      pr.forEach(p => {
        const key = p.date.slice(0, 7)
        if (!moisMap[key]) moisMap[key] = { present: 0, total: 0, points: 0 }
        if (p.statut) {
          moisMap[key].total++
          if (estStatutPresent(p.statut)) moisMap[key].present++
        }
        if (p.point_seance) moisMap[key].points++
      })
      const presenceMensuelle = Object.entries(moisMap).sort(([a], [b]) => a.localeCompare(b))
        .map(([month, s]) => ({ month, taux: s.total ? Math.round((s.present / s.total) * 100) : 0, present: s.present, total: s.total, points: s.points }))

      return {
        buts: sm.reduce((s, r) => s + (r.buts || 0), 0),
        passes: sm.reduce((s, r) => s + (r.passes_dec || 0), 0),
        matchsJoues: smJoues.length,
        cleanSheets: sm.filter(r => r.clean_sheet).length,
        cartonsJaunes: sm.filter(r => r.carton_jaune).length,
        cartonsRouges: sm.filter(r => r.carton_rouge).length,
        tauxVictoire: smJoues.length ? Math.round((victoires / smJoues.length) * 100) : null,
        tauxPresence: totalPresences ? Math.round((presents / totalPresences) * 100) : null,
        // Compteurs bruts (présent stricto sensu, sans convoqué) pour le taux de présence
        // effectif agrégé au niveau équipe, dans l'onglet Classements.
        presenceEffectifTotal: totalPresences,
        presenceEffectifPresents: presents,
        pointsSeance: points,
        noteGlobale,
        presenceMensuelle,
      }
    }

    // club_categorie_id n'est assigné automatiquement qu'une fois, au moment
    // où le club accepte l'éducateur (accepterEducateur) — un joueur ajouté à
    // son effectif après coup (le cas normal, en continu pendant la saison)
    // reste avec club_categorie_id = null : compté dans le total du club
    // (qui n'en dépend pas) mais absent de "Effectif" par catégorie (qui
    // filtre dessus). Repli par correspondance texte (même règle que
    // accepterEducateur/autoAssignerJoueurs : équipe 'A' par défaut, faute de
    // distinction A/B dans le champ libre categorie) pour ne pas dépendre
    // d'une resynchronisation manuelle.
    // Repli d'AFFICHAGE uniquement : la simple consultation des classements
    // ne modifie jamais l'équipe d'un joueur en base (un joueur B aurait pu
    // être rattaché d'office à l'équipe A). Le rattachement persistant reste
    // une action explicite : bouton "Auto-assigner" (autoAssignerJoueurs,
    // onglet Catégories) ou acceptation de l'éducateur (accepterEducateur).
    const grouped = {}
    categories.forEach(cat => {
      const joueursCat = joueurs.filter(j => {
        if (j.club_categorie_id === cat.id) return true
        if (j.club_categorie_id || !j.categorie) return false
        // Même règle que resoudreCategorie (Équipement, Organigramme) :
        // parmi les catégories de CET éducateur portant ce nom, l'équipe 'A'
        // par défaut (cf. accepterEducateur/autoAssignerJoueurs), sinon la
        // seule existante (pas d'ambiguïté A/B, même une équipe B). Restreint
        // à l'éducateur du joueur : sans ça, un joueur de l'U18 B d'un autre
        // éducateur apparaissait aussi dans l'U18 A (compté deux fois).
        const candidats = categories.filter(c => c.educateur_id === j.educateur_id && c.nom.toLowerCase() === j.categorie.trim().toLowerCase())
        const cible = candidats.find(c => c.equipe === 'A') || (candidats.length === 1 ? candidats[0] : null)
        return cible?.id === cat.id
      })
      grouped[cat.id] = { categorie: cat, joueurs: joueursCat.map(j => ({ ...j, avatar_url: j.photo_url || photoProfil[j.joueur_id] || null, stats: buildStats(j) })) }
    })

    setStatsParCategorie(grouped)
    if (!categorieActive && categories.length > 0) setCategorieActive(categories[0].id)
    setLoadingClassements(false)
  }

  const GROUPES_POSTE = [
    { label: t('stats_pres_gardiens', lang), color: '#f59e0b', match: p => p?.toLowerCase().includes('gardien') },
    { label: t('stats_pres_defenseurs', lang), color: colors.accent.blue, match: p => p && ['défenseur', 'defenseur', 'latéral', 'lateral'].some(k => p.toLowerCase().includes(k)) },
    { label: t('stats_pres_milieux', lang), color: colors.accent.purpleLight, match: p => p?.toLowerCase().includes('milieu') },
    { label: t('stats_pres_attaquants', lang), color: colors.accent.green, match: p => p && ['attaquant', 'ailier'].some(k => p.toLowerCase().includes(k)) },
    { label: 'Autres', color: colors.text.faint, match: p => !p || !['gardien', 'défenseur', 'defenseur', 'latéral', 'lateral', 'milieu', 'attaquant', 'ailier'].some(k => p.toLowerCase().includes(k)) },
  ]

  const chargerMatchsCategorie = async (categorieId) => {
    const cat = categories.find(c => c.id === categorieId)
    if (!cat || !cat.educateur_id || clubMatchs[categorieId]) return
    setLoadingMatchs(true)
    const { data } = await supabase
      .from('matchs_equipe')
      .select('*')
      .eq('educateur_id', cat.educateur_id)
      .order('date', { ascending: false })
    // club_categorie_id (fiable) en priorité — un même éducateur peut gérer
    // plusieurs équipes (switcher DashboardEducateur.jsx), educateur_id seul
    // mélangerait leurs matchs (bug initial : U18 visible dans le classement
    // U11). Repli sur les matchs pas encore rattachés (club_categorie_id
    // null, créés avant que les points d'insert écrivent cette colonne)
    // uniquement si ce coach n'a qu'UNE seule catégorie — aucune ambiguïté
    // possible dans ce cas. S'il en a plusieurs, on les exclut plutôt que de
    // deviner (matchs_equipe n'a pas de nom de catégorie en texte permettant
    // un repli fiable, contrairement à equipe_joueurs).
    const educateurACategorieUnique = categories.filter(c => c.educateur_id === cat.educateur_id).length === 1
    const filtres = (data || []).filter(m => m.club_categorie_id === categorieId || (m.club_categorie_id == null && educateurACategorieUnique))
    setClubMatchs(prev => ({ ...prev, [categorieId]: filtres }))
    setLoadingMatchs(false)
  }

  const [autoAssignLoading, setAutoAssignLoading] = useState(false)
  const [autoAssignResult, setAutoAssignResult] = useState(null)

  const autoAssignerJoueurs = async () => {
    setAutoAssignLoading(true)
    setAutoAssignResult(null)
    const educateurIds = [...new Set(categories.map(c => c.educateur_id).filter(Boolean))]
    if (educateurIds.length === 0) { setAutoAssignLoading(false); return }

    const { data: joueurs } = await fetchToutesLignes(() => supabase
      .from('equipe_joueurs')
      .select('id, categorie, club_categorie_id')
      .in('educateur_id', educateurIds)
      .is('club_categorie_id', null)
      .order('id'))

    if (!joueurs || joueurs.length === 0) {
      setAutoAssignResult({ count: 0 })
      setAutoAssignLoading(false)
      return
    }

    let count = 0
    for (const j of joueurs) {
      if (!j.categorie) continue
      const match = categories.find(c => c.nom.toLowerCase() === j.categorie.toLowerCase().trim() && c.equipe === 'A')
      if (match) {
        await supabase.from('equipe_joueurs').update({ club_categorie_id: match.id }).eq('id', j.id)
        count++
      }
    }
    setAutoAssignResult({ count })
    setAutoAssignLoading(false)
    setStatsParCategorie({}) // force le rechargement des classements
  }

  // ── Gestion catégories ──
  const ajouterCategorie = async () => {
    if (!newCategorie.nom) return
    if (club?.quota_equipes != null && categories.length >= club.quota_equipes) {
      alert(`Quota atteint (${club.quota_equipes} équipes max sur votre offre ${STRIPE_LINKS_CLUB[club.palier]?.label || club.palier}). Contactez le support pour changer d'offre.`)
      return
    }
    // Optimistic : le formulaire se ferme tout de suite sans attendre la
    // réponse Supabase. Erreur → réouvert avec la saisie intacte (aucune
    // vérification d'erreur n'existait avant, on en ajoute a minima).
    const snapshot = { ...newCategorie }
    setSavingCategorie(true)
    setNewCategorie({ nom: 'U13', equipe: 'A', educateur_id: '' })
    setShowAddCategorie(false)
    const { error } = await supabase.from('club_categories').insert({
      club_id: clubId,
      nom: snapshot.nom,
      equipe: snapshot.equipe,
      educateur_id: snapshot.educateur_id || null,
    })
    setSavingCategorie(false)
    if (error) {
      alert(error.code === '23505'
        ? `L'équipe ${snapshot.nom} ${snapshot.equipe} existe déjà dans ce club.`
        : 'Erreur : ' + error.message)
      setNewCategorie(snapshot)
      setShowAddCategorie(true)
      return
    }
    await chargerCategories(clubId)
  }

  const supprimerCategorie = async (id) => {
    if (!confirm('Supprimer cette catégorie/équipe ?')) return
    const equipe = categories.find(c => c.id === id)
    const nomEquipe = equipe ? `${equipe.nom} ${equipe.equipe}` : 'cette équipe'
    const { error } = await supabase.from('club_categories').delete().eq('id', id)
    if (error) {
      // 23503 : la base refuse tant que des données pointent encore vers
      // l'équipe (joueurs, séances, matchs...). Avant, l'erreur était ignorée :
      // l'équipe disparaissait de l'écran puis revenait au rechargement.
      if (error.code === '23503') {
        const table = /from table "([^"]+)"/.exec(error.details || error.message || '')?.[1]
        const quoi = {
          equipe_joueurs: 'des joueurs y sont encore rattachés. Déplace-les ou retire-les d\'abord',
          entrainements: 'des séances y sont encore rattachées',
          matchs_equipe: 'des matchs y sont encore rattachés',
          causeries: 'des causeries y sont encore rattachées',
          deplacements: 'des déplacements y sont encore rattachés',
          profiles: 'c\'est l\'équipe affichée par défaut d\'un éducateur, qui doit d\'abord en choisir une autre',
        }[table] || 'des données y sont encore rattachées'
        alert(`Impossible de supprimer ${nomEquipe} : ${quoi}.`)
      } else {
        alert('Erreur : ' + error.message)
      }
      return
    }
    setCategories(prev => prev.filter(c => c.id !== id))
  }

  // ── Gestion éducateurs (méthode 1 : recherche + invitation) ──
  const rechercherEducateurs = async (query) => {
    setSearchEducateur(query)
    if (query.length < 2) { setResultatsEducateurs([]); return }
    const { data } = await supabase
      .from('profiles_public')
      .select('id, prenom, nom, club, avatar_url')
      .eq('plan', 'educateur')
      .or(`prenom.ilike.%${query}%,nom.ilike.%${query}%,club.ilike.%${query}%`)
      .limit(8)
    setResultatsEducateurs(data || [])
  }

  const inviterEducateur = async (educateurId) => {
    setInvitingId(educateurId)
    const existing = educateursAffilies.find(e => e.educateur_id === educateurId)
    if (existing) { setInvitingId(null); return }
    await supabase.from('club_educateurs').insert({
      club_id: clubId, educateur_id: educateurId, statut: 'en_attente', methode: 'invite',
    })
    await chargerEducateurs(clubId)
    setSearchEducateur('')
    setResultatsEducateurs([])
    setInvitingId(null)
  }

  // Éducateur sans compte existant — invitation par email (envoyer-invitation,
  // role='educateur'), même mécanisme que l'invitation staff. Se termine par un
  // rechargement de la liste des invitations en attente, pas club_educateurs :
  // la ligne club_educateurs n'est créée qu'à l'acceptation (accepter-invitation),
  // faute d'educateur_id réel avant que la personne n'ait un compte.
  const ajouterEducateurManuel = async () => {
    if (!ajoutEducateurForm.prenom.trim() || !ajoutEducateurForm.nom.trim() || !ajoutEducateurForm.email.trim()) return
    setInvitingEducateur(true)
    setInviteEducateurMessage(null)
    const { data, error } = await supabase.functions.invoke('envoyer-invitation', {
      body: { email: ajoutEducateurForm.email.trim(), role: 'educateur', club_id: clubId, prenom: ajoutEducateurForm.prenom.trim(), nom: ajoutEducateurForm.nom.trim() },
    })
    setInvitingEducateur(false)
    if (error || data?.error) {
      setInviteEducateurMessage({ type: 'erreur', texte: error?.message || data?.error })
      return
    }
    setInviteEducateurMessage({
      type: data?.mailError ? 'avertissement' : 'ok',
      texte: data?.linked
        ? (data?.mailError ? "Accès accordé, mais l'email de notification n'a pas pu être envoyé — préviens-le autrement." : 'Compte existant lié directement.')
        : (data?.mailError ? "Invitation enregistrée, mais l'email n'a pas pu être envoyé — préviens-le autrement ou réessaie." : `Invitation envoyée à ${ajoutEducateurForm.email}`),
    })
    setAjoutEducateurForm({ prenom: '', nom: '', email: '' })
    if (data?.linked) await chargerEducateurs(clubId)
    else await chargerInvitationsEducateurEnvoyees(clubId)
  }

  const chargerInvitationsEducateurEnvoyees = async (uid) => {
    const { data } = await supabase.from('invitations').select('*').eq('club_id', uid).eq('role', 'educateur').eq('statut', 'en_attente').order('created_at', { ascending: false })
    setInvitationsEducateurEnvoyees(data || [])
  }

  // Renvoie une invitation (lien expiré ou non) : crée une nouvelle invitation
  // (nouveau token, 7 jours) via envoyer-invitation, puis marque l'ancienne
  // ligne comme 'expire' pour qu'elle disparaisse de la liste "en attente".
  const renvoyerInvitationEducateur = async (inv) => {
    setRenvoyantInvitationId(inv.id)
    setInviteEducateurMessage(null)
    const { data, error } = await supabase.functions.invoke('envoyer-invitation', {
      body: { email: inv.email, role: 'educateur', club_id: clubId, prenom: inv.prenom, nom: inv.nom },
    })
    if (error || data?.error) {
      setRenvoyantInvitationId(null)
      setInviteEducateurMessage({ type: 'erreur', texte: error?.message || data?.error })
      return
    }
    await supabase.from('invitations').update({ statut: 'expire' }).eq('id', inv.id)
    setInviteEducateurMessage({ type: 'ok', texte: `Nouvelle invitation envoyée à ${inv.email}` })
    await chargerInvitationsEducateurEnvoyees(clubId)
    setRenvoyantInvitationId(null)
  }

  const retirerEducateur = async (id) => {
    if (!confirm('Retirer cet éducateur du club ?')) return
    await supabase.from('club_educateurs').delete().eq('id', id)
    setEducateursAffilies(prev => prev.filter(e => e.id !== id))
  }

  const accepterEducateur = async (id) => {
    // Clubs du nouveau modèle : la limite est le nombre de places du forfait
    // (quota_equipes), contrôlée aussi en base (supabase_limite_educateurs.sql).
    if (modeleOutilsClub && educateursAcceptes.length >= club.quota_equipes) {
      setLimiteEducateursServeur(club.quota_equipes)
      return
    }
    // Autres clubs : educateurs_inclus est réglé manuellement par le support
    // (aucun palier "nombre d'équipes" figé) — null = pas de limite, pour ne pas
    // bloquer rétroactivement les clubs déjà actifs aujourd'hui.
    if (!modeleOutilsClub && club?.educateurs_inclus != null && educateursAcceptes.length >= club.educateurs_inclus) {
      alert(`Limite atteinte : votre abonnement inclut ${club.educateurs_inclus} éducateur${club.educateurs_inclus > 1 ? 's' : ''} gratuit${club.educateurs_inclus > 1 ? 's' : ''}. Contactez le support pour en ajouter.`)
      return
    }
    const affiliation = educateursAffilies.find(e => e.id === id)
    const { error: errAcceptation } = await supabase.from('club_educateurs').update({ statut: 'accepte' }).eq('id', id)
    if (errAcceptation) {
      const places = /LIMITE_EDUCATEURS:(\d+)/.exec(errAcceptation.message || '')?.[1]
      if (places) setLimiteEducateursServeur(Number(places))
      else alert('Erreur : ' + errAcceptation.message)
      await chargerEducateurs(clubId)
      return
    }
    setLimiteEducateursServeur(null)
    await chargerEducateurs(clubId)

    if (!affiliation?.educateur_id) return

    // Récupère tous les joueurs de cet éducateur
    const { data: joueursEducateur } = await supabase
      .from('equipe_joueurs')
      .select('id, categorie, club_categorie_id')
      .eq('educateur_id', affiliation.educateur_id)

    if (!joueursEducateur || joueursEducateur.length === 0) return

    // Recharge les catégories actuelles du club (au cas où elles auraient changé)
    const { data: categoriesActuelles } = await supabase
      .from('club_categories')
      .select('*')
      .eq('club_id', clubId)

    let categoriesMap = categoriesActuelles || []

    // Catégories texte distinctes utilisées par les joueurs de l'éducateur (non vides)
    const categoriesTexte = [...new Set(joueursEducateur.map(j => j.categorie).filter(Boolean).map(c => c.trim()))]

    // Pour chaque catégorie texte, vérifie si elle existe côté club (équipe A) — sinon la crée
    for (const catTexte of categoriesTexte) {
      const existe = categoriesMap.find(c => c.nom.toLowerCase() === catTexte.toLowerCase() && c.equipe === 'A')
      if (!existe) {
        const { data: nouvelleCat } = await supabase.from('club_categories').insert({
          club_id: clubId,
          nom: catTexte,
          equipe: 'A',
          educateur_id: affiliation.educateur_id,
        }).select().single()
        if (nouvelleCat) categoriesMap = [...categoriesMap, nouvelleCat]
      }
    }

    // Assigne chaque joueur non encore assigné à sa catégorie correspondante
    for (const j of joueursEducateur) {
      if (j.club_categorie_id || !j.categorie) continue
      const match = categoriesMap.find(c => c.nom.toLowerCase() === j.categorie.trim().toLowerCase() && c.equipe === 'A')
      if (match) {
        await supabase.from('equipe_joueurs').update({ club_categorie_id: match.id }).eq('id', j.id)
      }
    }

    await chargerCategories(clubId)
  }

  const copierCode = () => {
    navigator.clipboard.writeText(codeClub)
  }

  const sauvegarderProfilClub = async () => {
    // Optimistic : le profil local se met à jour tout de suite, sans attendre
    // la réponse Supabase. Erreur → on revient à l'ancien profil (aucune
    // vérification d'erreur n'existait avant, on en ajoute a minima).
    const avant = club
    setClub(prev => ({ ...prev, ...profilClubEdit }))
    setSavingProfilClub(true)
    const { error } = await supabase.from('profiles').update({
      club: profilClubEdit.club,
      region: profilClubEdit.region,
      ville: profilClubEdit.ville,
      description: profilClubEdit.description,
      stades: profilClubEdit.stades,
    }).eq('id', clubId)
    setSavingProfilClub(false)
    if (error) {
      alert('Erreur : ' + error.message)
      setClub(avant)
    }
  }

  const handleCancelSubscription = async () => {
    if (!window.confirm("Résilier l'abonnement du club ? Vous garderez l'accès jusqu'à la fin de la période en cours, puis le compte sera désactivé. Toutes les données (équipes, joueurs, éducateurs, séances, stats...) sont conservées et seront intactes si vous réactivez plus tard.")) return
    setCancelling(true)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const res = await fetch('/api/cancel-subscription', {
        method: 'POST',
        headers: { Authorization: `Bearer ${session.access_token}` },
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Erreur résiliation')
      setCancelDone(true)
    } catch (e) {
      alert('Erreur : ' + e.message)
    }
    setCancelling(false)
  }

  const ajouterStade = () => {
    setProfilClubEdit(p => ({ ...p, stades: [...p.stades, { id: crypto.randomUUID(), nom: '', adresse: '' }] }))
  }
  const modifierStade = (id, champ, valeur) => {
    setProfilClubEdit(p => ({ ...p, stades: p.stades.map(s => s.id === id ? { ...s, [champ]: valeur } : s) }))
  }
  const supprimerStade = (id) => {
    setProfilClubEdit(p => ({ ...p, stades: p.stades.filter(s => s.id !== id) }))
  }

  const handleAvatarClubUpload = async (e) => {
    const file = e.target.files[0]
    if (!file || !clubId) return
    setAvatarClubUploading(true)
    const sig = await demanderSignatureImage({ usage: 'avatar_club', clubId })
    const { cloud_name } = sig
    const formData = new FormData()
    formData.append('file', file)
    ajouterChampsSignes(formData, sig)
    const uploadRes = await fetch(`https://api.cloudinary.com/v1_1/${cloud_name}/image/upload`, { method: 'POST', body: formData })
    const uploadData = await uploadRes.json()
    if (uploadData.secure_url) {
      await supabase.from('profiles').update({ avatar_url: uploadData.secure_url }).eq('id', clubId)
      setClub(prev => ({ ...prev, avatar_url: uploadData.secure_url }))
    }
    setAvatarClubUploading(false)
  }

  // Sauvegarde un ou plusieurs champs de thème (couleurs, slogan, images) —
  // optimistic sur `club` (source de vérité pour la couleur affichée partout),
  // sans attendre la réponse Supabase.
  // Rend true si la base a bien enregistré. Sans `.select()`, un refus de
  // sécurité (RLS) rendrait « succès » avec 0 ligne modifiée : on le détecte.
  const sauvegarderTheme = async (champs) => {
    const avant = club
    setClub(prev => ({ ...prev, ...champs }))
    setSavingTheme(true)
    const { data, error } = await supabase.from('profiles').update(champs).eq('id', clubId).select('id')
    setSavingTheme(false)
    if (error || !data?.length) {
      setClub(avant)
      alert('Erreur : ' + (error?.message || 'la modification n\'a pas été enregistrée (droits insuffisants)'))
      return false
    }
    return true
  }

  // Upload photo de fond / photo hero — même flux signé Cloudinary que
  // l'avatar club (handleAvatarClubUpload), dossier dédié ('theme') pour ne
  // pas mélanger avec les certifications/avatars.
  const uploaderImageTheme = async (file, champ) => {
    if (!file || !clubId) return
    setThemeUploading(champ)
    try {
      const sig = await demanderSignatureImage({ usage: 'theme', clubId })
      const { cloud_name } = sig
      const formData = new FormData()
      formData.append('file', file)
      ajouterChampsSignes(formData, sig)
      const uploadRes = await fetch(`https://api.cloudinary.com/v1_1/${cloud_name}/image/upload`, { method: 'POST', body: formData })
      const uploadData = await uploadRes.json()
      if (!uploadData.secure_url) throw new Error(uploadData.error?.message || 'Échec upload')
      await sauvegarderTheme({ [champ]: uploadData.secure_url })
    } catch (err) {
      alert('Erreur upload : ' + err.message)
    }
    setThemeUploading(null)
  }

  const ouvrirNotationEducateur = (affiliation) => {
    setEduNoteModal(affiliation)
    setEduNoteCriteres({})
    setEduNoteCommentaire('')
  }

  const soumettreNotationEducateur = async () => {
    if (!eduNoteModal) return
    const allKeys = CRITERES_EDU.flatMap(c => c.criteres.map(cr => cr.key))
    const allFilled = allKeys.every(k => eduNoteCriteres[k])
    if (!allFilled) return
    const moyGlobale = allKeys.reduce((s, k) => s + (eduNoteCriteres[k] || 0), 0) / allKeys.length
    // Optimistic : la modale se ferme tout de suite sans attendre la réponse
    // Supabase. Erreur → réouverte (aucune vérification d'erreur n'existait
    // avant, on en ajoute a minima).
    const modalSnapshot = eduNoteModal
    setSavingEduNote(true)
    setEduNoteModal(null)
    const { error } = await supabase.from('notes_educateur').upsert({
      educateur_id: modalSnapshot.educateur_id,
      auteur_id: clubId,
      auteur_type: 'club',
      saison: eduNoteSaison,
      note: Math.round(moyGlobale * 10) / 10,
      criteres: eduNoteCriteres,
      commentaire: eduNoteCommentaire,
      visible_public: true,
    }, { onConflict: 'educateur_id,auteur_id,saison' })
    setSavingEduNote(false)
    if (error) {
      alert('Erreur : ' + error.message)
      setEduNoteModal(modalSnapshot)
    }
  }

  // Destinataires calculés côté serveur (admins_coach), cf. /api/send-coach-email.
  const notifierCoachs = async (payload) => {
    const { data: { session } } = await supabase.auth.getSession()
    if (!session?.access_token) return
    await fetch('/api/send-coach-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
      body: JSON.stringify(payload),
    }).catch(e => console.error('Erreur notification coach:', e))
  }

  const transfererAuCoach = async (seanceId) => {
    const seance = seancesRecues.find(s => s.id === seanceId)
    await supabase.from('seances_uploadees').update({ statut: 'transfere_coach' }).eq('id', seanceId)
    await chargerSeancesRecues(clubId)
    await notifierCoachs({ type: 'seance', clubNom: club?.club, theme: seance?.theme })
  }

  const supprimerSeance = async (seanceId) => {
    if (!confirm('Supprimer cette séance définitivement ?')) return
    const { error } = await supabase.from('seances_uploadees').delete().eq('id', seanceId)
    if (!error) setSeancesRecues(prev => prev.filter(s => s.id !== seanceId))
  }

  const ouvrirGrilleEvaluation = (seance) => {
    setSeanceEvalModal(seance)
  }

  const soumettreGrilleEvaluation = async (payload) => {
    if (!seanceEvalModal) return
    // Optimistic : la modale se ferme tout de suite. Les deux écritures
    // (évaluation + statut de la séance) ne dépendent pas l'une de l'autre —
    // seulement de l'id de la séance, déjà connu — donc en parallèle.
    const seanceId = seanceEvalModal.id
    setSeanceEvalModal(null)
    // ModalGrilleSeance garde son propre état interne (notes, commentaires) —
    // le rouvrir en cas d'erreur ne restaurerait pas la saisie (remount avec
    // un état vide), donc on ne tente pas ça : juste une alerte claire pour
    // que l'utilisateur sache qu'il doit recommencer l'évaluation.
    const [{ error }] = await Promise.all([
      supabase.from('evaluations_seance').upsert({
        seance_id: seanceId,
        evaluateur_id: clubId,
        evaluateur_type: payload.evaluateurType || 'club',
        criteres: payload.criteres,
        note_preparation: payload.note_preparation,
        note_animation: payload.note_animation,
        note_pedagogie: payload.note_pedagogie,
        note_management: payload.note_management,
        note_football: payload.note_football,
        note_totale: payload.note_totale,
        points_forts: payload.points_forts,
        axes_amelioration: payload.axes_amelioration,
        actions: payload.actions,
      }, { onConflict: 'seance_id' }),
      supabase.from('seances_uploadees').update({ statut: 'analyse' }).eq('id', seanceId),
    ])
    if (error) {
      alert("Erreur lors de l'enregistrement de l'évaluation : " + error.message + '\n\nMerci de recommencer l\'évaluation.')
    }
    await chargerSeancesRecues(clubId)
  }

  const handleLogout = async () => { await signOutSafe(); navigate('/') }

  if (loading) return <div style={{ ...st.page, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><p style={{ color: couleurChargement }}>Chargement...</p></div>

  // ── ABONNEMENT NON ACTIF ──
  // profiles.plan est déjà posé à 'club' dès l'inscription, avant tout
  // paiement (cf. Register.jsx : l'upsert initial écrit plan: 'club' et
  // abonnement_actif: false) — rien ne vérifiait abonnement_actif ici, donc
  // un compte club fraîchement inscrit (ou un membre du staff invité sur ce
  // compte) avait un accès complet et permanent sans jamais payer. S'applique
  // au président ET au staff : club est toujours le profil du COMPTE club
  // lui-même (cf. init() plus haut), jamais celui du membre staff connecté.
  if (!club?.abonnement_actif) {
    // Nouveau modèle (outils à la carte) : forfait payé par la session Stripe
    // des outils, plus par les anciens liens de paiement.
    if (club?.modele_outils) {
      return <PaiementForfaitClub clubId={clubId} nomClub={club?.club} nbEquipes={categories.length} peutPayer={monRole === 'president'} onDeconnexion={handleLogout} />
    }
    const palierActif = palierChoisiProfil || ''
    const p = STRIPE_LINKS_CLUB[palierActif]
    const lien = p ? stripeUrl(p[cycleChoisiProfil], clubId, club?.email) : null
    return (
      <div style={{ minHeight: '100vh', background: colors.background.base, color: colors.text.primary, fontFamily: 'Barlow, sans-serif', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ maxWidth: '440px', width: '100%', background: colors.background.surface, border: `1px solid ${colors.border.subtle}`, borderRadius: '20px', padding: '2.5rem', textAlign: 'center' }}>
          <div style={{ fontSize: '18px', fontWeight: 800, marginBottom: '8px', letterSpacing: '-0.5px' }}>Digital<span style={{ color: colors.accent.green }}>Football</span></div>
          <h1 style={{ fontSize: '20px', fontWeight: 800, marginBottom: '0.75rem', letterSpacing: '-0.3px' }}>Abonnement non actif</h1>
          <p style={{ fontSize: '13px', color: colors.text.faint, marginBottom: '1.5rem' }}>Le paiement de {club?.club || 'ce club'} n'a pas encore été confirmé.</p>

          <div style={{ display: 'flex', gap: '10px', marginBottom: '14px', flexWrap: 'wrap' }}>
            <select value={palierChoisiProfil} onChange={e => setPalierChoisiProfil(e.target.value)}
              style={{ flex: 1, minWidth: '200px', padding: '11px 14px', borderRadius: '10px', border: `1px solid ${colors.border.default}`, background: colors.background.raised, color: colors.text.primary, fontSize: '14px', outline: 'none', cursor: 'pointer' }}>
              <option value="" disabled>Choisir un palier...</option>
              {Object.entries(STRIPE_LINKS_CLUB).map(([key, pal]) => (
                <option key={key} value={key}>{pal.label} — {cycleChoisiProfil === 'annuel' ? pal.annuelPrix : pal.mensuelPrix}</option>
              ))}
            </select>
            <div style={{ display: 'flex', background: colors.background.raised, border: `1px solid ${colors.border.default}`, borderRadius: '10px', overflow: 'hidden' }}>
              {[['mensuel', 'Mensuel'], ['annuel', 'Annuel']].map(([c, label]) => (
                <button key={c} type="button" onClick={() => setCycleChoisiProfil(c)}
                  style={{ padding: '11px 16px', border: 'none', background: cycleChoisiProfil === c ? colors.accent.green : 'transparent', color: cycleChoisiProfil === c ? colors.accent.onBrand : colors.text.faint, fontWeight: 700, fontSize: '13px', cursor: 'pointer', fontFamily: 'Barlow, sans-serif' }}>
                  {label}
                </button>
              ))}
            </div>
          </div>

          <a href={lien || undefined} target="_blank" rel="noopener noreferrer"
            aria-disabled={!lien}
            onClick={e => { if (!lien) e.preventDefault() }}
            style={{ display: 'block', width: '100%', boxSizing: 'border-box', padding: '14px', borderRadius: '10px', border: 'none', background: lien ? colors.accent.green : colors.background.raised, color: lien ? colors.accent.onBrand : colors.text.faint, fontWeight: 800, fontSize: '14px', cursor: lien ? 'pointer' : 'not-allowed', textDecoration: 'none', marginBottom: '1.5rem' }}>
            {p ? `Activer — ${cycleChoisiProfil === 'annuel' ? p.annuelPrix : p.mensuelPrix}` : 'Choisir un palier'}
          </a>

          <span onClick={handleLogout} style={{ color: colors.text.disabled, fontSize: '12px', cursor: 'pointer' }}>{t('btn_deconnexion', lang)}</span>
        </div>
      </div>
    )
  }

  const educateursAcceptes = educateursAffilies.filter(e => e.statut === 'accepte')
  const educateursEnAttente = educateursAffilies.filter(e => e.statut === 'en_attente')
  // Nouveau modèle : un éducateur = une place du forfait (quota_equipes).
  const modeleOutilsClub = !!club?.modele_outils && club?.quota_equipes != null
  const placesEducateurs = modeleOutilsClub ? club.quota_equipes : (club?.educateurs_inclus ?? null)
  const placesBloquees = modeleOutilsClub
    ? (limiteEducateursServeur ?? (educateursAcceptes.length >= club.quota_equipes && educateursEnAttente.length > 0 ? club.quota_equipes : null))
    : null

  // Navigation — sidebar gauche, 3 groupes plats (Vue générale / Sportif /
  // Administratif). Un seul point de vérité par groupe pour l'affichage ET les
  // permissions (canViewSection), à la place de l'ancien système à 2 niveaux
  // (activeCategorie + sous-onglets recalculés séparément à 2 endroits).
  const NAV_GENERAL = [
    { id: 'accueil', label: t('club_accueil', lang), Icon: IcoHome },
  ]
  // Entrées regroupées (Finance, Organisation, Événements sportifs) : chaque sous-onglet garde
  // sa permission et son règlement par les outils du club ; l'entrée apparaît dès que l'un
  // d'eux est accessible et s'ouvre sur le premier (cf. src/lib/menuClubGroupes.js).
  const ongletAccessible = (id) => canViewSection(id === 'tournoi' ? 'sportif' : id) && outils.menuVisible(id)
  const ICONES_GROUPES = { finance: IcoWallet, organisation: IcoBox, evenements_sportifs: IcoTrophy }
  const LIBELLES_SOUS_ONGLETS = {
    budget: t('club_tab_budget', lang), sponsors: t('club_tab_sponsors', lang), deplacements: t('nav_deplacements', lang),
    seances: 'Planifier séance', terrains: 'Planning des terrains', inventaire: 'Inventaire', stages: 'Stages', tournoi: 'Tournois',
  }
  const entreeGroupe = (id) => {
    const groupe = GROUPES_CLUB.find(g => g.id === id)
    const sousOnglets = sousOngletsAccessibles(groupe, ongletAccessible)
    return sousOnglets.length ? [{ id, label: groupe.label, Icon: ICONES_GROUPES[id], subKeys: sousOnglets }] : []
  }
  const NAV_SPORTIF = [
    ...(canViewSection('sportif') ? [
      { id: 'categories', label: t('club_tab_categories', lang), Icon: IcoClipboard },
      { id: 'classements', label: t('club_tab_classements', lang), Icon: IcoTrophy },
      ...(VueClubCompetition ? [{ id: 'competition_poule', label: 'Compétition', Icon: IcoTrophy }] : []),
      { id: 'planning', label: 'Planning', Icon: IcoCalendar },
      { id: 'projet_sportif', label: 'Projet Sportif', Icon: IcoStar },
      ...(recrutementActif(club?.email) ? [{ id: 'recrutement', label: t('club_tab_recrutement', lang), Icon: IcoSearch }] : []),
      { id: 'educateurs', label: t('club_tab_educateurs', lang), Icon: IcoUsers, badge: educateursEnAttente.length + nbDemandesSaison },
    ] : []),
    ...(peutRegistreDiscipline ? [{ id: 'discipline', label: 'Discipline', Icon: IcoRegistre }] : []),
  ].filter(item => outils.menuVisible(item.id)).concat(entreeGroupe('organisation'), entreeGroupe('evenements_sportifs'), canViewSection('bibliotheque') ? [{ id: 'bibliotheque', label: 'Bibliothèque', Icon: IcoBibliotheque }] : [])
  // « Événements & Projets » réunit les événements, les projets et le projet club
  // CFF4 : le menu s'affiche dès que l'un des trois est accessible.
  const peutEvenements = canViewSection('evenements') && outils.menuVisible('evenements')
  const peutCff4 = canViewSection('projet_club_cff4') && outils.menuVisible('projet_club_cff4')
  // Staff et Organigramme sont des étapes de Mon club, chacune avec sa propre permission.
  const droitsMonClub = {
    peutReglages: canEditSection('mon_club'), estPresident: monRole === 'president',
    peutStaff: ongletAccessible('staff'), peutOrganigramme: ongletAccessible('organigramme'),
  }
  const droitsConfiguration = {
    peutReglages: canEditSection('mon_club'),
    peutForfait: outils.actif && canViewSection('mes_outils') && outils.menuVisible('mes_outils'),
  }
  const NAV_ADMINISTRATIF = [
    ...entreeGroupe('finance'),
    ...[
      { id: 'evenements', label: 'Événements & Projets', Icon: IcoCalendar },
      { id: 'taches', label: 'Tâches & Responsabilités', Icon: IcoClipboard },
      { id: 'newsletter', label: 'Newsletter', Icon: IcoMegaphone },
      { id: 'profil', label: t('club_tab_profil', lang), Icon: IcoStar },
    ].filter(item => (item.id === 'evenements' ? peutEvenements || peutCff4 : canViewSection(item.id) && outils.menuVisible(item.id))),
    ...(monClubVisible(droitsMonClub) ? [{ id: 'mon_club', label: 'Mon club', Icon: IcoStar }] : []),
    ...(configurationVisible(droitsConfiguration) ? [{ id: 'configuration', label: 'Configuration', Icon: IcoClipboard }] : []),
  ]

  const sportifVisible = NAV_SPORTIF.length > 0
  const administratifVisible = NAV_ADMINISTRATIF.length > 0

  const TOUTES_ENTREES = [...NAV_GENERAL, ...NAV_SPORTIF, ...NAV_ADMINISTRATIF]
  const TITRES_SECTION = Object.fromEntries(TOUTES_ENTREES.flatMap(item => [item.id, ...(item.subKeys || [])].map(id => [id, item.label])))
  const entreeActive = TOUTES_ENTREES.find(item => item.subKeys?.includes(activeTab))
  // Sous-onglets d'une entrée regroupée : sous la photo, ou sous le bandeau propre à Stages.
  const ongletsGroupe = entreeActive
    ? <SousOngletsGroupe items={entreeActive.subKeys.map(id => ({ id, label: LIBELLES_SOUS_ONGLETS[id] }))} actif={activeTab} onChoisir={setActiveTab} />
    : null
  // Le tutoriel suit l'écran affiché : chaque étape de Mon club a le sien (Staff et Organigramme gardent les leurs).
  const etapesMonClub = etapesMonClubVisibles(droitsMonClub)
  const etapeAffichee = etapesMonClub.includes(monClubEtape) ? monClubEtape : etapesMonClub[0]
  const vueEvenements = peutEvenements ? (sousVueEvenements === 'cff4' && !peutCff4 ? 'evenements' : sousVueEvenements) : 'cff4'
  const etapesConfiguration = etapesConfigurationVisibles(droitsConfiguration)
  const configAffichee = etapesConfiguration.includes(configEtape) ? configEtape : etapesConfiguration[0]
  // Éducateurs au-delà des places du forfait (nouveau modèle) : bandeau pour ceux qui gèrent la configuration.
  // Maquette Compétition (local uniquement) : même équipes et même club pour l'accueil et l'onglet.
  const infosCompetition = import.meta.env.DEV ? {
    equipes: categories.map(c => ({ id: c.id, nom: c.nom })),
    club: {
      id: clubId || undefined,
      nom: club?.club || undefined,
      ville: club?.ville || undefined,
      couleurs: club?.couleur_principale && club?.couleur_secondaire ? [club.couleur_principale, club.couleur_secondaire] : undefined,
      logoUrl: club?.avatar_url || undefined,
    },
    onOuvrir: () => { setActiveCategorie('sportif'); setActiveTab('competition_poule') },
  } : null
  const bandeauPlaces = modeleOutilsClub && configurationVisible(droitsConfiguration) ? (
    <BandeauPlaces nbEducateurs={new Set(educateursAcceptes.map(e => e.educateur_id)).size} places={club.quota_equipes}
      forfaitActif={!!(club.abonnement_actif && club.palier)} club={club.club} isMobile={isMobile}
      peutGererForfait={monRole === 'president'} onForfait={() => setActiveTab('mes_outils')}
      onEducateurs={etapesConfiguration.includes('educateurs') ? () => { setConfigEtape('educateurs'); setActiveTabEtat('configuration') } : undefined} />
  ) : null
  const pageTuto = activeTab === 'mon_club' ? etapeMonClubDeLOnglet(etapeAffichee) || `mon_club_${etapeAffichee}`
    : activeTab === 'configuration' ? (configAffichee === 'forfait' ? 'mes_outils' : `mon_club_${configAffichee}`)
    : activeTab === 'evenements' ? (vueEvenements === 'cff4' ? 'projet_club_cff4' : vueEvenements)
    : activeTab === 'projet_sportif' && vueProjetSportif !== 'poles' ? `projet_sportif_${vueProjetSportif}`
    : activeTab

  const renderNavItem = (item) => {
    const actif = item.subKeys ? item.subKeys.includes(activeTab) : activeTab === item.id
    const { Icon } = item
    return (
      <button key={item.id} id={`nav-${item.id}`} className="df-nav-btn" data-actif={actif}
        onClick={() => { setActiveTab(item.subKeys ? item.subKeys[0] : item.id); if (isMobile) setSidebarOpen(false) }}>
        <span className="df-nav-icone"><Icon /></span>
        <span style={{ flex: 1 }}>{item.label}</span>
        {item.badge > 0 && <span className="df-nav-badge">{item.badge}</span>}
      </button>
    )
  }

  const renderNavSection = (id, label, items) => items.length > 0 && (
    <div key={id} id={id}>
      <p className="df-nav-section">{label}</p>
      {items.map(renderNavItem)}
    </div>
  )

  // Parcours d'onboarding (guide "Cedinho") : une étape par rubrique clé,
  // ciblant son bouton de nav (id nav-<rubrique>) — les rubriques masquées
  // par les permissions du staff sont retirées du parcours.
  const rubriquesVisibles = new Set(TOUTES_ENTREES.flatMap(item => [item.id, ...(item.subKeys || [])]))
  const clubOnboardingSteps = [
    { title: "Bienvenue sur Digital Football !", message: "Je suis Cedinho, ton guide. Je vais te montrer les rubriques de l'espace club, en commençant par celles à régler en premier.", targetId: null, position: "center" },
    { rubrique: 'mon_club', title: "Mon club", message: "Commence ici : c'est le centre de réglage de ton club. Identité (couleurs, logo, slogan), Staff, Organigramme et Accès du bureau." },
    { rubrique: 'profil', title: "Profil du club", message: "Renseigne les infos du club : nom, région, ville du siège et stades. Tu y retrouves aussi ton abonnement et les avis reçus." },
    { rubrique: 'categories', title: "Catégories & Équipes", message: "Crée tes catégories et tes équipes (U11 A, U13 B…) et désigne l'éducateur responsable de chacune." },
    { rubrique: 'classements', title: "Stats équipe", message: "Juste sous les catégories : choisis une équipe pour voir son bilan, ses derniers résultats, le classement officiel et le classement des joueurs (buteurs, passeurs, présence)." },
    { rubrique: 'planning', title: "Planning", message: "Vue générale de toutes les équipes : matchs, entraînements, événements et projets sur un calendrier jour, semaine, mois ou année." },
    { rubrique: 'projet_sportif', title: "Projet Sportif", message: "Définis le plan de jeu du club par phase (zones et principes), et choisis si tes éducateurs peuvent y ajouter les consignes de leur équipe." },
    { rubrique: 'recrutement', title: "Recrutement", message: "Repère des joueurs disponibles pour renforcer tes équipes, par poste, région, niveau et statistiques." },
    { rubrique: 'educateurs', title: "Éducateurs", message: "Invite tes éducateurs par email ou partage-leur le code club : ils rejoignent le club depuis leur dashboard." },
    { rubrique: 'organisation', title: "Organisation", message: "Quatre sous-onglets pour la logistique : Déplacements (trajets et mini-bus), Planifier séance (à la place d'un éducateur), Planning des terrains et Inventaire (équipement du club)." },
    { rubrique: 'evenements_sportifs', title: "Événements sportifs", message: "Deux sous-onglets : Stages (planning, inscriptions, page publique pour les familles) et Tournois (ceux de tes équipes ou le tien)." },
    { rubrique: 'finance', title: "Finance", message: "Deux sous-onglets : Budget pour suivre les recettes et les dépenses de la saison, Sponsors pour gérer les partenaires du club." },
    { rubrique: 'evenements', title: "Événements & Projets", message: "Organise soirées et réunions, pilote les projets du club (référents, participants, matériel, missions) et construis le projet club selon le guide de certification FFF (CFF4)." },
    { rubrique: 'taches', title: "Tâches & Responsabilités", message: "Note qui fait quoi au club et suis les tâches ponctuelles avec leur statut." },
    { rubrique: 'newsletter', title: "Newsletter", message: "Envoie une communication à tes éducateurs et joueurs affiliés : elle est publiée dans leur espace et envoyée par email." },
    { rubrique: 'configuration', title: "Configuration", message: "Retrouve ton abonnement, choisis les outils affichés sur le dashboard du club, ceux que tu ouvres à tes éducateurs, et le journal des changements." },
    { title: "C'est parti !", message: "Tu es prêt. Une question ? Clique sur le ballon en bas à droite, je suis toujours là.", targetId: null, position: "center" },
  ]
    .filter(step => !step.rubrique || rubriquesVisibles.has(step.rubrique))
    .map((step, i) => ({ id: i + 1, position: "bottom", targetId: step.rubrique ? `nav-${entreeDeLOnglet(step.rubrique)}` : null, ...step }))

  // Contrôles utilitaires du header (langue/vue educateur-joueur/thème/personnaliser/
  // déconnexion) — un seul bloc JSX réutilisé desktop (header sticky) + mobile
  // (pied de la sidebar/drawer), pour ne pas dupliquer cette logique deux fois.
  const renderControlesUtilitaires = () => (
    <>
      <div style={{ display: 'flex', gap: '4px' }}>
        {LANGS.map(l => (
          <button key={l.code} onClick={() => setLang(l.code)}
            style={{ background: lang === l.code ? couleurPrincipale + '20' : 'transparent', border: `1px solid ${lang === l.code ? couleurPrincipale : colors.border.default}`, borderRadius: '6px', padding: '3px 6px', cursor: 'pointer', fontSize: '12px' }}>
            {l.flag}
          </button>
        ))}
      </div>
      {mesRoles?.educateur && (
        <button onClick={() => navigate('/educateur')}
          className={CLASSE_BOUTON_SECONDAIRE} style={{ ...styleBoutonSecondaire(colors), minHeight: '36px', padding: '0 14px', fontSize: '13px', borderRadius: '6px' }}>
          <Icone icone={GraduationCap} taille={16} />{t('club_vue_educateur', lang)}
        </button>
      )}
      {mesRoles?.joueur && (
        <button onClick={() => navigate('/dashboard-joueur')}
          className={CLASSE_BOUTON_SECONDAIRE} style={{ ...styleBoutonSecondaire(colors), minHeight: '36px', padding: '0 14px', fontSize: '13px', borderRadius: '6px' }}>
          <Icone icone={Shirt} taille={16} />{t('club_vue_joueur', lang)}
        </button>
      )}
      {mesRoles?.parent && (
        <button onClick={() => navigate('/dashboard-parent')}
          className={CLASSE_BOUTON_SECONDAIRE} style={{ ...styleBoutonSecondaire(colors), minHeight: '36px', padding: '0 14px', fontSize: '13px', borderRadius: '6px' }}>
          <Icone icone={Eye} taille={16} />{t('club_vue_parent', lang)}
        </button>
      )}
      {canEditSection('mon_club') && (
        <button onClick={() => { setMonClubEtape('identite'); setActiveCategorie('administratif'); setActiveTab('mon_club') }}
          style={{ background: colors.background.raised, border: `1px solid ${colors.border.strong}`, borderRadius: '8px', color: colors.text.secondary, padding: '6px 12px', fontSize: '12px', fontWeight: 600, cursor: 'pointer', fontFamily: 'Barlow, sans-serif' }}>
          Personnaliser
        </button>
      )}
    </>
  )

  // Staff et Organigramme sont des étapes de Mon club : leurs écrans restent ici, ils lui sont passés.
  // Organigramme V2 : arbre hiérarchique + import Excel/scan IA.
  const ecranOrganigramme = () => (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px', width: '100%' }}>

            {/* ── HEADER ACTIONS ── */}
            <TitreEcran as="h2" style={{ marginBottom: 0 }} titre="Organigramme"
              sousTitre={<>{organigramme.length} membre{organigramme.length > 1 ? 's' : ''} dans la hiérarchie · {educateursAffilies.filter(e => e.statut === 'accepte').length} éducateurs · {parentsClub.length} parents · {joueursInventaire.length} joueurs</>}
              actions={
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
                {canEditSection('organigramme') && (
                  <>
                    <button onClick={() => ouvrirModalOrganigramme(null)} style={st.btnSolid}>+ Ajouter un membre</button>
                    <button
                      onClick={() => setOrgImportMode(orgImportMode === 'excel' ? null : 'excel')}
                      style={{ background: orgImportMode === 'excel' ? colors.background.raised : 'transparent', border: `1px solid ${colors.border.default}`, borderRadius: forme.rayonCarte, color: colors.text.secondary, padding: '9px 14px', fontSize: '13px', fontWeight: 600, cursor: 'pointer', fontFamily: 'Barlow, sans-serif' }}
                    >
                      Importer Excel
                    </button>
                    <button
                      onClick={() => setOrgImportMode(orgImportMode === 'scan' ? null : 'scan')}
                      style={{ background: orgImportMode === 'scan' ? colors.background.raised : 'transparent', border: `1px solid ${colors.border.default}`, borderRadius: forme.rayonCarte, color: colors.text.secondary, padding: '9px 14px', fontSize: '13px', fontWeight: 600, cursor: 'pointer', fontFamily: 'Barlow, sans-serif' }}
                    >
                      Scanner un document
                    </button>
                  </>
                )}
                {organigramme.length > 0 && (
                  <>
                    <div style={{ position: 'relative' }}>
                      <span style={{ position: 'absolute', left: '11px', top: '50%', transform: 'translateY(-50%)', color: colors.text.secondary, display: 'flex', pointerEvents: 'none' }}><IcoSearch /></span>
                      <input
                        type="text"
                        placeholder="Rechercher un membre..."
                        value={orgSearchQuery}
                        onChange={e => setOrgSearchQuery(e.target.value)}
                        style={{ padding: '9px 14px 9px 36px', borderRadius: forme.rayonCarte, border: `1px solid ${colors.border.default}`, background: colors.background.base, color: colors.text.primary, fontSize: '13px', width: '220px', outline: 'none', boxSizing: 'border-box' }}
                      />
                    </div>
                    <button
                      onClick={() => {
                        const all = new Set(organigramme.map(m => `${m.nom} ${m.prenom}`.trim()))
                        setOrgExpandedNodes(orgExpandedNodes.size > 0 ? new Set() : all)
                      }}
                      style={{ background: colors.background.surface, border: `1px solid ${colors.border.default}`, borderRadius: forme.rayonCarte, color: colors.text.secondary, padding: '9px 14px', fontSize: '13px', cursor: 'pointer', whiteSpace: 'nowrap' }}
                    >
                      {orgExpandedNodes.size > 0 ? 'Tout réduire' : 'Tout développer'}
                    </button>
                  </>
                )}
              </div>
              } />

            {orgImportMode === 'excel' && (
              <div style={{ background: colors.background.surface, border: `1px solid ${colors.border.subtle}`, borderLeft: `4px solid ${colors.accent.amber}`, borderRadius: forme.rayonCarte, padding: '18px 20px' }}>
                <h3 style={{ margin: '0 0 10px', color: colors.text.primary, fontSize: '15px' }}>Import depuis Excel / CSV</h3>
                <p style={{ color: colors.text.secondary, fontSize: '13px', margin: '0 0 14px' }}>
                  Utilise le template avec les colonnes : <strong style={{ color: colors.text.primary }}>Nom, Prénom, Rôle, Département, Supérieur, Email, Téléphone</strong>
                </p>
                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
                  <button onClick={telechargerTemplateOrganigramme} style={{ background: 'transparent', border: `1px solid ${colors.border.default}`, borderRadius: forme.rayonCarte, color: colors.text.secondary, padding: '8px 16px', fontSize: '13px', cursor: 'pointer' }}>
                    Télécharger le template
                  </button>
                  <label style={{ background: colors.accent.amber, borderRadius: forme.rayonCarte, color: colors.black, padding: '8px 16px', fontSize: '13px', fontWeight: 700, cursor: 'pointer' }}>
                    Choisir un fichier
                    <input type="file" accept=".xlsx,.xls,.csv" onChange={importerOrganigrammeExcel} style={{ display: 'none' }} />
                  </label>
                  {orgImportLoading && <span style={{ color: colors.text.secondary, fontSize: '13px' }}>Import en cours…</span>}
                </div>
                <p style={{ color: colors.accent.amber, fontSize: '12px', margin: '10px 0 0' }}>Attention : l'import remplace l'organigramme actuel.</p>
              </div>
            )}

            {orgImportMode === 'scan' && (
              <div style={{ background: colors.background.surface, border: `1px solid ${colors.border.subtle}`, borderLeft: `4px solid ${couleurPrincipale}`, borderRadius: forme.rayonCarte, padding: '18px 20px' }}>
                <h3 style={{ margin: '0 0 10px', color: colors.text.primary, fontSize: '15px' }}>Scanner un organigramme</h3>
                <p style={{ color: colors.text.secondary, fontSize: '13px', margin: '0 0 14px' }}>
                  Photo d'un organigramme papier existant. L'IA extrait automatiquement les membres et la hiérarchie.
                </p>
                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
                  <label style={{ background: couleurPrincipale + '15', border: `1px solid ${couleurPrincipale}`, borderRadius: forme.rayonCarte, color: couleurPrincipale, padding: '8px 16px', fontSize: '13px', cursor: 'pointer' }}>
                    {orgScanFile ? orgScanFile.name : 'Choisir une image'}
                    <input type="file" accept="image/*" onChange={e => setOrgScanFile(e.target.files[0])} style={{ display: 'none' }} />
                  </label>
                  {orgScanFile && (
                    <button
                      onClick={scannerOrganigramme}
                      disabled={orgScanLoading}
                      style={{ background: couleurPrincipale, border: 'none', borderRadius: forme.rayonCarte, color: colors.accent.onBrand, padding: '8px 18px', fontSize: '13px', fontWeight: 700, cursor: orgScanLoading ? 'wait' : 'pointer', opacity: orgScanLoading ? 0.7 : 1 }}
                    >
                      {orgScanLoading ? libelleStatutGroq(orgScanStatus) : 'Analyser'}
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* ── FILTRES DÉPARTEMENTS ── */}
            {organigramme.length > 0 && (
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                {[...new Set(organigramme.map(m => m.departement || 'Autre'))].map(dept => {
                  const c = getDeptColor(dept, colors)
                  const actif = orgFiltreDepart === dept
                  return (
                    <button key={dept} onClick={() => setOrgFiltreDepart(actif ? null : dept)}
                      style={{ fontSize: '12px', fontWeight: 600, padding: '6px 14px', borderRadius: forme.rayonPastille, border: `1px solid ${actif ? c.border : colors.border.default}`, color: actif ? c.text : colors.text.secondary, background: actif ? c.bg : 'transparent', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span style={{ width: 7, height: 7, borderRadius: '50%', background: c.dot, display: 'inline-block', flexShrink: 0 }} />
                      {dept}
                    </button>
                  )
                })}
              </div>
            )}

            {/* ── CONTENU — 2 colonnes ── */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '20px', alignItems: 'start' }}>

              {/* Colonne gauche — arbre hiérarchique */}
              <div style={{ background: colors.background.surface, border: `1px solid ${colors.border.subtle}`, borderRadius: forme.rayonCarte, padding: '20px' }}>
                <p style={{ color: colors.text.secondary, fontSize: '11px', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', margin: '0 0 18px' }}>Hiérarchie du club</p>
                {organigramme.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '40px 20px', color: colors.text.dim }}>
                    <p style={{ fontSize: '16px', fontWeight: 600, margin: '0 0 8px', color: colors.text.dim }}>Aucun membre dans l'organigramme</p>
                    <p style={{ fontSize: '13px', margin: 0 }}>Ajoute un membre, importe un fichier Excel, ou scanne un document existant pour démarrer.</p>
                  </div>
                ) : (
                  <div style={{ overflowX: 'auto', paddingBottom: '20px' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', minWidth: '320px' }}>
                      {construireArbreOrganigramme(orgFiltreDepart ? organigramme.filter(m => (m.departement || 'Autre') === orgFiltreDepart) : organigramme).map((root, i) => (
                        <OrgNode
                          key={root.id || i} node={root} depth={0}
                          expandedNodes={orgExpandedNodes} onToggle={toggleOrgNode} searchQuery={orgSearchQuery}
                          canEdit={canEditSection('organigramme')} onEdit={ouvrirModalOrganigramme} onDelete={supprimerMembreOrganigramme}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Colonne droite — stats + éducateurs + parents */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                {(() => {
                  const educateursAcceptes = educateursAffilies.filter(e => e.statut === 'accepte')
                  const membresDirection = organigramme.filter(m => (m.departement || 'Autre') === 'Direction').length
                  const q = parentsSearchQuery.trim().toLowerCase()
                  const parentsFiltres = !q ? parentsClub : parentsClub.filter(p => [
                    p.prenom, p.nom, p.profession, p.joueur?.prenom, p.joueur?.nom, p.joueur?.categorie, p.joueur?.niveau_equipe,
                  ].some(v => v?.toLowerCase().includes(q)))

                  return (
                    <>
                      {/* Stats rapides */}
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px' }}>
                        {[
                          { label: 'Direction', value: membresDirection, color: colors.text.primary },
                          { label: 'Éducateurs', value: educateursAcceptes.length, color: colors.accent.blue },
                          { label: 'Parents', value: parentsClub.length, color: colors.accent.amber },
                        ].map(s => (
                          <div key={s.label} style={{ background: colors.background.surface, border: `1px solid ${colors.border.subtle}`, borderRadius: forme.rayonCarte, padding: '14px 16px' }}>
                            <div style={{ ...styleEtiquette(colors), fontSize: '11px' }}>{s.label}</div>
                            <div style={{ ...styleChiffreHeros(colors, 28), marginTop: '6px' }}>{s.value}</div>
                          </div>
                        ))}
                      </div>

                      {/* Staff du club : les comptes de l'onglet Staff, avec leur rôle (lecture seule ici) */}
                      <div style={{ background: colors.background.surface, border: `1px solid ${colors.border.subtle}`, borderRadius: forme.rayonCarte, overflow: 'hidden' }}>
                        <div style={{ padding: '14px 18px', borderBottom: `1px solid ${colors.border.subtle}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                          <span style={{ color: colors.text.secondary, fontWeight: 700, fontSize: '11px', letterSpacing: '0.08em', textTransform: 'uppercase' }}>Staff du club · {staffMembers.length}</span>
                          {canViewSection('staff') && (
                            <button onClick={() => { setMonClubEtape('staff'); setActiveCategorie('administratif'); setActiveTab('mon_club') }}
                              style={{ background: 'transparent', border: 'none', color: colors.accent.brand, fontWeight: 700, fontSize: '12px', cursor: 'pointer', padding: 0 }}>
                              Gérer le staff
                            </button>
                          )}
                        </div>
                        {staffMembers.length === 0 ? (
                          <p style={{ color: colors.text.disabled, fontSize: '13px', fontStyle: 'italic', padding: '14px 18px', margin: 0 }}>Aucun membre du staff pour l'instant.</p>
                        ) : (
                          <div style={{ display: 'flex', flexDirection: 'column' }}>
                            {staffMembers.map(m => (
                              <div key={m.id} style={{ padding: '10px 18px', borderTop: `1px solid ${colors.border.subtle}`, display: 'flex', justifyContent: 'space-between', gap: '10px', alignItems: 'baseline' }}>
                                <span style={{ color: colors.text.primary, fontWeight: 600, fontSize: '13px', textTransform: 'capitalize' }}>{`${m.membre?.prenom || ''} ${m.membre?.nom || ''}`.trim().toLowerCase() || 'Nom non renseigné'}</span>
                                <span style={{ color: colors.text.secondary, fontSize: '12px', fontWeight: 600 }}>{ROLE_STAFF_LABEL(m.role)}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Éducateurs */}
                      <div style={{ background: colors.background.surface, border: `1px solid ${colors.border.subtle}`, borderRadius: forme.rayonCarte, overflow: 'hidden' }}>
                        <div style={{ padding: '14px 18px', borderBottom: `1px solid ${colors.border.subtle}` }}>
                          <span style={{ color: colors.text.secondary, fontWeight: 700, fontSize: '11px', letterSpacing: '0.08em', textTransform: 'uppercase' }}>Éducateurs · {educateursAcceptes.length}</span>
                        </div>
                        {educateursAcceptes.length === 0 ? (
                          <p style={{ color: colors.text.disabled, fontSize: '13px', fontStyle: 'italic', padding: '14px 18px', margin: 0 }}>Aucun éducateur affilié pour l'instant.</p>
                        ) : (
                          <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: '1px', background: colors.border.subtle }}>
                            {educateursAcceptes.map(e => (
                              <div key={e.id} onClick={() => setEducateurOrgDetail(e)}
                                style={{ background: colors.background.surface, padding: '12px 14px', display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }}>
                                <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: colors.accent.blue + '15', display: 'flex', alignItems: 'center', justifyContent: 'center', color: colors.accent.blue, fontWeight: 700, fontSize: '12px', flexShrink: 0, overflow: 'hidden' }}>
                                  {e.educateur?.avatar_url
                                    ? <img src={e.educateur.avatar_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                    : `${e.educateur?.prenom?.[0] || ''}${e.educateur?.nom?.[0] || ''}`}
                                </div>
                                <div style={{ minWidth: 0 }}>
                                  <div style={{ color: colors.text.primary, fontWeight: 600, fontSize: '13px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', textTransform: 'capitalize' }}>{`${e.educateur?.prenom || ''} ${e.educateur?.nom || ''}`.toLowerCase()}</div>
                                  <div style={{ color: colors.accent.blue, fontSize: '11px', fontWeight: 600 }}>
                                    {categories.find(c => c.educateur_id === e.educateur_id)?.nom || 'Éducateur'}
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Parents — liste compacte scrollable */}
                      <div style={{ background: colors.background.surface, border: `1px solid ${colors.border.subtle}`, borderRadius: forme.rayonCarte, overflow: 'hidden' }}>
                        <div style={{ padding: '12px 18px', borderBottom: `1px solid ${colors.border.subtle}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                          <span style={{ color: colors.text.secondary, fontWeight: 700, fontSize: '11px', letterSpacing: '0.08em', textTransform: 'uppercase' }}>Parents · {parentsClub.length}</span>
                          {parentsClub.length > 0 && (
                            <input placeholder="Rechercher..." value={parentsSearchQuery} onChange={e => setParentsSearchQuery(e.target.value)}
                              style={{ padding: '5px 10px', borderRadius: forme.rayonCarte, border: `1px solid ${colors.border.default}`, background: colors.background.surface, color: colors.text.primary, fontSize: '12px', width: '130px', outline: 'none' }} />
                          )}
                        </div>
                        {parentsClub.length === 0 ? (
                          <p style={{ color: colors.text.disabled, fontSize: '13px', fontStyle: 'italic', padding: '14px 18px', margin: 0 }}>Aucun parent enregistré pour l'instant.</p>
                        ) : parentsFiltres.length === 0 ? (
                          <p style={{ color: colors.text.disabled, fontSize: '13px', fontStyle: 'italic', padding: '14px 18px', margin: 0 }}>Aucun parent ne correspond à cette recherche.</p>
                        ) : (
                          <div style={{ maxHeight: '300px', overflowY: 'auto' }}>
                            {parentsFiltres.map(p => (
                              <div key={p.id} onClick={() => setParentDetail(p)}
                                style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '9px 18px', borderBottom: `1px solid ${colors.border.subtle}`, cursor: 'pointer' }}>
                                <div style={{ width: 30, height: 30, borderRadius: '50%', background: colors.accent.green + '15', color: colors.accent.green, fontWeight: 700, fontSize: '11px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                  {p.prenom?.[0]}{p.nom?.[0]}
                                </div>
                                <div style={{ flex: 1, minWidth: 0 }}>
                                  <div style={{ color: colors.text.secondary, fontSize: '13px', fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.prenom} {p.nom}</div>
                                  {p.profession && <div style={{ color: colors.text.secondary, fontSize: '11px' }}>{p.profession}</div>}
                                </div>
                                {p.joueur && <span style={{ fontSize: '11px', fontWeight: 600, flexShrink: 0, padding: '2px 8px', borderRadius: '6px', color: colors.text.secondary, background: colors.background.raised }}>Parent de {p.joueur.prenom}</span>}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </>
                  )
                })()}
              </div>
            </div>

            {/* ── Modale détail éducateur (organigramme) ── */}
            {educateurOrgDetail && (() => {
              const cat = categories.find(c => c.educateur_id === educateurOrgDetail.educateur_id)
              return (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>
                  <div style={{ ...st.card, width: '100%', maxWidth: '400px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                      <p style={{ margin: 0, fontWeight: 700, fontSize: '16px' }}>{educateurOrgDetail.educateur?.prenom} {educateurOrgDetail.educateur?.nom}</p>
                      {croixModaleInv('Fermer', () => setEducateurOrgDetail(null))}
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      {[
                        { label: 'Email', val: educateurOrgDetail.educateur?.email },
                        { label: 'Téléphone', val: educateurOrgDetail.educateur?.telephone ? (
                          <a href={`tel:${educateurOrgDetail.educateur.telephone}`} style={{ color: colors.accent.blue, textDecoration: 'none', fontWeight: 600 }}>{educateurOrgDetail.educateur.telephone}</a>
                        ) : null },
                        { label: 'Catégorie gérée', val: cat ? `${cat.nom} — Équipe ${cat.equipe}` : null },
                        { label: 'Affilié depuis', val: educateurOrgDetail.created_at ? new Date(educateurOrgDetail.created_at).toLocaleDateString('fr-FR') : null },
                      ].map(({ label, val }) => val && (
                        <div key={label} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: `1px solid ${colors.border.default}` }}>
                          <span style={{ color: colors.text.secondary, fontSize: '12px' }}>{label}</span>
                          <span style={{ color: colors.text.secondary, fontSize: '13px', fontWeight: 600 }}>{val}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )
            })()}

            {/* ── Joueurs par catégorie ── */}
            <div style={{ marginTop: '8px' }}>
              <p style={{ color: colors.text.secondary, fontWeight: 700, fontSize: '11px', letterSpacing: '0.08em', textTransform: 'uppercase', margin: '0 0 4px' }}>Joueurs · {joueursInventaire.length}</p>
              <p style={{ color: colors.text.secondary, fontSize: '12px', margin: '0 0 14px' }}>Effectif du club groupé par catégorie — clique sur un joueur pour voir sa fiche et ses parents rattachés.</p>
              {joueursInventaire.length === 0 ? (
                <p style={{ color: colors.text.disabled, fontSize: '13px', fontStyle: 'italic' }}>Aucun joueur pour l'instant.</p>
              ) : (() => {
                const parCategorie = joueursInventaire.reduce((acc, j) => {
                  const cat = resoudreCategorie(j) || 'Sans catégorie'
                  ;(acc[cat] ||= []).push({ ...j, categorieResolue: cat })
                  return acc
                }, {})
                return Object.entries(parCategorie).sort(([a], [b]) => a.localeCompare(b)).map(([categorie, joueurs]) => {
                  const ouverte = !categoriesJoueursFermees.has(categorie)
                  return (
                    <div key={categorie} style={{ marginBottom: '10px' }}>
                      <div
                        onClick={() => setCategoriesJoueursFermees(prev => {
                          const next = new Set(prev)
                          if (next.has(categorie)) next.delete(categorie); else next.add(categorie)
                          return next
                        })}
                        style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px', padding: '9px 14px', borderRadius: forme.rayonCarte, background: colors.background.surface, border: `1px solid ${colors.border.subtle}`, cursor: 'pointer' }}>
                        <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: getCategoryColor(categorie) }} />
                        <span style={{ fontSize: '13px', fontWeight: 700, color: colors.text.primary }}>{labelCategorie(categorie)}</span>
                        <span style={{ color: colors.text.secondary, fontSize: '12px', flex: 1 }}>{joueurs.length} joueur{joueurs.length > 1 ? 's' : ''}</span>
                        <span style={{ color: colors.text.secondary, display: 'flex' }}><IcoChevronBasClub ouvert={ouverte} /></span>
                      </div>
                      {ouverte && (
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: '8px', marginBottom: '18px' }}>
                          {joueurs.map(j => (
                            <div key={j.id}
                              onClick={() => setJoueurOrgDetail(j)}
                              style={{ display: 'flex', alignItems: 'center', gap: '10px', background: colors.background.surface, border: `1px solid ${colors.border.subtle}`, borderRadius: forme.rayonCarte, padding: '9px 12px', cursor: 'pointer', minWidth: 0 }}>
                              <PhotoPersonne personne={j} taille={32} />
                              <div style={{ minWidth: 0 }}>
                                <p style={{ color: colors.text.primary, fontWeight: 700, fontSize: '13px', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{j.prenom} {j.nom}</p>
                                <p style={{ color: colors.text.secondary, fontSize: '11px', margin: '1px 0 0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{j.poste || '—'}</p>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )
                })
              })()}
            </div>
          </div>
  )

  // Staff : visible/éditable selon la matrice de permissions ; « Accès du bureau » reste réservé au président.
  const ecranStaff = () => {
          // Un rôle délégué (can_edit sur 'staff', pas le propriétaire réel du compte club)
          // ne doit jamais pouvoir s'assigner ou assigner à quelqu'un d'autre le rôle
          // 'président', qui donnerait un accès total non restreint.
          const rolesAssignables = monRole === 'president' ? ROLES_STAFF : ROLES_STAFF.filter(r => r.val !== 'president')
          // V2 : membres d'abord (photo, rôle), panneau latéral unique pour
          // ajouter un compte existant ou inviter par email.
          const eyebrowSf = { ...styleEtiquette(colors), fontSize: '11px' }
          const carteSf = { ...styleCarte(colors), padding: isMobile ? '14px' : '18px 20px' }
          const nomPropre = (p, n) => `${p || ''} ${n || ''}`.trim().toLowerCase()
          return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            <TitreEcran as="h2" style={{ marginBottom: 0 }} titre="Staff & permissions"
              sousTitre={`${staffMembers.length + 1} membre${staffMembers.length ? 's' : ''} ont accès au dashboard du club.`}
              actions={monRole === 'president' && (
                <button className={CLASSE_BOUTON_SECONDAIRE} onClick={() => { setMonClubEtape('bureau'); setActiveCategorie('administratif'); setActiveTab('mon_club') }}
                  style={styleBoutonSecondaire(colors)}>
                  <IcoDroitsClub /> Accès du bureau
                </button>
              )} />

            <div style={{ display: 'grid', gridTemplateColumns: isMobile || !canEditSection('staff') ? '1fr' : 'minmax(0,1fr) 340px', gap: '20px', alignItems: 'start' }}>
              {/* Membres */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', minWidth: 0 }}>
                <p style={{ ...eyebrowSf, marginBottom: '4px' }}>{t('club_membres_staff_titre', lang)} · {staffMembers.length + 1}</p>
                <div style={{ ...carteSf, padding: '12px 16px', display: 'flex', alignItems: 'center', gap: '12px' }}>
                  {club?.avatar_url
                    ? <img src={club.avatar_url} alt="" style={{ width: 40, height: 40, borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }} />
                    : <span style={{ width: 40, height: 40, borderRadius: '50%', background: couleurPrincipale + '22', color: couleurPrincipale, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, flexShrink: 0 }}>{(club?.club || club?.prenom || '?')[0]}</span>}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ margin: 0, fontWeight: 700, fontSize: '14px' }}>{club?.club || club?.prenom} <span style={{ fontSize: '11px', fontWeight: 600, color: colors.text.secondary }}>· {t('club_vous', lang).replace(/[()]/g, '')}</span></p>
                    <p style={{ margin: '2px 0 0', fontSize: '11px', color: colors.text.secondary }}>Compte du club · accès complet</p>
                  </div>
                  <span style={{ background: ROLE_BADGE_STYLE('president').bg, color: ROLE_BADGE_STYLE('president').color, padding: '3px 9px', borderRadius: '6px', fontSize: '11px', fontWeight: 700, flexShrink: 0 }}>{t('club_president_badge', lang)}</span>
                </div>
                {staffMembers.map(m => {
                  const badgeC = ROLE_BADGE_STYLE(m.role)
                  return (
                    <div key={m.id} style={{ ...carteSf, padding: '12px 16px', display: 'flex', alignItems: 'center', gap: '12px', flexWrap: isMobile ? 'wrap' : 'nowrap' }}>
                      <PhotoPersonne personne={m.membre} taille={40} />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <p style={{ margin: 0, fontWeight: 700, fontSize: '14px', textTransform: 'capitalize', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{nomPropre(m.membre?.prenom, m.membre?.nom) || 'Nom non renseigné'}</p>
                        <p style={{ margin: '2px 0 0', fontSize: '12px', fontWeight: 600, color: colors.text.secondary }}>{ROLE_STAFF_LABEL(m.role)}</p>
                      </div>
                      {canEditSection('staff') ? (
                        <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                          <select style={{ ...st.input, width: 'auto', padding: '7px 10px', fontSize: '12px' }} value={m.role} onChange={e => modifierRoleStaff(m.id, e.target.value)}>
                            {rolesAssignables.map(r => <option key={r.val} value={r.val}>{r.label}</option>)}
                          </select>
                          <button onClick={() => retirerStaff(m.id)} title={t('club_retirer', lang)} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '32px', height: '32px', borderRadius: forme.rayonCarte, border: `1px solid ${colors.accent.red}40`, background: 'transparent', color: colors.accent.red, cursor: 'pointer' }}><IcoSortieClub /></button>
                        </div>
                      ) : (
                        <span style={{ background: badgeC.bg, color: badgeC.color, padding: '3px 9px', borderRadius: '6px', fontSize: '11px', fontWeight: 700 }}>{ROLE_STAFF_LABEL(m.role)}</span>
                      )}
                    </div>
                  )
                })}
                {staffMembers.length === 0 && (
                  <p style={{ margin: '4px 0 0', fontSize: '12px', color: colors.text.secondary }}>Ajoute un directeur sportif, un secrétaire ou un trésorier pour partager la gestion du club.</p>
                )}
              </div>

              {/* Ajouter / inviter */}
              {canEditSection('staff') && (
                <div style={{ ...carteSf, display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  <p style={eyebrowSf}>Ajouter au staff</p>
                  <div>
                    <label style={st.label}>Rôle attribué</label>
                    <select style={st.input} value={roleAAssigner} onChange={e => setRoleAAssigner(e.target.value)}>
                      {rolesAssignables.map(r => <option key={r.val} value={r.val}>{r.label}</option>)}
                    </select>
                  </div>
                  <div>
                    <label style={st.label}>Compte existant</label>
                    <div style={{ position: 'relative' }}>
                      <span style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: colors.text.secondary, display: 'flex', pointerEvents: 'none' }}><IcoSearch /></span>
                      <input style={{ ...st.input, paddingLeft: '38px' }} placeholder={t('club_rechercher_membre_placeholder', lang)} value={searchStaff} onChange={e => rechercherUtilisateurs(e.target.value)} />
                    </div>
                    {resultatsStaff.length > 0 && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '8px' }}>
                        {resultatsStaff.map(u => {
                          const dejaMembre = staffMembers.some(m => m.user_id === u.id)
                          return (
                            <div key={u.id} style={{ display: 'flex', alignItems: 'center', gap: '10px', background: colors.background.base, borderRadius: forme.rayonCarte, padding: '8px 10px' }}>
                              <PhotoPersonne personne={u} taille={28} />
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <p style={{ margin: 0, fontWeight: 600, fontSize: '13px' }}>{u.prenom} {u.nom}</p>
                                {u.plan && <p style={{ margin: '1px 0 0', fontSize: '11px', color: colors.text.secondary }}>{u.plan}</p>}
                              </div>
                              <button onClick={() => ajouterStaff(u.id)} disabled={dejaMembre || addingStaffId === u.id}
                                style={{ ...st.btnSolid, opacity: dejaMembre ? 0.4 : 1, fontSize: '12px', padding: '6px 12px' }}>
                                {dejaMembre ? t('club_deja_staff', lang) : addingStaffId === u.id ? '...' : 'Ajouter'}
                              </button>
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>
                  <div style={{ height: 1, background: colors.border.subtle }} />
                  <div>
                    <label style={st.label}>Inviter par email</label>
                    <p style={{ margin: '0 0 8px', fontSize: '11px', color: colors.text.secondary, lineHeight: 1.5 }}>Pour une personne sans compte : elle reçoit un email pour créer son mot de passe et rejoindre le staff en tant que {ROLE_STAFF_LABEL(roleAAssigner)}.</p>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <input style={{ ...st.input, flex: 1, minWidth: 0 }} type="email" placeholder="email@exemple.com" value={inviteEmail} onChange={e => setInviteEmail(e.target.value)} onKeyDown={e => e.key === 'Enter' && inviterStaff()} />
                      <button onClick={inviterStaff} disabled={invitingStaff || !inviteEmail.trim()} style={{ ...st.btnSolid, display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12px', padding: '6px 12px', opacity: invitingStaff || !inviteEmail.trim() ? 0.5 : 1 }}>
                        <IcoMail /> {invitingStaff ? '...' : t('club_inviter', lang)}
                      </button>
                    </div>
                    {inviteMessage && (
                      <p style={{ margin: '8px 0 0', fontSize: '12px', color: inviteMessage.type === 'ok' ? colors.accent.success : colors.accent.red }}>{inviteMessage.texte}</p>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
          )
  }

  return (
    <div style={st.page}>
      {(() => {
        // Ouverture automatique : jamais par-dessus le guide d'accueil (tant
        // qu'il n'est pas terminé) ni pour une page non autorisée.
        const permission = ['categories', 'educateurs', 'classements', 'planning', 'projet_sportif', 'tournoi'].includes(pageTuto) || pageTuto.startsWith('projet_sportif_') ? 'sportif' : pageTuto === 'projets' ? 'evenements' : pageTuto.startsWith('mon_club_') ? 'mon_club' : pageTuto
        const auto = moi?.id && PAGES_TUTORIEL_CLUB.includes(pageTuto) && canViewSection(permission)
          && tutorielDejaVu(`onboarding_${clubId}`, clubId) && !tutorielDejaVu(`club_${pageTuto}`, moi.id)
        const page = tutoOuvert || (auto ? pageTuto : null)
        if (!page) return null
        const fermer = () => { marquerTutorielVu(`club_${page}`, moi?.id); setTutoOuvert(null); setTutoMaj(n => n + 1) }
        return <TutorielClub page={page} accent={couleurPrincipale} onFermer={fermer} />
      })()}
      <OnboardingGuide key={onboardingKey} rejouer={onboardingKey > 0} userId={clubId} steps={clubOnboardingSteps} accentColor={couleurPrincipale} />
      <FloatingHelper userId={clubId} onReplayOnboarding={replayOnboarding} faq={CLUB_FAQ} accentColor={couleurPrincipale} estAccueil={activeTab === 'accueil'} masque={showEvenementForm || showProjetForm} />

      <NotificationBanner userId={clubId} cibles={['tous', 'clubs']} />

      <div style={{ display: 'flex', alignItems: 'stretch' }}>
        {/* ── SIDEBAR — fixe en desktop, drawer coulissant en mobile ── */}
        {isMobile && sidebarOpen && (
          <div className="df-drawer-backdrop" onClick={() => setSidebarOpen(false)} style={{ position: 'fixed', inset: 0, zIndex: 90 }} />
        )}
        <div className="df-menu df-drawer" data-ouvert={isMobile && sidebarOpen} style={{
          width: '240px',
          display: 'flex', flexDirection: 'column', flexShrink: 0, minHeight: '100vh',
          ...(isMobile ? {
            position: 'fixed', top: 0, left: sidebarOpen ? 0 : '-240px', height: '100%', zIndex: 100,
            overflowY: 'auto', paddingTop: 'env(safe-area-inset-top, 0px)',
          } : {
            position: 'sticky', top: 0, height: '100vh', overflowY: 'auto',
          }),
        }}>
          <div style={{ padding: '18px 16px 14px', borderBottom: BORDURE_MENU }}>
            <EnTeteMenu logoUrl={club?.image_hero_url || club?.avatar_url} />
            <p style={{ margin: '12px 0 0', fontWeight: 800, fontSize: '14px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {club?.club || t('club_mon_club', lang)}
            </p>
            <p style={{ margin: '2px 0 0', fontSize: '11px', color: 'var(--menu-text-muted, #FFFFFF)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {categories.length} {categories.length !== 1 ? t('club_categorie_plur', lang) : t('club_categorie_sing', lang)} · {educateursAcceptes.length} {educateursAcceptes.length !== 1 ? t('club_educateur_affilie_plur', lang) : t('club_educateur_affilie_sing', lang)}
            </p>
          </div>

          <div style={{ flex: 1, overflowY: 'auto', padding: '0 10px 8px' }}>
            <style>{menuLateralCss}</style>
            {renderNavSection('cat-accueil', t('club_accueil', lang), NAV_GENERAL)}
            {renderNavSection('cat-sportif', t('club_sportif', lang), NAV_SPORTIF)}
            {renderNavSection('cat-administratif', t('club_administratif', lang), NAV_ADMINISTRATIF)}
          </div>

          {isMobile && (
            <div style={{ padding: '14px 16px', borderTop: BORDURE_MENU, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}>
              {renderControlesUtilitaires()}
              <button className="df-menu-contour" style={{ width: 'auto', fontSize: '13px', padding: '6px 14px' }} onClick={handleLogout}>
                {t('btn_deconnexion', lang)}
              </button>
            </div>
          )}
        </div>

        {/* ── COLONNE PRINCIPALE ── */}
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', paddingBottom: 80 }}>
          <div className="df-topbar" style={{
            ...coqueVars(colors, colors.accent.green),
            padding: isMobile ? 'calc(8px + env(safe-area-inset-top, 0px)) 1rem 8px' : '0 1.5rem',
            height: isMobile ? 'auto' : '56px', minHeight: '56px',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
              {isMobile && (
                <button className="df-burger" onClick={() => setSidebarOpen(true)} aria-label="Ouvrir le menu">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                    <line x1="4" y1="7" x2="20" y2="7" /><line x1="4" y1="12" x2="20" y2="12" /><line x1="4" y1="17" x2="20" y2="17" />
                  </svg>
                </button>
              )}
              <span style={{ fontWeight: 800, fontSize: isMobile ? '14px' : '15px', color: colors.text.primary, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {activeTab === 'outil_verrouille' ? '' : TITRES_SECTION[activeTab]}
              </span>
              {PAGES_TUTORIEL_CLUB.includes(pageTuto) && (
                <BoutonTutoriel onClick={() => setTutoOuvert(pageTuto)} style={isMobile ? { padding: '6px 10px', minHeight: '32px', fontSize: '12px' } : { padding: '6px 12px', minHeight: '34px' }} />
              )}
            </div>
            {!isMobile ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0 }}>
                {renderControlesUtilitaires()}
                <ThemeToggleButton />
                <button style={{ ...st.btnSecondary, fontSize: '13px', padding: '8px 14px' }} onClick={handleLogout}>
                  {t('btn_deconnexion', lang)}
                </button>
              </div>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                <ThemeToggleButton />
              </div>
            )}
          </div>

          <div style={st.content}>
        {PHOTO_SEULE.includes(activeTab) && (
          <div style={{ marginBottom: '18px', borderRadius: '12px', overflow: 'hidden', height: 'clamp(130px, 24vw, 300px)', background: '#0d0f12' }}>
            <img src={`/images/bannieres-club/${BANNIERE_PAR_ONGLET[activeTab]}.jpg`} alt={TITRES_SECTION[activeTab] || ''} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
          </div>
        )}
        {BANNIERE_PAR_ONGLET[activeTab] && !PHOTO_SEULE.includes(activeTab) && (
          <BanniereEcran
            titre={TITRES_SECTION[activeTab]}
            sousTitre={club?.club || undefined}
            ecusson={<EcussonClub nom={club?.club} logo={club?.avatar_url || null} taille={isMobile ? 56 : 76} />}
            couleur={couleurPrincipale}
            photoUrl={`/images/bannieres-club/${BANNIERE_PAR_ONGLET[activeTab]}.jpg`}
          />
        )}

        {/* ── ACCUEIL ── */}
        {activeTab === 'accueil' && bandeauPlaces}
        {activeTab === 'accueil' && (
          <AccueilClub
            clubId={clubId}
            categories={categories}
            educateursAcceptes={educateursAcceptes}
            educateursEnAttente={educateursEnAttente}
            joueursClub={joueursClub}
            matchsClub={matchsClub}
            evenementsClub={evenementsClub}
            setActiveCategorie={setActiveCategorie}
            setActiveTab={setActiveTab}
            lang={lang}
            isMobile={isMobile}
            couleurPrincipale={couleurPrincipale}
            email={club?.email}
            peutVoir={outils.menuVisible}
            slogan={club?.slogan || ''}
            imageFond={club?.image_fond_url || null}
            imageLogo={club?.image_hero_url || null}
            competition={infosCompetition}
          />
        )}
        {activeTab === 'accueil' && clubId && monUserId && clubId === monUserId && (
          <ClotureSaisonClub clubId={clubId} userId={monUserId} categories={categories} />
        )}

        {entreeActive && activeTab !== 'stages' && ongletsGroupe}

        {/* ── CATÉGORIES ── */}
        {activeTab === 'categories' && canViewSection('sportif') && (() => {
          // V2 : en-tête avec chiffres globaux, une carte par catégorie, une
          // ligne par équipe (éducateur en photo, nombre de joueurs, bilan V/N/D).
          // Rattachement joueurs/matchs : club_categorie_id en priorité, repli sur
          // l'éducateur seulement s'il n'encadre qu'une équipe (même règle que
          // catLabel à l'accueil).
          const equipeDe = (ligne) => {
            if (ligne.club_categorie_id) return ligne.club_categorie_id
            const candidats = categories.filter(c => c.educateur_id === ligne.educateur_id)
            return candidats.length === 1 ? candidats[0].id : null
          }
          const statsEquipe = {}
          categories.forEach(c => { statsEquipe[c.id] = { joueurs: 0, v: 0, n: 0, d: 0 } })
          joueursClub.forEach(j => { const id = equipeDe(j); if (statsEquipe[id]) statsEquipe[id].joueurs++ })
          matchsClub.forEach(m => {
            const id = equipeDe(m)
            if (!statsEquipe[id] || m.score_nous === '' || m.score_nous == null || m.score_eux === '' || m.score_eux == null) return
            const res = resultatMatch(m)
            if (res === 'V') statsEquipe[id].v++; else if (res === 'D') statsEquipe[id].d++; else statsEquipe[id].n++
          })
          const photoEducateur = (id) => educateursAcceptes.find(e => e.educateur_id === id)?.educateur
          const nbSansEducateur = categories.filter(c => !c.educateur_id).length
          if (vueCategories === 'liste') {
            return <ListeCategories clubId={clubId} equipes={categories} peutCreer={clubId === monUserId} accentColor={couleurPrincipale}
              onCreer={() => setVueCategories('creer')} onConvocations={(c) => { setCategorieGrille(c); setVueCategories('grille') }}
              onChangerMode={(c) => { setCategorieMode(c); setVueCategories('mode') }} onRetour={() => setVueCategories('equipes')} onChange={() => chargerCategories(clubId)} />
          }
          if (vueCategories === 'grille' && categorieGrille) {
            return <GrilleConvocations key={categorieGrille.id} categorie={categorieGrille} userId={monUserId} estClub={clubId === monUserId} accentColor={couleurPrincipale}
              filAriane={[{ label: 'Catégories & Équipes', onClick: () => setVueCategories('equipes') }, { label: 'Catégories', onClick: () => setVueCategories('liste') }]}
              onRetour={() => setVueCategories('liste')} />
          }
          if (vueCategories === 'mode' && categorieMode && clubId === monUserId) {
            return <ChangerModeCategorie key={categorieMode.id} categorie={categorieMode} accentColor={couleurPrincipale}
              filAriane={[{ label: 'Catégories & Équipes', onClick: () => setVueCategories('equipes') }, { label: 'Catégories', onClick: () => setVueCategories('liste') }]}
              onRetour={() => setVueCategories('liste')} onTermine={async () => { await chargerCategories(clubId); setVueCategories('liste') }} />
          }
          if (vueCategories === 'creer' && clubId === monUserId) {
            return <CreerCategorie clubId={clubId} quotaEquipes={club?.quota_equipes ?? null} nbEquipesClub={categories.length} accentColor={couleurPrincipale}
              onTermine={async () => { await chargerCategories(clubId); setVueCategories('liste') }}
              onRetour={() => setVueCategories('liste')} onRetourEquipes={() => setVueCategories('equipes')} />
          }
          return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            <TitreEcran
              titre="Catégories & Équipes"
              sousTitre={<>
                {categories.length} équipe{categories.length > 1 ? 's' : ''} · {educateursAcceptes.length} éducateur{educateursAcceptes.length > 1 ? 's' : ''} · {joueursClub.length} joueur{joueursClub.length > 1 ? 's' : ''}
                {nbSansEducateur > 0 && (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', marginLeft: '8px', verticalAlign: 'bottom' }}>
                    <span style={{ color: colors.accent.orange, display: 'inline-flex' }}><Icone icone={TriangleAlert} taille={16} /></span>
                    {nbSansEducateur} sans éducateur
                  </span>
                )}
              </>}
              style={{ marginBottom: 0 }}
              actions={<>
                <BoutonHistoriqueSaison onClick={() => setHistoriqueSaison({ vue: 'equipe' })} />
                {canEditSection('sportif') && (
                  <button className={CLASSE_BOUTON} onClick={() => { setNewCategorie({ nom: 'U13', equipe: 'A', educateur_id: '' }); setShowAddCategorie(true) }}
                    style={styleBoutonPrincipal(colors)}>
                    <Icone icone={Plus} />{t('club_ajouter_categorie', lang)}
                  </button>
                )}
              </>}
            />

            {canEditSection('sportif') && (
              <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: '12px' }}>
                <div style={styleCarte(colors)}>
                  <Etiquette as="p">Les équipes</Etiquette>
                  <p style={{ margin: '8px 0 0', fontSize: '14px', color: colors.text.secondary, lineHeight: 1.5 }}>
                    C'est ce que vous voyez ci-dessous : chaque équipe (U13 A, U13 B…) avec son éducateur et ses joueurs. Ajoutez une équipe avec le bouton en haut.
                  </p>
                </div>
                <div style={styleCarteLiseree(colors)}>
                  <Etiquette as="p">L'organisation des catégories</Etiquette>
                  <p style={{ margin: '8px 0 0', fontSize: '14px', color: colors.text.secondary, lineHeight: 1.5 }}>
                    Quand une catégorie a plusieurs équipes, choisissez si chaque équipe garde sa propre liste de joueurs, ou si toutes partagent une seule liste (effectif commun).
                  </p>
                  <button className={CLASSE_BOUTON_SECONDAIRE} onClick={() => setVueCategories('liste')} style={{ ...styleBoutonSecondaire(colors), marginTop: '12px' }}>
                    Choisir l'organisation des catégories
                  </button>
                </div>
              </div>
            )}

            {showAddCategorie && (
              <div style={styleCarte(colors)}>
                <Etiquette as="p" style={{ marginBottom: '12px' }}>Nouvelle équipe</Etiquette>
                <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr 2fr', gap: '12px', marginBottom: '14px' }}>
                  <div>
                    <label htmlFor="cat-nouvelle-categorie" style={{ ...styleEtiquette(colors), display: 'block', marginBottom: '6px' }}>{t('equipe_categorie', lang)}</label>
                    <select id="cat-nouvelle-categorie" className={CLASSE_CHAMP} style={styleChamp(colors)} value={newCategorie.nom} onChange={e => setNewCategorie(p => ({ ...p, nom: e.target.value }))}>
                      <optgroup label="Masculin">
                        {CATEGORIES_MASCULIN.map(c => <option key={c} value={c}>{labelCategorie(c)}</option>)}
                      </optgroup>
                      <optgroup label="Féminin">
                        {CATEGORIES_FEMININ.map(c => <option key={c} value={c}>{labelCategorie(c)}</option>)}
                      </optgroup>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="cat-nouvelle-equipe" style={{ ...styleEtiquette(colors), display: 'block', marginBottom: '6px' }}>{t('club_equipe_label', lang)}</label>
                    <select id="cat-nouvelle-equipe" className={CLASSE_CHAMP} style={styleChamp(colors)} value={newCategorie.equipe} onChange={e => setNewCategorie(p => ({ ...p, equipe: e.target.value }))}>
                      {EQUIPES.map(e => <option key={e}>{e}</option>)}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="cat-nouvelle-educateur" style={{ ...styleEtiquette(colors), display: 'block', marginBottom: '6px' }}>{t('club_educateur_responsable', lang)}</label>
                    <select id="cat-nouvelle-educateur" className={CLASSE_CHAMP} style={styleChamp(colors)} value={newCategorie.educateur_id} onChange={e => setNewCategorie(p => ({ ...p, educateur_id: e.target.value }))}>
                      <option value="">{t('club_aucun_educateur_instant', lang)}</option>
                      {educateursAcceptes.map(e => (
                        <option key={e.educateur_id} value={e.educateur_id}>{e.educateur?.prenom} {e.educateur?.nom}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button className={CLASSE_BOUTON} style={styleBoutonPrincipal(colors)} onClick={ajouterCategorie} disabled={savingCategorie}>{savingCategorie ? t('jp_ajout_cours', lang) : t('btn_ajouter', lang)}</button>
                  <button className={CLASSE_BOUTON_SECONDAIRE} style={styleBoutonSecondaire(colors)} onClick={() => setShowAddCategorie(false)}>{t('btn_annuler', lang)}</button>
                </div>
              </div>
            )}

            {categories.length === 0 ? (
              <div style={{ ...styleCarte(colors), textAlign: 'center', padding: '3rem 1.5rem' }}>
                <p style={{ margin: 0, color: colors.text.secondary, fontWeight: 600 }}>{t('club_aucune_categorie', lang)}</p>
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(auto-fill, minmax(340px, 1fr))', gap: '14px', alignItems: 'start' }}>
                {CATEGORIES_STANDARD.map(nom => {
                  const cats = categories.filter(c => c.nom === nom).sort((a, b) => (a.equipe || '').localeCompare(b.equipe || ''))
                  if (!cats.length) return null
                  const color = getCategoryColor(nom)
                  const prochaineEquipe = EQUIPES.find(e => !cats.some(c => c.equipe === e))
                  const totalJoueurs = cats.reduce((acc, c) => acc + (statsEquipe[c.id]?.joueurs || 0), 0)
                  return (
                    <div key={nom} style={{ ...styleCarte(colors), padding: 0, overflow: 'hidden' }}>
                      <div style={{ display: 'flex', alignItems: 'baseline', gap: '10px', padding: '14px 16px 12px', borderBottom: `1px solid ${couleurCraie(colors)}` }}>
                        <p style={{ margin: 0, flex: 1, fontFamily: police.titre, fontWeight: 700, fontSize: '22px', lineHeight: 1.1, letterSpacing: '0.01em', textTransform: 'uppercase' }}>{labelCategorie(nom)}</p>
                        <Etiquette style={{ fontVariantNumeric: 'tabular-nums' }}>{cats.length} équipe{cats.length > 1 ? 's' : ''} · {totalJoueurs} joueur{totalJoueurs > 1 ? 's' : ''}</Etiquette>
                      </div>
                      <div style={{ padding: '4px 16px 12px' }}>
                        {cats.map((c, i) => {
                          const sEq = statsEquipe[c.id] || { joueurs: 0, v: 0, n: 0, d: 0 }
                          const nbMatchs = sEq.v + sEq.n + sEq.d
                          const edu = c.educateur ? { ...c.educateur, avatar_url: photoEducateur(c.educateur_id)?.avatar_url } : null
                          return (
                            <div key={c.id} style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '12px 0', borderTop: i ? `1px solid ${couleurCraie(colors)}` : 'none', minWidth: 0 }}>
                              <span aria-hidden="true" style={{ width: '32px', height: '32px', borderRadius: forme.rayonPastille, display: 'flex', alignItems: 'center', justifyContent: 'center', background: color, color: texteSur(color), fontFamily: police.titre, fontWeight: 700, fontSize: '19px', lineHeight: 1, flexShrink: 0 }}>{c.equipe}</span>
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '7px', minWidth: 0 }}>
                                  {edu ? <PhotoPersonne personne={edu} taille={20} /> : <span style={{ color: colors.accent.orange, display: 'inline-flex' }}><Icone icone={TriangleAlert} taille={16} /></span>}
                                  <span style={{ fontSize: '14px', fontWeight: 600, color: colors.text.primary, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textTransform: edu ? 'capitalize' : 'none' }}>
                                    {edu ? `${edu.prenom || ''} ${edu.nom || ''}`.toLowerCase() : t('club_pas_educateur_assigne', lang)}
                                  </span>
                                </div>
                                <div style={{ margin: '5px 0 0', display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', fontSize: '13px', color: colors.text.secondary, fontVariantNumeric: 'tabular-nums' }}>
                                  <span>{sEq.joueurs} joueur{sEq.joueurs > 1 ? 's' : ''}</span>
                                  {nbMatchs > 0 && [['V', sEq.v], ['N', sEq.n], ['D', sEq.d]].map(([r, nb]) => (
                                    <span key={r} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                      <PastilleResultat resultat={r} taille={16} />
                                      <span style={{ fontFamily: police.titre, fontWeight: 700, fontSize: '15px', color: colors.text.primary }}>{nb}</span>
                                    </span>
                                  ))}
                                </div>
                              </div>
                              <button className={CLASSE_BOUTON_SECONDAIRE} onClick={() => { setEffectifModal(c.id); chargerClassements() }}
                                style={{ ...styleBoutonSecondaire(colors), minHeight: '34px', padding: '0 12px', fontSize: '13px' }}>
                                {t('club_effectif', lang)}
                              </button>
                              {canEditSection('sportif') && (
                                <button className={CLASSE_CLIQUABLE} onClick={() => supprimerCategorie(c.id)} title="Supprimer cette équipe" aria-label={`Supprimer l'équipe ${labelCategorie(nom)} ${c.equipe}`}
                                  style={{ background: 'none', border: 'none', color: colors.text.secondary, cursor: 'pointer', padding: '8px', display: 'flex', flexShrink: 0, borderRadius: forme.rayonPastille }}><IcoCorbeilleClub /></button>
                              )}
                            </div>
                          )
                        })}
                        {canEditSection('sportif') && prochaineEquipe && (
                          <button className={CLASSE_CLIQUABLE} onClick={() => { setNewCategorie({ nom, equipe: prochaineEquipe, educateur_id: '' }); setShowAddCategorie(true) }}
                            style={{ width: '100%', minHeight: '38px', marginTop: '4px', padding: '8px', borderRadius: forme.rayonCarte, border: `1px dashed ${colors.border.strong}`, background: 'transparent', color: colors.text.secondary, fontSize: '13px', fontWeight: 600, cursor: 'pointer', fontFamily: police.texte }}>
                            + Équipe {prochaineEquipe}
                          </button>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
          )
        })()}

        {/* ── PLANNING (vue générale : matchs, entraînements, événements, projets) ── */}
        {activeTab === 'planning' && canViewSection('sportif') && (
          <Planning matchs={matchsClub} evenements={evenementsClub} projets={projetsClub} categories={categories} />
        )}

        {/* ── SÉANCES (planification des entraînements pour le compte des éducateurs) ── */}
        {activeTab === 'seances' && canViewSection('seances') && (
          <PlanificationSeances categories={categories} readOnly={!canEditSection('seances')} />
        )}

        {/* ── PROJET SPORTIF ── */}
        {activeTab === 'projet_sportif' && canViewSection('sportif') && (
          <>
            {/* Permissions éducateurs — Projet Sportif / Planification. Interrupteur
                global appliqué par défaut à tous les éducateurs affiliés ; un override
                individuel reste possible depuis le menu ⋯ de chaque éducateur
                (onglet Éducateurs), cf. modalDroitsEdu. Affiché directement sur cette
                page (pas dans Profil) pour rester à côté de ce qu'il configure. */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '14px' }}>
              <BoutonHistoriqueSaison onClick={() => setHistoriqueSaison({ vue: 'projet' })} style={{ width: isMobile ? '100%' : 'auto' }} />
            </div>
            <ProjetSportif categories={categories} clubId={clubId} readOnly={!canEditSection('sportif')} peutEditerModeles={canEditSection('evaluations_modeles')} onVue={setVueProjetSportif}
              logoUrl={club?.avatar_url} couleurPrimaire={couleurPrincipale} couleurSecondaire={couleurSecondaire} />
            {/* Permissions éducateurs — Projet Sportif / Planification : réglage
                secondaire, placé sous les pôles (le contenu passe d'abord). */}
            {canEditSection('profil') && (
              <div style={{ ...styleCarte(colors), marginTop: '22px' }}>
                <p style={{ ...styleEtiquette(colors), margin: 0 }}>Droits des éducateurs</p>
                <p style={{ margin: '4px 0 12px', fontSize: '13px', color: colors.text.secondary, lineHeight: 1.45 }}>Par défaut, les éducateurs affiliés consultent sans modifier. Un réglage individuel reste possible depuis Éducateurs (menu ···).</p>
                <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: '8px' }}>
                  {[
                    { champ: 'educateurs_editent_projet_sportif', label: 'Éditer le Projet Sportif', desc: 'Consignes de leur équipe dans le plan de jeu, règles. Le plan du club reste protégé' },
                    { champ: 'educateurs_editent_planification', label: 'Éditer la Planification annuelle', desc: 'Périodes et objectifs de la saison' },
                  ].map(({ champ, label, desc }) => {
                    const actif = !!club?.[champ]
                    return (
                      <button key={champ} type="button" role="switch" aria-checked={actif} onClick={() => sauvegarderTheme({ [champ]: !club?.[champ] })} className={CLASSE_BOUTON_SECONDAIRE}
                        style={{ ...styleBoutonSecondaire(colors), justifyContent: 'space-between', gap: '12px', padding: '10px 14px', textAlign: 'left', whiteSpace: 'normal', width: '100%', minHeight: '56px' }}>
                        <span style={{ minWidth: 0 }}>
                          <span style={{ display: 'block', fontSize: '14px', fontWeight: 600, color: colors.text.primary }}>{label}</span>
                          <span style={{ display: 'block', fontSize: '12px', fontWeight: 400, color: colors.text.dim, marginTop: '2px' }}>{desc}</span>
                        </span>
                        <span aria-hidden="true" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', flexShrink: 0, fontFamily: police.texte, fontSize: '12px', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: colors.text.primary }}>
                          <span style={{ width: '40px', height: '22px', background: actif ? colors.accent.brand : colors.border.strong, borderRadius: '4px', position: 'relative', transition: 'background 0.2s' }}>
                            <span style={{ position: 'absolute', top: '3px', left: actif ? '21px' : '3px', width: '16px', height: '16px', borderRadius: '2px', background: actif ? colors.accent.onBrand : colors.text.primary, transition: 'left 0.2s' }} />
                          </span>
                          {actif ? 'Oui' : 'Non'}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}
          </>
        )}

        {/* ── TOURNOIS ── */}
        {/* ── Compétition (maquette, local uniquement) ── */}
        {VueClubCompetition && activeTab === 'competition_poule' && canViewSection('sportif') && (
          <Suspense fallback={null}>
            <VueClubCompetition equipes={infosCompetition.equipes} club={infosCompetition.club} />
          </Suspense>
        )}

        {activeTab === 'tournoi' && canViewSection('sportif') && (
          <TournoiClub clubId={clubId} categories={categories} readOnly={!canEditSection('sportif')} userId={moi?.id} />
        )}

        {/* ── PLANNING DES TERRAINS ── */}
        {activeTab === 'terrains' && canViewSection('terrains') && (
          <PlanningTerrains clubId={clubId} mode="dirigeant" readOnly={!canEditSection('terrains')} />
        )}

        {/* ── ÉDUCATEURS ── */}
        {activeTab === 'educateurs' && canViewSection('sportif') && (
          <>
            {(() => {
              // V2 : les éducateurs d'abord (photo, équipes encadrées, contact),
              // demandes en attente en tête, séances reçues repliables ; colonne
              // latérale : quota compact, code club, invitation.
              // Mise en forme : kit d'identité (bloc 8), aucun changement de comportement.
              const craie = `1px solid ${couleurCraie(colors)}`
              const carteEdu = { ...styleCarte(colors), padding: isMobile ? '14px' : '16px 18px' }
              const carteEduStatut = (couleur) => ({ ...carteEdu, paddingLeft: isMobile ? '17px' : '21px', boxShadow: `inset ${forme.lisere} 0 0 ${couleur}` })
              const texteFin = { margin: 0, fontFamily: police.texte, fontSize: '13px', lineHeight: 1.45, color: colors.text.secondary }
              const champEdu = styleChamp(colors)
              const btnP = styleBoutonPrincipal(colors)
              const btnS = styleBoutonSecondaire(colors)
              const petit = { minHeight: '36px', padding: '0 12px', fontSize: '13px' }
              const carreIcone = { ...btnS, minHeight: '36px', width: '36px', padding: 0, flexShrink: 0 }
              const marqueur = (couleur) => <span aria-hidden="true" style={{ width: '8px', height: '8px', borderRadius: '1px', background: couleur, flexShrink: 0 }} />
              const equipesDe = (id) => categories.filter(c => c.educateur_id === id)
              const nbEquipesEncadrees = categories.filter(c => c.educateur_id).length
              const nbAAnalyser = seancesRecues.filter(x => x.statut === 'a_analyser').length
              return (
            <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'minmax(0,1fr) 340px', gap: '20px', alignItems: 'start', width: '100%' }}>

              {/* ── Colonne principale ── */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '18px', minWidth: 0 }}>
                <TitreEcran
                  titre="Éducateurs"
                  sousTitre={<>{modeleOutilsClub ? `${educateursAcceptes.length} / ${placesEducateurs} places utilisées` : <>{educateursAcceptes.length} affilié{educateursAcceptes.length > 1 ? 's' : ''}{placesEducateurs != null ? ` sur ${placesEducateurs} inclus` : ''}</>} · {nbEquipesEncadrees} équipe{nbEquipesEncadrees > 1 ? 's' : ''} encadrée{nbEquipesEncadrees > 1 ? 's' : ''}</>}
                  actions={<BoutonHistoriqueSaison onClick={() => setHistoriqueSaison({ vue: 'educateurs' })} style={{ width: isMobile ? '100%' : 'auto' }} />}
                  style={{ marginBottom: 0 }}
                />

                {/* Demandes des coachs (rester affilié, responsable d'une catégorie) */}
                {clubId && monUserId && (
                  <DemandesClub
                    clubId={clubId}
                    userId={monUserId}
                    staff={staffMembers}
                    libelleRole={ROLE_STAFF_LABEL}
                    onCompte={setNbDemandesSaison}
                    onChangement={() => Promise.all([chargerCategories(clubId), chargerEducateurs(clubId)])}
                  />
                )}

                {/* Limite de places du forfait atteinte */}
                {placesBloquees != null && (
                  <Message ton="erreur">
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
                      <span style={{ flex: 1, minWidth: '220px' }}>
                        Votre forfait permet {placesBloquees} éducateur{placesBloquees > 1 ? 's' : ''}. Passez au forfait supérieur pour en accueillir plus.
                      </span>
                      <button onClick={() => setActiveTab('profil')} className={CLASSE_BOUTON} style={{ ...btnP, ...petit, flex: isMobile ? 1 : 'none' }}>Voir les forfaits</button>
                    </div>
                  </Message>
                )}

                {/* En attente */}
                {educateursEnAttente.length > 0 && (
                  <div style={carteEduStatut(colors.accent.amber)}>
                    <Etiquette as="p" style={{ marginBottom: modeleOutilsClub ? '4px' : '8px' }}>{t('club_en_attente_validation', lang)} · {educateursEnAttente.length}</Etiquette>
                    {modeleOutilsClub && (
                      <p style={{ ...texteFin, margin: '0 0 8px' }}>{educateursAcceptes.length} / {placesEducateurs} places utilisées</p>
                    )}
                    <div>
                      {educateursEnAttente.map((e, i) => (
                        <div key={e.id} style={{ display: 'flex', flexDirection: isMobile ? 'column' : 'row', alignItems: isMobile ? 'flex-start' : 'center', gap: '12px', padding: '12px 0', borderTop: i === 0 ? craie : 'none', borderBottom: craie }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: 1, minWidth: 0 }}>
                            <PhotoPersonne personne={e.educateur} taille={36} />
                            <div style={{ minWidth: 0 }}>
                              <p style={{ margin: 0, fontFamily: police.texte, fontWeight: 700, fontSize: '14px', color: colors.text.primary }}>{e.educateur?.prenom} {e.educateur?.nom}</p>
                              <p style={{ ...texteFin, margin: '2px 0 0', fontSize: '12px' }}>{t('club_methode_label', lang)} {e.methode === 'code' ? t('club_methode_code', lang) : t('club_methode_invite', lang)}</p>
                            </div>
                          </div>
                          <div style={{ display: 'flex', gap: '8px', width: isMobile ? '100%' : 'auto' }}>
                            <button onClick={() => accepterEducateur(e.id)} className={CLASSE_BOUTON} style={{ ...btnP, flex: isMobile ? 1 : 'none' }}>{t('club_accepter', lang)}</button>
                            <button onClick={() => retirerEducateur(e.id)} className={CLASSE_BOUTON_SECONDAIRE} style={{ ...btnS, borderColor: colors.accent.red, flex: isMobile ? 1 : 'none' }}>{t('club_refuser', lang)}</button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Affiliés */}
                <div>
                  <Etiquette as="p" style={{ marginBottom: '10px' }}>{t('club_educateurs_affilies_titre', lang)} · {educateursAcceptes.length}</Etiquette>
                  {!modeleOutilsClub && club?.educateurs_inclus != null && educateursAcceptes.length >= club.educateurs_inclus && (
                    <Message ton="alerte" style={{ marginBottom: '10px' }}>
                      Limite d'éducateurs gratuits atteinte, <a href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent('Ajouter des éducateurs — ' + (club?.club || ''))}`} style={{ color: colors.text.primary, textDecoration: 'underline', textUnderlineOffset: '3px' }}>contacter le support</a> pour en ajouter.
                    </Message>
                  )}
                  {educateursAcceptes.length === 0 ? (
                    <div style={{ ...carteEdu, textAlign: 'center', padding: '28px' }}>
                      <p style={texteFin}>{t('club_aucun_educateur_affilie', lang)}</p>
                    </div>
                  ) : (
                    <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(auto-fill, minmax(280px, 1fr))', gap: '10px' }}>
                      {educateursAcceptes.map(e => {
                        const equipes = equipesDe(e.educateur_id)
                        const nomEdu = `${e.educateur?.prenom || ''} ${e.educateur?.nom || ''}`.trim()
                        return (
                          <div key={e.id} style={{ ...carteEdu, display: 'flex', flexDirection: 'column', gap: '12px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                              <PhotoPersonne personne={e.educateur} taille={44} />
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <p style={{ margin: 0, fontFamily: police.texte, fontWeight: 700, fontSize: '15px', color: colors.text.primary, textTransform: 'capitalize', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{nomEdu.toLowerCase()}</p>
                                <p style={{ ...texteFin, margin: '2px 0 0', fontSize: '12px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{e.educateur?.telephone || e.educateur?.email || '—'}</p>
                              </div>
                              <div className="edu-menu-wrapper" style={{ position: 'relative', flexShrink: 0 }}>
                                <button onClick={() => setOpenEduMenu(openEduMenu === e.id ? null : e.id)} title="Actions" className={CLASSE_BOUTON_SECONDAIRE}
                                  aria-label={`Actions pour ${nomEdu || 'cet éducateur'}`} aria-haspopup="menu" aria-expanded={openEduMenu === e.id}
                                  style={carreIcone}>
                                  <Icone icone={Ellipsis} />
                                </button>
                                {openEduMenu === e.id && (
                                  <div role="menu" style={{ position: 'absolute', right: 0, top: '110%', background: colors.background.raised, border: `1px solid ${colors.border.strong}`, borderRadius: forme.rayonCarte, zIndex: 100, minWidth: '210px', overflow: 'hidden', boxShadow: '0 6px 18px rgba(0,0,0,0.25)' }}>
                                    {[
                                      { Icone: IcoEtoileClub, label: t('club_noter', lang), action: () => ouvrirNotationEducateur(e) },
                                      { Icone: IcoCrayonClub, label: 'Modifier', action: () => setModalModifEdu({ educateur_id: e.educateur_id, prenom: e.educateur?.prenom || '', nom: e.educateur?.nom || '', telephone: e.educateur?.telephone || '' }) },
                                      { Icone: IcoDroitsClub, label: 'Droits Projet Sportif', action: () => setModalDroitsEdu({ id: e.id, nom: `${e.educateur?.prenom || ''} ${e.educateur?.nom || ''}`.trim(), peut_editer_projet_sportif: e.peut_editer_projet_sportif, peut_editer_planification: e.peut_editer_planification }) },
                                      { Icone: IcoSortieClub, label: t('club_retirer', lang), action: () => retirerEducateur(e.id), danger: true },
                                    ].map(item => (
                                      <button key={item.label} role="menuitem" onClick={() => { item.action(); setOpenEduMenu(null) }}
                                        style={{ display: 'flex', alignItems: 'center', gap: '10px', width: '100%', minHeight: '40px', padding: '0 14px', background: 'transparent', border: 'none', color: colors.text.primary, fontSize: '14px', fontWeight: item.danger ? 700 : 500, cursor: 'pointer', textAlign: 'left', fontFamily: police.texte }}
                                        onMouseEnter={ev => ev.currentTarget.style.background = colors.background.sunken}
                                        onMouseLeave={ev => ev.currentTarget.style.background = 'transparent'}>
                                        <span style={{ display: 'inline-flex', color: item.danger ? colors.accent.red : colors.text.secondary }}><item.Icone /></span> {item.label}
                                      </button>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </div>
                            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                              {equipes.length === 0
                                ? <Pastille style={{ minHeight: '24px', fontSize: '12px' }}><span style={{ display: 'inline-flex', color: colors.accent.amber }}><Icone icone={TriangleAlert} taille={14} /></span>Aucune équipe assignée</Pastille>
                                : equipes.map(c => (
                                    <Pastille key={c.id} style={{ minHeight: '24px', fontSize: '12px' }}>{marqueur(getCategoryColor(c.nom))}{labelCategorie(c.nom)} {c.equipe}</Pastille>
                                  ))}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>

                {/* Séances reçues pour évaluation — regroupées par saison, repliables */}
                <div style={{ ...carteEdu, padding: 0, overflow: 'hidden' }}>
                  <div style={{ padding: '14px 18px', borderBottom: craie, display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                    <Etiquette as="p">{t('club_seances_recues_titre', lang)}</Etiquette>
                    <span style={{ ...styleMontant(colors, 16), color: colors.text.secondary }}>{seancesRecues.length}</span>
                    {nbAAnalyser > 0 && (
                      <Pastille style={{ marginLeft: 'auto', minHeight: '24px', fontSize: '12px' }}>{marqueur(couleurClub(colors))}{nbAAnalyser} à analyser</Pastille>
                    )}
                  </div>
                  {seancesRecues.length === 0 ? (
                    <p style={{ ...texteFin, padding: '16px 18px' }}>{t('club_aucune_seance_uploadee', lang)}</p>
                  ) : (() => {
                    const parSaison = seancesRecues.reduce((acc, x) => {
                      const k = x.saison || 'Non définie'
                      if (!acc[k]) acc[k] = []
                      acc[k].push(x)
                      return acc
                    }, {})
                    const saisonsTriees = Object.keys(parSaison).sort().reverse()
                    return saisonsTriees.map(saison => {
                      const ouverte = saisonsOuvertes[saison] !== false
                      return (
                        <div key={saison}>
                          <button onClick={() => toggleSaison(saison)} aria-expanded={ouverte} className={CLASSE_CLIQUABLE}
                            style={{ width: '100%', minHeight: '40px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 18px', background: colors.background.sunken, border: 'none', borderBottom: craie, cursor: 'pointer', color: colors.text.secondary, fontFamily: police.texte }}>
                            <span style={{ ...styleEtiquette(colors), color: colors.text.secondary }}>Saison {saison}</span>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '13px' }}>
                              {parSaison[saison].length} {parSaison[saison].length > 1 ? t('stats_seances_plural', lang) : t('stats_seance_singular', lang)} <IcoChevronBasClub ouvert={ouverte} />
                            </span>
                          </button>
                          {ouverte && parSaison[saison].map(x => {
                            const eval_ = Array.isArray(x.evaluation) ? x.evaluation[0] : x.evaluation
                            const nomCoach = `${x.educateur?.prenom || ''} ${x.educateur?.nom || ''}`.toLowerCase()
                            return (
                              <div key={x.id} style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '10px 18px', borderBottom: craie, flexWrap: isMobile ? 'wrap' : 'nowrap' }}>
                                <PhotoPersonne personne={x.educateur} taille={32} />
                                <div style={{ flex: 1, minWidth: 0 }}>
                                  <p style={{ margin: 0, fontFamily: police.texte, color: colors.text.primary, fontSize: '14px', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{x.theme || t('seance_fallback', lang)}</p>
                                  <p style={{ ...texteFin, margin: '2px 0 0', fontSize: '12px', textTransform: 'capitalize' }}>{nomCoach}{x.date_seance ? ` · ${new Date(x.date_seance).toLocaleDateString(localeOf(lang))}` : ''}</p>
                                </div>
                                {x.statut === 'analyse' && eval_ && (
                                  <Pastille style={{ minHeight: '24px', flexShrink: 0 }}><span style={styleMontant(colors, 16)}>{Math.round(eval_.note_totale)}</span>/100</Pastille>
                                )}
                                {x.statut === 'transfere_coach' && (
                                  <Pastille style={{ minHeight: '24px', fontSize: '12px', flexShrink: 0 }}><span style={{ display: 'inline-flex', color: colors.accent.info }}><IcoMicroClub /></span>{t('club_chez_coach', lang)}</Pastille>
                                )}
                                <div style={{ display: 'flex', gap: '6px', flexShrink: 0, alignItems: 'center' }}>
                                  <a href={x.video_url} target="_blank" rel="noreferrer" className={CLASSE_BOUTON_SECONDAIRE} style={{ ...btnS, ...petit, textDecoration: 'none' }}>{t('btn_voir', lang)}</a>
                                  {x.statut === 'a_analyser' && (
                                    <>
                                      <button onClick={() => ouvrirGrilleEvaluation(x)} className={CLASSE_BOUTON} style={{ ...btnP, ...petit }}>{t('club_analyser', lang)}</button>
                                      <button onClick={() => transfererAuCoach(x.id)} title="Transférer au coach Digital Football" aria-label="Transférer au coach Digital Football" className={CLASSE_BOUTON_SECONDAIRE} style={carreIcone}><IcoMicroClub /></button>
                                    </>
                                  )}
                                  <button onClick={() => supprimerSeance(x.id)} title="Supprimer" aria-label="Supprimer la séance" className={CLASSE_CLIQUABLE} style={{ ...carreIcone, border: 'none', background: 'transparent', color: colors.text.secondary, cursor: 'pointer' }}><IcoCorbeilleClub /></button>
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      )
                    })
                  })()}
                </div>
              </div>

              {/* ── Colonne latérale — quota, code club, invitation ── */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', minWidth: 0 }}>

            {/* Quota d'équipes — club.palier/quota_equipes restent null tant
                que le support n'a pas activé un palier pour ce club (cf.
                supabase_profiles_quota_equipes.sql) : pas de widget affiché
                dans ce cas, pas de blocage rétroactif pour les clubs déjà
                actifs avant l'introduction de cette limite. */}
            {club?.quota_equipes != null && (() => {
              const utilise = categories.length
              const restant = club.quota_equipes - utilise
              const couleurQuota = utilise >= club.quota_equipes ? colors.accent.red : utilise >= club.quota_equipes * 0.8 ? colors.accent.amber : colors.accent.success
              return (
                <div style={carteEdu}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px', marginBottom: '12px' }}>
                    <div>
                      <Etiquette as="p">Quota d'équipes</Etiquette>
                      <p style={{ ...texteFin, margin: '4px 0 0', fontSize: '12px' }}>Offre {STRIPE_LINKS_CLUB[club.palier]?.label || club.palier}</p>
                    </div>
                    <p style={{ margin: 0, display: 'flex', alignItems: 'baseline', gap: '4px' }}>
                      <span style={styleChiffreHeros(colors, 32)}>{utilise}</span>
                      <span style={{ ...styleMontant(colors, 18), color: colors.text.secondary }}>/ {club.quota_equipes}</span>
                    </p>
                  </div>
                  <Jauge
                    libelle={null}
                    legende={false}
                    hauteur={6}
                    segments={[
                      { libelle: 'Équipes créées', valeur: Math.min(utilise, club.quota_equipes), couleur: couleurQuota },
                      { libelle: 'Places disponibles', valeur: Math.max(restant, 0), couleur: colors.border.strong },
                    ]}
                  />
                  <p style={{ ...texteFin, margin: '8px 0 0', display: 'flex', alignItems: 'center', gap: '6px', color: restant > 0 ? colors.text.secondary : colors.text.primary, fontWeight: restant > 0 ? 400 : 700 }}>
                    {restant <= 0 && <span style={{ display: 'inline-flex', color: colors.accent.red }}><Icone icone={TriangleAlert} taille={16} /></span>}
                    {restant > 0 ? `${restant} place${restant > 1 ? 's' : ''} disponible${restant > 1 ? 's' : ''}` : 'Quota atteint'}
                  </p>

                  {restant <= 0 && (() => {
                    // Libre-service : le nombre d'équipes est déjà connu et vérifiable
                    // par la plateforme (categories.length), contrairement au nombre de
                    // licenciés — pas besoin de vérification humaine ni d'email pour
                    // choisir une offre plus grande. Le paiement Stripe seul suffit à
                    // débloquer le palier (stripe-webhook y lit désormais aussi le
                    // palier payé, cf. resoudrePalierClub).
                    const optionsSuperieures = Object.entries(PALIERS_QUOTA_EQUIPES)
                      .filter(([, quota]) => quota > club.quota_equipes)
                      .sort((a, b) => a[1] - b[1])
                    return (
                      <Message ton="erreur" style={{ marginTop: '12px' }}>
                        <p style={{ ...texteFin, margin: '0 0 10px', color: colors.text.primary, fontWeight: 600 }}>Choisissez une offre avec plus d'équipes :</p>
                        {optionsSuperieures.length === 0 ? (
                          <a href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent('Besoin de plus d\'équipes — ' + (club?.club || ''))}`}
                            style={{ color: colors.text.primary, fontSize: '13px', textDecoration: 'underline', textUnderlineOffset: '3px' }}>
                            Contacter le support (déjà sur l'offre maximale)
                          </a>
                        ) : (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                            {optionsSuperieures.map(([key]) => {
                              const p = STRIPE_LINKS_CLUB[key]
                              if (!p) return null
                              return (
                                <div key={key} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', paddingTop: '8px', borderTop: craie }}>
                                  <span style={{ fontFamily: police.texte, fontSize: '14px', fontWeight: 600, color: colors.text.primary }}>{p.label}</span>
                                  <div style={{ display: 'flex', gap: '6px' }}>
                                    <a href={stripeUrl(p.mensuel, clubId, club?.email)} target="_blank" rel="noopener noreferrer" className={CLASSE_BOUTON}
                                      style={{ ...btnP, ...petit, textDecoration: 'none' }}>
                                      {p.mensuelPrix}
                                    </a>
                                    <a href={stripeUrl(p.annuel, clubId, club?.email)} target="_blank" rel="noopener noreferrer" className={CLASSE_BOUTON_SECONDAIRE}
                                      style={{ ...btnS, ...petit, textDecoration: 'none' }}>
                                      {p.annuelPrix}
                                    </a>
                                  </div>
                                </div>
                              )
                            })}
                          </div>
                        )}
                      </Message>
                    )
                  })()}
                </div>
              )
            })()}

            {/* Code club */}
            <div style={{ ...styleCarteLiseree(colors), padding: isMobile ? '14px 14px 14px 17px' : '16px 18px 16px 21px' }}>
              <Etiquette as="p" style={{ display: 'flex', alignItems: 'center', gap: '7px' }}><IcoCleClub /> {t('club_ton_code', lang)}</Etiquette>
              <p style={{ ...texteFin, margin: '6px 0 12px' }}>{t('club_partage_code_desc', lang)}</p>
              <div style={{ display: 'flex', gap: '8px' }}>
                <div style={{ ...styleChiffreHeros(colors, 28), flex: 1, minHeight: '44px', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: forme.rayonCarte, background: colors.background.sunken, border: craie, textAlign: 'center', letterSpacing: '0.18em', paddingLeft: '0.18em' }}>
                  {codeClub}
                </div>
                <button onClick={copierCode} className={CLASSE_BOUTON_SECONDAIRE} style={{ ...btnS, minHeight: '44px' }}>
                  <IcoCopieClub /> {t('club_copier', lang)}
                </button>
              </div>
            </div>

            {/* Inviter un éducateur — recherche + ajout manuel */}
            <div style={carteEdu}>
              <Etiquette as="p" style={{ marginBottom: '12px' }}>{t('club_inviter_educateur_titre', lang)}</Etiquette>
              <div style={{ position: 'relative' }}>
                <span style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: colors.text.dim, display: 'flex', pointerEvents: 'none' }}><IcoSearch /></span>
                <input
                  className={CLASSE_CHAMP}
                  aria-label={t('club_rechercher_educateur_placeholder', lang)}
                  style={{ ...champEdu, paddingLeft: '38px' }}
                  placeholder={t('club_rechercher_educateur_placeholder', lang)}
                  value={searchEducateur}
                  onChange={e => rechercherEducateurs(e.target.value)}
                />
              </div>
              {resultatsEducateurs.length > 0 && (
                <div style={{ marginTop: '10px' }}>
                  {resultatsEducateurs.map((e, i) => {
                    const dejaInvite = educateursAffilies.some(a => a.educateur_id === e.id)
                    return (
                      <div key={e.id} style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 0', borderTop: i === 0 ? craie : 'none', borderBottom: craie }}>
                        <PhotoPersonne personne={e} taille={32} />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <p style={{ margin: 0, fontFamily: police.texte, fontWeight: 600, fontSize: '14px', color: colors.text.primary }}>{e.prenom} {e.nom}</p>
                          <p style={{ ...texteFin, margin: '2px 0 0', fontSize: '12px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{e.club || e.email}</p>
                        </div>
                        <button
                          onClick={() => inviterEducateur(e.id)}
                          disabled={dejaInvite || invitingId === e.id}
                          className={CLASSE_BOUTON}
                          style={{ ...btnP, ...petit }}>
                          {dejaInvite ? t('club_deja_invite', lang) : invitingId === e.id ? '...' : t('club_inviter', lang)}
                        </button>
                      </div>
                    )
                  })}
                </div>
              )}

              <div aria-hidden="true" style={{ ...styleLigneCraie(colors), margin: '16px 0' }} />

              <p style={{ margin: '0 0 4px', fontFamily: police.texte, color: colors.text.primary, fontWeight: 700, fontSize: '14px' }}>Ajouter manuellement</p>
              <p style={{ ...texteFin, margin: '0 0 12px', fontSize: '12px' }}>S'il n'a pas encore de compte, il reçoit une invitation par email pour en créer un.</p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <input className={CLASSE_CHAMP} aria-label="Prénom" style={{ ...champEdu, flex: 1, minWidth: 0 }} placeholder="Prénom" value={ajoutEducateurForm.prenom} onChange={e => setAjoutEducateurForm(f => ({ ...f, prenom: e.target.value }))} />
                  <input className={CLASSE_CHAMP} aria-label="Nom" style={{ ...champEdu, flex: 1, minWidth: 0 }} placeholder="Nom" value={ajoutEducateurForm.nom} onChange={e => setAjoutEducateurForm(f => ({ ...f, nom: e.target.value }))} />
                </div>
                <input className={CLASSE_CHAMP} aria-label="Email" style={champEdu} type="email" placeholder="Email" value={ajoutEducateurForm.email} onChange={e => setAjoutEducateurForm(f => ({ ...f, email: e.target.value }))} />
                <button onClick={ajouterEducateurManuel} disabled={invitingEducateur || !ajoutEducateurForm.prenom.trim() || !ajoutEducateurForm.nom.trim() || !ajoutEducateurForm.email.trim()}
                  className={CLASSE_BOUTON} style={btnP}>
                  <IcoMail /> {invitingEducateur ? '...' : 'Envoyer l\'invitation'}
                </button>
              </div>
              {inviteEducateurMessage && (
                <Message ton={inviteEducateurMessage.type === 'ok' ? 'succes' : inviteEducateurMessage.type === 'avertissement' ? 'alerte' : 'erreur'} style={{ marginTop: '10px' }}>{inviteEducateurMessage.texte}</Message>
              )}
              {invitationsEducateurEnvoyees.length > 0 && (
                <div style={{ marginTop: '16px' }}>
                  <Etiquette as="p" style={{ marginBottom: '6px' }}>Invitations en attente · {invitationsEducateurEnvoyees.length}</Etiquette>
                  {invitationsEducateurEnvoyees.map((inv, i) => {
                    const estExpiree = new Date(inv.expires_at) < new Date()
                    return (
                      <div key={inv.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 0', gap: '10px', borderTop: i === 0 ? craie : 'none', borderBottom: craie }}>
                        <div style={{ minWidth: 0 }}>
                          <p style={{ margin: 0, fontFamily: police.texte, fontWeight: 600, fontSize: '14px', color: colors.text.primary }}>{inv.prenom} {inv.nom}</p>
                          <p style={{ ...texteFin, margin: '2px 0 0', fontSize: '12px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{inv.email}</p>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                          <Pastille style={{ minHeight: '24px', fontSize: '12px', whiteSpace: 'nowrap' }}>
                            {marqueur(estExpiree ? colors.accent.red : colors.accent.amber)}
                            {estExpiree ? 'Expirée' : 'En attente'}
                          </Pastille>
                          <button onClick={() => renvoyerInvitationEducateur(inv)} disabled={renvoyantInvitationId === inv.id}
                            className={CLASSE_BOUTON_SECONDAIRE} style={{ ...btnS, ...petit }}>
                            {renvoyantInvitationId === inv.id ? '...' : 'Renvoyer'}
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

              </div>
            </div>
              )
            })()}

            {/* ── Fenêtre Modifier éducateur ── */}
            {modalModifEdu && (
              <div onClick={() => setModalModifEdu(null)} style={{ position: 'fixed', inset: 0, background: colors.background.overlay, zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>
                <div role="dialog" aria-modal="true" aria-labelledby="titre-modif-edu" onClick={e => e.stopPropagation()} style={{ ...styleCarte(colors), padding: '24px', width: '100%', maxWidth: '460px', maxHeight: '90vh', overflowY: 'auto' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
                    <h3 id="titre-modif-edu" style={{ margin: 0, fontFamily: police.titre, fontWeight: 700, fontSize: '22px', letterSpacing: '0.02em', textTransform: 'uppercase', color: colors.text.primary }}>Modifier · {modalModifEdu.prenom} {modalModifEdu.nom}</h3>
                    <button onClick={() => setModalModifEdu(null)} className={CLASSE_CLIQUABLE} aria-label="Fermer la fenêtre" style={{ background: 'transparent', border: 'none', width: '36px', height: '36px', flexShrink: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: colors.text.secondary, cursor: 'pointer' }}><Icone icone={X} /></button>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <div>
                      <label htmlFor="modif-edu-prenom" style={{ ...styleEtiquette(colors), display: 'block', marginBottom: '6px' }}>Prénom</label>
                      <input id="modif-edu-prenom" className={CLASSE_CHAMP} style={styleChamp(colors)} value={modalModifEdu.prenom} onChange={e => setModalModifEdu(p => ({ ...p, prenom: e.target.value }))} />
                    </div>
                    <div>
                      <label htmlFor="modif-edu-nom" style={{ ...styleEtiquette(colors), display: 'block', marginBottom: '6px' }}>Nom</label>
                      <input id="modif-edu-nom" className={CLASSE_CHAMP} style={styleChamp(colors)} value={modalModifEdu.nom} onChange={e => setModalModifEdu(p => ({ ...p, nom: e.target.value }))} />
                    </div>
                    <div>
                      <label htmlFor="modif-edu-tel" style={{ ...styleEtiquette(colors), display: 'block', marginBottom: '6px' }}>Téléphone</label>
                      <input id="modif-edu-tel" className={CLASSE_CHAMP} style={styleChamp(colors)} type="tel" placeholder="06 00 00 00 00" value={modalModifEdu.telephone} onChange={e => setModalModifEdu(p => ({ ...p, telephone: e.target.value }))} />
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '10px', marginTop: '20px' }}>
                    <button onClick={() => setModalModifEdu(null)} className={CLASSE_BOUTON_SECONDAIRE} style={{ ...styleBoutonSecondaire(colors), flex: 1 }}>Annuler</button>
                    <button onClick={sauvegarderModifEdu} disabled={savingModifEdu || !modalModifEdu.prenom.trim() || !modalModifEdu.nom.trim()} className={CLASSE_BOUTON} style={{ ...styleBoutonPrincipal(colors), flex: 2 }}>
                      {savingModifEdu ? 'Enregistrement...' : 'Enregistrer'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* ── Fenêtre Droits Projet Sportif (override par éducateur) ── */}
            {modalDroitsEdu && (
              <div onClick={() => setModalDroitsEdu(null)} style={{ position: 'fixed', inset: 0, background: colors.background.overlay, zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>
                <div role="dialog" aria-modal="true" aria-labelledby="titre-droits-edu" onClick={e => e.stopPropagation()} style={{ ...styleCarte(colors), padding: '24px', width: '100%', maxWidth: '460px', maxHeight: '90vh', overflowY: 'auto' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
                    <h3 id="titre-droits-edu" style={{ margin: 0, fontFamily: police.titre, fontWeight: 700, fontSize: '22px', letterSpacing: '0.02em', textTransform: 'uppercase', color: colors.text.primary }}>Droits · {modalDroitsEdu.nom}</h3>
                    <button onClick={() => setModalDroitsEdu(null)} className={CLASSE_CLIQUABLE} aria-label="Fermer la fenêtre" style={{ background: 'transparent', border: 'none', width: '36px', height: '36px', flexShrink: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: colors.text.secondary, cursor: 'pointer' }}><Icone icone={X} /></button>
                  </div>
                  <p style={{ margin: '0 0 20px', fontFamily: police.texte, fontSize: '13px', lineHeight: 1.45, color: colors.text.secondary }}>Remplace le réglage global pour cet éducateur uniquement.</p>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    {[
                      { champ: 'peut_editer_projet_sportif', label: 'Projet Sportif' },
                      { champ: 'peut_editer_planification', label: 'Planification annuelle' },
                    ].map(({ champ, label }) => (
                      <div key={champ}>
                        <label htmlFor={`droit-${champ}`} style={{ ...styleEtiquette(colors), display: 'block', marginBottom: '6px' }}>{label}</label>
                        <select id={`droit-${champ}`} className={CLASSE_CHAMP} style={styleChamp(colors)} value={modalDroitsEdu[champ] === null || modalDroitsEdu[champ] === undefined ? 'global' : String(modalDroitsEdu[champ])}
                          onChange={e => setModalDroitsEdu(p => ({ ...p, [champ]: e.target.value === 'global' ? null : e.target.value === 'true' }))}>
                          <option value="global">Suit le réglage global du club</option>
                          <option value="true">Autorisé à éditer</option>
                          <option value="false">Lecture seule</option>
                        </select>
                      </div>
                    ))}
                  </div>
                  <div style={{ display: 'flex', gap: '10px', marginTop: '20px' }}>
                    <button onClick={() => setModalDroitsEdu(null)} className={CLASSE_BOUTON_SECONDAIRE} style={{ ...styleBoutonSecondaire(colors), flex: 1 }}>Annuler</button>
                    <button onClick={sauvegarderDroitsEdu} disabled={savingDroitsEdu} className={CLASSE_BOUTON} style={{ ...styleBoutonPrincipal(colors), flex: 2 }}>
                      {savingDroitsEdu ? 'Enregistrement...' : 'Enregistrer'}
                    </button>
                  </div>
                </div>
              </div>
            )}

          </>
        )}

        {activeTab === 'classements' && canViewSection('sportif') && (() => {
          const TRIS = [
            { key: 'buts', label: t('stats_graph_buteurs', lang).replace(/^[^\p{L}]+/u, ''), Icone: IcoBallon, unite: v => v > 1 ? 'buts' : 'but' },
            { key: 'passes', label: t('stats_filtre_passeurs', lang).replace(/^[^\p{L}]+/u, ''), Icone: IcoCibleClub, unite: v => v > 1 ? 'passes' : 'passe' },
            { key: 'matchsJoues', label: t('stats_graph_matchs', lang).replace(/^[^\p{L}]+/u, ''), Icone: IcoCalendar, unite: v => v > 1 ? 'matchs' : 'match' },
            { key: 'tauxPresence', label: t('stats_filtre_presence', lang).replace(/^[^\p{L}]+/u, ''), unit: '%', Icone: IcoUsers, unite: () => '%' },
            { key: 'pointsSeance', label: t('club_points_seance', lang).replace(/^[^\p{L}]+/u, ''), Icone: IcoStar, unite: v => v > 1 ? 'points' : 'point' },
            { key: 'noteGlobale', label: t('club_note_educateur', lang).replace(/^[^\p{L}]+/u, ''), unit: '/10', Icone: IcoClipboard, unite: () => '/10' },
          ]
          const catData = categorieActive ? statsParCategorie[categorieActive] : null
          const triActif = TRIS.find(t => t.key === triClassement) || TRIS[0]
          const sorted = catData ? [...catData.joueurs].sort((a, b) => (b.stats[triClassement] || 0) - (a.stats[triClassement] || 0)) : []
          const carteSt = { ...styleCarte(colors), padding: isMobile ? '14px' : '18px 20px' }
          const tab = styleTableau(colors)
          const texteCourant = { margin: 0, fontFamily: police.texte, fontSize: '14px', color: colors.text.secondary }

          if (categories.length === 0) {
            return <div style={{ ...carteSt, textAlign: 'center', padding: '3rem' }}><p style={texteCourant}>{t('club_creer_categories_dabord', lang)}</p></div>
          }
          if (loadingClassements) {
            return <p role="status" style={{ ...texteCourant, textAlign: 'center', padding: '2rem' }}>{t('club_chargement_classements', lang)}</p>
          }

          // V3 (bloc 9 du chantier design) : sélecteur d'équipe, bilan (chiffres clés + stats
          // détaillées partagées), résultats et classement officiel côte à côte, puis
          // classement des joueurs (top 3 en podium + tableau avec photo).
          // Bouton de choix (équipe, critère de tri) : plein à la couleur du club quand il est actif.
          const boutonChoix = actif => ({
            flexShrink: 0, display: 'inline-flex', alignItems: 'center', gap: '8px', minHeight: '40px', padding: '0 14px',
            borderRadius: forme.rayonCarte, cursor: 'pointer', fontFamily: police.texte, fontSize: '14px', fontWeight: 600,
            background: actif ? colors.accent.brand : 'transparent',
            color: actif ? colors.accent.onBrand : colors.text.primary,
            border: `1px solid ${actif ? 'transparent' : colors.border.strong}`,
          })
          const catActive = categories.find(c => c.id === categorieActive)
          const formaterVal = (val) => val !== null && val !== undefined ? (typeof val === 'number' && !Number.isInteger(val) ? val.toFixed(1) : val) : '–'
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
              <TitreEcran style={{ marginBottom: 0 }} titre="Stat équipe"
                sousTitre={catActive ? `${labelCategorie(catActive.nom)} ${catActive.equipe || ''}${catActive.educateur ? ` · ${catActive.educateur.prenom || ''} ${catActive.educateur.nom || ''}` : ''}` : 'Choisis une équipe'}
                actions={<BoutonHistoriqueSaison onClick={() => setHistoriqueSaison({ vue: 'equipe', equipeId: categorieActive })} style={{ width: isMobile ? '100%' : 'auto' }} />} />

              <div role="group" aria-label="Choisir une équipe" style={{ display: 'flex', gap: '8px', flexWrap: isMobile ? 'nowrap' : 'wrap', overflowX: 'auto', scrollbarWidth: 'none' }}>
                {categories.map(c => {
                  const actif = categorieActive === c.id
                  return (
                    <button type="button" key={c.id} className={CLASSE_CLIQUABLE} aria-pressed={actif} onClick={() => setCategorieActive(c.id)} style={boutonChoix(actif)}>
                      <span aria-hidden="true" style={{ width: '8px', height: '8px', borderRadius: '1px', background: getCategoryColor(c.nom), boxShadow: `0 0 0 1.5px ${actif ? colors.accent.onBrand : colors.text.primary}`, flexShrink: 0 }} />
                      {labelCategorie(c.nom)} {c.equipe}
                    </button>
                  )
                })}
              </div>

              {/* ── Résultats & classement officiel ── */}
              {(() => {
                const matchsCat = clubMatchs[categorieActive] || []
                // matchsCat est trié par date décroissante (query .order('date',
                // {ascending:false})), mais contient aussi les matchs à venir sans
                // score — "Derniers résultats" doit se baser sur matchsAvecScore
                // (déjà dans le bon ordre) pour ne montrer que des matchs réellement
                // joués, pas les prochains matchs programmés.
                const matchsAvecScore = matchsCat.filter(m => m.score_nous !== '' && m.score_nous !== null && m.score_eux !== '' && m.score_eux !== null)
                const derniersMatchs = matchsAvecScore.slice(0, 5)
                const nbMatchsJoues = matchsAvecScore.length
                let victoires = 0, nuls = 0, defaites = 0, cleanSheets = 0
                matchsAvecScore.forEach(m => {
                  const eux = parseInt(m.score_eux) || 0
                  const res = resultatMatch(m)
                  if (res === 'V') victoires++
                  else if (res === 'D') defaites++
                  else nuls++
                  if (eux === 0) cleanSheets++
                })
                const tauxV = nbMatchsJoues ? Math.round(victoires / nbMatchsJoues * 100) : 0
                const tauxCS = nbMatchsJoues ? Math.round(cleanSheets / nbMatchsJoues * 100) : 0

                const joueursCat = catData?.joueurs || []
                const totalPresencesEffectif = joueursCat.reduce((acc, j) => acc + j.stats.presenceEffectifTotal, 0)
                const presentsEffectif = joueursCat.reduce((acc, j) => acc + j.stats.presenceEffectifPresents, 0)
                const tauxPresenceEffectif = totalPresencesEffectif ? Math.round(presentsEffectif / totalPresencesEffectif * 100) : 0
                const craie = `1px solid ${couleurCraie(colors)}`

                return (
                  <>
                    {nbMatchsJoues > 0 && (
                      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? 'repeat(2, minmax(0,1fr))' : 'repeat(4, minmax(0,1fr))', gap: '12px' }}>
                        <CarteChiffre etiquette={t('jp_matchs_joues', lang)} valeur={nbMatchsJoues} taille={32} detail={`${matchsCat.length - nbMatchsJoues} à venir`} />
                        <div style={carteSt}>
                          <Etiquette as="span" style={{ display: 'block' }}>Bilan</Etiquette>
                          <span style={{ ...styleChiffreHeros(colors, 32), display: 'block', marginTop: '10px' }}>{tauxV}<span style={{ fontSize: '0.55em', fontWeight: 600, marginLeft: '0.15em' }}>{' '}%</span></span>
                          <Jauge style={{ marginTop: '10px' }} legende={false} segments={[{ libelle: 'Victoires', valeur: victoires }, { libelle: 'Nuls', valeur: nuls }, { libelle: 'Défaites', valeur: defaites }]} />
                          <span style={{ display: 'block', marginTop: '8px', fontFamily: police.texte, fontSize: '13px', color: colors.text.secondary, fontVariantNumeric: 'tabular-nums' }}>{victoires}V · {nuls}N · {defaites}D</span>
                        </div>
                        <CarteChiffre etiquette={t('jp_clean_sheets', lang)} valeur={cleanSheets} taille={32} detail={`${tauxCS}% des matchs`} />
                        <CarteChiffre etiquette="Présence" taille={32} valeur={totalPresencesEffectif > 0 ? tauxPresenceEffectif : '–'} unite={totalPresencesEffectif > 0 ? '%' : undefined}
                          alerte={totalPresencesEffectif > 0 && tauxPresenceEffectif < 50}
                          detail={totalPresencesEffectif > 0 ? (tauxPresenceEffectif < 50 ? 'aux entraînements, à surveiller' : 'aux entraînements') : 'aucune présence saisie'} />
                      </div>
                    )}
                    {nbMatchsJoues > 0 && (
                      <div>
                        <Etiquette as="p" style={{ margin: '0 0 12px' }}>Stats détaillées</Etiquette>
                        <StatsEquipe matchs={matchsCat} masquerVND />
                      </div>
                    )}

                    <RessentiCollectifEquipe key={categorieActive} categorieId={categorieActive} />

                    <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'minmax(0,1.6fr) minmax(0,1fr)', gap: '16px', alignItems: 'start' }}>
                      <div style={carteSt}>
                        <Etiquette as="p" style={{ margin: '0 0 8px' }}>{t('club_derniers_resultats', lang)}</Etiquette>
                        {derniersMatchs.length === 0 ? (
                          <p style={{ ...texteCourant, padding: '14px 0', textAlign: 'center' }}>Aucun match joué pour l'instant.</p>
                        ) : (
                          <div>
                            {derniersMatchs.map((m, i) => (
                              <div key={m.id} style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '10px 0', borderTop: i === 0 ? 'none' : craie }}>
                                <PastilleResultat resultat={resultatMatch(m)} />
                                <div style={{ flex: 1, minWidth: 0 }}>
                                  <p style={{ margin: 0, fontFamily: police.texte, fontWeight: 600, fontSize: '14px', color: colors.text.primary, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.domicile ? 'vs' : '@'} {m.adversaire}</p>
                                  <p style={{ margin: '2px 0 0', fontFamily: police.texte, color: colors.text.dim, fontSize: '12px' }}>{new Date(m.date).toLocaleDateString(localeOf(lang), { day: 'numeric', month: 'short' })}{libelleCompetitionMatch(m) ? ` · ${libelleCompetitionMatch(m)}` : ''}</p>
                                </div>
                                <span style={{ ...styleChiffreHeros(colors, 22), flexShrink: 0 }}>{scoreAffiche(m, ' - ')}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                      <div style={carteSt}>
                        <Etiquette as="p" style={{ margin: '0 0 12px' }}>{t('club_classement_officiel', lang)}</Etiquette>
                        {ligueUrls[categorieActive] ? (
                          <a href={ligueUrls[categorieActive]} target="_blank" rel="noopener noreferrer" className={CLASSE_BOUTON_SECONDAIRE}
                            style={{ ...styleBoutonSecondaire(colors), width: '100%', justifyContent: 'flex-start', textDecoration: 'none' }}>
                            <IcoTrophy /> <span style={{ flex: 1 }}>{t('club_voir_classement_ligue', lang).replace(/^[^\p{L}]+/u, '')}</span> <IcoChevronD />
                          </a>
                        ) : (
                          <p style={{ ...texteCourant, fontSize: '13px', color: colors.text.dim }}>{t('club_lien_classement_manquant', lang)}</p>
                        )}
                      </div>
                    </div>
                  </>
                )
              })()}

              {!catData || catData.joueurs.length === 0 ? (
                <div style={{ ...carteSt, textAlign: 'center', padding: '2.5rem 1.5rem' }}>
                  <p style={{ ...texteCourant, fontWeight: 600, color: colors.text.primary }}>{t('club_aucun_joueur_categorie', lang)}</p>
                  <p style={{ ...texteCourant, margin: '6px 0 0', fontSize: '13px', color: colors.text.dim }}>{t('club_educateur_doit_lier', lang)}</p>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  <Etiquette as="h2" style={{ margin: 0 }}>Classement des joueurs</Etiquette>
                  <div role="group" aria-label="Classer par" style={{ display: 'flex', gap: '8px', flexWrap: isMobile ? 'nowrap' : 'wrap', overflowX: 'auto', scrollbarWidth: 'none' }}>
                    {TRIS.map(tr => {
                      const actif = triClassement === tr.key
                      const { Icone: IcTri } = tr
                      return (
                        <button type="button" key={tr.key} className={CLASSE_CLIQUABLE} aria-pressed={actif} onClick={() => setTriClassement(tr.key)} style={boutonChoix(actif)}>
                          <span style={{ display: 'inline-flex' }}><IcTri /></span>{tr.label}
                        </button>
                      )
                    })}
                  </div>

                  {/* Podium : le n°1 au centre, en avant ; le n°2 à gauche, le n°3 à droite. */}
                  {sorted.length > 0 && (() => {
                    const ordre = [1, 0, 2].filter(r => sorted[r])
                    const IcPodium = triActif.Icone
                    return (
                      <div style={{ ...carteSt, padding: isMobile ? '14px 10px 16px' : '18px 24px 22px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: isMobile ? '14px' : '20px', color: colors.text.primary }}>
                          <span style={{ display: 'inline-flex' }}><IcPodium /></span>
                          <h3 style={{ margin: 0, fontFamily: police.titre, fontWeight: 700, fontSize: '20px', textTransform: 'uppercase', letterSpacing: '0.01em' }}>Meilleurs {triActif.label.toLowerCase()}</h3>
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${ordre.length}, minmax(0,1fr))`, alignItems: 'end', gap: isMobile ? '6px' : '20px' }}>
                          {ordre.map(rang => {
                            const j = sorted[rang]
                            const premier = rang === 0
                            const taille = isMobile ? (premier ? 64 : 46) : (premier ? 92 : 64)
                            const tailleRang = premier ? 26 : 22
                            return (
                              <div key={j.id} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', minWidth: 0, paddingBottom: premier ? 0 : (isMobile ? 4 : 10) }}>
                                <div style={{ position: 'relative', marginBottom: '14px' }}>
                                  <span style={{ display: 'flex', borderRadius: '50%', padding: '3px', border: `2px solid ${premier ? couleurClub(colors) : colors.border.strong}` }}>
                                    <PhotoPersonne personne={j} taille={taille} />
                                  </span>
                                  <span aria-label={`Rang ${rang + 1}`} role="img" style={{ position: 'absolute', bottom: `-${tailleRang / 2}px`, left: '50%', transform: 'translateX(-50%)', width: `${tailleRang}px`, height: `${tailleRang}px`, borderRadius: forme.rayonPastille, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: police.titre, fontWeight: 700, fontSize: premier ? '16px' : '14px', lineHeight: 1, background: premier ? colors.accent.brand : colors.background.raised, color: premier ? colors.accent.onBrand : colors.text.primary, border: premier ? 'none' : `1px solid ${colors.border.strong}` }}>{rang + 1}</span>
                                </div>
                                <p style={{ margin: 0, maxWidth: '100%', fontFamily: police.texte, fontWeight: 600, color: colors.text.primary, fontSize: isMobile ? (premier ? '13px' : '12px') : (premier ? '16px' : '14px'), lineHeight: 1.25, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: isMobile ? 'normal' : 'nowrap' }}>{j.prenom} {j.nom}</p>
                                <p style={{ margin: '2px 0 0', maxWidth: '100%', fontFamily: police.texte, fontSize: '12px', color: colors.text.dim, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{j.poste || '—'}</p>
                                <p style={{ ...styleChiffreHeros(colors, isMobile ? (premier ? 30 : 24) : (premier ? 44 : 32)), margin: '8px 0 0' }}>{formaterVal(j.stats[triClassement])}</p>
                                <p style={{ margin: '4px 0 0', fontFamily: police.texte, fontSize: '12px', color: colors.text.dim }}>{triActif.unite(Number(j.stats[triClassement]))}</p>
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    )
                  })()}

                  <div style={{ ...styleCarte(colors), padding: 0, overflow: 'hidden' }}>
                    <table style={{ ...tab.tableau, tableLayout: 'fixed' }}>
                      <caption style={{ position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' }}>Classement des joueurs, {triActif.label.toLowerCase()}</caption>
                      <colgroup>
                        <col style={{ width: isMobile ? '40px' : '60px' }} />
                        <col />
                        {!isMobile && <col style={{ width: '30%' }} />}
                        <col style={{ width: isMobile ? '70px' : '130px' }} />
                      </colgroup>
                      <thead>
                        <tr>
                          {['#', t('equipe_col_joueur', lang), ...(isMobile ? [] : [t('equipe_poste', lang)])].map((h, i) => (
                            <th scope="col" key={i} style={{ ...tab.entete, padding: '11px 12px', textAlign: i === 0 ? 'center' : 'left', background: colors.background.raised }}>{h}</th>
                          ))}
                          <th scope="col" style={{ ...tab.enteteChiffre, padding: '11px 16px', background: colors.background.raised }}>{isMobile ? <span style={{ position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>{triActif.label}</span> : triActif.label}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {sorted.map((j, i) => {
                          const val = j.stats[triClassement]
                          const vide = !Number(val)
                          return (
                            <tr key={j.id} className="classement-club-ligne">
                              <td style={{ ...tab.celluleChiffre, padding: '9px 12px', textAlign: 'center', color: i < 3 ? colors.text.primary : colors.text.dim, fontWeight: i < 3 ? 700 : 500, boxShadow: i === 0 ? `inset 3px 0 0 ${couleurClub(colors)}` : 'none' }}>{i + 1}</td>
                              <td style={{ ...tab.cellule, padding: '8px 12px' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                                  <PhotoPersonne personne={j} taille={28} />
                                  <div style={{ minWidth: 0 }}>
                                    <p style={{ margin: 0, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{j.prenom} {j.nom}</p>
                                    {isMobile && <p style={{ margin: '1px 0 0', fontSize: '12px', color: colors.text.dim }}>{j.poste || '—'}</p>}
                                  </div>
                                </div>
                              </td>
                              {!isMobile && <td style={{ ...tab.cellule, color: colors.text.secondary, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{j.poste || '—'}</td>}
                              <td style={{ ...tab.celluleChiffre, padding: '9px 16px', fontWeight: 700, color: vide ? colors.text.dim : colors.text.primary }}>
                                {formaterVal(val)}{triActif.unit === '%' && val != null ? '%' : ''}
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                    <style>{`.classement-club-ligne:hover td { background: ${colors.background.raised}; }`}</style>
                  </div>
                </div>
              )}
            </div>
          )
        })()}
        {activeTab === 'sponsors' && canViewSection('sponsors') && (
          <GestionSponsors clubId={clubId} saison={saisonActuelle} readOnly={!canEditSection('sponsors')} accentColor={couleurPrincipale} />
        )}
        {activeTab === 'deplacements' && canViewSection('deplacements') && (
          <Deplacements clubId={clubId} readOnly={!canEditSection('deplacements')} accentColor={couleurPrincipale} />
        )}
        {activeTab === 'recrutement' && canViewSection('sportif') && recrutementActif(club?.email) && (
          <MoteurRecrutement userId={clubId} />
        )}
        {activeTab === 'profil' && canViewSection('profil') && (() => {
          const moyenne = avisRecus.length ? avisRecus.reduce((s, a) => s + (a.note || 0), 0) / avisRecus.length : null
          const peutEditerProfil = canEditSection('profil')
          const titreBloc = { margin: 0, fontFamily: police.titre, fontWeight: 700, fontSize: '20px', letterSpacing: '0.02em', textTransform: 'uppercase', color: colors.text.primary }
          const carteProfil = { ...styleCarte(colors), padding: '20px' }
          const champProfil = styleChamp(colors)
          const palierActif = palierChoisiProfil || club?.palier || ''
          const palierStripe = STRIPE_LINKS_CLUB[palierActif]
          const lienPaiement = palierStripe ? stripeUrl(palierStripe[cycleChoisiProfil], clubId, club?.email) : null
          return (
            <div style={{ maxWidth: '1100px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
              <TitreEcran titre="Profil du club" sousTitre="Les informations de ton club, ton abonnement et les avis reçus." style={{ marginBottom: 0 }} />

              <ParrainageWidget userId={clubId} accentColor={couleurClub(colors)} />

              <ResponsableClub userId={monUserId} estCreateur={clubId === monUserId} nomClub={profilClubEdit.club || club?.club} emailActuel={club?.email} />

              {/* Écusson + nom + note moyenne */}
              <div style={{ ...carteProfil, display: 'flex', alignItems: 'center', gap: '20px', flexWrap: 'wrap' }}>
                <div style={{ position: 'relative', flexShrink: 0 }}>
                  {club?.avatar_url
                    ? <img src={club.avatar_url} alt="" style={{ width: '72px', height: '72px', borderRadius: forme.rayonCarte, objectFit: 'cover', border: `1px solid ${couleurCraie(colors)}`, display: 'block' }} />
                    : <div aria-hidden="true" style={{ width: '72px', height: '72px', borderRadius: forme.rayonCarte, background: colors.background.sunken, border: `1px solid ${couleurCraie(colors)}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: police.titre, fontSize: '34px', fontWeight: 700, color: colors.text.primary, textTransform: 'uppercase' }}>
                        {(profilClubEdit.club || club?.club || '?')[0]}
                      </div>
                  }
                  <label title="Changer le logo du club" style={{ position: 'absolute', bottom: '-6px', right: '-6px', width: '30px', height: '30px', background: colors.accent.brand, color: colors.accent.onBrand, borderRadius: forme.rayonPastille, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: avatarClubUploading ? 'wait' : 'pointer', border: `2px solid ${colors.background.surface}` }}>
                    {avatarClubUploading ? '…' : <Icone icone={Pencil} taille={14} />}
                    <input type="file" accept="image/*" aria-label="Changer le logo du club" style={{ display: 'none' }} onChange={handleAvatarClubUpload} disabled={avatarClubUploading} />
                  </label>
                </div>
                <div>
                  <p style={{ ...styleChiffreHeros(colors, 30), textTransform: 'uppercase', margin: '0 0 6px', letterSpacing: '0.01em' }}>{profilClubEdit.club || 'Nom du club'}</p>
                  {moyenne !== null ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <Etoiles note={moyenne} />
                      <span style={{ fontSize: '14px', color: colors.text.secondary }}><span style={styleMontant(colors, 18)}>{moyenne.toFixed(1)}</span> ({avisRecus.length} avis)</span>
                    </div>
                  ) : (
                    <p style={{ fontSize: '14px', color: colors.text.secondary, margin: 0 }}>{t('club_aucun_avis_recu', lang)}</p>
                  )}
                </div>
              </div>

              {/* Formulaire */}
              <div style={carteProfil}>
                <h3 style={{ ...titreBloc, marginBottom: '16px' }}>{t('club_infos_club', lang)}</h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  <div>
                    <label htmlFor="profil-nom" style={{ ...styleEtiquette(colors), display: 'block', marginBottom: '6px' }}>{t('club_nom_club', lang)}</label>
                    <input id="profil-nom" className={CLASSE_CHAMP} style={champProfil} value={profilClubEdit.club} onChange={e => setProfilClubEdit(p => ({ ...p, club: e.target.value }))} placeholder="Ex: AS Cannes" disabled={!peutEditerProfil} />
                  </div>
                  <div>
                    <label htmlFor="profil-region" style={{ ...styleEtiquette(colors), display: 'block', marginBottom: '6px' }}>{t('profil_region', lang)}</label>
                    <input id="profil-region" className={CLASSE_CHAMP} style={champProfil} value={profilClubEdit.region} onChange={e => setProfilClubEdit(p => ({ ...p, region: e.target.value }))} placeholder="Ex: Provence-Alpes-Côte d'Azur" disabled={!peutEditerProfil} />
                  </div>
                  <div>
                    <label htmlFor="profil-ville" style={{ ...styleEtiquette(colors), display: 'block', marginBottom: '6px' }}>Ville (siège du club)</label>
                    <input id="profil-ville" className={CLASSE_CHAMP} style={champProfil} value={profilClubEdit.ville} onChange={e => setProfilClubEdit(p => ({ ...p, ville: e.target.value }))} placeholder="Ex: Cannes" disabled={!peutEditerProfil} />
                    <p style={{ margin: '6px 0 0', fontSize: '13px', color: colors.text.secondary }}>Utilisée pour calculer automatiquement les horaires de départ/retour des déplacements en Extérieur.</p>
                  </div>
                  <div>
                    <label htmlFor="profil-desc" style={{ ...styleEtiquette(colors), display: 'block', marginBottom: '6px' }}>{t('seance_description', lang)}</label>
                    <textarea id="profil-desc" className={CLASSE_CHAMP}
                      style={{ ...champProfil, minHeight: '100px', resize: 'vertical' }}
                      value={profilClubEdit.description}
                      onChange={e => setProfilClubEdit(p => ({ ...p, description: e.target.value }))}
                      placeholder={t('club_desc_placeholder', lang)}
                      disabled={!peutEditerProfil}
                    />
                  </div>
                  <div>
                    <p style={{ ...styleEtiquette(colors), margin: '0 0 6px' }}>Stades</p>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {profilClubEdit.stades.map(s => (
                        <div key={s.id} style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                          <input className={CLASSE_CHAMP} style={{ ...champProfil, flex: '1 1 160px', width: 'auto' }} aria-label="Nom du stade" value={s.nom} onChange={e => modifierStade(s.id, 'nom', e.target.value)} placeholder="Nom du stade" disabled={!peutEditerProfil} />
                          <input className={CLASSE_CHAMP} style={{ ...champProfil, flex: '2 1 240px', width: 'auto' }} aria-label="Adresse du stade" value={s.adresse} onChange={e => modifierStade(s.id, 'adresse', e.target.value)} placeholder="Adresse" disabled={!peutEditerProfil} />
                          {peutEditerProfil && (
                            <button type="button" className={CLASSE_BOUTON_SECONDAIRE} onClick={() => supprimerStade(s.id)} aria-label={`Supprimer le stade ${s.nom || ''}`.trim()} title="Supprimer ce stade"
                              style={{ ...styleBoutonSecondaire(colors), width: '40px', padding: 0, color: colors.text.secondary }}>
                              <Icone icone={X} />
                            </button>
                          )}
                        </div>
                      ))}
                      {profilClubEdit.stades.length === 0 && (
                        <p style={{ margin: 0, fontSize: '14px', color: colors.text.secondary, fontStyle: 'italic' }}>Aucun stade renseigné.</p>
                      )}
                      {peutEditerProfil && (
                        <button type="button" className={CLASSE_BOUTON_SECONDAIRE} onClick={ajouterStade} style={{ ...styleBoutonSecondaire(colors), alignSelf: 'flex-start' }}><Icone icone={Plus} /> Ajouter un stade</button>
                      )}
                    </div>
                  </div>
                </div>
                {peutEditerProfil && (
                  <button type="button" className={CLASSE_BOUTON} onClick={sauvegarderProfilClub} disabled={savingProfilClub} style={{ ...styleBoutonPrincipal(colors), marginTop: '16px' }}>
                    {savingProfilClub ? t('jp_enregistrement', lang) : <><Icone icone={Check} /> {t('btn_sauvegarder', lang)}</>}
                  </button>
                )}
              </div>

              {/* Abonnement : libre-service, le club choisit son palier et paie
                  directement (même route que /offres et l'upgrade de l'onglet
                  Éducateurs), plus besoin de vérification humaine préalable. */}
              <div style={{ ...carteProfil, boxShadow: `inset ${forme.lisere} 0 0 ${couleurClub(colors)}`, paddingLeft: '23px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '14px', flexWrap: 'wrap' }}>
                  <h3 style={titreBloc}>{t('club_abonnement_titre', lang)}</h3>
                  {club?.palier && (
                    <Pastille>
                      <span style={{ display: 'inline-flex', color: colors.accent.success }}><Icone icone={CircleCheck} taille={14} /></span>
                      ACTIF
                    </Pastille>
                  )}
                </div>

                <p style={{ color: colors.text.secondary, fontSize: '14px', margin: '0 0 18px', lineHeight: 1.6 }}>
                  {club?.palier ? `Offre actuelle : ${STRIPE_LINKS_CLUB[club.palier]?.label || club.palier}. ` : ''}{t('club_abonnement_desc', lang)}
                </p>

                <div style={{ display: 'flex', gap: '12px', marginBottom: '16px', flexWrap: 'wrap', alignItems: 'center' }}>
                  <select className={CLASSE_CHAMP} aria-label="Palier d'abonnement" value={palierChoisiProfil || club?.palier || ''} onChange={e => setPalierChoisiProfil(e.target.value)}
                    style={{ ...champProfil, flex: 1, minWidth: '220px', width: 'auto', cursor: 'pointer' }}>
                    <option value="" disabled>Choisir un palier...</option>
                    {Object.entries(STRIPE_LINKS_CLUB).map(([key, p]) => (
                      <option key={key} value={key}>{p.label} — {cycleChoisiProfil === 'annuel' ? p.annuelPrix : p.mensuelPrix}</option>
                    ))}
                  </select>

                  {/* -17% (pas -20%) : c'est l'écart réel mensuel×12 vs annuel sur
                      STRIPE_LINKS_CLUB (ex. c0 : 50×12=600 vs 500 → -16,7%), constant
                      sur tous les paliers. */}
                  <GroupeChoix role="radiogroup" libelle="Rythme de paiement" choix={[{ id: 'mensuel', label: 'Mensuel' }, { id: 'annuel', label: 'Annuel (-17%)' }]} valeur={cycleChoisiProfil} onChoisir={setCycleChoisiProfil} />
                </div>

                <a href={lienPaiement || undefined} target="_blank" rel="noopener noreferrer"
                  aria-disabled={!lienPaiement}
                  onClick={e => { if (!lienPaiement) e.preventDefault() }}
                  className={CLASSE_BOUTON}
                  style={{ ...styleBoutonPrincipal(colors), width: '100%', minHeight: '46px', fontSize: '15px', textDecoration: 'none', ...(lienPaiement ? {} : { background: colors.background.raised, color: colors.text.secondary, cursor: 'not-allowed', border: `1px solid ${colors.border.strong}` }) }}>
                  {palierStripe ? <><Icone icone={Lock} /> Payer — {cycleChoisiProfil === 'annuel' ? palierStripe.annuelPrix : palierStripe.mensuelPrix}</> : 'Choisir un palier'}
                </a>
                <p style={{ color: colors.text.secondary, fontSize: '13px', textAlign: 'center', marginTop: '10px', marginBottom: 0 }}>
                  Paiement sécurisé via Stripe · <a href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent('Question abonnement — ' + (profilClubEdit.club || club?.club || ''))}`} style={{ color: colors.text.primary }}>Une question ?</a>
                </p>

                {club?.abonnement_actif && (
                  <div style={{ marginTop: '16px', paddingTop: '16px', borderTop: `1px solid ${couleurCraie(colors)}` }}>
                    {cancelDone ? (
                      <Message ton="alerte">
                        <strong>Résiliation programmée.</strong> L'accès reste actif jusqu'à la fin de la période déjà payée. Les données du club ne sont pas supprimées : en cas de réactivation, tout est retrouvé intact.
                      </Message>
                    ) : (
                      <button type="button" className={CLASSE_BOUTON_SECONDAIRE} onClick={handleCancelSubscription} disabled={cancelling}
                        style={{ ...styleBoutonSecondaire(colors), border: `1px solid ${colors.accent.red}` }}>
                        {cancelling ? 'Résiliation en cours...' : 'Résilier mon abonnement'}
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Avis reçus */}
              <div style={carteProfil}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '14px' }}>
                  <h3 style={titreBloc}>{t('club_avis_recus_titre', lang)}</h3>
                  <span style={styleMontant(colors, 20)}>{avisRecus.length}</span>
                </div>
                {avisRecus.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '24px 20px' }}>
                    <span style={{ display: 'inline-flex', color: colors.text.dim, marginBottom: '10px' }}><Icone icone={Star} taille={20} /></span>
                    <p style={{ color: colors.text.primary, fontSize: '15px', margin: 0 }}>{t('club_aucun_avis_desc', lang)}</p>
                    <p style={{ color: colors.text.secondary, fontSize: '13px', marginTop: '6px', marginBottom: 0 }}>Les joueurs et éducateurs affiliés pourront noter le club.</p>
                  </div>
                ) : (
                  <div>
                    {avisRecus.map(a => (
                      <div key={a.id} style={{ padding: '12px 0', borderTop: `1px solid ${couleurCraie(colors)}` }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', marginBottom: '6px', flexWrap: 'wrap' }}>
                          <span style={{ fontWeight: 600, fontSize: '15px' }}>{a.auteur?.prenom} {a.auteur?.nom}</span>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}><Etoiles note={a.note} /><span style={styleMontant(colors, 16)}>{a.note}/5</span></span>
                        </div>
                        {a.commentaire && <p style={{ margin: 0, fontSize: '14px', color: colors.text.secondary, fontStyle: 'italic' }}>"{a.commentaire}"</p>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )
        })()}

        {/* ── BUDGET (président + secrétaire) ── */}
        {activeTab === 'budget' && canViewSection('budget') && (
          <div>
            <GroupeChoix libelle="Vue du budget" choix={[{ id: 'previsionnel', label: 'Prévisionnel' }, { id: 'reel', label: 'Suivi réel' }, { id: 'audience', label: 'Audience' }]} valeur={budgetVue} onChoisir={setBudgetVue} style={{ marginBottom: 20 }} />
            {budgetVue === 'previsionnel' ? (
              <Suspense fallback={null}><BudgetPrevisionnel clubId={clubId} categories={categories} joueurs={joueursClub} canEdit={canEditSection('budget')} /></Suspense>
            ) : budgetVue === 'audience' ? (
              <Suspense fallback={null}><AudienceSponsors clubId={clubId} couleurPrincipale={couleurPrincipale} club={club} /></Suspense>
            ) : (
              <Suspense fallback={null}>
                <BudgetReel
                  entries={budgetEntries} periode={budgetPeriode} setPeriode={setBudgetPeriode}
                  formOuvert={budgetFormOuvert} setFormOuvert={setBudgetFormOuvert} form={budgetForm} setForm={setBudgetForm}
                  saving={budgetSaving} onAjouter={ajouterEntreeBudget} onSupprimer={supprimerEntreeBudget}
                  canEdit={canEditSection('budget')} lang={lang} couleurPrincipale={couleurPrincipale}
                  categoriesDepense={CATEGORIES_DEPENSE} categoriesRecette={CATEGORIES_RECETTE} couleursBudget={COULEURS_BUDGET}
                />
              </Suspense>
            )}
          </div>
        )}

        {/* ── ÉVÉNEMENTS & PROJETS ── */}
        {activeTab === 'evenements' && (peutEvenements || peutCff4) && (() => {
          const aujourdHuiStr = new Date().toISOString().split('T')[0]
          const evenementsAVenir = evenementsClub.filter(ev => ev.date >= aujourdHuiStr).sort((a, b) => a.date.localeCompare(b.date))
          const evenementsParMois = evenementsAVenir.reduce((acc, ev) => {
            const cle = ev.date.slice(0, 7)
            if (!acc[cle]) acc[cle] = []
            acc[cle].push(ev)
            return acc
          }, {})

          const responsablesOptions = [
            { id: clubId, nom: `${club?.club || club?.prenom || 'Le club'} (Président)` },
            ...staffMembers.map(m => ({ id: m.user_id, nom: `${m.membre?.prenom || ''} ${m.membre?.nom || ''}`.trim() })),
          ]

          const projetsParStatut = (statut) => projetsClub.filter(p => p.statut === statut)

          // Sous-onglets accessibles ; si celui choisi ne l'est pas, on prend le premier.
          const sousVues = [
            ...(peutEvenements ? [['evenements', 'Événements'], ['projets', 'Projets']] : []),
            ...(peutCff4 ? [['cff4', 'Projet Club CFF4']] : []),
          ]
          const vue = sousVues.some(([val]) => val === sousVueEvenements) ? sousVueEvenements : sousVues[0][0]

          // Mise en forme : kit d'identité (bloc 10), aucun changement de comportement.
          const craie = `1px solid ${couleurCraie(colors)}`
          const kit = {
            card: { ...styleCarte(colors), padding: isMobile ? '14px' : '16px 18px' },
            input: styleChamp(colors),
            label: { ...styleEtiquette(colors), display: 'block', marginBottom: '6px' },
            btnSolid: styleBoutonPrincipal(colors),
            btnSecondary: styleBoutonSecondaire(colors),
          }
          const puce = { display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '2px 4px 2px 10px', borderRadius: '6px', background: colors.background.raised, border: craie, color: colors.text.primary, fontSize: '13px' }
          const croixPuce = { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minWidth: '28px', minHeight: '28px', background: 'none', border: 'none', color: colors.text.dim, cursor: 'pointer', padding: 0 }
          const etiquetteMini = { ...styleEtiquette(colors), fontSize: '11px', margin: '0 0 6px' }
          const boutonMini = { ...kit.btnSecondary, minHeight: '36px', padding: '0 12px', fontSize: '13px' }

          return (
            <div>
              {/* V2 : en-tête avec onglets compacts et action principale ; liste
                  d'événements avec pavé date ; colonnes de projets épurées. */}
              <TitreEcran
                titre="Événements & Projets"
                sousTitre={peutEvenements ? `${evenementsAVenir.length} événement${evenementsAVenir.length > 1 ? 's' : ''} à venir · ${projetsClub.filter(p => p.statut !== 'termine').length} projet${projetsClub.filter(p => p.statut !== 'termine').length > 1 ? 's' : ''} en cours ou en attente` : undefined}
                actions={<>
                  {sousVues.length > 1 && (
                    <div role="group" aria-label="Vue" style={{ display: 'inline-flex', gap: '6px', flexWrap: 'wrap' }}>
                      {sousVues.map(([val, label]) => (
                        <button key={val} type="button" aria-pressed={vue === val} onClick={() => setSousVueEvenements(val)} className={CLASSE_BOUTON_SECONDAIRE}
                          style={vue === val
                            ? { ...kit.btnSolid, minHeight: '36px', padding: '0 14px', fontSize: '13px', borderRadius: '6px' }
                            : { ...kit.btnSecondary, minHeight: '36px', padding: '0 14px', fontSize: '13px', borderRadius: '6px' }}>
                          {label}
                        </button>
                      ))}
                    </div>
                  )}
                  {canEditSection('evenements') && vue === 'evenements' && !showEvenementForm && (
                    <button onClick={ouvrirNouvelEvenement} className={CLASSE_BOUTON} style={kit.btnSolid}><Icone icone={Plus} />Nouvel événement</button>
                  )}
                  {canEditSection('evenements') && vue === 'projets' && !showProjetForm && (
                    <button onClick={ouvrirNouveauProjet} className={CLASSE_BOUTON} style={kit.btnSolid}><Icone icone={Plus} />Nouveau projet</button>
                  )}
                </>}
                style={{ marginBottom: '18px' }}
              />

              {/* ═══ ÉVÉNEMENTS ═══ */}
              {vue === 'evenements' && (
                <div>

                  {showEvenementForm && canEditSection('evenements') && (
                    <div style={{ ...kit.card, marginBottom: '1.5rem' }}>
                      <p style={{ fontWeight: 700, fontSize: '14px', margin: '0 0 14px' }}>{editingEvenementId ? "Modifier l'événement" : 'Nouvel événement'}</p>
                      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '2fr 1fr 1fr', gap: '10px', marginBottom: '10px' }}>
                        <div>
                          <label style={kit.label}>Titre</label>
                          <input className={CLASSE_CHAMP} style={kit.input} value={evenementForm.titre} onChange={e => setEvenementForm(f => ({ ...f, titre: e.target.value }))} placeholder="Ex: Tournoi U13" />
                        </div>
                        <div>
                          <label style={kit.label}>Date</label>
                          <input className={CLASSE_CHAMP} style={kit.input} type="date" value={evenementForm.date} onChange={e => setEvenementForm(f => ({ ...f, date: e.target.value }))} />
                        </div>
                        <div>
                          <label style={kit.label}>Heure</label>
                          <input className={CLASSE_CHAMP} style={kit.input} type="time" value={evenementForm.heure} onChange={e => setEvenementForm(f => ({ ...f, heure: e.target.value }))} />
                        </div>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: '10px', marginBottom: '10px' }}>
                        <div>
                          <label style={kit.label}>Lieu</label>
                          <input className={CLASSE_CHAMP} style={kit.input} value={evenementForm.lieu} onChange={e => setEvenementForm(f => ({ ...f, lieu: e.target.value }))} placeholder="Ex: Stade municipal" />
                        </div>
                        <div>
                          <label style={kit.label}>Type</label>
                          <select className={CLASSE_CHAMP} style={kit.input} value={evenementForm.type} onChange={e => setEvenementForm(f => ({ ...f, type: e.target.value }))}>
                            {TYPES_EVENEMENT.map(ty => <option key={ty.val} value={ty.val}>{ty.label}</option>)}
                          </select>
                        </div>
                      </div>
                      <div style={{ marginBottom: '12px' }}>
                        <label style={kit.label}>Description</label>
                        <textarea className={CLASSE_CHAMP} style={{ ...kit.input, minHeight: '70px', resize: 'vertical', fontFamily: 'Barlow, sans-serif' }} value={evenementForm.description} onChange={e => setEvenementForm(f => ({ ...f, description: e.target.value }))} />
                      </div>

                      <label style={kit.label}>Référents de l'événement</label>
                      <div style={{ marginBottom: '14px' }}>
                        {evenementForm.referents.length > 0 && (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '10px' }}>
                            {evenementForm.referents.map(r => (
                              <span key={r.id} style={puce}>
                                {r.nom}
                                <button type="button" aria-label={`Retirer ${r.nom}`} onClick={() => retirerReferent(r.id)} style={croixPuce}><Icone icone={X} taille={16} /></button>
                              </span>
                            ))}
                          </div>
                        )}
                        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                          <input placeholder="Prénom" value={saisieReferent.prenom}
                            onChange={e => setSaisieReferent(prev => ({ ...prev, prenom: e.target.value }))}
                            onKeyDown={e => e.key === 'Enter' && ajouterReferent()}
                            className={CLASSE_CHAMP} style={{ ...kit.input, width: '130px' }} />
                          <input placeholder="Nom" value={saisieReferent.nom}
                            onChange={e => setSaisieReferent(prev => ({ ...prev, nom: e.target.value }))}
                            onKeyDown={e => e.key === 'Enter' && ajouterReferent()}
                            className={CLASSE_CHAMP} style={{ ...kit.input, width: '130px' }} />
                          <button type="button" onClick={ajouterReferent}
                            className={CLASSE_BOUTON_SECONDAIRE} style={boutonMini}>
                            + Ajouter
                          </button>
                        </div>
                        {evenementForm.referents.length === 0 && (
                          <p style={{ color: colors.text.dim, fontSize: '13px', margin: '8px 0 0' }}>Aucun référent ajouté.</p>
                        )}
                      </div>

                      <label style={kit.label}>Participants invités</label>
                      <div style={{ marginBottom: '14px' }}>
                        {evenementForm.participants.length > 0 && (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '10px' }}>
                            {evenementForm.participants.map(p => (
                              <span key={p.id} style={puce}>
                                {p.nom}
                                <button type="button" aria-label={`Retirer ${p.nom}`} onClick={() => retirerParticipant(p.id)} style={croixPuce}><Icone icone={X} taille={16} /></button>
                              </span>
                            ))}
                          </div>
                        )}
                        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                          <input placeholder="Prénom" value={saisieParticipant.prenom}
                            onChange={e => setSaisieParticipant(prev => ({ ...prev, prenom: e.target.value }))}
                            onKeyDown={e => e.key === 'Enter' && ajouterParticipant()}
                            className={CLASSE_CHAMP} style={{ ...kit.input, width: '130px' }} />
                          <input placeholder="Nom" value={saisieParticipant.nom}
                            onChange={e => setSaisieParticipant(prev => ({ ...prev, nom: e.target.value }))}
                            onKeyDown={e => e.key === 'Enter' && ajouterParticipant()}
                            className={CLASSE_CHAMP} style={{ ...kit.input, width: '130px' }} />
                          <button type="button" onClick={ajouterParticipant}
                            className={CLASSE_BOUTON_SECONDAIRE} style={boutonMini}>
                            + Ajouter
                          </button>
                        </div>
                        {evenementForm.participants.length === 0 && (
                          <p style={{ color: colors.text.dim, fontSize: '13px', margin: '8px 0 0' }}>Aucun participant ajouté.</p>
                        )}
                      </div>

                      {/* ── Ressources matérielles ── */}
                      <div style={{ marginBottom: '14px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
                          <label style={kit.label}>Ressources matérielles</label>
                          <button type="button" onClick={ajouterRessource} className={CLASSE_BOUTON_SECONDAIRE} style={kit.btnSecondary}>+ Ajouter</button>
                        </div>
                        {evenementForm.ressources_materielles.length === 0 && (
                          <p style={{ color: colors.text.dim, fontSize: '13px', margin: 0 }}>Aucune ressource ajoutée.</p>
                        )}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                          {evenementForm.ressources_materielles.map((r, i) => (
                            <div key={i} style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                              <input placeholder="Ex: Ballons, Chasubles, Cônes…" value={r.item} onChange={e => modifierRessource(i, 'item', e.target.value)} className={CLASSE_CHAMP} style={{ ...kit.input, flex: 1 }} />
                              <input type="number" min="1" value={r.quantite} onChange={e => modifierRessource(i, 'quantite', parseInt(e.target.value) || 1)} className={CLASSE_CHAMP} style={{ ...kit.input, width: '70px', textAlign: 'center' }} />
                              <button type="button" aria-label="Retirer la ressource" onClick={() => supprimerRessource(i)} style={croixPuce}><Icone icone={X} taille={18} /></button>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* ── Missions ── */}
                      <div style={{ marginBottom: '14px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
                          <label style={kit.label}>Missions</label>
                          <button type="button" onClick={ajouterMission} className={CLASSE_BOUTON_SECONDAIRE} style={kit.btnSecondary}>+ Créer une mission</button>
                        </div>
                        {evenementForm.missions.length === 0 && (
                          <p style={{ color: colors.text.dim, fontSize: '13px', margin: 0 }}>Aucune mission créée.</p>
                        )}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                          {evenementForm.missions.map(mission => (
                            <div key={mission.id} style={{ background: colors.background.raised, border: craie, borderRadius: '6px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                                <input placeholder="Titre de la mission (ex: Accueil équipes, Gestion vestiaires…)" value={mission.titre} onChange={e => modifierMission(mission.id, 'titre', e.target.value)} className={CLASSE_CHAMP} style={{ ...kit.input, flex: 1, fontWeight: 700 }} />
                                <button type="button" aria-label="Supprimer la mission" onClick={() => supprimerMission(mission.id)} style={croixPuce}><Icone icone={X} taille={18} /></button>
                              </div>

                              <div>
                                <p style={etiquetteMini}>Responsable de la mission</p>
                                {mission.responsable_nom ? (
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    <span style={{ ...puce, padding: '5px 12px', fontWeight: 600 }}>
                                      {mission.responsable_nom}
                                    </span>
                                    <button type="button" aria-label="Retirer le responsable" onClick={() => effacerResponsableMission(mission.id)} style={croixPuce}><Icone icone={X} taille={16} /></button>
                                  </div>
                                ) : (
                                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                                    <input placeholder="Prénom" value={(saisieResponsableMission[mission.id] || {}).prenom || ''}
                                      onChange={e => setSaisieResponsableMission(prev => ({ ...prev, [mission.id]: { ...(prev[mission.id] || {}), prenom: e.target.value } }))}
                                      onKeyDown={e => e.key === 'Enter' && validerResponsableMission(mission.id)}
                                      className={CLASSE_CHAMP} style={{ ...kit.input, width: '130px' }} />
                                    <input placeholder="Nom" value={(saisieResponsableMission[mission.id] || {}).nom || ''}
                                      onChange={e => setSaisieResponsableMission(prev => ({ ...prev, [mission.id]: { ...(prev[mission.id] || {}), nom: e.target.value } }))}
                                      onKeyDown={e => e.key === 'Enter' && validerResponsableMission(mission.id)}
                                      className={CLASSE_CHAMP} style={{ ...kit.input, width: '130px' }} />
                                    <button type="button" onClick={() => validerResponsableMission(mission.id)}
                                      className={CLASSE_BOUTON_SECONDAIRE} style={boutonMini}>
                                      Valider
                                    </button>
                                  </div>
                                )}
                              </div>

                              <div>
                                <p style={etiquetteMini}>Participants ({mission.participants.length})</p>
                                {mission.participants.length > 0 && (
                                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '10px' }}>
                                    {mission.participants.map(p => (
                                      <span key={p.id} style={puce}>
                                        {p.nom}
                                        <button type="button" aria-label={`Retirer ${p.nom}`} onClick={() => retirerParticipantMission(mission.id, p.id)} style={croixPuce}><Icone icone={X} taille={16} /></button>
                                      </span>
                                    ))}
                                  </div>
                                )}
                                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                                  <input placeholder="Prénom" value={(saisieParticipantMission[mission.id] || {}).prenom || ''}
                                    onChange={e => setSaisieParticipantMission(prev => ({ ...prev, [mission.id]: { ...(prev[mission.id] || {}), prenom: e.target.value } }))}
                                    onKeyDown={e => e.key === 'Enter' && ajouterParticipantMission(mission.id)}
                                    className={CLASSE_CHAMP} style={{ ...kit.input, width: '130px' }} />
                                  <input placeholder="Nom" value={(saisieParticipantMission[mission.id] || {}).nom || ''}
                                    onChange={e => setSaisieParticipantMission(prev => ({ ...prev, [mission.id]: { ...(prev[mission.id] || {}), nom: e.target.value } }))}
                                    onKeyDown={e => e.key === 'Enter' && ajouterParticipantMission(mission.id)}
                                    className={CLASSE_CHAMP} style={{ ...kit.input, width: '130px' }} />
                                  <button type="button" onClick={() => ajouterParticipantMission(mission.id)}
                                    className={CLASSE_BOUTON_SECONDAIRE} style={boutonMini}>
                                    + Ajouter
                                  </button>
                                </div>
                              </div>

                              <div>
                                <label style={kit.label}>Objectif</label>
                                <textarea placeholder="Quel est l'objectif de cette mission ?" value={mission.objectif} onChange={e => modifierMission(mission.id, 'objectif', e.target.value)} rows={2} className={CLASSE_CHAMP} style={{ ...kit.input, resize: 'vertical' }} />
                              </div>
                              <div>
                                <label style={kit.label}>Comment</label>
                                <textarea placeholder="Comment réaliser cette mission ? (étapes, consignes, timing…)" value={mission.comment} onChange={e => modifierMission(mission.id, 'comment', e.target.value)} rows={2} className={CLASSE_CHAMP} style={{ ...kit.input, resize: 'vertical' }} />
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* ── Récurrence — badge informatif, ne génère pas d'occurrences futures ── */}
                      <div style={{ background: colors.background.raised, border: craie, borderRadius: '6px', padding: '12px', marginBottom: '14px' }}>
                        <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', marginBottom: evenementForm.recurrent ? '12px' : 0 }}>
                          <input type="checkbox" checked={evenementForm.recurrent}
                            onChange={e => setEvenementForm(f => ({ ...f, recurrent: e.target.checked }))}
                            style={{ accentColor: colors.accent.brand, width: 18, height: 18 }} />
                          <span style={{ color: colors.text.primary, fontWeight: 600, fontSize: '14px' }}>Événement récurrent</span>
                        </label>
                        {evenementForm.recurrent && (
                          <select className={CLASSE_CHAMP} style={{ ...kit.input, marginTop: 0 }} value={evenementForm.frequence} onChange={e => setEvenementForm(f => ({ ...f, frequence: e.target.value }))}>
                            <option value="hebdomadaire">Chaque semaine</option>
                            <option value="mensuel">Chaque mois</option>
                            <option value="annuel">Chaque année</option>
                          </select>
                        )}
                      </div>

                      <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', marginBottom: '14px' }}>
                        <input type="checkbox" checked={evenementForm.sur_planning}
                          onChange={e => setEvenementForm(f => ({ ...f, sur_planning: e.target.checked }))}
                          style={{ accentColor: colors.accent.brand, width: 18, height: 18 }} />
                        <span style={{ color: colors.text.primary, fontWeight: 600, fontSize: '14px' }}>Afficher sur le planning du club</span>
                      </label>

                      <div>
                        <label style={kit.label}>Visibilité</label>
                        <div style={{ display: 'flex', gap: '16px', marginTop: '6px' }}>
                          <label style={{ display: 'flex', alignItems: 'center', gap: '6px', color: colors.text.secondary, fontSize: '14px', cursor: 'pointer', minHeight: '32px' }}>
                            <input type="checkbox" checked={evenementForm.visible_educateurs}
                              onChange={e => setEvenementForm(f => ({ ...f, visible_educateurs: e.target.checked }))}
                              style={{ accentColor: colors.accent.brand, width: 18, height: 18 }} />
                            Visible éducateurs
                          </label>
                          <label style={{ display: 'flex', alignItems: 'center', gap: '6px', color: colors.text.secondary, fontSize: '14px', cursor: 'pointer', minHeight: '32px' }}>
                            <input type="checkbox" checked={evenementForm.visible_joueurs}
                              onChange={e => setEvenementForm(f => ({ ...f, visible_joueurs: e.target.checked }))}
                              style={{ accentColor: colors.accent.brand, width: 18, height: 18 }} />
                            Visible joueurs
                          </label>
                        </div>
                      </div>

                      <div style={{ display: 'flex', gap: '10px' }}>
                        <button onClick={sauvegarderEvenement} disabled={savingEvenement || !evenementForm.titre.trim() || !evenementForm.date} className={CLASSE_BOUTON} style={kit.btnSolid}>
                          {savingEvenement ? t('jp_enregistrement', lang) : editingEvenementId ? t('btn_sauvegarder', lang) : t('btn_ajouter', lang)}
                        </button>
                        <button onClick={() => setShowEvenementForm(false)} className={CLASSE_BOUTON_SECONDAIRE} style={kit.btnSecondary}>{t('btn_annuler', lang)}</button>
                      </div>
                    </div>
                  )}

                  {Object.keys(evenementsParMois).length === 0 ? (
                    <div style={{ ...kit.card, textAlign: 'center', padding: '40px 24px', borderStyle: 'dashed' }}>
                      <p style={{ color: colors.text.primary, fontWeight: 600, fontSize: '16px', margin: '0 0 8px' }}>Aucun événement à venir</p>
                      <p style={{ color: colors.text.secondary, fontSize: '14px', margin: '0 0 24px' }}>Tournois, stages, réunions — centralisez tout ici.</p>
                      {canEditSection('evenements') && (
                        <button onClick={ouvrirNouvelEvenement} className={CLASSE_BOUTON} style={kit.btnSolid}>
                          <Icone icone={Plus} />Créer un événement
                        </button>
                      )}
                    </div>
                  ) : (
                    Object.entries(evenementsParMois).map(([mois, evs]) => (
                      <div key={mois} style={{ marginBottom: '1.5rem' }}>
                        <p style={{ ...styleEtiquette(colors), margin: '0 0 10px' }}>{MOIS_LABEL(`${mois}-01`)} <span style={{ fontWeight: 500, letterSpacing: 0, textTransform: 'none', color: colors.text.dim }}>· {evs.length} événement{evs.length > 1 ? 's' : ''}</span></p>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                          {evs.map(ev => {
                            const info = TYPE_EVENEMENT_INFO(ev.type)
                            return (
                              <div key={ev.id} style={{ ...kit.card, display: 'flex', alignItems: 'flex-start', gap: '14px', flexWrap: isMobile ? 'wrap' : 'nowrap' }}>
                                <div style={{ width: '56px', textAlign: 'center', border: craie, borderRadius: '6px', overflow: 'hidden', flexShrink: 0 }}>
                                  <p style={{ margin: 0, padding: '3px 0', fontSize: '11px', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: texteSur(couleurPrincipale), background: couleurPrincipale }}>{new Date(ev.date + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'short' }).replace('.', '')}</p>
                                  <p style={{ ...styleChiffreHeros(colors, 24), margin: 0, padding: '5px 0 0' }}>{new Date(ev.date + 'T12:00:00').getDate()}</p>
                                  <p style={{ margin: 0, padding: '1px 0 4px', fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', color: colors.text.dim }}>{ev.heure ? ev.heure.slice(0, 5) : new Date(ev.date + 'T12:00:00').toLocaleDateString('fr-FR', { month: 'short' }).replace('.', '')}</p>
                                </div>
                                <div style={{ flex: 1, minWidth: 0 }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px', flexWrap: 'wrap' }}>
                                    <span style={{ ...styleEtiquette(colors), fontSize: '11px', background: colors.background.raised, border: craie, padding: '2px 8px', borderRadius: '4px' }}>{info.label}</span>
                                    {ev.recurrent && (
                                      <span style={{ ...styleEtiquette(colors), fontSize: '11px', color: colors.text.primary, border: `1px solid ${colors.border.strong}`, padding: '2px 8px', borderRadius: '4px' }}>Récurrent</span>
                                    )}
                                    <p style={{ margin: 0, fontWeight: 600, fontSize: '16px' }}>{ev.titre}</p>
                                  </div>
                                  {ev.lieu && <p style={{ margin: 0, fontSize: '13px', color: colors.text.dim }}>{ev.lieu}</p>}
                                  {ev.description && <p style={{ margin: '4px 0 0', fontSize: '13px', color: colors.text.secondary }}>{ev.description}</p>}
                                  {ev.referents?.length > 0 && (
                                    <p style={{ margin: '6px 0 0', fontSize: '12px', color: colors.text.secondary }}><span style={{ color: colors.text.faint }}>Référents :</span> {ev.referents.map(r => r.nom).join(', ')}</p>
                                  )}
                                  {ev.participants?.length > 0 && (
                                    <p style={{ margin: '3px 0 0', fontSize: '12px', color: colors.text.secondary }}><span style={{ color: colors.text.faint }}>Participants :</span> {ev.participants.map(p => p.nom).join(', ')}</p>
                                  )}
                                  {ev.ressources_materielles?.length > 0 && (
                                    <p style={{ margin: '3px 0 0', fontSize: '12px', color: colors.text.secondary }}><span style={{ color: colors.text.faint }}>Matériel :</span> {ev.ressources_materielles.map(r => `${r.quantite}× ${r.item}`).join(', ')}</p>
                                  )}
                                  {ev.missions?.length > 0 && (
                                    <div style={{ margin: '4px 0 0', display: 'flex', flexDirection: 'column', gap: '2px' }}>
                                      {ev.missions.map(m => (
                                        <p key={m.id} style={{ margin: 0, fontSize: '12px', color: colors.text.secondary }}>
                                          <span style={{ color: colors.text.faint }}>Mission :</span> {m.titre}{m.responsable_nom ? `, ${m.responsable_nom}` : ''}
                                        </p>
                                      ))}
                                    </div>
                                  )}
                                </div>
                                <div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
                                  <button onClick={() => exporterEvenementPDF(ev)} disabled={exportingPdfId === ev.id} className={CLASSE_BOUTON_SECONDAIRE} style={{ ...kit.btnSecondary, minHeight: '36px', padding: '0 12px', fontSize: '13px', opacity: exportingPdfId === ev.id ? 0.6 : 1 }}>PDF</button>
                                  {canEditSection('evenements') && (
                                    <>
                                      <button onClick={() => ouvrirEditionEvenement(ev)} className={CLASSE_BOUTON_SECONDAIRE} style={{ ...kit.btnSecondary, minHeight: '36px', padding: '0 12px', fontSize: '13px' }}>{t('btn_modifier', lang)}</button>
                                      <button onClick={() => supprimerEvenement(ev.id)} className={CLASSE_BOUTON_SECONDAIRE} style={{ ...kit.btnSecondary, minHeight: '36px', padding: '0 12px', fontSize: '13px', color: colors.accent.red, borderColor: colors.accent.red + alpha.medium }}>{t('btn_supprimer', lang)}</button>
                                    </>
                                  )}
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* ═══ PROJETS ═══ */}
              {vue === 'cff4' && <ProjetClubCFF4 userId={moi?.id} clubId={clubId} />}

              {vue === 'projets' && (
                <div>

                  {showProjetForm && canEditSection('evenements') && (
                    <div style={{ ...kit.card, marginBottom: '1.5rem' }}>
                      <p style={{ fontWeight: 700, fontSize: '14px', margin: '0 0 14px' }}>{editingProjetId ? 'Modifier le projet' : 'Nouveau projet'}</p>
                      <div style={{ marginBottom: '10px' }}>
                        <label style={kit.label}>Nom du projet</label>
                        <input className={CLASSE_CHAMP} style={kit.input} value={projetForm.nom} onChange={e => setProjetForm(f => ({ ...f, nom: e.target.value }))} placeholder="Ex: Rénovation vestiaires" />
                      </div>
                      <div style={{ marginBottom: '10px' }}>
                        <label style={kit.label}>Description</label>
                        <textarea className={CLASSE_CHAMP} style={{ ...kit.input, minHeight: '70px', resize: 'vertical', fontFamily: 'Barlow, sans-serif' }} value={projetForm.description} onChange={e => setProjetForm(f => ({ ...f, description: e.target.value }))} />
                      </div>
                      <div style={{ marginBottom: '10px' }}>
                        <label style={kit.label}>Objectif du projet</label>
                        <textarea placeholder="Que veut-on accomplir avec ce projet ?" className={CLASSE_CHAMP} style={{ ...kit.input, minHeight: '60px', resize: 'vertical', fontFamily: 'Barlow, sans-serif' }} value={projetForm.objectif} onChange={e => setProjetForm(f => ({ ...f, objectif: e.target.value }))} />
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: '10px', marginBottom: '10px' }}>
                        <div>
                          <label style={kit.label}>Date de début</label>
                          <input className={CLASSE_CHAMP} style={kit.input} type="date" value={projetForm.date_debut} onChange={e => setProjetForm(f => ({ ...f, date_debut: e.target.value }))} />
                        </div>
                        <div>
                          <label style={kit.label}>Date de fin</label>
                          <input className={CLASSE_CHAMP} style={kit.input} type="date" value={projetForm.date_fin} onChange={e => setProjetForm(f => ({ ...f, date_fin: e.target.value }))} />
                        </div>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: '10px', marginBottom: '14px' }}>
                        <div>
                          <label style={kit.label}>Responsable</label>
                          <select className={CLASSE_CHAMP} style={kit.input} value={projetForm.responsable_id} onChange={e => { const opt = responsablesOptions.find(r => r.id === e.target.value); setProjetForm(f => ({ ...f, responsable_id: e.target.value, responsable_nom: opt?.nom || '' })) }}>
                            <option value="">— Aucun —</option>
                            {responsablesOptions.map(r => <option key={r.id} value={r.id}>{r.nom}</option>)}
                          </select>
                        </div>
                        <div>
                          <label style={kit.label}>Statut</label>
                          <select className={CLASSE_CHAMP} style={kit.input} value={projetForm.statut} onChange={e => setProjetForm(f => ({ ...f, statut: e.target.value }))}>
                            {STATUTS_PROJET.map(s => <option key={s.val} value={s.val}>{s.label}</option>)}
                          </select>
                        </div>
                      </div>
                      <label style={kit.label}>Référents du projet</label>
                      <div style={{ marginBottom: '14px' }}>
                        {projetForm.referents.length > 0 && (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '10px' }}>
                            {projetForm.referents.map(r => (
                              <span key={r.id} style={puce}>
                                {r.nom}
                                <button type="button" aria-label={`Retirer ${r.nom}`} onClick={() => retirerReferentProjet(r.id)} style={croixPuce}><Icone icone={X} taille={16} /></button>
                              </span>
                            ))}
                          </div>
                        )}
                        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                          <input placeholder="Prénom" value={saisieReferentProjet.prenom}
                            onChange={e => setSaisieReferentProjet(prev => ({ ...prev, prenom: e.target.value }))}
                            onKeyDown={e => e.key === 'Enter' && ajouterReferentProjet()}
                            className={CLASSE_CHAMP} style={{ ...kit.input, width: '130px' }} />
                          <input placeholder="Nom" value={saisieReferentProjet.nom}
                            onChange={e => setSaisieReferentProjet(prev => ({ ...prev, nom: e.target.value }))}
                            onKeyDown={e => e.key === 'Enter' && ajouterReferentProjet()}
                            className={CLASSE_CHAMP} style={{ ...kit.input, width: '130px' }} />
                          <button type="button" onClick={ajouterReferentProjet}
                            className={CLASSE_BOUTON_SECONDAIRE} style={boutonMini}>
                            + Ajouter
                          </button>
                        </div>
                        {projetForm.referents.length === 0 && (
                          <p style={{ color: colors.text.dim, fontSize: '13px', margin: '8px 0 0' }}>Aucun référent ajouté.</p>
                        )}
                      </div>

                      <div style={{ display: 'flex', gap: '10px' }}>
                        <button onClick={sauvegarderProjet} disabled={savingProjet || !projetForm.nom.trim()} className={CLASSE_BOUTON} style={kit.btnSolid}>
                          {savingProjet ? t('jp_enregistrement', lang) : editingProjetId ? t('btn_sauvegarder', lang) : t('btn_ajouter', lang)}
                        </button>
                        <button onClick={() => setShowProjetForm(false)} className={CLASSE_BOUTON_SECONDAIRE} style={kit.btnSecondary}>{t('btn_annuler', lang)}</button>
                      </div>
                    </div>
                  )}

                  {projetsClub.length === 0 ? (
                    <div style={{ ...kit.card, textAlign: 'center', padding: '2.5rem 1.5rem' }}><p style={{ margin: 0, color: colors.text.secondary, fontWeight: 600 }}>Aucun projet pour l'instant</p><p style={{ margin: '6px 0 0', color: colors.text.faint, fontSize: '12px' }}>Rénovation, achat de matériel, stage… suis l'avancement étape par étape.</p></div>
                  ) : (
                    <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap', alignItems: 'flex-start' }}>
                      {STATUTS_PROJET.map(colonne => (
                        <div key={colonne.val} style={{ flex: isMobile ? '1 1 100%' : '1 1 300px', minWidth: isMobile ? '100%' : '280px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '0 2px 10px', borderBottom: craie, marginBottom: '12px' }}>
                            <span aria-hidden="true" style={{ width: '8px', height: '8px', borderRadius: '1px', background: colonne.color, flexShrink: 0 }} />
                            <span style={styleEtiquette(colors)}>{colonne.label}</span>
                            <span style={{ ...styleChiffreHeros(colors, 18), marginLeft: 'auto' }}>
                              {projetsParStatut(colonne.val).length}
                            </span>
                          </div>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                            {projetsParStatut(colonne.val).map(p => {
                              const avancement = calculerAvancementProjet(p)
                              return (
                                <div key={p.id} onClick={() => setProjetDetailOuvert(p.id)} className={CLASSE_CLIQUABLE} style={{ ...kit.card, boxShadow: `inset ${forme.lisere} 0 0 ${colonne.color}`, paddingLeft: '19px', cursor: 'pointer' }}>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px', marginBottom: '6px' }}>
                                    <p style={{ margin: 0, fontWeight: 600, fontSize: '15px' }}>{p.nom}</p>
                                    <div style={{ display: 'flex', gap: '4px', flexShrink: 0 }}>
                                      <button onClick={e => { e.stopPropagation(); exporterProjetPDF(p) }} disabled={exportingPdfId === p.id} className={CLASSE_CLIQUABLE} style={{ background: 'none', border: 'none', color: colors.text.secondary, cursor: 'pointer', minWidth: '36px', minHeight: '36px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', padding: 0, borderRadius: '6px', fontSize: '12px', fontWeight: 700, opacity: exportingPdfId === p.id ? 0.5 : 1 }} title="Export PDF" aria-label={`Exporter le projet ${p.nom} en PDF`}>PDF</button>
                                      {canEditSection('evenements') && (
                                        <>
                                          <button onClick={e => { e.stopPropagation(); ouvrirEditionProjet(p) }} className={CLASSE_CLIQUABLE} style={{ background: 'none', border: 'none', color: colors.text.secondary, cursor: 'pointer', minWidth: '36px', minHeight: '36px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', padding: 0, borderRadius: '6px' }} title="Modifier" aria-label={`Modifier le projet ${p.nom}`}><IcoCrayonClub /></button>
                                          <button onClick={e => { e.stopPropagation(); supprimerProjet(p.id) }} className={CLASSE_CLIQUABLE} style={{ background: 'none', border: 'none', color: colors.text.secondary, cursor: 'pointer', minWidth: '36px', minHeight: '36px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', padding: 0, borderRadius: '6px' }} title="Supprimer" aria-label={`Supprimer le projet ${p.nom}`}><IcoCorbeilleClub /></button>
                                        </>
                                      )}
                                    </div>
                                  </div>
                                  {p.description && <p style={{ margin: '0 0 6px', fontSize: '13px', color: colors.text.secondary }}>{p.description}</p>}
                                  {(p.date_debut || p.date_fin) && (
                                    <p style={{ margin: '0 0 8px', fontSize: '13px', color: colors.text.dim }}>
                                      {p.date_debut ? new Date(p.date_debut + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) : '?'}
                                      {' au '}
                                      {p.date_fin ? new Date(p.date_fin + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) : '?'}
                                    </p>
                                  )}
                                  {(p.responsable_nom || p.referents?.length > 0) && (
                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '10px' }}>
                                      {p.responsable_nom && (
                                        <span style={{ fontSize: '12px', fontWeight: 600, color: colors.text.primary, background: colors.background.raised, border: `1px solid ${colors.border.strong}`, borderRadius: '6px', padding: '2px 8px' }}>
                                          {p.responsable_nom}
                                        </span>
                                      )}
                                      {p.referents?.map(r => (
                                        <span key={r.nom} style={{ fontSize: '12px', fontWeight: 500, color: colors.text.secondary, background: colors.background.raised, border: craie, borderRadius: '6px', padding: '2px 8px' }}>
                                          {r.nom}
                                        </span>
                                      ))}
                                    </div>
                                  )}

                                  <div onClick={e => e.stopPropagation()}>
                                    {canEditSection('evenements') && (
                                      <select value={p.statut} onChange={e => changerStatutProjet(p.id, e.target.value)}
                                        className={CLASSE_CHAMP} style={{ ...kit.input, minHeight: '36px', fontSize: '14px', marginBottom: '10px' }} aria-label={`Statut du projet ${p.nom}`}>
                                        {STATUTS_PROJET.map(s => <option key={s.val} value={s.val}>{s.label}</option>)}
                                      </select>
                                    )}

                                    {(p.projet_etapes?.length > 0) && (
                                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                        <div style={{ flex: 1, height: '6px', borderRadius: '2px', background: colors.background.sunken, overflow: 'hidden' }}>
                                          <div style={{ width: `${avancement}%`, height: '100%', background: colonne.color, borderRadius: '2px' }} />
                                        </div>
                                        <span style={{ fontSize: '13px', color: colors.text.dim, fontFamily: police.titre, fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{avancement}%</span>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              )
                            })}
                            {projetsParStatut(colonne.val).length === 0 && <p style={{ fontSize: '13px', color: colors.text.dim, margin: 0 }}>Aucun projet</p>}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {projetDetailOuvert && (() => {
                const p = projetsClub.find(pr => pr.id === projetDetailOuvert)
                if (!p) return null
                return (
                  <ProjetDetail
                    projet={p}
                    canEdit={canEditSection('evenements')}
                    onClose={() => setProjetDetailOuvert(null)}
                    onOuvrirEdition={proj => { setProjetDetailOuvert(null); ouvrirEditionProjet(proj) }}
                    onProjetMisAJour={() => chargerProjets(clubId)}
                  />
                )
              })()}
            </div>
          )
        })()}



        {/* ── Modale détail parent ── */}
        {parentDetail && (
          <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>
            <div style={{ ...st.card, width: '100%', maxWidth: '400px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                <p style={{ margin: 0, fontWeight: 700, fontSize: '16px' }}>{parentDetail.prenom} {parentDetail.nom}</p>
                {croixModaleInv('Fermer', () => setParentDetail(null))}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {[
                  { label: 'Profession', val: parentDetail.profession },
                  { label: 'Email', val: parentDetail.email },
                  { label: 'Téléphone', val: parentDetail.telephone },
                  { label: 'Enfant', val: `${parentDetail.joueur?.prenom || ''} ${parentDetail.joueur?.nom || ''}`.trim() },
                  { label: 'Catégorie', val: parentDetail.joueur?.categorie || parentDetail.joueur?.niveau_equipe },
                ].map(({ label, val }) => val && (
                  <div key={label} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: `1px solid ${colors.border.default}` }}>
                    <span style={{ color: colors.text.faint, fontSize: '12px' }}>{label}</span>
                    <span style={{ color: colors.text.secondary, fontSize: '13px', fontWeight: 600 }}>{val}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ── Modale détail joueur (organigramme) : fiche + parents rattachés ── */}
        {joueurOrgDetail && (() => {
          // parentsClub est déjà chargé pour la section "Parents" ci-dessus
          // (profil_parent, profil_complet=true) — filtré ici plutôt qu'une
          // nouvelle requête par joueur_id (= profiles.id du compte joueur lié).
          const parents = joueurOrgDetail.joueur_id ? parentsClub.filter(p => p.joueur_id === joueurOrgDetail.joueur_id) : []
          return (
            <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>
              <div style={{ ...st.card, width: '100%', maxWidth: '440px', maxHeight: '80vh', overflowY: 'auto' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                  <p style={{ margin: 0, fontWeight: 700, fontSize: '16px' }}>{joueurOrgDetail.prenom} {joueurOrgDetail.nom}</p>
                  {croixModaleInv('Fermer', () => setJoueurOrgDetail(null))}
                </div>

                <div style={{ marginBottom: '20px', padding: '14px', background: colors.background.raised, borderRadius: '10px' }}>
                  {[
                    { label: 'Poste', val: joueurOrgDetail.poste },
                    { label: 'Catégorie', val: joueurOrgDetail.categorieResolue || joueurOrgDetail.categorie },
                    { label: 'N° maillot', val: joueurOrgDetail.numero_maillot },
                  ].filter(i => i.val).map(({ label, val }) => (
                    <div key={label} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: `1px solid ${colors.border.default}` }}>
                      <span style={{ color: colors.text.faint, fontSize: '12px' }}>{label}</span>
                      <span style={{ color: colors.text.secondary, fontSize: '13px', fontWeight: 600 }}>{val}</span>
                    </div>
                  ))}
                </div>

                <div>
                  <h4 style={{ color: colors.text.faint, fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', marginBottom: '10px' }}>
                    Parents / Tuteurs ({parents.length})
                  </h4>
                  {parents.length === 0 ? (
                    <p style={{ color: colors.text.disabled, fontSize: '13px', fontStyle: 'italic' }}>Aucun parent enregistré.</p>
                  ) : parents.map(parent => (
                    <div key={parent.id} style={{ background: colors.background.raised, border: `1px solid ${colors.border.default}`, borderRadius: '10px', padding: '12px', marginBottom: '8px' }}>
                      <div style={{ color: colors.text.primary, fontWeight: 700, fontSize: '13px' }}>{parent.prenom} {parent.nom}</div>
                      {parent.profession && <div style={{ color: colors.text.faint, fontSize: '11px' }}>{parent.profession}</div>}
                      {parent.email && <a href={`mailto:${parent.email}`} style={{ color: colors.accent.blue, fontSize: '12px', textDecoration: 'none', display: 'block', marginTop: '4px' }}>{parent.email}</a>}
                      {parent.telephone && <div style={{ color: colors.text.faint, fontSize: '12px' }}>{parent.telephone}</div>}
                      {parent.consentement_rgpd && (
                        <div style={{ color: colors.accent.success, fontSize: '10px', marginTop: '6px' }}>Consentement RGPD donné</div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )
        })()}

        {/* ── Modale ajout/modification organigramme ── */}
        {modalOrganigramme && (
          <div style={{ position: 'fixed', inset: 0, background: '#000000cc', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem', overflowY: 'auto' }}>
            <div style={{ background: colors.background.surface, border: `1px solid ${colors.border.default}`, borderRadius: forme.rayonCarte, padding: '1.5rem', width: '100%', maxWidth: '440px', maxHeight: '90vh', overflowY: 'auto' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                <p style={{ margin: 0, fontWeight: 700, fontSize: '16px' }}>{membreOrganigrammeEdite ? 'Modifier le membre' : 'Ajouter un membre'}</p>
                {croixModaleInv('Fermer', () => setModalOrganigramme(false))}
              </div>

              <div style={{ display: 'flex', gap: '10px', marginBottom: '12px' }}>
                <div style={{ flex: 1 }}>
                  <label style={st.label}>Prénom</label>
                  <input style={st.input} value={formOrganigramme.prenom} onChange={e => setFormOrganigramme(f => ({ ...f, prenom: e.target.value }))} />
                </div>
                <div style={{ flex: 1 }}>
                  <label style={st.label}>Nom</label>
                  <input style={st.input} value={formOrganigramme.nom} onChange={e => setFormOrganigramme(f => ({ ...f, nom: e.target.value }))} />
                </div>
              </div>

              <div style={{ marginBottom: '12px' }}>
                <label style={st.label}>Rôle</label>
                <input
                  type="text"
                  style={st.input}
                  placeholder="Ex: Président, Directeur sportif, Entraîneur U17..."
                  list="roles-organigramme-suggestions"
                  value={formOrganigramme.role}
                  onChange={e => setFormOrganigramme(f => ({ ...f, role: e.target.value }))}
                />
                <datalist id="roles-organigramme-suggestions">
                  {ROLES_ORGANIGRAMME.map(r => <option key={r} value={r} />)}
                </datalist>
              </div>

              <div style={{ marginBottom: '12px' }}>
                <label style={st.label}>Département</label>
                <input
                  type="text"
                  style={st.input}
                  placeholder="Ex: Sportif, Administration, Finance..."
                  list="departements-organigramme-suggestions"
                  value={formOrganigramme.departement}
                  onChange={e => setFormOrganigramme(f => ({ ...f, departement: e.target.value }))}
                />
                {/* Les départements de DEPT_COLORS ont chacun une couleur dédiée dans
                    l'arbre (cf. getDeptColor) — un nom hors de cette liste retombe sur
                    la couleur "Autre" (gris), sans planter (déjà géré par le fallback
                    de getDeptColor). */}
                <datalist id="departements-organigramme-suggestions">
                  {DEPT_NOMS.map(d => <option key={d} value={d} />)}
                </datalist>
              </div>

              <div style={{ marginBottom: '12px' }}>
                <label style={st.label}>Supérieur hiérarchique</label>
                <select style={st.input} value={formOrganigramme.superieur} onChange={e => setFormOrganigramme(f => ({ ...f, superieur: e.target.value }))}>
                  <option value="">— Aucun (sommet) —</option>
                  {organigramme.filter(m => m.id !== membreOrganigrammeEdite?.id).map(m => {
                    const key = `${m.nom} ${m.prenom}`.trim()
                    return <option key={m.id} value={key}>{m.prenom} {m.nom}</option>
                  })}
                </select>
              </div>

              <div style={{ marginBottom: '12px' }}>
                <label style={st.label}>Téléphone</label>
                <input style={st.input} type="tel" value={formOrganigramme.telephone} onChange={e => setFormOrganigramme(f => ({ ...f, telephone: e.target.value }))} />
              </div>

              <div style={{ marginBottom: '12px' }}>
                <label style={st.label}>Email</label>
                <input style={st.input} type="email" value={formOrganigramme.email} onChange={e => setFormOrganigramme(f => ({ ...f, email: e.target.value }))} />
              </div>

              <div style={{ marginBottom: '18px' }}>
                <label style={st.label}>Ordre d'affichage</label>
                <input style={st.input} type="number" value={formOrganigramme.ordre} onChange={e => setFormOrganigramme(f => ({ ...f, ordre: e.target.value }))} />
              </div>

              <button onClick={sauvegarderMembreOrganigramme} disabled={savingOrganigramme || !formOrganigramme.prenom.trim() || !formOrganigramme.role} style={{ ...st.btnSolid, width: '100%', opacity: (savingOrganigramme || !formOrganigramme.prenom.trim() || !formOrganigramme.role) ? 0.5 : 1 }}>
                {savingOrganigramme ? 'Enregistrement...' : membreOrganigrammeEdite ? 'Enregistrer' : 'Ajouter'}
              </button>
            </div>
          </div>
        )}

        {activeTab === 'inventaire' && canViewSection('inventaire') && (() => {
          // id doit être le compte plateforme réel (profiles.id = equipe_joueurs.joueur_id),
          // pas equipe_joueurs.id (la ligne d'effectif) — equipement_attributions/
          // equipement_tailles référencent profiles(id) par clé étrangère, jamais
          // equipe_joueurs. Un joueur sans compte encore lié (joueur_id NULL, n'a
          // pas encore créé/relié son compte) ne peut pas recevoir de pack tant
          // qu'il n'a pas de ligne profiles — identifiant de secours pour l'
          // affichage (clé React) uniquement, jamais utilisé pour écrire en base.
          // Le "Staff" de l'Équipement doit couvrir tout le monde qui encadre le
          // club — pas seulement staff_club (rôles/permissions internes,
          // ajoutés un par un dans l'onglet "Staff") mais aussi club_educateurs
          // (les éducateurs réellement affiliés via le code club, onglet
          // Sportif → Éducateurs) : deux systèmes distincts, un éducateur peut
          // très bien être dans l'un sans être dans l'autre. Dédoublonné sur
          // l'id — certains sont dans les deux.
          const idsStaffClub = new Set(staffMembers.map(m => m.user_id))
          const educateursSansStaffClub = educateursAffilies.filter(e => e.statut === 'accepte' && !idsStaffClub.has(e.educateur_id))
          const personnes = [
            ...joueursInventaire.map(j => { const cat = resoudreCategorie(j); return { id: j.joueur_id || `sans-compte-${j.id}`, nom: `${j.prenom} ${j.nom}`.trim(), sousLabel: cat || j.poste || '', type: 'joueur', categorie: cat, compteLie: !!j.joueur_id } }),
            ...staffMembers.map(m => ({ id: m.user_id, nom: `${m.membre?.prenom || ''} ${m.membre?.nom || ''}`.trim(), sousLabel: ROLE_STAFF_LABEL(m.role), type: 'educateur', categorie: null, compteLie: true })),
            ...educateursSansStaffClub.map(e => ({ id: e.educateur_id, nom: `${e.educateur?.prenom || ''} ${e.educateur?.nom || ''}`.trim(), sousLabel: 'Éducateur', type: 'educateur', categorie: null, compteLie: true })),
          ]
          // Catégories réellement configurées par le club (club_categories), pas
          // seulement celles qui ont déjà un joueur affecté dans equipe_joueurs —
          // sinon une catégorie fraîchement créée (ex: U20) sans joueur assigné
          // n'apparaîtrait jamais dans le filtre. Le staff (categorie=null) reste
          // toujours affiché quel que soit le filtre, une catégorie d'équipe
          // n'ayant pas de sens pour lui.
          const categoriesDisponibles = [...new Set(categories.map(c => c.nom).filter(Boolean))].sort()
          const personnesFiltrees = filtreCategorieEquipement === 'tous' ? personnes : personnes.filter(p => p.categorie === null || p.categorie === filtreCategorieEquipement)
          // Couleur de repère du statut (marqueur, liseré) : jamais en texte.
          const STATUT_DISTRIB = {
            distribue:        { label: 'Distribué',            couleur: colors.accent.orange },
            remise_demandee:  { label: 'Remise demandée',      couleur: colors.accent.amber },
            remis:            { label: 'Remis',                couleur: colors.accent.success },
            refuse:           { label: 'Refusé',               couleur: colors.accent.red },
            partiel:          { label: 'Partiellement remis',  couleur: colors.accent.amber },
          }
          // V2 : en-tête, synthèse de l'équipement, réglages (champs + packs)
          // repliables, tableau plus compact. Aucune écriture modifiée.
          const personnesComptes = personnes.filter(p => p.compteLie)
          const nbAvecPack = personnesComptes.filter(p => equipementAttributions.some(a => a.user_id === p.id && a.pack_id)).length
          const nbRecuperes = equipementCommandes.filter(c => c.statut === 'recupere').length
          const nbPrets = equipementCommandes.filter(c => c.statut === 'pret').length
          // Mise en forme : kit d'identité (bloc 11), aucun changement de comportement.
          const craieInv = `1px solid ${couleurCraie(colors)}`
          const tabInv = styleTableau(colors)
          const btnMini = { minHeight: '36px', padding: '0 12px', fontSize: '13px', borderRadius: '6px' }
          const btnIcone = { ...kitClub.btnSecondary, minHeight: '36px', minWidth: '36px', padding: 0, border: '1px solid transparent', color: colors.text.dim, flexShrink: 0 }
          const puceInv = { display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '2px 4px 2px 10px', borderRadius: '4px', background: colors.background.raised, border: craieInv, color: colors.text.primary, fontSize: '13px' }
          return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <TitreEcran titre="Inventaire" style={{ marginBottom: 0 }}
              sousTitre={inventaireVue === 'equipement' ? 'Tenues attribuées aux joueurs et au staff, tailles et remise.' : 'Stock du matériel du club et distributions aux éducateurs.'}
              actions={
                <div role="group" aria-label="Vue" style={{ display: 'inline-flex', gap: '6px' }}>
                  {[['equipement', 'Équipement'], ['materiel', 'Matériel']].map(([v, l]) => (
                    <button key={v} type="button" aria-pressed={inventaireVue === v} onClick={() => setInventaireVue(v)} className={CLASSE_BOUTON_SECONDAIRE}
                      style={inventaireVue === v ? { ...kitClub.btnSolid, ...btnMini } : { ...kitClub.btnSecondary, ...btnMini }}>{l}</button>
                  ))}
                </div>
              } />

            {inventaireVue === 'equipement' && (
              <div>
                <div style={{ display: 'grid', gridTemplateColumns: isMobile ? 'repeat(2, minmax(0,1fr))' : 'repeat(4, minmax(0,1fr))', gap: '10px', marginBottom: '14px' }}>
                  <CarteChiffre etiquette="Avec un pack" valeur={nbAvecPack} detail={`sur ${personnesComptes.length}`} taille={32} liseree />
                  <CarteChiffre etiquette="Prêts à remettre" valeur={nbPrets} taille={32} />
                  <CarteChiffre etiquette="Remis" valeur={nbRecuperes} taille={32} />
                  <CarteChiffre etiquette="Sans compte lié" valeur={personnes.length - personnesComptes.length} taille={32} />
                </div>

                <div style={{ ...kitClub.card, padding: 0, marginBottom: '14px', overflow: 'hidden' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '8px 14px', flexWrap: 'wrap' }}>
                    <button type="button" aria-expanded={reglagesEquipementOuverts} onClick={() => setReglagesEquipementOuverts(v => !v)} className={CLASSE_CLIQUABLE}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', background: 'none', border: 'none', color: colors.text.primary, fontWeight: 600, fontSize: '14px', cursor: 'pointer', padding: 0, minHeight: '36px', fontFamily: police.texte }}>
                      <IcoChevronBasClub ouvert={reglagesEquipementOuverts} /> Packs et champs de taille
                      <span style={{ color: colors.text.dim, fontWeight: 400 }}>· {equipementPacks.length} pack{equipementPacks.length > 1 ? 's' : ''} · {equipementChamps.length} champ{equipementChamps.length > 1 ? 's' : ''}</span>
                    </button>
                    <div style={{ marginLeft: 'auto', display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      <button type="button" onClick={() => setHistoriqueEquipementOuvert(true)} className={CLASSE_BOUTON_SECONDAIRE} style={{ ...kitClub.btnSecondary, ...btnMini }}>Historique ({equipementRecuperations.length})</button>
                      {canEditSection('inventaire') && (
                        <button type="button" onClick={() => setModaleChampOuverte(true)} className={CLASSE_BOUTON_SECONDAIRE} style={{ ...kitClub.btnSecondary, ...btnMini }}><Icone icone={Plus} taille={16} />Champ de taille</button>
                      )}
                    </div>
                  </div>
                  {reglagesEquipementOuverts && (
                  <div style={{ padding: '12px 14px', borderTop: craieInv }}>

                {/* Champs configurés : la table détaillée par champ a été remplacée
                    par l'attribution de packs ci-dessous ; cette liste reste le seul
                    endroit où gérer/supprimer un champ individuel. */}
                {equipementChamps.length > 0 && (
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '1rem' }}>
                    {equipementChamps.map(c => (
                      <span key={c.id} style={{ ...puceInv, paddingRight: canEditSection('inventaire') ? '4px' : '10px' }}>
                        {c.nom} <span style={{ color: colors.text.dim, fontSize: '12px' }}>({c.cible === 'les deux' ? 'tous' : c.cible === 'joueur' ? 'joueurs' : 'éducateurs'})</span>
                        {canEditSection('inventaire') && <button type="button" onClick={() => supprimerChampEquipement(c.id)} style={{ ...btnIcone, minHeight: '28px', minWidth: '28px' }}><Icone icone={X} taille={16} seule libelle={`Supprimer le champ ${c.nom}`} /></button>}
                      </span>
                    ))}
                  </div>
                )}

                {/* Packs configurables : regroupements nommés de champs déjà créés */}
                {(equipementPacks.length > 0 || canEditSection('inventaire')) && (
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '1rem', alignItems: 'center' }}>
                    {equipementPacks.map(pack => (
                      <div key={pack.id} style={{ ...puceInv, position: 'relative', padding: '4px 4px 4px 13px', boxShadow: `inset 3px 0 0 ${pack.couleur}` }}>
                        <span style={{ fontWeight: 600 }}>{pack.nom}</span>
                        <span style={{ color: colors.text.dim, fontSize: '12px' }}>({pack.champs_ids.length})</span>
                        {pack.categorie_age && (
                          <span style={{ ...styleEtiquette(colors), fontSize: '11px' }}>
                            {pack.categorie_age === 'enfant' ? 'Enfant' : 'Adulte'}
                          </span>
                        )}
                        {canEditSection('inventaire') && (
                          <button type="button" aria-haspopup="menu" aria-expanded={packMenuOuvert === pack.id} onClick={() => setPackMenuOuvert(packMenuOuvert === pack.id ? null : pack.id)} style={{ ...btnIcone, minHeight: '28px', minWidth: '28px' }}><Icone icone={Ellipsis} taille={16} seule libelle={`Actions du pack ${pack.nom}`} /></button>
                        )}
                        {packMenuOuvert === pack.id && (
                          <>
                            <div onClick={() => setPackMenuOuvert(null)} style={{ position: 'fixed', inset: 0, zIndex: 10 }} />
                            <div role="menu" style={{ position: 'absolute', top: '100%', right: 0, marginTop: '4px', background: colors.background.surface, border: `1px solid ${colors.border.strong}`, borderRadius: '6px', overflow: 'hidden', zIndex: 11, minWidth: '150px', boxShadow: '0 4px 16px rgba(0,0,0,0.4)' }}>
                              <button type="button" role="menuitem" onClick={() => { setPackMenuOuvert(null); ouvrirEditionPack(pack) }} className={CLASSE_CLIQUABLE} style={{ display: 'block', width: '100%', textAlign: 'left', background: 'none', border: 'none', color: colors.text.primary, fontSize: '14px', minHeight: '40px', padding: '0 14px', cursor: 'pointer', fontFamily: police.texte }}>Modifier</button>
                              <button type="button" role="menuitem" onClick={() => supprimerPackDepuisMenu(pack)} className={CLASSE_CLIQUABLE} style={{ display: 'block', width: '100%', textAlign: 'left', background: 'none', border: 'none', borderTop: craieInv, color: colors.text.primary, fontSize: '14px', minHeight: '40px', padding: '0 14px', cursor: 'pointer', fontFamily: police.texte }}>Supprimer</button>
                            </div>
                          </>
                        )}
                      </div>
                    ))}
                    {canEditSection('inventaire') && (
                      <button type="button" onClick={ouvrirNouveauPack} className={CLASSE_BOUTON_SECONDAIRE} style={{ ...kitClub.btnSecondary, ...btnMini, borderStyle: 'dashed' }}><Icone icone={Plus} taille={16} />Nouveau pack</button>
                    )}
                  </div>
                )}
                  </div>
                  )}
                </div>

                {/* Filtre par catégorie d'équipe */}
                {categoriesDisponibles.length > 0 && (
                  <div role="group" aria-label="Catégorie" style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '1rem', alignItems: 'center' }}>
                    {['tous', ...categoriesDisponibles].map(cat => (
                      <button key={cat} type="button" aria-pressed={filtreCategorieEquipement === cat} onClick={() => setFiltreCategorieEquipement(cat)} className={CLASSE_BOUTON_SECONDAIRE}
                        style={filtreCategorieEquipement === cat ? { ...kitClub.btnSolid, ...btnMini } : { ...kitClub.btnSecondary, ...btnMini }}>
                        {cat !== 'tous' && <span aria-hidden="true" style={{ width: '8px', height: '8px', borderRadius: '1px', background: getCategoryColor(cat), flexShrink: 0 }} />}
                        {cat === 'tous' ? 'Toutes' : cat}
                      </button>
                    ))}
                  </div>
                )}

                {personnesFiltrees.length === 0 ? (
                  <p style={{ color: colors.text.dim, fontSize: '14px' }}>Personne à afficher.</p>
                ) : (() => {
                  // Joueurs groupés par catégorie d'équipe, staff regroupé à part
                  // (une catégorie d'équipe n'a pas de sens pour lui) — affiché en
                  // dernier.
                  const groupes = []
                  const parGroupe = {}
                  personnesFiltrees.forEach(p => {
                    const cle = p.type === 'joueur' ? (p.categorie || 'Sans catégorie') : 'Staff'
                    if (!parGroupe[cle]) { parGroupe[cle] = []; groupes.push(cle) }
                    parGroupe[cle].push(p)
                  })
                  groupes.sort((a, b) => a === 'Staff' ? 1 : b === 'Staff' ? -1 : a.localeCompare(b))
                  // Un pack ciblant 'joueur'/'educateur' ne se propose qu'au public
                  // concerné ; toute autre cible (les deux, dirigeant...) reste
                  // proposée au staff uniquement si ce n'est pas 'joueur' strictement.
                  const packsPourPersonne = (personne) => equipementPacks.filter(pack => pack.cible === 'les deux' || pack.cible === personne.type || (pack.cible !== 'joueur' && personne.type === 'educateur'))

                  return (
                  <div style={{ ...kitClub.card, padding: 0, overflowX: 'auto' }}>
                    <table style={{ ...tabInv.tableau, minWidth: '640px' }}>
                      <caption style={{ position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>Équipement par personne : pack attribué et statut de remise</caption>
                      <thead>
                        <tr>
                          {['Personne', 'Pack attribué', ...(canEditSection('inventaire') ? ['Statut'] : [])].map(h => (
                            <th key={h} scope="col" style={{ ...tabInv.entete, padding: '10px 14px', background: colors.background.raised }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {groupes.map(groupe => {
                          const ouvert = groupesEquipementOuverts.has(groupe)
                          return (
                          <Fragment key={groupe}>
                            {(() => {
                              const catColor = groupe === 'Staff' ? colors.accent.amber : getCategoryColor(groupe)
                              return (
                                <tr>
                                  <td colSpan={3} style={{ padding: 0, borderBottom: craieInv }}>
                                    <button type="button" aria-expanded={ouvert}
                                      onClick={() => setGroupesEquipementOuverts(prev => { const next = new Set(prev); if (next.has(groupe)) next.delete(groupe); else next.add(groupe); return next })}
                                      className={CLASSE_CLIQUABLE}
                                      style={{ width: '100%', minHeight: '44px', padding: '8px 14px', display: 'flex', alignItems: 'center', gap: '8px', background: 'none', border: 'none', cursor: 'pointer', textAlign: 'left', fontFamily: police.texte }}>
                                      <span style={{ color: colors.text.dim, display: 'flex', transform: ouvert ? 'none' : 'rotate(-90deg)', transition: 'transform 0.2s' }}><IcoChevronBasClub ouvert={false} /></span>
                                      <span aria-hidden="true" style={{ width: '8px', height: '8px', borderRadius: '1px', background: catColor, flexShrink: 0 }} />
                                      <span style={{ ...styleEtiquette(colors), color: colors.text.secondary }}>{groupe === 'Staff' ? groupe : labelCategorie(groupe)}</span>
                                      <span style={{ fontFamily: police.titre, fontWeight: 700, fontSize: '15px', color: colors.text.primary, fontVariantNumeric: 'tabular-nums' }}>{parGroupe[groupe].length}</span>
                                    </button>
                                  </td>
                                </tr>
                              )
                            })()}
                            {ouvert && parGroupe[groupe].map(p => {
                              const commande = equipementCommandes.find(c => c.destinataire_id === p.id)
                              const packAttribue = equipementAttributions.find(a => a.user_id === p.id)?.pack_id || ''
                              const pack = equipementPacks.find(pk => pk.id === packAttribue)
                              const champsDuPack = pack ? equipementChamps.filter(c => pack.champs_ids.includes(c.id)) : []
                              const taillesDuPack = champsDuPack.map(c => ({
                                champ: c,
                                valeur: c.taille_unique ? 'Taille unique' : (equipementTailles.find(t => t.user_id === p.id && t.champ_id === c.id)?.valeur || ''),
                              }))
                              const packComplet = champsDuPack.length > 0 && taillesDuPack.every(t => t.valeur)
                              return (
                              <tr key={p.id}>
                                <td style={{ ...tabInv.cellule, padding: '8px 14px' }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                    {(() => {
                                      const avColor = couleurAvatarPersonne(p.nom, '')
                                      const initiales = p.nom.split(' ').filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase()
                                      return (
                                        <div aria-hidden="true" style={{ width: 32, height: 32, borderRadius: '50%', background: avColor.bg, color: avColor.text, fontWeight: 700, fontSize: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                          {initiales}
                                        </div>
                                      )
                                    })()}
                                    <div>
                                      <p style={{ margin: 0, fontWeight: 600 }}>{p.nom}</p>
                                      {p.sousLabel && <p style={{ margin: 0, fontSize: '13px', color: colors.text.dim }}>{p.sousLabel}</p>}
                                    </div>
                                  </div>
                                </td>
                                <td style={{ ...tabInv.cellule, padding: '8px 14px' }}>
                                  {!p.compteLie ? (
                                    <EtiquetteStatut couleur={colors.text.dim}>Compte non lié</EtiquetteStatut>
                                  ) : canEditSection('inventaire') ? (
                                    <select className={CLASSE_CHAMP} aria-label={`Pack attribué à ${p.nom}`} value={packAttribue} onChange={e => attribuerPack(p.id, e.target.value)} style={{ ...kitClub.input, width: 'auto', minHeight: '36px', padding: '0 10px', fontSize: '14px', color: packAttribue ? colors.text.primary : colors.text.dim }}>
                                      <option value="">— Aucun pack —</option>
                                      {packsPourPersonne(p).map(pk => <option key={pk.id} value={pk.id}>{pk.nom}</option>)}
                                    </select>
                                  ) : (pack?.nom || '—')}
                                  {taillesDuPack.some(t => t.valeur) && (
                                    <div style={{ marginTop: '4px', fontSize: '13px', color: colors.text.dim }}>
                                      {taillesDuPack.filter(t => t.valeur).map(t => (
                                        <span key={t.champ.id} style={{ marginRight: '10px' }}>{t.champ.nom} : <strong style={{ color: colors.text.primary }}>{t.valeur}</strong></span>
                                      ))}
                                    </div>
                                  )}
                                </td>
                                {canEditSection('inventaire') && (
                                  <td style={{ ...tabInv.cellule, padding: '8px 14px' }}>
                                    {!p.compteLie ? (
                                      <span style={{ color: colors.text.dim }}>–</span>
                                    ) : commande ? (
                                      <div>
                                        {commande.statut === 'pret' ? (
                                          <EtiquetteStatut couleur={colors.accent.orange}>Prêt à remettre</EtiquetteStatut>
                                        ) : (
                                          <EtiquetteStatut couleur={colors.accent.success}>Remis</EtiquetteStatut>
                                        )}
                                        {commande.statut === 'pret' && (
                                          <button type="button" onClick={() => marquerEquipementRecupere(commande)} className={CLASSE_BOUTON_SECONDAIRE} style={{ ...kitClub.btnSecondary, ...btnMini, display: 'flex', marginTop: '6px' }}>Récupérer</button>
                                        )}
                                        {commande.statut === 'recupere' && commande.recupere_le && (
                                          <p style={{ margin: '4px 0 0', fontSize: '13px', color: colors.text.dim }}>
                                            {new Date(commande.recupere_le).toLocaleDateString('fr-FR')} à {new Date(commande.recupere_le).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
                                          </p>
                                        )}
                                      </div>
                                    ) : !pack ? (
                                      <span style={{ color: colors.text.dim }}>–</span>
                                    ) : !packComplet ? (
                                      <EtiquetteStatut couleur={colors.accent.amber}>Tailles en attente</EtiquetteStatut>
                                    ) : (
                                      <button type="button" onClick={() => ouvrirPreparation(p)} className={CLASSE_BOUTON_SECONDAIRE} style={{ ...kitClub.btnSecondary, ...btnMini }}>Préparer</button>
                                    )}
                                  </td>
                                )}
                              </tr>
                              )
                            })}
                          </Fragment>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                  )
                })()}
              </div>
            )}

            {inventaireVue === 'materiel' && (() => {
              // Regroupe les lignes materiel_distribution par lot_id (une même
              // action de distribution avec plusieurs articles) — les lignes sans
              // lot_id (anciennes distributions, un seul article) forment chacune
              // leur propre groupe.
              const lots = []
              const lotsParId = {}
              materielDistribution.forEach(d => {
                const cle = d.lot_id || d.id
                if (!lotsParId[cle]) { lotsParId[cle] = { cle, items: [], ref: d }; lots.push(lotsParId[cle]) }
                lotsParId[cle].items.push(d)
              })
              // Un lot peut contenir un mélange de statuts une fois qu'un rendu
              // partiel a été validé (certains articles "remis", d'autres encore
              // "remise_demandee") — calculé une seule fois ici et réutilisé à la
              // fois pour les badges de l'en-tête de saison et la carte du lot.
              lots.forEach(lot => {
                const statutsLot = new Set(lot.items.map(it => it.statut))
                lot.statutAffiche = statutsLot.size > 1 ? 'partiel' : lot.ref.statut
                lot.enAttenteRendu = lot.items.some(it => it.statut === 'remise_demandee')
              })

              // Groupe les lots par saison — accordéon, la saison la plus récente
              // ouverte par défaut (cf. saisonOuverte).
              const lotsParSaison = {}
              lots.forEach(lot => {
                const saison = lot.ref.saison || 'Saison inconnue'
                if (!lotsParSaison[saison]) lotsParSaison[saison] = []
                lotsParSaison[saison].push(lot)
              })
              const saisonsTriees = Object.keys(lotsParSaison).sort((a, b) => b.localeCompare(a))

              // Stock du club groupé par catégorie de matériel (Ballons, Cônes...)
              // — plus lisible qu'une colonne "Catégorie" répétée à chaque ligne.
              const stockGroupes = []
              const stockParGroupe = {}
              materielCatalogue.forEach(item => {
                const cle = item.categorie || 'Autre'
                if (!stockParGroupe[cle]) { stockParGroupe[cle] = []; stockGroupes.push(cle) }
                stockParGroupe[cle].push(item)
              })

              const totalUnitesStock = materielStock.reduce((s, x) => s + (x.quantite_totale || 0), 0)

              return (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
                  <div>
                    <Etiquette as="p" style={{ marginBottom: '2px' }}>Stock du club</Etiquette>
                    <p style={{ margin: 0, color: colors.text.secondary, fontSize: '14px' }}>{materielCatalogue.length} article{materielCatalogue.length > 1 ? 's' : ''} · {totalUnitesStock} unité{totalUnitesStock > 1 ? 's' : ''} en stock</p>
                  </div>
                  {canEditSection('inventaire') && <button type="button" onClick={() => setModalCatalogue(true)} className={CLASSE_BOUTON_SECONDAIRE} style={{ ...kitClub.btnSecondary, ...btnMini }}>Gérer le catalogue</button>}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 380px', gap: '20px', alignItems: 'start' }}>

                  {/* Colonne gauche : stock par catégorie, +/− */}
                  <div style={{ ...kitClub.card, padding: 0, overflow: 'hidden' }}>
                    {stockGroupes.length === 0 ? (
                      <p style={{ padding: '20px', color: colors.text.dim, fontSize: '14px', margin: 0 }}>Aucun article au catalogue.</p>
                    ) : stockGroupes.map(cat => {
                      const totalCat = stockParGroupe[cat].reduce((s, item) => s + (materielStock.find(st2 => st2.catalogue_id === item.id)?.quantite_totale || 0), 0)
                      return (
                        <div key={cat}>
                          <div style={{ padding: '8px 18px', background: colors.background.raised, borderBottom: craieInv, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                            <Etiquette>{cat}</Etiquette>
                            <span style={{ color: colors.text.dim, fontSize: '13px' }}>{totalCat} unité{totalCat > 1 ? 's' : ''}</span>
                          </div>
                          {stockParGroupe[cat].map(item => {
                            const s = materielStock.find(st2 => st2.catalogue_id === item.id)
                            const qte = s?.quantite_totale || 0
                            const chiffre = { minWidth: '36px', textAlign: 'center', fontFamily: police.titre, fontWeight: 700, fontSize: '20px', fontVariantNumeric: 'tabular-nums', color: qte > 0 ? colors.text.primary : colors.text.dim }
                            return (
                              <div key={item.id} style={{ display: 'flex', alignItems: 'center', padding: '6px 18px', borderBottom: craieInv, gap: '12px' }}>
                                <span style={{ color: qte > 0 ? colors.text.primary : colors.text.dim, flex: 1, fontSize: '15px' }}>{item.nom}</span>
                                {canEditSection('inventaire') ? (
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                    <button type="button" onClick={() => mettreAJourStockMateriel(item.id, Math.max(0, qte - 1))} className={CLASSE_BOUTON_SECONDAIRE} style={{ ...kitClub.btnSecondary, minHeight: '36px', minWidth: '36px', padding: 0, borderRadius: '6px' }}><Icone icone={Minus} taille={16} seule libelle={`Retirer une unité : ${item.nom}`} /></button>
                                    <span style={chiffre} aria-label={`${qte} en stock`}>{qte}</span>
                                    <button type="button" onClick={() => mettreAJourStockMateriel(item.id, qte + 1)} className={CLASSE_BOUTON_SECONDAIRE} style={{ ...kitClub.btnSecondary, minHeight: '36px', minWidth: '36px', padding: 0, borderRadius: '6px' }}><Icone icone={Plus} taille={16} seule libelle={`Ajouter une unité : ${item.nom}`} /></button>
                                  </div>
                                ) : (
                                  <span style={chiffre}>{qte}</span>
                                )}
                              </div>
                            )
                          })}
                        </div>
                      )
                    })}
                  </div>

                  {/* Colonne droite : distribuer du matériel + historique */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  {canEditSection('inventaire') && (
                    <div style={kitClub.card}>
                      <Etiquette as="p" style={{ margin: '0 0 14px' }}>Distribuer du matériel</Etiquette>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '14px' }}>
                        <div>
                          <label htmlFor="distrib-educateur" style={kitClub.label}>Éducateur</label>
                          <select id="distrib-educateur" className={CLASSE_CHAMP} value={distributionForm.educateur_id} onChange={e => setDistributionForm(f => ({ ...f, educateur_id: e.target.value }))} style={kitClub.input}>
                            <option value="">Choisir...</option>
                            {educateursAffilies.map(e => <option key={e.educateur_id} value={e.educateur_id}>{e.educateur?.prenom} {e.educateur?.nom}</option>)}
                          </select>
                        </div>
                        <div>
                          <label htmlFor="distrib-equipe" style={kitClub.label}>Équipe</label>
                          <input id="distrib-equipe" className={CLASSE_CHAMP} value={distributionForm.equipe_nom} onChange={e => setDistributionForm(f => ({ ...f, equipe_nom: e.target.value }))} placeholder="Ex : U15 A" style={kitClub.input} />
                        </div>
                        <div>
                          <label htmlFor="distrib-saison" style={kitClub.label}>Saison</label>
                          <input id="distrib-saison" className={CLASSE_CHAMP} value={distributionForm.saison} onChange={e => setDistributionForm(f => ({ ...f, saison: e.target.value }))} placeholder="2025-2026" style={kitClub.input} />
                        </div>
                      </div>

                      <div style={{ position: 'relative', marginBottom: '10px' }}>
                        <label htmlFor="distrib-article" style={kitClub.label}>Article</label>
                        <input
                          id="distrib-article"
                          className={CLASSE_CHAMP}
                          placeholder="Rechercher un article..."
                          value={rechercheArticle}
                          onChange={e => { setRechercheArticle(e.target.value); setShowSuggestionsArticle(true); setArticleAjoutForm(f => ({ ...f, catalogue_id: '' })) }}
                          onFocus={() => setShowSuggestionsArticle(true)}
                          onBlur={() => setTimeout(() => setShowSuggestionsArticle(false), 150)}
                          style={{ ...kitClub.input, border: articleAjoutForm.catalogue_id ? `1px solid ${couleurClub(colors)}` : kitClub.input.border }}
                        />
                        {showSuggestionsArticle && rechercheArticle.length >= 1 && (() => {
                          const suggestions = materielCatalogue.filter(c => c.nom.toLowerCase().includes(rechercheArticle.toLowerCase()) || c.categorie.toLowerCase().includes(rechercheArticle.toLowerCase())).slice(0, 10)
                          if (suggestions.length === 0) return null
                          return (
                            <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, background: colors.background.surface, border: `1px solid ${colors.border.strong}`, borderRadius: '6px', zIndex: 100, maxHeight: '220px', overflowY: 'auto', marginTop: '4px' }}>
                              {suggestions.map(item => (
                                <div key={item.id}
                                  onMouseDown={() => { setArticleAjoutForm(f => ({ ...f, catalogue_id: item.id })); setRechercheArticle(item.nom); setShowSuggestionsArticle(false) }}
                                  style={{ padding: '10px 14px', cursor: 'pointer', borderBottom: craieInv, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                                  <span style={{ color: colors.text.primary, fontSize: '14px' }}>{item.nom}</span>
                                  <span style={{ color: colors.text.dim, fontSize: '13px' }}>{item.categorie} · {item.unite}</span>
                                </div>
                              ))}
                            </div>
                          )
                        })()}
                      </div>
                      <div style={{ display: 'flex', gap: '8px', marginBottom: '14px' }}>
                        <input className={CLASSE_CHAMP} aria-label="Quantité" type="number" min="1" value={articleAjoutForm.quantite} onChange={e => setArticleAjoutForm(f => ({ ...f, quantite: e.target.value }))} style={{ ...kitClub.input, width: '76px', flexShrink: 0 }} />
                        <button type="button" onClick={ajouterAuPanierMateriel} className={CLASSE_BOUTON_SECONDAIRE} style={{ ...kitClub.btnSecondary, flex: 1 }}><Icone icone={Plus} taille={16} />Ajouter au panier</button>
                      </div>

                      {panierMateriel.length > 0 && (
                        <div style={{ background: colors.background.raised, border: craieInv, borderRadius: '6px', padding: '12px 14px', marginBottom: '14px' }}>
                          <Etiquette as="p" style={{ margin: '0 0 8px' }}>Panier · {panierMateriel.length} article{panierMateriel.length > 1 ? 's' : ''}</Etiquette>
                          {panierMateriel.map(item => (
                            <div key={item.catalogue_id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '4px 0', borderBottom: craieInv }}>
                              <span style={{ fontSize: '14px', color: colors.text.primary }}>{item.nom}</span>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                <span style={{ fontSize: '14px', fontWeight: 600, color: colors.text.primary }}>{item.quantite} {item.unite}</span>
                                <button type="button" onClick={() => retirerDuPanierMateriel(item.catalogue_id)} style={btnIcone}><Icone icone={X} taille={16} seule libelle={`Retirer du panier : ${item.nom}`} /></button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      <button type="button" onClick={distribuerMateriel} disabled={!distributionForm.educateur_id || !distributionForm.saison.trim() || panierMateriel.length === 0}
                        className={CLASSE_BOUTON}
                        style={{ ...kitClub.btnSolid, width: '100%' }}>
                        Distribuer{panierMateriel.length > 0 ? ` (${panierMateriel.length})` : ''}
                      </button>
                    </div>
                  )}

                  <div style={kitClub.card}>
                    <Etiquette as="p" style={{ margin: '0 0 12px' }}>Historique · {lots.length}</Etiquette>
                    {lots.length === 0 ? (
                      <p style={{ color: colors.text.dim, fontSize: '14px', margin: 0 }}>Aucune distribution pour l'instant.</p>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {saisonsTriees.map(saison => {
                      const lotsSaison = lotsParSaison[saison]
                      const isOpen = saisonOuverte === undefined ? saison === saisonsTriees[0] : saisonOuverte === saison
                      const nbRemis = lotsSaison.filter(l => l.statutAffiche === 'remis').length
                      const nbEnAttente = lotsSaison.filter(l => l.enAttenteRendu).length
                      return (
                        <div key={saison} style={{ border: craieInv, borderRadius: '6px', overflow: 'hidden' }}>
                          <button type="button" aria-expanded={isOpen} onClick={() => setSaisonOuverte(isOpen ? null : saison)} className={CLASSE_CLIQUABLE}
                            style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 14px', background: colors.background.raised, border: 'none', cursor: 'pointer', flexWrap: 'wrap', gap: '8px', textAlign: 'left', fontFamily: police.texte, color: colors.text.primary }}>
                            <div>
                              <p style={{ margin: 0, fontWeight: 600, fontSize: '15px' }}>Saison {saison}</p>
                              <p style={{ margin: '2px 0 0', color: colors.text.dim, fontSize: '13px' }}>{lotsSaison.length} distribution{lotsSaison.length > 1 ? 's' : ''}</p>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                              {nbRemis > 0 && <EtiquetteStatut couleur={colors.accent.success}>{nbRemis} remis</EtiquetteStatut>}
                              {nbEnAttente > 0 && <EtiquetteStatut couleur={colors.accent.amber}>{nbEnAttente} en attente</EtiquetteStatut>}
                              <span aria-hidden="true" style={{ color: colors.text.dim, display: 'flex', transition: 'transform 0.2s', transform: isOpen ? 'rotate(90deg)' : 'none' }}><Icone icone={ChevronRight} /></span>
                            </div>
                          </button>
                          {isOpen && (
                            <div style={{ borderTop: craieInv, padding: '10px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                              {lotsSaison.map(lot => {
                                const d = lot.ref
                                const stConf = STATUT_DISTRIB[lot.statutAffiche] || STATUT_DISTRIB.distribue
                                return (
                                  <div key={lot.cle} style={{ ...kitClub.card, padding: '12px 14px 12px 17px', boxShadow: `inset ${forme.lisere} 0 0 ${stConf.couleur}` }}>
                                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px', marginBottom: '8px' }}>
                                      <p style={{ margin: 0, fontWeight: 600, fontSize: '15px' }}>{d.educateur_nom}{d.equipe_nom ? ` · ${d.equipe_nom}` : ''}</p>
                                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                        <EtiquetteStatut couleur={stConf.couleur}>{stConf.label}</EtiquetteStatut>
                                        {canEditSection('inventaire') && lot.enAttenteRendu && (
                                          <>
                                            <button type="button" onClick={() => ouvrirModaleRendu(lot)} className={CLASSE_BOUTON_SECONDAIRE} style={{ ...kitClub.btnSecondary, ...btnMini }}>Valider le rendu</button>
                                            <button type="button" onClick={() => refuserRemiseMateriel(d)} className={CLASSE_BOUTON_SECONDAIRE} style={{ ...kitClub.btnSecondary, ...btnMini }}>Refuser</button>
                                          </>
                                        )}
                                        {canEditSection('inventaire') && (
                                          <button type="button" onClick={() => ouvrirModaleDistrib(lot)} className={CLASSE_BOUTON_SECONDAIRE} style={{ ...kitClub.btnSecondary, ...btnMini }}>Modifier</button>
                                        )}
                                      </div>
                                    </div>
                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                                      {lot.items.map(item => (
                                        <span key={item.id} style={{ ...puceInv, padding: '3px 10px', fontSize: '13px' }}>
                                          {item.nom_materiel} <strong>×{item.quantite}</strong>
                                          {item.quantite_rendue != null && item.quantite_rendue < item.quantite && (
                                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontWeight: 700 }}><TriangleAlert size={14} strokeWidth={2} aria-hidden="true" focusable="false" style={{ color: colors.accent.amber }} />{item.quantite - item.quantite_rendue} perdu(s)</span>
                                          )}
                                        </span>
                                      ))}
                                    </div>
                                  </div>
                                )
                              })}
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}
                  </div>

                  </div>
                </div>
              </div>
              )
            })()}
          </div>
          )
        })()}

        {activeTab === 'newsletter' && canViewSection('newsletter') && (
          <Newsletter
            clubId={clubId}
            auteurId={moi?.id}
            auteurNom={monRole === 'president' ? (club?.club || 'Le club') : `${moi?.prenom || ''} ${moi?.nom || ''}`.trim()}
            couleurPrincipale={couleurPrincipale}
            readOnly={!canEditSection('newsletter')}
          />
        )}

        {activeTab === 'stages' && canViewSection('stages') && clubId && (
          <StagesModule clubId={clubId} accentColor={couleurPrincipale} sousBandeau={ongletsGroupe} />
        )}

        {activeTab === 'taches' && canViewSection('taches') && (
          <TachesClub
            clubId={clubId}
            educateursAffilies={educateursAffilies}
            couleurPrincipale={couleurPrincipale}
            readOnly={!canEditSection('taches')}
          />
        )}

        {activeTab === 'discipline' && peutRegistreDiscipline && clubId && (
          <>
          <RegistreDiscipline clubId={clubId} categories={categories} isMobile={isMobile} />
          <div style={{ marginTop: 28 }}>
            <h3 style={{ margin: '0 0 10px', color: colors.text.primary, fontSize: 16, fontWeight: 800 }}>Bilan fair-play</h3>
            <BilanFairPlay categories={categories} isMobile={isMobile} />
          </div>
          <div style={{ marginTop: 28 }}>
            <h3 style={{ margin: '0 0 10px', color: colors.text.primary, fontSize: 16, fontWeight: 800 }}>Charte du club</h3>
            {monRole === 'president' && <CharteEditeur clubId={clubId} nomClub={club?.club || ''} peutEditer />}
            <ValidationsCharte mode="club" clubId={clubId} categories={categories} />
          </div>
          </>
        )}

        {activeTab === 'bibliotheque' && canViewSection('bibliotheque') && (
          <BibliothequeClub clubId={clubId} userId={monUserId} peutEditer={canEditSection('bibliotheque')} />
        )}

        {activeTab === 'outil_verrouille' && (
          <OutilNonActive role="club" cle={activeTabBrut} onRetour={() => setActiveTab('accueil')} onMesOutils={outils.actif && monRole === 'president' ? () => setActiveTab('mes_outils') : undefined} />
        )}

        {activeTab === 'mon_club' && monClubVisible(droitsMonClub) && bandeauPlaces}
        {activeTab === 'mon_club' && monClubVisible(droitsMonClub) && (
          <MonClub club={club} themeEdit={themeEdit} setThemeEdit={setThemeEdit}
            sauvegarderTheme={sauvegarderTheme} uploaderImageTheme={uploaderImageTheme}
            savingTheme={savingTheme} themeUploading={themeUploading}
            isMobile={isMobile} couleurPrincipale={couleurPrincipale}
            etape={monClubEtape} setEtape={setMonClubEtape} droits={droitsMonClub}
            ecrans={{ staff: ecranStaff, organigramme: ecranOrganigramme }}
            rolePermissions={rolePermissions} roleCategoriesAccess={roleCategoriesAccess}
            savingPermissions={savingPermissions} sauvegarderPermissions={sauvegarderPermissions} />
        )}

        {activeTab === 'configuration' && configurationVisible(droitsConfiguration) && (
          <Configuration etape={configEtape} setEtape={setConfigEtape} droits={droitsConfiguration} isMobile={isMobile}
            outils={outils} clubId={clubId} estCompteClub={!!clubId && clubId === monUserId} educateurs={educateursAcceptes}
            couleurPrincipale={couleurPrincipale}
            fourniture={club?.modele_outils ? { forfaitActif: !!(club.abonnement_actif && club.palier), places: club.quota_equipes ?? 0 } : null}
            ecranForfait={() => <MesOutils role="club" outils={outils} peutModifier={monRole === 'president'} userId={clubId}
              forfaitClub={club?.modele_outils ? { palier: club.palier, places: club.quota_equipes ?? 0, actif: !!(club.abonnement_actif && club.palier), nbEducateurs: new Set(educateursAcceptes.map(e => e.educateur_id)).size } : null} />} />
        )}
      </div>
          </div>
        </div>

      {/* Modale modification d'un lot de matériel distribué — une ligne par
          article (materiel_distribution n'a pas de colonne articles en JSON),
          la sauvegarde met donc à jour/supprime chaque ligne individuellement. */}
      {distribModale && (
        <div onClick={() => !savingDistribModale && setDistribModale(null)}
          style={fondModaleInv}>
          <div onClick={e => e.stopPropagation()}
            role="dialog" aria-modal="true" aria-label="Modifier la distribution"
            style={{ ...kitClub.card, padding: '24px', width: '100%', maxWidth: '480px', maxHeight: '80vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h3 style={titreModaleInv}>Modifier la distribution</h3>
              {croixModaleInv('Fermer', () => setDistribModale(null))}
            </div>

            {distribModale.items.length === 0 ? (
              <p style={{ color: colors.text.dim, fontSize: '14px', margin: '0 0 20px' }}>Plus aucun article : enregistrer supprimera cette distribution.</p>
            ) : distribModale.items.map((item, idx) => (
              <div key={item.id} style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '10px' }}>
                <span style={{ color: colors.text.primary, fontSize: '15px', flex: 1 }}>{item.nom_materiel}</span>
                <input aria-label={`Quantité : ${item.nom_materiel}`} className={CLASSE_CHAMP}
                  type="number" min="1"
                  value={item.quantite}
                  onChange={e => modifierQuantiteDistribModale(idx, e.target.value)}
                  style={{ ...kitClub.input, width: '70px', textAlign: 'center' }}
                />
                <button type="button" onClick={() => supprimerArticleDistribModale(idx)}
                  className={CLASSE_BOUTON_SECONDAIRE} style={{ ...kitClub.btnSecondary, minHeight: '36px', minWidth: '36px', padding: 0, border: '1px solid transparent', color: colors.text.dim }}><Icone icone={Trash2} seule libelle={`Retirer ${item.nom_materiel} de la distribution`} /></button>
              </div>
            ))}

            <div style={{ display: 'flex', gap: '10px', marginTop: '20px' }}>
              <button onClick={() => setDistribModale(null)} disabled={savingDistribModale}
                className={CLASSE_BOUTON_SECONDAIRE} style={{ flex: 1, ...kitClub.btnSecondary }}>
                Annuler
              </button>
              <button onClick={sauvegarderDistribModale} disabled={savingDistribModale}
                className={CLASSE_BOUTON} style={{ flex: 2, ...kitClub.btnSolid }}>
                {savingDistribModale ? 'Enregistrement...' : 'Enregistrer'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modale "Rendu" — le club coche ce qui a été physiquement rendu et
          ajuste les quantités (matériel_distribution a déjà une ligne par
          article, donc pas de sous-structure "articles" à gérer). Valider met
          à jour materiel_stock avec la quantité rendue — un article décoché
          reste "remise_demandee" pour un rendu ultérieur. */}
      {modalRendu && (
        <div onClick={() => !savingRendu && setModalRendu(null)}
          style={fondModaleInv}>
          <div onClick={e => e.stopPropagation()}
            role="dialog" aria-modal="true" aria-label="Remise du matériel"
            style={{ ...kitClub.card, padding: '24px', width: '100%', maxWidth: '500px', maxHeight: '80vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
              <h3 style={{ ...titreModaleInv, display: 'flex', alignItems: 'center', gap: '10px' }}><Icone icone={Package} taille={20} />Remise du matériel</h3>
              {croixModaleInv('Fermer', () => setModalRendu(null), savingRendu)}
            </div>
            <p style={{ color: colors.text.dim, fontSize: '14px', margin: '0 0 20px' }}>Coche ce qui a été physiquement rendu et ajuste les quantités si besoin.</p>

            {modalRendu.items.map((item, idx) => (
              <div key={item.id} style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '10px 0', borderBottom: `1px solid ${couleurCraie(colors)}` }}>
                <input type="checkbox" aria-label={`Rendu : ${item.nom_materiel}`} checked={item.rendu}
                  onChange={e => setModalRendu(m => ({ ...m, items: m.items.map((it, i) => i === idx ? { ...it, rendu: e.target.checked } : it) }))}
                  style={{ width: '20px', height: '20px', accentColor: colors.accent.brand, flexShrink: 0, cursor: 'pointer' }}
                />
                <span style={{ flex: 1, color: item.rendu ? colors.text.primary : colors.text.dim, fontSize: '15px' }}>{item.nom_materiel}</span>
                <span style={{ color: colors.text.dim, fontSize: '13px', minWidth: '70px', textAlign: 'right' }}>Distribué : {item.quantite}</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <input className={CLASSE_CHAMP} aria-label={`Quantité rendue : ${item.nom_materiel}`}
                    type="number" min="0" max={item.quantite}
                    value={item.quantite_rendue}
                    disabled={!item.rendu}
                    onChange={e => setModalRendu(m => ({ ...m, items: m.items.map((it, i) => i === idx ? { ...it, quantite_rendue: Math.min(Math.max(0, Number(e.target.value) || 0), it.quantite) } : it) }))}
                    style={{ ...kitClub.input, width: '64px', minHeight: '36px', padding: '0 8px', textAlign: 'center', opacity: item.rendu ? 1 : 0.4 }}
                  />
                  {item.rendu && item.quantite_rendue < item.quantite && (
                    <span style={{ color: colors.text.primary, fontSize: '13px', fontWeight: 700 }}>−{item.quantite - item.quantite_rendue} perdu</span>
                  )}
                </div>
              </div>
            ))}

            {modalRendu.items.some(it => it.rendu && it.quantite_rendue < it.quantite) && (
              <div role="alert" style={{ background: colors.background.raised, border: `1px solid ${couleurCraie(colors)}`, boxShadow: `inset ${forme.lisere} 0 0 ${colors.accent.red}`, borderRadius: '6px', padding: '12px 14px 12px 17px', marginTop: '16px' }}>
                <p style={{ color: colors.text.primary, fontSize: '14px', fontWeight: 700, margin: '0 0 6px', display: 'flex', alignItems: 'center', gap: '8px' }}><TriangleAlert size={16} strokeWidth={2} aria-hidden="true" focusable="false" style={{ color: colors.accent.amber, flexShrink: 0 }} />Articles manquants</p>
                {modalRendu.items.filter(it => it.rendu && it.quantite_rendue < it.quantite).map(it => (
                  <p key={it.id} style={{ color: colors.text.primary, fontSize: '14px', margin: 0 }}>{it.nom_materiel} : {it.quantite - it.quantite_rendue} manquant(s)</p>
                ))}
              </div>
            )}

            <div style={{ display: 'flex', gap: '10px', marginTop: '20px' }}>
              <button onClick={() => setModalRendu(null)} disabled={savingRendu} className={CLASSE_BOUTON_SECONDAIRE} style={{ flex: 1, ...kitClub.btnSecondary }}>Annuler</button>
              <button onClick={validerRendu} disabled={savingRendu || !modalRendu.items.some(it => it.rendu)}
                className={CLASSE_BOUTON} style={{ flex: 2, ...kitClub.btnSolid }}>
                {savingRendu ? 'Enregistrement...' : 'Valider la remise'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modale ajout d'un champ de taille équipement */}
      {modaleChampOuverte && (
        <div style={fondModaleInv}>
          <div role="dialog" aria-modal="true" aria-label="Nouveau champ de taille" style={{ ...kitClub.card, padding: '24px', width: '100%', maxWidth: '420px' }}>
            <h3 style={{ ...titreModaleInv, marginBottom: '16px' }}>Nouveau champ de taille</h3>
            <label style={kitClub.label}>Nom (ex : Survêtement)</label>
            <input value={nouveauChamp.nom} onChange={e => setNouveauChamp(f => ({ ...f, nom: e.target.value }))} className={CLASSE_CHAMP} style={{ ...kitClub.input, marginBottom: '12px' }} />
            <label style={kitClub.label}>Pour qui ?</label>
            <div style={{ display: 'flex', gap: '8px', marginBottom: '12px' }}>
              {[
                { val: 'joueur', label: 'Joueurs' },
                { val: 'educateur', label: 'Éducateurs' },
                { val: 'les deux', label: 'Les deux' },
              ].map(opt => (
                <button key={opt.val} type="button" aria-pressed={nouveauChamp.cible === opt.val} onClick={() => setNouveauChamp(f => ({ ...f, cible: opt.val }))} className={CLASSE_BOUTON_SECONDAIRE}
                  style={{ flex: 1, ...(nouveauChamp.cible === opt.val ? kitClub.btnSolid : kitClub.btnSecondary), minHeight: '36px', padding: '0 8px', fontSize: '13px' }}>
                  {opt.label}
                </button>
              ))}
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px', cursor: 'pointer', fontSize: '14px', color: colors.text.primary }}>
              <input type="checkbox" checked={nouveauChamp.taille_unique} onChange={e => setNouveauChamp(f => ({ ...f, taille_unique: e.target.checked }))} />
              Taille unique (pas de tailles à choisir, ex : un sac)
            </label>
            {!nouveauChamp.taille_unique && (
              <>
                <label style={kitClub.label}>Options (séparées par des virgules)</label>
                <input value={nouveauChamp.options} onChange={e => setNouveauChamp(f => ({ ...f, options: e.target.value }))} placeholder="Ex : XS, S, M, L, XL, XXL" className={CLASSE_CHAMP} style={{ ...kitClub.input, marginBottom: '16px' }} />
              </>
            )}
            <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
              <button onClick={() => setModaleChampOuverte(false)} className={CLASSE_BOUTON_SECONDAIRE} style={kitClub.btnSecondary}>Annuler</button>
              <button onClick={ajouterChampEquipement} className={CLASSE_BOUTON} style={kitClub.btnSolid}>Ajouter</button>
            </div>
          </div>
        </div>
      )}

      {/* Modale gestion du catalogue matériel — articles globaux (lecture seule)
          + articles personnalisés du club (ajout/désactivation) */}
      {modalCatalogue && (
        <div style={fondModaleInv}>
          <div role="dialog" aria-modal="true" aria-label="Gérer le catalogue" style={{ ...kitClub.card, padding: '24px', width: '100%', maxWidth: '520px', maxHeight: '85vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={titreModaleInv}>Gérer le catalogue</h3>
              {croixModaleInv('Fermer', () => setModalCatalogue(false))}
            </div>

            {(() => {
              const categoriesExistantes = [...new Set(materielCatalogue.map(c => c.categorie))].sort()
              return (
            <div style={{ background: colors.background.raised, border: `1px solid ${couleurCraie(colors)}`, borderRadius: '6px', padding: '14px', marginBottom: '16px' }}>
              <Etiquette as="p" style={{ margin: '0 0 10px' }}>Ajouter un article</Etiquette>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '8px' }}>
                <select className={CLASSE_CHAMP} value={categorieEstNouvelle ? '__new__' : nouvelArticleCatalogue.categorie}
                  onChange={e => { if (e.target.value === '__new__') { setCategorieEstNouvelle(true); setNouvelArticleCatalogue(p => ({ ...p, categorie: '' })) } else { setCategorieEstNouvelle(false); setNouvelArticleCatalogue(p => ({ ...p, categorie: e.target.value })) } }}
                  style={{ ...kitClub.input, flex: '1 1 160px' }}>
                  <option value="">Sélectionner une catégorie</option>
                  {categoriesExistantes.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                  <option value="__new__">+ Nouvelle catégorie</option>
                </select>
                <input placeholder="Unité (ex : unité, lot de 10)" value={nouvelArticleCatalogue.unite} onChange={e => setNouvelArticleCatalogue(p => ({ ...p, unite: e.target.value }))} className={CLASSE_CHAMP} style={{ ...kitClub.input, flex: '1 1 160px' }} />
              </div>
              {categorieEstNouvelle && (
                <input placeholder="Nom de la nouvelle catégorie" value={nouvelArticleCatalogue.categorie} onChange={e => setNouvelArticleCatalogue(p => ({ ...p, categorie: e.target.value }))} className={CLASSE_CHAMP} style={{ ...kitClub.input, marginBottom: '8px' }} />
              )}
              <div style={{ display: 'flex', gap: '8px' }}>
                <input className={CLASSE_CHAMP} placeholder="Nom de l'article" value={nouvelArticleCatalogue.nom} onChange={e => setNouvelArticleCatalogue(p => ({ ...p, nom: e.target.value }))}
                  onKeyDown={e => e.key === 'Enter' && ajouterArticleCatalogue()} style={{ ...kitClub.input, flex: 1 }} />
                <button onClick={ajouterArticleCatalogue} className={CLASSE_BOUTON} style={kitClub.btnSolid}>Ajouter</button>
              </div>
            </div>
              )
            })()}

            {Object.entries(materielCatalogue.reduce((acc, item) => { (acc[item.categorie] ||= []).push(item); return acc }, {})).map(([categorie, items]) => (
              <div key={categorie} style={{ marginBottom: '14px' }}>
                <Etiquette as="p" style={{ margin: '0 0 6px' }}>{categorie}</Etiquette>
                {items.map(item => (
                  <div key={item.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '4px 4px 4px 12px', borderRadius: '4px', background: colors.background.raised, border: `1px solid ${couleurCraie(colors)}`, marginBottom: '4px' }}>
                    <span style={{ fontSize: '14px', color: colors.text.primary }}>{item.nom} <span style={{ color: colors.text.dim, fontSize: '13px' }}>({item.unite})</span></span>
                    <button type="button" onClick={() => retirerArticleCatalogue(item)} className={CLASSE_BOUTON_SECONDAIRE} style={{ ...kitClub.btnSecondary, minHeight: '36px', padding: '0 12px', fontSize: '13px', border: '1px solid transparent' }}>Retirer</button>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Modale création/édition d'un pack équipement configurable */}
      {modalPack && (
        <div style={fondModaleInv}>
          <div role="dialog" aria-modal="true" aria-label={packEnEdition ? 'Modifier le pack' : 'Créer un pack'} style={{ ...kitClub.card, padding: '24px', width: '100%', maxWidth: '480px', maxHeight: '85vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={titreModaleInv}>{packEnEdition ? 'Modifier le pack' : 'Créer un pack'}</h3>
              {croixModaleInv('Fermer', () => setModalPack(false))}
            </div>

            <div style={{ display: 'flex', gap: '10px', marginBottom: '14px' }}>
              <input className={CLASSE_CHAMP} placeholder="Icône" value={packForm.icone} onChange={e => setPackForm(p => ({ ...p, icone: e.target.value }))}
                style={{ ...kitClub.input, width: '64px', textAlign: 'center', fontSize: '18px' }} />
              <input placeholder="Nom du pack" value={packForm.nom} onChange={e => setPackForm(p => ({ ...p, nom: e.target.value }))} className={CLASSE_CHAMP} style={{ ...kitClub.input, flex: 1 }} />
              <input type="color" value={packForm.couleur} onChange={e => setPackForm(p => ({ ...p, couleur: e.target.value }))} aria-label="Couleur du pack" style={{ width: '44px', height: '40px', padding: '2px', background: colors.background.raised, border: `1px solid ${colors.border.strong}`, borderRadius: '6px', cursor: 'pointer' }} />
            </div>

            <label style={kitClub.label}>Pour qui</label>
            <div style={{ display: 'flex', gap: '8px', marginBottom: '16px', flexWrap: 'wrap' }}>
              {[
                { val: 'joueur', label: 'Joueurs' },
                { val: 'educateur', label: 'Éducateurs' },
                { val: 'dirigeant', label: 'Dirigeants' },
                { val: 'les deux', label: 'Mixte' },
              ].map(opt => (
                <button key={opt.val} type="button" aria-pressed={packForm.cible === opt.val} onClick={() => setPackForm(p => ({ ...p, cible: opt.val }))} className={CLASSE_BOUTON_SECONDAIRE}
                  style={{ ...(packForm.cible === opt.val ? kitClub.btnSolid : kitClub.btnSecondary), minHeight: '36px', padding: '0 12px', fontSize: '13px' }}>
                  {opt.label}
                </button>
              ))}
            </div>

            <label style={kitClub.label}>Catégorie</label>
            <p style={{ margin: '0 0 8px', fontSize: '13px', color: colors.text.dim }}>Détermine les tailles proposées pour les suggestions vêtements ci-dessous (pointures et taille unique restent inchangées).</p>
            <div style={{ display: 'flex', gap: '8px', marginBottom: '16px' }}>
              {[
                { val: 'enfant', label: 'Enfant' },
                { val: 'adulte', label: 'Adulte' },
              ].map(opt => (
                <button key={opt.val} type="button" aria-pressed={packForm.categorie_age === opt.val} onClick={() => setPackForm(p => ({ ...p, categorie_age: opt.val }))} className={CLASSE_BOUTON_SECONDAIRE}
                  style={{ flex: 1, ...(packForm.categorie_age === opt.val ? kitClub.btnSolid : kitClub.btnSecondary), minHeight: '36px', padding: '0 8px', fontSize: '13px' }}>
                  {opt.label}
                </button>
              ))}
            </div>

            <label style={kitClub.label}>Champs inclus ({packForm.champs_ids.length} sélectionné(s))</label>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '20px', marginTop: '8px' }}>
              {equipementChamps.length === 0 ? (
                <p style={{ fontSize: '14px', color: colors.text.dim }}>Crée d'abord des champs de taille avant de les regrouper en pack.</p>
              ) : equipementChamps.map(champ => {
                const selectionne = packForm.champs_ids.includes(champ.id)
                return (
                  <button key={champ.id} type="button" aria-pressed={selectionne} onClick={() => setPackForm(p => ({ ...p, champs_ids: selectionne ? p.champs_ids.filter(id => id !== champ.id) : [...p.champs_ids, champ.id] }))} className={CLASSE_BOUTON_SECONDAIRE}
                    style={{ ...(selectionne ? { ...kitClub.btnSolid } : { ...kitClub.btnSecondary }), justifyContent: 'space-between', width: '100%', minHeight: '40px', fontSize: '14px', fontWeight: 500 }}>
                    <span>
                      {champ.nom} <span style={{ fontSize: '13px', opacity: 0.85 }}>({champ.cible === 'les deux' ? 'tous' : champ.cible === 'joueur' ? 'joueurs' : 'éducateurs'})</span>
                    </span>
                    <Icone icone={selectionne ? Check : Plus} taille={16} />
                  </button>
                )
              })}
            </div>

            <div style={{ borderTop: `1px solid ${couleurCraie(colors)}`, paddingTop: '14px', marginBottom: '20px' }}>
              <Etiquette as="p" style={{ margin: '0 0 8px' }}>Suggestions</Etiquette>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginBottom: '16px' }}>
                {CHAMPS_SUGGERES.map(s => {
                  const existant = equipementChamps.find(c => c.nom.trim().toLowerCase() === s.nom.toLowerCase())
                  const coche = existant ? packForm.champs_ids.includes(existant.id) : false
                  return (
                    <label key={s.nom} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '5px 4px', fontSize: '14px', color: colors.text.primary, cursor: 'pointer' }}>
                      <input type="checkbox" checked={coche} onChange={() => toggleChampSuggere(s)} />
                      {s.nom} <span style={{ color: colors.text.dim, fontSize: '13px' }}>({s.cible === 'les deux' ? 'tous' : s.cible === 'joueur' ? 'joueurs' : 'éducateurs'})</span>
                    </label>
                  )
                })}
              </div>
            </div>

            <div style={{ borderTop: `1px solid ${couleurCraie(colors)}`, paddingTop: '14px', marginBottom: '20px' }}>
              <Etiquette as="p" style={{ margin: '0 0 8px' }}>Créer un nouveau champ</Etiquette>
              <input placeholder="Nom du champ (ex : Kway, Sac, Parka...)" value={nouveauChampNom} onChange={e => setNouveauChampNom(e.target.value)} className={CLASSE_CHAMP} style={{ ...kitClub.input, marginBottom: '8px' }} />
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px', cursor: 'pointer', fontSize: '14px', color: colors.text.primary }}>
                <input type="checkbox" checked={nouveauChampTailleUnique} onChange={e => setNouveauChampTailleUnique(e.target.checked)} />
                Taille unique (pas de tailles à choisir)
              </label>
              {!nouveauChampTailleUnique && (
                <div style={{ display: 'flex', gap: '8px' }}>
                  <input className={CLASSE_CHAMP} placeholder="Options (ex : XS, S, M, L, XL)" value={nouveauChampOptions}
                    onChange={e => setNouveauChampOptions(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && ajouterNouveauChamp()}
                    style={{ ...kitClub.input, flex: 1 }} />
                  <button onClick={ajouterNouveauChamp} disabled={!nouveauChampNom.trim() || !nouveauChampOptions.trim() || creationChampLoading} className={CLASSE_BOUTON} style={{ ...kitClub.btnSolid, opacity: (!nouveauChampNom.trim() || !nouveauChampOptions.trim() || creationChampLoading) ? 0.5 : 1, whiteSpace: 'nowrap' }}>
                    {creationChampLoading ? '...' : 'Ajouter'}
                  </button>
                </div>
              )}
              {nouveauChampTailleUnique && (
                <button onClick={ajouterNouveauChamp} disabled={!nouveauChampNom.trim() || creationChampLoading} className={CLASSE_BOUTON} style={{ ...kitClub.btnSolid, opacity: (!nouveauChampNom.trim() || creationChampLoading) ? 0.5 : 1 }}>
                  {creationChampLoading ? '...' : 'Ajouter'}
                </button>
              )}
              <p style={{ margin: '6px 0 0', fontSize: '13px', color: colors.text.dim }}>Le champ sera créé et ajouté automatiquement à ce pack.</p>
            </div>

            <div style={{ display: 'flex', gap: '8px' }}>
              {packEnEdition && <button onClick={() => supprimerPack(packEnEdition.id)} className={CLASSE_BOUTON_SECONDAIRE} style={kitClub.btnSecondary}>Supprimer</button>}
              <div style={{ flex: 1 }} />
              <button onClick={() => setModalPack(false)} className={CLASSE_BOUTON_SECONDAIRE} style={kitClub.btnSecondary}>Annuler</button>
              <button onClick={sauvegarderPack} disabled={!packForm.nom.trim() || packForm.champs_ids.length === 0} className={CLASSE_BOUTON} style={{ ...kitClub.btnSolid, opacity: (!packForm.nom.trim() || packForm.champs_ids.length === 0) ? 0.5 : 1 }}>
                {packEnEdition ? 'Enregistrer' : 'Créer le pack'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modale historique des récupérations équipement */}
      {historiqueEquipementOuvert && (
        <div style={fondModaleInv}>
          <div role="dialog" aria-modal="true" aria-label="Historique des récupérations" style={{ ...kitClub.card, padding: '24px', width: '100%', maxWidth: '480px', maxHeight: '85vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={titreModaleInv}>Historique des récupérations</h3>
              {croixModaleInv('Fermer', () => setHistoriqueEquipementOuvert(false))}
            </div>
            {equipementRecuperations.length === 0 ? (
              <p style={{ fontSize: '14px', color: colors.text.dim, margin: 0 }}>Aucune remise validée pour l'instant.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {equipementRecuperations.map(r => (
                  <div key={r.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', padding: '9px 12px', borderRadius: '4px', background: colors.background.raised, border: `1px solid ${couleurCraie(colors)}` }}>
                    <span style={{ fontSize: '14px', color: colors.text.primary }}>{r.destinataire_nom || 'Sans nom'}</span>
                    <span style={{ fontSize: '13px', color: colors.text.dim }}>
                      {new Date(r.valide_le).toLocaleDateString('fr-FR')} à {new Date(r.valide_le).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modale préparation équipement + notification */}
      {modalePreparation && (
        <div style={fondModaleInv}>
          <div role="dialog" aria-modal="true" aria-label="Préparer l'équipement" style={{ ...kitClub.card, padding: '24px', width: '100%', maxWidth: '460px', maxHeight: '90vh', overflowY: 'auto' }}>
            <h3 style={{ ...titreModaleInv, marginBottom: '4px' }}>Préparer l'équipement</h3>
            <p style={{ margin: '0 0 16px', fontSize: '14px', color: colors.text.secondary }}>{modalePreparation.nom}</p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginBottom: '16px' }}>
              {modalePreparation.items.map(it => (
                <p key={it.champ_id} style={{ margin: 0, fontSize: '13px' }}>{it.champ_nom} : <strong>{it.valeur || '—'}</strong></p>
              ))}
            </div>
            <label style={kitClub.label}>Jours de récupération</label>
            <input value={modalePreparation.jours} onChange={e => setModalePreparation(m => ({ ...m, jours: e.target.value }))} placeholder="Ex : Lundi et mercredi" className={CLASSE_CHAMP} style={{ ...kitClub.input, marginBottom: '12px' }} />
            <div style={{ display: 'flex', gap: '10px', marginBottom: '10px' }}>
              <div style={{ flex: 1 }}>
                <label style={kitClub.label}>Heure début</label>
                <input type="time" value={modalePreparation.heure_debut} onChange={e => setModalePreparation(m => ({ ...m, heure_debut: e.target.value }))} className={CLASSE_CHAMP} style={kitClub.input} />
              </div>
              <div style={{ flex: 1 }}>
                <label style={kitClub.label}>Heure fin</label>
                <input type="time" value={modalePreparation.heure_fin} onChange={e => setModalePreparation(m => ({ ...m, heure_fin: e.target.value }))} className={CLASSE_CHAMP} style={kitClub.input} />
              </div>
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px', cursor: 'pointer', fontSize: '14px', color: colors.text.primary }}>
              <input type="checkbox" checked={modalePreparation.creneauCoupe} onChange={e => setModalePreparation(m => ({ ...m, creneauCoupe: e.target.checked }))} />
              Horaires coupés (ex : 8h-12h et 14h-17h)
            </label>
            {modalePreparation.creneauCoupe && (
              <div style={{ display: 'flex', gap: '10px', marginBottom: '12px' }}>
                <div style={{ flex: 1 }}>
                  <label style={kitClub.label}>Heure début (2)</label>
                  <input type="time" value={modalePreparation.heure_debut_2} onChange={e => setModalePreparation(m => ({ ...m, heure_debut_2: e.target.value }))} className={CLASSE_CHAMP} style={kitClub.input} />
                </div>
                <div style={{ flex: 1 }}>
                  <label style={kitClub.label}>Heure fin (2)</label>
                  <input type="time" value={modalePreparation.heure_fin_2} onChange={e => setModalePreparation(m => ({ ...m, heure_fin_2: e.target.value }))} className={CLASSE_CHAMP} style={kitClub.input} />
                </div>
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
              <label style={{ ...kitClub.label, marginBottom: 0 }}>Message envoyé (modifiable)</label>
              <button type="button"
                onClick={() => setModalePreparation(m => ({ ...m, message: [m.jours, formatCreneaux(m.heure_debut, m.heure_fin, m.creneauCoupe ? m.heure_debut_2 : '', m.creneauCoupe ? m.heure_fin_2 : '')].filter(Boolean).join(' — ') || 'Passe le récupérer auprès du club.' }))}
                className={CLASSE_CLIQUABLE} style={{ background: 'none', border: 'none', color: colors.text.primary, textDecoration: 'underline', fontSize: '13px', cursor: 'pointer', padding: '8px 0', fontFamily: police.texte }}>
                Régénérer depuis jours/horaires
              </button>
            </div>
            <textarea className={CLASSE_CHAMP} value={modalePreparation.message} onChange={e => setModalePreparation(m => ({ ...m, message: e.target.value }))} rows={3}
              style={{ ...kitClub.input, resize: 'vertical', marginBottom: '16px' }} />
            <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
              <button onClick={() => setModalePreparation(null)} className={CLASSE_BOUTON_SECONDAIRE} style={kitClub.btnSecondary}>Annuler</button>
              <button onClick={marquerEquipementPret} className={CLASSE_BOUTON} style={kitClub.btnSolid}>Marquer prêt &amp; notifier</button>
            </div>
          </div>
        </div>
      )}

      {/* Modal notation éducateur */}
      {eduNoteModal && (
        <div onClick={() => setEduNoteModal(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.92)', zIndex: 2000, display: 'flex', alignItems: 'flex-start', justifyContent: 'center', overflowY: 'auto', padding: '20px' }}>
          <div onClick={e => e.stopPropagation()} style={{ background: colors.background.base, border: `1px solid ${colors.border.subtle}`, borderRadius: '20px', width: '100%', maxWidth: '640px', padding: '24px', margin: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <div>
                <p style={{ margin: '0 0 2px', fontWeight: 800, fontSize: '16px' }}>{t('club_evaluer', lang)} {eduNoteModal.educateur?.prenom} {eduNoteModal.educateur?.nom}</p>
              </div>
              {croixModaleInv('Fermer', () => setEduNoteModal(null))}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '20px' }}>
              <label style={{ fontSize: '12px', color: colors.text.faint }}>{t('club_saison_evaluee', lang)}</label>
              <select value={eduNoteSaison} onChange={e => setEduNoteSaison(e.target.value)} style={{ background: colors.background.surface, border: `1px solid ${colors.border.default}`, borderRadius: '8px', color: colors.text.primary, padding: '6px 10px', fontSize: '13px' }}>
                {['2025-2026', '2024-2025', '2023-2024'].map(s => <option key={s}>{s}</option>)}
              </select>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginBottom: '20px' }}>
              {CRITERES_EDU.map(cat => (
                <div key={cat.key} style={{ background: colors.background.surface, borderRadius: '12px', padding: '14px', border: `1px solid ${cat.color}20` }}>
                  <p style={{ margin: '0 0 12px', fontWeight: 700, fontSize: '13px', color: cat.color }}>{cat.label}</p>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {cat.criteres.map(c => (
                      <div key={c.key} style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <span style={{ flex: 1, fontSize: '12px', color: colors.text.secondary }}>{c.label}</span>
                        <div style={{ display: 'flex', gap: '4px' }}>
                          {[1,2,3,4,5].map(n => (
                            <button key={n} type="button" aria-label={`${c.label} : ${n} sur 5`} aria-pressed={(eduNoteCriteres[c.key] || 0) >= n} onClick={() => setEduNoteCriteres(prev => ({ ...prev, [c.key]: n }))}
                              style={{ background: 'none', border: 'none', fontSize: '20px', cursor: 'pointer', color: (eduNoteCriteres[c.key] || 0) >= n ? cat.color : colors.border.default, padding: '2px', lineHeight: 1 }}>★</button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <textarea value={eduNoteCommentaire} onChange={e => setEduNoteCommentaire(e.target.value)}
              placeholder={t('club_commentaire_optionnel_placeholder', lang)}
              style={{ width: '100%', background: colors.background.surface, border: `1px solid ${colors.border.default}`, borderRadius: '10px', padding: '10px 14px', color: colors.text.primary, fontSize: '13px', resize: 'vertical', minHeight: '80px', boxSizing: 'border-box', marginBottom: '16px' }} />

            <button onClick={soumettreNotationEducateur} disabled={savingEduNote || CRITERES_EDU.flatMap(c => c.criteres).some(c => !eduNoteCriteres[c.key])}
              style={{ width: '100%', background: couleurPrincipale, color: colors.accent.onBrand, border: 'none', borderRadius: '12px', padding: '14px', fontWeight: 800, fontSize: '14px', cursor: 'pointer', opacity: CRITERES_EDU.flatMap(c => c.criteres).every(c => eduNoteCriteres[c.key]) ? 1 : 0.4 }}>
              {savingEduNote ? t('etat_envoi_cours', lang) : t('club_soumettre_evaluation', lang)}
            </button>
          </div>
        </div>
      )}

      {/* Modal grille évaluation séance */}
      {seanceEvalModal && (
        <ModalGrilleSeance
          seance={seanceEvalModal}
          onClose={() => setSeanceEvalModal(null)}
          onSubmit={soumettreGrilleEvaluation}
          evaluateurType="club"
        />
      )}

      {/* Modal effectif par poste */}
      {effectifModal && (() => {
        const catData = statsParCategorie[effectifModal]
        const cat = categories.find(c => c.id === effectifModal)
        const tab = styleTableau(colors)
        const marqueur = (couleur) => <span aria-hidden="true" style={{ width: '9px', height: '9px', borderRadius: '2px', background: couleur, flexShrink: 0, display: 'inline-block' }} />
        const fermer = () => { setEffectifModal(null); setJoueurDetail(null) }
        return (
          <div onClick={fermer} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.92)', zIndex: 2000, display: 'flex', alignItems: 'flex-start', justifyContent: 'center', overflowY: 'auto', padding: '20px' }}>
            <div onClick={e => e.stopPropagation()} role="dialog" aria-label={`${t('club_effectif', lang)} ${cat?.nom || ''} ${cat?.equipe || ''}`}
              style={{ ...styleCarte(colors), background: colors.background.base, width: '100%', maxWidth: '900px', padding: isMobile ? '16px' : '24px', margin: 'auto' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: '12px', flexWrap: 'wrap', marginBottom: '14px' }}>
                <div style={{ minWidth: 0 }}>
                  <Etiquette as="p" style={{ marginBottom: '4px' }}>{t('club_effectif', lang)}</Etiquette>
                  <h2 style={{ ...styleTitreEcran(colors), fontSize: 'clamp(22px, 5vw, 28px)' }}>{cat?.nom} {cat?.equipe}</h2>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <div role="group" aria-label="Affichage" style={{ display: 'flex', gap: '4px', padding: '3px', border: `1px solid ${couleurCraie(colors)}`, borderRadius: forme.rayonCarte }}>
                    {[['poste', LayoutGrid, t('equipe_vue_postes', lang)], ['liste', List, t('equipe_vue_liste', lang)]].map(([v, Ico, label]) => {
                      const actif = effectifVue === v
                      return (
                        <button key={v} onClick={() => setEffectifVue(v)} aria-pressed={actif} className={actif ? CLASSE_BOUTON : CLASSE_BOUTON_SECONDAIRE}
                          style={{ ...(actif ? styleBoutonPrincipal(colors) : { ...styleBoutonSecondaire(colors), border: '1px solid transparent', color: colors.text.secondary }), minHeight: '34px', padding: '0 12px', fontSize: '13px', borderRadius: forme.rayonPastille }}>
                          <Icone icone={Ico} taille={16} />{label}
                        </button>
                      )
                    })}
                  </div>
                  <button className={CLASSE_BOUTON_SECONDAIRE} onClick={fermer} aria-label="Fermer" title="Fermer" style={{ ...styleBoutonSecondaire(colors), minHeight: '40px', padding: '0 10px' }}>
                    <Icone icone={X} seule libelle="Fermer" />
                  </button>
                </div>
              </div>
              <div aria-hidden="true" style={{ ...styleLigneCraie(colors), marginBottom: '18px' }} />

              {!catData ? (
                <p style={{ color: colors.text.secondary, textAlign: 'center', padding: '2rem' }}>{t('jexp_chargement', lang)}</p>
              ) : catData.joueurs.length === 0 ? (
                <p style={{ color: colors.text.secondary, textAlign: 'center', padding: '2rem' }}>{t('club_aucun_joueur_categorie_court', lang)}</p>
              ) : effectifVue === 'liste' ? (() => {
                const getGroupeIndex = (poste) => {
                  const idx = GROUPES_POSTE.findIndex(g => g.match(poste))
                  return idx === -1 ? GROUPES_POSTE.length : idx
                }
                const joueursTries = [...catData.joueurs].sort((a, b) => getGroupeIndex(a.poste) - getGroupeIndex(b.poste))
                const entetes = ['#', t('equipe_col_joueur', lang), t('equipe_poste', lang), t('comp_buts', lang), t('recrut_passes', lang), t('recrut_matchs', lang), t('stats_col_presence', lang), t('club_note_court', lang)]

                return (
                  <div style={{ ...styleCarte(colors), padding: 0, overflowX: 'auto' }}>
                    <table style={tab.tableau}>
                      <thead>
                        <tr>
                          {entetes.map((h, hi) => (
                            <th key={h} style={hi === 1 || hi === 2 ? tab.entete : { ...tab.enteteChiffre, textAlign: 'center' }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {joueursTries.map(j => {
                          const groupe = GROUPES_POSTE.find(g => g.match(j.poste)) || GROUPES_POSTE[GROUPES_POSTE.length - 1]
                          const centre = { ...tab.celluleChiffre, textAlign: 'center' }
                          return (
                            <tr key={j.id} onClick={() => setJoueurDetail(j.id)} style={{ cursor: 'pointer' }}>
                              <td style={{ ...centre, color: colors.text.secondary }}>{j.numero_maillot || '—'}</td>
                              <td style={{ ...tab.cellule, fontWeight: 600 }}>{j.prenom} {j.nom}</td>
                              <td style={tab.cellule}><span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', fontSize: '13px', color: colors.text.secondary }}>{marqueur(groupe.color)}{j.poste || '—'}</span></td>
                              <td style={centre}>{j.stats.buts}</td>
                              <td style={centre}>{j.stats.passes}</td>
                              <td style={centre}>{j.stats.matchsJoues}</td>
                              <td style={centre}>
                                {j.stats.tauxPresence !== null
                                  ? <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>{marqueur(j.stats.tauxPresence >= 80 ? colors.accent.success : colors.accent.orange)}{j.stats.tauxPresence}%</span>
                                  : <span style={{ color: colors.text.dim }}>—</span>}
                              </td>
                              <td style={centre}>
                                {j.stats.noteGlobale !== null ? <span>{j.stats.noteGlobale.toFixed(1)}<span style={{ color: colors.text.secondary, fontSize: '13px' }}>/10</span></span> : <span style={{ color: colors.text.dim }}>—</span>}
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                )
              })() : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                  {GROUPES_POSTE.map(groupe => {
                    const joueursGroupe = catData.joueurs.filter(j => groupe.match(j.poste))
                    if (joueursGroupe.length === 0) return null
                    return (
                      <div key={groupe.label}>
                        <Etiquette as="p" style={{ margin: '0 0 10px', display: 'flex', alignItems: 'center', gap: '8px' }}>{marqueur(groupe.color)}{groupe.label} ({joueursGroupe.length})</Etiquette>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '10px' }}>
                          {joueursGroupe.map(j => (
                            <div key={j.id} onClick={() => setJoueurDetail(j.id)} style={{ ...styleCarte(colors), boxShadow: `inset ${forme.lisere} 0 0 ${groupe.color}`, paddingLeft: '19px', cursor: 'pointer' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
                                <div aria-hidden="true" style={{ minWidth: '36px', height: '36px', borderRadius: forme.rayonPastille, background: groupe.color, display: 'flex', alignItems: 'center', justifyContent: 'center', color: texteSur(groupe.color), fontFamily: police.titre, fontWeight: 700, fontSize: '19px', flexShrink: 0 }}>
                                  {j.numero_maillot || `${j.prenom?.[0] || ''}${j.nom?.[0] || ''}`}
                                </div>
                                <div style={{ minWidth: 0 }}>
                                  <p style={{ margin: 0, fontWeight: 600, fontSize: '14px' }}>{j.prenom} {j.nom}</p>
                                  <p style={{ margin: '2px 0 0', fontSize: '12px', color: colors.text.secondary }}>{j.poste || '—'}</p>
                                </div>
                              </div>
                              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px', paddingTop: '10px', borderTop: `1px solid ${couleurCraie(colors)}` }}>
                                {[
                                  { label: t('comp_buts', lang), val: j.stats.buts },
                                  { label: t('recrut_passes', lang), val: j.stats.passes },
                                  { label: t('recrut_matchs', lang), val: j.stats.matchsJoues },
                                ].map(s => (
                                  <div key={s.label} style={{ textAlign: 'center', minWidth: 0 }}>
                                    <p style={{ ...styleChiffreHeros(colors, 24), margin: 0 }}>{s.val}</p>
                                    <Etiquette as="p" style={{ fontSize: '11px', marginTop: '2px', overflow: 'hidden', textOverflow: 'ellipsis' }}>{s.label}</Etiquette>
                                  </div>
                                ))}
                              </div>
                              <div style={{ display: 'flex', gap: '12px', marginTop: '10px', flexWrap: 'wrap', fontSize: '13px', color: colors.text.secondary, fontVariantNumeric: 'tabular-nums' }}>
                                {j.stats.tauxPresence !== null && (
                                  <span title={t('stats_col_presence', lang)} style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>{marqueur(j.stats.tauxPresence >= 80 ? colors.accent.success : colors.accent.orange)}{t('stats_col_presence', lang)} {j.stats.tauxPresence}%</span>
                                )}
                                {j.stats.pointsSeance > 0 && <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}><Icone icone={Star} taille={14} />{j.stats.pointsSeance}</span>}
                                {j.stats.noteGlobale !== null && <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}><Icone icone={ClipboardList} taille={14} />{j.stats.noteGlobale.toFixed(1)}/10</span>}
                              </div>
                              <button className={CLASSE_BOUTON_SECONDAIRE}
                                onClick={(e) => {
                                  e.stopPropagation()
                                  setJoueurDetail(j.id)
                                }}
                                style={{ ...styleBoutonSecondaire(colors), marginTop: '12px', minHeight: '36px', width: '100%', fontSize: '13px' }}
                              >
                                <Icone icone={ChartColumn} taille={16} />{t('club_data', lang)}
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        )
      })()}

      {/* Modal fiche individuelle joueur */}
      {joueurDetail && effectifModal && (() => {
        const catData = statsParCategorie[effectifModal]
        const j = catData?.joueurs.find(x => x.id === joueurDetail)
        if (!j) return null
        const s = j.stats

        const moisSet = new Set()
        catData.joueurs.forEach(jj => jj.stats.presenceMensuelle.forEach(m => moisSet.add(m.month)))
        const positionParMois = [...moisSet].sort().map(month => {
          const classement = catData.joueurs
            .map(jj => ({ id: jj.id, points: jj.stats.presenceMensuelle.find(m => m.month === month)?.points || 0 }))
            .sort((a, b) => b.points - a.points)
          const label = new Date(month + '-02').toLocaleDateString(localeOf(lang), { month: 'short', year: '2-digit' })
          return {
            month, label,
            rank: classement.findIndex(c => c.id === j.id) + 1,
            total: classement.length,
            points: classement.find(c => c.id === j.id)?.points || 0,
          }
        })

        return (
          <div onClick={() => setJoueurDetail(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.95)', zIndex: 2100, display: 'flex', alignItems: 'flex-start', justifyContent: 'center', overflowY: 'auto', padding: '20px' }}>
            <div onClick={e => e.stopPropagation()} style={{ background: colors.background.base, border: `1px solid ${colors.border.subtle}`, borderRadius: '20px', width: '100%', maxWidth: '640px', padding: '24px', margin: 'auto' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                <div>
                  <p style={{ margin: '0 0 2px', fontWeight: 800, fontSize: '16px' }}>{j.prenom} {j.nom}</p>
                  <p style={{ margin: 0, fontSize: '12px', color: colors.text.faint }}>{j.poste || '—'}{j.numero_maillot ? ` · #${j.numero_maillot}` : ''}</p>
                </div>
                {croixModaleInv('Fermer', () => setJoueurDetail(null))}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: '10px', marginBottom: '1.5rem' }}>
                <StatCard label={t('comp_buts', lang)} valeur={s.buts} />
                <StatCard label={t('club_passes_dec_emoji', lang)} valeur={s.passes} />
                <StatCard label={t('jp_matchs_joues', lang)} valeur={s.matchsJoues} />
                <StatCard label={t('club_pct_victoires', lang)} valeur={s.tauxVictoire !== null ? `${s.tauxVictoire}%` : '—'} />
                <StatCard label={t('jp_clean_sheets', lang)} valeur={s.cleanSheets} />
                <StatCard label={t('club_cartons_j_court', lang)} valeur={s.cartonsJaunes} />
                <StatCard label={t('club_cartons_r_court', lang)} valeur={s.cartonsRouges} />
                <StatCard label={t('club_presence_globale', lang)} valeur={s.tauxPresence !== null ? `${s.tauxPresence}%` : '—'} />
              </div>

              {/* Présence par mois */}
              {s.presenceMensuelle.length > 0 && (
                <div style={{ marginBottom: '1.5rem' }}>
                  <Etiquette as="p" style={{ margin: '0 0 10px' }}>{t('club_presence_par_mois', lang)}</Etiquette>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {s.presenceMensuelle.map(({ month, taux, present, total }) => {
                      const label = new Date(month + '-02').toLocaleDateString(localeOf(lang), { month: 'short', year: '2-digit' })
                      const color = taux >= 80 ? colors.accent.success : taux >= 60 ? '#f59e0b' : colors.accent.red
                      return (
                        <div key={month} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span style={{ fontSize: '11px', color: colors.text.faint, width: '44px', flexShrink: 0 }}>{label}</span>
                          <div style={{ flex: 1, height: '6px', background: colors.background.raised, borderRadius: '3px' }}>
                            <div style={{ width: `${taux}%`, height: '100%', background: color, borderRadius: '3px' }} />
                          </div>
                          <span style={{ fontSize: '11px', fontWeight: 700, color, width: '36px', textAlign: 'right', flexShrink: 0 }}>{taux}%</span>
                          <span style={{ fontSize: '10px', color: colors.text.disabled, flexShrink: 0 }}>{present}/{total}</span>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              <FicheJoueurCategorie ficheId={j.id} />
              <BlocDisciplineJoueur ficheId={j.id} />
              <EcartsInternes ficheId={j.id} lectureSeule />

              {/* Position points séance par mois */}
              {positionParMois.length > 0 && (
                <div>
                  <Etiquette as="p" style={{ margin: '0 0 10px' }}>{t('club_position_points_mois', lang)}</Etiquette>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {positionParMois.map(({ month, label, rank, total, points }) => (
                      <div key={month} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: colors.background.surface, borderRadius: '8px', padding: '8px 12px' }}>
                        <span style={{ fontSize: '11px', color: colors.text.faint }}>{label}</span>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '13px', fontWeight: 700, color: colors.text.primary }}>#{rank}/{total} {rank === 1 && <Icone icone={Trophy} taille={14} libelle="Premier" />}</span>
                        <span style={{ fontSize: '11px', color: colors.accent.amber }}>{points} {t('club_pts', lang)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )
      })()}

      {historiqueSaison && clubId && (
        <HistoriqueClub clubId={clubId} categories={categories} vue={historiqueSaison.vue}
          equipeInitiale={historiqueSaison.equipeId} onClose={() => setHistoriqueSaison(null)} />
      )}
      {activeTab === 'accueil' && <SponsorsBar clubId={clubId} sidebarWidth={240} />}
    </div>
  )
}
