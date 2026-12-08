import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { ArrowLeft, Check, ChevronDown, MapPin, Save } from 'lucide-react'
import { Link } from 'react-router-dom'
import { PageHeader } from '../components/Layout'
import { museumRooms, roomOrder, type RoomId } from '../data/museumGame'
import egyptImage from '../images/egito.png'
import medievalImage from '../images/medieval.png'
import carriageImage from '../images/caruagem.png'
import dinosaurImage from '../images/dinossauro.png'
import { createDefaultCustomization, customSolidKinds, normalizeCustomization, solidLabels, type CustomChallenge, type CustomMeasurements, type CustomSolidKind, type MuseumCustomization } from '../lib/museumCustomization'
import { supabase } from '../lib/supabase'

const roomImages: Record<RoomId, string> = {
  antiguidades: egyptImage,
  expedicao: medievalImage,
  'galeria-real': carriageImage,
  fosseis: dinosaurImage,
}

const dimensionFields: Record<CustomSolidKind, { key: keyof CustomMeasurements; label: string }[]> = {
  cone: [{ key: 'radius', label: 'Raio' }, { key: 'height', label: 'Altura' }],
  cylinder: [{ key: 'radius', label: 'Raio' }, { key: 'height', label: 'Altura' }],
  sphere: [{ key: 'radius', label: 'Raio' }],
  'rectangular-prism': [{ key: 'length', label: 'Comprimento' }, { key: 'width', label: 'Largura' }, { key: 'height', label: 'Altura' }],
  'square-pyramid': [{ key: 'side', label: 'Lado da base' }, { key: 'height', label: 'Altura' }],
}

function blankChallenge(solid: CustomSolidKind = 'cone'): CustomChallenge {
  const measurements: CustomMeasurements = solid === 'sphere'
    ? { radius: 3 }
    : solid === 'rectangular-prism'
      ? { length: 8, width: 4, height: 3 }
      : solid === 'square-pyramid'
        ? { side: 6, height: 9 }
        : { radius: 3, height: 8 }
  return { solid, unit: 'cm', measurements }
}

