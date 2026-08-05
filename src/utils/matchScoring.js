export function scoreTrialMatch(trial, profile) {
  const safeTrial = trial || {};
  const safeProfile = profile || {};
  const reasons = [];
  const cautions = [];
  let score = 0;

  if (matchesCondition(safeTrial, safeProfile.condition)) {
    score += 30;
    reasons.push('Condition matches patient profile');
  } else if (safeProfile.condition) {
    cautions.push('Condition match needs review');
  }

  if (matchesAge(safeTrial, safeProfile.age)) {
    score += 20;
    reasons.push('Age appears eligible');
  } else if (safeProfile.age) {
    cautions.push('Age may not meet eligibility criteria');
  }

  if (matchesSex(safeTrial, safeProfile.sex)) {
    score += 10;
    reasons.push('Sex eligibility matches');
  } else if (safeProfile.sex) {
    cautions.push('Sex eligibility needs review');
  }

  if (isRecruiting(safeTrial.status)) {
    score += 20;
    reasons.push('Trial is currently recruiting');
  }

  if (matchesLocation(safeTrial.locations, safeProfile)) {
    score += 15;
    reasons.push('Has a location matching patient preference');
  } else if (safeProfile.city || safeProfile.country) {
    cautions.push('No matching location found in listed trial sites');
  }

  if (matchesPhase(safeTrial.phase, safeProfile.phasePreference)) {
    score += 5;
    reasons.push('Phase matches preference');
  }

  return {
    score: Math.min(score, 100),
    reasons,
    cautions
  };
}

function matchesCondition(trial, condition) {
  const target = normalizeText(condition);
  if (!target) {
    return false;
  }

  const haystack = [
    ...(trial.conditions || []),
    ...(trial.conditionTerms || []),
    trial.title,
    trial.briefSummary,
    trial.eligibilityText
  ]
    .map(normalizeText)
    .join(' ');

  return haystack.includes(target) || target.split(' ').some((term) => term.length > 3 && haystack.includes(term));
}

function matchesAge(trial, age) {
  const numericAge = Number(age);
  if (!Number.isFinite(numericAge) || numericAge <= 0) {
    return false;
  }

  const minimum = parseAgeInYears(trial.minimumAge);
  const maximum = parseAgeInYears(trial.maximumAge);

  if (minimum !== null && numericAge < minimum) {
    return false;
  }

  if (maximum !== null && numericAge > maximum) {
    return false;
  }

  return true;
}

function matchesSex(trial, sex) {
  const trialSex = normalizeText(trial.sex);
  const profileSex = normalizeText(sex);

  if (!profileSex) {
    return false;
  }

  return trialSex === 'all' || trialSex === profileSex;
}

function isRecruiting(status) {
  const normalized = normalizeText(status);
  return normalized.includes('recruiting') && !normalized.includes('not yet');
}

function matchesLocation(locations, profile) {
  const safeLocations = Array.isArray(locations) ? locations : [];
  const targetCountry = normalizeText(profile.country);
  const targetCity = normalizeText(profile.city);

  if (!targetCountry && !targetCity) {
    return false;
  }

  return safeLocations.some((location) => {
    const countryMatch = targetCountry ? normalizeText(location?.country) === targetCountry : true;
    const cityMatch = targetCity ? normalizeText(location?.city) === targetCity : true;
    return countryMatch && cityMatch;
  });
}

function matchesPhase(phase, preferences) {
  if (!Array.isArray(preferences) || preferences.length === 0) {
    return false;
  }

  const normalizedPhase = normalizeText(phase).replaceAll(' ', '');
  return preferences.some((preference) => normalizedPhase === normalizeText(preference).replaceAll(' ', ''));
}

function parseAgeInYears(value) {
  const text = normalizeText(value);
  if (!text || text === 'n/a') {
    return null;
  }

  const amount = Number.parseFloat(text);
  if (!Number.isFinite(amount)) {
    return null;
  }

  if (text.includes('month')) {
    return amount / 12;
  }

  if (text.includes('week')) {
    return amount / 52;
  }

  if (text.includes('day')) {
    return amount / 365;
  }

  return amount;
}

function normalizeText(value) {
  return String(value || '')
    .replaceAll('_', ' ')
    .trim()
    .toLowerCase();
}
