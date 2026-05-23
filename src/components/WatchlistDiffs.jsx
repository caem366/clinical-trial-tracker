function WatchlistDiffs({ differences }) {
  if (!Array.isArray(differences) || differences.length === 0) {
    return null;
  }

  return (
    <div className="watchlist-diffs" aria-label="Watchlist field changes">
      <h4>Detected changes</h4>
      <ul>
        {differences.map((difference) => (
          <li key={difference.key}>
            <strong>{difference.label}</strong>
            <span>{difference.previous}</span>
            <em aria-hidden="true">{'->'}</em>
            <span>{difference.current}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default WatchlistDiffs;
