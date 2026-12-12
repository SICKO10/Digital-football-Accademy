import { useState, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { supabase } from '../supabase'
import TacticalBoard from './TacticalBoard'
import TactipadViewer from './TactipadViewer'
import CompositionTerrain, { ModalSelectionJoueur } from './CompositionTerrain'
import { ApercuAffiche, AfficheSlide, useLogoCompetition } from './AfficheCompo'
import { sansPositions } from '../lib/compositionPositions'
import { useColors, useTheme } from '../lib/theme'
import EcussonClub from './EcussonClub'
import ClassementPouleSaisie from './ClassementPouleSaisie'
import { validerLienSequence, MESSAGE_LIEN_SEQUENCE, idYoutube } from '../lib/liensVideo'
import { QRCodeCanvas } from 'qrcode.react'
import { lireClassementPoule, preparerPourEnregistrement, differenceButs } from '../lib/classementPoule'
import { Sun, CloudSun, CloudRain, Wind, Snowflake, Flame, Goal, ShieldCheck, Repeat, Target, Key, Timer, Printer, MonitorPlay, Check, ChevronLeft, ChevronUp, ChevronDown, ChevronRight, TriangleAlert, Circle, Plus } from 'lucide-react'
import { Icone, TitreEcran, EtiquetteStatut } from './identite'
import { styleCarte, styleCarteLiseree, styleEtiquette, styleChiffreHeros, styleBoutonPrincipal, styleBoutonSecondaire, styleChamp, couleurCraie, couleurClub as couleurDuClub, texteSur, CLASSE_BOUTON, CLASSE_BOUTON_SECONDAIRE, CLASSE_CHAMP, CLASSE_CLIQUABLE } from '../lib/identite'
import { police, forme } from '../tokens'

const METEO_OPTIONS = [
  { val: 'soleil', icon: Sun, label: 'Soleil' },
  { val: 'nuageux', icon: CloudSun, label: 'Nuageux' },
  { val: 'pluie', icon: CloudRain, label: 'Pluie' },
  { val: 'vent', icon: Wind, label: 'Vent' },
  { val: 'froid', icon: Snowflake, label: 'Froid' },
  { val: 'chaud', icon: Flame, label: 'Chaud' },
]

const TYPE_MATCH = [
  { val: 'championnat', label: 'Championnat' },
  { val: 'coupe', label: 'Coupe' },
  { val: 'amical', label: 'Amical' },
  { val: 'tournoi', label: 'Tournoi' },
]

const TERRAIN_OPTIONS = [
  { val: 'synthetique', label: 'Synthétique' },
  { val: 'naturel', label: 'Naturel' },
  { val: 'stabilise', label: 'Stabilisé' },
  { val: 'autre', label: 'Autre' },
]

const formVide = () => ({
  adversaire: '', date_match: '', heure_match: '', domicile_exterieur: 'domicile',
  type_match: 'championnat', objectifs: '', match_aller_resultat: '',
  notre_classement: '', notre_points: '', notre_buts_pour: '', notre_buts_contre: '',
  adversaire_classement: '', adversaire_points: '', adversaire_buts_pour: '', adversaire_buts_contre: '',
  meteo: 'soleil', temperature: '',
  terrain_type: '', terrain_precision: '',
  sequences_video: [], // séquences vidéo (colonne jsonb sequences_video) : { titre, equipe, url, note }, 4 maximum
  classement_poule: null, // tableau complet de la poule (colonne jsonb classement_poule)
  // Dernière confrontation (enregistrée dans la colonne jsonb derniere_confrontation)
  dc_date: '', dc_score_nous: '', dc_score_eux: '', dc_domicile: '',
  dc_axes_forts: [''], dc_axes_faibles: [''], dc_source_rapport_id: '',
  animation_avec_ballon: [''],
  animation_sans_ballon: [''],
  cpa_offensifs: [''],
  cpa_defensifs: [''],
  tireurs: [''],
  transitions_off: [''],
  transitions_def: [''],
  cles_du_match: [''],
  premieres_minutes: [''],
  message_coach: '',
  schemas_cpa_offensif: [{ nom: '', etapes: [{ joueurs: [], ballon: null }] }],
  schemas_cpa_defensif: [{ nom: '', etapes: [{ joueurs: [], ballon: null }] }],
  tactipad_ids: [],
})

const schemaVide = () => ({ nom: '', etapes: [{ joueurs: [], ballon: null }] })

// Nom d'équipe comparable : sans accents, sans majuscules, espaces simplifiés.
const nomComparable = (t) => (t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()
// Un texte de rapport (plusieurs lignes) devient une liste de points courts.
const lignesDe = (t) => (t || '').split(/\n+/).map(x => x.replace(/^[\s•\-–*]+/, '').trim()).filter(Boolean)
// Colonne jsonb derniere_confrontation (objet ou texte JSON) → objet ou null.
const lireConfrontation = (v) => {
  if (!v) return null
  if (typeof v === 'string') { try { return JSON.parse(v) } catch { return null } }
  return typeof v === 'object' ? v : null
}

// Colonne jsonb sequences_video (liste ou texte JSON) → liste de séquences saines (4 max).
const lireSequences = (v) => {
  let l = v
  if (typeof l === 'string') { try { l = JSON.parse(l) } catch { l = null } }
  if (!Array.isArray(l)) return []
  return l.filter(x => x && typeof x.url === 'string').slice(0, 4)
    .map(x => ({ titre: x.titre || '', equipe: x.equipe === 'adversaire' ? 'adversaire' : 'nous', url: x.url, note: x.note || '' }))
}

// Liste de points éditable (animation avec/sans ballon, CPA, tireurs) — au
// niveau module plutôt que défini dans le rendu du composant parent : un
// composant recréé à chaque rendu perd son identité pour React (remonté au
// lieu de mis à jour), ce qui fait perdre le focus de l'input en cours de
// frappe à chaque frappe.
function ListeChamp({ valeurs, onChange, onAjouter, onSupprimer, placeholder, inputStyle }) {
  const colors = useColors()
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
      {valeurs.map((val, i) => (
        <div key={i} style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
          <span style={{ color: '#4ade80', fontWeight: 700, fontSize: '14px', minWidth: '16px' }}>•</span>
          <input className={CLASSE_CHAMP} style={{ ...inputStyle, flex: 1 }} placeholder={placeholder} value={val} onChange={e => onChange(i, e.target.value)} />
          {valeurs.length > 1 && (
            <button onClick={() => onSupprimer(i)} style={{ background: 'none', border: 'none', color: colors.text.dim, fontSize: '18px', cursor: 'pointer', padding: '0 4px', lineHeight: 1 }}>×</button>
          )}
        </div>
      ))}
      <button onClick={onAjouter} style={{ background: 'none', border: `1px dashed ${colors.border.faint}`, borderRadius: '8px', color: colors.text.dim, fontSize: '12px', padding: '6px', cursor: 'pointer', marginTop: '2px', fontFamily: 'Barlow, sans-serif' }}>
        + Ajouter
      </button>
    </div>
  )
}

// Liste de points avec, pour chacun, un schéma Tactipad optionnel (une slide
// par point en présentation). Au niveau module pour garder le focus des inputs.
function ListePointsSchema({ titre, accent, valeurs, tactipads, onTexte, onTactipad, onAjouter, onSupprimer, onDeplacer, placeholder, inputStyle }) {
  const colors = useColors()
  const [apercu, setApercu] = useState(null) // index du point affiché en aperçu
  const pt = apercu != null ? valeurs[apercu] : null
  const tpApercu = pt && pointTactipadId(pt) ? tactipads.find(t => t.id === pointTactipadId(pt)) : null
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      {pt != null && createPortal(
        <div onClick={() => setApercu(null)} style={{ position: 'fixed', inset: 0, zIndex: 9999, background: 'rgba(0,0,0,0.85)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px', fontFamily: 'Barlow, sans-serif' }}>
          <div onClick={e => e.stopPropagation()} style={{ width: 'min(960px, 100%)', maxHeight: '100%', overflowY: 'auto', background: '#0b0f14', border: '1px solid #ffffff22', borderRadius: '12px', padding: '24px', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
              <p style={{ margin: 0, color: accent, fontWeight: 800, fontSize: '20px', letterSpacing: '3px' }}>{titre}{valeurs.length > 1 && <span style={{ color: '#9ca3af', marginLeft: '12px', letterSpacing: '1px' }}>{apercu + 1} / {valeurs.length}</span>}</p>
              <button onClick={() => setApercu(null)} style={{ background: 'none', border: '1px solid #ffffff33', color: '#e5e7eb', borderRadius: '8px', padding: '6px 12px', cursor: 'pointer' }}>Fermer</button>
            </div>
            <p style={{ margin: 0, color: '#fff', fontWeight: 800, lineHeight: 1.25, textAlign: 'center', fontSize: 'clamp(22px, 4vw, 40px)' }}>{pointTexte(pt).trim() || 'Écris le texte du point pour le voir ici'}</p>
            {tpApercu && <div style={{ display: 'flex', justifyContent: 'center' }}><TactipadViewer schema={tpApercu.schema} width={Math.min(window.innerWidth - 100, 780)} /></div>}
          </div>
        </div>, document.body)}
      {valeurs.map((val, i) => (
        <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: '6px', padding: '8px', border: `1px solid ${colors.border.faint}`, borderRadius: '8px' }}>
          <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
            <span style={{ color: '#4ade80', fontWeight: 700, fontSize: '14px', minWidth: '16px' }}>{i + 1}</span>
            <input className={CLASSE_CHAMP} style={{ ...inputStyle, flex: 1 }} placeholder={placeholder} value={pointTexte(val)} onChange={e => onTexte(i, e.target.value)} />
            <button onClick={() => setApercu(i)} style={{ background: 'none', border: `1px solid ${colors.border.faint}`, borderRadius: '8px', color: colors.text.dim, fontSize: '12px', padding: '6px 10px', cursor: 'pointer', fontFamily: 'Barlow, sans-serif', whiteSpace: 'nowrap' }}>Aperçu</button>
            {onDeplacer && valeurs.length > 1 && (
              <>
                <button type="button" onClick={() => onDeplacer(i, -1)} disabled={i === 0} aria-label="Monter" title="Monter"
                  style={{ background: 'none', border: 'none', color: i === 0 ? colors.text.disabled : colors.text.secondary, cursor: i === 0 ? 'default' : 'pointer', display: 'flex', padding: '4px' }}>
                  <ChevronUp size={18} />
                </button>
                <button type="button" onClick={() => onDeplacer(i, 1)} disabled={i === valeurs.length - 1} aria-label="Descendre" title="Descendre"
                  style={{ background: 'none', border: 'none', color: i === valeurs.length - 1 ? colors.text.disabled : colors.text.secondary, cursor: i === valeurs.length - 1 ? 'default' : 'pointer', display: 'flex', padding: '4px' }}>
                  <ChevronDown size={18} />
                </button>
              </>
            )}
            {valeurs.length > 1 && (
              <button onClick={() => onSupprimer(i)} style={{ background: 'none', border: 'none', color: colors.text.dim, fontSize: '18px', cursor: 'pointer', padding: '0 4px', lineHeight: 1 }}>×</button>
            )}
          </div>
          <select className={CLASSE_CHAMP} style={{ ...inputStyle, marginLeft: '22px' }} value={pointTactipadId(val) || ''} onChange={e => onTactipad(i, e.target.value)} aria-label="Schéma Tactipad associé au point">
            <option value="">Aucun schéma pour ce point</option>
            {tactipads.map(tp => <option key={tp.id} value={tp.id}>{tp.nom || 'Sans titre'}{(tp.schema?.sequences?.length || 1) > 1 ? ' (animation)' : ''}</option>)}
          </select>
        </div>
      ))}
      <button onClick={onAjouter} style={{ background: 'none', border: `1px dashed ${colors.border.faint}`, borderRadius: '8px', color: colors.text.dim, fontSize: '12px', padding: '6px', cursor: 'pointer', fontFamily: 'Barlow, sans-serif' }}>
        + Ajouter un point
      </button>
    </div>
  )
}

// Un board TacticalBoard (format multi-étapes) est "rempli" dès qu'une de
// ses étapes contient au moins un joueur ou le ballon.
function boardEstRempli(board) {
  return (board?.etapes || []).some(e => (e.joueurs || []).length > 0 || e.ballon)
}

// Filet de sécurité : les colonnes jsonb (animation_avec_ballon, cpa_*,
// tireurs) doivent revenir de Supabase comme de vrais tableaux JS, mais si
// une ligne a été insérée autrement (import manuel, ancien format...) la
// valeur peut arriver en string JSON — un .filter() dessus plante sinon.
const parseListe = (val) => {
  if (Array.isArray(val)) return val
  if (typeof val === 'string') {
    try { const p = JSON.parse(val); return Array.isArray(p) ? p : [] } catch { return [] }
  }
  return []
}

// Un point d'animation (avec / sans ballon) est soit un texte seul (anciennes
// fiches), soit {texte, tactipad_id} quand un schéma Tactipad lui est associé.
const pointTexte = (p) => (typeof p === 'string' ? p : (p?.texte || ''))
// Transitions : une seule colonne `transitions`, chaque point porte son type
// ('def' = défensive). Un point sans type (anciennes fiches) compte en offensive.
const pointsTransition = (liste, type) => parseListe(liste).filter(p => (p && typeof p === 'object' && p.type === 'def' ? 'def' : 'off') === type)
const pointTactipadId = (p) => (p && typeof p === 'object' ? (p.tactipad_id || null) : null)

// Migration d'affichage : une fiche créée avant l'ajout du tableau
// schemas_cpa_offensif/defensif n'a qu'un schéma unique (ancienne colonne
// schema_cpa_offensif/defensif, un seul objet {etapes:[...]}) — converti ici
// en tableau à un élément, pour que le reste du composant n'ait jamais à
// connaître les deux formats. Non persisté tant que la fiche n'est pas
// resauvegardée (l'ancienne colonne reste intacte en base, aucune perte).
function migrerSchemasCpa(tableau, ancienUnique) {
  const liste = parseListe(tableau)
  if (liste.length > 0) return liste
  if (boardEstRempli(ancienUnique)) return [{ nom: '', etapes: ancienUnique.etapes }]
  return [schemaVide()]
}

// Normalise les champs liste d'une fiche brute renvoyée par Supabase —
// appliqué une seule fois à la source (charger/sauvegarder) pour que tout
// le reste du composant (editer, contenuFiche...) puisse faire confiance
// à ces champs sans reparser à chaque lecture.
function normaliserFiche(f) {
  return {
    ...f,
    animation_avec_ballon: parseListe(f.animation_avec_ballon),
    animation_sans_ballon: parseListe(f.animation_sans_ballon),
    cpa_offensifs: parseListe(f.cpa_offensifs),
    cpa_defensifs: parseListe(f.cpa_defensifs),
    tireurs: parseListe(f.tireurs),
    transitions: parseListe(f.transitions),
    cles_du_match: parseListe(f.cles_du_match),
    premieres_minutes: parseListe(f.premieres_minutes),
    schemas_cpa_offensif: migrerSchemasCpa(f.schemas_cpa_offensif, f.schema_cpa_offensif),
    schemas_cpa_defensif: migrerSchemasCpa(f.schemas_cpa_defensif, f.schema_cpa_defensif),
  }
}

// Livraison d'un PDF : feuille de partage sur téléphone (d'où l'on imprime),
// nouvel onglet sur ordinateur (prêt à imprimer), téléchargement en dernier recours.
async function livrerPdf(pdf, nomFichier) {
  const blob = pdf.output('blob')
  const fichier = new File([blob], nomFichier, { type: 'application/pdf' })
  if (navigator.canShare?.({ files: [fichier] }) && /Android|iPhone|iPad/i.test(navigator.userAgent)) {
    try { await navigator.share({ files: [fichier] }); return } catch (e) { if (e?.name === 'AbortError') return }
  }
  const url = URL.createObjectURL(blob)
  const fenetre = window.open(url, '_blank')
  if (!fenetre) pdf.save(nomFichier)
}

// Portail vers document.body (même mécanisme que FicheSeancePrint plus haut
// dans DashboardEducateur.jsx) : #fiche-print est déjà utilisé et stylé pour
// l'impression des fiches de séance (index.css, fond blanc/texte noir,
// incompatible avec le rendu sombre voulu ici) — id dédié pour ne jamais
// entrer en collision, avec sa propre règle @media print scoped au composant.
function FicheCauseriePrint({ children }) {
  return createPortal(<div id="fiche-causerie-print">{children}</div>, document.body)
}

// Mode présentation plein écran ("Présenter la causerie") — pensé pour
// vidéoprojecteur/TV (AirPlay, Chromecast ou HDMI se branchent sur la
// fenêtre du navigateur, rien à gérer côté app au-delà du plein écran natif
// via requestFullscreen). Une slide par section non vide, navigation
// clavier ← → (+ Échap pour quitter), grand texte lisible de loin.
// Palettes de la présentation plein écran — sombre (défaut, historique) et
// claire. slide.accent (couleur par type de slide, vert/bleu/rouge...) reste
// identique dans les deux cas, seuls le fond et les textes neutres changent.
const PALETTES_PRESENTATION = {
  sombre: {
    fond: '#050505', bordure: '#333',
    texteFort: '#fff', texteDoux: '#d1d5db', texteFaint: '#9ca3af', texteGhost: '#374151',
    dotInactif: '#333',
  },
  claire: {
    fond: '#f8fafc', bordure: '#cbd5e1',
    texteFort: '#0f172a', texteDoux: '#334155', texteFaint: '#64748b', texteGhost: '#cbd5e1',
    dotInactif: '#cbd5e1',
  },
}

// Couleur principale du club utilisable comme accent seulement si elle reste
// lisible sur le fond du thème (un club en noir sur la présentation sombre,
// ou en blanc sur la claire, disparaîtrait) — sinon le vert historique.
function couleurLisible(hex, theme) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '')
  if (!m) return null
  const n = parseInt(m[1], 16)
  const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255].map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 })
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b
  return (theme === 'sombre' ? lum > 0.12 : lum < 0.5) ? `#${m[1]}` : null
}

