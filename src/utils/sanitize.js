// src/utils/sanitize.js
'use strict';

const validator = require('validator');

/**
 * Strip HTML tags and control characters, then trim.
 * We deliberately do NOT use validator.escape() here because that
 * HTML-encodes &, <, >, etc. which breaks enum comparisons like
 * "AI & Machine Learning". Instead we strip tags and normalize whitespace.
 */
function cleanStr(val, maxLen = 5000) {
  if (typeof val !== 'string') return '';
  // Strip HTML tags
  const stripped = val.replace(/<[^>]*>/g, '');
  // Remove null bytes and other control chars (except newlines/tabs)
  const safe = stripped.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
  return safe.trim().substring(0, maxLen);
}

/**
 * Validate and sanitize a full project-inquiry payload.
 * Returns { errors: string[], data: object }
 */
function validateInquiry(body) {
  const errors = [];
  const data   = {};

  // ── Client Information ───────────────────────────────────────
  data.fullName = cleanStr(body.fullName, 120);
  if (!data.fullName) errors.push('Full name is required.');

  data.email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (!data.email) {
    errors.push('Email address is required.');
  } else if (!validator.isEmail(data.email)) {
    errors.push('Please enter a valid email address.');
  }

  const rawPhone = cleanStr(body.phone, 30);
  const phoneDigits = rawPhone.replace(/\D/g, '');
  data.phone = phoneDigits.length > 10 ? phoneDigits.slice(-10) : phoneDigits;
  if (!/^[6-9]\d{9}$/.test(data.phone)) {
    errors.push('Please enter a valid 10-digit Indian mobile number.');
  }

  data.company       = cleanStr(body.company, 120);
  data.clientWebsite = cleanStr(body.clientWebsite, 500);

  // ── Project Categories ───────────────────────────────────────
  const cats = Array.isArray(body.projectCategories) ? body.projectCategories : [];
  data.projectCategories = cats.map((c) => cleanStr(c, 80)).filter(Boolean);
  if (data.projectCategories.length === 0) {
    errors.push('Please select at least one project category.');
  }

  // ── Project Requirements ─────────────────────────────────────
  data.projectName        = cleanStr(body.projectName,        200);
  data.projectIdea        = cleanStr(body.projectIdea,        3000);
  data.problemDescription = cleanStr(body.problemDescription, 3000);
  data.projectDescription = cleanStr(body.projectDescription, 5000);
  data.requiredFeatures   = cleanStr(body.requiredFeatures,   3000);
  data.referenceUrl       = cleanStr(body.referenceUrl,       500);

  // ── Services Required ────────────────────────────────────────
  const svcs = Array.isArray(body.servicesRequired) ? body.servicesRequired : [];
  data.servicesRequired = svcs.map((s) => cleanStr(s, 80)).filter(Boolean);
  if (data.servicesRequired.length === 0) {
    errors.push('Please select at least one required service.');
  }

  // ── Budget ───────────────────────────────────────────────────
  data.estimatedBudget = cleanStr(body.estimatedBudget, 80);
  if (!data.estimatedBudget) errors.push('Please select an estimated budget.');

  // ── Timeline ─────────────────────────────────────────────────
  data.projectTimeline = cleanStr(body.projectTimeline, 60);
  if (!data.projectTimeline) errors.push('Please select a project timeline.');

  return { errors, data };
}

module.exports = { validateInquiry };
