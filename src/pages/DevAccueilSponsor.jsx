import { useState } from 'react'
import { ScanLine, House, Store, Users, UserCog, ArrowUpRight, ArrowDownRight, Minus } from 'lucide-react'
import { useColors } from '../lib/theme'
import { styleCarte, styleCarteLiseree, styleChiffreHeros, styleLigneCraie, styleBoutonPrincipal, CLASSE_BOUTON, CLASSE_CLIQUABLE } from '../lib/identite'
import { police } from '../tokens'
import { TitreEcran, Etiquette } from '../components/identite'

// Maquette de l'accueil sponsor (PLAN-dashboards-avantages.md, bloc 1).
// Route /dev/accueil-sponsor, déclarée seulement en développement.
// Toutes les données sont fictives : entreprise, clubs et montants inventés.

const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.']
const eur = n => `${Math.round(n).toLocaleString('fr-FR')}\u00A0€`

const CLUBS = [
  { id: 1, nom: 'FC Les Tilleuls', initiales: 'LT', ca: 1240, achats: 52, remises: 186, remise: '15 % sur toute la carte' },
  { id: 2, nom: 'US Val Rouge', initiales: 'VR', ca: 860, achats: 31, remises: 129, remise: '10 % le mercredi' },
  { id: 3, nom: 'AS Pont Neuf', initiales: 'PN', ca: 410, achats: 14, remises: 41, remise: 'Un café offert' },
]

const SERIE = [310, 420, 380, 530, 610, 580, 0, 0, 720, 980, 1340, 2510]

const PASSAGES = [
  { quand: 'Aujourd’hui, 12 h 41', club: 'FC Les Tilleuls', montant: 24.5, remise: 3.68 },
  { quand: 'Aujourd’hui, 11 h 05', club: 'US Val Rouge', montant: 18, remise: 1.8 },
  { quand: 'Hier, 17 h 52', club: 'FC Les Tilleuls', montant: 41.2, remise: 6.18 },
  { quand: 'Hier, 9 h 30', club: 'AS Pont Neuf', montant: 7.4, remise: 0 },
  { quand: 'Lundi, 18 h 12', club: 'US Val Rouge', montant: 32, remise: 3.2 },
]

function donnees(etat) {
  if (etat === 'vide') return { clubs: CLUBS.slice(0, 2), ca: 0, achats: 0, remises: 0, serie: SERIE.map((v, i) => (i === 11 ? 0 : v)), passages: [], prec: { ca: 2510, achats: 97 } }
  if (etat === 'un') {
    const c = CLUBS[0]
    return { clubs: [c], ca: c.ca, achats: c.achats, remises: c.remises, serie: [0, 0, 0, 0, 0, 0, 0, 0, 90, 260, 480, 1240], passages: PASSAGES.filter(p => p.club === c.nom), prec: { ca: 480, achats: 21 } }
  }
  const ca = CLUBS.reduce((s, c) => s + c.ca, 0)
  return { clubs: CLUBS, ca, achats: CLUBS.reduce((s, c) => s + c.achats, 0), remises: CLUBS.reduce((s, c) => s + c.remises, 0), serie: SERIE.map((v, i) => (i === 11 ? ca : v)), passages: PASSAGES, prec: { ca: 1340, achats: 88 } }
}

function Ecart({ actuel, precedent, colors }) {
  if (!precedent) return <span style={{ color: colors.text.secondary }}>Pas de mois précédent</span>
  const pct = Math.round(((actuel - precedent) / precedent) * 100)
  if (pct === 0) return <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}><Minus size={14} aria-hidden="true" />Stable vs mois dernier</span>
  const Fleche = pct > 0 ? ArrowUpRight : ArrowDownRight
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
      <Fleche size={14} strokeWidth={2.2} aria-hidden="true" />
      {pct > 0 ? '+' : ''}{pct}&nbsp;% vs mois dernier
    </span>
  )
}

function Chiffre({ etiquette, valeur, detail, colors, liseree, compact }) {
  return (
    <div style={{ ...(liseree ? styleCarteLiseree(colors) : styleCarte(colors)), padding: compact ? '12px 14px' : '16px', paddingLeft: liseree ? (compact ? '17px' : '19px') : undefined }}>
      <Etiquette as="span" style={{ display: 'block' }}>{etiquette}</Etiquette>
      <span style={{ ...styleChiffreHeros(colors, compact ? 30 : 38), display: 'block', marginTop: compact ? '6px' : '10px' }}>{valeur}</span>
      <span style={{ display: 'block', marginTop: '6px', fontFamily: police.texte, fontSize: '12.5px', lineHeight: 1.3, color: colors.text.secondary }}>{detail}</span>
    </div>
  )
}

