// 화상 면접 시연: 실제 면접실과 리포트 화면을 가상 데이터로 띄우고 차례로 조작한다.
import {createRoot} from 'react-dom/client'
import {MemoryRouter,Routes,Route} from 'react-router'
import InterviewRoom from './pages/InterviewSetup'
import InterviewReport from './pages/InterviewReport'
import {resetDemo,finishReport} from './lib/videoApi'
import './index.css'

const wait=ms=>new Promise(done=>setTimeout(done,ms))
const find=s=>document.querySelector(s)
const button=text=>[...document.querySelectorAll('button')].find(b=>!b.disabled&&!b.closest('[data-cover]')&&b.textContent.trim().startsWith(text))
async function until(get){for(let n=0;n<1500;n++){const v=get();if(v)return v;await wait(8)}throw new Error('장면 로딩 지연 '+get)}

// 01. 가짜 카메라 | 실제 카메라 대신 그림을 영상으로 흘려보낸다
const art=document.createElement('canvas');art.width=960;art.height=540
const g=art.getContext('2d')
let talking=false,awake=false
const layer=(w,h,paint)=>{const c=document.createElement('canvas');c.width=w;c.height=h;paint(c.getContext('2d'));return c}
const tone=(c,x0,y0,x1,y1,...stops)=>{const l=c.createLinearGradient(x0,y0,x1,y1);stops.forEach((s,i)=>l.addColorStop(i/(stops.length-1),s));return l}
const glow=(c,x,y,r,color,clear)=>{const l=c.createRadialGradient(x,y,0,x,y,r);l.addColorStop(0,color);l.addColorStop(1,clear);return l}
// 흐릿한 방
const room=layer(960,540,c=>{
  c.fillStyle=tone(c,0,0,960,540,'#e9e6e1','#d9d4cd','#c5beb6');c.fillRect(0,0,960,540)
  c.filter='blur(13px)'
  c.fillStyle='#f8f7f3';c.fillRect(40,-20,210,330);c.fillStyle='#dfe8ee';c.fillRect(58,0,80,290);c.fillRect(152,0,80,290)
  c.fillStyle='#a88b6f';c.fillRect(700,150,270,16);c.fillRect(700,318,270,16)
  ;['#6f7f92','#b9a58c','#8c9a8a','#c9b9a5','#5f6b7c','#a9785f'].forEach((k,i)=>{c.fillStyle=k;c.fillRect(725+i*30,68+(i%3)*12,24,84-(i%3)*12)})
  c.fillStyle='#7f9177';c.beginPath();c.ellipse(765,262,40,46,0,0,7);c.fill();c.fillStyle='#d8cfc4';c.fillRect(742,286,46,34)
  c.filter='none';c.fillStyle=glow(c,160,120,560,'rgba(255,250,238,.55)','rgba(255,250,238,0)');c.fillRect(0,0,960,540)
})
// 어깨와 셔츠
const body=layer(960,540,c=>{
  c.filter='blur(.8px)'
  c.fillStyle=tone(c,230,360,730,540,'#5d6b80','#48556a','#333e50')
  c.beginPath();c.moveTo(212,560);c.bezierCurveTo(222,470,262,432,338,412);c.bezierCurveTo(390,398,414,388,424,368);c.lineTo(536,368);c.bezierCurveTo(546,388,570,398,622,412);c.bezierCurveTo(698,432,738,470,748,560);c.fill()
  c.fillStyle=tone(c,424,300,536,420,'#d9a888','#c48f70','#a97559')
  c.beginPath();c.moveTo(434,300);c.lineTo(434,372);c.bezierCurveTo(444,414,468,436,480,442);c.bezierCurveTo(492,436,516,414,526,372);c.lineTo(526,300);c.fill()
  // 둥근 목 니트와 안에 입은 흰 티
  c.lineCap='round';c.strokeStyle='#eceff2';c.lineWidth=15;c.beginPath();c.moveTo(424,374);c.bezierCurveTo(438,420,462,432,480,432);c.bezierCurveTo(498,432,522,420,536,374);c.stroke()
  c.strokeStyle='#56647b';c.lineWidth=19;c.beginPath();c.moveTo(412,378);c.bezierCurveTo(428,434,458,449,480,449);c.bezierCurveTo(502,449,532,434,548,378);c.stroke()
  c.strokeStyle='rgba(24,32,46,.30)';c.lineWidth=1.6;c.beginPath();c.moveTo(403,386);c.bezierCurveTo(422,446,456,460,480,460);c.bezierCurveTo(504,460,538,446,557,386);c.stroke()
  c.filter='blur(9px)';c.fillStyle='rgba(18,26,38,.22)';c.beginPath();c.moveTo(650,430);c.lineTo(760,560);c.lineTo(600,560);c.fill()
})
// 목에 지는 그늘
const shade=layer(960,540,c=>{c.filter='blur(9px)';c.fillStyle='rgba(112,62,40,.42)';c.beginPath();c.ellipse(482,338,46,26,0,0,7);c.fill()})
// 눈과 입을 뺀 얼굴
const face=layer(960,540,c=>{
  c.fillStyle='#d09c7d';c.beginPath();c.ellipse(390,236,13,24,-.1,0,7);c.ellipse(570,236,13,24,.1,0,7);c.fill()
  const shape=()=>{c.beginPath();c.moveTo(392,196);c.bezierCurveTo(390,120,570,120,568,196);c.bezierCurveTo(570,246,562,290,532,322);c.bezierCurveTo(512,344,496,350,480,350);c.bezierCurveTo(464,350,448,344,428,322);c.bezierCurveTo(398,290,390,246,392,196);c.closePath()}
  c.fillStyle=tone(c,392,150,572,330,'#f3cfb4','#e8bb9b','#cf9878');shape();c.fill()
  c.save();shape();c.clip()
  c.fillStyle=glow(c,430,272,42,'rgba(222,120,98,.24)','rgba(222,120,98,0)');c.fillRect(380,220,110,110)
  c.fillStyle=glow(c,532,272,42,'rgba(206,104,84,.24)','rgba(206,104,84,0)');c.fillRect(480,220,110,110)
  c.fillStyle=glow(c,448,186,64,'rgba(255,240,224,.5)','rgba(255,240,224,0)');c.fillRect(380,120,140,130)
  c.filter='blur(7px)';c.fillStyle='rgba(120,70,48,.24)';c.beginPath();c.moveTo(572,180);c.quadraticCurveTo(556,300,492,352);c.lineTo(600,352);c.fill()
  c.fillStyle='rgba(70,42,30,.34)';c.beginPath();c.ellipse(480,152,92,20,0,0,7);c.fill()
  c.restore();c.filter='none'
  // 코
  c.filter='blur(2.2px)';c.strokeStyle='rgba(150,92,66,.42)';c.lineWidth=4;c.lineCap='round';c.beginPath();c.moveTo(490,226);c.quadraticCurveTo(497,254,495,266);c.stroke()
  c.fillStyle='rgba(255,236,220,.55)';c.beginPath();c.ellipse(478,258,6,11,0,0,7);c.fill()
  c.filter='blur(1px)';c.strokeStyle='rgba(128,70,50,.62)';c.lineWidth=2.6;c.beginPath();c.moveTo(464,272);c.quadraticCurveTo(470,278,475,275);c.moveTo(485,275);c.quadraticCurveTo(490,278,496,272);c.stroke()
  // 눈썹
  c.filter='blur(1.1px)';c.fillStyle='rgba(44,32,28,.84)'
  c.beginPath();c.moveTo(416,203);c.quadraticCurveTo(436,190,461,199);c.quadraticCurveTo(437,197,416,203);c.lineWidth=4;c.strokeStyle='rgba(44,32,28,.72)';c.fill();c.stroke()
  c.beginPath();c.moveTo(544,203);c.quadraticCurveTo(524,190,499,199);c.quadraticCurveTo(523,197,544,203);c.fill();c.stroke()
})
const hair=layer(960,540,c=>{
  c.filter='blur(1px)';c.fillStyle=tone(c,380,70,580,220,'#40342f','#2b2321','#1b1615')
  c.beginPath();c.moveTo(386,226);c.bezierCurveTo(366,150,384,84,452,72);c.bezierCurveTo(520,58,590,92,582,170);c.bezierCurveTo(581,196,578,212,573,226);c.bezierCurveTo(570,200,566,178,552,162);c.bezierCurveTo(528,166,488,160,458,142);c.bezierCurveTo(440,164,408,168,398,188);c.bezierCurveTo(392,200,390,212,386,226);c.fill()
  c.lineCap='round';c.filter='blur(.7px)'
  for(let i=0;i<26;i++){c.strokeStyle=i%3?'rgba(118,98,86,.20)':'rgba(12,9,8,.32)';c.lineWidth=1.6;c.beginPath();c.moveTo(454+i*1.4,76+i*.3);c.bezierCurveTo(430+i*6,88,404+i*7,112,400+i*6.6,160-Math.abs(i-9)*1.1);c.stroke()}
  c.filter='blur(8px)';c.strokeStyle='rgba(190,164,146,.30)';c.lineWidth=10;c.beginPath();c.moveTo(412,124);c.quadraticCurveTo(446,86,506,90);c.stroke()
})
function eye(x,y,open){
  g.save();g.beginPath();g.ellipse(x,y,16.5,Math.max(.6,7.6*open),0,0,7);g.clip()
  g.fillStyle='#f6f1ec';g.fillRect(x-20,y-12,40,24)
  g.fillStyle='#3b2820';g.beginPath();g.arc(x,y-.6,7.9,0,7);g.fill();g.fillStyle='#120c0a';g.beginPath();g.arc(x,y-.6,4,0,7);g.fill()
  g.fillStyle='rgba(255,255,255,.9)';g.beginPath();g.arc(x-2.6,y-3.2,1.9,0,7);g.fill()
  g.fillStyle='rgba(60,34,24,.24)';g.fillRect(x-20,y-12,40,6.5);g.restore()
  g.strokeStyle='rgba(42,26,20,.9)';g.lineWidth=2.5;g.lineCap='round';g.beginPath();g.moveTo(x-17,y+1);g.quadraticCurveTo(x,y-10.5*open+3*(1-open),x+17,y+1);g.stroke()
  g.strokeStyle='rgba(140,88,66,.38)';g.lineWidth=1.3;g.beginPath();g.moveTo(x-15,y-7);g.quadraticCurveTo(x,y-15,x+15,y-7);g.stroke()
}
let speech=0
function draw(now){
  requestAnimationFrame(draw)
  const t=now/1000
  speech+=((talking?1:0)-speech)*.08
  const breath=Math.sin(t*1.25)*1.5,tilt=(Math.sin(t*.55)*.9+Math.sin(t*1.7)*speech*.9)*Math.PI/180,nod=Math.sin(t*2.1)*speech*2.2
  g.drawImage(room,0,0)
  g.save();g.translate(0,18);g.drawImage(body,0,breath)
  g.drawImage(shade,Math.sin(t*.55)*1.5,breath+nod*.4)
  g.translate(480,350);g.rotate(tilt);g.translate(-480,-350+breath+nod)
  g.drawImage(face,0,0)
  const phase=t%4.1,open=!awake&&phase<.16?Math.abs(phase-.08)/.08:1
  eye(440,224,open);eye(520,224,open)
  // 입은 작게만 움직인다
  const o=speech*(1.2+Math.abs(Math.sin(t*7.3)*Math.sin(t*2.6+1))*6.4),w=21-o*.5
  if(o>.8){g.fillStyle='#5b2622';g.beginPath();g.ellipse(480,305,w*.8,o,0,0,7);g.fill();g.fillStyle='rgba(246,238,230,.85)';g.beginPath();g.ellipse(480,305-o*.55,w*.56,o*.3,0,0,7);g.fill()}
  g.fillStyle='#c27a6b';g.beginPath();g.moveTo(480-w,301);g.quadraticCurveTo(471,298-o*.6,480,301-o*.6);g.quadraticCurveTo(489,298-o*.6,480+w,301);g.quadraticCurveTo(480,310-o*.7,480-w,301);g.fill()
  g.fillStyle='#cd8879';g.beginPath();g.moveTo(480-w,301);g.quadraticCurveTo(480,309+o*.9,480+w,301);g.quadraticCurveTo(480,321+o*1.25,480-w,301);g.fill()
  g.strokeStyle='rgba(112,52,44,.55)';g.lineWidth=1.5;if(o<1.4){g.beginPath();g.moveTo(480-w-3,299);g.quadraticCurveTo(480,312,480+w+3,299);g.stroke()}
  g.drawImage(hair,0,0);g.restore()
  g.fillStyle='rgba(255,246,232,.05)';g.fillRect(0,0,960,540)
  lens.drawImage(art,0,0,640,360)
}
requestAnimationFrame(draw)
// 작은 카메라 창에서 눈과 입이 깨지지 않도록 미리 부드럽게 줄여 보낸다
const small=document.createElement('canvas');small.width=640;small.height=360
const lens=small.getContext('2d');lens.imageSmoothingQuality='high'
const camera=()=>small.captureStream(30)

