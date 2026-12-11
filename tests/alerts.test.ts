import test from 'node:test';
import assert from 'node:assert/strict';
import type { Bulletin } from '../packages/contracts/index';
import { isKnownCanton, validateBulletin } from '../apps/api/src/alerts';
import { parseBulletinImport } from '../apps/api/src/import-alerts';

const validBulletin: Bulletin = {
  id: 'test-bulletin',
  canton: '0101',
  title: 'Prueba de lluvia intensa',
  hazard: 'rain',
  source: 'INAMHI',
  url: 'https://servicios.inamhi.gob.ec/alertas/',
  startsAt: '2020-01-01T09:00:00Z',
  endsAt: '2020-01-01T10:00:00Z',
  checkedAt: '2020-01-01T08:50:00Z',
};

function validate(overrides: Partial<Bulletin> = {}) {
  return validateBulletin({ ...validBulletin, ...overrides });
}

test('acepta un boletín válido y conserva sus campos', () => {
  assert.deepEqual(validate(), validBulletin);
});

test('acepta cada tipo de amenaza permitido', () => {
  for (const hazard of ['rain', 'flood', 'sinkhole'] as const) {
    assert.equal(validate({ hazard }).hazard, hazard);
  }
});

test('rechaza tipos de amenaza no permitidos', () => {
  for (const hazard of ['fire', 'RAIN', '', null, 1]) {
    assert.throws(() => validate({ hazard } as unknown as Partial<Bulletin>));
  }
});

test('rechaza campos obligatorios vacíos o con espacios', () => {
  for (const field of ['id', 'title', 'source', 'url'] as const) {
    for (const value of ['', '   ']) {
      assert.throws(() => validate({ [field]: value }));
    }
  }
});

test('rechaza campos obligatorios que no sean cadenas', () => {
  for (const field of ['id', 'title', 'source', 'url'] as const) {
    assert.throws(() => validate({ [field]: 42 } as unknown as Partial<Bulletin>));
  }
});

test('isKnownCanton reconoce códigos presentes en el catálogo', () => {
  assert.equal(isKnownCanton('0101'), true);
});

test('isKnownCanton rechaza códigos desconocidos y valores que no sean cadenas', () => {
  for (const canton of ['0000', '', null, 101]) {
    assert.equal(isKnownCanton(canton), false);
  }
});

test('validateBulletin acepta un cantón del catálogo', () => {
  assert.equal(validate({ canton: '0101' }).canton, '0101');
});

test('validateBulletin rechaza cantones desconocidos o con tipo incorrecto', () => {
  for (const canton of ['0000', '', null, 101]) {
    assert.throws(() => validate({ canton } as unknown as Partial<Bulletin>));
  }
});

test('acepta fechas ISO con Z o con offset horario', () => {
  assert.equal(validate({
    startsAt: '2020-01-01T09:00:00Z',
    endsAt: '2020-01-01T10:00:00Z',
    checkedAt: '2020-01-01T08:50:00Z',
  }).id, validBulletin.id);
  assert.equal(validate({
    startsAt: '2020-01-01T09:00:00-05:00',
    endsAt: '2020-01-01T10:00:00-05:00',
    checkedAt: '2020-01-01T08:50:00-05:00',
  }).id, validBulletin.id);
});

test('rechaza fechas sin zona horaria o no parseables', () => {
  for (const date of ['2020-01-01T09:00:00', '2020-13-01T09:00:00Z', 'fecha inválida']) {
    assert.throws(() => validate({ startsAt: date }));
  }
});

test('rechaza fechas de entrada que no sean cadenas', () => {
  for (const field of ['startsAt', 'endsAt', 'checkedAt'] as const) {
    assert.throws(() => validate({ [field]: 123 } as unknown as Partial<Bulletin>));
  }
});

test('rechaza una vigencia invertida o de duración cero', () => {
  assert.throws(() => validate({ startsAt: validBulletin.endsAt }));
  assert.throws(() => validate({ endsAt: validBulletin.startsAt }));
});

test('acepta adelantar endsAt para retirar un boletín iniciado', () => {
  const startsAt = '2020-01-01T09:00:00Z';
  const originalEndsAt = '2020-01-01T10:00:00Z';
  const retirementTime = '2020-01-01T09:30:00Z';
  const originalBulletin: Bulletin = {
    id: 'retired-bulletin',
    canton: '0101',
    title: 'Aviso de lluvia intensa',
    hazard: 'rain',
    source: 'INAMHI',
    url: 'https://servicios.inamhi.gob.ec/alertas/',
    startsAt,
    endsAt: originalEndsAt,
    checkedAt: retirementTime,
  };
  const retiredBulletin = { ...originalBulletin, endsAt: retirementTime };

  assert.ok(Date.parse(startsAt) < Date.parse(retirementTime));
  assert.ok(Date.parse(retirementTime) < Date.parse(originalEndsAt));
  assert.deepEqual(validateBulletin(retiredBulletin), retiredBulletin);
});

test('rechaza una fecha de revisión futura calculada desde el reloj actual', () => {
  const future = new Date(Date.now() + 60_000).toISOString();
  assert.throws(() => validate({ checkedAt: future }));
});

test('permite un inicio futuro si el fin es posterior', () => {
  const startsAt = new Date(Date.now() + 60_000).toISOString();
  const endsAt = new Date(Date.now() + 120_000).toISOString();
  assert.equal(validate({ startsAt, endsAt }).startsAt, startsAt);
});

test('rechaza URL malformada o que no use HTTPS', () => {
  for (const url of ['no es una URL', 'http://servicios.inamhi.gob.ec/alertas/']) {
    assert.throws(() => validate({ url }));
  }
});

test('rechaza dominios ajenos y dominios con sufijo gob.ec engañoso', () => {
  for (const url of [
    'https://gob.ec.example.org/alertas/',
    'https://servicios.inamhi.gob.ec.invalid/alertas/',
  ]) {
    assert.throws(() => validate({ url }));
  }
});

test('rechaza URLs oficiales que contienen credenciales', () => {
  assert.throws(() => validate({
    url: 'https://usuario:clave@servicios.inamhi.gob.ec/alertas/',
  }));
});

test('acepta una acción de cancelación con motivo opcional', () => {
  assert.deepEqual(parseBulletinImport([
    { action: 'cancel', id: 'test-bulletin', reason: 'Retirado por la fuente oficial' },
    { action: 'cancel', id: 'another-bulletin' },
  ]), [
    { action: 'cancel', id: 'test-bulletin', reason: 'Retirado por la fuente oficial' },
    { action: 'cancel', id: 'another-bulletin' },
  ]);
});

test('rechaza cancelaciones sin ID o con motivo inválido', () => {
  for (const item of [
    { action: 'cancel', id: '' },
    { action: 'cancel', id: 'test-bulletin', reason: '   ' },
    { action: 'cancel', id: 'test-bulletin', reason: 42 },
  ]) {
    assert.throws(() => parseBulletinImport([item]));
  }
});

test('rechaza IDs repetidos entre boletines y cancelaciones del mismo archivo', () => {
  assert.throws(() => parseBulletinImport([
    validBulletin,
    { action: 'cancel', id: validBulletin.id },
  ]));
});

