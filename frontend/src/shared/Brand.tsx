import { Link } from 'react-router-dom'

export function Brand() {
  return (
    <Link to="/" className="brand" aria-label="LiftNotes — дневник тренировок">
      <svg className="logo" viewBox="0 0 32 32" aria-hidden="true">
        <path d="M4 14v4 M8 10v12 M12 8v16 M12 16h8 M20 8v16 M24 10v12 M28 14v4" />
      </svg>
      LiftNotes
    </Link>
  )
}
