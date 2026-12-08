import { useEffect, useMemo, useState } from 'react'
import { BookOpen, LockKeyhole, MapPin } from 'lucide-react'
import { Link } from 'react-router-dom'
import { museumRooms, roomOrder, type RoomId } from '../data/museumGame'
import { getMuseumProgress, isRoomUnlocked, MUSEUM_PROGRESS_EVENT, type MuseumProgress } from '../lib/museumProgress'
import { PageHeader } from '../components/Layout'
import { createDefaultCustomization, getCustomizedHotspots, normalizeCustomization, type MuseumCustomization } from '../lib/museumCustomization'
import { supabase } from '../lib/supabase'

function SolidDiagram({ kind, title }: { kind: (typeof museumRooms)[RoomId]['hotspots'][number]['solid']; title: string }) {
  const label = kind === 'pyramid' ? 'Pirâmide de base quadrada' : kind === 'triangular-prism' ? 'Prisma triangular' : kind === 'square-prism' ? 'Prisma de base quadrada' : kind === 'rectangle-prism' ? 'Prisma retangular baixo' : kind === 'floor-rectangles' ? 'Retângulos da passagem e da estrutura' : kind === 'cone' ? 'Cone' : kind === 'cylinder' ? 'Cilindro' : kind === 'sphere' ? 'Esfera' : 'Prisma retangular'
  return <figure className="post-solid" aria-label={`${label} relacionado a ${title}`}>
    <svg viewBox="0 0 180 112" role="img" aria-label={label}>
      {kind === 'pyramid' ? <g>
        <polygon points="90,12 34,78 90,96" className="solid-face solid-face-light" />
        <polygon points="90,12 90,96 146,78" className="solid-face solid-face-mid" />
        <polygon points="90,12 146,78 90,62" className="solid-face solid-face-dark" />
        <polygon points="90,12 90,62 34,78" className="solid-face solid-face-mid" />
        <polygon points="34,78 90,96 146,78 90,62" className="solid-outline" />
      </g> : kind === 'triangular-prism' ? <g>
        <polygon points="35,77 65,26 95,77" className="solid-face solid-face-light" />
        <polygon points="85,88 115,37 145,88" className="solid-face solid-face-mid" />
        <polygon points="65,26 115,37 145,88 95,77" className="solid-face solid-face-dark" />
        <polygon points="35,77 85,88 145,88" className="solid-face solid-face-mid" />
        <path d="M35 77 65 26 115 37 145 88 85 88Z M95 77 145 88 M65 26 95 77 M35 77 95 77" className="solid-outline" />
      </g> : kind === 'floor-rectangles' ? <g>
        <polygon points="22,67 91,42 158,66 89,91" className="solid-face solid-face-light" />
        <polygon points="58,61 92,49 126,61 92,74" className="solid-face solid-face-mid" />
        <path d="M22 67 91 42 158 66 89 91Z M58 61 92 49 126 61 92 74Z" className="solid-outline" />
      </g> : kind === 'cone' ? <g>
        <path d="M90 18 48 81 Q90 101 132 81Z" className="solid-face solid-face-mid" />
        <ellipse cx="90" cy="81" rx="42" ry="12" className="solid-outline" />
        <path d="M90 18 48 81 M90 18 132 81" className="solid-outline" />
      </g> : kind === 'cylinder' ? <g>
        <path d="M47 34 C47 17 133 17 133 34 V78 C133 96 47 96 47 78Z" className="solid-face solid-face-mid" />
        <ellipse cx="90" cy="34" rx="43" ry="14" className="solid-face solid-face-light" />
        <path d="M47 34 C47 52 133 52 133 34 M47 78 C47 96 133 96 133 78" className="solid-outline" />
      </g> : kind === 'sphere' ? <g>
        <circle cx="90" cy="56" r="39" className="solid-face solid-face-light" />
        <ellipse cx="90" cy="56" rx="39" ry="14" className="solid-outline" />
        <path d="M90 17 C65 37 65 75 90 95 M90 17 C115 37 115 75 90 95" className="solid-outline" />
      </g> : <g>
        <polygon points="35,43 92,20 148,43 91,66" className="solid-face solid-face-light" />
        <polygon points="35,43 91,66 91,96 35,72" className="solid-face solid-face-mid" />
        <polygon points="91,66 148,43 148,72 91,96" className="solid-face solid-face-dark" />
        <path d="M35 43 92 20 148 43 148 72 91 96 35 72Z M35 43 91 66 148 43 M91 66 91 96" className="solid-outline" />
      </g>}
    </svg>
    <figcaption>{label}</figcaption>
  </figure>
}

const roomNames: Record<RoomId, string> = {
  antiguidades: 'Egito Antigo',
  expedicao: 'Sala Nórdica',
  'galeria-real': 'Galeria Real',
  fosseis: 'Sala da Pré-História',
}

export default function Posts() {
  const [progress, setProgress] = useState<MuseumProgress>(getMuseumProgress)
  const [customization, setCustomization] = useState<MuseumCustomization>(createDefaultCustomization)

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
  }, [])

  const posts = useMemo(() => roomOrder.flatMap((roomId) => {
    return getCustomizedHotspots(roomId, customization)
      .filter(({ id }) => progress.rooms[roomId].completedHotspots.includes(id))
      .map((hotspot) => ({ ...hotspot, roomId }))
  }), [progress, customization])

  return <>
    <PageHeader eyebrow="MURAL DE DESCOBERTAS" title="Pistas" text="Cada resposta correta libera uma pista aqui. Consulte os registros e veja de qual sala cada descoberta veio." />
    <div className="posts-summary">
      <div className="posts-summary-heading">
        <BookOpen size={18} />
        <span><b>{posts.length} de 12 pistas liberadas</b>As descobertas aparecem automaticamente conforme você explora o museu.</span>
        <strong>{Math.round((posts.length / 12) * 100)}%</strong>
      </div>
      <div
        className="posts-progress-track"
        role="progressbar"
        aria-label="Pistas liberadas"
        aria-valuemin={0}
        aria-valuemax={12}
        aria-valuenow={posts.length}
      >
        <i style={{ width: `${(posts.length / 12) * 100}%` }} />
      </div>
    </div>
    {posts.length ? <section className="posts-grid" aria-label="Pistas liberadas">
      {posts.map((post) => <article className="post-card" key={`${post.roomId}-${post.id}`}>
        <div className="post-origin"><MapPin size={14} />{roomNames[post.roomId]}</div>
        <h2>{post.title}</h2>
        <p>{post.clue}</p>
        <span className="post-object">Descoberta: {post.label}</span>
        <div className="post-solution">
          <h3>Como resolver</h3>
          <SolidDiagram kind={post.solid} title={post.title} />
          <p><b>Fórmula:</b> {post.solution.formula}</p>
          <ol>{post.solution.steps.map((step, index) => <li key={index}>{step}</li>)}</ol>
        </div>
      </article>)}
    </section> : <section className="posts-empty">
      <LockKeyhole size={24} />
      <h2>Suas descobertas aparecerão aqui</h2>
      <p>Investigue os objetos das salas e acerte os desafios para liberar as pistas.</p>
      {isRoomUnlocked(progress, roomOrder[0]) && <Link to="/museu" className="primary">Explorar o museu</Link>}
    </section>}
  </>
}
