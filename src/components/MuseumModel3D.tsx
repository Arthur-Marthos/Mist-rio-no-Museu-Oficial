import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import museumMapImage from '../images/museuVista.png'

export type MuseumMarkerKey = 'antiguidades' | 'galeria-real' | 'expedicao' | 'fosseis' | 'solution'
export type MuseumMarkerPositions = Partial<Record<MuseumMarkerKey, { left: string; top: string }>>

function box(parent: THREE.Object3D, size: [number, number, number], position: [number, number, number], material: THREE.Material, rotationY = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material)
  mesh.position.set(...position)
  mesh.rotation.y = rotationY
  mesh.castShadow = true
  mesh.receiveShadow = true
  parent.add(mesh)
  return mesh
}

function cylinder(parent: THREE.Object3D, radiusTop: number, radiusBottom: number, height: number, position: [number, number, number], material: THREE.Material, radialSegments = 20) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radiusTop, radiusBottom, height, radialSegments), material)
  mesh.position.set(...position)
  mesh.castShadow = true
  mesh.receiveShadow = true
  parent.add(mesh)
  return mesh
}

function beam(parent: THREE.Object3D, start: THREE.Vector3, end: THREE.Vector3, radius: number, material: THREE.Material) {
  const direction = new THREE.Vector3().subVectors(end, start)
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, direction.length(), 8), material)
  mesh.position.copy(start).add(end).multiplyScalar(0.5)
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize())
  mesh.castShadow = true
  parent.add(mesh)
  return mesh
}

function addDisplay(parent: THREE.Object3D, x: number, z: number, stone: THREE.Material, glass: THREE.Material, gold: THREE.Material) {
  box(parent, [1.1, 0.22, 0.85], [x, 0.18, z], gold)
  box(parent, [0.9, 0.55, 0.68], [x, 0.55, z], stone)
  const caseMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 0.6, 0.78), glass)
  caseMesh.position.set(x, 1.1, z)
  caseMesh.castShadow = true
  parent.add(caseMesh)
}

function addColumn(parent: THREE.Object3D, x: number, z: number, stone: THREE.Material, gold: THREE.Material, height = 2.6) {
  cylinder(parent, 0.22, 0.28, 0.18, [x, 0.18, z], gold, 16)
  cylinder(parent, 0.14, 0.18, height, [x, 0.18 + height / 2, z], stone, 16)
  cylinder(parent, 0.23, 0.19, 0.16, [x, 0.26 + height, z], gold, 16)
}