// 02. 가짜 장치와 소리 | 권한 창이나 실제 소리 없이 화면만 움직인다
const silent={getTracks:()=>[],getAudioTracks:()=>[],getVideoTracks:()=>[]}
const NativeStream=window.MediaStream
window.MediaStream=function(tracks){return tracks?.length?new NativeStream(tracks):silent}
Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{
  getUserMedia:async()=>({getTracks:()=>[],getAudioTracks:()=>[],getVideoTracks:()=>camera().getVideoTracks()}),
  enumerateDevices:async()=>[],
}})
document.documentElement.requestFullscreen=undefined
window.AudioContext=class{
  state='running';currentTime=0;destination={}
  resume=async()=>{};close=async()=>{this.state='closed'}
  createAnalyser=()=>({fftSize:1024,connect(){},getFloatTimeDomainData:b=>b.fill(.06)})
  createMediaStreamSource=()=>({connect(){}})
  createGain=()=>({gain:{setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){}})
  createOscillator=()=>({frequency:{setValueAtTime(){}},connect:x=>x,start(){},stop(){setTimeout(()=>this.end?.())},set onended(f){setTimeout(f)}})
}
window.Audio=class extends EventTarget{
  async play(){this.dispatchEvent(new Event('play'));this.timer=setTimeout(()=>this.dispatchEvent(new Event('ended')),globalThis.demoFast?0:2600)}
  pause(){clearTimeout(this.timer)}
}
// 답변 시간은 빨리 감기로 보여 준다
let clock=1
const every=window.setInterval.bind(window)
window.setInterval=(fn,ms,...rest)=>{
  if(ms!==1000)return every(fn,ms,...rest)
  let left=0
  return every(()=>{left+=50*clock;while(left>=1000){left-=1000;fn()}},50)
}

