// 랜딩 '화상 면접' 데모를 public/landing-demo/video.html 한 파일로 만든다.
// 화상 면접 화면이나 예시 데이터가 바뀌면 web에서 다시 실행한다: node landing-demo/video/build.mjs
import {createRequire} from 'node:module'
import {readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
const req=createRequire(resolve('package.json'))
const {build}=await import(req.resolve('vite'))
const tw=(await import(req.resolve('@tailwindcss/vite'))).default
const read=n=>readFileSync(new URL(n,import.meta.url),'utf8')
const entry=resolve('src/preview-entry.jsx'),mocks=resolve('src/preview-records.js')
const swap=(code,a,b)=>{if(!code.includes(a))throw new Error('실제 화면 코드가 바뀌었습니다: '+a);return code.replace(a,b)}
const built=await build({configFile:false,logLevel:'error',define:{'process.env.NODE_ENV':'"production"'},envDir:false,publicDir:false,plugins:[{
 name:'video-preview',enforce:'pre',
 resolveId(id){if(id===entry||id===mocks)return id
  if(/\/lib\/(api|videoApi|pendingVideoClose|answerRecorder|questionApi)$/.test(id)||id==='./videoApi'||id==='./api')return mocks},
 load(id){if(id===entry)return read('scene.jsx');if(id===mocks)return read('records.js')},
 transform(code,id){
  // 시연은 기기 확인을 건너뛰므로 버튼 이름도 맞춘다
  if(id.endsWith('/InterviewPreparation.tsx'))return swap(code,"'기기 확인'","'면접 시작'")
  if(!id.endsWith('/pages/InterviewReport.tsx'))return
  code=swap(code,'LIST_REFRESH_MS = 10_000','LIST_REFRESH_MS = 200')
  // 시작 장면에서는 지난 기록을 고르지 않은 상태로 둔다
  code=swap(code,"const session = items.find(item => item.id === activeId) ?? items[0]","const session = (globalThis as { demoStart?: boolean }).demoStart ? undefined : items.find(item => item.id === activeId) ?? items[0]")
  // 시선과 말버릇도 말 속도 그래프(3초)와 같은 호흡으로 채운다
  code=swap(code,'{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }','{ duration: 2.8, ease: [0.35, 0, 0.35, 1] }')
  code=swap(code,'{ duration: reduceMotion ? 0 : 1.2, delay: reduceMotion ? 0 : index * 0.08, ease: [0.22, 1, 0.36, 1] }','{ duration: 2.8, ease: [0.35, 0, 0.35, 1] }')
  return code
 }
},tw()],build:{write:false,assetsInlineLimit:1e6,lib:{entry,formats:['iife'],name:'Demo'},rolldownOptions:{output:{codeSplitting:false}}}})
const {output}=Array.isArray(built)?built[0]:built
const css=output.find(x=>x.fileName.endsWith('.css')).source,js=output.find(x=>x.type==='chunk').code.replaceAll('</script','<\\/script')
const fonts=readFileSync('index.html','utf8').split('\n').filter(l=>l.includes('rel="stylesheet"')&&/fonts\.googleapis|cdn\.jsdelivr/.test(l)).join('\n')
const demoCSS=`
html,body{background:#fff}html{scrollbar-width:none}::-webkit-scrollbar{display:none}
main:has(+section[aria-live]){padding-bottom:132px!important}
@media(max-width:899px){main:has(+section[aria-live]){padding-bottom:28px!important}}
html[data-view="report"] header:has(nav){display:none!important}
html[data-view="report"] .app-panel{margin-top:0!important;border-top-width:0;border-radius:0}
html[data-view="report"] :is([aria-controls="video-interview-sidebar"],#video-interview-sidebar){visibility:hidden;transition:none!important}
html[data-view="report"] #video-interview-sidebar+main{transition:none!important;padding:26px 48px 40px!important}
html[data-view="report"] main header{padding-block:0 18px}
html[data-view="report"] main header>div:first-child{display:none}
html[data-view="report"] main header h1{font-size:28px}
html[data-view="report"] main section.mt-10{margin-top:32px}
html[data-view="report"] main :is([aria-label="종합 평가"],[aria-labelledby="delivery-title"],[aria-labelledby="answer-title"]){animation:demo-in .6s ease-out backwards}
@keyframes demo-in{from{opacity:0}}
html[data-view="report"] main :is([aria-label="면접 질문 선택"] button){font-size:12px}
html[data-view="report"] main p{text-wrap:pretty}
@media(min-width:900px){html[data-view="report"] main .xl\\:grid-cols-3{grid-template-columns:repeat(3,minmax(0,1fr))}}
`
const csp=`default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline' https://fonts.googleapis.com https://cdn.jsdelivr.net; img-src data:; media-src blob: mediastream:; font-src data: https://fonts.gstatic.com https://cdn.jsdelivr.net`
const page=`<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="robots" content="noindex"><meta name="referrer" content="no-referrer"><meta http-equiv="Content-Security-Policy" content="${csp}">${fonts}<style>${css}${demoCSS}</style><body><div id="root"></div><script>${js}</script></body></html>`
writeFileSync(resolve('public/landing-demo/video.html'),page)
