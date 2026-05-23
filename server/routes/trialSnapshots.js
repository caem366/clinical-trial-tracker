import express from 'express';
import TrialSnapshot from '../models/TrialSnapshot.js';

const router = express.Router();

router.post('/', async (req, res, next) => {
  try {
    const { userId, nctId, snapshot } = req.body;

    if (!userId || !nctId || !snapshot) {
      return res.status(400).json({ error: 'userId, nctId, and snapshot are required' });
    }

    const trialSnapshot = await TrialSnapshot.create({
      userId,
      nctId,
      snapshot,
      status: req.body?.status || snapshot?.protocolSection?.statusModule?.overallStatus || '',
      enrollment:
        req.body?.enrollment ??
        snapshot?.protocolSection?.designModule?.designInfo?.enrollmentInfo?.count ??
        null,
      lastUpdated: parseDate(
        req.body?.lastUpdated || snapshot?.protocolSection?.statusModule?.lastUpdatePostDateStruct?.date
      )
    });

    return res.status(201).json({ trialSnapshot });
  } catch (error) {
    return next(error);
  }
});

function parseDate(value) {
  if (!value) {
    return null;
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export default router;
