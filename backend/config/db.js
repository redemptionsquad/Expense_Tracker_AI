import { MongoClient } from 'mongodb';

let client;
let db;

const connectDB = async () => {
  try {
    client = new MongoClient(process.env.MONGODB_URI);
    await client.connect();

    // Set the specific database
    db = client.db(process.env.MONGODB_DB || 'expense_analyzer');
    console.log('Connected to raw MongoDB database');

    // Create indexes (like unique email)
    await db.collection('users').createIndex({ email: 1 }, { unique: true });

    // Ledger and dashboard queries are always scoped by user and sorted by date.
    // Every ledger read filters by user and sorts by date; this is the only
    // compound index those queries can use (category grouping happens in the
    // aggregation, after which an index cannot help), so a second index would
    // only slow writes.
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