function Graphique({ serie, colors }) {
  const L = 600, H = 170, bas = 24, haut = 8
  const max = Math.max(...serie, 1)
  const pas = L / serie.length
  const resume = serie.map((v, i) => `${MOIS[i]} : ${eur(v)}`).join(', ')
  return (
    <figure style={{ margin: 0 }}>
      <svg viewBox={`0 0 ${L} ${H + bas + haut}`} width="100%" role="img" aria-label={`Chiffre d'affaires sur 12 mois. ${resume}`} style={{ display: 'block' }}>
        {[0.5, 1].map(f => (
          <line key={f} x1="0" x2={L} y1={haut + H - H * f * 0.92} y2={haut + H - H * f * 0.92} stroke={colors.text.primary} strokeOpacity="0.1" />
        ))}
        {serie.map((v, i) => {
          const h = Math.max(Math.round((v / max) * H * 0.92), v > 0 ? 3 : 0)
          const dernier = i === serie.length - 1
          return (
            <g key={i}>
              {v > 0 && <rect x={i * pas + pas * 0.18} y={haut + H - h} width={pas * 0.64} height={h} rx="2" fill={colors.accent.brand} fillOpacity={dernier ? 1 : 0.38} />}
              <text x={i * pas + pas / 2} y={H + haut + 16} textAnchor="middle" fontSize="11" fontFamily={police.texte} fill={dernier ? colors.text.primary : colors.text.dim} fontWeight={dernier ? 700 : 500}>{MOIS[i]}</text>
            </g>
          )
        })}
      </svg>
    </figure>
  )
}

function Pastille({ initiales, colors, taille = 40 }) {
  return (
    <span aria-hidden="true" style={{ width: taille, height: taille, borderRadius: '4px', flexShrink: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: colors.background.raised, border: `1px solid ${colors.border.default}`, fontFamily: police.titre, fontWeight: 700, fontSize: taille * 0.4, letterSpacing: '0.04em', color: colors.text.primary }}>{initiales}</span>
  )
}

function CarteClub({ c, colors }) {
  return (
    <button type="button" className={CLASSE_CLIQUABLE} style={{ ...styleCarte(colors), width: '100%', textAlign: 'left', cursor: 'pointer', font: 'inherit', color: 'inherit', display: 'flex', gap: '12px', alignItems: 'center' }}>
      <Pastille initiales={c.initiales} colors={colors} />
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: 'block', fontFamily: police.texte, fontWeight: 600, fontSize: '15px' }}>{c.nom}</span>
        <span style={{ display: 'block', fontFamily: police.texte, fontSize: '12.5px', color: colors.text.secondary, marginTop: '2px' }}>{c.remise}</span>
      </span>
      <span style={{ textAlign: 'right', flexShrink: 0 }}>
        <span style={{ display: 'block', fontFamily: police.titre, fontWeight: 700, fontSize: '22px', lineHeight: 1 }}>{eur(c.ca)}</span>
        <span style={{ display: 'block', fontFamily: police.texte, fontSize: '12px', color: colors.text.secondary, marginTop: '4px' }}>{c.achats} achats</span>
      </span>
    </button>
  )
}

function Passages({ passages, colors }) {
  if (passages.length === 0) return <p style={{ fontFamily: police.texte, fontSize: '14px', lineHeight: 1.5, color: colors.text.secondary, margin: 0 }}>Aucun achat enregistré pour l'instant. Les passages en caisse apparaîtront ici, sans nom d'adhérent.</p>
  return (
    <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
      {passages.map((p, i) => (
        <li key={i} style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', padding: '10px 0', borderTop: i ? `1px solid ${colors.border.subtle}` : 'none', fontFamily: police.texte }}>
          <span style={{ minWidth: 0 }}>
            <span style={{ display: 'block', fontSize: '14px', fontWeight: 600 }}>{p.club}</span>
            <span style={{ display: 'block', fontSize: '12.5px', color: colors.text.secondary }}>{p.quand}</span>
          </span>
          <span style={{ textAlign: 'right', flexShrink: 0 }}>
            <span style={{ display: 'block', fontSize: '14px', fontWeight: 600 }}>{eur(p.montant)}</span>
            <span style={{ display: 'block', fontSize: '12.5px', color: colors.text.secondary }}>{p.remise > 0 ? `remise ${p.remise.toFixed(2).replace('.', ',')}\u00A0€` : 'sans remise'}</span>
          </span>
        </li>
      ))}
    </ul>
  )
}

