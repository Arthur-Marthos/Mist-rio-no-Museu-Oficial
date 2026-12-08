import { museumRooms, roomOrder, type MuseumHotspot, type RoomId } from '../data/museumGame'

export const customSolidKinds = ['cone', 'cylinder', 'sphere', 'rectangular-prism', 'square-pyramid'] as const
export type CustomSolidKind = (typeof customSolidKinds)[number]
export type CustomMeasurements = Partial<Record<'radius' | 'height' | 'length' | 'width' | 'side', number>>
export type CustomChallenge = { solid: CustomSolidKind; unit: 'cm' | 'm'; measurements: CustomMeasurements }
export type HotspotCustomization = { x: number; y: number; challenge: CustomChallenge | null }
export type MuseumCustomization = Record<RoomId, Record<string, HotspotCustomization>>

export const solidLabels: Record<CustomSolidKind, string> = {
  cone: 'Cone',
  cylinder: 'Cilindro',
  sphere: 'Esfera',
  'rectangular-prism': 'Prisma retangular',
  'square-pyramid': 'Pirâmide de base quadrada',
}

export function createDefaultCustomization(): MuseumCustomization {
  return Object.fromEntries(roomOrder.map((roomId) => [roomId, Object.fromEntries(
    museumRooms[roomId].hotspots.map(({ id, x, y }) => [id, { x, y, challenge: null }]),
  )])) as MuseumCustomization
}

function isCustomSolid(value: unknown): value is CustomSolidKind {
  return typeof value === 'string' && (customSolidKinds as readonly string[]).includes(value)
}

export function normalizeCustomization(value: unknown): MuseumCustomization {
  const defaults = createDefaultCustomization()
  if (!value || typeof value !== 'object') return defaults
  const saved = value as Partial<Record<RoomId, Record<string, unknown>>>
  for (const roomId of roomOrder) {
    for (const hotspot of museumRooms[roomId].hotspots) {
      const entry = saved[roomId]?.[hotspot.id]
      if (!entry || typeof entry !== 'object') continue
      const item = entry as { x?: unknown; y?: unknown; challenge?: unknown }
      const x = Number(item.x)
      const y = Number(item.y)
      defaults[roomId][hotspot.id].x = Number.isFinite(x) ? Math.min(100, Math.max(0, x)) : hotspot.x
      defaults[roomId][hotspot.id].y = Number.isFinite(y) ? Math.min(100, Math.max(0, y)) : hotspot.y
      if (!item.challenge || typeof item.challenge !== 'object') continue
      const challenge = item.challenge as { solid?: unknown; unit?: unknown; measurements?: unknown }
      if (!isCustomSolid(challenge.solid) || (challenge.unit !== 'cm' && challenge.unit !== 'm') || !challenge.measurements || typeof challenge.measurements !== 'object') continue
      const dimensions = challenge.measurements as Record<string, unknown>
      const measurements: CustomMeasurements = {}
      for (const dimension of ['radius', 'height', 'length', 'width', 'side'] as const) {
        const number = Number(dimensions[dimension])
        if (Number.isFinite(number) && number > 0) measurements[dimension] = number
      }
      const requiredDimensions: Record<CustomSolidKind, (keyof CustomMeasurements)[]> = {
        cone: ['radius', 'height'], cylinder: ['radius', 'height'], sphere: ['radius'],
        'rectangular-prism': ['length', 'width', 'height'], 'square-pyramid': ['side', 'height'],
      }
      if (!requiredDimensions[challenge.solid].every((dimension) => measurements[dimension] !== undefined)) continue
      defaults[roomId][hotspot.id].challenge = { solid: challenge.solid, unit: challenge.unit, measurements }
    }
  }
  return defaults
}

function formatNumber(value: number): string {
  return String(Number(value.toFixed(2)))
}

