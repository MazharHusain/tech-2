// src/services/smsService.js
'use strict';

const SMS_API_URL = process.env.FAST2SMS_API_URL || 'https://www.fast2sms.com/dev/bulkV2';

function normalizeNumber(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  const number = digits.length > 10 ? digits.slice(-10) : digits;
  if (!/^[6-9]\d{9}$/.test(number)) throw new Error('Invalid Indian mobile number');
  return number;
}

function buildMessage(inquiry) {
  const name = String(inquiry.fullName || '').trim().split(/\s+/)[0] || 'there';
  return `Hi ${name}, Indus Technologies received your project enquiry. Our team will contact you soon.`;
}

async function sendEnquirySms(inquiry) {
  const key = process.env.FAST2SMS_API_KEY;
  if (!key) throw new Error('FAST2SMS_API_KEY env var not set');

  const numbers = normalizeNumber(inquiry.phone);
  const templateId = process.env.FAST2SMS_TEMPLATE_ID;
  const body = templateId
    ? {
        route: 'dlt',
        sender_id: process.env.FAST2SMS_SENDER_ID,
        message_id: templateId,
        variables_values: process.env.FAST2SMS_TEMPLATE_VARIABLES || '',
        numbers,
      }
    : {
        route: 'q',
        message: buildMessage(inquiry),
        numbers,
        flash: 0,
      };

  const res = await fetch(SMS_API_URL, {
    method: 'POST',
    headers: {
      authorization: key,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.return === false) {
    const detail = Array.isArray(json.message) ? json.message.join(', ') : json.message;
    throw new Error(`Fast2SMS: ${detail || res.status}`);
  }
}

module.exports = { sendEnquirySms, normalizeNumber };
