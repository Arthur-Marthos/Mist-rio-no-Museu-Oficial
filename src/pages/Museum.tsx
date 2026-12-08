import { useEffect, useState } from 'react'
import { Bone, CheckCircle2, Compass, Crown, Landmark, LockKeyhole, Map, Search, Star } from 'lucide-react'
import { Link } from 'react-router-dom'
import MuseumModel3D, { type MuseumMarkerPositions } from '../components/MuseumModel3D'
import { roomOrder, type RoomId } from '../data/museumGame'
import { getMuseumProgress, isInvestigationComplete, isRoomComplete, isRoomUnlocked, MUSEUM_PROGRESS_EVENT, type MuseumProgress } from '../lib/museumProgress'

type RoomStatus = 'available' | 'locked' | 'complete'

const rooms: { id: RoomId; name: string; icon: typeof Landmark; position: string }[] = [
  { id: 'antiguidades', name: 'Egito Antigo', icon: Landmark, position: 'northwest' },
  { id: 'galeria-real', name: 'Galeria Real', icon: Crown, position: 'northeast' },
  { id: 'expedicao', name: 'Sala Nórdica', icon: Compass, position: 'southwest' },
  { id: 'fosseis', name: 'Pré-História', icon: Bone, position: 'southeast' },
]

function ProgressLegend() {
  return (
    <div className="museum-legend" aria-label="Legenda da planta">
      <span className="legend-complete"><CheckCircle2 aria-hidden="true" /> Concluído</span>
      <span className="legend-available"><Star aria-hidden="true" fill="currentColor" /> Disponível</span>
      <span className="legend-locked"><LockKeyhole aria-hidden="true" fill="currentColor" /> Bloqueado</span>
    </div>
  )
}

export default function Museum() {
  const [progress, setProgress] = useState<MuseumProgress>(getMuseumProgress)
  const [showBlockedMessage, setShowBlockedMessage] = useState(false)
  const [markerPositions, setMarkerPositions] = useState<MuseumMarkerPositions>({})


  useEffect(() => {
    if (!showBlockedMessage) return
    const timeoutId = window.setTimeout(() => setShowBlockedMessage(false), 4000)
    return () => window.clearTimeout(timeoutId)
  }, [showBlockedMessage])

  useEffect(() => {
    const refresh = () => setProgress(getMuseumProgress())
    window.addEventListener(MUSEUM_PROGRESS_EVENT, refresh)
    window.addEventListener('storage', refresh)
    return () => {
      window.removeEventListener(MUSEUM_PROGRESS_EVENT, refresh)
      window.removeEventListener('storage', refresh)
    }
  }, [])

  const completedCount = progress.completedRooms.length
  const allComplete = isInvestigationComplete(progress)

  return (
    <>
      <section className="museum-plan-card">
        <header className="museum-plan-header">
          <h1><Map size={16} strokeWidth={2.5} /> Planta do museu</h1>
          <ProgressLegend />
        </header>
        <div className="museum-map-stage">
          <MuseumModel3D onMarkerPositionsChange={setMarkerPositions} />

          <nav className="museum-room-markers" aria-label="Salas do museu">
            {rooms.map(({ id, name, icon: Icon, position }) => {
              const complete = isRoomComplete(progress, id)
              const unlocked = isRoomUnlocked(progress, id)
              const status: RoomStatus = complete ? 'complete' : unlocked ? 'available' : 'locked'
              const StatusIcon = complete ? CheckCircle2 : unlocked ? Star : LockKeyhole
              const content = <>
                <StatusIcon className={`room-progress-icon ${status}`} aria-hidden="true" fill={status === 'complete' ? 'none' : 'currentColor'} />
                <Icon aria-hidden="true" size={19} strokeWidth={1.8} />
                <span>{name}</span>
                <small>{complete ? '3/3 pistas' : unlocked ? `${progress.rooms[id].completedHotspots.length}/3 pistas` : 'Sala bloqueada'}</small>
              </>

              return unlocked ? (
                <Link key={id} to={`/museu/${id}`} className={`museum-room-marker ${position} ${status}`} style={markerPositions[id]} aria-label={`${name}, ${status === 'complete' ? 'concluída' : 'disponível'}`}>
                  {content}
                </Link>
              ) : (
                <div key={id} className={`museum-room-marker ${position} ${status}`} style={markerPositions[id]} aria-disabled="true" aria-label={`${name}, bloqueada`}>
                  {content}
                </div>
              )
            })}
            {allComplete ? (
              <div className="museum-room-marker museum-center-marker complete" style={markerPositions.solution} aria-label="Salas concluídas">
                <Search aria-hidden="true" size={19} strokeWidth={1.8} />
                <span>Salas concluídas</span>
              </div>
            ) : (
              <button type="button" className="museum-room-marker museum-center-marker locked" style={markerPositions.solution} aria-label="Solucionar, conclua primeiro as quatro salas" onClick={() => setShowBlockedMessage(true)}>
                <Search aria-hidden="true" size={19} strokeWidth={1.8} />
                <span>Solucionar</span>
                <small>Conclua as salas</small>
              </button>
            )}
            {showBlockedMessage && !allComplete && (
              <div className="museum-solve-message" role="alert">Conclua a investigação nas salas antes de solucionar o caso</div>
            )}
          </nav>
        </div>
      </section>
      <div className="museum-overall-progress" aria-label="Progresso da investigação">
        <span>Salas concluídas: {completedCount}/{roomOrder.length}</span>
        <span className="museum-overall-track"><i style={{ width: `${(completedCount / roomOrder.length) * 100}%` }} /></span>
      </div>
    </>
  )
}