const pointer=document.createElement('div')
pointer.style.cssText='position:fixed;left:0;top:0;z-index:9999;pointer-events:none;opacity:0;transition:transform .72s cubic-bezier(.25,.8,.22,1),opacity .24s;filter:drop-shadow(0 2px 2px #10182840)'
pointer.innerHTML='<svg width="17" height="22" viewBox="0 0 21 27"><path d="M2 2L19 16L12 16L16 24L12 26L8 18L2 23Z" stroke="white" fill="#1d2738" stroke-width="1.6" stroke-linejoin="round"/></svg>'
document.body.append(pointer)
function moveTo(node){
  const {left,top,width,height}=node.getBoundingClientRect()
  pointer.style.transform='translate('+(left+width*.62)+'px,'+(top+height*.56)+'px)'
  pointer.style.opacity=1
}
async function press(get,before){
  moveTo(await until(get));await wait(800)
  pointer.firstChild.animate([{transform:'scale(1)'},{transform:'scale(.78)'},{transform:'scale(1)'}],{duration:280})
  await wait(120);await before?.()
  ;(await until(get)).click()
}
const fade=(nodes,to,ms)=>Promise.all(nodes.map(n=>n.animate([{opacity:getComputedStyle(n).opacity},{opacity:to}],{duration:ms,easing:'ease-in-out',fill:'forwards'}).finished))

