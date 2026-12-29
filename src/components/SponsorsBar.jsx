import { useState, useEffect, useRef } from 'react'
import { supabase } from '../supabase'
import { useColors } from '../lib/theme'
import { alpha } from '../tokens'
import { saisonActuelle } from '../lib/saison'
import { useWindowWidth } from '../hooks/useWindowWidth'
import { useIsMobileOrTablet } from '../hooks/useIsMobileOrTablet'

// Bandeau "Nos partenaires" — lu via la RPC sponsors_bandeau (cf.
// supabase_sponsors_phase1_fonctions_rpc.sql), jamais directement dans la
// table : sponsors porte aussi des données de contrat (contacts, montant,
// paiements, documents, token du portail) réservées au club et à son staff.
// La RPC ne renvoie que les 6 champs publics, et seulement aux membres du
// club (club, staff, éducateur/dirigeant/joueur/parent affiliés) ; pour un
// non-membre elle renvoie une liste vide, comme un club sans sponsor.
//
// Couleurs 100% tokens (colors.*, cf. src/lib/theme.js) — s'adapte tout seul
// au thème clair/sombre courant, pas de isDark en dur : un simple joueur qui
// bascule en thème clair verrait sinon un bandeau resté "câblé sombre".
// L'ambre reste volontairement fixe (colors.accent.amber) — c'est la couleur
// de marque du bandeau partenaire, pas celle du club/dashboard courant.
// sobre (optionnel) : bandeau blanc à bordure fine, sans halo ni animation
// (accueil éducateur) ; sans l'option, rendu d'origine.
// Affichages (R8) : au plus un par fiche et par jour dans ce navigateur. Le
// plafond réel est côté base (compter_affichages) ; ici on évite seulement
// d'appeler à chaque page. Échec silencieux : le bandeau ne doit jamais casser.
function compterAffichages(clubId, liste) {
  if (!liste.length) return
  try {
    const jour = new Date().toISOString().slice(0, 10)
    const cle = `df_affichages_${clubId}`
    let vus = {}
    try { vus = JSON.parse(localStorage.getItem(cle) || '{}') } catch { vus = {} }
    if (vus.jour !== jour) vus = { jour, ids: [] }
    const nouveaux = liste.map(s => s.id).filter(id => !vus.ids.includes(id))
    if (!nouveaux.length) return
    supabase.rpc('compter_affichages', { p_club_id: clubId, p_saison: saisonActuelle(), p_sponsor_ids: nouveaux })
      .then(({ error }) => {
        if (error) return
        try { localStorage.setItem(cle, JSON.stringify({ jour, ids: [...vus.ids, ...nouveaux] })) } catch { /* stockage indisponible */ }
      })
  } catch { /* rien */ }
}

