require('dotenv').config();
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const mongoSanitize = require('express-mongo-sanitize');
const rateLimit = require('express-rate-limit');
const morgan = require('morgan');

const connectDB = require('./config/database');
const logger = require('./utils/logger');
const requestTracer = require('./middleware/requestTracer');
const errorHandler = require('./middleware/errorHandler');

// Route imports
const authRoutes = require('./routes/auth.routes');
const commentRoutes = require('./routes/comment.routes');
const offenderRoutes = require('./routes/offender.routes');
const analyticsRoutes = require('./routes/analytics.routes');
const orgRoutes = require('./routes/org.routes');
const socialRoutes = require('./routes/social.routes');
const { startScheduler } = require('./services/scheduler');

const app = express();

// ─── Security Middleware ───────────────────────────────────────────────────────
// Helmet: sets security-related HTTP headers
app.use(helmet());

// CORS: allow frontend origin
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true,
}));

// Rate limiting: 100 requests per 15 minutes per IP
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests. Please try again later.' },
});
app.use('/api/', limiter);

// Stricter limiter for auth endpoints
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { success: false, message: 'Too many auth attempts. Please wait.' },
});
app.use('/api/auth/', authLimiter);

// ─── Request Parsing ───────────────────────────────────────────────────────────
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));

// ─── Sanitization ─────────────────────────────────────────────────────────────
// Prevent NoSQL injection by stripping $ and . from request body/params
app.use(mongoSanitize());

// XSS protection — sanitize user-supplied HTML
// Note: xss-clean is a simple middleware, consider DOMPurify server-side for richer content
try {
  const xssClean = require('xss-clean');
  app.use(xssClean());
} catch (e) {
  logger.warn('xss-clean not installed, skipping XSS middleware');
}

// ─── Tracing & Logging ────────────────────────────────────────────────────────
app.use(requestTracer);
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('combined', {
    stream: { write: (msg) => logger.http(msg.trim()) },
  }));
}

// ─── Routes ───────────────────────────────────────────────────────────────────
app.use('/api/auth', authRoutes);
app.use('/api/comments', commentRoutes);
app.use('/api/offenders', offenderRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/org', orgRoutes);
app.use('/api/social', socialRoutes);

// Catch-all for undefined routes
app.all('*', (req, res) => {
  res.status(404).json({
    success: false,
    message: `Route ${req.method} ${req.originalUrl} not found.`,
  });
});

// ─── Global Error Handler ─────────────────────────────────────────────────────
app.use(errorHandler);

// ─── Bootstrap ────────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 5000;

const start = async () => {
  await connectDB();
  app.listen(PORT, () => {
    logger.info(`ShieldX backend running on port ${PORT} [${process.env.NODE_ENV}]`);
  });
  startScheduler();
};

start();

module.exports = app; // export for testing
