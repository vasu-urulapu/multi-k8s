const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const createApp = require('../app');

async function start(t, { fail = false } = {}) {
  const calls = [];
  const app = createApp({
    pg: { query: async (sql, args) => { if (fail) throw new Error('secret host name'); calls.push([sql.split(' ')[0], args]); return { rows: [{ number: 3 }] }; } },
    redis: { ping: async () => 'PONG', hGetAll: async () => ({ 3: '3' }), hSetNX: async (...a) => calls.push(['hSetNX', a]), publish: async (...a) => calls.push(['publish', a]) },
  });
  const server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  t.after(() => server.close());
  const url = `http://127.0.0.1:${server.address().port}`;
  const post = (index) => fetch(`${url}/api/values`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ index }) });
  return { url, post, calls };
}

test('saves an index and asks the worker to calculate it', async (t) => {
  const { url, post, calls } = await start(t);
  assert.equal((await post('7')).status, 202);
  assert.deepEqual(calls, [['INSERT', [7]], ['hSetNX', ['values', '7', 'Nothing yet!']], ['publish', ['insert', '7']]]);
  assert.deepEqual(await (await fetch(`${url}/api/values/all`)).json(), [{ number: 3 }]);
  assert.deepEqual(await (await fetch(`${url}/api/values/current`)).json(), { 3: '3' });
});

test('refuses anything that is not 0 to 40', async (t) => {
  const { post, calls } = await start(t);
  for (const bad of ['41', '-1', '', 'abc', '3.5', '7; DROP TABLE values', null, undefined, {}]) assert.equal((await post(bad)).status, 422, String(bad));
  assert.deepEqual(calls, []);
});

test('is not ready, and hides details, when Postgres is down', async (t) => {
  const { url } = await start(t, { fail: true });
  const res = await fetch(`${url}/healthz/ready`);
  assert.equal(res.status, 500);
  assert.ok(!(await res.text()).includes('secret host name'));
  assert.equal((await fetch(`${url}/healthz`)).status, 200);
});

test('Kubernetes sets every variable that keys.js reads', () => {
  for (const app of ['server', 'worker']) {
    const root = path.join(__dirname, '../..');
    const wanted = [...fs.readFileSync(`${root}/${app}/keys.js`, 'utf8').matchAll(/process\.env\.(\w+)/g)].map((m) => m[1]);
    const given = [...fs.readFileSync(`${root}/k8s/${app}-deployment.yaml`, 'utf8').matchAll(/- name: ([A-Z_]+)$/gm)].map((m) => m[1]);
    assert.deepEqual(given.sort(), wanted.sort(), app);
  }
});
