import { useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import TeacherRoute from './components/TeacherRoute'
import Login from './pages/Login'
import Case from './pages/Case'
import Museum from './pages/Museum'
import MuseumRoom from './pages/MuseumRoom'
import Posts from './pages/Posts'
import { setMuseumProgressUser } from './lib/museumProgress'
import { supabase } from './lib/supabase'
import './styles.css'

function ProgressSession() {
  useEffect(() => {
    if (!supabase) {
      void setMuseumProgressUser(null)
      return
    }
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      const userId = session?.user.id ?? null
      window.setTimeout(() => void setMuseumProgressUser(userId), 0)
    })
    return () => subscription.unsubscribe()
  }, [])
  return null
}
export default function App() {
  return (
    <BrowserRouter>
      <ProgressSession />
      <Routes>
        <Route path="/" element={<Login />} />
        <Route element={<Layout />}>
          <Route path="/caso" element={<Case />} />
          <Route path="/museu" element={<Museum />} />
          <Route path="/museu/:room" element={<MuseumRoom />} />
          <Route path="/pistas" element={<Posts />} />
          <Route path="/professor" element={<TeacherRoute />} />
          <Route path="/professor/personalizar" element={<TeacherRoute page="customize" />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}





