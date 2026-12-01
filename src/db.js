// src/db.js
'use strict';

const mongoose = require('mongoose');

let connected = false;
let dbState   = 'unconfigured'; // 'unconfigured' | 'connected' | 'failed'
let connectPromise = null;

async function connectDB() {
  if (mongoose.connection.readyState === 1) {
    connected = true;
    dbState = 'connected';
    return;
  }
  if (connectPromise) return connectPromise;

  const uri = process.env.MONGODB_URI;
  if (!uri) {
    dbState = 'unconfigured';
    console.warn('[DB] MONGODB_URI not set — running with local file fallback.');
    return;
  }

  connectPromise = (async () => {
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
        connected = false;
      });

      mongoose.connection.on('disconnected', () => {
        console.warn('[DB] MongoDB disconnected.');
        connected = false;
        if (dbState === 'connected') dbState = 'failed';
      });

      mongoose.connection.on('reconnected', () => {
        console.log('[DB] MongoDB reconnected.');
        connected = true;
        dbState   = 'connected';
      });
    } catch (err) {
      dbState = 'failed';
      connected = false;
      console.error('[DB] Failed to connect to MongoDB:', err.message);
      // Don't crash the server — route can fall back to local file storage.
    } finally {
      connectPromise = null;
    }
  })();

  return connectPromise;
}

function getDbState() {
  if (mongoose.connection.readyState === 1) return 'connected';
  return dbState;
}

module.exports = { connectDB, getDbState };
