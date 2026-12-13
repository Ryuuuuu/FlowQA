import React, { useState } from 'react'
import {
  History as HistoryIcon,
  ChevronRight,
  Trash2,
  Download,
  Square,
  ImageOff,
  LoaderCircle,
} from 'lucide-react'
import {
  Alert,
  api,
  Modal,
  fmtDate,
  time,
  Status,
  actions,
  statusNames,
  download,
  IconButton,
} from './shared'

export function History({ runs, open, remove, back }) {
  return (
    <div className="subpage">
      <div className="titlebar">
        <h1>실행 기록</h1>
        <span className="count">{runs.length}건</span>
      </div>
      <div className="panel">
        {!runs.length ? (
          <div className="empty">
            <HistoryIcon />
            <h3>아직 실행한 동선이 없습니다</h3>
            <button className="btn" onClick={back}>
              동선 설계로 이동
            </button>
          </div>
        ) : (
          runs.map((r) => (
            <div key={r.id} className="historyRow">
              <button onClick={() => open(r.id)}>
                <Status status={r.status} />
                <div className="spacer">
                  <strong>{r.name}</strong>
                  <small>
                    {fmtDate(r.created)} · {r.device}
                  </small>
                </div>
                <span>
                  {r.steps.filter((s) => s.status === 'pass').length} / {r.steps.length}단계
                </span>
                <span>{r.duration != null && time(r.duration)}</span>
                <ChevronRight />
              </button>
              {r.status !== 'running' && (
                <IconButton icon={Trash2} label="기록 삭제" onClick={() => remove(r)} />
              )}
            </div>
          ))
        )}
      </div>
    </div>
  )
}
async function report(run) {
  const esc = (v) =>
    String(v ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
  const shots = await Promise.all(
    run.steps.map(async (s) => {
      if (!s.image) return ''
      const r = await fetch(s.image)
      if (!r.ok) return ''
      const b = await r.blob()
      return new Promise((resolve) => {
        const reader = new FileReader()
        reader.onload = () => resolve(reader.result)
        reader.readAsDataURL(b)
      })
    }),
  )
  const html =
    '<!doctype html><html lang="ko"><meta charset="utf-8"><title>FlowQA | ' +
    esc(run.name) +
    '</title><style>body{font:15px/1.6 system-ui;max-width:930px;margin:45px auto;color:#1c263e;padding:0 16px}b{color:#3455ff}small{color:#5b657c}section{border-top:1px solid #dce2ef;padding:22px 0;display:flex;justify-content:space-between;gap:32px;break-inside:avoid;overflow-wrap:anywhere}img{max-height:400px;max-width:40%;object-fit:contain}.pass{color:#01825f}.fail{color:#c4363e}</style><body><b>FlowQA　/　QA 실행 보고서</b><h1>' +
    esc(run.name) +
    '</h1>' +
    esc(fmtDate(run.created)) +
    '　·　' +
    esc(run.device) +
    '　·　' +
    time(run.duration) +
    '<h2 class="' +
    run.status +
    '">' +
    statusNames[run.status] +
    '　' +
    run.steps.filter((s) => s.status === 'pass').length +
    ' / ' +
    run.steps.length +
    ' 단계</h2><p>' +
    esc(run.error || (!run.verified ? '동작만 실행했습니다. 결과 검증 단계가 없습니다.' : '')) +
    '</p>' +
    run.steps
      .map(
        (s, i) =>
          '<section><div><b>STEP ' +
          (i + 1) +
          '</b><h3>' +
          esc(s.title) +
          '</h3>' +
          (s.method || actions[s.action]) +
          '　' +
          esc(s.target) +
          (s.expected ? '　→ ' + esc(s.expected) : '') +
          '<p class="' +
          s.status +
          '">' +
          statusNames[s.status] +
          '　' +
          (s.duration != null ? time(s.duration) : '') +
          '</p><p>' +
          esc(s.detail || s.captureError) +
          '</p></div>' +
          (shots[i] ? '<img src="' + shots[i] + '" alt="단계 캡처">' : '') +
          '</section>',
      )
      .join('') +
    '</body></html>'
  download('FlowQA-' + run.name + '.html', html, 'text/html')
}
export function Report({ run, close, notify }) {
  const [pick, setPick] = useState(null),
    [busy, setBusy] = useState(false),
    [stop, setStop] = useState(false)
  if (!run) return null
  const running = run.status === 'running'
  const passed = run.steps.filter((s) => s.status === 'pass').length
  const selected =
    pick ??
    Math.max(
      0,
      run.steps.findLastIndex((s) => s.status === 'fail' || s.image || s.status === 'pass'),
    )
  const shot = run.steps[selected]
  async function exportFile() {
    setBusy(true)
    try {
      await report(run)
    } catch (e) {
      notify(e.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal
      width={run.type === 'api' ? 620 : 824}
      title={running ? 'QA 실행 중' : 'QA 실행 결과'}
      close={close}
      actions={
        <>
          <small>{fmtDate(run.created)}</small>
          <div className="spacer" />
          {running ? (
            <button
              className="btn danger"
              disabled={stop}
              onClick={async () => {
                setStop(true)
                await api('cancel', { id: run.id }).catch((e) => notify(e.message))
              }}
            >
              <Square />
              {stop ? '중지 요청됨' : '실행 중지'}
            </button>
          ) : (
            <>
              {run.replay && (
                <button
                  className="btn"
                  onClick={() => {
                    const a = document.createElement('a')
                    a.href = run.replay.url
                    a.download = 'FlowQA-' + run.id + '.flow.json'
                    a.click()
                  }}
                >
                  <Download />
                  재현 파일
                </button>
              )}
              <button className="btn" disabled={busy} onClick={exportFile}>
                {busy ? <LoaderCircle className="spin" /> : <Download />}HTML 보고서
              </button>
            </>
          )}
          <button className="btn primary" onClick={close}>
            {running ? '백그라운드 실행' : '닫기'}
          </button>
        </>
      }
    >
      <div className="reportTop">
        <Status status={run.status} />
        <strong>{run.name}</strong>
        <div className="spacer" />
        <small>
          {passed} / {run.steps.length}단계 통과{run.duration != null ? ' · ' + time(run.duration) : ''}
        </small>
      </div>
      <p>{run.device}</p>
      {!!run.replay?.variables?.length && (
        <p className="hint">
          재현용 변수 · {run.replay.variables.join(', ')} · CLI에서 --vars inputs.local.json으로 값을
          넣으세요.
        </p>
      )}
      <div className={'progress ' + run.status}>
        <div style={{ width: (passed / run.steps.length) * 100 + '%' }} />
      </div>
      <Alert>{run.error || (!run.verified ? '검증 단계가 없어 조작 성공 여부만 확인합니다.' : '')}</Alert>
      <div className="report">
        <div className="results">
          {run.steps.map((s, i) => (
            <button
              key={i}
              onClick={() => setPick(i)}
              className={'result ' + (selected === i ? 'selected' : '')}
            >
              <div className="row">
                <b>
                  {i + 1}. {s.title || actions[s.action]}
                </b>
                <div className="spacer" />
                <Status status={s.status} />
              </div>
              <small>
                {s.method || actions[s.action]} · {s.target}
                {s.duration != null ? '　' + time(s.duration) : ''}
              </small>
              {s.detail && <p className={s.status === 'fail' ? 'red' : ''}>{s.detail}</p>}
            </button>
          ))}
        </div>
        {run.type !== 'api' && (
          <div className="shot">
            {shot?.image ? (
              <a href={shot.image} target="_blank" rel="noreferrer" title="원본 크기로 열기">
                <img src={shot.image} alt={selected + 1 + '단계 캡처'} />
              </a>
            ) : (
              <>
                <ImageOff />
                {shot?.captureError || '캡처 없음'}
              </>
            )}
          </div>
        )}
      </div>
    </Modal>
  )
}
