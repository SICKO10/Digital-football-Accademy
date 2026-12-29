import { useState, useEffect, useRef, useLayoutEffect, Fragment } from 'react'
import { supabase } from '../../supabase'
import { useColors } from '../../lib/theme'
import { calculerClassement, meilleursDuRang, retrouverInscriptionParEquipe, calculerPalmares, couleurTerrain, PHASE_LABEL, PHASE_ORDRE } from '../../lib/tournoi'
import { saisonActuelle } from '../../lib/saison'
import PaveDateTournoi from './PaveDateTournoi'
import { PastilleTerrain, LegendeTerrains } from './PastilleTerrain'
import TournoiSponsors from './TournoiSponsors'
import { Icone } from '../identite'
import { Trophy, RefreshCw, Zap, ExternalLink, Copy, Check, ChevronDown, ChevronUp } from 'lucide-react'
import { styleCarte, styleChamp, styleEtiquette, styleBoutonPrincipal, styleBoutonSecondaire, CLASSE_BOUTON, CLASSE_BOUTON_SECONDAIRE, CLASSE_CHAMP } from '../../lib/identite'
import { police } from '../../tokens'

const IcoArrowLeft = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>
const IcoTrophy = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="8 17 12 21 16 17"/><line x1="12" y1="12" x2="12" y2="21"/><path d="M20.88 18.09A5 5 0 0018 9h-1.26A8 8 0 103 16.29"/></svg>
const IcoX = () => <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
const IcoCheck = () => <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
const IcoEdit = () => <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 3a2.85 2.83 0 114 4L7.5 20.5 2 22l1.5-5.5z"/></svg>
const IcoRefresh = () => <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M20.49 9A9 9 0 005.64 5.64L1 10m22 4l-4.64 4.36A9 9 0 013.51 15"/></svg>
const IcoShuffle = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="16 3 21 3 21 8"/><line x1="4" y1="20" x2="21" y2="3"/><polyline points="21 16 21 21 16 21"/><line x1="15" y1="15" x2="21" y2="21"/><line x1="4" y1="4" x2="9" y2="9"/></svg>
const IcoLink = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10 13a5 5 0 007.54.54l3-3a5 5 0 00-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 00-7.54-.54l-3 3a5 5 0 007.07 7.07l1.71-1.71"/></svg>

// Couleur de repère du statut (liseré, marqueur carré) : jamais utilisée en texte.
const couleurStatutTournoi = (colors, statut) => ({ preparation: colors.accent.amber, en_cours: colors.accent.success, termine: colors.text.dim }[statut] || colors.text.dim)
// Statut écrit en texte plein, précédé d'un petit carré de couleur.
const EtiquetteStatut = ({ colors, couleur, libelle }) => (
  <span style={{ ...styleEtiquette(colors), display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '11px' }}>
    <span aria-hidden="true" style={{ width: '8px', height: '8px', background: couleur, borderRadius: '2px', flexShrink: 0 }} />{libelle}
  </span>
)
// Carton jaune ou rouge dessiné (à la place des emojis).
const Carton = ({ couleur }) => <span aria-hidden="true" style={{ display: 'inline-block', width: '9px', height: '13px', borderRadius: '2px', background: couleur, flexShrink: 0 }} />
const STATUT_LABEL = { preparation: 'Préparation', en_cours: 'En cours', termine: 'Terminé' }
const LETTRES_POULE = ['A', 'B', 'C', 'D', 'E', 'F']

const VIDE_TOURNOI = {
  nom: '', date: '', lieu: '', categorie_age: '',
  nb_terrains: 2, duree_match: 15, pause_minutes: 5,
  heure_debut: '09:00', nb_equipes_poule: 4,
  heure_fin: '18:00', pause_midi_debut: '12:00', pause_midi_duree: 90,
  prix_inscription_equipe: '', nb_equipes_prevues: 8, nb_equipes_payantes: 7,
  qualifies_par_poule: 2, qualifies_meilleurs_troisiemes: 0, cout_organisation: '',
}
const VIDE_EQUIPE = { nom: '', club: '', poule: 'A', est_hote: false }

// Pause déjeuner facultative : une durée de 0 signifie « pas de pause » (les
// matchs s'enchaînent). NULL (tournois créés avant la colonne) garde l'ancien
// défaut de 1h30 — d'où `?? 90` et non `|| 90`, qui transformerait 0 en 90.
const DUREE_PAUSE_MIDI_DEFAUT = 90
const DUREES_PAUSE_MIDI = [60, 75, 90, 105, 120]
const dureePauseMidi = (t) => {
  const d = Number(t?.pause_midi_duree ?? DUREE_PAUSE_MIDI_DEFAUT)
  return Number.isFinite(d) ? Math.max(0, d) : DUREE_PAUSE_MIDI_DEFAUT
}
const libelleDuree = (m) => `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}`

const genererCode = () => Math.random().toString(36).substring(2, 8).toUpperCase()

// Round-robin par poule + affectation aux terrains par ordre de libération —
// contrairement à une version naïve qui ne suit que l'occupation des
// terrains, on suit AUSSI la prochaine disponibilité de chaque équipe : une
// équipe ne peut pas être programmée sur deux terrains en même temps. Quand
// aucun match en attente n'a ses deux équipes libres sur le terrain qui vient
// de se libérer, on avance ce terrain jusqu'à la prochaine équipe disponible
// plutôt que de forcer un match en conflit.
const timeToMin = (t) => {
  if (!t) return null
  const [h, m] = t.split(':').map(Number)
  return h * 60 + m
}
const minToTime = (t) => `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`

// Rounds d'une poule en round-robin par la méthode du cercle : n-1 rounds
// pour n équipes (n pair, un "bye" ajouté sinon), chaque équipe joue
// exactement une fois par round. Contrairement à une simple liste de paires
// i<j, ça donne une vraie structure "round 1, round 2…" qu'on peut entrelacer
// entre poules ci-dessous — sans ça, la file de matchs contenait toute la
// poule A d'abord, puis B, puis C : la poule A occupait les premiers
// créneaux/terrains disponibles et les autres ne démarraient vraiment
// qu'une fois la poule A bien avancée, au lieu de progresser en parallèle.
function genererRoundsPoule(equipes) {
  const teams = [...equipes]
  if (teams.length % 2 !== 0) teams.push(null)
  const rounds = []
  for (let r = 0; r < teams.length - 1; r++) {
    const round = []
    for (let i = 0; i < teams.length / 2; i++) {
      const a = teams[i], b = teams[teams.length - 1 - i]
      if (a && b) round.push({ equipe_a: a, equipe_b: b })
    }
    rounds.push(round)
    teams.splice(1, 0, teams.pop())
  }
  return rounds
}

function genererPlanning(equipes, nbTerrains, dureeMatch, pauseMinutes, heureDebut = '09:00', heureFin = null, pauseMidiDebut = '12:00', pauseMidiDuree = 90) {
  const poules = {}
  equipes.forEach(e => { (poules[e.poule] ||= []).push(e) })

  const roundsParPoule = {}
  Object.entries(poules).forEach(([poule, eqs]) => {
    roundsParPoule[poule] = genererRoundsPoule(eqs).map(round => round.map(m => ({ ...m, poule, phase: 'poule' })))
  })

  // Entrelacement : round 1 de toutes les poules, puis round 2 de toutes les
  // poules, etc. — la file `restants` alterne donc naturellement entre
  // poules au lieu de les traiter en blocs séparés.
  const maxRounds = Math.max(0, ...Object.values(roundsParPoule).map(r => r.length))
  const restants = []
  for (let r = 0; r < maxRounds; r++) {
    Object.keys(roundsParPoule).sort().forEach(poule => {
      const round = roundsParPoule[poule][r]
      if (round) restants.push(...round)
    })
  }

  const debutJournee = timeToMin(heureDebut)
  const finJournee = heureFin ? timeToMin(heureFin) : null
  const midiDebut = timeToMin(pauseMidiDebut)
  const midiFin = midiDebut + pauseMidiDuree

  // Décale un horaire après la pause méridienne s'il tombe dedans ou si le
  // match empièterait sur son début — appliqué à chaque fois qu'un terrain
  // (ou une équipe) se libère, pour que la pause soit bloquée sur tous les
  // terrains en même temps plutôt que gérée équipe par équipe.
  const eviterPauseMidi = (t) => {
    if (pauseMidiDuree <= 0) return t // pas de pause déjeuner
    if (t >= midiDebut && t < midiFin) return midiFin
    if (t < midiDebut && t + dureeMatch > midiDebut) return midiFin
    return t
  }

  const terrainLibreA = Array(nbTerrains).fill(debutJournee).map(eviterPauseMidi)
  const equipeLibreA = {}
  equipes.forEach(e => { equipeLibreA[e.id] = debutJournee })

  const matchs = []
  const nonPlanifies = []
  let garde = restants.length * nbTerrains + 200 // filet de sécurité anti boucle infinie
  while (restants.length > 0 && garde-- > 0) {
    const terrainIdx = terrainLibreA.indexOf(Math.min(...terrainLibreA))
    const dispoTerrain = terrainLibreA[terrainIdx]

    if (finJournee && dispoTerrain + dureeMatch > finJournee) {
      nonPlanifies.push(...restants.splice(0))
      break
    }

    // Parmi les matchs jouables maintenant (aucune des deux équipes encore
    // sur un autre terrain), on note chacun 0/1/2 selon qu'une équipe vient
    // juste de terminer (enchaînement direct, à éviter) — et on prend
    // toujours le score le plus bas plutôt que le premier match jouable
    // trouvé, pour ne forcer un enchaînement que si vraiment aucune équipe
    // n'a eu le temps de souffler.
    let meilleurIdx = -1
    let meilleurScore = Infinity
    restants.forEach((mt, idx) => {
      const aLibre = equipeLibreA[mt.equipe_a.id]
      const bLibre = equipeLibreA[mt.equipe_b.id]
      if (aLibre > dispoTerrain || bLibre > dispoTerrain) return
      const score = (aLibre === dispoTerrain ? 1 : 0) + (bLibre === dispoTerrain ? 1 : 0)
      if (score < meilleurScore) { meilleurScore = score; meilleurIdx = idx }
    })

    if (meilleurIdx === -1) {
      const prochaine = Math.min(...restants.flatMap(mt => [equipeLibreA[mt.equipe_a.id], equipeLibreA[mt.equipe_b.id]]))
      terrainLibreA[terrainIdx] = eviterPauseMidi(Math.max(dispoTerrain + 1, prochaine))
      continue
    }
    const match = restants.splice(meilleurIdx, 1)[0]
    const debut = dispoTerrain
    matchs.push({ ...match, terrain: terrainIdx + 1, heure_debut: minToTime(debut) })
    const finMatch = debut + dureeMatch
    const finTerrain = eviterPauseMidi(finMatch + pauseMinutes)
    terrainLibreA[terrainIdx] = finTerrain
    equipeLibreA[match.equipe_a.id] = finMatch
    equipeLibreA[match.equipe_b.id] = finMatch
  }
  return { planifies: matchs, nonPlanifies }
}

// Libellés courts des formats pour les cartes de la liste (même valeurs que le sélecteur des réglages).
const FORMAT_COURT = { poules: 'Poules', poules_elimination: 'Poules + élimination', poules_minichampionnat: 'Poules + mini-championnat', elimination: 'Élimination directe' }
const NB_PASSES_VISIBLES = 3

