const phasePatterns = [
  { regex: /\bphase\s*1\b|\bphase\s*i\b/i, value: 'PHASE1' },
  { regex: /\bphase\s*1\/2\b|\bphase\s*i\/ii\b/i, value: 'PHASE1_PHASE2' },
  { regex: /\bphase\s*2\b|\bphase\s*ii\b/i, value: 'PHASE2' },
  { regex: /\bphase\s*2\/3\b|\bphase\s*ii\/iii\b/i, value: 'PHASE2_PHASE3' },
  { regex: /\bphase\s*3\b|\bphase\s*iii\b/i, value: 'PHASE3' },
  { regex: /\bphase\s*4\b|\bphase\s*iv\b/i, value: 'PHASE4' }
];

const statusPatterns = [
  { regex: /\bnot yet recruiting\b/i, value: 'NOT_YET_RECRUITING' },
  { regex: /\brecruiting\b/i, value: 'RECRUITING' },
  { regex: /\bactive,?\s*not recruiting\b/i, value: 'ACTIVE_NOT_RECRUITING' },
  { regex: /\bcompleted\b/i, value: 'COMPLETED' },
  { regex: /\bterminated\b/i, value: 'TERMINATED' },
  { regex: /\bwithdrawn\b/i, value: 'WITHDRAWN' }
];

const countryNames = [
  'United States',
  'Canada',
  'United Kingdom',
  'Germany',
  'France',
  'Spain',
  'Italy',
  'China',
  'Japan',
  'Australia',
  'Brazil',
  'India'
];

export function parseTrialSearchQuery(input) {
  const query = String(input || '').trim();
  if (!query) {
    return emptyParsedQuery();
  }

  const phase = firstPatternValue(query, phasePatterns);
  const status = firstPatternValue(query, statusPatterns);
  const sponsor = extractSponsor(query);
  const country = extractCountry(query);
  const condition = extractCondition(query);

  return {
    condition,
    phase,
    status,
    sponsor,
    country,
    hasStructuredFilters: Boolean(condition || phase || status || sponsor || country)
  };
}

function emptyParsedQuery() {
  return {
    condition: '',
    phase: '',
    status: '',
    sponsor: '',
    country: '',
    hasStructuredFilters: false
  };
}

function firstPatternValue(query, patterns) {
  return patterns.find((pattern) => pattern.regex.test(query))?.value || '';
}

function extractSponsor(query) {
  const match = query.match(/\bsponsored\s+by\s+(.+?)(?:\s+in\s+|\s+for\s+|\s+with\s+|$)/i);
  return cleanPhrase(match?.[1] || '');
}

function extractCountry(query) {
  const explicitCountry = countryNames.find((country) =>
    new RegExp(`\\b${escapeRegex(country)}\\b`, 'i').test(query)
  );

  if (explicitCountry) {
    return explicitCountry;
  }

  const inMatch = query.match(/\bin\s+([a-z][a-z\s]+?)(?:\s+sponsored\s+by\s+|\s+phase\s+|\s+recruiting\s*|$)/i);
  return cleanPhrase(inMatch?.[1] || '');
}

function extractCondition(query) {
  const withoutSponsor = query.replace(/\bsponsored\s+by\s+.+$/i, '');
  const conditionMatch = withoutSponsor.match(
    /(?:phase\s*\d(?:\/\d)?\s+)?(?:not yet recruiting|recruiting|completed|terminated|withdrawn)?\s*([a-z][a-z\s-]+?)\s+trials?\b/i
  );

  return cleanCondition(conditionMatch?.[1] || '');
}

function cleanCondition(value) {
  return cleanPhrase(value)
    .replace(/\b(in|for|with|and)\b$/i, '')
    .trim();
}

function cleanPhrase(value) {
  return String(value || '')
    .replace(/[.,;:]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