const stage=document.getElementById('root'),root=createRoot(stage)
let cycle=0
function glide(to){
  const from=scrollY,distance=to-from
  if(distance<8)return
  const ms=Math.max(1500,distance*3.6)
  return new Promise(done=>{let s;requestAnimationFrame(function step(now){s??=now;const k=Math.min(1,(now-s)/ms);window.scrollTo({top:from+distance*(k-Math.sin(2*Math.PI*k)/(2*Math.PI)),behavior:'instant'});k<1?requestAnimationFrame(step):done()})})
}
const number=()=>find('main+section span')?.textContent.match(/Q (\d)/)?.[1]
function mount(path){root.render(<MemoryRouter key={++cycle} initialEntries={[path]}><Routes>
  <Route path="/app/interview/session" element={<InterviewRoom/>}/>
  <Route path="/app/interview/report" element={<InterviewReport/>}/>
</Routes></MemoryRouter>)}

const show=name=>{document.documentElement.dataset.view=name;parent.postMessage('view:'+name,'*')}
const closeList=()=>find('[aria-controls="video-interview-sidebar"][aria-expanded="true"]')?.click()
// 실제로는 아직 비어 있는 답변 영상 자리에 카메라 그림을 넣는다
const fillVideo=()=>{find('[aria-label="면접 답변 영상 자리"]').style.background='center/cover url('+art.toDataURL('image/png')+')'}

