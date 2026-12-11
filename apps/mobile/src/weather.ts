import type { Forecast, ForecastHour, Place } from '@alerta/contracts';

export const cuenca: Place = {
  name: 'Cuenca', province: 'Azuay', latitude: -2.8974, longitude: -79.0045, canton: '0101',
};

export const localTime = (seconds: number, timeZone: string) =>
  new Date(seconds * 1000).toLocaleTimeString('es-EC', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

export const period = (hour: ForecastHour, zone: string) =>
  localTime(hour.start, zone) + ' – ' + localTime(hour.start + 3600, zone);

export function hourLabel(hour: ForecastHour) {
  return hour.probability === null ? 'Sin dato' : hour.probability + ' %';
}

export const placeKey = (place: Place) => place.latitude.toFixed(3) + ':' + place.longitude.toFixed(3);

export function simulatedForecast(): Forecast {
  const probabilities = [40, 70, 60, 30, 20, 15, 20, 10, 5, 0, 0, 0, 0, 5, 10, 20, 20, 15, 30, 20, 30, 40, 40, 50];
  const start = Date.UTC(2026, 0, 1, 20);
  return {
    timeZone: 'America/Guayaquil',
    fetchedAt: start,
    hours: probabilities.map((probability, index) => ({
      start: start / 1000 + index * 3600, probability, precipitation: index === 1 ? 6.2 : null,
    })),
  };
}
