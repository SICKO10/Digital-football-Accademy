import { useEffect, useState } from 'react'
import { supabase } from '../supabase'
import { normaliserHeure, normaliserCle, trouverFeuilleAvecDonnees } from '../lib/excelImport'
import { enqueueIARequest, libelleStatutGroq } from '../lib/groqQueue'
import { labelCategorie } from '../lib/categories'
import { useColors } from '../lib/theme'
import { X } from 'lucide-react'
import { TitreEcran, Icone } from './identite'
import { styleCarte, styleEtiquette, styleChamp, styleBoutonPrincipal, styleBoutonSecondaire, couleurCraie, CLASSE_BOUTON, CLASSE_BOUTON_SECONDAIRE, CLASSE_CLIQUABLE, CLASSE_CHAMP } from '../lib/identite'
import { police, forme } from '../tokens'
import { useWindowWidth } from '../hooks/useWindowWidth'
import { ZONES, couleurZone } from '../lib/terrainZones'

const IcoCrayon = () => <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z"/></svg>
const IcoCorbeille = () => <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/></svg>
const IcoAlerte = () => <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
const IcoChevronG = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
const IcoChevronD = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6"/></svg>

const JOURS = [
  { val: 'lundi', label: 'Lundi' },
  { val: 'mardi', label: 'Mardi' },
  { val: 'mercredi', label: 'Mercredi' },
  { val: 'jeudi', label: 'Jeudi' },
  { val: 'vendredi', label: 'Vendredi' },
  { val: 'samedi', label: 'Samedi' },
  { val: 'dimanche', label: 'Dimanche' },
]

const TYPES_TERRAIN = [
  { val: 'foot_11', label: 'Foot à 11' },
  { val: 'foot_8', label: 'Foot à 8' },
  { val: '5c5', label: '5 contre 5' },
  { val: 'autre', label: 'Autre' },
]

// ZONES/ZONE_COLORS_FIXES/couleurZone : cf. lib/terrainZones.js — déplacées
// hors de ce fichier pour que TerrainsLiberesWidget (widget Accueil, jamais
// lazy) n'ait plus besoin d'importer tout ce composant juste pour ces
// constantes (cf. commentaire en tête de lib/terrainZones.js).

// Zones disponibles selon le type réel du terrain (cf. règle club : foot à 11
// = 1 demi-terrain par équipe, foot à 8/5 contre 5 = jusqu'à 5 groupes). Un
// terrain "autre" (non classé) ne propose que "plein", faute de règle connue.
const zonesDisponibles = (typeTerrain) => {
  if (typeTerrain === 'foot_11') return ZONES.filter(z => ['plein', 'demi-A', 'demi-B'].includes(z.val))
  if (typeTerrain === 'foot_8' || typeTerrain === '5c5') return ZONES.filter(z => z.val === 'plein' || z.val.startsWith('zone-'))
  return [ZONES[0]]
}

// Couleur de secours pour une équipe sans couleur choisie (club_categories.couleur
// nulle) — palette fixe, indexée sur l'ordre des catégories pour rester stable
// d'un rendu à l'autre tant que la liste de catégories ne change pas.
const PALETTE_EQUIPES = ['#4ade80', '#60a5fa', '#f97316', '#a78bfa', '#f43f5e', '#22d3ee', '#fbbf24', '#34d399', '#818cf8', '#f472b6']
const couleurEquipe = (nomEquipe, categories) => {
  const idx = categories.findIndex(c => `${c.nom} ${c.equipe || ''}`.trim() === (nomEquipe || '').trim())
  if (idx === -1) return null
  return categories[idx]?.couleur || PALETTE_EQUIPES[idx % PALETTE_EQUIPES.length]
}

const creneauVide = (terrainId) => ({
  id: null, terrain_id: terrainId || '', equipe: '', educateur_id: '',
  jour: 'lundi', heure_debut: '', heure_fin: '', zone: 'plein',
})

const normaliserJour = (val) => JOURS.find(j => normaliserCle(val).includes(j.val))?.val || ''
const normaliserZone = (val) => ZONES.find(z => z.val === String(val || '').trim().toLowerCase())?.val || 'plein'

// date.toISOString() convertit en UTC — en France (UTC+1/+2), minuit local
// devient 22h/23h la veille en UTC, donc .toISOString().split('T')[0] renvoie
// la date de la veille. Reconstruit la date à partir des composants LOCAUX
// (année/mois/jour), jamais via toISOString, pour rester alignée avec les
// dates stockées en base (YYYY-MM-DD, sans fuseau) et avec labelCourt
// (toLocaleDateString, déjà en local).
const dateLocaleStr = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

// Les 7 dates (lundi→dimanche) de la semaine affichée, décalée de
// `offsetSemaines` par rapport à la semaine courante (0 = cette semaine,
// -1 = précédente, +1 = suivante). JOURS est déjà ordonné lundi→dimanche,
// donc son index correspond directement au décalage depuis le lundi.
const getDatesSemaine = (offsetSemaines = 0) => {
  const aujourdHui = new Date()
  const jourISO = aujourdHui.getDay() || 7 // Date.getDay() : 0=dimanche → 7 pour rester en semaine ISO (1=lundi)
  const lundi = new Date(aujourdHui)
  lundi.setDate(aujourdHui.getDate() - jourISO + 1 + offsetSemaines * 7)

  return JOURS.map((j, i) => {
    const date = new Date(lundi)
    date.setDate(lundi.getDate() + i)
    return {
      val: j.val,
      label: j.label,
      dateStr: dateLocaleStr(date),
      labelCourt: date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }),
    }
  })
}

// Deux créneaux se chevauchent si leurs horaires se recoupent (bornes
// incluses côté début, exclues côté fin — un créneau qui finit à 18:00 ne
// chevauche pas celui qui commence à 18:00).
const seChevauchent = (a, b) => a.heure_debut < b.heure_fin && b.heure_debut < a.heure_fin

