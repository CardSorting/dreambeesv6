import './config/env.js';
import { config } from './config/index.js';
import express, { Express, Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import './lib/firebase.js'; // Initialize Firebase Admin
import apiRoutes from './routes/index.js';
import * as paymentController from './controllers/paymentController.js';
import { requestLogger } from './middleware/requestLogger.js';

const app: Express = express();
const PORT = config.port;

// Security Middleware
app.use(helmet({
  crossOriginOpenerPolicy: { policy: "unsafe-none" }
}));

const allowedOrigins = [
  config.frontendUrl,
  'http://localhost:5173',
  'http://localhost:3000',
  'http://127.0.0.1:5173',
  'http://127.0.0.1:3000'
].filter((origin): origin is string => !!origin);

app.use(cors({
  origin: (origin, callback) => {
    if (!origin) return callback(null, true);
    if (allowedOrigins.indexOf(origin) !== -1 || config.nodeEnv === 'development') {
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

app.use(requestLogger);

// Rate Limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: 'Too many requests from this IP, please try again later'
});

app.use('/api', limiter);

// Stripe Webhook - Must be before express.json()
app.post('/api/v1/payment/webhook', express.raw({ type: 'application/json' }), paymentController.handleWebhook);

app.use(express.json({ limit: '100mb' }));
app.use(express.urlencoded({ limit: '100mb', extended: true }));

// Global Router
app.use('/api/v1', apiRoutes);

app.get('/health', (req: Request, res: Response) => {
  res.status(200).json({ status: 'ok' });
});

// Central Error Handler
const errorHandler = (err: any, req: Request, res: Response, next: NextFunction) => {
  const statusCode = err.statusCode || 500;
  const errorCode = err.errorCode || 'INTERNAL_SERVER_ERROR';
  const message = err.isOperational || config.nodeEnv === 'development' ? err.message : 'Internal Server Error';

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

