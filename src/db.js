// src/db.js
'use strict';

const mongoose = require('mongoose');

let connected = false;
let dbState   = 'unconfigured'; // 'unconfigured' | 'connected' | 'failed'

async function connectDB() {
  if (connected) return;

  const uri = process.env.MONGODB_URI;
  if (!uri) {
    dbState = 'unconfigured';
    console.warn('[DB] MONGODB_URI not set — running with local file fallback.');
    return;
  }

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 8000,
      socketTimeoutMS: 45000,
    });
    connected = true;
    dbState   = 'connected';
    console.log('[DB] MongoDB connected successfully.');

    mongoose.connection.on('error', (err) => {
      console.error('[DB] Connection error:', err.message);
      dbState = 'failed';
    });

    mongoose.connection.on('disconnected', () => {
      console.warn('[DB] MongoDB disconnected. Attempting reconnect...');
      connected = false;
      dbState   = 'failed';
    });

    mongoose.connection.on('reconnected', () => {
      console.log('[DB] MongoDB reconnected.');
      connected = true;
      dbState   = 'connected';
    });
  } catch (err) {
    dbState = 'failed';
    console.error('[DB] Failed to connect to MongoDB:', err.message);
    // Don't crash the server — let the API return a clear 503 instead of a 500.
  }
}

function getDbState() {
  if (mongoose.connection.readyState === 1) return 'connected';
  return dbState;
}

module.exports = { connectDB, getDbState };
