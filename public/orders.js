const main = document.querySelector('main')
let state
function initial() {
  state = {
    n: 1,
    shade: '네이비',
    coupon: false,
    code: '',
    pickup: false,
    name: '',
    phone: '',
    address: '',
    note: '',
    consent: false,
    decline: false,
    placed: false,
  }
  go('cart')
}
const el = (tag, text = '', parent = main, cls = '') => {
  const e = document.createElement(tag)
  e.className = cls
  e.textContent = text
  parent.appendChild(e)
  return e
}
function btn(label, click, parent = main, cls = parent === main ? 'primary' : '') {
  const b = el('button', label, parent, cls)
  b.onclick = click
  return b
}
function field(title, key) {
  const l = el('label', title)
  const v = el('input', '', l)
  v.value = state[key]
  v.autocomplete = 'off'
  v.setAttribute('aria-label', title)
  v.oninput = () => (state[key] = v.value)
}
const row = () => el('div', '', main, 'row')
const note = (msg) => (document.querySelector('.error').textContent = msg)
const money = (n) => n.toLocaleString('ko-KR') + '원'
const fee = () => (state.pickup || state.n * 18900 >= 30000 ? 0 : 3000)
const discount = () => (state.coupon ? state.n * 1890 : 0)
const total = () => money(state.n * 18900 + fee() - discount())
function price() {
  const part = el('div', '', main, 'line')
  el('p', '상품 금액 ' + money(state.n * 18900), part)
  el('p', '배송비 ' + money(fee()), part)
  if (state.coupon) el('p', '쿠폰 할인 ' + money(discount()), part)
  el('h2', '합계 ' + total(), part)
}
function go(page) {
  state.page = page
  const s = state
  main.replaceChildren()
  const header = el('header')
  el('b', 'mono.', header)
  el('span', '주문 연습 · 실제 결제 없음', header)
  el(
    'h1',
    {
      cart: '장바구니',
      delivery: '수령 정보',
      review: '주문 확인',
      receipt: '주문 완료',
      cancel: '취소 확인',
      refunded: '취소 완료',
    }[page],
  )
  const item = '미니 스피커   /   ' + s.shade + '   ·   ' + s.n + '개'
  switch (page) {
    case 'cart': {
      if (!s.n) {
        el('p', '장바구니가 비었습니다')
        btn('다시 담기', initial)
        break
      }
      el('aside', item)
      const q = row()
      btn(
        '수량 줄이기',
        () => {
          if (s.n === 1) return note('최소 수량은 1개입니다')
          s.n--
          go(page)
        },
        q,
      )
      btn(
        '수량 늘리기',
        () => {
          if (s.n === 3) return note('최대 수량은 3개입니다')
          s.n++
          go(page)
        },
        q,
      )
      btn(
        '상품 삭제',
        () => {
          s.n = 0
          go(page)
        },
        q,
      )
      const colors = row()
      for (const shade of ['네이비', '크림', '라일락'])
        btn(
          shade,
          () => {
            if (shade === '라일락') return note('라일락은 품절입니다')
            s.shade = shade
            go(page)
          },
          colors,
          s.shade === shade ? 'selected' : '',
        )
      field('쿠폰 코드', 'code')
      const c = row()
      btn(
        '쿠폰 적용',
        () => {
          if (s.coupon) return note('이미 적용된 쿠폰입니다')
          if (s.code.trim().toUpperCase() !== 'MONO10') return note('유효하지 않은 쿠폰입니다')
          s.coupon = true
          go(page)
        },
        c,
      )
      if (s.coupon)
        btn(
          '쿠폰 해제',
          () => {
            s.coupon = false
            s.code = ''
            go(page)
          },
          c,
        )
      el('p', '', main, 'error')
      price()
      btn('주문하기', () => go('delivery'))
      el('small', '3만원 이상 무료 배송 · 연습 쿠폰 MONO10')
      break
    }
    case 'delivery': {
      const methods = row()
      btn(
        '택배 배송',
        () => {
          s.pickup = false
          go(page)
        },
        methods,
        s.pickup ? '' : 'selected',
      )
      btn(
        '매장 수령',
        () => {
          s.pickup = true
          go(page)
        },
        methods,
        s.pickup ? 'selected' : '',
      )
      field('수령인', 'name')
      field('연락처', 'phone')
      if (s.pickup) el('p', '픽업 장소 · 연습 매장')
      else field('배송 주소', 'address')
      field('요청 사항', 'note')
      el('p', '', main, 'error')
      btn('다음 단계', () => {
        if (!s.name.trim()) return note('수령인을 입력하세요')
        if (!/^010\d{8}$/.test(s.phone.trim())) return note('연락처는 010으로 시작하는 11자리입니다')
        if (!s.pickup && !s.address.trim()) return note('배송 주소를 입력하세요')
        go('review')
      })
      btn('장바구니로', () => go('cart'), row())
      break
    }
    case 'review': {
      el('aside', item)
      el('p', '수령인 ' + s.name.trim())
      el('p', '연락처 ' + s.phone.trim())
      el('p', s.pickup ? '픽업 장소 · 연습 매장' : '배송지 ' + s.address.trim())
      if (s.note.trim()) el('p', '요청 ' + s.note.trim())
      price()
      const options = row()
      btn('정보 수정', () => go('delivery'), options)
      btn(
        s.decline ? '승인 모드' : '거절 모드',
        () => {
          s.decline = !s.decline
          go(page)
        },
        options,
      )
      const label = el('label', '주문 내용 동의', main, 'consent')
      const consent = el('input', '', label)
      consent.type = 'checkbox'
      consent.checked = s.consent
      consent.onchange = () => (s.consent = consent.checked)
      el('p', '', main, 'error')
      btn('가상 결제', () => {
        if (s.placed) return
        if (!s.consent) return note('주문 내용에 동의해 주세요')
        if (s.decline) return note('가상 결제가 거절됐어요')
        s.placed = true
        go('receipt')
      })
      break
    }
    case 'receipt':
      el('p', '가상 주문이 접수됐어요', main, 'success')
      el('p', '접수 수량 ' + s.n + '개')
      el('p', '주문 내역 1건')
      el('p', '결제 금액 ' + total())
      el('p', s.pickup ? '매장 수령 예약' : '배송 준비 중')
      btn('주문 취소', () => go('cancel'))
      btn('처음부터', initial, row())
      break
    case 'cancel':
      el('p', '이 가상 주문을 취소할까요?')
      btn('취소 확정', () => {
        s.placed = false
        go('refunded')
      })
      btn('주문 유지', () => go('receipt'), row())
      break
    case 'refunded':
      el('p', '주문이 취소됐어요', main, 'success')
      el('p', '환불 금액 ' + total())
      el('p', '처리 중인 주문 0건')
      btn('처음부터', initial)
      break
  }
  window.scrollTo(0, 0)
}
window.demoBack = () => {
  const prev = { delivery: 'cart', review: 'delivery', cancel: 'receipt' }[state.page]
  if (prev) go(prev)
}
initial()
