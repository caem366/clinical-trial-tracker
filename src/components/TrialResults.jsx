import { useState } from 'react';
import TrialCard from './TrialCard';
import './TrialResults.css';
import { getTrialStatusClassName } from '../utils/statusStyles';

function TrialResults({ trials, onToggleSave, isSaved }) {
  const [selectedTrial, setSelectedTrial] = useState(null);

  if (trials.length === 0) {
    return null;
  }

  const closeDetails = () => setSelectedTrial(null);
  const selectedStatus = selectedTrial?.protocolSection?.statusModule?.overallStatus || 'Status unknown';

  return (
    <>
      <section className="results" aria-label="Trial results">
        {trials.map((trial) => (
          <TrialCard
            key={trial.protocolSection?.identificationModule?.nctId}
            trial={trial}
            onToggleSave={onToggleSave}
            isSaved={isSaved}
            onOpenDetails={() => setSelectedTrial(trial)}
          />
        ))}
      </section>

      {selectedTrial ? (
        <section className="trial-details-overlay" role="dialog" aria-modal="true" aria-label="Trial details">
          <article className="trial-details-card">
            <div className="trial-details-head">
              <h2>{selectedTrial.protocolSection?.identificationModule?.briefTitle || 'Untitled trial'}</h2>
              <button type="button" className="details-close" onClick={closeDetails}>Close</button>
            </div>

            <div className="trial-details-grid">
              <p><strong>NCT ID:</strong> {selectedTrial.protocolSection?.identificationModule?.nctId || 'Unavailable'}</p>
              <p>
                <strong>Status:</strong>{' '}
                <span className={`status-inline ${getTrialStatusClassName(selectedStatus)}`}>{selectedStatus}</span>
              </p>
              <p><strong>Sponsor:</strong> {selectedTrial.protocolSection?.sponsorCollaboratorsModule?.leadSponsor?.name || 'Not listed'}</p>
              <p><strong>Phase:</strong> {(selectedTrial.protocolSection?.designModule?.phases || []).join(', ') || 'Not listed'}</p>
              <p><strong>Eligibility:</strong> {selectedTrial.protocolSection?.eligibilityModule?.sex || 'Not listed'}</p>
              <p><strong>Age:</strong> {selectedTrial.protocolSection?.eligibilityModule?.minimumAge || 'N/A'} to {selectedTrial.protocolSection?.eligibilityModule?.maximumAge || 'N/A'}</p>
            </div>

            <div className="trial-details-block">
              <h3>Summary</h3>
              <p>{selectedTrial.protocolSection?.descriptionModule?.briefSummary || 'No summary provided.'}</p>
            </div>

            <div className="trial-details-block">
              <h3>Locations</h3>
              <ul>
                {(selectedTrial.protocolSection?.contactsLocationsModule?.locations || []).slice(0, 8).map((location, index) => (
                  <li key={`${location.facility || 'loc'}-${index}`}>
                    {[location.facility, location.city, location.country].filter(Boolean).join(', ') || 'Not listed'}
                  </li>
                ))}
              </ul>
            </div>
          </article>
          <button type="button" className="trial-details-backdrop" aria-label="Close details" onClick={closeDetails} />
        </section>
      ) : null}
    </>
  );
}

export default TrialResults;
