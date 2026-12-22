import mongoose from 'mongoose';
import { config } from '../config/env.js';
import { MemoryStore } from './memoryStore.js';
import { MongoStore } from './mongoStore.js';
import type { DataStore } from './types.js';

let store: DataStore | null = null;

export async function initDataStore(): Promise<DataStore> {
  if (store) return store;

  if (!config.mongoUri) {
    if (!config.allowMemoryDb) {
      throw new Error(
        'MONGODB_URI is not configured. Add it to server/.env or enable the development memory store.',
      );
    }
    console.warn(
      '[database] MONGODB_URI is not configured. Using the development-only in-memory store; data will not persist after restart.',
    );
    store = new MemoryStore();
    return store;
  }

  try {
    await mongoose.connect(config.mongoUri, {
      serverSelectionTimeoutMS: 6000,
      connectTimeoutMS: 8000,
    });
    store = new MongoStore();
    console.log('[database] Connected to MongoDB.');
    return store;
  } catch (error) {
    await mongoose.disconnect().catch(() => undefined);
    if (!config.allowMemoryDb) {
      throw new Error(
        `Could not connect to MongoDB. ${config.isProduction ? 'Refusing to start in production.' : 'Set ALLOW_MEMORY_DB=true only for local development.'}`,
      );
    }
    const message = error instanceof Error ? error.message : String(error);
    console.warn(
      `[database] MongoDB unavailable (${message}). Falling back to the development-only in-memory store. Data will not persist after restart.`,
    );
    store = new MemoryStore();
    return store;
  }
}

export function getStore(): DataStore {
  if (!store) {
    throw new Error('Data store has not been initialised.');
  }
  return store;
}

export async function closeDataStore(): Promise<void> {
  if (!store) return;
  await store.close();
  store = null;
}
