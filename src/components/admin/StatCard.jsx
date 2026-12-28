// One number card on the admin dashboard.
// tone can be: blue, amber, green, red, grey (or left empty for the primary colour).
export default function StatCard({ label, value, note = '', tone = '' }) {
  return (
    <div className={`stat-card${tone ? ` tone-${tone}` : ''}`}>
      <span className="stat-card-label">{label}</span>
      <span className="stat-card-value">{value ?? 0}</span>
      {note && <span className="stat-card-note">{note}</span>}
    </div>
  )
}
