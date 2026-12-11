import Storage from 'expo-sqlite/kv-store';

export async function readLocal<T>(key: string): Promise<T | null> {
  try {
    const data = await Storage.getItem(key);
    return data ? JSON.parse(data) : null;
  } catch {
    return null;
  }
}

export async function saveLocal(key: string, value: unknown) {
  try { await Storage.setItem(key, JSON.stringify(value)); }
  catch { console.warn('Almacenamiento local no disponible.'); }
}
