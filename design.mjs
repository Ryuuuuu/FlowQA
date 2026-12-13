import { parseArgs } from 'node:util'
import { readFile, writeFile, stat, mkdir } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { readDocument } from './lib/imports.mjs'
import { design } from './lib/designer.mjs'

const usage = [
  'npm run design -- "회원가입 기능을 테스트해줘"',
  'npm run design -- --file spec.docx --out artifacts/spec.design.json',
  'npm run design -- --file spec.md --ai --model MODEL --endpoint http://127.0.0.1:11434/v1',
  'AI 모드에서만 모델 서버에 자료를 전달합니다. 인증은 FLOWQA_AI_KEY 환경 변수를 사용합니다.',
].join('\n')
async function main() {
  const { values: v, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      file: { type: 'string' },
      out: { type: 'string' },
      ai: { type: 'boolean' },
      model: { type: 'string' },
      endpoint: { type: 'string' },
      help: { type: 'boolean' },
    },
  })
  if (v.help) return console.log(usage)
  if (Boolean(v.file) === Boolean(positionals.length)) throw Error(usage)
  if (!v.ai && (v.model || v.endpoint)) throw Error('모델 서버에 자료를 전송하려면 --ai를 명시하세요.')
  if (v.ai && (!v.model || !v.endpoint)) throw Error('AI 설계에는 --model과 --endpoint가 필요합니다.')
  if (v.file && (await stat(v.file)).size > 16 * 1024 * 1024) throw Error('16MB 이하 파일을 선택해 주세요.')
  const source = v.file ? await readDocument(v.file, await readFile(v.file)) : positionals.join(' ')
  const suite = await design({
    source,
    kind: v.file ? 'doc' : 'text',
    ai: v.ai ? { model: v.model, endpoint: v.endpoint, key: process.env.FLOWQA_AI_KEY } : undefined,
  })
  const path = v.out || join('artifacts', 'plan-' + Date.now() + '.design.json')
  await mkdir(dirname(path), { recursive: true })
  await writeFile(path, JSON.stringify(suite, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
  for (const c of suite.cases)
    console.log(c.id, c.priority, c.name, '·', c.steps.length + '단계', '·', c.origin)
  console.log('설계안 ' + suite.cases.length + '개 · 실행 전 검토 필요 · ' + path)
}
main().catch((e) => {
  console.error(e.code === 'EEXIST' ? '이미 존재하는 파일입니다. --out으로 새 경로를 지정하세요.' : e.message)
  process.exitCode = 2
})
