/**
 * normalizeTrial(study)
 *
 * Converts a ClinicalTrials.gov v2 study payload into a flat, predictable Trial object.
 *
 * Example output:
 * {
 *   nctId: "NCT01234567",
 *   title: "Study Title",
 *   status: "RECRUITING",
 *   phase: "PHASE2",
 *   conditions: ["Asthma", "COPD"],
 *   sponsor: "Acme Biopharma",
 *   briefSummary: "Short study summary...",
 *   locations: [{ city: "Boston", country: "United States" }],
 *   firstPosted: "2023-01-10",
 *   lastUpdated: "2025-09-03"
 * }
 */
export function normalizeTrial(study) {
  const protocol = study?.protocolSection ?? {};

  const nctId = protocol?.identificationModule?.nctId ?? '';
  const title = protocol?.identificationModule?.briefTitle ?? '';
  const status = protocol?.statusModule?.overallStatus ?? '';

  const phases = protocol?.designModule?.phases;
  const phase = Array.isArray(phases) && phases.length > 0 ? String(phases[0] ?? '') : '';

  const rawConditions = protocol?.conditionsModule?.conditions;
  const conditions = Array.isArray(rawConditions)
    ? rawConditions.map((c) => String(c ?? '').trim()).filter(Boolean)
    : [];

  const sponsor = protocol?.sponsorCollaboratorsModule?.leadSponsor?.name ?? '';

  const description = protocol?.descriptionModule ?? {};
  const briefSummary = description?.briefSummary ?? description?.detailedDescription ?? '';

  const rawLocations = protocol?.contactsLocationsModule?.locations;
  const locations = Array.isArray(rawLocations)
    ? rawLocations.map((loc) => ({
        city: String(loc?.city ?? ''),
        country: String(loc?.country ?? '')
      }))
    : [];

  const firstPosted = study?.protocolSection?.statusModule?.studyFirstPostDateStruct?.date ?? '';
  const lastUpdated = study?.protocolSection?.statusModule?.lastUpdatePostDateStruct?.date ?? '';

  return {
    nctId: String(nctId),
    title: String(title),
    status: String(status),
    phase,
    conditions,
    sponsor: String(sponsor),
    briefSummary: String(briefSummary),
    locations,
    firstPosted: String(firstPosted),
    lastUpdated: String(lastUpdated)
  };
}