// onPresence(hauteurPx) : facultatif. Le dashboard hôte est prévenu de la hauteur occupée en bas de
// l'écran (0 quand aucun sponsor n'est affiché) pour réserver la place sous son contenu et
// remonter le bouton d'aide. tutoiement : « de ton club » au lieu de « de votre club » (espace joueur).
export default function SponsorsBar({ clubId, sidebarWidth = 0, sobre = false, decalageBas = 0, onPresence, tutoiement = false }) {
  const colors = useColors()
  const isMobile = useWindowWidth() < 640
  // Même seuil que la sidebar des dashboards (position: sticky, colonne
  // persistante) : en dessous, elle bascule en drawer hors-écran et le
  // bandeau peut légitimement prendre toute la largeur ; au-dessus, elle
  // reste affichée en permanence et le bandeau "position: fixed" (relatif
  // au viewport, pas à la colonne de contenu) doit s'arrêter à son bord
  // pour ne pas passer par-dessus les dernières rubriques du menu.
  const sidebarPersistante = !useIsMobileOrTablet()
  const [sponsors, setSponsors] = useState([])
  const [current, setCurrent] = useState(0)
  const [visible, setVisible] = useState(true)
  const [enPause, setEnPause] = useState(false) // survol ou focus : la rotation s'arrête, le temps de cliquer
  const timerRef = useRef(null)

  useEffect(() => {
    if (!clubId) return
    // Même filtre et même tri qu'avant (club, saison courante, affichés en
    // bandeau, ordre_bandeau croissant), appliqués côté serveur.
    supabase.rpc('sponsors_bandeau', { p_club_id: clubId, p_saison: saisonActuelle() })
      .then(({ data }) => {
        const liste = data || []
        setSponsors(liste); setCurrent(0)
        compterAffichages(clubId, liste)
      })
  }, [clubId])

  // Place occupée en bas de l'écran, signalée au dashboard hôte (0 sans sponsor, et au démontage).
  const hauteurBarre = sponsors.length ? (isMobile ? 56 : 68) : 0
  useEffect(() => {
    if (!onPresence) return undefined
    onPresence(hauteurBarre)
    return () => onPresence(0)
  }, [hauteurBarre, onPresence])

  // Rotation automatique si plusieurs sponsors (arrêtée pendant le survol)
  useEffect(() => {
    if (sponsors.length <= 1 || enPause) return
    timerRef.current = setInterval(() => {
      setVisible(false)
      setTimeout(() => {
        setCurrent(i => (i + 1) % sponsors.length)
        setVisible(true)
      }, 350)
    }, 5000)
    return () => clearInterval(timerRef.current)
  }, [sponsors.length, enPause])

  if (!sponsors.length) return null

  const sponsor = sponsors[current] || sponsors[0]
  const amber = colors.accent.amber

  // Fire-and-forget : le lien s'ouvre dans un nouvel onglet (target="_blank")
  // qu'il y ait erreur d'insertion ou non, pas la peine de bloquer/attendre
  // avec preventDefault(). cf. supabase_sponsors_clics.sql — utilisé par
  // StatsSponsors.jsx (GestionSponsors.jsx, onglet Statistiques).
  const loggerClic = (type) => {
    supabase.from('sponsor_clics_log').insert({ sponsor_id: sponsor.id, club_id: clubId, type }).then(() => {})
  }

  return (
    <div onMouseEnter={() => setEnPause(true)} onMouseLeave={() => setEnPause(false)} onFocus={() => setEnPause(true)} onBlur={() => setEnPause(false)} style={{
      position: 'fixed', left: sidebarPersistante ? sidebarWidth : 0, right: 0, bottom: decalageBas ? `calc(${decalageBas}px + env(safe-area-inset-bottom, 0px))` : 0, zIndex: 30,
      background: sobre ? colors.background.surface : `linear-gradient(to right, ${colors.background.sunken}, ${colors.background.surface}, ${colors.background.sunken})`,
      boxShadow: sobre ? 'none' : `0 -1px 0 0 ${amber}${alpha.medium}, 0 -8px 32px rgba(0,0,0,0.45)`,
      borderTop: sobre ? `1px solid ${colors.border.subtle}` : undefined,
      // Sans ça, la barre s'arrête au-dessus de la zone du bandeau
      // d'accueil (home indicator) sur iPhone — le fond blanc par défaut
      // de la page apparaît sous la barre, "autour" de la bannière sponsor.
      // Le contenu (icônes, texte) garde une hauteur fixe ci-dessous ; ce
      // padding ne fait qu'étendre le fond sombre jusqu'au vrai bord.
      paddingBottom: decalageBas ? 0 : 'env(safe-area-inset-bottom, 0px)',
    }}>
      <div style={{
        height: isMobile ? 56 : 68,
        display: 'flex', alignItems: 'center',
        padding: isMobile ? '0 14px' : '0 24px',
      }}>
      <style>{`
        @keyframes sb-shimmer { 0% { background-position: -400px 0 } 100% { background-position: 400px 0 } }
        @keyframes sb-pulse-dot { 0%, 100% { opacity: 1; transform: scale(1) } 50% { opacity: 0.5; transform: scale(0.75) } }
        @keyframes sb-progress { from { transform: scaleX(0) } to { transform: scaleX(1) } }
        @media (prefers-reduced-motion: reduce) { .sb-anim { animation: none !important; } .sb-progress { display: none !important; } }
        @keyframes sb-glow { 0%, 100% { box-shadow: 0 0 16px 0px ${amber}${alpha.subtle} } 50% { box-shadow: 0 0 28px 4px ${amber}${alpha.light} } }
        .sb-logo-wrap:hover .sb-logo { opacity: 1 !important; transform: scale(1.05) !important; }
        .sb-cta:hover { background: ${amber}${alpha.soft} !important; border-color: ${amber}${alpha.medium} !important; }
      `}</style>

      {/* Shimmer top-border */}
      {!sobre && <div style={{
        position: 'absolute', top: 0, left: 0, right: 0, height: 1,
        background: `linear-gradient(90deg, transparent 0%, ${amber}00 10%, ${amber}${alpha.medium} 40%, ${amber}e6 50%, ${amber}${alpha.medium} 60%, ${amber}00 90%, transparent 100%)`,
        backgroundSize: '800px 1px',
        animation: 'sb-shimmer 3.5s linear infinite',
      }} />}

      {/* Fine ligne qui se remplit pendant les 5 secondes d'un sponsor : on voit que le bandeau défile */}
      {sponsors.length > 1 && (
        <div key={current} className="sb-progress" aria-hidden="true" style={{
          position: 'absolute', left: 0, right: 0, bottom: 0, height: 2, background: amber, opacity: 0.55,
          transformOrigin: 'left center', animation: 'sb-progress 5s linear forwards', animationPlayState: enPause ? 'paused' : 'running',
        }} />
      )}

      {/* ─── GAUCHE : badge "Partenaire officiel" ─── */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: isMobile ? 0 : 180, flexShrink: 0 }}>
        {!sobre && <div style={{ width: 6, height: 6, borderRadius: '50%', background: amber, flexShrink: 0, animation: 'sb-pulse-dot 2s ease-in-out infinite' }} className="sb-anim" />}
        {!isMobile ? (
          <div>
            <div style={{ fontSize: 8, fontWeight: 800, letterSpacing: '0.14em', textTransform: 'uppercase', color: sobre ? colors.text.faint : amber, lineHeight: 1 }}>
              Partenaire officiel
            </div>
            <div style={{ fontSize: 9, fontWeight: 500, letterSpacing: '0.04em', color: colors.text.disabled, marginTop: 3 }}>
              {tutoiement ? 'de ton club' : 'de votre club'}
            </div>
          </div>
        ) : (
          <span style={{ fontSize: 8, fontWeight: 800, letterSpacing: '0.12em', textTransform: 'uppercase', color: sobre ? colors.text.faint : amber, lineHeight: 1.1, maxWidth: 52 }}>
            Partenaire
          </span>
        )}
      </div>

      {/* ─── CENTRE : sponsor (bannière plein format, logo ou nom) ─── */}
      <div style={{
        flex: 1, display: 'flex', justifyContent: 'center', alignItems: 'center', minWidth: 0,
        height: '100%', overflow: 'hidden',
        opacity: visible ? 1 : 0,
        transform: visible ? 'translateY(0)' : 'translateY(4px)',
        transition: 'opacity 0.35s ease, transform 0.35s ease',
      }}>
        {sponsor.lien_url ? (
          <a href={sponsor.lien_url} target="_blank" rel="noreferrer" onClick={() => loggerClic('banniere')} className="sb-logo-wrap" style={{ display: 'flex', width: '100%', height: '100%', justifyContent: 'center', alignItems: 'center', textDecoration: 'none', minWidth: 0 }}>
            <SponsorInner sponsor={sponsor} colors={colors} isMobile={isMobile} sobre={sobre} />
          </a>
        ) : (
          <div className="sb-logo-wrap" style={{ display: 'flex', width: '100%', height: '100%', justifyContent: 'center', alignItems: 'center', minWidth: 0 }}>
            <SponsorInner sponsor={sponsor} colors={colors} isMobile={isMobile} sobre={sobre} />
          </div>
        )}
      </div>

      {/* ─── DROITE : CTA + pagination ─── */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: isMobile ? 0 : 180, justifyContent: 'flex-end', flexShrink: 0 }}>
        {sponsor.lien_url && !isMobile && (
          <a href={sponsor.lien_url} target="_blank" rel="noreferrer" onClick={() => loggerClic('cta')} className="sb-cta" style={{
            textDecoration: 'none', fontSize: 10, fontWeight: 700, color: amber, padding: '5px 12px', borderRadius: 8,
            border: `1px solid ${amber}${alpha.light}`, background: `${amber}${alpha.faint}`,
            letterSpacing: '0.04em', transition: 'all 0.15s', whiteSpace: 'nowrap',
          }}>
            Découvrir →
          </a>
        )}

        {sponsors.length > 1 && (
          <div style={{ display: 'flex', gap: 5, alignItems: 'center' }}>
            {sponsors.map((_, i) => (
              <button key={i} onClick={() => { setCurrent(i); setVisible(true) }} style={{
                width: i === current ? 16 : 5, height: 5, borderRadius: 3, border: 'none', cursor: 'pointer',
                background: i === current ? amber : colors.border.default,
                transition: 'all 0.3s ease', padding: 0,
              }} />
            ))}
          </div>
        )}
      </div>
      </div>
    </div>
  )
}