export default function TeacherCustomization() {
  const [roomId, setRoomId] = useState<RoomId>(roomOrder[0])
  const [settings, setSettings] = useState<MuseumCustomization>(createDefaultCustomization)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const draggingHotspot = useRef<string | null>(null)
  const previewRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let active = true
    async function load() {
      if (!supabase) {
        setError('A personalização compartilhada exige que o Supabase esteja configurado.')
        setLoading(false)
        return
      }
      const { data, error: loadError } = await supabase.from('museum_settings').select('settings').eq('id', 'default').maybeSingle()
      if (!active) return
      if (loadError) setError(`Não foi possível carregar as configurações do Supabase: ${loadError.message} (código ${loadError.code ?? 'indisponível'}).`)
      else if (data?.settings) setSettings(normalizeCustomization(data.settings))
      setLoading(false)
    }
    void load()
    return () => { active = false }
  }, [])

  const room = museumRooms[roomId]
  const hotspots = room.hotspots
  const allRoomEntries = useMemo(() => hotspots.map((hotspot) => ({ hotspot, setting: settings[roomId][hotspot.id] })), [hotspots, roomId, settings])

  function updateHotspot(hotspotId: string, update: (current: MuseumCustomization[RoomId][string]) => MuseumCustomization[RoomId][string]) {
    setSettings((current) => ({
      ...current,
      [roomId]: { ...current[roomId], [hotspotId]: update(current[roomId][hotspotId]) },
    }))
    setError('')
    setMessage('')
  }

  function moveMarker(hotspotId: string, clientX: number, clientY: number) {
    const preview = previewRef.current
    if (!preview) return
    const bounds = preview.getBoundingClientRect()
    const x = Math.min(100, Math.max(0, ((clientX - bounds.left) / bounds.width) * 100))
    const y = Math.min(100, Math.max(0, ((clientY - bounds.top) / bounds.height) * 100))
    updateHotspot(hotspotId, (current) => ({ ...current, x, y }))
  }

  function startDragging(event: ReactPointerEvent<HTMLButtonElement>, hotspotId: string) {
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    draggingHotspot.current = hotspotId
  }

  function dragMarker(event: ReactPointerEvent<HTMLDivElement>) {
    if (draggingHotspot.current) moveMarker(draggingHotspot.current, event.clientX, event.clientY)
  }

  function finishDragging() {
    draggingHotspot.current = null
  }

  function moveMarkerWithKeyboard(event: ReactKeyboardEvent<HTMLButtonElement>, hotspotId: string) {
    const directions: Record<string, { x: number; y: number }> = {
      ArrowLeft: { x: -1, y: 0 }, ArrowRight: { x: 1, y: 0 }, ArrowUp: { x: 0, y: -1 }, ArrowDown: { x: 0, y: 1 },
    }
    const direction = directions[event.key]
    if (!direction) return
    event.preventDefault()
    updateHotspot(hotspotId, (current) => ({ x: Math.min(100, Math.max(0, current.x + direction.x)), y: Math.min(100, Math.max(0, current.y + direction.y)), challenge: current.challenge }))
  }

  async function save() {
    if (!supabase) return
    for (const roomId of roomOrder) {
      for (const hotspot of museumRooms[roomId].hotspots) {
        const challenge = settings[roomId][hotspot.id].challenge
        if (!challenge) continue
        const missing = dimensionFields[challenge.solid].find(({ key }) => !Number.isFinite(challenge.measurements[key]) || (challenge.measurements[key] ?? 0) <= 0)
        if (missing) {
          setError(`${museumRooms[roomId].title} · ${hotspot.title}: informe uma medida válida para ${missing.label.toLocaleLowerCase('pt-BR')}.`)
          return
        }
      }
    }
    setSaving(true)
    setError('')
    setMessage('')
    const { error: saveError } = await supabase.from('museum_settings').upsert({
      id: 'default',
      settings,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'id' })
    if (saveError) setError(`Não foi possível salvar as alterações no Supabase: ${saveError.message} (código ${saveError.code ?? 'indisponível'}).`)
    else setMessage('Personalização salva. Os alunos verão estas alterações ao abrir os cenários.')
    setSaving(false)
  }

  return <>
    <PageHeader eyebrow="PERSONALIZAÇÃO DO JOGO" title="Cenários e desafios" text="Escolha onde cada pista aparece e configure desafios de volume com o sólido e as medidas que quiser." />
    <div className="teacher-custom-toolbar">
      <Link className="secondary" to="/professor"><ArrowLeft size={15} /> Voltar ao dashboard</Link>
      <label className="teacher-room-select">
        <span className="teacher-room-select-label"><MapPin size={15} />Sala do museu</span>
        <span className="teacher-room-select-control">
          <select aria-label="Escolha a sala do museu" value={roomId} onChange={(event) => setRoomId(event.target.value as RoomId)}>
            {roomOrder.map((id) => <option value={id} key={id}>{museumRooms[id].title}</option>)}
          </select>
          <ChevronDown size={17} aria-hidden="true" />
        </span>
      </label>
    </div>
    <section className="teacher-custom-layout">
      <div className="teacher-custom-preview">
        <div className="teacher-custom-image" ref={previewRef} onPointerMove={dragMarker} onPointerUp={finishDragging} onPointerCancel={finishDragging}>
          <img src={roomImages[roomId]} alt={room.imageAlt} />
          {allRoomEntries.map(({ hotspot, setting }, index) => <button className="teacher-custom-pin" type="button" key={hotspot.id} style={{ left: `${setting.x}%`, top: `${setting.y}%` }} aria-label={`Mover pista ${index + 1}: ${hotspot.title}. Use as setas do teclado para ajustar.`} title={`Arraste para mover: ${hotspot.title}`} onPointerDown={(event) => startDragging(event, hotspot.id)} onLostPointerCapture={finishDragging} onKeyDown={(event) => moveMarkerWithKeyboard(event, hotspot.id)}>{index + 1}</button>)}
        </div>
        <p>Arraste os marcadores para reposicionar as pistas. Também é possível selecioná-los e usar as setas do teclado.</p>
      </div>
      <div className="teacher-custom-list">
        {loading ? <p className="teacher-empty">Carregando personalização…</p> : allRoomEntries.map(({ hotspot, setting }, index) => <details className="teacher-custom-item" key={hotspot.id} open={index === 0}>
          <summary><span className="teacher-custom-number">{index + 1}</span><span><b>{hotspot.title}</b><small>{hotspot.label} · arraste o marcador na prévia para mover</small></span></summary>
          <div className="teacher-custom-fields">
            <label className="teacher-custom-toggle"><input type="checkbox" checked={Boolean(setting.challenge)} onChange={(event) => updateHotspot(hotspot.id, (current) => ({ ...current, challenge: event.target.checked ? (current.challenge ?? blankChallenge()) : null }))} /><span>Substituir o desafio por um desafio de volume personalizado</span></label>
            {setting.challenge && <div className="teacher-challenge-settings">
              <label>Sólido
                <select value={setting.challenge.solid} onChange={(event) => updateHotspot(hotspot.id, (current) => ({ ...current, challenge: { ...blankChallenge(event.target.value as CustomSolidKind), unit: current.challenge?.unit ?? 'cm' } }))}>
                  {customSolidKinds.map((solid) => <option value={solid} key={solid}>{solidLabels[solid]}</option>)}
                </select>
              </label>
              <label>Unidade
                <select value={setting.challenge.unit} onChange={(event) => updateHotspot(hotspot.id, (current) => ({ ...current, challenge: current.challenge ? { ...current.challenge, unit: event.target.value as 'cm' | 'm' } : null }))}>
                  <option value="cm">Centímetros</option><option value="m">Metros</option>
                </select>
              </label>
              <div className="teacher-measurement-fields">{dimensionFields[setting.challenge.solid].map(({ key, label }) => <label key={key}>{label} ({setting.challenge?.unit})
                <input type="number" min="0.1" step="0.1" value={setting.challenge?.measurements[key] ?? ''} onChange={(event) => updateHotspot(hotspot.id, (current) => ({ ...current, challenge: current.challenge ? { ...current.challenge, measurements: { ...current.challenge.measurements, [key]: Number(event.target.value) } } : null }))} />
              </label>)}</div>
              <small>A pergunta, a fórmula e a resposta são calculadas automaticamente usando π = 3,14 quando necessário.</small>
            </div>}
          </div>
        </details>)}
      </div>
    </section>
    {error && <p className="teacher-error" role="alert">{error}</p>}
    {message && <p className="teacher-save-message" role="status"><Check size={16} />{message}</p>}
    <button className="primary teacher-custom-save" type="button" onClick={() => void save()} disabled={saving || loading || Boolean(error)}><Save size={16} />{saving ? 'Salvando…' : 'Salvar personalização'}</button>
  </>
}
