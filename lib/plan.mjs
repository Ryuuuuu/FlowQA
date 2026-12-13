import { z } from 'zod'
import { parse as parseYaml } from 'yaml'
import { XMLParser } from 'fast-xml-parser'

export const Step = z.object({
  title: z.string().max(150).default(''),
  action: z.enum(['tap', 'input', 'assert', 'absent', 'swipe', 'back', 'wait', 'api']),
  target: z.string().max(1400).default(''),
  value: z.string().max(20000).default(''),
  locator: z.enum(['auto', 'id', 'text', 'accessibility', 'contains']).default('auto'),
  method: z.enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS']).optional(),
  status: z.string().max(5).optional(),
  schema: z.any().optional(),
  evidence: z.string().max(500).optional(),
})
export const Steps = z.array(Step).min(1).max(100)
const str = (v) => String(v ?? '').trim()
const clean = (v) =>
  str(v)
    .replace(/^[\s:："'‘’“”「」\[\]<>`]+|[\s:："'‘’“”「」\[\]<>`.]+$/gu, '')
    .trim()
const trimTarget = (v) =>
  clean(
    clean(v)
      .replace(
        /^(?:그리고|그다음|그 다음|이후|마지막으로|사용자(?:가|는)|유저(?:가|는)|다시|먼저|then|and)\s+/i,
        '',
      )
      .replace(/(?:에서|으로|을|를|에|가|이|은|는|로)\s*$/, '')
      .replace(/\s+(?:버튼|메뉴|항목|아이콘|문구|메시지|텍스트|링크|탭)(?:을|를|가|이)?$/, ''),
  )
const quotes = /[‘“"'「]([^’”"'」\n]{1,160})[’”"'」]/g
const actionVerb =
  /(?:눌러|누르|누른|누름|클릭|탭(?:하|해|한|할|\s*$)|터치|선택|접속|진입|이동|열기|검색하|클릭한다|고르|연다|들어가|tap\b|click\b|open\b|select\b)/i
const assertion =
  /(?:표시|보여|보이|나와|나타|노출|확인|도착|출력|검증|떠야|띄워|조회된|진입한|이동한|성공한|된다|있어야|assert|expect|visible|verify|should see|check\b)/i
function localText(source) {
  const steps = [],
    notes = []
  let screen = '시작 화면',
    hint = '',
    unresolved = 0
  const push = (action, target, value = '', evidence = '', title = '') => {
    if (!target && !['wait', 'back'].includes(action)) return
    steps.push({
      action,
      target,
      value,
      evidence: evidence.slice(0, 490),
      title: (title || screen).slice(0, 100),
    })
    if (action === 'tap') screen = target.replace(/\s*버튼$/, '')
    if (action === 'input') screen = /검색/.test(target) ? '검색 결과' : screen
  }
  const quoted = []
  const text = source
    .replace(/\r/g, '')
    .replace(quotes, (t) => '⟦' + (quoted.push(t) - 1) + '⟧')
    .replace(/(?:^|\n)\s*(?:[-*•·]|(?:step\s*)?\d+[.)]\s*)\s*/gi, '\n')
  for (let raw of text.split(
    /(?:[\n;→⇒➜]+|->|=>|[.!?。](?=\s|$)|,\s*(?!\d)|(?<=(?:하고|한 후|한 뒤|누르고|누른 후|누른 뒤|눌러|입력하면|누르면|탭하면|선택하면|클릭하면|입력 후|입력한 뒤|클릭 후|선택 후|탭 후|진입 후|하고 나서|로그인 후|담은 뒤|담은 후|담고|검색 후|실행 후|누른 다음|열고|열어|추가 후|접속 후))\s+|\s+(?:그리고|그 다음|이어서|그다음|then)\s+)/i,
  )) {
    raw = raw.replace(/⟦(\d+)⟧/g, (t, i) => quoted[i] ?? t)
    raw = raw
      .trim()
      .replace(/^(?:이후|이때|다음으로|다시|그리고|마지막으로|사용자(?:가|는)|유저(?:가|는)|먼저)\s+/, '')
    if (!raw) continue
    if (/^(?:#|제목[:：]|시나리오[:：]|기능명?[:：]|테스트 케이스[:：])/.test(raw)) {
      hint = clean(raw.replace(/^#+|^.*?[:：]/, ''))
      continue
    }
    if (/^(?:전제조건|사전\s*조건|참고|설명|배경|목적|비고)\s*[:：]/.test(raw)) {
      notes.push(raw.slice(0, 200))
      continue
    }
    const evidence = raw
    let context = raw.match(
      /^(.{0,28}?(?:화면|페이지|탭|뷰|폼|홈|상세|목록|메뉴|마이페이지|장바구니|검색 결과))에서\s+/,
    )
    if (context) {
      screen = clean(context[1])
      raw = raw.slice(context[0].length)
    }
    const q = [...raw.matchAll(quotes)].map((m) => m[1].trim())
    if (/^(?:앱|애플리케이션)\s*(?:실행|시작|열기|접속|열어)(?:\s*후|한다|하고)?$/.test(raw)) {
      notes.push('기기 설정에서 시작할 앱을 지정해 주세요.')
      continue
    }
    if (
      !q.length &&
      /^(?:(?:이메일|아이디|ID)(?:과|와| 및 )\s*(?:비밀번호|패스워드)(?:로|를 이용해)\s*)?로그인(?:\s*기능|한다|하고|하기| 후)?$/i.test(
        raw,
      ) &&
      (/기능|비밀번호|패스워드/.test(raw) || source.trim() === '로그인')
    ) {
      const login = /아이디|ID/i.test(raw) ? '아이디' : '이메일'
      push('input', login, '', evidence, '로그인')
      push('input', '비밀번호', '', evidence, '로그인')
      push('tap', '로그인', '', evidence, '로그인')
      if (source.trim() === raw) push('assert', '홈', '', evidence, '로그인 완료')
      notes.push(
        '일반적인 로그인 양식으로 추정했습니다. 테스트용 계정, 입력란 이름과 성공 문구를 확인해 주세요.',
      )
      continue
    }
    if (
      /^(?:상품|제품|항목|키워드|콘텐츠)?(?:을|를)?\s*검색(?:\s*기능|한다|하고|하기| 후|한 뒤|한 후)$/.test(
        raw,
      )
    ) {
      push('tap', '검색', '', evidence)
      push('input', '검색창', '', evidence, '검색')
      notes.push('검색 동작을 추정했습니다. 검색어와 실제 버튼을 지정해 주세요.')
      continue
    }
    if (/장바구니에\s*(?:상품을\s*)?(?:담|추가)/.test(raw) && !assertion.test(raw)) {
      push('tap', '장바구니 담기', '', evidence, '상품 상세')
      notes.push('장바구니 버튼의 이름을 추정했습니다. 상품 선택 단계가 필요한지 확인해 주세요.')
      continue
    }
    const wait = raw.match(/(\d+(?:\.\d+)?)\s*(초|ms|s)\s*(?:대기|기다|wait)?/i)
    if (wait && /(기다|대기|wait)/i.test(raw)) {
      push('wait', '', String(Math.round(+wait[1] * (wait[2] === 'ms' ? 1 : 1000))), evidence)
      continue
    }
    if (/뒤로\s*가|뒤로\s*이동|^back$/i.test(raw)) {
      push('back', '', '', evidence)
      continue
    }
    if (/스와이프|스크롤|swipe|scroll/i.test(raw)) {
      push(
        'swipe',
        /왼|좌측|left/i.test(raw)
          ? 'left'
          : /오른|우측|right/i.test(raw)
            ? 'right'
            : /아래로\s*스와이프|위로\s*스크롤|swipe down|scroll up/i.test(raw)
              ? 'down'
              : 'up',
        '',
        evidence,
      )
      continue
    }
    if (
      /입력(?!\s*(?:화면|페이지|칸|창|란|필드|폼|버튼))|작성(?!\s*화면)|기입|채우|넣|\btype\b|\bfill\b|\benter\b/i.test(
        raw.replace(quotes, ''),
      ) &&
      !/(?:입력|작성).*(?:오류|실패|필수).*(?:노출|표시|확인)/.test(raw)
    ) {
      const match = raw.match(/^(.+?)(?:에다가|에는|에|:|=)\s*(.+?)(?:을|를)?\s*(?:입력|작성|기입|넣|채우)/)
      const en = raw.match(/(?:enter|type)\s+(.+?)\s+(?:in|into)\s+(.+)/i)
      const field =
        clean(
          (match?.[1] || en?.[2] || (q.length > 1 ? q[0] : raw.split(/입력|작성/)[0]))
            .trim()
            .replace(/\s*입력란$/, ''),
        ) || '입력란'
      const value = clean(match?.[2] || en?.[1] || q[1] || '')
      if (!value && /(?:와|과|및|\/)/.test(field)) {
        for (const f of field.split(/\s*(?:와|과|및|\/)\s*/)) push('input', trimTarget(f), '', evidence)
      } else push('input', field.replace(/(?:을|를)$/, ''), value, evidence)
      if (!value) notes.push('실행 전에 빈 입력값을 채워 주세요.')
      continue
    }
    const isAssert =
      assertion.test(raw.replace(/확인\s*버튼/, '').replace(quotes, '')) ||
      /^기대\s*(?:결과|동작)/.test(raw) ||
      /사라|없어야|미노출|숨김|화면(?:으로|에)\s*(?:진입|이동)/.test(raw)
    if (isAssert && !/(?:확인|로그인|선택)(?:을|를)?\s*(?:누르|클릭|버튼을)/.test(raw)) {
      const absent = /사라|없어야|않|미노출|숨김|not visible|absent|hidden/i.test(raw.replace(quotes, ''))
      const target =
        q.at(-1) ||
        trimTarget(
          raw
            .replace(/^(?:기대\s*(?:결과|동작)|검증|확인|assert|verify|expect|check)\s*[:：]?\s*/i, '')
            .replace(
              /\s*(?:(?:표시|노출|보이|보여|나타|확인|검증|출력|떠야|없어야|사라|이동|진입|나와|있어야|should be|is visible|visible|된다)).*$/i,
              '',
            ),
        ).replace(/\s+화면$/, '')
      if (target) {
        push(absent ? 'absent' : 'assert', target, '', evidence)
        continue
      }
    }
    if (
      /^(?:로그인|회원가입|로그아웃)(?:한 뒤|한다|합니다|하고|한 후| 후|하기|한다면|해야|하면|을|을 한다)?$/.test(
        raw,
      )
    ) {
      push('tap', raw.match(/^로그인|회원가입|로그아웃/)[0], '', evidence)
      continue
    }
    if (actionVerb.test(raw) || q.length) {
      let target =
        q[0] || trimTarget(raw.replace(/^(?:tap|click|open|select)\s+(?:on\s+)?/i, '').split(actionVerb)[0])
      if (target) {
        push('tap', target, '', evidence)
        continue
      }
    }
    if (raw.length <= 32 && !/합니다|해야|입니다|된다|한다$/.test(raw)) {
      if (!steps.length && /화면$|페이지$|^홈$/.test(raw)) {
        screen = clean(raw)
        continue
      }
      if (/화면$/.test(raw)) push('assert', clean(raw.replace(/\s*화면$/, '')), '', evidence, raw)
      else {
        push('tap', clean(raw), '', evidence)
        if (!/[→⇒➜]|->|=>/.test(source))
          notes.push('동사가 없는 짧은 문구를 탭 대상으로 추정했습니다. 각 단계를 확인해 주세요.')
      }
      continue
    }
    unresolved++
  }
  if (!steps.length)
    throw Error(
      '동작을 구분하지 못했습니다. 화면 이름, 누를 버튼, 기대 문구를 써 주세요. 설정에서 AI 분석도 연결할 수 있습니다.',
    )
  if (unresolved)
    notes.push('동작을 판단하기 어려운 문장 ' + unresolved + '개를 제외했습니다. 원문과 비교해 주세요.')
  if (!steps.some((s) => s.action === 'assert' || s.action === 'absent'))
    notes.push('기대 결과가 없습니다. 화면 확인 단계를 추가하면 결과를 검증할 수 있습니다.')
  return { name: hint || steps[0].target + ' 동선', steps, notes: [...new Set(notes)] }
}

export function fromFigma(source) {
  let frames = [],
    notes = [],
    edges = []
  const collect = (node, parent = null) => {
    if (!node || typeof node !== 'object') return
    if (Array.isArray(node)) {
      node.forEach((n) => collect(n, parent))
      return
    }
    const type = (node.type || '').toUpperCase()
    let owner = parent
    if (!parent && ['FRAME', 'COMPONENT', 'INSTANCE', 'SCREEN'].includes(type) && node.name) {
      owner = { id: node.id || String(frames.length), title: node.name, texts: [], buttons: [] }
      frames.push(owner)
    }
    if (owner) {
      const label = node.characters || node.name
      if (label && type === 'TEXT') owner.texts.push(label)
      if (label && /버튼|btn|button|CTA/i.test(label))
        owner.buttons.push(label.replace(/^(?:btn|button|CTA|버튼)\s*[\/:._ -]*/i, '').replace(/ 버튼$/, ''))
      for (const a of [
        node,
        ...(node.reactions || []).flatMap((r) => r.actions || [r.action]),
        ...(node.interactions || []).flatMap((r) => r.actions || [r.action]),
      ]) {
        const dest = a?.destinationId || a?.transitionNodeID
        if (dest && dest !== owner.id)
          edges.push({
            from: owner.id,
            to: dest,
            label: (node.children?.find((c) => c.characters)?.characters || label || '')
              .replace(/^(?:btn|button|CTA|버튼)\s*[\/:._ -]*/i, '')
              .replace(/ 버튼$/, ''),
          })
      }
    }
    for (const c of node.children || []) collect(c, owner)
  }
  if (/^\s*[\[{]/.test(source)) {
    let json = JSON.parse(source)
    if (json.content?.find?.((c) => c.type === 'text'))
      return fromFigma(
        json.content
          .filter((c) => c.type === 'text')
          .map((c) => c.text)
          .join('\n'),
      )
    if (json.nodes) Object.values(json.nodes).forEach((n) => collect(n.document || n))
    else collect(json.document || json.frames || json)
  } else {
    const xml = source.match(
      /<(?:canvas|frame|section|page|document|instance|component|screen)\b[\s\S]*>/i,
    )?.[0]
    if (!xml) return localText(source)
    const root = new XMLParser({
      ignoreAttributes: false,
      attributeNamePrefix: '',
      preserveOrder: true,
      processEntities: false,
    }).parse(xml)
    function convert(list) {
      return list.flatMap((n) => {
        const key = Object.keys(n)[0]
        if (!key || !Array.isArray(n[key])) return []
        return [{ type: key, ...n[':@'], children: convert(n[key]) }]
      })
    }
    collect(convert(root))
  }
  if (!frames.length)
    throw Error('화면 프레임을 찾을 수 없습니다. Figma에서 화면들이 포함된 섹션이나 프레임을 선택해 주세요.')
  const steps = [],
    used = new Set()
  let f = frames.find((f) => !edges.some((e) => e.to === f.id)) || frames[0]
  while (f && !used.has(f.id)) {
    used.add(f.id)
    const link = edges.find((e) => e.from === f.id && frames.some((t) => t.id === e.to) && !used.has(e.to))
    const next = link
      ? frames.find((t) => t.id === link.to)
      : edges.length
        ? null
        : frames[frames.indexOf(f) + 1]
    const target = next
      ? link?.label || f.buttons.at(-1) || f.texts.at(-1) || next.title
      : f.texts[0] || f.title
    steps.push({
      title: f.title,
      action: next ? 'tap' : 'assert',
      target,
      value: '',
      evidence:
        'Figma · ' + f.id + ' · ' + (link ? '프로토타입 연결' : next ? '레이어 순서로 추정' : '화면 문구'),
    })
    f = next
  }
  if (!edges.length)
    notes.push(
      '프로토타입 연결이 없어 프레임 순서와 레이어 이름으로 추정했습니다. 실제 탭 대상과 순서를 확인해 주세요.',
    )
  if (used.size < frames.length)
    notes.push(
      '첫 경로만 추출했습니다. 분기 또는 연결되지 않은 화면 ' +
        (frames.length - used.size) +
        '개는 별도로 확인해 주세요.',
    )
  return { name: steps[0].title + ' 동선', steps, notes }
}
function apiPlan(source) {
  let spec
  try {
    spec = parseYaml(source, { maxAliasCount: 20, schema: 'core' })
  } catch {
    throw Error('JSON 또는 YAML 문법을 확인해 주세요.')
  }
  if (!spec?.paths) throw Error('OpenAPI 또는 Swagger 명세의 paths 항목을 찾지 못했습니다.')
  const deref = (o, depth = 0) => {
    if (!o?.$ref || depth > 8 || !o.$ref.startsWith('#/')) return o
    return deref(
      o.$ref
        .slice(2)
        .split('/')
        .reduce((v, k) => v?.[k.replace(/~1/g, '/').replace(/~0/g, '~')], spec),
      depth + 1,
    )
  }
  const steps = [],
    notes = []
  for (const [path, ops] of Object.entries(spec.paths)) {
    for (const [m, op] of Object.entries(ops)) {
      if (!/^(?:get|post|put|patch|delete|head|options)$/i.test(m)) continue
      const status = Object.keys(op.responses || {}).find((s) => /^2\d\d$/.test(s)) || '2xx'
      const res = deref(op.responses?.[status])
      const media = res?.content?.['application/json']
      const schema = media?.schema || res?.schema
      const body = deref(op.requestBody)?.content?.['application/json']
      const params = [...(ops.parameters || []), ...(op.parameters || [])]
        .map((p) => deref(p))
        .filter(Boolean)
      const value =
        body?.example ?? deref(body?.schema)?.example ?? params.find((p) => p.in === 'body')?.schema?.example
      let target = path
      const query = []
      for (const p of params) {
        const example = p.example ?? p.schema?.example ?? p.schema?.default ?? p.default
        if (p.in === 'path' && example != null)
          target = target.replace('{' + p.name + '}', encodeURIComponent(example))
        if (p.in === 'query' && (p.required || example != null))
          query.push(
            encodeURIComponent(p.name) +
              '=' +
              (example != null ? encodeURIComponent(example) : '{' + p.name + '}'),
          )
      }
      if (query.length) target += '?' + query.join('&')
      steps.push({
        action: 'api',
        title: op.summary || op.operationId || path,
        method: m.toUpperCase(),
        target,
        status,
        value: value === undefined ? '' : JSON.stringify(value, null, 2),
        schema: schema
          ? {
              ...schema,
              components: { schemas: spec.components?.schemas || {} },
              definitions: spec.definitions || {},
            }
          : undefined,
        evidence: m.toUpperCase() + ' ' + path,
      })
      if (body && value === undefined && op.requestBody?.required)
        notes.push(m.toUpperCase() + ' ' + path + ' 요청 본문을 입력해 주세요.')
    }
  }
  if (!steps.length) throw Error('테스트할 API 작업을 찾을 수 없습니다.')
  if (steps.some((s) => s.target.includes('{'))) notes.push('{변수}를 실제 테스트 값으로 바꿔 주세요.')
  if (steps.some((s) => !['GET', 'HEAD', 'OPTIONS'].includes(s.method)))
    notes.push('데이터를 변경할 수 있는 요청이 있습니다. 테스트 서버와 본문을 확인해 주세요.')
  notes.push('명세 순서로 독립 요청을 검사합니다. 앱 화면 이동은 별도 동선으로 만들어 주세요.')
  return { name: spec.info?.title || 'API 검사', steps, notes, server: spec.servers?.[0]?.url || '' }
}

export function parsePlan(kind, source) {
  if (!source?.trim()) throw Error('추출할 내용을 입력해 주세요.')
  if (source.length > 800000) throw Error('내용이 너무 깁니다. 80만 자 이내로 나눠 주세요.')
  const result = kind === 'api' ? apiPlan(source) : kind === 'figma' ? fromFigma(source) : localText(source)
  if (result.steps.length > 100)
    throw Error('한 번에 최대 100단계까지 실행할 수 있습니다. 내용을 나눠 주세요.')
  return { ...result, steps: Steps.parse(result.steps) }
}
