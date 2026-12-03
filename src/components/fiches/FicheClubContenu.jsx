import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { PHASES_JEU } from '../../constants/phasesJeu'
import { lireHex, contraste } from '../../lib/paletteClub'

// « Fiche club » : copie fidèle du modèle papier AS Cannes (A4 paysage, recto verso,
// 3 procédés par face), aux couleurs et au logo du club. Une .fc-page = une feuille A4
// paysage exacte (1500 × 1060 px, comme .bmf-page) ; recto et verso répètent l'en-tête
// (logo, date, effectif, thème, phases, jour) et portent les procédés 1-3 puis 4-6.
// Les styles sont dans index.css (classes .fc-*). La couleur du club passe par la
// variable CSS --fc ; sans club : rouge du modèle et logo Digital Football.

const ROUGE_MODELE = '#B24B5B'
const LOGO_DEFAUT = '/icons/icon-192.png'
const COLONNES = [['GB', 'GB'], ['DEF', 'DEF'], ['MIL', 'MIL'], ['ATT', 'ATT']]
const JOURS = ['J+1', 'J+2', 'J+3', 'J-3', 'J-2', 'J-1']
const LIGNES_MIN = 4

function formaterDate(d) {
  if (!d) return ''
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d)
  return m ? `${m[3]}/${m[2]}/${m[1]}` : d
}

// Texte posé sur la couleur du club : blanc ou encre selon le contraste.
function texteSurCouleur(hex) {
  return contraste(hex, '#FFFFFF') >= contraste(hex, '#16161A') ? '#FFFFFF' : '#16161A'
}

// Terrain entier vertical, quadrillé, comme sur le papier : lignes, surfaces,
// rond central, points de penalty et buts hachurés hors du cadre.
function TerrainVierge() {
  const idHachure = `fc-hachure-${useId().replace(/:/g, '')}`
  const L = 340, H = 500, y0 = 10, y1 = H - 10, milieu = H / 2
  const grille = []
  for (let x = 20; x < L; x += 20) grille.push(<line key={`v${x}`} x1={x} y1={y0} x2={x} y2={y1} />)
  for (let y = y0 + 20; y < y1; y += 20) grille.push(<line key={`h${y}`} x1="0" y1={y} x2={L} y2={y} />)
  const surface = (haut) => {
    const sens = haut ? 1 : -1
    const base = haut ? y0 : y1
    return (
      <g>
        <rect x={L / 2 - 85} y={haut ? base : base - 78} width="170" height="78" />
        <rect x={L / 2 - 35} y={haut ? base : base - 28} width="70" height="28" />
        <circle cx={L / 2} cy={base + sens * 52} r="1.8" fill="#333" stroke="none" />
        <path d={`M ${L / 2 - 30} ${base + sens * 78} A 32 32 0 0 ${haut ? 0 : 1} ${L / 2 + 30} ${base + sens * 78}`} />
        <rect x={L / 2 - 14} y={haut ? base - 9 : base} width="28" height="9" fill={`url(#${idHachure})`} />
      </g>
    )
  }
  return (
    <svg className="fc-terrain" viewBox={`0 0 ${L} ${H}`} preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <pattern id={idHachure} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="5" stroke="#333" strokeWidth="2" />
        </pattern>
      </defs>
      <g stroke="#d6d6d6" strokeWidth="0.8">{grille}</g>
      <g fill="none" stroke="#333" strokeWidth="1.6">
        <rect x="1" y={y0} width={L - 2} height={y1 - y0} />
        <line x1="1" y1={milieu} x2={L - 1} y2={milieu} />
        <circle cx={L / 2} cy={milieu} r="38" />
        <circle cx={L / 2} cy={milieu} r="1.8" fill="#333" stroke="none" />
        {surface(true)}
        {surface(false)}
      </g>
    </svg>
  )
}

// Schéma du dashboard (horizontal) intégré dans le cadre vertical de la fiche : si l'image
// est plus large que haute, on la pivote d'un quart de tour pour qu'elle remplisse le cadre.
// Le schéma d'origine n'est pas modifié, seule l'affichage dans la fiche change.
// Le pivot est fait dans l'image elle-même (canvas) et non en CSS : la capture du PDF
// (html2canvas) ne reproduit pas fiablement une rotation CSS. Repli sur le pivot CSS
// si l'image ne peut pas être relue (ex. autre domaine sans autorisation).
function SchemaVertical({ src, alt }) {
  const [etat, setEtat] = useState({ src, pret: false, css: false })
  useEffect(() => {
    let annule = false
    const img = new Image()
    if (!String(src).startsWith('data:')) img.crossOrigin = 'anonymous'
    img.onload = () => {
      if (annule) return
      if (img.naturalWidth <= img.naturalHeight * 1.05) { setEtat({ src, pret: true, css: false }); return }
      try {
        const c = document.createElement('canvas')
        c.width = img.naturalHeight
        c.height = img.naturalWidth
        const ctx = c.getContext('2d')
        ctx.fillStyle = '#fff'
        ctx.fillRect(0, 0, c.width, c.height)
        ctx.translate(c.width / 2, c.height / 2)
        ctx.rotate(Math.PI / 2)
        ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2)
        setEtat({ src: c.toDataURL('image/png'), pret: true, css: false })
      } catch {
        setEtat({ src, pret: true, css: true })
      }
    }
    img.onerror = () => { if (!annule) setEtat({ src, pret: true, css: false }) }
    img.src = src
    return () => { annule = true }
  }, [src])
  return (
    <div className="fc-schema-cadre">
      <img className={etat.css ? 'fc-schema fc-schema-pivote' : 'fc-schema'} src={etat.src} alt={alt} data-pret={etat.pret ? '1' : '0'} />
    </div>
  )
}

