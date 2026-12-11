import test from 'node:test';
import assert from 'node:assert/strict';
import { ForecastService, normalizeForecast } from '../apps/api/src/forecast';
import { findPlaces, places, placeByCanton } from '../apps/api/src/locations';

const start = Date.UTC(2026, 11, 12, 5);
const hour = 3_600_000;

function sample(now = start) {
  const first = Math.floor(now / hour) * 3600;
  return {
    timezone: 'Pacific/Galapagos',
    hourly: {
      time: Array.from({ length: 26 }, (_, i) => first + i * 3600),
      precipitation_probability: Array.from({ length: 26 }, (_, i) => i),
      precipitation: Array<number | null>(26).fill(0),
    },
  };
}

test('cada provincia tiene una capital y los códigos del catálogo son únicos', () => {
  assert.equal(new Set(places.map(place => place.canton)).size, places.length);
  assert.equal(new Set(places.map(place => place.province)).size, 24);
  for (let province = 1; province <= 24; province++) {
    assert.ok(placeByCanton(String(province).padStart(2, '0') + '01'));
  }
  for (const place of places) {
    assert.match(place.canton, /^\d{4}$/);
    assert.ok(place.latitude >= -5.1 && place.latitude <= 1.7);
    assert.ok(place.longitude >= -92.1 && place.longitude <= -75);
    assert.deepEqual(findPlaces(place.canton), [place]);
  }
  assert.deepEqual(findPlaces('galapagos').map(place => place.canton), ['2001', '2002', '2003']);
  assert.equal(findPlaces(' San   Cristobal ')[0].name, 'Puerto Baquerizo Moreno');
  assert.equal(findPlaces('Lago Agrio')[0].canton, '2101');
  assert.equal(findPlaces('El Coca')[0].canton, '2201');
  assert.equal(placeByCanton(101), undefined);
});

test('los huecos y una serie ausente conservan null, incluso con cero en la otra serie', () => {
  const { timezone, hourly } = sample();
  hourly.precipitation[1] = null;
  const result = normalizeForecast({ timezone, hourly: { ...hourly, precipitation_probability: undefined } }, start);
  assert.deepEqual(result.hours[0], { start: start / 1000, precipitation: null, probability: null });
  assert.equal(result.hours[1].precipitation, 0);
  assert.equal(result.timeZone, 'Pacific/Galapagos');
  assert.equal(result.fetchedAt, start);
});

test('rechaza respuestas vacías, discontinuas, futuras, antiguas o con magnitudes inválidas', () => {
  const { timezone, hourly } = sample();
  const invalid = [
    null, {}, { timezone: 'Zona/Falsa', hourly }, sample(start + hour), sample(start - 2 * hour),
    { timezone, hourly: { time: hourly.time } },
    { timezone, hourly: { ...hourly, time: hourly.time.slice(0, 24) } },
    { timezone, hourly: { ...hourly, time: hourly.time.with(2, hourly.time[1]) } },
    { timezone, hourly: { ...hourly, precipitation: [0, -1] } },
    { timezone, hourly: { ...hourly, precipitation_probability: [0, '0'] } },
  ];
  for (const data of invalid) assert.throws(() => normalizeForecast(data, start));
});

test('al cambiar de hora durante la descarga se usa el intervalo nuevo y su medición de cierre', () => {
  const data = sample();
  const result = normalizeForecast(data, start + hour);
  assert.equal(result.hours.length, 24);
  assert.equal(result.hours[0].start, (start + hour) / 1000);
  assert.equal(result.hours[0].probability, 2);
  assert.equal(result.hours[23].probability, 25);
  data.hourly.time.pop();
  assert.throws(() => normalizeForecast(data, start + hour));
});

test('comparte solicitudes simultáneas, separa ubicaciones y vence a los diez minutos', async t => {
  let now = start;
  t.mock.method(Date, 'now', () => now);
  const provider = t.mock.method(globalThis, 'fetch', async () => Response.json(sample(now)));
  const service = new ForecastService();
  const get = () => service.get('-2.8974', '-79.0045');
  const [a, b] = await Promise.all([get(), service.get('-2.897', '-79.004')]);
  assert.equal(a, b);
  assert.equal(provider.mock.callCount(), 1);
  await service.get('0', '0');
  now += 599_999;
  assert.equal(await get(), a);
  assert.equal(provider.mock.callCount(), 2);
  now++;
  assert.notEqual(await get(), a);
  assert.equal(provider.mock.callCount(), 3);
});

test('la caché vence al comenzar la nueva hora aunque solo haya pasado un segundo', async t => {
  let now = start - 1000;
  t.mock.method(Date, 'now', () => now);
  const provider = t.mock.method(globalThis, 'fetch', async () => Response.json(sample(now)));
  const service = new ForecastService();
  const before = await service.get('0', '0');
  now = start;
  const after = await service.get('0', '0');
  assert.equal(after.hours[0].start - before.hours[0].start, 3600);
  assert.equal(provider.mock.callCount(), 2);
});
