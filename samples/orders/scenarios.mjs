const tap = (target) => ({ action: 'tap', target })
const check = (target) => ({ action: 'assert', target })
const input = (target, value) => ({ action: 'input', target, value })
const start = tap('주문하기'),
  next = tap('다음 단계'),
  pay = tap('가상 결제'),
  agree = tap('주문 내용 동의')
const plus = tap('수량 늘리기'),
  minus = tap('수량 줄이기')
const name = input('수령인', 'QA Kim'),
  phone = input('연락처', '01000000000'),
  address = input('배송 주소', 'Test Road 101')
const review = [start, name, phone, address, next]
const items = [
  [
    '배송 주문 완료',
    '정상 주문',
    '수령인, 연락처, 배송지, 요청 사항을 검토한 후 21,900원 주문을 완료합니다.',
    [
      start,
      name,
      phone,
      address,
      input('요청 사항', 'Door 3'),
      next,
      check('수령인 QA Kim'),
      check('연락처 01000000000'),
      check('배송지 Test Road 101'),
      check('요청 Door 3'),
      check('합계 21,900원'),
      agree,
      pay,
      check('가상 주문이 접수됐어요'),
      check('결제 금액 21,900원'),
    ],
  ],
  [
    '빈칸 경고와 복구',
    '입력 검증',
    '필수 항목이 비면 각각 안내하고 입력을 완료하면 주문 확인 화면이 열립니다.',
    [
      start,
      next,
      check('수령인을 입력하세요'),
      name,
      next,
      check('연락처는 010으로 시작하는 11자리입니다'),
      phone,
      next,
      check('배송 주소를 입력하세요'),
      address,
      next,
      check('주문 확인'),
    ],
  ],
  [
    '연락처 길이 부족',
    '입력 검증',
    '짧은 번호는 다음 단계로 넘어갈 수 없습니다.',
    [
      start,
      name,
      input('연락처', '01012'),
      address,
      next,
      check('연락처는 010으로 시작하는 11자리입니다'),
      check('수령 정보'),
    ],
  ],
  [
    '잘못된 연락처 앞자리',
    '입력 검증',
    '11자리여도 010으로 시작하지 않으면 제출을 차단합니다.',
    [
      start,
      name,
      input('연락처', '01100000000'),
      address,
      next,
      check('연락처는 010으로 시작하는 11자리입니다'),
    ],
  ],
  [
    '매장 수령',
    '수령 방식',
    '주소 없이 수령 정보를 작성하고 배송비가 0원이 되는지 확인합니다.',
    [
      start,
      tap('매장 수령'),
      name,
      phone,
      next,
      check('픽업 장소 · 연습 매장'),
      check('배송비 0원'),
      check('합계 18,900원'),
      agree,
      pay,
      check('매장 수령 예약'),
    ],
  ],
  [
    '수량 한도와 배송비',
    '장바구니',
    '1개 아래와 3개 초과를 차단하고, 3만원 경계를 오갈 때 배송비를 다시 계산합니다.',
    [
      minus,
      check('최소 수량은 1개입니다'),
      check('합계 21,900원'),
      plus,
      check('배송비 0원'),
      check('합계 37,800원'),
      plus,
      plus,
      check('최대 수량은 3개입니다'),
      check('합계 56,700원'),
      minus,
      minus,
      check('배송비 3,000원'),
      check('합계 21,900원'),
    ],
  ],
  [
    '쿠폰 할인과 중복 방지',
    '쿠폰',
    '두 개에 10% 할인을 한 번만 반영하고 해제하면 원래 금액으로 돌아옵니다.',
    [
      plus,
      input('쿠폰 코드', 'MONO10'),
      tap('쿠폰 적용'),
      check('쿠폰 할인 3,780원'),
      check('합계 34,020원'),
      tap('쿠폰 적용'),
      check('이미 적용된 쿠폰입니다'),
      check('합계 34,020원'),
      tap('쿠폰 해제'),
      check('합계 37,800원'),
    ],
  ],
  [
    '잘못된 쿠폰',
    '쿠폰',
    '잘못된 코드로 합계가 바뀌지 않습니다.',
    [
      input('쿠폰 코드', 'INVALID'),
      tap('쿠폰 적용'),
      check('유효하지 않은 쿠폰입니다'),
      check('합계 21,900원'),
    ],
  ],
  [
    '품절 대체와 장바구니 복구',
    '장바구니',
    '품절 옵션은 기존 선택을 유지합니다. 다른 색상으로 바꾼 뒤 상품을 삭제하고 다시 담습니다.',
    [
      tap('라일락'),
      check('라일락은 품절입니다'),
      check('미니 스피커   /   네이비   ·   1개'),
      tap('크림'),
      check('미니 스피커   /   크림   ·   1개'),
      tap('상품 삭제'),
      check('장바구니가 비었습니다'),
      tap('다시 담기'),
      check('합계 21,900원'),
    ],
  ],
  [
    '입력 내용 보존',
    '수령 방식',
    '수령 방식 전환과 정보 수정 이후 기존 이름과 주소가 유지됩니다.',
    [
      start,
      name,
      phone,
      address,
      tap('매장 수령'),
      tap('택배 배송'),
      next,
      check('배송지 Test Road 101'),
      tap('정보 수정'),
      check('QA Kim'),
      check('Test Road 101'),
      next,
      check('주문 확인'),
    ],
  ],
  [
    '동의 누락과 결제 재시도',
    '결제 예외',
    '동의 누락과 결제 거절을 각각 처리한 후 재시도해 한 건만 접수합니다.',
    [
      ...review,
      pay,
      check('주문 내용에 동의해 주세요'),
      agree,
      tap('거절 모드'),
      pay,
      check('가상 결제가 거절됐어요'),
      tap('승인 모드'),
      pay,
      check('주문 내역 1건'),
      check('결제 금액 21,900원'),
    ],
  ],
  [
    '취소 철회와 환불',
    '주문 취소',
    '취소를 한 번 철회한 후 다시 취소하면 할인 후 금액만 환불되고 남은 주문이 없어야 합니다.',
    [
      input('쿠폰 코드', 'MONO10'),
      tap('쿠폰 적용'),
      check('합계 20,010원'),
      ...review,
      agree,
      pay,
      check('결제 금액 20,010원'),
      tap('주문 취소'),
      tap('주문 유지'),
      check('배송 준비 중'),
      tap('주문 취소'),
      tap('취소 확정'),
      check('주문이 취소됐어요'),
      check('환불 금액 20,010원'),
      check('처리 중인 주문 0건'),
    ],
  ],
]
export const appId = 'local.flowqa.orders'
export const scenarios = items.map(([name, category, goal, rows], index) => {
  const id = 'O' + String(index + 1).padStart(2, '0')
  let stage = '장바구니'
  const steps = rows.map((row) => {
    const s = { title: stage, value: '', locator: 'auto', ...row }
    if (s.action === 'tap') {
      const target = s.target
      if (target === '주문하기' || target === '정보 수정') stage = '수령 정보'
      if (target === '다음 단계') stage = '입력 검증'
      if (target === '주문 취소') stage = '취소 확인'
      if (target === '주문 유지') stage = '주문 완료'
      if (target === '취소 확정') stage = '취소 완료'
      if (target === '가상 결제') stage = '결제 결과'
      if (['승인 모드', '거절 모드', '주문 내용 동의'].includes(target)) stage = '주문 확인'
    }
    if (s.action === 'assert') {
      if (
        ['수령인을 입력하세요', '연락처는 010으로 시작하는 11자리입니다', '배송 주소를 입력하세요'].includes(
          s.target,
        )
      )
        stage = '수령 정보'
      else if (stage === '입력 검증') s.title = stage = '주문 확인'
      if (['주문 내용에 동의해 주세요', '가상 결제가 거절됐어요'].includes(s.target)) stage = '주문 확인'
      else if (stage === '결제 결과') s.title = stage = '주문 완료'
    }
    return s
  })
  const source = steps
    .map((s) =>
      s.action === 'input'
        ? s.target + '에 ‘' + s.value + '’ 입력.'
        : s.action === 'tap'
          ? '‘' + s.target + '’ 버튼을 누른다.'
          : '‘' + s.target + '’이 표시된다.',
    )
    .join('\n')
  return { id, name: id + ' · ' + name, category, goal, source, steps, fixture: 'orders' }
})
