import { Link } from 'react-router-dom'
import { fileUrl } from '../lib/api'

const FLAVOURS = ['yellow', 'red', 'blue', 'green', 'pink', 'orange', 'navy']

const range = (n, fn) => Array.from({ length: n }, (_, i) => fn(i))

// What's inside the bag when a project has no picture.
const MOTIFS = [
  // onion rings
  () => [[30, 34, 17], [66, 26, 12], [76, 62, 18], [38, 72, 13], [10, 60, 9], [96, 34, 8]].map(([x, y, r]) =>
    <circle key={`${x}${y}`} cx={x} cy={y} r={r} fill="none" stroke="currentColor" strokeWidth="7" />),
  // ridged chips
  () => [[30, 30, -24], [70, 38, 18], [34, 70, 12], [78, 78, -30]].map(([x, y, a]) => (
    <g key={`${x}${y}`} transform={`translate(${x} ${y}) rotate(${a})`}>
      <ellipse rx="22" ry="15" fill="currentColor" />
      <path d="M-15-5q5 5 10 0t10 0 10 0M-15 4q5 5 10 0t10 0 10 0" fill="none" stroke="var(--inside)" strokeWidth="2.5" />
    </g>)),
  // round sweets
  () => range(12, i => <circle key={i} cx={14 + (i % 4) * 25 + (Math.floor(i / 4) % 2) * 9} cy={20 + Math.floor(i / 4) * 30}
    r={i % 3 ? 9 : 12} fill="currentColor" opacity={i % 2 ? 1 : 0.6} />),
  // pretzel sticks
  () => range(6, i => <rect key={i} x={6 + i * 16} y={14 + (i % 3) * 7} width="8" height="62" rx="4" fill="currentColor"
    transform={`rotate(${[8, -12, 4, 16, -7, 11][i]} ${10 + i * 16} 45)`} />),
  // waffle
  () => <g transform="rotate(12 50 50)" fill="currentColor">
    {range(16, i => <rect key={i} x={6 + (i % 4) * 23} y={6 + Math.floor(i / 4) * 23} width="18" height="18" rx="4" />)}
  </g>,
  // tortilla chips
  () => [[28, 32, 10], [72, 30, -20], [50, 72, 34], [92, 74, 5], [8, 78, -14]].map(([x, y, a]) => (
    <g key={`${x}${y}`} transform={`translate(${x} ${y}) rotate(${a})`}>
      <path d="M0-19 20 15H-20Z" fill="currentColor" stroke="currentColor" strokeWidth="7" strokeLinejoin="round" />
      <circle r="2" cy="4" fill="var(--inside)" /><circle r="2" cx="-9" cy="11" fill="var(--inside)" /><circle r="2" cx="8" cy="10" fill="var(--inside)" />
    </g>))
]

export const LEVEL_PIPS = { Easy: 1, Medium: 2, Hard: 3 }

export function Level({ name }) {
  const pips = LEVEL_PIPS[name]
  return (
    <span className="level">
      {pips && <span className="pips" aria-hidden="true">{range(3, i => <i key={i} className={i < pips ? 'on' : ''} />)}</span>}
      {name}
    </span>
  )
}

// A project drawn as a snack bag. The flavour comes from its id, so it always looks the same.
export default function Pack({ project, size = 'medium', cover }) {
  const id = project.id || 0
  const picture = cover || (project.cover && fileUrl(project.cover))
  return (
    <div className={`pack pack-${size} flavour-${FLAVOURS[id % FLAVOURS.length]}`}>
      <div className="pack-body">
        <p className="pack-name" dir="auto">{project.name || 'Your project'}</p>
        <div className="pack-window">
          {picture
            ? <img src={picture} alt="" loading="lazy" />
            : <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">{MOTIFS[id % MOTIFS.length]()}</svg>}
        </div>
        {size !== 'small' && <Level name={project.level?.name || 'Level'} />}
      </div>
    </div>
  )
}

// A pack standing on a shelf, with its price tag: the hours it takes.
export function ShelfItem({ project, children }) {
  return (
    <li className="shelf-item">
      <Link to={`/projects/${project.id}`} className="shelf-link">
        <span className="visually-hidden">{project.name}</span>
        <Pack project={project} />
      </Link>
      <div className="shelf-edge">
        <span className="price-tag">{project.estimatedHours ? `${project.estimatedHours} h` : 'Any time'}</span>
      </div>
      <div className="shelf-info">
        <p dir="auto">{project.techs.map(t => t.name).join(', ')}</p>
        {children || <p className="muted">
          by <Link to={`/people/${project.author.username}`}>{project.author.username}</Link>
          {project.likes > 0 && `, ${project.likes} ${project.likes === 1 ? 'like' : 'likes'}`}
        </p>}
      </div>
    </li>
  )
}

export const Shelf = ({ projects, renderInfo }) => (
  <ul className="shelf">
    {projects.map(p => <ShelfItem key={p.id} project={p}>{renderInfo?.(p)}</ShelfItem>)}
  </ul>
)
