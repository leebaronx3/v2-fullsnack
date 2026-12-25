import { useEffect, useRef, useState } from 'react'
import { Bell } from 'lucide-react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { timeAgo } from '../lib/format'
import { useToast } from '../lib/toast'
import { Avatar } from './ui'

// A button with a panel under it. Closes on Escape, on a click outside and after moving to another page.
function Menu({ label, button, children, onOpen }) {
  const [open, setOpen] = useState(false)
  const root = useRef()
  const { key } = useLocation()
  useEffect(() => setOpen(false), [key])
  useEffect(() => {
    if (!open) return undefined
    const onPointer = e => !root.current.contains(e.target) && setOpen(false)
    const onKey = e => {
      if (e.key !== 'Escape') return
      setOpen(false)
      root.current.querySelector('button').focus()
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])
  return (
    <div className="menu" ref={root}>
      <button type="button" className="icon-button" aria-label={label} aria-expanded={open}
        onClick={() => { if (!open) onOpen?.(); setOpen(!open) }}>{button}</button>
      {open && <div className="menu-panel">{children}</div>}
    </div>
  )
}

function Notifications() {
  const [data, setData] = useState({ unread: 0, items: [] })

  useEffect(() => {
    const load = () => document.hidden || api('/me/notifications').then(setData, () => {})
    load()
    const timer = setInterval(load, 60000)
    return () => clearInterval(timer)
  }, [])

  const markRead = () => {
    if (!data.unread) return
    // The items keep their unread look until the next load, so it's clear what is new.
    api('/me/notifications/read', { method: 'POST' }).then(() => setData(d => ({ ...d, unread: 0 })), () => {})
  }

  return (
    <Menu label={data.unread ? `Notifications, ${data.unread} new` : 'Notifications'} onOpen={markRead}
      button={<><Bell size={21} aria-hidden="true" />{data.unread > 0 && <span className="badge">{data.unread}</span>}</>}>
      {data.items.length === 0 && <p className="menu-empty">When someone likes, builds or asks about your projects, you will see it here.</p>}
      <ul className="notifications">
        {data.items.map(n => {
          const content = <>
            <Avatar person={n.actor} size={32} />
            <span><strong>{n.actor.username}</strong> {n.text}, <em dir="auto">{n.project.name}</em><small>{timeAgo(n.createdAt)}</small></span>
          </>
          return (
            <li key={n.id} className={n.read ? '' : 'unread'}>
              {n.project.available ? <Link to={`/projects/${n.project.id}`}>{content}</Link> : <div>{content}</div>}
            </li>
          )
        })}
      </ul>
    </Menu>
  )
}

export default function Header() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()

  const leave = () => signOut().then(() => navigate('/'), err => toast(err.message, 'error'))

  return (
    <header className="header">
      <Link to="/" className="brand">
        <img src="/logo.svg" alt="" width="68" height="32" />
        <span>Full Snack</span>
      </Link>
      <nav aria-label="Main">
        <NavLink to="/explore">Explore</NavLink>
        <NavLink to="/shelf">My shelf</NavLink>
        <NavLink to="/projects/new">Publish</NavLink>
      </nav>
      <div className="header-account">
        {user === null && <>
          <Link to="/login" className="header-link">Sign in</Link>
          <Link to="/signup" className="button button-small">Create account</Link>
        </>}
        {user && <>
          <Notifications />
          <Menu label="Your account" button={<Avatar person={user} size={34} />}>
            <ul className="menu-links">
              <li><Link to={`/people/${user.username}`}>Your profile</Link></li>
              <li><Link to="/settings">Settings</Link></li>
              <li><button type="button" onClick={leave}>Sign out</button></li>
            </ul>
          </Menu>
        </>}
      </div>
    </header>
  )
}
