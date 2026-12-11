import { BadRequestException, Injectable, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import type { AlertFeed, Bulletin, Hazard } from '@alerta/contracts';
import { places } from './locations';

export function isKnownCanton(value: unknown): value is string {
  return typeof value === 'string' && places.some(place => place.canton === value);
}

export function validateBulletin(value: Bulletin) {
  const { id, canton, title, hazard, source, url, startsAt, endsAt, checkedAt } = value;
  if (![id, title, source, url].every(field => typeof field === 'string' && field.trim()) ||
      !isKnownCanton(canton) || !['rain', 'flood', 'sinkhole'].includes(hazard)) {
    throw new Error('Datos del boletín incompletos o inválidos.');
  }
  const link = new URL(url);
  if (link.protocol !== 'https:' || !link.hostname.endsWith('.gob.ec') || link.username || link.password) {
    throw new Error('Se requiere un enlace oficial HTTPS bajo gob.ec.');
  }
  for (const date of [startsAt, endsAt, checkedAt]) {
    if (!/(Z|[+-]\d\d:\d\d)$/.test(date) || !Number.isFinite(Date.parse(date))) {
      throw new Error('Incluye fechas ISO con zona horaria.');
    }
  }
  if (Date.parse(startsAt) >= Date.parse(endsAt) || Date.parse(checkedAt) > Date.now()) {
    throw new Error('Revisa la vigencia y la fecha de revisión.');
  }
  return { id, canton, title, hazard, source, url, startsAt, endsAt, checkedAt };
}

@Injectable()
export class AlertsService implements OnModuleDestroy {
  private readonly database = process.env.DATABASE_URL ? new PrismaClient() : null;

  async get(canton: string): Promise<AlertFeed> {
    if (!isKnownCanton(canton)) throw new BadRequestException('Elige un cantón del catálogo.');
    const unavailable: AlertFeed = { status: 'unavailable', bulletins: [] };
    if (!this.database) return unavailable;
    try {
      const now = new Date();
      const rows = await this.database.bulletin.findMany({
        where: { canton, cancelledAt: null, startsAt: { lte: now }, endsAt: { gt: now } },
        orderBy: { endsAt: 'asc' },
      });
      return {
        status: 'manual',
        bulletins: rows.map(row => {
          const { cancelledAt: _cancelledAt, cancellationReason: _cancellationReason, ...bulletin } = row;
          return {
            ...bulletin, hazard: row.hazard as Hazard, startsAt: row.startsAt.toISOString(),
            endsAt: row.endsAt.toISOString(), checkedAt: row.checkedAt.toISOString(),
          };
        }),
      };
    } catch {
      return unavailable;
    }
  }

  async onModuleDestroy() {
    await this.database?.$disconnect();
  }
}
