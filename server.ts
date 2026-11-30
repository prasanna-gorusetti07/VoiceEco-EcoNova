import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import {
  createComplaint,
  getComplaintById,
  getDb,
  getStats,
  listComplaints,
  updateComplaintOfficer,
} from './server/db.ts';
import { analyzeWasteImage, isGeminiConfigured } from './server/wasteDetector.ts';
import type {
  ComplaintCategory,
  ComplaintLanguage,
  ComplaintStatus,
  WasteClassification,
} from './src/types.ts';

const VALID_CATEGORIES = new Set<ComplaintCategory>([
  'Illegal Dumping',
  'Overflowing Bins',
  'Plastic Waste',
  'Other',
]);

const VALID_LANGUAGES = new Set<ComplaintLanguage>(['en', 'te', 'hi']);

const VALID_STATUSES = new Set<ComplaintStatus>([
  'Submitted',
  'Assigned',
  'In Progress',
  'Resolved',
]);

const VALID_AI_CLASSES = new Set<WasteClassification | 'NOT_ANALYZED'>([
  'WASTE',
  'CLEAN',
  'UNCERTAIN',
  'NOT_ANALYZED',
]);

async function startServer(): Promise<void> {
  // Initialize SQLite database & seed sample records on boot
  getDb();

  const app = express();
  const port = Number.parseInt(process.env.PORT || '3000', 10);

  app.use(express.json({ limit: '8mb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      storage: 'sqlite',
      aiConfigured: isGeminiConfigured(),
      timestamp: new Date().toISOString(),
    });
  });

  app.post('/api/analyze-waste', async (req, res) => {
    try {
      const imageData = req.body?.imageData;
      if (typeof imageData !== 'string' || imageData.trim().length === 0) {
        res.status(400).json({
          code: 'INVALID_IMAGE',
          error: 'Please upload a valid image before running AI analysis.',
        });
        return;
      }

      const result = await analyzeWasteImage(imageData);
      res.json(result);
    } catch (err) {
      const errorObj = err as Error & { code?: string; status?: number };
      if (errorObj.code === 'AI_NOT_CONFIGURED') {
        res.status(503).json({
          code: 'AI_NOT_CONFIGURED',
          error: errorObj.message,
          classification: 'UNCERTAIN',
          headlineMessage:
            'Unable to determine waste presence. Please upload a clearer image.',
          isRealAI: false,
        });
        return;
      }

      if (errorObj.code === 'AI_TIMEOUT') {
        res.status(504).json({
          code: 'AI_TIMEOUT',
          error: errorObj.message,
          classification: 'UNCERTAIN',
          headlineMessage:
            'Unable to determine waste presence. Please upload a clearer image.',
          isRealAI: false,
        });
        return;
      }

      if (errorObj.code === 'AI_QUOTA_EXCEEDED') {
        res.status(429).json({
          code: 'AI_QUOTA_EXCEEDED',
          error: errorObj.message,
          classification: 'UNCERTAIN',
          headlineMessage:
            'Unable to determine waste presence. Please upload a clearer image.',
          isRealAI: false,
        });
        return;
      }

      if (errorObj.code === 'AI_KEY_INVALID') {
        res.status(503).json({
          code: 'AI_KEY_INVALID',
          error: errorObj.message,
          classification: 'UNCERTAIN',
          headlineMessage:
            'Unable to determine waste presence. Please upload a clearer image.',
          isRealAI: false,
        });
        return;
      }

      const message =
        errorObj.message || 'AI image analysis service encountered an error.';
      res.status(502).json({
        code: 'AI_UPSTREAM_ERROR',
        error: message,
        classification: 'UNCERTAIN',
        headlineMessage:
          'Unable to determine waste presence. Please upload a clearer image.',
        isRealAI: false,
      });
    }
  });

  app.get('/api/complaints', (req, res) => {
    try {
      const status =
        typeof req.query.status === 'string' ? req.query.status : undefined;
      const category =
        typeof req.query.category === 'string' ? req.query.category : undefined;
      const q = typeof req.query.q === 'string' ? req.query.q : undefined;
      const includeDemo = req.query.includeDemo !== 'false';

      const items = listComplaints({ status, category, q, includeDemo });
      res.json({ complaints: items });
    } catch (err) {
      res.status(500).json({
        error:
          err instanceof Error ? err.message : 'Failed to load complaints.',
      });
    }
  });

  app.get('/api/complaints/:id', (req, res) => {
    try {
      const record = getComplaintById(req.params.id);
      if (!record) {
        res.status(404).json({
          error: `No complaint found matching ID "${req.params.id}".`,
        });
        return;
      }
      res.json({ complaint: record });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Lookup failed.',
      });
    }
  });

  app.post('/api/complaints', (req, res) => {
    try {
      const body = req.body ?? {};
      const category = body.category as ComplaintCategory;
      const language = body.language as ComplaintLanguage;
      const description =
        typeof body.description === 'string' ? body.description.trim() : '';
      const locationText =
        typeof body.locationText === 'string' ? body.locationText.trim() : '';

      if (!VALID_CATEGORIES.has(category)) {
        res.status(400).json({ error: 'Invalid complaint category selected.' });
        return;
      }
      if (!VALID_LANGUAGES.has(language)) {
        res.status(400).json({ error: 'Invalid language selected.' });
        return;
      }
      if (description.length < 5 || description.length > 1500) {
        res.status(400).json({
          error: 'Description must be between 5 and 1500 characters.',
        });
        return;
      }
      if (locationText.length < 3 || locationText.length > 300) {
        res.status(400).json({
          error: 'Location must be between 3 and 300 characters.',
        });
        return;
      }

      let latitude: number | null = null;
      let longitude: number | null = null;
      if (
        typeof body.latitude === 'number' &&
        Number.isFinite(body.latitude) &&
        body.latitude >= -90 &&
        body.latitude <= 90 &&
        typeof body.longitude === 'number' &&
        Number.isFinite(body.longitude) &&
        body.longitude >= -180 &&
        body.longitude <= 180
      ) {
        latitude = Number(body.latitude.toFixed(6));
        longitude = Number(body.longitude.toFixed(6));
      }

      let imageData: string | null = null;
      if (typeof body.imageData === 'string' && body.imageData.trim().length > 0) {
        const trimmedImg = body.imageData.trim();
        if (
          !/^data:image\/(?:jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(
            trimmedImg,
          )
        ) {
          res.status(400).json({
            error: 'Uploaded image must be a valid JPEG, PNG, or WebP file.',
          });
          return;
        }
        if (trimmedImg.length > 7_500_000) {
          res.status(400).json({
            error: 'Uploaded image is too large (maximum 5 MB).',
          });
          return;
        }
        imageData = trimmedImg;
      }

      const aiClassification = VALID_AI_CLASSES.has(body.aiClassification)
        ? (body.aiClassification as WasteClassification | 'NOT_ANALYZED')
        : 'NOT_ANALYZED';

      const aiEvidence = Array.isArray(body.aiEvidence)
        ? body.aiEvidence
            .filter((x: unknown): x is string => typeof x === 'string')
            .slice(0, 8)
        : [];

      const aiExplanation =
        typeof body.aiExplanation === 'string'
          ? body.aiExplanation.trim().slice(0, 600)
          : null;

      const aiConfidence =
        body.aiConfidence === 'High' ||
        body.aiConfidence === 'Medium' ||
        body.aiConfidence === 'Low'
          ? body.aiConfidence
          : null;

      const aiIsRealAI = Boolean(body.aiIsRealAI);

      const created = createComplaint({
        category,
        language,
        description,
        locationText,
        latitude,
        longitude,
        imageData,
        aiClassification,
        aiEvidence,
        aiExplanation,
        aiConfidence,
        aiIsRealAI,
      });

      res.status(201).json({ complaint: created });
    } catch (err) {
      res.status(500).json({
        error:
          err instanceof Error ? err.message : 'Failed to save complaint.',
      });
    }
  });

  app.patch('/api/complaints/:id', (req, res) => {
    try {
      const body = req.body ?? {};
      const status = body.status as ComplaintStatus | undefined;

      if (status !== undefined && !VALID_STATUSES.has(status)) {
        res.status(400).json({ error: 'Invalid complaint status.' });
        return;
      }

      const updated = updateComplaintOfficer(req.params.id, {
        status,
        officerNotes:
          typeof body.officerNotes === 'string' ? body.officerNotes : undefined,
        assignedUnit:
          typeof body.assignedUnit === 'string' ? body.assignedUnit : undefined,
      });

      if (!updated) {
        res.status(404).json({ error: 'Complaint record not found.' });
        return;
      }

      res.json({ complaint: updated });
    } catch (err) {
      res.status(500).json({
        error:
          err instanceof Error ? err.message : 'Failed to update complaint.',
      });
    }
  });

  app.get('/api/stats', (_req, res) => {
    try {
      res.json(getStats());
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to load stats.',
      });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build.');
      }
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`VoiceEco server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
