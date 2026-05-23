import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { buildSponsorAnalytics } from '../utils/analytics';

function SponsorIntelligence({ trials, sponsorQuery }) {
  const cleanSponsor = sponsorQuery.trim();

  if (!cleanSponsor) {
    return null;
  }

  const analytics = buildSponsorAnalytics(trials, cleanSponsor);

  return (
    <section className="sponsor-panel" aria-label="Sponsor intelligence">
      <div className="sponsor-head">
        <div>
          <p className="eyebrow">Sponsor Intelligence</p>
          <h2>{cleanSponsor}</h2>
        </div>
        <span>{analytics.totalTrials} trial{analytics.totalTrials === 1 ? '' : 's'} matched</span>
      </div>

      {analytics.totalTrials === 0 ? (
        <p className="empty-inline">No sponsor-matched trials yet. Run a search for this sponsor.</p>
      ) : (
        <>
          <div className="sponsor-metrics">
            <Metric label="Total active trials" value={analytics.totalActiveTrials} />
            <Metric label="Recruiting trials" value={analytics.recruitingTrials} />
            <Metric label="Countries involved" value={analytics.countryCount} />
          </div>

          <div className="sponsor-insight-grid">
            <SponsorChart title="Phase distribution" data={analytics.phaseDistribution} />
            <SponsorCountries countries={analytics.countries} />
          </div>
        </>
      )}
    </section>
  );
}

function Metric({ label, value }) {
  return (
    <article className="sponsor-metric">
      <span>{label}</span>
      <strong>{value}</strong>
    </article>
  );
}

function SponsorChart({ title, data }) {
  return (
    <article className="sponsor-card">
      <h3>{title}</h3>
      <div className="sponsor-chart">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
            <CartesianGrid stroke="#e2e8f0" vertical={false} />
            <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} interval={0} />
            <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
            <Tooltip cursor={{ fill: '#eff6ff' }} />
            <Bar dataKey="value" fill="#0f172a" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </article>
  );
}

function SponsorCountries({ countries }) {
  return (
    <article className="sponsor-card">
      <h3>Countries involved</h3>
      {countries.length === 0 ? (
        <p className="empty-inline">No countries listed.</p>
      ) : (
        <ul className="sponsor-country-list">
          {countries.map((country) => (
            <li key={country.name}>
              <span>{country.name}</span>
              <strong>{country.value}</strong>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}

export default SponsorIntelligence;
