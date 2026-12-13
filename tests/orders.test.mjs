import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { start } from '../server.mjs'
import { validate, newRun, execute } from '../lib/runner.mjs'
import { parsePlan } from '../lib/plan.mjs'
import { scenarios } from '../samples/orders/scenarios.mjs'
import { androidDriver } from '../lib/native.mjs'

test('explicit Android launcher resolved before am start', async () => {
  const commands = []
  await androidDriver({ appId: 'local.flowqa.orders', serial: 'test' }, false, async (args) => {
    if (args[0] === 'devices') return 'List of devices attached\ntest device model:Android\n'
    if (args[3] === 'cmd') return 'priority=0\nlocal.flowqa.orders/.MainActivity\n'
    commands.push(args)
    return 'Status: ok'
  })
  assert.deepEqual(commands[0].slice(-2), ['-n', 'local.flowqa.orders/.MainActivity'])
})
test('quoted negative wording is not a negative assertion', () => {
  assert.equal(parsePlan('text', '‘유효하지 않은 쿠폰입니다’가 표시된다.').steps[0].action, 'assert')
  assert.equal(parsePlan('text', '‘쿠폰’이 표시되지 않아야 한다.').steps[0].action, 'absent')
})
test('protect other apps from sample orders', () => {
  assert.throws(() =>
    validate({
      steps: scenarios[0].steps,
      config: { type: 'adb', fixture: 'orders', appId: 'org.example.other' },
    }),
  )
})
test('orders: parse each scenario and run in the browser', { timeout: 125000 }, async (t) => {
  const folder = await mkdtemp(join(tmpdir(), 'flowqa-orders-'))
  const { server, origin } = await start({ port: 0, folder })
  t.after(async () => {
    server.close()
    await rm(folder, { recursive: true, force: true })
  })
  const config = { type: 'demo', capture: false, timeout: 2, fixture: 'orders' }
  for (const plan of scenarios)
    await t.test(plan.name, async () => {
      const parsed = parsePlan('text', plan.source)
      const commands = (arr) => arr.map((s) => [s.action, s.target, s.value])
      assert.deepEqual(commands(parsed.steps), commands(plan.steps))
      const steps = validate({ config, steps: parsed.steps })
      const run = newRun({ config, name: plan.name }, steps)
      await execute(run, steps, config, { isCancelled: () => false, origin })
      assert.equal(
        run.status,
        'pass',
        run.error || JSON.stringify(run.steps.find((s) => s.status === 'fail')),
      )
    })
})
