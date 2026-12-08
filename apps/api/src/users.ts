import { db } from './db.js'
import { getHoldings, isGenesisHolder } from './solana.js'
import { skrToken } from './tokens.js'

export async function touchUser(wallet: string) {
  const [u] = await db()`insert into users (wallet) values (${wallet})
    on conflict (wallet) do update set last_seen = now() returning *`
  if (!u.genesis_checked_at || Date.now() - new Date(u.genesis_checked_at).getTime() > 6 * 3600_000) {
    return refreshPerks(wallet)
  }
  return u
}

/** Seeker perks: Genesis Token holders pay no Worth It fee; SKR holders see SKR first. */
export async function refreshPerks(wallet: string) {
  const [genesis, holdings, skr] = await Promise.all([
    isGenesisHolder(wallet).catch(() => false),
    getHoldings(wallet).catch(() => []),
    skrToken(),
  ])
  const holdsSkr = !!skr && holdings.some((h) => h.mint === skr.mint && h.amount > 0)
  const [u] = await db()`update users set is_genesis = ${genesis}, holds_skr = ${holdsSkr}, genesis_checked_at = now()
    where wallet = ${wallet} returning *`
  return u
}

export function publicUser(u: Record<string, unknown>) {
  return {
    wallet: u.wallet,
    currency: u.currency,
    isGenesis: u.is_genesis,
    holdsSkr: u.holds_skr,
    pushEnabled: u.push_enabled,
    hasPushToken: !!u.push_token,
  }
}