// Sous-composant : bannière large (prend le pas si renseignée), sinon logo,
// sinon nom stylisé.
function SponsorInner({ sponsor, colors, isMobile, sobre }) {
  if (sponsor.banniere_url) {
    // 'contain' testé puis abandonné : la bannière source (large, ratio type
    // 1536x270) porte une zone blanche/transparente importante au-dessus de
    // la bande sombre elle-même — avec 'contain', c'est TOUTE l'image (marge
    // blanche comprise) qu'il faut faire rentrer dans la barre, donc encore
    // plus de blanc visible qu'avant. 'cover' (le blanc autour venait plutôt
    // du safe-area iOS, corrigé séparément, cf. 8372e68) reste le moins pire
    // tant que l'image source n'est pas recadrée sur la seule bande sombre.
    return (
      <img className="sb-logo" src={sponsor.banniere_url} alt={sponsor.entreprise} style={{
        width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center',
        display: 'block', transition: 'transform 0.3s ease',
      }} />
    )
  }
  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 10, minWidth: 0,
      padding: isMobile ? '5px 14px' : '6px 20px', borderRadius: 12,
      background: colors.background.raised, border: `1px solid ${colors.border.subtle}`,
      animation: sobre ? undefined : 'sb-glow 3s ease-in-out infinite',
    }} className="sb-anim">
      {sponsor.logo_url ? (
        <img className="sb-logo" src={sponsor.logo_url} alt={sponsor.entreprise} style={{
          height: isMobile ? 24 : 30, maxWidth: isMobile ? 80 : 120, objectFit: 'contain',
          opacity: 0.88, transition: 'opacity 0.2s, transform 0.2s',
        }} />
      ) : (
        <span style={{
          color: colors.text.primary, fontSize: isMobile ? 12 : 15, fontWeight: 900, letterSpacing: '0.02em',
          textTransform: 'uppercase', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
        }}>
          {sponsor.entreprise}
        </span>
      )}
      {sponsor.accroche && (
        <span style={{
          color: colors.text.secondary, fontSize: isMobile ? 11 : 13, fontWeight: 500, minWidth: 0,
          whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: isMobile ? 150 : 320,
        }}>
          {sponsor.accroche}
        </span>
      )}
    </div>
  )
}
