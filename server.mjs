import { createServer } from 'node:http'
import { readFile, writeFile, mkdir, unlink, readdir, stat, rename } from 'node:fs/promises'
import { resolve, dirname, join, extname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { spawn } from 'node:child_process'
import { parsePlan } from './lib/plan.mjs'
import { design, suiteSchema } from './lib/designer.mjs'
import { aiPlan, readDocument, figmaMetadata, endpointURL } from './lib/imports.mjs'
import { androidDevices, androidDriver, appiumDriver, webdriver } from './lib/native.mjs'
import { validate, newRun, execute } from './lib/runner.mjs'
import { snapshot, variableNames, fingerprint } from './lib/replay.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.json': 'application/json',
}
const runId = /^[a-f0-9-]{36}$/
export async function start({
  port = 4271,
  folder = join(here, 'data'),
  staticRoot = join(here, 'dist'),
} = {}) {
  await mkdir(folder, { recursive: true })
  const replayFolder = join(folder, 'replays')
  await mkdir(replayFolder, { recursive: true })
  const history = []
  let active = null,
    inspecting = false,
    origin = ''
  for (const file of (await readdir(folder)).filter(
    (f) => f.endsWith('.json') && runId.test(f.slice(0, -5)),
  )) {
    try {
      const item = JSON.parse(await readFile(join(folder, file), 'utf8'))
      if (item.id === file.slice(0, -5)) history.push(item)
    } catch {}
  }
  history.sort((a, b) => b.created - a.created)
  async function forget(id) {
    const i = history.findIndex((r) => r.id === id)
    if (i === -1 || !runId.test(id)) throw Error('기록을 찾을 수 없습니다.')
    const [r] = history.splice(i, 1)
    await unlink(join(folder, r.id + '.json')).catch(() => {})
    await unlink(join(replayFolder, r.id + '.flow.json')).catch(() => {})
    await Promise.all(r.steps.map((_, j) => unlink(join(folder, id + '-' + j + '.png')).catch(() => {})))
  }
  async function launch(run, steps, config) {
    try {
      const replay = snapshot(run.name, steps, config)
      await writeFile(join(replayFolder, run.id + '.flow.json'), JSON.stringify(replay, null, 2) + '\n')
      run.replay = {
        url: '/api/replays/' + run.id + '.flow.json',
        variables: variableNames(replay),
        sha256: fingerprint(replay),
      }
      await execute(run, steps, config, {
        origin,
        isCancelled: () => active?.cancelled,
        writeCapture: async (i, buffer) => {
          const name = run.id + '-' + i + '.png'
          if (buffer.length > 20000000 || buffer.toString('hex', 0, 8) !== '89504e470d0a1a0a')
            throw Error('PNG 오류')
          await writeFile(join(folder, name), buffer)
          return '/captures/' + name
        },
      })
      history.unshift(run)
      const path = join(folder, run.id + '.json')
      await writeFile(path + '.tmp', JSON.stringify(run))
      await rename(path + '.tmp', path)
      if (history.length > 40) await forget(history.at(-1).id)
    } catch (e) {
      run.error = '기록 저장 오류 · ' + e.message
      run.status = 'fail'
      run.duration = Date.now() - run.created
      if (!history.includes(run)) history.unshift(run)
      console.error(run.error)
    } finally {
      active = null
    }
  }
  const server = createServer(async (req, res) => {
    const json = (obj, status = 200) => {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
      res.end(JSON.stringify(obj))
    }
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; frame-ancestors 'self'; object-src 'none'; base-uri 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:",
    )
    try {
      if (
        req.headers.host !== new URL(origin).host ||
        (req.headers.origin && req.headers.origin !== origin) ||
        req.headers['sec-fetch-site'] === 'cross-site'
      )
        return json({ error: '로컬 앱에서 열어 주세요.' }, 403)
      const path = new URL(req.url, origin).pathname
      if (req.method === 'GET') {
        if (path === '/health') return json({ app: 'FlowQA', running: !!active })
        if (path === '/api/state') return json({ history, active: active?.run || null })
        const replay = path.match(/^\/api\/replays\/([a-f0-9-]{36})\.flow\.json$/)
        if (replay) {
          const id = replay[1]
          if (!history.some((r) => r.id === id && r.replay) && active?.run.id !== id)
            return json({ error: '재현 파일이 없습니다.' }, 404)
          const raw = await readFile(join(replayFolder, id + '.flow.json'))
          res.writeHead(200, {
            'Content-Type': 'application/json; charset=utf-8',
            'Content-Disposition': 'attachment; filename="FlowQA-' + id + '.flow.json"',
          })
          res.end(raw)
          return
        }
        if (path === '/sample-api/products') return json([{ id: 101, name: '에어 헤드폰', price: 189000 }])
        if (path === '/sample-api/cart') return json({ count: 1, total: 189000 })
        let file
        if (/^\/captures\/[a-f0-9-]{36}-\d{1,3}\.png$/.test(path)) file = join(folder, path.slice(10))
        else if (path === '/') file = join(staticRoot, 'index.html')
        else if (/^\/(?:assets\/)?[\w.-]+\.(?:woff2|css|js|html|svg|png)$/.test(path))
          file = join(staticRoot, path)
        if (!file || !(await stat(file).catch(() => false))) return json({ error: '자료가 없습니다.' }, 404)
        const bytes = await readFile(file)
        res.writeHead(200, { 'Content-Type': mime[extname(file)] })
        res.end(bytes)
        return
      }
      if (req.method !== 'POST' || req.headers['x-flowqa'] !== '1')
        return json({ error: '잘못된 요청입니다.' }, 403)
      let size = 0,
        buffers = []
      for await (const c of req) {
        size += c.length
        if (size > 16 * 1024 * 1024) throw Error('파일 크기는 16MB 이내로 제한됩니다.')
        buffers.push(c)
      }
      const raw = Buffer.concat(buffers)
      if (path === '/api/file')
        return json({ source: await readDocument(decodeURIComponent(req.headers['x-name'] || ''), raw) })
      const body = JSON.parse(raw.toString() || '{}')
      if (path === '/api/design') return json(await design(body))
      if (path === '/api/design/import') {
        const result = suiteSchema.safeParse(body)
        if (!result.success) throw Error('시나리오 설계 파일 형식을 확인해 주세요.')
        return json(result.data)
      }
      if (path === '/api/extract')
        return json(
          body.ai && body.kind !== 'api'
            ? await aiPlan(body.source, body.ai)
            : parsePlan(body.kind, body.source),
        )
      if (path === '/api/figma') return json({ source: await figmaMetadata(body.link) })
      if (path === '/api/devices') return json({ devices: await androidDevices() })
      if (path === '/api/status') {
        const status = await webdriver(endpointURL(body.url), '/status', 'GET', undefined, 6000)
        if (!status?.ready) throw Error(status?.message || 'Appium이 준비되지 않았습니다.')
        return json({ ok: true })
      }
      if (path === '/api/inspect') {
        if (active || inspecting) throw Error('다른 작업이 끝난 후 다시 시도해 주세요.')
        if (!['ios', 'android', 'adb'].includes(body.type)) throw Error('먼저 실제 기기를 설정해 주세요.')
        inspecting = true
        let d
        try {
          d = await (body.type === 'adb' ? androidDriver(body, true) : appiumDriver(body))
          return json({ elements: (await d.elements()).slice(0, 500) })
        } finally {
          if (d?.close) await d.close().catch(() => {})
          inspecting = false
        }
      }
      if (path === '/api/run') {
        if (active || inspecting) throw Error('현재 실행 중인 작업이 있습니다.')
        const steps = validate(body)
        const run = newRun(body, steps)
        active = { run, cancelled: false }
        void launch(run, steps, body.config)
        return json(run)
      }
      if (path === '/api/cancel') {
        if (active?.run.id === body.id) active.cancelled = true
        return json({ ok: true })
      }
      if (path === '/api/delete') {
        await forget(body.id)
        return json({ ok: true })
      }
      if (path === '/api/shutdown') {
        if (active || inspecting) throw Error('실행 중인 작업을 마친 후 종료해 주세요.')
        json({ ok: true })
        server.close()
        return
      }
      return json({ error: '없는 요청입니다.' }, 404)
    } catch (e) {
      json({ error: String(e.message).slice(0, 650) }, 400)
    }
  })
  await new Promise((ok, no) => {
    server.once('error', no)
    server.listen(port, '127.0.0.1', ok)
  })
  origin = 'http://127.0.0.1:' + server.address().port
  return { server, origin }
}
if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const port = Number(process.env.FLOWQA_PORT || 4271)
  const url = 'http://127.0.0.1:' + port
  try {
    await start({ port })
    console.log('FlowQA   ' + url + '\n서버를 종료하려면 Ctrl+C를 누르세요.')
  } catch (e) {
    if (
      e.code !== 'EADDRINUSE' ||
      (
        await fetch(url + '/health')
          .then((r) => r.json())
          .catch(() => null)
      )?.app !== 'FlowQA'
    )
      throw e
    console.log('이미 실행 중입니다. ' + url)
  }
  if (process.argv.includes('--open'))
    spawn('powershell.exe', ['-NoProfile', '-Command', 'Start-Process -FilePath "' + url + '"'], {
      windowsHide: true,
      stdio: 'ignore',
    }).unref()
}
