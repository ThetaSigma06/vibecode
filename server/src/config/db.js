import mongoose from 'mongoose';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function getFallbackStorePath() {
  if (process.env.PULSEFEED_DATA_DIR) {
    return path.join(process.env.PULSEFEED_DATA_DIR, 'user-states.json');
  }
  return path.resolve(__dirname, '../../data/user-states.json');
}

let usingMongo = false;

export async function connectDatabase() {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/pulsefeed_news';
  const fallbackPath = getFallbackStorePath();

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 2000,
    });
    usingMongo = true;
    console.log(`[DB] Connected to MongoDB at ${uri}`);
  } catch (err) {
    usingMongo = false;
    console.warn(`[DB] MongoDB unavailable (${err.message}). Using persistent local JSON store at ${fallbackPath}`);
    await ensureFallbackStore();
  }

  return usingMongo;
}

export function isMongoConnected() {
  return usingMongo && mongoose.connection.readyState === 1;
}

async function ensureFallbackStore() {
  const fallbackPath = getFallbackStorePath();
  await fs.mkdir(path.dirname(fallbackPath), { recursive: true });
  try {
    await fs.access(fallbackPath);
  } catch {
    await fs.writeFile(fallbackPath, JSON.stringify({ records: [] }, null, 2), 'utf8');
  }
}

export async function readFallbackRecords() {
  await ensureFallbackStore();
  const raw = await fs.readFile(getFallbackStorePath(), 'utf8');
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed.records) ? parsed.records : [];
  } catch {
    return [];
  }
}

export async function writeFallbackRecords(records) {
  await ensureFallbackStore();
  await fs.writeFile(getFallbackStorePath(), JSON.stringify({ records }, null, 2), 'utf8');
}
