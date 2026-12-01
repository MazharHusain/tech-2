// src/services/emailService.js
'use strict';

const nodemailer = require('nodemailer');

// ── Create transporter lazily so missing env-vars don't crash on boot ──
let _transporter = null;

function getTransporter() {
  if (_transporter) return _transporter;

  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const port = parseInt(process.env.SMTP_PORT || '587', 10);
  const secure = process.env.SMTP_SECURE !== undefined
    ? process.env.SMTP_SECURE === 'true'
    : port === 465;

  _transporter = nodemailer.createTransport({
    host:   process.env.SMTP_HOST || 'smtp.gmail.com',
    port,
    secure,
    ...(user && pass ? { auth: { user, pass } } : {}),
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });

  return _transporter;
}

// HTTPS delivery avoids SMTP egress blocks on Railway/Vercel.
async function sendViaResend(to, subject, html) {
  const key  = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!from) throw new Error('EMAIL_FROM env var not set (required with RESEND_API_KEY)');

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ from, to, subject, html }),
    signal: AbortSignal.timeout(15000),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Resend: ${body.message || body.error || res.status}`);
}

async function deliver(to, subject, html) {
  if (process.env.RESEND_API_KEY) {
    await sendViaResend(to, subject, html);
    return;
  }
  await getTransporter().sendMail({
    from: process.env.EMAIL_FROM || `"Indus Technologies" <${process.env.SMTP_USER}>`,
    to,
    subject,
    html,
  });
}

// ── Helpers ──────────────────────────────────────────────────────────────
function formatDate(d) {
  return new Date(d).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit', month: 'long', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

function row(label, value) {
  if (!value) return '';
  return `<tr>
    <td style="padding:8px 12px;font-weight:600;color:#8e8e95;font-family:monospace;font-size:12px;white-space:nowrap;vertical-align:top;border-bottom:1px solid #232326;">${label}</td>
    <td style="padding:8px 12px;color:#f4f3f0;font-family:monospace;font-size:12px;border-bottom:1px solid #232326;">${value}</td>
  </tr>`;
}

// ── Admin email ──────────────────────────────────────────────────────────
function buildAdminHtml(inquiry) {
  const cats  = (inquiry.projectCategories || []).join(', ') || '—';
  const svcs  = (inquiry.servicesRequired  || []).join(', ') || '—';

  return `<!DOCTYPE html><html><head><meta charset="utf-8"></head>
