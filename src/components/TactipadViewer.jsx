import { useState, useRef, useEffect } from 'react'
import { Stage, Layer, Image as KonvaImage, Circle, Rect, RegularPolygon, Arrow, Line, Text, Group } from 'react-konva'
import { terrainSvgString, useSvgImage, JoueurNode, ObjetNode, rescaleElements, couleurSurFond } from './Tactipad'
import { colors } from '../tokens'

const lerp = (a, b, t) => a + (b - a) * t
const easeInOut = (t) => t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t

// Lecture seule d'un schéma Tactipad déjà enregistré (table tactipads,
// colonne schema : { terrain, elements, sequences, equipesCouleurs }).
// Réutilise le même rendu Konva que TactipadPublic.jsx (terrain, JoueurNode,
// ObjetNode) en y ajoutant la lecture animée des étapes (sequences), absente
// de la page de partage public — pas de sauvegarde de durée par étape dans
// le schéma (Tactipad.jsx ne la persiste pas non plus), 2s par étape par défaut.
export default function TactipadViewer({ schema, width = 640, apercu = false, onLire = null, lectureAuto = false }) {
  const terrain = schema?.terrain || { sport: 'football', vue: 'complet', fond: 'vert' }
  const sequencesRaw = schema?.sequences?.length ? schema.sequences : [schema?.elements || []]
  // Même proportions que dans l'éditeur : le ratio réel du terrain enregistré
  // (0.56 sur mobile/tablette, 0.625 ailleurs), 16:10 seulement pour les
  // schémas plus anciens sans terrain.w/h. Ainsi la mise à l'échelle reste
  // uniforme et le schéma ne se déforme pas d'un appareil à l'autre.
  const ratioH = (schema?.terrain?.w && schema?.terrain?.h) ? schema.terrain.h / schema.terrain.w : 0.625
  const height = Math.round(width * ratioH)
  // Remet à l'échelle si le schéma a été enregistré à une autre largeur/hauteur
  // que celle d'affichage ici (fromH réel via terrain.h, pas un ratio 16:10
  // supposé — l'éditeur utilise aussi un ratio 0.56 sur mobile/tablette), et
  // clampe dans tous les cas (y compris schémas enregistrés avant l'ajout de
  // terrain.w/h, où fromW est undefined) — cf. rescaleElements dans Tactipad.jsx.
  const sequences = sequencesRaw.map(seq => rescaleElements(seq, schema?.terrain?.w, width, schema?.terrain?.h, height))
  // Taille des joueurs et du matériel : proportionnelle au terrain affiché
  // (référence : 28 px sur un terrain de 800 px, comme sur ordinateur), bornée
  // pour rester lisible sur téléphone sans écraser le terrain sur grand écran.
  // Indépendante de l'écran où le schéma a été créé (un schéma fait sur
  // téléphone aurait sinon des joueurs énormes une fois agrandi).
  const tailleJetons = Math.max(0.75, Math.min(1.3, width / 800))
  const hasAnimation = sequences.length > 1

  const svgString = terrainSvgString({ ...terrain, w: width, h: height })
  const terrainImg = useSvgImage(svgString)

  const [elements, setElements] = useState(sequences[0] || [])
  const [etape, setEtape] = useState(0)
  const [playing, setPlaying] = useState(false)
  const animRef = useRef(null)
  const stepTimeoutRef = useRef(null)
  const stopRef = useRef(false)

  // Une même causerie peut proposer plusieurs mouvements : on repart de zéro
  // si le schéma affiché change (nouvelle instance logique, même composant monté),
  // et aussi si la largeur change : les éléments sont mis à l'échelle de la
  // largeur, le fond du terrain suit déjà (plein écran qui s'agrandit après coup).
  useEffect(() => {
    stopRef.current = true
    cancelAnimationFrame(animRef.current)
    clearTimeout(stepTimeoutRef.current)
    setElements(sequences[0] || [])
    setEtape(0)
    setPlaying(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [schema, width])

  useEffect(() => () => { cancelAnimationFrame(animRef.current); clearTimeout(stepTimeoutRef.current) }, [])

  const lire = () => {
    if (!hasAnimation || playing) return
    stopRef.current = false
    setPlaying(true)
    const depart = etape >= sequences.length - 1 ? 0 : etape

    const animateStep = (fromIdx) => {
      if (stopRef.current) return
      const toIdx = fromIdx + 1
      if (toIdx >= sequences.length) { setPlaying(false); setEtape(fromIdx); setElements(sequences[fromIdx]); return }
      const fromElems = sequences[fromIdx]
      const toElems = sequences[toIdx]
      const fromIds = new Set(fromElems.map(e => e.id))
      const startTime = performance.now()
      setEtape(fromIdx)

      const frame = (now) => {
        const raw = Math.min((now - startTime) / 2000, 1)
        const t = easeInOut(raw)
        const interpolated = fromElems.map(el => {
          if (el.type === 'joueur' || el.type === 'joker' || el.type === 'objet') {
            const target = toElems.find(e => e.id === el.id)
            if (!target) return el
            return { ...el, x: lerp(el.x, target.x, t), y: lerp(el.y, target.y, t) }
          }
          return raw >= 0.5 ? (toElems.find(e => e.id === el.id) || el) : el
        })
        const newElems = toElems.filter(e => !fromIds.has(e.id))
        setElements([...interpolated, ...newElems])
        if (raw < 1) {
          animRef.current = requestAnimationFrame(frame)
        } else {
          setElements(toElems)
          setEtape(toIdx)
          if (stopRef.current) return
          stepTimeoutRef.current = setTimeout(() => animateStep(toIdx), 400)
        }
      }
      animRef.current = requestAnimationFrame(frame)
    }
    animateStep(depart)
  }

  const stop = () => {
    stopRef.current = true
    cancelAnimationFrame(animRef.current)
    clearTimeout(stepTimeoutRef.current)
    setPlaying(false)
  }

  // Plein écran ouvert par le bouton Lire : l'animation démarre toute seule.
  useEffect(() => {
    if (!lectureAuto) return
    const t = setTimeout(lire, 0)
    return () => clearTimeout(t)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Comme une vidéo : toucher le terrain lance ou met en pause l'animation.
  // Quand elle est à l'arrêt, un grand bouton lecture s'affiche au centre.
  // Avec onLire (téléphone), Lire ouvre d'abord le plein écran au lieu de jouer sur place.
  const basculer = () => {
    if (!hasAnimation) return
    if (onLire && !playing) { onLire(); return }
    playing ? stop() : lire()
  }

  return (
    <div>
      <div onClick={basculer} style={{ position: 'relative', width, height, cursor: hasAnimation ? 'pointer' : 'default', WebkitTapHighlightColor: 'transparent', pointerEvents: apercu ? 'none' : undefined }}>
      <Stage width={width} height={height} style={{ borderRadius: '12px', overflow: 'hidden' }}>
        <Layer>
          {terrainImg && <KonvaImage image={terrainImg} width={width} height={height} listening={false} />}

          {elements.filter(e => e.type === 'zone-rect').map(e => (
            <Rect key={e.id} x={e.x} y={e.y} width={e.width} height={e.height} rotation={e.rotation || 0} fill={couleurSurFond(e.color, terrain.fond) + '40'} stroke={couleurSurFond(e.color, terrain.fond)} strokeWidth={2} listening={false} />
          ))}
          {elements.filter(e => e.type === 'zone-cercle').map(e => (
            <Circle key={e.id} x={e.x} y={e.y} radius={e.radius} fill={couleurSurFond(e.color, terrain.fond) + '40'} stroke={couleurSurFond(e.color, terrain.fond)} strokeWidth={2} listening={false} />
          ))}
          {elements.filter(e => e.type === 'zone-triangle').map(e => (
            <RegularPolygon key={e.id} sides={3} x={e.x} y={e.y} radius={e.radius} rotation={e.rotation || 0} fill={couleurSurFond(e.color, terrain.fond) + '40'} stroke={couleurSurFond(e.color, terrain.fond)} strokeWidth={2} listening={false} />
          ))}
          {elements.filter(e => e.type === 'fleche').map(e => {
            const xs = e.points.filter((_, i) => i % 2 === 0)
            const ys = e.points.filter((_, i) => i % 2 === 1)
            const cx = (Math.min(...xs) + Math.max(...xs)) / 2
            const cy = (Math.min(...ys) + Math.max(...ys)) / 2
            const relPoints = e.points.map((p, i) => p - (i % 2 === 0 ? cx : cy))
            return (
              <Arrow key={e.id} x={cx} y={cy} points={relPoints} rotation={e.rotation || 0} stroke={couleurSurFond(e.color, terrain.fond)} fill={couleurSurFond(e.color, terrain.fond)} strokeWidth={3}
                tension={e.style === 'courbe' ? 0.5 : 0} dash={e.style === 'pointillee' ? [10, 5] : undefined} listening={false} />
            )
          })}
          {elements.filter(e => e.type === 'ligne').map(e => {
            const xs = e.points.filter((_, i) => i % 2 === 0)
            const ys = e.points.filter((_, i) => i % 2 === 1)
            const cx = (Math.min(...xs) + Math.max(...xs)) / 2
            const cy = (Math.min(...ys) + Math.max(...ys)) / 2
            const relPoints = e.points.map((p, i) => p - (i % 2 === 0 ? cx : cy))
            return (
              <Line key={e.id} x={cx} y={cy} points={relPoints} rotation={e.rotation || 0} stroke={couleurSurFond(e.color, terrain.fond)} strokeWidth={3}
                dash={e.style === 'pointillee' ? [10, 5] : undefined} listening={false} />
            )
          })}
          {elements.filter(e => e.type === 'texte').map(e => (
            <Text key={e.id} x={e.x} y={e.y} text={e.text} fontSize={16} fontStyle="bold" fill={couleurSurFond(e.color, terrain.fond)} listening={false} />
          ))}
          {elements.filter(e => e.type === 'objet').map(e => (
            <Group key={e.id} x={e.x} y={e.y} scaleX={tailleJetons} scaleY={tailleJetons} listening={false}>
              <ObjetNode el={{ ...e, x: 0, y: 0 }} isSelected={false} draggable={false} />
            </Group>
          ))}
          {elements.filter(e => e.type === 'joueur' || e.type === 'joker').map(e => (
            <Group key={e.id} x={e.x} y={e.y} scaleX={tailleJetons} scaleY={tailleJetons} listening={false}>
              <JoueurNode el={{ ...e, x: 0, y: 0 }} isSelected={false} draggable={false} couleurs={schema?.equipesCouleurs} fond={terrain.fond} />
            </Group>
          ))}
        </Layer>
      </Stage>
      {hasAnimation && !playing && !apercu && (
        <div aria-hidden="true" style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' }}>
          <span style={{ width: '68px', height: '68px', borderRadius: '50%', background: 'rgba(0,0,0,0.55)', border: '2px solid rgba(255,255,255,0.85)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <svg width="28" height="28" viewBox="0 0 24 24" fill="#fff" style={{ marginLeft: '4px' }}><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5z" /></svg>
          </span>
        </div>
      )}
      </div>

      {hasAnimation && !apercu && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginTop: '10px' }}>
          <button onClick={(e) => { e.stopPropagation(); basculer() }} style={{ background: colors.accent.green, color: colors.black, border: 'none', borderRadius: '8px', padding: '7px 16px', fontWeight: 700, fontSize: '13px', cursor: 'pointer', fontFamily: 'Barlow, sans-serif' }}>
            {playing ? '⏸ Pause' : '▶ Lire l\'animation'}
          </button>
          <span style={{ color: colors.text.faint, fontSize: '12px' }}>Étape {etape + 1}/{sequences.length}</span>
        </div>
      )}
    </div>
  )
}
