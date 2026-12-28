// Simple reusable table for reports.
// columns: [{ key, label, className, render(row) }]
// rows: plain objects that each have a unique "key" property.
export default function ReportTable({
  columns = [],
  rows = [],
  emptyText = 'No records to display.',
}) {
  if (rows.length === 0) {
    return <p className="muted mb-0">{emptyText}</p>
  }

  return (
    <div className="table-wrap">
      <table className="data-table">
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.key} className={column.className || undefined}>
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key}>
              {columns.map((column) => (
                <td key={column.key} className={column.className || undefined}>
                  {column.render ? column.render(row) : row[column.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
