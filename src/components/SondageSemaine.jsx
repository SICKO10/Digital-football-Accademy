import { useState, useEffect, useRef } from 'react'
import { supabase } from '../supabase'
import { colors } from '../tokens'
import { useColors } from '../lib/theme'
import { sondageEstClos } from '../lib/sondage'
import { jourKeyDeDate } from '../lib/jours'
import { EvenementsJour } from './PlanningSemaineWidget'
import { IconLock } from './icones'
import ChoixZoneBlessure from './ChoixZoneBlessure'

const JOURS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim']

const dateStr = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

// Même calcul que lundiDeSemaine dans PlanningSemaineWidget.jsx
const lundiDeSemaine = (offset) => {
  const now = new Date()
  const decalage = (now.getDay() + 6) % 7
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() - decalage + offset * 7)
}

// Même calcul que grilleDuMois dans PlanningSemaineWidget.jsx (semaines
// complètes lundi→dimanche, avec padding du mois précédent/suivant).
const grilleDuMois = (offset) => {
  const now = new Date()
  const premier = new Date(now.getFullYear(), now.getMonth() + offset, 1)
  const dernier = new Date(premier.getFullYear(), premier.getMonth() + 1, 0)
  const debut = new Date(premier)
  debut.setDate(premier.getDate() - ((premier.getDay() + 6) % 7))
  const fin = new Date(dernier)
  fin.setDate(dernier.getDate() + (6 - (dernier.getDay() + 6) % 7))
  const jours = []
  const cur = new Date(debut)
  while (cur <= fin) { jours.push(new Date(cur)); cur.setDate(cur.getDate() + 1) }
  return { jours, moisCourant: premier.getMonth() }
}

const OPTIONS_SONDAGE = [
  { val: 'present', label: 'Présent', color: colors.accent.green },
  { val: 'absent', label: 'Absent', color: colors.accent.red },
  { val: 'blesse', label: 'Blessé', color: colors.accent.orange },
  { val: 'malade', label: 'Malade', color: colors.accent.purple },
  { val: 'convoque', label: 'Convoqué', color: colors.accent.info },
]

// Légende des lettres P/A/B/M/C (cf. EvenementJoueur, boutons compacts sans
// texte) — les mots (Présent, Absent, Blessé, Malade, Convoqué) sont toujours
// affichés en toutes lettres, sur ordinateur comme sur téléphone.
function LegendePresence() {
  const colors = useColors()
  return (
    <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', padding: '6px 10px', background: colors.background.sunken, borderRadius: '8px', border: `1px solid ${colors.border.faint}`, maxWidth: '100%', width: 'fit-content', marginBottom: '10px' }}>
      {OPTIONS_SONDAGE.map(opt => (
        <div key={opt.val} title={opt.label} className="legende-presence-item" style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
          <span style={{ color: opt.color, fontWeight: 800, fontSize: '13px', minWidth: '14px', textAlign: 'center' }}>{opt.label[0]}</span>
          <span style={{ color: colors.text.secondary, fontSize: '12px', fontWeight: 500 }}>{opt.label}</span>
        </div>
      ))}
    </div>
  )
}

