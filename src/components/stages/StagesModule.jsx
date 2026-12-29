import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import { supabase } from '../../supabase'
import { useColors } from '../../lib/theme'
import { police } from '../../tokens'
import { MapPin, Users, ClipboardList, Ticket, FileText, Camera, Briefcase, Copy, Check, ChevronDown, ChevronUp, ExternalLink } from 'lucide-react'
import { styleCarte, styleChamp, styleEtiquette, styleBoutonSecondaire, texteSur } from '../../lib/identite'
import { formatDate, formatPeriode, heure, joursDuStage, CATEGORIES_TACHE, STATUTS_TACHE, nomsEncadrantsTache } from '../../lib/stages'
import StageOffres from './StageOffres'
import StageInscriptions from './StageInscriptions'
import StageOrganisation from './StageOrganisation'
import StageActualites from './StageActualites'
import StageSponsors from './StageSponsors'
import DuplicationJournee, { BoutonDoublons } from './DuplicationJournee'

// Module Stages — étape 1 : création d'un stage, planning journalier, lien
// public (+ QR code). Monté dans le dashboard club et dans le dashboard
// éducateur (éducateur affilié accepté). Les droits réels sont appliqués en
// base (peut_gerer_stages, cf. supabase_stages_etape1.sql) : ce composant ne
// fait qu'afficher ce que Supabase autorise.

const STATUTS = [
  { id: 'brouillon', label: 'Brouillon', aide: 'Visible uniquement par l\'équipe du club. Le lien public ne fonctionne pas encore.' },
  { id: 'ouvert', label: 'Ouvert', aide: 'Publié : la page publique est accessible aux parents et joueurs.' },
  { id: 'complet', label: 'Complet', aide: 'Publié, mais toutes les places sont prises.' },
  { id: 'termine', label: 'Terminé', aide: 'Le stage est passé. La page publique reste consultable.' },
]
const COULEURS_CRENEAU = [
  { label: 'Terrain', valeur: '#4ade80' },
  { label: 'Repas', valeur: '#facc15' },
  { label: 'Transport', valeur: '#60a5fa' },
  { label: 'Détente', valeur: '#c084fc' },
  { label: 'Activité', valeur: '#f97316' },
  { label: 'Nuit', valeur: '#374151' },
]
const STAGE_VIDE = { nom: '', description: '', date_debut: '', date_fin: '', lieu: '', places_max: 20, reglement: '', liste_materiel: '' }

const lienPublicComplet = (stage) => `${window.location.origin}/stage/${stage.lien_public}`

export default function StagesModule({ clubId, accentColor, sousBandeau }) {
  const colors = useColors()
  const accent = accentColor || colors.accent.brand
  const [stages, setStages] = useState([])
  const [chargement, setChargement] = useState(true)
  const [erreur, setErreur] = useState('')
  const [vue, setVue] = useState('liste') // 'liste' | 'creation' | id du stage ouvert
  const [ongletInitial, setOngletInitial] = useState('apercu') // onglet ouvert à l'ouverture d'un stage
  // Bloc « Ce que la page Stages apporte » : déplié par défaut tant qu'il n'y a aucun stage,
  // replié ensuite. Le choix de l'utilisateur est gardé dans localStorage (si disponible).
  const [apportChoix, setApportChoix] = useState(() => {
    try { const v = localStorage.getItem('df-stages-apport'); return v === null ? null : v === '1' } catch { return null }
  })
  const apportOuvert = apportChoix ?? stages.length === 0
  const basculerApport = () => {
    const v = !apportOuvert
    setApportChoix(v)
    try { localStorage.setItem('df-stages-apport', v ? '1' : '0') } catch { /* navigation privée : pas de mémoire */ }
  }

  // Mise en forme : kit d'identité (bloc 10). `accent` ne sert qu'aux remplissages et liserés.
  const st = {
    carte: { ...styleCarte(colors), padding: '1.25rem' },
    label: { ...styleEtiquette(colors), marginBottom: '4px', display: 'block' },
    input: { ...styleChamp(colors) },
    bouton: { ...styleBoutonSecondaire(colors), minHeight: '36px', padding: '0 16px', fontSize: '13px' },
    boutonPlein: { background: accent, color: texteSur(accent), border: '1px solid transparent', padding: '0 20px', minHeight: '40px', borderRadius: '6px', fontSize: '14px', fontWeight: 600, cursor: 'pointer', fontFamily: police.texte },
    boutonDiscret: { background: 'transparent', border: `1px solid ${colors.border.default}`, color: colors.text.secondary, padding: '0 14px', minHeight: '36px', borderRadius: '6px', fontSize: '13px', cursor: 'pointer', fontFamily: police.texte },
    erreur: { color: colors.accent.red, fontSize: '13px', fontWeight: 600, margin: '8px 0 0' },
  }

  useEffect(() => {
    if (!clubId) return
    let annule = false
    supabase.from('stages').select('*').eq('club_id', clubId).order('date_debut', { ascending: false })
      .then(({ data, error }) => {
        if (annule) return
        if (error) setErreur('Impossible de charger les stages : ' + error.message)
        setStages(data || [])
        setChargement(false)
      })
    return () => { annule = true }
  }, [clubId])

  const stageOuvert = stages.find(s => s.id === vue)

  if (vue === 'creation') {
    return (
      <FormulaireStage st={st} colors={colors} titre="Nouveau stage" initial={STAGE_VIDE}
        onAnnuler={() => setVue('liste')}
        onEnregistrer={async (valeurs) => {
          const { data: { user } } = await supabase.auth.getUser()
          const { data, error } = await supabase.from('stages').insert({ ...valeurs, club_id: clubId, created_by: user.id }).select().single()
          if (error) return error.message
          setStages(prev => [data, ...prev])
          setVue(data.id)
          return null
        }} />
    )
  }

  if (stageOuvert) {
    return (
      <DetailStage st={st} colors={colors} accent={accent} stage={stageOuvert} ongletInitial={ongletInitial}
        onRetour={() => setVue('liste')}
        onMisAJour={(maj) => setStages(prev => prev.map(s => s.id === maj.id ? maj : s))}
        onSupprime={(id) => { setStages(prev => prev.filter(s => s.id !== id)); setVue('liste') }}
        onDuplique={(nouveau) => { setStages(prev => [nouveau, ...prev]); setVue(nouveau.id) }} />
    )
  }

  // Premier stage avec une page publique (tout sauf brouillon) : sert au bouton du bandeau.
  const stagePublic = stages.find(s => s.statut !== 'brouillon')

  return (
    <div>
      <BandeauStages accent={accent} onCreer={() => setVue('creation')} lienPublic={stagePublic ? `/stage/${stagePublic.lien_public}?retour=club` : null} />
      {sousBandeau}

      {erreur && <p style={st.erreur}>{erreur}</p>}

      <BlocApport colors={colors} accent={accent} ouvert={apportOuvert} onBasculer={basculerApport} />

      {chargement ? (
        <p style={{ color: colors.text.dim, fontSize: '13px' }}>Chargement…</p>
      ) : stages.length === 0 ? (
        <div style={{ ...st.carte, textAlign: 'center', padding: '3rem' }}>
          <p style={{ color: colors.text.dim, margin: '0 0 12px' }}>Aucun stage pour l'instant.</p>
          <button onClick={() => setVue('creation')} style={st.bouton}>Créer le premier stage</button>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '12px' }}>
          {stages.map(s => (
            <CarteStage key={s.id} stage={s} st={st} colors={colors} accent={accent}
              onOuvrir={() => { setOngletInitial('apercu'); setVue(s.id) }}
              onInscriptions={() => { setOngletInitial('inscriptions'); setVue(s.id) }} />
          ))}
        </div>
      )}
    </div>
  )
}