function buildMuseum(scene: THREE.Scene) {
  const markerAnchors = {} as Record<MuseumMarkerKey, THREE.Object3D>
  const materials = {
    foundation: new THREE.MeshStandardMaterial({ color: 0x283348, roughness: 0.88 }),
    marble: new THREE.MeshStandardMaterial({ color: 0xc2b79e, roughness: 0.72 }),
    marbleLight: new THREE.MeshStandardMaterial({ color: 0xd9cfb9, roughness: 0.65 }),
    wall: new THREE.MeshStandardMaterial({ color: 0x604b3b, roughness: 0.82 }),
    wallLight: new THREE.MeshStandardMaterial({ color: 0x8d7256, roughness: 0.78 }),
    wood: new THREE.MeshStandardMaterial({ color: 0x39271f, roughness: 0.77 }),
    red: new THREE.MeshStandardMaterial({ color: 0x762f2a, roughness: 0.92 }),
    gold: new THREE.MeshStandardMaterial({ color: 0xd2a74e, metalness: 0.68, roughness: 0.34 }),
    bronze: new THREE.MeshStandardMaterial({ color: 0x7d5a2b, metalness: 0.66, roughness: 0.38 }),
    bone: new THREE.MeshStandardMaterial({ color: 0xe4d8b9, roughness: 0.7 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x9eb6bb, transparent: true, opacity: 0.28, roughness: 0.2, metalness: 0.15 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x121a28, roughness: 0.7 }),
  }
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ color: 0x101827, roughness: 1 }))
  floor.rotation.x = -Math.PI / 2
  floor.position.y = -0.72
  floor.receiveShadow = true
  scene.add(floor)

  const museum = new THREE.Group()
  scene.add(museum)
  box(museum, [11.8, 0.65, 11.8], [0, -0.28, 0], materials.foundation)
  cylinder(museum, 4.25, 4.25, 0.22, [0, 0.12, 0], materials.gold, 64)
  cylinder(museum, 4.05, 4.05, 0.3, [0, 0.28, 0], materials.marble, 64)
  cylinder(museum, 3.45, 3.45, 0.08, [0, 0.46, 0], materials.marbleLight, 64)
  cylinder(museum, 2.15, 2.15, 0.13, [0, 0.52, 0], materials.dark, 48)
  cylinder(museum, 1.8, 1.8, 0.16, [0, 0.59, 0], materials.marble, 48)

  const rotundaColumns = 10
  for (let i = 0; i < rotundaColumns; i++) {
    const angle = (i / rotundaColumns) * Math.PI * 2
    addColumn(museum, Math.cos(angle) * 3.05, Math.sin(angle) * 3.05, materials.marbleLight, materials.gold, 3.25)
  }
  cylinder(museum, 3.55, 3.75, 0.28, [0, 3.68, 0], materials.bronze, 48)
  cylinder(museum, 3.25, 3.55, 0.22, [0, 3.92, 0], materials.dark, 48)
  const dome = new THREE.Mesh(new THREE.SphereGeometry(3.28, 48, 18, 0, Math.PI * 2, 0, Math.PI / 2), materials.wallLight)
  dome.position.y = 3.96
  dome.castShadow = true
  dome.receiveShadow = true
  museum.add(dome)
  cylinder(museum, 0.25, 0.38, 0.24, [0, 7.18, 0], materials.gold, 24)
  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2
    beam(museum, new THREE.Vector3(Math.cos(angle) * 0.35, 7.12, Math.sin(angle) * 0.35), new THREE.Vector3(Math.cos(angle) * 3.18, 4.13, Math.sin(angle) * 3.18), 0.035, materials.dark)
  }

  const wings = [
    { name: 'egypt', x: -7.1, z: -1.1, turn: 1.42 },
    { name: 'royal', x: -1.1, z: -7.1, turn: 0.15 },
    { name: 'nordic', x: 1.1, z: 7.1, turn: Math.PI + 0.15 },
    { name: 'fossil', x: 7.1, z: 1.1, turn: -1.72 },
  ]

  for (const wing of wings) {
    const room = new THREE.Group()
    room.position.set(wing.x, 0, wing.z)
    room.rotation.y = wing.turn
    museum.add(room)
    const markerAnchor = new THREE.Object3D()
    markerAnchor.position.set(0, 0.8, 0)
    room.add(markerAnchor)
    const roomKey: MuseumMarkerKey = wing.name === 'egypt' ? 'antiguidades' : wing.name === 'royal' ? 'galeria-real' : wing.name === 'nordic' ? 'expedicao' : 'fosseis'
    markerAnchors[roomKey] = markerAnchor
    box(room, [7.1, 0.58, 5.9], [0, -0.12, 0], materials.wood)
    box(room, [6.8, 0.12, 5.6], [0, 0.22, 0], materials.marble)
    box(room, [6.7, 0.045, 5.35], [0, 0.3, 0], materials.marbleLight)
    box(room, [7.25, 2.6, 0.34], [0, 1.42, -2.9], materials.wall)
    box(room, [0.34, 2.35, 5.3], [-3.47, 1.3, -0.15], materials.wall)
    box(room, [0.34, 2.35, 5.3], [3.47, 1.3, -0.15], materials.wall)
    box(room, [7.15, 0.18, 0.42], [0, 2.72, -2.86], materials.gold)
    for (const x of [-2.8, 2.8]) {
      addColumn(room, x, -2.48, materials.wallLight, materials.gold, 2.25)
    }

    if (wing.name === 'egypt') {
      box(room, [2.7, 0.2, 1.55], [0, 0.48, -0.1], materials.gold)
      box(room, [2.25, 0.75, 1.2], [0, 0.9, -0.1], materials.wallLight)
      box(room, [1.35, 0.28, 0.76], [0, 1.4, -0.1], materials.gold)
      const sarcophagus = box(room, [1.85, 0.42, 0.62], [0, 1.78, -0.1], materials.gold)
      sarcophagus.rotation.z = -0.1
      for (const x of [-2.15, 2.15]) {
        cylinder(room, 0.12, 0.52, 1.65, [x, 1.12, 0.65], materials.gold, 4)
      }
      addDisplay(room, -1.65, -1.15, materials.marbleLight, materials.glass, materials.gold)
      addDisplay(room, 1.65, 0.65, materials.marbleLight, materials.glass, materials.gold)
      cylinder(room, 0.2, 0.28, 1.2, [0.25, 0.95, 1.75], materials.bronze, 10)
    }

    if (wing.name === 'royal') {
      box(room, [2.4, 0.045, 4.6], [0, 0.38, 0], materials.red)
      box(room, [2.4, 0.08, 1.3], [0, 0.44, -0.2], materials.gold)
      box(room, [1.35, 0.78, 0.9], [0, 1.0, -0.2], materials.wallLight)
      for (const x of [-1.65, 1.65]) {
        const wheel = cylinder(room, 0.68, 0.68, 0.14, [x, 0.95, 0.65], materials.bronze, 24)
        wheel.rotation.z = Math.PI / 2
        cylinder(room, 0.12, 0.12, 0.18, [x, 0.95, 0.65], materials.gold, 16).rotation.z = Math.PI / 2
      }
      box(room, [2.3, 0.28, 1.35], [0, 1.35, 0.65], materials.gold)
      box(room, [2.1, 0.72, 1.15], [0, 1.78, 0.65], materials.wallLight)
      addDisplay(room, -2.1, -0.9, materials.marbleLight, materials.glass, materials.gold)
      addDisplay(room, 2.1, -0.9, materials.marbleLight, materials.glass, materials.gold)
    }

    if (wing.name === 'nordic') {
      const hull = box(room, [4.4, 0.65, 1.25], [0, 0.72, 0.2], materials.wood)
      hull.rotation.y = -0.08
      box(room, [3.4, 0.16, 0.95], [0, 1.07, 0.2], materials.wallLight)
      for (let i = -2; i <= 2; i++) {
        beam(room, new THREE.Vector3(i * 0.52, 1.12, 0.18), new THREE.Vector3(i * 0.52, 2.4, 0.18), 0.045, materials.wood)
      }
      beam(room, new THREE.Vector3(0, 1.45, 0.18), new THREE.Vector3(0, 3.45, 0.18), 0.07, materials.wood)
      const sail = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.65, 0.05), new THREE.MeshStandardMaterial({ color: 0xb8a67d, side: THREE.DoubleSide, roughness: 0.9 }))
      sail.position.set(0.35, 2.5, 0.18)
      sail.rotation.y = 0.1
      room.add(sail)
      for (const x of [-2.3, 2.3]) {
        const shield = cylinder(room, 0.46, 0.46, 0.12, [x, 1.1, -1.5], materials.red, 16)
        shield.rotation.z = Math.PI / 2
        cylinder(room, 0.09, 0.09, 0.15, [x + 0.1, 1.1, -1.5], materials.gold, 12).rotation.z = Math.PI / 2
      }
      addDisplay(room, -2.2, 1.9, materials.marbleLight, materials.glass, materials.gold)
      addDisplay(room, 2.2, 1.9, materials.marbleLight, materials.glass, materials.gold)
    }

    if (wing.name === 'fossil') {
      const spineZ = -0.25
      beam(room, new THREE.Vector3(-2.2, 1.65, spineZ), new THREE.Vector3(1.55, 1.8, spineZ), 0.17, materials.bone)
      for (let i = -2; i <= 2; i++) {
        const x = i * 0.62
        cylinder(room, 0.22, 0.2, 0.22, [x, 1.72, spineZ], materials.bone, 12).rotation.z = Math.PI / 2
        beam(room, new THREE.Vector3(x, 1.68, spineZ), new THREE.Vector3(x - 0.1, 0.52, spineZ - 1.25), 0.065, materials.bone)
        beam(room, new THREE.Vector3(x, 1.68, spineZ), new THREE.Vector3(x - 0.1, 0.52, spineZ + 1.25), 0.065, materials.bone)
      }
      beam(room, new THREE.Vector3(-2.1, 1.55, spineZ), new THREE.Vector3(-3.15, 1.12, spineZ), 0.11, materials.bone)
      beam(room, new THREE.Vector3(-3.15, 1.12, spineZ), new THREE.Vector3(-3.6, 0.8, spineZ), 0.075, materials.bone)
      beam(room, new THREE.Vector3(1.45, 1.8, spineZ), new THREE.Vector3(2.25, 1.95, spineZ), 0.15, materials.bone)
      const skull = new THREE.Mesh(new THREE.SphereGeometry(0.48, 16, 12), materials.bone)
      skull.position.set(2.4, 1.93, spineZ)
      skull.scale.set(1.25, 0.8, 0.8)
      skull.castShadow = true
      room.add(skull)
      for (const x of [-1.35, 0.75]) {
        beam(room, new THREE.Vector3(x, 1.3, spineZ), new THREE.Vector3(x + 0.08, 0.48, spineZ - 0.48), 0.12, materials.bone)
        beam(room, new THREE.Vector3(x + 0.08, 0.48, spineZ - 0.48), new THREE.Vector3(x + 0.65, 0.4, spineZ - 0.4), 0.08, materials.bone)
        beam(room, new THREE.Vector3(x, 1.3, spineZ), new THREE.Vector3(x + 0.08, 0.48, spineZ + 0.48), 0.12, materials.bone)
        beam(room, new THREE.Vector3(x + 0.08, 0.48, spineZ + 0.48), new THREE.Vector3(x + 0.65, 0.4, spineZ + 0.4), 0.08, materials.bone)
      }
      box(room, [5.5, 0.1, 3.1], [0, 0.39, 0], materials.wood)
    }
  }

  const solutionAnchor = new THREE.Object3D()
  solutionAnchor.position.set(0, 0.65, 0)
  museum.add(solutionAnchor)
  markerAnchors.solution = solutionAnchor

  const warmLight = new THREE.PointLight(0xffc36a, 34, 12, 2)
  for (const wing of wings) {
    const lamp = warmLight.clone()
    lamp.position.set(wing.x, 4.2, wing.z)
    museum.add(lamp)
  }
  return markerAnchors
}

