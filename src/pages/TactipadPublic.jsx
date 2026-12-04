import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { Stage, Layer, Image as KonvaImage, Circle, Rect, RegularPolygon, Arrow, Line, Text } from 'react-konva'
import { supabase } from '../supabase'
import { terrainSvgString, useSvgImage, JoueurNode, ObjetNode, rescaleElements, couleurSurFond } from '../components/Tactipad'
import { useLang } from '../hooks/useLang'
import { t, localeOf } from '../lib/translations'
import { colors } from '../tokens'

export default function TactipadPublic() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const { lang } = useLang()
  const [tactipad, setTactipad] = useState(null)
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)

  useEffect(() => {
    const load = async () => {
      const { data, error } = await supabase.from('tactipads').select('*').eq('partage_slug', slug).eq('partage', true).maybeSingle()
      if (error || !data) { setNotFound(true); setLoading(false); return }
      setTactipad(data)
      setLoading(false)
    }
    load()
  }, [slug])

  const width = Math.min(window.innerWidth - 32, 800)
  const height = Math.round(width * 10 / 16)

  const schema = tactipad?.schema || {}
  const terrain = schema.terrain || { sport: 'football', vue: 'complet', fond: 'vert' }
  // Remet à l'échelle si enregistré à une autre largeur/hauteur, et clampe
  // dans tous les cas y compris schémas plus anciens (terrain.w/h absent) —
  // cf. rescaleElements dans Tactipad.jsx, même correctif que TactipadViewer.jsx.
  const elements = rescaleElements(schema.elements || [], terrain.w, width, terrain.h, height)

  const svgString = terrainSvgString({ ...terrain, w: width, h: height })
  const terrainImg = useSvgImage(svgString)

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', background: colors.background.base, display: 'flex', alignItems: 'center', justifyContent: 'center', color: colors.accent.green, fontFamily: 'Barlow, sans-serif' }}>
        {t('jexp_chargement', lang)}
      </div>
    )
  }

  if (notFound) {
    return (
      <div style={{ minHeight: '100vh', background: colors.background.base, color: colors.text.primary, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '12px', fontFamily: 'Barlow, sans-serif' }}>
        <p style={{ fontSize: '32px' }}>🎨</p>
        <p style={{ color: colors.text.dim }}>{t('tacpub_schema_introuvable', lang)}</p>
        <button onClick={() => navigate('/')} style={{ background: colors.accent.green, color: colors.black, border: 'none', padding: '10px 20px', borderRadius: '10px', fontWeight: 700, cursor: 'pointer', fontFamily: 'Barlow, sans-serif' }}>
          {t('invite_retour_accueil', lang)}
        </button>
      </div>
    )
  }

  return (
    <div style={{ minHeight: '100vh', background: colors.background.base, color: colors.text.primary, fontFamily: 'Barlow, sans-serif', display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '32px 16px' }}>
      <p style={{ fontWeight: 800, fontSize: '18px', margin: '0 0 4px', textAlign: 'center' }}>{tactipad.nom || t('tacpub_schema_tactique', lang)}</p>
      <p style={{ color: colors.text.faint, fontSize: '12px', marginBottom: '20px' }}>{t('tacpub_partage_le', lang)} {new Date(tactipad.created_at).toLocaleDateString(localeOf(lang))}</p>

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
            // Même logique de pivot que dans l'éditeur : rotation stockée = rotation
            // autour du centre de la boîte englobante des points, pas de (0,0).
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
            <ObjetNode key={e.id} el={e} isSelected={false} draggable={false} />
          ))}
          {elements.filter(e => e.type === 'joueur').map(e => (
            <JoueurNode key={e.id} el={e} isSelected={false} draggable={false} couleurs={schema.equipesCouleurs} fond={terrain.fond} />
          ))}
        </Layer>
      </Stage>

      <button onClick={() => navigate('/')} style={{ marginTop: '24px', background: colors.accent.green, color: colors.black, border: 'none', padding: '12px 28px', borderRadius: '10px', fontWeight: 700, fontSize: '14px', cursor: 'pointer', fontFamily: 'Barlow, sans-serif' }}>
        {t('tacpub_voir_sur', lang)}
      </button>
    </div>
  )
}
