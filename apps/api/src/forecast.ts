import { BadRequestException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import type { Forecast } from '@alerta/contracts';

interface WeatherResponse {
  timezone: string;
  hourly: {
    time: number[];
    precipitation_probability: (number | null)[];
    precipitation: (number | null)[];
  };
}

export function coordinate(value: unknown, limit: number) {
  if (typeof value !== 'string' || !/^-?\d+(\.\d+)?$/.test(value) || Math.abs(Number(value)) > limit) {
    throw new BadRequestException('Coordenadas inválidas.');
  }
  return Number(value).toFixed(3);
}

export function normalizeForecast(data: WeatherResponse, now: number): Forecast {
  const { time, precipitation_probability: chance, precipitation } = data.hourly;
  if (!data.timezone || time.length < 25) throw new Error('Incomplete forecast');
  new Intl.DateTimeFormat('es-EC', { timeZone: data.timezone });
  // Open-Meteo labels hourly precipitation at the end of the preceding hour.
  const hours = time.slice(1, 25).map((end, index) => {
    const probability = chance[index + 1];
    const amount = precipitation[index + 1];
    if (!Number.isFinite(end) || end - time[index] !== 3600 ||
        (probability !== null && (!Number.isFinite(probability) || probability < 0 || probability > 100)) ||
        (amount !== null && (!Number.isFinite(amount) || amount < 0))) {
      throw new Error('Invalid forecast');
    }
    return { start: end - 3600, probability, precipitation: amount };
  });
  if (Math.abs(hours[0].start * 1000 - now) > 3600000) throw new Error('Stale forecast');
  return { fetchedAt: now, timeZone: data.timezone, hours };
}

@Injectable()
export class ForecastService {
  private readonly cache = new Map<string, Forecast>();

  async get(lat: unknown, lon: unknown): Promise<Forecast> {
    const latitude = coordinate(lat, 90);
    const longitude = coordinate(lon, 180);
    const key = latitude + ',' + longitude;
    const cached = this.cache.get(key);
    const now = Date.now();
    if (cached && now - cached.fetchedAt < 600_000 && now < (cached.hours[0].start + 3600) * 1000) {
      return cached;
    }
    const params = new URLSearchParams({
      latitude, longitude, hourly: 'precipitation_probability,precipitation',
      forecast_hours: '25', timezone: 'auto', timeformat: 'unixtime',
    });
    try {
      const response = await fetch('https://api.open-meteo.com/v1/forecast?' + params, {
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) throw new Error('Weather provider unavailable');
      const forecast = normalizeForecast(await response.json() as WeatherResponse, Date.now());
      if (this.cache.size >= 256) this.cache.delete(this.cache.keys().next().value!);
      this.cache.set(key, forecast);
      return forecast;
    } catch {
      throw new ServiceUnavailableException('Pronóstico temporalmente no disponible.');
    }
  }
}