// Bandeau d'en-tête avec photo. Sur ordinateur : texte à gauche sur un voile rouge foncé,
// photo à droite. Sur téléphone : photo en haut, texte dessous (aucun texte sur la photo).
function BandeauStages({ accent, onCreer, lienPublic }) {
  return (
    <section className="df-stages-bandeau" style={{ marginBottom: '18px', fontFamily: police.texte }}>
      <style>{`
        .df-stages-bandeau { position: relative; height: 240px; border-radius: 12px; overflow: hidden; background: #2a0707; color: #ffffff; }
        .df-stages-bandeau .df-stages-photo { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: right center; }
        .df-stages-bandeau .df-stages-voile { position: absolute; inset: 0; background: linear-gradient(90deg, rgba(42,7,7,0.92) 0%, rgba(42,7,7,0.82) 34%, rgba(42,7,7,0) 58%); }
        .df-stages-bandeau .df-stages-texte { position: absolute; left: 0; top: 0; bottom: 0; width: 42%; padding: 28px; display: flex; flex-direction: column; justify-content: center; gap: 10px; box-sizing: border-box; }
        @media (max-width: 639px) {
          .df-stages-bandeau { height: auto; display: flex; flex-direction: column; }
          .df-stages-bandeau .df-stages-photo { position: relative; height: 180px; flex-shrink: 0; object-position: 70% center; }
          .df-stages-bandeau .df-stages-voile { display: none; }
          .df-stages-bandeau .df-stages-texte { position: static; width: auto; padding: 20px; }
        }
      `}</style>
      <img className="df-stages-photo" src="/images/stages-bandeau.jpg" alt="" loading="eager" decoding="async" />
      <div className="df-stages-voile" />
      <div className="df-stages-texte">
        <p style={{ margin: 0, fontSize: '11px', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', opacity: 0.85 }}>Stages du club</p>
        <h2 style={{ margin: 0, fontFamily: police.titre, textTransform: 'uppercase', fontWeight: 700, lineHeight: 1.05, fontSize: 'clamp(24px, 4vw, 34px)', letterSpacing: '0.01em' }}>
          Organise les stages de A à Z
        </h2>
        <p style={{ margin: 0, fontSize: '14px', lineHeight: 1.5, opacity: 0.92 }}>
          Planning, encadrants, inscriptions en ligne et page publique pour les familles : tout le stage au même endroit.
        </p>
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '6px' }}>
          <button onClick={onCreer} style={{ background: '#ffffff', color: accent, border: '1px solid #ffffff', borderRadius: '6px', padding: '0 18px', minHeight: '40px', fontSize: '14px', fontWeight: 700, cursor: 'pointer' }}>
            + Nouveau stage
          </button>
          {lienPublic && (
            <Link to={lienPublic} style={{ display: 'inline-flex', alignItems: 'center', color: '#ffffff', border: '1px solid rgba(255,255,255,0.7)', borderRadius: '6px', padding: '0 16px', minHeight: '40px', fontSize: '14px', fontWeight: 600, textDecoration: 'none' }}>
              Voir une page publique
            </Link>
          )}
        </div>
      </div>
    </section>
  )
}

