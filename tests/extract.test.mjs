import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { parsePlan } from '../lib/plan.mjs'
import { readDocument, figmaMetadata, aiPlan } from '../lib/imports.mjs'
import JSZip from 'jszip'

const text = (s) => parsePlan('text', s).steps.map((s) => [s.action, s.target, s.value])
test('Korean input, quotes, tap and result', () => {
  assert.deepEqual(
    text(
      '홈에서 ‘회원가입’을 누르고 ‘이메일’ 입력란에 ‘qa@example.com’을 입력한다. ‘다음’을 누르면 ‘환영합니다, 고객님!’이 표시된다.',
    ),
    [
      ['tap', '회원가입', ''],
      ['input', '이메일', 'qa@example.com'],
      ['tap', '다음', ''],
      ['assert', '환영합니다, 고객님!', ''],
    ],
  )
  assert.deepEqual(text('다음 버튼을 눌러 주소 입력 화면으로 이동한다.'), [
    ['tap', '다음', ''],
    ['assert', '주소 입력', ''],
  ])
  assert.deepEqual(
    text('앱 실행 → 로그인 → 설정 → 로그아웃 → 로그인 화면 확인').map((s) => s[1]),
    ['로그인', '설정', '로그아웃', '로그인'],
  )
  assert.deepEqual(
    text('로그인 기능').map((s) => s[0]),
    ['input', 'input', 'tap', 'assert'],
  )
})
test('negative assertion, back, timer and swipe', () => {
  assert.deepEqual(text('아래로 스크롤 → 1.5초 대기 → 뒤로 가기 → 오류가 표시되지 않아야 한다.'), [
    ['swipe', 'up', ''],
    ['wait', '', '1500'],
    ['back', '', ''],
    ['absent', '오류', ''],
  ])
})
test('Figma prototype connections take precedence over frame order', () => {
  const source = JSON.stringify({
    document: {
      type: 'CANVAS',
      children: [
        { type: 'FRAME', id: 'end', name: '상세', children: [{ type: 'TEXT', name: '주문 번호' }] },
        {
          type: 'FRAME',
          id: 'start',
          name: '첫 화면',
          children: [
            {
              type: 'INSTANCE',
              name: 'Button/주문 상세',
              reactions: [{ actions: [{ destinationId: 'end' }] }],
            },
          ],
        },
      ],
    },
  })
  const { steps } = parsePlan('figma', source)
  assert.deepEqual(
    steps.map((s) => s.target),
    ['주문 상세', '주문 번호'],
  )
})
test('PPTX, HWPX and MD text imports', async () => {
  for (const [ext, path] of [
    ['pptx', 'ppt/slides/slide1.xml'],
    ['hwpx', 'Contents/section0.xml'],
  ]) {
    const zip = new JSZip()
    zip.file(path, '<a:p><a:t>로그인</a:t></a:p><a:p><a:t>확인</a:t></a:p>')
    assert.equal(
      await readDocument('input.' + ext, await zip.generateAsync({ type: 'nodebuffer' })),
      '로그인\n확인',
    )
  }
  assert.equal(await readDocument('file.md', Buffer.from('QA')), 'QA')
})
async function local(t, respond) {
  const server = createServer(async (req, res) => {
    if (req.method !== 'POST') {
      res.writeHead(405)
      return res.end()
    }
    let raw = ''
    req.setEncoding('utf8')
    for await (const part of req) raw += part
    const obj = JSON.parse(raw)
    const reply = respond(obj)
    res.writeHead(reply ? 200 : 202, { 'content-type': 'application/json' })
    res.end(reply ? JSON.stringify(reply) : undefined)
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  t.after(() => server.close())
  return 'http://127.0.0.1:' + server.address().port
}
test('MCP initialize, tool discovery, node id conversion and XML extraction', async (t) => {
  let call
  const url = await local(t, ({ id, method, params }) => {
    if (id == null) return
    let result
    if (method === 'initialize')
      result = {
        protocolVersion: params.protocolVersion,
        capabilities: { tools: {} },
        serverInfo: { name: 'mock', version: '1' },
      }
    if (method === 'tools/list')
      result = {
        tools: [
          {
            name: 'get_metadata',
            inputSchema: { type: 'object', properties: { nodeId: { type: 'string' } } },
          },
        ],
      }
    if (method === 'tools/call') {
      call = params
      result = {
        content: [
          {
            type: 'text',
            text: '<section><frame name="홈"><instance name="버튼/시작"/></frame><frame name="회원가입"><text name="회원 정보"/></frame></section>',
          },
        ],
      }
    }
    return { jsonrpc: '2.0', id, result }
  })
  const xml = await figmaMetadata('https://www.figma.com/design/test/file?node-id=12-34', url + '/mcp')
  assert.equal(call.name, 'get_metadata')
  assert.equal(call.arguments.nodeId, '12:34')
  const plan = parsePlan('figma', xml)
  assert.deepEqual(
    plan.steps.map((s) => s.target),
    ['시작', '회원 정보'],
  )
  assert.match(plan.notes[0], /추정/)
})
test('model output is limited to the supported native actions', async (t) => {
  let action = 'tap'
  const url = await local(t, () => ({
    choices: [
      { message: { content: JSON.stringify({ name: 'test', steps: [{ action, target: '확인' }] }) } },
    ],
  }))
  const config = { model: 'mock', endpoint: url }
  assert.equal((await aiPlan('버튼', config)).steps[0].target, '확인')
  action = 'unknown'
  await assert.rejects(aiPlan('버튼', config))
})
