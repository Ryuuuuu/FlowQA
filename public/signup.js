const el = (id) => document.getElementById(id)
const statusText = (message) => {
  el('status').textContent = message
}
let expiresAt = 0,
  online = true,
  pending = false,
  accounts = 0
const draft = sessionStorage.getItem('signup.email')
if (draft !== null) {
  el('email').value = draft
  sessionStorage.removeItem('signup.email')
  statusText('저장된 이메일을 복원했어요')
  if (!el('password').value && !el('code').value) el('hint').textContent = '비밀번호와 인증번호가 비어 있어요'
}
el('issue').onclick = () => {
  expiresAt = Date.now() + 180000
  statusText('연습용 인증번호는 123456입니다')
}
el('expire').onclick = () => {
  expiresAt = Date.now() - 1
  statusText('발급 후 3분 경과')
}
el('network').onclick = () => {
  online = !online
  el('network').textContent = online ? '연결 끊기' : '연결 복구'
}
el('reopen').onclick = () => {
  sessionStorage.setItem('signup.email', el('email').value)
  location.reload()
}
el('submit').onclick = () => {
  if (pending || accounts) {
    el('hint').textContent = '중복 요청 차단'
    return
  }
  const email = el('email').value.trim()
  const password = el('password').value
  el('hint').textContent = ''
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return statusText('이메일 형식을 확인해 주세요')
  if (email.toLowerCase() === 'used@example.com') return statusText('이미 가입된 이메일입니다')
  if (password.length < 8 || !/[0-9]/.test(password) || !/[a-z]/i.test(password))
    return statusText('비밀번호 정책을 확인해 주세요')
  if (!el('agreed').checked) return statusText('필수 약관에 동의해 주세요')
  if (!expiresAt || el('code').value !== '123456') return statusText('인증번호를 확인해 주세요')
  if (Date.now() >= expiresAt) return statusText('인증번호가 만료됐습니다')
  if (!online) return statusText('연결을 확인하고 다시 시도해 주세요')
  pending = true
  statusText('가입 요청을 처리하고 있습니다')
  setTimeout(() => {
    accounts++
    pending = false
    statusText('가입 완료')
    el('count').textContent = '생성된 계정 ' + accounts + '건'
  }, 950)
}
window.demoBack = () => location.reload()
