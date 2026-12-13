const main = document.querySelector('main')
const paths = {
  search: 'M19 10a8 8 0 1 0-16 0 8 8 0 1 0 16 0m-2 6 5 6',
  bag: 'M4 7h16l1 14H3L4 7M8 9V6a4 4 0 0 1 8 0v3',
  back: 'M15 4l-8 8 8 8',
  menu: 'M3 5h18M3 12h18M3 19h18',
  heart: 'M12 21 3.5 12A5.7 5.7 0 0 1 12 4.5a5.7 5.7 0 0 1 8.5 7.5z',
  home: 'M3 10l9-7 9 7v11h-7v-8h-4v8H3z',
  user: 'M16 7a4 4 0 1 0-8 0 4 4 0 1 0 8 0M4 21a8 7 0 0 1 16 0',
  more: 'M5 12h.1M12 12h.1M19 12h.1',
  close: 'M5 5l14 14M5 19 19 5',
}
const svg = (key) => '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' + paths[key] + '"/></svg>'
const statusbar =
  '<div class="status">9:41<svg viewBox="0 0 76 16"><path d="M2 14v-3h2v3zM7 14V8h2v6zM12 14V5h2v9zM17 14V2h2v12zM27 6Q35-2 44 6M30 9Q35 4 41 9M33 12Q35 10 38 12M52 3h20v10H52zM74 6v4"/><rect x="54" y="5" width="16" height="6" fill="currentColor"/></svg></div>'
const img = '<img src="/headphones.svg" alt="">'
const params = new URLSearchParams(location.search)
let screen = Number(params.get('screen')) || 1
let hasItem = screen === 5
const focus = params.has('screen') ? ' focus' : ''
const head = (name, right = 'bag') =>
  '<div class="bar"><button data-back aria-label="뒤로">' +
  svg('back') +
  '</button>' +
  name +
  '<button aria-label="장바구니" data-next="5">' +
  svg(right) +
  '</button></div>'
const item = (name, price, color = '', btn = false) => {
  const content =
    '<div class="pic ' +
    color +
    '">' +
    img +
    svg('heart') +
    '</div><span>' +
    name +
    '</span><b>' +
    price +
    '원</b>'
  return btn
    ? '<button data-next="4" class="item' + focus + '" data-testid="product">' + content + '</button>'
    : '<div class="item">' + content + '</div>'
}
const grid =
  '<section class="grid">' +
  item('에어 헤드폰', '189,000', '', true) +
  item('라이트 헤드폰', '125,000', 'gold') +
  item('컴포트 헤드폰', '159,000', 'pink') +
  item('프로 헤드폰', '239,000', 'silver') +
  '</section>'
const pages = [
  '',
  '<div class="bar"><b>mono.</b><button aria-label="장바구니" data-next="5">' +
    svg('bag') +
    '</button></div><button data-next="2" aria-label="상품 검색" data-testid="search" class="search' +
    focus +
    '">' +
    svg('search') +
    '상품을 검색해 보세요</button><div class="hero"><div><span>NEW ARRIVAL</span><h2>나만의<br>사운드</h2><span>최대 30% 할인</span></div>' +
    img +
    '</div><h3>오늘의 추천</h3>' +
    grid.replace(focus ? 'item focus' : 'item', 'item') +
    '<nav>' +
    ['home', 'menu', 'heart', 'user']
      .map(
        (k, i) =>
          '<div class="' +
          (i ? '' : 'active') +
          '">' +
          svg(k) +
          ['홈', '카테고리', '찜', '마이'][i] +
          '</div>',
      )
      .join('') +
    '</nav>',
  head('상품 검색') +
    '<div class="search' +
    focus +
    '">' +
    svg('search') +
    '<input aria-label="검색창" data-testid="query" placeholder="검색어 입력" value="' +
    (focus ? '헤드폰' : '') +
    '"></div><h3>최근 검색어</h3><div class="labels"><span>블루투스</span><span>스피커</span><span>이어폰</span></div><h3>인기 검색어</h3>' +
    ['헤드폰', '무선 이어폰', '키보드', '스마트워치', '카메라']
      .map((k, i) => '<div class="rank"><b>' + (i + 1) + '</b><span class="keyword">' + k + '</span>↗</div>')
      .join('') +
    (focus
      ? '<div class="keypad">' +
        ['ㅂㅈㄷㄱㅅㅛㅕㅑㅐㅔ', 'ㅁㄴㅇㄹㅎㅗㅓㅏㅣ', '⇧ㅋㅌㅊㅍㅠㅜㅡ⌫']
          .map((l) => '<div class="keys">' + [...l].map((c) => '<i>' + c + '</i>').join('') + '</div>')
          .join('') +
        '<div class="keys"><i style="max-width:66px">123</i><i style="max-width:190px"></i><i style="max-width:66px;background:#4368ff;color:white">검색</i></div></div>'
      : ''),
  head('<div class="search">' + svg('search') + '헤드폰</div>') +
    '<div class="between" style="margin:24px 0 20px"><b>검색 결과 4</b><span class="small">추천순 ⌄</span></div>' +
    grid,
  head('상품 상세') +
    '<div class="detail">' +
    img +
    '</div><div class="dots"><span>●</span> • • •</div><div class="small">MONO SOUND</div><h2>에어 헤드폰</h2><div class="price"><em>20%</em>189,000원</div><p style="color:#eca328">★★★★★ <span class="small">4.9 (328)</span></p><div class="bottom"><div class="like">' +
    svg('heart') +
    '</div><button data-next="5" data-testid="add" class="primary' +
    focus +
    '">장바구니 담기</button></div>',
  head('장바구니', 'more') +
    '<div class="row" style="padding:8px 0 15px;border-bottom:1px solid #e4e7ef"><span class="check">✓</span> 전체 선택 (1)</div><div class="cart ' +
    (focus ? 'green' : '') +
    '">' +
    img +
    '<div><b data-testid="cart-name">에어 헤드폰</b><span class="small">네이비 / 1개</span><b>189,000원</b></div></div><div class="divider"></div><h3>결제 금액</h3><div class="total">총 상품 금액<b>189,000원</b></div><div class="total">배송비<b>무료</b></div><div class="total last">총 결제 금액<b class="active">189,000원</b></div><div class="bottom"><div class="primary" style="line-height:56px">주문하기</div></div>',
]
function render(n) {
  screen = n
  main.innerHTML =
    statusbar +
    (n === 5 && !hasItem ? head('장바구니', 'more') + '<h3>장바구니가 비어 있습니다</h3>' : pages[n])
  for (const b of main.querySelectorAll('[data-next]'))
    b.onclick = () => {
      if (b.dataset.testid === 'add') hasItem = true
      render(+b.dataset.next)
    }
  const back = main.querySelector('[data-back]')
  if (back) back.onclick = window.demoBack
  const input = main.querySelector('input')
  if (input)
    input.oninput = () => {
      if (input.value === '헤드폰' || input.value === 'headphones') render(3)
    }
}
window.demoBack = () => render(Math.max(1, screen - 1))
render(screen)
