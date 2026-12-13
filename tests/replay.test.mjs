import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile, writeFile, mkdtemp, rm, readdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { readFlow, snapshot, resolveInputs, variableNames } from '../lib/replay.mjs'
import { scenarios } from '../samples/orders/scenarios.mjs'
import { Steps } from '../lib/plan.mjs'
import { start } from '../server.mjs'
import { setTimeout as pause } from 'node:timers/promises'

test('published flows match all order scenarios', async () => {
  for (const p of scenarios) {
    const stored = readFlow(JSON.parse(await readFile('flows/orders/' + p.id + '.flow.json', 'utf8')))
    assert.deepEqual(stored, snapshot(p.name, p.steps, { fixture: 'orders', timeout: 6 }))
    assert.deepEqual(variableNames(stored), [])
  }
})
test('separate dynamic fields and remove input evidence', () => {
  const custom = Steps.parse([
    { action: 'input', target: '이메일', value: 'qa@example.com', evidence: 'qa@example.com' },
    { action: 'assert', target: '가입 완료 qa@example.com' },
  ])
  const saved = snapshot('로그인', custom, { url: 'bad.example', serial: 'SERIAL_NUMBER', token: 'private' })
  assert.doesNotMatch(JSON.stringify(saved), /qa@example.com|SERIAL_NUMBER|bad.example|private/)
  assert.deepEqual(variableNames(saved), ['INPUT_01'])
  assert.throws(() => resolveInputs(saved, {}), /INPUT_01/)
  assert.equal(resolveInputs(saved, { INPUT_01: 'demo' }).steps[1].target, '가입 완료 demo')
  assert.throws(() => readFlow({ ...saved, version: 100 }))
})
test('CLI: assertion failure creates redacted replay, results and JUnit', async (t) => {
  const folder = await mkdtemp(join(tmpdir(), 'flow-cli-'))
  t.after(() => rm(folder, { recursive: true, force: true }))
  const file = join(folder, 'test.json'),
    vars = join(folder, 'vars.json'),
    out = join(folder, 'artifacts')
  await writeFile(
    file,
    JSON.stringify({ name: 'fail cleanly', steps: [{ action: 'assert', target: '{{EXPECTED}}' }] }),
  )
  await writeFile(vars, JSON.stringify({ EXPECTED: 'flowqa-missing-element-78' }))
  const invoke = (args) =>
    spawnSync(process.execPath, ['replay.mjs', file, '--timeout', '1', '--out', out, ...args], {
      encoding: 'utf8',
      timeout: 25000,
    })
  assert.equal(invoke([]).status, 2)
  const result = invoke(['--vars', vars])
  assert.equal(result.status, 1)
  const [dir] = (await readdir(out)).filter((n) => !n.startsWith('.'))
  for (const f of ['result.json', 'junit.xml', 'replay.flow.json']) {
    const body = await readFile(join(out, dir, f), 'utf8')
    assert.doesNotMatch(body, /flowqa-missing-element-78/)
    if (f === 'junit.xml') assert.match(body, /failures="1"/)
  }
  assert.match(result.stderr, /STEP 1/)
})
test('server saves and deletes a replay bound to the original run', async (t) => {
  const folder = await mkdtemp(join(tmpdir(), 'flow-snapshot-'))
  const { server, origin } = await start({ port: 0, folder })
  t.after(async () => {
    server.close()
    await rm(folder, { recursive: true, force: true })
  })
  const post = async (name, data) =>
    fetch(origin + '/api/' + name, {
      method: 'POST',
      headers: { 'X-FlowQA': '1' },
      body: JSON.stringify(data),
    }).then((r) => r.json())
  const { id } = await post('run', {
    name: 'product',
    config: { type: 'api', base: origin },
    steps: [{ action: 'api', target: '/sample-api/products?number=synthetic', method: 'GET', status: '200' }],
  })
  let run
  for (let i = 0; i < 40 && !run; i++) {
    await pause(60)
    run = (await fetch(origin + '/api/state').then((r) => r.json())).history.find((r) => r.id === id)
  }
  assert.equal(run.status, 'pass')
  const path = origin + run.replay.url
  const data = await fetch(path).then((r) => r.json())
  assert.equal(data.steps[0].target, '{{PATH_01}}')
  assert.equal(data.steps[0].status, '200')
  await post('delete', { id })
  assert.equal((await fetch(path)).status, 404)
})
