// src/routes/projectInquiry.js
'use strict';

const express = require('express');
const fs      = require('fs');
const path    = require('path');
const router  = express.Router();

const ProjectInquiry = require('../models/ProjectInquiry');
const { validateInquiry } = require('../utils/sanitize');
const { inquiryLimiter }  = require('../middleware/rateLimiter');
const { connectDB, getDbState } = require('../db');
const {
  sendAdminNotification,
  sendClientConfirmation,
} = require('../services/emailService');
const { sendEnquirySms } = require('../services/smsService');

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

    // 3. Persist to database (or local fallback when DB is unavailable)
    let dbState = getDbState();
    if (dbState !== 'connected' && process.env.MONGODB_URI) {
      await connectDB();
      dbState = getDbState();
    }

    const inquiry = new ProjectInquiry(data);
    let useDb = dbState === 'connected';
    let storage = useDb ? 'database' : 'local-file';
    let storageWarning = '';

    if (useDb) {
      try {
        await inquiry.save();
      } catch (err) {
        if (err?.name === 'ValidationError') throw err;
        console.error('[DB] Save failed, falling back to local file:', err.message);
        useDb = false;
        storage = 'local-file';
        storageWarning = 'Saved with local fallback because database was unavailable.';
      }
    }

    if (!useDb) {
      try {
        await inquiry.validate();
        const record          = inquiry.toObject();
        record.createdAt      = inquiry.createdAt || new Date();
        record.updatedAt      = record.createdAt;
        record.storage        = 'local-file';
        if (storageWarning) record.storageWarning = storageWarning;
        appendFallback(record);
      } catch (err) {
        if (err?.name === 'ValidationError') throw err;
        console.error('[API] Local fallback save failed:', err.message);
        return res.status(503).json({
          success: false,
          error: 'Unable to save inquiry right now. Please try again later.',
        });
      }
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

    // 4b. Send SMS acknowledgement (non-blocking — record already accepted)
    let smsSent = false;
    let smsErr = '';
    try {
      await sendEnquirySms(inquiry);
      smsSent = true;
    } catch (err) {
      console.error('[SMS] Client acknowledgement failed:', err.message);
      smsErr = err.message;
    }

    // 5. Update notification status record
    if (adminSent && clientSent) {
      inquiry.emailNotificationStatus = 'SENT';
    } else if (!adminSent && !clientSent) {
      inquiry.emailNotificationStatus = 'FAILED';
      inquiry.emailError = emailErr.trim();
    } else {
      inquiry.emailNotificationStatus = 'PARTIAL';
      inquiry.emailError = emailErr.trim();
    }

    if (!process.env.FAST2SMS_API_KEY) {
      inquiry.smsNotificationStatus = 'SKIPPED';
      inquiry.smsError = 'FAST2SMS_API_KEY not configured';
    } else if (smsSent) {
      inquiry.smsNotificationStatus = 'SENT';
    } else {
      inquiry.smsNotificationStatus = 'FAILED';
      inquiry.smsError = smsErr;
    }

    if (useDb) {
      await inquiry.save();
    } else if (storage !== 'local-file') {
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
      emailStatus: inquiry.emailNotificationStatus,
      smsStatus: inquiry.smsNotificationStatus,
      storage,
      ...(storageWarning ? { warning: storageWarning } : {}),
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
