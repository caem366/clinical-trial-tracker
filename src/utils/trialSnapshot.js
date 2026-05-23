const monitoredFields = [
  { key: 'status', label: 'Status' },
  { key: 'enrollment', label: 'Enrollment' },
  { key: 'sponsor', label: 'Sponsor' },
  { key: 'locations', label: 'Locations' },
  { key: 'lastUpdated', label: 'Last updated' }
];

export function createTrialSnapshot(trial) {
  const protocol = trial?.protocolSection || {};
  const statusModule = protocol?.statusModule || {};
  const sponsorModule = protocol?.sponsorCollaboratorsModule || {};
  const designModule = protocol?.designModule || {};
  const locations = protocol?.contactsLocationsModule?.locations || trial?.locations || [];

  return {
    status: normalizeScalar(trial?.status || statusModule?.overallStatus),
    enrollment: normalizeScalar(
      trial?.enrollment || designModule?.designInfo?.enrollmentInfo?.count
    ),
    sponsor: normalizeScalar(trial?.sponsor || sponsorModule?.leadSponsor?.name),
    locations: normalizeLocations(locations),
    lastUpdated: normalizeScalar(trial?.lastUpdated || statusModule?.lastUpdatePostDateStruct?.date)
  };
}

export function compareTrialSnapshots(previousSnapshot, currentSnapshot) {
  return monitoredFields
    .map((field) => {
      const previous = normalizeForCompare(previousSnapshot?.[field.key]);
      const current = normalizeForCompare(currentSnapshot?.[field.key]);

      if (previous === current) {
        return null;
      }

      return {
        key: field.key,
        label: field.label,
        previous: formatSnapshotValue(previousSnapshot?.[field.key]),
        current: formatSnapshotValue(currentSnapshot?.[field.key])
      };
    })
    .filter(Boolean);
}

export function hasSnapshotChanges(differences) {
  return Array.isArray(differences) && differences.length > 0;
}

function normalizeScalar(value) {
  return value === undefined || value === null || value === '' ? 'Not listed' : String(value);
}

function normalizeLocations(locations) {
  if (!Array.isArray(locations) || locations.length === 0) {
    return ['Not listed'];
  }

  const normalized = locations
    .map((location) =>
      [location?.city, location?.state || location?.stateName, location?.country]
        .filter(Boolean)
        .join(', ')
    )
    .filter(Boolean);

  return normalized.length > 0 ? normalized : ['Not listed'];
}

function normalizeForCompare(value) {
  if (Array.isArray(value)) {
    return value.map((item) => String(item).trim().toLowerCase()).sort().join('|');
  }

  return String(value || 'Not listed').trim().toLowerCase();
}

function formatSnapshotValue(value) {
  if (Array.isArray(value)) {
    return value.join(' | ');
  }

  return value || 'Not listed';
}
