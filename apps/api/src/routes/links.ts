import { Hono } from 'hono'
import { loadBill } from './app.js'

// Shareable https links. Chat apps only make http(s) addresses tappable, so a split is shared as
// https://<host>/bill/<id>: this page opens the bill in Worth It, or offers the download.
export const links = new Hono()

// Digital Asset Links: proves this site and the Android app belong together, so wallets (over Mobile Wallet
// Adapter) can verify Worth It's identity instead of warning that it may be impersonating another app.
// The fingerprint is the APK signing certificate's SHA-256 (EAS keystore); it is public by design.
const ANDROID_CERT = '89:07:42:C2:CA:67:B5:5F:1B:62:0E:07:0A:2D:17:D0:F4:01:FF:1A:51:0E:2C:86:69:39:E2:67:56:D2:0B:F7'
links.get('/.well-known/assetlinks.json', (c) =>
  c.json([
    {
      relation: ['delegate_permission/common.handle_all_urls', 'delegate_permission/common.get_login_creds'],
      target: { namespace: 'android_app', package_name: 'com.worthit.app', sha256_cert_fingerprints: [ANDROID_CERT] },
    },
  ]),
)

const APK_URL = 'https://github.com/soke-dev/worth-it/releases/download/v0.1.0/worth-it.2.apk'
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const esc = (s: string) => s.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!)

function money(amount: number, currency: string) {
  try {
    return new Intl.NumberFormat('en-NG', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount)
  } catch {
    return `${currency} ${Math.round(amount).toLocaleString('en')}`
  }
}

links.get('/bill/:id', async (c) => {
  const id = c.req.param('id')
  if (!UUID.test(id)) return c.notFound()
  let merchant = 'a bill'
  let total = ''
  try {
    const { bill, subtotal } = await loadBill(id)
    merchant = bill.merchant || 'a bill'
    total = money(subtotal + Number(bill.tax), bill.currency)
  } catch {
    // Unknown or unreachable bill: still show the page; the app says if it wasn't found.
  }
  const origin = new URL(c.req.url).origin.replace(/^http:/, 'https:')
  const appUrl = `worthit://bill/${id}`
  const intentBase = `intent://bill/${encodeURIComponent(id)}#Intent;scheme=worthit;package=com.worthit.app`
  const intentWithFallback = `${intentBase};S.browser_fallback_url=${encodeURIComponent(`${origin}/`)};end`
  const title = `Split ${merchant === 'a bill' ? 'the bill' : `the bill at ${merchant}`}`
  const blurb = `${total ? `${total} · ` : ''}Tap what you had and pay your share in any token.`

  return c.html(`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(title)} · Worth It</title>
<meta name="robots" content="noindex" />
<meta property="og:title" content="${esc(title)}" />
<meta property="og:description" content="${esc(blurb)}" />
<meta property="og:image" content="${origin}/static/og.png" />
<link rel="icon" href="/static/icon-192.png" />
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600;700&family=Instrument+Serif:ital@1&display=swap" rel="stylesheet" />
<style>
*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#fff;color:#121212;font-family:Geist,system-ui,sans-serif;padding:24px}
main{width:100%;max-width:400px;display:flex;flex-direction:column;gap:18px}
.brand{display:flex;align-items:center;gap:9px;font-weight:700;font-size:19px;letter-spacing:-.04em}
.brand img{width:30px;height:30px;border-radius:8px}
.brand i{color:#FF5B1F;font-style:normal}
.card{background:#F5F4F0;border-radius:26px;padding:24px;display:flex;flex-direction:column;gap:6px}
.k{font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#55534D;font-weight:600}
h1{margin:0;font-size:32px;line-height:1.08;letter-spacing:-.05em;font-weight:600}
h1 em{font-family:'Instrument Serif',serif;font-weight:400;font-size:36px}
.total{font-size:40px;font-weight:700;letter-spacing:-.04em;margin-top:6px}
p{margin:0;color:#55534D;font-size:15px;line-height:1.45}
.btn{display:flex;align-items:center;justify-content:center;gap:10px;height:56px;border-radius:999px;text-decoration:none;font-weight:600;font-size:16px}
.solid{background:#121212;color:#fff}
.line{border:1.5px solid #DCD9CF;color:#121212}
small{color:#6B6860;font-size:13px;text-align:center;line-height:1.4}
</style>
</head>
<body>
<main>
  <div class="brand"><img src="/static/icon-192.png" alt="" />worth it<i>.</i></div>
  <div class="card">
    <span class="k">You're invited to split</span>
    <h1>${merchant === 'a bill' ? 'Split the <em>bill</em>' : `${esc(merchant)}`}</h1>
    ${total ? `<div class="total">${esc(total)}</div>` : ''}
    <p>Tap what you had and pay your share in SOL, USDC, SKR or any token. Your friend gets USDC, and it's gasless.</p>
  </div>
  <a class="btn solid" id="open" href="${esc(appUrl)}" data-intent="${esc(intentWithFallback)}"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#FF5B1F" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>Open in Worth It</a>
  <a class="btn line" href="${APK_URL}"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>Get the app (Android)</a>
  <small>New to Worth It? Install it, connect your wallet, then tap Open in Worth It again.</small>
</main>
<script>
// On Android, an intent link opens the app straight away; try once on load, and use it for the button.
var open = document.getElementById('open')
if (/Android/i.test(navigator.userAgent)) {
  open.href = open.dataset.intent
  location.href = ${JSON.stringify(`${intentBase};end`)}
}
</script>
</body>
</html>`)
})
