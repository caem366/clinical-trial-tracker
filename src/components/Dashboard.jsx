import { useMemo, useState } from 'react';
import AnalyticsDashboard from './AnalyticsDashboard';
import SponsorIntelligence from './SponsorIntelligence';
import { normalizeTrial } from '../utils/normalizeTrial';
import { normalizeSponsorName } from '../utils/analytics';
import { parseTrialSearchQuery } from '../utils/queryParser';
import { isRecruitingTrial, rankTrials } from '../utils/scoring';
import { getTrialStatusStyle } from '../utils/statusStyles';

const styles = {
  shell: {
    display: 'grid',
    gap: '0.9rem'
  },
  panel: {
    background: 'var(--panel)',
    border: '1px solid var(--line)',
    borderRadius: '12px',
    padding: '0.9rem'
  },
  form: {
    display: 'grid',
    gap: '0.65rem'
  },
  row: {
    display: 'grid',
    gap: '0.55rem',
    gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))'
  },
  input: {
    width: '100%',
    border: '1px solid var(--line)',
    borderRadius: '8px',
    padding: '0.55rem 0.65rem',
    background: 'var(--panel)',
    color: 'var(--ink)',
    fontSize: '0.9rem'
  },
  searchBtn: {
    border: '1px solid var(--accent)',
    background: 'var(--accent)',
    color: '#fff',
    borderRadius: '8px',
    padding: '0.58rem 0.8rem',
    fontWeight: 700,
    fontSize: '0.86rem',
    cursor: 'pointer'
  },
  toggleWrap: {
    display: 'inline-flex',
    border: '1px solid var(--line)',
    borderRadius: '8px',
    overflow: 'hidden'
  },
  toggleBtn: {
    border: 0,
    background: 'transparent',
    color: 'var(--ink-soft)',
    padding: '0.42rem 0.72rem',
    fontWeight: 600,
    cursor: 'pointer'
  },
  toggleBtnActive: {
    background: 'var(--panel-muted)',
    color: 'var(--primary-navy)'
  },
  cards: {
    display: 'grid',
    gap: '0.7rem'
  },
  card: {
    background: 'var(--panel)',
    border: '1px solid var(--line)',
    borderRadius: '12px',
    padding: '0.8rem',
    display: 'grid',
    gap: '0.55rem'
  },
  cardHead: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: '0.65rem'
  },
  title: {
    margin: 0,
    color: '#0f172a',
    fontSize: '1rem',
    lineHeight: 1.3
  },
  pillRow: {
    display: 'inline-flex',
    gap: '0.35rem',
    flexWrap: 'wrap'
  },
  pill: {
    display: 'inline-block',
    border: '1px solid transparent',
    borderRadius: '999px',
    background: '#e2e8f0',
    color: '#475569',
    fontSize: '0.74rem',
    fontWeight: 700,
    padding: '0.2rem 0.5rem'
  },
  inlineStatus: {
    display: 'inline-flex',
    alignItems: 'center',
    border: '1px solid transparent',
    borderRadius: '7px',
    padding: '0.24rem 0.42rem',
    fontSize: '0.78rem',
    fontWeight: 800,
    lineHeight: 1
  },
  summary: {
    margin: 0,
    color: 'var(--ink-soft)',
    fontSize: '0.86rem',
    lineHeight: 1.5
  },
  meta: {
    margin: 0,
    color: 'var(--ink-soft)',
    fontSize: '0.78rem'
  },
  detailsBtn: {
    border: '1px solid var(--line)',
    background: 'var(--panel)',
    color: 'var(--primary-navy)',
    borderRadius: '8px',
    padding: '0.4rem 0.62rem',
    fontWeight: 700,
    fontSize: '0.78rem',
    cursor: 'pointer'
  },
  overlay: {
    position: 'fixed',
    inset: 0,
    zIndex: 80,
    display: 'grid',
    placeItems: 'center',
    padding: '1rem'
  },
  backdrop: {
    position: 'absolute',
    inset: 0,
    border: 0,
    background: 'rgba(2, 6, 23, 0.56)'
  },
  modal: {
    position: 'relative',
    zIndex: 1,
    width: 'min(760px, 96vw)',
    maxHeight: 'calc(100vh - 2rem)',
    overflow: 'auto',
    background: 'var(--panel)',
    border: '1px solid var(--line)',
    borderRadius: '14px',
    padding: '1rem',
    display: 'grid',
    gap: '0.75rem'
  },
  modalHead: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: '0.7rem'
  },
  detailGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
    gap: '0.45rem'
  }
};

