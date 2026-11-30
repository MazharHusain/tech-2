'use strict';

require('dotenv').config();

const path    = require('path');
const express = require('express');
const cors    = require('cors');

const { connectDB }      = require('./src/db');
const projectInquiryRoute = require('./src/routes/projectInquiry');

const app       = express();
const PORT      = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');

// Trust one level of reverse proxy (Railway, Vercel, Nginx) so
// req.ip resolves to the real client IP from X-Forwarded-For.
app.set('trust proxy', 1);

// ── CORS ────────────────────────────────────────────────────────────────
const allowedOrigins = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, cb) => {
      // Allow same-origin requests (no Origin header) and listed origins
      if (!origin || allowedOrigins.includes(origin) || allowedOrigins.includes('*')) {
        return cb(null, true);
      }
      return cb(new Error(`CORS: origin ${origin} not allowed`));
    },
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

// ── Body Parsing ─────────────────────────────────────────────────────────
app.use(express.json({ limit: '64kb' }));
app.use(express.urlencoded({ extended: false, limit: '64kb' }));

// ── Static files ─────────────────────────────────────────────────────────
app.use(express.static(PUBLIC_DIR));

// ── API Routes ───────────────────────────────────────────────────────────
app.use('/api', async (_req, _res, next) => {
  await connectDB();
  next();
});
app.use('/api/project-inquiries', projectInquiryRoute);

// ── Frontend page routes ──────────────────────────────────────────────────
app.get('/', (_req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
});

app.get('/projects', (_req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, 'project.html'));
});

app.get('/start-project', (_req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, 'start-project.html'));
});

// ── 404 fallback ─────────────────────────────────────────────────────────
app.use((_req, res) => {
  res.status(404).sendFile(path.join(PUBLIC_DIR, 'index.html'));
});

// ── Global error handler ──────────────────────────────────────────────────
app.use((err, _req, res, _next) => {
  console.error('[APP] Unhandled error:', err.message);
  res.status(500).json({ success: false, error: 'Internal server error.' });
});

// ── Boot ──────────────────────────────────────────────────────────────────
if (require.main === module) {
  (async () => {
    await connectDB();
    app.listen(PORT, () => {
      console.log(`[Indus] Server running → http://localhost:${PORT}`);
    });
  })();
}

module.exports = app;
