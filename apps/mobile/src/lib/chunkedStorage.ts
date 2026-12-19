/**
 * Adaptador de almacenamiento para la sesión de Supabase.
 * SecureStore limita ~2 KB por valor y la sesión JWT puede superarlo, así que se parte en trozos.
 */
export interface KeyValueBackend {
  getItemAsync(key: string): Promise<string | null>;
  setItemAsync(key: string, value: string): Promise<void>;
  deleteItemAsync(key: string): Promise<void>;
}

const CHUNK_SIZE = 1500;
const countKey = (key: string) => `${key}.n`;
const chunkKey = (key: string, i: number) => `${key}.${i}`;

export function createChunkedStorage(backend: KeyValueBackend) {
  async function removeItem(key: string): Promise<void> {
    const n = Number((await backend.getItemAsync(countKey(key))) ?? 0);
    for (let i = 0; i < n; i++) await backend.deleteItemAsync(chunkKey(key, i));
    await backend.deleteItemAsync(countKey(key));
  }
  return {
    async getItem(key: string): Promise<string | null> {
      const n = Number((await backend.getItemAsync(countKey(key))) ?? 0);
      if (!n) return null;
      const parts: string[] = [];
      for (let i = 0; i < n; i++) {
        const p = await backend.getItemAsync(chunkKey(key, i));
        if (p === null) return null; // almacenamiento corrupto → tratar como sin sesión
        parts.push(p);
      }
      return parts.join("");
    },
    async setItem(key: string, value: string): Promise<void> {
      await removeItem(key);
      const chunks = value.match(new RegExp(`.{1,${CHUNK_SIZE}}`, "gs")) ?? [];
      for (let i = 0; i < chunks.length; i++) await backend.setItemAsync(chunkKey(key, i), chunks[i]!);
      await backend.setItemAsync(countKey(key), String(chunks.length));
    },
    removeItem,
  };
}
