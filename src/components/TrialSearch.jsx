import { useState } from 'react';
import './TrialSearch.css';

function TrialSearch({ onSearch, loading }) {
  const [condition, setCondition] = useState('');
  const [country, setCountry] = useState('');
  const [stateRegion, setStateRegion] = useState('');
  const [city, setCity] = useState('');
  const [status, setStatus] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    onSearch({
      condition,
      country,
      stateRegion,
      city,
      status
    });
  };

  return (
    <section className="search-panel" aria-label="Search controls">
      <form onSubmit={handleSubmit} className="search-grid">
        <div className="search-section">
          <p className="section-title">Trial Criteria</p>
          <label className="field">
            <span>Condition</span>
            <input
              type="text"
              placeholder="e.g. breast cancer, asthma"
              value={condition}
              onChange={(e) => setCondition(e.target.value)}
            />
          </label>

          <label className="field">
            <span>Status</span>
            <select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">Any status</option>
              <option value="RECRUITING">Recruiting</option>
              <option value="NOT_YET_RECRUITING">Not yet recruiting</option>
              <option value="ACTIVE_NOT_RECRUITING">Active, not recruiting</option>
              <option value="COMPLETED">Completed</option>
              <option value="TERMINATED">Terminated</option>
              <option value="WITHDRAWN">Withdrawn</option>
            </select>
          </label>
        </div>

        <div className="search-section">
          <p className="section-title">Address</p>
          <label className="field">
            <span>Country</span>
            <input
              type="text"
              placeholder="e.g. United States"
              value={country}
              onChange={(e) => setCountry(e.target.value)}
            />
          </label>

          <label className="field">
            <span>State / Province</span>
            <input
              type="text"
              placeholder="e.g. Massachusetts"
              value={stateRegion}
              onChange={(e) => setStateRegion(e.target.value)}
            />
          </label>

          <label className="field">
            <span>City</span>
            <input
              type="text"
              placeholder="e.g. Boston"
              value={city}
              onChange={(e) => setCity(e.target.value)}
            />
          </label>

        </div>

        <button type="submit" disabled={loading} className="search-submit">
          {loading ? 'Searching...' : 'Search Trials'}
        </button>
      </form>
    </section>
  );
}

export default TrialSearch;
