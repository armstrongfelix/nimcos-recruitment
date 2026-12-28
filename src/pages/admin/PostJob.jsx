import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Loader from '../../components/common/Loader'
import JobForm from '../../components/jobs/JobForm'
import { createJob, getJobById, updateJob } from '../../services/jobService'

// Handles both /admin/jobs/new (create) and /admin/jobs/:id/edit (update).
export default function PostJob() {
  const { id } = useParams()
  const navigate = useNavigate()
  const isEdit = Boolean(id)

  const [job, setJob] = useState(null)
  const [loading, setLoading] = useState(isEdit)
  const [error, setError] = useState('')

  const loadJob = useCallback(async () => {
    if (!id) return

    setLoading(true)
    setError('')
    setJob(null)

    try {
      const found = await getJobById(id)
      if (!found) {
        setError('This job could not be found. It may have been removed.')
      }
      setJob(found)
    } catch (err) {
      setError(err?.message || 'Unable to load this job right now. Please try again.')
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    if (isEdit) loadJob()
  }, [isEdit, loadJob])

  async function handleSubmit(payload) {
    if (isEdit) {
      await updateJob(id, payload)
      navigate('/admin/jobs', {
        replace: true,
        state: { flash: 'Job updated successfully.' },
      })
      return
    }

    await createJob(payload)
    navigate('/admin/jobs', {
      replace: true,
      state: { flash: 'Job posted successfully.' },
    })
  }

  const showForm = !isEdit || (!loading && !error && Boolean(job))

  return (
    <>
      <div className="page-header">
        <div>
          <h1>{isEdit ? 'Edit Job' : 'Post a New Job'}</h1>
          <p>
            {isEdit
              ? 'Update the vacancy details, requirements, deadline or status.'
              : 'Fill in the details below to publish a new vacancy for applicants.'}
          </p>
        </div>
      </div>

      {isEdit && loading && <Loader text="Loading job details..." />}

      {isEdit && !loading && error && (
        <div className="alert alert-error" role="alert">
          <p>{error}</p>
          <Link to="/admin/jobs" className="btn btn-outline btn-sm">
            Back to Manage Jobs
          </Link>
        </div>
      )}

      {showForm && (
        <div className="panel form-panel">
          <JobForm
            key={job?.id || 'new'}
            initialData={job}
            isEdit={isEdit}
            onSubmit={handleSubmit}
            submitLabel={isEdit ? 'Save Changes' : 'Post Job'}
            cancelTo="/admin/jobs"
          />
        </div>
      )}
    </>
  )
}
