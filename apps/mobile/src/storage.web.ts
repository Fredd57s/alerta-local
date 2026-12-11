export async function readLocal<T>(key: string): Promise<T | null> {
  try { return JSON.parse(localStorage.getItem(key) || 'null'); }
  catch { return null; }
}

export async function saveLocal(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); }
  catch { console.warn('Almacenamiento local no disponible.'); }
}
