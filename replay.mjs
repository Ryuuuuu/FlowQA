import { parseArgs } from 'node:util'
import { readFile, writeFile, stat, mkdir, readdir } from 'node:fs/promises'
import { join, resolve, basename, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { start } from './server.mjs'
import { readFlow, resolveInputs, variableNames, fingerprint, snapshot } from './lib/replay.mjs'
import { suiteSchema } from './lib/designer.mjs'
import { validate, newRun, execute } from './lib/runner.mjs'
import { androidDevices } from './lib/native.mjs'

const usage =
  'npm run replay -- <file.json | folder> [--case S01] [--driver demo|adb|android|ios|api] [--app-id ID] [--url http://127.0.0.1:4723] [--serial SERIAL] [--udid UDID] [--device NAME] [--platform-version VERSION] [--activity ACTIVITY] [--base URL] [--vars inputs.local.json] [--timeout SEC] [--out DIR] [--capture] [--dry-run]'
const escape = (s) =>
  String(s ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '')
function junit(r) {
  const failed = r.status !== 'pass'
  const rows = r.steps.map(
    (s, i) =>
      '<testcase name="' +
      escape(i + 1 + ' ' + s.title + ' · ' + s.action) +
      '" time="' +
      (s.duration || 0) / 1000 +
      '">' +
      (s.status === 'fail'
        ? '<failure message="' + escape(s.detail) + '"/>'
        : s.status === 'pass'
          ? ''
          : '<skipped/>') +
      '</testcase>',
  )
  if (r.error) rows.unshift('<testcase name="setup"><failure message="' + escape(r.error) + '"/></testcase>')
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n<testsuite name="' +
    escape(r.name) +
    '" tests="' +
    rows.length +
    '" failures="' +
    (failed ? Math.max(1, r.steps.filter((s) => s.status === 'fail').length + Number(!!r.error)) : 0) +
    '" skipped="' +
    r.steps.filter((s) => ['stopped', 'skipped'].includes(s.status)).length +
    '" time="' +
    r.duration / 1000 +
    '">\n' +
    rows.join('\n') +
    '\n</testsuite>\n'
  )
}
async function json(path) {
  try {
    return JSON.parse((await readFile(path, 'utf8')).replace(/^\uFEFF/, ''))
  } catch {
    throw Error('JSON 파일을 읽을 수 없습니다. ' + basename(path))
  }
}
async function main() {
  const flags = Object.fromEntries(
    [
      'driver',
      'case',
      'app-id',
      'url',
      'serial',
      'udid',
      'device',
      'platform-version',
      'activity',
      'base',
      'vars',
      'timeout',
      'out',
    ].map((k) => [k, { type: 'string' }]),
  )
  const { values: v, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      ...flags,
      help: { type: 'boolean' },
      capture: { type: 'boolean' },
      'dry-run': { type: 'boolean' },
    },
  })
  if (v.help) {
    console.log(usage)
    return
  }
  if (!positionals.length) throw Error(usage)
  if (v.case && positionals.length !== 1) throw Error('--case에는 설계안 파일 하나만 지정하세요.')
  const vars = v.vars ? await json(v.vars) : {}
  if (!vars || typeof vars !== 'object' || Array.isArray(vars))
    throw Error('변수 파일은 JSON 객체여야 합니다.')
  const type = v.driver || 'demo',
    tasks = []
  for (const path of positionals) {
    const files = (await stat(path)).isDirectory()
      ? (await readdir(path))
          .filter((x) => x.endsWith('.flow.json'))
          .sort()
          .map((x) => join(path, x))
      : [path]
    if (!files.length) throw Error('폴더에 .flow.json 파일이 없습니다.')
    for (const file of files) {
      const raw = await json(file)
      let selected
      if (raw?.format === 'flowqa.design.v1') {
        const suite = suiteSchema.safeParse(raw)
        if (!suite.success) throw Error('설계안 형식이 올바르지 않습니다.')
        selected = suite.data.cases.find((c) => c.id === v.case)
        if (!selected) throw Error('설계안에서 실행할 사례 하나를 지정하세요. 예) --case S01')
        if (!['adb', 'android', 'ios'].includes(type))
          throw Error(
            '설계안은 검토 후 --driver adb, android 또는 ios로 실행하세요. PC 데모는 flows/signup을 사용하세요.',
          )
        console.warn(selected.id, selected.name, '· 준비 조건', selected.setup)
        for (const note of selected.manual) console.warn('별도 확인 ·', note)
      } else if (v.case) throw Error('--case는 설계안 파일 하나에만 사용하세요.')
      const flow = readFlow(selected ? { version: 1, name: selected.name, steps: selected.steps } : raw)
      const config = {
        type,
        fixture: flow.fixture,
        timeout: Number(v.timeout || flow.timeout || 5),
        appId: v['app-id'] || '',
        url: v.url || 'http://127.0.0.1:4723',
        serial: v.serial,
        udid: v.udid,
        device: v.device,
        platformVersion: v['platform-version'],
        activity: v.activity,
        base: v.base,
        capture: !!v.capture,
      }
      if (!Number.isFinite(config.timeout) || config.timeout < 1 || config.timeout > 60)
        throw Error('제한 시간은 1~60초입니다.')
      if (type === 'api') config.token = process.env.FLOWQA_API_TOKEN
      if (['adb', 'android', 'ios'].includes(type) && !config.appId)
        throw Error('대상 앱의 --app-id 를 지정하세요.')
      const inputs = resolveInputs(flow, vars)
      const steps = validate({ config, steps: inputs.steps })
      tasks.push({ file, config, flow, steps, selected })
    }
  }
  if (v['dry-run']) {
    for (const { file, steps } of tasks) console.log('VALID', basename(file), steps.length, 'steps')
    return
  }
  if (type === 'adb' && !v.serial) {
    const available = (await androidDevices()).filter((d) => d.state === 'device')
    if (available.length !== 1) throw Error('기기를 한 대 연결하거나 --serial 을 지정하세요.')
    for (const task of tasks) task.config.serial = available[0].serial
  }
  const root = resolve(v.out || 'artifacts')
  await mkdir(root, { recursive: true })
  let service,
    cancelled = false
  const interrupt = () => {
    cancelled = true
  }
  process.on('SIGINT', interrupt)
  try {
    if (type === 'demo')
      service = await start({
        port: 0,
        folder: join(root, '.demo'),
        staticRoot: join(dirname(fileURLToPath(import.meta.url)), 'public'),
      })
    for (const { file, config, flow, steps, selected } of tasks) {
      const saved = selected ? snapshot(flow.name, flow.steps, config) : flow
      const run = newRun({ name: saved.name, config }, saved.steps)
      if (selected) {
        run.caseId = selected.id
        run.manualChecks = selected.manual.length
      }
      const dir = join(root, run.id)
      await mkdir(dir)
      await writeFile(join(dir, 'replay.flow.json'), JSON.stringify(saved, null, 2) + '\n')
      run.sha256 = fingerprint(saved)
      const privateValues = variableNames(flow)
        .map((k) => vars[k])
        .filter(Boolean)
      if (config.token) privateValues.push(config.token)
      if (selected) privateValues.push(...steps.filter((s) => s.action === 'input').map((s) => s.value))
      const redact = (s) => privateValues.reduce((t, x) => t.replaceAll(x, '***'), s)
      await execute(run, steps, config, {
        origin: service?.origin,
        isCancelled: () => cancelled,
        writeCapture: async (i, bytes) => {
          const path = 'step-' + (i + 1) + '.png'
          await writeFile(join(dir, path), bytes)
          return path
        },
      })
      if (run.error) run.error = redact(run.error)
      for (const s of run.steps) if (s.detail) s.detail = redact(s.detail)
      await writeFile(join(dir, 'result.json'), JSON.stringify(run, null, 2) + '\n')
      await writeFile(join(dir, 'junit.xml'), junit(run))
      console.log(
        run.status.toUpperCase(),
        basename(file),
        run.steps.filter((s) => s.status === 'pass').length + '/' + steps.length,
        dir,
      )
      if (!run.verified) console.warn('동작만 확인했습니다. 기대 결과 검증 단계가 없습니다.')
      if (run.manualChecks)
        console.warn('화면 단계만 실행했습니다. 별도 확인 필요 · ' + run.manualChecks + '건')
      if (run.status !== 'pass') {
        if (run.error) console.error(run.error)
        run.steps.forEach((s, i) => {
          if (s.status === 'fail') console.error('STEP ' + (i + 1), s.action, s.target, s.detail)
        })
        process.exitCode = 1
      }
      if (cancelled) break
    }
  } finally {
    process.off('SIGINT', interrupt)
    service?.server.close()
  }
}
main().catch((err) => {
  console.error(err.message)
  process.exitCode = 2
})
