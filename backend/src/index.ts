import express, { Express, Request, Response, NextFunction } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import './lib/firebase.js'; // Initialize Firebase Admin
import { uploadFileToStorage } from './lib/storage.js';
import geminiRoutes from './routes/geminiRoutes.js';
import jobRoutes from './routes/jobRoutes.js';
import paymentRoutes from './routes/paymentRoutes.js';
import profileRoutes from './routes/profileRoutes.js';
import feedRoutes from './routes/feedRoutes.js';
import projectRoutes from './routes/projectRoutes.js';
import * as paymentController from './controllers/paymentController.js';
import { sendSuccess, sendError } from './utils/ApiResponse.js';
import { AppError } from './utils/AppError.js';

import { requestLogger } from './middleware/requestLogger.js';

import path from 'path';
import { fileURLToPath } from 'url';

// Resolve .env path relative to this file to ensure it loads even if CWD is different
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const envPath = path.resolve(__dirname, '../.env');

dotenv.config({ path: envPath });

// Fallback: if B2_BUCKET is still missing, try default .env in CWD
if (!process.env.B2_BUCKET) {
  dotenv.config();
}

console.log("--- Server Configuration Check ---");
console.log(`B2_BUCKET: ${process.env.B2_BUCKET ? '✅ Found' : '❌ Missing'}`);
console.log(`B2_ENDPOINT: ${process.env.B2_ENDPOINT ? '✅ Found' : '❌ Missing'}`);
console.log(`B2_KEY_ID: ${process.env.B2_KEY_ID ? '✅ Found' : '❌ Missing'}`);
console.log("----------------------------------");

const app: Express = express();
const PORT = process.env.PORT || 3000;

// Security Middleware
app.use(helmet({
  crossOriginOpenerPolicy: { policy: "unsafe-none" }
}));
const allowedOrigins = [
  process.env.FRONTEND_URL,
  'http://localhost:5173',
  'http://localhost:3000',
  'http://127.0.0.1:5173',
  'http://127.0.0.1:3000'
].filter((origin): origin is string => !!origin);

app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (like mobile apps or curl requests)
    if (!origin) return callback(null, true);
    if (allowedOrigins.indexOf(origin) !== -1 || !process.env.NODE_ENV || process.env.NODE_ENV === 'development') {
      callback(null, true);
    } else {
      console.warn(`CORS blocked origin: ${origin}`);
      callback(new Error('Not allowed by CORS'));
    }
  },
  methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-ID'],
  credentials: true
}));

console.log('CORS Allowed Origins:', allowedOrigins);

app.use(requestLogger);

// Rate Limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // Limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP, please try again later'
});

app.use('/api', limiter);

// Stripe Webhook - Must be before express.json()
app.post('/api/v1/payment/webhook', express.raw({ type: 'application/json' }), paymentController.handleWebhook);

app.use(express.json({ limit: '100mb' }));
app.use(express.urlencoded({ limit: '100mb', extended: true }));

app.use('/api/v1', geminiRoutes);
app.use('/api/v1', jobRoutes);
app.use('/api/v1/payment', paymentRoutes);
app.use('/api/v1/profile', profileRoutes);
app.use('/api/v1/feed', feedRoutes);
app.use('/api/v1/projects', projectRoutes);

app.get('/health', (req: Request, res: Response) => {
  res.status(200).json({ status: 'ok' });
});

app.post('/api/v1/upload-media', async (req: Request, res: Response) => {
  try {
    const { videoBase64, audioBase64, mimeType } = req.body;
    const base64Data = videoBase64 || audioBase64;

    if (!base64Data) {
      throw AppError.badRequest('Missing base64 data (videoBase64 or audioBase64)');
    }

    const type = mimeType || 'application/octet-stream';
    const folder = type.startsWith('audio') ? 'audio' : 'videos';

    const publicUrl = await uploadFileToStorage(base64Data, type, folder);
    sendSuccess(res, { url: publicUrl });
  } catch (error: any) {
    console.error('Media upload failed:', error);
    sendError(res, error.errorCode || 'UPLOAD_FAILED', error.message, error.statusCode || 500);
  }
});

// Central Error Handler
const errorHandler = (err: any, req: Request, res: Response, next: NextFunction) => {
  const statusCode = err.statusCode || 500;
  const errorCode = err.errorCode || 'INTERNAL_SERVER_ERROR';
  const message = err.isOperational || process.env.NODE_ENV === 'development' ? err.message : 'Internal Server Error';

  if (statusCode === 500) {
    console.error('CRITICAL ERROR:', err);
  }

  res.status(statusCode).json({
    success: false,
    error: errorCode,
    message
  });
};

app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});

