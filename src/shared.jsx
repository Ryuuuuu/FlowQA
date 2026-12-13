import React, { useEffect, useRef } from 'react'
import {
  X,
  ArrowLeft,
  MoveUp,
  Pointer,
  TextCursorInput,
  EyeOff,
  CircleCheck,
  Timer,
  Braces,
  LoaderCircle,
  Check,
  CircleAlert,
  CircleHelp,
  Clock3,
  Ban,
} from 'lucide-react'

export const sample =
  '홈 화면에서 ‘상품 검색’을 누르고 검색창에 ‘헤드폰’을 입력한다.\n검색 결과에서 ‘에어 헤드폰’을 선택하고 상세 화면에서 ‘장바구니 담기’를 누르면 장바구니에 ‘에어 헤드폰’이 표시된다.'
export const sampleSteps = ['홈 화면', '상품 검색', '검색 결과', '상품 상세', '장바구니'].map((title, i) => ({
  title,
  action: ['tap', 'input', 'tap', 'tap', 'assert'][i],
  target: ['상품 검색', '검색창', '에어 헤드폰', '장바구니 담기', '에어 헤드폰'][i],
  value: i === 1 ? '헤드폰' : '',
  locator: 'auto',
}))
export const createDemo = () => ({
  id: crypto.randomUUID(),
  name: '상품 검색 및 장바구니 담기',
  kind: 'text',
  sources: { text: sample },
  steps: sampleSteps,
  notes: [],
  example: true,
  updated: Date.now(),
})
export const examples = {
  text: sample,
  doc: '# 로그인 성공\n로그인 화면에서 이메일에 "test@example.com"을 입력한다.\n비밀번호에 "Test1234"를 입력한다.\n"로그인" 버튼을 누르면 "내 프로필"이 표시된다.',
  figma:
    '<section name="쇼핑">\n  <frame id="1:1" name="홈 화면"><instance name="버튼/상품 검색"/></frame>\n  <frame id="1:2" name="검색"><text name="최근 검색어"/></frame>\n</section>',
  api: 'openapi: 3.0.3\ninfo: { title: 상품 API, version: "1.0" }\npaths:\n  /products:\n    get:\n      summary: 상품 목록 조회\n      responses:\n        "200":\n          description: 성공\n          content:\n            application/json:\n              schema:\n                type: array\n                items:\n                  type: object\n                  required: [name, price]\n                  properties:\n                    name: { type: string }\n                    price: { type: integer }\n  /cart:\n    get:\n      summary: 장바구니 조회\n      responses:\n        "200": { description: 성공 }',
}
export const defaults = {
  type: 'demo',
  timeout: 5,
  capture: true,
  base: location.origin + '/sample-api',
  url: 'http://127.0.0.1:4723',
}
export const drivers = {
  demo: '데모 기기',
  adb: 'Android · ADB',
  android: 'Android · Appium',
  ios: 'iOS · Appium',
  api: 'API 서버',
}
export const kinds = { text: '자연어', doc: '기획서', figma: 'Figma MCP', api: 'API 명세' }
export const actions = {
  tap: '탭',
  input: '입력',
  assert: '표시 확인',
  absent: '미표시 확인',
  back: '뒤로 가기',
  wait: '대기',
  swipe: '스와이프',
  api: 'API 요청',
}
export const icons = {
  tap: Pointer,
  input: TextCursorInput,
  assert: CircleCheck,
  absent: EyeOff,
  back: ArrowLeft,
  wait: Timer,
  swipe: MoveUp,
  api: Braces,
}
export const statusNames = {
  pass: '통과',
  fail: '실패',
  running: '실행 중',
  skipped: '건너뜀',
  pending: '대기',
  stopped: '중지',
}
export const stepText = (s) =>
  s.action === 'wait'
    ? s.value + ' ms'
    : s.action === 'input'
      ? /password|비밀|패스워드|비번|pin|token/i.test(s.target)
        ? '••••••'
        : s.value || '값 필요'
      : s.action === 'swipe'
        ? { up: '위로', down: '아래로', left: '왼쪽', right: '오른쪽' }[s.target]
        : s.target
export function isDemo(steps) {
  return (
    steps.length === 5 &&
    steps.every(
      (s, i) =>
        s.action === sampleSteps[i].action &&
        s.target === sampleSteps[i].target &&
        s.value === sampleSteps[i].value &&
        s.locator === 'auto',
    )
  )
}
export const fmtDate = (t) => new Date(t).toLocaleString('ko-KR', { dateStyle: 'medium', timeStyle: 'short' })
export const time = (t) => (t < 1000 ? t + 'ms' : (t / 1000).toFixed(1) + '초')
export async function api(route, body) {
  const init =
    body === undefined
      ? {}
      : {
          method: 'POST',
          headers: {
            'X-FlowQA': '1',
            ...(body instanceof File
              ? { 'X-Name': encodeURIComponent(body.name) }
              : { 'Content-Type': 'application/json' }),
          },
          body: body instanceof File ? body : JSON.stringify(body),
        }
  const r = await fetch('/api/' + route, init).catch(() => {
    throw Error('로컬 서버에 연결되지 않았습니다. FlowQA.cmd를 실행해 주세요.')
  })
  const data = await r.json()
  if (!r.ok) throw Error(data.error || '요청에 실패했습니다.')
  return data
}
export function download(name, content, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}
export function IconButton({ icon: Icon, label, children, ...p }) {
  return (
    <button type="button" aria-label={label} title={label} {...p} className={'icon ' + (p.className || '')}>
      <Icon />
      {children}
    </button>
  )
}
export function Modal({ title, close, children, actions, width = 480, subtitle }) {
  const ref = useRef(null)
  useEffect(() => {
    let dialog = ref.current
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      style={{ width }}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === ref.current) {
          const r = ref.current.getBoundingClientRect()
          if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close()
        }
      }}
    >
      <header>
        <div>
          <h2>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
        <IconButton icon={X} label="닫기" onClick={close} />
      </header>
      <div className="modalbody">{children}</div>
      {actions && <footer>{actions}</footer>}
    </dialog>
  )
}
export function Status({ status }) {
  const Icon =
    { pass: Check, fail: CircleAlert, running: LoaderCircle, pending: Clock3, stopped: Ban, skipped: Ban }[
      status
    ] || CircleHelp
  return (
    <span className={'badge ' + status}>
      <Icon className={status === 'running' ? 'spin' : ''} />
      {statusNames[status]}
    </span>
  )
}
export function Field({ label, hint, children, ...p }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children || <input {...p} value={p.value ?? ''} />}
      {hint && <small>{hint}</small>}
    </label>
  )
}
export function Alert({ children }) {
  return children ? (
    <div className="alert">
      <CircleAlert />
      {children}
    </div>
  ) : null
}
export function FigmaMark() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <g stroke="currentColor" strokeWidth="1.9">
        <rect x="5" y="2" width="14" height="6.7" rx="3.35" />
        <path d="M12 2v16.7a3.4 3.4 0 1 1-3.4-3.4H12M8.4 15.3a3.3 3.3 0 1 1 0-6.6" />
        <circle cx="15.5" cy="12" r="3.3" />
      </g>
    </svg>
  )
}