// Durée estimée d'un match pour la détection de conflit (matchs_equipe n'a
// pas d'heure de fin en base, contrairement aux créneaux) — 2h, valeur
// raisonnable pour un match + échauffement, jamais persistée.
const DUREE_MATCH_MIN = 120
const heureFinMatch = (heureDebut) => {
  if (!heureDebut) return null
  const [h, m] = heureDebut.split(':').map(Number)
  const total = h * 60 + m + DUREE_MATCH_MIN
  return `${String(Math.floor(total / 60) % 24).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

// Jour de la semaine (lundi..dimanche, cf. JOURS) pour une date donnée — sert
// à comparer un match (daté) aux créneaux récurrents (jour de semaine).
const jourDepuisDate = (dateStr) => {
  const jsDay = new Date(`${dateStr}T12:00:00`).getDay() // 0=dimanche..6=samedi
  return JOURS[(jsDay + 6) % 7].val
}

// Palette locale du composant, calculée depuis les couleurs du thème (clair/sombre
// et couleur du club) et le kit d'identité : plus de couleurs écrites en dur.
const useSt = () => {
  const colors = useColors()
  return {
    colors,
    input: { ...styleChamp(colors), fontSize: '14px', padding: '6px 10px', minHeight: '36px' },
    label: { ...styleEtiquette(colors), marginBottom: '4px', display: 'block' },
    card: { ...styleCarte(colors), padding: '1.25rem' },
    bg: colors.background.base, bgRaised: colors.background.raised,
    border: colors.border.default, borderStrong: colors.border.strong,
    text: colors.text.primary, textDim: colors.text.secondary, textFaint: colors.text.dim, textGhost: colors.text.dim,
    overlaySubtle: 'rgba(127, 127, 127, 0.08)', alertBg: colors.background.surface,
  }
}

export default function PlanningTerrains({ clubId, mode = 'dirigeant', userId, equipeActiveId, readOnly = false }) {
  const st = useSt()
  const { colors } = st
  // Couleur du club (jamais en texte) et texte posé dessus, recalculé par le moteur de palette.
  const marque = colors.accent.brand
  const surMarque = colors.accent.onBrand
  const isMobile = useWindowWidth() < 768
  // Bouton de choix (onglet, terrain) : plein à la couleur du club quand il est actif.
  const boutonChoix = actif => ({
    flexShrink: 0, minHeight: '36px', padding: '0 14px', borderRadius: forme.rayonCarte, cursor: 'pointer',
    fontFamily: police.texte, fontSize: '13px', fontWeight: 600, whiteSpace: 'nowrap',
    background: actif ? marque : 'transparent', color: actif ? surMarque : colors.text.primary,
    border: `1px solid ${actif ? 'transparent' : colors.border.strong}`,
  })
  const estDirigeant = mode === 'dirigeant' && !readOnly
  const [vue, setVue] = useState('planning') // 'configuration' | 'planning'

  const [terrains, setTerrains] = useState([])
  const [loadingTerrains, setLoadingTerrains] = useState(true)
  const [terrainActif, setTerrainActif] = useState(null)
  const [terrainEdits, setTerrainEdits] = useState({}) // { [id]: { nom, type } } édition en cours
  const [showAddTerrain, setShowAddTerrain] = useState(false)
  const [newTerrain, setNewTerrain] = useState({ nom: '', type: 'foot_11' })
  const [savingTerrain, setSavingTerrain] = useState(false)

  const [planning, setPlanning] = useState([])
  const [loadingPlanning, setLoadingPlanning] = useState(true)
  const [educateurs, setEducateurs] = useState([])
  const [categories, setCategories] = useState([]) // club_categories — équipes du club, pour le sélecteur + la couleur par équipe
  const [heuresClub, setHeuresClub] = useState({ ouverture: '08:00', fermeture: '22:00' })
  const [reclamingId, setReclamingId] = useState(null)
  const [semaineOffset, setSemaineOffset] = useState(0) // 0 = semaine courante, -1 = précédente, +1 = suivante
  const [jourMobile, setJourMobile] = useState(null) // téléphone : jour affiché (null = aujourd'hui, ou lundi hors semaine courante)
  const [alertOuvert, setAlertOuvert] = useState(false)
  const [exceptions, setExceptions] = useState([]) // planning_terrains_exceptions de la semaine affichée
  const [matchsSemaine, setMatchsSemaine] = useState([]) // matchs_equipe de toutes les catégories du club, semaine affichée — utilisé pour la grille (badges/conflits) de la semaine visible uniquement
  const [matchsSansTerrainTous, setMatchsSansTerrainTous] = useState([]) // TOUS les matchs à domicile sans terrain_id, sans limite à la semaine affichée : l'alerte "Terrain à planifier" du dashboard club peut pointer vers un match d'une semaine future, qui doit rester assignable même si le planning affiche "cette semaine" par défaut à l'arrivée

  const [formCreneau, setFormCreneau] = useState(null) // creneauVide() ou creneau existant en édition, ou null si fermé
  const [savingCreneau, setSavingCreneau] = useState(false)
  const [liberating, setLiberating] = useState({}) // { [id]: bool }
  const [menuCreneau, setMenuCreneau] = useState(null) // clé `${id}_${date}` du créneau dont les actions dirigeant sont dépliées

  const [showImport, setShowImport] = useState(false)
  const [importLignes, setImportLignes] = useState([])
  const [importing, setImporting] = useState(false)
  const [importError, setImportError] = useState(null)
  const [iaStatus, setIaStatus] = useState(null)

  const chargerTerrains = async () => {
    setLoadingTerrains(true)
    const { data } = await supabase.from('terrains').select('*').eq('club_id', clubId).order('created_at')
    setTerrains(data || [])
    if (data?.length && !terrainActif) setTerrainActif(data[0].id)
    setLoadingTerrains(false)
  }

  const chargerPlanning = async () => {
    setLoadingPlanning(true)
    const { data } = await supabase.from('planning_terrains').select('*').eq('club_id', clubId).order('heure_debut')
    setPlanning(data || [])
    setLoadingPlanning(false)
  }

  const chargerEducateurs = async () => {
    const { data } = await supabase.from('club_educateurs').select('educateur_id, educateur:profiles_public!club_educateurs_educateur_id_fkey(prenom, nom)').eq('club_id', clubId).eq('statut', 'accepte')
    setEducateurs(data || [])
  }

  const chargerCategories = async () => {
    const { data } = await supabase.from('club_categories').select('id, nom, equipe, educateur_id, couleur').eq('club_id', clubId).order('nom')
    setCategories(data || [])
  }

  const chargerHeuresClub = async () => {
    const { data } = await supabase.from('profiles_public').select('planning_heure_ouverture, planning_heure_fermeture').eq('id', clubId).maybeSingle()
    if (data) setHeuresClub({ ouverture: (data.planning_heure_ouverture || '08:00').slice(0, 5), fermeture: (data.planning_heure_fermeture || '22:00').slice(0, 5) })
  }

  // Exceptions ponctuelles (libération/remplacement pour une date précise,
  // cf. planning_terrains_exceptions) de la semaine affichée uniquement —
  // une exception dont la date est passée n'est jamais chargée ici, donc le
  // créneau de base reprend automatiquement sans purge à faire.
  const chargerExceptions = async (offset) => {
    const dates = getDatesSemaine(offset)
    const { data } = await supabase.from('planning_terrains_exceptions').select('*')
      .eq('club_id', clubId).gte('date_exception', dates[0].dateStr).lte('date_exception', dates[6].dateStr)
    setExceptions(data || [])
  }

  // Matchs À DOMICILE de toutes les catégories affiliées au club (pas
  // seulement celle de l'éducateur qui consulte), pour la semaine affichée.
  // Un match à l'extérieur ne se joue pas sur un terrain du club, donc n'a
  // rien à faire dans ce planning (domicile=false exclu à la source).
  // Rattachés à un terrain via terrain_id quand renseigné ; sinon affichés à
  // part dans "Matchs sans terrain assigné" (cf. matchsSansTerrainTous).
  const chargerMatchsSemaine = async (offset) => {
    const ids = educateurs.map(e => e.educateur_id)
    if (ids.length === 0) { setMatchsSemaine([]); return }
    const dates = getDatesSemaine(offset)
    const { data } = await supabase.from('matchs_equipe').select('id, date, heure, adversaire, domicile, educateur_id, terrain_id, club_categorie_id')
      .in('educateur_id', ids).eq('domicile', true).gte('date', dates[0].dateStr).lte('date', dates[6].dateStr)
    setMatchsSemaine(data || [])
  }

  // Tous les matchs à domicile sans terrain, sans borne de semaine — affiché à
  // part de la grille pour rester atteignable même quand le match visé (ex:
  // par l'alerte "Terrain à planifier" du dashboard club) n'est pas dans la
  // semaine affichée par défaut à l'ouverture (semaineOffset revient à 0).
  const chargerMatchsSansTerrain = async () => {
    const ids = educateurs.map(e => e.educateur_id)
    if (ids.length === 0) { setMatchsSansTerrainTous([]); return }
    const aujourdhui = getDatesSemaine(0)[0].dateStr
    const { data } = await supabase.from('matchs_equipe').select('id, date, heure, adversaire, domicile, educateur_id, terrain_id, club_categorie_id')
      .in('educateur_id', ids).eq('domicile', true).is('terrain_id', null).gte('date', aujourdhui).order('date')
    setMatchsSansTerrainTous(data || [])
  }

  useEffect(() => {
    if (!clubId) return
    chargerTerrains()
    chargerPlanning()
    chargerEducateurs()
    chargerCategories()
    chargerHeuresClub()

    const channel = supabase
      .channel(`planning_terrains_${clubId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'planning_terrains', filter: `club_id=eq.${clubId}` }, () => {
        chargerPlanning()
      })
      .subscribe()

    return () => { supabase.removeChannel(channel) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clubId])

  useEffect(() => {
    if (!clubId) return
    chargerExceptions(semaineOffset)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clubId, semaineOffset])

  useEffect(() => {
    if (!clubId) return
    chargerMatchsSemaine(semaineOffset)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clubId, semaineOffset, educateurs])

  useEffect(() => {
    if (!clubId) return
    chargerMatchsSansTerrain()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clubId, educateurs])

  // ── Configuration terrains (dirigeant) ──────────────────────────────────────
  const ajouterTerrain = async () => {
    if (!newTerrain.nom.trim()) return
    // Optimistic : le formulaire se referme tout de suite sans attendre la
    // réponse Supabase, qui continue en arrière-plan. Erreur → réouvert
    // avec la saisie intacte.
    const snapshot = { ...newTerrain }
    setSavingTerrain(true)
    setNewTerrain({ nom: '', type: 'foot_11' })
    setShowAddTerrain(false)
    const { error } = await supabase.from('terrains').insert({ club_id: clubId, nom: snapshot.nom.trim(), type: snapshot.type })
    setSavingTerrain(false)
    if (error) {
      alert('Erreur : ' + error.message)
      setNewTerrain(snapshot)
      setShowAddTerrain(true)
      return
    }
    await chargerTerrains()
  }

  const modifierTerrainChamp = (id, champ, valeur) => {
    setTerrainEdits(prev => ({ ...prev, [id]: { nom: prev[id]?.nom ?? terrains.find(t => t.id === id)?.nom ?? '', type: prev[id]?.type ?? terrains.find(t => t.id === id)?.type ?? 'autre', [champ]: valeur } }))
  }

  const sauvegarderTerrain = async (id) => {
    const edit = terrainEdits[id]
    if (!edit) return
    // Optimistic : sort du mode édition tout de suite sans attendre la
    // réponse Supabase. Erreur → l'édition se rouvre (aucune vérification
    // d'erreur n'existait avant, on en ajoute a minima pour ne pas échouer
    // silencieusement maintenant que l'UI ne réagit plus au retour serveur).
    setTerrainEdits(prev => { const next = { ...prev }; delete next[id]; return next })
    const { error } = await supabase.from('terrains').update({ nom: edit.nom.trim(), type: edit.type }).eq('id', id)
    if (error) {
      alert('Erreur : ' + error.message)
      setTerrainEdits(prev => ({ ...prev, [id]: edit }))
      return
    }
    await chargerTerrains()
  }

  const toggleActifTerrain = async (t) => {
    // Optimistic : la ligne bascule tout de suite dans la liste locale
    // plutôt que d'attendre la réponse Supabase puis un rechargement complet.
    setTerrains(prev => prev.map(x => x.id === t.id ? { ...x, actif: !t.actif } : x))
    const { error } = await supabase.from('terrains').update({ actif: !t.actif }).eq('id', t.id)
    if (error) {
      setTerrains(prev => prev.map(x => x.id === t.id ? { ...x, actif: t.actif } : x))
      alert('Erreur : ' + error.message)
    }
  }

  const supprimerTerrain = async (id) => {
    if (!confirm('Supprimer ce terrain ? Tous les créneaux associés seront aussi supprimés.')) return
    await supabase.from('terrains').delete().eq('id', id)
    if (terrainActif === id) setTerrainActif(null)
    await chargerTerrains()
    await chargerPlanning()
  }

  // ── Créneaux (dirigeant) ─────────────────────────────────────────────────────
  const sauvegarderCreneau = async () => {
    if (!formCreneau.terrain_id || !formCreneau.heure_debut || !formCreneau.heure_fin) return
    const payload = {
      club_id: clubId,
      terrain_id: formCreneau.terrain_id,
      equipe: formCreneau.equipe.trim() || null,
      educateur_id: formCreneau.educateur_id || null,
      jour: formCreneau.jour,
      heure_debut: formCreneau.heure_debut,
      heure_fin: formCreneau.heure_fin,
      zone: formCreneau.zone || 'plein',
    }
    // Optimistic : le formulaire se ferme tout de suite sans attendre la
    // réponse Supabase, qui continue en arrière-plan. Erreur → réouvert
    // avec la saisie intacte.
    const snapshot = { ...formCreneau }
    setSavingCreneau(true)
    setFormCreneau(null)
    const { error } = snapshot.id
      ? await supabase.from('planning_terrains').update(payload).eq('id', snapshot.id)
      : await supabase.from('planning_terrains').insert(payload)
    setSavingCreneau(false)
    if (error) {
      alert('Erreur : ' + error.message)
      setFormCreneau(snapshot)
      return
    }
    await chargerPlanning()
  }

  const supprimerCreneau = async (id) => {
    if (!confirm('Supprimer ce créneau ?')) return
    await supabase.from('planning_terrains').delete().eq('id', id)
    await chargerPlanning()
  }

  // ── Import Excel/CSV (dirigeant) ─────────────────────────────────────────────
  const telechargerTemplate = async () => {
    const XLSX = await import('xlsx')
    const headers = ['Terrain', 'Équipe', 'Éducateur', 'Jour (lundi-dimanche)', 'Heure début (HH:MM)', 'Heure fin (HH:MM)']
    const exemple = [terrains[0]?.nom || 'Terrain principal', 'U15 A', 'Jean Dupont', 'mardi', '18:00', '19:30']
    const ws = XLSX.utils.aoa_to_sheet([headers, exemple])
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Planning terrains')
    XLSX.writeFile(wb, 'template_planning_terrains.xlsx')
  }

  const nomEducateurDeLigne = (e) => `${e.educateur?.prenom || ''} ${e.educateur?.nom || ''}`.trim()

  // Import Excel/CSV du planning : lit le fichier et envoie directement son
  // contenu brut à l'IA (même modèle/file d'attente que les autres scans IA
  // de l'app, cf. enqueueGroqRequest), sans tenter de détecter/valider des
  // en-têtes ou colonnes nous-mêmes au préalable — les fichiers réels
  // (grilles par semaine, tableaux croisés, en-têtes sur plusieurs lignes...)
  // ne rentrent pas de façon fiable dans un mapping de colonnes fixe, et
  // l'IA s'en sort largement mieux. Alimente le tableau d'aperçu éditable
  // (importLignes) — aucun insert direct : le dirigeant garde la main pour
  // corriger/valider avant "Valider l'import".
  const handleFichierImport = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    setImportError(null)
    const ext = file.name.split('.').pop().toLowerCase()
    if (!['xlsx', 'xls', 'csv'].includes(ext)) {
      setImportError('Format non supporté. Utilise un fichier .xlsx ou .csv (depuis Numbers : exporte en .xlsx ou .csv au préalable).')
      e.target.value = ''
      return
    }
    setImporting(true)
    setIaStatus(null)
    try {
      const XLSX = await import('xlsx')
      const buf = await file.arrayBuffer()
      const wb = XLSX.read(buf, { type: 'array' })
      const { sheet: feuilleTrouvee } = trouverFeuilleAvecDonnees(wb, s => XLSX.utils.sheet_to_json(s, { header: 1, defval: '' })) || {}
      const feuille = feuilleTrouvee || wb.Sheets[wb.SheetNames[0]]
      const grille = XLSX.utils.sheet_to_json(feuille, { header: 1, defval: '' })
      // Liste "position: valeur" des cellules non vides plutôt qu'un dump ligne
      // par ligne : une grille complexe (planning par semaine, tableau croisé)
      // peut avoir bien plus de 30 colonnes utiles, et la plupart des cellules
      // d'un planning sont vides — les lister toutes gaspillait des tokens sans
      // rien apporter. Chaque cellule garde sa position (Lx = ligne, Cy =
      // colonne) pour que l'IA puisse reconstituer quelles valeurs sont sur la
      // même ligne/colonne. "0" exclu (souvent une cellule de mise en forme
      // vide plutôt qu'une vraie donnée). Plafonné à 150 cellules : au-delà,
      // le fichier est trop dense pour tenir dans le contexte du modèle —
      // avertit plutôt que de tronquer silencieusement.
      const cellsNonVides = []
      grille.slice(0, 55).forEach((row, i) => {
        row.forEach((cell, j) => {
          const val = String(cell ?? '').trim()
          // Valeur bornée à 200 caractères (limite du serveur, cf. api/_promptsIA.js).
          if (val && val !== '0') cellsNonVides.push({ l: i + 1, c: j + 1, v: val.slice(0, 200) })
        })
      })
      if (cellsNonVides.length === 0) throw new Error('Fichier vide ou illisible.')
      if (cellsNonVides.length > 150) {
        console.warn(`Import planning terrains IA : ${cellsNonVides.length} cellules non vides détectées, seules les 150 premières sont envoyées à l'IA.`)
      }
      // Prompt construit côté serveur (api/_promptsIA.js, texte inchangé) :
      // seules les cellules (150 max) et les noms de terrains partent du
      // navigateur ; droits vérifiés côté serveur (édition « terrains »).
      const data = await enqueueIARequest('import_planning', {
        clubId,
        cellules: cellsNonVides.slice(0, 150),
        terrains: terrains.map(t => t.nom),
      }, setIaStatus)
      if (data.error) throw new Error(data.error.message || JSON.stringify(data.error))
      const raw = data.choices?.[0]?.message?.content || ''
      const text = raw.replace(/<think>[\s\S]*?<\/think>/g, '').trim()
      const jsonMatch = text.match(/\[[\s\S]*\]/)
      if (!jsonMatch) throw new Error("L'IA n'a pas pu analyser ce fichier.")
      const extraits = JSON.parse(jsonMatch[0])
      if (!Array.isArray(extraits) || extraits.length === 0) throw new Error('Aucun créneau détecté dans ce fichier.')

      const mapped = extraits.map(c => {
        const terrain = terrains.find(t => normaliserCle(t.nom) === normaliserCle(c.terrain))
        const educateur = educateurs.find(e => normaliserCle(nomEducateurDeLigne(e)) === normaliserCle(c.educateur))
        return {
          _id: crypto.randomUUID(),
          terrain_id: terrain?.id || '',
          equipe: (c.equipe || '').trim(),
          educateur_id: educateur?.educateur_id || '',
          jour: normaliserJour(c.jour) || 'lundi',
          heure_debut: normaliserHeure(c.heure_debut) || '',
          heure_fin: normaliserHeure(c.heure_fin) || '',
          zone: normaliserZone(c.zone),
        }
      }).filter(l => l.equipe || l.heure_debut || l.heure_fin)

      if (mapped.length === 0) throw new Error("L'IA n'a trouvé aucun créneau exploitable dans ce fichier.")
      setImportLignes(mapped)
    } catch (err) {
      setImportError(err.message)
    }
    setImporting(false)
    setIaStatus(null)
    e.target.value = ''
  }

  const modifierLigneImport = (id, champ, valeur) => {
    setImportLignes(prev => prev.map(l => (l._id === id ? { ...l, [champ]: valeur } : l)))
  }

  const supprimerLigneImport = (id) => setImportLignes(prev => prev.filter(l => l._id !== id))

  const validerImport = async () => {
    const valides = importLignes.filter(l => l.terrain_id && l.heure_debut && l.heure_fin)
    if (valides.length === 0) return
    setImporting(true)
    const payload = valides.map(l => ({
      club_id: clubId,
      terrain_id: l.terrain_id,
      equipe: l.equipe.trim() || null,
      educateur_id: l.educateur_id || null,
      jour: l.jour,
      heure_debut: l.heure_debut,
      heure_fin: l.heure_fin,
      zone: l.zone || 'plein',
    }))
    const { error } = await supabase.from('planning_terrains').insert(payload)
    setImporting(false)
    if (error) { alert('Erreur lors de l\'import : ' + error.message); return }
    setImportLignes([])
    setShowImport(false)
    await chargerPlanning()
  }

  // ── Libération / remplacement ponctuel (éducateur) ──────────────────────────
  // planning_terrains reste le gabarit récurrent (jamais modifié ici) ; toute
  // libération ou remplacement passe par une exception datée
  // (planning_terrains_exceptions), via les fonctions SECURITY DEFINER
  // dédiées (aucune policy UPDATE/INSERT n'est ouverte aux éducateurs sur ces
  // tables — RLS ne permet pas de restreindre une écriture à "seulement mes
  // propres créneaux/exceptions").
  const libererCreneauDate = async (creneau, dateStr, liberer) => {
    const cle = `${creneau.id}_${dateStr}`
    setLiberating(prev => ({ ...prev, [cle]: true }))
    const { error } = await supabase.rpc('liberer_creneau_date', { p_creneau_id: creneau.id, p_date: dateStr, p_liberer: liberer })
    setLiberating(prev => ({ ...prev, [cle]: false }))
    if (error) { alert('Erreur : ' + error.message); return }
    await chargerExceptions(semaineOffset)
  }

  const reclamerCreneauDate = async (creneau, dateStr) => {
    const cle = `${creneau.id}_${dateStr}`
    setReclamingId(cle)
    const { error } = await supabase.rpc('reclamer_creneau_date', { p_creneau_id: creneau.id, p_date: dateStr, p_club_categorie_id: equipeActiveId || null })
    setReclamingId(null)
    if (error) { alert('Erreur : ' + error.message); return }
    await chargerExceptions(semaineOffset)
  }

  // Rend un créneau réclamé (type 'remplacement' → redevient 'liberation',
  // à nouveau disponible pour un autre éducateur ou le titulaire d'origine).
  const annulerReclamationDate = async (creneau, dateStr) => {
    const cle = `${creneau.id}_${dateStr}`
    setReclamingId(cle)
    const { error } = await supabase.rpc('annuler_reclamation_date', { p_creneau_id: creneau.id, p_date: dateStr })
    setReclamingId(null)
    if (error) { alert('Erreur : ' + error.message); return }
    await chargerExceptions(semaineOffset)
  }

  // Dirigeant uniquement : annule une exception (le créneau de base reprend
  // pour cette date) — accès direct autorisé par RLS (policy dirigeant), pas
  // besoin d'une fonction dédiée comme pour les éducateurs.
  const supprimerException = async (exceptionId) => {
    if (!confirm('Supprimer cette exception ? Le créneau de base reprendra pour cette date.')) return
    await supabase.from('planning_terrains_exceptions').delete().eq('id', exceptionId)
    await chargerExceptions(semaineOffset)
  }

  const nomEducateur = (educateurId) => {
    const e = educateurs.find(x => x.educateur_id === educateurId)
    return e ? `${e.educateur?.prenom || ''} ${e.educateur?.nom || ''}`.trim() : ''
  }

  const creneauxDuJour = (jour) => planning
    .filter(c => c.terrain_id === terrainActif && c.jour === jour)
    .sort((a, b) => a.heure_debut.localeCompare(b.heure_debut))

  // Seulement les matchs affectés au terrain actif — un match sans terrain
  // n'apparaît plus ici (cf. matchsSansTerrainTous, liste à part).
  const matchsDuJour = (dateStr) => matchsSemaine
    .filter(m => m.date === dateStr && m.terrain_id === terrainActif)
    .sort((a, b) => (a.heure || '').localeCompare(b.heure || ''))

  // Fusionne un créneau du gabarit avec son exception (s'il y en a une) pour
  // UNE date précise — vue "effective" utilisée uniquement pour l'affichage
  // et la détection de conflit, jamais persistée telle quelle.
  const creneauPourDate = (c, dateStr) => {
    const exception = exceptions.find(e => e.creneau_id === c.id && e.date_exception === dateStr)
    if (!exception) return { ...c, exception: null, libere: false, estRemplacement: false }
    if (exception.type === 'liberation') {
      return { ...c, exception, libere: true, libere_par: exception.libere_par, estRemplacement: false }
    }
    // remplacement : une autre équipe occupe ce créneau, ce jour-là uniquement
    return { ...c, exception, libere: false, estRemplacement: true, equipe: exception.equipe_remplacante || c.equipe, educateur_id: exception.educateur_id }
  }

  // Conflits d'un match sur un terrain donné, à sa date/heure — contre les
  // créneaux récurrents (gabarit, exceptions incluses) ET les autres matchs
  // du même terrain/jour. Règle métier : un terrain "foot à 11" est occupé en
  // entier par un match (toute zone confondue, y compris demi-A/demi-B —
  // un vrai match prend toute la largeur même si l'entraînement s'y partage
  // habituellement en demi-terrains) ; les autres formats (foot à 8, 5 contre
  // 5) suivent la même règle de partage par zone que les créneaux entre eux
  // (le match, qui n'a pas de zone, est traité comme "plein").
  const conflitsMatch = (match, terrainId) => {
    if (!terrainId || !match.heure) return []
    const terrain = terrains.find(t => t.id === terrainId)
    const ignorerZone = terrain?.type === 'foot_11'
    const jour = jourDepuisDate(match.date)
    const horaireMatch = { heure_debut: match.heure, heure_fin: heureFinMatch(match.heure) }

    const conflitsCreneaux = planning
      .filter(c => c.terrain_id === terrainId && c.jour === jour)
      .map(c => creneauPourDate(c, match.date))
      .filter(c => !c.libere && (ignorerZone || (c.zone || 'plein') === 'plein') && seChevauchent(horaireMatch, c))

    const conflitsAutresMatchs = matchsSemaine
      .filter(m => m.id !== match.id && m.terrain_id === terrainId && m.date === match.date && m.heure)
      .filter(m => seChevauchent(horaireMatch, { heure_debut: m.heure, heure_fin: heureFinMatch(m.heure) }))

    return [...conflitsCreneaux, ...conflitsAutresMatchs]
  }

  const [assigningMatchId, setAssigningMatchId] = useState(null)

  // Conflits d'un match à sa propre date, en interrogeant la base plutôt que
  // les états `exceptions`/`matchsSemaine` (bornés à la semaine affichée) :
  // matchsSansTerrainTous peut contenir un match d'une semaine future, pour
  // laquelle ces états ne contiennent pas les bonnes données.
  const conflitsMatchLive = async (match, terrainId) => {
    if (!match.heure) return []
    const terrain = terrains.find(t => t.id === terrainId)
    const ignorerZone = terrain?.type === 'foot_11'
    const jour = jourDepuisDate(match.date)
    const horaireMatch = { heure_debut: match.heure, heure_fin: heureFinMatch(match.heure) }

    const [{ data: creneauxJour }, { data: exceptionsJour }, { data: autresMatchs }] = await Promise.all([
      supabase.from('planning_terrains').select('id, heure_debut, heure_fin, zone, equipe').eq('terrain_id', terrainId).eq('jour', jour),
      supabase.from('planning_terrains_exceptions').select('creneau_id, type, equipe_remplacante').eq('club_id', clubId).eq('date_exception', match.date),
      supabase.from('matchs_equipe').select('id, heure, adversaire').eq('terrain_id', terrainId).eq('date', match.date).neq('id', match.id),
    ])

    const conflitsCreneaux = (creneauxJour || [])
      .map(c => {
        const exception = (exceptionsJour || []).find(e => e.creneau_id === c.id)
        if (!exception) return { ...c, libere: false }
        if (exception.type === 'liberation') return { ...c, libere: true }
        return { ...c, libere: false, equipe: exception.equipe_remplacante || c.equipe }
      })
      .filter(c => !c.libere && (ignorerZone || (c.zone || 'plein') === 'plein') && seChevauchent(horaireMatch, c))

    const conflitsAutresMatchs = (autresMatchs || [])
      .filter(m => m.heure && seChevauchent(horaireMatch, { heure_debut: m.heure, heure_fin: heureFinMatch(m.heure) }))

    return [...conflitsCreneaux, ...conflitsAutresMatchs]
  }

  // Passe par la RPC affecter_terrain_match plutôt qu'un .update() direct :
  // matchs_equipe n'autorise en écriture que l'éducateur propriétaire du match
  // (cf. policy "educateur_matchs"), pas le club — la RPC (security definer)
  // vérifie elle-même que l'appelant a le droit ('terrains' can_edit ou
  // président) avant de ne toucher qu'à terrain_id.
  const assignerTerrainMatch = async (match, terrainId) => {
    if (!terrainId) {
      const { error } = await supabase.rpc('affecter_terrain_match', { p_match_id: match.id, p_terrain_id: null })
      if (error) { alert('Erreur : ' + error.message); return }
      setMatchsSemaine(prev => prev.map(m => m.id === match.id ? { ...m, terrain_id: null } : m))
      return
    }
    setAssigningMatchId(match.id)
    const conflits = await conflitsMatchLive(match, terrainId)
    if (conflits.length > 0) {
      const noms = conflits.map(c => c.equipe || c.adversaire || 'créneau').join(', ')
      if (!window.confirm(`Ce terrain est déjà occupé à cet horaire par : ${noms}.\n\nAffecter quand même ?`)) { setAssigningMatchId(null); return }
    }
    const { error } = await supabase.rpc('affecter_terrain_match', { p_match_id: match.id, p_terrain_id: terrainId })
    setAssigningMatchId(null)
    if (error) { alert('Erreur : ' + error.message); return }
    setMatchsSemaine(prev => prev.map(m => m.id === match.id ? { ...m, terrain_id: terrainId } : m))
    setMatchsSansTerrainTous(prev => prev.filter(m => m.id !== match.id))
  }

  // conflit = un autre créneau du même terrain/jour, sur la MÊME zone, à un
  // horaire qui se chevauche — deux zones différentes (ex: demi-A/demi-B)
  // se partagent légitimement le terrain, ce n'est pas un conflit. Un
  // créneau libéré pour cette date ne compte pas dans les conflits (le
  // terrain est effectivement libre à cet horaire-là).
  // cBase = ligne du gabarit récurrent (planning_terrains) ; dateStr = date
  // précise affichée ; listeBase = tous les créneaux du gabarit de ce
  // terrain/jour, pour la détection de conflit une fois fusionnés eux aussi.
  // Actions communes aux deux affichages (ordinateur et téléphone) :
  // menu du dirigeant, prendre un créneau libéré, rendre un remplacement.
  const renderActionsCreneau = (c, cBase, dateStr, cle) => (
    <>
        {estDirigeant && menuCreneau === cle && (() => {
          const action = { display: 'flex', alignItems: 'center', gap: '7px', width: '100%', padding: '6px 8px', borderRadius: '6px', border: 'none', background: 'transparent', color: st.textDim, fontSize: '11px', fontWeight: 600, cursor: 'pointer', textAlign: 'left', fontFamily: police.texte }
          return (
            <div style={{ marginTop: '8px', paddingTop: '6px', borderTop: `1px solid ${st.border}`, display: 'flex', flexDirection: 'column', gap: '2px' }}>
              <button onClick={() => { setMenuCreneau(null); setFormCreneau({ id: cBase.id, terrain_id: cBase.terrain_id, equipe: cBase.equipe || '', educateur_id: cBase.educateur_id || '', jour: cBase.jour, heure_debut: cBase.heure_debut?.slice(0, 5) || '', heure_fin: cBase.heure_fin?.slice(0, 5) || '', zone: cBase.zone || 'plein' }) }} style={action}>
                <IcoCrayon /> Modifier
              </button>
              {!c.estRemplacement && (
                <button disabled={liberating[cle]} onClick={() => { if (c.libere || window.confirm('Libérer ce créneau ?')) { setMenuCreneau(null); libererCreneauDate(cBase, dateStr, !c.libere) } }} style={action}>
                  <IcoChevronD /> {liberating[cle] ? '...' : c.libere ? 'Annuler la libération' : 'Libérer ce jour'}
                </button>
              )}
              {c.exception && (
                <button onClick={() => { setMenuCreneau(null); supprimerException(c.exception.id) }} title="Le créneau de base reprend" style={action}>
                  <IcoChevronG /> Annuler l'exception
                </button>
              )}
              <button onClick={() => { setMenuCreneau(null); supprimerCreneau(cBase.id) }} style={{ ...action, color: colors.text.primary }}>
                <IcoCorbeille /> Supprimer le créneau
              </button>
            </div>
          )
        })()}

        {c.libere && (estDirigeant || (mode === 'educateur' && cBase.educateur_id !== userId)) && (
          <button onClick={() => reclamerCreneauDate(cBase, dateStr)} disabled={reclamingId === cle}
            className={CLASSE_BOUTON} style={{ ...styleBoutonPrincipal(colors), marginTop: '8px', width: '100%', minHeight: '36px', fontSize: '13px' }}>
            {reclamingId === cle ? '...' : 'Prendre ce créneau'}
          </button>
        )}

        {c.estRemplacement && (estDirigeant || (mode === 'educateur' && c.exception?.educateur_id === userId)) && (
          <button onClick={() => annulerReclamationDate(cBase, dateStr)} disabled={reclamingId === cle}
            style={{ marginTop: '8px', width: '100%', background: st.bgRaised, color: st.textDim, border: `1px solid ${st.border}`, borderRadius: '6px', padding: '6px 10px', fontSize: '11px', fontWeight: 700, cursor: 'pointer', fontFamily: police.texte }}>
            {reclamingId === cle ? '...' : 'Rendre ce créneau'}
          </button>
        )}
    </>
  )

  const renderCreneauCard = (cBase, dateStr, listeBase = []) => {
    const c = creneauPourDate(cBase, dateStr)
    const liste = listeBase.map(x => creneauPourDate(x, dateStr))
    const cle = `${cBase.id}_${dateStr}`
    const zone = c.zone || 'plein'
    const enConflit = !c.libere && liste.some(autre => autre.id !== c.id && !autre.libere && (autre.zone || 'plein') === zone && seChevauchent(c, autre))
    const couleurBord = zone !== 'plein' ? couleurZone(zone, marque) : (c.libere ? marque : st.border)
    // Créneau de l'éducateur connecté : mis en avant (fond teinté + étiquette).
    const estMien = mode === 'educateur' && !c.libere && (c.estRemplacement ? c.exception?.educateur_id === userId : cBase.educateur_id === userId)
    const peutLiberer = mode === 'educateur' && cBase.educateur_id === userId && !c.estRemplacement
    const basculerLiberation = () => { if (c.libere || window.confirm('Libérer ce créneau ?')) libererCreneauDate(cBase, dateStr, !c.libere) }

    // Téléphone : une ligne compacte (horaire à gauche, équipe au centre,
    // action à droite) au lieu d'une grande carte par créneau.
    if (isMobile) {
      const couleurBarre = enConflit ? colors.accent.red : estMien ? marque : (zone !== 'plein' ? couleurZone(zone, marque) : st.border)
      const pastille = (texte, fond, couleur) => (
        <span style={{ fontSize: '11px', fontWeight: 700, color: couleur, background: fond, borderRadius: '999px', padding: '2px 8px', whiteSpace: 'nowrap' }}>{texte}</span>
      )
      return (
        <div key={c.id} style={{
          background: c.libere ? marque + '10' : estMien ? marque + '12' : st.bg,
          border: `1px solid ${enConflit ? colors.accent.red : (estMien || c.libere ? marque + '55' : st.border)}`,
          borderLeft: `4px solid ${couleurBarre}`,
          borderRadius: '8px', padding: '12px 12px 12px 14px', marginBottom: '8px', minWidth: 0,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
            <div style={{ width: '54px', flexShrink: 0 }}>
              <p style={{ margin: 0, fontFamily: police.titre, fontWeight: 700, fontSize: '18px', lineHeight: 1.1, color: st.text, fontVariantNumeric: 'tabular-nums' }}>{c.heure_debut?.slice(0, 5)}</p>
              <p style={{ margin: '2px 0 0', fontSize: '13px', color: st.textFaint, fontVariantNumeric: 'tabular-nums' }}>{c.heure_fin?.slice(0, 5)}</p>
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              {c.libere ? (
                <>
                  <p style={{ margin: 0, fontSize: '15px', fontWeight: 700, color: st.text }}>Créneau libre ce jour</p>
                  <p style={{ margin: '2px 0 0', fontSize: '12px', color: st.textFaint }}>Libéré par {c.libere_par || 'un éducateur'}</p>
                </>
              ) : (
                <p style={{ margin: 0, fontSize: '15px', fontWeight: 700, color: st.text, display: 'flex', alignItems: 'center', gap: '7px', minWidth: 0 }}>
                  {couleurEquipe(c.equipe, categories) && (
                    <span style={{ width: '9px', height: '9px', borderRadius: '50%', background: couleurEquipe(c.equipe, categories), flexShrink: 0 }} />
                  )}
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.equipe || 'Équipe non précisée'}</span>
                </p>
              )}
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px', marginTop: '6px' }}>
                {estMien && pastille('Mon créneau', marque, '#fff')}
                {zone !== 'plein'
                  ? pastille(ZONES.find(z => z.val === zone)?.label || zone, couleurZone(zone, marque) + '26', st.text)
                  : pastille('Terrain entier', st.bgRaised, st.textDim)}
                {c.estRemplacement && pastille('Remplacement', colors.accent.amber + '26', st.text)}
                {!estMien && !c.libere && nomEducateur(c.educateur_id) && (
                  <span style={{ fontSize: '12px', color: st.textFaint, textTransform: 'capitalize', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{nomEducateur(c.educateur_id).toLowerCase()}</span>
                )}
              </div>
              {enConflit && (
                <p style={{ margin: '6px 0 0', fontSize: '12px', color: colors.text.primary, fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}><span style={{ color: colors.accent.red, display: 'flex' }}><IcoAlerte /></span> Même zone qu'un autre créneau</p>
              )}
            </div>
            {estDirigeant ? (
              <button onClick={() => setMenuCreneau(menuCreneau === cle ? null : cle)} title="Actions"
                style={{ flexShrink: 0, width: '40px', height: '40px', borderRadius: '8px', border: `1px solid ${menuCreneau === cle ? st.borderStrong : st.border}`, background: menuCreneau === cle ? st.bgRaised : 'transparent', color: st.textDim, cursor: 'pointer', fontSize: '14px', lineHeight: 1, padding: 0 }}>
                ···
              </button>
            ) : peutLiberer && (
              <button onClick={basculerLiberation} disabled={liberating[cle]}
                style={{ flexShrink: 0, minHeight: '40px', padding: '0 12px', borderRadius: '8px', border: `1px solid ${st.borderStrong}`, background: 'transparent', color: st.text, fontSize: '13px', fontWeight: 600, cursor: 'pointer', fontFamily: police.texte }}>
                {liberating[cle] ? '...' : c.libere ? 'Reprendre' : 'Libérer'}
              </button>
            )}
          </div>
          {renderActionsCreneau(c, cBase, dateStr, cle)}
        </div>
      )
    }

    return (
      <div key={c.id} style={{
        background: c.libere ? marque + '10' : estMien ? marque + '0d' : st.bg,
        border: `1px solid ${enConflit ? colors.accent.red : (c.libere || estMien ? marque + '40' : st.border)}`,
        borderLeft: `3px solid ${enConflit ? colors.accent.red : couleurBord}`,
        borderRadius: '6px', padding: '10px 12px', marginBottom: '8px',
        minWidth: 0, overflow: 'hidden', overflowWrap: 'anywhere',
      }}>
        {/* Horaire puis zone en dessous : côte à côte, l'étiquette de zone
            débordait de la carte dans les colonnes étroites (7 jours). */}
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '6px', minWidth: 0 }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '5px', minWidth: 0, flex: 1 }}>
          <p style={{ margin: 0, fontWeight: 700, color: st.text, fontFamily: police.titre, fontSize: '16px', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
            {c.heure_debut?.slice(0, 5)}<span style={{ color: st.textFaint, fontWeight: 600 }}> – {c.heure_fin?.slice(0, 5)}</span>
          </p>
          {zone !== 'plein' && (
            <span style={{ fontSize: '11px', fontWeight: 600, color: st.text, border: `1px solid ${colors.border.strong}`, boxShadow: `inset 3px 0 0 ${couleurZone(zone, marque)}`, borderRadius: '4px', padding: '1px 7px 1px 10px', whiteSpace: 'nowrap', maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {ZONES.find(z => z.val === zone)?.label || zone}
            </span>
          )}
        </div>
        {/* Dirigeant : actions regroupées derrière ··· (dépliées dans la carte,
            pas en menu flottant — la carte coupe ce qui dépasse) au lieu de
            crayon + corbeille + « Libérer ce jour » sur chaque créneau. */}
        {estDirigeant && (
          <button onClick={() => setMenuCreneau(menuCreneau === cle ? null : cle)} title="Actions"
            style={{ flexShrink: 0, width: '24px', height: '24px', borderRadius: '6px', border: `1px solid ${menuCreneau === cle ? st.borderStrong : st.border}`, background: menuCreneau === cle ? st.bgRaised : 'transparent', color: st.textDim, cursor: 'pointer', fontSize: '12px', lineHeight: 1, padding: 0 }}>
            ···
          </button>
        )}
        </div>
        {enConflit && (
          <p style={{ margin: '4px 0 0', fontSize: '12px', color: colors.text.primary, fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}><span style={{ color: colors.accent.red, display: 'flex' }}><IcoAlerte /></span> Même zone qu'un autre créneau à cet horaire</p>
        )}
        {c.libere ? (
          <p style={{ margin: '4px 0 0', fontSize: '12px', fontWeight: 600, color: st.text }}>Disponible ce jour, libéré par {c.libere_par || 'un éducateur'}</p>
        ) : (
          <>
            {c.estRemplacement && (
              <span style={{ display: 'inline-block', fontSize: '11px', fontWeight: 600, color: colors.text.primary, border: `1px solid ${colors.border.strong}`, boxShadow: `inset 3px 0 0 ${colors.accent.amber}`, borderRadius: '4px', padding: '1px 7px 1px 10px', margin: '4px 0 0' }}>
                Remplacement ce jour
              </span>
            )}
            <p style={{ margin: '6px 0 0', fontSize: '13px', fontWeight: 700, color: st.text, display: 'flex', alignItems: 'center', gap: '6px' }}>
              {couleurEquipe(c.equipe, categories) && (
                <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: couleurEquipe(c.equipe, categories), flexShrink: 0 }} />
              )}
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.equipe || '—'}</span>
            </p>
            {estMien
              ? <span style={{ display: 'inline-block', marginTop: '4px', fontSize: '11px', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: st.text, boxShadow: `inset 0 -2px 0 ${marque}` }}>Mon créneau</span>
              : nomEducateur(c.educateur_id) && <p style={{ margin: '2px 0 0', fontSize: '11px', color: st.textFaint, textTransform: 'capitalize' }}>{nomEducateur(c.educateur_id).toLowerCase()}</p>}
          </>
        )}

        {renderActionsCreneau(c, cBase, dateStr, cle)}

        {mode === 'educateur' && cBase.educateur_id === userId && !c.estRemplacement && (
          <button
            onClick={() => { if (c.libere || window.confirm('Libérer ce créneau ?')) libererCreneauDate(cBase, dateStr, !c.libere) }}
            disabled={liberating[cle]}
            style={c.libere
              ? { marginTop: '8px', width: '100%', background: st.bgRaised, color: st.textDim, border: `1px solid ${st.border}`, borderRadius: '6px', padding: '6px 10px', fontSize: '11px', fontWeight: 700, cursor: 'pointer', fontFamily: police.texte, whiteSpace: 'normal', lineHeight: 1.25 }
              : { marginTop: '10px', width: '100%', background: 'transparent', color: st.textDim, border: `1px solid ${st.border}`, borderRadius: '6px', padding: '6px 8px', fontSize: '11px', fontWeight: 600, cursor: 'pointer', fontFamily: police.texte, whiteSpace: 'normal', lineHeight: 1.25 }}>
            {liberating[cle] ? '...' : c.libere ? 'Annuler la libération' : 'Libérer ce jour'}
          </button>
        )}

      </div>
    )
  }

  const navBtnStyle = { width: 36, height: 36, borderRadius: forme.rayonCarte, border: `1px solid ${st.border}`, background: 'transparent', color: st.text, cursor: 'pointer', fontSize: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center' }

  return (
    <div style={{ width: '100%' }}>
      <TitreEcran titre="Planning des terrains"
        sousTitre={estDirigeant ? "Configure tes terrains et organise l'occupation hebdomadaire." : "Planning de la semaine. Libère un créneau si tu n'en as pas besoin."} />

      {estDirigeant && (
        <div style={{ display: 'flex', gap: '8px', marginBottom: '1.5rem' }}>
          {[['planning', 'Planning'], ['configuration', 'Configuration']].map(([val, label]) => (
            <button key={val} onClick={() => setVue(val)}
              className={CLASSE_CLIQUABLE} aria-pressed={vue === val} style={boutonChoix(vue === val)}>
              {label}
            </button>
          ))}
        </div>
      )}

      {estDirigeant && vue === 'configuration' && (
        <div style={st.card}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
            <p style={{ fontWeight: 700, fontSize: '14px', margin: 0 }}>Mes terrains</p>
            <button onClick={() => setShowAddTerrain(v => !v)}
              className={CLASSE_BOUTON_SECONDAIRE} style={{ ...styleBoutonSecondaire(colors), minHeight: '36px', fontSize: '13px' }}>
              {showAddTerrain ? 'Fermer' : '+ Ajouter un terrain'}
            </button>
          </div>
          {showAddTerrain && (
            <div style={{ display: 'flex', gap: '8px', marginBottom: '14px', flexWrap: 'wrap' }}>
              <input className={CLASSE_CHAMP} style={{ ...st.input, maxWidth: '220px' }} placeholder="Nom (ex: Terrain principal)" value={newTerrain.nom} onChange={e => setNewTerrain(t => ({ ...t, nom: e.target.value }))} />
              <select className={CLASSE_CHAMP} style={{ ...st.input, maxWidth: '160px' }} value={newTerrain.type} onChange={e => setNewTerrain(t => ({ ...t, type: e.target.value }))}>
                {TYPES_TERRAIN.map(t => <option key={t.val} value={t.val}>{t.label}</option>)}
              </select>
              <button onClick={ajouterTerrain} disabled={savingTerrain || !newTerrain.nom.trim()}
                className={CLASSE_BOUTON} style={styleBoutonPrincipal(colors)}>
                {savingTerrain ? 'Ajout...' : 'Ajouter'}
              </button>
            </div>
          )}
          {loadingTerrains ? (
            <p style={{ color: st.textGhost, fontSize: '12px' }}>Chargement...</p>
          ) : terrains.length === 0 ? (
            <p style={{ color: st.textGhost, fontSize: '12px' }}>Aucun terrain configuré pour l'instant.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {terrains.map(t => {
                const edit = terrainEdits[t.id]
                return (
                  <div key={t.id} style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap', background: st.bg, border: `1px solid ${st.border}`, borderRadius: '6px', padding: '10px 12px' }}>
                    <input className={CLASSE_CHAMP} style={{ ...st.input, maxWidth: '220px' }} value={edit?.nom ?? t.nom} onChange={e => modifierTerrainChamp(t.id, 'nom', e.target.value)} />
                    <select className={CLASSE_CHAMP} style={{ ...st.input, maxWidth: '150px' }} value={edit?.type ?? t.type} onChange={e => modifierTerrainChamp(t.id, 'type', e.target.value)}>
                      {TYPES_TERRAIN.map(ty => <option key={ty.val} value={ty.val}>{ty.label}</option>)}
                    </select>
                    <button onClick={() => toggleActifTerrain(t)}
                      className={CLASSE_CLIQUABLE} aria-pressed={!!t.actif} style={{ ...boutonChoix(!!t.actif), minHeight: '32px', padding: '0 12px', fontSize: '12px' }}>
                      {t.actif ? 'Actif' : 'Inactif'}
                    </button>
                    {edit && (
                      <button onClick={() => sauvegarderTerrain(t.id)}
                        className={CLASSE_BOUTON} style={{ ...styleBoutonPrincipal(colors), minHeight: '32px', fontSize: '12px' }}>Enregistrer</button>
                    )}
                    <button type="button" onClick={() => supprimerTerrain(t.id)} aria-label={`Supprimer le terrain ${t.nom}`} className={CLASSE_CLIQUABLE}
                      style={{ marginLeft: 'auto', background: 'none', border: 'none', color: st.textDim, cursor: 'pointer', display: 'inline-flex', padding: '6px' }}><Icone icone={X} /></button>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {(vue === 'planning' || !estDirigeant) && (
        <div>
          {loadingTerrains ? (
            <p style={{ color: st.textGhost, fontSize: '13px' }}>Chargement...</p>
          ) : terrains.length === 0 ? (
            <div style={{ ...st.card, textAlign: 'center', color: st.textFaint }}>
              {estDirigeant ? "Ajoute d'abord un terrain dans l'onglet Configuration." : "Aucun terrain configuré par le club pour l'instant."}
            </div>
          ) : (
            <>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px', marginBottom: '1rem' }}>
                {/* Ordinateur : les boutons terrain prennent toute la largeur disponible et sont plus grands. */}
                <div style={{ display: 'flex', gap: isMobile ? '2px' : '8px', padding: isMobile ? '3px' : '6px', borderRadius: '6px', background: st.bg, border: `1px solid ${st.border}`, overflowX: 'auto', scrollbarWidth: 'none', maxWidth: '100%', ...(isMobile ? {} : { flex: '1 1 100%' }) }}>
                  {terrains.map(t => {
                    const actif = terrainActif === t.id
                    return (
                      <button key={t.id} onClick={() => setTerrainActif(t.id)}
                        className={CLASSE_CLIQUABLE} aria-pressed={actif} style={{ ...boutonChoix(actif), opacity: t.actif ? 1 : 0.7, ...(isMobile ? {} : { flex: '1 1 0', minHeight: '56px', padding: '0 22px', fontSize: '17px', fontWeight: 700 }) }}>
                        {t.nom}{!t.actif ? ' (inactif)' : ''}
                      </button>
                    )
                  })}
                </div>

                {estDirigeant && (
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    <button onClick={() => setFormCreneau(creneauVide(terrainActif))}
                      className={CLASSE_BOUTON} style={styleBoutonPrincipal(colors)}>
                      + Nouveau créneau
                    </button>
                    <button onClick={telechargerTemplate}
                      style={{ background: 'transparent', border: `1px solid ${st.borderStrong}`, color: st.textDim, padding: '9px 16px', borderRadius: '6px', fontSize: '12px', cursor: 'pointer', fontFamily: police.texte }}>
                      Template
                    </button>
                    <button onClick={() => setShowImport(v => !v)}
                      className={CLASSE_BOUTON_SECONDAIRE} aria-pressed={showImport} style={{ ...styleBoutonSecondaire(colors), fontSize: '13px' }}>
                      {showImport ? 'Fermer' : 'Importer'}
                    </button>
                  </div>
                )}
              </div>

              {estDirigeant && showImport && (
                <div style={{ ...st.card, marginBottom: '1.5rem' }}>
                  <p style={{ fontWeight: 700, fontSize: '13px', margin: '0 0 4px' }}>Import Excel / CSV</p>
                  <p style={{ fontSize: '12px', color: st.textFaint, margin: '0 0 12px' }}>
                    L'IA analyse directement le fichier, quel que soit son format (grille par semaine, tableau croisé, liste avec en-têtes...) — utilise le template si tu pars de zéro. Depuis Numbers : exporte d'abord en .xlsx ou .csv.
                  </p>
                  <input type="file" accept=".xlsx,.xls,.csv" onChange={handleFichierImport} style={{ display: 'none' }} id="input-import-terrains" />
                  <label htmlFor="input-import-terrains"
                    className={CLASSE_BOUTON} style={{ ...styleBoutonPrincipal(colors), cursor: importing ? 'wait' : 'pointer', opacity: importing ? 0.6 : 1 }}>
                    {importing ? libelleStatutGroq(iaStatus) : 'Choisir un fichier'}
                  </label>

                  {importError && <p role="alert" style={{ color: colors.text.primary, fontWeight: 600, fontSize: '14px', marginTop: '12px', padding: '8px 12px', boxShadow: `inset 3px 0 0 ${colors.accent.red}`, background: st.bg, borderRadius: '4px' }}>{importError}</p>}

                  {importLignes.length > 0 && (
                    <div style={{ marginTop: '16px' }}>
                      <div style={{ overflow: 'auto' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px', minWidth: '760px' }}>
                          <thead>
                            <tr style={{ borderBottom: `1px solid ${st.border}` }}>
                              <th style={{ padding: '8px 10px', textAlign: 'left', color: st.textFaint, fontWeight: 700, fontSize: '10px', textTransform: 'uppercase' }}>Terrain</th>
                              <th style={{ padding: '8px 10px', textAlign: 'left', color: st.textFaint, fontWeight: 700, fontSize: '10px', textTransform: 'uppercase' }}>Équipe</th>
                              <th style={{ padding: '8px 10px', textAlign: 'left', color: st.textFaint, fontWeight: 700, fontSize: '10px', textTransform: 'uppercase' }}>Éducateur</th>
                              <th style={{ padding: '8px 10px', textAlign: 'left', color: st.textFaint, fontWeight: 700, fontSize: '10px', textTransform: 'uppercase' }}>Jour</th>
                              <th style={{ padding: '8px 10px', textAlign: 'left', color: st.textFaint, fontWeight: 700, fontSize: '10px', textTransform: 'uppercase' }}>Début</th>
                              <th style={{ padding: '8px 10px', textAlign: 'left', color: st.textFaint, fontWeight: 700, fontSize: '10px', textTransform: 'uppercase' }}>Fin</th>
                              <th style={{ padding: '8px 10px', textAlign: 'left', color: st.textFaint, fontWeight: 700, fontSize: '10px', textTransform: 'uppercase' }}>Zone</th>
                              <th></th>
                            </tr>
                          </thead>
                          <tbody>
                            {importLignes.map(l => (
                              <tr key={l._id} style={{ borderBottom: `1px solid ${st.border}`, background: !l.terrain_id ? '#ef444408' : 'transparent' }}>
                                <td style={{ padding: '6px 10px' }}>
                                  <select className={CLASSE_CHAMP} style={{ ...st.input, borderColor: !l.terrain_id ? '#ef444460' : st.border, minWidth: '130px' }} value={l.terrain_id} onChange={e => modifierLigneImport(l._id, 'terrain_id', e.target.value)}>
                                    <option value="">— aucun —</option>
                                    {terrains.map(t => <option key={t.id} value={t.id}>{t.nom}</option>)}
                                  </select>
                                </td>
                                <td style={{ padding: '6px 10px' }}><input className={CLASSE_CHAMP} style={{ ...st.input, minWidth: '100px' }} value={l.equipe} onChange={e => modifierLigneImport(l._id, 'equipe', e.target.value)} /></td>
                                <td style={{ padding: '6px 10px' }}>
                                  <select className={CLASSE_CHAMP} style={{ ...st.input, minWidth: '140px' }} value={l.educateur_id} onChange={e => modifierLigneImport(l._id, 'educateur_id', e.target.value)}>
                                    <option value="">—</option>
                                    {educateurs.map(e => <option key={e.educateur_id} value={e.educateur_id}>{nomEducateurDeLigne(e)}</option>)}
                                  </select>
                                </td>
                                <td style={{ padding: '6px 10px' }}>
                                  <select className={CLASSE_CHAMP} style={st.input} value={l.jour} onChange={e => modifierLigneImport(l._id, 'jour', e.target.value)}>
                                    {JOURS.map(j => <option key={j.val} value={j.val}>{j.label}</option>)}
                                  </select>
                                </td>
                                <td style={{ padding: '6px 10px' }}><input className={CLASSE_CHAMP} style={st.input} type="time" value={l.heure_debut} onChange={e => modifierLigneImport(l._id, 'heure_debut', e.target.value)} /></td>
                                <td style={{ padding: '6px 10px' }}><input className={CLASSE_CHAMP} style={st.input} type="time" value={l.heure_fin} onChange={e => modifierLigneImport(l._id, 'heure_fin', e.target.value)} /></td>
                                <td style={{ padding: '6px 10px' }}>
                                  <select className={CLASSE_CHAMP} style={{ ...st.input, minWidth: '120px' }} value={l.zone || 'plein'} onChange={e => modifierLigneImport(l._id, 'zone', e.target.value)}>
                                    {ZONES.map(z => <option key={z.val} value={z.val}>{z.label}</option>)}
                                  </select>
                                </td>
                                <td style={{ padding: '6px 10px' }}><button type="button" onClick={() => supprimerLigneImport(l._id)} aria-label="Retirer cette ligne" className={CLASSE_CLIQUABLE} style={{ background: 'none', border: 'none', color: st.textDim, cursor: 'pointer', display: 'inline-flex', padding: '6px' }}><Icone icone={X} /></button></td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      <button onClick={validerImport} disabled={importing}
                        className={CLASSE_BOUTON} style={{ ...styleBoutonPrincipal(colors), marginTop: '14px', opacity: importing ? 0.6 : 1 }}>
                        {importing ? 'Import en cours...' : `Valider l'import (${importLignes.filter(l => l.terrain_id && l.heure_debut && l.heure_fin).length} créneau${importLignes.length > 1 ? 'x' : ''})`}
                      </button>
                    </div>
                  )}
                </div>
              )}

              {formCreneau && (
                <div style={{ ...st.card, marginBottom: '1.5rem' }}>
                  <p style={{ fontWeight: 700, fontSize: '13px', margin: '0 0 12px' }}>{formCreneau.id ? 'Modifier le créneau' : 'Nouveau créneau'}</p>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '10px', marginBottom: '12px' }}>
                    <div>
                      <label style={st.label}>Terrain</label>
                      <select className={CLASSE_CHAMP} style={st.input} value={formCreneau.terrain_id} onChange={e => setFormCreneau(f => ({ ...f, terrain_id: e.target.value }))}>
                        {terrains.map(t => <option key={t.id} value={t.id}>{t.nom}</option>)}
                      </select>
                    </div>
                    <div>
                      <label style={st.label}>Jour</label>
                      <select className={CLASSE_CHAMP} style={st.input} value={formCreneau.jour} onChange={e => setFormCreneau(f => ({ ...f, jour: e.target.value }))}>
                        {JOURS.map(j => <option key={j.val} value={j.val}>{j.label}</option>)}
                      </select>
                    </div>
                    <div>
                      <label style={st.label}>Heure début</label>
                      <input className={CLASSE_CHAMP} style={st.input} type="time" min={heuresClub.ouverture} max={heuresClub.fermeture} value={formCreneau.heure_debut} onChange={e => setFormCreneau(f => ({ ...f, heure_debut: e.target.value }))} />
                    </div>
                    <div>
                      <label style={st.label}>Heure fin</label>
                      <input className={CLASSE_CHAMP} style={st.input} type="time" min={heuresClub.ouverture} max={heuresClub.fermeture} value={formCreneau.heure_fin} onChange={e => setFormCreneau(f => ({ ...f, heure_fin: e.target.value }))} />
                    </div>
                    <div>
                      <label style={st.label}>Équipe</label>
                      {categories.length > 0 ? (
                        <select className={CLASSE_CHAMP} style={st.input} value={formCreneau.equipe} onChange={e => setFormCreneau(f => ({ ...f, equipe: e.target.value }))}>
                          <option value="">—</option>
                          {categories.map(c => <option key={c.id} value={`${c.nom} ${c.equipe || ''}`.trim()}>{labelCategorie(c.nom)} {c.equipe}</option>)}
                        </select>
                      ) : (
                        <input className={CLASSE_CHAMP} style={st.input} value={formCreneau.equipe} onChange={e => setFormCreneau(f => ({ ...f, equipe: e.target.value }))} placeholder="Ex: U15 A" />
                      )}
                    </div>
                    <div>
                      <label style={st.label}>Éducateur</label>
                      <select className={CLASSE_CHAMP} style={st.input} value={formCreneau.educateur_id} onChange={e => setFormCreneau(f => ({ ...f, educateur_id: e.target.value }))}>
                        <option value="">—</option>
                        {educateurs.map(e => <option key={e.educateur_id} value={e.educateur_id}>{e.educateur?.prenom} {e.educateur?.nom}</option>)}
                      </select>
                    </div>
                    <div>
                      <label style={st.label}>Zone occupée</label>
                      <select className={CLASSE_CHAMP} style={st.input} value={formCreneau.zone || 'plein'} onChange={e => setFormCreneau(f => ({ ...f, zone: e.target.value }))}>
                        {zonesDisponibles(terrains.find(t => t.id === formCreneau.terrain_id)?.type).map(z => <option key={z.val} value={z.val}>{z.label}</option>)}
                      </select>
                    </div>
                  </div>
                  <p style={{ fontSize: '11px', color: st.textFaint, margin: '-4px 0 12px' }}>
                    Horaires du club : {heuresClub.ouverture}–{heuresClub.fermeture}. Foot à 11 (U13+) : un demi-terrain par équipe (2 max sur un terrain plein). Foot à 5/futsal/U6-U11 : jusqu'à 5 zones sur un même terrain.
                  </p>
                  <div style={{ display: 'flex', gap: '10px' }}>
                    <button onClick={sauvegarderCreneau} disabled={savingCreneau}
                      className={CLASSE_BOUTON} style={styleBoutonPrincipal(colors)}>
                      {savingCreneau ? 'Enregistrement...' : 'Enregistrer'}
                    </button>
                    <button onClick={() => setFormCreneau(null)}
                      style={{ background: 'transparent', border: `1px solid ${st.borderStrong}`, color: st.textDim, padding: '9px 18px', borderRadius: '6px', fontSize: '13px', cursor: 'pointer', fontFamily: police.texte }}>
                      Annuler
                    </button>
                  </div>
                </div>
              )}

              {/* ── Navigation semaine — les libérations/remplacements affichés sont
                  ceux de la semaine visible uniquement (exceptions datées). ── */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '14px', flexWrap: 'wrap' }}>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '3px', borderRadius: '6px', border: `1px solid ${st.border}`, background: st.bg }}>
                <button onClick={() => setSemaineOffset(o => o - 1)} title="Semaine précédente" style={{ ...navBtnStyle, border: 'none' }}><IcoChevronG /></button>
                <span style={{ color: st.text, fontWeight: 700, fontSize: '14px', minWidth: '140px', textAlign: 'center' }}>
                  {(() => {
                    const dates = getDatesSemaine(semaineOffset)
                    return `${dates[0].labelCourt} – ${dates[6].labelCourt}`
                  })()}
                </span>
                <button onClick={() => setSemaineOffset(o => o + 1)} title="Semaine suivante" style={{ ...navBtnStyle, border: 'none' }}><IcoChevronD /></button>
                </div>
                {semaineOffset !== 0 && (
                  <button onClick={() => setSemaineOffset(0)}
                    className={CLASSE_BOUTON_SECONDAIRE} style={{ ...styleBoutonSecondaire(colors), minHeight: '36px', fontSize: '13px' }}>
                    Cette semaine
                  </button>
                )}
              </div>

              {estDirigeant && matchsSansTerrainTous.length > 0 && (
                <div style={{ ...st.card, padding: 0, boxShadow: `inset 3px 0 0 ${colors.accent.amber}`, marginBottom: '14px', overflow: 'hidden' }}>
                  <div onClick={() => setAlertOuvert(v => !v)}
                    style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 18px', cursor: 'pointer' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <span style={{ color: colors.accent.amber, display: 'flex' }}><IcoAlerte /></span>
                      <span style={{ color: colors.text.primary, fontWeight: 700, fontSize: '14px' }}>
                        {matchsSansTerrainTous.length} match{matchsSansTerrainTous.length > 1 ? 's' : ''} sans terrain assigné
                      </span>
                    </div>
                    <span style={{ color: colors.text.secondary, fontSize: '13px', fontWeight: 600 }}>{alertOuvert ? 'Réduire' : 'Voir'}</span>
                  </div>

                  {alertOuvert && (
                    <div style={{ borderTop: `1px solid ${couleurCraie(colors)}`, display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(2, 1fr)', gap: '1px', background: couleurCraie(colors) }}>
                      {matchsSansTerrainTous.map(m => {
                        const cat = categories.find(c => c.id === m.club_categorie_id) || categories.find(c => c.educateur_id === m.educateur_id)
                        const edu = educateurs.find(e => e.educateur_id === m.educateur_id)
                        const nomEquipe = cat ? `${cat.nom} ${cat.equipe || ''}`.trim() : (edu ? `${edu.educateur?.prenom || ''} ${edu.educateur?.nom || ''}`.trim() : 'Équipe')
                        return (
                          <div key={m.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 16px', background: st.alertBg, gap: '10px' }}>
                            <span style={{ fontSize: '12px' }}>
                              <span style={{ color: st.textDim, fontWeight: 600 }}>{nomEquipe || 'Équipe'}</span>
                              <span style={{ color: st.textFaint }}> · {m.domicile ? 'vs' : '@'} {m.adversaire || 'Match'}</span>
                              <span style={{ color: st.textGhost }}> · {new Date(`${m.date}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}{m.heure ? ` ${m.heure.slice(0, 5)}` : ''}</span>
                            </span>
                            <select
                              disabled={assigningMatchId === m.id}
                              value=""
                              onChange={e => assignerTerrainMatch(m, e.target.value)}
                              style={{ padding: '5px 10px', borderRadius: '6px', border: `1px solid ${colors.border.strong}`, background: st.bgRaised, color: colors.text.primary, fontWeight: 600, fontSize: '13px', cursor: 'pointer', outline: 'none', fontFamily: police.texte }}>
                              <option value="" disabled>+ Affecter un terrain</option>
                              {terrains.map(t => <option key={t.id} value={t.id}>{t.nom}</option>)}
                            </select>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              )}

              {(() => {
                if (!isMobile || loadingPlanning) return null
                const dates = getDatesSemaine(semaineOffset)
                const auj = dateLocaleStr(new Date())
                const jourChoisi = jourMobile || dates.find(d => d.dateStr === auj)?.val || dates[0].val
                return (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: '4px', marginBottom: '16px' }}>
                    {dates.map(d => {
                      const base = creneauxDuJour(d.val)
                      const nb = base.filter(cb => !creneauPourDate(cb, d.dateStr).libere).length + matchsDuJour(d.dateStr).length
                      const mien = mode === 'educateur' && base.some(cb => {
                        const x = creneauPourDate(cb, d.dateStr)
                        return !x.libere && (x.estRemplacement ? x.exception?.educateur_id === userId : cb.educateur_id === userId)
                      })
                      const actif = d.val === jourChoisi
                      return (
                        <button key={d.val} onClick={() => setJourMobile(d.val)}
                          style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '3px', padding: '8px 0 7px', borderRadius: '8px', cursor: 'pointer', fontFamily: police.texte,
                            border: `1px solid ${actif ? marque : d.dateStr === auj ? st.borderStrong : st.border}`,
                            background: actif ? marque : 'transparent', color: actif ? '#fff' : st.text }}>
                          <span style={{ fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em', opacity: actif ? 1 : 0.7 }}>{d.label.slice(0, 3)}</span>
                          <span style={{ fontFamily: police.titre, fontSize: '17px', fontWeight: 700, lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>{d.dateStr.slice(8, 10).replace(/^0/, '')}</span>
                          <span style={{ fontSize: '10px', fontWeight: 700, minHeight: '12px', color: actif ? '#fff' : mien ? marque : st.textFaint }}>{nb > 0 ? nb : ''}</span>
                        </button>
                      )
                    })}
                  </div>
                )
              })()}

              {loadingPlanning ? (
                <p style={{ color: st.textGhost, fontSize: '13px' }}>Chargement du planning...</p>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(7, minmax(0, 1fr))', gap: isMobile ? '12px' : '8px', width: '100%' }}>
                  {getDatesSemaine(semaineOffset).filter(j => {
                    if (!isMobile) return true
                    const dates = getDatesSemaine(semaineOffset)
                    const choisi = jourMobile || dates.find(d => d.dateStr === dateLocaleStr(new Date()))?.val || dates[0].val
                    return j.val === choisi
                  }).map(j => {
                    const liste = creneauxDuJour(j.val)
                    const matchsJour = matchsDuJour(j.dateStr)
                    const estAujourdhui = j.dateStr === dateLocaleStr(new Date())
                    return (
                      <div key={j.val} style={{ background: estAujourdhui ? marque + '08' : 'transparent', borderRadius: '6px', padding: isMobile ? 0 : '6px 4px', minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: isMobile ? 'flex-start' : 'center', gap: '6px', margin: '0 0 10px', paddingBottom: '8px', borderBottom: estAujourdhui ? `3px solid ${marque}` : `1px solid ${couleurCraie(colors)}` }}>
                          <span style={{ ...styleEtiquette(colors), color: st.text }}>{isMobile ? j.label : j.label.slice(0, 3)}</span>
                          <span style={{ fontFamily: police.titre, fontWeight: 700, fontSize: '16px', color: st.text, fontVariantNumeric: 'tabular-nums' }}>{j.labelCourt}</span>
                        </div>
                        {matchsJour.length > 0 && (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginBottom: '8px' }}>
                            {matchsJour.map(m => {
                              const cat = categories.find(c => c.id === m.club_categorie_id) || categories.find(c => c.educateur_id === m.educateur_id)
                              const edu = educateurs.find(e => e.educateur_id === m.educateur_id)
                              const nomEquipe = cat ? `${cat.nom} ${cat.equipe || ''}`.trim() : (edu ? `${edu.educateur?.prenom || ''} ${edu.educateur?.nom || ''}`.trim() : 'Équipe')
                              const couleur = cat?.couleur || couleurEquipe(nomEquipe, categories)
                              const conflits = conflitsMatch(m, terrainActif)
                              return (
                                <div key={m.id} style={{ background: `${couleur}18`, border: `1px solid ${couleur}44`, borderRadius: '6px', padding: '5px 7px' }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                    <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: couleur, flexShrink: 0 }} />
                                    <span style={{ color: couleur, fontWeight: 700, fontSize: '10px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{nomEquipe || 'Équipe'}</span>
                                  </div>
                                  <p style={{ margin: '2px 0 0', color: st.textDim, fontSize: '9px' }}>
                                    <strong style={{ color: couleur, fontWeight: 800 }}>Match</strong> {m.domicile ? 'vs' : '@'} {m.adversaire || ''}{m.heure ? ` · ${m.heure.slice(0, 5)}` : ''}
                                  </p>
                                  {conflits.length > 0 && (
                                    <p style={{ margin: '4px 0 0', fontSize: '11px', color: colors.text.primary, fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}><span style={{ color: colors.accent.red, display: 'flex' }}><IcoAlerte /></span> Terrain déjà occupé à cet horaire</p>
                                  )}
                                </div>
                              )
                            })}
                          </div>
                        )}
                        {liste.length === 0 ? (
                          matchsJour.length === 0 && <p style={{ fontSize: isMobile ? '14px' : '11px', color: isMobile ? st.textDim : st.textGhost, textAlign: 'center', margin: 0, padding: isMobile ? '22px 12px' : '10px 0', border: `1px dashed ${st.border}`, borderRadius: '6px' }}>{isMobile ? 'Terrain libre toute la journée' : 'Libre'}</p>
                        ) : (
                          liste.map(c => renderCreneauCard(c, j.dateStr, liste))
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  )
}
