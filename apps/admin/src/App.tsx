import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { api, auth, fmt } from './api'

function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label="Worth It">
      <rect width="100" height="100" rx="24" fill="#FF5B1F" />
      <g transform="translate(50 50) scale(0.8) translate(-50 -50)">
        <g transform="translate(3.5 0) rotate(-18 50 50)">
          <path d="M8 50 L31 25 H60 A25 25 0 0 1 60 75 H31 Z" fill="#121212" />
          <circle cx="29" cy="50" r="5.5" fill="#FF5B1F" />
          <circle cx="60" cy="50" r="12.5" fill="none" stroke="#FF5B1F" strokeWidth="4.5" />
        </g>
      </g>
    </svg>
  )
}

type Page = 'overview' | 'tokens' | 'payments' | 'payouts' | 'users'
const PAGES: { id: Page; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'tokens', label: 'Tokens and risk' },
  { id: 'payments', label: 'Payments and splits' },
  { id: 'payouts', label: 'Naira payouts' },
  { id: 'users', label: 'Users, goals and alerts' },
]

function usePage(): [Page, (p: Page) => void] {
  const read = () => (PAGES.find((p) => `#${p.id}` === location.hash)?.id ?? 'overview') as Page
  const [page, setPage] = useState<Page>(read)
  useEffect(() => {
    const on = () => setPage(read())
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return [page, (p) => (location.hash = p)]
}

function useLoad<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const reload = useCallback(() => {
    if (!path) return
    setError(null)
    api<T>(path).then(setData, (e: Error) => setError(e.message))
  }, [path])
  useEffect(reload, [reload])
  return { data, error, reload }
}

export function App() {
  const [token, setToken] = useState(auth.get())
  const [page, setPage] = usePage()
  useEffect(() => {
    const out = () => setToken(null)
    window.addEventListener('wi-logout', out)
    return () => window.removeEventListener('wi-logout', out)
  }, [])
  if (!token) return <Login onDone={setToken} />
  return (
    <div className="shell">
      <aside className="side">
        <div className="brand">
          <LogoMark />
          worth it<span className="dot">.</span> <span className="sub">admin</span>
          <span className="chip">MAINNET</span>
        </div>
        <nav aria-label="Admin">
          {PAGES.map((p) => (
            <a key={p.id} href={`#${p.id}`} aria-current={page === p.id ? 'page' : undefined} onClick={() => setPage(p.id)}>
              {p.label}
            </a>
          ))}
        </nav>
        <div className="keybox">
          <b>Keys live on the server</b>
          <span>CoinGecko, Helius and the fee wallet are Railway variables. None ship in the APK.</span>
          <button className="link" onClick={() => (auth.clear(), setToken(null))}>
            Sign out
          </button>
        </div>
      </aside>
      <main className="main">
        {page === 'overview' && <Overview />}
        {page === 'tokens' && <Tokens />}
        {page === 'payments' && <Payments />}
        {page === 'payouts' && <Payouts />}
        {page === 'users' && <Users />}
      </main>
    </div>
  )
}

function Login({ onDone }: { onDone: (t: string) => void }) {
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const { token } = await api<{ token: string }>('/login', { method: 'POST', body: JSON.stringify({ password }) })
      auth.set(token)
      onDone(token)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="login">
      <form onSubmit={submit} className="card loginCard">
        <div className="brand">
          <LogoMark />
          worth it<span className="dot">.</span> <span className="sub">admin</span>
        </div>
        <label htmlFor="pw">Admin password</label>
        <input id="pw" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        {error && <p className="err">{error}</p>}
        <button className="btn" disabled={busy || !password}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </div>
  )
}

function Head({ kicker, title, right }: { kicker: string; title: string; right?: ReactNode }) {
  return (
    <header className="head">
      <div>
        <span className="kicker">{kicker}</span>
        <h1>{title}</h1>
      </div>
      {right}
    </header>
  )
}

function Status({ s }: { s: string }) {
  const map: Record<string, string> = { confirmed: 'ok', offered: 'ok', paid: 'ok', pending: 'warn', waiting: 'warn', sent: 'warn', review: 'warn', built: 'warn', failed: 'bad', hidden: 'bad', expired: 'bad' }
  return <span className={`status ${map[s] ?? 'warn'}`}>{s[0].toUpperCase() + s.slice(1)}</span>
}

