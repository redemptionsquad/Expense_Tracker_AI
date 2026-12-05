import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import apiRoutes from './routes/api.js';
import connectDB from './config/db.js';
import { categorizerEvents } from './utils/categorizer.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '.env') });
dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// CORS Middleware
app.use(cors({
  origin: 'http://localhost:3000',
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// Body parsing and Cookie parsing middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Register API routes
app.use('/', apiRoutes);

// 404 Handler
app.use((req, res) => {
  res.status(404).json({ error: 'Not Found' });
});

// Global Error Handler
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: err.message || 'Internal Server Error' });
});

// Setup listeners for categorizer events
categorizerEvents.on('categorization_started', (data) => {
  console.log(`[Event] Started AI categorization for ${data.count} transactions.`);
});

categorizerEvents.on('categorization_complete', (data) => {
  console.log(`[Event] Successfully categorized ${data.count} transactions via AI.`);
});

categorizerEvents.on('category_cache_updated', (data) => {
  console.log(`[Event] Cache updated! Description "${data.description}" mapped to "${data.category}".`);
});

// Connect to Database and start server
await connectDB();

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
