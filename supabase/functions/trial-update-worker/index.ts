import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

type SavedTrialRow = {
  id: number;
  user_id: string;
  nct_id: string;
  title: string;
  status: string;
  phase: string;
  sponsor: string;
  summary: string;
  location: string;
  link: string;
  last_updated: string;
  has_update: boolean;
  update_reason: string;
  last_checked_at: string | null;
};

type Study = {
  protocolSection?: {
    identificationModule?: {
      nctId?: string;
      briefTitle?: string;
    };
    statusModule?: {
      overallStatus?: string;
      lastUpdatePostDateStruct?: {
        date?: string;
      };
    };
    sponsorCollaboratorsModule?: {
      leadSponsor?: {
        name?: string;
      };
    };
    designModule?: {
      phases?: string[];
    };
    descriptionModule?: {
      briefSummary?: string;
      detailedDescription?: string;
    };
    contactsLocationsModule?: {
      locations?: Array<{
        city?: string;
        country?: string;
      }>;
    };
  };
};

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY') ?? '';
const EMAIL_FROM = Deno.env.get('EMAIL_FROM') ?? '';

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false }
});

Deno.serve(async (req) => {
  try {
    const body = req.method === 'POST' ? await req.json().catch(() => ({})) : {};
    const targetUserId = typeof body.userId === 'string' ? body.userId : '';

    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      return json({ error: 'Missing Supabase env vars' }, 500);
    }

    if (!RESEND_API_KEY || !EMAIL_FROM) {
      return json({ error: 'Missing email provider env vars' }, 500);
    }

    const users = await fetchUsersToProcess(targetUserId);
    const summary = {
      usersProcessed: 0,
      trialsChecked: 0,
      changedTrials: 0,
      emailsSent: 0,
      errors: [] as string[]
    };

    for (const user of users) {
      try {
        summary.usersProcessed += 1;
        const userTrials = await fetchSavedTrials(user.user_id);
        const changed: SavedTrialRow[] = [];

        for (const trial of userTrials) {
          summary.trialsChecked += 1;
          const result = await refreshTrialRow(trial);
          if (result.changed) {
            summary.changedTrials += 1;
            changed.push(result.row);
          }
        }

        if (changed.length > 0) {
          await sendUpdateEmail(user.email, changed);
          summary.emailsSent += 1;
        }
      } catch (error) {
        summary.errors.push(`user ${user.user_id}: ${String(error)}`);
      }
    }

    return json(summary, 200);
  } catch (error) {
    return json({ error: String(error) }, 500);
  }
});

async function fetchUsersToProcess(targetUserId: string) {
  let query = supabase
    .from('user_notification_settings')
    .select('user_id,email')
    .eq('email_updates_enabled', true);

  if (targetUserId) {
    query = query.eq('user_id', targetUserId);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(error.message);
  }
  return data ?? [];
}

async function fetchSavedTrials(userId: string): Promise<SavedTrialRow[]> {
  const { data, error } = await supabase
    .from('saved_trials')
    .select('*')
    .eq('user_id', userId);

  if (error) {
    throw new Error(error.message);
  }

  return (data ?? []) as SavedTrialRow[];
}

async function refreshTrialRow(row: SavedTrialRow) {
  const study = await fetchStudyByNctId(row.nct_id);
  if (!study) {
    await upsertRowUpdate(row, false, 'Study not found on ClinicalTrials.gov');
    return { changed: false, row };
  }

  const normalized = normalizeStudy(study);
  const statusChanged = normalizeText(row.status) !== normalizeText(normalized.status);
  const lastUpdatedChanged = normalizeText(row.last_updated) !== normalizeText(normalized.lastUpdated);
  const changed = statusChanged || lastUpdatedChanged;
  const reason = changed
    ? [
        statusChanged ? `Status changed: ${row.status || 'Unknown'} -> ${normalized.status || 'Unknown'}` : '',
        lastUpdatedChanged
          ? `Last updated changed: ${row.last_updated || 'Unknown'} -> ${normalized.lastUpdated || 'Unknown'}`
          : ''
      ]
        .filter(Boolean)
        .join(' | ')
    : 'No trial changes detected';

  const next = {
    ...row,
    title: normalized.title || row.title,
    status: normalized.status,
    phase: normalized.phase,
    sponsor: normalized.sponsor,
    summary: normalized.summary,
    location: normalized.location,
    link: normalized.link,
    last_updated: normalized.lastUpdated,
    has_update: changed,
    update_reason: reason,
    last_checked_at: new Date().toISOString()
  };

  await upsertRowUpdate(next, changed, reason);
  return { changed, row: next };
}

