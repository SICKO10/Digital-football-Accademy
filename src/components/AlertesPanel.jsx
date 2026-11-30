import { useState, useEffect } from 'react'
import { etatCartons } from '../lib/disciplineCartons'
import { cartonsCompteDansMatch } from '../lib/sanctions'
import { supabase } from '../supabase'
import { useColors } from '../lib/theme'
import { useAlertesMasquees } from '../hooks/useAlertesMasquees'
import DecisionsASaisir from './discipline/DecisionsASaisir'

// Icônes locales (pas d'emoji, cf. mémoire "no emojis in new UI") — même style
// que les Ico* déjà présents dans DashboardEducateur.jsx, dupliquées ici plutôt
// qu'importées : ce fichier ne les exporte pas et ce composant doit rester
// autonome (aucune dépendance vers le fichier page qui le consomme).
const IcoShirt2       = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 3l5 4-3 3-2-2v12a1 1 0 01-1 1H9a1 1 0 01-1-1V8l-2 2-3-3 5-4a4 4 0 008 0z"/></svg>
const IcoBus2         = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="6" width="18" height="10" rx="2"/><path d="M3 11h18"/><circle cx="7.5" cy="18.5" r="1.5"/><circle cx="16.5" cy="18.5" r="1.5"/></svg>
const IcoCalendarEvt  = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
const IcoBell         = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8a6 6 0 00-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 01-3.46 0"/></svg>
const IcoClipboard    = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="8" y="2" width="8" height="4" rx="1"/><path d="M9 4H6a2 2 0 00-2 2v14a2 2 0 002 2h12a2 2 0 002-2V6a2 2 0 00-2-2h-3"/><line x1="9" y1="11" x2="15" y2="11"/><line x1="9" y1="15" x2="15" y2="15"/></svg>
const IcoRepeat       = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 2l4 4-4 4"/><path d="M3 11V9a4 4 0 014-4h14"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v2a4 4 0 01-4 4H3"/></svg>
const IcoCheck        = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
// Deux petits cartons jaunes dessinés (pas d'emoji) pour les alertes de cartons.
const IcoCartons      = ({ couleur }) => <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="10" height="14" rx="1.5" transform="rotate(-10 8 12)" fill={couleur}/><rect x="11" y="5" width="10" height="14" rx="1.5" transform="rotate(8 16 12)" fill={couleur} stroke="rgba(0,0,0,0.18)" strokeWidth="0.75"/></svg>
const IcoHeart        = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z"/></svg>

