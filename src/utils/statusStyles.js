const STATUS_CLASS_MAP = {
  completed: 'status-completed',
  terminated: 'status-terminated',
  withdrawn: 'status-withdrawn',
  suspended: 'status-suspended',
  recruiting: 'status-recruiting',
  'active not recruiting': 'status-active',
  'not yet recruiting': 'status-not-yet',
  'enrolling by invitation': 'status-enrolling',
  available: 'status-recruiting',
  approved: 'status-active'
};

export function getTrialStatusClassName(status) {
  const normalized = normalizeStatus(status);
  return STATUS_CLASS_MAP[normalized] || 'status-unknown';
}

export function getTrialStatusStyle(status) {
  return {
    background: `var(--${getTrialStatusClassName(status)}-bg)`,
    color: `var(--${getTrialStatusClassName(status)}-text)`,
    borderColor: `var(--${getTrialStatusClassName(status)}-border)`
  };
}

function normalizeStatus(status) {
  return String(status || '')
    .replaceAll('_', ' ')
    .trim()
    .toLowerCase();
}
