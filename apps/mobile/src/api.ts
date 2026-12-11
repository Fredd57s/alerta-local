import { Platform } from 'react-native';
import type { AlertFeed, AssistantRequest, AssistantResponse, Forecast, Place } from '@alerta/contracts';

const baseUrl = process.env.EXPO_PUBLIC_API_URL ||
  (Platform.OS === 'android' ? 'http://10.0.2.2:3000' : 'http://localhost:3000');

async function request<T>(path: string, init?: RequestInit, timeoutMs = 11000): Promise<T> {
  const controller = new AbortController();
  const external = init?.signal;
  const onAbort = () => controller.abort();
  if (external) {
    if (external.aborted) controller.abort();
    else external.addEventListener('abort', onAbort, { once: true });
  }
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(baseUrl.replace(/\/$/, '') + path, { ...init, signal: controller.signal });
    if (!response.ok) throw new Error('API ' + response.status);
    return await response.json();
  } finally {
    clearTimeout(timer);
    external?.removeEventListener('abort', onAbort);
  }
}

export const getPlaces = () => request<Place[]>('/locations');
export const getForecast = (place: Place) =>
  request<Forecast>('/forecast?lat=' + place.latitude.toFixed(3) + '&lon=' + place.longitude.toFixed(3));
export const getAlerts = (canton: string) => request<AlertFeed>('/alerts?cantonId=' + canton);
export const askAssistant = (payload: AssistantRequest, signal?: AbortSignal) =>
  request<AssistantResponse>('/assistant', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  }, 12000);
