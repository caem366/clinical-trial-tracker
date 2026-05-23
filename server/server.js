import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import { connectMongoDB } from './config/db.js';
import savedTrialRoutes from './routes/savedTrials.js';
import trialSnapshotRoutes from './routes/trialSnapshots.js';

dotenv.config();

const app = express();
const port = process.env.PORT || 5000;

app.use(
  cors({
    origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173'
  })
);
app.use(express.json({ limit: '2mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.use('/api/saved-trials', savedTrialRoutes);
app.use('/api/trial-snapshots', trialSnapshotRoutes);

app.use((req, res) => {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
});

app.use((error, _req, res, _next) => {
  console.error(error);

  if (error?.name === 'ValidationError') {
    return res.status(400).json({ error: error.message });
  }

  if (error?.code === 11000) {
    return res.status(409).json({ error: 'Saved trial already exists for this user' });
  }

  return res.status(500).json({ error: 'Internal server error' });
});

connectMongoDB()
  .then(() => {
    app.listen(port, () => {
      console.log(`API server listening on http://localhost:${port}`);
    });
  })
  .catch((error) => {
    console.error('MongoDB connection failed', error);
    process.exit(1);
  });