// Ce que la page apporte : 7 tuiles d'information. Déplié tant qu'il n'y a aucun stage,
// sinon une ligne pliable.
const APPORTS = [
  { Icone: MapPin, titre: 'Organisation', texte: 'Lieux, transport, repas, matériel' },
  { Icone: Users, titre: 'Programme des joueurs', texte: 'Le planning de chaque groupe' },
  { Icone: ClipboardList, titre: 'Programme des encadrants', texte: 'Qui fait quoi, quand, où' },
  { Icone: Ticket, titre: 'Réservation en ligne', texte: 'Places par jour, inscriptions des familles' },
  { Icone: FileText, titre: 'Règlement', texte: 'Règles affichées aux familles' },
  { Icone: Camera, titre: 'Photos des journées', texte: 'Galerie publique pour les familles', bientot: true },
  { Icone: Briefcase, titre: 'Partenaires', texte: 'Les sponsors du stage mis en avant' },
]

function BlocApport({ colors, accent, ouvert, onBasculer }) {
  if (!ouvert) {
    return (
      <button onClick={onBasculer} style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: colors.background.surface, border: `1px solid ${colors.border.default}`, borderRadius: '10px', padding: '12px 16px', marginBottom: '18px', color: colors.text.primary, fontSize: '13px', fontWeight: 600, cursor: 'pointer', fontFamily: police.texte }}>
        Découvrir ce que permet la page Stages
        <ChevronDown size={18} color={accent} />
      </button>
    )
  }
  return (
    <div style={{ background: colors.background.surface, border: `1px solid ${colors.border.default}`, borderRadius: '12px', padding: '1.25rem', marginBottom: '18px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '14px' }}>
        <p style={{ margin: 0, fontWeight: 800, fontSize: '15px', color: colors.text.primary }}>Ce que la page Stages apporte</p>
        <button onClick={onBasculer} style={{ background: 'transparent', border: 'none', color: colors.text.dim, fontSize: '12px', fontWeight: 600, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px', fontFamily: police.texte }}>
          Replier <ChevronUp size={16} />
        </button>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '10px' }}>
        {APPORTS.map(a => (
          <div key={a.titre} style={{ border: `1px solid ${colors.border.subtle}`, borderRadius: '10px', padding: '12px', display: 'flex', flexDirection: 'column', gap: '6px', opacity: a.bientot ? 0.7 : 1 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
              <a.Icone size={20} color={accent} />
              {a.bientot && <span style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: colors.text.dim, border: `1px solid ${colors.border.default}`, borderRadius: '4px', padding: '2px 6px' }}>Bientôt</span>}
            </div>
            <p style={{ margin: 0, fontWeight: 700, fontSize: '13px', color: colors.text.primary }}>{a.titre}</p>
            <p style={{ margin: 0, fontSize: '12px', color: colors.text.dim, lineHeight: 1.4 }}>{a.texte}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

// Carte d'un stage : toute la zone principale ouvre le stage ; les raccourcis sont à part.
function CarteStage({ stage: s, st, colors, accent, onOuvrir, onInscriptions }) {
  const [copie, setCopie] = useState(false)
  const publie = s.statut !== 'brouillon'
  const copierLien = () => {
    navigator.clipboard?.writeText(lienPublicComplet(s)).then(() => {
      setCopie(true)
      setTimeout(() => setCopie(false), 2000)
    }).catch(() => { /* presse-papiers refusé : rien à afficher */ })
  }
  const boutonRaccourci = { ...st.boutonDiscret, minHeight: '32px', padding: '0 10px', fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: '6px', textDecoration: 'none' }
  return (
    <div style={{ ...st.carte, padding: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
      <div style={{ height: '8px', background: accent }} />
      <button onClick={onOuvrir} style={{ textAlign: 'left', background: 'transparent', border: 'none', padding: '1rem 1.25rem 0.5rem', cursor: 'pointer', color: colors.text.primary, fontFamily: police.texte, width: '100%' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', alignItems: 'flex-start' }}>
          <span style={{ fontWeight: 700, fontSize: '15px' }}>{s.nom}</span>
          <BadgeStatut statut={s.statut} accent={accent} colors={colors} />
        </div>
        <p style={{ margin: '6px 0 0', fontSize: '12px', color: colors.text.dim }}>{formatPeriode(s.date_debut, s.date_fin)}</p>
        {s.lieu && <p style={{ margin: '2px 0 0', fontSize: '12px', color: colors.text.dim }}>{s.lieu}</p>}
        <p style={{ margin: '10px 0 0', fontSize: '12px', color: colors.text.dim }}>{s.places_max} places par jour</p>
      </button>
      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', padding: '0.5rem 1.25rem 1rem', marginTop: 'auto' }}>
        {publie && <Link to={`/stage/${s.lien_public}?retour=club`} style={{ ...boutonRaccourci, color: colors.text.primary }}><ExternalLink size={13} /> Page publique</Link>}
        {publie && (
          <button onClick={copierLien} style={boutonRaccourci}>
            {copie ? <><Check size={13} /> Lien copié</> : <><Copy size={13} /> Copier le lien familles</>}
          </button>
        )}
        <button onClick={onInscriptions} style={boutonRaccourci}>Inscriptions</button>
      </div>
    </div>
  )
}

function BadgeStatut({ statut, accent, colors }) {
  const libelle = STATUTS.find(s => s.id === statut)?.label || statut
  const couleur = statut === 'brouillon' ? colors.text.dim : statut === 'termine' ? colors.text.dim : accent
  return <span style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: colors.text.primary, border: `1px solid ${colors.border.strong}`, borderRadius: '4px', padding: '2px 7px', whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center', gap: '6px' }}><span aria-hidden="true" style={{ width: '8px', height: '8px', background: couleur, borderRadius: '2px' }} />{libelle}</span>
}

function FormulaireStage({ st, colors, titre, initial, onAnnuler, onEnregistrer }) {
  const [v, setV] = useState({ ...STAGE_VIDE, ...initial })
  const [enCours, setEnCours] = useState(false)
  const [erreur, setErreur] = useState('')
  const champ = (cle) => ({ value: v[cle] ?? '', onChange: e => setV(prev => ({ ...prev, [cle]: e.target.value })), style: st.input })

  const enregistrer = async () => {
    if (!v.nom.trim()) return setErreur('Le nom du stage est obligatoire.')
    if (!v.date_debut || !v.date_fin) return setErreur('Les dates de début et de fin sont obligatoires.')
    if (v.date_fin < v.date_debut) return setErreur('La date de fin doit être après la date de début.')
    const places = parseInt(v.places_max, 10)
    if (!(places > 0)) return setErreur('Le nombre de places doit être supérieur à 0.')
    setEnCours(true)
    setErreur('')
    const message = await onEnregistrer({
      nom: v.nom.trim(), description: v.description?.trim() || null,
      date_debut: v.date_debut, date_fin: v.date_fin, lieu: v.lieu?.trim() || null,
      places_max: places,
      reglement: v.reglement?.trim() || null, liste_materiel: v.liste_materiel?.trim() || null,
    })
    setEnCours(false)
    if (message) setErreur('Enregistrement impossible : ' + message)
  }

  return (
    <div style={st.carte}>
      <p style={{ margin: '0 0 16px', fontWeight: 800, fontSize: '16px', color: colors.text.primary }}>{titre}</p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
        <div style={{ gridColumn: '1 / -1' }}><label style={st.label}>Nom du stage *</label><input className="df-champ" {...champ('nom')} placeholder="Stage de Toussaint U11-U13" /></div>
        <div><label style={st.label}>Date de début *</label><input className="df-champ" type="date" {...champ('date_debut')} /></div>
        <div><label style={st.label}>Date de fin *</label><input className="df-champ" type="date" {...champ('date_fin')} /></div>
        <div><label style={st.label}>Lieu</label><input className="df-champ" {...champ('lieu')} placeholder="Stade municipal" /></div>
        <div><label style={st.label}>Places par jour</label><input className="df-champ" type="number" min="1" {...champ('places_max')} /></div>
        <div style={{ gridColumn: '1 / -1' }}><label style={st.label}>Description</label><textarea className="df-champ" rows={3} {...champ('description')} style={{ ...st.input, resize: 'vertical' }} /></div>
        <div style={{ gridColumn: '1 / -1' }}><label style={st.label}>Règlement (affiché aux familles)</label><textarea className="df-champ" rows={4} {...champ('reglement')} style={{ ...st.input, resize: 'vertical' }} /></div>
        <div style={{ gridColumn: '1 / -1' }}><label style={st.label}>Matériel à apporter</label><textarea className="df-champ" rows={3} {...champ('liste_materiel')} style={{ ...st.input, resize: 'vertical' }} /></div>
      </div>
      {erreur && <p style={st.erreur}>{erreur}</p>}
      <div style={{ display: 'flex', gap: '8px', marginTop: '16px', flexWrap: 'wrap' }}>
        <button onClick={enregistrer} disabled={enCours} style={{ ...st.boutonPlein, opacity: enCours ? 0.6 : 1 }}>{enCours ? 'Enregistrement…' : 'Enregistrer'}</button>
        <button onClick={onAnnuler} style={st.boutonDiscret}>Annuler</button>
      </div>
    </div>
  )
}

function DetailStage({ st, colors, accent, stage, onRetour, onMisAJour, onSupprime, onDuplique, ongletInitial = 'apercu' }) {
  const [onglet, setOnglet] = useState(ongletInitial)
  const ONGLETS = [
    { id: 'apercu', label: 'Vue d\'ensemble' }, { id: 'inscriptions', label: 'Inscriptions' },
    { id: 'planning', label: 'Planning' }, { id: 'organisation', label: 'Organisation' }, { id: 'actualites', label: 'Actualités' },
    { id: 'sponsors', label: 'Sponsors' }, { id: 'offres', label: 'Offres & tarifs' }, { id: 'parametres', label: 'Paramètres' },
  ]

  return (
    <div>
      <button onClick={onRetour} style={{ ...st.boutonDiscret, marginBottom: '14px' }}>← Tous les stages</button>
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginBottom: '4px' }}>
        <h1 style={{ fontFamily: police.titre, textTransform: 'uppercase', letterSpacing: '0.01em', fontWeight: 700, lineHeight: 1.05, fontSize: 'clamp(24px, 5.5vw, 32px)', margin: 0, color: colors.text.primary }}>{stage.nom}</h1>
        <BadgeStatut statut={stage.statut} accent={accent} colors={colors} />
      </div>
      <p style={{ margin: '0 0 16px', fontSize: '13px', color: colors.text.dim }}>{formatPeriode(stage.date_debut, stage.date_fin)}{stage.lieu ? ` · ${stage.lieu}` : ''}</p>

      <div style={{ display: 'flex', gap: '6px', marginBottom: '18px', flexWrap: 'wrap' }}>
        {ONGLETS.map(o => (
          <button key={o.id} onClick={() => setOnglet(o.id)} style={{
            padding: '8px 14px', borderRadius: '6px', fontSize: '13px', fontWeight: 600, cursor: 'pointer', fontFamily: police.texte,
            background: onglet === o.id ? colors.background.raised : 'transparent',
            border: `1px solid ${onglet === o.id ? accent : colors.border.default}`,
            color: onglet === o.id ? colors.text.primary : colors.text.dim,
          }}>{o.label}</button>
        ))}
      </div>

      {onglet === 'apercu' && <ApercuStage st={st} colors={colors} accent={accent} stage={stage} onMisAJour={onMisAJour} />}
      {onglet === 'inscriptions' && <StageInscriptions st={st} colors={colors} accent={accent} stage={stage} />}
      {onglet === 'planning' && <PlanningStage st={st} colors={colors} stage={stage} />}
      {onglet === 'organisation' && <StageOrganisation st={st} colors={colors} accent={accent} stage={stage} />}
      {onglet === 'actualites' && <StageActualites st={st} colors={colors} accent={accent} stage={stage} />}
      {onglet === 'sponsors' && <StageSponsors st={st} colors={colors} accent={accent} stage={stage} />}
      {onglet === 'offres' && <StageOffres st={st} colors={colors} accent={accent} stage={stage} onMisAJour={onMisAJour} />}
      {onglet === 'parametres' && <ParametresStage key={stage.id} st={st} colors={colors} stage={stage} onMisAJour={onMisAJour} onSupprime={onSupprime} onDuplique={onDuplique} />}
    </div>
  )
}

function ApercuStage({ st, colors, accent, stage, onMisAJour }) {
  const [erreur, setErreur] = useState('')
  const [copie, setCopie] = useState(false)
  const lien = lienPublicComplet(stage)
  const publie = stage.statut !== 'brouillon'

  const changerStatut = async (statut) => {
    setErreur('')
    const { data, error } = await supabase.from('stages').update({ statut }).eq('id', stage.id).select().single()
    if (error) return setErreur('Changement impossible : ' + error.message)
    onMisAJour(data)
  }

  const copier = async () => {
    try { await navigator.clipboard.writeText(lien); setCopie(true); setTimeout(() => setCopie(false), 2000) } catch { setErreur('Copie impossible : sélectionne le lien à la main.') }
  }

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '12px' }}>
      <div style={st.carte}>
        <span style={st.label}>Informations</span>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginTop: '8px' }}>
          {[['Places par jour', stage.places_max], ['Jours', joursDuStage(stage).length],
            ['Début', formatDate(stage.date_debut, { day: 'numeric', month: 'short' })], ['Fin', formatDate(stage.date_fin, { day: 'numeric', month: 'short' })]].map(([k, val]) => (
            <div key={k} style={{ background: colors.background.raised, borderRadius: '6px', padding: '10px 12px' }}>
              <div style={{ fontSize: '11px', color: colors.text.dim }}>{k}</div>
              <div style={{ fontSize: '16px', fontWeight: 800, color: colors.text.primary }}>{val}</div>
            </div>
          ))}
        </div>
        {stage.description && <p style={{ margin: '12px 0 0', fontSize: '13px', color: colors.text.dim, whiteSpace: 'pre-line' }}>{stage.description}</p>}
      </div>

      <div style={st.carte}>
        <span style={st.label}>Statut</span>
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', margin: '8px 0' }}>
          {STATUTS.map(s => (
            <button key={s.id} onClick={() => s.id !== stage.statut && changerStatut(s.id)} style={{
              padding: '6px 12px', borderRadius: '6px', fontSize: '12px', fontWeight: 600, cursor: 'pointer', fontFamily: police.texte,
              background: stage.statut === s.id ? colors.background.raised : 'transparent',
              border: `1px solid ${stage.statut === s.id ? accent : colors.border.default}`,
              color: stage.statut === s.id ? colors.text.primary : colors.text.dim,
            }}>{s.label}</button>
          ))}
        </div>
        <p style={{ margin: 0, fontSize: '12px', color: colors.text.dim }}>{STATUTS.find(s => s.id === stage.statut)?.aide}</p>
        {erreur && <p style={st.erreur}>{erreur}</p>}
      </div>

      <div style={st.carte}>
        <span style={st.label}>Page publique</span>
        {!publie && <p style={{ margin: '8px 0', fontSize: '12px', color: colors.accent.amber }}>Passe le stage en « Ouvert » pour que ce lien fonctionne.</p>}
        <div style={{ display: 'flex', gap: '14px', alignItems: 'center', flexWrap: 'wrap', marginTop: '8px' }}>
          <div style={{ background: '#fff', padding: '8px', borderRadius: '6px', lineHeight: 0 }}>
            <QRCodeSVG value={lien} size={112} />
          </div>
          <div style={{ flex: 1, minWidth: '160px' }}>
            <p style={{ margin: '0 0 8px', fontSize: '12px', color: colors.text.dim, wordBreak: 'break-all' }}>{lien}</p>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              <button onClick={copier} style={st.bouton}>{copie ? 'Lien copié' : 'Copier le lien'}</button>
              {/* Même onglet (pas target=_blank) : sur l'app installée, un nouvel onglet
                  s'ouvre sans historique et le bouton retour de la page publique ne s'affiche pas. */}
              <Link to={`/stage/${stage.lien_public}?retour=club`} style={{ ...st.boutonDiscret, textDecoration: 'none' }}>Ouvrir la page</Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

const CRENEAU_VIDE = { date: '', heure_debut: '', heure_fin: '', activite: '', lieu: '', responsable: '', groupe: '', plan_b: '', notes: '', couleur: '#4ade80' }

function PlanningStage({ st, colors, stage }) {
  const [creneaux, setCreneaux] = useState([])
  const [taches, setTaches] = useState([])
  const [encadrants, setEncadrants] = useState([])
  const [chargement, setChargement] = useState(true)
  const [edition, setEdition] = useState(null) // null | créneau en cours d'édition (id absent = nouveau)
  const [erreur, setErreur] = useState('')
  const [dupliSource, setDupliSource] = useState(null) // jour source du panneau « Dupliquer une journée »
  const [messageDupli, setMessageDupli] = useState('')

  // Les tâches de l'onglet Organisation s'affichent aussi ici, dans chaque
  // journée (lecture seule : elles se modifient dans Organisation).
  useEffect(() => {
    let annule = false
    Promise.all([
      supabase.from('stages_planning').select('*').eq('stage_id', stage.id).order('date').order('heure_debut'),
      supabase.from('stages_taches').select('*').eq('stage_id', stage.id).order('date').order('heure_debut'),
      supabase.from('stages_encadrants').select('id, nom').eq('stage_id', stage.id),
    ]).then(([p, t, e]) => {
      if (annule) return
      if (p.error) setErreur('Impossible de charger le planning : ' + p.error.message)
      setCreneaux(p.data || [])
      setTaches(t.data || [])
      setEncadrants(e.data || [])
      setChargement(false)
    })
    return () => { annule = true }
  }, [stage.id])

  const enregistrer = async () => {
    const c = edition
    if (!c.date || !c.heure_debut || !c.heure_fin || !c.activite.trim()) return setErreur('Date, horaires et activité sont obligatoires.')
    if (c.date < stage.date_debut || c.date > stage.date_fin) return setErreur('La date doit être comprise dans les dates du stage.')
    setErreur('')
    const valeurs = {
      date: c.date, heure_debut: c.heure_debut, heure_fin: c.heure_fin, activite: c.activite.trim(),
      lieu: c.lieu?.trim() || null, responsable: c.responsable?.trim() || null, groupe: c.groupe?.trim() || null,
      plan_b: c.plan_b?.trim() || null, notes: c.notes?.trim() || null, couleur: c.couleur || '#4ade80',
    }
    const requete = c.id
      ? supabase.from('stages_planning').update(valeurs).eq('id', c.id).select().single()
      : supabase.from('stages_planning').insert({ ...valeurs, stage_id: stage.id }).select().single()
    const { data, error } = await requete
    if (error) return setErreur('Enregistrement impossible : ' + error.message)
    setCreneaux(prev => [...prev.filter(x => x.id !== data.id), data]
      .sort((a, b) => (a.date + a.heure_debut).localeCompare(b.date + b.heure_debut)))
    setEdition(null)
  }

  const supprimer = async (id) => {
    if (!window.confirm('Supprimer ce créneau ?')) return
    const { error } = await supabase.from('stages_planning').delete().eq('id', id)
    if (error) return setErreur('Suppression impossible : ' + error.message)
    setCreneaux(prev => prev.filter(x => x.id !== id))
  }

  // Journées : créneaux du programme + tâches datées + tâches « tous les
  // jours » (sans date, répétées dans chaque jour du stage), triés par heure
  // (tâches sans horaire en tête).
  const joursStage = joursDuStage(stage)
  const tachesTousLesJours = taches.filter(x => !x.date)
  const parJour = {}
  for (const c of creneaux) (parJour[c.date] = parJour[c.date] || []).push({ ...c, _type: 'creneau' })
  for (const t of taches.filter(x => x.date)) (parJour[t.date] = parJour[t.date] || []).push({ ...t, _type: 'tache' })
  if (tachesTousLesJours.length) for (const j of joursStage) (parJour[j] = parJour[j] || []).push(...tachesTousLesJours.map(t => ({ ...t, _type: 'tache', _chaqueJour: true })))
  for (const jour of Object.keys(parJour)) parJour[jour].sort((a, b) => (a.heure_debut || '').localeCompare(b.heure_debut || ''))
  const joursTries = Object.keys(parJour).sort()

  const ouvrirDuplication = (jour) => {
    setMessageDupli('')
    setDupliSource(jour)
    setTimeout(() => document.getElementById('panneau-dupli-planning')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50)
  }

  const carteTache = (t, jour = '') => (
    <div key={`t${t.id}-${jour}`} style={{ display: 'flex', gap: '12px', alignItems: 'flex-start', background: colors.background.raised, borderRadius: '6px', padding: '10px 12px', borderLeft: `4px dashed ${colors.accent.info}` }}>
      <div style={{ fontSize: '12px', fontWeight: 700, color: colors.text.secondary, minWidth: '86px' }}>{t.heure_debut ? `${heure(t.heure_debut)}${t.heure_fin ? ` – ${heure(t.heure_fin)}` : ''}` : 'Sans horaire'}</div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: '13px', fontWeight: 700, color: colors.text.primary, textDecoration: t.statut === 'fait' ? 'line-through' : 'none' }}>
          {t.tache} <span style={{ marginLeft: '4px', fontSize: '10px', fontWeight: 700, color: colors.accent.info, border: `1px solid ${colors.accent.info}`, borderRadius: '6px', padding: '1px 6px' }}>TÂCHE</span>
        </div>
        <div style={{ fontSize: '12px', color: colors.text.dim }}>{[CATEGORIES_TACHE[t.categorie], t._chaqueJour ? 'chaque jour' : null, STATUTS_TACHE[t.statut], nomsEncadrantsTache(t, encadrants) || 'Non attribuée'].filter(Boolean).join(' · ')}</div>
      </div>
    </div>
  )
  const champ = (cle) => ({ value: edition?.[cle] ?? '', onChange: e => setEdition(prev => ({ ...prev, [cle]: e.target.value })), style: st.input })

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', gap: '8px', flexWrap: 'wrap' }}>
        <p style={{ margin: 0, fontSize: '13px', color: colors.text.dim }}>Le plan B et les notes restent internes : ils n'apparaissent jamais sur la page publique. Les tâches (en pointillés bleus) se gèrent dans l'onglet Organisation ; une tâche sans date apparaît chaque jour. Pour recopier une journée, utilise « Dupliquer cette journée » en haut de chaque jour.</p>
        {!edition && (
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {joursTries.length > 0 && joursStage.length > 1 && !dupliSource && <button onClick={() => ouvrirDuplication(joursTries[0])} style={st.bouton}>Dupliquer une journée</button>}
            <BoutonDoublons st={st} colors={colors} stage={stage} creneaux={creneaux} taches={taches} setCreneaux={setCreneaux} setTaches={setTaches} onMessage={setMessageDupli} />
            <button onClick={() => { setErreur(''); setEdition({ ...CRENEAU_VIDE, date: stage.date_debut }) }} style={st.boutonPlein}>+ Ajouter un créneau</button>
          </div>
        )}
      </div>

      {edition && (
        <div style={{ ...st.carte, marginBottom: '14px' }}>
          <p style={{ margin: '0 0 12px', fontWeight: 700, color: colors.text.primary }}>{edition.id ? 'Modifier le créneau' : 'Nouveau créneau'}</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px' }}>
            <div><label style={st.label}>Date *</label><input className="df-champ" type="date" min={stage.date_debut} max={stage.date_fin} {...champ('date')} /></div>
            <div><label style={st.label}>Début *</label><input className="df-champ" type="time" {...champ('heure_debut')} /></div>
            <div><label style={st.label}>Fin *</label><input className="df-champ" type="time" {...champ('heure_fin')} /></div>
            <div style={{ gridColumn: '1 / -1' }}><label style={st.label}>Activité *</label><input className="df-champ" {...champ('activite')} placeholder="Séance technique, déjeuner, sortie…" /></div>
            <div><label style={st.label}>Lieu</label><input className="df-champ" {...champ('lieu')} /></div>
            <div><label style={st.label}>Responsable</label><input className="df-champ" {...champ('responsable')} /></div>
            <div><label style={st.label}>Groupe</label><input className="df-champ" {...champ('groupe')} placeholder="U11, groupe A…" /></div>
            <div style={{ gridColumn: '1 / -1' }}><label style={st.label}>Plan B (pluie, météo) — interne</label><input className="df-champ" {...champ('plan_b')} /></div>
            <div style={{ gridColumn: '1 / -1' }}><label style={st.label}>Notes — internes</label><textarea className="df-champ" rows={2} {...champ('notes')} style={{ ...st.input, resize: 'vertical' }} /></div>
            <div style={{ gridColumn: '1 / -1' }}>
              <label style={st.label}>Couleur</label>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                {COULEURS_CRENEAU.map(c => (
                  <button key={c.valeur} type="button" onClick={() => setEdition(prev => ({ ...prev, couleur: c.valeur }))} style={{
                    display: 'flex', alignItems: 'center', gap: '6px', padding: '5px 10px', borderRadius: '6px', fontSize: '12px', cursor: 'pointer', fontFamily: police.texte,
                    background: 'transparent', color: colors.text.dim,
                    border: `1px solid ${edition.couleur === c.valeur ? c.valeur : colors.border.default}`,
                  }}><span style={{ width: 10, height: 10, borderRadius: 3, background: c.valeur }} />{c.label}</button>
                ))}
              </div>
            </div>
          </div>
          {erreur && <p style={st.erreur}>{erreur}</p>}
          <div style={{ display: 'flex', gap: '8px', marginTop: '14px', flexWrap: 'wrap' }}>
            <button onClick={enregistrer} style={st.boutonPlein}>Enregistrer</button>
            <button onClick={() => { setEdition(null); setErreur('') }} style={st.boutonDiscret}>Annuler</button>
          </div>
        </div>
      )}

      {!edition && erreur && <p style={st.erreur}>{erreur}</p>}
      {chargement ? (
        <p style={{ color: colors.text.dim, fontSize: '13px' }}>Chargement…</p>
      ) : creneaux.length === 0 && taches.length === 0 ? (
        <div style={{ ...st.carte, textAlign: 'center', padding: '2.5rem', color: colors.text.dim, fontSize: '13px' }}>Aucun créneau. Ajoute le premier pour construire le programme du stage.</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {messageDupli && <p style={{ margin: 0, fontSize: '13px', color: messageDupli.startsWith('Suppression impossible') ? colors.accent.red : colors.accent.success }}>{messageDupli}</p>}
          {dupliSource && (
            <div id="panneau-dupli-planning">
              <DuplicationJournee key={dupliSource} st={st} colors={colors} stage={stage} jours={joursStage} sourceInitiale={dupliSource}
                creneaux={creneaux} taches={taches} setCreneaux={setCreneaux} setTaches={setTaches}
                onFermer={(msg) => { setDupliSource(null); setMessageDupli(msg) }} />
            </div>
          )}
          {joursTries.map(jour => [jour, parJour[jour]]).map(([jour, liste]) => (
            <div key={jour} style={st.carte}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap', margin: '0 0 10px' }}>
                <p style={{ margin: 0, fontWeight: 800, fontSize: '14px', color: colors.text.primary, textTransform: 'capitalize' }}>{formatDate(jour)}</p>
                {joursStage.length > 1 && (
                  <button onClick={() => ouvrirDuplication(jour)} style={{ ...st.bouton, padding: '5px 12px', fontSize: '12px' }}>Dupliquer cette journée</button>
                )}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {liste.map(c => c._type === 'tache' ? carteTache(c, jour) : (
                  <div key={c.id} style={{ display: 'flex', gap: '12px', alignItems: 'flex-start', background: colors.background.raised, borderRadius: '6px', padding: '10px 12px', borderLeft: `4px solid ${c.couleur}` }}>
                    <div style={{ fontSize: '12px', fontWeight: 700, color: colors.text.secondary, minWidth: '86px' }}>{heure(c.heure_debut)} – {heure(c.heure_fin)}</div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: '13px', fontWeight: 700, color: colors.text.primary }}>{c.activite}{c.groupe ? <span style={{ fontWeight: 400, color: colors.text.dim }}> · {c.groupe}</span> : null}</div>
                      {(c.lieu || c.responsable) && <div style={{ fontSize: '12px', color: colors.text.dim }}>{[c.lieu, c.responsable && `Resp. ${c.responsable}`].filter(Boolean).join(' · ')}</div>}
                      {c.plan_b && <div style={{ fontSize: '12px', color: colors.accent.info, marginTop: '2px' }}>Plan B : {c.plan_b}</div>}
                      {c.notes && <div style={{ fontSize: '12px', color: colors.text.dim, marginTop: '2px', whiteSpace: 'pre-line' }}>{c.notes}</div>}
                    </div>
                    <div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
                      <button onClick={() => { setErreur(''); setEdition({ ...CRENEAU_VIDE, ...c, heure_debut: heure(c.heure_debut), heure_fin: heure(c.heure_fin) }) }} style={{ ...st.boutonDiscret, padding: '4px 10px', fontSize: '12px' }}>Modifier</button>
                      <button onClick={() => supprimer(c.id)} style={{ ...st.boutonDiscret, padding: '4px 10px', fontSize: '12px', color: colors.accent.red }}>Supprimer</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function ParametresStage({ st, colors, stage, onMisAJour, onSupprime, onDuplique }) {
  const [erreur, setErreur] = useState('')
  const [enregistre, setEnregistre] = useState(false)
  const [copie, setCopie] = useState({ nom: `${stage.nom} (copie)`, date_debut: '', sponsors: false })
  const [copieEnCours, setCopieEnCours] = useState(false)
  const [erreurCopie, setErreurCopie] = useState('')

  const dupliquer = async () => {
    if (!copie.nom.trim() || !copie.date_debut) return setErreurCopie('Indique le nom et la date de début de la copie.')
    setCopieEnCours(true); setErreurCopie('')
    const { data: nouvelId, error } = await supabase.rpc('dupliquer_stage', {
      p_stage_id: stage.id, p_nom: copie.nom.trim(), p_date_debut: copie.date_debut, p_copier_sponsors: copie.sponsors,
    })
    if (error) { setCopieEnCours(false); return setErreurCopie('Duplication impossible : ' + error.message) }
    const { data: nouveau, error: e2 } = await supabase.from('stages').select('*').eq('id', nouvelId).single()
    setCopieEnCours(false)
    if (e2) return setErreurCopie('Copie créée, mais impossible de l\'ouvrir : recharge la page.')
    onDuplique(nouveau)
  }

  const supprimer = async () => {
    if (!window.confirm(`Supprimer définitivement le stage « ${stage.nom} » et tout son planning ?`)) return
    const { error } = await supabase.from('stages').delete().eq('id', stage.id)
    if (error) return setErreur('Suppression impossible : ' + error.message)
    onSupprime(stage.id)
  }

  return (
    <div>
      <FormulaireStage st={st} colors={colors} titre="Modifier le stage" initial={stage}
        onAnnuler={() => setEnregistre(false)}
        onEnregistrer={async (valeurs) => {
          const { data, error } = await supabase.from('stages').update(valeurs).eq('id', stage.id).select().single()
          if (error) return error.message
          onMisAJour(data)
          setEnregistre(true)
          return null
        }} />
      {enregistre && <p style={{ color: colors.accent.success, fontSize: '13px', margin: '10px 0 0' }}>Modifications enregistrées.</p>}
      <div style={{ ...st.carte, marginTop: '14px' }}>
        <span style={st.label}>Dupliquer ce stage</span>
        <p style={{ margin: '6px 0 12px', fontSize: '12px', color: colors.text.dim }}>Recopie les offres, repas, jours, planning, encadrants, matériel (remis « à trouver ») et tâches (remises « à faire »), en décalant toutes les dates. Les inscriptions et les actualités ne sont pas recopiées. La copie démarre en brouillon, avec un nouveau lien public.</p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px', alignItems: 'end' }}>
          <div><label style={st.label}>Nom de la copie</label><input className="df-champ" value={copie.nom} onChange={e => setCopie(c => ({ ...c, nom: e.target.value }))} style={st.input} /></div>
          <div><label style={st.label}>Nouvelle date de début</label><input className="df-champ" type="date" value={copie.date_debut} onChange={e => setCopie(c => ({ ...c, date_debut: e.target.value }))} style={st.input} /></div>
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: colors.text.dim, cursor: 'pointer' }}>
            <input className="df-champ" type="checkbox" checked={copie.sponsors} onChange={e => setCopie(c => ({ ...c, sponsors: e.target.checked }))} /> Recopier les sponsors
          </label>
        </div>
        <button onClick={dupliquer} disabled={copieEnCours} style={{ ...st.bouton, marginTop: '12px', opacity: copieEnCours ? 0.6 : 1 }}>{copieEnCours ? 'Duplication…' : 'Dupliquer le stage'}</button>
        {erreurCopie && <p style={st.erreur}>{erreurCopie}</p>}
      </div>
      <div style={{ ...st.carte, marginTop: '14px', borderColor: colors.accent.red }}>
        <span style={st.label}>Zone sensible</span>
        <p style={{ margin: '6px 0 10px', fontSize: '12px', color: colors.text.dim }}>La suppression efface le stage et tout son planning. Elle est définitive.</p>
        <button onClick={supprimer} style={{ ...st.boutonDiscret, color: colors.accent.red, borderColor: colors.accent.red + '60' }}>Supprimer le stage</button>
        {erreur && <p style={st.erreur}>{erreur}</p>}
      </div>
    </div>
  )
}
