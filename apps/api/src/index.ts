import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { serve } from '@hono/node-server'
import { serveStatic } from '@hono/node-server/serve-static'
import { Hono } from 'hono'
import { HTTPException } from 'hono/http-exception'
import { logger } from 'hono/logger'
import { secureHeaders } from 'hono/secure-headers'
import { config } from './config.js'
import { hasDb, migrate } from './db.js'
import { startGoalWorker } from './notify.js'
import { admin } from './routes/admin.js'
import { app as appRoutes } from './routes/app.js'
import { links } from './routes/links.js'
import { flushStats } from './stats.js'

const server = new Hono()

server.use('*', logger())
// YouTube embeds need the page's origin as referrer (error 153 without it); the default would send none.
server.use('*', secureHeaders({ referrerPolicy: 'strict-origin-when-cross-origin' }))

server.onError((err, c) => {
  if (err instanceof HTTPException) return c.json({ error: err.message }, err.status)
  console.error(err)
  return c.json({ error: 'Something went wrong on our side' }, 500)
})

server.get('/health', (c) => c.json({ ok: true, db: hasDb() }))
server.route('/v1', appRoutes)
server.route('/admin/api', admin)
server.route('/', links)

// The admin web app is built into apps/admin/dist and served from /admin.
const adminDist = fileURLToPath(new URL('../../admin/dist', import.meta.url))
if (existsSync(adminDist)) {
  const root = adminDist.replace(/\\/g, '/')
  server.use('/admin/*', serveStatic({ root, rewriteRequestPath: (p) => p.replace(/^\/admin/, '') }))
  server.get('/admin/*', serveStatic({ root, path: 'index.html' }))
  server.get('/admin', (c) => c.redirect('/admin/'))
}
// The public landing page lives in apps/web (plain HTML, no build step).
const webDir = fileURLToPath(new URL('../../web', import.meta.url))
if (existsSync(webDir)) {
  const root = webDir.replace(/\\/g, '/')
  server.use('/static/*', serveStatic({ root }))
  server.get('/', serveStatic({ root, path: 'index.html' }))
} else {
  server.get('/', (c) => c.redirect(existsSync(adminDist) ? '/admin/' : '/health'))
}

await migrate()
if (hasDb()) {
  await startGoalWorker()
  setInterval(() => void flushStats(), 30_000)
}

serve({ fetch: server.fetch, port: config.PORT, hostname: '0.0.0.0' }, (info) => console.log(`Worth It API on :${info.port}`))
