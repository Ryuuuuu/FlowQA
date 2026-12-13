import { chromium } from 'playwright-core'
import { randomUUID } from 'node:crypto'
import { Steps } from './plan.mjs'
import { sleep, waitFor, appiumDriver, androidDriver } from './native.mjs'
import { endpointURL } from './imports.mjs'

async function demoDriver(origin, fixture) {
  let browser
  for (const channel of ['chrome', 'msedge', undefined]) {
    try {
      browser = await chromium.launch({ channel, headless: true })
      break
    } catch {}
  }
  if (!browser) throw Error('데모 실행에 Chrome, Edge 또는 Playwright Chromium이 필요합니다.')
  try {
    const page = await browser.newPage({ viewport: { width: 360, height: 660 }, locale: 'ko-KR' })
    await page.goto(
      origin + (fixture === 'orders' ? '/orders.html' : fixture === 'signup' ? '/signup.html' : '/demo.html'),
    )
    await page.locator('main button').first().waitFor({ timeout: 5000 })
    return {
      close: () => browser.close(),
      capture: () => page.screenshot(),
      async perform(s, timeout, abort) {
        if (s.action === 'back') return page.evaluate(() => window.demoBack())
        if (s.action === 'swipe')
          return page.mouse.wheel(
            s.target === 'left' ? 250 : s.target === 'right' ? -250 : 0,
            s.target === 'up' ? 350 : s.target === 'down' ? -350 : 0,
          )
        const exact = s.locator !== 'contains'
        let loc = page.getByText(s.target, { exact }).filter({ visible: true })
        if (s.locator === 'id') loc = page.getByTestId(s.target)
        if (s.locator === 'accessibility') loc = page.getByLabel(s.target, { exact: true })
        if (s.locator === 'auto')
          loc = loc.or(page.getByLabel(s.target, { exact: true })).or(page.getByTestId(s.target))
        if (s.action === 'input' && s.locator === 'auto')
          loc = page.getByLabel(s.target, { exact: true }).or(page.getByTestId(s.target))
        const el = await waitFor(
          s,
          async () => {
            const elements = await loc.all()
            const visible = []
            for (const e of elements) {
              if (!(await e.isVisible())) continue
              // A label and its own form control are one interactive target.
              if (
                s.locator === 'auto' &&
                elements.length > 1 &&
                (await e.evaluate((n) => n.tagName === 'LABEL' && !!n.control))
              )
                continue
              visible.push(e)
            }
            if (!visible.length && ['assert', 'absent'].includes(s.action) && s.locator === 'auto') {
              for (const field of await page
                .locator('input:not([type="password"]):not([type="checkbox"])')
                .all()) {
                if ((await field.isVisible()) && (await field.inputValue()) === s.target) visible.push(field)
              }
            }
            return visible
          },
          timeout,
          abort,
        )
        if (s.action === 'tap') await el.click({ timeout })
        if (s.action === 'input') await el.fill(s.value, { timeout })
      },
    }
  } catch (e) {
    await browser.close()
    throw e
  }
}

