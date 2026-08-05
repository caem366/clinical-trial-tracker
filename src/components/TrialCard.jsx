import './TrialCard.css';
import { getTrialStatusClassName } from '../utils/statusStyles';

function TrialCard({ trial, onToggleSave, isSaved, onOpenDetails }) {
  const protocolSection = trial.protocolSection || {};
  const identificationModule = protocolSection.identificationModule || {};
  const statusModule = protocolSection.statusModule || {};
  const descriptionModule = protocolSection.descriptionModule || {};
  const locations = protocolSection.contactsLocationsModule?.locations || [];

  const nctId = identificationModule.nctId || 'Unavailable';
  const title = identificationModule.briefTitle || 'Untitled trial';
  const status = statusModule.overallStatus || 'Status unknown';
  let summary = descriptionModule.briefSummary || 'No summary provided.';
  if (summary.length > 260) {
    summary = summary.slice(0, 257) + '...';
  }

  const firstLocation = locations[0];
  const locationDisplay = firstLocation
    ? [firstLocation.city, firstLocation.country].filter(Boolean).join(', ')
    : 'No location listed';

  const studyLink = nctId === 'Unavailable' 
    ? 'https://clinicaltrials.gov'
    : `https://clinicaltrials.gov/study/${encodeURIComponent(nctId)}`;
  const saved = isSaved ? isSaved(trial) : false;

  return (
    <article
      className="trial-card"
      role="button"
      tabIndex={0}
      onClick={onOpenDetails}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onOpenDetails?.();
        }
      }}
    >
      <div className="card-head">
        <h3 className="trial-title">{title}</h3>
        <span className={`status-pill ${getTrialStatusClassName(status)}`}>{status}</span>
      </div>
      <p className="trial-id">NCT ID: {nctId}</p>
      <p className="trial-location">Location: {locationDisplay}</p>
      <p className="trial-summary">{summary}</p>
      <a 
        href={studyLink} 
        target="_blank" 
        rel="noopener noreferrer"
        className="trial-link"
        onClick={(event) => event.stopPropagation()}
      >
        View on ClinicalTrials.gov
      </a>
      {onToggleSave ? (
        <button
          type="button"
          className="save-btn"
          onClick={(event) => {
            event.stopPropagation();
            onToggleSave(trial);
          }}
        >
          {saved ? 'Unsave Trial' : 'Save Trial'}
        </button>
      ) : null}
    </article>
  );
}

export default TrialCard;