// 누른 순간의 화면을 그대로 덮어 둔다 | 다음 화면이 아래에서 준비되는 동안 빈 화면이 보이지 않는다
function hold(){
  const cover=document.createElement('div');cover.dataset.cover=''
  cover.style.cssText='position:fixed;inset:0;z-index:9990;overflow:hidden;pointer-events:none;background:#fff'
  for(const node of [...document.body.children])if(node!==pointer&&node.tagName!=='SCRIPT')cover.append(node.cloneNode(true))
  const video=cover.querySelector('video')
  if(video){const shot=document.createElement('canvas');shot.width=640;shot.height=360;shot.getContext('2d').drawImage(small,0,0);shot.className=video.className;video.replaceWith(shot)}
  document.body.append(cover)
  return cover
}
// 덮은 화면이 다음 배경으로 녹아들고, 거의 사라졌을 때 새 내용이 나타난다 | 내용끼리 겹치지 않아 잔상이 없고 빈 순간도 없다
async function swapTo(cover,content,settle){
  content.forEach(node=>node.style.opacity=0)
  const gone=fade([cover],0,300).then(()=>cover.remove())
  if(settle){await gone;await settle()}else await wait(225)
  const shown=content.map(node=>node.animate([{opacity:0},{opacity:1}],{duration:340,easing:'ease-out'}))
  content.forEach(node=>node.style.opacity='')
  await Promise.all([gone,...shown.map(a=>a.finished)])
}