function BoutonScanner({ colors }) {
  return (
    <button type="button" className={CLASSE_BOUTON} style={{ ...styleBoutonPrincipal(colors), width: '100%', minHeight: '64px', fontSize: '18px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '12px', cursor: 'pointer' }}>
      <ScanLine size={26} strokeWidth={2} aria-hidden="true" />
      Scanner un client
    </button>
  )
}

function Contenu({ d, colors, large }) {
  const nbClubs = d.clubs.length
  const panier = d.achats ? d.ca / d.achats : 0
  const precPanier = d.prec.achats ? d.prec.ca / d.prec.achats : 0
  const vide = d.achats === 0
  return (
    <div>
      <TitreEcran surTitre="Saison 2026-2027" titre="Maison Lenoir" sousTitre={`Boulangerie · partenaire de ${nbClubs} club${nbClubs > 1 ? 's' : ''}`} />
      <div style={{ marginBottom: '20px' }}><BoutonScanner colors={colors} /></div>

      <Etiquette as="h2" style={{ display: 'block', marginBottom: '10px' }}>Décembre</Etiquette>
      <div style={{ display: 'grid', gridTemplateColumns: large ? 'repeat(4, 1fr)' : 'repeat(2, 1fr)', gap: '10px' }}>
        <Chiffre colors={colors} liseree compact={!large} etiquette="Chiffre d'affaires" valeur={eur(d.ca)} detail={vide ? 'Aucun achat ce mois' : <Ecart actuel={d.ca} precedent={d.prec.ca} colors={colors} />} />
        <Chiffre colors={colors} compact={!large} etiquette="Achats" valeur={d.achats} detail={vide ? 'Aucun achat ce mois' : <Ecart actuel={d.achats} precedent={d.prec.achats} colors={colors} />} />
        <Chiffre colors={colors} compact={!large} etiquette="Panier moyen" valeur={vide ? '—' : eur(panier)} detail={vide ? 'Pas encore de panier' : <Ecart actuel={panier} precedent={precPanier} colors={colors} />} />
        <Chiffre colors={colors} compact={!large} etiquette="Remises accordées" valeur={eur(d.remises)} detail={vide ? 'Aucune remise ce mois' : `${Math.round((d.remises / (d.ca + d.remises || 1)) * 100)}\u00A0% du total avant remise`} />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: large ? '1.5fr 1fr' : '1fr', gap: '16px', marginTop: '20px', alignItems: 'start' }}>
        <section style={styleCarte(colors)} aria-label="Chiffre d'affaires sur 12 mois">
          <Etiquette as="h2" style={{ display: 'block', marginBottom: '10px' }}>12 derniers mois</Etiquette>
          <Graphique serie={d.serie} colors={colors} />
        </section>
        <section style={styleCarte(colors)} aria-label="Derniers achats">
          <Etiquette as="h2" style={{ display: 'block', marginBottom: '4px' }}>Derniers achats</Etiquette>
          <Passages passages={d.passages} colors={colors} />
        </section>
      </div>

      <div style={{ marginTop: '20px' }}>
        <Etiquette as="h2" style={{ display: 'block', marginBottom: '10px' }}>{nbClubs > 1 ? 'Vos clubs' : 'Votre club'}</Etiquette>
        <div style={{ display: 'grid', gridTemplateColumns: large && nbClubs > 1 ? 'repeat(auto-fill, minmax(320px, 1fr))' : '1fr', gap: '10px' }}>
          {d.clubs.map(c => <CarteClub key={c.id} c={c} colors={colors} />)}
        </div>
      </div>
    </div>
  )
}

const ONGLETS = [
  { id: 'accueil', libelle: 'Accueil', Icone: House },
  { id: 'caisse', libelle: 'Caisse', Icone: ScanLine },
  { id: 'clubs', libelle: 'Clubs', Icone: Store },
  { id: 'vendeurs', libelle: 'Vendeurs', Icone: Users },
  { id: 'compte', libelle: 'Compte', Icone: UserCog },
]

function Telephone({ d, colors }) {
  return (
    <div style={{ width: 375, maxWidth: '100%', height: 760, border: `1px solid ${colors.border.strong}`, borderRadius: '24px', overflow: 'hidden', display: 'flex', flexDirection: 'column', background: colors.background.base }}>
      <div style={{ flex: 1, overflowY: 'auto', padding: '20px 16px' }}><Contenu d={d} colors={colors} large={false} /></div>
      <nav aria-label="Navigation sponsor" style={{ display: 'flex', borderTop: `1px solid ${colors.border.default}`, background: colors.background.surface }}>
        {ONGLETS.map(({ id, libelle, Icone }) => {
          const actif = id === 'accueil'
          return (
            <button key={id} type="button" aria-current={actif ? 'page' : undefined} className={CLASSE_CLIQUABLE} style={{ flex: 1, minHeight: 58, background: 'none', border: 'none', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 3, fontFamily: police.texte, fontSize: 11.5, fontWeight: actif ? 700 : 500, color: actif ? colors.text.primary : colors.text.secondary, boxShadow: actif ? `inset 0 3px 0 ${colors.accent.brand}` : 'none' }}>
              <Icone size={21} strokeWidth={actif ? 2.3 : 1.8} aria-hidden="true" />
              {libelle}
            </button>
          )
        })}
      </nav>
    </div>
  )
}

