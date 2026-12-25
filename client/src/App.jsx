import { useEffect } from 'react'
import { Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom'
import Header from './components/Header'
import { useAuth } from './lib/auth'
import Home from './pages/Home'
import Explore from './pages/Explore'
import Project from './pages/Project'
import ProjectForm from './pages/ProjectForm'
import MyShelf from './pages/MyShelf'
import Profile from './pages/Profile'
import Settings from './pages/Settings'
import { Login, Signup } from './pages/Account'
import NotFound from './pages/NotFound'

function SignedIn({ children }) {
  const { user } = useAuth()
  const { pathname } = useLocation()
  if (user === undefined) return null
  return user ? children : <Navigate to={`/login?next=${encodeURIComponent(pathname)}`} replace />
}

// Addresses from version 1 that may still be shared somewhere.
function OldProjectLink() {
  return <Navigate to={`/projects/${useParams().id}`} replace />
}

export default function App() {
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])

  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <Header />
      <main id="main" tabIndex={-1}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/explore" element={<Explore />} />
          <Route path="/projects/new" element={<SignedIn><ProjectForm key="new" /></SignedIn>} />
          <Route path="/projects/:id" element={<Project key={pathname} />} />
          <Route path="/projects/:id/edit" element={<SignedIn><ProjectForm key={pathname} /></SignedIn>} />
          <Route path="/shelf" element={<SignedIn><MyShelf /></SignedIn>} />
          <Route path="/people/:username" element={<Profile key={pathname} />} />
          <Route path="/settings" element={<SignedIn><Settings /></SignedIn>} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/home" element={<Navigate to="/" replace />} />
          <Route path="/projectdisplay/:id" element={<OldProjectLink />} />
          <Route path="/usersprojects/:id" element={<Navigate to="/shelf" replace />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
    </>
  )
}
