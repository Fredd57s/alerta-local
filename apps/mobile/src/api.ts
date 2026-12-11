import { Platform } from 'react-native';
import type { AlertFeed, Forecast, Place } from '@alerta/contracts';

const baseUrl = process.env.EXPO_PUBLIC_API_URL ||
  (Platform.OS === 'android' ? 'http://10.0.2.2:3000' : 'http://localhost:3000');

async function request<T>(path: string): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 11000);
  try {
    const response = await fetch(baseUrl.replace(/\/$/, '') + path, { signal: controller.signal });
    if (!response.ok) throw new Error('API ' + response.status);
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

export const getPlaces = () => request<Place[]>('/locations');
export const getForecast = (place: Place) =>
  request<Forecast>('/forecast?lat=' + place.latitude.toFixed(3) + '&lon=' + place.longitude.toFixed(3));
export const getAlerts = (canton: string) => request<AlertFeed>('/alerts?cantonId=' + canton);
