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
 * //     '+40 keyword match',
 * //     '+20 recruiting',
 * //     '+20 phase match',
 * //     '+10 country match',
 * //     '+10 city match'
 * //   ]
 * // }
 */
export const SCORE_WEIGHTS = {
  keyword: 40,
  recruiting: 20,
  phase: 20,
  country: 10,
  city: 10
};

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
    score += SCORE_WEIGHTS.keyword;
    reasons.push(`+${SCORE_WEIGHTS.keyword} keyword match`);
  }

  if (preferRecruiting && isRecruitingStatus(status)) {
    score += SCORE_WEIGHTS.recruiting;
    reasons.push(`+${SCORE_WEIGHTS.recruiting} recruiting`);
  }

  if (preferredPhase && preferredPhase !== 'any' && phase === preferredPhase) {
    score += SCORE_WEIGHTS.phase;
    reasons.push(`+${SCORE_WEIGHTS.phase} phase match`);
  }

  if (prefCountry && hasCountryMatch(locations, prefCountry)) {
    score += SCORE_WEIGHTS.country;
    reasons.push(`+${SCORE_WEIGHTS.country} country match`);
  }

  if (prefCity && hasCityMatch(locations, prefCity)) {
    score += SCORE_WEIGHTS.city;
    reasons.push(`+${SCORE_WEIGHTS.city} city match`);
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

export function isRecruitingTrial(trial) {
  return isRecruitingStatus(toText(trial?.status));
}

function isRecruitingStatus(status) {
  return status.includes('recruiting') && !status.includes('not yet');
}

function toText(value) {
  return String(value ?? '').trim().toLowerCase();
}