function Ordinateur({ d, colors }) {
  return (
    <div style={{ display: 'flex', width: '100%', minHeight: 760, border: `1px solid ${colors.border.strong}`, borderRadius: '8px', overflow: 'hidden', background: colors.background.base }}>
      <nav aria-label="Navigation sponsor" style={{ width: 210, flexShrink: 0, borderRight: `1px solid ${colors.border.default}`, background: colors.background.surface, padding: '20px 12px' }}>
        <div style={{ fontFamily: police.titre, fontWeight: 800, fontSize: 20, letterSpacing: '0.02em', padding: '0 8px 18px' }}>DIGITAL FOOTBALL</div>
        <div aria-hidden="true" style={{ ...styleLigneCraie(colors), marginBottom: 12 }} />
        {ONGLETS.map(({ id, libelle, Icone }) => {
          const actif = id === 'accueil'
          return (
            <button key={id} type="button" aria-current={actif ? 'page' : undefined} className={CLASSE_CLIQUABLE} style={{ width: '100%', minHeight: 44, display: 'flex', alignItems: 'center', gap: 12, padding: '0 10px', marginBottom: 2, background: actif ? colors.background.raised : 'none', border: 'none', borderRadius: 4, cursor: 'pointer', fontFamily: police.texte, fontSize: 14.5, fontWeight: actif ? 700 : 500, color: actif ? colors.text.primary : colors.text.secondary, boxShadow: actif ? `inset 3px 0 0 ${colors.accent.brand}` : 'none', textAlign: 'left' }}>
              <Icone size={19} strokeWidth={actif ? 2.3 : 1.8} aria-hidden="true" />
              {libelle}
            </button>
          )
        })}
      </nav>
      <div style={{ flex: 1, minWidth: 0, padding: '28px 32px', overflowY: 'auto', maxHeight: 900 }}><Contenu d={d} colors={colors} large /></div>
    </div>
  )
}

const BASCULE = (colors, actif) => ({ minHeight: 40, padding: '0 14px', borderRadius: 4, cursor: 'pointer', fontFamily: police.texte, fontSize: 14, fontWeight: actif ? 700 : 500, background: actif ? colors.background.raised : 'transparent', color: colors.text.primary, border: `1px solid ${actif ? colors.accent.brand : colors.border.strong}` })

export default function DevAccueilSponsor() {
  const colors = useColors()
  const [etat, setEtat] = useState('plusieurs')
  const [vue, setVue] = useState('les-deux')
  const d = donnees(etat)
  const etats = [['plusieurs', 'Plusieurs clubs'], ['un', 'Un seul club'], ['vide', 'Sans achat ce mois']]
  const vues = [['les-deux', 'Les deux'], ['telephone', 'Téléphone'], ['ordinateur', 'Ordinateur']]
  return (
    <main style={{ minHeight: '100vh', background: colors.background.base, color: colors.text.primary, fontFamily: police.texte, padding: '24px 16px 48px' }}>
      <div style={{ maxWidth: 1360, margin: '0 auto' }}>
        <Etiquette as="p" style={{ marginBottom: 6 }}>Maquette bloc 1 · données fictives</Etiquette>
        <h1 style={{ fontFamily: police.titre, fontWeight: 800, fontSize: 32, textTransform: 'uppercase', margin: '0 0 16px' }}>Accueil sponsor</h1>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }} role="group" aria-label="Situation affichée">
          {etats.map(([id, lib]) => <button key={id} type="button" aria-pressed={etat === id} onClick={() => setEtat(id)} style={BASCULE(colors, etat === id)}>{lib}</button>)}
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 24 }} role="group" aria-label="Taille d'écran">
          {vues.map(([id, lib]) => <button key={id} type="button" aria-pressed={vue === id} onClick={() => setVue(id)} style={BASCULE(colors, vue === id)}>{lib}</button>)}
        </div>
        <div style={{ display: 'flex', gap: 32, flexWrap: 'wrap', alignItems: 'flex-start' }}>
          {vue !== 'ordinateur' && <Telephone d={d} colors={colors} />}
          {vue !== 'telephone' && <div style={{ flex: 1, minWidth: 'min(100%, 760px)' }}><Ordinateur d={d} colors={colors} /></div>}
        </div>
      </div>
    </main>
  )
}
