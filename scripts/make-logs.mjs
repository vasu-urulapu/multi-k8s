// Writes the same 10,000 log lines every time, for testing tools that shrink or clean logs.
//   node scripts/make-logs.mjs > app.log    (the counts to expect go to stderr)
// The "secrets" are fake and put together here, so none is ever stored in the project.
const LINES = 10_000;
const count = { debug: 0, info: 0, warn: 0, error: 0, secrets: 0 };
const out = [];
for (let i = 0; i < LINES; i++) {
  const line = { time: new Date(Date.UTC(2027, 0, 1) + i * 50).toISOString() };
  if (i % 500 === 7) Object.assign(line, { level: 'error', msg: 'request failed', path: '/api/values/all', error: `connection lost after ${i} ms` });
  else if (i % 200 === 3) Object.assign(line, { level: 'warn', msg: 'slow query', ms: 900 + (i % 90) });
  else if (i % 1000 === 11) {
    Object.assign(line, { level: 'info', msg: `calling partner with Authorization: Bearer ${'FAKE'.repeat(8)}${i}` });
    count.secrets++;
  } else if (i % 4 === 0) Object.assign(line, { level: 'debug', msg: 'cache lookup', key: `values:${i % 41}` });
  else Object.assign(line, { level: 'info', msg: 'request', method: 'GET', path: '/api/values/current', status: 200, ms: i % 37 });
  count[line.level]++;
  out.push(JSON.stringify(line));
}
process.stdout.write(out.join('\n') + '\n');
console.error(JSON.stringify(count));
