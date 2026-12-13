import { execFile } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { promisify } from 'node:util'
import { XMLParser } from 'fast-xml-parser'
import { endpointURL } from './imports.mjs'

const run = promisify(execFile)
export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
async function adb(args, raw = false) {
  try {
    return (
      await run('adb', args, {
        windowsHide: true,
        maxBuffer: 24 * 1024 * 1024,
        timeout: 18000,
        encoding: raw ? 'buffer' : 'utf8',
      })
    ).stdout
  } catch (e) {
    throw Error(
      e.code === 'ENOENT'
        ? 'ADB를 찾을 수 없습니다. Android SDK platform-tools를 PATH에 추가해 주세요.'
        : 'ADB 연결 오류 · ' + String(e.stderr || e.code).slice(0, 240),
    )
  }
}
export async function androidDevices(call = adb) {
  const result = await call(['devices', '-l'])
  return result
    .split(/\r?\n/)
    .slice(1)
    .filter((l) => l.trim())
    .map((l) => {
      const [serial, state] = l.trim().split(/\s+/)
      return { serial, state, model: l.match(/model:(\S+)/)?.[1]?.replaceAll('_', ' ') || serial }
    })
}
export function uiElements(xml) {
  if (!xml.includes('<')) throw Error('기기의 화면 구조를 읽지 못했습니다. 화면 잠금을 해제해 주세요.')
  const tree = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '',
    preserveOrder: true,
    htmlEntities: true,
  }).parse(xml.slice(xml.indexOf('<')))
  const list = []
  function walk(nodes) {
    for (const obj of nodes) {
      const a = obj[':@'],
        key = Object.keys(obj)[0]
      if (a && a.visible !== 'false' && a['displayed'] !== 'false') {
        const id = a['resource-id'] || a.name || '',
          accessibility = a['content-desc'] || a.name || ''
        const text = a.text || a.label || a.hint || a.value || ''
        const bounds = (a.bounds || '').match(/-?\d+/g)?.map(Number)
        const secret = a.password === 'true' || /SecureTextField/.test(key)
        if (id || accessibility || (text && !secret)) {
          list.push({
            text: secret ? '' : text,
            id,
            accessibility,
            hint: a.hint || '',
            bounds,
            app: a.package || '',
            enabled: a.enabled !== 'false',
            type: a.class || key,
          })
        }
      }
      if (Array.isArray(obj[key])) walk(obj[key])
    }
  }
  walk(tree)
  return list
}
export function matches(a, s) {
  const t = s.target
  const id = a.id === t || a.id.endsWith(':id/' + t)
  const text = a.text === t || a.hint === t
  const desc = a.accessibility === t
  switch (s.locator) {
    case 'id':
      return id
    case 'text':
      return text
    case 'contains':
      return a.text.includes(t) || a.accessibility.includes(t)
    case 'accessibility':
      return desc
    default:
      return id || text || desc
  }
}
export function swipeCoords(dir, w, h) {
  const [x1, y1, x2, y2] = {
    up: [0.5, 0.74, 0.5, 0.26],
    down: [0.5, 0.26, 0.5, 0.74],
    left: [0.8, 0.5, 0.2, 0.5],
    right: [0.2, 0.5, 0.8, 0.5],
  }[dir]
  return [x1 * w, y1 * h, x2 * w, y2 * h].map(Math.round)
}
export async function waitFor(s, find, timeout, abort) {
  const end = Date.now() + timeout
  do {
    abort?.()
    const matches = await find()
    if (s.action === 'absent') {
      if (matches.length) throw Error('표시되지 않아야 할 요소가 보입니다. ‘' + s.target + '’')
      if (Date.now() >= end) return
    } else if (matches.length) {
      if (matches.length > 1 && s.action !== 'assert')
        throw Error('‘' + s.target + '’ 요소가 여러 개입니다. 고유 ID를 지정해 주세요.')
      return matches[0]
    }
    await sleep(250)
  } while (s.action === 'absent' || Date.now() < end)
  throw Error(
    '‘' + s.target + '’ 요소를 ' + timeout / 1000 + '초 안에 찾지 못했습니다. 화면과 선택자를 확인해 주세요.',
  )
}

