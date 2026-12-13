import { test } from 'node:test'
import assert from 'node:assert/strict'
import { start } from '../server.mjs'
import { chromium } from 'playwright-core'
import { mkdtemp, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { readDocument } from '../lib/imports.mjs'
import JSZip from 'jszip'

test('FlowQA browser UI, reports, API, document input and history', { timeout: 85000 }, async (t) => {
  const folder = await mkdtemp(join(tmpdir(), 'flowqa-test-'))
  const { origin, server } = await start({ port: 0, folder })
  t.after(async () => {
    server.close()
    await rm(folder, { recursive: true, force: true })
  })
  let browser
  for (const channel of ['chrome', 'msedge', undefined])
    try {
      browser = await chromium.launch({ channel, headless: true })
      break
    } catch {}
  if (!browser) return t.skip('Chrome, Edge or Chromium required')
  t.after(() => browser.close())
  const page = await browser.newPage({ viewport: { width: 1280, height: 820 }, locale: 'ko-KR' })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.setDefaultTimeout(11000)
  const click = (name) => page.getByRole('button', { name, exact: true }).first().click()
  const text = (txt) => page.getByText(txt, { exact: true }).first().waitFor({ timeout: 20000 })
  async function close() {
    await page.locator('dialog footer').getByRole('button', { name: '닫기' }).click()
  }
  await page.goto(origin, { waitUntil: 'networkidle' })
  await click('동선 추출')
  await text('5개 단계를 추출했습니다.')
  await click('QA 실행')
  await text('QA 실행 결과')
  assert.match(await page.locator('dialog').innerText(), /5 \/ 5단계 통과/)
  const data = await (await fetch(origin + '/api/state')).json()
  assert.equal(data.history[0].steps.filter((s) => s.image).length, 5)
  const dl = page.waitForEvent('download')
  await click('HTML 보고서')
  const stream = await (await dl).createReadStream()
  let html = ''
  for await (const chunk of stream) html += chunk
  assert.equal(html.match(/data:image\/png;base64/g)?.length, 5)
  await close()
  await click('5단계 장바구니 수정')
  await page.getByLabel('대상 요소').fill('없는 문구')
  await click('저장')
  await click('QA 실행')
  await click('실행')
  await text('QA 실행 결과')
  assert.match(await page.locator('dialog').innerText(), /찾지 못했습니다/)
  await close()
  await click('실행 기록')
  assert.equal(await page.locator('.historyRow').count(), 2)
  await click('동선 설계')
  await click('API 명세')
  await click('예제 불러오기')
  await click('동선 추출')
  await text('2개 단계를 추출했습니다.')
  await click('API 실행')
  await click('실행')
  await text('QA 실행 결과')
  assert.match(await page.locator('dialog').innerText(), /2 \/ 2단계 통과/)
  await close()
  await click('새 동선')
  await click('기획서')
  const zip = new JSZip()
  zip.file(
    'word/document.xml',
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>‘시작’을 누르면 ‘환영합니다’가 표시된다.</w:t></w:r></w:p></w:body></w:document>',
  )
  zip.file(
    '[Content_Types].xml',
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
  )
  const buffer = await zip.generateAsync({ type: 'nodebuffer' })
  await page
    .locator('input[type=file]')
    .setInputFiles({
      name: 'document.docx',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      buffer,
    })
  await page.waitForFunction(() => document.querySelector('textarea').value.includes('환영합니다'))
  await click('동선 추출')
  await page.locator('.node').first().waitFor()
  assert.equal(await page.locator('.node').count(), 2)
  await click('목록 보기')
  await page.locator('[title="위로 이동"]').nth(1).click()
  assert.match(await page.locator('.stepRow').first().innerText(), /환영합니다/)
  await click('기기 관리')
  await click('iOS · Appium')
  await page.getByLabel('Bundle ID').fill('test.app')
  await click('설정 저장')
  await click('자연어')
  await click('예제 불러오기')
  await page.reload({ waitUntil: 'networkidle' })
  assert.equal(await page.locator('.node').count(), 6)
  assert.deepEqual(errors, [])
  const pdf = await browser.newPage()
  await pdf.setContent('<p>FlowQA PDF sample</p>')
  assert.match(await readDocument('case.pdf', await pdf.pdf()), /FlowQA PDF sample/)
})
