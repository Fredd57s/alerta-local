import {
  BadGatewayException, BadRequestException, GatewayTimeoutException,
  Injectable, ServiceUnavailableException,
} from '@nestjs/common';
import type { Forecast, ForecastHour } from '@alerta/contracts';

const hourSeconds = 3600;
const horizon = 24;
const cacheDurationMs = 600_000;
const cacheLimit = 256;
const timeoutMs = 8_000;

export function coordinate(value: unknown, limit: number) {
  if (typeof value !== 'string' || !/^-?\d+(\.\d+)?$/.test(value) || Math.abs(Number(value)) > limit) {
    throw new BadRequestException('Coordenadas inválidas.');
  }
  return Number(value).toFixed(3);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function measurement(series: unknown, index: number, max: number) {
  if (series == null) return null;
  if (!Array.isArray(series)) throw new Error('Invalid weather series');
  const value: unknown = series[index];
  if (value == null) return null;
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > max) {
    throw new Error('Invalid weather measurement');
  }
  return value;
}

export function normalizeForecast(data: unknown, now: number): Forecast {
  if (!isRecord(data) || typeof data.timezone !== 'string' || !isRecord(data.hourly)) {
    throw new Error('Invalid forecast');
  }
  new Intl.DateTimeFormat('es-EC', { timeZone: data.timezone });
  const { time, precipitation_probability: chance, precipitation } = data.hourly;
  if (!Array.isArray(time) || !Number.isSafeInteger(time[0])) throw new Error('Invalid timeline');

  // One spare hour covers a request that finishes just after the hour changes.
  const offset = Math.floor((now / 1000 - time[0]) / hourSeconds);
  if (offset < 0 || offset > 1 || time.length < offset + horizon + 1) {
    throw new Error('Forecast does not cover the current window');
  }

  const hours: ForecastHour[] = [];
  for (let i = offset; i < offset + horizon; i++) {
    const start = time[0] + i * hourSeconds;
    if (time[i] !== start || time[i + 1] !== start + hourSeconds) throw new Error('Invalid interval');
    // Open-Meteo labels both measurements at the end of the preceding hour.
    hours.push({
      start,
      probability: measurement(chance, i + 1, 100),
      precipitation: measurement(precipitation, i + 1, Infinity),
    });
  }
  if (hours.every(hour => hour.probability === null && hour.precipitation === null)) {
    throw new Error('No weather measurements');
  }
  return { fetchedAt: now, timeZone: data.timezone, hours };
}

@Injectable()
export class ForecastService {
  private readonly cache = new Map<string, Forecast>();
  private readonly pending = new Map<string, Promise<Forecast>>();

  async get(lat: unknown, lon: unknown): Promise<Forecast> {
    const latitude = coordinate(lat, 90);
    const longitude = coordinate(lon, 180);
    const key = latitude + ',' + longitude;
    const cached = this.cache.get(key);
    const now = Date.now();
    if (cached && now >= cached.fetchedAt && now - cached.fetchedAt < cacheDurationMs &&
        now < (cached.hours[0].start + hourSeconds) * 1000) {
      return cached;
    }
    this.cache.delete(key);
    const running = this.pending.get(key);
    if (running) return running;

    const request = this.fetchForecast(latitude, longitude).then(forecast => {
      if (this.cache.size >= cacheLimit) this.cache.delete(this.cache.keys().next().value!);
      this.cache.set(key, forecast);
      return forecast;
    }).finally(() => this.pending.delete(key));
    this.pending.set(key, request);
    return request;
  }

  private async fetchForecast(latitude: string, longitude: string): Promise<Forecast> {
    const params = new URLSearchParams({
      latitude, longitude, hourly: 'precipitation_probability,precipitation',
      forecast_hours: String(horizon + 2), timezone: 'auto', timeformat: 'unixtime',
    });
    const signal = AbortSignal.timeout(timeoutMs);
    let data: unknown;
    try {
      const response = await fetch('https://api.open-meteo.com/v1/forecast?' + params, { signal });
      if (!response.ok) throw new Error('Weather provider unavailable');
      data = await response.json();
    } catch (error) {
      if (signal.aborted || (error instanceof Error && error.name === 'TimeoutError')) {
        throw new GatewayTimeoutException('El servicio meteorológico tardó demasiado en responder.');
      }
      if (error instanceof SyntaxError) throw new BadGatewayException('Respuesta meteorológica inválida.');
      throw new ServiceUnavailableException('Pronóstico temporalmente no disponible.');
    }
    try {
      return normalizeForecast(data, Date.now());
    } catch {
      throw new BadGatewayException('El pronóstico recibido no cubre las próximas 24 horas con datos válidos.');
    }
  }
}
