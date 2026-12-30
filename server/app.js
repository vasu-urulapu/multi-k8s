const express = require('express');
const log = require('./log');

const MAX_INDEX = 40;

/** Builds the API. Postgres and Redis are passed in, so tests can use stand-ins. */
module.exports = function createApp({ pg, redis }) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json());

  app.use((req, res, next) => {
    const start = Date.now();
    res.on('finish', () => {
      if (!req.path.startsWith('/health')) log.info('request', { method: req.method, path: req.path, status: res.statusCode, ms: Date.now() - start });
    });
    next();
  });

  app.get('/healthz', (req, res) => res.send('ok'));
  app.get('/healthz/ready', async (req, res) => {
    await Promise.all([pg.query('SELECT 1'), redis.ping()]);
    res.send('ready');
  });

  app.get('/api/values/all', async (req, res) => {
    const { rows } = await pg.query('SELECT DISTINCT number FROM values ORDER BY number');
    res.json(rows);
  });

  app.get('/api/values/current', async (req, res) => {
    res.json(await redis.hGetAll('values'));
  });

  app.post('/api/values', async (req, res) => {
    const text = String(req.body?.index ?? '').trim();
    const index = Number(text);
    if (!/^\d+$/.test(text) || index > MAX_INDEX) {
      return res.status(422).json({ error: `index must be a whole number from 0 to ${MAX_INDEX}` });
    }
    await pg.query('INSERT INTO values(number) VALUES($1)', [index]);
    // hSetNX keeps a result that was already calculated.
    await redis.hSetNX('values', String(index), 'Nothing yet!');
    await redis.publish('insert', String(index));
    res.status(202).json({ working: true });
  });

  app.use((err, req, res, next) => {
    const status = err.status ?? 500;
    if (status >= 500) log.error('request failed', { path: req.path, error: err.message });
    if (res.headersSent) return next(err);
    res.status(status).json({ error: status >= 500 ? 'something went wrong' : err.message });
  });
  return app;
};