export default function MuseumModel3D({ onMarkerPositionsChange }: { onMarkerPositionsChange: (positions: MuseumMarkerPositions) => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [unsupported, setUnsupported] = useState(false)
  const positionsCallback = useRef(onMarkerPositionsChange)
  positionsCallback.current = onMarkerPositionsChange

  useEffect(() => {
    const canvas = canvasRef.current
    const host = canvas?.parentElement
    if (!canvas || !host) return

    const scene = new THREE.Scene()
    scene.background = new THREE.Color(0x101827)
    scene.fog = new THREE.Fog(0x101827, 36, 76)
    const camera = new THREE.OrthographicCamera(-15, 15, 12, -12, 0.1, 120)
    camera.position.set(13, 20, 14)
    camera.lookAt(0, 1.8, 0)

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
    } catch {
      setUnsupported(true)
      return
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6))
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.15

    scene.add(new THREE.HemisphereLight(0xc7d9ff, 0x49301e, 2.2))
    const key = new THREE.DirectionalLight(0xffe3ae, 4.2)
    key.position.set(-8, 22, 12)
    key.castShadow = true
    key.shadow.mapSize.set(2048, 2048)
    key.shadow.camera.left = -19
    key.shadow.camera.right = 19
    key.shadow.camera.top = 19
    key.shadow.camera.bottom = -19
    scene.add(key)
    const fill = new THREE.DirectionalLight(0x8ba8d5, 1.4)
    fill.position.set(8, 12, -12)
    scene.add(fill)
    const markerAnchors = buildMuseum(scene)

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.target.set(0, 1.8, 0)
    controls.update()
    controls.enableDamping = false
    controls.enablePan = false
    controls.minPolarAngle = 0.38
    controls.maxPolarAngle = 1.38
    controls.minZoom = 0.8
    controls.maxZoom = 2.4
    controls.addEventListener('change', renderScene)

    function renderScene() {
      renderer.render(scene, camera)
      const positions = {} as MuseumMarkerPositions
      for (const key of Object.keys(markerAnchors) as MuseumMarkerKey[]) {
        const point = markerAnchors[key].getWorldPosition(new THREE.Vector3()).project(camera)
        positions[key] = { left: `${(point.x + 1) * 50}%`, top: `${(1 - point.y) * 50}%` }
      }
      positionsCallback.current(positions)
    }

    const resize = () => {
      const width = host.clientWidth
      const height = host.clientHeight
      if (!width || !height) return
      const aspect = width / height
      const span = aspect < 1.25 ? 29 : aspect > 2 ? 20 : 23
      camera.left = -(span * aspect) / 2
      camera.right = (span * aspect) / 2
      camera.top = span / 2
      camera.bottom = -span / 2
      camera.updateProjectionMatrix()
      renderer.setSize(width, height, false)
      renderScene()
    }
    const observer = new ResizeObserver(resize)
    observer.observe(host)
    resize()

    return () => {
      observer.disconnect()
      controls.removeEventListener('change', renderScene)
      controls.dispose()
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose()
          if (Array.isArray(object.material)) object.material.forEach((material) => material.dispose())
          else object.material.dispose()
        }
      })
      renderer.dispose()
    }
  }, [])

  return (
    <div className="museum-model-viewport" aria-label="Modelo tridimensional da planta do museu">
      {unsupported ? (
        <img className="museum-model-fallback" src={museumMapImage} alt="Planta isométrica do museu com quatro galerias e rotunda central." />
      ) : (
              <>
        <canvas ref={canvasRef} className="museum-model-canvas" aria-label="Museu tridimensional com quatro galerias ao redor de uma rotunda central" />
        <span className="museum-model-hint">Arraste para girar · use a roda para aproximar</span>
      </>
      )}
    </div>
  )
}






