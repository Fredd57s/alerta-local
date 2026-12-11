import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import type { Bulletin } from '../packages/contracts/index';
import { AlertsService } from '../apps/api/src/alerts';
import { importBulletins } from '../apps/api/src/import-alerts';

const requireApi = createRequire(resolve(process.cwd(), 'apps/api/package.json'));
const { PrismaClient } = requireApi('@prisma/client') as { PrismaClient: new () => any };

function isDedicatedCiDatabase() {
  if (process.env.CI !== 'true' || !process.env.DATABASE_URL) return false;
  try {
    const url = new URL(process.env.DATABASE_URL);
    return ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) &&
      url.username === 'runner' && url.pathname === '/alerts';
  } catch {
    return false;
  }
}

const useDatabase = isDedicatedCiDatabase();

test('integración: importa, actualiza, cancela y consulta el ciclo de vida de boletines', {
  skip: !useDatabase,
}, async () => {
  const database = new PrismaClient();
  const alerts = new AlertsService();
  const prefix = `test-${randomUUID()}`;
  const ids = ['scheduled', 'active', 'expired', 'future', 'live', 'race-update', 'race-cancel', 'rollback']
    .map(suffix => `${prefix}-${suffix}`);
  const now = Date.now();
  const checkedAt = new Date(now - 30_000).toISOString();
  const date = (offset: number) => new Date(now + offset).toISOString();
  const makeBulletin = (id: string, startsAt: string, endsAt: string): Bulletin => ({
    id,
    canton: '0101',
    title: `Boletín ${id}`,
    hazard: 'rain',
    source: 'INAMHI',
    url: 'https://servicios.inamhi.gob.ec/alertas/',
    startsAt,
    endsAt,
    checkedAt,
  });
  const scheduled = makeBulletin(ids[0], date(3_600_000), date(7_200_000));
  const active = makeBulletin(ids[1], date(-60_000), date(3_600_000));
  const expired = makeBulletin(ids[2], date(-7_200_000), date(-3_600_000));
  const future = makeBulletin(ids[3], date(3_600_000), date(7_200_000));
  const live = makeBulletin(ids[4], date(-600_000), date(3_600_000));
  const raceUpdate = makeBulletin(ids[5], date(3_600_000), date(7_200_000));
  const raceCancel = makeBulletin(ids[6], date(-600_000), date(3_600_000));
  let connected = false;

  try {
    await database.$connect();
    connected = true;
    await importBulletins([scheduled, active, expired, future, live, raceUpdate, raceCancel], database);

    assert.equal(await database.bulletinHistory.count({ where: { bulletinId: { in: ids } } }), 7);
    const createEvent = await database.bulletinHistory.findFirst({ where: { bulletinId: ids[0] } });
    assert.equal(createEvent?.operation, 'CREATE');
    assert.equal(createEvent?.oldData, null);
    assert.equal((createEvent?.newData as { title: string }).title, scheduled.title);

    const updatedActive = { ...active, title: 'Título actualizado' };
    await importBulletins([updatedActive], database);
    await importBulletins([updatedActive], database);
    assert.equal(await database.bulletinHistory.count({ where: { bulletinId: ids[1] } }), 2);
    const updateEvent = await database.bulletinHistory.findFirst({
      where: { bulletinId: ids[1], operation: 'UPDATE' },
    });
    assert.equal((updateEvent?.oldData as { title: string }).title, active.title);
    assert.equal((updateEvent?.newData as { title: string }).title, updatedActive.title);

    await importBulletins([
      { action: 'cancel', id: ids[0], reason: 'Retirado por la fuente oficial' },
      { action: 'cancel', id: ids[1] },
    ], database);

    const cancelledScheduled = await database.bulletin.findUniqueOrThrow({ where: { id: ids[0] } });
    const cancelledActive = await database.bulletin.findUniqueOrThrow({ where: { id: ids[1] } });
    assert.ok(cancelledScheduled.cancelledAt);
    assert.equal(cancelledScheduled.cancellationReason, 'Retirado por la fuente oficial');
    assert.equal(cancelledScheduled.startsAt.toISOString(), new Date(scheduled.startsAt).toISOString());
    assert.equal(cancelledScheduled.endsAt.toISOString(), new Date(scheduled.endsAt).toISOString());
    assert.ok(cancelledActive.cancelledAt);
    assert.equal(cancelledActive.cancellationReason, null);
    assert.equal(cancelledActive.startsAt.toISOString(), new Date(active.startsAt).toISOString());
    assert.equal(cancelledActive.endsAt.toISOString(), new Date(active.endsAt).toISOString());
    const cancelEvent = await database.bulletinHistory.findFirst({
      where: { bulletinId: ids[0], operation: 'CANCEL' },
    });
    assert.equal(await database.bulletinHistory.count({ where: { bulletinId: ids[0], operation: 'CANCEL' } }), 1);
    assert.equal(cancelEvent?.reason, 'Retirado por la fuente oficial');
    assert.equal((cancelEvent?.oldData as { endsAt: string }).endsAt, scheduled.endsAt);
    assert.equal((cancelEvent?.newData as { endsAt: string }).endsAt, scheduled.endsAt);
    assert.ok((cancelEvent?.newData as { cancelledAt: string }).cancelledAt);

    await assert.rejects(importBulletins([{ action: 'cancel', id: ids[0] }], database));
    assert.equal(await database.bulletinHistory.count({ where: { bulletinId: ids[0] } }), 2);
    await assert.rejects(importBulletins([{ action: 'cancel', id: ids[2] }], database));
    assert.equal((await database.bulletin.findUniqueOrThrow({ where: { id: ids[2] } })).cancelledAt, null);
    assert.equal(await database.bulletinHistory.count({ where: { bulletinId: ids[2] } }), 1);

    const concurrentUpdates = [
      { ...raceUpdate, title: 'Actualización concurrente A' },
      { ...raceUpdate, title: 'Actualización concurrente B' },
    ];
    const updateResults = await Promise.allSettled(
      concurrentUpdates.map(item => importBulletins([item], database)),
    );
    assert.equal(updateResults.filter(result => result.status === 'fulfilled').length, 2);
    const updateEvents: { oldData: unknown; newData: unknown }[] = await database.bulletinHistory.findMany({
      where: { bulletinId: ids[5], operation: 'UPDATE' },
    });
    assert.equal(updateEvents.length, 2);
    const firstUpdate = updateEvents.find(event =>
      (event.oldData as { title: string }).title === raceUpdate.title);
    assert.ok(firstUpdate);
    const nextUpdate = updateEvents.find(event =>
      (event.oldData as { title: string }).title === (firstUpdate.newData as { title: string }).title);
    assert.ok(nextUpdate);
    assert.equal(
      (await database.bulletin.findUniqueOrThrow({ where: { id: ids[5] } })).title,
      (nextUpdate.newData as { title: string }).title,
    );
    assert.deepEqual(
      updateEvents.map(event => (event.newData as { title: string }).title).sort(),
      concurrentUpdates.map(item => item.title).sort(),
    );

    const cancelResults = await Promise.allSettled([
      importBulletins([{ action: 'cancel', id: ids[6], reason: 'Cancelación A' }], database),
      importBulletins([{ action: 'cancel', id: ids[6], reason: 'Cancelación B' }], database),
    ]);
    assert.equal(cancelResults.filter(result => result.status === 'fulfilled').length, 1);
    assert.equal(cancelResults.filter(result => result.status === 'rejected').length, 1);
    assert.equal(await database.bulletinHistory.count({
      where: { bulletinId: ids[6], operation: 'CANCEL' },
    }), 1);

    const rollbackBulletin = makeBulletin(ids[7], date(-60_000), date(3_600_000));
    await assert.rejects(importBulletins([
      rollbackBulletin,
      { action: 'cancel', id: `${prefix}-missing` },
    ], database));
    assert.equal(await database.bulletin.findUnique({ where: { id: ids[7] } }), null);
    assert.equal(await database.bulletinHistory.count({ where: { bulletinId: ids[7] } }), 0);

    // A regular reimport may update content but must not reactivate a cancelled bulletin.
    await importBulletins([{ ...updatedActive, title: 'Corrección posterior' }], database);
    const stillCancelled = await database.bulletin.findUniqueOrThrow({ where: { id: ids[1] } });
    assert.ok(stillCancelled.cancelledAt);
    assert.equal(stillCancelled.startsAt.toISOString(), new Date(active.startsAt).toISOString());
    assert.equal(stillCancelled.endsAt.toISOString(), new Date(active.endsAt).toISOString());

    const feed = await alerts.get('0101');
    assert.equal(feed.status, 'manual');
    assert.deepEqual(feed.bulletins.map(item => item.id), [ids[4]]);
    assert.equal(Object.hasOwn(feed.bulletins[0], 'cancelledAt'), false);
  } finally {
    if (connected) {
      await database.bulletinHistory.deleteMany({ where: { bulletinId: { in: ids } } });
      await database.bulletin.deleteMany({ where: { id: { in: ids } } });
    }
    await alerts.onModuleDestroy();
    await database.$disconnect();
  }
});

