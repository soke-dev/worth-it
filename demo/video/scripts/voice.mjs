// Speaks every scene's line with the neural voice (edge-tts) and records how long each runs.
// Writes public/vo/<scene>.mp3 and src/timing.json. Pass scene ids to redo only those.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const root = path.resolve(import.meta.dirname, '..')
const content = JSON.parse(fs.readFileSync(path.join(root, 'content.json'), 'utf8'))
const timingFile = path.join(root, 'src', 'timing.json')
const timing = fs.existsSync(timingFile) ? JSON.parse(fs.readFileSync(timingFile, 'utf8')) : {}
const only = process.argv.slice(2)
const ffprobe = path.join(root, 'node_modules', '@remotion', 'compositor-win32-x64-msvc', 'ffprobe.exe')

const duration = (file) => Number(execFileSync(ffprobe, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]).toString().trim())

fs.mkdirSync(path.join(root, 'public', 'vo'), { recursive: true })
const next = {}
for (const s of content.scenes) {
  const out = path.join(root, 'public', 'vo', `${s.id}.mp3`)
  if (only.length && !only.includes(s.id) && timing[s.id]) {
    next[s.id] = timing[s.id]
    continue
  }
  // The speech service drops a request now and then, so each line gets a few tries.
  for (let tries = 1; ; tries++) {
    try {
      execFileSync('python', ['-m', 'edge_tts', '--voice', content.voice, `--rate=${s.rate ?? content.rate}`, '--text', s.vo, '--write-media', out], { stdio: 'pipe' })
      break
    } catch (e) {
      if (tries === 5) throw new Error(`${s.id}: ${e.stderr?.toString().split('\n').slice(-3).join(' ')}`)
    }
  }
  next[s.id] = duration(out)
  console.log(s.id.padEnd(10), next[s.id].toFixed(2) + 's')
}
fs.writeFileSync(timingFile, JSON.stringify(next, null, 2))
const total = Object.values(next).reduce((a, b) => a + b, 0)
console.log('voice total', total.toFixed(1) + 's')
