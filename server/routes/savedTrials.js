import express from 'express';
import SavedTrial from '../models/SavedTrial.js';

const router = express.Router();

router.post('/', async (req, res, next) => {
  try {
    const payload = normalizeSavedTrialPayload(req.body);

    if (!payload.userId || !payload.nctId) {
      return res.status(400).json({ error: 'userId and nctId are required' });
    }

    const savedTrial = await SavedTrial.findOneAndUpdate(
      { userId: payload.userId, nctId: payload.nctId },
      { $set: payload },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
    );

    return res.status(201).json({ savedTrial });
  } catch (error) {
    return next(error);
  }
});

router.get('/user/:userId', async (req, res, next) => {
  try {
    const userId = req.params.userId?.trim();

    if (!userId) {
      return res.status(400).json({ error: 'userId is required' });
    }

    const savedTrials = await SavedTrial.find({ userId }).sort({ updatedAt: -1 }).lean();

    return res.json({ savedTrials });
  } catch (error) {
    return next(error);
  }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const { userId, notes, tags } = req.body;

    if (!userId) {
      return res.status(400).json({ error: 'userId is required' });
    }

    const update = {};
    if (typeof notes === 'string') {
      update.notes = notes;
    }
    if (Array.isArray(tags)) {
      update.tags = tags.map((tag) => String(tag).trim()).filter(Boolean);
    }

    if (Object.keys(update).length === 0) {
      return res.status(400).json({ error: 'notes or tags are required' });
    }

    const savedTrial = await SavedTrial.findOneAndUpdate(
      { _id: req.params.id, userId },
      { $set: update },
      { new: true, runValidators: true }
    );

    if (!savedTrial) {
      return res.status(404).json({ error: 'Saved trial not found' });
    }

    return res.json({ savedTrial });
  } catch (error) {
    return next(error);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const userId = req.query.userId || req.body?.userId;

    if (!userId) {
      return res.status(400).json({ error: 'userId is required' });
    }

    const savedTrial = await SavedTrial.findOneAndDelete({ _id: req.params.id, userId });

    if (!savedTrial) {
      return res.status(404).json({ error: 'Saved trial not found' });
    }

    return res.json({ deleted: true, id: req.params.id });
  } catch (error) {
    return next(error);
  }
});

function normalizeSavedTrialPayload(body) {
  const trial = body?.trial || body || {};
  const protocolSection = trial?.protocolSection || {};
  const identification = protocolSection?.identificationModule || {};
  const statusModule = protocolSection?.statusModule || {};
  const sponsorModule = protocolSection?.sponsorCollaboratorsModule || {};
  const designModule = protocolSection?.designModule || {};
  const designInfo = designModule?.designInfo || {};
  const contactsLocations = protocolSection?.contactsLocationsModule || {};
  const nctId = body?.nctId || trial?.nctId || identification?.nctId;

  return {
    userId: body?.userId,
    nctId,
    title: body?.title || trial?.title || identification?.briefTitle || 'Untitled trial',
    sponsor: body?.sponsor || trial?.sponsor || sponsorModule?.leadSponsor?.name || '',
    phase: body?.phase || trial?.phase || (designModule?.phases || []).join(', '),
    status: body?.status || trial?.status || statusModule?.overallStatus || '',
    enrollment:
      body?.enrollment ?? trial?.enrollment ?? designInfo?.enrollmentInfo?.count ?? null,
    locations: normalizeLocations(
      body?.locations || trial?.locations || contactsLocations?.locations || []
    ),
    lastUpdated: parseDate(body?.lastUpdated || trial?.lastUpdated || statusModule?.lastUpdatePostDateStruct?.date),
    notes: typeof body?.notes === 'string' ? body.notes : '',
    tags: Array.isArray(body?.tags) ? body.tags.map((tag) => String(tag).trim()).filter(Boolean) : [],
    sourceUrl:
      body?.sourceUrl ||
      trial?.sourceUrl ||
      (nctId ? `https://clinicaltrials.gov/study/${encodeURIComponent(nctId)}` : ''),
    rawTrial: trial
  };
}

function normalizeLocations(locations) {
  return locations.map((location) => ({
    facility: location?.facility || location?.facilityName || '',
    city: location?.city || '',
    state: location?.state || location?.stateName || '',
    country: location?.country || ''
  }));
}

function parseDate(value) {
  if (!value) {
    return null;
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export default router;
