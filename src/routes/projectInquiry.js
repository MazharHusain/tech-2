// src/routes/projectInquiry.js
'use strict';

const express = require('express');
const fs      = require('fs');
const path    = require('path');
const router  = express.Router();

const ProjectInquiry = require('../models/ProjectInquiry');
const { validateInquiry } = require('../utils/sanitize');
const { inquiryLimiter }  = require('../middleware/rateLimiter');
const { getDbState }      = require('../db');
const {
  sendAdminNotification,
  sendClientConfirmation,
} = require('../services/emailService');

const FALLBACK_FILE = path.join(__dirname, '..', '..', 'data', 'project-inquiries.jsonl');

function appendFallback(record) {
  fs.mkdirSync(path.dirname(FALLBACK_FILE), { recursive: true });
  fs.appendFileSync(FALLBACK_FILE, `${JSON.stringify(record)}\n`, 'utf8');
}

// POST /api/project-inquiries
router.post('/', inquiryLimiter, async (req, res) => {
  try {
    // 1. Validate & sanitize
    const { errors, data } = validateInquiry(req.body);
    if (errors.length > 0) {
      return res.status(422).json({ success: false, errors });
    }

    // 2. Attach submission meta
    data.submissionIp = (
      req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.ip || ''
    ).substring(0, 45);

    // 3. Persist to database (or local fallback when no DB is configured)
    const dbState = getDbState();
    if (dbState === 'failed') {
      return res.status(503).json({
        success: false,
        error: 'Database unavailable. Please try again later.',
      });
    }
    const useDb   = dbState === 'connected';
    const inquiry = new ProjectInquiry(data);

    if (useDb) {
      await inquiry.save();
    } else {
      // Still enforce schema enums/limits before accepting a fallback record.
      await inquiry.validate();
    }

    // 4. Send email notifications (non-blocking — record already accepted)
    let adminSent  = false;
    let clientSent = false;
    let emailErr   = '';

    try {
      await sendAdminNotification(inquiry);
      adminSent = true;
    } catch (err) {
      console.error('[EMAIL] Admin notification failed:', err.message);
      emailErr += `Admin: ${err.message}; `;
    }

    try {
      await sendClientConfirmation(inquiry);
      clientSent = true;
    } catch (err) {
      console.error('[EMAIL] Client confirmation failed:', err.message);
      emailErr += `Client: ${err.message}; `;
    }

    // 5. Update email status record
    if (adminSent && clientSent) {
      inquiry.emailNotificationStatus = 'SENT';
    } else if (!adminSent && !clientSent) {
      inquiry.emailNotificationStatus = 'FAILED';
      inquiry.emailError = emailErr.trim();
    } else {
      inquiry.emailNotificationStatus = 'PARTIAL';
      inquiry.emailError = emailErr.trim();
    }

    if (useDb) {
      await inquiry.save();
    } else {
      const record          = inquiry.toObject();
      record.createdAt      = inquiry.createdAt || new Date();
      record.updatedAt      = record.createdAt;
      record.storage        = 'local-file';
      appendFallback(record);
    }

    // 6. Respond
    return res.status(201).json({
      success: true,
      message: 'Project inquiry received. We will contact you shortly.',
      inquiryId: inquiry._id,
      emailStatus: inquiry.emailNotificationStatus,
      storage: useDb ? 'database' : 'local-file',
    });
  } catch (err) {
    console.error('[API] /project-inquiries error:', err);

    // Mongoose validation errors
    if (err.name === 'ValidationError') {
      const msgs = Object.values(err.errors).map((e) => e.message);
      return res.status(422).json({ success: false, errors: msgs });
    }

    return res.status(500).json({
      success: false,
      error: 'An internal error occurred. Please try again later.',
    });
  }
});

// GET /api/project-inquiries/health — simple health check
router.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    db: getDbState(),
    timestamp: new Date().toISOString(),
  });
});

module.exports = router;
