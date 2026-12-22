const config = require('./config');
const db = require('./db');
const logger = require('./logger');
const { createApp } = require('./app');
const { expirePendingReviews } = require('./services/gate');

(async () => {
  await db.init();
  const server = createApp().listen(config.port, () => logger.info('listening', { port: config.port, env: config.env }));
  // The 30-second auto-deny of unreviewed low-confidence reads is the server's job (BR-06).
  const timer = setInterval(() => expirePendingReviews().catch((e) => logger.error('expire_failed', { cause: e.message })), 5000);
  const stop = () => { clearInterval(timer); server.close(() => db.close().then(() => process.exit(0))); };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
})().catch((e) => { logger.error('startup_failed', { cause: e.message }); process.exit(1); });