// Fond de la zone des slides : photo du club (Thème du club > image de fond)
// sous un voile du thème — plus léger sur l'intro, plus couvrant sur les
// slides de contenu pour garder le texte et les schémas lisibles — ou, sans
// photo, un halo discret de la couleur du club. Posé sur la zone capturée
// par html2canvas pour qu'il se retrouve aussi dans le PDF.
function fondPresentation(pal, theme, photo, accent, intro) {
  const voile = theme === 'sombre' ? '5,5,5' : '248,250,252'
  const halo = `radial-gradient(circle at 12% 0%, ${accent}2e, transparent 55%)`
  if (!photo) return { background: `${halo}, ${pal.fond}` }
  const [haut, bas] = intro ? [0.5, 0.82] : [0.86, 0.93]
  return {
    backgroundColor: pal.fond,
    backgroundImage: `${halo}, linear-gradient(180deg, rgba(${voile},${haut}) 0%, rgba(${voile},${bas}) 100%), url("${photo}")`,
    backgroundSize: 'cover', backgroundPosition: 'center',
  }
}

function PresentationCauserie({ exportAuto = null, f, equipeNom, tactipadsDispo, logoClub, logoAdversaire, couleurClub, photoClub, afficheProps, onFermer }) {
  const [theme, setTheme] = useState(() => exportAuto || localStorage.getItem('causerie_presentation_theme') || 'sombre')
  const pal = PALETTES_PRESENTATION[theme]
  const changerTheme = () => {
    const suivant = theme === 'sombre' ? 'claire' : 'sombre'
    setTheme(suivant)
    localStorage.setItem('causerie_presentation_theme', suivant)
  }
  const [avecPhoto, setAvecPhoto] = useState(() => localStorage.getItem('causerie_presentation_photo') !== 'non')
  const basculerPhoto = () => {
    setAvecPhoto(v => !v)
    localStorage.setItem('causerie_presentation_photo', avecPhoto ? 'non' : 'oui')
  }
  const accentClub = couleurLisible(couleurClub, theme) || '#4ade80'
  // Titre sans la catégorie (le logo du club suffit) + logo de la compétition (championnat ou coupe) sur chaque page.
  const nomClubAffiche = afficheProps?.nomClub || equipeNom || 'Nous'
  const logoCompetition = useLogoCompetition(afficheProps?.userId, afficheProps?.equipeActiveId, afficheProps?.typeMatch)

  const slides = [{ titre: 'NOTRE OBJECTIF', accent: accentClub, type: 'intro' }]
  // Juste après l'intro (2e slide) si un contexte a été renseigné, puis la
  // composition juste après (3e) — absentes si rien n'a été renseigné/assigné,
  // comme les autres slides conditionnelles de cette présentation.
  const aInfosContexte = lireClassementPoule(f.classement_poule) || f.notre_classement || f.adversaire_classement || f.terrain_type || f.terrain_precision || (f.temperature !== '' && f.temperature != null) || f.match_aller_resultat
  if (aInfosContexte) {
    slides.push({ titre: 'CONTEXTE DU MATCH', accent: '#f87171', type: 'contexte' })
  }
  // Dernière confrontation : juste après le contexte, absente si rien n'est saisi.
  // La présentation reçoit la fiche enregistrée : la dernière confrontation y est dans la colonne jsonb derniere_confrontation.
  const dc = lireConfrontation(f.derniere_confrontation) || {}
  const dcForts = (dc.axes_forts || []).map(x => (x || '').trim()).filter(Boolean)
  const dcFaibles = (dc.axes_faibles || []).map(x => (x || '').trim()).filter(Boolean)
  const dcScore = dc.score_nous != null && dc.score_nous !== '' && dc.score_eux != null && dc.score_eux !== ''
  if (dc.date || dcScore || dcForts.length || dcFaibles.length) {
    slides.push({ titre: 'DERNIÈRE CONFRONTATION', accent: '#fb923c', type: 'derniere_confrontation', dc, forts: dcForts, faibles: dcFaibles })
  }
  // Séquences vidéo : juste après la dernière confrontation, absente si aucun lien valide.
  const sequences = lireSequences(f.sequences_video).filter(s => validerLienSequence(s.url).ok)
  if (sequences.length) {
    slides.push({ titre: 'SÉQUENCES VIDÉO', accent: '#22d3ee', type: 'sequences', sequences })
  }
  if ((f.titulaires || []).some(Boolean)) {
    slides.push({ titre: 'COMPOSITION', accent: accentClub, type: 'composition' })
  }
  const ajouterListe = (titre, accent, icone, valeurs) => {
    const items = (valeurs || []).filter(Boolean)
    if (items.length) slides.push({ titre, accent, icone, type: 'liste', items })
  }
  // boardEstRempli() est déjà défini plus haut dans ce fichier (format
  // multi-étapes {etapes:[{joueurs,ballon}]}, pas {joueurs,ball,arrows}).
  // Une slide par schéma non vide du tableau (plusieurs corners/coups francs
  // différents peuvent coexister) — le nom donné au schéma sert de titre de
  // slide s'il y en a un, sinon un numéro le distingue des autres du même type.
  const ajouterSchemas = (titreDefaut, accent, icone, boards) => {
    (boards || []).forEach((board, i) => {
      if (!boardEstRempli(board)) return
      const titre = board.nom?.trim() ? board.nom.trim().toUpperCase() : (boards.length > 1 ? `${titreDefaut} ${i + 1}` : titreDefaut)
      slides.push({ titre, accent, icone, type: 'board', board })
    })
  }
  // Avec / sans ballon : une slide par point, avec son schéma Tactipad s'il y
  // en a un (la consigne se dit à l'oral, le schéma se voit à l'écran).
  const ajouterPoints = (titre, accent, icone, valeurs) => {
    const pts = (valeurs || []).filter(v => pointTexte(v).trim())
    pts.forEach((v, i) => {
      const tp = pointTactipadId(v) ? tactipadsDispo?.find(t => t.id === pointTactipadId(v)) : null
      slides.push({ titre, accent, icone, type: 'point', texte: pointTexte(v).trim(), rang: i + 1, sur: pts.length, schema: tp?.schema || null })
    })
  }
  ajouterPoints('AVEC LE BALLON', '#818cf8', Goal, f.animation_avec_ballon)
  ajouterPoints('SANS LE BALLON', '#f97316', ShieldCheck, f.animation_sans_ballon)
  ajouterPoints('TRANSITION OFFENSIVE', '#2dd4bf', Repeat, pointsTransition(f.transitions, 'off'))
  ajouterPoints('TRANSITION DÉFENSIVE', '#fb7185', Repeat, pointsTransition(f.transitions, 'def'))
  // Une slide par mouvement tactique sélectionné (chacun peut être lu
  // indépendamment, pas de rythme imposé au coach pendant la causerie).
  ;(f.tactipad_ids || []).forEach(id => {
    const tp = tactipadsDispo?.find(t => t.id === id)
    if (tp) slides.push({ titre: tp.nom || 'MOUVEMENT TACTIQUE', accent: '#38bdf8', icone: Target, type: 'mouvement', schema: tp.schema })
  })
  ajouterListe('CPA OFFENSIFS', '#4ade80', Goal, f.cpa_offensifs)
  ajouterSchemas('SCHÉMA CPA OFFENSIF', '#4ade80', Circle, f.schemas_cpa_offensif)
  ajouterListe('TIREURS', '#facc15', Target, f.tireurs)
  ajouterListe('CPA DÉFENSIFS', '#f87171', ShieldCheck, f.cpa_defensifs)
  ajouterSchemas('SCHÉMA CPA DÉFENSIF', '#f87171', Circle, f.schemas_cpa_defensif)
  ajouterListe('NOS CLÉS DU MATCH', '#fbbf24', Key, f.cles_du_match)
  ajouterListe('PREMIÈRES MINUTES', '#60a5fa', Timer, f.premieres_minutes)
  if (f.message_coach) slides.push({ titre: 'MESSAGE DU COACH', accent: '#a78bfa', type: 'message' })

  const [slideIdx, setSlideIdx] = useState(0)
  const total = slides.length
  const idx = Math.min(slideIdx, total - 1)
  const slide = slides[idx]

  // Export PDF (une page par slide) — pour pouvoir présenter la causerie sans
  // connexion (vestiaire sans wifi/4G) : chaque slide est affichée tour à
  // tour, capturée via html2canvas, puis posée sur sa propre page PDF. Le
  // thème courant (sombre/claire, cf. pal) décide du fond noir ou blanc du
  // PDF — pas de sélecteur séparé, on réutilise le bouton de thème déjà là.
  const contenuRef = useRef(null)
  const [exportEnCours, setExportEnCours] = useState(false)
  const [seqIdx, setSeqIdx] = useState(0)
  const telechargerPresentation = async () => {
    if (exportEnCours) return
    setExportEnCours(true)
    const depart = idx
    try {
      const html2canvas = (await import('html2canvas')).default
      const { jsPDF } = await import('jspdf')
      const pdf = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' })
      const pageWidth = pdf.internal.pageSize.getWidth()
      const pageHeight = pdf.internal.pageSize.getHeight()
      for (let i = 0; i < total; i++) {
        setSlideIdx(i)
        // Laisse React peindre la nouvelle slide, et les images/canvas
        // asynchrones (terrain Tactipad, Stage Konva) finir de charger, avant
        // la capture — sinon la première capture (ou une slide "mouvement")
        // choppe parfois le rendu encore vide.
        await new Promise(r => setTimeout(r, 350))
        const el = contenuRef.current
        if (!el) continue
        // Capture au format exact d'une feuille A4 paysage (297 x 210) : la slide
        // remplit la page sans bande en haut ni en bas.
        const L = el.clientWidth
        const H = Math.round(L / Math.SQRT2)
        const canvas = await html2canvas(el, {
          scale: 2, backgroundColor: pal.fond, useCORS: true, width: L, height: H,
          onclone: (doc, clone) => { Object.assign(clone.style, { inset: 'auto', top: '0', left: '0', width: `${L}px`, height: `${H}px` }) },
        })
        const ratio = Math.min(pageWidth / canvas.width, pageHeight / canvas.height)
        const w = canvas.width * ratio
        const h = canvas.height * ratio
        if (i > 0) pdf.addPage()
        pdf.setFillColor(pal.fond)
        pdf.rect(0, 0, pageWidth, pageHeight, 'F')
        pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', (pageWidth - w) / 2, (pageHeight - h) / 2, w, h)
      }
      await livrerPdf(pdf, `causerie-${(f.adversaire || 'match').trim().replace(/\s+/g, '-')}.pdf`)
    } catch (err) {
      console.error('telechargerPresentation error:', err)
      alert("Erreur lors de la génération du PDF : " + err.message)
    } finally {
      setSlideIdx(depart)
      setExportEnCours(false)
    }
  }

  // Ouverture via « Imprimer » : on laisse la première slide se peindre, on
  // exporte le PDF, puis on referme la présentation.
  useEffect(() => {
    if (!exportAuto) return
    const t = setTimeout(async () => { await telechargerPresentation(); onFermer() }, 900)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Téléphone en paysage : très large mais peu haut (souvent <500px de
  // hauteur) — le padding et les marges pensés pour un écran de PC/tablette
  // (large ET haut) laissent alors trop peu de place au contenu, qui se
  // retrouve coupé/nécessite de scroller pendant la présentation.
  const [isLandscapeCourt, setIsLandscapeCourt] = useState(() => window.innerHeight < 520 && window.innerWidth > window.innerHeight)
  useEffect(() => {
    const onResize = () => setIsLandscapeCourt(window.innerHeight < 520 && window.innerWidth > window.innerHeight)
    window.addEventListener('resize', onResize)
    window.addEventListener('orientationchange', onResize)
    return () => { window.removeEventListener('resize', onResize); window.removeEventListener('orientationchange', onResize) }
  }, [])

  useEffect(() => {
    const handler = (e) => {
      if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); setSlideIdx(i => Math.min(i + 1, total - 1)) }
      else if (e.key === 'ArrowLeft') setSlideIdx(i => Math.max(i - 1, 0))
      else if (e.key === 'Escape') onFermer()
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [total, onFermer])

  useEffect(() => {
    document.documentElement.requestFullscreen?.().catch(() => {})
    return () => { if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {}) }
  }, [])

  if (!slide) return null

  const navBtnSize = isLandscapeCourt ? '32px' : '44px'
  const navBtn = { background: 'none', border: `1px solid ${pal.bordure}`, color: pal.texteFort, borderRadius: '50%', width: navBtnSize, height: navBtnSize, fontSize: isLandscapeCourt ? '14px' : '18px', cursor: 'pointer', flexShrink: 0 }
  // Les schémas (composition/CPA/mouvement) ont un ratio largeur/hauteur fixe
  // — en paysage court, on les limite par la hauteur dispo plutôt que par une
  // largeur fixe pensée pour desktop, sinon ils débordent verticalement.
  const maxWidthSchema = (ratio, defaut) => isLandscapeCourt ? `min(90vw, calc((100dvh - 150px) * ${ratio}))` : defaut

  return createPortal(
    <div style={{ position: 'fixed', top: 0, left: 0, right: 0, height: '100dvh', background: pal.fond, zIndex: 9999, fontFamily: 'Barlow, sans-serif' }}>
      <div style={{ position: 'absolute', top: 0, right: 0, zIndex: 2, display: 'flex', alignItems: 'center', padding: isLandscapeCourt ? '10px 20px' : '24px 40px' }}>
        <div style={{ display: 'flex', gap: isLandscapeCourt ? '6px' : '10px' }}>
          {photoClub && (
            <button onClick={basculerPhoto} title="Afficher ou masquer la photo du club en fond" aria-pressed={avecPhoto}
              style={{ background: avecPhoto ? accentClub + '22' : 'none', border: `1px solid ${avecPhoto ? accentClub + '88' : pal.bordure}`, color: pal.texteDoux, borderRadius: '8px', padding: isLandscapeCourt ? '5px 10px' : '8px 14px', fontSize: isLandscapeCourt ? '11px' : '13px', cursor: 'pointer', fontFamily: 'Barlow, sans-serif' }}>
              Photo club
            </button>
          )}
          <button onClick={telechargerPresentation} disabled={exportEnCours} title="Télécharger en PDF (pour présenter sans connexion)"
            style={{ background: 'none', border: `1px solid ${pal.bordure}`, color: pal.texteDoux, borderRadius: '8px', padding: isLandscapeCourt ? '5px 10px' : '8px 14px', fontSize: isLandscapeCourt ? '11px' : '13px', cursor: exportEnCours ? 'default' : 'pointer', opacity: exportEnCours ? 0.5 : 1, fontFamily: 'Barlow, sans-serif' }}>
            {exportEnCours ? '⏳ Génération…' : '⬇ Télécharger'}
          </button>
          <button onClick={changerTheme} title="Changer le thème" style={{ background: 'none', border: `1px solid ${pal.bordure}`, color: pal.texteDoux, borderRadius: '8px', padding: isLandscapeCourt ? '5px 10px' : '8px 14px', fontSize: isLandscapeCourt ? '11px' : '13px', cursor: 'pointer', fontFamily: 'Barlow, sans-serif' }}>
            {theme === 'sombre' ? 'Claire' : 'Sombre'}
          </button>
          <button onClick={onFermer} style={{ background: 'none', border: `1px solid ${pal.bordure}`, color: pal.texteDoux, borderRadius: '8px', padding: isLandscapeCourt ? '5px 10px' : '8px 14px', fontSize: isLandscapeCourt ? '11px' : '13px', cursor: 'pointer', fontFamily: 'Barlow, sans-serif' }}>✕ {isLandscapeCourt ? '' : 'Quitter [Échap]'}</button>
        </div>
      </div>

      {/* Zone capturée pour le PDF : plein écran (fond photo bord à bord), les
          barres du haut et du bas flottent par-dessus — d'où les marges
          haute/basse qui leur laissent la place. L'écusson et l'affiche du
          match sont dedans pour se retrouver sur chaque page du PDF. */}
      <div ref={contenuRef} style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: isLandscapeCourt ? '52px 24px 50px' : '96px 60px 96px', boxSizing: 'border-box', textAlign: 'center', overflowY: 'auto', WebkitOverflowScrolling: 'touch', ...fondPresentation(pal, theme, avecPhoto ? photoClub : null, accentClub, slide.type === 'intro') }}>
        <div style={{ position: 'absolute', top: isLandscapeCourt ? '12px' : '26px', left: isLandscapeCourt ? '20px' : '40px', display: 'flex', alignItems: 'center', gap: isLandscapeCourt ? '8px' : '12px', maxWidth: '45%' }}>
          <EcussonClub nom={nomClubAffiche} logo={logoClub} taille={isLandscapeCourt ? 24 : 36} />
          {logoCompetition && <img src={logoCompetition} crossOrigin="anonymous" alt="" style={{ height: isLandscapeCourt ? 24 : 36, maxWidth: isLandscapeCourt ? 48 : 72, objectFit: 'contain', flexShrink: 0 }} />}
          <p style={{ margin: 0, color: pal.texteFaint, fontSize: isLandscapeCourt ? '12px' : '14px', fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{nomClubAffiche} vs {f.adversaire}</p>
        </div>
        <p style={{ margin: isLandscapeCourt ? '0 0 10px' : '0 0 32px', color: slide.accent, fontSize: isLandscapeCourt ? '13px' : '18px', fontWeight: 800, letterSpacing: '4px', ...(slide.type === 'point' ? { alignSelf: 'flex-start', textAlign: 'left', fontSize: isLandscapeCourt ? '18px' : '28px' } : {}) }}>{slide.icone && <slide.icone size={isLandscapeCourt ? 14 : 20} strokeWidth={2} aria-hidden="true" style={{ verticalAlign: '-3px', marginRight: '10px' }} />}{slide.titre}{slide.type === 'point' && slide.sur > 1 && <span style={{ color: pal.texteFaint, marginLeft: '14px', letterSpacing: '1px' }}>{slide.rang} / {slide.sur}</span>}</p>

        {slide.type === 'intro' && (
          <>
            {logoCompetition && <img src={logoCompetition} crossOrigin="anonymous" alt="" style={{ height: isLandscapeCourt ? 44 : 110, maxWidth: isLandscapeCourt ? 120 : 260, objectFit: 'contain', margin: isLandscapeCourt ? '0 0 8px' : '0 0 24px' }} />}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: isLandscapeCourt ? '20px' : '40px', margin: isLandscapeCourt ? '0 0 10px' : '0 0 28px' }}>
              <EcussonClub pastille nom={nomClubAffiche} logo={logoClub} taille={isLandscapeCourt ? 56 : 120} />
              <span style={{ color: pal.texteFaint, fontSize: isLandscapeCourt ? '16px' : '26px', fontWeight: 900, letterSpacing: '2px' }}>VS</span>
              <EcussonClub pastille nom={f.adversaire} logo={logoAdversaire} taille={isLandscapeCourt ? 56 : 120} />
            </div>
            <h1 style={{ margin: isLandscapeCourt ? '0 0 10px' : '0 0 24px', color: pal.texteFort, fontSize: isLandscapeCourt ? 'clamp(20px, 4.5vh, 40px)' : 'clamp(32px, 5vw, 64px)', fontWeight: 900 }}>{nomClubAffiche} <span style={{ color: slide.accent }}>vs</span> {f.adversaire}</h1>
            {f.objectifs ? <p style={{ color: pal.texteDoux, fontSize: isLandscapeCourt ? 'clamp(13px, 2.6vh, 22px)' : 'clamp(18px, 2.4vw, 28px)', lineHeight: 1.5, maxWidth: '900px' }}>{f.objectifs}</p> : <p style={{ color: pal.texteGhost }}>—</p>}
          </>
        )}

        {slide.type === 'liste' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: isLandscapeCourt ? '10px' : '22px', alignItems: 'flex-start' }}>
            {slide.items.map((it, i) => (
              <p key={i} style={{ margin: 0, color: pal.texteFort, fontSize: isLandscapeCourt ? 'clamp(14px, 3.2vh, 26px)' : 'clamp(20px, 3vw, 34px)', fontWeight: 600, lineHeight: 1.3, display: 'flex', gap: '16px', textAlign: 'left' }}>
                <span style={{ color: slide.accent }}>›</span>{it}
              </p>
            ))}
          </div>
        )}

        {slide.type === 'point' && (
          <div style={{ flex: 1, width: '100%', display: 'flex', flexDirection: isLandscapeCourt || slide.schema ? (isLandscapeCourt ? 'row' : 'column') : 'column', alignItems: 'center', justifyContent: 'center', gap: isLandscapeCourt ? '24px' : '40px', minHeight: 0 }}>
            <p style={{ margin: 0, flex: slide.schema && isLandscapeCourt ? '1 1 40%' : '0 0 auto', color: pal.texteFort, fontWeight: 800, lineHeight: 1.25, textAlign: slide.schema && isLandscapeCourt ? 'left' : 'center', maxWidth: slide.schema ? undefined : '1000px', fontSize: slide.schema ? (isLandscapeCourt ? 'clamp(18px, 4.6vh, 34px)' : 'clamp(24px, 3.6vw, 44px)') : (isLandscapeCourt ? 'clamp(22px, 6vh, 44px)' : 'clamp(32px, 5vw, 60px)') }}>{slide.texte}</p>
            {slide.schema && (
              <div style={{ flex: isLandscapeCourt ? '1 1 60%' : '0 0 auto', display: 'flex', justifyContent: 'center' }}>
                <TactipadViewer schema={slide.schema} width={isLandscapeCourt ? Math.min(window.innerWidth * 0.55, (window.innerHeight - 150) * 1.6) : Math.min(window.innerWidth - 120, 820)} />
              </div>
            )}
          </div>
        )}

        {slide.type === 'composition' && (
          // Affiche carrée du match (même visuel que le bouton Affiche), aussi grande que l'écran le permet
          <AfficheSlide {...afficheProps} largeur={isLandscapeCourt ? 'min(90vw, calc(100dvh - 120px))' : 'min(96vw, calc(100dvh - 230px))'} />
        )}

        {slide.type === 'board' && (
          <div style={{ width: '100%', maxWidth: maxWidthSchema(1.53, '1000px') }}>
            <TacticalBoard data={slide.board} onChange={() => {}} readOnly />
          </div>
        )}

        {slide.type === 'mouvement' && (
          <div style={{ width: '100%', maxWidth: maxWidthSchema(1.6, '900px'), display: 'flex', justifyContent: 'center' }}>
            <TactipadViewer schema={slide.schema} width={isLandscapeCourt ? Math.min(window.innerWidth - 48, (window.innerHeight - 150) * 1.6) : Math.min(window.innerWidth - 120, 900)} />
          </div>
        )}

        {slide.type === 'contexte' && (() => {
          const court = isLandscapeCourt
          const equipes = [
            { nom: nomClubAffiche, rang: f.notre_classement, pts: f.notre_points, bp: f.notre_buts_pour, bc: f.notre_buts_contre, color: accentClub },
            { nom: f.adversaire, rang: f.adversaire_classement, pts: f.adversaire_points, bp: f.adversaire_buts_pour, bc: f.adversaire_buts_contre, color: slide.accent },
          ]
          const diff = (bp, bc) => (bp != null && bp !== '' && bc != null && bc !== '') ? `${bp - bc > 0 ? '+' : ''}${bp - bc}` : null
          const meteoObj = METEO_OPTIONS.find(m => m.val === f.meteo)
          const terrainObj = TERRAIN_OPTIONS.find(t => t.val === f.terrain_type)
          const terrainTxt = [terrainObj?.label, f.terrain_precision?.trim()].filter(Boolean).join(' · ')
          const meteoTxt = [meteoObj?.label, (f.temperature !== '' && f.temperature != null) ? `${f.temperature}°C` : ''].filter(Boolean).join(' · ')
          const infos = [
            { lib: 'Lieu', val: f.domicile_exterieur === 'exterieur' ? 'À l\'extérieur' : 'À domicile' },
            { lib: 'Terrain', val: terrainTxt },
            { lib: 'Météo', val: meteoTxt },
            { lib: 'Match aller', val: f.match_aller_resultat },
          ].filter(x => x.val)
          const aClassement = f.notre_classement || f.adversaire_classement
          const cl = lireClassementPoule(f.classement_poule)
          const etroit = typeof window !== 'undefined' && window.innerWidth < 560
          // Lignes à montrer : tout si ça tient, sinon le haut, nos deux équipes et leurs voisines.
          const n = cl ? cl.lignes.length : 0
          const maxLignes = court ? 8 : 14
          let visibles = []
          if (cl) {
            const garde = new Set()
            if (n <= maxLignes) cl.lignes.forEach((_, i) => garde.add(i))
            else {
              ;[0, 1, 2].forEach(i => garde.add(i))
              ;[cl.nous, cl.adversaire].forEach(i => { if (i != null) { garde.add(i - 1); garde.add(i); garde.add(i + 1) } })
              if (garde.size < maxLignes) for (let i = 3; garde.size < maxLignes && i < n; i++) garde.add(i)
            }
            const idxs = [...garde].filter(i => i >= 0 && i < n).sort((a, b) => a - b)
            idxs.forEach((i, k) => {
              if (k > 0 && i - idxs[k - 1] > 1) visibles.push({ trou: true, cle: `t${i}` })
              visibles.push({ l: cl.lignes[i], i })
            })
          }
          const densite = Math.max(visibles.length, 6)
          const tailleLigne = court ? Math.max(10, Math.min(14, Math.floor(100 / densite))) : Math.max(13, Math.min(20, Math.floor(240 / densite)))
          const colonnes = etroit
            ? [['pts', 'Pts'], ['j', 'J'], ['diff', '+/-']]
            : [['pts', 'Pts'], ['j', 'J'], ['g', 'G'], ['n', 'N'], ['p', 'P'], ['bp', 'Bp'], ['bc', 'Bc'], ['diff', '+/-']]
          const celluleNum = { padding: court ? '2px 6px' : '4px 8px', textAlign: 'right', fontVariantNumeric: 'tabular-nums' }
          const valeur = (l, k) => {
            if (k === 'diff') { const d = differenceButs(l); return d == null ? '' : `${d > 0 ? '+' : ''}${d}` }
            return l[k] == null ? '' : l[k]
          }
          return (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: court ? '12px' : '32px', width: '100%', maxWidth: '1000px' }}>
              {cl && (
                <table style={{ width: '100%', maxWidth: '860px', borderCollapse: 'separate', borderSpacing: 0, fontSize: `${tailleLigne}px`, color: pal.texteDoux, textAlign: 'left' }}>
                  <thead>
                    <tr style={{ color: pal.texteFaint, fontSize: `${Math.max(9, tailleLigne - 3)}px`, textTransform: 'uppercase', letterSpacing: '1px' }}>
                      <th style={{ ...celluleNum, textAlign: 'center', fontWeight: 700 }}>#</th>
                      <th style={{ padding: court ? '2px 6px' : '4px 8px', fontWeight: 700 }}>Équipe</th>
                      {colonnes.map(([k, lib]) => <th key={k} style={{ ...celluleNum, fontWeight: 700 }}>{lib}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {visibles.map(v => {
                      if (v.trou) return (
                        <tr key={v.cle}><td colSpan={colonnes.length + 2} style={{ textAlign: 'center', color: pal.texteFaint, lineHeight: 0.8, opacity: 0.6 }}>···</td></tr>
                      )
                      const estNous = v.i === cl.nous, estAdv = v.i === cl.adversaire
                      const couleur = estNous ? accentClub : estAdv ? slide.accent : null
                      const fond = couleur ? { background: `${couleur}2e` } : {}
                      const bord = couleur ? `3px solid ${couleur}` : '3px solid transparent'
                      return (
                        <tr key={v.i} style={{ opacity: couleur ? 1 : 0.55 }}>
                          <td style={{ ...celluleNum, ...fond, textAlign: 'center', borderLeft: bord, borderRadius: '8px 0 0 8px', color: couleur || pal.texteFaint, fontWeight: 800 }}>{v.l.rang}</td>
                          <td style={{ padding: court ? '2px 6px' : '4px 8px', ...fond, color: couleur ? pal.texteFort : pal.texteDoux, fontWeight: couleur ? 800 : 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: etroit ? '120px' : '320px' }}>{v.l.equipe}</td>
                          {colonnes.map(([k], ci) => (
                            <td key={k} style={{ ...celluleNum, ...fond, color: couleur && k === 'pts' ? couleur : couleur ? pal.texteFort : undefined, fontWeight: k === 'pts' || couleur ? 800 : 500, borderRadius: ci === colonnes.length - 1 ? '0 8px 8px 0' : 0 }}>{valeur(v.l, k)}</td>
                          ))}
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              )}
              {!cl && aClassement && (
                <div style={{ display: 'flex', gap: court ? '28px' : '72px', alignItems: 'flex-start', flexWrap: 'wrap', justifyContent: 'center' }}>
                  {equipes.map((e, i) => {
                    const d = diff(e.bp, e.bc)
                    return (
                      <div key={i} style={{ minWidth: court ? '120px' : '200px' }}>
                        <p style={{ margin: 0, color: e.color, fontWeight: 900, fontSize: court ? 'clamp(24px, 7vh, 52px)' : 'clamp(48px, 8vw, 92px)', lineHeight: 1 }}>{e.rang ? `${e.rang}e` : '—'}</p>
                        <p style={{ margin: '8px 0 0', color: pal.texteFaint, fontSize: court ? '12px' : '16px', textTransform: 'uppercase', letterSpacing: '1px' }}>{e.nom}</p>
                        {e.pts != null && e.pts !== '' && <p style={{ margin: '4px 0 0', color: pal.texteFort, fontSize: court ? '14px' : '22px', fontWeight: 700 }}>{e.pts} pts</p>}
                        {(e.bp != null && e.bp !== '') || (e.bc != null && e.bc !== '') ? (
                          <p style={{ margin: '2px 0 0', color: pal.texteDoux, fontSize: court ? '12px' : '16px' }}>{e.bp ?? '?'} marqués, {e.bc ?? '?'} encaissés{d ? ` (${d})` : ''}</p>
                        ) : null}
                      </div>
                    )
                  })}
                </div>
              )}
              {infos.length > 0 && (
                <div style={{ display: 'flex', gap: court ? '8px' : '14px', flexWrap: 'wrap', justifyContent: 'center' }}>
                  {infos.map(x => (
                    <div key={x.lib} style={{ border: `1px solid ${pal.bordure}`, borderRadius: '12px', padding: court ? '6px 12px' : '12px 20px', textAlign: 'center' }}>
                      <p style={{ margin: 0, color: pal.texteFaint, fontSize: court ? '10px' : '12px', textTransform: 'uppercase', letterSpacing: '1px' }}>{x.lib}</p>
                      <p style={{ margin: '3px 0 0', color: pal.texteFort, fontSize: court ? '13px' : '20px', fontWeight: 700 }}>{x.val}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )
        })()}

        {slide.type === 'derniere_confrontation' && (() => {
          const court = isLandscapeCourt
          const dc = slide.dc
          const dateTxt = dc.date ? new Date(dc.date + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : ''
          const lieuTxt = dc.domicile === true ? 'À domicile' : dc.domicile === false ? 'À l\'extérieur' : ''
          const sousTitre = [dateTxt, lieuTxt].filter(Boolean).join(' · ')
          const colonnes = [
            { titre: 'Axes forts', items: slide.forts, color: '#f87171' },
            { titre: 'Axes faibles', items: slide.faibles, color: '#4ade80' },
          ].filter(c => c.items.length)
          return (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: court ? '12px' : '32px', width: '100%', maxWidth: '1000px' }}>
              {(dcScore || sousTitre) && (
                <div>
                  {dcScore && (
                    <p style={{ margin: 0, color: pal.texteFort, fontWeight: 900, fontSize: court ? 'clamp(22px, 6vh, 44px)' : 'clamp(36px, 6vw, 72px)', lineHeight: 1.1 }}>
                      <span style={{ fontSize: court ? '12px' : '16px', color: pal.texteFaint, fontWeight: 700, letterSpacing: '1px', textTransform: 'uppercase', display: 'block', marginBottom: '6px' }}>{nomClubAffiche} · {f.adversaire}</span>
                      {dc.score_nous} <span style={{ color: slide.accent }}>-</span> {dc.score_eux}
                    </p>
                  )}
                  {sousTitre && <p style={{ margin: '8px 0 0', color: pal.texteDoux, fontSize: court ? '12px' : '18px' }}>{sousTitre}</p>}
                </div>
              )}
              {colonnes.length > 0 && (
                <div style={{ display: 'flex', gap: court ? '16px' : '40px', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'flex-start', width: '100%' }}>
                  {colonnes.map(c => (
                    <div key={c.titre} style={{ flex: '1 1 300px', maxWidth: '480px', border: `1px solid ${pal.bordure}`, borderTop: `3px solid ${c.color}`, borderRadius: '12px', padding: court ? '10px 14px' : '20px 26px', textAlign: 'left' }}>
                      <p style={{ margin: court ? '0 0 6px' : '0 0 14px', color: c.color, fontSize: court ? '11px' : '14px', fontWeight: 800, letterSpacing: '2px', textTransform: 'uppercase' }}>{c.titre} de {f.adversaire}</p>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: court ? '4px' : '10px' }}>
                        {c.items.map((it, i) => (
                          <p key={i} style={{ margin: 0, color: pal.texteFort, fontSize: court ? 'clamp(12px, 2.8vh, 18px)' : 'clamp(16px, 2vw, 24px)', fontWeight: 600, lineHeight: 1.3, display: 'flex', gap: '10px' }}>
                            <span style={{ color: c.color }}>›</span>{it}
                          </p>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )
        })()}

        {slide.type === 'sequences' && (() => {
          const court = isLandscapeCourt
          const seqs = slide.sequences
          const actuelle = seqs[Math.min(seqIdx, seqs.length - 1)]
          const etiquette = (s) => s.equipe === 'adversaire' ? `Adversaire` : `Notre équipe`
          const couleurEq = (s) => s.equipe === 'adversaire' ? '#f87171' : accentClub
          // Export PDF : pas de vidéo, mais titre, note et QR code de chaque séquence.
          if (exportEnCours) {
            return (
              <div style={{ display: 'flex', gap: court ? '12px' : '28px', flexWrap: 'wrap', justifyContent: 'center', width: '100%', maxWidth: '1000px' }}>
                {seqs.map((s, i) => (
                  <div key={i} style={{ flex: '1 1 200px', maxWidth: '230px', border: `1px solid ${pal.bordure}`, borderTop: `3px solid ${couleurEq(s)}`, borderRadius: '12px', padding: '14px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
                    <QRCodeCanvas value={s.url} size={120} marginSize={2} />
                    <p style={{ margin: 0, color: couleurEq(s), fontSize: '11px', fontWeight: 800, letterSpacing: '1.5px', textTransform: 'uppercase' }}>{etiquette(s)}</p>
                    <p style={{ margin: 0, color: pal.texteFort, fontSize: '15px', fontWeight: 700, lineHeight: 1.25 }}>{s.titre || `Séquence ${i + 1}`}</p>
                    {s.note && <p style={{ margin: 0, color: pal.texteDoux, fontSize: '12px', lineHeight: 1.35 }}>{s.note}</p>}
                  </div>
                ))}
              </div>
            )
          }
          const yt = validerLienSequence(actuelle.url).plateforme === 'youtube' ? idYoutube(actuelle.url) : null
          return (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: court ? '8px' : '20px', width: '100%', maxWidth: '1000px' }}>
              {seqs.length > 1 && (
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'center' }}>
                  {seqs.map((s, i) => {
                    const actif = s === actuelle
                    return (
                      <button key={i} onClick={() => setSeqIdx(i)} aria-pressed={actif}
                        style={{ background: actif ? couleurEq(s) : 'transparent', color: actif ? '#fff' : pal.texteDoux, border: `1px solid ${actif ? couleurEq(s) : pal.bordure}`, borderRadius: '20px', padding: court ? '4px 12px' : '8px 18px', fontSize: court ? '12px' : '15px', fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
                        {s.titre || `Séquence ${i + 1}`}
                      </button>
                    )
                  })}
                </div>
              )}
              <p style={{ margin: 0, color: couleurEq(actuelle), fontSize: court ? '11px' : '14px', fontWeight: 800, letterSpacing: '2px', textTransform: 'uppercase' }}>{etiquette(actuelle)}</p>
              {yt ? (
                <div style={{ width: '100%', maxWidth: court ? '520px' : '900px', aspectRatio: '16 / 9', maxHeight: court ? '55vh' : '60vh', borderRadius: '12px', overflow: 'hidden', background: '#000' }}>
                  <iframe key={yt} title={actuelle.titre || 'Séquence vidéo'} src={`https://www.youtube.com/embed/${yt}?rel=0&playsinline=1`}
                    allow="accelerometer; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin"
                    style={{ width: '100%', height: '100%', border: 0 }} />
                </div>
              ) : (
                <a href={actuelle.url} target="_blank" rel="noopener noreferrer"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '12px', background: couleurEq(actuelle), color: '#fff', borderRadius: '14px', padding: court ? '12px 24px' : '24px 48px', fontSize: court ? '16px' : '26px', fontWeight: 800, textDecoration: 'none' }}>
                  <MonitorPlay size={court ? 20 : 32} aria-hidden="true" /> Ouvrir la vidéo
                </a>
              )}
              {actuelle.titre && <p style={{ margin: 0, color: pal.texteFort, fontSize: court ? 'clamp(14px, 3.4vh, 22px)' : 'clamp(20px, 2.4vw, 30px)', fontWeight: 800 }}>{actuelle.titre}</p>}
              {actuelle.note && <p style={{ margin: 0, color: pal.texteDoux, fontSize: court ? '12px' : 'clamp(15px, 1.6vw, 20px)', lineHeight: 1.4, maxWidth: '800px' }}>{actuelle.note}</p>}
            </div>
          )
        })()}

        {slide.type === 'message' && (
          <p style={{ margin: 0, color: pal.texteFort, fontSize: isLandscapeCourt ? 'clamp(16px, 4vh, 30px)' : 'clamp(24px, 3.5vw, 40px)', fontWeight: 700, fontStyle: 'italic', lineHeight: 1.4, maxWidth: '1000px' }}>« {f.message_coach} »</p>
        )}
      </div>

      <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, zIndex: 2, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: isLandscapeCourt ? '10px' : '16px', padding: isLandscapeCourt ? '8px 20px' : '24px 40px' }}>
        <button onClick={() => setSlideIdx(i => Math.max(i - 1, 0))} disabled={idx === 0} style={{ ...navBtn, opacity: idx === 0 ? 0.3 : 1 }}>‹</button>
        <div style={{ display: 'flex', gap: '6px' }}>
          {slides.map((s, i) => (
            <button key={i} onClick={() => setSlideIdx(i)} title={s.titre}
              style={{ width: i === idx ? '24px' : '8px', height: '8px', borderRadius: '4px', background: i === idx ? s.accent : pal.dotInactif, border: 'none', cursor: 'pointer', transition: 'width 0.2s' }} />
          ))}
        </div>
        <button onClick={() => setSlideIdx(i => Math.min(i + 1, total - 1))} disabled={idx === total - 1} style={{ ...navBtn, opacity: idx === total - 1 ? 0.3 : 1 }}>›</button>
      </div>
    </div>,
    document.body
  )
}

// Points d'animation à enregistrer : texte seul si pas de schéma (même format
// qu'avant), {texte, tactipad_id} sinon ; les points sans texte sont écartés.
const pointsAEnregistrer = (liste, type = null) => (liste || [])
  .filter(p => pointTexte(p).trim())
  .map(p => (pointTactipadId(p) || type
    ? { texte: pointTexte(p), ...(pointTactipadId(p) ? { tactipad_id: pointTactipadId(p) } : {}), ...(type ? { type } : {}) }
    : pointTexte(p)))

// Aides des sections repliables du formulaire
const nbListe = (l) => (l || []).filter(x => String(pointTexte(x) || '').trim()).length
const resumeCompte = (n, un, plusieurs) => n > 0 ? `${n} ${n > 1 ? plusieurs : un}` : ''
const schemaRempli = (b) => (b?.etapes || []).some(e => (e.joueurs || []).length > 0 || e.ballon)

// Bloc repliable : ouvert au départ s'il contient déjà quelque chose, replié sinon.
// Le contenu reste monté quand le bloc est fermé : rien de la saisie n'est perdu.
function SectionRepliable({ num, titre, resume, children }) {
  const colors = useColors()
  const [ouvert, setOuvert] = useState(!!resume)
  const idCorps = 'sec-' + String(num).replace(/\s+/g, '-')
  return (
    <div style={{ ...styleCarte(colors), padding: ouvert ? '20px' : '12px 20px' }}>
      <button type="button" onClick={() => setOuvert(o => !o)} aria-expanded={ouvert} aria-controls={idCorps}
        style={{ display: 'flex', alignItems: 'center', gap: '10px', width: '100%', background: 'none', border: 'none', padding: 0, cursor: 'pointer', textAlign: 'left', color: colors.text.primary, fontFamily: 'inherit' }}>
        <span style={{ flex: 1, minWidth: 0, fontFamily: police.titre, fontWeight: 700, fontSize: '18px', textTransform: 'uppercase', letterSpacing: '0.01em', borderLeft: `${forme.lisere} solid ${couleurDuClub(colors)}`, paddingLeft: '10px' }}>
          <span style={{ color: colors.text.dim, marginRight: '8px', fontVariantNumeric: 'tabular-nums' }}>{num}</span>{titre}
        </span>
        {!ouvert && <span style={{ color: resume ? colors.text.secondary : colors.text.dim, fontSize: '13px', fontWeight: resume ? 600 : 400 }}>{resume || 'Vide'}</span>}
        <Icone icone={ouvert ? ChevronDown : ChevronRight} />
      </button>
      <div id={idCorps} style={{ display: ouvert ? 'block' : 'none', marginTop: '14px' }}>{children}</div>
    </div>
  )
}

export default function CauserieAvantMatch({ userId, equipeNom, equipeActiveId, equipeUnique = true, clubId, joueurs = [], nomClub, logoClub = null, couleurClub = null, photoClub = null, logoAdversaire = () => null, preparation = null, onPreparationLue = null }) {
  const colors = useColors()
  const { theme: themeApp } = useTheme()
  const [vue, setVue] = useState('liste') // 'liste' | 'form' | 'fiche'
  const [fiches, setFiches] = useState([])
  const [ficheCourante, setFicheCourante] = useState(null)
  const [tableMissing, setTableMissing] = useState(false)
  const [presentationOuverte, setPresentationOuverte] = useState(false)
  const [menuImpression, setMenuImpression] = useState(false)
  const [exportAuto, setExportAuto] = useState(null) // 'claire' | 'sombre' : la présentation s'ouvre, exporte son PDF puis se ferme
  const [menuOuvert, setMenuOuvert] = useState(null) // id de la fiche dont le menu "…" est ouvert, vue liste
  const [tactipadsDispo, setTactipadsDispo] = useState([]) // schémas Tactipad de l'éducateur, pour le sélecteur "Mouvement tactique"
  const [tactipadsLoaded, setTactipadsLoaded] = useState(false) // évite d'ouvrir la présentation avant la fin du chargement — sinon les slides "Mouvement tactique" liées à f.tactipad_ids sont silencieusement absentes de la première ouverture (tactipadsDispo encore vide)
  const [avatarsParJoueurId, setAvatarsParJoueurId] = useState({}) // profiles.avatar_url — equipe_joueurs n'a pas cette colonne
  const [compoModal, setCompoModal] = useState(null) // { type: 'titulaire', slotIndex } | { type: 'remplacant' }
  const [savingCompo, setSavingCompo] = useState(false)
  const [afficheOuverte, setAfficheOuverte] = useState(false)

  const [form, setForm] = useState(formVide)
  const [saving, setSaving] = useState(false)

  // « Préparer ce match » depuis l'onglet Compétition : ouvre une nouvelle fiche déjà remplie
  // (adversaire, date, lieu, classements, forme). Sans cette prop, rien ne change.
  useEffect(() => {
    if (!preparation) return
    /* eslint-disable react-hooks/set-state-in-effect */
    const { forme, adversaireCouleurs, ...champs } = preparation // eslint-disable-line no-unused-vars
    const base = formVide()
    setForm({ ...base, ...champs, cles_du_match: forme ? [forme] : base.cles_du_match })
    setFicheCourante(null)
    setVue('form')
    onPreparationLue?.()
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [preparation]) // eslint-disable-line react-hooks/exhaustive-deps

  const charger = async () => {
    // equipeActiveId : un coach peut gérer plusieurs équipes (switcher) — sans
    // ce filtre, les fiches causerie des deux équipes se mélangeraient. Les
    // fiches pas encore rattachées (club_categorie_id null, créées avant ce
    // filtre) restent visibles uniquement si ce coach n'a qu'UNE équipe —
    // sinon impossible de savoir laquelle sans deviner, cf. auto-guérison à
    // la sauvegarde (sauvegarder() republie club_categorie_id à chaque modif).
    const { data, error } = await supabase.from('causeries').select('*').eq('educateur_id', userId).order('date_match', { ascending: false })
    if (error) {
      if (error.code === '42P01') setTableMissing(true)
      return
    }
    setTableMissing(false)
    const filtrees = equipeActiveId
      ? (data || []).filter(f => f.club_categorie_id === equipeActiveId || (f.club_categorie_id == null && equipeUnique))
      : (data || [])
    setFiches(filtrees.map(normaliserFiche))
  }

  // tactipads volontairement PAS filtré par équipe : un schéma tactique n'est
  // pas spécifique à un groupe d'âge, reste partagé entre les équipes du coach.
  const chargerTactipads = async () => {
    const { data, error } = await supabase.from('tactipads').select('id, nom, schema').eq('educateur_id', userId).order('created_at', { ascending: false })
    if (error) console.error('chargerTactipads (Causerie) error:', error)
    setTactipadsDispo(data || [])
    setTactipadsLoaded(true)
  }

  useEffect(() => { if (userId) { charger(); chargerTactipads() } }, [userId, equipeActiveId])

  // equipe_joueurs n'a pas de colonne avatar — snapshot resolu ici puis
  // stocké tel quel dans titulaires/remplacants au moment de la sélection
  // (comme educateur_nom ailleurs dans l'app), pas rejoint en live à chaque
  // affichage.
  useEffect(() => {
    const ids = [...new Set(joueurs.map(j => j.joueur_id).filter(Boolean))]
    if (ids.length === 0) { setAvatarsParJoueurId({}); return }
    supabase.from('profiles_public').select('id, avatar_url').in('id', ids).then(({ data }) => {
      const map = {}
      ;(data || []).forEach(p => { map[p.id] = p.avatar_url })
      setAvatarsParJoueurId(map)
    })
  }, [joueurs])

  const set = (k, v) => setForm(p => ({ ...p, [k]: v }))

  // Gestion des listes dynamiques (animation, CPA, tireurs)
  const setLigne = (champ, i, val) => {
    setForm(p => {
      const arr = [...p[champ]]
      arr[i] = val
      return { ...p, [champ]: arr }
    })
  }
  const ajouterLigne = (champ) => setForm(p => ({ ...p, [champ]: [...p[champ], ''] }))
  const majPoint = (champ, i, patch) => setForm(p => {
    const arr = [...p[champ]]
    const actuel = arr[i]
    arr[i] = { texte: pointTexte(actuel), tactipad_id: pointTactipadId(actuel), ...patch }
    return { ...p, [champ]: arr }
  })
  const toggleTactipad = (id) => setForm(p => ({
    ...p,
    tactipad_ids: p.tactipad_ids.includes(id) ? p.tactipad_ids.filter(i => i !== id) : [...p.tactipad_ids, id],
  }))
  // direction : -1 (monter) ou +1 (descendre). Le schéma Tactipad du point suit son texte.
  const deplacerLigne = (champ, i, direction) => setForm(p => {
    const cible = i + direction
    if (cible < 0 || cible >= p[champ].length) return p
    const arr = [...p[champ]]
    ;[arr[i], arr[cible]] = [arr[cible], arr[i]]
    return { ...p, [champ]: arr }
  })
  const supprimerLigne = (champ, i) => setForm(p => {
    const arr = p[champ].filter((_, idx) => idx !== i)
    return { ...p, [champ]: arr.length ? arr : [''] }
  })

  // Plusieurs schémas CPA par type (offensif/défensif) — champ vaut
  // 'schemas_cpa_offensif' ou 'schemas_cpa_defensif'.
  const ajouterSchemaCpa = (champ) => setForm(p => ({ ...p, [champ]: [...p[champ], schemaVide()] }))
  const supprimerSchemaCpa = (champ, i) => setForm(p => {
    const arr = p[champ].filter((_, idx) => idx !== i)
    return { ...p, [champ]: arr.length ? arr : [schemaVide()] }
  })
  const majSchemaCpa = (champ, i, board) => setForm(p => ({ ...p, [champ]: p[champ].map((b, idx) => idx === i ? board : b) }))

  // Raccourci : reprend le dernier rapport de match contre cette équipe
  // (même éducateur, même équipe, nom d'adversaire comparé sans accents ni
  // majuscules). Les notes du rapport sont posées comme brouillon à relire.
  const [dcMessage, setDcMessage] = useState('')
  const [dcRecherche, setDcRecherche] = useState(false)
  useEffect(() => { setDcMessage('') }, [vue, ficheCourante?.id])
  const reprendreDernierRapport = async () => {
    const cible = nomComparable(form.adversaire)
    if (!cible) { setDcMessage("Renseigne d'abord le nom de l'adversaire (section 01)."); return }
    setDcRecherche(true); setDcMessage('')
    let q = supabase.from('rapports_analyse').select('id, date_analyse, contenu').eq('educateur_id', userId).eq('mode_analyse', 'match').order('date_analyse', { ascending: false })
    if (equipeActiveId) q = q.eq('club_categorie_id', equipeActiveId)
    const { data, error } = await q
    setDcRecherche(false)
    if (error) { setDcMessage('Recherche impossible : ' + error.message); return }
    const rapport = (data || []).find(r => nomComparable(r.contenu?.adversaire) === cible)
    if (!rapport) { setDcMessage(`Aucun rapport de match enregistré contre ${form.adversaire.trim()}. Tu peux saisir la dernière confrontation à la main.`); return }
    const deja = form.dc_date || String(form.dc_score_nous ?? '') !== '' || String(form.dc_score_eux ?? '') !== '' || form.dc_axes_forts.some(x => x.trim()) || form.dc_axes_faibles.some(x => x.trim())
    if (deja && !window.confirm('Des informations sont déjà saisies dans « Dernière confrontation ». Les remplacer par celles du rapport ?')) return
    const c = rapport.contenu || {}
    const a = c.analyse || {}
    // Ce qui nous a posé problème (attaque comme défense) décrit leurs points forts ;
    // ce qui a bien marché pour nous décrit leurs failles. À relire et reformuler.
    const forts = [...lignesDe(a.offensif_probleme), ...lignesDe(a.defensif_probleme)]
    const faibles = [...lignesDe(a.offensif_positif), ...lignesDe(a.defensif_positif)]
    setForm(p => ({
      ...p,
      dc_date: (rapport.date_analyse || '').slice(0, 10),
      dc_score_nous: c.score_nous ?? '',
      dc_score_eux: c.score_eux ?? '',
      dc_domicile: c.domicile == null ? '' : (c.domicile ? 'domicile' : 'exterieur'),
      dc_axes_forts: forts.length ? forts : [''],
      dc_axes_faibles: faibles.length ? faibles : [''],
      dc_source_rapport_id: rapport.id,
    }))
    setDcMessage('Rapport repris. Les points sont un brouillon : relis-les et reformule-les en axes forts et faibles de l\'adversaire, puis enregistre la fiche.')
  }

  const sauvegarder = async () => {
    if (!form.adversaire.trim()) { alert("Renseigne le nom de l'adversaire.") ; return }
    const lienKo = form.sequences_video.find(sq => sq.url.trim() && !validerLienSequence(sq.url).ok)
    if (lienKo) { alert(`Séquence « ${lienKo.titre || 'sans titre'} » : ${MESSAGE_LIEN_SEQUENCE[validerLienSequence(lienKo.url).raison]}`); return }
    setSaving(true)
    const numOuNull = (v) => (v === '' || v === null || v === undefined ? null : parseInt(v, 10))
    const payload = {
      educateur_id: userId,
      club_id: clubId || null,
      club_categorie_id: equipeActiveId || null,
      equipe: equipeNom || null,
      adversaire: form.adversaire.trim(),
      date_match: form.date_match || null,
      heure_match: form.heure_match || null,
      domicile_exterieur: form.domicile_exterieur,
      type_match: form.type_match,
      objectifs: form.objectifs || null,
      match_aller_resultat: form.match_aller_resultat || null,
      notre_classement: numOuNull(form.notre_classement),
      notre_points: numOuNull(form.notre_points),
      notre_buts_pour: numOuNull(form.notre_buts_pour),
      notre_buts_contre: numOuNull(form.notre_buts_contre),
      adversaire_classement: numOuNull(form.adversaire_classement),
      adversaire_points: numOuNull(form.adversaire_points),
      adversaire_buts_pour: numOuNull(form.adversaire_buts_pour),
      adversaire_buts_contre: numOuNull(form.adversaire_buts_contre),
      meteo: form.meteo,
      temperature: numOuNull(form.temperature),
      terrain_type: form.terrain_type || null,
      terrain_precision: form.terrain_precision.trim() || null,
      classement_poule: preparerPourEnregistrement(form.classement_poule),
      // Colonne envoyée seulement si utile : une fiche sans séquence ne touche pas à la colonne.
      ...((() => {
        const seq = form.sequences_video.filter(s => s.url.trim()).map(s => ({ titre: s.titre.trim(), equipe: s.equipe, url: s.url.trim(), note: s.note.trim() }))
        return seq.length || lireSequences(ficheCourante?.sequences_video).length ? { sequences_video: seq.length ? seq : null } : {}
      })()),
      derniere_confrontation: (() => {
        const forts = form.dc_axes_forts.map(x => x.trim()).filter(Boolean)
        const faibles = form.dc_axes_faibles.map(x => x.trim()).filter(Boolean)
        const vide = !form.dc_date && form.dc_score_nous === '' && form.dc_score_eux === '' && !forts.length && !faibles.length
        if (vide) return null
        return {
          date: form.dc_date || null,
          score_nous: numOuNull(form.dc_score_nous),
          score_eux: numOuNull(form.dc_score_eux),
          domicile: form.dc_domicile === '' ? null : form.dc_domicile === 'domicile',
          axes_forts: forts,
          axes_faibles: faibles,
          source_rapport_id: form.dc_source_rapport_id || null,
        }
      })(),
      animation_avec_ballon: pointsAEnregistrer(form.animation_avec_ballon),
      animation_sans_ballon: pointsAEnregistrer(form.animation_sans_ballon),
      cpa_offensifs: form.cpa_offensifs.filter(Boolean),
      cpa_defensifs: form.cpa_defensifs.filter(Boolean),
      tireurs: form.tireurs.filter(Boolean),
      transitions: [...pointsAEnregistrer(form.transitions_off), ...pointsAEnregistrer(form.transitions_def, 'def')],
      cles_du_match: form.cles_du_match.filter(Boolean),
      premieres_minutes: form.premieres_minutes.filter(Boolean),
      message_coach: form.message_coach.trim() || null,
      schemas_cpa_offensif: form.schemas_cpa_offensif?.length ? form.schemas_cpa_offensif : [schemaVide()],
      schemas_cpa_defensif: form.schemas_cpa_defensif?.length ? form.schemas_cpa_defensif : [schemaVide()],
      tactipad_ids: form.tactipad_ids || [],
    }
    const res = ficheCourante?.id
      ? await supabase.from('causeries').update(payload).eq('id', ficheCourante.id).select().single()
      : await supabase.from('causeries').insert(payload).select().single()
    setSaving(false)
    if (res.error) {
      // Un "Load failed"/coupure réseau côté client (fréquent sur ce payload —
      // les schémas Tactipad en base64 le rendent lourd) n'empêche pas
      // toujours l'écriture d'aboutir côté serveur : avant d'annoncer un
      // échec, on vérifie si la fiche a quand même été enregistrée.
      const estErreurReseau = /load failed|network|failed to fetch/i.test(res.error.message || '')
      if (estErreurReseau) {
        const verif = ficheCourante?.id
          ? await supabase.from('causeries').select().eq('id', ficheCourante.id).single()
          : await supabase.from('causeries').select().eq('educateur_id', userId).eq('adversaire', payload.adversaire).eq('date_match', payload.date_match).order('created_at', { ascending: false }).limit(1).maybeSingle()
        if (verif.data) {
          setFicheCourante(normaliserFiche(verif.data))
          await charger()
          setVue('fiche')
          return
        }
      }
      alert('Erreur : ' + res.error.message)
      return
    }
    setFicheCourante(normaliserFiche(res.data))
    await charger()
    setVue('fiche')
  }

  const ouvrirFiche = (f) => {
    setFicheCourante(f)
    setVue('fiche')
  }

  const editer = (f) => {
    setFicheCourante(f)
    setForm({
      adversaire: f.adversaire || '',
      date_match: f.date_match || '',
      heure_match: f.heure_match ? f.heure_match.slice(0, 5) : '',
      domicile_exterieur: f.domicile_exterieur || 'domicile',
      type_match: f.type_match || 'championnat',
      objectifs: f.objectifs || '',
      match_aller_resultat: f.match_aller_resultat || '',
      notre_classement: f.notre_classement ?? '',
      notre_points: f.notre_points ?? '',
      notre_buts_pour: f.notre_buts_pour ?? '',
      notre_buts_contre: f.notre_buts_contre ?? '',
      adversaire_classement: f.adversaire_classement ?? '',
      adversaire_points: f.adversaire_points ?? '',
      adversaire_buts_pour: f.adversaire_buts_pour ?? '',
      adversaire_buts_contre: f.adversaire_buts_contre ?? '',
      meteo: f.meteo || 'soleil',
      temperature: f.temperature ?? '',
      terrain_type: f.terrain_type || '',
      terrain_precision: f.terrain_precision || '',
      classement_poule: lireClassementPoule(f.classement_poule),
      sequences_video: lireSequences(f.sequences_video),
      ...(() => {
        const dc = lireConfrontation(f.derniere_confrontation) || {}
        return {
          dc_date: dc.date || '',
          dc_score_nous: dc.score_nous ?? '',
          dc_score_eux: dc.score_eux ?? '',
          dc_domicile: dc.domicile == null ? '' : (dc.domicile ? 'domicile' : 'exterieur'),
          dc_axes_forts: dc.axes_forts?.length ? dc.axes_forts : [''],
          dc_axes_faibles: dc.axes_faibles?.length ? dc.axes_faibles : [''],
          dc_source_rapport_id: dc.source_rapport_id || '',
        }
      })(),
      animation_avec_ballon: f.animation_avec_ballon?.length ? f.animation_avec_ballon : [''],
      animation_sans_ballon: f.animation_sans_ballon?.length ? f.animation_sans_ballon : [''],
      cpa_offensifs: f.cpa_offensifs?.length ? f.cpa_offensifs : [''],
      cpa_defensifs: f.cpa_defensifs?.length ? f.cpa_defensifs : [''],
      tireurs: f.tireurs?.length ? f.tireurs : [''],
      transitions_off: pointsTransition(f.transitions, 'off').length ? pointsTransition(f.transitions, 'off') : [''],
      transitions_def: pointsTransition(f.transitions, 'def').length ? pointsTransition(f.transitions, 'def') : [''],
      cles_du_match: f.cles_du_match?.length ? f.cles_du_match : [''],
      premieres_minutes: f.premieres_minutes?.length ? f.premieres_minutes : [''],
      message_coach: f.message_coach || '',
      schemas_cpa_offensif: f.schemas_cpa_offensif?.length ? f.schemas_cpa_offensif : [schemaVide()],
      schemas_cpa_defensif: f.schemas_cpa_defensif?.length ? f.schemas_cpa_defensif : [schemaVide()],
      tactipad_ids: f.tactipad_ids || [],
    })
    setVue('form')
  }

  const supprimer = async (id) => {
    if (!confirm('Supprimer cette fiche ?')) return
    await supabase.from('causeries').delete().eq('id', id)
    await charger()
    setVue('liste')
  }

  const dupliquer = async (f) => {
    const rest = { ...f }
    delete rest.id
    delete rest.created_at
    delete rest.updated_at
    const { error } = await supabase.from('causeries').insert({ ...rest, educateur_id: userId, club_id: clubId || null })
    if (error) { alert('Erreur lors de la duplication : ' + error.message); return }
    await charger()
  }

  // ─── Composition (terrain, titulaires/remplaçants/formation) ───────────
  // Sauvegardé à chaque changement (pas de bouton "Enregistrer" dédié) —
  // met à jour ficheCourante ET la liste fiches en local pour rester
  // cohérent si l'éducateur retourne à la vue liste puis rouvre la fiche.
  const patchComposition = async (champs) => {
    if (!ficheCourante?.id) return
    setFicheCourante(f => ({ ...f, ...champs }))
    setFiches(fs => fs.map(f => f.id === ficheCourante.id ? { ...f, ...champs } : f))
    setSavingCompo(true)
    await supabase.from('causeries').update(champs).eq('id', ficheCourante.id)
    setSavingCompo(false)
  }

  // Changer de dispositif remet aussi les joueurs à leur place par défaut (les positions
  // glissées à la main appartiennent à l'ancien dispositif).
  const changerFormationCompo = (formation) => patchComposition({ formation, titulaires: sansPositions(ficheCourante?.titulaires) })

  const changerAffichageNomCompo = (composition_affichage_nom) => patchComposition({ composition_affichage_nom })

  const toggleCompositionPubliee = () => patchComposition({ composition_publiee: !ficheCourante?.composition_publiee })

  // exclureId : le joueur actuellement dans le slot en cours d'édition ne
  // doit pas apparaître "indisponible" — sinon impossible de le resélectionner
  // pour juste changer son numéro.
  const dejaUtilisesCompo = (exclureId) => {
    const t = (ficheCourante?.titulaires || []).filter(Boolean).map(j => j.joueur_id)
    const r = (ficheCourante?.remplacants || []).map(j => j.joueur_id)
    return new Set([...t, ...r].filter(id => id !== exclureId))
  }

  const confirmerSelectionCompo = (joueur) => {
    if (!compoModal) return
    const avecAvatar = { ...joueur, avatar_url: joueur.avatar_url || avatarsParJoueurId[joueur.joueur_id] || null }
    if (compoModal.type === 'titulaire') {
      let titulaires = [...(ficheCourante.titulaires || [])]
      titulaires[compoModal.slotIndex] = avecAvatar
      // Un seul capitaine possible : le cocher sur ce slot retire le brassard
      // de tout autre titulaire qui l'aurait déjà.
      if (avecAvatar.capitaine) {
        titulaires = titulaires.map((j, i) => (i !== compoModal.slotIndex && j?.capitaine) ? { ...j, capitaine: false } : j)
      }
      patchComposition({ titulaires })
    } else {
      const remplacants = [...(ficheCourante.remplacants || []), avecAvatar]
      patchComposition({ remplacants })
    }
    setCompoModal(null)
  }

  const confirmerSelectionMultipleCompo = (joueursChoisis) => {
    const avecAvatars = joueursChoisis.map(j => ({ ...j, avatar_url: j.avatar_url || avatarsParJoueurId[j.joueur_id] || null }))
    patchComposition({ remplacants: [...(ficheCourante.remplacants || []), ...avecAvatars] })
    setCompoModal(null)
  }

  const retirerTitulaireCompo = (slotIndex) => {
    const titulaires = [...(ficheCourante.titulaires || [])]
    titulaires[slotIndex] = null
    patchComposition({ titulaires })
  }

  const changerNumeroRemplacantCompo = (idx, numero) => {
    patchComposition({ remplacants: (ficheCourante.remplacants || []).map((j, i) => (i === idx ? { ...j, numero } : j)) })
  }

  const retirerRemplacantCompo = (idx) => {
    patchComposition({ remplacants: (ficheCourante.remplacants || []).filter((_, i) => i !== idx) })
  }

  // Déplacement manuel d'une photo sur le terrain (glisser-déposer) : position
  // x/y en pourcentage stockée sur le titulaire lui-même, à côté de ses autres
  // champs (joueur_id, numero...) — pas de colonne dédiée, le tableau
  // titulaires est déjà un JSONB libre.
  const deplacerTitulaireCompo = (slotIndex, pos) => {
    const titulaires = [...(ficheCourante.titulaires || [])]
    const joueur = titulaires[slotIndex]
    if (!joueur) return
    titulaires[slotIndex] = { ...joueur, pos }
    patchComposition({ titulaires })
  }

  // ─── Styles ────────────────────────────────────────────────────────────
  const card = { ...styleCarte(colors), padding: '20px' }
  const label = { ...styleEtiquette(colors), display: 'block', marginBottom: '6px' }
  const inp = styleChamp(colors)
  const txa = { ...inp, minHeight: '75px', resize: 'vertical', lineHeight: 1.6 }
  const btnG = styleBoutonPrincipal(colors)
  const btnO = styleBoutonSecondaire(colors)
  const styleTitreEcranLocal = { fontFamily: police.titre, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.01em', margin: 0, color: colors.text.primary }
  const numInp = { ...inp, width: '70px' }
  const sectionTitle = (num, _couleur, txt) => (
    <p style={{ margin: '0 0 14px', fontFamily: police.titre, fontWeight: 700, fontSize: '18px', textTransform: 'uppercase', letterSpacing: '0.01em', color: colors.text.primary, borderLeft: `${forme.lisere} solid ${couleurDuClub(colors)}`, paddingLeft: '10px' }}>
      <span style={{ color: colors.text.dim, marginRight: '8px', fontVariantNumeric: 'tabular-nums' }}>{num}</span>{txt}
    </p>
  )

  if (tableMissing) {
    return (
      <div style={{ background: '#1a1a00', border: '1px solid #f59e0b40', borderRadius: '12px', padding: 24 }}>
        <div style={{ color: '#f59e0b', fontWeight: 700 }}><TriangleAlert size={18} aria-hidden="true" style={{ verticalAlign: '-3px', marginRight: '6px' }} />La table <code>causeries</code> n'existe pas encore en base (ou vient d'être recréée avec un nouveau format).</div>
        <div style={{ color: colors.text.faint, fontSize: 14, marginTop: 4 }}>Exécute supabase_causeries.sql dans l'éditeur SQL Supabase.</div>
      </div>
    )
  }

  // ─── VUE LISTE ─────────────────────────────────────────────────────────
  // ─── VUE LISTE ──────────────────────────────────────────────────────────
  // V3 : même langage que Résultats/Calendrier — prochains matchs puis
  // matchs passés, pavé date, écussons, étiquettes texte (plus d'emojis),
  // prochaine fiche mise en avant. Le formulaire et la vue vestiaire ne changent pas.
  if (vue === 'liste') {
    const aujourdhuiIso = new Date().toISOString().slice(0, 10)
    const aVenir = fiches.filter(f => !f.date_match || f.date_match >= aujourdhuiIso).sort((a, b) => (a.date_match || '9999').localeCompare(b.date_match || '9999'))
    const passees = fiches.filter(f => f.date_match && f.date_match < aujourdhuiIso).sort((a, b) => b.date_match.localeCompare(a.date_match))
    const prochaineId = aVenir.find(f => f.date_match)?.id
    const COULEURS_TYPE = { championnat: colors.accent.info, coupe: colors.accent.amber, amical: colors.accent.orange, tournoi: colors.accent.purpleLight }
    const etiquette = (texte, couleur) => <EtiquetteStatut couleur={couleur}>{texte}</EtiquetteStatut>

    const carte = (f) => {
      const vedette = f.id === prochaineId
      const date = f.date_match ? new Date(f.date_match + 'T12:00:00') : null
      const typeLabel = TYPE_MATCH.find(t => t.val === f.type_match)?.label
      const meteoLabel = METEO_OPTIONS.find(m => m.val === f.meteo)?.label
      return (
        <div key={f.id} onClick={() => ouvrirFiche(f)} role="button" tabIndex={0} className={CLASSE_CLIQUABLE}
          onKeyDown={e => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); ouvrirFiche(f) } }}
          style={{
            ...(vedette ? styleCarteLiseree(colors) : styleCarte(colors)),
            cursor: 'pointer', display: 'grid', gridTemplateColumns: 'auto minmax(0,1fr) auto', alignItems: 'center', gap: '16px',
            padding: '14px 16px', paddingLeft: vedette ? '19px' : '16px',
          }}>
          {/* Pavé date */}
          <div style={{ width: '58px', textAlign: 'center', border: `1px solid ${couleurCraie(colors)}`, borderRadius: forme.rayonPastille, overflow: 'hidden' }}>
            {date ? (
              <>
                <p style={{ ...styleEtiquette(colors), margin: 0, padding: '3px 0', fontSize: '10px', color: vedette ? texteSur(couleurDuClub(colors)) : colors.text.dim, background: vedette ? couleurDuClub(colors) : colors.background.raised }}>{date.toLocaleDateString('fr-FR', { weekday: 'short' }).replace('.', '')}</p>
                <p style={{ ...styleChiffreHeros(colors, 26), margin: 0, padding: '5px 0 0' }}>{date.getDate()}</p>
                <p style={{ ...styleEtiquette(colors), margin: 0, padding: '2px 0 5px', fontSize: '10px' }}>{date.toLocaleDateString('fr-FR', { month: 'short' }).replace('.', '')}</p>
              </>
            ) : (
              <p style={{ ...styleEtiquette(colors), margin: 0, padding: '12px 4px', fontSize: '10px', lineHeight: 1.3 }}>Date à définir</p>
            )}
          </div>

          {/* Affiche, étiquettes, préparation */}
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
              <EcussonClub nom={nomClub || equipeNom || 'Nous'} logo={logoClub} taille={32} />
              <span style={{ ...styleEtiquette(colors), fontSize: '12px' }}>vs</span>
              <EcussonClub nom={f.adversaire} logo={logoAdversaire(f.adversaire)} taille={32} />
              <span style={{ fontFamily: police.titre, fontWeight: 700, fontSize: '20px', textTransform: 'uppercase', color: colors.text.primary, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}>{f.adversaire || 'Adversaire'}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', marginTop: '8px' }}>
              {typeLabel && etiquette(typeLabel, COULEURS_TYPE[f.type_match] || colors.text.secondary)}
              {etiquette(f.domicile_exterieur === 'domicile' ? 'Domicile' : 'Extérieur', f.domicile_exterieur === 'domicile' ? couleurDuClub(colors) : colors.text.dim)}
              {f.heure_match && <span style={{ fontFamily: police.titre, fontSize: '15px', fontWeight: 700, color: colors.text.secondary, fontVariantNumeric: 'tabular-nums' }}>{String(f.heure_match).slice(0, 5)}</span>}
              {(meteoLabel || f.temperature != null) && (
                <span style={{ fontSize: '12px', color: colors.text.dim }}>{[meteoLabel, f.temperature != null && f.temperature !== '' ? `${f.temperature}°C` : null].filter(Boolean).join(' · ')}</span>
              )}
            </div>
          </div>

          {/* Classement + menu */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            {f.notre_classement && f.adversaire_classement && (
              <div style={{ textAlign: 'center' }}>
                <p style={{ ...styleChiffreHeros(colors, 24), margin: 0 }}>
                  <span>{f.notre_classement}<sup style={{ fontSize: '10px' }}>e</sup></span>
                  <span style={{ fontFamily: police.texte, color: colors.text.dim, fontSize: '12px', fontWeight: 600 }}> vs </span>
                  <span>{f.adversaire_classement}<sup style={{ fontSize: '10px' }}>e</sup></span>
                </p>
                <p style={{ ...styleEtiquette(colors), margin: 0, fontSize: '10px' }}>Classement</p>
              </div>
            )}
            <div style={{ position: 'relative' }}>
              <button
                onClick={e => { e.stopPropagation(); setMenuOuvert(menuOuvert === f.id ? null : f.id) }}
                aria-label="Plus d'actions" aria-haspopup="menu" aria-expanded={menuOuvert === f.id}
                style={{ ...styleBoutonSecondaire(colors), width: '40px', padding: 0, fontSize: '18px', lineHeight: 1 }} className={CLASSE_BOUTON_SECONDAIRE}
              >⋯</button>
              {menuOuvert === f.id && (
                <>
                  <div onClick={e => { e.stopPropagation(); setMenuOuvert(null) }} style={{ position: 'fixed', inset: 0, zIndex: 10 }} />
                  <div onClick={e => e.stopPropagation()} style={{ position: 'absolute', top: '40px', right: 0, background: colors.background.surfaceAlt, border: `1px solid ${colors.border.default}`, borderRadius: '10px', overflow: 'hidden', zIndex: 11, minWidth: '150px', boxShadow: '0 8px 24px rgba(0,0,0,0.4)' }}>
                    <button onClick={() => { setMenuOuvert(null); editer(f) }} style={{ display: 'block', width: '100%', textAlign: 'left', background: 'none', border: 'none', color: colors.text.secondary, fontSize: '13px', padding: '10px 14px', cursor: 'pointer', fontFamily: 'Barlow, sans-serif' }}>Modifier</button>
                    <button onClick={() => { setMenuOuvert(null); dupliquer(f) }} style={{ display: 'block', width: '100%', textAlign: 'left', background: 'none', border: 'none', color: colors.text.secondary, fontSize: '13px', padding: '10px 14px', cursor: 'pointer', fontFamily: 'Barlow, sans-serif', borderTop: `1px solid ${colors.border.faint}` }}>Dupliquer</button>
                    <button onClick={() => { setMenuOuvert(null); supprimer(f.id) }} style={{ display: 'block', width: '100%', textAlign: 'left', background: 'none', border: 'none', color: colors.accent.red, fontSize: '13px', padding: '10px 14px', cursor: 'pointer', fontFamily: 'Barlow, sans-serif', borderTop: `1px solid ${colors.border.faint}` }}>Supprimer</button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )
    }

    const section = (titre, liste) => liste.length > 0 && (
      <div>
        <p style={{ ...styleEtiquette(colors), margin: '0 0 10px' }}>{titre} <span style={{ color: colors.text.dim }}>· {liste.length}</span></p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>{liste.map(carte)}</div>
      </div>
    )

    return (
      <div style={{ maxWidth: '1100px' }}>
        <TitreEcran titre="Causerie avant match" sousTitre="Fiches de préparation visuelles à afficher dans le vestiaire"
          actions={<button type="button" onClick={() => { setForm(formVide()); setFicheCourante(null); setVue('form') }} className={CLASSE_BOUTON} style={btnG}><Icone icone={Plus} /> Nouvelle fiche</button>} />

        {fiches.length === 0 ? (
          <div style={{ ...card, textAlign: 'center', padding: '48px 24px' }}>
            <p style={{ color: colors.text.primary, fontSize: '15px', fontWeight: 700, margin: '0 0 6px' }}>Aucune fiche pour l'instant</p>
            <p style={{ color: colors.text.dim, fontSize: '13px', margin: 0 }}>Crée ta première préparation de match : objectifs, clés du match, coups de pied arrêtés, message du coach.</p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            {section('Prochains matchs', aVenir)}
            {section('Matchs passés', passees)}
          </div>
        )}
      </div>
    )
  }

  // ─── VUE FORMULAIRE ────────────────────────────────────────────────────
  if (vue === 'form') return (
    <div style={{ maxWidth: '1100px', margin: '0 auto' }}>
      <div style={{ ...card, display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap', marginBottom: '16px', borderLeft: `${forme.lisere} solid ${couleurDuClub(colors)}` }}>
        <button type="button" onClick={() => setVue('liste')} className={CLASSE_BOUTON_SECONDAIRE} style={btnO}><Icone icone={ChevronLeft} /> Retour</button>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: '1 1 260px', minWidth: 0 }}>
          <EcussonClub nom={nomClub || equipeNom || 'Nous'} logo={logoClub} taille={48} />
          <span style={{ ...styleEtiquette(colors), fontSize: '12px' }}>vs</span>
          <EcussonClub nom={form.adversaire} logo={logoAdversaire(form.adversaire)} taille={48} />
          <div style={{ minWidth: 0 }}>
            <h2 style={{ ...styleTitreEcranLocal, fontSize: '24px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {form.adversaire.trim() ? `${nomClub || equipeNom || 'Nous'} vs ${form.adversaire.trim()}` : (ficheCourante ? 'Modifier la fiche' : 'Nouvelle fiche de match')}
            </h2>
            <p style={{ margin: '2px 0 0', fontSize: '13px', color: colors.text.secondary }}>
              {[
                form.date_match ? new Date(form.date_match + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }) : null,
                form.heure_match ? String(form.heure_match).slice(0, 5) : null,
                form.domicile_exterieur === 'domicile' ? 'Domicile' : 'Extérieur',
              ].filter(Boolean).join(' · ')}
            </p>
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(460px, 100%), 1fr))', gap: '14px', alignItems: 'start' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', minWidth: 0 }}>
        <div style={card}>
          {sectionTitle('01', '#4ade80', 'Contexte du match')}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px', marginBottom: '14px' }}>
            <div>
              <label style={label}>Adversaire *</label>
              <input className={CLASSE_CHAMP} style={inp} placeholder="AS Monaco U17…" value={form.adversaire} onChange={e => set('adversaire', e.target.value)} />
            </div>
            <div>
              <label style={label}>Type de match</label>
              <select className={CLASSE_CHAMP} style={inp} value={form.type_match} onChange={e => set('type_match', e.target.value)}>
                {TYPE_MATCH.map(t => <option key={t.val} value={t.val}>{t.label}</option>)}
              </select>
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '14px', marginBottom: '14px' }}>
            <div>
              <label style={label}>Date du match</label>
              <input type="date" className={CLASSE_CHAMP} style={inp} value={form.date_match} onChange={e => set('date_match', e.target.value)} />
            </div>
            <div>
              <label style={label}>Heure</label>
              <input type="time" className={CLASSE_CHAMP} style={inp} value={form.heure_match} onChange={e => set('heure_match', e.target.value)} />
            </div>
            <div>
              <label style={label} id="lbl-lieu-match">Lieu</label>
              <div role="radiogroup" aria-labelledby="lbl-lieu-match" style={{ display: 'flex', gap: '4px', padding: '3px', borderRadius: '10px', background: colors.background.sunken, border: `1px solid ${colors.border.strong}`, minHeight: '40px', boxSizing: 'border-box' }}>
                {[['domicile', 'Domicile'], ['exterieur', 'Extérieur']].map(([val, lib]) => {
                  const actif = form.domicile_exterieur === val
                  return (
                    <button key={val} type="button" role="radio" aria-checked={actif} onClick={() => set('domicile_exterieur', val)}
                      style={{ flex: 1, border: 'none', borderRadius: '8px', cursor: 'pointer', fontFamily: 'inherit', fontSize: '14px', fontWeight: 700, background: actif ? colors.accent.brand : 'transparent', color: actif ? colors.accent.onBrand : colors.text.secondary }}>{lib}</button>
                  )
                })}
              </div>
            </div>
          </div>
          <div style={{ marginBottom: '14px' }}>
            <label style={label}>Match aller : résultat</label>
            <input className={CLASSE_CHAMP} style={inp} placeholder="Victoire 2-1, Défaite 0-3…" value={form.match_aller_resultat} onChange={e => set('match_aller_resultat', e.target.value)} />
          </div>
          <div>
            <label style={label}>Objectifs du match</label>
            <textarea className={CLASSE_CHAMP} style={txa} placeholder="Gagner pour rester dans le top 5, tester le nouveau système…" value={form.objectifs} onChange={e => set('objectifs', e.target.value)} />
          </div>
        </div>

        <div style={card}>
          {sectionTitle('03', '#fbbf24', 'Terrain & météo')}
          <label style={label}>Type de terrain</label>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '12px' }}>
            {TERRAIN_OPTIONS.map(t => {
              const actif = form.terrain_type === t.val
              return (
                <button key={t.val} type="button" aria-pressed={actif} className={CLASSE_BOUTON_SECONDAIRE}
                  onClick={() => set('terrain_type', actif ? '' : t.val)}
                  style={{
                    ...styleBoutonSecondaire(colors),
                    background: actif ? colors.accent.brand : 'transparent',
                    borderColor: actif ? colors.accent.brand : colors.border.strong,
                    color: actif ? colors.accent.onBrand : colors.text.primary,
                  }}>
                  {t.label}
                </button>
              )
            })}
          </div>
          <div style={{ marginBottom: '16px' }}>
            <label style={label}>Précision sur le terrain (facultatif)</label>
            <input className={CLASSE_CHAMP} style={inp} placeholder="Terrain étroit, pelouse irrégulière, vestiaires loin…" value={form.terrain_precision} onChange={e => set('terrain_precision', e.target.value)} />
          </div>
          <label style={label}>Météo</label>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '12px' }}>
            {METEO_OPTIONS.map(m => (
              <button key={m.val} onClick={() => set('meteo', m.val)}
                type="button" aria-pressed={form.meteo === m.val} className={CLASSE_BOUTON_SECONDAIRE}
                style={{
                  ...styleBoutonSecondaire(colors),
                  background: form.meteo === m.val ? colors.accent.brand : 'transparent',
                  borderColor: form.meteo === m.val ? colors.accent.brand : colors.border.strong,
                  color: form.meteo === m.val ? colors.accent.onBrand : colors.text.primary,
                }}>
                <Icone icone={m.icon} taille={16} /> {m.label}
              </button>
            ))}
          </div>
          <div style={{ maxWidth: '160px' }}>
            <label style={label}>Température (°C)</label>
            <input type="number" className={CLASSE_CHAMP} style={inp} placeholder="18" value={form.temperature} onChange={e => set('temperature', e.target.value)} />
          </div>
        </div>

          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', minWidth: 0 }}>
        <div style={card}>
          {sectionTitle('02', '#60a5fa', 'Classements & statistiques')}
          <ClassementPouleSaisie
            valeur={form.classement_poule}
            onChange={cl => set('classement_poule', cl)}
            nomNous={equipeNom}
            nomAdversaire={form.adversaire}
            champsActuels={form}
            onChampsAuto={champs => setForm(p => ({ ...p, ...champs }))}
            userId={userId}
            equipeActiveId={equipeActiveId}
            ficheId={ficheCourante?.id}
            colors={colors}
            label={label}
            inp={inp}
            couleurNous={/^#[0-9a-f]{6}$/i.test(couleurClub || '') ? couleurClub : '#4ade80'}
          />
        </div>

          </div>
        </div>

        <SectionRepliable num="03 bis" titre="Dernière confrontation" resume={resumeCompte(nbListe(form.dc_axes_forts) + nbListe(form.dc_axes_faibles), 'point', 'points') || ((form.dc_date || String(form.dc_score_nous ?? '') !== '' || String(form.dc_score_eux ?? '') !== '') ? 'Match renseigné' : '')}>
          <p style={{ margin: '0 0 12px', color: colors.text.dim, fontSize: '12px' }}>Facultatif. Le dernier match contre cette équipe et ce qu'il en reste : leurs points forts et leurs failles.</p>
          <button type="button" onClick={reprendreDernierRapport} disabled={dcRecherche} className={CLASSE_BOUTON_SECONDAIRE} style={{ ...styleBoutonSecondaire(colors), marginBottom: '8px', opacity: dcRecherche ? 0.6 : 1 }}>
            {dcRecherche ? 'Recherche…' : 'Reprendre le dernier rapport contre cette équipe'}
          </button>
          {dcMessage && <p role="status" style={{ margin: '0 0 12px', color: colors.text.secondary, fontSize: '13px', lineHeight: 1.5 }}>{dcMessage}</p>}
          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'flex-end', margin: '8px 0 16px' }}>
            <div><label style={label}>Date</label><input type="date" className={CLASSE_CHAMP} style={{ ...inp, width: '170px' }} value={form.dc_date} onChange={e => set('dc_date', e.target.value)} /></div>
            <div><label style={label}>{equipeNom || 'Nous'}</label><input type="number" min="0" className={CLASSE_CHAMP} style={numInp} placeholder="2" value={form.dc_score_nous} onChange={e => set('dc_score_nous', e.target.value)} /></div>
            <div><label style={label}>{form.adversaire || 'Adversaire'}</label><input type="number" min="0" className={CLASSE_CHAMP} style={numInp} placeholder="1" value={form.dc_score_eux} onChange={e => set('dc_score_eux', e.target.value)} /></div>
            <div>
              <label style={label}>Lieu</label>
              <div style={{ display: 'flex', gap: '6px' }}>
                {[{ val: 'domicile', label: 'Domicile' }, { val: 'exterieur', label: 'Extérieur' }].map(o => {
                  const actif = form.dc_domicile === o.val
                  return (
                    <button key={o.val} type="button" aria-pressed={actif} className={CLASSE_BOUTON_SECONDAIRE}
                      onClick={() => set('dc_domicile', actif ? '' : o.val)}
                      style={{ ...styleBoutonSecondaire(colors), background: actif ? colors.accent.brand : 'transparent', borderColor: actif ? colors.accent.brand : colors.border.strong, color: actif ? colors.accent.onBrand : colors.text.primary }}>
                      {o.label}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
          <label style={label}>Axes forts de l'adversaire</label>
          <ListeChamp valeurs={form.dc_axes_forts} onChange={(i, v) => setLigne('dc_axes_forts', i, v)} onAjouter={() => ajouterLigne('dc_axes_forts')} onSupprimer={i => supprimerLigne('dc_axes_forts', i)} inputStyle={inp} placeholder="Ex: Pressing haut, vitesse des ailiers…" />
          <label style={{ ...label, marginTop: '16px' }}>Axes faibles de l'adversaire</label>
          <ListeChamp valeurs={form.dc_axes_faibles} onChange={(i, v) => setLigne('dc_axes_faibles', i, v)} onAjouter={() => ajouterLigne('dc_axes_faibles')} onSupprimer={i => supprimerLigne('dc_axes_faibles', i)} inputStyle={inp} placeholder="Ex: Fragiles sur les ballons dans le dos de la défense…" />
        </SectionRepliable>

        <SectionRepliable num="03 ter" titre="Séquences vidéo" resume={resumeCompte(form.sequences_video.filter(s => s.url.trim()).length, 'séquence', 'séquences')}>
          <p style={{ margin: '0 0 12px', color: colors.text.dim, fontSize: '12px' }}>Facultatif. Jusqu'à 4 liens YouTube ou Veo à montrer aux joueurs. Une vidéo YouTube « non répertoriée » ou un lien Veo s'ouvre, une vidéo privée non. Dans le PDF, chaque séquence devient un QR code à scanner.</p>
          {form.sequences_video.map((sq, i) => {
            const maj = (patch) => set('sequences_video', form.sequences_video.map((x, j) => j === i ? { ...x, ...patch } : x))
            const verdict = sq.url.trim() ? validerLienSequence(sq.url) : null
            return (
              <div key={i} style={{ background: colors.background.base, border: `1px solid ${colors.border.subtle}`, borderRadius: '12px', padding: '14px', marginBottom: '10px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <input className={CLASSE_CHAMP} style={{ ...inp, flex: 1 }} placeholder={`Titre de la séquence ${i + 1} (ex: Leur corner côté gauche)`} maxLength={80} value={sq.titre} onChange={e => maj({ titre: e.target.value })} />
                  <button type="button" aria-label={`Supprimer la séquence ${i + 1}`} onClick={() => set('sequences_video', form.sequences_video.filter((_, j) => j !== i))} style={{ background: 'none', border: 'none', color: colors.text.dim, fontSize: '18px', cursor: 'pointer', padding: '0 4px', lineHeight: 1 }}>×</button>
                </div>
                <div style={{ display: 'flex', gap: '6px' }}>
                  {[{ val: 'nous', label: 'Notre équipe' }, { val: 'adversaire', label: 'Adversaire' }].map(o => {
                    const actif = sq.equipe === o.val
                    return (
                      <button key={o.val} type="button" aria-pressed={actif} className={CLASSE_BOUTON_SECONDAIRE} onClick={() => maj({ equipe: o.val })}
                        style={{ ...styleBoutonSecondaire(colors), background: actif ? colors.accent.brand : 'transparent', borderColor: actif ? colors.accent.brand : colors.border.strong, color: actif ? colors.accent.onBrand : colors.text.primary }}>
                        {o.label}
                      </button>
                    )
                  })}
                </div>
                <input className={CLASSE_CHAMP} style={inp} placeholder="Lien YouTube ou Veo (https://…)" inputMode="url" value={sq.url} onChange={e => maj({ url: e.target.value })} />
                {verdict && !verdict.ok && <p role="alert" style={{ margin: 0, color: '#f87171', fontSize: '12px' }}>{MESSAGE_LIEN_SEQUENCE[verdict.raison]}</p>}
                <input className={CLASSE_CHAMP} style={inp} placeholder="Note facultative (ex: regarde le placement du n°9)" maxLength={200} value={sq.note} onChange={e => maj({ note: e.target.value })} />
              </div>
            )
          })}
          {form.sequences_video.length < 4 ? (
            <button type="button" onClick={() => set('sequences_video', [...form.sequences_video, { titre: '', equipe: 'adversaire', url: '', note: '' }])} style={{ background: 'none', border: `1px dashed ${colors.border.faint}`, borderRadius: '8px', color: colors.text.dim, fontSize: '12px', padding: '6px', cursor: 'pointer', width: '100%', fontFamily: 'Barlow, sans-serif' }}>
              + Ajouter une séquence
            </button>
          ) : <p style={{ margin: 0, color: colors.text.dim, fontSize: '12px' }}>4 séquences au maximum.</p>}
        </SectionRepliable>

        <SectionRepliable num="04" titre="Animation avec ballon" resume={resumeCompte(nbListe(form.animation_avec_ballon), 'point', 'points')}>
          <p style={{ margin: '0 0 12px', color: colors.text.dim, fontSize: '12px' }}>Consignes offensives, organisation avec ballon</p>
          <ListePointsSchema titre="AVEC LE BALLON" accent="#818cf8" valeurs={form.animation_avec_ballon} onDeplacer={(i, d) => deplacerLigne('animation_avec_ballon', i, d)} tactipads={tactipadsDispo} onTexte={(i, v) => majPoint('animation_avec_ballon', i, { texte: v })} onTactipad={(i, v) => majPoint('animation_avec_ballon', i, { tactipad_id: v || null })} onAjouter={() => ajouterLigne('animation_avec_ballon')} onSupprimer={i => supprimerLigne('animation_avec_ballon', i)} inputStyle={inp} placeholder="Ex: Jouer derrière leur ligne défensive, exploiter les espaces…" />
        </SectionRepliable>

        <SectionRepliable num="05" titre="Animation sans ballon" resume={resumeCompte(nbListe(form.animation_sans_ballon), 'point', 'points')}>
          <p style={{ margin: '0 0 12px', color: colors.text.dim, fontSize: '12px' }}>Consignes défensives, organisation sans ballon</p>
          <ListePointsSchema titre="SANS LE BALLON" accent="#f97316" valeurs={form.animation_sans_ballon} onDeplacer={(i, d) => deplacerLigne('animation_sans_ballon', i, d)} tactipads={tactipadsDispo} onTexte={(i, v) => majPoint('animation_sans_ballon', i, { texte: v })} onTactipad={(i, v) => majPoint('animation_sans_ballon', i, { tactipad_id: v || null })} onAjouter={() => ajouterLigne('animation_sans_ballon')} onSupprimer={i => supprimerLigne('animation_sans_ballon', i)} inputStyle={inp} placeholder="Ex: Rester compact, presser haut sur leur relance…" />
        </SectionRepliable>

        <SectionRepliable num="06" titre="Transition offensive" resume={resumeCompte(nbListe(form.transitions_off), 'point', 'points')}>
          <p style={{ margin: '0 0 12px', color: colors.text.dim, fontSize: '12px' }}>Ce qu'on fait dès la récupération du ballon</p>
          <ListePointsSchema titre="TRANSITION OFFENSIVE" accent="#2dd4bf" valeurs={form.transitions_off} onDeplacer={(i, d) => deplacerLigne('transitions_off', i, d)} tactipads={tactipadsDispo} onTexte={(i, v) => majPoint('transitions_off', i, { texte: v })} onTactipad={(i, v) => majPoint('transitions_off', i, { tactipad_id: v || null })} onAjouter={() => ajouterLigne('transitions_off')} onSupprimer={i => supprimerLigne('transitions_off', i)} inputStyle={inp} placeholder="Ex: Jouer vite vers l'avant dans les 5 secondes…" />
        </SectionRepliable>

        <SectionRepliable num="06 bis" titre="Transition défensive" resume={resumeCompte(nbListe(form.transitions_def), 'point', 'points')}>
          <p style={{ margin: '0 0 12px', color: colors.text.dim, fontSize: '12px' }}>Ce qu'on fait dès la perte du ballon</p>
          <ListePointsSchema titre="TRANSITION DÉFENSIVE" accent="#fb7185" valeurs={form.transitions_def} onDeplacer={(i, d) => deplacerLigne('transitions_def', i, d)} tactipads={tactipadsDispo} onTexte={(i, v) => majPoint('transitions_def', i, { texte: v })} onTactipad={(i, v) => majPoint('transitions_def', i, { tactipad_id: v || null })} onAjouter={() => ajouterLigne('transitions_def')} onSupprimer={i => supprimerLigne('transitions_def', i)} inputStyle={inp} placeholder="Ex: Contre-presser 5 secondes après la perte…" />
        </SectionRepliable>

        <SectionRepliable num="07" titre="Coups de pied arrêtés" resume={resumeCompte(nbListe(form.cpa_offensifs) + nbListe(form.cpa_defensifs) + nbListe(form.tireurs) + [...form.schemas_cpa_offensif, ...form.schemas_cpa_defensif].filter(schemaRempli).length, 'élément', 'éléments')}>

          <div style={{ marginBottom: '24px' }}>
            <p style={{ ...label, marginBottom: '10px' }}>Offensifs : corners, coups francs, penalties</p>
            <div style={{ marginBottom: '12px' }}>
              <ListeChamp valeurs={form.cpa_offensifs} onChange={(i, v) => setLigne('cpa_offensifs', i, v)} onAjouter={() => ajouterLigne('cpa_offensifs')} onSupprimer={i => supprimerLigne('cpa_offensifs', i)} inputStyle={inp} placeholder="Ex: Corner entrant côté droit, n°9 au 1er poteau…" />
            </div>
            <p style={{ margin: '0 0 10px', color: colors.text.dim, fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Schémas CPA offensifs</p>
            {form.schemas_cpa_offensif.map((board, i) => (
              <div key={i} style={{ background: colors.background.base, border: `1px solid ${colors.border.subtle}`, borderRadius: '12px', padding: '14px', marginBottom: '10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                  <input value={board.nom || ''} onChange={e => majSchemaCpa('schemas_cpa_offensif', i, { ...board, nom: e.target.value })}
                    placeholder={`Nom du schéma ${i + 1} (ex: Corner droit)`} className={CLASSE_CHAMP} style={{ ...inp, flex: 1 }} />
                  {form.schemas_cpa_offensif.length > 1 && (
                    <button onClick={() => supprimerSchemaCpa('schemas_cpa_offensif', i)} style={{ background: 'none', border: 'none', color: colors.text.dim, fontSize: '18px', cursor: 'pointer', padding: '0 4px', lineHeight: 1 }}>×</button>
                  )}
                </div>
                <p style={{ margin: '0 0 6px', color: colors.text.dim, fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  {form.schemas_cpa_offensif.length > 1 ? `CPA offensif ${i + 1}` : 'CPA offensif'}
                </p>
                <TacticalBoard data={board} onChange={val => majSchemaCpa('schemas_cpa_offensif', i, { ...board, etapes: val.etapes })} userId={userId} typeSchema="offensif" />
              </div>
            ))}
            <button onClick={() => ajouterSchemaCpa('schemas_cpa_offensif')} style={{ background: 'none', border: `1px dashed ${colors.border.faint}`, borderRadius: '8px', color: colors.text.dim, fontSize: '12px', padding: '6px', cursor: 'pointer', width: '100%', fontFamily: 'Barlow, sans-serif' }}>
              + Nouveau schéma offensif
            </button>
          </div>

          <div style={{ marginBottom: '24px' }}>
            <p style={{ ...label, marginBottom: '10px' }}>Défensifs</p>
            <div style={{ marginBottom: '12px' }}>
              <ListeChamp valeurs={form.cpa_defensifs} onChange={(i, v) => setLigne('cpa_defensifs', i, v)} onAjouter={() => ajouterLigne('cpa_defensifs')} onSupprimer={i => supprimerLigne('cpa_defensifs', i)} inputStyle={inp} placeholder="Ex: Zone sur corner, le n°5 sur le 2ème poteau…" />
            </div>
            <p style={{ margin: '0 0 10px', color: colors.text.dim, fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Schémas CPA défensifs</p>
            {form.schemas_cpa_defensif.map((board, i) => (
              <div key={i} style={{ background: colors.background.base, border: `1px solid ${colors.border.subtle}`, borderRadius: '12px', padding: '14px', marginBottom: '10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                  <input value={board.nom || ''} onChange={e => majSchemaCpa('schemas_cpa_defensif', i, { ...board, nom: e.target.value })}
                    placeholder={`Nom du schéma ${i + 1} (ex: Zone sur corner)`} className={CLASSE_CHAMP} style={{ ...inp, flex: 1 }} />
                  {form.schemas_cpa_defensif.length > 1 && (
                    <button onClick={() => supprimerSchemaCpa('schemas_cpa_defensif', i)} style={{ background: 'none', border: 'none', color: colors.text.dim, fontSize: '18px', cursor: 'pointer', padding: '0 4px', lineHeight: 1 }}>×</button>
                  )}
                </div>
                <p style={{ margin: '0 0 6px', color: colors.text.dim, fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  {form.schemas_cpa_defensif.length > 1 ? `CPA défensif ${i + 1}` : 'CPA défensif'}
                </p>
                <TacticalBoard data={board} onChange={val => majSchemaCpa('schemas_cpa_defensif', i, { ...board, etapes: val.etapes })} userId={userId} typeSchema="defensif" />
              </div>
            ))}
            <button onClick={() => ajouterSchemaCpa('schemas_cpa_defensif')} style={{ background: 'none', border: `1px dashed ${colors.border.faint}`, borderRadius: '8px', color: colors.text.dim, fontSize: '12px', padding: '6px', cursor: 'pointer', width: '100%', fontFamily: 'Barlow, sans-serif' }}>
              + Nouveau schéma défensif
            </button>
          </div>

          <div>
            <p style={{ ...label, marginBottom: '10px' }}>Tireurs</p>
            <ListeChamp valeurs={form.tireurs} onChange={(i, v) => setLigne('tireurs', i, v)} onAjouter={() => ajouterLigne('tireurs')} onSupprimer={i => supprimerLigne('tireurs', i)} inputStyle={inp} placeholder="Ex: Kevin (penaltys), Mehdi (CFL directs)…" />
          </div>
        </SectionRepliable>

        <SectionRepliable num="08" titre="Nos clés du match" resume={resumeCompte(nbListe(form.cles_du_match), 'clé', 'clés')}>
          <p style={{ margin: '0 0 12px', color: colors.text.dim, fontSize: '12px' }}>Les points à ne pas oublier — l'essentiel à retenir</p>
          <ListeChamp valeurs={form.cles_du_match} onChange={(i, v) => setLigne('cles_du_match', i, v)} onAjouter={() => ajouterLigne('cles_du_match')} onSupprimer={i => supprimerLigne('cles_du_match', i)} inputStyle={inp} placeholder="Ex: Gagner les duels aériens sur coup de pied arrêté…" />
        </SectionRepliable>

        <SectionRepliable num="09" titre="Premières minutes" resume={resumeCompte(nbListe(form.premieres_minutes), 'point', 'points')}>
          <p style={{ margin: '0 0 12px', color: colors.text.dim, fontSize: '12px' }}>Comment on démarre le match</p>
          <ListeChamp valeurs={form.premieres_minutes} onChange={(i, v) => setLigne('premieres_minutes', i, v)} onAjouter={() => ajouterLigne('premieres_minutes')} onSupprimer={i => supprimerLigne('premieres_minutes', i)} inputStyle={inp} placeholder="Ex: Presser haut d'entrée, montrer qu'on est prêts…" />
        </SectionRepliable>

        <SectionRepliable num="10" titre="Message du coach" resume={form.message_coach.trim() ? 'Message rédigé' : ''}>
          <p style={{ margin: '0 0 12px', color: colors.text.dim, fontSize: '12px' }}>Le mot de la fin, celui qu'on garde en tête en rentrant sur le terrain</p>
          <textarea className={CLASSE_CHAMP} style={txa} placeholder="Ex: On a tout ce qu'il faut pour gagner ce match, on y croit du premier au dernier ballon…" value={form.message_coach} onChange={e => set('message_coach', e.target.value)} />
        </SectionRepliable>

        <SectionRepliable num="11" titre="Mouvement tactique" resume={resumeCompte(form.tactipad_ids.length, 'schéma', 'schémas')}>
          <p style={{ margin: '0 0 12px', color: colors.text.dim, fontSize: '12px' }}>
            Mouvements enregistrés dans le Tactipad à montrer à l'équipe pendant la causerie (schémas animés)
          </p>
          {tactipadsDispo.length === 0 ? (
            <p style={{ color: colors.text.dim, fontSize: '13px', fontStyle: 'italic' }}>
              Aucun schéma enregistré pour l'instant — crée-en un dans l'onglet Tactipad.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {tactipadsDispo.map(tp => {
                const selectionne = form.tactipad_ids.includes(tp.id)
                const nbEtapes = tp.schema?.sequences?.length || 1
                return (
                  <label key={tp.id} style={{
                    display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 12px',
                    background: selectionne ? colors.background.raised : colors.background.base, border: `1px solid ${selectionne ? colors.accent.brand : colors.border.faint}`,
                    borderRadius: '8px', cursor: 'pointer',
                  }}>
                    <input type="checkbox" checked={selectionne} onChange={() => toggleTactipad(tp.id)} style={{ accentColor: colors.accent.brand }} />
                    <span style={{ color: colors.text.primary, fontSize: '13px', flex: 1 }}>{tp.nom || 'Sans titre'}</span>
                    <span style={{ color: colors.text.dim, fontSize: '12px', fontWeight: 600 }}>
                      {nbEtapes > 1 ? `Animation · ${nbEtapes} étapes` : 'Schéma statique'}
                    </span>
                  </label>
                )
              })}
            </div>
          )}
        </SectionRepliable>

        <div style={{ position: 'sticky', bottom: 0, zIndex: 20, display: 'flex', gap: '10px', justifyContent: 'flex-end', alignItems: 'center', flexWrap: 'wrap', padding: '12px 0 calc(12px + env(safe-area-inset-bottom))', marginTop: '8px', background: colors.background.base, borderTop: `1px solid ${colors.border.faint}` }}>
          <button onClick={() => setVue('liste')} className={CLASSE_BOUTON_SECONDAIRE} style={btnO}>Annuler</button>
          <button onClick={sauvegarder} disabled={saving} className={CLASSE_BOUTON} style={{ ...btnG, opacity: saving ? 0.6 : 1 }}>
            {saving ? 'Sauvegarde…' : <><Icone icone={Check} /> Enregistrer la fiche</>}
          </button>
        </div>
      </div>
    </div>
  )

  // ─── VUE FICHE (affichage vestiaire) ───────────────────────────────────
  const f = ficheCourante || {}
  const meteoObj = METEO_OPTIONS.find(m => m.val === f.meteo)
  const typeLabel = TYPE_MATCH.find(t => t.val === f.type_match)?.label || ''
  const dateLabel = f.date_match ? new Date(f.date_match + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : ''

  const contenuFiche = (
    <div className="causerie-feuille" style={{ background: colors.background.base, border: `1px solid ${colors.border.faint}`, borderRadius: '20px', overflow: 'hidden', fontFamily: "'Barlow', sans-serif", color: colors.text.primary }}>
      <div style={{ background: themeApp === 'claire' ? 'linear-gradient(135deg, #ecfdf3 0%, #f8fafc 60%)' : 'linear-gradient(135deg, #0f2010 0%, #080808 60%)', borderBottom: `1px solid ${colors.border.faint}`, padding: '28px 32px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '16px' }}>
          <div>
            <div style={{ display: 'flex', gap: '8px', marginBottom: '8px', flexWrap: 'wrap' }}>
              <span style={{ background: 'rgba(74,222,128,0.15)', color: '#4ade80', borderRadius: '20px', padding: '3px 12px', fontSize: '12px', fontWeight: 700 }}>{typeLabel.toUpperCase()}</span>
              <span style={{ background: themeApp === 'claire' ? '#e2e8f0' : 'rgba(255,255,255,0.06)', color: colors.text.faint, borderRadius: '20px', padding: '3px 12px', fontSize: '12px', fontWeight: 600 }}>
                {f.domicile_exterieur === 'domicile' ? 'Domicile' : 'Extérieur'}
              </span>
              {f.match_aller_resultat && (
                <span style={{ background: 'rgba(96,165,250,0.1)', color: '#60a5fa', borderRadius: '20px', padding: '3px 12px', fontSize: '12px', fontWeight: 600 }}>Aller : {f.match_aller_resultat}</span>
              )}
            </div>
            <h1 style={{ margin: 0, color: colors.text.primary, fontSize: '32px', fontWeight: 900, letterSpacing: '-0.5px' }}>
              {equipeNom || 'Nous'} <span style={{ color: '#4ade80' }}>vs</span> {f.adversaire}
            </h1>
            <p style={{ margin: '8px 0 0', color: colors.text.faint, fontSize: '14px' }}>
              {dateLabel}{f.heure_match ? ` à ${f.heure_match.slice(0, 5)}` : ''}
              {meteoObj ? `  ·  ${meteoObj.label}` : ''}
              {f.temperature != null ? ` ${f.temperature}°C` : ''}
            </p>
          </div>
          {(f.notre_classement || f.adversaire_classement) && (
            <div style={{ display: 'flex', gap: '12px' }}>
              {[
                { nom: equipeNom || 'Nous', rang: f.notre_classement, pts: f.notre_points, bp: f.notre_buts_pour, bc: f.notre_buts_contre, color: '#4ade80' },
                { nom: f.adversaire, rang: f.adversaire_classement, pts: f.adversaire_points, bp: f.adversaire_buts_pour, bc: f.adversaire_buts_contre, color: '#f87171' },
              ].map((e, i) => (
                <div key={i} style={{ background: themeApp === 'claire' ? '#ffffff' : 'rgba(255,255,255,0.04)', border: `1px solid ${e.color}${themeApp === 'claire' ? '66' : '22'}`, borderRadius: '12px', padding: '14px 18px', textAlign: 'center', minWidth: '110px' }}>
                  <p style={{ margin: 0, color: e.color, fontWeight: 900, fontSize: '28px', lineHeight: 1 }}>{e.rang ? `${e.rang}e` : '—'}</p>
                  <p style={{ margin: '4px 0 2px', color: colors.text.faint, fontSize: '10px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>{e.nom}</p>
                  <p style={{ margin: 0, color: colors.text.primary, fontSize: '12px', fontWeight: 600 }}>{e.pts != null ? `${e.pts} pts` : ''}</p>
                  {(e.bp != null || e.bc != null) && <p style={{ margin: '2px 0 0', color: colors.text.dim, fontSize: '11px' }}>{e.bp ?? '?'} / {e.bc ?? '?'}</p>}
                </div>
              ))}
            </div>
          )}
        </div>

        {f.objectifs && (
          <div style={{ marginTop: '16px', background: 'rgba(74,222,128,0.06)', border: '1px solid rgba(74,222,128,0.15)', borderRadius: '10px', padding: '12px 16px' }}>
            <p style={{ margin: '0 0 4px', color: colors.text.dim, fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Objectifs</p>
            <p style={{ margin: 0, color: colors.text.secondary, fontSize: '14px', lineHeight: 1.6 }}>{f.objectifs}</p>
          </div>
        )}
      </div>

      <div className="causerie-grille" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', borderBottom: `1px solid ${colors.border.faint}` }}>
        <div style={{ padding: '24px', borderRight: `1px solid ${colors.border.faint}` }}>
          <p style={{ margin: '0 0 14px', color: '#818cf8', fontWeight: 800, fontSize: '12px', textTransform: 'uppercase', letterSpacing: '0.8px' }}>Avec ballon</p>
          {(f.animation_avec_ballon || []).filter(pt => pointTexte(pt).trim()).map((pt, i) => (
            <div key={i} style={{ display: 'flex', gap: '8px', marginBottom: '10px' }}>
              <span style={{ color: '#818cf8', fontWeight: 900, fontSize: '14px', flexShrink: 0, marginTop: '1px' }}>›</span>
              <p style={{ margin: 0, color: colors.text.secondary, fontSize: '13px', lineHeight: 1.6 }}>{pointTexte(pt)}</p>
            </div>
          ))}
          {!(f.animation_avec_ballon || []).filter(pt => pointTexte(pt).trim()).length && <p style={{ color: colors.text.ghost, fontSize: '13px', fontStyle: 'italic' }}>—</p>}
        </div>

        <div style={{ padding: '24px', borderRight: `1px solid ${colors.border.faint}` }}>
          <p style={{ margin: '0 0 14px', color: '#f97316', fontWeight: 800, fontSize: '12px', textTransform: 'uppercase', letterSpacing: '0.8px' }}>Sans ballon</p>
          {(f.animation_sans_ballon || []).filter(pt => pointTexte(pt).trim()).map((pt, i) => (
            <div key={i} style={{ display: 'flex', gap: '8px', marginBottom: '10px' }}>
              <span style={{ color: '#f97316', fontWeight: 900, fontSize: '14px', flexShrink: 0, marginTop: '1px' }}>›</span>
              <p style={{ margin: 0, color: colors.text.secondary, fontSize: '13px', lineHeight: 1.6 }}>{pointTexte(pt)}</p>
            </div>
          ))}
          {!(f.animation_sans_ballon || []).filter(pt => pointTexte(pt).trim()).length && <p style={{ color: colors.text.ghost, fontSize: '13px', fontStyle: 'italic' }}>—</p>}
        </div>

        <div style={{ padding: '24px' }}>
          <p style={{ margin: '0 0 14px', color: '#22d3ee', fontWeight: 800, fontSize: '12px', textTransform: 'uppercase', letterSpacing: '0.8px' }}>Coups de pied arrêtés</p>
          {(f.cpa_offensifs || []).filter(Boolean).length > 0 && (
            <div style={{ marginBottom: '14px' }}>
              <p style={{ margin: '0 0 6px', color: colors.text.dim, fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Offensifs</p>
              {(f.cpa_offensifs || []).filter(Boolean).map((pt, i) => (
                <div key={i} style={{ display: 'flex', gap: '6px', marginBottom: '7px' }}>
                  <span style={{ color: '#4ade80', fontWeight: 900, fontSize: '14px', flexShrink: 0 }}>›</span>
                  <p style={{ margin: 0, color: colors.text.secondary, fontSize: '13px', lineHeight: 1.5 }}>{pt}</p>
                </div>
              ))}
            </div>
          )}
          {(f.schemas_cpa_offensif || []).filter(boardEstRempli).map((board, i) => (
            <div key={i} style={{ marginBottom: '14px' }}>
              <p style={{ margin: '0 0 6px', color: colors.text.dim, fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>{board.nom?.trim() || `Schéma offensif ${i + 1}`}</p>
              <TacticalBoard data={board} onChange={() => {}} readOnly />
            </div>
          ))}
          {(f.cpa_defensifs || []).filter(Boolean).length > 0 && (
            <div style={{ marginBottom: '14px' }}>
              <p style={{ margin: '0 0 6px', color: colors.text.dim, fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Défensifs</p>
              {(f.cpa_defensifs || []).filter(Boolean).map((pt, i) => (
                <div key={i} style={{ display: 'flex', gap: '6px', marginBottom: '7px' }}>
                  <span style={{ color: '#f87171', fontWeight: 900, fontSize: '14px', flexShrink: 0 }}>›</span>
                  <p style={{ margin: 0, color: colors.text.secondary, fontSize: '13px', lineHeight: 1.5 }}>{pt}</p>
                </div>
              ))}
            </div>
          )}
          {(f.schemas_cpa_defensif || []).filter(boardEstRempli).map((board, i) => (
            <div key={i} style={{ marginBottom: '14px' }}>
              <p style={{ margin: '0 0 6px', color: colors.text.dim, fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>{board.nom?.trim() || `Schéma défensif ${i + 1}`}</p>
              <TacticalBoard data={board} onChange={() => {}} readOnly />
            </div>
          ))}
          {(f.tireurs || []).filter(Boolean).length > 0 && (
            <div>
              <p style={{ margin: '0 0 6px', color: '#fbbf24', fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Tireurs</p>
              {(f.tireurs || []).filter(Boolean).map((t, i) => (
                <div key={i} style={{ display: 'flex', gap: '6px', marginBottom: '7px' }}>
                  <span style={{ color: '#fbbf24', fontWeight: 900, fontSize: '14px', flexShrink: 0 }}>›</span>
                  <p style={{ margin: 0, color: colors.text.secondary, fontSize: '13px', lineHeight: 1.5 }}>{t}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {(pointsTransition(f.transitions, 'off').concat(pointsTransition(f.transitions, 'def')).filter(pt => pointTexte(pt).trim()).length > 0 || (f.cles_du_match || []).filter(Boolean).length > 0 || (f.premieres_minutes || []).filter(Boolean).length > 0) && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', borderBottom: `1px solid ${colors.border.faint}` }}>
          <div style={{ padding: '24px', borderRight: `1px solid ${colors.border.faint}` }}>
            <p style={{ margin: '0 0 14px', color: '#2dd4bf', fontWeight: 800, fontSize: '12px', textTransform: 'uppercase', letterSpacing: '0.8px' }}>Transitions</p>
            {[...pointsTransition(f.transitions, 'off').map(t => ['Off.', t]), ...pointsTransition(f.transitions, 'def').map(t => ['Déf.', t])].filter(([, pt]) => pointTexte(pt).trim()).map(([lib, pt], i) => (
              <div key={i} style={{ display: 'flex', gap: '8px', marginBottom: '10px' }}>
                <span style={{ color: '#2dd4bf', fontWeight: 900, fontSize: '14px', flexShrink: 0, marginTop: '1px' }}>›</span>
                <p style={{ margin: 0, color: colors.text.secondary, fontSize: '13px', lineHeight: 1.6 }}><strong>{lib}</strong> {pointTexte(pt)}</p>
              </div>
            ))}
            {!pointsTransition(f.transitions, 'off').concat(pointsTransition(f.transitions, 'def')).filter(pt => pointTexte(pt).trim()).length && <p style={{ color: colors.text.ghost, fontSize: '13px', fontStyle: 'italic' }}>—</p>}
          </div>
          <div style={{ padding: '24px', borderRight: `1px solid ${colors.border.faint}` }}>
            <p style={{ margin: '0 0 14px', color: '#fbbf24', fontWeight: 800, fontSize: '12px', textTransform: 'uppercase', letterSpacing: '0.8px' }}>Nos clés du match</p>
            {(f.cles_du_match || []).filter(Boolean).map((pt, i) => (
              <div key={i} style={{ display: 'flex', gap: '8px', marginBottom: '10px' }}>
                <span style={{ color: '#fbbf24', fontWeight: 900, fontSize: '14px', flexShrink: 0, marginTop: '1px' }}>›</span>
                <p style={{ margin: 0, color: colors.text.secondary, fontSize: '13px', lineHeight: 1.6 }}>{pt}</p>
              </div>
            ))}
            {!(f.cles_du_match || []).filter(Boolean).length && <p style={{ color: colors.text.ghost, fontSize: '13px', fontStyle: 'italic' }}>—</p>}
          </div>
          <div style={{ padding: '24px' }}>
            <p style={{ margin: '0 0 14px', color: '#60a5fa', fontWeight: 800, fontSize: '12px', textTransform: 'uppercase', letterSpacing: '0.8px' }}>Premières minutes</p>
            {(f.premieres_minutes || []).filter(Boolean).map((pt, i) => (
              <div key={i} style={{ display: 'flex', gap: '8px', marginBottom: '10px' }}>
                <span style={{ color: '#60a5fa', fontWeight: 900, fontSize: '14px', flexShrink: 0, marginTop: '1px' }}>›</span>
                <p style={{ margin: 0, color: colors.text.secondary, fontSize: '13px', lineHeight: 1.6 }}>{pt}</p>
              </div>
            ))}
            {!(f.premieres_minutes || []).filter(Boolean).length && <p style={{ color: colors.text.ghost, fontSize: '13px', fontStyle: 'italic' }}>—</p>}
          </div>
        </div>
      )}

      {f.message_coach && (
        <div style={{ padding: '28px 32px', borderBottom: `1px solid ${colors.border.faint}`, background: 'rgba(167,139,250,0.04)' }}>
          <p style={{ margin: '0 0 10px', color: '#a78bfa', fontWeight: 800, fontSize: '12px', textTransform: 'uppercase', letterSpacing: '0.8px' }}>Message du coach</p>
          <p style={{ margin: 0, color: colors.text.secondary, fontSize: '16px', lineHeight: 1.7, fontStyle: 'italic' }}>« {f.message_coach} »</p>
        </div>
      )}

      {(f.tactipad_ids || []).length > 0 && (
        <div style={{ padding: '28px 32px', borderBottom: `1px solid ${colors.border.faint}` }}>
          <p style={{ margin: '0 0 16px', color: '#38bdf8', fontWeight: 800, fontSize: '12px', textTransform: 'uppercase', letterSpacing: '0.8px' }}>Mouvement tactique</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {f.tactipad_ids.map(id => {
              const tp = tactipadsDispo.find(t => t.id === id)
              if (!tp) return null
              return (
                <div key={id}>
                  <p style={{ margin: '0 0 8px', color: colors.text.faint, fontSize: '13px', fontWeight: 600 }}>{tp.nom || 'Sans titre'}</p>
                  <TactipadViewer schema={tp.schema} width={Math.min(680, window.innerWidth - 96)} />
                </div>
              )
            })}
          </div>
        </div>
      )}

      <div style={{ padding: '16px 32px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <p style={{ margin: 0, color: colors.text.ghost, fontSize: '12px' }}>Digital Football — Fiche préparée par {equipeNom || "l'équipe"}</p>
        <p style={{ margin: 0, color: colors.text.ghost, fontSize: '12px' }}>{dateLabel}</p>
      </div>
    </div>
  )

  // Données de l'affiche de composition, partagées par le bouton Affiche et la slide Composition.
  const avecAvatar = j => (j ? { ...j, avatar_url: j.avatar_url || avatarsParJoueurId[j.joueur_id] || null } : j)
  const propsAffiche = {
    userId, equipeActiveId, typeMatch: f.type_match || 'championnat',
    formation: f.formation || '4-4-2',
    titulaires: (f.titulaires || []).map(avecAvatar),
    remplacants: (f.remplacants || []).map(avecAvatar),
    affichageNom: f.composition_affichage_nom || 'nom',
    equipeNom, nomClub, logoClub, couleurClub,
    adversaire: f.adversaire, dateMatch: f.date_match, heureMatch: f.heure_match,
  }

  return (
    <div style={{ maxWidth: '900px', margin: '0 auto' }}>
      <div style={{ display: 'flex', gap: '8px', marginBottom: '20px', flexWrap: 'wrap' }}>
        <button type="button" onClick={() => setVue('liste')} className={CLASSE_BOUTON_SECONDAIRE} style={btnO}><Icone icone={ChevronLeft} /> Fiches</button>
        <button onClick={() => editer(f)} className={CLASSE_BOUTON_SECONDAIRE} style={btnO}>Modifier</button>
        <button onClick={async () => { await dupliquer(f); setVue('liste') }} className={CLASSE_BOUTON_SECONDAIRE} style={btnO}>Dupliquer</button>
        <button onClick={() => setPresentationOuverte(true)} disabled={!tactipadsLoaded} className={CLASSE_BOUTON_SECONDAIRE} style={{ ...btnO, opacity: tactipadsLoaded ? 1 : 0.5, cursor: tactipadsLoaded ? 'pointer' : 'default' }}>
          {tactipadsLoaded ? <><Icone icone={MonitorPlay} /> Présenter la causerie</> : 'Chargement…'}
        </button>
        <span style={{ position: 'relative', display: 'inline-block' }}>
          <button onClick={() => setMenuImpression(v => !v)} disabled={!tactipadsLoaded} aria-expanded={menuImpression} className={CLASSE_BOUTON_SECONDAIRE} style={btnO}><Icone icone={Printer} /> Imprimer</button>
          {menuImpression && (
            <div style={{ position: 'absolute', top: '100%', left: 0, marginTop: '6px', zIndex: 20, minWidth: '260px', padding: '6px', background: colors.background.base, border: `1px solid ${colors.border.default}`, borderRadius: '12px', boxShadow: '0 8px 24px rgba(0,0,0,0.25)', display: 'flex', flexDirection: 'column', gap: '4px' }}>
              {[
                { theme: 'claire', titre: 'Papier, fond clair', detail: 'Économise l\'encre, lisible sur feuille' },
                { theme: 'sombre', titre: 'Écran, fond sombre', detail: 'Comme la présentation, pour tablette ou PDF' },
              ].map(o => (
                <button key={o.theme} type="button" onClick={() => { setMenuImpression(false); setExportAuto(o.theme); setPresentationOuverte(true) }}
                  style={{ textAlign: 'left', background: 'none', border: 'none', cursor: 'pointer', padding: '10px 12px', borderRadius: '8px', color: colors.text.primary, fontFamily: 'inherit' }}>
                  <span style={{ display: 'block', fontWeight: 700, fontSize: '14px' }}>{o.titre}</span>
                  <span style={{ display: 'block', fontSize: '12px', color: colors.text.secondary }}>{o.detail}</span>
                </button>
              ))}
            </div>
          )}
        </span>
        <button onClick={() => supprimer(f.id)} className={CLASSE_BOUTON_SECONDAIRE} style={{ ...btnO, color: colors.accent.red, borderColor: colors.accent.red }}>Supprimer</button>
      </div>

      {/* Aperçu à l'écran */}
      {contenuFiche}

      {/* Composition — terrain visuel, propre à cette fiche. Visible par les
          joueurs du groupe (lecture seule) une fois publiée, via
          mes_compositions_publiees() côté DashboardJoueur.jsx. */}
      <div style={{ ...card, marginTop: '20px', padding: '28px 24px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '10px' }}>
          <p style={{ margin: 0, fontWeight: 800, fontSize: '13px', textTransform: 'uppercase', letterSpacing: '0.8px', color: colors.text.primary }}>Composition</p>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button type="button" onClick={() => setAfficheOuverte(true)} disabled={!(f.titulaires || []).some(Boolean)} className={CLASSE_BOUTON_SECONDAIRE} style={{ ...styleBoutonSecondaire(colors), minHeight: '36px', fontSize: '13px' }}>
              Aperçu de l'affiche
            </button>
            <button type="button" onClick={toggleCompositionPubliee} disabled={savingCompo} aria-pressed={!!f.composition_publiee} className={CLASSE_BOUTON_SECONDAIRE} style={{
              ...styleBoutonSecondaire(colors), minHeight: '36px', fontSize: '13px',
              boxShadow: f.composition_publiee ? `inset ${forme.lisere} 0 0 ${colors.accent.success}` : 'none',
            }}>
              {f.composition_publiee ? 'Visible par les joueurs' : 'Masquée aux joueurs'}
            </button>
          </div>
        </div>

        <CompositionTerrain
          formation={f.formation || '4-4-2'}
          titulaires={f.titulaires || []}
          remplacants={f.remplacants || []}
          modeEdit={true}
          titre={f.adversaire ? `${equipeNom || 'Nous'} · vs ${f.adversaire}` : undefined}
          affichageNom={f.composition_affichage_nom || 'nom'}
          onChangerAffichageNom={changerAffichageNomCompo}
          onChangerFormation={changerFormationCompo}
          onAssignerTitulaire={slotIndex => setCompoModal({ type: 'titulaire', slotIndex })}
          onRetirerTitulaire={retirerTitulaireCompo}
          onDeplacerTitulaire={deplacerTitulaireCompo}
          onAjouterRemplacant={() => setCompoModal({ type: 'remplacant' })}
          onRetirerRemplacant={retirerRemplacantCompo}
          onChangerNumeroRemplacant={changerNumeroRemplacantCompo}
        />
      </div>

      {afficheOuverte && (
        <ApercuAffiche onFermer={() => setAfficheOuverte(false)} {...propsAffiche} />
      )}

      {compoModal && (
        <ModalSelectionJoueur
          joueursDispo={joueurs.map(j => (j.joueur_id ? j : { ...j, joueur_id: `effectif:${j.id}` }))}
          dejaUtilises={dejaUtilisesCompo(compoModal.type === 'titulaire' ? f.titulaires?.[compoModal.slotIndex]?.joueur_id : undefined)}
          multiSelect={compoModal.type === 'remplacant'}
          capitaineActuel={compoModal.type === 'titulaire' ? !!f.titulaires?.[compoModal.slotIndex]?.capitaine : false}
          onConfirmer={confirmerSelectionCompo}
          onConfirmerMultiple={confirmerSelectionMultipleCompo}
          onRetirer={compoModal.type === 'titulaire' && f.titulaires?.[compoModal.slotIndex] ? () => { retirerTitulaireCompo(compoModal.slotIndex); setCompoModal(null) } : null}
          onFermer={() => setCompoModal(null)}
        />
      )}

      {/* Copie hors-écran, portée sur document.body, seule visible à l'impression */}
      <FicheCauseriePrint>{contenuFiche}</FicheCauseriePrint>
      <style>{`
        #fiche-causerie-print { display: none; }
        @page causerie-paysage { size: A4 landscape; margin: 5mm; }
        @media print {
          body > *:not(#fiche-causerie-print) { display: none !important; }
          #fiche-causerie-print { display: block !important; page: causerie-paysage; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          /* La fiche occupe toute la hauteur de la feuille (297 x 210 mm moins 5 mm de marge) : pas de blanc en haut ni en bas. */
          #fiche-causerie-print .causerie-feuille { display: flex !important; flex-direction: column; min-height: 199mm; border-radius: 0 !important; border: none !important; }
          #fiche-causerie-print .causerie-grille { flex: 1 1 auto; }
        }
      `}</style>

      {presentationOuverte && <PresentationCauserie exportAuto={exportAuto} f={f} equipeNom={equipeNom} tactipadsDispo={tactipadsDispo} logoClub={logoClub} logoAdversaire={logoAdversaire(f.adversaire)} couleurClub={couleurClub} photoClub={photoClub} afficheProps={propsAffiche} onFermer={() => { setPresentationOuverte(false); setExportAuto(null) }} />}
    </div>
  )
}
