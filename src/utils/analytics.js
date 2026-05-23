export function normalizeAnalyticsTrial(trial) {
  const protocol = trial?.protocolSection || {};
  const identification = protocol?.identificationModule || {};
  const statusModule = protocol?.statusModule || {};
  const designModule = protocol?.designModule || {};
  const designInfo = designModule?.designInfo || {};
  const sponsorModule = protocol?.sponsorCollaboratorsModule || {};
  const contactsLocations = protocol?.contactsLocationsModule || {};

  const rawLocations = trial?.locations || contactsLocations?.locations || [];
  const rawPhase = trial?.phase || designModule?.phases?.[0] || '';
  const nctId = trial?.nctId || identification?.nctId || '';

  return {
    nctId: String(nctId),
    title: String(trial?.title || identification?.briefTitle || 'Untitled trial'),
    status: String(trial?.status || statusModule?.overallStatus || 'Unknown'),
    phase: formatPhase(rawPhase),
    sponsor: String(trial?.sponsor || sponsorModule?.leadSponsor?.name || 'Unknown sponsor'),
    enrollment: Number(trial?.enrollment || designInfo?.enrollmentInfo?.count || 0),
    locations: Array.isArray(rawLocations)
      ? rawLocations.map((location) => ({
          city: String(location?.city || ''),
          country: String(location?.country || '')
        }))
      : [],
    lastUpdated: String(trial?.lastUpdated || statusModule?.lastUpdatePostDateStruct?.date || '')
  };
}

export function buildTrialAnalytics(trials) {
  const normalizedTrials = dedupeTrials(trials.map(normalizeAnalyticsTrial));
  const recruitingTrials = normalizedTrials.filter((trial) => isRecruitingStatus(trial.status));

  return {
    totalTrials: normalizedTrials.length,
    totalRecruiting: recruitingTrials.length,
    trialsByPhase: topCounts(countBy(normalizedTrials, (trial) => trial.phase || 'No phase'), 8),
    topSponsors: topCounts(countBy(normalizedTrials, (trial) => trial.sponsor || 'Unknown sponsor'), 5),
    activeCountries: topCounts(countCountries(normalizedTrials), 6),
    recentlyUpdated: [...normalizedTrials]
      .filter((trial) => trial.lastUpdated)
      .sort((a, b) => (Date.parse(b.lastUpdated) || 0) - (Date.parse(a.lastUpdated) || 0))
      .slice(0, 5)
  };
}

export function buildSponsorAnalytics(trials, sponsorQuery) {
  const normalizedSponsorQuery = normalizeSponsorName(sponsorQuery);
  const sponsorTrials = dedupeTrials(trials.map(normalizeAnalyticsTrial)).filter((trial) => {
    if (!normalizedSponsorQuery) {
      return false;
    }

    return normalizeSponsorName(trial.sponsor).includes(normalizedSponsorQuery);
  });

  const activeTrials = sponsorTrials.filter((trial) => isActiveStatus(trial.status));
  const recruitingTrials = sponsorTrials.filter((trial) => isRecruitingStatus(trial.status));
  const countryCounts = countCountries(sponsorTrials);
  const countries = topCounts(countryCounts, 10);

  return {
    sponsorName: sponsorQuery.trim(),
    totalTrials: sponsorTrials.length,
    totalActiveTrials: activeTrials.length,
    recruitingTrials: recruitingTrials.length,
    phaseDistribution: topCounts(countBy(sponsorTrials, (trial) => trial.phase || 'No phase'), 8),
    countries,
    countryCount: countryCounts.size,
    trials: sponsorTrials
  };
}

export function normalizeSponsorName(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replaceAll('.', '')
    .replaceAll(',', '')
    .replace(/\s+/g, ' ');
}

function dedupeTrials(trials) {
  const byId = new Map();

  trials.forEach((trial) => {
    const key = trial.nctId || trial.title;
    if (!key || byId.has(key)) {
      return;
    }
    byId.set(key, trial);
  });

  return Array.from(byId.values());
}

function countBy(trials, getKey) {
  return trials.reduce((counts, trial) => {
    const key = getKey(trial);
    counts.set(key, (counts.get(key) || 0) + 1);
    return counts;
  }, new Map());
}

function countCountries(trials) {
  return trials.reduce((counts, trial) => {
    const countries = new Set(
      trial.locations.map((location) => location.country).filter(Boolean)
    );

    countries.forEach((country) => {
      counts.set(country, (counts.get(country) || 0) + 1);
    });

    return counts;
  }, new Map());
}

function topCounts(counts, limit) {
  return Array.from(counts.entries())
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value || a.name.localeCompare(b.name))
    .slice(0, limit);
}

function isRecruitingStatus(status) {
  const normalized = String(status || '').toLowerCase();
  return normalized.includes('recruiting') && !normalized.includes('not yet');
}

function isActiveStatus(status) {
  const normalized = String(status || '').toLowerCase();
  return (
    normalized.includes('recruiting') ||
    normalized.includes('active') ||
    normalized.includes('enrolling') ||
    normalized.includes('available')
  );
}

function formatPhase(value) {
  const text = String(value || '').replaceAll('_', ' ').trim();
  return text || 'No phase';
}
