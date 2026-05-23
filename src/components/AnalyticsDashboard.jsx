import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { buildTrialAnalytics } from '../utils/analytics';

function AnalyticsDashboard({ trials }) {
  const analytics = buildTrialAnalytics(trials);

  if (analytics.totalTrials === 0) {
    return null;
  }

  return (
    <section className="analytics-panel" aria-label="Biotech intelligence analytics">
      <div className="analytics-grid">
        <MetricCard label="Recruiting trials" value={analytics.totalRecruiting} />
        <MetricCard label="Tracked trials" value={analytics.totalTrials} />
        <MetricCard label="Top sponsor" value={analytics.topSponsors[0]?.name || 'Not listed'} compact />
        <MetricCard label="Top country" value={analytics.activeCountries[0]?.name || 'Not listed'} compact />
      </div>

      <div className="analytics-charts">
        <ChartCard title="Trials by phase" data={analytics.trialsByPhase} />
        <ChartCard title="Most active countries" data={analytics.activeCountries} />
      </div>

      <div className="analytics-lists">
        <RankedList title="Top sponsors" items={analytics.topSponsors} />
        <RecentlyUpdated trials={analytics.recentlyUpdated} />
      </div>
    </section>
  );
}

function MetricCard({ label, value, compact = false }) {
  return (
    <article className="analytics-card">
      <span>{label}</span>
      <strong className={compact ? 'analytics-card-text' : ''}>{value}</strong>
    </article>
  );
}

function ChartCard({ title, data }) {
  return (
    <article className="analytics-chart-card">
      <h3>{title}</h3>
      <div className="analytics-chart">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
            <CartesianGrid stroke="#e2e8f0" vertical={false} />
            <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} interval={0} />
            <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
            <Tooltip cursor={{ fill: '#eff6ff' }} />
            <Bar dataKey="value" fill="#1d4ed8" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </article>
  );
}

function RankedList({ title, items }) {
  return (
    <article className="analytics-list-card">
      <h3>{title}</h3>
      <ol>
        {items.map((item) => (
          <li key={item.name}>
            <span>{item.name}</span>
            <strong>{item.value}</strong>
          </li>
        ))}
      </ol>
    </article>
  );
}

function RecentlyUpdated({ trials }) {
  return (
    <article className="analytics-list-card">
      <h3>Recently updated trials</h3>
      <ol>
        {trials.map((trial) => (
          <li key={trial.nctId || trial.title}>
            <span>{trial.title}</span>
            <strong>{trial.lastUpdated || 'Unknown'}</strong>
          </li>
        ))}
      </ol>
    </article>
  );
}

export default AnalyticsDashboard;
