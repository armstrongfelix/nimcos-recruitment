// Simple loading indicator used while waiting for data or authentication.
export default function Loader({ text = 'Loading...' }) {
  return (
    <div className="loader" role="status" aria-live="polite">
      <span className="spinner" aria-hidden="true"></span>
      <span>{text}</span>
    </div>
  )
}