function Dashboard({ onToggleSave, isSaved, savedTrials = [] }) {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [results, setResults] = useState([]);

  const [statusFilter, setStatusFilter] = useState('Any');
  const [phaseFilter, setPhaseFilter] = useState('Any');
  const [sponsorFilter, setSponsorFilter] = useState('');
  const [countryFilter, setCountryFilter] = useState('');
  const [cityFilter, setCityFilter] = useState('');
  const [recruitingOnly, setRecruitingOnly] = useState(false);
  const [sortMode, setSortMode] = useState('relevance');

  const [selectedTrial, setSelectedTrial] = useState(null);

  const statusOptions = useMemo(() => {
    const values = new Set();
    results.forEach((trial) => {
      if (trial.status) {
        values.add(trial.status);
      }
    });
    if (statusFilter !== 'Any') {
      values.add(statusFilter);
    }
    return ['Any', ...Array.from(values).sort((a, b) => a.localeCompare(b))];
  }, [results, statusFilter]);

  const phaseOptions = useMemo(() => {
    const values = new Set();
    results.forEach((trial) => {
      if (trial.phase) {
        values.add(trial.phase);
      }
    });
    if (phaseFilter !== 'Any') {
      values.add(phaseFilter);
    }
    return ['Any', ...Array.from(values).sort((a, b) => a.localeCompare(b))];
  }, [results, phaseFilter]);

  const filteredTrials = useMemo(() => {
    const normalizedSponsor = normalizeSponsorName(sponsorFilter);
    const normalizedCountry = countryFilter.trim().toLowerCase();
    const normalizedCity = cityFilter.trim().toLowerCase();

    return results.filter((trial) => {
      const statusMatch = statusFilter === 'Any' || trial.status === statusFilter;
      const phaseMatch = phaseFilter === 'Any' || trial.phase === phaseFilter;
      const sponsorMatch =
        !normalizedSponsor || normalizeSponsorName(trial.sponsor).includes(normalizedSponsor);
      const recruitingMatch = !recruitingOnly || isRecruitingTrial(trial);

      const countryMatch =
        !normalizedCountry ||
        trial.locations.some((loc) => String(loc.country || '').toLowerCase().includes(normalizedCountry));

      const cityMatch =
        !normalizedCity ||
        trial.locations.some((loc) => String(loc.city || '').toLowerCase().includes(normalizedCity));

      return statusMatch && phaseMatch && sponsorMatch && recruitingMatch && countryMatch && cityMatch;
    });
  }, [results, statusFilter, phaseFilter, sponsorFilter, recruitingOnly, countryFilter, cityFilter]);

  const rankedOrSorted = useMemo(() => {
    if (sortMode === 'relevance') {
      const prefs = {
        conditionKeywords: query.split(/\s+/).map((item) => item.trim()).filter(Boolean),
        preferredPhase: phaseFilter,
        country: countryFilter,
        city: cityFilter,
        preferRecruiting: recruitingOnly
      };

      return rankTrials(filteredTrials, prefs).map((entry) => ({
        ...entry.trial,
        _score: entry.score,
        _reasons: entry.reasons
      }));
    }

    return [...filteredTrials].sort((a, b) => {
      const aTime = Date.parse(a.lastUpdated || '') || 0;
      const bTime = Date.parse(b.lastUpdated || '') || 0;
      if (bTime !== aTime) {
        return bTime - aTime;
      }
      return String(a.nctId || '').localeCompare(String(b.nctId || ''));
    });
  }, [sortMode, filteredTrials, query, phaseFilter, countryFilter, cityFilter, recruitingOnly]);

  const analyticsTrials = useMemo(() => {
    const byNctId = new Map();

    [...savedTrials, ...rankedOrSorted].forEach((trial) => {
      const key = trial?.nctId || trial?.title;
      if (!key || byNctId.has(key)) {
        return;
      }
      byNctId.set(key, trial);
    });

    return Array.from(byNctId.values());
  }, [savedTrials, rankedOrSorted]);

  const onSearch = async (event) => {
    event.preventDefault();

    const cleanQuery = query.trim();
    const parsedQuery = parseTrialSearchQuery(cleanQuery);
    const effectiveCondition = parsedQuery.condition || (parsedQuery.hasStructuredFilters ? '' : cleanQuery);
    const effectiveSponsor = parsedQuery.sponsor || sponsorFilter.trim();

    if (!cleanQuery && !effectiveSponsor) {
      setError('Enter a search query or sponsor name to find studies.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const url = new URL('https://clinicaltrials.gov/api/v2/studies');
      if (effectiveCondition) {
        url.searchParams.set(parsedQuery.hasStructuredFilters ? 'query.cond' : 'query.term', effectiveCondition);
      }
      if (effectiveSponsor) {
        url.searchParams.set('query.spons', effectiveSponsor);
      }
      url.searchParams.set('pageSize', '100');

      const response = await fetch(url.toString(), {
        headers: { Accept: 'application/json' }
      });

      if (!response.ok) {
        throw new Error(`API error: ${response.status}`);
      }

      const payload = await response.json();
      const studies = Array.isArray(payload?.studies) ? payload.studies : [];
      setResults(studies.map((study) => normalizeTrial(study)));

      if (parsedQuery.phase) {
        setPhaseFilter(parsedQuery.phase);
      }
      if (parsedQuery.status) {
        setStatusFilter(parsedQuery.status);
      }
      if (parsedQuery.sponsor) {
        setSponsorFilter(parsedQuery.sponsor);
      }
      if (parsedQuery.country) {
        setCountryFilter(parsedQuery.country);
      }
    } catch (fetchError) {
      console.error(fetchError);
      setError('Unable to fetch trial data right now.');
      setResults([]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <section style={styles.shell} aria-label="Search dashboard">
      <section style={styles.panel}>
        <form onSubmit={onSearch} style={styles.form}>
          <div style={styles.row}>
            <label>
              <span className="saved-meta">Search query</span>
              <input
                style={styles.input}
                type="text"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="cancer, asthma, diabetes"
              />
            </label>
          </div>

          <div style={styles.row}>
            <label>
              <span className="saved-meta">Status</span>
              <select
                style={styles.input}
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
              >
                {statusOptions.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </label>

            <label>
              <span className="saved-meta">Phase</span>
              <select
                style={styles.input}
                value={phaseFilter}
                onChange={(event) => setPhaseFilter(event.target.value)}
              >
                {phaseOptions.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </label>

            <label>
              <span className="saved-meta">Sponsor</span>
              <input
                style={styles.input}
                type="text"
                value={sponsorFilter}
                onChange={(event) => setSponsorFilter(event.target.value)}
                placeholder="Pfizer, Novartis, Moderna"
              />
            </label>

            <label>
              <span className="saved-meta">Country</span>
              <input
                style={styles.input}
                type="text"
                value={countryFilter}
                onChange={(event) => setCountryFilter(event.target.value)}
                placeholder="United States"
              />
            </label>

            <label>
              <span className="saved-meta">City</span>
              <input
                style={styles.input}
                type="text"
                value={cityFilter}
                onChange={(event) => setCityFilter(event.target.value)}
                placeholder="Boston"
              />
            </label>

            <label className="relevance-toggle">
              <input
                type="checkbox"
                checked={recruitingOnly}
                onChange={(event) => setRecruitingOnly(event.target.checked)}
              />
              <span>
                Recruiting only
                <small>Filter to recruiting trials and add +20 to relevance score</small>
              </span>
            </label>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.7rem', flexWrap: 'wrap' }}>
            <button type="submit" style={styles.searchBtn} disabled={loading}>
              {loading ? 'Searching...' : 'Search Trials'}
            </button>

            <div style={styles.toggleWrap} role="tablist" aria-label="Sort mode">
              <button
                type="button"
                style={{
                  ...styles.toggleBtn,
                  ...(sortMode === 'relevance' ? styles.toggleBtnActive : {})
                }}
                onClick={() => setSortMode('relevance')}
              >
                Sort: Relevance
              </button>
              <button
                type="button"
                style={{
                  ...styles.toggleBtn,
                  ...(sortMode === 'newest' ? styles.toggleBtnActive : {})
                }}
                onClick={() => setSortMode('newest')}
              >
                Newest
              </button>
            </div>
          </div>
        </form>

        {error ? <p className="auth-error" style={{ marginTop: '0.7rem' }}>{error}</p> : null}
      </section>

      <AnalyticsDashboard trials={analyticsTrials} />
      <SponsorIntelligence trials={results} sponsorQuery={sponsorFilter} />

      <section style={styles.cards} aria-label="Trial results">
        {rankedOrSorted.length === 0 ? (
          <article style={styles.panel}>
            <p className="empty-inline">No trials to show. Run a search or adjust filters.</p>
          </article>
        ) : (
          rankedOrSorted.map((trial) => {
            const summary = trial.briefSummary || 'Summary not provided for this trial.';
            const truncated = summary.length > 260 ? `${summary.slice(0, 257)}...` : summary;
            const location = trial.locations[0]
              ? [trial.locations[0].city, trial.locations[0].country].filter(Boolean).join(', ')
              : 'No location listed';

            return (
              <article key={trial.nctId || `${trial.title}-${trial.lastUpdated}`} style={styles.card}>
                <div style={styles.cardHead}>
                  <h3 style={styles.title}>{trial.title || 'Untitled trial'}</h3>
                  <div style={styles.pillRow}>
                    <span style={{ ...styles.pill, ...getTrialStatusStyle(trial.status) }}>
                      {trial.status || 'Unknown status'}
                    </span>
                    <span style={styles.pill}>{trial.phase || 'No phase'}</span>
                  </div>
                </div>

                <p style={styles.meta}>{trial.nctId || 'Unavailable'} | {location}</p>
                <p style={styles.summary}>{truncated}</p>

                {sortMode === 'relevance' ? (
                  <div className="score-row" aria-label={`Match score ${trial._score}`}>
                    <span className="score-pill">{trial._score}</span>
                    <div className="score-reasons">
                      {(trial._reasons?.length ? trial._reasons : ['No direct matches']).map((reason) => (
                        <span key={reason}>{reason}</span>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p style={styles.meta}>Updated: {trial.lastUpdated || 'Unknown'}</p>
                )}

                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <button type="button" style={styles.detailsBtn} onClick={() => setSelectedTrial(trial)}>
                    View details
                  </button>
                  {onToggleSave ? (
                    <button
                      type="button"
                      style={styles.detailsBtn}
                      onClick={() => onToggleSave(buildRawStudyFromNormalized(trial))}
                    >
                      {isSaved && isSaved(buildRawStudyFromNormalized(trial)) ? 'Unsave Trial' : 'Save Trial'}
                    </button>
                  ) : null}
                </div>
              </article>
            );
          })
        )}
      </section>

      {selectedTrial ? (
        <section style={styles.overlay} role="dialog" aria-modal="true" aria-label="Trial details">
          <article style={styles.modal}>
            <div style={styles.modalHead}>
              <h3 style={styles.title}>{selectedTrial.title || 'Untitled trial'}</h3>
              <button type="button" style={styles.detailsBtn} onClick={() => setSelectedTrial(null)}>
                Close
              </button>
            </div>

            <div style={styles.detailGrid}>
              <p style={styles.meta}><strong>NCT ID:</strong> {selectedTrial.nctId || 'Unavailable'}</p>
              <p style={styles.meta}>
                <strong>Status:</strong>{' '}
                <span style={{ ...styles.inlineStatus, ...getTrialStatusStyle(selectedTrial.status) }}>
                  {selectedTrial.status || 'Unknown'}
                </span>
              </p>
              <p style={styles.meta}><strong>Phase:</strong> {selectedTrial.phase || 'Not listed'}</p>
              <p style={styles.meta}><strong>Sponsor:</strong> {selectedTrial.sponsor || 'Not listed'}</p>
              <p style={styles.meta}><strong>First posted:</strong> {selectedTrial.firstPosted || 'Unknown'}</p>
              <p style={styles.meta}><strong>Last updated:</strong> {selectedTrial.lastUpdated || 'Unknown'}</p>
            </div>

            <div>
              <p style={{ ...styles.meta, marginBottom: '0.25rem' }}><strong>Summary</strong></p>
              <p style={styles.summary}>{selectedTrial.briefSummary || 'Summary not provided for this trial.'}</p>
            </div>

            {selectedTrial.locations.length > 0 ? (
              <div>
                <p style={{ ...styles.meta, marginBottom: '0.25rem' }}><strong>Locations</strong></p>
                <ul style={{ margin: 0, paddingLeft: '1rem' }}>
                  {selectedTrial.locations.slice(0, 10).map((loc, index) => (
                    <li key={`${loc.city}-${loc.country}-${index}`} style={styles.meta}>
                      {[loc.city, loc.country].filter(Boolean).join(', ') || 'Not listed'}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </article>
          <button type="button" aria-label="Close details" style={styles.backdrop} onClick={() => setSelectedTrial(null)} />
        </section>
      ) : null}
    </section>
  );
}

function buildRawStudyFromNormalized(trial) {
  return {
    protocolSection: {
      identificationModule: {
        nctId: trial.nctId,
        briefTitle: trial.title
      },
      statusModule: {
        overallStatus: trial.status
      },
      sponsorCollaboratorsModule: {
        leadSponsor: {
          name: trial.sponsor
        }
      },
      designModule: {
        phases: trial.phase ? [trial.phase] : []
      },
      descriptionModule: {
        briefSummary: trial.briefSummary
      },
      contactsLocationsModule: {
        locations: Array.isArray(trial.locations)
          ? trial.locations.map((loc) => ({
              city: loc.city,
              country: loc.country
            }))
          : []
      }
    }
  };
}

export default Dashboard;
