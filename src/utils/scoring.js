/**
 * scoreTrial(trial, prefs)
 *
 * Example:
 * const trial = {
 *   nctId: 'NCT001',
 *   title: 'Recruiting Asthma Study',
 *   status: 'RECRUITING',
 *   phase: 'PHASE2',
 *   conditions: ['Asthma'],
 *   locations: [{ city: 'Boston', country: 'United States' }]
 * };
 *
 * const prefs = {
 *   conditionKeywords: ['asthma'],
 *   preferredPhase: 'PHASE2',
 *   country: 'United States',
 *   city: 'Boston',
 *   preferRecruiting: true
 * };
 *
 * scoreTrial(trial, prefs)
 * // => {
 * //   trial,
 * //   score: 100,
 * //   reasons: [
 * //     'Keyword match',
 * //     'Recruiting status preferred',
 * //     'Preferred phase match',
 * //     'Country match',
 * //     'City match'
 * //   ]
 * // }
 */
export function scoreTrial(trial, prefs = {}) {
  const safeTrial = trial ?? {};
  const safePrefs = prefs ?? {};

  const title = toText(safeTrial.title);
  const status = toText(safeTrial.status);
  const phase = toText(safeTrial.phase);
  const conditions = Array.isArray(safeTrial.conditions)
    ? safeTrial.conditions.map((item) => toText(item))
    : [];
  const locations = Array.isArray(safeTrial.locations) ? safeTrial.locations : [];

  const keywords = Array.isArray(safePrefs.conditionKeywords)
    ? safePrefs.conditionKeywords.map((item) => toText(item)).filter(Boolean)
    : [];
  const preferredPhase = toText(safePrefs.preferredPhase);
  const prefCountry = toText(safePrefs.country);
  const prefCity = toText(safePrefs.city);
  const preferRecruiting = Boolean(safePrefs.preferRecruiting);

  let score = 0;
  const reasons = [];

  if (keywords.length > 0 && hasKeywordMatch(keywords, title, conditions)) {
    score += 40;
    reasons.push('Keyword match');
  }

  if (preferRecruiting && status.includes('recruiting')) {
    score += 20;
    reasons.push('Recruiting status preferred');
  }

  if (preferredPhase && preferredPhase !== 'any' && phase === preferredPhase) {
    score += 15;
    reasons.push('Preferred phase match');
  }

  if (prefCountry && hasCountryMatch(locations, prefCountry)) {
    score += 15;
    reasons.push('Country match');
  }

  if (prefCity && hasCityMatch(locations, prefCity)) {
    score += 10;
    reasons.push('City match');
  }

  return {
    trial: safeTrial,
    score: Number(score),
    reasons
  };
}

/**
 * rankTrials(trials, prefs)
 *
 * Example:
 * rankTrials([trialA, trialB], prefs)
 * // => [{ trial: trialB, score: 75, reasons: [...] }, { trial: trialA, score: 40, reasons: [...] }]
 */
export function rankTrials(trials, prefs = {}) {
  const list = Array.isArray(trials) ? trials : [];

  return list
    .map((trial) => scoreTrial(trial, prefs))
    .sort((a, b) => {
      if (b.score !== a.score) {
        return b.score - a.score;
      }

      const aId = toText(a.trial?.nctId);
      const bId = toText(b.trial?.nctId);
      if (aId !== bId) {
        return aId.localeCompare(bId);
      }

      const aTitle = toText(a.trial?.title);
      const bTitle = toText(b.trial?.title);
      return aTitle.localeCompare(bTitle);
    });
}

function hasKeywordMatch(keywords, title, conditions) {
  return keywords.some((keyword) => {
    if (title.includes(keyword)) {
      return true;
    }

    return conditions.some((condition) => condition.includes(keyword));
  });
}

function hasCountryMatch(locations, country) {
  return locations.some((location) => toText(location?.country).includes(country));
}

function hasCityMatch(locations, city) {
  return locations.some((location) => toText(location?.city).includes(city));
}

function toText(value) {
  return String(value ?? '').trim().toLowerCase();
}