test('integración: el backfill crea un evento inicial por boletín preexistente y es idempotente', {
  skip: !useDatabase,
}, async () => {
  const database = new PrismaClient();
  const id = `test-backfill-${randomUUID()}`;
  const bulletin: Bulletin = {
    id,
    canton: '0101',
    title: 'Boletín preexistente para backfill',
    hazard: 'flood',
    source: 'INAMHI',
    url: 'https://servicios.inamhi.gob.ec/alertas/',
    startsAt: '2020-01-01T09:00:00.000Z',
    endsAt: '2020-01-01T10:00:00.000Z',
    checkedAt: '2020-01-01T08:50:00.000Z',
  };
  let connected = false;

  try {
    await database.$connect();
    connected = true;
    await database.bulletin.create({
      data: {
        ...bulletin,
        startsAt: new Date(bulletin.startsAt),
        endsAt: new Date(bulletin.endsAt),
        checkedAt: new Date(bulletin.checkedAt),
      },
    });

    const migration = await readFile(resolve(
      process.cwd(),
      'apps/api/prisma/migrations/202612110001_bulletin_lifecycle_history/migration.sql',
    ), 'utf8');
    const start = migration.indexOf('-- BEGIN CREATE-HISTORY BACKFILL');
    const end = migration.indexOf('-- END CREATE-HISTORY BACKFILL');
    assert.ok(start >= 0 && end > start);
    const statement = migration.slice(start, end).replace('-- BEGIN CREATE-HISTORY BACKFILL', '').trim();
    const scopedStatement = statement.replace(
      'WHERE NOT EXISTS (',
      'WHERE b."id" = $1 AND NOT EXISTS (',
    );
    assert.notEqual(scopedStatement, statement);

    await database.$executeRawUnsafe(scopedStatement, id);
    await database.$executeRawUnsafe(scopedStatement, id);
    const events = await database.bulletinHistory.findMany({ where: { bulletinId: id } });
    assert.equal(events.length, 1);
    assert.equal(events[0].operation, 'CREATE');
    assert.equal(events[0].occurredAt.toISOString(), bulletin.checkedAt);
    assert.equal(events[0].oldData, null);
    assert.deepEqual(events[0].newData, {
      ...bulletin,
      cancelledAt: null,
      cancellationReason: null,
    });
  } finally {
    if (connected) {
      await database.bulletinHistory.deleteMany({ where: { bulletinId: id } });
      await database.bulletin.deleteMany({ where: { id } });
    }
    await database.$disconnect();
  }
});