async function demo(){
  resetDemo();talking=false;awake=false;clock=1;globalThis.demoFast=false
  stage.getAnimations().forEach(a=>a.cancel());stage.style.opacity=0
  // 03. 목록 화면에서 질문 세트를 고르고 시작한다
  globalThis.demoStart=true;show('start');mount('/app/interview/report')
  await until(()=>find('#video-interview-sidebar li'))
  const begin=await until(()=>button('화상 면접 시작'))
  const pos=begin.getBoundingClientRect()
  pointer.style.transform='translate('+(pos.right+80)+'px,'+(pos.top-90)+'px)'
  window.scrollTo(0,0);parent.postMessage('ready','*')
  await wait(120);stage.style.opacity='';await fade([stage],1,420)
  await wait(900)
  await press(()=>button('화상 면접 시작'));await wait(900)
  await press(()=>find('[data-set="2"]'));await wait(800)
  let cover
  await press(()=>button('면접 시작'),()=>{pointer.style.opacity=0;cover=hold()})
  // 04. 기기 확인은 보이지 않는 동안 끝내고 바로 첫 질문을 듣는다
  globalThis.demoStart=false
  ;(await until(()=>find('[aria-label="스피커 테스트"]'))).click()
  ;(await until(()=>button('면접 시작'))).click()
  await until(()=>number()==='1');await wait(50)
  // 화면 폭은 배경만 보이는 순간에 바꾼다 | 크기가 바뀌는 모습이 보이지 않는다
  await swapTo(cover,[...find('main+section').parentElement.children],()=>{show('room');return wait(40)})
  await until(()=>button('답변하기'));await wait(400)
  await press(()=>button('답변하기'))
  talking=true;clock=12;await wait(450);pointer.style.opacity=0
  await wait(2700)
  // 05. 다음 질문으로 넘긴다 | 지금 화면을 복제해 위에 덮고, 누르기 전에 그 아래에서 가운데 질문을 미리 건너뛴다
  const room=[find('main'),find('main+section')],live=text=>[...room[1].querySelectorAll('button')].find(b=>!b.disabled&&b.textContent.trim().startsWith(text))
  const time=()=>room[1].querySelector('[role="status"]')?.textContent??''
  const [orb,card]=room.map(node=>{
    const r=node.getBoundingClientRect(),copy=node.cloneNode(true)
    Object.assign(copy.style,{position:'fixed',left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px',margin:0,padding:getComputedStyle(node).padding,zIndex:20})
    return copy
  })
  room[0].parentElement.append(orb,card);room.forEach(node=>node.style.opacity=0)
  const shown=card.querySelector('[role="status"]').lastElementChild
  let sec=Number(shown.textContent.split(':')[1])
  const ticking=every(()=>{sec=Math.min(59,sec+1);shown.textContent='0:'+String(sec).padStart(2,'0')},90)
  const skipped=(async()=>{
    globalThis.demoFast=true;clock=1;live('다음 질문').click()
    for(let n=2;n<5;n++){
      ;(await until(()=>number()===String(n)&&live('답변하기'))).click()
      ;(await until(()=>live('다음 질문'))).click()
    }
    // 마지막 질문은 이미 1분 넘게 답하고 있는 상태로 나타난다
    ;(await until(()=>number()==='5'&&live('답변하기'))).click()
    clock=200;await until(()=>/1:\d\d/.test(time()))
    clock=40;await until(()=>/1:1[2-9]/.test(time()))
    clock=0;globalThis.demoFast=false
  })()
  await press(()=>[...card.querySelectorAll('button')].at(-1),()=>skipped)
  clearInterval(ticking);pointer.style.opacity=0
  // 원과 카드는 그대로 두고 카드 안의 글만 바꾼다
  const words=[...room[1].children]
  await fade([...card.children],0,200)
  words.forEach(node=>node.style.opacity=0);room.forEach(node=>node.style.opacity='')
  orb.remove();card.remove();clock=1
  const arrived=fade(words,1,320);words.forEach(node=>node.style.opacity='');await arrived
  await wait(2600)
  await press(()=>button('면접 마치기'),()=>{talking=false;clock=0;pointer.style.opacity=0;cover=hold()})
  // 06. 분석 중 화면 | 제목은 그대로 두고 분석 카드만 리포트로 바뀐다
  await until(()=>find('#video-interview-sidebar'))
  show('report');awake=true // 정지 화면이 눈 감은 순간으로 찍히지 않게 한다
  closeList()
  const loading=await until(()=>find('main [role="status"]'));await wait(50)
  await swapTo(cover,[find('#video-interview-sidebar+main')]);await wait(1900)
  await fade([loading],0,280)
  finishReport();await until(()=>find('#delivery-title'))
  fillVideo()
  await wait(5000)
  // 07. 첫 번째 질문의 답변 평가까지 내려가 읽을 시간을 준다
  const answer=find('[aria-labelledby="answer-title"]')
  await glide(Math.min(document.documentElement.scrollHeight-innerHeight,answer.getBoundingClientRect().top+scrollY-24))
  await wait(1700)
  await glide(document.documentElement.scrollHeight-innerHeight)
  // 08. 다른 질문을 하나 눌러 본다 | 칸 높이를 고정해 글 길이가 달라도 화면이 튀지 않게 한다
  const detail=find('#answer-evaluation-detail'),other=()=>find('[aria-label="면접 질문 선택"] li:nth-child(4) button')
  detail.style.minHeight=detail.offsetHeight+'px'
  const top=other().getBoundingClientRect().top
  if(top<16)await glide(Math.max(0,scrollY+top-80))
  await press(other)
  // 제목과 칸은 그대로 두고 글만 그 자리에서 새로 나타난다
  detail.querySelectorAll('p').forEach(p=>p.animate([{opacity:0},{opacity:1}],{duration:300,easing:'ease-out'}))
  await wait(800);pointer.style.opacity=0
  await glide(document.documentElement.scrollHeight-innerHeight)
  await wait(3600)
}
let playing=false
window.addEventListener('message',async e=>{
  if(e.source!==parent||e.data!=='play'||playing)return
  playing=true
  try{await demo()}catch(error){console.error(error);parent.postMessage('error:'+error.message,'*')}finally{playing=false;parent.postMessage('finished','*')}
})
// 움직임 줄이기 | 시연하지 않고 완성된 리포트만 보여 준다
async function still(){
  finishReport();awake=true;show('report');mount('/app/interview/report')
  await until(()=>find('#delivery-title'));closeList();fillVideo()
}
if(matchMedia('(prefers-reduced-motion: reduce)').matches)window.addEventListener('load',()=>setTimeout(still))
