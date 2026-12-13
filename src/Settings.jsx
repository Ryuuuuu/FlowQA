import React, { useState, useEffect } from 'react'
import {
  Smartphone,
  LoaderCircle,
  RotateCw,
  MonitorSmartphone,
  Cable,
  CircleCheck,
  Link2,
} from 'lucide-react'
import { drivers, Modal, Field, Alert, api, IconButton } from './shared'

export function Device({ config, close, save, apiMode = false }) {
  const [c, set] = useState({ ...config, ...(apiMode ? { type: 'api' } : {}) })
  const [devices, show] = useState([]),
    [error, err] = useState(''),
    [busy, wait] = useState(false),
    [ready, mark] = useState('')
  const bind = (k) => ({
    value: c[k] ?? '',
    onChange: (e) => {
      set({ ...c, [k]: e.target.value })
      mark('')
    },
  })
  async function test() {
    wait(true)
    mark('')
    err('')
    try {
      if (c.type === 'adb') {
        const { devices } = await api('devices')
        show(devices)
        if (!devices.length)
          err('연결된 기기가 없습니다. USB 디버깅을 켜고 기기를 연결하거나 에뮬레이터를 실행해 주세요.')
        else if (devices.length === 1 && devices[0].state === 'device')
          set((v) => ({ ...v, serial: devices[0].serial }))
      } else {
        await api('status', { url: c.url })
        mark('Appium 서버가 응답했습니다. 기기 세션은 실행할 때 시작됩니다.')
      }
    } catch (e) {
      err(e.message)
    } finally {
      wait(false)
    }
  }
  useEffect(() => {
    err('')
    mark('')
    if (c.type === 'adb') test()
  }, [c.type])
  const ios = c.type === 'ios',
    adb = c.type === 'adb'
  return (
    <Modal
      title={apiMode ? 'API 실행 설정' : '기기 관리'}
      subtitle={apiMode ? '테스트 서버 주소와 인증을 설정하세요.' : '실행할 기기와 연결 방식을 선택하세요.'}
      close={close}
      width={560}
      actions={
        <>
          <button className="btn" onClick={close}>
            취소
          </button>
          <button className="btn primary" onClick={() => save(c)}>
            설정 저장
          </button>
        </>
      }
    >
      <div className="fields">
        {!apiMode && (
          <div className="deviceGrid">
            {['demo', 'adb', 'android', 'ios'].map((k) => (
              <button
                key={k}
                className={c.type === k ? 'choice active' : 'choice'}
                onClick={() =>
                  set({
                    ...c,
                    type: k,
                    appId: k === config.type ? config.appId : '',
                    device: '',
                    udid: '',
                    platformVersion: '',
                    activity: '',
                  })
                }
              >
                {k === 'demo' ? <MonitorSmartphone /> : k === 'adb' ? <Cable /> : <Smartphone />}
                {drivers[k]}
                {k === c.type && <CircleCheck />}
              </button>
            ))}
          </div>
        )}
        {c.type === 'demo' ? (
          <div className="hint">
            내장 쇼핑 앱을 Chrome 또는 Edge에서 실행합니다. ‘상품 검색 및 장바구니 담기’ 예제로 화면 조작과
            결과 보고서를 체험할 수 있습니다.
          </div>
        ) : apiMode ? (
          <>
            <Field
              label="테스트 서버 기본 URL"
              {...bind('base')}
              placeholder="https://test.example.com/api"
              hint="기본값은 이 PC의 상품·장바구니 예제 서버입니다."
            />
            <Field
              label="Bearer 토큰 (선택)"
              type="password"
              {...bind('token')}
              autoComplete="off"
              hint="토큰은 이 탭의 메모리에만 보관합니다."
            />
          </>
        ) : (
          <>
            {adb ? (
              <>
                <Field label="Android 기기">
                  <div className="row">
                    <select {...bind('serial')}>
                      <option value="">기기를 선택하세요</option>
                      {devices.map((d) => (
                        <option key={d.serial} value={d.serial} disabled={d.state !== 'device'}>
                          {d.model} · {d.serial} · {d.state}
                        </option>
                      ))}
                    </select>
                    <IconButton label="새로고침" icon={RotateCw} onClick={test} disabled={busy} />
                  </div>
                </Field>
                <div className="hint">
                  ADB는 영문·숫자와 일부 기호를 빈 입력란에 입력합니다. 한글 입력은 Android Appium을
                  사용하세요.
                </div>
              </>
            ) : (
              <>
                <div className="hint">
                  {ios
                    ? 'Mac에서 Xcode와 XCUITest 드라이버를 준비하고 Appium 서버를 실행하세요.'
                    : 'Appium 서버와 UiAutomator2 드라이버가 필요합니다.'}{' '}
                  앱은 기기에 미리 설치해 주세요.
                </div>
                <Field label="Appium 서버 URL">
                  <div className="row">
                    <input {...bind('url')} placeholder="http://127.0.0.1:4723" />
                    <button className="btn" disabled={busy} onClick={test}>
                      {busy ? <LoaderCircle className="spin" /> : <Link2 />}연결 확인
                    </button>
                  </div>
                </Field>
                <div className="split">
                  <Field label="기기 이름" placeholder={ios ? 'iPhone 16' : 'Pixel 9'} {...bind('device')} />
                  <Field
                    label="OS 버전 (선택)"
                    placeholder={ios ? '18.0' : '15'}
                    {...bind('platformVersion')}
                  />
                </div>
                <Field
                  label="기기 UDID / 일련번호"
                  {...bind('udid')}
                  placeholder="실기기 또는 여러 대 연결 시 지정"
                />
              </>
            )}
            <Field
              label={ios ? 'Bundle ID' : adb ? '패키지명 (선택)' : '패키지명'}
              {...bind('appId')}
              placeholder="com.example.app"
              hint={adb ? '비워 두면 기기의 현재 화면에서 바로 시작합니다.' : undefined}
            />
            {c.type === 'android' && (
              <Field label="시작 Activity (선택)" {...bind('activity')} placeholder=".MainActivity" />
            )}
          </>
        )}
        {ready && <div className="hint good">{ready}</div>}
        <Alert>{error}</Alert>
        <div className="split">
          <Field label="요소·응답 대기 시간 (초)" type="number" min={1} max={60} {...bind('timeout')} />
          {!apiMode && (
            <label className="checkbox">
              <input
                type="checkbox"
                checked={c.capture}
                onChange={(e) => set({ ...c, capture: e.target.checked })}
              />
              단계별 화면 캡처
            </label>
          )}
        </div>
      </div>
    </Modal>
  )
}
export function Settings({ value, close, save }) {
  const [c, set] = useState(value)
  const bind = (k) => ({ value: c[k] ?? '', onChange: (e) => set({ ...c, [k]: e.target.value }) })
  return (
    <Modal
      title="분석 설정"
      close={close}
      actions={
        <>
          <button className="btn" onClick={close}>
            취소
          </button>
          <button className="btn primary" onClick={() => save(c)}>
            설정 저장
          </button>
        </>
      }
    >
      <div className="fields">
        <Field label="동선 추출 방식">
          <select {...bind('mode')}>
            <option value="local">로컬 규칙 분석</option>
            <option value="ai">AI 모델 · Chat Completions 호환</option>
          </select>
        </Field>
        {c.mode === 'ai' ? (
          <>
            <Field label="모델 서버 기본 URL" placeholder="http://localhost:11434/v1" {...bind('endpoint')} />
            <Field label="모델 이름" {...bind('model')} />
            <Field label="API Key (선택)" type="password" autoComplete="off" {...bind('key')} />
            <Alert>
              추출 또는 시나리오 설계를 누르면 입력 자료가 지정한 모델 서버로 전달됩니다. 이 설정은
              새로고침하면 초기화됩니다. API 명세는 항상 로컬에서 분석합니다.
            </Alert>
          </>
        ) : (
          <div className="hint">
            별도 키 없이 이 PC에서 문장, 따옴표, 화살표, Figma 레이어와 OpenAPI 구조를 분석합니다. 복잡한
            기획서의 문맥을 해석하려면 AI 모델을 연결하세요.
          </div>
        )}
        <p>
          동선과 원문은 이 브라우저의 로컬 저장소에 남습니다. 실행 결과와 캡처는 앱 폴더의 data에 최근
          40개까지 보관됩니다. 테스트용 데이터만 사용해 주세요.
        </p>
      </div>
    </Modal>
  )
}
export function Help({ close }) {
  return (
    <Modal
      title="FlowQA 사용 가이드"
      close={close}
      width={580}
      actions={
        <button className="btn primary" onClick={close}>
          확인
        </button>
      }
    >
      <div className="help">
        <h3>01　요구사항에서 동선 만들기</h3>
        <p>
          ‘로그인’을 누르고 이메일에 ‘qa@example.com’을 입력한다. ‘계속’을 누르면 ‘내 정보’가 표시된다. 처럼
          화면 문구를 따옴표로 감싸면 더 정확합니다. PDF, DOCX, PPTX, HWPX는 텍스트를 읽습니다. 이미지 OCR은
          지원하지 않습니다.
        </p>
        <h3>02　Figma와 API 사용하기</h3>
        <p>
          Figma 데스크톱의 Dev Mode에서 로컬 MCP 서버를 켜고 여러 화면이 들어 있는 섹션의 링크를 넣으세요. XML
          또는 프로토타입 연결을 포함한 JSON도 붙여 넣을 수 있습니다. 메타데이터만 있으면 화면 순서로
          추정합니다.
        </p>
        <p>
          OpenAPI JSON·YAML은 독립 요청으로 실행합니다. 테스트 서버, 변수, 메서드와 요청 본문을 확인하세요.
          응답 상태와 JSON 타입, 필수 속성, 열거값을 검사합니다.
        </p>
        <h3>03　단계 검토와 실행</h3>
        <p>
          카드를 눌러 동작·입력값·기대 문구를 수정하세요. 목록에서 순서를 바꿀 수 있습니다. 실제 기기에서는
          요소 찾기로 화면에 노출된 ID를 확인하세요. 실행 전에 데이터가 초기화되지 않으므로 앱을 시작 상태로
          맞춰 주세요.
        </p>
        <p>
          기기 관리에서 Android ADB, Android Appium 또는 iOS Appium을 설정하세요. 기본 예제는 브라우저에서
          실행하는 데모입니다. 실제 기기에서는 테스트 계정과 서버만 사용하세요.
        </p>
        <h3>04　결과 공유하기</h3>
        <p>
          실행 기록에서 단계별 실패 원인과 캡처를 보고 HTML 보고서를 저장하세요. 캡처에는 기기 알림이나 개인
          정보가 포함될 수 있습니다.
        </p>
      </div>
    </Modal>
  )
}
