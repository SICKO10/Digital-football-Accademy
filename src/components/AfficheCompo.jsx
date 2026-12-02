import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { supabase } from '../supabase'
import { FORMATIONS, nomAffiche } from './CompositionTerrain'
import { contraste, lireHex, COULEUR_DEFAUT } from '../lib/paletteClub'
import { texteSur } from '../lib/identite'
import { initialesClub } from '../lib/initialesClub'

// Affiche de composition (PLAN-affiche-compo.md, bloc 1) : un visuel vertical
// 1080 x 1920 destiné à être partagé. Le composant est dessiné en pixels réels ;
// l'aperçu écran le réduit par une mise à l'échelle (ApercuAffiche plus bas).
// Il ne dépend ni du thème du dashboard ni de la taille de la fenêtre, pour que
// l'export PNG (bloc 2) donne exactement ce qu'on voit.

export const LARGEUR = 1080
export const HAUTEUR = 1920
export const HAUTEUR_CARRE = 1080
export const hauteurFormat = format => (format === 'carre' ? HAUTEUR_CARRE : HAUTEUR)

const POLICE_TITRE = "'Barlow Condensed', 'Barlow', sans-serif"
const POLICE_TEXTE = "'Barlow', sans-serif"
const OR = '#FACC15'

// Zone du terrain dans l'affiche (px).
const TERRAIN = { haut: 360, bas: 1500, marge: 36 }
const TERRAIN_L = LARGEUR - TERRAIN.marge * 2
const TERRAIN_H = TERRAIN.bas - TERRAIN.haut

// Format carré (1080 x 1080) : terrain resserré à gauche, remplaçants en colonne à droite.
const ZONE_STORY = { x: TERRAIN.marge, haut: TERRAIN.haut, l: TERRAIN_L, h: TERRAIN_H }
const ZONE_CARRE = { x: 24, haut: 226, l: 776, h: 780 }
const COLONNE_CARRE = { x: 824, l: 232 }

// Mêmes valeurs que CompositionTerrain pour la position par défaut d'un titulaire :
// on réutilise la logique du terrain horizontal et on le fait pivoter d'un quart
// de tour (gardien en bas, attaque en haut) au moment de placer les cadres.
const X_MIN = 9, X_MAX = 91, Y_MIN = 11, Y_MAX = 89
const positionParDefaut = (li, nLignes, i, n) => ({
  x: nLignes > 1 ? X_MIN + (li * (X_MAX - X_MIN)) / (nLignes - 1) : 50,
  y: n > 1 ? Y_MIN + ((i + 0.5) * (Y_MAX - Y_MIN)) / n : 50,
})

// Mélange de deux couleurs hex (part = poids de `a`).
function melange(a, b, part) {
  const ra = lireHex(a), rb = lireHex(b)
  if (!ra || !rb) return a
  const m = ra.map((v, i) => Math.round(v * part + rb[i] * (1 - part)))
  return '#' + m.map(v => v.toString(16).padStart(2, '0')).join('')
}
const rgba = (hex, alpha) => {
  const r = lireHex(hex) || [74, 222, 128]
  return `rgba(${r[0]}, ${r[1]}, ${r[2]}, ${alpha})`
}

const FRANCAIS = { year: undefined, weekday: 'long', day: 'numeric', month: 'long' }
function libelleDate(dateMatch, heureMatch) {
  const date = dateMatch ? new Date(`${dateMatch}T12:00:00`) : null
  const jour = date && !Number.isNaN(date.getTime()) ? date.toLocaleDateString('fr-FR', FRANCAIS) : ''
  const heure = heureMatch ? String(heureMatch).slice(0, 5).replace(':', 'H') : ''
  return [jour, heure].filter(Boolean).join(' · ').toUpperCase()
}

// Photo du joueur, ou initiales sur la couleur du club.
function Visage({ joueur, couleur, largeur, hauteur }) {
  if (joueur?.avatar_url) {
    return <img src={joueur.avatar_url} crossOrigin="anonymous" alt="" draggable={false}
      style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'top', display: 'block' }} />
  }
  const initiales = joueur ? `${joueur.prenom?.[0] || ''}${joueur.nom?.[0] || ''}`.toUpperCase() : ''
  const taille = Math.min(largeur, hauteur) * 0.62
  return (
    <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: `linear-gradient(160deg, ${couleur}, ${melange(couleur, '#000000', 0.55)})` }}>
      <div style={{ width: taille, height: taille, borderRadius: '50%', background: 'rgba(255,255,255,0.16)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: texteSur(couleur), fontFamily: POLICE_TITRE, fontWeight: 800, fontSize: taille * 0.5, letterSpacing: 1 }}>
        {initiales || '?'}
      </div>
    </div>
  )
}

