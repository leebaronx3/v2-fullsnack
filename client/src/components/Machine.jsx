import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../lib/api'
import { useToast } from '../lib/toast'
import Pack from './Pack'

const ROWS = ['A', 'B', 'C']
const COLUMNS = 4
const DROP_MS = 850

// The vending machine on the home page. Type a code, tap a pack, or let it choose.
export default function Machine({ projects }) {
  const [row, setRow] = useState(null)
  const [message, setMessage] = useState('Pick a letter')
  const [dropping, setDropping] = useState(null)
  const timer = useRef()
  const navigate = useNavigate()
  const toast = useToast()
  useEffect(() => () => clearTimeout(timer.current), [])

  const slots = projects.slice(0, ROWS.length * COLUMNS)
    .map((project, i) => ({ project, code: `${ROWS[Math.floor(i / COLUMNS)]}${(i % COLUMNS) + 1}` }))
  const rows = ROWS.map((letter, i) => slots.slice(i * COLUMNS, (i + 1) * COLUMNS)).filter(r => r.length)

  const dispense = (id, name) => {
    if (dropping) return
    setMessage(name || 'Something new')
    setDropping(id)
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const onShelf = slots.some(s => s.project.id === id)
    timer.current = setTimeout(() => navigate(`/projects/${id}`), still || !onShelf ? 0 : DROP_MS)
  }

  const pressNumber = number => {
    if (!row) return setMessage('Letter first')
    const slot = slots.find(s => s.code === `${row}${number}`)
    setRow(null)
    if (slot) dispense(slot.project.id, slot.project.name)
    else setMessage(`${row}${number} is empty`)
  }

  const surprise = async () => {
    try {
      const { id } = await api('/projects/random')
      dispense(id, slots.find(s => s.project.id === id)?.project.name)
    } catch (err) {
      toast(err.message, 'error')
    }
  }

  return (
    <section className="machine" aria-label="Project vending machine">
      <div className="machine-glass">
        {rows.map((items, i) => (
          <ul className="machine-row" key={ROWS[i]}>
            {items.map(({ project, code }) => (
              <li key={project.id} className={dropping === project.id ? 'dropping' : ''}>
                <Link to={`/projects/${project.id}`} onClick={e => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey) return
                  e.preventDefault()
                  dispense(project.id, project.name)
                }}>
                  <span className="visually-hidden">{project.name}</span>
                  <span aria-hidden="true"><Pack project={project} size="small" /></span>
                </Link>
                <span className="slot-code">{code}</span>
              </li>
            ))}
          </ul>
        ))}
      </div>
      <div className="machine-panel">
        <p className="machine-display" role="status" dir="auto">{row && !dropping ? `${row}_` : message}</p>
        <div className="keypad">
          {ROWS.slice(0, rows.length).map(letter => (
            <button key={letter} type="button" aria-pressed={row === letter} onClick={() => setRow(letter)}>{letter}</button>
          ))}
          {Array.from({ length: COLUMNS }, (_, i) => (
            <button key={i} type="button" onClick={() => pressNumber(i + 1)}>{i + 1}</button>
          ))}
        </div>
        <button type="button" className="button machine-surprise" onClick={surprise}>Surprise me</button>
      </div>
      <div className="machine-tray" aria-hidden="true"><span>Push</span></div>
    </section>
  )
}
