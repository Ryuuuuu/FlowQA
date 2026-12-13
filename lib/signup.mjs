export const isSignup = (value) =>
  /회원\s*가입|회원\s*등록|계정\s*(?:생성|등록)|sign[\s_-]*up|registration/i.test(value)
export const shortRequest = (value) =>
  isSignup(value) &&
  value.trim().length < 65 &&
  !/[\n\d'"‘“]/.test(value) &&
  !/(?:누르|누른|클릭|입력|표시|탭하)/.test(value)

const step = (action, target, value = '') => ({ title: '회원가입', action, target, value, locator: 'auto' })
const tap = (target) => step('tap', target)
const input = (target, value) => step('input', target, value)
const show = (target) => step('assert', target)
const absent = (target) => step('absent', target)
const password = (length) => 'Qa9+Test'.repeat(Math.ceil(length / 8)).slice(0, length)
const labels = [
  ['success', '정상 회원가입', 'P0', /가입\s*(?:성공|완료)|회원가입이\s*완료/, '가입 완료'],
  [
    'email',
    '이메일 형식 오류',
    'P1',
    /이메일.{0,25}(?:형식|오류|유효)|잘못된 이메일/,
    '이메일 형식을 확인해 주세요',
  ],
  [
    'duplicate',
    '중복 회원가입',
    'P0',
    /중복\s*(?:이메일|가입|회원)|이미\s*(?:가입|등록)|이메일.{0,15}중복/,
    '이미 가입된 이메일입니다',
  ],
  ['password', '비밀번호 정책 위반', 'P1', /비밀\s*번호|패스워드/i, '비밀번호 정책을 확인해 주세요'],
  ['terms', '필수 약관 미동의', 'P0', /필수\s*약관|약관.{0,15}(?:동의|필수)/, '필수 약관에 동의해 주세요'],
  [
    'expired',
    '인증번호 만료',
    'P1',
    /인증\s*(?:번호|코드).{0,35}(?:유효|만료|분|초)|만료된 인증/,
    '인증번호가 만료됐습니다',
  ],
  [
    'network',
    '네트워크 오류',
    'P1',
    /네트워크|오프라인|연결\s*(?:실패|끊)/,
    '연결을 확인하고 다시 시도해 주세요',
  ],
  [
    'double',
    '중복 버튼 클릭',
    'P0',
    /연속\s*(?:탭|클릭)|중복\s*(?:클릭|탭|요청)|두\s*번|더블\s*탭/,
    '가입 완료',
  ],
  ['restart', '앱 종료 후 재진입', 'P1', /재진입|다시\s*실행|재시작|강제\s*종료|재실행/, '회원가입'],
  ['platform', 'Android와 iOS 간 동작 차이', 'P1', /안드로이드|Android|iOS|아이폰/i, '가입 완료'],
]
function policy(source) {
  const lines = source
    .split(/[\n;]|[.。](?=\s|$)/)
    .map((s) => s.trim())
    .filter(Boolean)
  const min = source.match(
    /(?:비밀\s*번호|패스워드)[^\n.]{0,35}?(?:최소\s*(\d{1,3})\s*(?:자|글자|자리)|(\d{1,3})\s*(?:(?:자|글자|자리)\s*이상|[~\-–]\s*\d+\s*자))/,
  )
  const size = Number(min?.[1] || min?.[2])
  const ttl = source.match(/인증\s*(?:번호|코드)[^\n.]{0,40}?(\d{1,5})\s*(분|초|시간)/)
  const submit = source.match(
    /[‘“"'「]([^‘’“”"'「」\n]{1,32})[’”"'」]\s*(?:버튼을?|을|를)?\s*(?:누르|눌러|누른|클릭|탭)/,
  )?.[1]
  return {
    lines,
    min: size >= 2 && size <= 128 ? size : null,
    ttl: ttl ? ttl[1] + ttl[2] : null,
    submit: submit && /가입|등록|완료|계정/.test(submit) ? submit : '가입하기',
  }
}
function message(line, fallback) {
  const match = line.match(
    /[‘“"'「]([^’”"'」\n]{1,100})[’”"'」](?:을|를|가|이|라는|문구를|\s){0,12}(?:표시|노출|안내|출력|보여|나타)/,
  )
  return match?.[1] || fallback
}

// The native draft never includes the demo's test controls.
export function signupCases(source = '', demo = false) {
  const { lines, min, ttl, submit } = policy(source)
  const ok = message(lines.find((l) => labels[0][3].test(l)) || '', '가입 완료')
  const good = password(min || 12)
  const newMail = 'new@example.com'
  const base = [input('이메일', newMail), input('비밀번호', good)]
  const code = [tap('인증번호 요청'), input('인증번호', '123456')]
  const check = [
    '미가입 테스트 이메일과 유효한 인증번호를 준비합니다.',
    '다른 입력은 정상으로 유지하고 @ 기호가 없는 이메일을 넣습니다.',
    'used@example.com을 테스트 서버에 미리 가입시킵니다.',
    min
      ? '최소 ' + min + '자 규칙의 경계 바로 아래인 ' + (min - 1) + '자를 입력합니다.'
      : '정책을 확인하고 길이 또는 문자 조합이 부족한 값을 넣습니다.',
    '필수 항목을 선택하지 않은 상태에서 가입을 시도합니다.',
    '테스트 서버 시계를 발급 후 ' +
      (ttl ? ttl + '이 지난 시점' : '유효 시간이 지난 시점') +
      '으로 옮기거나 만료된 코드를 준비합니다.',
    '인증 후 가입 요청만 실패하도록 테스트 서버에 연결 오류를 설정합니다. 복구 후 같은 입력으로 재시도합니다.',
    '가입 응답을 늦추고 첫 응답 전에 가입 버튼을 연속 두 번 탭합니다.',
    '이메일과 비밀번호 입력 중 앱을 종료합니다. 재실행 후 가입 화면으로 돌아온 상태에서 검증을 시작합니다.',
    '같은 버전의 두 기기에서 각각 실행합니다. 독립적인 미가입 계정을 준비하고 키보드와 뒤로 가기 동작도 비교합니다.',
  ]
  const expected = [
    '가입 성공 화면으로 이동하고 계정이 한 건만 생성됩니다.',
    '이메일 형식 오류를 안내하고 가입을 차단합니다.',
    '이미 등록된 주소로 두 번째 계정이 만들어지지 않습니다. 안내 문구는 서비스 정책과 대조합니다.',
    '규칙을 위반한 값은 거절하고 필요한 조건을 안내합니다.',
    '미동의 상태에서는 가입이 차단되고 필수 항목을 찾을 수 있습니다.',
    '만료된 코드가 거절되고 새 코드를 요청할 수 있습니다.',
    '오류 안내 후 입력을 유지합니다. 복구해서 재시도하면 한 번만 가입됩니다.',
    '가입 결과와 서버의 생성 기록이 각각 한 건입니다.',
    '재진입 시 비밀번호와 인증번호는 비어 있고, 일반 입력의 복원 여부는 정책과 일치합니다.',
    '키보드에 가려지는 버튼이 없고 두 OS의 검증 규칙과 최종 계정 상태가 일치합니다.',
  ]
  return labels.map(([kind, name, priority, pattern, fallback], index) => {
    const evidence = (lines.find((l) => pattern.test(l)) || '').slice(0, 360)
    const target = message(evidence, fallback)
    const fields = [
      input(
        '이메일',
        kind === 'email' ? 'invalid.example.com' : kind === 'duplicate' ? 'used@example.com' : newMail,
      ),
      input('비밀번호', kind === 'password' ? (min ? password(min - 1) : 'abc') : good),
      ...(kind === 'terms' ? [] : [tap('필수 약관 동의')]),
      ...code,
    ]
    let steps = [...fields, tap(submit), show(target)]
    if (index >= 1 && index <= 5) steps.push(absent(ok))
    if (kind === 'expired') {
      if (demo) steps.splice(fields.length, 0, tap('시간 경과'))
      steps.push(show('인증번호 요청'))
    }
    if (kind === 'network') {
      if (demo) steps.splice(fields.length, 0, tap('연결 끊기'))
      steps.push(absent(ok), show(newMail))
      if (demo) steps.push(tap('연결 복구'), tap(submit), show(ok), show('생성된 계정 1건'))
    }
    if (kind === 'double')
      steps = [
        ...fields,
        tap(submit),
        tap(submit),
        show(ok),
        ...(demo ? [show('중복 요청 차단'), show('생성된 계정 1건')] : []),
      ]
    if (kind === 'restart')
      steps = demo
        ? [
            ...base,
            tap('화면 재시작'),
            show('저장된 이메일을 복원했어요'),
            show(newMail),
            show('비밀번호와 인증번호가 비어 있어요'),
          ]
        : [show('회원가입'), show('비밀번호'), absent(ok)]
    if (kind === 'platform') steps = [...fields, tap(submit), show(ok)]
    if (kind === 'success' && demo) steps.push(show('생성된 계정 1건'))
    const manual =
      {
        success: ['서버에서 생성된 계정 수를 확인합니다.'],
        duplicate: ['기존 계정과 데이터가 변경되지 않았는지 확인합니다.'],
        network: ['연결을 복구하고 가입을 재시도해 생성 기록 한 건을 확인합니다.'],
        double: ['첫 응답 전 두 탭이 전달됐는지와 서버의 실제 반영 건수를 확인합니다.'],
        restart: ['종료 전후의 일반 입력을 대조하고 비밀번호와 인증번호가 비었는지 직접 확인합니다.'],
        platform: [
          'Android에서 시스템 뒤로 가기로 키보드를 닫고 입력 보존과 가입 버튼 노출을 기록합니다.',
          'iOS에서 키보드 완료 및 화면 뒤로 가기를 확인하고 Android와 결과를 비교합니다.',
        ],
      }[kind] || []
    return {
      kind,
      name,
      priority,
      setup: check[index],
      expected: expected[index],
      evidence,
      manual,
      steps,
      origin: 'local',
    }
  })
}

export const signupDemos = signupCases('', true)
  .filter((c) => c.kind !== 'platform')
  .map(({ kind, name, steps }, i) => ({
    id: 'S' + String(i + 1).padStart(2, '0'),
    kind,
    name: '가입 데모 · ' + name,
    steps,
    fixture: 'signup',
  }))