// Panneau d'alertes de l'accueil éducateur, remplace l'ancien "Dernières
// réponses aux sondages" (peu actionnable — juste un historique). Regroupe des
// signaux qui appellent réellement une action :
// - Cartons jaunes (2+ = risque de suspension) : dérivé de `matchs` (déjà
//   chargé par le parent avec stats_match imbriqué), aucune requête ici.
// - Équipement prêt à récupérer, filtré à ce seul éducateur (equipement_commandes
//   est scopé au club entier, qui peut avoir plusieurs éducateurs).
// - Déplacements dont la capacité des véhicules assignés est insuffisante par
//   rapport à nb_personnes — même calcul que Deplacements.jsx (capaciteVehicule).
// - Événements du club marqués visibles aux éducateurs (evenements_club).
//
// Volontairement absent : les créneaux de terrain libérés ont déjà leur propre
// widget dédié et éprouvé (TerrainsLiberesWidget, avec abonnement realtime) —
// dupliquer cette requête ici aurait fait cohabiter deux implémentations du
// même signal, à faire diverger avec le temps.
// onResume (optionnel) : reçoit le décompte des alertes réellement affichées
// ici (après masquage), par catégorie — pour le résumé compact du briefing
// (accueil éducateur). Aucune donnée en plus, aucune priorité calculée :
// uniquement le nombre d'éléments de chaque catégorie de ce panneau.
// compact (optionnel) : sans en-tête (le parent porte le titre) et liste
// répartie en colonnes pour rester basse — mêmes alertes, mêmes actions.
export default function AlertesPanel({ educateurId, clubId, joueurs = [], matchs = [], setActiveSection, onResume, compact = false }) {
  const colors = useColors()
  const { masquees, masquer } = useAlertesMasquees()
  const [commandesPretes, setCommandesPretes] = useState([])
  const [deplacementsRisque, setDeplacementsRisque] = useState([])
  const [evenements, setEvenements] = useState([])
  const [mesTaches, setMesTaches] = useState([])
  const [mesResponsabilites, setMesResponsabilites] = useState([])
  const [rdvMedicaux, setRdvMedicaux] = useState([])
  const [evenementOuvert, setEvenementOuvert] = useState(null)
  const [tacheOuverte, setTacheOuverte] = useState(null)
  const [loading, setLoading] = useState(true)
  const [nbDecisions, setNbDecisions] = useState(0)

  useEffect(() => {
    const charger = async () => {
      if (!educateurId) { setLoading(false); return }
      const idsRoster = new Set(joueurs.map(j => j.joueur_id).filter(Boolean))
      const aujourdhui = new Date().toISOString().slice(0, 10)

      const [{ data: commandes }, { data: deps }, { data: vehicules }, { data: evts }, { data: taches }, { data: resps }, { data: rdvs }] = await Promise.all([
        clubId
          ? supabase.from('equipement_commandes').select('id, destinataire_id, destinataire_nom, statut').eq('club_id', clubId).eq('statut', 'pret')
          : Promise.resolve({ data: [] }),
        supabase.from('deplacements').select('id, lieu_destination, date_depart, nb_personnes, vehicule').eq('educateur_id', educateurId).gte('date_depart', aujourdhui),
        clubId
          ? supabase.from('vehicules').select('plaque, capacite').eq('club_id', clubId)
          : Promise.resolve({ data: [] }),
        clubId
          ? supabase.from('evenements_club').select('id, titre, description, date, heure, lieu').eq('club_id', clubId).eq('visible_educateurs', true).gte('date', aujourdhui).order('date').limit(3)
          : Promise.resolve({ data: [] }),
        // Tâches ponctuelles et responsabilités récurrentes du club assignées
        // à cet éducateur (cf. TachesClub.jsx, dashboard club) — seulement
        // quand le responsable est un membre réel de la plateforme
        // (responsable_id renseigné) ; les responsables saisis en texte libre
        // n'ont personne à notifier ici.
        clubId
          ? supabase.from('taches_club').select('id, titre, emoji, echeance, statut').eq('club_id', clubId).eq('responsable_id', educateurId).neq('statut', 'terminee').order('echeance', { ascending: true, nullsFirst: false })
          : Promise.resolve({ data: [] }),
        clubId
          ? supabase.from('responsabilites_club').select('id, domaine, emoji, tache').eq('club_id', clubId).eq('responsable_id', educateurId)
          : Promise.resolve({ data: [] }),
        // Rdv médicaux à venir programmés sur les blessures de cet éducateur
        // (par lui ou par le joueur lui-même, cf. educateur_lit_tout_suivi,
        // supabase_sante_rdv_medical.sql) — informe même quand c'est le
        // joueur qui a programmé le rdv de son côté.
        supabase.from('suivi_medical')
          .select('id, date_consultation, heure_rdv, blessures!inner(equipe_joueur_id, type_blessure, educateur_id)')
          .eq('statut', 'prevu').eq('blessures.educateur_id', educateurId).gte('date_consultation', aujourdhui)
          .order('date_consultation'),
      ])

      setCommandesPretes((commandes || []).filter(c => idsRoster.has(c.destinataire_id)))

      // Même règle que capaciteVehicule dans Deplacements.jsx : d.vehicule peut
      // combiner plusieurs plaques ("PLAQUE1 + PLAQUE2"), null si aucun véhicule
      // assigné ou si une plaque ne correspond à aucun véhicule du parc.
      const capaciteVehicule = (d) => {
        if (!d.vehicule) return null
        const plaques = d.vehicule.split('+').map(p => p.trim()).filter(Boolean)
        const capacites = plaques.map(p => vehicules?.find(v => v.plaque === p)?.capacite)
        if (capacites.some(c => c == null)) return null
        return capacites.reduce((sum, c) => sum + c, 0)
      }
      setDeplacementsRisque(
        (deps || [])
          .map(d => ({ ...d, cap: capaciteVehicule(d) }))
          .filter(d => d.cap !== null && d.nb_personnes > d.cap)
      )

      setEvenements(evts || [])
      setMesTaches(taches || [])
      setMesResponsabilites(resps || [])
      setRdvMedicaux(rdvs || [])
      setLoading(false)
    }
    charger()
  }, [educateurId, clubId, joueurs, matchs])

  // Cartons jaunes : règle des 3 mois (disciplineCartons.js). Les cartons restent
  // dans l'historique, seul le calcul écarte ceux dont la période est écoulée.
  const datesJaunesParJoueur = {}
  matchs.forEach(m => (m.stats_match || []).forEach(s => {
    if (s.carton_jaune && m.date && cartonsCompteDansMatch(m.competition)) (datesJaunesParJoueur[s.joueur_id] ||= []).push(m.date)
  }))
  const aujourdHuiIso = new Date().toLocaleDateString('sv-SE')
  const dateCourte = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })
  const cartonsAlerte = Object.entries(datesJaunesParJoueur)
    .map(([joueurId, dates]) => {
      const j = joueurs.find(j => j.id === joueurId)
      return { id: joueurId, nom: j ? `${j.prenom} ${j.nom}` : 'Joueur', ...etatCartons(dates, aujourdHuiIso) }
    })
    .filter(c => c.etat !== 'aucun')
  const TEXTES_CARTON = {
    menace: c => ({ titre: `Attention : ${c.nom} est sous la menace d'une suspension au prochain avertissement`, sousTitre: `2 cartons jaunes en moins de 3 mois, le plus ancien sort de la période le ${dateCourte(c.echeance)}`, couleur: colors.accent.amber }),
    trois: c => ({ titre: `${c.nom} : 3 avertissements`, sousTitre: 'Suspension potentielle, en attente de confirmation de la commission de discipline', couleur: colors.accent.red }),
    fin_menace: c => ({ titre: `${c.nom} n'est plus sous la menace d'un troisième carton jaune`, sousTitre: `Période de 3 mois écoulée depuis le ${dateCourte(c.finLe)}`, couleur: colors.accent.green }),
  }

  const alertes = [
    ...cartonsAlerte.map(c => {
      const t = TEXTES_CARTON[c.etat](c)
      return {
        id: `carton_${c.id}_${c.etat}_${c.echeance || c.finLe}`, Icon: () => <IcoCartons couleur={t.couleur} />, couleur: t.couleur,
        titre: t.titre, sousTitre: t.sousTitre,
        onClick: () => setActiveSection?.('stats'),
      }
    }),
    ...commandesPretes.map(c => ({
      id: `materiel_${c.id}`, Icon: IcoShirt2, couleur: colors.accent.green,
      titre: `Pack prêt — ${c.destinataire_nom || 'joueur'}`,
      sousTitre: 'En attente de récupération',
      onClick: () => setActiveSection?.('materiel'),
    })),
    ...deplacementsRisque.map(d => ({
      id: `deplacement_${d.id}`, Icon: IcoBus2, couleur: colors.accent.red,
      titre: `Déplacement — ${d.lieu_destination || 'destination à préciser'}`,
      sousTitre: `${d.nb_personnes} personnes pour ${d.cap} place${d.cap > 1 ? 's' : ''}`,
      onClick: () => setActiveSection?.('deplacements'),
    })),
    ...evenements.map(e => ({
      id: `evenement_${e.id}`, Icon: IcoCalendarEvt, couleur: colors.accent.purpleLight,
      titre: e.titre,
      sousTitre: new Date(`${e.date}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }),
      onClick: () => setEvenementOuvert(e),
    })),
    ...mesTaches.map(t => {
      const enRetard = t.echeance && t.echeance < new Date().toISOString().slice(0, 10)
      return {
        id: `tache_${t.id}`, Icon: IcoClipboard, couleur: enRetard ? colors.accent.red : colors.accent.blue,
        titre: `${t.emoji || '✅'} ${t.titre}`,
        sousTitre: t.echeance
          ? `${enRetard ? 'En retard — ' : 'Échéance '}${new Date(`${t.echeance}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}`
          : 'Tâche qui vous a été confiée',
        onClick: () => setTacheOuverte({ type: 'tache', ...t }),
      }
    }),
    ...mesResponsabilites.map(r => ({
      id: `responsabilite_${r.id}`, Icon: IcoRepeat, couleur: colors.accent.blue,
      titre: `${r.emoji || '📋'} ${r.tache}`,
      sousTitre: r.domaine || 'Responsabilité qui vous a été confiée',
      onClick: () => setTacheOuverte({ type: 'responsabilite', ...r }),
    })),
    ...rdvMedicaux.map(r => {
      const j = joueurs.find(j => j.id === r.blessures?.equipe_joueur_id)
      const estAujourdhui = r.date_consultation === new Date().toISOString().slice(0, 10)
      return {
        id: `rdv_medical_${r.id}`, Icon: IcoHeart, couleur: colors.accent.orange,
        titre: `Rdv médical — ${j ? `${j.prenom} ${j.nom}` : 'Joueur'}${r.blessures?.type_blessure ? ` (${r.blessures.type_blessure})` : ''}`,
        sousTitre: `${estAujourdhui ? "Aujourd'hui" : new Date(`${r.date_consultation}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}${r.heure_rdv ? ` · ${r.heure_rdv.slice(0, 5)}` : ''}`,
        onClick: () => setActiveSection?.('sante'),
      }
    }),
  ].filter(a => !masquees.has(a.id))

  // Catégorie = préfixe de l'id déjà attribué à chaque alerte ci-dessus.
  const CATEGORIES = ['carton', 'materiel', 'deplacement', 'evenement', 'tache', 'responsabilite', 'rdv_medical']
  const parCategorie = {}
  alertes.forEach(a => {
    const cat = CATEGORIES.find(c => a.id.startsWith(`${c}_`))
    if (cat) parCategorie[cat] = (parCategorie[cat] || 0) + 1
  })
  if (nbDecisions > 0) parCategorie.decision_discipline = nbDecisions
  const cleResume = loading ? null : JSON.stringify(parCategorie)
  useEffect(() => {
    if (cleResume === null || !onResume) return
    const decompte = JSON.parse(cleResume)
    onResume({ total: Object.values(decompte).reduce((s, n) => s + n, 0), parCategorie: decompte })
    // onResume volontairement hors dépendances : seul un changement réel du
    // décompte doit notifier le parent (pas une nouvelle référence de callback).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cleResume])

  if (loading) return null

  return (
    <div>
      {!compact && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
          <p style={{ fontWeight: 700, fontSize: '13px', margin: 0, display: 'flex', alignItems: 'center', gap: '6px' }}><IcoBell /> Alertes & infos</p>
          {alertes.length + nbDecisions > 0 && (
            <span style={{ background: colors.accent.red, color: '#fff', fontSize: '10px', fontWeight: 800, padding: '2px 8px', borderRadius: '20px' }}>{alertes.length + nbDecisions}</span>
          )}
        </div>
      )}

      {/* Décision de la commission : président ou responsable du club seulement.
          Un éducateur sans club garde la saisie (il n'a personne au-dessus de lui). */}
      {!clubId && <DecisionsASaisir onCount={setNbDecisions} />}

      {alertes.length === 0 ? (
        nbDecisions > 0 ? null : <p style={{ color: colors.text.disabled, fontSize: '12px', margin: 0 }}>Aucune alerte pour le moment.</p>
      ) : (
        <div style={compact
          ? { display: 'flex', flexDirection: 'column', background: colors.background.surface, border: `1px solid ${colors.border.subtle}`, borderRadius: '12px', overflow: 'hidden' }
          : { display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {alertes.map((a, i) => (
            <div key={a.id} onClick={a.onClick}
              style={compact
                ? { display: 'flex', alignItems: 'center', gap: '12px', padding: '10px 14px', borderTop: i === 0 ? 'none' : `1px solid ${colors.border.subtle}`, cursor: 'pointer', minWidth: 0 }
                : { display: 'flex', alignItems: 'center', gap: '10px', padding: '10px', background: colors.background.raised, border: `1px solid ${a.couleur}30`, borderLeft: `3px solid ${a.couleur}`, borderRadius: '10px', cursor: 'pointer', minWidth: 0 }}>
              <span style={{ color: a.couleur, flexShrink: 0, display: 'flex' }}><a.Icon /></span>
              <div style={{ minWidth: 0, flex: 1 }}>
                <p style={{ margin: 0, fontSize: '13px', fontWeight: 600, color: colors.text.primary, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.titre}</p>
                <p style={{ margin: '2px 0 0', fontSize: '11px', color: colors.text.faint }}>{a.sousTitre}</p>
              </div>
              <button onClick={e => { e.stopPropagation(); masquer(a.id) }} title="Marquer comme vu" aria-label="Marquer comme vu"
                style={{ flexShrink: 0, width: '26px', height: '26px', borderRadius: '50%', border: `1px solid ${colors.border.default}`, background: colors.background.surface, color: colors.text.faint, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', padding: 0 }}>
                <IcoCheck />
              </button>
            </div>
          ))}
        </div>
      )}

      {evenementOuvert && (
        <div onClick={() => setEvenementOuvert(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>
          <div onClick={e => e.stopPropagation()} style={{ background: colors.background.surface, border: `1px solid ${colors.border.default}`, borderRadius: '16px', padding: '24px', width: '100%', maxWidth: '420px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px' }}>
              <p style={{ margin: 0, fontWeight: 700, fontSize: '16px' }}>{evenementOuvert.titre}</p>
              <button onClick={() => setEvenementOuvert(null)} style={{ background: 'none', border: 'none', color: colors.text.faint, fontSize: '20px', cursor: 'pointer' }}>✕</button>
            </div>
            <p style={{ color: colors.accent.purpleLight, fontSize: '13px', margin: '0 0 12px' }}>
              {new Date(`${evenementOuvert.date}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}
              {evenementOuvert.heure ? ` · ${evenementOuvert.heure.slice(0, 5)}` : ''}
              {evenementOuvert.lieu ? ` · ${evenementOuvert.lieu}` : ''}
            </p>
            {evenementOuvert.description && <p style={{ color: colors.text.secondary, fontSize: '14px', lineHeight: 1.6, margin: 0 }}>{evenementOuvert.description}</p>}
          </div>
        </div>
      )}

      {tacheOuverte && (
        <div onClick={() => setTacheOuverte(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>
          <div onClick={e => e.stopPropagation()} style={{ background: colors.background.surface, border: `1px solid ${colors.border.default}`, borderRadius: '16px', padding: '24px', width: '100%', maxWidth: '420px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px' }}>
              <p style={{ margin: 0, fontWeight: 700, fontSize: '16px' }}>
                {tacheOuverte.emoji || (tacheOuverte.type === 'tache' ? '✅' : '📋')} {tacheOuverte.type === 'tache' ? tacheOuverte.titre : tacheOuverte.tache}
              </p>
              <button onClick={() => setTacheOuverte(null)} style={{ background: 'none', border: 'none', color: colors.text.faint, fontSize: '20px', cursor: 'pointer' }}>✕</button>
            </div>
            <p style={{ color: colors.accent.blue, fontSize: '13px', margin: '0 0 4px' }}>
              {tacheOuverte.type === 'tache' ? 'Tâche confiée par le club' : 'Responsabilité confiée par le club'}
            </p>
            {tacheOuverte.type === 'tache' && tacheOuverte.echeance && (
              <p style={{ color: colors.text.secondary, fontSize: '13px', margin: 0 }}>
                Échéance : {new Date(`${tacheOuverte.echeance}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}
              </p>
            )}
            {tacheOuverte.type === 'responsabilite' && tacheOuverte.domaine && (
              <p style={{ color: colors.text.secondary, fontSize: '13px', margin: 0 }}>Domaine : {tacheOuverte.domaine}</p>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
