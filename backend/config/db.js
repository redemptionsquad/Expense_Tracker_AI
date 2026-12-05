import { MongoClient } from 'mongodb';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '..', '.env') });
dotenv.config();

let client;
let db;

const connectDB = async () => {
  try {
    const uri = process.env.MONGODB_URI;
    if (!uri) {
      throw new Error('MONGODB_URI is not set. Add it to backend/.env');
    }

    client = new MongoClient(uri, {
      maxPoolSize: Number(process.env.MONGODB_MAX_POOL_SIZE) || 20,
      minPoolSize: Number(process.env.MONGODB_MIN_POOL_SIZE) || 0,
      serverSelectionTimeoutMS: Number(process.env.MONGODB_SERVER_SELECTION_TIMEOUT_MS) || 10_000,
    });
    await client.connect();

    db = client.db(process.env.MONGODB_DB || 'expense_analyzer');
    console.log(`Connected to MongoDB database "${db.databaseName}"`);

    await db.collection('users').createIndex({ email: 1 }, { unique: true });

    // Ledger and dashboard queries are always scoped by user and sorted by date.
    await db.collection('transactions').createIndex({ user: 1, date: -1 });

    // Per-user description -> category corrections (replaces the shared JSON cache).
    await db.collection('category_corrections').createIndex(
      { user: 1, description: 1 },
      { unique: true }
    );
    await db.collection('category_corrections').createIndex({ user: 1, updatedAt: -1 });
  } catch (error) {
    console.error(`Error connecting to MongoDB: ${error.message}`);
    process.exit(1);
  }
};

export const getDb = () => {
  if (!db) {
    throw new Error('Database not initialized');
  }
  return db;
};

export const getClient = () => {
  if (!client) {
    throw new Error('Database client not initialized');
  }
  return client;
};

export default connectDB;
