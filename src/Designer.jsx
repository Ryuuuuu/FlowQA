import React, { useState } from 'react'
import { Download, ArrowRight, MonitorPlay, ListChecks } from 'lucide-react'
import { Modal, actions, download } from './shared'
import { signupDemos } from '../lib/signup.mjs'
import './designer.css'

export function Designer({ suite, close, choose }) {
  const [index, select] = useState(0)
  const c = suite.cases[index]
  const ai = suite.cases.filter((item) => item.origin === 'ai').length
  const demo = suite.feature === 'signup' && signupDemos.find((d) => d.kind === c.kind)
  return (
    <Modal
      title={suite.name + ' · 시나리오 ' + suite.cases.length + '개'}
      width={970}
      close={close}
      subtitle={
        (ai ? 'AI 제안 ' + ai + '개 · ' : '') +
        '로컬 규칙 ' +
        (suite.cases.length - ai) +
        '개 · 실행 전 검토용'
      }
      actions={
        <>
          <button
            className="btn"
            onClick={() => download(suite.name + '.design.json', JSON.stringify(suite, null, 2))}
          >
            <Download />
            설계안 저장
          </button>
          <div className="spacer" />
          {demo && (
            <button className="btn" onClick={() => choose(c, demo)}>
              <MonitorPlay />
              기본 데모 열기
            </button>
          )}
          <button className="btn primary" onClick={() => choose(c)}>
            앱 동선 편집
            <ArrowRight />
          </button>
        </>
      }
    >
      <div className="caseGrid">
        <div className="caseList" aria-label="설계한 시나리오">
          {suite.cases.map((item, i) => (
            <button key={item.id} aria-pressed={i === index} onClick={() => select(i)}>
              <small>{item.id}</small>
              <span>{item.name}</span>
              <b className={item.priority}>{item.priority}</b>
            </button>
          ))}
        </div>
        <div key={c.id} className="caseInfo">
          <div className="caseType">
            {c.origin === 'ai' ? 'AI 제안' : '로컬 규칙'}　·　
            {c.kind === 'platform' ? '두 OS 비교 필요' : c.manual.length ? '수동 확인 포함' : '화면 검증'}
            　·　{c.steps.length}단계
          </div>
          <h3>{c.name}</h3>
          <h4>준비 조건</h4>
          <p>{c.setup}</p>
          <h4>기대 결과</h4>
          <p>{c.expected}</p>
          {c.manual.length > 0 && (
            <>
              <h4>별도로 확인할 내용</h4>
              {c.manual.map((item, i) => (
                <p key={i}>· {item}</p>
              ))}
            </>
          )}
          <div className="caseEvidence">
            {c.evidence
              ? '관련 원문　“' + c.evidence + '”'
              : '추정한 조건입니다. 기획서에서 정책과 화면 문구를 확인하세요.'}
          </div>
          <h4>
            <ListChecks size={16} />앱 동선 초안
          </h4>
          <ol>
            {c.steps.map((s, i) => (
              <li key={i}>
                <span>{actions[s.action]}</span>
                {s.target}
                {s.value && '　' + (/비밀|password/i.test(s.target) ? '••••••' : s.value)}
              </li>
            ))}
          </ol>
          {demo && (
            <p className="caseNote">
              기본 데모는 별도 연습 화면입니다. 예제 정책과 가상 데이터를 사용하며 기기의 설정을 바꾸지
              않습니다.
            </p>
          )}
          {c.kind === 'platform' && (
            <p className="caseNote">
              같은 동선을 두 앱에서 실행한 뒤 기록을 대조하세요. 한 번의 실행으로 OS 비교가 완료되지 않습니다.
            </p>
          )}
        </div>
      </div>
    </Modal>
  )
}
