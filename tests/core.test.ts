import test from 'node:test';
import assert from 'node:assert/strict';
import { findPlaces } from '../apps/api/src/locations';
import { coordinate, normalizeForecast } from '../apps/api/src/forecast';
import { validateBulletin } from '../apps/api/src/alerts';
import { answerQuestion } from '../apps/mobile/src/assistant';
import { simulatedForecast } from '../apps/mobile/src/weather';

test('el catálogo ignora acentos y conserva los ceros del código de cantón', () => {
  assert.equal(findPlaces('duran')[0].name, 'Durán');
  assert.equal(findPlaces('Azuay')[0].canton, '0101');
});

test('valida y redondea coordenadas, incluso junto al ecuador', () => {
  assert.equal(coordinate('0', 90), '0.000');
  assert.equal(coordinate('-79.0012', 180), '-79.001');
  for (const bad of [undefined, '', ' ', '1e5', '91', 'NaN', ['1']]) {
    assert.throws(() => coordinate(bad, 90));
  }
});

test('los intervalos usan la precipitación de la hora que termina en cada marca', () => {
  const now = Date.UTC(2026, 1, 10, 17);
  const hourly = {
    time: Array.from({ length: 25 }, (_, i) => now / 1000 + i * 3600),
    precipitation_probability: [99, 0, null, ...Array(22).fill(40)],
    precipitation: Array(25).fill(0.2),
  };
  const get = () => normalizeForecast({ timezone: 'America/Guayaquil', hourly }, now);
  assert.equal(get().hours.length, 24);
  assert.deepEqual(get().hours[0], { start: now / 1000, probability: 0, precipitation: 0.2 });
  assert.equal(get().hours[1].probability, null);
  hourly.precipitation_probability[3] = 150;
  assert.throws(get);
});

test('rechaza boletines con fechas invertidas o enlaces ajenos a la autoridad', () => {
  const sample = {
    id: 'test', canton: '0101', title: 'Prueba', hazard: 'rain' as const,
    source: 'Ejemplo', url: 'https://servicios.inamhi.gob.ec/alertas/',
    startsAt: '2020-01-01T09:00:00Z', endsAt: '2020-01-01T10:00:00Z', checkedAt: '2020-01-01T09:00:00Z',
  };
  assert.equal(validateBulletin(sample).id, 'test');
  assert.throws(() => validateBulletin({ ...sample, startsAt: sample.endsAt }));
  assert.throws(() => validateBulletin({ ...sample, url: 'https://gob.ec.example.org/' }));
  assert.throws(() => validateBulletin({ ...sample, canton: '0000' }));
});

test('el asistente filtra por franja horaria y reconoce la simulación', () => {
  const data = simulatedForecast();
  const answer = answerQuestion('¿Lloverá esta tarde?', data, true, data.fetchedAt);
  assert.match(answer.text, /Simulación.*16:00.*70 %/);
  assert.doesNotMatch(answerQuestion('¿Lloverá esta noche?', data, true, data.fetchedAt).text, /70 %/);
  assert.doesNotMatch(answerQuestion('¿Llueve?', null, false, Date.now()).text, /%/);
});

test('una pregunta sobre inundación no se responde con la probabilidad de lluvia', () => {
  const data = simulatedForecast();
  const ask = (text: string) => answerQuestion(text, data, true, data.fetchedAt);
  assert.equal(ask('¿Qué hago si se inunda mi calle?').hazard, 'flood');
  assert.equal(ask('¿Habrá inundaciones?').action, 'alerts');
  assert.equal(ask('¿Se va a inundar mi barrio?').action, 'alerts');
  assert.equal(ask('¿Se va a desbordar el río?').action, 'alerts');
  assert.equal(ask('¿Qué hago ante un socavón?').hazard, 'sinkhole');
  assert.equal(ask('¿Hay alertas?').action, 'alerts');
});

test('el asistente responde consultas por hora exacta, relativa y frases de mañana', () => {
  const data = simulatedForecast();
  const ask = (text: string) => answerQuestion(text, data, true, data.fetchedAt);

  assert.match(ask('¿Lloverá a las 16:00?').text, /Simulación\. A las 16:00 hay un 70 %.*6\.2 mm/);
  assert.match(ask('¿Lloverá a las 16h30?').text, /16:00.*70 %/);
  assert.match(ask('¿Lloverá a las 4 de la tarde?').text, /16:00.*70 %/);
  assert.match(ask('¿Lloverá a las 4 p.m.?').text, /16:00.*70 %/);
  assert.match(ask('¿Lloverá a las cuatro de la tarde?').text, /16:00.*70 %/);
  assert.match(ask('¿Lloverá tipo 5 de la tarde?').text, /17:00.*60 %/);
  assert.match(ask('¿Lloverá a las 4?').text, /16:00.*70 %/);
  assert.match(ask('¿Lloverá en 2 horas?').text, /17:00.*60 %/);
  assert.match(ask('¿Está lloviendo ahorita?').text, /15:00.*40 %/);
  assert.match(ask('¿Lloverá al mediodía?').text, /Mañana a las 12:00.*40 %/);
  assert.match(ask('¿Lloverá a medianoche?').text, /Mañana a las 00:00 no se prevé lluvia \(0 %/);
  assert.match(ask('¿Lloverá mañana por la mañana?').text, /Mañana a las 09:00.*30 %/);
  assert.match(ask('¿Lloverá mañana a las 9?').text, /Mañana a las 09:00.*30 %/);
  assert.match(ask('¿Lloverá hoy a las 10 de la mañana?').text, /No hay pronóstico disponible/);
  assert.match(ask('¿Lloverá a las 25:00?').text, /No reconocí esa hora/);

  const withGap = { ...data, hours: data.hours.map((hour, index) => index === 2 ? { ...hour, probability: null } : hour) };
  assert.match(answerQuestion('¿Lloverá a las 17:00?', withGap, false, data.fetchedAt).text, /No hay datos de probabilidad para las 17:00/);
});

test('el asistente reconoce variantes del español ecuatoriano', () => {
  const data = simulatedForecast();
  const ask = (text: string) => answerQuestion(text, data, true, data.fetchedAt);

  assert.match(ask('¿Va a caer aguacero esta tarde?').text, /16:00.*70 %/);
  assert.match(ask('¿Necesito paraguas a las 5 de la tarde?').text, /17:00.*60 %/);
  assert.match(ask('¿Habrá garúa mañana a las 7 de la mañana?').text, /Mañana a las 07:00.*20 %/);
  assert.equal(ask('¿Hay boletines del INAMHI?').action, 'alerts');
  assert.equal(ask('Hubo un deslave en la vía').hazard, 'sinkhole');
  assert.equal(ask('Se creció la quebrada cerca de mi casa').hazard, 'flood');
  assert.match(ask('¿Qué pongo en la maleta de emergencia?').text, /Agua potable/);
  assert.match(ask('¿Cómo llamo al ECU 911?').text, /9-1-1/);
});
