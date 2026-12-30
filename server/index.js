const { Pool } = require('pg');
const { createClient } = require('redis');
const createApp = require('./app');
const keys = require('./keys');
const log = require('./log');

async function main() {
  const pg = new Pool({ user: keys.pgUser, host: keys.pgHost, database: keys.pgDatabase, password: keys.pgPassword, port: keys.pgPort });
  pg.on('error', (err) => log.error('postgres connection lost', { error: err.message }));

  const redis = createClient({ socket: { host: keys.redisHost, port: Number(keys.redisPort) } });
  redis.on('error', (err) => log.error('redis connection lost', { error: err.message || err.code }));

  // The databases may start after this does. Kubernetes sends no traffic until /healthz/ready answers.
  const server = createApp({ pg, redis }).listen(5000, () => log.info('listening', { port: 5000 }));
  process.once('SIGTERM', () => server.close(() => process.exit(0)));

  redis.connect().catch((err) => log.error('redis connect failed', { error: err.message }));
  for (;;) {
    try {
      await createTable(pg);
      break;
    } catch (err) {
      log.error('postgres not ready', { error: err.message || err.code });
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
  log.info('table ready');
}

/** Several copies start together, and Postgres can fail when two create the same table at once: hence the lock. */
async function createTable(pg) {
  const client = await pg.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(1)');
    await client.query('CREATE TABLE IF NOT EXISTS values (number INT)');
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

main();
