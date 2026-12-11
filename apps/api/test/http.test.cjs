const { before, after, test } = require('node:test');
const assert = require('node:assert/strict');
const { createApp } = require('../dist/app');

// Save the real HTTP client so only the outbound Open-Meteo request is simulated.
const client = globalThis.fetch;
let app;
let base;

before(async () => {
  delete process.env.DATABASE_URL;
  app = await createApp();
  await app.listen(0, '127.0.0.1');
  base = await app.getUrl();
});

after(async () => { await app?.close(); });

async function get(path, status = 200) {
  const response = await client(base + path);
  assert.equal(response.status, status, path);
  return response.json();
}

test('estado, búsqueda, boletines sin base y descripción OpenAPI', async () => {
  assert.deepEqual(await get('/health'), { status: 'ok' });
  const places = await get('/locations');
  assert.equal(places.length >= 28, true);
  assert.equal((await get('/locations?query=0101'))[0].name, 'Cuenca');
  assert.deepEqual(await get('/locations?query=9999'), []);
  assert.deepEqual(await get('/alerts?cantonId=2003'), { status: 'unavailable', bulletins: [] });
  const spec = await get('/docs-json');
  for (const path of ['/health', '/locations', '/forecast', '/alerts']) assert.ok(spec.paths[path].get);
  const responses = spec.paths['/forecast'].get.responses;
  for (const status of [200, 400, 502, 503, 504]) assert.ok(responses[status]);
  assert.equal(spec.components.schemas.HourResponse.properties.probability.nullable, true);
});

test('rechaza consultas ambiguas, repetidas o incompletas sin llamar al proveedor', async t => {
  const provider = t.mock.method(globalThis, 'fetch', async () => { throw new Error('Unexpected fetch'); });
  for (const path of [
    '/locations?query=a&query=b', '/locations?query=' + 'a'.repeat(101),
    '/forecast', '/forecast?lat=1', '/forecast?lat=91&lon=0', '/forecast?lat=1&lat=2&lon=0',
    '/forecast?cantonId=0101&lon=0', '/forecast?cantonId=0101&cantonId=0901',
    '/forecast?cantonId=101', '/alerts?cantonId=0000', '/alerts',
  ]) {
    assert.equal((await get(path, 400)).statusCode, 400);
  }
  assert.equal(provider.mock.callCount(), 0);
});

test('traduce fallos del proveedor y permite reintentar la misma ubicación', async t => {
  const path = '/forecast?cantonId=0101';
  const provider = t.mock.method(globalThis, 'fetch', async () => new Response('private', { status: 429 }));
  await get(path, 503);
  provider.mock.mockImplementation(async () => { throw new TypeError('private'); });
  assert.doesNotMatch(JSON.stringify(await get(path, 503)), /private/);
  provider.mock.mockImplementation(async () => new Response('private'));
  await get(path, 502);
  provider.mock.mockImplementation(async () => Response.json({ hourly: {} }));
  await get(path, 502);

  const timeout = t.mock.method(AbortSignal, 'timeout', () => AbortSignal.abort());
  provider.mock.mockImplementation(async (_, { signal }) => { signal.throwIfAborted(); });
  await get(path, 504);
  assert.equal(timeout.mock.calls[0].arguments[0], 8000);
  timeout.mock.restore();

  let url;
  provider.mock.mockImplementation(async input => {
    url = new URL(input);
    const start = Math.floor(Date.now() / 3600000) * 3600;
    return Response.json({
      timezone: 'America/Guayaquil',
      hourly: {
        time: Array.from({ length: 26 }, (_, i) => start + i * 3600),
        precipitation_probability: Array(26).fill(40),
        precipitation: Array(26).fill(null),
      },
    });
  });
  const forecast = await get(path);
  assert.equal(forecast.hours.length, 24);
  assert.equal(forecast.hours[0].probability, 40);
  assert.equal(forecast.hours[0].precipitation, null);
  assert.equal(url.origin, 'https://api.open-meteo.com');
  assert.equal(url.searchParams.get('latitude'), '-2.897');
  assert.equal(url.searchParams.get('longitude'), (-79.0045).toFixed(3));
  assert.equal(url.searchParams.get('forecast_hours'), '26');
  assert.equal(url.searchParams.get('timeformat'), 'unixtime');
  assert.equal(url.searchParams.get('timezone'), 'auto');
  assert.deepEqual(await get('/forecast?lat=-2.8974&lon=-79.0045'), forecast);
  assert.equal(provider.mock.callCount(), 6);
});
