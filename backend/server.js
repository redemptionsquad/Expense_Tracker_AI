import express from 'express';
import cors from 'cors';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import helmet from 'helmet';
import apiRoutes from './routes/api.js';
import connectDB, { getClient, getDb } from './config/db.js';
import { requireCsrfHeader } from './middleware/csrf.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '.env') });
dotenv.config();

if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET is not configured. Refusing to start with an insecure fallback secret.');
  process.exit(1);
}

const app = express();
const PORT = Number(process.env.PORT) || 8000;
const HOST = process.env.HOST || '127.0.0.1';
const isProduction = process.env.NODE_ENV === 'production';

app.disable('x-powered-by');

if (process.env.TRUST_PROXY) {
  const value = process.env.TRUST_PROXY;
  app.set('trust proxy', value === 'true' ? 1 : Number(value) || value);
}

// This is a JSON API, so helmet's HTML-oriented CSP is not useful, but its
// other headers (nosniff, frame protection, referrer policy) are.
app.use(helmet({ contentSecurityPolicy: false }));

// Transaction lists and dashboard payloads are large JSON documents; gzip
// keeps them cheap over slow connections.
app.use(compression());

const allowedOrigins = (
  process.env.CORS_ORIGINS || 'http://localhost:3000,http://127.0.0.1:3000'
)
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      // Allow same-origin/server-to-server requests (no Origin header) and
      // only the configured frontend origins.
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'X-Client'],
  })
);

// Body parsing and Cookie parsing middleware
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true, limit: '100kb' }));
app.use(cookieParser());

// Financial data and auth responses must never be cached by browsers or
// intermediary proxies.
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

app.use('/api', requireCsrfHeader);

app.get('/api/health', async (req, res) => {
  try {
    await getDb().command({ ping: 1 });
    res.json({ status: 'ok', uptime: process.uptime() });
  } catch (error) {
    res.status(503).json({ status: 'unavailable' });
  }
});

// Register API routes
app.use('/', apiRoutes);

// 404 Handler
app.use((req, res) => {
  res.status(404).json({ code: 404, error: 'Not Found' });
});

// Global Error Handler
app.use((err, req, res, next) => {
  if (err?.type === 'entity.too.large') {
    return res.status(413).json({ code: 413, error: 'Request body is too large.' });
  }
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ code: 400, error: 'Invalid JSON body.' });
  }
  if (err?.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({ code: 413, error: 'The uploaded statement is too large (15 MB limit).' });
  }
  if (err?.code === 'LIMIT_FILE_COUNT' || err?.code === 'LIMIT_UNEXPECTED_FILE') {
    return res.status(400).json({ code: 400, error: 'Only one statement file can be uploaded at a time.' });
  }

  console.error('Unhandled request error:', err);
  const message = isProduction ? 'Internal Server Error' : err.message || 'Internal Server Error';
  res.status(500).json({ code: 500, error: message });
});

// Connect to Database and start server
await connectDB();

const server = app.listen(PORT, HOST, () => {
  console.log(`Server is running on http://${HOST}:${PORT}`);
});

server.on('error', (error) => {
  console.error('HTTP server failed to start:', error.message);
  process.exit(1);
});

let shuttingDown = false;
const shutdown = (signal) => {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`${signal} received; shutting down gracefully.`);

  const forceExit = setTimeout(() => {
    console.error('Graceful shutdown timed out.');
    process.exit(1);
  }, 10_000);
  forceExit.unref();

  server.close(async (error) => {
    if (error) console.error('HTTP server close failed:', error.message);
    try {
      await getClient().close();
    } catch (closeError) {
      console.error('MongoDB close failed:', closeError.message);
    }
    clearTimeout(forceExit);
    process.exit(error ? 1 : 0);
  });

  // Do not wait for idle keep-alive sockets.
  server.closeIdleConnections?.();
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
