import React, { useState, useRef, useEffect, useLayoutEffect } from 'react'
import {
  Plus,
  Minus,
  Scan,
  List,
  Workflow,
  MoreHorizontal,
  Trash2,
  ArrowUp,
  ArrowDown,
  Copy,
  Pencil,
  GripVertical,
  ScanSearch,
  LoaderCircle,
  Download,
  Maximize2,
  Minimize2,
} from 'lucide-react'
import { IconButton, actions, icons, stepText, isDemo, Field, Modal, Alert, api } from './shared'

function Tag({ step: s }) {
  const Icon = icons[s.action]
  return (
    <span className={'tag ' + s.action}>
      <Icon />
      {s.method || actions[s.action]}
    </span>
  )
}
function Preview({ s, i }) {
  const Icon = icons[s.action]
  return (
    <div className={'abstract ' + s.action}>
      <div className="miniIcon">
        <Icon />
      </div>
      <strong>{s.target || actions[s.action]}</strong>
      <small>
        {s.action === 'api'
          ? '기대 응답 ' + s.status
          : s.action === 'input'
            ? stepText(s)
            : actions[s.action]}
      </small>
    </div>
  )
}
function Tools({ onAdd, onZoom, scale, fit, onReset, onFit }) {
  return (
    <div className="boardtools">
      <div className="zoom">
        <IconButton label="축소" icon={Minus} onClick={() => onZoom(-0.1)} />
        <button title="기본 배율" onClick={onReset}>
          {Math.round((scale / fit) * 100)}%
        </button>
        <IconButton label="확대" icon={Plus} onClick={() => onZoom(0.1)} />
        <span className="sep" />
        <IconButton label="화면에 맞추기" icon={Scan} onClick={onFit} />
      </div>
      <button className="btn add" onClick={onAdd}>
        <Plus />
        단계 추가
      </button>
    </div>
  )
}
export function Board({ steps, change, edit, add, onExport, config, kind }) {
  const [mode, setMode] = useState('flow'),
    [full, setFull] = useState(false),
    [zoom, setZoom] = useState(1),
    [fit, setFit] = useState(1)
  const box = useRef(),
    drag = useRef(null),
    listDrag = useRef(null)
  const demo = isDemo(steps) && config.type === 'demo'
  const unit = 254,
    width = unit * steps.length - 44
  const height = demo ? 423 : 264
  const scale = fit * zoom
  useEffect(() => {
    function key(e) {
      if (e.key === 'Escape' && !document.querySelector('dialog[open]')) setFull(false)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const resize = () =>
      setFit(
        Math.max(
          0.63,
          Math.min(
            (el.clientWidth - 72) / (unit * Math.max(1, Math.min(steps.length, 5)) - 44),
            (el.clientHeight - 93) / height,
            1.1,
          ),
        ),
      )
    resize()
    const obs = new ResizeObserver(resize)
    obs.observe(el)
    return () => obs.disconnect()
  }, [mode, steps.length, height])
  useEffect(() => {
    setZoom(1)
    if (box.current) box.current.scrollTo(0, 0)
  }, [mode, steps.length])
  function reorder(i, j) {
    if (i === j || j < 0 || j >= steps.length) return
    const items = [...steps]
    items.splice(j, 0, items.splice(i, 1)[0])
    change(items)
  }
  function begin(e) {
    if (e.button !== 0 || e.target.closest('button')) return
    const el = box.current
    drag.current = { x: e.clientX, y: e.clientY, s: el.scrollLeft, t: el.scrollTop }
    el.setPointerCapture(e.pointerId)
  }
  function move(e) {
    if (drag.current) {
      const d = drag.current
      box.current.scrollTo(d.s + d.x - e.clientX, d.t + d.y - e.clientY)
    }
  }
  return (
    <section className={'panel board' + (full ? ' fullscreen' : '')}>
      <div className="boardHead">
        <h2>테스트 동선</h2>
        <span className="count">{steps.length}단계</span>
        <div className="spacer" />
        <div className="viewtabs">
          <button
            title="동선 보기"
            aria-label="동선 보기"
            className={mode === 'flow' ? 'on' : ''}
            onClick={() => setMode('flow')}
          >
            <Workflow />
            동선
          </button>
          <button
            title="목록 보기"
            aria-label="목록 보기"
            className={mode === 'list' ? 'on' : ''}
            onClick={() => setMode('list')}
          >
            <List />
            목록
          </button>
        </div>
        <span className="sep" />
        <IconButton label="동선 내보내기" icon={Download} onClick={onExport} />
        <IconButton
          label={full ? '전체 화면 닫기' : '전체 화면'}
          icon={full ? Minimize2 : Maximize2}
          onClick={() => setFull(!full)}
        />
      </div>
      {mode === 'flow' ? (
        <div className="boardarea">
          <div
            className="canvas"
            ref={box}
            onPointerDown={begin}
            onPointerMove={move}
            onLostPointerCapture={() => (drag.current = null)}
          >
            {!steps.length ? (
              <div className="empty">
                <Workflow />
                <h3>첫 동선을 만들어 보세요</h3>
                <p>위에 요구사항을 입력하고 ‘동선 추출’을 누르거나 직접 단계를 추가하세요.</p>
                <button className="btn" onClick={add}>
                  <Plus />
                  단계 추가
                </button>
              </div>
            ) : (
              <div className="canvasinner">
                <div
                  style={{
                    width: width * scale,
                    height: height * scale,
                    position: 'relative',
                    flexShrink: 0,
                  }}
                >
                  <div className="graph" style={{ width, height, transform: 'scale(' + scale + ')' }}>
                    {steps.map((s, i) => (
                      <React.Fragment key={i}>
                        {i > 0 && (
                          <div className="connector">
                            <svg viewBox="0 0 44 18">
                              <circle cx="3" cy="9" r="3" />
                              <path
                                d="M5 9H41M35 3l6 6-6 6"
                                fill="none"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                            </svg>
                          </div>
                        )}
                        <button
                          className="node"
                          onClick={() => edit(i)}
                          aria-label={i + 1 + '단계 ' + s.title + ' 수정'}
                        >
                          <div className="nodeHead">
                            <b>{String(i + 1).padStart(2, '0')}</b>
                            <strong>{s.title || actions[s.action]}</strong>
                            <MoreHorizontal />
                          </div>
                          {demo ? (
                            <div className="phone">
                              <iframe
                                title={s.title + ' 예시'}
                                loading="eager"
                                src={'/demo.html?screen=' + (i + 1)}
                                tabIndex="-1"
                              />
                            </div>
                          ) : (
                            <Preview i={i} s={s} />
                          )}
                          <div className="nodeFoot">
                            <Tag step={s} />
                            <span title={stepText(s)}>{stepText(s)}</span>
                          </div>
                        </button>
                      </React.Fragment>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
          {steps.length > 0 && (
            <Tools
              scale={scale}
              fit={fit}
              onZoom={(n) => setZoom((z) => Math.min(2, Math.max(0.1, Math.round((z + n) * 100) / 100)))}
              onReset={() => {
                setZoom(1)
                box.current.scrollTo(0, 0)
              }}
              onFit={() => {
                setZoom(Math.min(1, (box.current.clientWidth - 72) / (width * fit)))
                box.current.scrollTo(0, 0)
              }}
              onAdd={add}
            />
          )}
        </div>
      ) : (
        <div className="listarea">
          {steps.map((s, i) => (
            <div
              className="stepRow"
              key={i}
              draggable
              onDragStart={() => (listDrag.current = i)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (listDrag.current != null) reorder(listDrag.current, i)
                listDrag.current = null
              }}
            >
              <GripVertical />
              <span className="index">{i + 1}</span>
              <button className="rowbody" onClick={() => edit(i)}>
                <strong>{s.title || '단계'}</strong>
                <Tag step={s} />
                <span>
                  {s.target}
                  {s.action === 'input'
                    ? '  →  ' + stepText(s)
                    : s.action === 'wait'
                      ? stepText(s)
                      : s.action === 'api'
                        ? ' → ' + s.status
                        : ''}
                </span>
              </button>
              <IconButton icon={ArrowUp} label="위로 이동" disabled={!i} onClick={() => reorder(i, i - 1)} />
              <IconButton
                icon={ArrowDown}
                label="아래로 이동"
                disabled={i === steps.length - 1}
                onClick={() => reorder(i, i + 1)}
              />
              <IconButton icon={Pencil} label="단계 수정" onClick={() => edit(i)} />
            </div>
          ))}
          <button className="btn" onClick={add}>
            <Plus />
            단계 추가
          </button>
        </div>
      )}
    </section>
  )
}

export function Editor({ steps, index, save, close, config, apiMode }) {
  const newOne = index === steps.length
  const [s, set] = useState(
    () =>
      steps[index] || {
        title: '',
        action: apiMode ? 'api' : 'tap',
        target: '',
        value: '',
        locator: 'auto',
        ...(apiMode ? { method: 'GET', status: '200' } : {}),
      },
  )
  const [pos, position] = useState(index)
  const [busy, loading] = useState(false),
    [error, setError] = useState(''),
    [elements, show] = useState(null)
  const bind = (key) => ({ value: s[key] || '', onChange: (e) => set({ ...s, [key]: e.target.value }) })
  function finish(mode) {
    const arr = [...steps]
    if (!newOne && mode !== 'copy') arr.splice(index, 1)
    if (mode !== 'delete')
      arr.splice(mode === 'copy' ? index + 1 : pos, 0, {
        ...s,
        title: s.title.trim() || s.target || actions[s.action],
        target: s.target.trim(),
      })
    save(arr)
  }
  async function inspect() {
    loading(true)
    setError('')
    try {
      const { elements } = await api('inspect', config)
      show(elements)
    } catch (e) {
      setError(e.message)
    } finally {
      loading(false)
    }
  }
  return (
    <Modal
      title={newOne ? '단계 추가' : index + 1 + '단계 수정'}
      close={close}
      actions={
        <>
          {!newOne && (
            <>
              <IconButton
                className="danger"
                label="단계 삭제"
                icon={Trash2}
                onClick={() => finish('delete')}
              />
              <IconButton label="단계 복제" icon={Copy} onClick={() => finish('copy')} />
            </>
          )}
          <div className="spacer" />
          <button className="btn" onClick={close}>
            취소
          </button>
          <button className="btn primary" disabled={busy} onClick={() => finish('save')}>
            {newOne ? '추가' : '저장'}
          </button>
        </>
      }
    >
      <div className="fields">
        <div className="split">
          <Field label="단계 이름" {...bind('title')} maxLength={100} placeholder="예) 로그인 화면" />
          <Field label="순서">
            <select value={pos} onChange={(e) => position(+e.target.value)}>
              {Array.from({ length: steps.length + (newOne ? 1 : 0) }, (_, i) => (
                <option key={i} value={i}>
                  {i + 1}단계
                </option>
              ))}
            </select>
          </Field>
        </div>
        {apiMode ? (
          <>
            <div className="split">
              <Field label="메서드">
                <select {...bind('method')}>
                  {['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'].map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                </select>
              </Field>
              <Field label="기대 응답 코드" {...bind('status')} />
            </div>
            <Field label="경로" {...bind('target')} />
            <Field label="JSON 본문">
              <textarea {...bind('value')} rows="5" />
            </Field>
            {s.schema && (
              <details>
                <summary>기본 응답 스키마</summary>
                <pre>{JSON.stringify(s.schema, null, 2)}</pre>
              </details>
            )}
          </>
        ) : (
          <>
            <Field label="동작">
              <select
                value={s.action}
                onChange={(e) => {
                  const action = e.target.value
                  set({
                    ...s,
                    action,
                    target: action === 'swipe' ? 'up' : ['wait', 'back'].includes(action) ? '' : s.target,
                    value: action === 'wait' ? '1000' : '',
                  })
                }}
              >
                {Object.keys(actions)
                  .filter((a) => a !== 'api')
                  .map((a) => (
                    <option key={a} value={a}>
                      {actions[a]}
                    </option>
                  ))}
              </select>
            </Field>
            {s.action === 'swipe' ? (
              <Field label="손가락 이동 방향">
                <select {...bind('target')}>
                  {Object.entries({ up: '위로', down: '아래로', left: '왼쪽으로', right: '오른쪽으로' }).map(
                    ([k, v]) => (
                      <option value={k} key={k}>
                        {v}
                      </option>
                    ),
                  )}
                </select>
              </Field>
            ) : s.action === 'wait' ? (
              <Field label="대기 시간 (ms)" {...bind('value')} type="number" min="1" max="30000" />
            ) : (
              s.action !== 'back' && (
                <>
                  <Field label="요소 찾기">
                    <select {...bind('locator')}>
                      {Object.entries({
                        auto: '자동 · 텍스트, 접근성 이름, ID',
                        text: '텍스트 일치',
                        contains: '텍스트 또는 접근성 이름 포함',
                        id: '리소스 ID / iOS 이름',
                        accessibility: '접근성 이름',
                      }).map(([k, v]) => (
                        <option value={k} key={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="대상 요소" placeholder="화면에 보이는 문구 또는 ID" {...bind('target')} />
                  {s.action === 'input' && (
                    <Field
                      label="입력값"
                      hint="테스트 데이터만 사용하세요. 입력값은 동선에 저장됩니다."
                      {...bind('value')}
                    />
                  )}
                  {config.type !== 'demo' && (
                    <button className="btn" disabled={busy} onClick={inspect}>
                      {busy ? <LoaderCircle className="spin" /> : <ScanSearch />}기기 화면에서 요소 찾기
                    </button>
                  )}
                  {elements && (
                    <div className="elements">
                      {elements.length
                        ? elements.map((n, i) => (
                            <button
                              key={i}
                              onClick={() => {
                                set({
                                  ...s,
                                  target: n.id || n.accessibility || n.text,
                                  locator: n.id ? 'id' : n.accessibility ? 'accessibility' : 'text',
                                })
                                show(null)
                              }}
                            >
                              {n.text || n.accessibility || n.id}
                              <small>{n.id || n.type}</small>
                            </button>
                          ))
                        : '노출된 요소가 없습니다.'}
                    </div>
                  )}
                </>
              )
            )}
          </>
        )}
        {s.evidence && <div className="hint">추출 근거 · {s.evidence}</div>}
        <Alert>{error}</Alert>
      </div>
    </Modal>
  )
}
