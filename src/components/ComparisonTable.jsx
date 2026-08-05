import { getTrialStatusClassName } from '../utils/statusStyles';

const comparisonRows = [
  { key: 'sponsor', label: 'Sponsor' },
  { key: 'phase', label: 'Phase' },
  { key: 'status', label: 'Status' },
  { key: 'enrollment', label: 'Enrollment' },
  { key: 'locations', label: 'Locations' },
  { key: 'lastUpdated', label: 'Last updated' }
];

function ComparisonTable({ trials }) {
  if (!trials.length) {
    return (
      <div className="comparison-empty">
        Select saved trials to compare sponsor, phase, status, enrollment, locations, and updates.
      </div>
    );
  }

  return (
    <div className="comparison-table-wrap">
      <table className="comparison-table">
        <thead>
          <tr>
            <th scope="col">Field</th>
            {trials.map((trial) => (
              <th scope="col" key={trial?.nctId || trial?.title}>
                <span>{trial?.title || 'Untitled trial'}</span>
                <small>{trial?.nctId || 'NCT unavailable'}</small>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {comparisonRows.map((row) => (
            <tr key={row.key}>
              <th scope="row">{row.label}</th>
              {trials.map((trial) => (
                <td key={`${trial?.nctId || trial?.title}-${row.key}`}>
                  {row.key === 'status' ? (
                    <span className={`status-inline ${getTrialStatusClassName(trial?.status)}`}>
                      {formatComparisonValue(trial, row.key)}
                    </span>
                  ) : (
                    formatComparisonValue(trial, row.key)
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function formatComparisonValue(trial, key) {
  if (key === 'locations') {
    const locations = Array.isArray(trial?.locations) ? trial.locations : [];
    if (locations.length > 0) {
      return locations
        .map((location) => [location?.city, location?.state, location?.country].filter(Boolean).join(', '))
        .filter(Boolean)
        .slice(0, 4)
        .join(' | ');
    }
    return trial?.location || 'Not listed';
  }

  if (key === 'enrollment') {
    return trial?.enrollment || 'Not listed';
  }

  return trial?.[key] || 'Not listed';
}

export default ComparisonTable;
