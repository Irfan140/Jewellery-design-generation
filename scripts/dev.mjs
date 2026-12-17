// Linux/macOS local launcher. Keep production credentials out of the UI and mock worker.
import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { fileURLToPath } from 'node:url'
import { parseEnv } from 'node:util'
import { setTimeout as delay } from 'node:timers/promises'

const app = fileURLToPath(new URL('../application/', import.meta.url))
const backend = app + 'backend'
const frontend = app + 'frontend'
const inference = app + 'inference'
const children = new Set()
const controller = new AbortController()
const { signal } = controller
const inherited = Object.fromEntries(
  Object.entries(process.env).filter(
    ([name]) =>
      !/^(MLFLOW_|INFERENCE_|BETTER_AUTH_|GOOGLE_|VITE_|DATABASE_URL|POSTGRES_PASSWORD)/.test(name),
  ),
)
function stop(code, message) {
  if (signal.aborted) return
  if (message) console.error(message)
  process.exitCode = code
  controller.abort()
  function terminate(sig) {
    for (const child of children) {
      try {
        process.kill(-child.pid, sig)
      } catch (e) {
        if (e.code !== 'ESRCH') throw e
      }
    }
  }
  terminate('SIGTERM')
  setTimeout(() => terminate('SIGKILL'), 5000).unref()
}
process.once('SIGINT', () => stop(0))
process.once('SIGTERM', () => stop(0))

function launch(name, cwd, [cmd, ...args], env = {}, once = false) {
  signal.throwIfAborted()
  const child = spawn(cmd, args, {
    cwd,
    env: { ...inherited, ...env },
    stdio: ['ignore', 'inherit', 'inherit'],
    detached: true,
  })
  if (child.pid) children.add(child)
  return new Promise((resolve) => {
    child.on('error', (error) => stop(1, name + ' failed to start: ' + error.message))
    child.on('close', (code) => {
      children.delete(child)
      if (!once || code !== 0) stop(1, name + ' stopped. Check its output above.')
      resolve()
    })
  })
}

async function checkPort(port, host) {
  const socket = createServer()
  await new Promise((resolve, reject) => {
    socket.on('error', (e) =>
      reject(
        new Error(
          host +
            ':' +
            port +
            ' unavailable (' +
            e.code +
            '). Stop any existing dev server on that port.',
        ),
      ),
    )
    socket.listen(port, host, () => socket.close(resolve))
  })
}

async function ready(url) {
  for (let i = 0; i < 100; i++) {
    signal.throwIfAborted()
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(1000), redirect: 'error' })
      await r.body?.cancel()
      if (r.ok) return
    } catch {
      /* The next poll may reach a starting service. */
    }
    await delay(300, undefined, { signal })
  }
  throw Error('Timed out waiting for ' + url)
}

async function main() {
  const mode = process.argv[2]
  if (!['mock', 'live'].includes(mode) || process.argv.length !== 3)
    throw Error('Use bun run dev or bun run dev:live')
  const mock = mode === 'mock'
  const python = inference + '/.venv/bin/python'
  for (const path of [
    backend + '/.env.development',
    backend + '/node_modules/.bin/prisma',
    frontend + '/node_modules/.bin/vite',
    ...(mock ? [python] : []),
  ])
    if (!existsSync(path)) throw Error('Missing ' + path + '. Follow the setup in README.md.')
  const env = {
    ...parseEnv(readFileSync(backend + '/.env.development', 'utf8')),
    NODE_ENV: 'development',
  }
  const db = new URL(env.DATABASE_URL)
  if (
    !['localhost', '127.0.0.1'].includes(db.hostname) ||
    db.port !== '5433' ||
    db.pathname !== '/ringfir'
  )
    throw Error('Expected the local Compose database ringfir on port 5433.')
  const offset = Number(process.env.JDG_PORT_OFFSET || 0)
  if (!Number.isInteger(offset) || offset < 0 || offset > 50000)
    throw Error('Invalid JDG_PORT_OFFSET')
  const port = Number(env.PORT || 4100) + offset
  const webPort = 5173 + offset
  const mockPort = 8000 + offset
  const api = 'http://localhost:' + port
  const web = 'http://localhost:' + webPort
  if (offset) Object.assign(env, { PORT: String(port), BETTER_AUTH_URL: api, FRONTEND_ORIGIN: web })
  if (env.BETTER_AUTH_URL !== api || env.FRONTEND_ORIGIN !== web)
    throw Error(
      'Set BETTER_AUTH_URL=' + api + ' and FRONTEND_ORIGIN=' + web + ' in application/backend/.env.development',
    )
  const url = 'http://127.0.0.1:' + mockPort
  env.INFERENCE_MODE = mode
  if (mock) {
    env.INFERENCE_URL = url
    const local = inference + '/.env.development'
    env.INFERENCE_API_KEY =
      (existsSync(local) && parseEnv(readFileSync(local, 'utf8')).INFERENCE_API_KEY) ||
      randomBytes(32).toString('hex')
  } else if (
    !/^https:\/\/[a-z0-9.-]+\.modal\.run$/.test(env.INFERENCE_URL) ||
    !env.INFERENCE_API_KEY
  ) {
    throw Error(
      'Set the HTTPS Modal endpoint and INFERENCE_API_KEY in application/backend/.env.development before using dev:live.',
    )
  }
  console.log(
    mock
      ? 'JDG • MOCK — local fixture images'
      : 'JDG • LIVE — generating designs consumes Modal credits',
  )
  await checkPort(port, '127.0.0.1')
  await checkPort(webPort, 'localhost')
  if (mock) await checkPort(mockPort, '127.0.0.1')
  await launch(
    'PostgreSQL',
    backend,
    ['docker', 'compose', 'up', '-d', '--wait', '--wait-timeout', '60', 'postgres'],
    { POSTGRES_PASSWORD: env.POSTGRES_PASSWORD },
    true,
  )
  await launch('Prisma client', backend, ['bun', 'run', 'db:generate'], env, true)
  await launch('Migrations', backend, ['bun', 'run', 'db:migrate'], env, true)
  if (mock) {
    launch(
      'FastAPI',
      inference,
      [
        python,
        '-m',
        'uvicorn',
        'app.main:create_app',
        '--factory',
        '--host',
        '127.0.0.1',
        '--port',
        String(mockPort),
      ],
      {
        INFERENCE_ENV: 'development',
        INFERENCE_MODE: 'mock',
        INFERENCE_API_KEY: env.INFERENCE_API_KEY,
      },
    )
    await ready(url + '/health')
  }
  launch('Express', backend, ['bun', '--watch', 'index.ts'], env)
  await ready(api + '/health')
  launch('Vite', frontend, ['node', 'node_modules/vite/bin/vite.js', '--port', String(webPort)], {
    VITE_API_URL: api,
  })
  await ready(web)
  console.log(
    'JDG ready • ' +
      web +
      ' • ' +
      mode +
      ' • Ctrl+C stops app servers and leaves PostgreSQL running.',
  )
}
main().catch((error) => stop(1, error.message))
