import { Steps } from './plan.mjs'
import { scenarios } from '../samples/orders/scenarios.mjs'
import { signupDemos } from './signup.mjs'
import { z } from 'zod'
import { createHash } from 'node:crypto'

const fileSchema = z.object({
  version: z.literal(1).optional(),
  name: z.string().min(1).max(150),
  fixture: z.enum(['orders', 'signup']).optional(),
  timeout: z.number().min(1).max(60).optional(),
  steps: Steps,
})
const marker = /\{\{([A-Z][A-Z0-9_]{0,62})\}\}/g
export function readFlow(value) {
  const result = fileSchema.safeParse(value)
  if (!result.success)
    throw Error(
      '지원하지 않는 동선 형식 · ' +
        result.error.issues
          .map((e) => e.path.join('.'))
          .slice(0, 3)
          .join(', '),
    )
  return JSON.parse(JSON.stringify(result.data))
}
export function fingerprint(flow) {
  return createHash('sha256').update(JSON.stringify(flow)).digest('hex')
}
const sameCommands = (a, b) =>
  a.length === b.length &&
  a.every((s, i) => ['action', 'value', 'target', 'locator'].every((k) => s[k] === b[i][k]))
// Only exact matches to shipped, synthetic test inputs are portable as literals.
export function snapshot(name, steps, config = {}) {
  const sample = config.fixture === 'orders' ? scenarios : config.fixture === 'signup' ? signupDemos : []
  const builtIn = sample.some((plan) => sameCommands(steps, plan.steps))
  const secrets = new Map()
  const field = (k, i) => '{{' + k + '_' + String(i + 1).padStart(2, '0') + '}}'
  const replace = (value) => {
    if (!secrets.size) return value
    const keys = [...secrets.keys()].sort((a, b) => b.length - a.length)
    const pattern = keys.map((k) => k.replace(/[.*+?^$\x7b\x7d()|[\]\\]/g, '\\$&')).join('|')
    return value.replace(new RegExp(marker.source + '|' + pattern, 'g'), (match, variable) =>
      variable ? match : secrets.get(match),
    )
  }
  const keep = (s, i) => {
    const { title, action, target, locator, value, status, method } = s
    const out = { title, action, target, locator, value, status, method }
    if (!builtIn && action === 'input' && value && !/^\{\{[A-Z][A-Z0-9_]*\}\}$/.test(value)) {
      if (!secrets.has(value)) secrets.set(value, field('INPUT', i))
      out.value = secrets.get(value)
    }
    if (action === 'api') {
      if (value) out.value = field('BODY', i)
      if (target.includes('?')) out.target = field('PATH', i)
      if (s.schema) out.schema = stripExamples(s.schema)
    }
    return out
  }
  const frozen = steps.map(keep).map((s) => ({ ...s, target: replace(s.target), title: replace(s.title) }))
  return readFlow({
    version: 1,
    name: replace(name),
    fixture: config.fixture,
    timeout: Math.max(1, Math.min(60, +config.timeout || 5)),
    steps: frozen,
  })
}
function stripExamples(x) {
  if (Array.isArray(x)) return x.map(stripExamples)
  if (!x || typeof x !== 'object') return x
  return Object.fromEntries(
    Object.entries(x)
      .filter(([k]) => !['description', 'example', 'examples', 'default', 'title'].includes(k))
      .map(([k, v]) => [
        k,
        ['properties', 'schemas', 'definitions'].includes(k) && v && typeof v === 'object'
          ? Object.fromEntries(Object.entries(v).map(([field, sub]) => [field, stripExamples(sub)]))
          : stripExamples(v),
      ]),
  )
}
export function variableNames(flow) {
  return [
    ...new Set(
      [flow.name, ...flow.steps.flatMap((s) => [s.title, s.target, s.value])].flatMap((s) =>
        [...s.matchAll(marker)].map((m) => m[1]),
      ),
    ),
  ]
}
export function resolveInputs(flow, vars = {}) {
  const missing = variableNames(flow).filter((k) => !Object.hasOwn(vars, k) || typeof vars[k] !== 'string')
  if (missing.length) throw Error('입력 변수가 필요합니다. --vars inputs.local.json · ' + missing.join(', '))
  const sub = (s) => s.replace(marker, (_, k) => vars[k])
  return readFlow({
    ...flow,
    name: sub(flow.name),
    steps: flow.steps.map((s) => ({ ...s, target: sub(s.target), title: sub(s.title), value: sub(s.value) })),
  })
}
