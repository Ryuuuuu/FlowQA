import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { mkdtemp, rm, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync, execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { readdir } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { start } from '../server.mjs'
import { design, suiteSchema } from '../lib/designer.mjs'
import { signupDemos } from '../lib/signup.mjs'
import { validate, newRun, execute } from '../lib/runner.mjs'
import { snapshot, variableNames } from '../lib/replay.mjs'
const request = '회원가입 기능을 테스트해줘'
async function fixture(t) {
  const folder = await mkdtemp(join(tmpdir(), 'flowqa-design-'))
  const { server, origin } = await start({ port: 0, folder })
  t.after(async () => {
    server.close()
    await rm(folder, { recursive: true, force: true })
  })
  return { folder, origin }
}
test('one sentence produces ten independent cases, with separate native preparation', async () => {
  const suite = await design({ source: request })
  assert.deepEqual(
    suite.cases.map((c) => c.kind),
    [
      'success',
      'email',
      'duplicate',
      'password',
      'terms',
      'expired',
      'network',
      'double',
      'restart',
      'platform',
    ],
  )
  for (const c of suite.cases) {
    assert.equal(c.origin, 'local')
    assert.equal(c.evidence, '')
    validate({ config: { type: 'android' }, steps: c.steps })
    assert.ok(['absent', 'assert'].includes(c.steps.at(-1).action))
    assert.doesNotMatch(JSON.stringify(c.steps), /연결 끊기|시간 경과|화면 재시작/)
  }
  assert.equal(suite.cases.at(-1).manual.length, 2)
  assert.equal(suite.cases[7].steps.filter((s) => s.action === 'tap' && s.target === '가입하기').length, 2)
  assert.equal(
    suite.cases[4].steps.some((s) => s.action === 'tap' && s.target.includes('약관')),
    false,
  )
  await assert.rejects(design({ kind: 'api', source: request }))
  await assert.rejects(design({ source: ' ' }))
})
test('planning rules change boundaries, button, expiry and message, without changing demos', async () => {
  const source =
    '회원가입\n비밀번호는 최소 12자 이상이어야 한다.\n인증번호는 5분 후 만료된다.\n이메일 형식 오류 시 “올바른 이메일을 입력하세요”를 표시한다.\n“계정 등록” 버튼을 누르면 가입 완료 후 “환영합니다”를 표시한다.'
  const { cases } = await design({ kind: 'doc', source })
  assert.equal(cases[0].steps.at(-1).target, '환영합니다')
  assert.equal(cases[0].steps.at(-2).target, '계정 등록')
  assert.equal(cases[0].steps[1].value.length, 12)
  assert.equal(cases[3].steps[1].value.length, 11)
  assert.equal(cases[1].steps.at(-2).target, '올바른 이메일을 입력하세요')
  assert.match(cases[5].setup, /5분/)
  assert.ok(source.includes(cases[3].evidence))
  assert.equal(cases[6].evidence, '')
  assert.equal(signupDemos[0].steps.at(-2).target, '가입 완료')
})
test('non-signup feature uses its own form fields', async () => {
  const { cases } = await design({
    source: '검색창에 “가방”을 입력한다. “검색” 버튼을 누르면 “결과”가 표시된다.',
  })
  assert.ok(cases.some((c) => c.kind.startsWith('empty_') && c.name.includes('검색창')))
  assert.ok(!JSON.stringify(cases).includes('회원가입'))
})
test('optional model uses actual source, merges missing coverage, filters evidence and rejects unsafe responses', async (t) => {
  const { origin } = await fixture(t)
  const source = '회원가입 기획서\n비밀번호는 9자 이상\n이메일 입력'
  const answer = {
    name: '회원가입',
    cases: [
      {
        kind: 'email',
        name: '이메일 공백',
        priority: 'P1',
        setup: '공백을 넣습니다.',
        expected: '입력 안내',
        evidence: '이메일 입력',
        steps: [
          { action: 'input', target: '이메일', value: 'a b' },
          { action: 'assert', target: '입력 안내' },
        ],
      },
      {
        kind: 'referral',
        name: '추천인 확인',
        priority: 'P2',
        setup: '가상 추천인',
        expected: '안내',
        evidence: '존재하지 않는 원문',
        steps: [{ action: 'assert', target: '안내' }],
      },
    ],
  }
  const messages = []
  const provider = createServer(async (req, res) => {
    let buf = ''
    for await (const part of req) buf += part
    messages.push({ body: JSON.parse(buf), path: req.url, key: req.headers.authorization })
    res.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify(answer) } }] }))
  })
  provider.listen(0, '127.0.0.1')
  await once(provider, 'listening')
  t.after(() => provider.close())
  const ai = {
    model: 'mock',
    endpoint: 'http://127.0.0.1:' + provider.address().port + '/v1',
    key: 'test-key',
  }
  const post = async (url, object) =>
    fetch(origin + '/api/' + url, {
      method: 'POST',
      headers: { 'X-FlowQA': '1' },
      body: JSON.stringify(object),
    })
  const result = await (await post('design', { kind: 'doc', source, ai })).json()
  assert.equal(messages[0].body.messages[1].content, source)
  assert.equal(messages[0].path, '/v1/chat/completions')
  assert.equal(messages[0].key, 'Bearer test-key')
  assert.equal(result.cases.length, 11)
  assert.equal(result.cases[1].evidence, '이메일 입력')
  assert.equal(result.cases[1].origin, 'ai')
  assert.equal(result.cases[3].steps[1].value.length, 8)
  assert.equal(result.cases.at(-1).evidence, '')
  assert.doesNotMatch(JSON.stringify(result), /test-key/)
  assert.deepEqual(await (await post('design/import', result)).json(), result)
  answer.cases[0].steps.unshift({ action: 'api', target: '/example' })
  assert.equal((await post('design', { source, ai })).ok, false)
  result.cases[1].steps = answer.cases[0].steps
  assert.equal((await post('design/import', result)).ok, false)
  assert.equal((await fetch(origin + '/api/state').then((r) => r.json())).history.length, 0)
})
test('CLI reads a document and preserves existing designs', async (t) => {
  const { folder } = await fixture(t)
  const file = join(folder, 'plan.md'),
    out = join(folder, 'result.design.json')
  await writeFile(file, request + '\n비밀번호는 14자 이상')
  const run = () =>
    spawnSync(process.execPath, ['design.mjs', '--file', file, '--out', out], { encoding: 'utf8' })
  const first = run()
  assert.equal(first.status, 0, first.stderr)
  const suite = suiteSchema.parse(JSON.parse(await readFile(out, 'utf8')))
  assert.equal(suite.cases[3].steps[1].value.length, 13)
  assert.equal(run().status, 2)
})
test('CLI replays only the selected design over mock Appium for both platforms', async (t) => {
  const { folder } = await fixture(t)
  const suite = await design({ source: request })
  const file = join(folder, 'signup.design.json')
  await writeFile(file, JSON.stringify(suite))
  const calls = []
  const appium = createServer(async (req, res) => {
    let raw = ''
    for await (const part of req) raw += part
    calls.push({ path: req.url, method: req.method, data: raw ? JSON.parse(raw) : null })
    let value = null
    if (req.url === '/session') value = { sessionId: 'mock-app' }
    if (req.url.endsWith('/elements')) value = [{ 'element-6066-11e4-a52e-4f735466cecf': 'field' }]
    if (req.url.endsWith('/displayed')) value = true
    res.end(JSON.stringify({ value }))
  })
  appium.listen(0, '127.0.0.1')
  await once(appium, 'listening')
  t.after(() => appium.close())
  const run = (type, ...args) =>
    promisify(execFile)(
      process.execPath,
      [
        'replay.mjs',
        file,
        '--driver',
        type,
        '--app-id',
        'test.example',
        '--out',
        join(folder, type),
        '--url',
        'http://127.0.0.1:' + appium.address().port,
        ...args,
      ],
      { timeout: 15000 },
    )
  await assert.rejects(run('android'), /--case/)
  await assert.rejects(run('ios', '--case', 'S99'), /--case/)
  assert.equal(calls.length, 0)
  for (const type of ['android', 'ios']) {
    calls.length = 0
    const { stdout, stderr } = await run(type, '--case', 'S10')
    assert.match(stdout, /PASS/)
    assert.match(stderr, /별도 확인 필요/)
    assert.equal(
      calls[0].data.capabilities.alwaysMatch['appium:automationName'],
      type === 'ios' ? 'XCUITest' : 'UiAutomator2',
    )
    assert.equal(calls.at(-1).method, 'DELETE')
    const [id] = await readdir(join(folder, type))
    const out = join(folder, type, id)
    const result = JSON.parse(await readFile(join(out, 'result.json'), 'utf8'))
    assert.equal(result.caseId, 'S10')
    assert.equal(result.manualChecks, 2)
    const replay = await readFile(join(out, 'replay.flow.json'), 'utf8')
    assert.doesNotMatch(replay, /new@example\.com|123456/)
    assert.match(replay, /INPUT_01/)
  }
})
test(
  'signup browser demos are replayable, separate from native execution',
  { timeout: 125000 },
  async (t) => {
    const { origin } = await fixture(t)
    const config = { type: 'demo', fixture: 'signup', capture: false, timeout: 4 }
    assert.equal(signupDemos.length, 9)
    for (const plan of signupDemos)
      await t.test(plan.name, async () => {
        const saved = JSON.parse(await readFile('flows/signup/' + plan.id + '.flow.json', 'utf8'))
        assert.deepEqual(saved, snapshot(plan.name, plan.steps, { ...config, timeout: 6 }))
        assert.deepEqual(variableNames(saved), [])
        assert.throws(() => validate({ steps: saved.steps, config: { type: 'ios', fixture: 'signup' } }))
        const steps = validate({ config, steps: saved.steps })
        const run = newRun({ config, name: plan.name }, steps)
        await execute(run, steps, config, { origin, isCancelled: () => false })
        assert.equal(
          run.status,
          'pass',
          run.error || JSON.stringify(run.steps.find((s) => s.status === 'fail')),
        )
      })
  },
)
test('UI designs, exports, imports and opens a demo for editing', { timeout: 50000 }, async (t) => {
  const { origin } = await fixture(t)
  let browser
  for (const channel of ['chrome', 'msedge', undefined]) {
    try {
      browser = await chromium.launch({ channel })
      break
    } catch {}
  }
  if (!browser) return t.skip('Chrome, Edge or Chromium required')
  t.after(() => browser.close())
  const page = await browser.newPage()
  page.setDefaultTimeout(8000)
  const click = (name) => page.getByRole('button', { name, exact: true }).first().click()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(origin)
  await page.getByLabel('요구사항 입력').fill(request)
  await click('동선 추출')
  await page.getByText('회원가입 · 시나리오 10개').waitFor()
  assert.equal(await page.locator('.caseList button').count(), 10)
  await page.locator('.caseList button').last().click()
  assert.match(await page.locator('.caseInfo').innerText(), /두 OS 비교 필요/)
  assert.equal(await page.getByText('기본 데모 열기').count(), 0)
  const dl = page.waitForEvent('download')
  await click('설계안 저장')
  const buffer = await readFile(await (await dl).path())
  assert.equal(JSON.parse(buffer).cases.length, 10)
  await page.keyboard.press('Escape')
  await page.locator('.titlebar .title').click()
  await page
    .locator('dialog input[type=file]')
    .setInputFiles({ name: 'scenario.design.json', mimeType: 'application/json', buffer })
  await page.locator('.caseList button').nth(6).click()
  await click('기본 데모 열기')
  await page.getByRole('heading', { name: '가입 데모 · 네트워크 오류' }).waitFor()
  await page.locator('.suiteLink button').click()
  await click('앱 동선 편집')
  await page.getByRole('heading', { name: '정상 회원가입' }).waitFor()
  assert.deepEqual(errors, [])
})
