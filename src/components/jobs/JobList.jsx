import JobCard from './JobCard'

// Responsive grid of job cards. Callers are responsible for empty and loading states.
export default function JobList({ jobs = [], renderActions = null }) {
  return (
    <div className="jobs-grid">
      {jobs.map((job) => (
        <JobCard
          key={job.id}
          job={job}
          actions={renderActions ? renderActions(job) : null}
        />
      ))}
    </div>
  )
}
