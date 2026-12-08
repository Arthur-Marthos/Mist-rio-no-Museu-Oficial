import { useCallback, useEffect, useMemo, useState } from 'react'
import { AlertCircle, BarChart3, BookOpenCheck, RefreshCw, Users, Target, SlidersHorizontal } from 'lucide-react'
import { Link } from 'react-router-dom'
import { PageHeader } from '../components/Layout'
import { museumRooms, roomOrder, type RoomId } from '../data/museumGame'
import { supabase } from '../lib/supabase'

type StudentProfile = { id: string; full_name: string; call_number: number | null; grade: string | null }
type SavedProgress = { user_id: string; state: unknown; updated_at: string }
type Student = { id: string; name: string; callNumber: number | null; grade: string; completed: number; completedRooms: number; percentage: number; finalCompleted: boolean; updatedAt?: string }

const totalChallenges = roomOrder.reduce((total, roomId) => total + museumRooms[roomId].hotspots.length, 0)

function summarizeProgress(value: unknown) {
  const saved = value && typeof value === 'object' ? value as { rooms?: Partial<Record<RoomId, { completedHotspots?: unknown }>>; finalCompleted?: unknown } : {}
  const completed = roomOrder.reduce((total, roomId) => {
    const ids = saved.rooms?.[roomId]?.completedHotspots
    const valid = new Set(museumRooms[roomId].hotspots.map(({ id }) => id))
    return total + (Array.isArray(ids) ? new Set(ids.filter((id): id is string => typeof id === 'string' && valid.has(id))).size : 0)
  }, 0)
  const completedRooms = roomOrder.filter((roomId) => {
    const ids = saved.rooms?.[roomId]?.completedHotspots
    const valid = new Set(museumRooms[roomId].hotspots.map(({ id }) => id))
    return Array.isArray(ids) && new Set(ids.filter((id): id is string => typeof id === 'string' && valid.has(id))).size === valid.size
  }).length
  return { completed, completedRooms, percentage: Math.round((completed / totalChallenges) * 100), finalCompleted: saved.finalCompleted === true }
}

export default function Teacher() {
  const [students, setStudents] = useState<Student[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')

  const loadStudents = useCallback(async (isRefresh = false) => {
    if (!supabase) {
      setError('O painel de alunos exige que o Supabase esteja configurado.')
      setLoading(false)
      return
    }
    if (isRefresh) setRefreshing(true)
    else setLoading(true)
    setError('')
    const [profilesResult, progressResult] = await Promise.all([
      supabase.from('profiles').select('id, full_name, call_number, grade').eq('role', 'student'),
      supabase.from('user_game_progress').select('user_id, state, updated_at'),
    ])
    if (profilesResult.error || progressResult.error) {
      const details = [profilesResult.error, progressResult.error]
        .filter((queryError): queryError is NonNullable<typeof queryError> => Boolean(queryError))
        .map((queryError) => `${queryError.message} (código ${queryError.code ?? 'indisponível'})`)
        .join(' · ')
      setError(`Não foi possível carregar os dados dos alunos no Supabase: ${details}`)
      setLoading(false)
      setRefreshing(false)
      return
    }
    const savedByUser = new Map((progressResult.data as SavedProgress[]).map((item) => [item.user_id, item]))
    setStudents(((profilesResult.data ?? []) as StudentProfile[]).map((profile) => {
      const saved = savedByUser.get(profile.id)
      return {
        id: profile.id,
        name: profile.full_name,
        callNumber: profile.call_number,
        grade: profile.grade?.trim() || 'Série não informada',
        ...summarizeProgress(saved?.state),
        updatedAt: saved?.updated_at,
      }
    }))
    setLoading(false)
    setRefreshing(false)
  }, [])

  useEffect(() => { void loadStudents() }, [loadStudents])

  const groups = useMemo(() => {
    const byGrade = new Map<string, Student[]>()
    for (const student of students) byGrade.set(student.grade, [...(byGrade.get(student.grade) ?? []), student])
    return [...byGrade.entries()]
      .sort(([a], [b]) => a.localeCompare(b, 'pt-BR', { numeric: true, sensitivity: 'base' }))
      .map(([grade, members]) => ({
        grade,
        students: members.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' })),
      }))
  }, [students])
  const averageProgress = students.length ? Math.round(students.reduce((sum, student) => sum + student.percentage, 0) / students.length) : 0
  const activeCount = students.filter((student) => student.completed > 0).length
  const finishedCount = students.filter((student) => student.finalCompleted).length

  return <>
    <PageHeader eyebrow="PAINEL DO PROFESSOR" title="Acompanhamento dos alunos" text="Consulte os cadastros e acompanhe o progresso de cada aluno no jogo, organizado por série e em ordem alfabética." />
    <div className="teacher-page-actions"><Link className="secondary" to="/professor/personalizar"><SlidersHorizontal size={16} /> Personalizar cenários e desafios</Link></div>
    <div className="teacher-stats">
      <div><Users/><b>{students.length}</b><span>alunos cadastrados</span></div>
      <div><Target/><b>{activeCount}</b><span>já iniciaram o jogo</span></div>
      <div><BarChart3/><b>{averageProgress}%</b><span>progresso médio</span></div>
      <div><BookOpenCheck/><b>{finishedCount}</b><span>investigações concluídas</span></div>
    </div>
    <section className="table-card teacher-roster">
      <div className="section-title"><h3>Alunos por sala / série</h3><button className="secondary" type="button" onClick={() => void loadStudents(true)} disabled={refreshing}><RefreshCw size={15} />{refreshing ? 'Atualizando…' : 'Atualizar'}</button></div>
      {error && <p className="teacher-error" role="alert"><AlertCircle size={17} />{error}</p>}
      {loading ? <p className="teacher-empty" role="status">Carregando os cadastros dos alunos…</p>
        : !error && groups.length === 0 ? <p className="teacher-empty">Ainda não há alunos cadastrados.</p>
          : groups.map(({ grade, students: groupStudents }) => <section className="teacher-classroom" key={grade}>
            <h4>{grade}<span>{groupStudents.length} {groupStudents.length === 1 ? 'aluno' : 'alunos'}</span></h4>
            <div className="teacher-table-wrap"><table>
              <thead><tr><th>Nº chamada</th><th>Aluno</th><th>Progresso no jogo</th><th>Última atividade</th></tr></thead>
              <tbody>{groupStudents.map((student) => <tr key={student.id}>
                <td>{student.callNumber ?? '—'}</td>
                <td>{student.name}</td>
                <td><div className="teacher-progress-label"><b>{student.percentage}%</b><span>{student.completed}/{totalChallenges} desafios · {student.completedRooms}/{roomOrder.length} salas{student.finalCompleted ? ' · caso concluído' : ''}</span></div><div className="teacher-progress-track"><i style={{ width: `${student.percentage}%` }} /></div></td>
                <td>{student.updatedAt ? new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(student.updatedAt)) : 'Ainda não iniciou'}</td>
              </tr>)}</tbody>
            </table></div>
          </section>)}
    </section>
  </>
}
