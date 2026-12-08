import { db, hasDb } from './db.js'

type Bucket = { calls: number; errors: number; ms: number }
const pending = new Map<string, Bucket>()
const minuteCounts = new Map<number, number>()
export let peakRpm = 0

export function recordCall(endpoint: string, ms: number, ok: boolean) {
  const b = pending.get(endpoint) ?? { calls: 0, errors: 0, ms: 0 }
  b.calls++
  b.ms += Math.round(ms)
  if (!ok) b.errors++
  pending.set(endpoint, b)
  const minute = Math.floor(Date.now() / 60_000)
  const n = (minuteCounts.get(minute) ?? 0) + 1
  minuteCounts.set(minute, n)
  if (n > peakRpm) peakRpm = n
  for (const k of minuteCounts.keys()) if (k < minute - 5) minuteCounts.delete(k)
}

export function currentRpm() {
  return minuteCounts.get(Math.floor(Date.now() / 60_000)) ?? 0
}

export async function flushStats() {
  if (!hasDb() || pending.size === 0) return
  const rows = [...pending.entries()]
  pending.clear()
  for (const [endpoint, b] of rows) {
    await db()`insert into api_calls (day, endpoint, calls, errors, total_ms)
      values (current_date, ${endpoint}, ${b.calls}, ${b.errors}, ${b.ms})
      on conflict (day, endpoint) do update set
        calls = api_calls.calls + excluded.calls,
        errors = api_calls.errors + excluded.errors,
        total_ms = api_calls.total_ms + excluded.total_ms`.catch((e) => console.error('stats flush', e.message))
  }
}