function checkSchema(schema, value, root = schema, path = '$', depth = 0) {
  if (depth > 28) throw Error('응답 스키마의 참조가 너무 깊습니다.')
  if (!schema || typeof schema !== 'object') return
  if (schema.$ref) {
    if (!schema.$ref.startsWith('#/')) throw Error('외부 스키마 참조는 지원하지 않습니다.')
    const ref = schema.$ref
      .slice(2)
      .split('/')
      .reduce((o, k) => o?.[k.replace(/~1/g, '/').replace(/~0/g, '~')], root)
    if (!ref) throw Error('찾을 수 없는 스키마 참조 · ' + schema.$ref)
    return checkSchema(ref, value, root, path, depth + 1)
  }
  if (schema.nullable && value === null) return
  const actual = value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value
  if (
    schema.type &&
    ![schema.type].flat().some((t) => t === actual || (t === 'integer' && Number.isInteger(value)))
  )
    throw Error(path + ' 타입 불일치 · 기대 ' + schema.type + ' / 실제 ' + actual)
  if (Array.isArray(schema.enum) && !schema.enum.includes(value))
    throw Error(path + ' 값이 허용된 항목에 없습니다.')
  if (actual === 'object') {
    for (const k of schema.required || [])
      if (!Object.hasOwn(value, k)) throw Error(path + '.' + k + ' 필수 필드가 없습니다.')
    for (const [key, sub] of Object.entries(schema.properties || {}))
      if (Object.hasOwn(value, key)) checkSchema(sub, value[key], root, path + '.' + key, depth + 1)
  }
  if (actual === 'array' && schema.items)
    value.forEach((v, i) => checkSchema(schema.items, v, root, path + '[' + i + ']', depth + 1))
  if (Array.isArray(schema.allOf))
    schema.allOf.forEach((sub) => checkSchema(sub, value, root, path, depth + 1))
}
function apiURL(base, s) {
  const url = new URL(endpointURL(base) + '/' + s.target.replace(/^\/+/, ''))
  if (
    url.origin !== new URL(base).origin ||
    /[{}]/.test(s.target) ||
    !s.target.startsWith('/') ||
    s.target.startsWith('//')
  )
    throw Error('요청 경로를 /로 시작하고 {변수}는 테스트 값으로 바꿔 주세요.')
  return url
}
async function apiCall(s, config, timeout) {
  const response = await fetch(apiURL(config.base, s), {
    method: s.method,
    redirect: 'manual',
    headers: {
      Accept: 'application/json',
      ...(s.value ? { 'Content-Type': 'application/json' } : {}),
      ...(config.token ? { Authorization: 'Bearer ' + config.token } : {}),
    },
    body: s.value || undefined,
    signal: AbortSignal.timeout(timeout),
  })
  const code = String(response.status)
  if (s.status !== '2xx' ? s.status !== code : !response.ok)
    throw Error('응답 코드 불일치 · 기대 ' + s.status + ' / 실제 ' + code)
  if (s.schema) {
    const parts = []
    let len = 0
    for await (const chunk of response.body || []) {
      len += chunk.length
      if (len > 4000000) throw Error('응답이 4MB를 초과했습니다.')
      parts.push(chunk)
    }
    let data
    try {
      data = JSON.parse(Buffer.concat(parts).toString())
    } catch {
      throw Error('JSON 응답을 읽을 수 없습니다.')
    }
    checkSchema(s.schema, data)
  } else await response.body?.cancel()
  return 'HTTP ' + code + (s.schema ? ' · 기본 스키마 검사 통과' : '')
}
export function validate({ steps, config }) {
  if (config?.fixture === 'signup' && config.type !== 'demo')
    throw Error('회원가입 연습 화면은 데모 전용입니다. 실기기용 동선은 설계안에서 별도로 열어 주세요.')
  if (
    config?.fixture === 'orders' &&
    config.type !== 'demo' &&
    (!['adb', 'android'].includes(config.type) || config.appId !== 'local.flowqa.orders')
  )
    throw Error('주문 연습 동선은 데모 기기 또는 Android의 local.flowqa.orders에서 실행해 주세요.')
  if (!['demo', 'adb', 'android', 'ios', 'api'].includes(config?.type))
    throw Error('실행 환경을 선택해 주세요.')
  const list = Steps.safeParse(steps)
  if (!list.success) throw Error('동선 형식이 올바르지 않습니다. 1~100단계로 설정해 주세요.')
  for (const [index, s] of list.data.entries()) {
    const fail = (reason) => {
      throw Error(index + 1 + '단계 · ' + reason)
    }
    if (!s.target.trim() && !['wait', 'back'].includes(s.action)) fail('대상을 입력해 주세요.')
    if ((config.type === 'api') !== (s.action === 'api')) fail('앱 동선과 API 테스트는 따로 실행해 주세요.')
    if (s.action === 'wait' && (!/^\d+$/.test(s.value) || +s.value < 1 || +s.value > 30000))
      fail('대기 시간은 1~30,000ms로 지정해 주세요.')
    if (s.action === 'swipe' && !['up', 'down', 'left', 'right'].includes(s.target))
      fail('스와이프 방향을 선택해 주세요.')
    if (s.action === 'input' && !s.value) fail('입력값이 비어 있습니다.')
    if (s.action === 'back' && config.type === 'ios')
      fail('iOS에서는 화면에 있는 뒤로 버튼을 탭하도록 지정해 주세요.')
    if (s.action === 'input' && config.type === 'adb' && !/^[a-zA-Z0-9 @._+:-]+$/.test(s.value))
      fail('ADB에서 한글과 일부 특수문자는 입력할 수 없습니다. Android Appium을 선택해 주세요.')
    if (s.action === 'api') {
      if (!s.method || !/^([1-5]\d{2}|2xx)$/.test(s.status)) fail('메서드와 응답 코드를 확인해 주세요.')
      apiURL(config.base, s)
      if (s.value) {
        if (['GET', 'HEAD'].includes(s.method)) fail('이 메서드에는 본문을 사용할 수 없습니다.')
        try {
          JSON.parse(s.value)
        } catch {
          fail('JSON 본문을 확인해 주세요.')
        }
      }
    }
  }
  return list.data
}