// Calendrier hebdomadaire du sondage de présence — même visuel que
// PlanningSemaineWidget (nav ‹ ›, grille 7 jours, seuls les jours avec
// événement affichent quelque chose), mais chaque entraînement/match y
// devient interactif : le joueur y répond directement (présent / absent /
// blessé / malade / convoqué, la table `disponibilites` existante), et
// l'éducateur y voit la réponse de toute l'équipe, semaine par semaine,
// avant de placer ses séances.
// affiliations (mode 'joueur' uniquement) : liste des affiliations acceptées
// du joueur ([{ educateur_id, club_categorie_id }, ...]) — un joueur peut
// être rattaché à 2 équipes en même temps (même club, catégories
// différentes, ou deux éducateurs distincts) ; s'en tenir à un seul
// educateurId/equipeCategorieId (ancien comportement, toujours utilisé en
// repli si non fourni) masquait complètement le planning de la 2e équipe.
export default function SondageSemaine({ mode, userId, educateurId, equipeCategorieId, affiliations, accentColor = colors.accent.blue, onVoirFiche }) {
  const colors2 = useColors()
  // Vue mois : réservée au mode joueur (lecture/navigation seulement, cliquer un
  // événement ramène sur la semaine correspondante pour répondre au sondage) —
  // le mode éducateur garde ses cartes détaillées par événement, trop denses
  // pour tenir dans une cellule de calendrier mensuel.
  const [vue, setVue] = useState('semaine')
  const [offset, setOffset] = useState(0)
  const [loading, setLoading] = useState(true)
  const [entrainements, setEntrainements] = useState([])
  const [matchs, setMatchs] = useState([])
  const [mesDispos, setMesDispos] = useState({}) // mode joueur : { [eventId]: statut }
  const [dispoEquipe, setDispoEquipe] = useState({}) // mode educateur : { [eventId]: { [joueurId]: statut } }
  const [roster, setRoster] = useState([])
  const [saving, setSaving] = useState(null) // eventId en cours de sauvegarde
  const [evenementOuvert, setEvenementOuvert] = useState(null) // mode educateur : détail dépliable
  const grilleRef = useRef(null)
  const [blessureEv, setBlessureEv] = useState(null) // événement pour lequel la fenêtre « Où as-tu mal ? » est ouverte
  const [envoiBlessure, setEnvoiBlessure] = useState(false)
  const [erreurBlessure, setErreurBlessure] = useState('')
  const [infoBlessure, setInfoBlessure] = useState('')
  // Mobile : layout carte mode éducateur en colonne (cf. CarteEvenementEducateur)
  // plutôt qu'une seule ligne qui se compresse et pousse le bouton "Voir séance".
  const [isMobile, setIsMobile] = useState(() => typeof window !== 'undefined' && window.innerWidth < 768)
  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const changerVue = (v) => { setVue(v); setOffset(0) }

  let jours, label, moisCourant = null
  if (vue === 'mois') {
    const grille = grilleDuMois(offset)
    jours = grille.jours
    moisCourant = grille.moisCourant
    const nomMois = jours.find(d => d.getMonth() === moisCourant).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })
    label = nomMois.charAt(0).toUpperCase() + nomMois.slice(1)
  } else {
    const lundi = lundiDeSemaine(offset)
    jours = Array.from({ length: 7 }, (_, i) => new Date(lundi.getFullYear(), lundi.getMonth(), lundi.getDate() + i))
    label = `${jours[0].toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })} – ${jours[6].toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })}`
  }
  const debutStr = dateStr(jours[0]), finStr = dateStr(jours[jours.length - 1])
  const aujourdhuiStr = dateStr(new Date())
  const eduId = mode === 'joueur' ? educateurId : userId
  // Repli sur educateurId/equipeCategorieId (ancien comportement) si
  // affiliations n'est pas fourni — garde la compatibilité pour un éventuel
  // autre appelant en mode joueur qui ne passerait qu'une seule équipe.
  const listeAffiliations = mode === 'joueur'
    ? (affiliations?.length ? affiliations : (educateurId ? [{ educateur_id: educateurId, club_categorie_id: equipeCategorieId }] : []))
    : []
  const affiliationsKey = listeAffiliations.map(a => `${a.educateur_id}:${a.club_categorie_id}`).join(',')

  // Bascule vers la semaine contenant cette date (clic sur un jour/événement en
  // vue mois) — la vue mois est volontairement une simple prévisualisation,
  // répondre au sondage se fait toujours en vue semaine.
  const allerVersSemaineDe = (d) => {
    const lundiRef = lundiDeSemaine(0)
    const lundiCible = new Date(d)
    lundiCible.setDate(d.getDate() - ((d.getDay() + 6) % 7))
    const diffSemaines = Math.round((lundiCible - lundiRef) / (7 * 24 * 60 * 60 * 1000))
    setVue('semaine')
    setOffset(diffSemaines)
  }

  const charger = async () => {
    if (mode === 'joueur') {
      // Agrège entraînements/matchs de TOUTES les équipes du joueur — se
      // limiter à une seule (ancien comportement, un seul educateurId/
      // equipeCategorieId) masquait complètement le planning des autres
      // équipes dès qu'un joueur est affilié à plus d'une.
      if (listeAffiliations.length === 0) { setEntrainements([]); setMatchs([]); setLoading(false); return }
      setLoading(true)
      const resultats = await Promise.all(listeAffiliations.map(async a => {
        if (!a.educateur_id) return { ents: [], mts: [] }
        let qEnt = supabase.from('entrainements').select('id, date, heure, description, lieu, sondage_clos, cloture_sondage_avant, fiche_id').eq('educateur_id', a.educateur_id).gte('date', debutStr).lte('date', finStr).order('date', { ascending: true })
        let qMts = supabase.from('matchs_equipe').select('id, date, heure, adversaire, lieu, domicile').eq('educateur_id', a.educateur_id).gte('date', debutStr).lte('date', finStr).order('date', { ascending: true })
        if (a.club_categorie_id) { qEnt = qEnt.eq('club_categorie_id', a.club_categorie_id); qMts = qMts.eq('club_categorie_id', a.club_categorie_id) }
        const [{ data: ents }, { data: mts }] = await Promise.all([qEnt, qMts])
        // jours_actifs : cf. DashboardJoueur.jsx chargerPlanningSemaine — ne
        // s'applique qu'aux entraînements, pas aux matchs (ponctuels).
        const entsFiltres = a.jours_actifs?.length ? (ents || []).filter(e => a.jours_actifs.includes(jourKeyDeDate(e.date))) : (ents || [])
        return { ents: entsFiltres, mts: mts || [] }
      }))
      const ents = resultats.flatMap(r => r.ents)
      const mts = resultats.flatMap(r => r.mts)
      setEntrainements(ents)
      setMatchs(mts)
      const entIds = ents.map(e => e.id)
      const matchIds = mts.map(m => m.id)
      const [{ data: de }, { data: dm }] = await Promise.all([
        entIds.length ? supabase.from('disponibilites').select('seance_id, statut').eq('joueur_id', userId).in('seance_id', entIds) : Promise.resolve({ data: [] }),
        matchIds.length ? supabase.from('disponibilites').select('match_id, statut').eq('joueur_id', userId).in('match_id', matchIds) : Promise.resolve({ data: [] }),
      ])
      const map = {}
      de?.forEach(d => { map[d.seance_id] = d.statut })
      dm?.forEach(d => { map[d.match_id] = d.statut })
      setMesDispos(map)
      setLoading(false)
      return
    }

    // Mode éducateur : une seule équipe (equipeCategorieId, switcher côté
    // DashboardEducateur.jsx) — pas de notion de multi-affiliation ici.
    if (!eduId) return
    setLoading(true)
    let qEnt = supabase.from('entrainements').select('id, date, heure, description, lieu, sondage_clos, cloture_sondage_avant, fiche_id').eq('educateur_id', eduId).gte('date', debutStr).lte('date', finStr).order('date', { ascending: true })
    let qMts = supabase.from('matchs_equipe').select('id, date, heure, adversaire, lieu, domicile').eq('educateur_id', eduId).gte('date', debutStr).lte('date', finStr).order('date', { ascending: true })
    if (equipeCategorieId) { qEnt = qEnt.eq('club_categorie_id', equipeCategorieId); qMts = qMts.eq('club_categorie_id', equipeCategorieId) }
    const [{ data: ents }, { data: mts }] = await Promise.all([qEnt, qMts])
    setEntrainements(ents || [])
    setMatchs(mts || [])
    const entIds = (ents || []).map(e => e.id)
    const matchIds = (mts || []).map(m => m.id)
    let qEq = supabase.from('equipe_joueurs').select('id, joueur_id, prenom, nom').eq('educateur_id', userId).not('joueur_id', 'is', null)
    if (equipeCategorieId) qEq = qEq.eq('club_categorie_id', equipeCategorieId)
    const { data: eq } = await qEq
    setRoster(eq || [])
    const [{ data: de }, { data: dm }] = await Promise.all([
      entIds.length ? supabase.from('disponibilites').select('joueur_id, seance_id, statut').in('seance_id', entIds) : Promise.resolve({ data: [] }),
      matchIds.length ? supabase.from('disponibilites').select('joueur_id, match_id, statut').in('match_id', matchIds) : Promise.resolve({ data: [] }),
    ])
    const map = {}
    de?.forEach(d => { if (!map[d.seance_id]) map[d.seance_id] = {}; map[d.seance_id][d.joueur_id] = d.statut })
    dm?.forEach(d => { if (!map[d.match_id]) map[d.match_id] = {}; map[d.match_id][d.joueur_id] = d.statut })
    setDispoEquipe(map)
    setLoading(false)
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { charger() }, [eduId, debutStr, finStr, mode, userId, equipeCategorieId, affiliationsKey])

  // Sur mobile/tablette, la grille 7 colonnes défile horizontalement (chaque
  // jour garde une largeur lisible plutôt que d'être écrasé) — centre la
  // semaine courante sur "aujourd'hui" plutôt que de laisser l'utilisateur
  // atterrir sur lundi et devoir swiper pour trouver le jour qui l'intéresse.
  useEffect(() => {
    // Sur téléphone, les jours sont en liste verticale : rien à faire défiler de côté. Sur
    // ordinateur, seulement si la grille déborde (sinon les 7 jours sont déjà visibles).
    if (loading || offset !== 0 || isMobile || !grilleRef.current) return
    if (grilleRef.current.scrollWidth <= grilleRef.current.clientWidth + 1) return
    const cible = grilleRef.current.querySelector('[data-aujourdhui="true"]')
    cible?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' })
  }, [loading, offset, isMobile])

  const enregistrerReponse = async (ev, statut) => {
    const payload = { joueur_id: userId, statut, updated_at: new Date().toISOString(), ...(ev.type === 'entrainement' ? { seance_id: ev.id } : { match_id: ev.id }) }
    return supabase.from('disponibilites').upsert(payload, { onConflict: ev.type === 'entrainement' ? 'joueur_id,seance_id' : 'joueur_id,match_id' }).select('id').single()
  }

  const repondre = async (ev, statut) => {
    // « Blessé » : on demande d'abord la zone, rien n'est enregistré avant la validation.
    if (statut === 'blesse') { setErreurBlessure(''); setBlessureEv(ev); return }
    setSaving(ev.id)
    const avant = mesDispos[ev.id]
    setMesDispos(prev => ({ ...prev, [ev.id]: statut }))
    const { error } = await enregistrerReponse(ev, statut)
    setSaving(null)
    if (error) {
      console.error('disponibilites upsert error:', error)
      alert('Erreur : ' + error.message)
      setMesDispos(prev => ({ ...prev, [ev.id]: avant }))
    }
  }

  const confirmerBlessure = async ({ zone, gravite }) => {
    const ev = blessureEv
    setEnvoiBlessure(true)
    setErreurBlessure('')
    const { data: reponse, error } = await enregistrerReponse(ev, 'blesse')
    if (error || !reponse?.id) {
      console.error('disponibilites upsert error:', error)
      setErreurBlessure("Ta réponse n'a pas pu être enregistrée. Réessaie.")
      setEnvoiBlessure(false)
      return
    }
    setMesDispos(prev => ({ ...prev, [ev.id]: 'blesse' }))
    const { data, error: errDecl } = await supabase.rpc('declarer_blessure', {
      p_zone: zone,
      p_gravite: gravite,
      p_origine: 'sondage',
      p_reponse_id: reponse.id,
      p_reponse_table: 'disponibilites',
    })
    setEnvoiBlessure(false)
    if (errDecl) {
      console.error('declarer_blessure error:', errDecl)
      setErreurBlessure("Ta réponse est enregistrée, mais la blessure n'a pas pu être transmise. Réessaie.")
      return
    }
    setBlessureEv(null)
    setInfoBlessure(
      !data?.equipes_total ? "Réponse enregistrée. Tu n'es dans aucune équipe, aucune blessure n'a été transmise."
      : !data.copies_creees ? 'Cette blessure est déjà signalée.'
      : 'Blessure transmise à ton éducateur.'
    )
    setTimeout(() => setInfoBlessure(''), 6000)
  }

  const evenementsDuJour = (dStr) => [
    ...entrainements.filter(e => e.date === dStr).map(e => ({ ...e, type: 'entrainement', titre: e.description || 'Entraînement' })),
    ...matchs.filter(m => m.date === dStr).map(m => ({ ...m, type: 'match', titre: m.adversaire ? `vs ${m.adversaire}` : 'Match' })),
  ].sort((a, b) => (a.heure || '').localeCompare(b.heure || ''))

  const evenementsSemaine = jours.flatMap(d => evenementsDuJour(dateStr(d)))

  // minWidth: 0 indispensable : sans lui, si un ancêtre est en display:flex,
  // cette carte (élément flex) respecte la largeur min-content de la grille
  // 7 colonnes en dessous (chaque jour a un minWidth fixe) au lieu de la
  // laisser défiler sur elle-même (overflowX:auto plus bas) — et pousse toute
  // la page plus large que l'écran sur mobile. Même piège déjà documenté
  // dans PlanningSemaineWidget.jsx pour sa grille du mois.
  const card = { background: colors2.background.surface, border: `1px solid ${colors2.border.default}`, borderRadius: '16px', padding: '20px', marginBottom: '20px', minWidth: 0 }

  const header = (
    <div style={{ marginBottom: '14px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', marginBottom: '10px' }}>
        <p style={{ margin: 0, fontWeight: 800, fontSize: '14px', color: colors2.text.primary }}>{mode === 'joueur' ? 'Planning de la semaine' : 'Sondage de présence — semaine'}</p>
        {offset !== 0 && <button onClick={() => setOffset(0)} style={{ background: 'none', border: 'none', color: colors2.text.faint, fontSize: '11px', cursor: 'pointer', textDecoration: 'underline', fontFamily: 'Barlow, sans-serif' }}>{vue === 'mois' ? 'Ce mois' : 'Cette semaine'}</button>}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <button onClick={() => setOffset(o => o - 1)} style={{ background: 'transparent', border: `1px solid ${colors2.border.default}`, color: accentColor, borderRadius: '8px', width: '26px', height: '26px', cursor: 'pointer', fontSize: '13px', fontFamily: 'Barlow, sans-serif' }}>‹</button>
          <p style={{ margin: 0, fontSize: '12px', fontWeight: 700, color: colors2.text.faint, minWidth: '150px', textAlign: 'center' }}>{label}</p>
          <button onClick={() => setOffset(o => o + 1)} style={{ background: 'transparent', border: `1px solid ${colors2.border.default}`, color: accentColor, borderRadius: '8px', width: '26px', height: '26px', cursor: 'pointer', fontSize: '13px', fontFamily: 'Barlow, sans-serif' }}>›</button>
        </div>
        {mode === 'joueur' && (
          <div style={{ display: 'flex', background: colors2.background.sunken, borderRadius: '8px', padding: '2px', gap: '2px' }}>
            {[['semaine', 'Semaine'], ['mois', 'Mois']].map(([v, lbl]) => (
              <button key={v} onClick={() => changerVue(v)}
                style={{ padding: '5px 10px', borderRadius: '6px', border: 'none', fontSize: '11px', fontWeight: 600, cursor: 'pointer', fontFamily: 'Barlow, sans-serif', background: vue === v ? accentColor : 'transparent', color: vue === v ? colors2.black : colors2.text.faint }}>
                {lbl}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )

  if (loading) return null

  if (mode === 'educateur' && evenementsSemaine.length === 0) {
    // Semaine sans séance ni match : une seule ligne discrète (avec la navigation de semaine).
    const btnNav = { background: 'transparent', border: `1px solid ${colors2.border.default}`, color: accentColor, borderRadius: '8px', width: '26px', height: '26px', cursor: 'pointer', fontSize: '13px', fontFamily: 'Barlow, sans-serif' }
    return (
      <div style={{ ...card, padding: '10px 14px', display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
        <button onClick={() => setOffset(o => o - 1)} style={btnNav} aria-label="Semaine précédente">‹</button>
        <p style={{ margin: 0, fontSize: '12px', fontWeight: 700, color: colors2.text.faint }}>{label}</p>
        <button onClick={() => setOffset(o => o + 1)} style={btnNav} aria-label="Semaine suivante">›</button>
        <p style={{ margin: 0, fontSize: '13px', color: colors2.text.ghost }}>Aucune séance ni match cette semaine</p>
        {offset !== 0 && <button onClick={() => setOffset(0)} style={{ background: 'none', border: 'none', color: colors2.text.faint, fontSize: '11px', cursor: 'pointer', textDecoration: 'underline', fontFamily: 'Barlow, sans-serif' }}>Cette semaine</button>}
      </div>
    )
  }

  if (mode === 'educateur') {
    return (
      <div style={card}>
        {header}
        {evenementsSemaine.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '24px' }}>
            <p style={{ color: colors2.text.ghost, fontSize: '13px', margin: 0 }}>Aucun entraînement ni match planifié cette semaine</p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {evenementsSemaine.map(ev => (
              <CarteEvenementEducateur key={ev.id} ev={ev} roster={roster} reponses={dispoEquipe[ev.id] || {}}
                ouvert={evenementOuvert === ev.id} onToggle={() => setEvenementOuvert(o => o === ev.id ? null : ev.id)} accentColor={accentColor}
                onVoirFiche={onVoirFiche} isMobile={isMobile} />
            ))}
          </div>
        )}
      </div>
    )
  }

  if (vue === 'mois') {
    // Même rendu que le calendrier éducateur/club (PlanningSemaineWidget) :
    // les événements s'affichent en puces directement dans chaque case, pas
    // de liste séparée en dessous. EvenementsJour est le composant partagé —
    // pas de sondage ici (réservé à la vue semaine), donc pas de callbacks
    // onClickEntrainement/onClickMatch ; le clic sur la case entière ramène
    // sur la semaine correspondante pour répondre.
    return (
      <div style={card}>
        {header}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '4px', minWidth: 0 }}>
          {jours.map(d => {
            const dStr = dateStr(d)
            const ents = entrainements.filter(e => e.date === dStr)
            const mts = matchs.filter(m => m.date === dStr)
            const estAujourdhui = dStr === aujourdhuiStr
            const horsMois = d.getMonth() !== moisCourant
            const vide = ents.length === 0 && mts.length === 0
            return (
              <div key={dStr} onClick={() => !vide && allerVersSemaineDe(d)} style={{
                minHeight: '56px', background: colors2.background.sunken, borderRadius: '10px', padding: '5px',
                border: `1px solid ${estAujourdhui ? accentColor : colors2.border.faint}`,
                opacity: horsMois ? 0.35 : 1, display: 'flex', flexDirection: 'column', gap: '3px',
                cursor: vide ? 'default' : 'pointer', minWidth: 0,
              }}>
                <p style={{ margin: 0, fontSize: '10px', fontWeight: 700, color: estAujourdhui ? accentColor : vide ? colors2.text.ghost : colors2.text.faint }}>{d.getDate()}</p>
                <EvenementsJour ents={ents} mts={mts} evts={[]} compact />
              </div>
            )
          })}
        </div>
      </div>
    )
  }

  return (
    <div style={card}>
      {header}
      {infoBlessure && <p role="status" style={{ margin: '0 0 10px', fontSize: '12px', fontWeight: 600, color: colors2.accent.orange }}>{infoBlessure}</p>}
      <LegendePresence />
      <div ref={grilleRef} className="planning-joueur-grille" style={{
        display: 'grid', gap: '6px', minWidth: 0,
        // Ordinateur : les 7 jours côte à côte (défilement de côté seulement si la fenêtre est
        // étroite). Téléphone : un jour par ligne, du lundi au dimanche.
        gridTemplateColumns: isMobile ? '1fr' : 'repeat(7, minmax(120px, 1fr))',
        ...(isMobile ? {} : {
        overflowX: 'auto', scrollSnapType: 'x proximity', paddingBottom: '4px', scrollbarWidth: 'none', msOverflowStyle: 'none',
        backgroundImage: `linear-gradient(to right, ${colors.background.surface}, ${colors.background.surface}), linear-gradient(to right, ${colors.background.surface}, ${colors.background.surface}), linear-gradient(to right, ${colors.accent.green}55, transparent), linear-gradient(to left, ${colors.accent.green}55, transparent)`,
        backgroundPosition: 'left center, right center, left center, right center',
        backgroundRepeat: 'no-repeat',
        backgroundSize: '24px 100%, 24px 100%, 16px 100%, 16px 100%',
        backgroundAttachment: 'local, local, scroll, scroll',
        }),
      }}>
        {jours.map((d, i) => {
          const dStr = dateStr(d)
          const evs = evenementsDuJour(dStr)
          const estAujourdhui = dStr === aujourdhuiStr
          if (isMobile && evs.length === 0) {
            // Jour sans rien : une seule ligne, pour ne pas allonger la liste.
            return (
              <div key={dStr} data-aujourdhui={estAujourdhui} style={{
                background: colors2.background.sunken, borderRadius: '10px', padding: '8px 12px',
                border: `1px solid ${estAujourdhui ? accentColor : colors2.border.faint}`,
                display: 'flex', alignItems: 'center', gap: '10px',
              }}>
                <p style={{ margin: 0, fontSize: '12px', fontWeight: 700, textTransform: 'uppercase', color: estAujourdhui ? accentColor : colors2.text.ghost }}>{JOURS[i]} {d.getDate()}</p>
                <p style={{ margin: 0, fontSize: '12px', color: colors2.text.ghost }}>Rien de prévu</p>
              </div>
            )
          }
          return (
            <div key={dStr} data-aujourdhui={estAujourdhui} style={{
              minWidth: 0, background: estAujourdhui ? `${accentColor}12` : colors2.background.sunken, borderRadius: '10px', padding: '10px 8px',
              border: `${estAujourdhui ? 2 : 1}px solid ${estAujourdhui ? accentColor : colors2.border.faint}`,
              opacity: evs.length === 0 && !estAujourdhui ? 0.6 : 1,
              display: 'flex', flexDirection: 'column', gap: '6px', scrollSnapAlign: isMobile ? undefined : 'start',
            }}>
              <p style={{ margin: 0, fontSize: isMobile ? '12px' : '10px', fontWeight: 700, textTransform: 'uppercase', color: estAujourdhui ? accentColor : evs.length ? colors2.text.faint : colors2.text.ghost, textAlign: isMobile ? 'left' : 'center' }}>
                {JOURS[i]} {d.getDate()}
              </p>
              {evs.length === 0 ? (
                <p style={{ margin: 0, fontSize: '11px', color: colors2.text.ghost, textAlign: 'center' }}>—</p>
              ) : evs.map(ev => (
                <EvenementJoueur key={ev.id} isMobile={isMobile} ev={ev} statut={mesDispos[ev.id]} onChoisir={s => repondre(ev, s)} saving={saving === ev.id} />
              ))}
            </div>
          )
        })}
      </div>
      {blessureEv && (
        <ChoixZoneBlessure envoiEnCours={envoiBlessure} erreur={erreurBlessure}
          onConfirmer={confirmerBlessure} onAnnuler={() => setBlessureEv(null)} />
      )}
    </div>
  )
}

function EvenementJoueur({ ev, statut, onChoisir, saving, isMobile = false }) {
  const colors = useColors()
  const [ouvert, setOuvert] = useState(false)
  const clos = ev.type === 'entrainement' && sondageEstClos(ev)
  const couleurType = ev.type === 'match' ? colors.accent.blue : colors.accent.green
  const convoque = statut === 'convoque'
  // « Convoqué » est un badge à part : la réponse du joueur est P, A, B ou M.
  const reponse = convoque ? null : OPTIONS_SONDAGE.find(o => o.val === statut)
  const choix = OPTIONS_SONDAGE.filter(o => o.val !== 'convoque')
  const haut = isMobile ? '44px' : '32px'
  return (
    <div style={{ background: colors.background.surface, border: `1px solid ${couleurType}25`, borderRadius: '8px', padding: '8px' }}>
      <p style={{ margin: 0, fontSize: isMobile ? '13px' : '10px', fontWeight: 700, color: couleurType, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{ev.titre}</p>
      <div style={{ display: 'flex', alignItems: 'center', gap: '4px', margin: '1px 0 5px', flexWrap: 'wrap' }}>
        {ev.heure && <p style={{ margin: 0, fontSize: isMobile ? '12px' : '9px', color: colors.text.faint }}>{ev.heure.slice(0, 5)}</p>}
        {ev.type === 'match' && (
          <span style={{ background: ev.domicile ? '#166534' : '#7c2d12', color: '#fff', padding: '1px 5px', borderRadius: '4px', fontSize: '8px', fontWeight: 700 }}>
            {ev.domicile ? 'Domicile' : 'Extérieur'}
          </span>
        )}
        {convoque && (
          <span style={{ background: `${colors.accent.info}25`, color: colors.accent.info, padding: '1px 6px', borderRadius: '4px', fontSize: isMobile ? '11px' : '9px', fontWeight: 700 }}>Convoqué</span>
        )}
      </div>
      {clos ? (
        <p style={{ margin: '5px 0 0', fontSize: isMobile ? '12px' : '9px', color: colors.text.ghost, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}>
          <IconLock size={10} />{reponse ? `Ta réponse : ${reponse.label} · clos` : 'Clos'}
        </p>
      ) : (
        <>
          <button type="button" disabled={saving} aria-expanded={ouvert} onClick={() => setOuvert(o => !o)}
            style={{ width: '100%', minHeight: haut, padding: '4px 8px', borderRadius: '8px', cursor: 'pointer', fontFamily: 'Barlow, sans-serif', fontSize: isMobile ? '13px' : '10px', fontWeight: 700, lineHeight: 1.2,
              background: reponse ? `${reponse.color}25` : 'transparent', border: `1px solid ${reponse ? reponse.color : colors.border.default}`, color: reponse ? reponse.color : colors.text.secondary }}>
            {reponse ? `Ta réponse : ${reponse.label}` : 'Répondre'}
          </button>
          {ouvert && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px', marginTop: '6px' }}>
              {choix.map(opt => {
                const actif = statut === opt.val
                return (
                  <button key={opt.val} type="button" aria-pressed={actif} disabled={saving}
                    onClick={() => { setOuvert(false); onChoisir(opt.val) }}
                    style={{ minHeight: haut, padding: '4px', borderRadius: '8px', background: actif ? `${opt.color}25` : 'transparent', border: `1px solid ${actif ? opt.color : colors.border.default}`, color: opt.color, fontSize: isMobile ? '13px' : '10px', fontWeight: 700, cursor: 'pointer', fontFamily: 'Barlow, sans-serif' }}>
                    {opt.label}
                  </button>
                )
              })}
            </div>
          )}
        </>
      )}
    </div>
  )
}

const SANS_REPONSE = { val: 'sans_reponse', label: 'Sans réponse', color: colors.text.faint }

// Carte détaillée par événement (entraînement/match) : compteurs par statut,
// taux de réponse avec barre de progression, clic → détail des joueurs
// groupés par statut (y compris "sans réponse", qui n'est pas un statut
// stocké mais l'absence de ligne dans `disponibilites` pour ce joueur).
function CarteEvenementEducateur({ ev, roster, reponses, ouvert, onToggle, accentColor, onVoirFiche, isMobile }) {
  const colors = useColors()
  const couleurType = ev.type === 'match' ? colors.accent.blue : colors.accent.green
  const compte = (val) => Object.values(reponses).filter(s => s === val).length
  const repondu = Object.keys(reponses).length
  const total = roster.length
  const sansReponse = Math.max(0, total - repondu)
  const tauxReponse = total > 0 ? Math.round((repondu / total) * 100) : 0
  const couleurTaux = tauxReponse >= 70 ? colors.accent.green : tauxReponse >= 40 ? colors.accent.amber : colors.accent.red
  const dateLabel = new Date(ev.date + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'short' })

  const joueursParStatut = (val) => roster.filter(j => (reponses[j.joueur_id] || 'sans_reponse') === val)

  const boutonVoirSeance = ev.type === 'entrainement' && ev.fiche_id && onVoirFiche && (
    <button onClick={e => { e.stopPropagation(); onVoirFiche(ev.fiche_id) }}
      style={{ background: 'transparent', border: `1px solid ${colors.border.default}`, color: colors.text.secondary, borderRadius: '8px', padding: isMobile ? '5px 12px' : '6px 12px', fontSize: isMobile ? '12px' : '11px', fontWeight: 700, cursor: 'pointer', fontFamily: 'Barlow, sans-serif', whiteSpace: 'nowrap' }}>
      Voir séance{isMobile ? ' →' : ''}
    </button>
  )

  const badges = [...OPTIONS_SONDAGE, SANS_REPONSE].map(opt => {
    const n = opt.val === 'sans_reponse' ? sansReponse : compte(opt.val)
    if (n === 0 && opt.val !== 'present' && opt.val !== 'sans_reponse') return null
    return (
      <div key={opt.val} style={{ background: `${opt.color}18`, border: `1px solid ${opt.color}33`, borderRadius: '8px', padding: '4px 10px', textAlign: 'center', minWidth: '48px' }}>
        <p style={{ margin: 0, color: opt.color, fontWeight: 800, fontSize: '15px', lineHeight: 1 }}>{n}</p>
        <p style={{ margin: '1px 0 0', color: opt.color, fontSize: '9px', fontWeight: 600, opacity: 0.85 }}>{opt.label.split(' ')[0]}</p>
      </div>
    )
  })

  return (
    <div>
      <div onClick={onToggle} style={{
        background: ouvert ? `${accentColor}0d` : colors.background.sunken,
        border: `1px solid ${ouvert ? `${accentColor}55` : colors.border.faint}`,
        borderRadius: ouvert ? '14px 14px 0 0' : '14px', padding: '14px 16px', cursor: 'pointer',
      }}>
        {isMobile ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px' }}>
              <div style={{ minWidth: 0 }}>
                <p style={{ margin: 0, color: couleurType, fontWeight: 700, fontSize: '13px', textTransform: 'capitalize' }}>{dateLabel}</p>
                <p style={{ margin: '2px 0 0', color: colors.text.faint, fontSize: '11px' }}>{ev.heure ? ev.heure.slice(0, 5) : '—'} · {ev.titre}</p>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                <div style={{ textAlign: 'right' }}>
                  <p style={{ margin: 0, color: couleurTaux, fontWeight: 800, fontSize: '18px' }}>{tauxReponse}%</p>
                  <p style={{ margin: 0, color: colors.text.faint, fontSize: '9px' }}>{repondu}/{total}</p>
                </div>
                <span style={{ color: colors.text.faint, fontSize: '16px', transition: 'transform 0.2s', transform: ouvert ? 'rotate(90deg)' : 'none' }}>›</span>
              </div>
            </div>

            {boutonVoirSeance && <div style={{ alignSelf: 'flex-start' }}>{boutonVoirSeance}</div>}

            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              {badges}
            </div>

            <div style={{ height: '4px', background: colors.border.faint, borderRadius: '2px', overflow: 'hidden' }}>
              <div style={{ height: '100%', width: `${tauxReponse}%`, background: couleurTaux, borderRadius: '2px' }} />
            </div>
          </div>
        ) : (
          <>
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
              <div style={{ minWidth: '140px' }}>
                <p style={{ margin: 0, color: couleurType, fontWeight: 700, fontSize: '13px', textTransform: 'capitalize' }}>{dateLabel}</p>
                <p style={{ margin: '2px 0 0', color: colors.text.faint, fontSize: '11px' }}>{ev.heure ? ev.heure.slice(0, 5) : '—'} · {ev.titre}</p>
              </div>

              <div style={{ display: 'flex', gap: '6px', flex: 1, flexWrap: 'wrap' }}>
                {badges}
              </div>

              {boutonVoirSeance}

              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ textAlign: 'right' }}>
                  <p style={{ margin: 0, color: couleurTaux, fontWeight: 700, fontSize: '14px' }}>{tauxReponse}%</p>
                  <p style={{ margin: 0, color: colors.text.faint, fontSize: '9px' }}>{repondu}/{total}</p>
                </div>
                <span style={{ color: colors.text.faint, fontSize: '16px', transition: 'transform 0.2s', transform: ouvert ? 'rotate(90deg)' : 'none' }}>›</span>
              </div>
            </div>

            <div style={{ marginTop: '10px', height: '4px', background: colors.border.faint, borderRadius: '2px', overflow: 'hidden' }}>
              <div style={{ height: '100%', width: `${tauxReponse}%`, background: couleurTaux, borderRadius: '2px' }} />
            </div>
          </>
        )}
      </div>

      {ouvert && (
        <div style={{ background: colors.background.sunken, border: `1px solid ${accentColor}55`, borderTop: 'none', borderRadius: '0 0 14px 14px', padding: '14px 16px' }}>
          {[...OPTIONS_SONDAGE, SANS_REPONSE].map(opt => {
            const js = joueursParStatut(opt.val)
            if (js.length === 0) return null
            return (
              <div key={opt.val} style={{ marginBottom: '12px' }}>
                <p style={{ margin: '0 0 6px', color: opt.color, fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.6px' }}>{opt.label} ({js.length})</p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {js.map(j => (
                    <div key={j.id} style={{ background: `${opt.color}18`, border: `1px solid ${opt.color}33`, borderRadius: '8px', padding: '5px 10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <div style={{ width: '22px', height: '22px', borderRadius: '50%', background: `${opt.color}33`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '10px', fontWeight: 700, color: opt.color, flexShrink: 0 }}>
                        {(j.prenom?.[0] || '') + (j.nom?.[0] || '')}
                      </div>
                      <p style={{ margin: 0, color: colors.text.primary, fontSize: '12px', fontWeight: 600 }}>{j.prenom} {j.nom}</p>
                    </div>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