function Loading({ error }: { error: string | null }) {
  return <p className={error ? 'err' : 'muted'}>{error ?? 'Loading…'}</p>
}

// Overview ----------------------------------------------------------------------------------------------------------

type OverviewData = {
  days: number
  scans: number
  scansChange: number | null
  paidUsdc: number
  payments: number
  splits: number
  feesUsdc: number
  newWallets: number
  genesisHolders: number
  totalWallets: number
  cgCallsThisMonth: number
  cgPlan: string
  cgKeySet: boolean
  perDay: { label: string; usdc: number }[]
  currencies: { currency: string; n: number }[]
  endpoints: { endpoint: string; calls: number; errors: number; avg_ms: number }[]
  cacheHitRate: number | null
  rpmNow: number
  rpmPeak: number
  sponsor: { address: string | null; balanceSol: number | null; spent24hSol: number; dailyCapSol: number; perWalletDailyTx: number }
}

function Overview() {
  const [days, setDays] = useState(7)
  const { data, error } = useLoad<OverviewData>(`/overview?days=${days}`)
  const [hover, setHover] = useState<number | null>(null)
  const quota = data?.cgPlan === 'pro' ? 500_000 : 10_000
  return (
    <>
      <Head
        kicker={new Date().toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).toUpperCase()}
        title="Overview"
        right={
          <div className="seg" role="group" aria-label="Time range">
            {[1, 7, 30].map((d) => (
              <button key={d} aria-pressed={days === d} onClick={() => setDays(d)}>
                {d === 1 ? '24h' : `${d} days`}
              </button>
            ))}
          </div>
        }
      />
      {!data ? (
        <Loading error={error} />
      ) : (
        <>
          <div className="kpis">
            <div>
              <span>Price tags scanned</span>
              <b>{fmt.num(data.scans)}</b>
              <small className={data.scansChange && data.scansChange > 0 ? 'up' : ''}>
                {data.scansChange == null ? 'no earlier data' : `${data.scansChange > 0 ? '▲' : '▼'} ${Math.abs(Math.round(data.scansChange * 100))}% vs previous`}
              </small>
            </div>
            <div>
              <span>Paid through Worth It</span>
              <b>
                {fmt.num(data.paidUsdc, 2)} <i>USDC</i>
              </b>
              <small>
                {data.payments} payments · {data.splits} splits
              </small>
            </div>
            <div>
              <span>New wallets</span>
              <b>{fmt.num(data.newWallets)}</b>
              <small>
                {data.genesisHolders} of {data.totalWallets} hold a Genesis Token
              </small>
            </div>
            <div>
              <span>CoinGecko calls, this month</span>
              <b>{fmt.num(data.cgCallsThisMonth)}</b>
              <small className="meter">
                <span>
                  <span style={{ width: `${Math.min(100, (data.cgCallsThisMonth / quota) * 100)}%` }} />
                </span>
                {data.cgKeySet ? `${data.cgPlan} key` : 'no key set'}
              </small>
            </div>
          </div>

          <div className="row">
            <section className="card grow2">
              <div className="cardHead">
                <h2>USDC received by shops and friends, per day</h2>
                <span className="mono muted">{hover != null ? `${data.perDay[hover].label} · ${fmt.num(data.perDay[hover].usdc, 2)} USDC` : ''}</span>
              </div>
              <div className="bars">
                {data.perDay.map((d, i) => {
                  const max = Math.max(1, ...data.perDay.map((x) => x.usdc))
                  return (
                    <button key={d.label} aria-label={`${d.label}: ${fmt.num(d.usdc, 2)} USDC`} onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} onMouseLeave={() => setHover(null)}>
                      <span style={{ height: `${(d.usdc / max) * 100}%`, background: hover === i ? 'var(--orange)' : 'var(--ink)' }} />
                    </button>
                  )
                })}
              </div>
              <div className="barLabels">
                {data.perDay.map((d, i) => (
                  <span key={d.label}>{data.perDay.length <= 10 || i % Math.ceil(data.perDay.length / 8) === 0 ? d.label.toUpperCase() : ''}</span>
                ))}
              </div>
            </section>
            <section className="card grow1">
              <h2>Currency on scanned tags</h2>
              {data.currencies.length === 0 && <p className="muted">No scans yet.</p>}
              {data.currencies.map((c) => {
                const total = data.currencies.reduce((s, x) => s + x.n, 0)
                const pct = Math.round((c.n / total) * 100)
                return (
                  <div className="hbar" key={c.currency}>
                    <b className="mono">{c.currency}</b>
                    <span>
                      <span style={{ width: `${pct}%` }} />
                    </span>
                    <span className="mono">{pct}%</span>
                  </div>
                )
              })}
            </section>
          </div>

          <div className="row">
            <section className="card grow2 flush">
              <div className="cardHead pad">
                <h2>CoinGecko proxy</h2>
                <span className="mono muted">
                  {data.rpmNow} RPM NOW · PEAK {data.rpmPeak} · CACHE HIT {data.cacheHitRate == null ? '—' : `${Math.round(data.cacheHitRate * 100)}%`}
                </span>
              </div>
              <div className="scroll">
                <table>
                  <thead>
                    <tr>
                      <th>ENDPOINT</th>
                      <th className="r">CALLS</th>
                      <th className="r">ERRORS</th>
                      <th className="r">AVG</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.endpoints.map((e) => (
                      <tr key={e.endpoint}>
                        <td className="mono sm">{e.endpoint}</td>
                        <td className="r mono">{fmt.num(e.calls)}</td>
                        <td className="r mono">{fmt.num(e.errors)}</td>
                        <td className="r mono">{e.avg_ms}ms</td>
                      </tr>
                    ))}
                    {data.endpoints.length === 0 && (
                      <tr>
                        <td colSpan={4} className="muted">
                          No calls recorded yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
            <section className="card grow1">
              <h2>Fee wallet</h2>
              <p className="muted sm">We pay users' network fees from this wallet.</p>
              <dl className="dl">
                <dt>Address</dt>
                <dd className="mono">{fmt.short(data.sponsor.address)}</dd>
                <dt>Balance</dt>
                <dd className={`mono ${data.sponsor.balanceSol != null && data.sponsor.balanceSol < 0.05 ? 'bad' : ''}`}>{data.sponsor.balanceSol == null ? '—' : `${data.sponsor.balanceSol.toFixed(4)} SOL`}</dd>
                <dt>Spent, 24h</dt>
                <dd className="mono">
                  {data.sponsor.spent24hSol.toFixed(5)} / {data.sponsor.dailyCapSol} SOL
                </dd>
                <dt>Per wallet</dt>
                <dd className="mono">{data.sponsor.perWalletDailyTx} tx a day</dd>
              </dl>
            </section>
          </div>
        </>
      )}
    </>
  )
}

