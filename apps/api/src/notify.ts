import { config } from './config.js'
import { db, getSetting, hasDb } from './db.js'
import { walletTokens } from './pricing.js'

export type AlertSettings = { intervalMin: number; cooldownHours: number; quietStart: number; quietEnd: number }
export const DEFAULT_ALERTS: AlertSettings = { intervalMin: 5, cooldownHours: 24, quietStart: 22, quietEnd: 7 }

export async function sendPush(to: string, title: string, body: string, data: Record<string, unknown>) {
  const headers: Record<string, string> = { 'content-type': 'application/json', accept: 'application/json' }
  if (config.EXPO_ACCESS_TOKEN) headers.authorization = `Bearer ${config.EXPO_ACCESS_TOKEN}`
  const res = await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers,
    body: JSON.stringify({ to, title, body, data, sound: 'default', channelId: 'goals', priority: 'high' }),
    signal: AbortSignal.timeout(10_000),
  })
  const json = (await res.json().catch(() => ({}))) as { data?: { status?: string } }
  return res.ok && json.data?.status !== 'error'
}

function localHour(tz: string | null) {
  try {
    return Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: tz ?? 'Africa/Lagos' }).format(new Date()))
  } catch {
    return new Date().getUTCHours() + 1
  }
}

function inQuietHours(hour: number, s: AlertSettings) {
  return s.quietStart > s.quietEnd ? hour >= s.quietStart || hour < s.quietEnd : hour >= s.quietStart && hour < s.quietEnd
}

function fmt(n: number, currency: string) {
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency, maximumFractionDigits: 0 }).format(n)
  } catch {
    return `${Math.round(n).toLocaleString('en-US')} ${currency}`
  }
}

/** Sends "your wallet covers it" when a wallet's offered tokens are worth at least a goal's price. */
export async function checkGoals() {
  if (!hasDb()) return
  const s = await getSetting('alerts', DEFAULT_ALERTS)
  const goals = await db()`select g.*, u.push_token, u.tz from goals g join users u on u.wallet = g.wallet
    where g.status = 'active' and g.alert and u.push_enabled and u.push_token is not null
      and (g.last_alert_at is null or g.last_alert_at < now() - make_interval(hours => ${s.cooldownHours}))
    order by g.wallet limit 500`
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const byWallet = new Map<string, any[]>()
  for (const g of goals) byWallet.set(g.wallet, [...(byWallet.get(g.wallet) ?? []), g])
  for (const [wallet, list] of byWallet) {
    if (inQuietHours(localHour(list[0].tz), s)) continue
    for (const g of list) {
      try {
        const tokens = await walletTokens(wallet, String(g.currency).toLowerCase())
        const offered = tokens.filter((t) => t.status === 'offered' && t.valueFiat)
        const total = offered.reduce((sum, t) => sum + (t.valueFiat ?? 0), 0)
        if (total < Number(g.price)) continue
        const best = offered.find((t) => (t.valueFiat ?? 0) >= Number(g.price)) ?? offered[0]
        const needed = best?.priceFiat ? Number(g.price) / best.priceFiat : null
        const body = needed && best ? `${fmt(Number(g.price), g.currency)} is ${needed.toLocaleString('en-US', { maximumSignificantDigits: 3 })} ${best.symbol} today.` : `${fmt(Number(g.price), g.currency)} is within reach today.`
        const ok = await sendPush(g.push_token, `Your wallet covers ${g.name}`, body, { goalId: g.id, url: `worthit://goals/${g.id}` })
        await db()`insert into push_log (wallet, goal_id, kind, ok) values (${wallet}, ${g.id}, 'covers', ${ok})`
        if (ok) await db()`update goals set last_alert_at = now() where id = ${g.id}`
      } catch (e) {
        console.warn('goal check', g.id, (e as Error).message)
      }
    }
  }
}

let timer: NodeJS.Timeout | null = null
export async function startGoalWorker() {
  const s = await getSetting('alerts', DEFAULT_ALERTS)
  if (timer) clearInterval(timer)
  timer = setInterval(() => void checkGoals().catch((e) => console.error('goal worker', e.message)), Math.max(1, s.intervalMin) * 60_000)
}
