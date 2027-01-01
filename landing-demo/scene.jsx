// 랜딩 '텍스트 면접' 데모: 실제 서비스 화면을 예시 데이터로 띄우고, 질문 받기부터 피드백까지 자동으로 시연한다.
import {createRoot} from 'react-dom/client'
import {MemoryRouter,Routes,Route} from 'react-router'
import AnswerList, {AnswerHome} from './pages/AnswerList'
import TextAnswer from './pages/TextAnswer'
import {attempts,resetPractice} from './lib/questionApi'
import './index.css'

const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
const root=createRoot(document.getElementById('root'))
let cycle=0
function mount(){
  root.render(<MemoryRouter key={cycle} initialEntries={[reduced?'/app/answer/1':'/app/answer']}><Routes>
    <Route path="/app/answer" element={<AnswerList/>}><Route index element={<AnswerHome/>}/><Route path=":id" element={<TextAnswer/>}/></Route>
  </Routes></MemoryRouter>)
}
mount()

const wait=ms=>new Promise(done=>setTimeout(done,ms*.9))
const find=selector=>document.querySelector(selector)
async function ready(selector) {
  for (let n = 0; n < 100; n++) {
    const node = find(selector)
    if (node && !node.disabled && node.getBoundingClientRect().width) return node
    await wait(50)
  }
  throw new Error('장면 로딩 지연 ' + selector)
}

const pointer = document.createElement('div')
pointer.style.cssText = 'position:fixed;left:0;top:0;z-index:9999;pointer-events:none;opacity:0;transition:transform .72s cubic-bezier(.25,.8,.22,1),opacity .24s;filter:drop-shadow(0 2px 2px #10182840)'
pointer.innerHTML = '<svg width="17" height="22" viewBox="0 0 21 27"><path d="M2 2L19 16L12 16L16 24L12 26L8 18L2 23Z" stroke="white" fill="#1d2738" stroke-width="1.6" stroke-linejoin="round"/></svg>'
document.body.append(pointer)
async function press(selector, before) {
  const target = await ready(selector)
  const { left, top, width, height } = target.getBoundingClientRect()
  pointer.style.transform = 'translate(' + (left + width * .67) + 'px,' + (top + height * .56) + 'px)'
  pointer.style.opacity = 1
  await wait(830)
  pointer.firstChild.animate([{transform:'scale(1)'},{transform:'scale(.78)'},{transform:'scale(1)'}],{duration:300})
  before?.()
  target.click()
  await wait(160)
}
// 피드백을 위에서 아래까지 일정한 호흡으로 한 번에 훑는다.
function glide(distance) {
  const from = window.scrollY, duration = Math.max(3200, distance * 14)
  return new Promise(done => {
    let start
    requestAnimationFrame(function step(now) {
      start ??= now
      const t = Math.min(1, (now - start) / duration)
      window.scrollTo({ top: from + distance * (t - Math.sin(2 * Math.PI * t) / (2 * Math.PI)), behavior: 'instant' })
      t < 1 ? requestAnimationFrame(step) : done()
    })
  })
}
// 누른 순간의 화면을 덮어 두고 아래에서 답변 화면을 준비한다 | 준비 과정이 보이지 않게 한다.
let cover
function holdPopup() {
  cover = document.createElement('div')
  cover.style.cssText = 'position:fixed;inset:0;z-index:9990;pointer-events:none'
  for (const node of [...document.body.children]) if (node !== pointer && node.tagName !== 'SCRIPT') cover.append(node.cloneNode(true))
  document.body.append(cover)
}
// 질문 창이 꺼진 뒤 답변 내용이 켜진다 | 확대나 이동 없이 배경은 그대로 둔다.
async function revealAnswer() {
  const frame = () => new Promise(requestAnimationFrame)
  while (!find('#answer-panel h1') || find('body>[data-theme] [role="dialog"]')) await frame()
  find('[aria-controls="answer-sidebar"][aria-expanded="true"]')?.click()
  const content = find('#answer-panel').parentElement
  content.style.opacity = 0
  await frame(); await frame()
  pointer.style.opacity = 0
  await cover.animate([{opacity:1},{opacity:0}], {duration:260,easing:'ease-out',fill:'forwards'}).finished
  cover.remove()
  content.style.opacity = ''
  await content.animate([{opacity:0},{opacity:1}], {duration:320,easing:'ease-out'}).finished
}
async function textDemo() {
  await wait(120)
  const get = '[data-tour="new-question"]'
  const first = await ready(get)
  const pos = first.getBoundingClientRect()
  pointer.style.transform = 'translate(' + (pos.right + 70) + 'px,' + (pos.y - 85) + 'px)'
  parent.postMessage('ready', '*')
  await wait(1700)
  await press(get)
  await wait(1250)
  await press('[data-tag="문제 해결"]')
  await wait(1250)
  await press(get)
  pointer.style.opacity = 0
  await ready('[data-tour="answer-now"]')
  await wait(2450)
  await press('[data-tour="answer-now"]', holdPopup)
  await revealAnswer()
  const input = await ready('textarea')
  pointer.style.transform = 'translate('+(input.getBoundingClientRect().left+35)+'px,'+(input.getBoundingClientRect().top+34)+'px)'
  await wait(900)
  const value = attempts('1').at(-1).answer
  const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set
  for (let n = 1; n <= value.length; n++) {
    set.call(input, value.slice(0,n))
    input.dispatchEvent(new Event('input',{bubbles:true}))
    await wait(value[n-1]==='.' ? 330 : 41)
  }
  const send = await ready('form button[type="submit"]')
  const overflow = send.getBoundingClientRect().bottom + 22 - innerHeight
  if (overflow > 0) window.scrollBy({ top:overflow, behavior:'smooth' })
  await wait(950)
  await press('form button[type="submit"]')
  if (overflow > 0) window.scrollTo({ top:0, behavior:'smooth' })
  pointer.style.opacity = 0
  await ready('#answer-feedback-title')
  // 글자가 모두 나오고 점수가 채워진 뒤에 훑기 시작한다.
  for (let n = 0; n < 300 && !find('[role="meter"]'); n++) await wait(50)
  await wait(2200)
  const bottom = find('#answer-feedback-title').parentElement.getBoundingClientRect().bottom
  // 작은 화면처럼 다 담기지 않을 때만 훑는다.
  if (bottom > innerHeight - 8) await glide(bottom - innerHeight + 24)
  await wait(2300)
}

let playing = false
window.addEventListener('message', async event => {
  if (event.source !== parent || event.data !== 'play' || playing) return
  playing = true
  if (cycle++) {
    resetPractice()
    window.scrollTo(0,0)
    mount()
  }
  try { await textDemo() }
  finally {
    playing = false
    parent.postMessage('finished', '*')
  }
})
