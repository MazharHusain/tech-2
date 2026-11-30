// src/middleware/rateLimiter.js
'use strict';

const rateLimit = require('express-rate-limit');

/**
 * Strict rate limiter for the project-inquiry endpoint.
 * 5 submissions per IP per 15 minutes.
 *
 * We use the default keyGenerator (req.ip) which express-rate-limit
 * handles correctly for both IPv4 and IPv6. When behind a trusted proxy
 * (Railway, Vercel, etc.) set `app.set('trust proxy', 1)` in app.js so
 * req.ip resolves to the real client IP from X-Forwarded-For.
 */
const inquiryLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: 'Too many requests. Please wait 15 minutes before trying again.',
  },
});

module.exports = { inquiryLimiter };
