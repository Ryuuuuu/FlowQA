import React, { useState, useEffect, useRef } from 'react'
import { scenarios as orderCases, appId as orderApp } from '../samples/orders/scenarios.mjs'
import { ShoppingBag } from 'lucide-react'
import { createRoot } from 'react-dom/client'
import {
  Workflow,
  History as HistoryIcon,
  Smartphone,
  Settings as Gear,
  ChevronDown,
  Pencil,
  Check,
  CheckCheck,
  Play,
  Plus,
  FileText,
  Braces,
  MessageSquareText,
  FileUp,
  Link2,
  Sparkles,
  LoaderCircle,
  Folder,
  Trash2,
  X,
  CircleHelp,
  Server,
  TriangleAlert,
  Lightbulb,
} from 'lucide-react'
import {
  api,
  IconButton,
  Alert,
  Modal,
  Field,
  FigmaMark,
  createDemo,
  defaults,
  drivers,
  kinds,
  examples,
  sample,
  isDemo,
  download,
  actions,
} from './shared'
import { Board, Editor } from './Board'
import { Settings, Device, Help } from './Settings'
import { History, Report } from './Report'
import { Designer } from './Designer'
import { shortRequest } from '../lib/signup.mjs'
import nativeSample from '../samples/MonoQA.json'
import './style.css'

const storage = 'flowqa.workspace.v1'
function load() {
  try {
    const v = JSON.parse(localStorage.getItem(storage))
    if (v?.projects?.length) return v
  } catch {}
  return { projects: [createDemo()], config: defaults }
}
const sourceIcons = { text: MessageSquareText, doc: FileText, api: Braces, figma: FigmaMark }
function Source({ p, update, ai, onExtract, onDesign, busy, setBusy, example, setErr, error }) {
  const file = useRef(),
    [link, setLink] = useState('')
  const text = p.sources[p.kind] || ''
  const change = (source) => update({ sources: { ...p.sources, [p.kind]: source }, dirty: true })
  const [tall, resize] = useState(false)
  const other = p.kind !== 'text'
  async function read(f) {
    if (!f) return
    setBusy('read')
    setErr('')
    try {
      if (f.size > 16 * 1024 * 1024) throw Error('16MB 이하 파일을 선택해 주세요.')
      const data = await api('file', f)
      change(data.source)
      resize(true)
    } catch (e) {
      setErr(e.message)
    } finally {
      setBusy('')
    }
  }
  async function fetchMeta() {
    setBusy('figma')
    setErr('')
    try {
      const data = await api('figma', { link })
      change(data.source)
      resize(true)
    } catch (e) {
      setErr(e.message)
    } finally {
      setBusy('')
    }
  }
  return (
    <section
      className="panel source"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault()
        if (!busy) read(e.dataTransfer.files[0])
      }}
    >
      <div className="sourcetop">
        <div className="tabs">
          {Object.entries(kinds).map(([k, name]) => {
            const Icon = sourceIcons[k]
            return (
              <button
                key={k}
                disabled={!!busy}
                className={p.kind === k ? 'current' : ''}
                onClick={() => {
                  setErr('')
                  resize(false)
                  update({ kind: k })
                }}
              >
                <Icon />
                {name}
              </button>
            )
          })}
        </div>
        <button className="textBtn" disabled={!!busy} onClick={example}>
          <Lightbulb />
          예제 불러오기
        </button>
      </div>
      {other && (
        <div className="import">
          <input
            type="file"
            ref={file}
            hidden
            accept={
              p.kind === 'doc'
                ? '.pdf,.docx,.pptx,.hwpx,.txt,.md,.csv'
                : p.kind === 'api'
                  ? '.json,.yaml,.yml'
                  : '.xml,.json,.txt'
            }
            onChange={(e) => {
              read(e.target.files[0])
              e.target.value = ''
            }}
          />
          {p.kind === 'figma' && (
            <>
              <input
                placeholder="Figma 섹션 링크 또는 노드 ID"
                value={link}
                onChange={(e) => setLink(e.target.value)}
              />
              <button className="btn" disabled={!!busy} onClick={fetchMeta}>
                <Link2 />
                MCP 가져오기
              </button>
            </>
          )}
          <button className="btn" disabled={!!busy} onClick={() => file.current.click()}>
            {busy === 'read' ? <LoaderCircle className="spin" /> : <FileUp />}파일 선택
          </button>
          {p.kind !== 'figma' && (
            <small>
              {p.kind === 'api' ? 'OpenAPI · Swagger JSON, YAML' : 'PDF, DOCX, PPTX, HWPX, TXT, MD, CSV'} ·
              최대 16MB
            </small>
          )}
        </div>
      )}
      <div className="inputarea">
        <textarea
          aria-label="요구사항 입력"
          rows={tall ? 7 : other ? 3 : 2}
          disabled={!!busy}
          value={text}
          onChange={(e) => change(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !busy) onExtract()
          }}
          placeholder={
            {
              text: '예) 회원가입 기능을 테스트해줘 · 정상과 예외를 함께 보려면 시나리오 설계를 누르세요.',
              doc: '기획서를 선택하거나 텍스트를 여기에 붙여 넣으세요.',
              figma: 'Figma 데스크톱 MCP에서 가져오거나, XML 또는 JSON 응답을 붙여 넣으세요.',
              api: 'OpenAPI JSON 또는 YAML 명세를 붙여 넣으세요.',
            }[p.kind]
          }
        />
        <div className="inputbuttons">
          {(other || text.length > 180 || text.split('\n').length > 2) && (
            <button className="textBtn" onClick={() => resize(!tall)}>
              {tall ? '접기' : '펼치기'}
            </button>
          )}
          {p.kind !== 'api' && (
            <button className="btn designBtn" disabled={!!busy || !text.trim()} onClick={onDesign}>
              {busy === 'design' ? <LoaderCircle className="spin" /> : <Workflow />}
              {busy === 'design' ? '설계 중' : ai ? 'AI 시나리오 설계' : '시나리오 설계'}
            </button>
          )}
          <button
            className="btn extract"
            onClick={onExtract}
            disabled={!!busy || !text.trim()}
            title="Ctrl + Enter"
          >
            {busy === 'analyze' ? <LoaderCircle className="spin" /> : <Sparkles />}
            {busy === 'analyze' ? '분석 중' : ai ? 'AI 동선 추출' : '동선 추출'}
          </button>
        </div>
      </div>
      {error && <Alert>{error}</Alert>}
    </section>
  )
}

