import { useCallback, useEffect, useMemo, useState } from 'react'
import Loader from '../../components/common/Loader'
import JobList from '../../components/jobs/JobList'
import SearchBar from '../../components/jobs/SearchBar'
import { getOpenJobs } from '../../services/jobService'

export default function Vacancies() {
  const [jobs, setJobs] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [searchTerm, setSearchTerm] = useState('')
  const [department, setDepartment] = useState('')

  const loadJobs = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      setJobs(await getOpenJobs())
    } catch (err) {
      setError(err?.message || 'Unable to load vacancies right now. Please try again.')
      setJobs([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadJobs()
  }, [loadJobs])

  const departments = useMemo(() => {
    const unique = new Set()
    jobs.forEach((job) => {
      if (job.department) unique.add(job.department)
    })
    return [...unique].sort((first, second) => first.localeCompare(second))
  }, [jobs])

  const filteredJobs = useMemo(() => {
    const needle = searchTerm.trim().toLowerCase()
    return jobs.filter((job) => {
      const matchesTitle = !needle || String(job.title ?? '').toLowerCase().includes(needle)
      const matchesDepartment = !department || job.department === department
      return matchesTitle && matchesDepartment
    })
  }, [jobs, searchTerm, department])

  function resetFilters() {
    setSearchTerm('')
    setDepartment('')
  }

  return (
    <div className="container page">
      <div className="page-header">
        <div>
          <h1>Current Vacancies</h1>
          <p>Browse open positions at NIMCOS and apply before the deadline.</p>
        </div>
      </div>

      {loading && <Loader text="Loading vacancies..." />}

      {!loading && error && (
        <div className="alert alert-error" role="alert">
          <p>{error}</p>
          <button type="button" className="btn btn-outline btn-sm" onClick={loadJobs}>
            Try Again
          </button>
        </div>
      )}

      {!loading && !error && jobs.length === 0 && (
        <div className="empty-state">
          <h3>No open vacancies at the moment</h3>
          <p>There are currently no open positions. Please check back later for new opportunities.</p>
        </div>
      )}

      {!loading && !error && jobs.length > 0 && (
        <>
          <SearchBar
            searchTerm={searchTerm}
            onSearchChange={setSearchTerm}
            department={department}
            onDepartmentChange={setDepartment}
            departments={departments}
            onReset={resetFilters}
          />

          <p className="search-summary">
            Showing {filteredJobs.length} of {jobs.length} open{' '}
            {jobs.length === 1 ? 'vacancy' : 'vacancies'}.
          </p>

          {filteredJobs.length === 0 ? (
            <div className="empty-state">
              <h3>No vacancies match your search</h3>
              <p>
                Try a different job title or department, or clear the filters to see all open
                vacancies.
              </p>
              <button type="button" className="btn btn-outline" onClick={resetFilters}>
                Clear Filters
              </button>
            </div>
          ) : (
            <JobList jobs={filteredJobs} />
          )}
        </>
      )}
    </div>
  )
}
