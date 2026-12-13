import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { androidDriver, appiumDriver, uiElements, selector, waitFor } from '../lib/native.mjs'
import { newRun, validate, execute } from '../lib/runner.mjs'
import { parsePlan } from '../lib/plan.mjs'
import { readFile } from 'node:fs/promises'
const sample = JSON.parse(await readFile(new URL('../samples/MonoQA.json', import.meta.url)))
test('ADB matching, bounds, coordinates, typing and masked field extraction', async () => {
  const xml =
    '<hierarchy><node package="local.flowqa.mono" text="" content-desc="검색창" enabled="true" bounds="[10,20][210,100]"/><node package="local.flowqa.mono" password="true" text="secret" resource-id="local.flowqa.mono:id/pass"/></hierarchy>'
  const calls = []
  const d = await androidDriver({ serial: 'test', appId: 'local.flowqa.mono' }, true, async (args) => {
    if (args[0] === 'devices') return 'List of devices attached\ntest device model:Android\n'
    if (args[4] === 'uiautomator') return xml + 'UI hierchary dumped to: /dev/tty'
    calls.push(args.slice(3))
    return ''
  })
  assert.equal(uiElements(xml)[1].text, '')
  await d.perform(sample.steps[1], 500)
  assert.deepEqual(calls, [
    ['input', 'tap', '110', '60'],
    ['input', 'text', 'headphones'],
  ])
  assert.throws(
    () => validate({ steps: [{ ...sample.steps[1], value: '한글' }], config: { type: 'adb' } }),
    /Appium/,
  )
  await assert.rejects(
    waitFor(sample.steps[1], async () => [1, 2], 20),
    /여러 개/,
  )
})
for (const type of ['ios', 'android'])
  test(type + ' W3C Appium session, selection, input and cleanup', async (t) => {
    const calls = []
    const server = createServer(async (req, res) => {
      let b = ''
      req.setEncoding('utf8')
      for await (const c of req) b += c
      calls.push([req.method, req.url, b ? JSON.parse(b) : null])
      let value = null
      if (req.url === '/session') value = { sessionId: 'abc' }
      if (req.url.endsWith('/elements')) value = [{ 'element-6066-11e4-a52e-4f735466cecf': 'thing' }]
      if (req.url.endsWith('/displayed')) value = true
      if (req.url.endsWith('/window/rect')) value = { width: 390, height: 810 }
      if (req.url.endsWith('/source'))
        value = '<AppiumAUT><XCUIElementTypeButton name="buy" label="구매" visible="true" /></AppiumAUT>'
      res.end(JSON.stringify({ value }))
    })
    await new Promise((r) => server.listen(0, '127.0.0.1', r))
    t.after(() => server.close())
    const driver = await appiumDriver({
      type,
      url: 'http://127.0.0.1:' + server.address().port,
      appId: 'test.example',
      udid: 'test',
    })
    assert.equal((await driver.elements())[0].text, '구매')
    for (const step of sample.steps) await driver.perform({ ...step, value: '헤드폰' }, 1000)
    await driver.perform({ action: 'swipe', target: 'up' }, 1000)
    await driver.close()
    const c = calls[0][2].capabilities.alwaysMatch
    assert.equal(c['appium:automationName'], type === 'ios' ? 'XCUITest' : 'UiAutomator2')
    assert.equal(c[type === 'ios' ? 'appium:bundleId' : 'appium:appPackage'], 'test.example')
    assert.equal(calls.at(-1)[0], 'DELETE')
    assert.equal(calls.find((x) => x[1].endsWith('/value'))[2].text, '헤드폰')
    assert.equal(calls.filter((x) => x[1].endsWith('/click')).length, 3)
    assert.ok(calls.some((x) => x[1].endsWith('/actions')))
    assert.ok(selector({ target: 'x\'"y' }, true).value.includes('concat('))
  })
test('OpenAPI response, schema mismatch, status mismatch, and URL validation', async (t) => {
  const server = createServer((req, res) => {
    res.writeHead(200)
    res.end('{"id":1}')
  })
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  t.after(() => server.close())
  const spec = {
    openapi: '3.0.0',
    paths: {
      '/items/{id}': {
        get: {
          parameters: [{ in: 'path', name: 'id', example: 1 }],
          responses: {
            200: { content: { 'application/json': { schema: { $ref: '#/components/schemas/Product' } } } },
          },
        },
      },
    },
    components: {
      schemas: { Product: { type: 'object', required: ['id'], properties: { id: { type: 'integer' } } } },
    },
  }
  const [step] = parsePlan('api', JSON.stringify(spec)).steps
  assert.equal(step.target, '/items/1')
  const config = { type: 'api', base: 'http://127.0.0.1:' + server.address().port }
  const steps = validate({
    steps: [step, { ...step, schema: { required: ['x'] } }, { ...step, status: '204' }],
    config,
  })
  const run = newRun({ config }, steps)
  await execute(run, steps, config, { isCancelled: () => false })
  assert.equal(run.status, 'fail')
  assert.deepEqual(
    run.steps.map((s) => s.status),
    ['pass', 'fail', 'fail'],
  )
  assert.match(run.steps[1].detail, /필수/)
  assert.throws(() => validate({ steps: [{ ...step, target: '//example.com' }], config }))
  assert.throws(() => validate({ steps: [{ ...step, target: '/items/{id}' }], config }))
})
