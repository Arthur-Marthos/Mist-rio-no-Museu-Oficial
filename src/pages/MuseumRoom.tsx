import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { Link, Navigate, useParams } from 'react-router-dom'
import { ArrowLeft, Check, CheckCircle2, KeyRound, LockKeyhole, Search, X } from 'lucide-react'
import egyptImage from '../images/egito.png'
import medievalImage from '../images/medieval.png'
import carriageImage from '../images/caruagem.png'
import dinosaurImage from '../images/dinossauro.png'
import { museumRooms, roomOrder, type RoomId, type MuseumHotspot } from '../data/museumGame'
import { completeHotspot, getMuseumProgress, isRoomComplete, isRoomUnlocked, MUSEUM_PROGRESS_EVENT, type MuseumProgress } from '../lib/museumProgress'
import { createDefaultCustomization, getCustomizedHotspots, normalizeCustomization, type MuseumCustomization } from '../lib/museumCustomization'
import { supabase } from '../lib/supabase'

const roomImages: Record<RoomId, string> = {
  antiguidades: egyptImage,
  expedicao: medievalImage,
  'galeria-real': carriageImage,
  fosseis: dinosaurImage,
}

type ImageBounds = { left: number; top: number; width: number; height: number }
type Feedback = { correct: boolean; text: string; clue?: string }

function SolidPreview({ kind }: { kind: MuseumHotspot['solid'] }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const label = kind === 'pyramid' ? 'Pirâmide de base quadrada' : kind === 'triangular-prism' ? 'Prisma triangular' : kind === 'floor-rectangles' ? 'Passagem e estrutura retangulares' : kind === 'square-prism' ? 'Prisma de base quadrada' : kind === 'cone' ? 'Cone' : kind === 'cylinder' ? 'Cilindro' : kind === 'sphere' ? 'Esfera' : 'Prisma retangular'
  useEffect(() => {
    const canvas = canvasRef.current
    const host = canvas?.parentElement
    if (!canvas || !host) return

    const scene = new THREE.Scene()
    scene.background = new THREE.Color('#0b1424')
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100)
    camera.position.set(3.4, 2.8, 4.2)
    camera.lookAt(0, 0, 0)
    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false })
    } catch {
      return
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5))
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.15
    scene.add(new THREE.HemisphereLight(0xf4e4c2, 0x30251b, 2.2))
    const keyLight = new THREE.DirectionalLight(0xffd982, 3)
    keyLight.position.set(-3, 5, 4)
    scene.add(keyLight)
    const material = new THREE.MeshStandardMaterial({ color: 0xd5a747, roughness: 0.4, metalness: 0.16, side: THREE.DoubleSide })
    const sideMaterial = new THREE.MeshStandardMaterial({ color: 0x9a6a2c, roughness: 0.52, metalness: 0.08, side: THREE.DoubleSide })
    const model = new THREE.Group()
    if (kind === 'cone') {
      model.add(new THREE.Mesh(new THREE.ConeGeometry(0.8, 1.55, 32), material))
    } else if (kind === 'cylinder') {
      model.add(new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 1.45, 32), material))
    } else if (kind === 'sphere') {
      model.add(new THREE.Mesh(new THREE.SphereGeometry(0.78, 32, 24), material))
    } else if (kind === 'pyramid') {
      const mesh = new THREE.Mesh(new THREE.ConeGeometry(1, 1.65, 4), material)
      mesh.rotation.y = Math.PI / 4
      model.add(mesh)
    } else if (kind === 'triangular-prism') {
      const triangleShape = new THREE.Shape()
      triangleShape.moveTo(-0.8, -0.55)
      triangleShape.lineTo(0.8, -0.55)
      triangleShape.lineTo(0, 0.75)
      triangleShape.closePath()
      const geometry = new THREE.ExtrudeGeometry(triangleShape, { depth: 0.85, bevelEnabled: false })
      geometry.translate(0, 0, -0.425)
      model.add(new THREE.Mesh(geometry, [material, sideMaterial]))
    } else if (kind === 'square-prism') {
      model.add(new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.62, 1.35), material))
    } else if (kind === 'rectangle-prism') {
      model.add(new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.28, 0.95), material))
    } else if (kind === 'floor-rectangles') {
      const floor = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.12, 1.6), sideMaterial)
      floor.position.y = -0.5
      const structure = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.8, 0.72), material)
      structure.position.set(0.25, -0.04, 0)
      model.add(floor, structure)
    } else {
      model.add(new THREE.Mesh(new THREE.BoxGeometry(1.4, 1, 0.8), material))
    }
    model.traverse((object) => { if (object instanceof THREE.Mesh) object.castShadow = true })
    scene.add(model)

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.dampingFactor = 0.08
    controls.enablePan = false
    controls.minDistance = 3.2
    controls.maxDistance = 7
    controls.addEventListener('change', render)
    let animationFrame = 0
    function render() { renderer.render(scene, camera) }
    function animate() {
      animationFrame = window.requestAnimationFrame(animate)
      controls.update()
      render()
    }
    const resize = () => {
      const { width, height } = host.getBoundingClientRect()
      if (!width || !height) return
      camera.aspect = width / height
      camera.updateProjectionMatrix()
      renderer.setSize(width, height, false)
      render()
    }
    const observer = new ResizeObserver(resize)
    observer.observe(host)
    resize()
    animate()

    return () => {
      window.cancelAnimationFrame(animationFrame)
      observer.disconnect()
      controls.removeEventListener('change', render)
      controls.dispose()
      model.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose()
          if (Array.isArray(object.material)) object.material.forEach((entry) => entry.dispose())
          else object.material.dispose()
        }
      })
      material.dispose()
      sideMaterial.dispose()
      renderer.dispose()
    }
  }, [kind])

  return <div className="museum-solid-preview" role="group" aria-label={`Modelo 3D rotacionável: ${label}`}>
    <canvas ref={canvasRef} className="museum-solid-canvas" aria-label={`${label}. Arraste para rotacionar e use a roda do mouse para aproximar.`} />
    <span>Arraste para rotacionar · use a roda para aproximar</span>
  </div>
}

