import { museumRooms, roomOrder, type RoomId } from '../data/museumGame'
import { supabase } from './supabase'

const STORAGE_KEY = 'museum-game-progress-v1'
export const MUSEUM_PROGRESS_EVENT = 'museum-game-progress-updated'

export type RoomProgress = {
  completedHotspots: string[]
  answers: Record<string, string>
  clues: Record<string, string>
}

export type MuseumProgress = {
  rooms: Record<RoomId, RoomProgress>
  completedRooms: RoomId[]
  finalCompleted: boolean
}

let activeUserId: string | null = null
let currentProgress: MuseumProgress | null = null

function emptyRoomProgress(): RoomProgress {
  return { completedHotspots: [], answers: {}, clues: {} }
}

function emptyProgress(): MuseumProgress {
  return {
    rooms: {
      antiguidades: emptyRoomProgress(),
      expedicao: emptyRoomProgress(),
      'galeria-real': emptyRoomProgress(),
      fosseis: emptyRoomProgress(),
    },
    completedRooms: [],
    finalCompleted: false,
  }
}

function normalizeProgress(value: unknown): MuseumProgress {
  const saved = value && typeof value === 'object' ? value as Partial<MuseumProgress> : {}
  const clean = emptyProgress()

  for (const roomId of roomOrder) {
    const savedRoom = saved.rooms?.[roomId]
    if (!savedRoom) continue
    const validIds = new Set(museumRooms[roomId].hotspots.map((hotspot) => hotspot.id))
    clean.rooms[roomId] = {
      completedHotspots: Array.isArray(savedRoom.completedHotspots)
        ? savedRoom.completedHotspots.filter((id) => validIds.has(id))
        : [],
      answers: Object.fromEntries(Object.entries(savedRoom.answers ?? {}).filter(([id]) => validIds.has(id))),
      clues: Object.fromEntries(Object.entries(savedRoom.clues ?? {}).filter(([id]) => validIds.has(id))),
    }
  }
  clean.completedRooms = roomOrder.filter((id) => clean.rooms[id].completedHotspots.length === museumRooms[id].hotspots.length)
  clean.finalCompleted = Boolean(saved.finalCompleted && clean.completedRooms.length === roomOrder.length)
  return clean
}

function storageKey(userId = activeUserId): string {
  return `${STORAGE_KEY}:${userId ?? 'demo'}`
}

function readLocalProgress(userId: string | null): MuseumProgress {
  if (typeof window === 'undefined') return emptyProgress()
  try {
    const raw = window.localStorage.getItem(storageKey(userId))
    return raw ? normalizeProgress(JSON.parse(raw)) : emptyProgress()
  } catch {
    return emptyProgress()
  }
}

function notifyProgressChanged(): void {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(MUSEUM_PROGRESS_EVENT))
}

export async function setMuseumProgressUser(userId: string | null): Promise<void> {
  activeUserId = userId
  currentProgress = readLocalProgress(userId)
  notifyProgressChanged()

  if (!userId || !supabase) return
  const { data, error } = await supabase
    .from('user_game_progress')
    .select('state')
    .eq('user_id', userId)
    .maybeSingle()

  if (activeUserId !== userId || error || !data?.state) return
  currentProgress = normalizeProgress(data.state)
  try {
    window.localStorage.setItem(storageKey(userId), JSON.stringify(currentProgress))
  } catch {
    // The Supabase copy remains the durable source when browser storage is unavailable.
  }
  notifyProgressChanged()
}

export function getMuseumProgress(): MuseumProgress {
  if (!currentProgress) currentProgress = readLocalProgress(activeUserId)
  return currentProgress
}

function persist(progress: MuseumProgress): void {
  currentProgress = progress
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(storageKey(), JSON.stringify(progress))
    } catch {
      // Keep the in-memory investigation usable if browser storage is unavailable.
    }
    notifyProgressChanged()
  }

  const userId = activeUserId
  if (userId && supabase) {
    void supabase.from('user_game_progress').upsert({
      user_id: userId,
      state: progress,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'user_id' })
  }
}

export function completeHotspot(roomId: RoomId, hotspotId: string, answer: string): MuseumProgress {
  const room = museumRooms[roomId]
  const hotspot = room.hotspots.find((item) => item.id === hotspotId)
  const current = getMuseumProgress()
  if (!hotspot || current.rooms[roomId].completedHotspots.includes(hotspotId)) return current

  const completedHotspots = [...current.rooms[roomId].completedHotspots, hotspotId]
  const updated: MuseumProgress = {
    ...current,
    rooms: {
      ...current.rooms,
      [roomId]: {
        completedHotspots,
        answers: { ...current.rooms[roomId].answers, [hotspotId]: answer },
        clues: { ...current.rooms[roomId].clues, [hotspotId]: hotspot.clue },
      },
    },
    completedRooms: roomOrder.filter((id) => id === roomId
      ? completedHotspots.length === room.hotspots.length
      : current.completedRooms.includes(id)),
  }
  persist(updated)
  return updated
}

export function completeFinalInvestigation(): MuseumProgress {
  const current = getMuseumProgress()
  if (current.completedRooms.length !== roomOrder.length) return current
  const updated = { ...current, finalCompleted: true }
  persist(updated)
  return updated
}

export function isRoomComplete(progress: MuseumProgress, roomId: RoomId): boolean {
  return progress.completedRooms.includes(roomId)
}

export function isRoomUnlocked(progress: MuseumProgress, roomId: RoomId): boolean {
  if (isRoomComplete(progress, roomId)) return true
  const index = roomOrder.indexOf(roomId)
  return index === 0 || progress.completedRooms.includes(roomOrder[index - 1])
}

export function isInvestigationComplete(progress: MuseumProgress): boolean {
  return progress.completedRooms.length === roomOrder.length
}