function createVolumeChallenge(challenge: CustomChallenge) {
  const { solid, unit, measurements: m } = challenge
  let formula: string
  let steps: string[]
  let answer: number
  let name = solidLabels[solid]
  if (solid === 'cone') {
    const r = m.radius!, h = m.height!
    formula = 'Volume do cone: V = π × r² × h ÷ 3 (use π = 3,14)'
    answer = Math.round((3.14 * r * r * h / 3) * 100) / 100
    steps = [`V = 3,14 × ${formatNumber(r)}² × ${formatNumber(h)} ÷ 3`, `V = ${formatNumber(3.14 * r * r)} × ${formatNumber(h)} ÷ 3`, `V = ${formatNumber(answer)} ${unit}³`]
  } else if (solid === 'cylinder') {
    const r = m.radius!, h = m.height!
    formula = 'Volume do cilindro: V = π × r² × h (use π = 3,14)'
    answer = Math.round((3.14 * r * r * h) * 100) / 100
    steps = [`V = 3,14 × ${formatNumber(r)}² × ${formatNumber(h)}`, `V = ${formatNumber(3.14 * r * r)} × ${formatNumber(h)}`, `V = ${formatNumber(answer)} ${unit}³`]
  } else if (solid === 'sphere') {
    const r = m.radius!
    formula = 'Volume da esfera: V = 4 × π × r³ ÷ 3 (use π = 3,14)'
    answer = Math.round((4 * 3.14 * r ** 3 / 3) * 100) / 100
    steps = [`V = 4 × 3,14 × ${formatNumber(r)}³ ÷ 3`, `V = ${formatNumber(4 * 3.14 * r ** 3)} ÷ 3`, `V = ${formatNumber(answer)} ${unit}³`]
  } else if (solid === 'rectangular-prism') {
    const l = m.length!, w = m.width!, h = m.height!
    formula = 'Volume do prisma retangular: V = comprimento × largura × altura'
    answer = Math.round((l * w * h) * 100) / 100
    steps = [`V = ${formatNumber(l)} × ${formatNumber(w)} × ${formatNumber(h)}`, `V = ${formatNumber(l * w)} × ${formatNumber(h)}`, `V = ${formatNumber(answer)} ${unit}³`]
  } else {
    const a = m.side!, h = m.height!
    formula = 'Volume da pirâmide de base quadrada: V = lado² × altura ÷ 3'
    answer = Math.round((a * a * h / 3) * 100) / 100
    steps = [`V = ${formatNumber(a)}² × ${formatNumber(h)} ÷ 3`, `V = ${formatNumber(a * a)} × ${formatNumber(h)} ÷ 3`, `V = ${formatNumber(answer)} ${unit}³`]
  }
  const dimensions = solid === 'sphere'
    ? `raio de ${formatNumber(m.radius!)} ${unit}`
    : solid === 'cone' || solid === 'cylinder'
      ? `raio de ${formatNumber(m.radius!)} ${unit} e altura de ${formatNumber(m.height!)} ${unit}`
      : solid === 'rectangular-prism'
        ? `comprimento ${formatNumber(m.length!)} ${unit}, largura ${formatNumber(m.width!)} ${unit} e altura ${formatNumber(m.height!)} ${unit}`
        : `lado da base de ${formatNumber(m.side!)} ${unit} e altura de ${formatNumber(m.height!)} ${unit}`
  return {
    title: `Desafio: ${name}`,
    context: `O professor configurou um desafio de volume com um sólido geométrico.`,
    problem: `Um sólido em forma de ${name.toLocaleLowerCase('pt-BR')} tem ${dimensions}. Qual é o volume? Use π = 3,14 quando necessário.`,
    answer,
    unit: `${unit}³`,
    solution: { formula, steps },
    solid: solid === 'square-pyramid' ? 'pyramid' as const : solid,
  }
}

export function getCustomizedHotspots(roomId: RoomId, customization: MuseumCustomization): MuseumHotspot[] {
  return museumRooms[roomId].hotspots.map((hotspot) => {
    const saved = customization[roomId]?.[hotspot.id]
    if (!saved) return hotspot
    const positioned = { ...hotspot, x: saved.x, y: saved.y }
    if (!saved.challenge) return positioned
    return { ...positioned, ...createVolumeChallenge(saved.challenge) }
  })
}
