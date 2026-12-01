// src/models/ProjectInquiry.js
'use strict';

const mongoose = require('mongoose');

const PROJECT_CATEGORIES = [
  'Website Development',
  'AI & Machine Learning',
  'AI-Powered Applications',
  'Mobile App Development',
  'Custom Software Development',
  'AI Automation',
  'UI/UX Design',
  'Other',
];

const SERVICES = [
  'Web Development',
  'Frontend Development',
  'Backend Development',
  'Full-Stack Development',
  'AI/ML Development',
  'API Integration',
  'UI/UX Design',
  'Software Consulting',
  'Other',
];

const BUDGETS = [
  'Under ₹25,000',
  '₹25,000 – ₹50,000',
  '₹50,000 – ₹1,00,000',
  '₹1,00,000 – ₹5,00,000',
  'Above ₹5,00,000',
  'Not Decided Yet',
];

const TIMELINES = [
  'Immediately',
  'Within 1 Month',
  '1–3 Months',
  '3–6 Months',
  'Flexible',
];

const INQUIRY_STATUS = ['NEW', 'IN_REVIEW', 'CONTACTED', 'CLOSED'];
const EMAIL_STATUS   = ['PENDING', 'SENT', 'FAILED', 'PARTIAL'];
const SMS_STATUS     = ['PENDING', 'SENT', 'FAILED', 'SKIPPED'];

const projectInquirySchema = new mongoose.Schema(
  {
    // ── Client Information ──────────────────────────────────────
    fullName:    { type: String, required: true, trim: true, maxlength: 120 },
    email:       { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
    phone:       { type: String, trim: true, maxlength: 30, default: '' },
    company:     { type: String, trim: true, maxlength: 120, default: '' },
    clientWebsite: { type: String, trim: true, maxlength: 500, default: '' },

    // ── Project Categories (multi-select) ───────────────────────
    projectCategories: {
      type: [{ type: String, enum: PROJECT_CATEGORIES }],
      validate: { validator: (arr) => arr.length > 0, message: 'Select at least one category.' },
    },

    // ── Project Requirements ────────────────────────────────────
    projectName:        { type: String, trim: true, maxlength: 200, default: '' },
    projectIdea:        { type: String, trim: true, maxlength: 3000, default: '' },
    problemDescription: { type: String, trim: true, maxlength: 3000, default: '' },
    projectDescription: { type: String, trim: true, maxlength: 5000, default: '' },
    requiredFeatures:   { type: String, trim: true, maxlength: 3000, default: '' },
    referenceUrl:       { type: String, trim: true, maxlength: 500, default: '' },

    // ── Services Required (multi-select) ────────────────────────
    servicesRequired: {
      type: [{ type: String, enum: SERVICES }],
      validate: { validator: (arr) => arr.length > 0, message: 'Select at least one service.' },
    },

    // ── Budget & Timeline ───────────────────────────────────────
    estimatedBudget:  { type: String, enum: BUDGETS, required: true },
    projectTimeline:  { type: String, enum: TIMELINES, required: true },

    // ── Meta ────────────────────────────────────────────────────
    inquiryStatus:         { type: String, enum: INQUIRY_STATUS, default: 'NEW' },
    emailNotificationStatus: { type: String, enum: EMAIL_STATUS, default: 'PENDING' },
    emailError:            { type: String, default: '' },
    smsNotificationStatus: { type: String, enum: SMS_STATUS, default: 'PENDING' },
    smsError:              { type: String, default: '' },
    submissionIp:          { type: String, default: '' },
  },
  {
    timestamps: true, // createdAt + updatedAt
    collection: 'project_inquiries',
  }
);

// Index for quick lookups
projectInquirySchema.index({ email: 1 });
projectInquirySchema.index({ createdAt: -1 });
projectInquirySchema.index({ inquiryStatus: 1 });

module.exports = mongoose.model('ProjectInquiry', projectInquirySchema);
module.exports.PROJECT_CATEGORIES = PROJECT_CATEGORIES;
module.exports.SERVICES = SERVICES;
module.exports.BUDGETS  = BUDGETS;
module.exports.TIMELINES = TIMELINES;