async function upsertRowUpdate(row: SavedTrialRow, hasUpdate: boolean, reason: string) {
  const { error } = await supabase
    .from('saved_trials')
    .update({
      title: row.title,
      status: row.status,
      phase: row.phase,
      sponsor: row.sponsor,
      summary: row.summary,
      location: row.location,
      link: row.link,
      last_updated: row.last_updated,
      has_update: hasUpdate,
      update_reason: reason,
      last_checked_at: row.last_checked_at ?? new Date().toISOString()
    })
    .eq('id', row.id);

  if (error) {
    throw new Error(error.message);
  }
}

async function fetchStudyByNctId(nctId: string): Promise<Study | null> {
  const url = new URL('https://clinicaltrials.gov/api/v2/studies');
  url.searchParams.set('query.id', nctId);
  url.searchParams.set('pageSize', '1');

  const response = await fetch(url.toString(), {
    headers: { Accept: 'application/json' }
  });
  if (!response.ok) {
    throw new Error(`ClinicalTrials.gov API error: ${response.status}`);
  }

  const payload = await response.json();
  return (payload?.studies?.[0] ?? null) as Study | null;
}

function normalizeStudy(study: Study) {
  const protocol = study.protocolSection ?? {};
  const nctId = protocol.identificationModule?.nctId ?? '';
  const title = protocol.identificationModule?.briefTitle ?? '';
  const status = protocol.statusModule?.overallStatus ?? '';
  const phase = (protocol.designModule?.phases ?? []).join(', ');
  const sponsor = protocol.sponsorCollaboratorsModule?.leadSponsor?.name ?? '';
  const summary =
    protocol.descriptionModule?.briefSummary ??
    protocol.descriptionModule?.detailedDescription ??
    '';

  const firstLocation = protocol.contactsLocationsModule?.locations?.[0];
  const location = [firstLocation?.city ?? '', firstLocation?.country ?? '']
    .filter(Boolean)
    .join(', ');

  const lastUpdated = protocol.statusModule?.lastUpdatePostDateStruct?.date ?? '';
  const link = nctId
    ? `https://clinicaltrials.gov/study/${encodeURIComponent(nctId)}`
    : 'https://clinicaltrials.gov';

  return { nctId, title, status, phase, sponsor, summary, location, lastUpdated, link };
}

async function sendUpdateEmail(email: string, changedTrials: SavedTrialRow[]) {
  const subject = `Clinical trial updates (${changedTrials.length})`;
  const body = buildEmailBody(changedTrials);
  const payload = {
    from: EMAIL_FROM,
    to: [email],
    subject,
    text: body
  };

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${RESEND_API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(`Resend error: ${response.status} ${message}`);
  }
}

function buildEmailBody(changedTrials: SavedTrialRow[]) {
  const lines = [
    `Clinical Trial Tracker update report`,
    `Generated: ${new Date().toISOString()}`,
    ''
  ];

  changedTrials.forEach((trial, index) => {
    lines.push(`${index + 1}. ${trial.title || 'Untitled trial'}`);
    lines.push(`NCT ID: ${trial.nct_id || 'Unavailable'}`);
    lines.push(`Status: ${trial.status || 'Unknown'}`);
    lines.push(`Last updated: ${trial.last_updated || 'Unknown'}`);
    lines.push(`Reason: ${trial.update_reason || 'Change detected'}`);
    lines.push(`Link: ${trial.link || 'https://clinicaltrials.gov'}`);
    lines.push('');
  });

  return lines.join('\n');
}

function normalizeText(value: string) {
  return String(value || '').trim().toLowerCase();
}

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' }
  });
}