// Coupe un nom long sur un espace ou un tiret, au plus près du milieu
// (le tiret reste en fin de première ligne). Nom sans séparateur : une seule ligne.
function lignesNom(nom) {
  if (nom.length <= 11) return [nom]
  const coupes = []
  for (let i = 1; i < nom.length - 1; i++) if (nom[i] === ' ' || nom[i] === '-') coupes.push(i)
  if (!coupes.length) return [nom]
  const milieu = nom.length / 2
  const i = coupes.reduce((a, b) => (Math.abs(b - milieu) < Math.abs(a - milieu) ? b : a))
  const premiere = nom[i] === '-' ? nom.slice(0, i + 1) : nom.slice(0, i)
  return [premiere.trim(), nom.slice(i + 1).trim()]
}

function Cadre({ joueur, couleur, accent, largeur, nomAvecAffichage, estCapitaine, petit, largeurNomMax }) {
  const hauteur = Math.round(largeur * 1.12)
  const base = largeur * (petit ? 0.2 : 0.185)
  const rond = Math.round(largeur * 0.3)
  const maxEtiquette = Math.min(largeur + 56, largeurNomMax || largeur + 56)
  const lignes = lignesNom(nomAvecAffichage)
  const plusLongue = Math.max(...lignes.map(l => l.length), 1)
  // Taille du nom : on réduit pour tenir dans l'étiquette, sans descendre sous 60 % de la taille de base
  // (au-delà, le nom est coupé par des points de suspension plutôt que d'être illisible).
  const tailleNom = Math.round(Math.max(base * 0.6, Math.min(base, (maxEtiquette - base * 1.0) / (plusLongue * 0.56))))
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <div style={{ position: 'relative', width: largeur, height: hauteur }}>
        {/* halo derrière le cadre */}
        <div style={{ position: 'absolute', inset: -10, borderRadius: 26, background: `linear-gradient(180deg, ${rgba(accent, 0.55)}, ${rgba(accent, 0.12)})`, boxShadow: `0 0 46px 6px ${rgba(accent, 0.5)}` }} />
        <div style={{ position: 'relative', width: '100%', height: '100%', borderRadius: 18, overflow: 'hidden', border: '4px solid rgba(255,255,255,0.9)', background: '#0b0f1c' }}>
          <Visage joueur={joueur} couleur={couleur} largeur={largeur} hauteur={hauteur} />
        </div>
        {joueur?.numero != null && joueur.numero !== '' && (
          <div style={{ position: 'absolute', top: -rond * 0.35, right: -rond * 0.35, width: rond, height: rond, borderRadius: '50%', background: couleur, color: texteSur(couleur), border: '4px solid #fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: POLICE_TITRE, fontWeight: 800, fontSize: rond * (String(joueur.numero).length > 2 ? 0.46 : 0.62), lineHeight: 1, boxShadow: '0 4px 12px rgba(0,0,0,0.5)' }}>
            {joueur.numero}
          </div>
        )}
        {estCapitaine && (
          <div style={{ position: 'absolute', top: -rond * 0.35, left: -rond * 0.35, width: rond * 0.82, height: rond * 0.82, borderRadius: '50%', background: OR, color: '#111', border: '4px solid #fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: POLICE_TITRE, fontWeight: 800, fontSize: rond * 0.5, lineHeight: 1, boxShadow: '0 4px 12px rgba(0,0,0,0.5)' }}>
            C
          </div>
        )}
      </div>
      <div style={{ position: 'relative', marginTop: -2, minWidth: Math.min(largeur * 0.92, maxEtiquette), maxWidth: maxEtiquette, padding: `${Math.round(tailleNom * 0.22)}px ${Math.round(tailleNom * 0.5)}px`, background: '#fff', color: '#0b0f1c', borderRadius: 6, fontFamily: POLICE_TITRE, fontWeight: 800, fontSize: tailleNom, lineHeight: 1.1, letterSpacing: 1, textTransform: 'uppercase', textAlign: 'center', boxShadow: '0 6px 16px rgba(0,0,0,0.45)', boxSizing: 'border-box' }}>
        {lignes.map((l, i) => (
          <div key={i} style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{l}</div>
        ))}
      </div>
    </div>
  )
}

function LignesTerrain({ zone }) {
  const l = 'rgba(255,255,255,0.32)'
  const w = zone.l, h = zone.h
  const surfaceL = w * 0.56, surfaceH = h * 0.17
  const petiteL = w * 0.28, petiteH = h * 0.07
  return (
    <div style={{ position: 'absolute', left: zone.x, top: zone.haut, width: w, height: h }}>
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ display: 'block' }}>
      <rect x="3" y="3" width={w - 6} height={h - 6} rx="10" fill="none" stroke={l} strokeWidth="4" />
      <line x1="3" y1={h / 2} x2={w - 3} y2={h / 2} stroke={l} strokeWidth="4" />
      <circle cx={w / 2} cy={h / 2} r={h * 0.095} fill="none" stroke={l} strokeWidth="4" />
      <circle cx={w / 2} cy={h / 2} r="7" fill={l} />
      <rect x={(w - surfaceL) / 2} y="3" width={surfaceL} height={surfaceH} fill="none" stroke={l} strokeWidth="4" />
      <rect x={(w - petiteL) / 2} y="3" width={petiteL} height={petiteH} fill="none" stroke={l} strokeWidth="4" />
      <rect x={(w - surfaceL) / 2} y={h - 3 - surfaceH} width={surfaceL} height={surfaceH} fill="none" stroke={l} strokeWidth="4" />
      <rect x={(w - petiteL) / 2} y={h - 3 - petiteH} width={petiteL} height={petiteH} fill="none" stroke={l} strokeWidth="4" />
    </svg>
    </div>
  )
}

export default function AfficheCompo({
  formation, titulaires = [], remplacants = [], affichageNom = 'nom',
  equipeNom, nomClub, logoClub, couleurClub, adversaire, dateMatch, heureMatch, logoCompetition = null,
  format = 'story',
}) {
  const carre = format === 'carre'
  const colonneVide = carre && !logoCompetition && !remplacants.some(Boolean)
  const zone = carre ? (colonneVide ? { ...ZONE_CARRE, x: (LARGEUR - ZONE_CARRE.l) / 2 } : ZONE_CARRE) : ZONE_STORY
  const couleur = lireHex(couleurClub) ? couleurClub : COULEUR_DEFAUT
  const fondHaut = melange(couleur, '#0A0F1E', 0.2)
  const fondBas = melange(couleur, '#04060D', 0.07)
  const accent = contraste(couleur, fondHaut) >= 3 ? couleur : melange(couleur, '#FFFFFF', 0.5)

  const config = FORMATIONS[formation] || FORMATIONS['4-4-2']
  let curseur = 0
  const lignes = config.lignes.map(l => { const debut = curseur; curseur += l.n; return { n: l.n, debut } })
  const nMax = Math.max(...config.lignes.map(l => l.n))
  // Cadres plus petits quand une rangée compte 5 joueurs ou quand il y a 5 rangées
  // (4-2-3-1, 4-1-4-1) : sinon ils se touchent.
  const largeurCadre = carre
    ? (nMax >= 5 ? 98 : config.lignes.length >= 5 ? 90 : nMax === 4 ? 124 : 140)
    : (nMax >= 5 ? 130 : config.lignes.length >= 5 ? 136 : nMax === 4 ? 168 : 190)

  // Titre = « NOM DU CLUB / VS ADVERSAIRE », sans la catégorie (le logo suffit).
  // Sans nom de club, on retombe sur le nom de l'équipe.
  const titreClub = (nomClub || equipeNom || 'Mon équipe').toUpperCase()
  const titreAdversaire = (adversaire || '').toUpperCase()
  const plusLong = Math.max(titreClub.length, titreAdversaire.length + 3)
  const tailleTitre = (plusLong <= 14 ? 96 : plusLong <= 22 ? 74 : plusLong <= 28 ? 56 : 44) * (carre ? 0.62 : 1)
  const quand = libelleDate(dateMatch, heureMatch)
  const remp = remplacants.filter(Boolean)
  // Remplaçants : tous sur une rangée jusqu'à 7 ; au-delà (cas hors norme), deux rangées plus petites.
  const deuxRangees = remp.length > 7
  const parRangee = deuxRangees ? Math.ceil(remp.length / 2) : remp.length
  const gapRemp = 16
  const largeurItemRemp = Math.min(deuxRangees ? 96 : 150, Math.floor((1000 - gapRemp * (parRangee - 1)) / Math.max(parRangee, 1)) - 1)
  // Carré : colonne de remplaçants (2 colonnes, 3 au-delà de 8), taille limitée par la largeur et la hauteur dispo.
  const listeCarre = remp.length > 8 // au-delà de 8, une liste de noms reste lisible là où des cadres seraient minuscules
  const colsCarre = 2
  const rangsCarre = Math.max(1, Math.ceil(remp.length / colsCarre))
  const gapCarre = 12
  const dispoCarre = ZONE_CARRE.h - 44 - (logoCompetition ? 112 : 0)
  const itemCarre = Math.floor(Math.min(
    (COLONNE_CARRE.l - gapCarre * (colsCarre - 1)) / colsCarre,
    (dispoCarre / rangsCarre - gapCarre - 34) / 1.12 + 24,
    112,
  ))

  return (
    <div style={{ position: 'relative', width: LARGEUR, height: carre ? HAUTEUR_CARRE : HAUTEUR, overflow: 'hidden', background: `linear-gradient(180deg, ${fondHaut} 0%, ${fondBas} 100%)`, fontFamily: POLICE_TEXTE, color: '#fff' }}>
      {/* bandes de couleur du club en haut et en bas */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 14, background: couleur }} />
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 14, background: couleur }} />
      {/* lueur du club derrière le terrain */}
      <div style={{ position: 'absolute', left: -200, right: -200, top: carre ? 180 : 500, height: carre ? 800 : 900, background: `radial-gradient(ellipse at center, ${rgba(couleur, 0.22)} 0%, transparent 65%)` }} />

      {/* en-tête */}
      <div style={{ position: 'absolute', left: 48, right: 48, top: carre ? 28 : 54, height: carre ? 176 : 270, display: 'grid', gridTemplateColumns: carre ? '140px 1fr 140px' : '190px 1fr 190px', alignItems: 'center', columnGap: 12 }}>
        <div style={{ width: carre ? 140 : 190, height: carre ? 140 : 190, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          {logoClub ? (
            <img src={logoClub} crossOrigin="anonymous" alt="" style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', filter: 'drop-shadow(0 6px 14px rgba(0,0,0,0.5))' }} />
          ) : (
            <div style={{ width: carre ? 124 : 170, height: carre ? 124 : 170, borderRadius: '50%', background: couleur, color: texteSur(couleur), display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: POLICE_TITRE, fontWeight: 800, fontSize: carre ? 62 : 84, border: '6px solid rgba(255,255,255,0.9)' }}>
              {initialesClub(nomClub || equipeNom)}
            </div>
          )}
        </div>
        <div style={{ textAlign: 'center', minWidth: 0 }}>
          <div style={{ fontFamily: POLICE_TITRE, fontWeight: 800, fontSize: tailleTitre, lineHeight: 1.04, textTransform: 'uppercase', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{titreClub}</div>
          {titreAdversaire && (
            <div style={{ fontFamily: POLICE_TITRE, fontWeight: 800, fontSize: tailleTitre, lineHeight: 1.04, textTransform: 'uppercase', color: accent, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              <span style={{ color: 'rgba(255,255,255,0.7)' }}>VS</span> {titreAdversaire}
            </div>
          )}
          {quand && <div style={{ fontFamily: POLICE_TITRE, fontWeight: 600, fontSize: carre ? 24 : 34, marginTop: carre ? 8 : 14, letterSpacing: carre ? 3 : 4, color: 'rgba(255,255,255,0.75)' }}>{quand}</div>}
        </div>
        <div />
      </div>

      {/* terrain et titulaires */}
      <LignesTerrain zone={zone} />
      {lignes.map((ligne, li) => Array.from({ length: ligne.n }).map((_, i) => {
        const index = ligne.debut + i
        const joueur = titulaires[index] || null
        if (!joueur) return null // composition incomplète : pas de cadre vide sur l'affiche
        const pos = joueur.pos || positionParDefaut(li, lignes.length, i, ligne.n)
        // Rotation d'un quart de tour : l'axe long du terrain horizontal (x) devient la hauteur.
        // Bornes : une position glissée à la main ne doit pas faire sortir le cadre de l'affiche.
        const bordG = carre ? zone.x + largeurCadre / 2 + 6 : largeurCadre / 2 + 30
        const bordD = carre ? zone.x + zone.l - largeurCadre / 2 - 6 : LARGEUR - largeurCadre / 2 - 30
        const gauche = Math.min(bordD, Math.max(bordG, zone.x + (pos.y / 100) * zone.l))
        const haut = Math.min(zone.haut + zone.h - (carre ? 72 : 80), Math.max(zone.haut + (carre ? 84 : 100), zone.haut + ((100 - pos.x) / 100) * zone.h))
        // Largeur maximale de l'étiquette du nom : l'écart entre deux joueurs d'une même rangée.
        const ecart = ligne.n > 1 ? (zone.l * (Y_MAX - Y_MIN)) / 100 / ligne.n - 12 : largeurCadre + 56
        return (
          <div key={index} style={{ position: 'absolute', left: gauche, top: haut, transform: 'translate(-50%, -50%)' }}>
            <Cadre joueur={joueur} couleur={couleur} accent={accent} largeur={largeurCadre} largeurNomMax={ecart} nomAvecAffichage={nomAffiche(joueur, affichageNom)} estCapitaine={!!joueur.capitaine} />
          </div>
        )
      }))}

      {/* remplaçants : une rangée (7 au plus), deux rangées plus petites au-delà */}
      {carre && (logoCompetition || remp.length > 0) && (
        <div style={{ position: 'absolute', left: COLONNE_CARRE.x, width: COLONNE_CARRE.l, top: ZONE_CARRE.haut, height: ZONE_CARRE.h, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          {logoCompetition && (
            <div style={{ height: 100, width: '100%', marginBottom: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <img src={logoCompetition} crossOrigin="anonymous" alt="" style={{ maxHeight: 100, maxWidth: COLONNE_CARRE.l, objectFit: 'contain' }} />
            </div>
          )}
          {remp.length > 0 && (
            <>
              <div style={{ fontFamily: POLICE_TITRE, fontWeight: 700, fontSize: 24, letterSpacing: 5, color: 'rgba(255,255,255,0.7)', marginBottom: 16, flexShrink: 0 }}>REMPLAÇANTS</div>
              {listeCarre ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: Math.min(12, Math.floor((dispoCarre - 16) / remp.length) - 30), width: '100%' }}>
                  {remp.map((j, i) => (
                    <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, height: 30 }}>
                      <div style={{ width: 34, height: 30, flexShrink: 0, borderRadius: 15, background: couleur, color: texteSur(couleur), border: '2px solid #fff', boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: POLICE_TITRE, fontWeight: 800, fontSize: 18, lineHeight: 1 }}>{j.numero != null && j.numero !== '' ? j.numero : ''}</div>
                      <div style={{ fontFamily: POLICE_TITRE, fontWeight: 700, fontSize: 24, letterSpacing: 1, textTransform: 'uppercase', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0 }}>{nomAffiche(j, affichageNom)}</div>
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'flex-start', flexWrap: 'wrap', gap: `${gapCarre}px ${gapCarre}px`, width: '100%' }}>
                  {remp.map((j, i) => (
                    <div key={i} style={{ width: itemCarre }}>
                      <Cadre joueur={j} couleur={couleur} accent={accent} largeur={itemCarre - 24} largeurNomMax={itemCarre} nomAvecAffichage={nomAffiche(j, affichageNom)} estCapitaine={false} petit />
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}
      {!carre && remp.length > 0 && (
        <div style={{ position: 'absolute', left: 40, right: 40, top: deuxRangees ? 1516 : 1538, textAlign: 'center' }}>
          <div style={{ fontFamily: POLICE_TITRE, fontWeight: 700, fontSize: deuxRangees ? 26 : 30, letterSpacing: 8, color: 'rgba(255,255,255,0.7)', marginBottom: deuxRangees ? 14 : 22 }}>REMPLAÇANTS</div>
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'flex-start', gap: `${deuxRangees ? 14 : 20}px ${gapRemp}px`, flexWrap: 'wrap' }}>
            {remp.map((j, i) => (
              <div key={i} style={{ width: largeurItemRemp }}>
                <Cadre joueur={j} couleur={couleur} accent={accent} largeur={largeurItemRemp - 24} largeurNomMax={largeurItemRemp} nomAvecAffichage={nomAffiche(j, affichageNom)} estCapitaine={false} petit />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* pied (story) : logo de compétition à droite ; en carré il est dans la colonne de droite */}
      {!carre && logoCompetition && (
        <div style={{ position: 'absolute', left: 48, right: 48, bottom: 24, height: 100, display: 'flex', alignItems: 'center', justifyContent: 'flex-end' }}>
          <img src={logoCompetition} crossOrigin="anonymous" alt="" style={{ maxHeight: 100, maxWidth: 220, objectFit: 'contain' }} />
        </div>
      )}
    </div>
  )
}

// Nom de fichier sans accents ni espaces : compo-equipe-adversaire-date.png
const versSlug = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
export function nomFichierAffiche({ equipeNom, nomClub, adversaire, dateMatch, format }) {
  const morceaux = [versSlug(equipeNom || nomClub) || 'equipe', versSlug(adversaire), versSlug(dateMatch)].filter(Boolean)
  return `compo-${morceaux.join('-')}${format === 'carre' ? '-carre' : ''}.png`
}

// Attend que les polices de l'affiche et toutes ses images soient chargées
// avant la capture (sinon texte en police de repli ou photos manquantes).
async function attendreContenu(racine) {
  try {
    if (document.fonts?.load) {
      await Promise.all([
        document.fonts.load("800 60px 'Barlow Condensed'"), document.fonts.load("700 40px 'Barlow Condensed'"),
        document.fonts.load("600 30px 'Barlow Condensed'"), document.fonts.load("400 20px 'Barlow'"),
      ])
    }
    await document.fonts?.ready
  } catch { /* on tente la capture quand même */ }
  const images = Array.from(racine.querySelectorAll('img'))
  await Promise.all(images.map(img => (img.complete ? Promise.resolve() : new Promise(r => {
    img.addEventListener('load', r, { once: true }); img.addEventListener('error', r, { once: true })
    setTimeout(r, 8000)
  }))))
  await new Promise(r => setTimeout(r, 150))
}

// Livraison du PNG : feuille de partage sur téléphone (« Enregistrer l'image »),
// téléchargement direct sur ordinateur, nouvel onglet en dernier recours.
async function livrerPng(blob, nomFichier) {
  const fichier = new File([blob], nomFichier, { type: 'image/png' })
  if (navigator.canShare?.({ files: [fichier] }) && /Android|iPhone|iPad/i.test(navigator.userAgent)) {
    try { await navigator.share({ files: [fichier] }); return } catch (e) { if (e?.name === 'AbortError') return }
  }
  const url = URL.createObjectURL(blob)
  const lien = document.createElement('a')
  lien.href = url; lien.download = nomFichier
  document.body.appendChild(lien); lien.click(); lien.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60000)
}


const TYPES_LOGO = ['image/png', 'image/jpeg', 'image/webp']
const TAILLE_MAX_LOGO = 2 * 1024 * 1024
const EXT_LOGO = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }

// Logos de compétition rangés par équipe (ou par éducateur sans club) dans logos_competition.
function useLogosCompetition(userId, equipeActiveId) {
  const [logos, setLogos] = useState({ championnat: null, coupe: null })
  const [occupe, setOccupe] = useState('')
  const [message, setMessage] = useState('')
  const cle = equipeActiveId ? { col: 'club_categorie_id', val: equipeActiveId } : userId ? { col: 'educateur_id', val: userId } : null

  useEffect(() => {
    let annule = false
    if (!cle) return
    supabase.from('logos_competition').select('logo_championnat_url, logo_coupe_url').eq(cle.col, cle.val).maybeSingle()
      .then(({ data, error }) => {
        if (annule) return
        if (error) { console.error('logos_competition lecture:', error); return }
        setLogos({ championnat: data?.logo_championnat_url || null, coupe: data?.logo_coupe_url || null })
      })
    return () => { annule = true }
  }, [cle?.col, cle?.val])

  const enregistrer = async (type, url) => {
    const colonne = type === 'championnat' ? 'logo_championnat_url' : 'logo_coupe_url'
    const { error } = await supabase.from('logos_competition').upsert({ [cle.col]: cle.val, [colonne]: url }, { onConflict: cle.col })
    if (error) throw error
    setLogos(l => ({ ...l, [type]: url }))
  }

  const envoyer = async (type, fichier) => {
    setMessage('')
    if (!cle || !fichier) return
    if (!TYPES_LOGO.includes(fichier.type)) { setMessage('Image PNG, JPG ou WebP uniquement.'); return }
    if (fichier.size > TAILLE_MAX_LOGO) { setMessage('Image trop lourde (2 Mo maximum).'); return }
    setOccupe(type)
    try {
      const chemin = `logos-competition/${cle.val}/${type}-${Date.now()}.${EXT_LOGO[fichier.type]}`
      const { error: errUp } = await supabase.storage.from('documents').upload(chemin, fichier, { contentType: fichier.type, upsert: false })
      if (errUp) throw errUp
      const { data } = supabase.storage.from('documents').getPublicUrl(chemin)
      await enregistrer(type, data.publicUrl)
    } catch (err) {
      console.error('envoi logo competition:', err)
      setMessage("L'envoi du logo a échoué. Réessaie dans un instant.")
    } finally { setOccupe('') }
  }

  const supprimer = async type => {
    setMessage('')
    setOccupe(type)
    try { await enregistrer(type, null) }
    catch (err) { console.error('suppression logo competition:', err); setMessage('La suppression a échoué. Réessaie dans un instant.') }
    finally { setOccupe('') }
  }

  return { logos, occupe, message, envoyer, supprimer, disponible: !!cle }
}

function PanneauLogos({ logos, occupe, message, envoyer, supprimer, bouton }) {
  const emplacements = [
    { type: 'championnat', titre: 'Championnat' },
    { type: 'coupe', titre: 'Coupe (facultatif)' },
  ]
  return (
    <div onClick={e => e.stopPropagation()} style={{ width: 'min(520px, 100%)', boxSizing: 'border-box', background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.2)', borderRadius: 10, padding: 12, display: 'flex', flexDirection: 'column', gap: 10, fontFamily: POLICE_TEXTE, color: '#fff' }}>
      <div style={{ fontSize: 12, lineHeight: 1.4, color: 'rgba(255,255,255,0.75)' }}>
        Envoyés une seule fois pour l'équipe. L'affiche prend le logo du championnat pour un match de championnat, celui de la coupe pour une coupe. Amical et tournoi : pas de logo. PNG, JPG ou WebP, 2 Mo maximum.
      </div>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        {emplacements.map(({ type, titre }) => (
          <div key={type} style={{ flex: '1 1 200px', display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 64, height: 64, flexShrink: 0, borderRadius: 8, background: 'rgba(255,255,255,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
              {logos[type] ? <img src={logos[type]} alt="" style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} /> : <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.55)' }}>Aucun</span>}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 700 }}>{titre}</div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <label style={{ ...bouton, minHeight: 32, padding: '0 10px', fontSize: 12, display: 'inline-flex', alignItems: 'center', opacity: occupe ? 0.6 : 1, cursor: occupe ? 'wait' : 'pointer' }}>
                  {occupe === type ? 'Envoi...' : logos[type] ? 'Remplacer' : 'Envoyer'}
                  <input type="file" accept="image/png,image/jpeg,image/webp" disabled={!!occupe} style={{ display: 'none' }}
                    onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; envoyer(type, f) }} />
                </label>
                {logos[type] && (
                  <button type="button" disabled={!!occupe} onClick={() => supprimer(type)} style={{ ...bouton, minHeight: 32, padding: '0 10px', fontSize: 12 }}>Supprimer</button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
      {message && <div role="alert" style={{ fontSize: 13, fontWeight: 600, color: '#fecaca' }}>{message}</div>}
    </div>
  )
}

// Logo de la compétition du match (championnat ou coupe de l'équipe), ou null : amical, tournoi, rien d'envoyé.
export function useLogoCompetition(userId, equipeActiveId, typeMatch) {
  const lc = useLogosCompetition(userId, equipeActiveId)
  return typeMatch === 'championnat' ? lc.logos.championnat : typeMatch === 'coupe' ? lc.logos.coupe : null
}

// Slide « Composition » de la présentation de la causerie : l'affiche carrée à la place
// du terrain, mise à l'échelle de la largeur disponible (`largeur` = valeur CSS).
// Elle se retrouve telle quelle dans le PDF de la présentation.
export function AfficheSlide({ userId, equipeActiveId, typeMatch, largeur, ...autres }) {
  const lc = useLogosCompetition(userId, equipeActiveId)
  const logoCompetition = typeMatch === 'championnat' ? lc.logos.championnat : typeMatch === 'coupe' ? lc.logos.coupe : null
  const boite = useRef(null)
  const [echelle, setEchelle] = useState(0.5)
  useLayoutEffect(() => {
    const el = boite.current
    if (!el) return
    const maj = () => { if (el.clientWidth) setEchelle(el.clientWidth / LARGEUR) }
    maj()
    const obs = new ResizeObserver(maj)
    obs.observe(el)
    return () => obs.disconnect()
  }, [])
  return (
    <div ref={boite} style={{ width: largeur, aspectRatio: '1 / 1', position: 'relative', overflow: 'hidden', borderRadius: 12, boxShadow: '0 12px 40px rgba(0,0,0,0.35)' }}>
      <div style={{ width: LARGEUR, height: HAUTEUR_CARRE, transform: `scale(${echelle})`, transformOrigin: 'top left' }}>
        <AfficheCompo {...autres} logoCompetition={logoCompetition} format="carre" />
      </div>
    </div>
  )
}

// Aperçu à l'écran : l'affiche réduite pour tenir dans la fenêtre.
export function ApercuAffiche({ onFermer, userId, equipeActiveId, typeMatch, ...autres }) {
  const [logosOuverts, setLogosOuverts] = useState(false)
  const lc = useLogosCompetition(userId, equipeActiveId)
  const logoCompetition = typeMatch === 'championnat' ? lc.logos.championnat : typeMatch === 'coupe' ? lc.logos.coupe : null
  const [format, setFormat] = useState('story')
  const props = { ...autres, logoCompetition, format }
  const hautFormat = hauteurFormat(format)
  const [fenetre, setFenetre] = useState({ l: window.innerWidth, h: window.innerHeight })
  const [preparation, setPreparation] = useState(false)
  const [erreur, setErreur] = useState('')
  const exportRef = useRef(null)
  useEffect(() => {
    const maj = () => setFenetre({ l: window.innerWidth, h: window.innerHeight })
    const touche = e => { if (e.key === 'Escape') onFermer() }
    window.addEventListener('resize', maj)
    window.addEventListener('keydown', touche)
    return () => { window.removeEventListener('resize', maj); window.removeEventListener('keydown', touche) }
  }, [onFermer])

  // Capture d'une copie hors écran en taille réelle (1080 x 1920), indépendante
  // de la taille de la fenêtre. Montée seulement pendant l'export.
  const telecharger = async () => {
    if (preparation) return
    setErreur('')
    setPreparation(true)
    try {
      await new Promise(r => setTimeout(r, 50)) // laisse React monter la copie
      const racine = exportRef.current
      if (!racine) throw new Error('affiche introuvable')
      await attendreContenu(racine)
      const html2canvas = (await import('html2canvas')).default
      const canvas = await html2canvas(racine, {
        scale: 1, useCORS: true, backgroundColor: '#0A0F1E', width: LARGEUR, height: hautFormat,
        windowWidth: LARGEUR, windowHeight: hautFormat, logging: false,
        onclone: (doc, clone) => { Object.assign(clone.style, { left: '0', top: '0' }) },
      })
      if (canvas.width !== LARGEUR || canvas.height !== hautFormat) throw new Error('taille inattendue')
      const blob = await new Promise(r => canvas.toBlob(r, 'image/png'))
      if (!blob || blob.size < 20000) throw new Error('fichier vide')
      await livrerPng(blob, nomFichierAffiche(props))
    } catch (err) {
      console.error('telechargerAffiche error:', err)
      setErreur("L'affiche n'a pas pu être enregistrée. Réessaie dans un instant ; si cela continue, vérifie ta connexion (les photos doivent se charger).")
    } finally {
      setPreparation(false)
    }
  }

  const echelle = Math.min((fenetre.h - 230 - (logosOuverts ? 190 : 0)) / hautFormat, (fenetre.l - 32) / LARGEUR, 1)
  const bouton = { minHeight: 40, padding: '0 18px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.35)', background: 'rgba(255,255,255,0.1)', color: '#fff', fontWeight: 700, fontSize: 14, cursor: 'pointer', fontFamily: POLICE_TEXTE }
  return (
    <div onClick={onFermer} role="dialog" aria-modal="true" aria-label="Aperçu de l'affiche de composition"
      style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(0,0,0,0.82)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10, padding: 16 }}>
      <div onClick={e => e.stopPropagation()} style={{ display: 'flex', gap: 10, alignSelf: 'center', flexWrap: 'wrap', justifyContent: 'center' }}>
        <button type="button" onClick={telecharger} disabled={preparation} style={{ ...bouton, background: '#fff', color: '#0b0f1c', border: '1px solid #fff', opacity: preparation ? 0.7 : 1, cursor: preparation ? 'wait' : 'pointer' }}>
          {preparation ? 'Préparation...' : "Télécharger l'affiche"}
        </button>
        {lc.disponible && (
          <button type="button" onClick={() => setLogosOuverts(v => !v)} aria-expanded={logosOuverts} style={bouton}>Logos de compétition</button>
        )}
        <button type="button" onClick={onFermer} style={bouton}>Fermer</button>
      </div>
      <div onClick={e => e.stopPropagation()} role="group" aria-label="Format de l'affiche" style={{ display: 'flex', gap: 6 }}>
        {[['story', 'Story 1080 x 1920'], ['carre', 'Carré 1080 x 1080']].map(([valeur, titre]) => (
          <button key={valeur} type="button" onClick={() => setFormat(valeur)} aria-pressed={format === valeur} disabled={preparation}
            style={{ ...bouton, minHeight: 34, padding: '0 14px', fontSize: 13, ...(format === valeur ? { background: 'rgba(255,255,255,0.28)', border: '1px solid #fff' } : {}) }}>{titre}</button>
        ))}
      </div>
      {logosOuverts && <PanneauLogos {...lc} bouton={bouton} />}
      {erreur && <p role="alert" onClick={e => e.stopPropagation()} style={{ margin: 0, maxWidth: 520, textAlign: 'center', fontSize: 13, fontWeight: 600, lineHeight: 1.4, color: '#fecaca', fontFamily: POLICE_TEXTE }}>{erreur}</p>}
      <div onClick={e => e.stopPropagation()} style={{ width: LARGEUR * echelle, height: hautFormat * echelle, borderRadius: 8 * echelle, overflow: 'hidden', boxShadow: '0 20px 60px rgba(0,0,0,0.6)' }}>
        <div style={{ width: LARGEUR, height: hautFormat, transform: `scale(${echelle})`, transformOrigin: 'top left' }}>
          <AfficheCompo {...props} />
        </div>
      </div>
      {preparation && (
        <div ref={exportRef} aria-hidden="true" style={{ position: 'fixed', left: -20000, top: 0, width: LARGEUR, height: hautFormat, pointerEvents: 'none' }}>
          <AfficheCompo {...props} />
        </div>
      )}
    </div>
  )
}
