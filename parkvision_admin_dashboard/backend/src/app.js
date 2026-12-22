const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const config = require('./config');
const mw = require('./middleware');

function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', false);
  app.use(helmet());
  app.use(cors({ origin: config.corsOrigin, methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'] }));
  app.use(express.json({ limit: '10kb' }));
  app.use(mw.requestLogger);

  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
  app.use('/api/auth', require('./routes/auth'));
  app.use('/api/gate', require('./routes/gate'));
  app.use('/api/admin', require('./routes/admin'));
  app.use('/api', require('./routes/catalog'));
  app.use('/api', require('./routes/driver'));

  app.use(mw.notFoundHandler);
  app.use(mw.errorHandler);
  return app;
}

module.exports = { createApp };