export async function androidDriver(config, inspect = false, call = adb) {
  const { serial, appId } = config
  const devices = await androidDevices(call)
  if (!serial || !devices.some((d) => d.serial === serial && d.state === 'device') || serial.startsWith('-'))
    throw Error('연결된 Android 기기를 선택하고 USB 디버깅을 허용해 주세요.')
  const cmd = (...args) => call(['-s', serial, 'shell', ...args.map(String)])
  const app = appId?.trim()
  if (app && !/^[A-Za-z][a-zA-Z0-9_.]*$/.test(app)) throw Error('Android 패키지명을 확인해 주세요.')
  if (!inspect && app) {
    const resolve = await cmd(
      'cmd',
      'package',
      'resolve-activity',
      '--brief',
      '-a',
      'android.intent.action.MAIN',
      '-c',
      'android.intent.category.LAUNCHER',
      '-p',
      app,
    ).catch(() => '')
    const component = resolve
      .split(/\r?\n/)
      .map((s) => s.trim())
      .find((s) => s.startsWith(app + '/') && /^[A-Za-z0-9_.]+\/[A-Za-z0-9_.]+$/.test(s))
    const out = await cmd(
      'am',
      'start',
      '-W',
      '-a',
      'android.intent.action.MAIN',
      '-c',
      'android.intent.category.LAUNCHER',
      ...(component ? ['-n', component] : ['-p', app]),
    )
    if (/Error|Exception|does not exist/i.test(out))
      throw Error('앱을 열지 못했습니다. 패키지명과 설치 여부를 확인해 주세요.')
    await sleep(500)
  }
  const elements = async () => {
    let xml = await cmd('-tt', 'uiautomator', 'dump', '/dev/tty').catch(() => '')
    if (!xml.includes('</hierarchy>')) {
      // Some ADB transports don't allocate a TTY. Remove only the file this run created.
      const file = '/data/local/tmp/flowqa-' + randomUUID() + '.xml'
      try {
        await cmd('uiautomator', 'dump', file)
        xml = await cmd('cat', file)
      } finally {
        await cmd('rm', '-f', file).catch(() => {})
      }
    }
    const end = xml.lastIndexOf('</hierarchy>')
    if (end < 0)
      throw Error('Android 화면을 읽지 못했습니다. 잠금, 애니메이션 또는 접근성 노출을 확인해 주세요.')
    const nodes = uiElements(xml.slice(0, end + 12))
    if (app && !nodes.some((n) => n.app === app))
      throw Error('대상 앱이 전면에 없습니다. ' + app + ' 화면을 열어 주세요.')
    return app ? nodes.filter((n) => n.app === app) : nodes
  }
  return {
    elements,
    capture: () => call(['-s', serial, 'exec-out', 'screencap', '-p'], true),
    async perform(s, timeout, abort) {
      if (s.action === 'back' || s.action === 'swipe') {
        if (app) await elements()
        if (s.action === 'back') return cmd('input', 'keyevent', '4')
        const size = [...(await cmd('wm', 'size')).matchAll(/(\d+)x(\d+)/g)].at(-1)
        if (!size) throw Error('화면 크기를 읽을 수 없습니다.')
        return cmd('input', 'swipe', ...swipeCoords(s.target, +size[1], +size[2]), 350)
      }
      const el = await waitFor(s, async () => (await elements()).filter((n) => matches(n, s)), timeout, abort)
      if (!['input', 'tap'].includes(s.action)) return
      if (!el?.enabled || !el.bounds || el.bounds.length !== 4)
        throw Error('요소를 누를 수 없습니다. 활성화 상태를 확인해 주세요.')
      const [x, y, r, b] = el.bounds
      if (r <= x || b <= y || x < 0 || y < 0) throw Error('화면 안에 보이는 요소를 선택해 주세요.')
      abort?.()
      await cmd('input', 'tap', Math.round((x + r) / 2), Math.round((y + b) / 2))
      if (s.action === 'input') {
        if (!/^[a-zA-Z0-9 @._+:-]+$/.test(s.value))
          throw Error('한글·특수문자 입력은 Android Appium을 사용해 주세요.')
        await sleep(250)
        await cmd('input', 'text', s.value.replaceAll(' ', '%s'))
      }
    },
  }
}
export async function webdriver(url, path, method = 'GET', data, timeout = 24000) {
  let res
  try {
    res = await fetch(url + path, {
      method,
      redirect: 'error',
      headers: { 'Content-Type': 'application/json' },
      body: data ? JSON.stringify(data) : undefined,
      signal: AbortSignal.timeout(timeout),
    })
  } catch {
    throw Error('Appium 서버에 연결할 수 없습니다. URL과 서버 상태를 확인해 주세요.')
  }
  const response = await res.json().catch(() => ({ value: { error: 'Appium 응답 형식 오류' } }))
  if (!res.ok || response.value?.error)
    throw Error(
      'Appium · ' +
        String(response.value?.message || response.value?.error || res.status)
          .split('\n')[0]
          .slice(0, 400),
    )
  return response.value
}
function quote(text) {
  if (!text.includes("'")) return "'" + text + "'"
  if (!text.includes('"')) return '"' + text + '"'
  return (
    'concat(' +
    text
      .split("'")
      .map((t) => "'" + t + "'")
      .join(',"\'",') +
    ')'
  )
}
export function selector(s, ios, appId = '') {
  const t = quote(s.target),
    id = ios ? '@name=' + t : '@resource-id=' + t + ' or @resource-id=' + quote(appId + ':id/' + s.target)
  const desc = (ios ? '@name' : '@content-desc') + '=' + t
  const value = ios ? '@label=' + t + ' or @value=' + t : '@text=' + t + ' or @hint=' + t
  const contains = (ios ? ['label', 'name', 'value'] : ['text', 'content-desc'])
    .map((att) => 'contains(@' + att + ',' + t + ')')
    .join(' or ')
  const clause =
    { text: value, accessibility: desc, id, contains }[s.locator] || [id, desc, value].join(' or ')
  return { using: 'xpath', value: '//*[' + clause + ']' }
}
export async function appiumDriver(config) {
  const ios = config.type === 'ios',
    url = endpointURL(config.url),
    app = config.appId?.trim()
  if (!app || !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(app))
    throw Error('실행할 앱의 패키지명 또는 Bundle ID를 입력해 주세요.')
  const caps = {
    platformName: ios ? 'iOS' : 'Android',
    'appium:automationName': ios ? 'XCUITest' : 'UiAutomator2',
    'appium:noReset': true,
    [ios ? 'appium:bundleId' : 'appium:appPackage']: app,
  }
  if (config.udid) caps['appium:udid'] = config.udid
  if (config.device) caps['appium:deviceName'] = config.device
  if (config.platformVersion) caps['appium:platformVersion'] = config.platformVersion
  if (!ios && config.activity) caps['appium:appActivity'] = config.activity
  const session = await webdriver(
    url,
    '/session',
    'POST',
    { capabilities: { alwaysMatch: caps, firstMatch: [{}] } },
    120000,
  )
  if (!session?.sessionId) throw Error('Appium 세션을 시작하지 못했습니다.')
  const root = url + '/session/' + encodeURIComponent(session.sessionId)
  const call = (path, method, data) => webdriver(root, path, method, data)
  return {
    close: () => call('', 'DELETE'),
    elements: async () => uiElements(await call('/source')),
    capture: async () => Buffer.from(await call('/screenshot'), 'base64'),
    async perform(s, timeout, abort) {
      if (s.action === 'back') {
        if (ios) throw Error('iOS에서는 화면의 뒤로 버튼을 탭하는 단계로 변경해 주세요.')
        return call('/back', 'POST', {})
      }
      if (s.action === 'swipe') {
        const { width, height } = await call('/window/rect')
        const [x, y, x2, y2] = swipeCoords(s.target, width, height)
        return call('/actions', 'POST', {
          actions: [
            {
              type: 'pointer',
              id: 'finger',
              parameters: { pointerType: 'touch' },
              actions: [
                { type: 'pointerMove', duration: 0, x, y },
                { type: 'pointerDown', button: 0 },
                { type: 'pointerMove', duration: 400, x: x2, y: y2 },
                { type: 'pointerUp', button: 0 },
              ],
            },
          ],
        })
      }
      const el = await waitFor(
        s,
        async () => {
          const arr = await call('/elements', 'POST', selector(s, ios, app))
          const ids = arr.map((e) => e['element-6066-11e4-a52e-4f735466cecf'] || e.ELEMENT).filter(Boolean)
          const visible = []
          for (const id of ids.slice(0, 50)) {
            const path = '/element/' + encodeURIComponent(id)
            if (await call(path + '/displayed')) visible.push(path)
            if (visible.length > 1) break
          }
          return visible
        },
        timeout,
        abort,
      )
      abort?.()
      if (s.action === 'tap') await call(el + '/click', 'POST', {})
      if (s.action === 'input') {
        await call(el + '/clear', 'POST', {})
        await call(el + '/value', 'POST', { text: s.value, value: [...s.value] })
      }
    },
  }
}