// Tokens ------------------------------------------------------------------------------------------------------------

type Rules = { minLiquidityUsd: number; maxTop10Pct: number; hideMintAuthority: boolean; hideFreezeAuthority: boolean; requirePrice: boolean }
type TokenRow = {
  mint: string
  symbol: string
  name: string
  priceUsd: number | null
  liquidityUsd: number | null
  top10Pct: number | null
  mintAuthority: boolean | null
  freezeAuthority: boolean | null
  status: string
  reasons: string[]
  override: string | null
  pinned: boolean
  checkedAt: string
}

function Tokens() {
  const { data, error, reload } = useLoad<{ rules: Rules; tokens: TokenRow[] }>('/tokens')
  const [rules, setRules] = useState<Rules | null>(null)
  const [filter, setFilter] = useState('all')
  const [q, setQ] = useState('')
  const [msg, setMsg] = useState<string | null>(null)
  useEffect(() => {
    if (data) setRules(data.rules)
  }, [data])

  async function saveRules() {
    if (!rules) return
    const r = await api<{ note: string }>('/tokens/rules', { method: 'PUT', body: JSON.stringify(rules) })
    setMsg(r.note)
  }
  async function override(mint: string, status: string) {
    await api(`/tokens/${mint}/override`, { method: 'PUT', body: JSON.stringify({ status }) })
    await api('/tokens/check', { method: 'POST', body: JSON.stringify({ mint }) }).catch(() => {})
    reload()
  }
  async function addToken(e: FormEvent) {
    e.preventDefault()
    const mint = q.trim()
    if (mint.length < 32) return
    setMsg('Checking…')
    try {
      await api('/tokens/check', { method: 'POST', body: JSON.stringify({ mint }) })
      setMsg(null)
      setQ('')
      reload()
    } catch (err) {
      setMsg((err as Error).message)
    }
  }

  const rows = (data?.tokens ?? []).filter((t) => (filter === 'all' || t.status === filter) && (!q || `${t.symbol} ${t.name} ${t.mint}`.toLowerCase().includes(q.toLowerCase())))
  return (
    <>
      <Head kicker="CHECKED AGAINST COINGECKO ONCHAIN DATA" title="Tokens and risk" />
      {!data || !rules ? (
        <Loading error={error} />
      ) : (
        <>
          <section className="card">
            <h2>Hide a token from Pay when any of these is true</h2>
            <div className="rules">
              <label>
                Best pool under $
                <input type="number" value={rules.minLiquidityUsd} onChange={(e) => setRules({ ...rules, minLiquidityUsd: Number(e.target.value) })} />
              </label>
              <label>
                Top 10 hold over %
                <input type="number" value={rules.maxTop10Pct} onChange={(e) => setRules({ ...rules, maxTop10Pct: Number(e.target.value) })} />
              </label>
              {(
                [
                  ['hideMintAuthority', 'Mint authority still on'],
                  ['hideFreezeAuthority', 'Freeze authority on'],
                  ['requirePrice', 'No CoinGecko price'],
                ] as const
              ).map(([k, label]) => (
                <label key={k}>
                  <input type="checkbox" checked={rules[k]} onChange={(e) => setRules({ ...rules, [k]: e.target.checked })} />
                  {label}
                </label>
              ))}
              <button className="btn sm" onClick={saveRules}>
                Save rules
              </button>
            </div>
            {msg && <p className="muted sm">{msg}</p>}
          </section>
          <form className="toolbar" onSubmit={addToken}>
            <input aria-label="Search or add a mint address" placeholder="Search, or paste a mint address and press Enter to check it" value={q} onChange={(e) => setQ(e.target.value)} />
            <div className="seg" role="group" aria-label="Filter by status">
              {['all', 'offered', 'review', 'hidden'].map((f) => (
                <button type="button" key={f} aria-pressed={filter === f} onClick={() => setFilter(f)}>
                  {f[0].toUpperCase() + f.slice(1)} {f === 'all' ? data.tokens.length : data.tokens.filter((t) => t.status === f).length}
                </button>
              ))}
            </div>
          </form>
          <section className="card flush scroll">
            <table>
              <thead>
                <tr>
                  <th>TOKEN</th>
                  <th className="r">PRICE USD</th>
                  <th className="r">BEST POOL</th>
                  <th className="r">TOP 10</th>
                  <th>AUTHORITIES</th>
                  <th>STATUS</th>
                  <th>ACTION</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((t) => (
                  <tr key={t.mint}>
                    <td>
                      <b>{t.symbol}</b>
                      <div className="mono xs muted">{fmt.short(t.mint)}</div>
                    </td>
                    <td className="r mono">{t.priceUsd == null ? 'no price' : t.priceUsd < 0.01 ? t.priceUsd.toPrecision(3) : fmt.num(t.priceUsd, 4)}</td>
                    <td className="r mono">{fmt.usd(t.liquidityUsd)}</td>
                    <td className="r mono">{t.top10Pct == null ? '—' : `${Math.round(t.top10Pct)}%`}</td>
                    <td className="sm">{[t.mintAuthority && 'Mint on', t.freezeAuthority && 'Freeze on'].filter(Boolean).join(', ') || 'None'}</td>
                    <td>
                      <Status s={t.status} />
                      <div className="xs muted">{t.pinned ? 'Always offered' : t.override ? `Set by admin: ${t.override}` : t.reasons.join(', ')}</div>
                    </td>
                    <td>
                      {!t.pinned && (
                        <select aria-label={`Override for ${t.symbol}`} value={t.override ?? 'none'} onChange={(e) => override(t.mint, e.target.value)}>
                          <option value="none">Follow rules</option>
                          <option value="allow">Always allow</option>
                          <option value="review">Review</option>
                          <option value="hide">Always hide</option>
                        </select>
                      )}
                    </td>
                  </tr>
                ))}
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={7} className="muted">
                      No tokens checked yet. They appear here as wallets use the app.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </section>
          <p className="muted sm">
            Token, pool and holder data from{' '}
            <a href="https://www.coingecko.com" target="_blank" rel="noreferrer">
              CoinGecko
            </a>{' '}
            onchain API.
          </p>
        </>
      )}
    </>
  )
}