export function newRun({ name, config }, steps) {
  return {
    id: randomUUID(),
    name: String(name || '새 동선').slice(0, 100),
    type: config.type,
    device:
      {
        adb: 'Android · ADB',
        android: 'Android · Appium',
        ios: 'iOS · Appium',
        api: 'API',
        demo: '데모 기기',
      }[config.type] + (config.appId ? ' · ' + config.appId : ''),
    status: 'running',
    created: Date.now(),
    verified: steps.some((s) => ['assert', 'absent', 'api'].includes(s.action)),
    steps: steps.map(({ action, target, title, method, status }) => ({
      action,
      target,
      title,
      method,
      expected: status,
      status: 'pending',
    })),
  }
}
export async function execute(run, steps, config, { origin, writeCapture, isCancelled }) {
  let driver
  const timeout = Math.min(Math.max(+config.timeout || 5, 1), 60) * 1000
  const check = () => {
    if (isCancelled()) throw Error('실행을 중지했습니다.')
  }
  let aborted = false
  try {
    if (config.type !== 'api')
      driver = await (config.type === 'demo'
        ? demoDriver(origin, config.fixture)
        : config.type === 'adb'
          ? androidDriver(config)
          : appiumDriver(config))
    for (const [index, s] of steps.entries()) {
      check()
      const row = run.steps[index]
      row.status = 'running'
      const start = Date.now()
      try {
        if (s.action === 'wait')
          for (let ms = Number(s.value); ms > 0; ms -= 200) {
            check()
            await sleep(Math.min(ms, 200))
          }
        else if (s.action === 'api') row.detail = await apiCall(s, config, timeout)
        else await driver.perform(s, timeout, check)
        check()
        row.status = 'pass'
      } catch (e) {
        row.status = isCancelled() ? 'stopped' : 'fail'
        row.detail = e.message.slice(0, 500)
        aborted = config.type !== 'api' || isCancelled()
      }
      row.duration = Date.now() - start
      if (driver && config.capture !== false && !isCancelled()) {
        try {
          await sleep(config.type === 'demo' ? 200 : 360)
          row.image = await writeCapture(index, await driver.capture())
        } catch {
          row.captureError = '화면 캡처 실패'
        }
      }
      if (aborted) break
    }
    run.status = isCancelled() ? 'stopped' : run.steps.some((s) => s.status === 'fail') ? 'fail' : 'pass'
  } catch (e) {
    run.error = String(e.message).slice(0, 600)
    run.status = isCancelled() ? 'stopped' : 'fail'
  } finally {
    for (const s of run.steps) if (s.status === 'pending') s.status = 'skipped'
    run.duration = Date.now() - run.created
    if (driver?.close) await driver.close().catch(() => {})
  }
}
