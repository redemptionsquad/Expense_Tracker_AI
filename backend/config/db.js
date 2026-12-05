import { MongoClient } from 'mongodb';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '..', '.env') });
dotenv.config();

let db;

const connectDB = async () => {
  try {
    const uri = process.env.MONGODB_URI;
    if (!uri) {
      throw new Error('MONGODB_URI is not set. Add it to backend/.env');
    }

    const client = new MongoClient(uri);
    await client.connect();
    
    // Set the specific database
    db = client.db('expense_analyzer');
    console.log('Connected to raw MongoDB database');

    // Create indexes (like unique email)
    await db.collection('users').createIndex({ email: 1 }, { unique: true });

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

export default connectDB;