// Payments ----------------------------------------------------------------------------------------------------------

type PaymentRow = {
  id: string
  wallet: string
  kind: string
  label: string | null
  recipient: string
  local_amount: string | null
  currency: string | null
  pay_symbol: string
  pay_amount: string | null
  usdc_amount: string
  fee_usdc: string
  fee_waived: boolean
  route: string | null
  price_impact: string | null
  status: string
  signature: string | null
  error: string | null
  sponsor_lamports: string
  created_at: string
}

function Payments() {
  const { data, error } = useLoad<PaymentRow[]>('/payments')
  const [sel, setSel] = useState(0)
  const cur = data?.[sel]
  const confirmed = data?.filter((p) => p.status === 'confirmed') ?? []
  return (
    <>
      <Head kicker="EVERY TRANSACTION A WALLET SIGNED" title="Payments and splits" />
      {!data ? (
        <Loading error={error} />
      ) : (
        <>
          <div className="kpis">
            <div>
              <span>Confirmed</span>
              <b>{data.length ? `${Math.round((confirmed.length / data.length) * 100)}%` : '—'}</b>
            </div>
            <div>
              <span>Volume, last 200</span>
              <b>
                {fmt.num(
                  confirmed.reduce((s, p) => s + Number(p.usdc_amount), 0),
                  2,
                )}{' '}
                <i>USDC</i>
              </b>
            </div>
            <div>
              <span>Network fees we paid</span>
              <b>
                {(confirmed.reduce((s, p) => s + Number(p.sponsor_lamports), 0) / 1e9).toFixed(4)} <i>SOL</i>
              </b>
            </div>
            <div>
              <span>Fees waived, Genesis</span>
              <b>{data.filter((p) => p.fee_waived).length}</b>
            </div>
          </div>
          <div className="row top">
            <section className="card grow2 flush scroll">
              <table>
                <thead>
                  <tr>
                    <th>TIME</th>
                    <th>KIND</th>
                    <th className="r">PRICE</th>
                    <th>PAID WITH</th>
                    <th className="r">USDC</th>
                    <th>STATUS</th>
                  </tr>
                </thead>
                <tbody>
                  {data.map((p, i) => (
                    <tr key={p.id} className={i === sel ? 'sel' : ''}>
                      <td>
                        <button className="rowbtn mono" onClick={() => setSel(i)}>
                          {fmt.time(p.created_at)}
                        </button>
                      </td>
                      <td>
                        <b>{p.kind === 'pay' ? 'Pay' : p.kind === 'split' ? 'Split share' : 'Save'}</b>
                      </td>
                      <td className="r mono">{p.local_amount ? `${fmt.num(Number(p.local_amount))} ${p.currency}` : '—'}</td>
                      <td className="mono">{p.pay_amount ? `${fmt.num(Number(p.pay_amount), 4)} ${p.pay_symbol}` : p.pay_symbol}</td>
                      <td className="r mono">{fmt.num(Number(p.usdc_amount), 2)}</td>
                      <td>
                        <Status s={p.status} />
                      </td>
                    </tr>
                  ))}
                  {data.length === 0 && (
                    <tr>
                      <td colSpan={6} className="muted">
                        No payments yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </section>
            {cur && (
              <aside className="card grow1" aria-label="Payment detail">
                <span className="kicker">
                  {cur.kind.toUpperCase()} · {fmt.time(cur.created_at)}
                </span>
                <div className="big mono">{cur.local_amount ? `${fmt.num(Number(cur.local_amount))} ${cur.currency}` : `${fmt.num(Number(cur.usdc_amount), 2)} USDC`}</div>
                <Status s={cur.status} />
                <dl className="dl">
                  <dt>From</dt>
                  <dd className="mono">{fmt.short(cur.wallet)}</dd>
                  <dt>To</dt>
                  <dd>{cur.label ?? fmt.short(cur.recipient)}</dd>
                  <dt>Paid / received</dt>
                  <dd className="mono">
                    {cur.pay_amount ? fmt.num(Number(cur.pay_amount), 4) : '—'} {cur.pay_symbol} → {fmt.num(Number(cur.usdc_amount), 2)} USDC
                  </dd>
                  <dt>Route</dt>
                  <dd>{cur.route ?? '—'}</dd>
                  <dt>Worth It fee</dt>
                  <dd className="mono">{cur.fee_waived ? 'Waived, Genesis' : `${fmt.num(Number(cur.fee_usdc), 2)} USDC`}</dd>
                  <dt>Network fee we paid</dt>
                  <dd className="mono">{(Number(cur.sponsor_lamports) / 1e9).toFixed(6)} SOL</dd>
                  <dt>Signature</dt>
                  <dd>
                    {cur.signature ? (
                      <a className="mono" href={`https://solscan.io/tx/${cur.signature}`} target="_blank" rel="noreferrer">
                        {fmt.short(cur.signature)} ↗
                      </a>
                    ) : (
                      '—'
                    )}
                  </dd>
                </dl>
                {cur.error && <p className="note">{cur.error}</p>}
              </aside>
            )}
          </div>
        </>
      )}
    </>
  )
}

// Naira payouts ----------------------------------------------------------------------------------------------------

type PayoutRow = {
  id: string
  payment_id: string
  wallet: string
  bank_name: string
  account_number: string
  account_name: string | null
  amount_ngn: string
  usdc_amount: string
  status: 'waiting' | 'pending' | 'sent' | 'failed'
  provider_ref: string | null
  note: string | null
  created_at: string
  sent_at: string | null
  signature: string | null
  pay_symbol: string | null
  pay_amount: string | null
}

function Payouts() {
  const { data, error, reload } = useLoad<{ settlementWallet: string | null; maxNgn: number; rows: PayoutRow[] }>('/payouts')
  const [sel, setSel] = useState(0)
  const [ref, setRef] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const rows = data?.rows ?? []
  const cur = rows[sel]
  const owed = rows.filter((r) => r.status === 'pending')

  async function mark(status: 'sent' | 'failed' | 'pending') {
    if (!cur) return
    setBusy(true)
    setMsg(null)
    try {
      await api(`/payouts/${cur.id}`, { method: 'POST', body: JSON.stringify({ status, providerRef: ref || undefined }) })
      setRef('')
      reload()
    } catch (e) {
      setMsg((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Head kicker="USDC IN, NAIRA OUT TO THE SHOP'S BANK" title="Naira payouts" />
      {!data ? (
        <Loading error={error} />
      ) : (
        <>
          <div className="kpis">
            <div>
              <span>To pay out now</span>
              <b>{owed.length}</b>
            </div>
            <div>
              <span>Naira owed</span>
              <b>
                {fmt.num(owed.reduce((s, r) => s + Number(r.amount_ngn), 0))} <i>NGN</i>
              </b>
            </div>
            <div>
              <span>Sent</span>
              <b>{rows.filter((r) => r.status === 'sent').length}</b>
            </div>
            <div>
              <span>Settlement wallet</span>
              <b className="mono" style={{ fontSize: 16 }}>
                {data.settlementWallet ? fmt.short(data.settlementWallet) : 'Not set'}
              </b>
            </div>
          </div>
          <div className="row top">
            <section className="card grow2 flush scroll">
              <table>
                <thead>
                  <tr>
                    <th>TIME</th>
                    <th>SHOP</th>
                    <th>BANK</th>
                    <th className="r">NAIRA</th>
                    <th className="r">USDC IN</th>
                    <th>STATUS</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={r.id} className={i === sel ? 'sel' : ''}>
                      <td>
                        <button className="rowbtn mono" onClick={() => setSel(i)}>
                          {fmt.time(r.created_at)}
                        </button>
                      </td>
                      <td>
                        <b>{r.account_name ?? '—'}</b>
                      </td>
                      <td className="mono">
                        {r.bank_name} · {r.account_number}
                      </td>
                      <td className="r mono">{fmt.num(Number(r.amount_ngn))}</td>
                      <td className="r mono">{fmt.num(Number(r.usdc_amount), 2)}</td>
                      <td>
                        <Status s={r.status === 'sent' ? 'paid' : r.status} />
                      </td>
                    </tr>
                  ))}
                  {rows.length === 0 && (
                    <tr>
                      <td colSpan={6} className="muted">
                        No bank payouts yet. They appear here when someone pays a shop by transfer.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </section>
            {cur && (
              <aside className="card grow1" aria-label="Payout detail">
                <span className="kicker">PAYOUT · {fmt.time(cur.created_at)}</span>
                <div className="big mono">₦{fmt.num(Number(cur.amount_ngn))}</div>
                <Status s={cur.status === 'sent' ? 'paid' : cur.status} />
                <dl className="dl">
                  <dt>Bank</dt>
                  <dd>{cur.bank_name}</dd>
                  <dt>Account number</dt>
                  <dd className="mono">{cur.account_number}</dd>
                  <dt>Account name</dt>
                  <dd>{cur.account_name ?? '—'}</dd>
                  <dt>Customer paid</dt>
                  <dd className="mono">
                    {cur.pay_amount ? fmt.num(Number(cur.pay_amount), 4) : '—'} {cur.pay_symbol} → {fmt.num(Number(cur.usdc_amount), 2)} USDC
                  </dd>
                  <dt>On chain</dt>
                  <dd>
                    {cur.signature ? (
                      <a className="mono" href={`https://solscan.io/tx/${cur.signature}`} target="_blank" rel="noreferrer">
                        {fmt.short(cur.signature)} ↗
                      </a>
                    ) : (
                      'Not confirmed yet'
                    )}
                  </dd>
                  <dt>Money Moves ref</dt>
                  <dd className="mono">{cur.provider_ref ?? '—'}</dd>
                </dl>
                {cur.status === 'pending' || cur.status === 'failed' ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <label className="muted" htmlFor="mmref">
                      Send ₦{fmt.num(Number(cur.amount_ngn))} to this account in Money Moves, then record it.
                    </label>
                    <input id="mmref" placeholder="Money Moves reference (optional)" value={ref} onChange={(e) => setRef(e.target.value)} />
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button className="btn" disabled={busy} onClick={() => mark('sent')}>
                        Mark sent
                      </button>
                      {cur.status === 'pending' && (
                        <button className="btn" style={{ background: '#fff', color: 'var(--ink)', border: '1px solid #c9c5b9' }} disabled={busy} onClick={() => mark('failed')}>
                          Mark failed
                        </button>
                      )}
                    </div>
                  </div>
                ) : cur.status === 'sent' ? (
                  <button className="rowbtn" disabled={busy} onClick={() => mark('pending')}>
                    Reopen
                  </button>
                ) : (
                  <p className="note">Waiting for the customer's payment to confirm.</p>
                )}
                {msg && <p className="err">{msg}</p>}
              </aside>
            )}
          </div>
        </>
      )}
    </>
  )
}

// Users -------------------------------------------------------------------------------------------------------------

type UserRow = { wallet: string; is_genesis: boolean; holds_skr: boolean; currency: string; push_token: string | null; push_enabled: boolean; goals: number; saved: number; last_seen: string }
type Alerts = { settings: { intervalMin: number; cooldownHours: number; quietStart: number; quietEnd: number }; sent: number; delivered: number; actedOn: number }

function Users() {
  const [filter, setFilter] = useState('all')
  const users = useLoad<UserRow[]>(`/users?filter=${filter}`)
  const alerts = useLoad<Alerts>('/alerts')
  const goals = useLoad<{ name: string; n: number; avg_price: number; currency: string }[]>('/goals/summary')
  const [settings, setSettings] = useState<Alerts['settings'] | null>(null)
  const [testWallet, setTestWallet] = useState('')
  const [msg, setMsg] = useState<string | null>(null)
  useEffect(() => {
    if (alerts.data) setSettings(alerts.data.settings)
  }, [alerts.data])
  const maxGoal = Math.max(1, ...(goals.data ?? []).map((g) => g.n))

  return (
    <>
      <Head kicker="USERS ARE WALLETS · NO NAMES OR EMAILS STORED" title="Users, goals and alerts" />
      <div className="row">
        <section className="card grow1 flush">
          <div className="cardHead pad">
            <h2>"Your wallet covers it" push</h2>
            <span className="mono muted">LAST 7 DAYS</span>
          </div>
          {alerts.data && settings ? (
            <>
              <div className="kpis inner">
                <div>
                  <span>Sent</span>
                  <b>{alerts.data.sent}</b>
                </div>
                <div>
                  <span>Delivered</span>
                  <b>{alerts.data.delivered}</b>
                </div>
                <div>
                  <span>Then paid</span>
                  <b>{alerts.data.actedOn}</b>
                </div>
              </div>
              <div className="pad form">
                <label>
                  Check wallets every (minutes)
                  <input type="number" min={1} max={60} value={settings.intervalMin} onChange={(e) => setSettings({ ...settings, intervalMin: Number(e.target.value) })} />
                </label>
                <label>
                  One push per goal every (hours)
                  <input type="number" min={1} max={168} value={settings.cooldownHours} onChange={(e) => setSettings({ ...settings, cooldownHours: Number(e.target.value) })} />
                </label>
                <label>
                  Quiet hours, user's time
                  <span className="pair">
                    <input type="number" min={0} max={23} value={settings.quietStart} onChange={(e) => setSettings({ ...settings, quietStart: Number(e.target.value) })} />
                    to
                    <input type="number" min={0} max={23} value={settings.quietEnd} onChange={(e) => setSettings({ ...settings, quietEnd: Number(e.target.value) })} />
                  </span>
                </label>
                <button className="btn sm" onClick={() => api('/alerts', { method: 'PUT', body: JSON.stringify(settings) }).then(() => setMsg('Saved.'), (e: Error) => setMsg(e.message))}>
                  Save
                </button>
                <label>
                  Send a test push to a wallet
                  <span className="pair">
                    <input placeholder="Wallet address" value={testWallet} onChange={(e) => setTestWallet(e.target.value)} />
                    <button className="btn sm" disabled={testWallet.length < 32} onClick={() => api<{ ok: boolean }>('/alerts/test', { method: 'POST', body: JSON.stringify({ wallet: testWallet }) }).then((r) => setMsg(r.ok ? 'Sent.' : 'Expo did not accept it.'), (e: Error) => setMsg(e.message))}>
                      Send
                    </button>
                  </span>
                </label>
                {msg && <p className="muted sm">{msg}</p>}
              </div>
            </>
          ) : (
            <div className="pad">
              <Loading error={alerts.error} />
            </div>
          )}
        </section>
        <section className="card grow1">
          <h2>What people save for</h2>
          {(goals.data ?? []).map((g) => (
            <div className="hbar wide" key={g.name}>
              <span className="cap">{g.name}</span>
              <span>
                <span style={{ width: `${(g.n / maxGoal) * 100}%` }} />
              </span>
              <span className="mono sm">
                {g.n} · avg {fmt.num(g.avg_price)} {g.currency}
              </span>
            </div>
          ))}
          {goals.data?.length === 0 && <p className="muted">No goals yet.</p>}
        </section>
      </div>
      <section className="card flush">
        <div className="cardHead pad">
          <h2>Wallets</h2>
          <div className="seg" role="group" aria-label="Filter wallets">
            {[
              ['all', 'All'],
              ['genesis', 'Genesis'],
              ['skr', 'SKR holders'],
            ].map(([k, l]) => (
              <button key={k} aria-pressed={filter === k} onClick={() => setFilter(k)}>
                {l}
              </button>
            ))}
          </div>
        </div>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>WALLET</th>
                <th>PERKS</th>
                <th className="r">GOALS</th>
                <th className="r">SET ASIDE</th>
                <th>CURRENCY</th>
                <th>PUSH</th>
                <th>LAST SEEN</th>
              </tr>
            </thead>
            <tbody>
              {(users.data ?? []).map((u) => (
                <tr key={u.wallet}>
                  <td className="mono sm">{fmt.short(u.wallet)}</td>
                  <td>{u.is_genesis ? <span className="tag hot">Genesis</span> : u.holds_skr ? <span className="tag">SKR holder</span> : <span className="muted">—</span>}</td>
                  <td className="r mono">{u.goals}</td>
                  <td className="r mono">{fmt.num(u.saved, 2)} USDC</td>
                  <td className="mono">{u.currency}</td>
                  <td>{!u.push_token ? 'Not allowed' : u.push_enabled ? 'On' : 'Off'}</td>
                  <td className="muted">{fmt.ago(u.last_seen)}</td>
                </tr>
              ))}
              {users.data?.length === 0 && (
                <tr>
                  <td colSpan={7} className="muted">
                    No wallets yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
          {!users.data && (
            <div className="pad">
              <Loading error={users.error} />
            </div>
          )}
        </div>
      </section>
    </>
  )
}
