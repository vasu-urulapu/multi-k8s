const { createClient } = require('redis');
const fib = require('./fib');
const keys = require('./keys');
const log = require('./log');

async function main() {
  const redis = createClient({ socket: { host: keys.redisHost, port: Number(keys.redisPort) } });
  redis.on('error', (err) => log.error('redis connection lost', { error: err.message || err.code }));
  const sub = redis.duplicate();
  sub.on('error', (err) => log.error('redis connection lost', { error: err.message || err.code }));
  await Promise.all([redis.connect(), sub.connect()]);

  const calculate = async (index) => {
    const start = Date.now();
    await redis.hSet('values', index, String(fib(Number(index))));
    log.info('calculated', { index: Number(index), ms: Date.now() - start });
  };
  await sub.subscribe('insert', (index) => calculate(index).catch((err) => log.error('calculation failed', { index, error: err.message })));
  // Requests sent while no worker was running are lost by Redis, so pick up what is still waiting.
  for (const [index, value] of Object.entries(await redis.hGetAll('values'))) if (value === 'Nothing yet!') await calculate(index);
  log.info('ready');
}

process.once('SIGTERM', () => process.exit(0));
main().catch((err) => {
  log.error('worker stopped', { error: err.message });
  process.exit(1);
});
