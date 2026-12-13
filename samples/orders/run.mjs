import { execFileSync } from 'node:child_process'
import { appId, scenarios } from './scenarios.mjs'
import { setTimeout as pause } from 'node:timers/promises'
import { deepStrictEqual } from 'node:assert'
const base = 'http://127.0.0.1:' + Number(process.env.FLOWQA_PORT || 4271)
const ids = process.argv.slice(2)
const plans = ids.length ? ids.map((id) => scenarios.find((s) => s.id === id)) : scenarios
if (plans.some((s) => !s)) throw Error('시나리오 번호를 확인해 주세요.')
const adb = (...args) =>
  execFileSync('adb', ['-d', ...args], {
    encoding: 'utf8',
    timeout: 8000,
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'ignore'],
  }).trim()
const serial = adb('get-serialno')
const config = { type: 'adb', serial, appId, capture: false, timeout: 6 }
async function api(name, body) {
  const r = await fetch(
    base + '/api/' + name,
    body
      ? {
          method: 'POST',
          headers: { 'X-FlowQA': '1', 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }
      : {},
  )
  const data = await r.json()
  if (!r.ok) throw Error(data.error)
  return data
}
for (const plan of plans) {
  if (adb('get-serialno') !== serial || adb('shell', 'pm', 'list', 'packages', appId) !== 'package:' + appId)
    throw Error('주문 연습 앱을 설치한 기기를 연결하세요.')
  if (/showing=true/i.test(adb('shell', 'dumpsys', 'window', 'policy')))
    throw Error('테스트 기기 잠금을 해제해 주세요.')
  const { steps } = await api('extract', { kind: 'text', source: plan.source })
  const commands = (arr) => arr.map((s) => [s.action, s.target, s.value])
  deepStrictEqual(commands(steps), commands(plan.steps), '동선 추출 결과와 기대 동작이 다릅니다. ' + plan.id)
  steps.forEach((s, i) => (s.title = plan.steps[i].title))
  const run = await api('run', { name: plan.name, config, steps })
  console.log(new Date().toISOString(), plan.name, run.id, 'started')
  for (;;) {
    await pause(700)
    const state = await api('state')
    const r = state.history.find((s) => s.id === run.id)
    if (!r) {
      if (state.active?.id !== run.id) throw Error('실행 기록이 없습니다.')
      continue
    }
    console.log(
      plan.id,
      r.status,
      r.steps.filter((s) => s.status === 'pass').length + '/' + r.steps.length,
      r.duration + 'ms',
    )
    if (r.status !== 'pass') {
      console.error(r.error || r.steps.find((s) => s.status === 'fail')?.detail || '실행 중지')
      process.exitCode = 1
    }
    break
  }
  if (process.exitCode) break
}
