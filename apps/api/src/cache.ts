type Entry = { value: unknown; expires: number }

const store = new Map<string, Entry>()
const inflight = new Map<string, Promise<unknown>>()
export const cacheStats = { hits: 0, misses: 0 }

export async function cached<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
  const now = Date.now()
  const hit = store.get(key)
  if (hit && hit.expires > now) {
    cacheStats.hits++
    return hit.value as T
  }
  const running = inflight.get(key)
  if (running) return running as Promise<T>
  cacheStats.misses++
  const promise = load()
    .then((value) => {
      store.set(key, { value, expires: Date.now() + ttlMs })
      return value
    })
    .finally(() => inflight.delete(key))
  inflight.set(key, promise)
  if (store.size > 5000) {
    for (const [k, v] of store) if (v.expires < now) store.delete(k)
  }
  return promise
}