function App() {
  const [saved] = useState(load),
    [projects, setProjects] = useState(saved.projects)
  const [id, setId] = useState(saved.id || projects[0].id)
  const [config, configure] = useState({ ...defaults, ...saved.config })
  const [ai, setAi] = useState({ mode: 'local', endpoint: 'http://localhost:11434/v1', model: '', key: '' })
  const [page, navigate] = useState('design'),
    [modal, open] = useState(null)
  const [busy, setBusy] = useState(''),
    [msg, message] = useState(''),
    [error, setErr] = useState(''),
    [saveError, setSaveError] = useState(false)
  const [draft, setDraft] = useState(''),
    [status, setStatus] = useState({ history: [], active: null }),
    [online, setOnline] = useState(true)
  const timer = useRef(),
    upload = useRef()
  const p = projects.find((p) => p.id === id) || projects[0]
  const apiMode = p.steps.length ? p.steps[0].action === 'api' : p.kind === 'api'
  const type = apiMode ? 'api' : config.type
  function notify(text) {
    clearTimeout(timer.current)
    message(text)
    timer.current = setTimeout(() => message(''), 3000)
  }
  const close = () => open(null)
  const update = (values) =>
    setProjects((all) => all.map((v) => (v.id === p.id ? { ...v, ...values, updated: Date.now() } : v)))
  const change = (steps) => update({ steps, notes: [], example: false })
  function addProject(project) {
    setProjects((all) => [project, ...all])
    setId(project.id)
    setErr('')
    close()
    navigate('design')
  }
  useEffect(() => {
    try {
      const { token, ...local } = config
      localStorage.setItem(storage, JSON.stringify({ projects, id, config: local }))
      setSaveError(false)
    } catch {
      setSaveError(true)
    }
  }, [projects, id, config])
  async function refresh() {
    try {
      setStatus(await api('state'))
      setOnline(true)
    } catch {
      setOnline(false)
    }
  }
  useEffect(() => {
    refresh()
    const t = setInterval(refresh, status.active ? 450 : 4000)
    return () => clearInterval(t)
  }, [!!status.active])
  useEffect(() => {
    setErr('')
  }, [p.id])
  const runs = status.active
    ? [status.active, ...status.history.filter((r) => r.id !== status.active.id)]
    : status.history
  const latestSuite = p.suite || projects.find((q) => q.suite)?.suite
  async function design() {
    if (busy) return
    setBusy('design')
    setErr('')
    try {
      const suite = await api('design', {
        kind: p.kind,
        source: p.sources[p.kind],
        ai: ai.mode === 'ai' ? ai : undefined,
      })
      update({ suite })
      open({ key: 'designSuite', suite })
    } catch (e) {
      setErr(e.message)
    } finally {
      setBusy('')
    }
  }
  function chooseCase(c, demo) {
    if (demo) configure({ ...config, type: 'demo' })
    const notes = demo
      ? ['PC 회원가입 데모 · 연습용 규칙과 예제 값만 사용합니다.']
      : ['실행 전 대상 앱의 화면 문구와 테스트 데이터를 확인하세요.', c.setup, ...c.manual]
    addProject({
      ...createDemo(),
      example: false,
      name: demo?.name || c.name,
      fixture: demo?.fixture,
      steps: demo?.steps || c.steps,
      notes,
      sources: { text: demo ? demo.name : [c.name, c.setup, c.expected, ...c.manual].join('\n') },
      review: demo ? undefined : [c.setup, c.expected, ...c.manual],
    })
  }
  async function extract() {
    if (busy) return
    if (['text', 'doc'].includes(p.kind) && shortRequest(p.sources[p.kind] || '')) return design()
    setBusy('analyze')
    setErr('')
    try {
      const source = p.sources[p.kind]
      const v = await api('extract', {
        kind: p.kind,
        source,
        ai: ai.mode === 'ai' && p.kind !== 'api' ? ai : undefined,
      })
      const demo = source === sample && isDemo(v.steps)
      if (demo) v.steps.forEach((s, i) => (s.title = createDemo().steps[i].title))
      const name = demo
        ? '상품 검색 및 장바구니 담기'
        : p.example || p.name === '새 동선'
          ? v.name.slice(0, 55)
          : p.name
      update({
        steps: v.steps,
        name,
        notes: v.notes,
        dirty: false,
        example: demo,
        server: v.server,
        stepSource: p.kind,
        fixture: undefined,
        review: undefined,
      })
      if (p.kind === 'api' && source === examples.api)
        configure({ ...config, base: defaults.base, token: '' })
      notify(v.steps.length + '개 단계를 추출했습니다.')
    } catch (e) {
      setErr(e.message)
    } finally {
      setBusy('')
    }
  }
  async function launch() {
    if (busy) return
    if (
      p.fixture === 'orders' &&
      !apiMode &&
      type !== 'demo' &&
      (!['adb', 'android'].includes(type) || config.appId !== orderApp)
    ) {
      close()
      setErr('주문 연습 동선은 데모 기기 또는 Android의 local.flowqa.orders에서 실행해 주세요.')
      return
    }
    setBusy('launch')
    setErr('')
    try {
      const run = await api('run', {
        name: p.name,
        steps: p.steps,
        config: {
          ...config,
          type,
          fixture: apiMode ? undefined : p.fixture,
          token: apiMode ? config.token : undefined,
          appId: apiMode || type === 'demo' ? '' : config.appId,
        },
      })
      setStatus((v) => ({ ...v, active: run }))
      open({ key: 'run', id: run.id })
    } catch (e) {
      close()
      setErr(e.message)
      notify(e.message)
    } finally {
      setBusy('')
    }
  }
  function requestRun() {
    if (status.active) return open({ key: 'run', id: status.active.id })
    if (type !== 'demo' || p.dirty || !isDemo(p.steps)) open({ key: 'confirm' })
    else launch()
  }
  function example() {
    if (p.kind === 'text') {
      if (config.type !== 'demo') {
        const isIOS = config.type === 'ios'
        const source =
          '‘상품 검색’을 누르고 검색창에 ‘headphones’를 입력한다.\n‘에어 헤드폰’을 누르고 ‘장바구니 담기’를 누르면 ‘장바구니에 담았어요’가 표시된다. ‘에어 헤드폰’이 표시된다.'
        addProject({
          ...createDemo(),
          ...nativeSample,
          example: false,
          sources: { text: source },
          notes: [
            isIOS
              ? 'Xcode에서 samples/MonoQA.swift로 앱을 준비하고, 기기 관리에 해당 Bundle ID를 입력하세요.'
              : 'samples/MonoQA.apk를 테스트 기기에 설치하고 기기 관리에서 패키지명을 local.flowqa.mono로 설정하세요.',
          ],
        })
        return
      }
      const existing = projects.find(
        (q) => q.example && q.sources.text === sample && isDemo(q.steps) && !q.dirty,
      )
      if (existing) {
        setId(existing.id)
        setProjects((l) => l.map((q) => (q.id === existing.id ? { ...q, kind: 'text' } : q)))
      } else addProject(createDemo())
    } else {
      addProject({
        ...createDemo(),
        name: '새 동선',
        kind: p.kind,
        steps: [],
        sources: { [p.kind]: examples[p.kind] },
        example: false,
      })
    }
    setErr('')
    notify('예제를 불러왔습니다.')
  }
  async function importProject(file) {
    if (!file) return
    try {
      const v = JSON.parse(await file.text())
      if (v.format === 'flowqa.design.v1') {
        const suite = await api('design/import', v)
        update({ suite })
        open({ key: 'designSuite', suite })
        return
      }
      if (
        !Array.isArray(v.steps) ||
        v.steps.length > 100 ||
        v.steps.some(
          (s) =>
            !Object.hasOwn(actions, s.action) ||
            ['target', 'title', 'value'].some((k) => typeof s[k] !== 'string') ||
            (s.evidence && typeof s.evidence !== 'string') ||
            (s.method && typeof s.method !== 'string') ||
            (s.status && typeof s.status !== 'string'),
        )
      )
        throw Error()
      const name = String(v.name || '가져온 동선')
      addProject({
        ...createDemo(),
        steps: v.steps,
        name,
        fixture: ['orders', 'signup'].includes(v.fixture) ? v.fixture : undefined,
        kind: v.steps[0]?.action === 'api' ? 'api' : 'text',
        sources: { text: typeof v.source === 'string' ? v.source : '' },
        example: false,
      })
    } catch {
      setErr('FlowQA에서 내보낸 동선 또는 설계안 JSON을 선택해 주세요.')
      close()
    }
  }
  const editTitle = () => {
    setDraft(p.name)
    open({ key: 'rename' })
  }
  const newFlow = () =>
    addProject({ ...createDemo(), name: '새 동선', steps: [], sources: {}, example: false })
  const openDevice = () => open({ key: 'device', apiMode: page === 'design' && apiMode })
  return (
    <>
      <header className="nav">
        <div className="wrap">
          <button className="brand" onClick={() => navigate('design')}>
            <img src="/logo.svg" alt="" />
            FlowQA
          </button>
          <nav>
            <button className={page === 'design' ? 'active' : ''} onClick={() => navigate('design')}>
              <Workflow />
              동선 설계
            </button>
            <button className={page === 'history' ? 'active' : ''} onClick={() => navigate('history')}>
              <HistoryIcon />
              실행 기록{status.active && <i className="dot" />}
            </button>
            <button onClick={() => open({ key: 'device' })}>
              <Smartphone />
              기기 관리
            </button>
          </nav>
          <div className="spacer" />
          <div className="connection">
            <i className={'dot ' + (online ? '' : 'off')} />
            {online ? '로컬 연결됨' : '연결 끊김'}
          </div>
          <span className="sep" />
          <IconButton icon={CircleHelp} label="사용 가이드" onClick={() => open({ key: 'help' })} />
          <IconButton icon={Gear} label="분석 설정" onClick={() => open({ key: 'settings' })} />
        </div>
      </header>
      <main className="wrap">
        {page === 'history' ? (
          <History
            runs={runs}
            open={(id) => open({ key: 'run', id })}
            remove={(r) => open({ key: 'deleteRun', r })}
            back={() => navigate('design')}
          />
        ) : (
          <>
            <div className="titlebar">
              <div className="titleGroup">
                <button className="title" title="저장된 동선 열기" onClick={() => open({ key: 'projects' })}>
                  <h1>{p.name}</h1>
                  <ChevronDown />
                </button>
                <IconButton icon={Pencil} label="동선 이름 변경" onClick={editTitle} />
                <span className="sep" />
                <button className="textBtn" onClick={newFlow}>
                  <Plus />새 동선
                </button>
                <button className="textBtn orderPicker" onClick={() => open({ key: 'orders' })}>
                  <ShoppingBag />
                  주문 테스트
                </button>
              </div>
              <div className="spacer" />
              <div className="runbuttons">
                <button className="btn deviceBtn" onClick={openDevice}>
                  {apiMode ? <Server /> : <Smartphone />}
                  {drivers[type]}
                  <ChevronDown />
                </button>
                <button
                  className="btn primary run"
                  disabled={!!busy || !online || (!p.steps.length && !status.active)}
                  onClick={requestRun}
                >
                  {status.active ? <LoaderCircle className="spin" /> : <Play fill="currentColor" />}
                  {status.active ? '실행 중' : apiMode ? 'API 실행' : 'QA 실행'}
                </button>
              </div>
            </div>
            <Source
              key={'source-' + p.id}
              {...{
                p,
                update,
                ai: ai.mode === 'ai' && p.kind !== 'api',
                onExtract: extract,
                onDesign: design,
                busy,
                setBusy,
                example,
                setErr,
                error,
              }}
            />
            {latestSuite && (
              <div className="suiteLink">
                <button className="textBtn" onClick={() => open({ key: 'designSuite', suite: latestSuite })}>
                  <Workflow />
                  저장된 설계안 · {latestSuite.name} {latestSuite.cases.length}개
                </button>
              </div>
            )}
            {saveError && (
              <Alert>저장 공간이 부족합니다. 동선을 JSON으로 내보낸 후 이전 프로젝트를 정리하세요.</Alert>
            )}
            {p.dirty && p.steps.length > 0 ? (
              <div className="notice">
                <TriangleAlert />
                요구사항이 변경됐습니다. 현재 동선은 다시 추출해야 변경 내용이 반영됩니다.
              </div>
            ) : (
              p.notes?.length > 0 && (
                <div className="notice">
                  <TriangleAlert />
                  <span>{p.notes.join(' ')}</span>
                  <IconButton icon={X} label="안내 닫기" onClick={() => update({ notes: [] })} />
                </div>
              )
            )}
            <Board
              key={p.id}
              steps={p.steps}
              change={change}
              edit={(index) => open({ key: 'edit', index })}
              add={() => open({ key: 'edit', index: p.steps.length })}
              config={config}
              kind={p.kind}
              onExport={() => {
                download(
                  p.name + '.json',
                  JSON.stringify(
                    {
                      name: p.name,
                      steps: p.steps,
                      fixture: p.fixture,
                      source: p.fixture === 'orders' ? p.sources.text : undefined,
                    },
                    null,
                    2,
                  ),
                )
                notify('동선을 JSON으로 내보냈습니다.')
              }}
            />
            <div className="under">
              <span>
                {isDemo(p.steps) && type === 'demo' ? '데모 화면 미리보기 · ' : ''}카드를 클릭해 단계와 검증
                조건을 수정하세요.
              </span>
              <div className="spacer" />
              {!saveError && (
                <span>
                  <CheckCheck />
                  자동 저장됨
                </span>
              )}
            </div>
          </>
        )}
      </main>
      {modal?.key === 'designSuite' && <Designer suite={modal.suite} close={close} choose={chooseCase} />}
      {modal?.key === 'orders' && (
        <Modal
          title="주문 테스트"
          subtitle="연습 앱에서 검증할 동선을 선택하세요. 실제 주문이나 결제는 발생하지 않습니다."
          width={680}
          close={close}
        >
          <div className="orderList">
            {orderCases.map((plan) => {
              const recent = status.history.find((r) => r.name === plan.name && r.device?.includes(orderApp))
              return (
                <button
                  key={plan.id}
                  onClick={() => {
                    const native = ['adb', 'android'].includes(config.type) && config.appId === orderApp
                    if (!native) configure({ ...config, type: 'demo' })
                    addProject({
                      ...createDemo(),
                      name: plan.name,
                      steps: plan.steps,
                      fixture: 'orders',
                      example: false,
                      sources: { text: plan.source },
                      notes: [(native ? 'Android 주문 연습 앱' : 'PC 주문 연습 앱') + ' · ' + plan.goal],
                    })
                  }}
                >
                  <span>
                    <b>{plan.name}</b>
                    <small>{plan.goal}</small>
                  </span>
                  <span className="orderStatus">
                    {plan.steps.length}단계
                    {recent && (
                      <small className={recent.status === 'pass' ? 'orderPass' : 'red'}>
                        Android{' '}
                        {recent.status === 'pass' ? '통과' : recent.status === 'fail' ? '실패' : '중지'}
                      </small>
                    )}
                  </span>
                </button>
              )
            })}
          </div>
        </Modal>
      )}
      {modal?.key === 'edit' && (
        <Editor
          steps={p.steps}
          config={config}
          apiMode={apiMode}
          index={modal.index}
          close={close}
          save={(steps) => {
            change(steps)
            close()
          }}
        />
      )}
      {modal?.key === 'device' && (
        <Device
          config={config}
          apiMode={modal.apiMode}
          close={close}
          save={(v) => {
            configure({ ...v, type: v.type === 'api' ? config.type : v.type })
            close()
            notify('설정을 저장했습니다.')
          }}
        />
      )}
      {modal?.key === 'settings' && (
        <Settings
          value={ai}
          close={close}
          save={(v) => {
            setAi(v)
            close()
            notify('분석 설정을 적용했습니다.')
          }}
        />
      )}
      {modal?.key === 'help' && <Help close={close} />}
      {modal?.key === 'rename' && (
        <Modal
          title="동선 이름 변경"
          close={close}
          actions={
            <>
              <button className="btn" onClick={close}>
                취소
              </button>
              <button
                className="btn primary"
                disabled={!draft.trim()}
                onClick={() => {
                  update({ name: draft.trim(), example: false })
                  close()
                }}
              >
                저장
              </button>
            </>
          }
        >
          <Field
            label="동선 이름"
            value={draft}
            maxLength={80}
            autoFocus
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && draft.trim() && !e.nativeEvent.isComposing) {
                update({ name: draft.trim(), example: false })
                close()
              }
            }}
          />
        </Modal>
      )}
      {modal?.key === 'projects' && (
        <Modal
          title="저장된 동선"
          close={close}
          width={525}
          actions={
            <>
              <input
                hidden
                type="file"
                accept=".json"
                ref={upload}
                onChange={(e) => importProject(e.target.files[0])}
              />
              <button className="btn" onClick={() => upload.current.click()}>
                <FileUp />
                JSON 가져오기
              </button>
              <div className="spacer" />
              <button className="btn primary" onClick={newFlow}>
                <Plus />새 동선
              </button>
            </>
          }
        >
          {projects.map((q) => (
            <div key={q.id} className="projectRow">
              <button
                onClick={() => {
                  setId(q.id)
                  close()
                }}
              >
                <Folder />
                {q.name}
                <small>{q.steps.length}단계</small>
                {q.id === p.id && <Check />}
              </button>
              <IconButton icon={Trash2} label="동선 삭제" onClick={() => open({ key: 'deleteProject', q })} />
            </div>
          ))}
        </Modal>
      )}
      {modal?.key === 'deleteProject' && (
        <Modal
          title="동선을 삭제할까요?"
          close={close}
          actions={
            <>
              <button className="btn" onClick={close}>
                취소
              </button>
              <button
                className="btn danger"
                onClick={() => {
                  const list = projects.filter((q) => q.id !== modal.q.id)
                  if (!list.length) list.push(createDemo())
                  setProjects(list)
                  if (p.id === modal.q.id) setId(list[0].id)
                  close()
                }}
              >
                삭제
              </button>
            </>
          }
        >
          <p>‘{modal.q.name}’의 원문과 단계가 삭제됩니다. 실행 기록은 유지됩니다.</p>
        </Modal>
      )}
      {modal?.key === 'deleteRun' && (
        <Modal
          title="실행 기록을 삭제할까요?"
          close={close}
          actions={
            <>
              <button className="btn" onClick={close}>
                취소
              </button>
              <button
                className="btn danger"
                onClick={async () => {
                  try {
                    await api('delete', { id: modal.r.id })
                    await refresh()
                  } catch (e) {
                    notify(e.message)
                  }
                  close()
                }}
              >
                삭제
              </button>
            </>
          }
        >
          <p>‘{modal.r.name}’의 이번 실행 기록과 캡처가 삭제됩니다.</p>
        </Modal>
      )}
      {modal?.key === 'run' && (
        <Report run={runs.find((r) => r.id === modal.id)} close={close} notify={notify} />
      )}
      {modal?.key === 'confirm' && (
        <Modal
          title="실행 전 확인"
          close={close}
          width={530}
          actions={
            <>
              <button className="btn" onClick={openDevice}>
                실행 설정
              </button>
              <div className="spacer" />
              <button className="btn" onClick={close}>
                취소
              </button>
              <button
                className="btn primary"
                disabled={!!busy || (!!p.review && type === 'demo')}
                onClick={launch}
              >
                <Play />
                실행
              </button>
            </>
          }
        >
          <div className="fields">
            <strong>
              {drivers[type]} ·{' '}
              {apiMode
                ? config.base
                : type === 'demo'
                  ? p.fixture === 'signup'
                    ? '회원가입 연습 앱'
                    : p.fixture === 'orders'
                      ? '주문 연습 앱'
                      : p.review
                        ? '대상 앱 선택 필요'
                        : '내장 쇼핑 앱'
                  : config.appId || config.serial || '설정 확인'}
            </strong>
            <p>
              {apiMode
                ? '지정한 서버에서 실제 HTTP 요청을 보냅니다. 테스트용 서버인지 확인하세요.'
                : type === 'demo'
                  ? p.fixture === 'signup'
                    ? '이 PC에서 가상 계정과 모의 장애를 사용합니다. 실제 계정은 생성되지 않습니다.'
                    : p.fixture === 'orders'
                      ? '이 PC의 주문 연습 앱에서 실행합니다. 입력값은 외부에 전송되지 않습니다.'
                      : p.review
                        ? '기본 데모는 예제 데이터만 사용합니다.'
                        : '데모 쇼핑 앱에서만 실행합니다. 다른 앱은 기기 관리에서 연결하세요.'
                  : '실제 기기에서 아래 동작을 수행합니다. 테스트 계정과 시작 화면을 확인하세요. ' +
                    (config.capture ? '각 단계의 화면을 이 PC에 저장합니다.' : '화면 캡처는 꺼져 있습니다.')}
            </p>
            {p.review && (
              <Alert>
                {type === 'demo'
                  ? '앱 동선 초안입니다. 기기 관리에서 대상 앱을 선택하거나 설계안에서 기본 데모를 열어 주세요.'
                  : p.review.join(' ')}
              </Alert>
            )}
            {apiMode && p.server && <p>명세에 기재된 서버 · {p.server}</p>}
            {p.dirty && (
              <Alert>변경 전 동선을 실행합니다. 원문 변경을 반영하려면 취소 후 다시 추출하세요.</Alert>
            )}
            {apiMode && p.steps.some((s) => !['GET', 'HEAD', 'OPTIONS'].includes(s.method)) && (
              <Alert>데이터가 변경되거나 삭제될 수 있는 요청이 포함되어 있습니다.</Alert>
            )}
            <div className="summary">
              {p.steps.map((s, i) => (
                <div key={i}>
                  <b>{i + 1}</b>
                  {s.method || actions[s.action]}　{s.target}
                </div>
              ))}
            </div>
          </div>
        </Modal>
      )}
      {msg && (
        <div className="toast" role="status">
          {msg}
        </div>
      )}
    </>
  )
}
createRoot(document.getElementById('root')).render(<App />)