// Carré de texte qui réduit sa police jusqu'à ce que tout tienne, sans rien couper.
function TexteAjuste({ className, signature, children }) {
  const ref = useRef(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return undefined
    const ajuster = () => {
      if (!el.clientHeight) return
      let taille = 15
      el.style.fontSize = `${taille}px`
      while (el.scrollHeight > el.clientHeight + 1 && taille > 6) {
        taille -= 0.5
        el.style.fontSize = `${taille}px`
      }
    }
    ajuster()
    if (typeof ResizeObserver === 'undefined') return undefined
    const obs = new ResizeObserver(ajuster)
    obs.observe(el)
    return () => obs.disconnect()
  }, [signature])
  return <div ref={ref} className={className}>{children}</div>
}

function Rubrique({ titre, texte }) {
  if (!texte || !String(texte).trim()) return null
  return <div className="fc-rubrique"><b>{titre}</b><span>{texte}</span></div>
}

function Face({ numeros, face, fiche, logo, joueursParPoste, nonRenseignes }) {
  // Tableau comme sur le modèle papier : 4 lignes, chaque poste s'étale en colonnes
  // (4 joueurs par colonne) sous un bandeau couleur qui couvre ses colonnes.
  // Si l'effectif est grand, on ajoute des lignes pour garder au plus 10 colonnes.
  const parPoste = (cle) => joueursParPoste?.[cle] || []
  const largeurTotale = (n) => COLONNES.reduce((t, [cle]) => t + Math.max(1, Math.ceil(parPoste(cle).length / n)), 0)
  let nbLignes = LIGNES_MIN
  while (nbLignes < 10 && largeurTotale(nbLignes) > 10) nbLignes += 1
  const groupes = COLONNES.map(([cle, lib]) => ({ cle, lib, nbCol: Math.max(1, Math.ceil(parPoste(cle).length / nbLignes)) }))
  const phasesCochees = new Set(fiche.phases_club || [])
  const jourCoche = fiche.jour_match || ''
  return (
    <div className="fc-page">
      <div className="fc-haut">
        <div className="fc-identite">
          <div className="fc-logo"><img src={logo} alt="" /></div>
          <div className="fc-ligne-id"><b>Date :</b> {formaterDate(fiche.date) || '..../..../.........'}</div>
          <div className="fc-ligne-id"><b>Effectif :</b> {fiche.effectif_texte || '...... + .... GB'}</div>
        </div>
        <table className="fc-effectif">
          <thead>
            <tr>{groupes.map(g => <th key={g.cle} colSpan={g.nbCol}>{g.lib}</th>)}</tr>
          </thead>
          <tbody>
            {Array.from({ length: nbLignes }, (_, r) => (
              <tr key={r} style={{ height: `${Math.min(24, Math.floor(100 / nbLignes))}px` }}>
                {groupes.flatMap(g => Array.from({ length: g.nbCol }, (_, c) => (
                  <td key={`${g.cle}${c}`} className={c === 0 ? 'fc-eff-debut' : undefined}>{parPoste(g.cle)[c * nbLignes + r] || ''}</td>
                )))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {nonRenseignes?.length > 0 && (
        <div className="fc-non-renseignes">Poste non renseigné : {nonRenseignes.join(', ')}</div>
      )}

      <div className="fc-corps">
        <div className="fc-gauche">
          <div className="fc-ligne-a">
            <div className="fc-etiquette fc-etiquette-couleur fc-etiquette-jour">JOUR</div>
            {JOURS.map(j => (
              <div key={j} className={`fc-jour${jourCoche === j ? ' fc-jour-coche' : ''}`}>{j}</div>
            ))}
          </div>
          <div className="fc-ligne-b">
            <div className="fc-etiquette fc-etiquette-couleur fc-etiquette-dominante">Dominante athlétique</div>
            <div className="fc-case-texte">{fiche.dominante_athletique || ''}</div>
          </div>
        </div>
        <div className="fc-droite">
          <div className="fc-ligne-a">
            <div className="fc-etiquette fc-etiquette-grise">Phase de jeu</div>
            {PHASES_JEU.map(p => (
              <div key={p.cle} className={`fc-phase${phasesCochees.has(p.cle) ? ' fc-phase-cochee' : ''}`}>{p.court}</div>
            ))}
          </div>
          <div className="fc-ligne-theme"><b>Thème :</b> {fiche.principe_jeu || fiche.theme || ''}</div>
        </div>
      </div>

      <div className="fc-bas">
        <div className="fc-strip">
          {[0, 1, 2].map(k => {
            const p = (fiche.procedes || [])[numeros[k] - 1] || {}
            const duree = String(p.duree || '').trim()
            const tempsGlobal = /^\d+$/.test(duree) ? `${duree}'` : duree
            return (
            <div className="fc-strip-groupe" key={k}>
              <div className="fc-ligne-procede">
                <TexteAjuste className="fc-lp-titre" signature={`${numeros[k]}|${p.titre}`}>{`${numeros[k]}) ${p.titre || ''}`}</TexteAjuste>
                <TexteAjuste className="fc-lp-seq" signature={p.sequence}>{p.sequence || ''}</TexteAjuste>
                <div className="fc-lp-temps">{tempsGlobal}</div>
              </div>
              <TexteAjuste className="fc-carre-gris" signature={`${p.nb_joueurs}|${p.organisation}|${p.criteres_realisation}`}>
                {p.nb_joueurs && <div className="fc-entete-procede"><span>{p.nb_joueurs} joueurs</span></div>}
                <Rubrique titre="Organisation" texte={p.organisation} />
                <Rubrique titre="Critères de réalisation" texte={p.criteres_realisation} />
              </TexteAjuste>
              <div className="fc-recup"><span>Récupération</span><div className="fc-recup-case">{fiche[`recup_${face * 3 + k + 1}`] || ''}</div></div>
            </div>
            )
          })}
          <div className="fc-temps">
            <div className="fc-temps-cellule">Tps effectif</div>
            <div className="fc-temps-valeur">{fiche[`tps_effectif_${face ? 'verso' : 'recto'}`] || ''}</div>
            <div className="fc-temps-cellule">Tps total</div>
            <div className="fc-temps-valeur">{fiche[`tps_total_${face ? 'verso' : 'recto'}`] || ''}</div>
          </div>
        </div>
        <div className="fc-procedes">
          {numeros.map(n => {
            const p = (fiche.procedes || [])[n - 1] || {}
            return (
            <div className="fc-procede" key={n}>
              <div className="fc-terrain-cadre">
                {p.schema_png ? <SchemaVertical src={p.schema_png} alt={`Schéma du procédé ${n}`} /> : <TerrainVierge />}
                <span className="fc-numero">{n}</span>
              </div>
              <TexteAjuste className="fc-carre-blanc" signature={`${p.consignes}|${p.variables}`}>
                <Rubrique titre="Consignes" texte={p.consignes} />
                <Rubrique titre="Variantes" texte={p.variables} />
              </TexteAjuste>
            </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

export default function FicheClubContenu({ fiche, logo, couleur, joueursParPoste, nonRenseignes }) {
  const hex = lireHex(couleur) ? couleur : ROUGE_MODELE
  const style = { '--fc': hex, '--fc-on': texteSurCouleur(hex) }
  const logoAffiche = logo || LOGO_DEFAUT
  // Verso imprimé seulement si un procédé 4 à 6 (ou un temps du verso) est rempli.
  // Fiche entièrement vide (fiche vierge à remplir au stylo) : recto et verso gardés.
  const rempli = (p) => !!(p && (p.schema_png || String(p.consignes || '').trim() || String(p.variables || '').trim()))
  const procedes = fiche.procedes || []
  const versoRempli = procedes.slice(3, 6).some(rempli) || !!String(fiche.tps_effectif_verso || '').trim() || !!String(fiche.tps_total_verso || '').trim()
  const rectoRempli = procedes.slice(0, 3).some(rempli) || !!String(fiche.tps_effectif_recto || '').trim() || !!String(fiche.tps_total_recto || '').trim()
  const afficherVerso = versoRempli || !rectoRempli
  return (
    <div className="fc-doc" style={style}>
      <Face numeros={[1, 2, 3]} face={0} fiche={fiche} logo={logoAffiche} joueursParPoste={joueursParPoste} nonRenseignes={nonRenseignes} />
      {afficherVerso && <Face numeros={[4, 5, 6]} face={1} fiche={fiche} logo={logoAffiche} joueursParPoste={joueursParPoste} nonRenseignes={nonRenseignes} />}
    </div>
  )
}