// `onVueChange` prévient le parent quand on quitte ou retrouve la liste (le bandeau de la page
// ne s'affiche que sur la liste). `demandeCreation` : le parent l'incrémente pour ouvrir la création.
export default function TournoiOrganise({ clubId, userId, readOnly = false, onVueChange, demandeCreation = 0, onNombre }) {
  const colors = useColors()
  const [vue, setVue] = useState('liste')
  const [tournois, setTournois] = useState([])
  const [tournoi, setTournoi] = useState(null)
  const [onglet, setOnglet] = useState('equipes')
  const [equipes, setEquipes] = useState([])
  const [matchs, setMatchs] = useState([])
  const [loading, setLoading] = useState(false)
  const [form, setForm] = useState(VIDE_TOURNOI)
  const [duplication, setDuplication] = useState(null) // { source, nom, date, erreur, enCours }
  const [nouvelleEquipe, setNouvelleEquipe] = useState(VIDE_EQUIPE)
  const [scoreEdit, setScoreEdit] = useState({})
  const [lienCopie, setLienCopie] = useState(false)
  const [reglagesForm, setReglagesForm] = useState(VIDE_TOURNOI)
  const [reglagesSaving, setReglagesSaving] = useState(false)
  const [buteurs, setButeurs] = useState([])
  const [buteurForm, setButeurForm] = useState({}) // matchId -> { prenom, nom, numero, equipe_id, nb_buts }
  const [matchExpande, setMatchExpande] = useState(null)
  const [inscriptions, setInscriptions] = useState([])
  const [lienInscriptionCopie, setLienInscriptionCopie] = useState(false)
  const [inscritsParTournoi, setInscritsParTournoi] = useState({}) // id du tournoi -> { validee, en_attente }
  const [lienCarteCopie, setLienCarteCopie] = useState(null) // id du tournoi dont le lien vient d'être copié
  const [passesOuverts, setPassesOuverts] = useState(false)

  // ── Tutoriel interactif (première ouverture d'un tournoi) ──────────────
  // Même mécanique que le spotlight de Tactipad.jsx (tourRefs + getBoundingClientRect
  // sur les vrais boutons, pas un carrousel séparé) — se déclenche seul à la
  // première ouverture d'un tournoi (localStorage par utilisateur), rejouable
  // ensuite via le bouton "?" à côté du titre. -1 = fermé. Pas de i18n ici :
  // ce fichier est entièrement en français en dur, contrairement à Tactipad.
  const TOUR_STEPS = [
    { ref: 'equipes', titre: 'Équipes', texte: "Ajoute les équipes participantes avec leur poule. Le bouton \"Tirage au sort\" les répartit automatiquement une fois toutes saisies." },
    { ref: 'planning', titre: 'Planning', texte: "Une fois les équipes réparties, génère en un clic tous les matchs de poule sans conflit de terrain ni d'horaire — modifiable ensuite match par match." },
    { ref: 'resultats', titre: 'Résultats', texte: "Saisis le score de chaque match (même 0-0 compte), avec les cartons en option pour le départage fair-play. Le bouton \"Générer\" en haut lance la phase finale." },
    { ref: 'classement', titre: 'Classement', texte: 'Se met à jour automatiquement à chaque score saisi : points, différence de buts, buts marqués, fair-play, buts encaissés.' },
    { ref: 'buteurs', titre: 'Buteurs', texte: "Ajoute les buteurs sous chaque match terminé (dans l'onglet Résultats) pour faire vivre le classement des buteurs ici." },
    { ref: 'inscriptions', titre: 'Inscriptions', texte: 'Les équipes qui s\'inscrivent via ton lien public apparaissent ici — valide ou refuse chaque demande, avec le détail des joueurs.' },
    { ref: 'palmares', titre: 'Palmarès', texte: "Résultat des votes fair-play / meilleur joueur / meilleur gardien envoyés par email aux équipes inscrites une fois validées." },
    ...(!readOnly ? [{ ref: 'reglages', titre: 'Réglages', texte: 'Format du tournoi, horaires, pause déjeuner, et nombre de qualifiés pour la phase finale.' }] : []),
  ]
  const tourKey = `tournoi_tour_vu_${userId || 'anon'}`
  const [tourEtape, setTourEtape] = useState(-1)
  const [tourRect, setTourRect] = useState(null)
  const tourRefs = useRef({})
  const fermerTour = () => { setTourEtape(-1); try { localStorage.setItem(tourKey, '1') } catch { /* navigation privée... tant pis, le tour réapparaîtra */ } }
  useLayoutEffect(() => {
    if (tourEtape < 0) { setTourRect(null); return }
    const recalc = () => {
      const el = tourRefs.current[TOUR_STEPS[tourEtape]?.ref]
      setTourRect(el ? el.getBoundingClientRect() : null)
    }
    recalc()
    window.addEventListener('resize', recalc)
    window.addEventListener('scroll', recalc, true)
    return () => { window.removeEventListener('resize', recalc); window.removeEventListener('scroll', recalc, true) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tourEtape])

  useEffect(() => { if (clubId) chargerTournois() }, [clubId])
  useEffect(() => { onVueChange?.(vue) }, [vue]) // eslint-disable-line react-hooks/exhaustive-deps
  const demandeInitiale = useRef(demandeCreation) // une demande déjà faite avant l'affichage ne rouvre pas la création
  useEffect(() => { if (demandeCreation !== demandeInitiale.current && !readOnly) { demandeInitiale.current = demandeCreation; ouvrirCreation() } }, [demandeCreation]) // eslint-disable-line react-hooks/exhaustive-deps

  async function chargerTournois() {
    const { data } = await supabase.from('tournois_organises').select('*').eq('club_id', clubId).order('date', { ascending: false })
    setTournois(data || [])
    onNombre?.((data || []).length)
    // Inscriptions reçues, pour la jauge des cartes (lecture seule, une requête pour tous les tournois).
    const ids = (data || []).map(t => t.id)
    if (!ids.length) { setInscritsParTournoi({}); return }
    const { data: ins } = await supabase.from('tournois_inscriptions').select('tournoi_id, statut').in('tournoi_id', ids)
    const compte = {}
    ;(ins || []).forEach(i => {
      const c = compte[i.tournoi_id] || (compte[i.tournoi_id] = { validee: 0, en_attente: 0 })
      if (i.statut === 'validee') c.validee++
      else if (i.statut === 'en_attente') c.en_attente++
    })
    setInscritsParTournoi(compte)
  }

  async function chargerDetail(t) {
    setTournoi(t); setVue('detail'); setOnglet('equipes')
    let tourVu = false
    try { tourVu = localStorage.getItem(tourKey) === '1' } catch { /* navigation privée... */ }
    if (!tourVu) setTimeout(() => setTourEtape(0), 400)
    setReglagesForm({
      heure_debut: t.heure_debut || '09:00', nb_terrains: t.nb_terrains || 2, nb_equipes_poule: t.nb_equipes_poule || 4,
      duree_match: t.duree_match || 15, pause_minutes: t.pause_minutes || 5,
      heure_fin: t.heure_fin || '18:00', pause_midi_debut: t.pause_midi_debut || '12:00', pause_midi_duree: dureePauseMidi(t),
      prix_inscription_equipe: t.prix_inscription_equipe || '', nb_equipes_prevues: t.nb_equipes_prevues || 8, nb_equipes_payantes: t.nb_equipes_payantes ?? Math.max(0, (t.nb_equipes_prevues || 8) - 1),
      qualifies_par_poule: t.qualifies_par_poule || 2, qualifies_meilleurs_troisiemes: t.qualifies_meilleurs_troisiemes || 0, cout_organisation: t.cout_organisation || '',
    })
    const [{ data: eqs }, { data: mts }, { data: buts }, { data: insc }] = await Promise.all([
      supabase.from('tournois_equipes').select('*').eq('tournoi_id', t.id).order('poule'),
      supabase.from('tournois_matchs_organises').select('*').eq('tournoi_id', t.id).order('heure_debut'),
      supabase.from('tournois_buteurs').select('*').eq('tournoi_id', t.id),
      supabase.from('tournois_inscriptions').select('*, tournois_inscriptions_joueurs(*)').eq('tournoi_id', t.id).order('created_at'),
    ])
    setEquipes(eqs || []); setMatchs(mts || []); setButeurs(buts || []); setInscriptions(insc || [])
  }

  async function ajouterButeur(matchId) {
    const f = buteurForm[matchId]
    if (!f?.nom?.trim() || !f?.equipe_id) return
    const { data, error } = await supabase.from('tournois_buteurs').insert({
      match_id: matchId, tournoi_id: tournoi.id, equipe_id: f.equipe_id,
      nom_joueur: f.nom.trim(), prenom_joueur: f.prenom?.trim() || '',
      numero_maillot: f.numero ? parseInt(f.numero) : null, nb_buts: parseInt(f.nb_buts) || 1,
    }).select().single()
    if (error) { alert(error.message); return }
    setButeurs(p => [...p, data])
    setButeurForm(p => ({ ...p, [matchId]: { prenom: '', nom: '', numero: '', equipe_id: f.equipe_id, nb_buts: 1 } }))
  }

  async function supprimerButeur(id) {
    await supabase.from('tournois_buteurs').delete().eq('id', id)
    setButeurs(p => p.filter(b => b.id !== id))
  }

  function ouvrirCreation() { setForm(VIDE_TOURNOI); setVue('creation') }

  // Recette prévisionnelle liée au tournoi (prix/équipe × équipes attendues)
  // — même logique de sync que côté Phase 1 (TournoiClub.jsx) : une entrée
  // budget_club retrouvée/mise à jour via source_type/source_id plutôt que
  // dupliquée à chaque modification, supprimée si le prix repasse à 0.
  async function syncBudgetRecette(tournoiId, nom, prixEquipe, nbEquipes, date) {
    const { data: existant } = await supabase.from('budget_club').select('id')
      .eq('source_type', 'tournoi_organise').eq('source_id', tournoiId).maybeSingle()
    const montant = (Number(prixEquipe) || 0) * (Number(nbEquipes) || 0)
    let error = null
    if (montant > 0) {
      const champs = { libelle: `Inscriptions tournoi — ${nom}`, montant, date: date || new Date().toISOString().split('T')[0] }
      if (existant) ({ error } = await supabase.from('budget_club').update(champs).eq('id', existant.id))
      else ({ error } = await supabase.from('budget_club').insert({ ...champs, club_id: clubId, type: 'recette', categorie: 'Tournoi', source_type: 'tournoi_organise', source_id: tournoiId }))
    } else if (existant) {
      ({ error } = await supabase.from('budget_club').delete().eq('id', existant.id))
    }
    if (error) alert('Budget non synchronisé (recette inscriptions) : ' + error.message)
  }

  // Coût d'organisation (terrain, arbitrage, récompenses…) — même logique de
  // sync que la recette d'inscriptions, mais côté dépense et avec un
  // source_type distinct ('tournoi_organise_cout' vs 'tournoi_organise') pour
  // ne pas confondre les deux entrées budget_club liées au même tournoi.
  async function syncBudgetCout(tournoiId, nom, montant, date) {
    const { data: existant } = await supabase.from('budget_club').select('id')
      .eq('source_type', 'tournoi_organise_cout').eq('source_id', tournoiId).maybeSingle()
    const m = Number(montant) || 0
    let error = null
    if (m > 0) {
      const champs = { libelle: `Organisation tournoi — ${nom}`, montant: m, date: date || new Date().toISOString().split('T')[0] }
      if (existant) ({ error } = await supabase.from('budget_club').update(champs).eq('id', existant.id))
      else ({ error } = await supabase.from('budget_club').insert({ ...champs, club_id: clubId, type: 'depense', categorie: 'Tournoi', source_type: 'tournoi_organise_cout', source_id: tournoiId }))
    } else if (existant) {
      ({ error } = await supabase.from('budget_club').delete().eq('id', existant.id))
    }
    if (error) alert('Budget non synchronisé (coût organisation) : ' + error.message)
  }

  async function sauvegarderReglages() {
    setReglagesSaving(true)
    const { data, error } = await supabase.from('tournois_organises').update(reglagesForm).eq('id', tournoi.id).select().single()
    setReglagesSaving(false)
    if (!error && data) {
      setTournoi(data)
      await syncBudgetRecette(data.id, data.nom, data.prix_inscription_equipe, data.nb_equipes_payantes, data.date)
      await syncBudgetCout(data.id, data.nom, data.cout_organisation, data.date)
    }
  }

  async function creerTournoi() {
    if (!form.nom.trim()) return
    setLoading(true)
    const payload = {
      ...form,
      prix_inscription_equipe: form.prix_inscription_equipe === '' ? 0 : Number(form.prix_inscription_equipe),
      cout_organisation: form.cout_organisation === '' ? 0 : Number(form.cout_organisation),
    }
    const { data, error } = await supabase.from('tournois_organises').insert({
      ...payload, club_id: clubId, educateur_id: userId || null, code_public: genererCode(),
    }).select().single()
    if (!error && data) {
      if (payload.prix_inscription_equipe > 0) await syncBudgetRecette(data.id, data.nom, data.prix_inscription_equipe, data.nb_equipes_payantes, data.date)
      if (payload.cout_organisation > 0) await syncBudgetCout(data.id, data.nom, data.cout_organisation, data.date)
    }
    setLoading(false)
    if (!error && data) { await chargerTournois(); await chargerDetail(data) }
  }

  // Duplique les réglages d'un tournoi (format, terrains, horaires, règlement,
  // tarifs…) sous un nouveau nom / une nouvelle date, avec un nouveau code
  // public. Jamais les équipes, matchs, résultats, buteurs ni votes.
  async function dupliquerTournoi() {
    const { source, nom, date } = duplication
    if (!nom.trim()) return setDuplication(d => ({ ...d, erreur: 'Indique un nom.' }))
    setDuplication(d => ({ ...d, enCours: true, erreur: '' }))
    const { data: original, error: e1 } = await supabase.from('tournois_organises').select('*').eq('id', source.id).single()
    if (e1) return setDuplication(d => ({ ...d, enCours: false, erreur: e1.message }))
    const { id: _id, created_at: _cree, code_public: _code, statut: _statut, ...reglages } = original
    const { data, error } = await supabase.from('tournois_organises').insert({
      ...reglages, nom: nom.trim(), date: date || null, statut: 'preparation',
      code_public: genererCode(), club_id: clubId, educateur_id: userId || null,
    }).select().single()
    if (error) return setDuplication(d => ({ ...d, enCours: false, erreur: error.message }))
    if (Number(data.prix_inscription_equipe) > 0) await syncBudgetRecette(data.id, data.nom, data.prix_inscription_equipe, data.nb_equipes_payantes, data.date)
    if (Number(data.cout_organisation) > 0) await syncBudgetCout(data.id, data.nom, data.cout_organisation, data.date)
    setDuplication(null)
    await chargerTournois()
  }

  async function supprimerTournoi(id) {
    if (!confirm('Supprimer ce tournoi ? Cette action est définitive.')) return
    await supabase.from('budget_club').delete().eq('source_type', 'tournoi_organise').eq('source_id', id)
    await supabase.from('budget_club').delete().eq('source_type', 'tournoi_organise_cout').eq('source_id', id)
    await supabase.from('tournois_organises').delete().eq('id', id)
    chargerTournois()
  }

  // Poule suggérée par défaut pour la prochaine équipe : remplit la poule A
  // jusqu'à nb_equipes_poule, puis B, etc. — purement une aide à la saisie,
  // reste modifiable dans le select.
  const pouleSuggeree = () => {
    const cible = tournoi?.nb_equipes_poule || 4
    for (const lettre of LETTRES_POULE) {
      if (equipes.filter(e => e.poule === lettre).length < cible) return lettre
    }
    return 'A'
  }

  async function ajouterEquipe() {
    if (!nouvelleEquipe.nom.trim()) return
    const { data } = await supabase.from('tournois_equipes').insert({ tournoi_id: tournoi.id, ...nouvelleEquipe }).select().single()
    if (data) { setEquipes(p => [...p, data]); setNouvelleEquipe({ ...VIDE_EQUIPE, poule: pouleSuggeree() }) }
  }

  async function supprimerEquipe(id) {
    await supabase.from('tournois_equipes').delete().eq('id', id)
    setEquipes(p => p.filter(e => e.id !== id))
  }

  async function genererPlanningAuto() {
    if (matchs.length > 0 && !confirm('Effacer le planning existant et le régénérer ?')) return
    await supabase.from('tournois_matchs_organises').delete().eq('tournoi_id', tournoi.id)
    const { planifies, nonPlanifies } = genererPlanning(
      equipes, tournoi.nb_terrains, tournoi.duree_match, tournoi.pause_minutes,
      tournoi.heure_debut || '09:00', tournoi.heure_fin || null,
      tournoi.pause_midi_debut || '12:00', dureePauseMidi(tournoi),
    )
    const { data } = await supabase.from('tournois_matchs_organises').insert(
      planifies.map(mt => ({ tournoi_id: tournoi.id, equipe_a_id: mt.equipe_a.id, equipe_b_id: mt.equipe_b.id, terrain: mt.terrain, heure_debut: mt.heure_debut, phase: mt.phase, poule: mt.poule, statut: 'a_jouer' }))
    ).select()
    setMatchs(data || [])
    if (tournoi.statut === 'preparation') {
      await supabase.from('tournois_organises').update({ statut: 'en_cours' }).eq('id', tournoi.id)
      setTournoi(t => ({ ...t, statut: 'en_cours' }))
    }
    setOnglet('planning')
    if (nonPlanifies.length > 0) {
      alert(`${nonPlanifies.length} match${nonPlanifies.length > 1 ? 's' : ''} n'ont pas pu être placés avant ${tournoi.heure_fin}. Augmente le nombre de terrains ou avance l'heure de début.`)
    }
  }

  async function saisirScore(matchId) {
    const s = scoreEdit[matchId]
    if (s?.a === undefined || s?.b === undefined || s.a === '' || s.b === '') return
    const mt = matchs.find(m => m.id === matchId)
    const cartons = {
      cartons_jaunes_a: s.cja !== undefined ? +s.cja || 0 : (mt?.cartons_jaunes_a || 0),
      cartons_jaunes_b: s.cjb !== undefined ? +s.cjb || 0 : (mt?.cartons_jaunes_b || 0),
      cartons_rouges_a: s.cra !== undefined ? +s.cra || 0 : (mt?.cartons_rouges_a || 0),
      cartons_rouges_b: s.crb !== undefined ? +s.crb || 0 : (mt?.cartons_rouges_b || 0),
    }
    const { data, error } = await supabase.from('tournois_matchs_organises').update({ score_a: +s.a, score_b: +s.b, statut: 'termine', ...cartons }).eq('id', matchId).select().single()
    // Sans ce check, un échec (RLS, colonne manquante...) était totalement
    // silencieux : le bouton ✓ semblait "ne rien faire" sans aucune trace,
    // aussi bien pour l'utilisateur que pour nous en debug.
    if (error) { console.error('saisirScore error:', error); alert('Erreur en enregistrant le score : ' + error.message); return }
    if (data) {
      setMatchs(p => p.map(mt => (mt.id === matchId ? data : mt)))
      if (data.phase === 'finale' && data.score_a !== data.score_b) attribuerBadgesFinale(data)
    }
    setScoreEdit(p => { const n = { ...p }; delete n[matchId]; return n })
  }

  // Badges de palmarès (Phase F, joueur_badges) une fois la finale jouée —
  // attribution best-effort côté client, ne bloque jamais la saisie du
  // score. Idempotent : vérifie l'absence du badge avant chaque insert, pour
  // qu'une correction de score ne duplique pas les badges déjà attribués.
  async function attribuerBadgesFinale(matchFinale) {
    const saison = saisonActuelle()

    const gagnantId = matchFinale.score_a > matchFinale.score_b ? matchFinale.equipe_a_id : matchFinale.equipe_b_id
    const inscriptionGagnante = retrouverInscriptionParEquipe(inscriptions, getEquipe(gagnantId))

    const { data: votes } = await supabase.from('tournois_votes').select('vote_fairplay_equipe_id').eq('tournoi_id', tournoi.id)
    const compteFairplay = {}
    ;(votes || []).forEach(v => { if (v.vote_fairplay_equipe_id) compteFairplay[v.vote_fairplay_equipe_id] = (compteFairplay[v.vote_fairplay_equipe_id] || 0) + 1 })
    const topFairplayId = Object.entries(compteFairplay).sort(([, a], [, b]) => b - a)[0]?.[0]
    const inscriptionFairplay = topFairplayId ? retrouverInscriptionParEquipe(inscriptions, getEquipe(topFairplayId)) : null

    const attribuerPourEquipe = async (inscription, badgeInfo) => {
      if (!inscription) return
      const { data: comptes } = await supabase.from('tournois_joueurs_comptes').select('user_id').eq('inscription_id', inscription.id).not('user_id', 'is', null)
      for (const compte of comptes || []) {
        const { data: existants } = await supabase.from('joueur_badges').select('id').eq('joueur_id', compte.user_id).eq('source_id', tournoi.id).eq('type', badgeInfo.type)
        if (existants && existants.length > 0) continue
        const { error: badgeErr } = await supabase.from('joueur_badges').insert({ joueur_id: compte.user_id, saison, source_type: 'tournoi', source_id: tournoi.id, ...badgeInfo })
        if (badgeErr) console.error('attribuerBadgesFinale error:', badgeErr)
      }
    }

    if (inscriptionGagnante) {
      await attribuerPourEquipe(inscriptionGagnante, {
        type: 'tournoi_victoire', label: `Vainqueur — ${tournoi.nom}`,
        sous_label: `${inscriptionGagnante.nom_club}${tournoi.categorie_age ? ` · ${tournoi.categorie_age}` : ''}`,
        competition: tournoi.nom, couleur: '#f59e0b', icone: '🏆',
      })
    }
    if (inscriptionFairplay) {
      await attribuerPourEquipe(inscriptionFairplay, {
        type: 'fair_play', label: `Équipe fair-play — ${tournoi.nom}`,
        sous_label: inscriptionFairplay.nom_club,
        competition: tournoi.nom, couleur: '#10b981', icone: '🤝',
      })
    }
  }

  // Ligne de saisie/affichage de score — partagée entre les matchs de poule
  // et les matchs à élimination directe (même comportement, juste des
  // groupements différents en amont).
  function ligneMatch(mt) {
    const ea = getEquipe(mt.equipe_a_id), eb = getEquipe(mt.equipe_b_id), edit = scoreEdit[mt.id]
    const enEdition = mt.statut !== 'termine' || edit !== undefined
    const carton = (equipe, champ, valeur) => (
      <input type="number" min="0" title={`Cartons ${champ === 'j' ? 'jaunes' : 'rouges'} — ${equipe === 'a' ? ea?.nom : eb?.nom}`}
        className={CLASSE_CHAMP} style={{ ...st.input, width: '30px', padding: '3px', textAlign: 'center', fontSize: '11px' }}
        value={valeur}
        onChange={e => setScoreEdit(p => ({ ...p, [mt.id]: { ...(p[mt.id] || {}), [`c${champ}${equipe}`]: e.target.value } }))} />
    )
    return (
      <div key={mt.id} style={{ padding: '12px 0', borderBottom: `1px solid ${colors.border.faint}` }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        <span style={{ color: colors.text.disabled, fontSize: '12px', minWidth: '42px' }}>{mt.heure_debut?.slice(0, 5)}</span>
        <span style={{ color: colors.text.primary, fontWeight: 600, flex: 1, textAlign: 'right', fontSize: '13px' }}>{ea?.nom || '?'}</span>
        {!enEdition ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontWeight: 700, color: colors.text.primary, minWidth: '50px', textAlign: 'center' }}>{mt.score_a} - {mt.score_b}</span>
            {!readOnly && <button onClick={() => setScoreEdit(p => ({ ...p, [mt.id]: { a: mt.score_a, b: mt.score_b, cja: mt.cartons_jaunes_a || 0, cjb: mt.cartons_jaunes_b || 0, cra: mt.cartons_rouges_a || 0, crb: mt.cartons_rouges_b || 0 } }))} title="Modifier le score" aria-label="Modifier le score" style={st.iconBtn(colors.text.dim)}><IcoEdit /></button>}
          </div>
        ) : readOnly ? (
          <span style={{ background: colors.accent.amber + '20', color: colors.accent.amber, borderRadius: '4px', padding: '2px 10px', fontSize: '11px', fontWeight: 700 }}>À jouer</span>
        ) : (() => {
          const aVide = edit?.a === undefined || edit?.a === ''
          const bVide = edit?.b === undefined || edit?.b === ''
          const pret = !aVide && !bVide
          return (
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <input type="number" min="0" className={CLASSE_CHAMP} style={{ ...st.input, width: '50px', padding: '6px', textAlign: 'center', border: `1px solid ${aVide ? colors.accent.amber + '80' : colors.border.strong}` }} placeholder="?" value={edit?.a ?? ''}
                onChange={e => setScoreEdit(p => ({ ...p, [mt.id]: { ...(p[mt.id] || {}), a: e.target.value } }))} />
              <span style={{ color: colors.text.disabled }}>-</span>
              <input type="number" min="0" className={CLASSE_CHAMP} style={{ ...st.input, width: '50px', padding: '6px', textAlign: 'center', border: `1px solid ${bVide ? colors.accent.amber + '80' : colors.border.strong}` }} placeholder="?" value={edit?.b ?? ''}
                onChange={e => setScoreEdit(p => ({ ...p, [mt.id]: { ...(p[mt.id] || {}), b: e.target.value } }))} />
              <button onClick={() => saisirScore(mt.id)} disabled={!pret} title={pret ? 'Valider le score' : 'Saisis les deux scores (même 0) pour valider'} aria-label="Valider le score"
                style={{ ...st.iconBtn(colors.accent.success), opacity: pret ? 1 : 0.35, cursor: pret ? 'pointer' : 'not-allowed' }}>
                <IcoCheck />
              </button>
            </div>
          )
        })()}
        <span style={{ color: colors.text.primary, fontWeight: 600, flex: 1, fontSize: '13px' }}>{eb?.nom || '?'}</span>
      </div>
      {enEdition && !readOnly && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', marginTop: '8px', fontSize: '11px', color: colors.text.dim }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: '3px' }}>
            <Carton couleur={colors.accent.amber} /> {carton('a', 'j', edit?.cja ?? (mt.cartons_jaunes_a || 0))} <Carton couleur={colors.accent.red} /> {carton('a', 'r', edit?.cra ?? (mt.cartons_rouges_a || 0))}
          </span>
          <span style={{ color: colors.text.disabled }}>cartons</span>
          <span style={{ display: 'flex', alignItems: 'center', gap: '3px' }}>
            <Carton couleur={colors.accent.amber} /> {carton('b', 'j', edit?.cjb ?? (mt.cartons_jaunes_b || 0))} <Carton couleur={colors.accent.red} /> {carton('b', 'r', edit?.crb ?? (mt.cartons_rouges_b || 0))}
          </span>
        </div>
      )}
      {mt.statut === 'termine' && (() => {
        const buteursMatch = buteurs.filter(b => b.match_id === mt.id)
        const f = buteurForm[mt.id] || {}
        return (
          <div style={{ marginTop: '6px' }}>
            <div onClick={() => setMatchExpande(matchExpande === mt.id ? null : mt.id)}
              style={{ cursor: 'pointer', color: colors.text.dim, fontSize: '12px', padding: '4px 0', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span>{buteursMatch.length} buteur{buteursMatch.length !== 1 ? 's' : ''}</span>
              <span>{matchExpande === mt.id ? '▴' : '▾'}</span>
            </div>
            {matchExpande === mt.id && (
              <div style={{ background: colors.background.raised, borderRadius: '6px', padding: '12px', marginTop: '4px' }}>
                {buteursMatch.map(b => {
                  const eq = getEquipe(b.equipe_id)
                  return (
                    <div key={b.id} style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '6px 0', borderBottom: `1px solid ${colors.border.faint}`, fontSize: '13px' }}>
                      {b.numero_maillot != null && <span style={{ color: colors.text.disabled, fontSize: '11px', minWidth: '26px' }}>#{b.numero_maillot}</span>}
                      <span style={{ color: colors.text.primary, fontWeight: 600 }}>{b.prenom_joueur} {b.nom_joueur}</span>
                      {b.nb_buts > 1 && <span style={{ color: colors.accent.amber, fontSize: '12px', fontWeight: 700 }}>×{b.nb_buts}</span>}
                      <span style={{ color: colors.text.disabled, fontSize: '12px' }}>{eq?.nom}</span>
                      {!readOnly && <button onClick={() => supprimerButeur(b.id)} title="Retirer ce buteur" aria-label="Retirer ce buteur" style={{ ...st.iconBtn(colors.accent.red), width: '20px', height: '20px', marginLeft: 'auto' }}><IcoX /></button>}
                    </div>
                  )
                })}
                {!readOnly && (
                  <div style={{ display: 'flex', gap: '6px', marginTop: '10px', flexWrap: 'wrap' }}>
                    <input className={CLASSE_CHAMP} style={{ ...st.input, flex: 1, minWidth: '80px', padding: '6px 8px', fontSize: '12px' }} placeholder="Prénom"
                      value={f.prenom || ''} onChange={e => setButeurForm(p => ({ ...p, [mt.id]: { ...f, prenom: e.target.value } }))} />
                    <input className={CLASSE_CHAMP} style={{ ...st.input, flex: 1, minWidth: '80px', padding: '6px 8px', fontSize: '12px' }} placeholder="Nom *"
                      value={f.nom || ''} onChange={e => setButeurForm(p => ({ ...p, [mt.id]: { ...f, nom: e.target.value } }))} />
                    <input type="number" min="1" className={CLASSE_CHAMP} style={{ ...st.input, width: '54px', padding: '6px 8px', fontSize: '12px', textAlign: 'center' }} placeholder="#"
                      value={f.numero || ''} onChange={e => setButeurForm(p => ({ ...p, [mt.id]: { ...f, numero: e.target.value } }))} />
                    <select className={CLASSE_CHAMP} style={{ ...st.input, flex: 1, minWidth: '100px', padding: '6px 8px', fontSize: '12px' }}
                      value={f.equipe_id || ''} onChange={e => setButeurForm(p => ({ ...p, [mt.id]: { ...f, equipe_id: e.target.value } }))}>
                      <option value="">Équipe</option>
                      {[mt.equipe_a_id, mt.equipe_b_id].map(eid => { const eq = getEquipe(eid); return eq ? <option key={eid} value={eid}>{eq.nom}</option> : null })}
                    </select>
                    <select className={CLASSE_CHAMP} style={{ ...st.input, width: '68px', padding: '6px 8px', fontSize: '12px' }}
                      value={f.nb_buts || 1} onChange={e => setButeurForm(p => ({ ...p, [mt.id]: { ...f, nb_buts: e.target.value } }))}>
                      {[1, 2, 3, 4, 5].map(n => <option key={n} value={n}>{n} but{n > 1 ? 's' : ''}</option>)}
                    </select>
                    <button onClick={() => ajouterButeur(mt.id)} disabled={!f.nom?.trim() || !f.equipe_id}
                      style={{ ...st.btnSolid, padding: '6px 12px', fontSize: '12px', opacity: (!f.nom?.trim() || !f.equipe_id) ? 0.4 : 1 }}>+ Ajouter</button>
                  </div>
                )}
              </div>
            )}
          </div>
        )
      })()}
      </div>
    )
  }

  async function tirageAuSort() {
    if (equipes.length < 2 || !confirm(`Répartir aléatoirement ${equipes.length} équipes dans les poules ?`)) return
    const melangees = [...equipes].sort(() => Math.random() - 0.5)
    const cible = tournoi.nb_equipes_poule || 4
    const maj = melangees.map((eq, i) => ({ id: eq.id, poule: LETTRES_POULE[Math.floor(i / cible)] || 'A' }))
    await Promise.all(maj.map(u => supabase.from('tournois_equipes').update({ poule: u.poule }).eq('id', u.id)))
    const { data } = await supabase.from('tournois_equipes').select('*').eq('tournoi_id', tournoi.id).order('poule')
    setEquipes(data || [])
  }

  async function ajusterHoraire(matchId, deltaMinutes) {
    const mt = matchs.find(m => m.id === matchId)
    if (!mt?.heure_debut) return
    const [h, mn] = mt.heure_debut.split(':').map(Number)
    const total = Math.max(0, Math.min(23 * 60 + 59, h * 60 + mn + deltaMinutes))
    const nouvelleHeure = `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
    const { data } = await supabase.from('tournois_matchs_organises').update({ heure_debut: nouvelleHeure }).eq('id', matchId).select().single()
    if (data) setMatchs(p => p.map(m => (m.id === matchId ? data : m)))
  }

  const getEquipe = (id) => equipes.find(e => e.id === id)
  const poules = [...new Set(equipes.map(e => e.poule))].sort()
  const matchsPoule = matchs.filter(m => m.phase === 'poule')
  const matchsElim = matchs.filter(m => m.phase !== 'poule')

  // Génère la phase finale en un seul coup à partir du classement actuel des
  // poules (pas besoin d'attendre que tous les matchs de poule soient joués),
  // selon le format choisi dans l'onglet Réglages — remplace l'ancien système
  // "un round à la fois, seulement pour 1/2/4 poules" par une génération
  // directe qui couvre aussi le mini-championnat et n'importe quel nombre de
  // poules (via un tableau à quarts généralisé, sinon).
  async function genererPhaseFinale() {
    if (matchs.some(m => m.phase !== 'poule')) {
      if (!confirm('Effacer la phase finale existante et la régénérer ?')) return
      await supabase.from('tournois_matchs_organises').delete().eq('tournoi_id', tournoi.id).neq('phase', 'poule')
    }

    const classements = {}
    poules.forEach(p => { classements[p] = calculerClassement(equipes, matchsPoule, p) })

    const finDernierMatch = matchsPoule.reduce((max, m) => {
      if (!m.heure_debut) return max
      const t = timeToMin(m.heure_debut) + (tournoi.duree_match || 15)
      return t > max ? t : max
    }, timeToMin(tournoi.heure_debut || '09:00') + (tournoi.duree_match || 15))

    // La phase finale démarre juste après le dernier match de poule, mais ce
    // créneau peut tomber dans la pause méridienne (contrairement à
    // genererPlanning, rien ne le décalait ici) — même logique d'évitement,
    // réappliquée à chaque nouveau créneau calculé plus bas.
    const midiDebut = timeToMin(tournoi.pause_midi_debut || '12:00')
    const dureeMidi = dureePauseMidi(tournoi)
    const midiFin = midiDebut + dureeMidi
    const eviterPauseMidiFinale = (t) => {
      if (dureeMidi <= 0) return t // pas de pause déjeuner
      if (t >= midiDebut && t < midiFin) return midiFin
      if (t < midiDebut && t + (tournoi.duree_match || 15) > midiDebut) return midiFin
      return t
    }
    const debutFinale = eviterPauseMidiFinale(finDernierMatch + 15)

    // Qualifiés : les N premiers de chaque poule (N = qualifies_par_poule,
    // réglable), puis les K meilleurs du rang suivant réglés dans l'onglet
    // Réglages (cf. qualifies_meilleurs_troisiemes — meilleurs 2e si N=1,
    // meilleurs 3e si N=2). Le nombre total doit tomber sur une puissance de
    // 2 (2/4/8/16) pour former un tableau à élimination directe classique,
    // sans équipe exemptée d'un tour.
    const parPoule = tournoi.qualifies_par_poule || 2
    const qualifies = []
    poules.forEach(p => {
      for (let i = 0; i < parPoule; i++) { if (classements[p]?.[i]) qualifies.push(classements[p][i]) }
    })
    const nbMeilleursSuivants = tournoi.qualifies_meilleurs_troisiemes || 0
    if (nbMeilleursSuivants > 0) {
      qualifies.push(...meilleursDuRang(equipes, matchsPoule, poules, parPoule, nbMeilleursSuivants))
    }
    const Q = qualifies.length
    if (![2, 4, 8, 16].includes(Q)) {
      alert(`Le réglage actuel donne ${Q} qualifiés — ajuste le nombre de qualifiés par poule ou de meilleurs suivants (onglet Réglages) pour tomber sur 2, 4, 8 ou 16.`)
      return
    }

    const inserts = []

    if (tournoi.format === 'poules_minichampionnat') {
      // Les qualifiés forment une nouvelle poule unique, rejouée en round-robin.
      const qualifiesEquipes = qualifies.map(q => ({ ...q.equipe, poule: 'Finale' }))
      const rounds = genererRoundsPoule(qualifiesEquipes)
      let temps = debutFinale
      let terrainIdx = 0
      rounds.forEach(round => {
        round.forEach(m => {
          inserts.push({
            tournoi_id: tournoi.id, equipe_a_id: m.equipe_a.id, equipe_b_id: m.equipe_b.id,
            phase: 'finale_poule', poule: 'Finale',
            terrain: (terrainIdx % tournoi.nb_terrains) + 1, heure_debut: minToTime(temps), statut: 'a_jouer',
          })
          terrainIdx++
        })
        temps = eviterPauseMidiFinale(temps + (tournoi.duree_match || 15) + (tournoi.pause_minutes || 5))
      })
    } else {
      // Élimination directe (seule, ou après les poules) — seule la première
      // manche est générée ici ; les tours suivants (jusqu'à la finale +
      // petite finale) sont générés progressivement par genererTourSuivant,
      // une fois les vainqueurs de la manche en cours connus.
      const phasePremiereManche = { 2: 'finale', 4: 'demi', 8: 'quart', 16: 'huitieme' }[Q]
      const paires = []
      for (let i = 0; i < Q / 2; i++) paires.push([qualifies[i], qualifies[Q - 1 - i]])
      // Évite au mieux qu'une paire oppose deux équipes de la même poule
      // (possible quand un meilleur 3e retombe contre le vainqueur de sa
      // propre poule) — échange avec la paire voisine si besoin.
      paires.forEach((paire, i) => {
        if (paire[0]?.equipe.poule === paire[1]?.equipe.poule) {
          const voisine = paires[i + 1] || paires[i - 1]
          if (voisine) { const tmp = paire[1]; paire[1] = voisine[1]; voisine[1] = tmp }
        }
      })
      paires.forEach(([a, b], i) => {
        inserts.push({
          tournoi_id: tournoi.id, equipe_a_id: a?.equipe.id, equipe_b_id: b?.equipe.id,
          phase: phasePremiereManche, terrain: (i % tournoi.nb_terrains) + 1,
          heure_debut: minToTime(eviterPauseMidiFinale(debutFinale + Math.floor(i / tournoi.nb_terrains) * ((tournoi.duree_match || 15) + 5))),
          statut: 'a_jouer',
        })
      })
    }

    const { data, error } = await supabase.from('tournois_matchs_organises').insert(inserts.filter(m => m.equipe_a_id !== undefined)).select()
    if (error) { console.error('genererPhaseFinale error:', error); alert('Erreur en générant la phase finale : ' + error.message); return }
    setMatchs(p => [...p.filter(m => m.phase === 'poule'), ...(data || [])])
    setOnglet('classement')
  }

  // Résout le tour suivant du tableau à élimination directe une fois le tour
  // en cours entièrement joué — genererPhaseFinale ne génère que la toute
  // première manche (huitieme/quart/demi/finale selon le nombre de
  // qualifiés), les tours suivants dépendent des vainqueurs, inconnus à ce
  // moment-là. Gère aussi bien huitieme→quart, quart→demi que demi→finale
  // (qui ajoute la petite finale en même temps).
  async function genererTourSuivant(phaseActuelle, phaseSuivante) {
    const matchsPhase = matchs
      .filter(m => m.phase === phaseActuelle && m.statut === 'termine')
      .sort((a, b) => a.heure_debut?.localeCompare(b.heure_debut) || a.terrain - b.terrain)
    if (matchsPhase.length === 0) return

    const gagnant = (m) => (m.score_a > m.score_b ? m.equipe_a_id : m.equipe_b_id)
    const perdant = (m) => (m.score_a > m.score_b ? m.equipe_b_id : m.equipe_a_id)

    const midiDebut = timeToMin(tournoi.pause_midi_debut || '12:00')
    const dureeMidi = dureePauseMidi(tournoi)
    const midiFin = midiDebut + dureeMidi
    const eviterPauseMidiFinale = (t) => {
      if (dureeMidi <= 0) return t // pas de pause déjeuner
      if (t >= midiDebut && t < midiFin) return midiFin
      if (t < midiDebut && t + (tournoi.duree_match || 15) > midiDebut) return midiFin
      return t
    }
    const finDernier = matchsPhase.reduce((max, m) => {
      if (!m.heure_debut) return max
      return Math.max(max, timeToMin(m.heure_debut) + (tournoi.duree_match || 15))
    }, 0)
    const debut = eviterPauseMidiFinale(finDernier + 15)

    if (phaseSuivante !== 'finale') {
      const gagnants = matchsPhase.map(gagnant)
      const n = gagnants.length
      const paires = []
      for (let i = 0; i < Math.floor(n / 2); i++) paires.push([gagnants[i], gagnants[n - 1 - i]])
      const inserts = paires.filter(([a, b]) => a && b).map(([a, b], i) => ({
        tournoi_id: tournoi.id, equipe_a_id: a, equipe_b_id: b, phase: phaseSuivante,
        terrain: (i % tournoi.nb_terrains) + 1, heure_debut: minToTime(debut), statut: 'a_jouer',
      }))
      if (inserts.length === 0) { alert(`Impossible de déterminer ${PHASE_LABEL[phaseSuivante] || 'le tour suivant'} — vérifiez les scores saisis.`); return }
      const { data, error } = await supabase.from('tournois_matchs_organises').insert(inserts).select()
      if (error) { console.error('genererTourSuivant error:', error); alert('Erreur en générant le tour suivant : ' + error.message); return }
      setMatchs(p => [...p, ...(data || [])])
    } else {
      const gagnants = matchsPhase.map(gagnant)
      const perdants = matchsPhase.map(perdant)
      if (gagnants.length < 2 || !gagnants[0] || !gagnants[1]) { alert('Impossible de déterminer la finale — vérifiez les scores saisis.'); return }
      await supabase.from('tournois_matchs_organises').delete().eq('tournoi_id', tournoi.id).in('phase', ['troisieme', 'finale'])
      const inserts = []
      if (perdants[0] && perdants[1]) {
        inserts.push({ tournoi_id: tournoi.id, equipe_a_id: perdants[0], equipe_b_id: perdants[1], phase: 'troisieme', terrain: 1, heure_debut: minToTime(debut), statut: 'a_jouer' })
      }
      inserts.push({ tournoi_id: tournoi.id, equipe_a_id: gagnants[0], equipe_b_id: gagnants[1], phase: 'finale', terrain: Math.min(2, tournoi.nb_terrains), heure_debut: minToTime(debut), statut: 'a_jouer' })
      const { data, error } = await supabase.from('tournois_matchs_organises').insert(inserts).select()
      if (error) { console.error('genererTourSuivant error:', error); alert('Erreur en générant la finale : ' + error.message); return }
      setMatchs(p => [...p.filter(m => m.phase !== 'troisieme' && m.phase !== 'finale'), ...(data || [])])
    }
  }

  const lienPublic = tournoi?.code_public ? `${window.location.origin}/tournoi/${tournoi.code_public}` : null
  const copierLien = () => {
    if (!lienPublic) return
    navigator.clipboard.writeText(lienPublic)
    setLienCopie(true)
    setTimeout(() => setLienCopie(false), 2000)
  }
  const lienInscription = lienPublic ? `${lienPublic}/inscription` : null
  const copierLienInscription = () => {
    if (!lienInscription) return
    navigator.clipboard.writeText(lienInscription)
    setLienInscriptionCopie(true)
    setTimeout(() => setLienInscriptionCopie(false), 2000)
  }

  // Mise en forme : kit d'identité (bloc 10), aucun changement de comportement.
  const st = {
    card: { ...styleCarte(colors), padding: '18px' },
    input: styleChamp(colors),
    label: { ...styleEtiquette(colors), display: 'block', marginBottom: '6px' },
    btnSolid: styleBoutonPrincipal(colors),
    btnSecondary: styleBoutonSecondaire(colors),
    btnGhost: { ...styleBoutonSecondaire(colors), border: '1px solid transparent', padding: '0 8px', gap: '6px', minHeight: '36px' },
    iconBtn: (couleur) => ({ background: 'transparent', border: `1px solid ${colors.border.strong}`, color: couleur, borderRadius: '6px', width: '36px', height: '36px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', flexShrink: 0 }),
  }

  if (vue === 'liste') {
    // À venir et en cours d'abord (du plus proche au plus lointain), puis les passés (du plus récent
    // au plus ancien), repliés au-delà de NB_PASSES_VISIBLES.
    const auj = new Date().toISOString().slice(0, 10)
    const estPasse = (t) => t.statut === 'termine' || (!!t.date && String(t.date).slice(0, 10) < auj)
    const aVenir = tournois.filter(t => !estPasse(t)).sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999'))
    const passes = tournois.filter(estPasse).sort((a, b) => (b.date || '').localeCompare(a.date || ''))
    const passesVus = passesOuverts ? passes : passes.slice(0, NB_PASSES_VISIBLES)
    const lienDe = (t) => t.code_public ? `${window.location.origin}/tournoi/${t.code_public}` : null
    const copierLienCarte = (t) => {
      const lien = lienDe(t)
      if (!lien) return
      navigator.clipboard?.writeText(`${lien}/inscription`).then(() => {
        setLienCarteCopie(t.id)
        setTimeout(() => setLienCarteCopie(null), 2000)
      }).catch(() => { /* presse-papiers refusé : rien à afficher */ })
    }
    const boutonRaccourci = { ...styleBoutonSecondaire(colors), minHeight: '32px', padding: '0 10px', fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: '6px', textDecoration: 'none' }
    const carte = (t) => {
      const couleur = couleurStatutTournoi(colors, t.statut)
      const passe = estPasse(t)
      const lien = lienDe(t)
      const ins = inscritsParTournoi[t.id] || { validee: 0, en_attente: 0 }
      const prevues = Number(t.nb_equipes_prevues) || 0
      const pct = prevues ? Math.min(100, Math.round(ins.validee / prevues * 100)) : 0
      const meta = [t.date ? new Date(`${String(t.date).slice(0, 10)}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : null, t.categorie_age, FORMAT_COURT[t.format]].filter(Boolean).join(' · ')
      return (
        <Fragment key={t.id}>
          <div style={{ ...st.card, padding: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column', opacity: passe ? 0.85 : 1 }}>
            <div style={{ height: '6px', background: couleur }} />
            <div onClick={() => chargerDetail(t)} style={{ cursor: 'pointer', padding: '14px 16px 10px', display: 'flex', flexDirection: 'column', gap: '8px', flex: 1 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', alignItems: 'flex-start' }}>
                <div style={{ color: colors.text.primary, fontWeight: 700, fontSize: '15px', minWidth: 0, overflowWrap: 'anywhere' }}>{t.nom}</div>
                <EtiquetteStatut colors={colors} couleur={couleur} libelle={STATUT_LABEL[t.statut] || t.statut} />
              </div>
              {meta && <div style={{ color: colors.text.dim, fontSize: '12px' }}>{meta}</div>}
              {t.lieu && <div style={{ color: colors.text.dim, fontSize: '12px' }}>{t.lieu}</div>}
              {prevues > 0 && (
                <div style={{ marginTop: '2px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', fontSize: '12px', color: colors.text.secondary, marginBottom: '4px' }}>
                    <span>Équipes inscrites</span>
                    <strong style={{ color: colors.text.primary }}>{ins.validee} / {prevues}</strong>
                  </div>
                  <div role="progressbar" aria-valuemin={0} aria-valuemax={prevues} aria-valuenow={ins.validee} aria-label="Équipes inscrites" style={{ height: '6px', borderRadius: '2px', background: colors.background.sunken, overflow: 'hidden' }}>
                    <div style={{ width: `${pct}%`, height: '100%', background: couleur }} />
                  </div>
                  {ins.en_attente > 0 && <div style={{ fontSize: '11px', color: colors.text.dim, marginTop: '4px' }}>{ins.en_attente} en attente de validation</div>}
                </div>
              )}
            </div>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', padding: '4px 16px 14px', marginTop: 'auto' }}>
              {lien && <a href={lien} target="_blank" rel="noopener noreferrer" style={{ ...boutonRaccourci, color: colors.text.primary }}><ExternalLink size={13} /> Page publique</a>}
              {lien && (
                <button onClick={() => copierLienCarte(t)} style={boutonRaccourci}>
                  {lienCarteCopie === t.id ? <><Check size={13} /> Lien copié</> : <><Copy size={13} /> Copier le lien d'inscription</>}
                </button>
              )}
            </div>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap', padding: '10px 16px', borderTop: `1px solid ${colors.border.faint}` }}>
              <button onClick={() => chargerDetail(t)} style={st.btnSecondary}>Gérer</button>
              {!readOnly && <button onClick={() => setDuplication(d => d?.source.id === t.id ? null : { source: t, nom: `${t.nom} (copie)`, date: '', erreur: '', enCours: false })} style={st.btnSecondary}>Dupliquer</button>}
              {!readOnly && <button onClick={() => supprimerTournoi(t.id)} title="Supprimer ce tournoi" aria-label="Supprimer ce tournoi" style={{ ...st.iconBtn(colors.accent.red), marginLeft: 'auto' }}><IcoX /></button>}
            </div>
          </div>
          {duplication?.source.id === t.id && (
            <div style={{ ...st.card, gridColumn: '1 / -1', display: 'flex', gap: '10px', alignItems: 'flex-end', flexWrap: 'wrap', padding: '12px 16px' }}>
              <div style={{ flex: '1 1 200px' }}>
                <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: colors.text.dim, marginBottom: '4px' }}>Nom du nouveau tournoi</label>
                <input value={duplication.nom} onChange={e => setDuplication(d => ({ ...d, nom: e.target.value }))} style={{ width: '100%', boxSizing: 'border-box', background: colors.background.raised, border: `1px solid ${colors.border.default}`, borderRadius: '6px', color: colors.text.primary, padding: '8px 10px', fontSize: '13px' }} />
              </div>
              <div style={{ flex: '0 1 170px' }}>
                <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: colors.text.dim, marginBottom: '4px' }}>Date</label>
                <input type="date" value={duplication.date} onChange={e => setDuplication(d => ({ ...d, date: e.target.value }))} style={{ width: '100%', boxSizing: 'border-box', background: colors.background.raised, border: `1px solid ${colors.border.default}`, borderRadius: '6px', color: colors.text.primary, padding: '8px 10px', fontSize: '13px' }} />
              </div>
              <button onClick={dupliquerTournoi} disabled={duplication.enCours} className={CLASSE_BOUTON_SECONDAIRE} style={{ ...st.btnSecondary, opacity: duplication.enCours ? 0.6 : 1 }}>{duplication.enCours ? 'Duplication…' : 'Créer la copie'}</button>
              <button onClick={() => setDuplication(null)} style={st.btnSecondary}>Annuler</button>
              <p style={{ flexBasis: '100%', margin: 0, fontSize: '12px', color: duplication.erreur ? colors.accent.red : colors.text.dim }}>{duplication.erreur || 'Les réglages sont recopiés (format, terrains, horaires, règlement, tarifs). Les équipes, matchs et résultats ne le sont pas.'}</p>
            </div>
          )}
        </Fragment>
      )
    }
    const grille = (liste) => <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '12px' }}>{liste.map(carte)}</div>
    const sousTitre = (txt) => <p style={{ ...styleEtiquette(colors), margin: '14px 0 8px' }}>{txt}</p>
    return (
      <section style={{ marginBottom: '28px' }}>
        <h3 style={{ margin: '0 0 12px', fontFamily: police.titre, textTransform: 'uppercase', fontWeight: 700, fontSize: '20px', letterSpacing: '0.01em', color: colors.text.primary }}>
          On organise <span style={{ fontFamily: police.texte, fontWeight: 500, fontSize: '14px', color: colors.text.dim }}>· {tournois.length}</span>
        </h3>
        {tournois.length === 0 ? (
          <div style={{ ...st.card, textAlign: 'center', padding: '36px 24px' }}>
            <div style={{ color: colors.text.primary, marginBottom: '10px', display: 'flex', justifyContent: 'center' }}><IcoTrophy /></div>
            <p style={{ color: colors.text.dim, fontSize: '13px', margin: '0 0 14px' }}>Aucun tournoi organisé pour l'instant. Crée-en un pour générer le planning sans conflits et ouvrir les inscriptions aux équipes.</p>
            {!readOnly && <button onClick={ouvrirCreation} className={CLASSE_BOUTON} style={st.btnSolid}>Créer ton premier tournoi</button>}
          </div>
        ) : (
          <>
            {aVenir.length > 0 && <>{passes.length > 0 && sousTitre(`À venir et en cours · ${aVenir.length}`)}{grille(aVenir)}</>}
            {passes.length > 0 && (
              <>
                {sousTitre(`Passés · ${passes.length}`)}
                {grille(passesVus)}
                {passes.length > NB_PASSES_VISIBLES && (
                  <button onClick={() => setPassesOuverts(o => !o)} className={CLASSE_BOUTON_SECONDAIRE} style={{ ...st.btnSecondary, marginTop: '10px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    {passesOuverts ? <>Replier <ChevronUp size={15} /></> : <>Voir les {passes.length - NB_PASSES_VISIBLES} autres <ChevronDown size={15} /></>}
                  </button>
                )}
              </>
            )}
          </>
        )}
      </section>
    )
  }

  if (vue === 'creation') {
    // V2 : formulaire en sections + résumé en direct (poules, matchs, temps
    // nécessaire vs journée disponible, finances) pour vérifier avant de créer.
    const tMin = (h) => { const [hh, mm] = (h || '0:0').split(':').map(Number); return (hh || 0) * 60 + (mm || 0) }
    const nbEq = Math.max(2, Number(form.nb_equipes_prevues) || 2)
    const parPoule = Math.max(2, Number(form.nb_equipes_poule) || 4)
    const nbPoules = Math.ceil(nbEq / parPoule)
    const taillesPoules = Array.from({ length: nbPoules }, (_, i) => Math.floor(nbEq / nbPoules) + (i < nbEq % nbPoules ? 1 : 0))
    const nbMatchsPoules = taillesPoules.reduce((acc, k) => acc + (k * (k - 1)) / 2, 0)
    const creneau = (Number(form.duree_match) || 0) + (Number(form.pause_minutes) || 0)
    const nbCreneaux = Math.ceil(nbMatchsPoules / Math.max(1, Number(form.nb_terrains) || 1))
    const tempsNecessaire = nbCreneaux * creneau
    const tempsDispo = Math.max(0, tMin(form.heure_fin) - tMin(form.heure_debut) - (Number(form.pause_midi_duree) || 0))
    const tientDansJournee = tempsNecessaire <= tempsDispo
    const fmtDuree = (m) => `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}`
    const recette = Number(form.prix_inscription_equipe || 0) * (Number(form.nb_equipes_payantes) || 0)
    const cout = Number(form.cout_organisation || 0)
    const pauseActive = Number(form.pause_midi_duree) > 0
    const ratioTemps = tempsDispo > 0 ? Math.min(1, tempsNecessaire / tempsDispo) : 1
    // Champs de hauteur uniforme (les <select> natifs étaient plus bas que
    // les <input> sous Safari) et un peu plus aérés que le style par défaut.
    const inp = { ...st.input, height: '42px', borderRadius: '6px', fontSize: '14px', padding: '0 12px' }
    const section = (numero, titre, sousTitre, contenu) => (
      <div style={{ ...st.card, padding: '20px 22px' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
          <span style={{ width: '28px', height: '28px', borderRadius: '6px', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: colors.accent.brand, color: colors.accent.onBrand, fontFamily: police.titre, fontSize: '16px', fontWeight: 700 }}>{numero}</span>
          <div style={{ minWidth: 0 }}>
            <p style={{ margin: 0, fontFamily: police.titre, fontSize: '18px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.01em', color: colors.text.primary }}>{titre}</p>
            {sousTitre && <p style={{ margin: '3px 0 0', fontSize: '12px', color: colors.text.dim, lineHeight: 1.5 }}>{sousTitre}</p>}
          </div>
        </div>
        <div style={{ display: 'grid', gap: '14px', marginTop: '16px' }}>{contenu}</div>
      </div>
    )
    const champ = (label, el, aide) => (
      <div style={{ minWidth: 0 }}>
        <label style={st.label}>{label}</label>
        {el}
        {aide && <p style={{ margin: '6px 0 0', fontSize: '11px', color: colors.text.dim }}>{aide}</p>}
      </div>
    )
    // Compteur − valeur + (appelé comme fonction : aucun état propre, pas de
    // remontage du champ à chaque frappe).
    const compteur = (valeur, min, max, onChange) => {
      const bouton = (signe, actif, cible) => (
        <button type="button" onClick={() => actif && onChange(cible)} disabled={!actif} aria-label={signe === '+' ? 'Augmenter' : 'Diminuer'}
          style={{ width: '42px', height: '40px', border: 'none', background: 'transparent', color: actif ? colors.text.primary : colors.text.disabled, fontSize: '18px', fontWeight: 700, cursor: actif ? 'pointer' : 'default' }}>
          {signe === '+' ? '+' : '−'}
        </button>
      )
      return (
        <div style={{ display: 'flex', alignItems: 'center', height: '42px', border: `1px solid ${colors.border.strong}`, borderRadius: '6px', background: colors.background.raised, boxSizing: 'border-box', overflow: 'hidden' }}>
          {bouton('−', valeur > min, valeur - 1)}
          <span style={{ flex: 1, textAlign: 'center', fontSize: '15px', fontWeight: 800, color: colors.text.primary }}>{valeur}</span>
          {bouton('+', valeur < max, valeur + 1)}
        </div>
      )
    }
    const segments = (options, valeur, onChange) => (
      <div style={{ display: 'flex', gap: '4px', padding: '4px', height: '42px', boxSizing: 'border-box', borderRadius: '6px', background: colors.background.raised, border: `1px solid ${colors.border.strong}` }}>
        {options.map(o => {
          const actif = o.valeur === valeur
          return (
            <button key={o.valeur} type="button" onClick={() => onChange(o.valeur)}
              style={{ flex: 1, border: 'none', borderRadius: '6px', cursor: 'pointer', fontSize: '13px', fontWeight: 700, background: actif ? colors.accent.brand : 'transparent', color: actif ? colors.accent.onBrand : colors.text.secondary }}>
              {o.libelle}
            </button>
          )
        })}
      </div>
    )
    const avecUnite = (el, unite) => (
      <div style={{ position: 'relative' }}>
        {el}
        <span style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', fontSize: '12px', color: colors.text.dim, pointerEvents: 'none' }}>{unite}</span>
      </div>
    )
    const ligneResume = (label, valeur, couleur) => (
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px', padding: '8px 0', borderBottom: `1px solid ${colors.border.faint}` }}>
        <span style={{ color: colors.text.dim, fontSize: '12px' }}>{label}</span>
        <span style={{ color: couleur || colors.text.primary, fontSize: '13px', fontWeight: 700, textAlign: 'right' }}>{valeur}</span>
      </div>
    )
    const nbTerrains = Math.max(1, Number(form.nb_terrains) || 1)
    return (
    <div style={{ maxWidth: 1080 }}>
      <button onClick={() => setVue('liste')} style={st.btnGhost}><IcoArrowLeft /> Retour</button>
      <h2 style={{ color: colors.text.primary, margin: '14px 0 4px', fontFamily: police.titre, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.01em', fontSize: '28px', lineHeight: 1.05 }}>Créer un tournoi</h2>
      <p style={{ color: colors.text.dim, fontSize: '13px', margin: '0 0 20px' }}>Renseigne l'essentiel : le planning des matchs sera généré automatiquement une fois les équipes ajoutées.</p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '18px', alignItems: 'start' }}>
      <div style={{ display: 'grid', gap: '16px', gridColumn: 'span 2', minWidth: 0 }}>
        {section(1, 'Le tournoi', null, <>
          {champ('Nom du tournoi *', <input value={form.nom} onChange={e => setForm(f => ({ ...f, nom: e.target.value }))} placeholder="Tournoi de Noël U15" style={inp} />)}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '12px' }}>
            {champ('Date', <input type="date" value={form.date} onChange={e => setForm(f => ({ ...f, date: e.target.value }))} style={inp} />)}
            {champ("Catégorie d'âge", <input value={form.categorie_age} onChange={e => setForm(f => ({ ...f, categorie_age: e.target.value }))} placeholder="U13, U15…" style={inp} />)}
            {champ('Lieu', <input value={form.lieu} onChange={e => setForm(f => ({ ...f, lieu: e.target.value }))} placeholder="Complexe sportif…" style={inp} />)}
          </div>
        </>)}

        {section(2, 'Format', "Nombre d'équipes attendues, poules et terrains disponibles.", <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '12px' }}>
            {champ("Nombre d'équipes", compteur(nbEq, 2, 64, v => setForm(f => ({ ...f, nb_equipes_prevues: v }))))}
            {champ('Équipes par poule', segments([3, 4, 5, 6].map(n => ({ valeur: n, libelle: String(n) })), parPoule, v => setForm(f => ({ ...f, nb_equipes_poule: v }))))}
            {champ('Terrains', compteur(nbTerrains, 1, 12, v => setForm(f => ({ ...f, nb_terrains: v }))))}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px' }}>
            <span style={{ fontSize: '11px', color: colors.text.dim, marginRight: '4px' }}>Couleur de chaque terrain dans le planning :</span>
            {Array.from({ length: nbTerrains }, (_, i) => <PastilleTerrain key={i} numero={i + 1} taille="petite" />)}
          </div>
        </>)}

        {section(3, 'Horaires', 'Durée de la journée et des matchs.', <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '12px' }}>
            {champ('Début', <input type="time" value={form.heure_debut} onChange={e => setForm(f => ({ ...f, heure_debut: e.target.value }))} style={inp} />)}
            {champ('Fin', <input type="time" value={form.heure_fin} onChange={e => setForm(f => ({ ...f, heure_fin: e.target.value }))} style={inp} />)}
            {champ("Durée d'un match", avecUnite(<input type="number" min="1" value={form.duree_match} onChange={e => setForm(f => ({ ...f, duree_match: parseInt(e.target.value) || 1 }))} style={{ ...inp, paddingRight: '44px' }} />, 'min'))}
            {champ('Pause entre matchs', avecUnite(<input type="number" min="0" value={form.pause_minutes} onChange={e => setForm(f => ({ ...f, pause_minutes: parseInt(e.target.value) || 0 }))} style={{ ...inp, paddingRight: '44px' }} />, 'min'))}
          </div>

          {/* Pause déjeuner facultative (durée 0 = pas de pause) */}
          <div style={{ borderRadius: '6px', border: `1px solid ${pauseActive ? colors.accent.green + '55' : colors.border.default}`, background: pauseActive ? colors.accent.green + '0d' : 'transparent', padding: '14px 16px' }}>
            <label style={{ display: 'flex', alignItems: 'flex-start', gap: '12px', cursor: 'pointer' }}>
              <input type="checkbox" checked={pauseActive}
                onChange={e => setForm(f => ({ ...f, pause_midi_duree: e.target.checked ? DUREE_PAUSE_MIDI_DEFAUT : 0 }))}
                style={{ width: '18px', height: '18px', marginTop: '1px', accentColor: colors.accent.green, cursor: 'pointer', flexShrink: 0 }} />
              <span>
                <span style={{ display: 'block', fontSize: '14px', fontWeight: 700, color: colors.text.primary }}>Prévoir une pause déjeuner</span>
                <span style={{ display: 'block', fontSize: '12px', color: colors.text.dim, marginTop: '2px' }}>
                  {pauseActive ? 'Aucun match ne sera programmé pendant cette pause, sur tous les terrains.' : 'Pas de pause : les matchs s\'enchaînent sur toute la journée.'}
                </span>
              </span>
            </label>
            {pauseActive && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '12px', marginTop: '14px' }}>
                {champ('Début de la pause', <input type="time" value={form.pause_midi_debut} onChange={e => setForm(f => ({ ...f, pause_midi_debut: e.target.value }))} style={inp} />)}
                <div style={{ gridColumn: 'span 2', minWidth: 0 }}>
                  {champ('Durée', segments(DUREES_PAUSE_MIDI.map(d => ({ valeur: d, libelle: libelleDuree(d) })), Number(form.pause_midi_duree), v => setForm(f => ({ ...f, pause_midi_duree: v }))))}
                </div>
              </div>
            )}
          </div>
        </>)}

        {section(4, 'Finances', 'Facultatif — recette et coût sont ajoutés automatiquement au budget du club.', <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '12px' }}>
            {champ('Inscription / équipe', avecUnite(<input type="number" min="0" step="0.01" placeholder="0.00" value={form.prix_inscription_equipe} onChange={e => setForm(f => ({ ...f, prix_inscription_equipe: e.target.value }))} style={{ ...inp, paddingRight: '32px' }} />, '€'))}
            {champ('Équipes payantes', <input type="number" min="0" value={form.nb_equipes_payantes} onChange={e => setForm(f => ({ ...f, nb_equipes_payantes: parseInt(e.target.value) || 0 }))} style={inp} />)}
            {champ("Coût d'organisation", avecUnite(<input type="number" min="0" step="0.01" placeholder="0.00" value={form.cout_organisation} onChange={e => setForm(f => ({ ...f, cout_organisation: e.target.value }))} style={{ ...inp, paddingRight: '32px' }} />, '€'))}
          </div>
          <p style={{ margin: 0, fontSize: '11px', color: colors.text.dim }}>L'équipe hôte (ton club) ne paie pas d'inscription. Coût : terrain, arbitrage, récompenses…</p>
        </>)}
      </div>

      {/* Résumé en direct */}
      <div style={{ ...st.card, padding: '20px 22px', position: 'sticky', top: '16px', borderTop: `3px solid ${colors.accent.green}` }}>
        <p style={{ margin: '0 0 6px', fontSize: '11px', fontWeight: 800, letterSpacing: '1.2px', textTransform: 'uppercase', color: colors.text.dim }}>Résumé</p>
        <p style={{ margin: '0 0 14px', fontSize: '17px', fontWeight: 800, color: colors.text.primary, overflowWrap: 'anywhere' }}>{form.nom.trim() || 'Nouveau tournoi'}</p>
        {ligneResume('Poules', `${nbPoules} poule${nbPoules > 1 ? 's' : ''} (${taillesPoules.join(' / ')} équipes)`)}
        {ligneResume('Matchs de poule', nbMatchsPoules)}
        {ligneResume('Terrains', nbTerrains)}
        {ligneResume('Pause déjeuner', pauseActive ? `${form.pause_midi_debut || '12:00'} · ${libelleDuree(Number(form.pause_midi_duree))}` : 'Aucune')}
        {ligneResume('Temps nécessaire', fmtDuree(tempsNecessaire))}
        {ligneResume('Temps disponible', fmtDuree(tempsDispo), tientDansJournee ? colors.accent.success : colors.accent.red)}
        <div style={{ marginTop: '12px', height: '6px', borderRadius: '6px', background: colors.background.raised, overflow: 'hidden' }} title="Temps nécessaire / temps disponible">
          <div style={{ width: `${Math.round(ratioTemps * 100)}%`, height: '100%', borderRadius: '6px', background: tientDansJournee ? colors.accent.green : colors.accent.amber, transition: 'width 0.2s' }} />
        </div>
        <div style={{ margin: '12px 0', padding: '10px 12px', borderRadius: '6px', fontSize: '12px', lineHeight: 1.5, background: colors.background.sunken, boxShadow: `inset 3px 0 0 ${tientDansJournee ? colors.accent.success : colors.accent.amber}`, paddingLeft: '15px', color: colors.text.primary }}>
          {tientDansJournee
            ? 'Les poules tiennent dans la journée, il reste du temps pour les phases finales.'
            : 'Les poules dépassent la journée : ajoute un terrain, raccourcis les matchs ou élargis les horaires.'}
        </div>
        {(recette > 0 || cout > 0) && <>
          {recette > 0 && ligneResume('Recette prévue', `${recette.toFixed(2)} €`)}
          {cout > 0 && ligneResume("Coût d'organisation", `−${cout.toFixed(2)} €`, colors.accent.red)}
          {recette > 0 && cout > 0 && ligneResume('Solde prévu', `${recette - cout >= 0 ? '+' : ''}${(recette - cout).toFixed(2)} €`, recette - cout >= 0 ? colors.accent.success : colors.accent.red)}
        </>}
        <button onClick={creerTournoi} disabled={!form.nom.trim() || loading} className={CLASSE_BOUTON} style={{ ...st.btnSolid, width: '100%', marginTop: '14px', opacity: (!form.nom.trim() || loading) ? 0.4 : 1, padding: '13px', fontSize: '14px', cursor: (!form.nom.trim() || loading) ? 'not-allowed' : 'pointer' }}>
          {loading ? 'Création…' : 'Créer le tournoi'}
        </button>
        {!form.nom.trim() && <p style={{ margin: '8px 0 0', fontSize: '11px', color: colors.text.dim, textAlign: 'center' }}>Le nom du tournoi est obligatoire.</p>}
      </div>
      </div>
    </div>
    )
  }

  if (vue === 'detail' && tournoi) {
    const onglets = [
      { key: 'equipes', label: `Équipes (${equipes.length})` },
      { key: 'planning', label: 'Planning' },
      { key: 'resultats', label: 'Résultats' },
      { key: 'classement', label: 'Classement' },
      { key: 'buteurs', label: `Buteurs (${buteurs.length})` },
      { key: 'inscriptions', label: `Inscriptions (${inscriptions.length})` },
      { key: 'palmares', label: 'Palmarès' },
      { key: 'sponsors', label: 'Sponsors' },
      ...(!readOnly ? [{ key: 'reglages', label: 'Réglages' }] : []),
    ]
    return (
      <div style={{ maxWidth: 1000 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <button onClick={() => setVue('liste')} style={st.btnGhost}><IcoArrowLeft /> Tous les tournois</button>
          <button onClick={() => setTourEtape(0)} title="Revoir le tutoriel"
            style={{ width: '26px', height: '26px', borderRadius: '50%', border: `1px solid ${colors.border.default}`, background: 'none', color: colors.text.dim, fontSize: '13px', fontWeight: 700, cursor: 'pointer' }}>
            ?
          </button>
        </div>
        {(() => {
          // Étape suivante : guide l'organisateur dans l'ordre naturel
          // (équipes → planning → résultats → phases finales).
          const nbJoues = matchs.filter(m => m.statut === 'termine').length
          const etape = equipes.length < 2
            ? { texte: 'Ajoute au moins 2 équipes (ou partage le lien d\'inscription).', action: 'equipes', bouton: 'Ajouter les équipes' }
            : matchs.length === 0
              ? { texte: `${equipes.length} équipes prêtes : génère le planning des matchs.`, action: 'equipes', bouton: 'Générer le planning' }
              : nbJoues < matchs.length
                ? { texte: `${nbJoues}/${matchs.length} matchs joués : saisis les scores au fil de la journée.`, action: 'resultats', bouton: 'Saisir les scores' }
                : { texte: 'Tous les matchs sont joués : consulte le classement et le palmarès.', action: 'classement', bouton: 'Voir le classement' }
          const couleurStatut = couleurStatutTournoi(colors, tournoi.statut)
          const progression = matchs.length ? Math.round(nbJoues / matchs.length * 100) : 0
          return (
            <div style={{ ...st.card, margin: '14px 0 16px', padding: '18px 20px', borderLeft: `4px solid ${couleurStatut}` }}>
              <div style={{ display: 'flex', gap: '16px', alignItems: 'center', flexWrap: 'wrap' }}>
                <PaveDateTournoi iso={tournoi.date} colors={colors} couleur={tournoi.statut === 'termine' ? null : couleurStatut} />
                <div style={{ flex: '1 1 240px', minWidth: 0 }}>
                  <EtiquetteStatut colors={colors} couleur={couleurStatut} libelle={STATUT_LABEL[tournoi.statut]} />
                  <h2 style={{ color: colors.text.primary, margin: '6px 0 4px', fontFamily: police.titre, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.01em', fontSize: '26px', lineHeight: 1.05 }}>{tournoi.nom}</h2>
                  <div style={{ color: colors.text.dim, fontSize: '13px' }}>
                    {[tournoi.categorie_age, tournoi.lieu, `${equipes.length} équipe${equipes.length > 1 ? 's' : ''}`, `${tournoi.nb_terrains} terrain${tournoi.nb_terrains > 1 ? 's' : ''}`, `matchs de ${tournoi.duree_match} min`].filter(Boolean).join(' · ')}
                  </div>
                </div>
                {matchs.length > 0 && (
                  <div style={{ minWidth: '140px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: colors.text.dim, marginBottom: '5px' }}><span>Avancement</span><strong style={{ color: colors.text.primary }}>{nbJoues}/{matchs.length}</strong></div>
                    <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progression} aria-label="Avancement du tournoi" style={{ height: '6px', borderRadius: '2px', background: colors.background.raised, overflow: 'hidden' }}><div style={{ width: `${progression}%`, height: '100%', background: colors.accent.brand }} /></div>
                  </div>
                )}
              </div>
              {!readOnly && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap', marginTop: '14px', padding: '10px 12px', borderRadius: '6px', background: colors.background.sunken, boxShadow: `inset 3px 0 0 ${colors.accent.brand}`, paddingLeft: '15px' }}>
                  <span style={{ fontSize: '10px', fontWeight: 800, letterSpacing: '0.8px', textTransform: 'uppercase', color: colors.text.primary }}>Étape suivante</span>
                  <span style={{ flex: 1, minWidth: '180px', fontSize: '13px', color: colors.text.primary }}>{etape.texte}</span>
                  <button onClick={() => { setOnglet(etape.action); if (etape.bouton === 'Générer le planning') genererPlanningAuto() }} style={{ ...st.btnSolid, padding: '7px 14px', fontSize: '12px' }}>{etape.bouton}</button>
                </div>
              )}
            </div>
          )
        })()}

        {(lienPublic || lienInscription) && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '10px', marginBottom: '16px' }}>
            {[
              lienPublic && { titre: 'Suivi en direct', desc: 'Pour les parents et le public', url: lienPublic, copie: lienCopie, copier: copierLien },
              lienInscription && { titre: 'Inscription des équipes', desc: 'À envoyer aux clubs invités', url: lienInscription, copie: lienInscriptionCopie, copier: copierLienInscription },
            ].filter(Boolean).map(l => (
              <div key={l.titre} style={{ ...st.card, padding: '12px 14px', display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ margin: 0, fontSize: '13px', fontWeight: 700, color: colors.text.primary }}>{l.titre} <span style={{ fontWeight: 500, color: colors.text.dim, fontSize: '12px' }}>· {l.desc}</span></p>
                  <p style={{ margin: '2px 0 0', fontSize: '12px', color: colors.text.primary, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{l.url.replace(/^https?:\/\//, '')}</p>
                </div>
                <button onClick={l.copier} className={CLASSE_BOUTON_SECONDAIRE} style={{ ...st.btnSecondary, display: 'flex', alignItems: 'center', gap: '6px', padding: '7px 12px', fontSize: '12px', flexShrink: 0, color: l.copie ? colors.accent.success : colors.text.secondary }}><IcoLink /> {l.copie ? 'Copié' : 'Copier'}</button>
              </div>
            ))}
          </div>
        )}

        <div role="group" aria-label="Sections du tournoi" style={{ display: 'flex', gap: '6px', marginBottom: '18px', overflowX: 'auto', scrollbarWidth: 'none', paddingBottom: '2px' }}>
          {onglets.map(o => {
            const actif = onglet === o.key
            return (
              <button key={o.key} ref={el => (tourRefs.current[o.key] = el)} type="button" aria-pressed={actif} onClick={() => setOnglet(o.key)} className={CLASSE_BOUTON}
                style={{ ...(actif ? styleBoutonPrincipal(colors) : styleBoutonSecondaire(colors)), flexShrink: 0, minHeight: '36px', padding: '0 14px', fontSize: '13px' }}>
                {o.label}
              </button>
            )
          })}
        </div>

        {onglet === 'equipes' && (
          <div>
            {(Number(tournoi.prix_inscription_equipe) > 0 || Number(tournoi.cout_organisation) > 0) && (() => {
              const equipesPayantes = equipes.filter(e => !e.est_hote).length
              const recetteReelle = equipesPayantes * Number(tournoi.prix_inscription_equipe || 0)
              const cout = Number(tournoi.cout_organisation || 0)
              const solde = recetteReelle - cout
              return (
                <div style={{ ...st.card, marginBottom: '16px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {Number(tournoi.prix_inscription_equipe) > 0 && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                      <span style={{ color: colors.text.dim, fontSize: '12px' }}>Recette réelle actuelle ({equipesPayantes} équipe{equipesPayantes > 1 ? 's' : ''} payante{equipesPayantes > 1 ? 's' : ''} × {tournoi.prix_inscription_equipe}€)</span>
                      <span style={{ color: colors.text.primary, fontWeight: 700, fontSize: '15px' }}>{recetteReelle.toFixed(2)}€</span>
                    </div>
                  )}
                  {cout > 0 && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                      <span style={{ color: colors.text.dim, fontSize: '12px' }}>Coût d'organisation</span>
                      <span style={{ color: colors.accent.red, fontWeight: 700, fontSize: '15px' }}>-{cout.toFixed(2)}€</span>
                    </div>
                  )}
                  {cout > 0 && Number(tournoi.prix_inscription_equipe) > 0 && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', borderTop: `1px solid ${colors.border.faint}`, paddingTop: '6px' }}>
                      <span style={{ color: colors.text.secondary, fontSize: '12px', fontWeight: 700 }}>Solde net (réel)</span>
                      <span style={{ color: solde >= 0 ? colors.accent.success : colors.accent.red, fontWeight: 800, fontSize: '15px' }}>{solde >= 0 ? '+' : ''}{solde.toFixed(2)}€</span>
                    </div>
                  )}
                </div>
              )
            })()}
            {!readOnly && (
              <div style={{ ...st.card, marginBottom: '16px', padding: '14px 16px' }}>
                <div style={{ color: colors.text.secondary, fontSize: '11px', fontWeight: 800, letterSpacing: '1.2px', textTransform: 'uppercase', marginBottom: '12px' }}>Ajouter une équipe</div>
                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                  <input className={CLASSE_CHAMP} style={{ ...st.input, flex: 2, minWidth: '140px' }} placeholder="Nom de l'équipe *" value={nouvelleEquipe.nom}
                    onChange={e => setNouvelleEquipe(p => ({ ...p, nom: e.target.value }))} onKeyDown={e => e.key === 'Enter' && ajouterEquipe()} />
                  <input className={CLASSE_CHAMP} style={{ ...st.input, flex: 2, minWidth: '140px' }} placeholder="Club (optionnel)" value={nouvelleEquipe.club}
                    onChange={e => setNouvelleEquipe(p => ({ ...p, club: e.target.value }))} />
                  <select className={CLASSE_CHAMP} style={{ ...st.input, flex: 1, minWidth: '90px' }} value={nouvelleEquipe.poule}
                    onChange={e => setNouvelleEquipe(p => ({ ...p, poule: e.target.value }))}>
                    {LETTRES_POULE.map(p => <option key={p} value={p}>Poule {p}</option>)}
                  </select>
                  <button onClick={ajouterEquipe} disabled={!nouvelleEquipe.nom.trim()} className={CLASSE_BOUTON} style={{ ...st.btnSolid, opacity: !nouvelleEquipe.nom.trim() ? 0.4 : 1 }}>+ Ajouter</button>
                </div>
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '10px', color: colors.text.dim, fontSize: '12px', cursor: 'pointer' }}>
                  <input type="checkbox" checked={nouvelleEquipe.est_hote} onChange={e => setNouvelleEquipe(p => ({ ...p, est_hote: e.target.checked }))} />
                  Équipe hôte (le club organisateur — ne paie pas d'inscription)
                </label>
              </div>
            )}

            {poules.length === 0 ? (
              <div style={{ ...st.card, color: colors.text.dim, textAlign: 'center', padding: '30px', fontSize: '13px' }}>Aucune équipe pour l'instant — ajoute-les ci-dessus ou partage le lien d'inscription.</div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: '12px', marginBottom: '14px' }}>
                {poules.map(poule => {
                  const eqs = equipes.filter(e => e.poule === poule)
                  return (
                    <div key={poule} style={{ ...st.card, padding: '14px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
                        <span style={{ fontSize: '13px', fontWeight: 800, color: colors.text.primary }}>Poule {poule}</span>
                        <span style={{ fontSize: '11px', color: colors.text.dim }}>{eqs.length} équipe{eqs.length > 1 ? 's' : ''}</span>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        {eqs.map(eq => (
                          <div key={eq.id} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '7px 10px', borderRadius: '6px', background: colors.background.base, border: `1px solid ${colors.border.faint}` }}>
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <p style={{ margin: 0, color: colors.text.primary, fontWeight: 700, fontSize: '13px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{eq.nom}</p>
                              {eq.club && <p style={{ margin: '1px 0 0', color: colors.text.dim, fontSize: '11px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{eq.club}</p>}
                            </div>
                            {eq.est_hote && <span style={{ background: colors.accent.blue + '1a', color: colors.accent.blue, borderRadius: '6px', padding: '2px 7px', fontSize: '10px', fontWeight: 700, flexShrink: 0 }}>Hôte</span>}
                            {!readOnly && <button onClick={() => supprimerEquipe(eq.id)} title="Retirer" style={{ background: 'none', border: 'none', color: colors.text.dim, cursor: 'pointer', padding: '2px', display: 'flex', flexShrink: 0 }}><IcoX /></button>}
                          </div>
                        ))}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}

            {!readOnly && equipes.length >= 2 && (
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '8px' }}>
                <button onClick={genererPlanningAuto} className={CLASSE_BOUTON} style={st.btnSolid}>
                  Générer le planning · {equipes.length} équipes · {tournoi.nb_terrains} terrain{tournoi.nb_terrains > 1 ? 's' : ''}
                </button>
                <button onClick={tirageAuSort} style={{ ...st.btnGhost, background: colors.background.raised, border: `1px solid ${colors.border.strong}`, padding: '10px 16px', borderRadius: '6px' }}>
                  <IcoShuffle /> Tirage au sort des poules
                </button>
              </div>
            )}
          </div>
        )}

        {onglet === 'planning' && (
          <div>
            {matchs.length === 0 ? (
              <div style={{ ...st.card, textAlign: 'center', padding: '40px' }}>
                <p style={{ color: colors.text.dim }}>Ajoutez des équipes puis générez le planning.</p>
                <button onClick={() => setOnglet('equipes')} style={st.btnSolid}>← Gérer les équipes</button>
              </div>
            ) : (() => {
              const parHeure = {}
              matchs.forEach(mt => { (parHeure[mt.heure_debut] ||= []).push(mt) })
              const numerosTerrains = [...new Set(matchs.map(mt => mt.terrain).filter(Boolean))].sort((a, b) => a - b)
              return <>
                <LegendeTerrains numeros={numerosTerrains} colors={colors} />
                {Object.entries(parHeure).sort(([a], [b]) => a.localeCompare(b)).map(([heure, mts]) => (
                <div key={heure} style={{ marginBottom: '16px' }}>
                  <div style={{ color: colors.text.primary, fontWeight: 700, fontSize: '14px', marginBottom: '8px' }}>{heure?.slice(0, 5)}</div>
                  {mts.sort((a, b) => a.terrain - b.terrain).map(mt => {
                    const ea = getEquipe(mt.equipe_a_id), eb = getEquipe(mt.equipe_b_id)
                    return (
                      <div key={mt.id} style={{ ...st.card, marginBottom: '8px', padding: '14px 18px', display: 'flex', alignItems: 'center', gap: '14px', borderLeft: `4px solid ${couleurTerrain(mt.terrain)}` }}>
                        <PastilleTerrain numero={mt.terrain} />
                        {mt.phase === 'poule' ? (
                          <span style={{ background: colors.accent.blue + '20', color: colors.accent.blue, borderRadius: '4px', padding: '2px 10px', fontSize: '11px', fontWeight: 700, minWidth: '56px', textAlign: 'center' }}>Poule {mt.poule}</span>
                        ) : (
                          <span style={{ background: colors.accent.purple + '20', color: colors.accent.purple, borderRadius: '4px', padding: '2px 10px', fontSize: '11px', fontWeight: 700, textAlign: 'center' }}>{PHASE_LABEL[mt.phase] || mt.phase}</span>
                        )}
                        <span style={{ color: colors.text.primary, fontWeight: 600, flex: 1, textAlign: 'right', fontSize: '13px' }}>{ea?.nom || '?'}</span>
                        <span style={{ color: colors.text.disabled, fontWeight: 700, padding: '0 10px' }}>vs</span>
                        <span style={{ color: colors.text.primary, fontWeight: 600, flex: 1, fontSize: '13px' }}>{eb?.nom || '?'}</span>
                        {mt.statut === 'termine'
                          ? <span style={{ fontWeight: 700, color: colors.text.primary, minWidth: '50px', textAlign: 'center' }}>{mt.score_a} - {mt.score_b}</span>
                          : <span style={{ background: colors.accent.amber + '20', color: colors.accent.amber, borderRadius: '4px', padding: '2px 10px', fontSize: '11px', fontWeight: 700 }}>À jouer</span>}
                        {!readOnly && (
                          <div style={{ display: 'flex', gap: '4px' }}>
                            <button onClick={() => ajusterHoraire(mt.id, -5)} style={{ ...st.iconBtn(colors.text.dim), width: 'auto', padding: '0 6px', fontSize: '11px', fontWeight: 700 }} title="Décaler -5 min">-5</button>
                            <button onClick={() => ajusterHoraire(mt.id, 5)} style={{ ...st.iconBtn(colors.text.dim), width: 'auto', padding: '0 6px', fontSize: '11px', fontWeight: 700 }} title="Décaler +5 min">+5</button>
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              ))}
              </>
            })()}
            {!readOnly && matchs.length > 0 && (
              <button onClick={genererPlanningAuto} style={{ ...st.btnGhost, fontSize: '12px', marginTop: '4px' }}><IcoRefresh /> Régénérer</button>
            )}
          </div>
        )}

        {onglet === 'resultats' && (
          <div>
            {matchs.length === 0 ? (
              <div style={{ ...st.card, textAlign: 'center', padding: '40px' }}><p style={{ color: colors.text.dim }}>Générez d'abord le planning.</p></div>
            ) : (
              <>
                {!readOnly && (
                  <div style={{ background: colors.accent.blue + '15', border: `1px solid ${colors.accent.blue}30`, borderRadius: '6px', padding: '12px 14px', marginBottom: '16px', color: colors.accent.blue, fontSize: '12px', lineHeight: 1.5 }}>
                    Pour valider un score : clique sur les deux champs (marqués « ? » tant qu'ils sont vides) et saisis un chiffre dans chacun — y compris 0 pour un 0-0. La coche verte ne s'active qu'une fois les deux scores renseignés.
                  </div>
                )}
                {poules.map(poule => (
                  <div key={poule} style={{ ...st.card, marginBottom: '12px' }}>
                    <div style={{ color: colors.text.primary, fontWeight: 700, fontSize: '14px', marginBottom: '14px' }}>Poule {poule}</div>
                    {matchs.filter(mt => mt.poule === poule).map(ligneMatch)}
                  </div>
                ))}

                {!readOnly && tournoi.format && tournoi.format !== 'poules' && matchsPoule.length > 0 && (
                  <div style={{ ...st.card, marginBottom: '16px', borderColor: colors.accent.green + '44' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                      <div>
                        <div style={{ color: colors.text.primary, fontWeight: 700, fontSize: '14px', marginBottom: '4px' }}><span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}><Icone icone={Trophy} />Phase finale</span></div>
                        <div style={{ color: colors.text.dim, fontSize: '12px' }}>
                          {matchsPoule.filter(m => m.statut === 'termine').length} / {matchsPoule.length} matchs de poule terminés
                        </div>
                      </div>
                      <button onClick={genererPhaseFinale} className={CLASSE_BOUTON} style={st.btnSolid}>
                        {matchsElim.length > 0 ? <><Icone icone={RefreshCw} />Regénérer</> : <><Icone icone={Zap} />Générer</>}
                      </button>
                    </div>
                  </div>
                )}

                {PHASE_ORDRE.filter(ph => matchsElim.some(mt => mt.phase === ph)).map(phase => (
                  <div key={phase} style={{ ...st.card, marginBottom: '12px' }}>
                    <div style={{ color: colors.accent.purple, fontWeight: 700, fontSize: '14px', marginBottom: '14px' }}>{PHASE_LABEL[phase]}</div>
                    {matchsElim.filter(mt => mt.phase === phase).map(ligneMatch)}
                  </div>
                ))}

                {!readOnly && (() => {
                  const chaineElimination = [['huitieme', 'quart'], ['quart', 'demi'], ['demi', 'finale']]
                  for (const [actuelle, suivante] of chaineElimination) {
                    const matchsActuelle = matchsElim.filter(mt => mt.phase === actuelle)
                    const matchsSuivante = matchsElim.filter(mt => mt.phase === suivante)
                    const actuelleTerminee = matchsActuelle.length > 0 && matchsActuelle.every(mt => mt.statut === 'termine')
                    const suivanteAGenerer = matchsSuivante.length === 0 || matchsSuivante.some(mt => !mt.equipe_a_id || !mt.equipe_b_id)
                    if (actuelleTerminee && suivanteAGenerer) {
                      return (
                        <button onClick={() => genererTourSuivant(actuelle, suivante)} style={{ ...st.btnSolid, marginTop: '4px' }}>
                          {suivante === 'finale' ? <><Icone icone={Trophy} />Générer la finale</> : <><Icone icone={Zap} />{`Générer les ${PHASE_LABEL[suivante].toLowerCase()}`}</>}
                        </button>
                      )
                    }
                  }
                  return null
                })()}
              </>
            )}
          </div>
        )}

        {onglet === 'classement' && (
          <div>
            {poules.length === 0 ? (
              <div style={{ color: colors.text.disabled, textAlign: 'center', padding: '30px' }}>Ajoutez des équipes pour voir le classement</div>
            ) : poules.map(poule => {
              const classement = calculerClassement(equipes, matchs, poule)
              return (
                <div key={poule} style={{ ...st.card, marginBottom: '12px', overflowX: 'auto' }}>
                  <div style={{ color: colors.text.primary, fontWeight: 700, fontSize: '14px', marginBottom: '14px' }}>Poule {poule}</div>
                  <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '480px' }}>
                    <thead>
                      <tr>{['#', 'Équipe', 'J', 'V', 'N', 'D', 'BP', 'BC', 'Diff', 'Fair-play', 'Pts'].map(h => (
                        <th key={h} style={{ background: colors.background.raised, padding: '8px 10px', textAlign: 'left', color: colors.text.dim, fontSize: '11px', fontWeight: 700 }}>{h}</th>
                      ))}</tr>
                    </thead>
                    <tbody>
                      {classement.map((s, i) => (
                        <tr key={s.equipe.id} style={{ background: i === 0 ? colors.accent.green + '11' : 'transparent' }}>
                          <td style={{ padding: '8px 10px', borderBottom: `1px solid ${colors.border.faint}`, fontFamily: police.titre, fontSize: '16px', fontWeight: 700, color: i < 2 ? colors.text.primary : colors.text.dim }}>{i + 1}</td>
                          <td style={{ padding: '8px 10px', borderBottom: `1px solid ${colors.border.faint}`, color: colors.text.primary, fontWeight: 600 }}>{s.equipe.nom}</td>
                          <td style={{ padding: '8px 10px', borderBottom: `1px solid ${colors.border.faint}`, color: colors.text.secondary }}>{s.j}</td>
                          <td style={{ padding: '8px 10px', borderBottom: `1px solid ${colors.border.faint}`, color: colors.text.primary }}>{s.v}</td>
                          <td style={{ padding: '8px 10px', borderBottom: `1px solid ${colors.border.faint}`, color: colors.text.secondary }}>{s.n}</td>
                          <td style={{ padding: '8px 10px', borderBottom: `1px solid ${colors.border.faint}`, color: colors.accent.red }}>{s.d}</td>
                          <td style={{ padding: '8px 10px', borderBottom: `1px solid ${colors.border.faint}`, color: colors.text.secondary }}>{s.bp}</td>
                          <td style={{ padding: '8px 10px', borderBottom: `1px solid ${colors.border.faint}`, color: colors.text.secondary }}>{s.bc}</td>
                          <td style={{ padding: '8px 10px', borderBottom: `1px solid ${colors.border.faint}`, color: s.diff >= 0 ? colors.accent.success : colors.accent.red }}>{s.diff > 0 ? '+' : ''}{s.diff}</td>
                          <td style={{ padding: '8px 10px', borderBottom: `1px solid ${colors.border.faint}`, color: colors.text.dim, fontSize: '12px' }}><span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}><Carton couleur={colors.accent.amber} />{s.cj}</span> <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}><Carton couleur={colors.accent.red} />{s.cr}</span></td>
                          <td style={{ padding: '8px 10px', borderBottom: `1px solid ${colors.border.faint}`, fontWeight: 800, color: colors.text.primary, fontSize: '14px' }}>{s.pts}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            })}
          </div>
        )}

        {onglet === 'buteurs' && (() => {
          const stats = {}
          buteurs.forEach(b => {
            const cle = `${b.nom_joueur}_${b.equipe_id}`
            if (!stats[cle]) stats[cle] = { nom: b.nom_joueur, prenom: b.prenom_joueur, numero: b.numero_maillot, equipe: getEquipe(b.equipe_id)?.nom || '', total: 0 }
            stats[cle].total += b.nb_buts
          })
          const classementButeurs = Object.values(stats).sort((a, b) => b.total - a.total)
          return (
            <div style={{ ...st.card, overflowX: 'auto' }}>
              {classementButeurs.length === 0 ? (
                <div style={{ color: colors.text.disabled, textAlign: 'center', padding: '30px' }}>Aucun buteur enregistré — ajoute-les depuis l'onglet Résultats, sous chaque match terminé.</div>
              ) : (
                <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '420px' }}>
                  <thead>
                    <tr>{['#', 'Joueur', 'Équipe', 'Buts'].map(h => (
                      <th key={h} style={{ background: colors.background.raised, padding: '8px 10px', textAlign: 'left', color: colors.text.dim, fontSize: '11px', fontWeight: 700 }}>{h}</th>
                    ))}</tr>
                  </thead>
                  <tbody>
                    {classementButeurs.map((j, i) => (
                      <tr key={`${j.nom}_${j.equipe}_${i}`} style={{ background: i === 0 ? colors.accent.green + '11' : 'transparent' }}>
                        <td style={{ padding: '8px 10px', borderBottom: `1px solid ${colors.border.faint}`, fontFamily: police.titre, fontSize: '16px', fontWeight: 700, color: i < 2 ? colors.text.primary : colors.text.dim }}>{i + 1}</td>
                        <td style={{ padding: '8px 10px', borderBottom: `1px solid ${colors.border.faint}` }}>
                          <div style={{ color: colors.text.primary, fontWeight: 700 }}>{j.prenom} {j.nom}</div>
                          {j.numero != null && <div style={{ color: colors.text.disabled, fontSize: '11px' }}>#{j.numero}</div>}
                        </td>
                        <td style={{ padding: '8px 10px', borderBottom: `1px solid ${colors.border.faint}`, color: colors.text.secondary, fontSize: '13px' }}>{j.equipe}</td>
                        <td style={{ padding: '8px 10px', borderBottom: `1px solid ${colors.border.faint}`, fontWeight: 800, color: colors.text.primary, fontSize: '16px' }}>
                          {j.total} <span style={{ fontSize: '12px', fontWeight: 400, color: colors.text.dim }}>but{j.total > 1 ? 's' : ''}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )
        })()}

        {onglet === 'inscriptions' && (
          <GestionInscriptions prix={tournoi.prix_inscription_equipe} inscriptions={inscriptions} onChange={setInscriptions} readOnly={readOnly} />
        )}

        {onglet === 'palmares' && <PalmaresVotes tournoiId={tournoi.id} equipes={equipes} />}
        {onglet === 'sponsors' && <TournoiSponsors tournoi={tournoi} st={st} colors={colors} />}

        {onglet === 'reglages' && !readOnly && (
          <div style={{ maxWidth: 560, display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={st.card}>
              <h3 style={{ margin: '0 0 16px', fontFamily: police.titre, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.01em', fontSize: '18px', color: colors.text.primary }}>Format du tournoi</h3>
              {[
                { value: 'poules', label: 'Championnat / Poules uniquement', desc: 'Classement final par points, pas de phase éliminatoire' },
                { value: 'poules_elimination', label: 'Poules + Élimination directe', desc: "Les meilleurs de chaque poule s'affrontent en demi-finales et finale" },
                { value: 'poules_minichampionnat', label: 'Poules + Mini-championnat', desc: 'Les qualifiés forment une nouvelle poule finale' },
                { value: 'elimination', label: 'Élimination directe uniquement', desc: 'Tableau à partir des équipes engagées, pas de poules' },
              ].map(f => (
                <div key={f.value}
                  onClick={async () => {
                    const { data } = await supabase.from('tournois_organises').update({ format: f.value }).eq('id', tournoi.id).select().single()
                    if (data) setTournoi(data)
                  }}
                  style={{ display: 'flex', alignItems: 'flex-start', gap: '12px', padding: '14px', marginBottom: '8px', borderRadius: '6px', cursor: 'pointer', border: `2px solid ${tournoi.format === f.value ? colors.accent.green : colors.border.strong}`, background: tournoi.format === f.value ? colors.accent.green + '11' : colors.background.raised }}>
                  <div style={{ width: '18px', height: '18px', borderRadius: '50%', border: `2px solid ${tournoi.format === f.value ? colors.accent.green : colors.border.strong}`, background: tournoi.format === f.value ? colors.accent.green : 'transparent', flexShrink: 0, marginTop: '2px' }} />
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '14px', marginBottom: '4px', color: colors.text.primary }}>{f.label}</div>
                    <div style={{ color: colors.text.dim, fontSize: '12px' }}>{f.desc}</div>
                  </div>
                </div>
              ))}
            </div>

            {(tournoi.format === 'poules_elimination' || tournoi.format === 'poules_minichampionnat') && (() => {
              const parPoule = reglagesForm.qualifies_par_poule || 2
              const rangSuivant = parPoule + 1
              return (
              <div style={st.card}>
                <h3 style={{ margin: '0 0 16px', fontFamily: police.titre, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.01em', fontSize: '18px', color: colors.text.primary }}>Qualification pour la phase finale</h3>
                <div style={{ marginBottom: '16px' }}>
                  <label style={st.label}>Qualifiés automatiques par poule</label>
                  <select value={parPoule} onChange={e => setReglagesForm(f => ({ ...f, qualifies_par_poule: parseInt(e.target.value) }))} style={st.input}>
                    <option value={1}>1 — le premier de chaque poule</option>
                    <option value={2}>2 — les deux premiers de chaque poule</option>
                  </select>
                </div>
                <label style={st.label}>Meilleurs {rangSuivant}e qualifiés (en plus des {parPoule} premier{parPoule > 1 ? 's' : ''} de chaque poule)</label>
                <select value={reglagesForm.qualifies_meilleurs_troisiemes} onChange={e => setReglagesForm(f => ({ ...f, qualifies_meilleurs_troisiemes: parseInt(e.target.value) }))} style={st.input}>
                  {Array.from({ length: poules.length + 1 }, (_, k) => k).map(k => (
                    <option key={k} value={k}>{k === 0 ? 'Aucun' : k === poules.length ? `Tous les ${rangSuivant}e (${k}) = ${rangSuivant} premiers/poule` : `${k} meilleur${k > 1 ? 's' : ''} ${rangSuivant}e`}</option>
                  ))}
                </select>
                {(() => {
                  const q = poules.length * parPoule + reglagesForm.qualifies_meilleurs_troisiemes
                  const ok = [2, 4, 8, 16].includes(q)
                  const tours = { 2: 'Finale', 4: 'Demi-finales, finale', 8: 'Quarts, demi-finales, finale', 16: 'Huitièmes, quarts, demi-finales, finale' }
                  return (
                    <div style={{ marginTop: '10px', fontSize: '12px', color: ok ? colors.accent.success : colors.accent.amber, fontWeight: 600 }}>
                      {ok
                        ? `${q} qualifiés — ${tours[q]}`
                        : `${q} qualifiés — ajuste le nombre de qualifiés par poule ou de meilleurs ${rangSuivant}e pour tomber sur 2, 4, 8 ou 16 qualifiés`}
                    </div>
                  )
                })()}
              </div>
              )
            })()}

          <div style={{ ...st.card, maxWidth: 560 }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '12px' }}>
              <div>
                <label style={st.label}>Heure de début</label>
                <input type="time" value={reglagesForm.heure_debut} onChange={e => setReglagesForm(f => ({ ...f, heure_debut: e.target.value }))} style={st.input} />
              </div>
              <div>
                <label style={st.label}>Nb terrains</label>
                <input type="number" min="1" value={reglagesForm.nb_terrains} onChange={e => setReglagesForm(f => ({ ...f, nb_terrains: parseInt(e.target.value) || 1 }))} style={st.input} />
              </div>
              <div>
                <label style={st.label}>Équipes/poule</label>
                <select value={reglagesForm.nb_equipes_poule} onChange={e => setReglagesForm(f => ({ ...f, nb_equipes_poule: parseInt(e.target.value) }))} style={st.input}>
                  {[3, 4, 5, 6].map(n => <option key={n} value={n}>{n}</option>)}
                </select>
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginTop: '12px' }}>
              <div>
                <label style={st.label}>Durée d'un match (min)</label>
                <input type="number" min="1" value={reglagesForm.duree_match} onChange={e => setReglagesForm(f => ({ ...f, duree_match: parseInt(e.target.value) || 1 }))} style={st.input} />
              </div>
              <div>
                <label style={st.label}>Pause entre matchs (min)</label>
                <input type="number" min="0" value={reglagesForm.pause_minutes} onChange={e => setReglagesForm(f => ({ ...f, pause_minutes: parseInt(e.target.value) || 0 }))} style={st.input} />
              </div>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', marginTop: '12px' }}>
              <div style={{ flex: '1 1 140px', minWidth: 0 }}>
                <label style={st.label}>Heure de fin</label>
                <input type="time" value={reglagesForm.heure_fin} onChange={e => setReglagesForm(f => ({ ...f, heure_fin: e.target.value }))} style={st.input} />
              </div>
              <div style={{ flex: '2 1 220px', alignSelf: 'end' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', height: '38px' }}>
                  <input type="checkbox" checked={Number(reglagesForm.pause_midi_duree) > 0}
                    onChange={e => setReglagesForm(f => ({ ...f, pause_midi_duree: e.target.checked ? DUREE_PAUSE_MIDI_DEFAUT : 0 }))}
                    style={{ width: '18px', height: '18px', accentColor: colors.accent.green, cursor: 'pointer' }} />
                  <span style={{ fontSize: '13px', fontWeight: 700, color: colors.text.primary }}>Pause déjeuner</span>
                  <span style={{ fontSize: '12px', color: colors.text.dim }}>{Number(reglagesForm.pause_midi_duree) > 0 ? '' : '— aucune, les matchs s\'enchaînent'}</span>
                </label>
              </div>
            </div>
            {Number(reglagesForm.pause_midi_duree) > 0 && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '12px', marginTop: '12px' }}>
                <div>
                  <label style={st.label}>Début pause midi</label>
                  <input type="time" value={reglagesForm.pause_midi_debut} onChange={e => setReglagesForm(f => ({ ...f, pause_midi_debut: e.target.value }))} style={st.input} />
                </div>
                <div>
                  <label style={st.label}>Durée pause midi</label>
                  <select value={reglagesForm.pause_midi_duree} onChange={e => setReglagesForm(f => ({ ...f, pause_midi_duree: parseInt(e.target.value) }))} style={st.input}>
                    {/* Durée hors liste (ancien tournoi) conservée telle quelle */}
                    {[...new Set([...DUREES_PAUSE_MIDI, Number(reglagesForm.pause_midi_duree)])].sort((a, b) => a - b).map(d => (
                      <option key={d} value={d}>{libelleDuree(d)}</option>
                    ))}
                  </select>
                </div>
              </div>
            )}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '12px', marginTop: '12px' }}>
              <div>
                <label style={st.label}>Prix d'inscription par équipe (€)</label>
                <input type="number" min="0" step="0.01" placeholder="0.00" value={reglagesForm.prix_inscription_equipe} onChange={e => setReglagesForm(f => ({ ...f, prix_inscription_equipe: e.target.value }))} style={st.input} />
              </div>
              <div>
                <label style={st.label}>Nombre d'équipes total</label>
                <input type="number" min="2" value={reglagesForm.nb_equipes_prevues} onChange={e => setReglagesForm(f => ({ ...f, nb_equipes_prevues: parseInt(e.target.value) || 2 }))} style={st.input} />
              </div>
              <div>
                <label style={st.label}>Dont payantes (invitées)</label>
                <input type="number" min="0" value={reglagesForm.nb_equipes_payantes} onChange={e => setReglagesForm(f => ({ ...f, nb_equipes_payantes: parseInt(e.target.value) || 0 }))} style={st.input} />
              </div>
            </div>
            {Number(reglagesForm.prix_inscription_equipe) > 0 && (
              <div style={{ color: colors.text.primary, fontSize: '12px', fontWeight: 600, marginTop: '8px' }}>
                Recette prévisionnelle : {(Number(reglagesForm.prix_inscription_equipe) * (reglagesForm.nb_equipes_payantes || 0)).toFixed(2)}€
                <span style={{ color: colors.text.disabled, fontWeight: 400 }}> (l'équipe hôte ne paie pas)</span>
              </div>
            )}
            <div style={{ marginTop: '12px' }}>
              <label style={st.label}>Coût d'organisation (€)</label>
              <input type="number" min="0" step="0.01" placeholder="0.00" value={reglagesForm.cout_organisation} onChange={e => setReglagesForm(f => ({ ...f, cout_organisation: e.target.value }))} style={st.input} />
            </div>
            <button onClick={sauvegarderReglages} disabled={reglagesSaving} className={CLASSE_BOUTON} style={{ ...st.btnSolid, opacity: reglagesSaving ? 0.6 : 1, marginTop: '16px' }}>
              {reglagesSaving ? 'Enregistrement…' : 'Enregistrer — puis régénère le planning pour appliquer'}
            </button>
          </div>
          </div>
        )}

        {/* ── Tutoriel interactif : spotlight sur l'onglet réel de l'étape en cours ── */}
        {tourEtape >= 0 && tourRect && (() => {
          const step = TOUR_STEPS[tourEtape]
          if (!step) return null
          const pad = 6
          const box = { top: tourRect.top - pad, left: tourRect.left - pad, width: tourRect.width + pad * 2, height: tourRect.height + pad * 2 }
          const TOOLTIP_W = 300
          const placeRight = window.innerWidth - (box.left + box.width) > TOOLTIP_W + 24
          let ttTop = placeRight ? box.top : box.top + box.height + 14
          let ttLeft = placeRight ? box.left + box.width + 14 : box.left
          ttLeft = Math.min(Math.max(12, ttLeft), window.innerWidth - TOOLTIP_W - 12)
          ttTop = Math.min(Math.max(12, ttTop), window.innerHeight - 220)
          return (
            <>
              <div onClick={fermerTour} style={{ position: 'fixed', inset: 0, zIndex: 4000 }} />
              <div style={{
                position: 'fixed', top: box.top, left: box.left, width: box.width, height: box.height,
                borderRadius: '6px', border: `2px solid ${colors.accent.green}`, pointerEvents: 'none',
                boxShadow: `0 0 0 9999px rgba(0,0,0,0.65), 0 0 18px ${colors.accent.green}a0`,
                zIndex: 4001, transition: 'top 0.2s ease, left 0.2s ease, width 0.2s ease, height 0.2s ease',
              }} />
              <div onClick={e => e.stopPropagation()} style={{
                position: 'fixed', top: ttTop, left: ttLeft, width: TOOLTIP_W, zIndex: 4002,
                background: colors.background.surface, border: `1px solid ${colors.border.default}`,
                borderRadius: '6px', padding: '16px', boxShadow: '0 12px 32px rgba(0,0,0,0.5)',
              }}>
                <div style={{ fontSize: '11px', color: colors.text.primary, fontWeight: 700, marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  Étape {tourEtape + 1} / {TOUR_STEPS.length}
                </div>
                <div style={{ color: colors.text.primary, fontWeight: 800, fontSize: '15px', marginBottom: '6px' }}>{step.titre}</div>
                <p style={{ color: colors.text.secondary, fontSize: '13px', lineHeight: 1.5, margin: '0 0 14px' }}>{step.texte}</p>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <button onClick={fermerTour} style={{ background: 'none', border: 'none', color: colors.text.dim, fontSize: '12px', cursor: 'pointer', padding: 0 }}>
                    Passer
                  </button>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    {tourEtape > 0 && (
                      <button onClick={() => setTourEtape(tourEtape - 1)} style={{ background: 'none', border: `1px solid ${colors.border.default}`, color: colors.text.secondary, borderRadius: '6px', padding: '7px 12px', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}>
                        Précédent
                      </button>
                    )}
                    {tourEtape < TOUR_STEPS.length - 1 ? (
                      <button onClick={() => setTourEtape(tourEtape + 1)} style={{ background: colors.accent.brand, color: colors.accent.onBrand, border: 'none', borderRadius: '6px', padding: '7px 14px', fontSize: '12px', fontWeight: 800, cursor: 'pointer' }}>
                        Suivant
                      </button>
                    ) : (
                      <button onClick={fermerTour} style={{ background: colors.accent.brand, color: colors.accent.onBrand, border: 'none', borderRadius: '6px', padding: '7px 14px', fontSize: '12px', fontWeight: 800, cursor: 'pointer' }}>
                        Terminer
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </>
          )
        })()}
      </div>
    )
  }

  return null
}

// Gestion des inscriptions reçues via le lien public /tournoi/:code/inscription
// (TournoiInscription.jsx) — composant autonome avec son propre useColors(),
// même précédent que AlertesClub dans DashboardClub.jsx. `inscriptions`/
// `onChange` viennent du parent (déjà chargées dans chargerDetail), pas de
// requête de chargement séparée ici.
function GestionInscriptions({ prix, inscriptions, onChange, readOnly }) {
  const colors = useColors()
  const [detailOuvert, setDetailOuvert] = useState(null)

  async function changerStatut(id, statut) {
    const { data, error } = await supabase.from('tournois_inscriptions').update({ statut }).eq('id', id).select('*, tournois_inscriptions_joueurs(*)').single()
    if (error) { console.error('changerStatut inscription error:', error); alert('Erreur : ' + error.message); return }
    onChange(prev => prev.map(i => (i.id === id ? data : i)))
    // Email au référent + à chaque joueur ayant une adresse — best-effort,
    // ne bloque pas la validation si Resend échoue (même logique que
    // envoyer-invitation, un email raté ne doit pas annuler une action déjà
    // actée en base).
    if (statut === 'validee') {
      supabase.functions.invoke('send-tournament-email', { body: { inscription_id: id } })
        .then(({ error: mailErr }) => { if (mailErr) console.error('send-tournament-email error:', mailErr) })
    }
  }

  const couleurStatut = { en_attente: colors.accent.amber, validee: colors.accent.success, refusee: colors.accent.red }
  const labelStatut = { en_attente: 'En attente', validee: 'Validée', refusee: 'Refusée' }

  if (inscriptions.length === 0) {
    return (
      <div style={{ background: colors.background.surface, border: `1px solid ${colors.border.faint}`, borderRadius: '6px', textAlign: 'center', padding: '40px' }}>
        <p style={{ color: colors.text.disabled, margin: 0 }}>Aucune inscription reçue pour l'instant.</p>
        <p style={{ color: colors.text.dim, fontSize: '13px', margin: '6px 0 0' }}>Partage le lien d'inscription aux équipes depuis le haut de cette page.</p>
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      {inscriptions.map(ins => (
        <div key={ins.id} style={{ background: colors.background.surface, border: `1px solid ${colors.border.faint}`, borderRadius: '6px', padding: '18px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '10px' }}>
            <div>
              <div style={{ color: colors.text.primary, fontWeight: 700, fontSize: '16px' }}>{ins.nom_club}{ins.categorie ? ` · ${ins.categorie}` : ''}</div>
              <div style={{ color: colors.text.dim, fontSize: '13px', marginTop: '4px' }}>
                {ins.nom_referent} · {ins.email_referent}{ins.telephone_referent ? ` · ${ins.telephone_referent}` : ''}
              </div>
              <div style={{ display: 'flex', gap: '10px', marginTop: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                <span style={{ color: colors.text.dim, fontSize: '12px' }}>{ins.tournois_inscriptions_joueurs?.length || 0} joueur{(ins.tournois_inscriptions_joueurs?.length || 0) > 1 ? 's' : ''}</span>
                <span style={{ color: colors.text.dim, fontSize: '12px' }}>{ins.mode_paiement}</span>
                {prix > 0 && <span style={{ color: colors.text.dim, fontSize: '12px' }}>{ins.montant_paye}/{prix}€</span>}
                <EtiquetteStatut colors={colors} couleur={couleurStatut[ins.statut]} libelle={labelStatut[ins.statut]} />
              </div>
              {ins.message && <div style={{ color: colors.text.dim, fontSize: '12px', marginTop: '8px', fontStyle: 'italic' }}>« {ins.message} »</div>}
            </div>
            <div style={{ display: 'flex', gap: '6px', flexDirection: 'column' }}>
              {!readOnly && ins.statut !== 'validee' && (
                <button onClick={() => changerStatut(ins.id, 'validee')} style={{ background: colors.accent.brand, color: colors.accent.onBrand, border: 'none', borderRadius: '6px', padding: '6px 12px', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}>Valider</button>
              )}
              {!readOnly && ins.statut !== 'refusee' && (
                <button onClick={() => changerStatut(ins.id, 'refusee')} style={{ background: colors.accent.red + '15', color: colors.accent.red, border: `1px solid ${colors.accent.red}40`, borderRadius: '6px', padding: '6px 12px', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}>Refuser</button>
              )}
              <button onClick={() => setDetailOuvert(detailOuvert === ins.id ? null : ins.id)} style={{ background: 'none', border: 'none', color: colors.text.primary, fontSize: '12px', fontWeight: 700, cursor: 'pointer', padding: '4px 0' }}>
                {detailOuvert === ins.id ? 'Masquer' : 'Joueurs'}
              </button>
            </div>
          </div>

          {detailOuvert === ins.id && (
            <div style={{ marginTop: '16px', borderTop: `1px solid ${colors.border.faint}`, paddingTop: '16px', overflowX: 'auto' }}>
              {(ins.tournois_inscriptions_joueurs || []).length === 0 ? (
                <p style={{ color: colors.text.disabled, fontSize: '13px', margin: 0 }}>Aucun joueur renseigné.</p>
              ) : (
                <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '400px' }}>
                  <thead>
                    <tr>{['#', 'Prénom', 'Nom', 'Maillot', 'Email'].map(h => (
                      <th key={h} style={{ background: colors.background.raised, padding: '6px 10px', textAlign: 'left', color: colors.text.dim, fontSize: '11px', fontWeight: 700 }}>{h}</th>
                    ))}</tr>
                  </thead>
                  <tbody>
                    {ins.tournois_inscriptions_joueurs.map((j, i) => (
                      <tr key={j.id}>
                        <td style={{ padding: '6px 10px', borderBottom: `1px solid ${colors.border.faint}`, color: colors.text.disabled }}>{i + 1}</td>
                        <td style={{ padding: '6px 10px', borderBottom: `1px solid ${colors.border.faint}` }}>{j.prenom}</td>
                        <td style={{ padding: '6px 10px', borderBottom: `1px solid ${colors.border.faint}`, fontWeight: 600 }}>{j.nom}</td>
                        <td style={{ padding: '6px 10px', borderBottom: `1px solid ${colors.border.faint}`, color: colors.text.primary }}>{j.numero_maillot ? `#${j.numero_maillot}` : '—'}</td>
                        <td style={{ padding: '6px 10px', borderBottom: `1px solid ${colors.border.faint}`, color: colors.text.dim, fontSize: '12px' }}>{j.email || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

// Résultat des votes distinctions (Phase E) soumis via la page publique
// /tournoi/:code/voter/:code (TournoiVote.jsx) — lecture réservée au club
// (RLS tournois_votes_manage_select), pas de callback onChange : rechargé
// à chaque ouverture de l'onglet plutôt que tenu à jour par le parent (les
// votes arrivent de l'extérieur, pas d'une action locale à répercuter).
function PalmaresVotes({ tournoiId, equipes }) {
  const colors = useColors()
  const [votes, setVotes] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    supabase.from('tournois_votes').select('*').eq('tournoi_id', tournoiId)
      .then(({ data }) => { setVotes(data || []); setLoading(false) })
  }, [tournoiId])

  if (loading) return null

  const distinctions = calculerPalmares(votes, equipes)

  return (
    <div>
      <div style={{ color: colors.text.dim, fontSize: '13px', marginBottom: '20px' }}>
        {votes.length} équipe{votes.length > 1 ? 's ont' : ' a'} voté
      </div>
      {distinctions.map(d => (
        <div key={d.key} style={{ background: colors.background.surface, border: `1px solid ${colors.border.faint}`, borderRadius: '6px', padding: '20px 24px', marginBottom: '14px' }}>
          <div style={{ color: colors.text.dim, fontSize: '11px', fontWeight: 700, marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>{d.label}</div>
          {d.valeur ? (
            <>
              <div style={{ fontWeight: 800, fontSize: '18px', color: colors.text.primary }}>{d.valeur}</div>
              {d.detail && <div style={{ color: colors.text.dim, fontSize: '13px', marginTop: '4px' }}>{d.detail}</div>}
            </>
          ) : (
            <div style={{ color: colors.text.disabled, fontSize: '14px' }}>Aucun vote pour l'instant</div>
          )}
        </div>
      ))}
    </div>
  )
}
