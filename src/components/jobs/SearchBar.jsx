import FormInput from '../common/FormInput'

// Search and department filter used on the Vacancies page. Filtering happens in memory.
export default function SearchBar({
  searchTerm,
  onSearchChange,
  department,
  onDepartmentChange,
  departments = [],
  onReset,
}) {
  const hasFilters = Boolean(String(searchTerm ?? '').trim() || department)

  return (
    <form className="search-bar" role="search" onSubmit={(event) => event.preventDefault()}>
      <FormInput
        label="Search by job title"
        name="jobSearch"
        type="search"
        value={searchTerm}
        onChange={(event) => onSearchChange(event.target.value)}
        placeholder="e.g. Account Officer"
      />

      <FormInput
        label="Filter by department"
        name="departmentFilter"
        type="select"
        value={department}
        onChange={(event) => onDepartmentChange(event.target.value)}
        options={departments.map((name) => ({ value: name, label: name }))}
        placeholder="All departments"
      />

      {hasFilters && (
        <button type="button" className="btn btn-outline" onClick={onReset}>
          Clear filters
        </button>
      )}
    </form>
  )
}