function parseAnswer(value: string): number | undefined {
  const match = value.trim().replace(',', '.').match(/[+-]?\d+(?:\.\d+)?/)
  if (!match) return undefined
  const answer = Number(match[0])
  return Number.isFinite(answer) ? answer : undefined
}

export default function MuseumRoom() {
  const { room: roomParam } = useParams()
  if (!roomParam || !(roomParam in museumRooms)) return <Navigate to="/museu" replace />
  return <InteractiveRoom roomId={roomParam as RoomId} />
}

function InteractiveRoom({ roomId }: { roomId: RoomId }) {
  const sceneRef = useRef<HTMLDivElement>(null)
  const imageRef = useRef<HTMLImageElement>(null)
  const [bounds, setBounds] = useState<ImageBounds>({ left: 0, top: 0, width: 100, height: 100 })
  const [progress, setProgress] = useState<MuseumProgress>(getMuseumProgress)
  const [customization, setCustomization] = useState<MuseumCustomization>(createDefaultCustomization)
  const [selectedHotspot, setSelectedHotspot] = useState<MuseumHotspot | null>(null)
  const [answer, setAnswer] = useState('')
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const room = museumRooms[roomId]
  const hotspots = getCustomizedHotspots(roomId, customization)
  const solved = progress.rooms[roomId].completedHotspots
  const roomComplete = isRoomComplete(progress, roomId)

  const measureImage = useCallback(() => {
    const scene = sceneRef.current
    const image = imageRef.current
    if (!scene || !image?.naturalWidth || !image.naturalHeight) return
    const { width: sceneWidth, height: sceneHeight } = scene.getBoundingClientRect()
    if (!sceneWidth || !sceneHeight) return
    const scale = Math.max(sceneWidth / image.naturalWidth, sceneHeight / image.naturalHeight)
    const imageWidth = image.naturalWidth * scale
    const imageHeight = image.naturalHeight * scale
    setBounds({
      left: ((sceneWidth - imageWidth) / 2 / sceneWidth) * 100,
      top: ((sceneHeight - imageHeight) / 2 / sceneHeight) * 100,
      width: (imageWidth / sceneWidth) * 100,
      height: (imageHeight / sceneHeight) * 100,
    })
  }, [])

  useLayoutEffect(() => {
    measureImage()
    const scene = sceneRef.current
    if (!scene) return
    const observer = new ResizeObserver(measureImage)
    observer.observe(scene)
    return () => observer.disconnect()
  }, [measureImage, roomId])

  useEffect(() => {
    const refresh = () => setProgress(getMuseumProgress())
    window.addEventListener(MUSEUM_PROGRESS_EVENT, refresh)
    window.addEventListener('storage', refresh)
    return () => {
      window.removeEventListener(MUSEUM_PROGRESS_EVENT, refresh)
      window.removeEventListener('storage', refresh)
    }
  }, [])

  useEffect(() => {
    let active = true
    async function loadCustomization() {
      if (!supabase) return
      const { data } = await supabase.from('museum_settings').select('settings').eq('id', 'default').maybeSingle()
      if (active && data?.settings) setCustomization(normalizeCustomization(data.settings))
    }
    void loadCustomization()
    return () => { active = false }
  }, [roomId])

  useEffect(() => {
    if (!selectedHotspot) return
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeChallenge()
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [selectedHotspot])

  if (!isRoomUnlocked(progress, roomId)) return <Navigate to="/museu" replace />

  function openChallenge(hotspot: MuseumHotspot) {
    setSelectedHotspot(hotspot)
    setAnswer('')
    setFeedback(solved.includes(hotspot.id)
      ? { correct: true, text: 'Esta descoberta já foi registrada.', clue: progress.rooms[roomId].clues[hotspot.id] ?? hotspot.clue }
      : null)
  }

  function closeChallenge() {
    setSelectedHotspot(null)
    setAnswer('')
    setFeedback(null)
  }

  function verifyAnswer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selectedHotspot) return
    const numericAnswer = parseAnswer(answer)
    if (numericAnswer !== selectedHotspot.answer) {
      setFeedback({ correct: false, text: 'Ainda não. Confira as medidas e tente novamente.' })
      return
    }
    const updated = completeHotspot(roomId, selectedHotspot.id, answer.trim())
    setProgress(updated)
    setFeedback({ correct: true, text: 'Resposta correta. Nova pista registrada.', clue: selectedHotspot.clue })
  }

  const roomIndex = roomOrder.indexOf(roomId)
  const nextRoom = roomOrder[roomIndex + 1]

  return (
    <>
      <main className="museum-room-fullscreen" aria-label={room.title}>
        <div className="museum-room-scene" ref={sceneRef}>
          <img ref={imageRef} src={roomImages[roomId]} alt={room.imageAlt} onLoad={measureImage} />
          <div
            className="museum-hotspots"
            style={{ left: `${bounds.left}%`, top: `${bounds.top}%`, width: `${bounds.width}%`, height: `${bounds.height}%` }}
          >
            {hotspots.map((hotspot, index) => {
              const completed = solved.includes(hotspot.id)
              return (
                <button
                  key={hotspot.id}
                  type="button"
                  className={`museum-hotspot${completed ? ' completed' : ''}`}
                  style={{ left: `${hotspot.x}%`, top: `${hotspot.y}%` }}
                  aria-label={`${hotspot.label}${completed ? ', pista descoberta' : ', investigar'}`}
                  onClick={() => openChallenge(hotspot)}
                >
                  <span className="museum-hotspot-icon">{completed ? <Check size={14} /> : <Search size={14} />}</span>
                  <span className="museum-hotspot-tooltip">{completed ? 'Pista descoberta' : 'Investigar'}</span>
                  <span className="sr-only">Objeto investigável {index + 1}</span>
                </button>
              )
            })}
          </div>

          {selectedHotspot && (
            <div className="museum-challenge-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) closeChallenge() }}>
              <section className="museum-challenge-modal" role="dialog" aria-modal="true" aria-labelledby="museum-challenge-title">
                <button className="museum-challenge-close" type="button" aria-label="Fechar investigação" onClick={closeChallenge}><X size={18} /></button>
                <span className="museum-challenge-eyebrow"><Search size={14} /> INVESTIGAÇÃO</span>
                <h2 id="museum-challenge-title">{selectedHotspot.title}</h2>
                <p className="museum-challenge-context">{selectedHotspot.context}</p>
                <p className="museum-challenge-problem">{selectedHotspot.problem}</p>
                <SolidPreview kind={selectedHotspot.solid} />
                {feedback?.correct ? (
                  <div className="museum-challenge-success">
                    <span><CheckCircle2 size={18} /> {feedback.text}</span>
                    {feedback.clue && <p><KeyRound size={15} /> <b>Pista:</b> {feedback.clue}</p>}
                    <button className="museum-challenge-submit" type="button" onClick={closeChallenge}>Continuar explorando</button>
                  </div>
                ) : (
                  <form className="museum-challenge-form" onSubmit={verifyAnswer}>
                    <label htmlFor="museum-answer">Sua resposta</label>
                    <div className="museum-answer-wrap">
                      <input id="museum-answer" autoFocus value={answer} onChange={(event) => setAnswer(event.target.value)} placeholder={`Resposta em ${selectedHotspot.unit}`} inputMode="decimal" required />
                      <span>{selectedHotspot.unit}</span>
                    </div>
                    {feedback && <p className="museum-challenge-error" role="alert">{feedback.text}</p>}
                    <button className="museum-challenge-submit" type="submit">Verificar resposta</button>
                  </form>
                )}
              </section>
            </div>
          )}
        </div>
      </main>
      <footer className="museum-room-footer">
        <span>O Roubo no Museu <i /> Pistas: {solved.length}/3</span>
        <div className="museum-room-footer-actions">
          {roomComplete
            ? nextRoom
              ? <Link to={`/museu/${nextRoom}`}>Próxima sala desbloqueada <CheckCircle2 size={14} /></Link>
              : null
            : <span className="museum-exit-locked"><LockKeyhole size={13} /> Sala bloqueada</span>}
          <Link to="/museu"><ArrowLeft size={14} /> Voltar ao museu</Link>
        </div>
      </footer>
    </>
  )
}

