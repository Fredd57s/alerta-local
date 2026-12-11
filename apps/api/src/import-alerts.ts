import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import { Prisma, PrismaClient } from '@prisma/client';
import type { Bulletin } from '@alerta/contracts';
import { validateBulletin } from './alerts';

export interface BulletinCancellation {
  action: 'cancel';
  id: string;
  reason?: string;
}

type BulletinImport = Bulletin | BulletinCancellation;

function validateCancellation(value: unknown): BulletinCancellation {
  if (!value || typeof value !== 'object') throw new Error('Datos de cancelación inválidos.');
  const candidate = value as Record<string, unknown>;
  if (candidate.action !== 'cancel' || typeof candidate.id !== 'string' || !candidate.id.trim()) {
    throw new Error('Indica action "cancel" y el ID del boletín.');
  }
  if (candidate.reason !== undefined &&
      (typeof candidate.reason !== 'string' || !candidate.reason.trim())) {
    throw new Error('El motivo de cancelación debe ser una cadena no vacía.');
  }
  return {
    action: 'cancel',
    id: candidate.id,
    ...(typeof candidate.reason === 'string' ? { reason: candidate.reason.trim() } : {}),
  };
}

export function parseBulletinImport(data: unknown): BulletinImport[] {
  if (!Array.isArray(data)) throw new Error('Se espera una lista de boletines o cancelaciones.');
  const entries = data.map((item): BulletinImport => {
    if (item && typeof item === 'object' && (item as Record<string, unknown>).action === 'cancel') {
      return validateCancellation(item);
    }
    return validateBulletin(item as Bulletin);
  });
  if (new Set(entries.map(item => item.id)).size !== entries.length) {
    throw new Error('Hay identificadores repetidos.');
  }
  return entries;
}

function snapshot(row: {
  id: string;
  canton: string;
  title: string;
  hazard: string;
  source: string;
  url: string;
  startsAt: Date;
  endsAt: Date;
  checkedAt: Date;
  cancelledAt: Date | null;
  cancellationReason: string | null;
}): Prisma.InputJsonObject {
  return {
    id: row.id,
    canton: row.canton,
    title: row.title,
    hazard: row.hazard,
    source: row.source,
    url: row.url,
    startsAt: row.startsAt.toISOString(),
    endsAt: row.endsAt.toISOString(),
    checkedAt: row.checkedAt.toISOString(),
    cancelledAt: row.cancelledAt?.toISOString() ?? null,
    cancellationReason: row.cancellationReason,
  };
}

function differs(current: {
  canton: string; title: string; hazard: string; source: string; url: string;
  startsAt: Date; endsAt: Date; checkedAt: Date;
}, next: Bulletin) {
  return current.canton !== next.canton || current.title !== next.title ||
    current.hazard !== next.hazard || current.source !== next.source || current.url !== next.url ||
    current.startsAt.getTime() !== Date.parse(next.startsAt) ||
    current.endsAt.getTime() !== Date.parse(next.endsAt) ||
    current.checkedAt.getTime() !== Date.parse(next.checkedAt);
}

function isSerializationConflict(error: unknown) {
  return typeof error === 'object' && error !== null && 'code' in error &&
    (error as { code?: unknown }).code === 'P2034';
}

export async function importBulletins(data: unknown, database: PrismaClient) {
  const entries = parseBulletinImport(data);
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      await database.$transaction(async transaction => {
        for (const entry of entries) {
          if ('action' in entry) {
            const current = await transaction.bulletin.findUnique({ where: { id: entry.id } });
            if (!current) throw new Error(`No existe el boletín ${entry.id}.`);
            if (current.cancelledAt) throw new Error(`El boletín ${entry.id} ya está cancelado.`);

            const cancelledAt = new Date();
            if (current.endsAt <= cancelledAt) {
              throw new Error(`El boletín ${entry.id} ya venció y no se puede cancelar.`);
            }
            const cancellationReason = entry.reason ?? null;
            const result = await transaction.bulletin.updateMany({
              where: { id: entry.id, cancelledAt: null },
              data: { cancelledAt, cancellationReason, checkedAt: cancelledAt },
            });
            if (result.count !== 1) throw new Error(`El boletín ${entry.id} ya está cancelado.`);
            const cancelled = { ...current, cancelledAt, cancellationReason, checkedAt: cancelledAt };
            await transaction.bulletinHistory.create({
              data: {
                bulletinId: entry.id,
                operation: 'CANCEL',
                reason: cancellationReason,
                oldData: snapshot(current),
                newData: snapshot(cancelled),
              },
            });
            continue;
          }

          const current = await transaction.bulletin.findUnique({ where: { id: entry.id } });
          if (!current) {
            const created = await transaction.bulletin.create({
              data: {
                ...entry,
                startsAt: new Date(entry.startsAt),
                endsAt: new Date(entry.endsAt),
                checkedAt: new Date(entry.checkedAt),
              },
            });
            await transaction.bulletinHistory.create({
              data: {
                bulletinId: created.id,
                operation: 'CREATE',
                oldData: Prisma.DbNull,
                newData: snapshot(created),
              },
            });
            continue;
          }

          if (!differs(current, entry)) continue;
          const updated = await transaction.bulletin.update({
            where: { id: entry.id },
            data: {
              canton: entry.canton,
              title: entry.title,
              hazard: entry.hazard,
              source: entry.source,
              url: entry.url,
              startsAt: new Date(entry.startsAt),
              endsAt: new Date(entry.endsAt),
              checkedAt: new Date(entry.checkedAt),
            },
          });
          await transaction.bulletinHistory.create({
            data: {
              bulletinId: updated.id,
              operation: 'UPDATE',
              oldData: snapshot(current),
              newData: snapshot(updated),
            },
          });
        }
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
      return entries.length;
    } catch (error) {
      if (!isSerializationConflict(error) || attempt === 3) throw error;
      await new Promise(resolve => setTimeout(resolve, 10 * (attempt + 1)));
    }
  }
  throw new Error('No se pudo completar la importación después de varios conflictos concurrentes.');
}

async function run() {
  const path = process.argv[2];
  if (!path) throw new Error('Indica la ruta al archivo JSON.');
  const data = JSON.parse(await readFile(path, 'utf8'));
  const database = new PrismaClient();
  try {
    const count = await importBulletins(data, database);
    console.log('Boletines procesados:', count);
  } finally {
    await database.$disconnect();
  }
}

if (require.main === module) {
  run().catch(error => { console.error(error.message); process.exitCode = 1; });
}
