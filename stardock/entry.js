const setup = location.hash === '#setup'
const links = [...document.querySelectorAll('.links a')]
const statusLine = document.querySelector('#connection')
if (setup) {
  statusLine.textContent = '正在连接站长注册页…'
  links.forEach((a, i) => {
    a.hash = 'setup'
    a.textContent = '注册入口' + ['一', '二'][i]
  })
}
// Only navigate to a fixed site whose icon loaded over HTTPS. Never forward arbitrary URL input.
function probe(link) {
  return new Promise((resolve, reject) => {
    const icon = new Image()
    const timer = setTimeout(reject, 4300)
    icon.onload = () => { clearTimeout(timer); resolve(link.href) }
    icon.onerror = () => { clearTimeout(timer); reject() }
    icon.referrerPolicy = 'no-referrer'
    icon.src = new URL('/mark.svg', link.href)
  })
}
let leaving = false
document.addEventListener('click', e => { if (e.target.closest('a')) leaving = true })
// Keep the same host for repeat visits so a responsive backup doesn't displace an active session.
try { if (localStorage.getItem('stardockPreferred') === links[1].origin) links.reverse() } catch {}
const first = probe(links[0])
const second = probe(links[1])
second.catch(() => {})
const delay = new Promise((_, reject) => setTimeout(reject, 900))
Promise.race([first, delay]).catch(() => Promise.any([first, second])).then(url => {
  try { localStorage.setItem('stardockPreferred', new URL(url).origin) } catch {}
  if (!leaving) location.replace(url)
}, () => {
  if (leaving) return
  if (setup) {
    statusLine.textContent = '暂时无法连接站长注册页。请换个网络后重试，免登录体验无法创建账号。'
  } else location.replace('experience.html#unavailable')
})