<body style="margin:0;padding:0;background:#141414;font-family:monospace;">
  <table cellpadding="0" cellspacing="0" border="0" width="100%" style="background:#141414;padding:32px 0;">
    <tr><td align="center">
      <table cellpadding="0" cellspacing="0" border="0" width="620" style="background:#1c1c1e;border:1px solid rgba(255,255,255,0.11);border-radius:16px;overflow:hidden;">
        <tr>
          <td style="background:#fb3732;padding:20px 32px;">
            <p style="margin:0;color:#fff;font-size:11px;letter-spacing:0.2em;text-transform:uppercase;"><img src="https://tech-2-production.up.railway.app/assets/indus-new-logo.png" width="33" height="28" alt="Indus Technologies" style="height:28px;width:auto;display:inline-block;vertical-align:middle;margin-right:10px;">Indus Technologies</p>
            <h1 style="margin:8px 0 0;color:#fff;font-family:'Archivo',sans-serif;font-size:22px;font-weight:800;letter-spacing:-0.02em;">New Project Inquiry</h1>
          </td>
        </tr>
        <tr>
          <td style="padding:28px 32px 8px;">
            <p style="margin:0 0 20px;color:#8e8e95;font-size:12px;line-height:1.6;">
              A new project inquiry has been submitted through the Indus website. Review the details below.
            </p>
            <table cellpadding="0" cellspacing="0" border="0" width="100%" style="border:1px solid #232326;border-radius:10px;overflow:hidden;">
              ${row('Submission Date',    formatDate(inquiry.createdAt || new Date()))}
              ${row('Full Name',          inquiry.fullName)}
              ${row('Email',             inquiry.email)}
              ${row('Phone',             inquiry.phone || '—')}
              ${row('Company',           inquiry.company || '—')}
              ${row('Client Website',    inquiry.clientWebsite || '—')}
              ${row('Project Categories', cats)}
              ${row('Project Name',       inquiry.projectName || '—')}
              ${row('Project Idea',       inquiry.projectIdea || '—')}
              ${row('Problem',           inquiry.problemDescription || '—')}
              ${row('Description',       inquiry.projectDescription || '—')}
              ${row('Features Needed',   inquiry.requiredFeatures || '—')}
              ${row('Reference URL',     inquiry.referenceUrl || '—')}
              ${row('Services Required', svcs)}
              ${row('Budget',            inquiry.estimatedBudget)}
              ${row('Timeline',          inquiry.projectTimeline)}
            </table>
          </td>
        </tr>
        <tr>
          <td style="padding:24px 32px 32px;">
            <p style="margin:0;color:#5c5c63;font-size:11px;letter-spacing:0.08em;">© 2026 Indus Technologies · Lucknow, U.P., India</p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body></html>`;
}

// ── Client confirmation email ────────────────────────────────────────────
function buildClientHtml(inquiry) {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"></head>
<body style="margin:0;padding:0;background:#141414;font-family:monospace;">
  <table cellpadding="0" cellspacing="0" border="0" width="100%" style="background:#141414;padding:32px 0;">
    <tr><td align="center">
      <table cellpadding="0" cellspacing="0" border="0" width="580" style="background:#1c1c1e;border:1px solid rgba(255,255,255,0.11);border-radius:16px;overflow:hidden;">
        <tr>
          <td style="background:#0d0d0d;padding:24px 36px;border-bottom:1px solid #232326;">
            <p style="margin:0;color:#FFFFFF;font-size:11px;letter-spacing:0.22em;text-transform:uppercase;font-weight:600;"><img src="https://tech-2-production.up.railway.app/assets/indus-new-logo.png" width="33" height="28" alt="Indus Technologies" style="height:28px;width:auto;display:inline-block;vertical-align:middle;margin-right:10px;">Indus Technologies</p>
          </td>
        </tr>
        <tr>
          <td style="padding:40px 36px 24px;">
            <h1 style="margin:0 0 8px;color:#f4f3f0;font-family:'Archivo',sans-serif;font-size:26px;font-weight:800;letter-spacing:-0.02em;line-height:1.1;">
              We got your<br>project inquiry!
            </h1>
            <p style="margin:20px 0 0;color:#8e8e95;font-size:13px;line-height:1.75;">
              Hi <strong style="color:#f4f3f0;">${inquiry.fullName}</strong>,
            </p>
            <p style="margin:16px 0 0;color:#8e8e95;font-size:13px;line-height:1.75;">
              Thank you for reaching out to Indus. We have successfully received your project inquiry.
              Our team will review your requirements and get in touch with you to discuss the next steps.
            </p>
            <p style="margin:16px 0 0;color:#8e8e95;font-size:13px;line-height:1.75;">
              We're excited to explore the possibilities of working together.
            </p>
          </td>
        </tr>
        <tr>
          <td style="padding:0 36px 32px;">
            <p style="margin:0;color:#8e8e95;font-size:12px;line-height:1.6;">
              Best Regards,<br>
              <strong style="color:#f4f3f0;">Team Indus</strong>
            </p>
          </td>
        </tr>
        <tr>
          <td style="padding:20px 36px;border-top:1px solid #232326;">
            <p style="margin:0;color:#5c5c63;font-size:11px;">© 2026 Indus Technologies · Lucknow, U.P., India</p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body></html>`;
}

// ── Public API ───────────────────────────────────────────────────────────
async function sendAdminNotification(inquiry) {
  const to = process.env.ADMIN_EMAIL;
  if (!to) throw new Error('ADMIN_EMAIL env var not set');

  await deliver(to, 'New Project Inquiry – Indus', buildAdminHtml(inquiry));
}

async function sendClientConfirmation(inquiry) {
  await deliver(inquiry.email, 'We Received Your Project Inquiry – Indus', buildClientHtml(inquiry));
}

module.exports = { sendAdminNotification, sendClientConfirmation };
