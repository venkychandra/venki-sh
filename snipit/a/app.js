'use strict'
// This adapter is present only in the static web build. No network media
// source is attached until the first play gesture.
const webPlayer = (() => {
  const video = document.querySelector('#film')
  const container = document.querySelector('#player')
  const plate = document.querySelector('#target')
  const manifest = '../stream-v2/index.m3u8?v=47'
  let transport, stream, request = 0, wanted = false, lastPosition = 0

  // Native lazy loading often fetches the next screen during the first one.
  const product = document.querySelector('#screen img')
  function showProduct() {
    if (product.dataset.src) {
      if (product.dataset.srcset) product.srcset = product.dataset.srcset
      product.src = product.dataset.src
      delete product.dataset.src
    }
  }
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        showProduct()
        observer.disconnect()
      }
    })
    observer.observe(document.querySelector('#screen'))
  } else showProduct()

  function firstLevel() {
    if (navigator.connection?.saveData) return 0
    // Use the five actual transfers for a cold start. Cached images don't
    // describe the connection. The HLS estimator takes over after this.
    const photos = performance.getEntriesByType('resource').filter(r =>
      r.name.endsWith('.webp') && r.transferSize && r.requestStart)
    if (!photos.length) return 1
    const ms = Math.max(...photos.map(r => r.responseEnd)) - Math.min(...photos.map(r => r.requestStart))
    const mbps = photos.reduce((sum, r) => sum + r.transferSize, 0) * .008 / ms
    return mbps < 3 ? 0 : mbps < 9 ? 1 : 2
  }

  function busy(state) {
    container.setAttribute('aria-busy', String(state))
  }
  function preview(n) {
    if (transport) return
    const image = document.querySelectorAll('.slice img')[n] || document.querySelector('#screen img')
    if (image === product) showProduct()
    video.poster = image.currentSrc || image.src
  }
  function direct(mode, time) {
    transport = mode
    video.src = mode === 'native' ? manifest : video.dataset.mp4
    video.currentTime = time
  }
  function fallback() {
    if (transport === 'mp4') return
    const position = video.currentTime || lastPosition
    const resume = wanted
    if (stream) stream.destroy()
    stream = null
    direct('mp4', position)
    if (resume) video.play().catch(() => busy(false))
  }
  async function attach(ticket) {
    const native = video.canPlayType('application/vnd.apple.mpegurl')
    if (location.protocol === 'file:') return direct('mp4', video.currentTime)
    if (native && (navigator.vendor === 'Apple Computer, Inc.' || !window.MediaSource)) {
      return direct('native', video.currentTime)
    }

    try {
      const {default: Hls} = await import('../hls.light.min.js')
      if (ticket !== request) return
      if (Hls.isSupported()) {
        const time = video.currentTime
        stream = new Hls({
          startPosition: time, capLevelToPlayerSize: true,
          maxBufferLength: 8, maxMaxBufferLength: 14, backBufferLength: 10,
          lowLatencyMode: false, startLevel: firstLevel()
        })
        transport = 'hls'
        stream.on(Hls.Events.ERROR, (_, error) => {
          if (error.fatal) fallback()
        })
        stream.attachMedia(video)
        stream.loadSource(manifest)
        video.currentTime = time
        return
      }
    } catch (e) {
      if (ticket !== request) return
      if (stream) stream.destroy()
      stream = null
    }
    direct(native ? 'native' : 'mp4', lastPosition)
  }

  async function play() {
    const ticket = ++request
    lastPosition = video.currentTime
    wanted = true
    if (!transport) {
      preview(cuts.findLastIndex(t => t <= lastPosition))
      busy(true)
      await attach(ticket)
      if (ticket !== request) throw new DOMException('Cancelled', 'AbortError')
    }
    stream?.resumeBuffering()
    try {
      return await video.play()
    } catch (e) {
      if (ticket === request && e.name !== 'AbortError') busy(false)
      throw e
    }
  }
  function pause() {
    request++
    wanted = false
    stream?.pauseBuffering()
    video.pause()
    busy(false)
  }

  video.addEventListener('error', () => {
    if (transport === 'native') fallback()
    else busy(false)
  })
  video.addEventListener('waiting', () => busy(wanted))
  video.addEventListener('playing', () => {
    busy(false)
    if (!plate.src) plate.src = plate.dataset.src
  })
  video.addEventListener('ended', () => { wanted = false })
  return {play, pause, preview}
})()

'use strict'
const $=s=>document.querySelector(s)
const film=$('#film'),player=$('#player'),hero=$('#stories'),demo=$('#screen'),body=document.body
const chapters=[...document.querySelectorAll('#chapters button')],samples=[...document.querySelectorAll('audio')]
const productAt=58, productDuration=38, cuts=[...chapters.map(b=>Number(b.dataset.cut)),productAt]
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
const seek=$('#seek'),words=$('#words'),canvas=$('#bridge'),ctx=canvas.getContext('2d')
const clamp=x=>Math.min(1,Math.max(0,x)),mix=(x,y,t)=>x+(y-x)*t
const smooth=x=>(x=clamp(x),x*x*(3-2*x))
const stamp=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')
const cues=[
 [0,2.35,'Ma’s voice note','Half a teaspoon of cumin, <em>kanna.</em>'],
 [2.35,4.58,'Ma’s voice note','Wait till it <em>crackles.</em>'],
 [4.58,6.65,'Ma’s voice note','Then add the onions.'],
 [6.65,9.98,'Listening on','One tap on the <em>glowing logo.</em>'],
 [10.32,13.92,'Voice note saved','She kept the recipe.<br>And the way Ma says <em>“kanna.”</em>'],
 [14,16.26,'Podcast','You know what makes a beat hit <em>harder?</em>'],
 [16.26,18.14,'Podcast','That second of <em>silence…</em>'],
 [18.14,19.63,'Podcast','…just before it comes back.'],
 [22,25.54,'Lunch with Roopak','By lunch, a joke. By five, <em>a blog.</em>'],
 [25.54,26.68,'Voice memo','Blog idea.'],
 [26.68,29.16,'Voice memo','Roopak and I have a meeting <em>every day.</em>'],
 [34,36.92,'The third kilometre','Three days at my desk. <em>Nothing.</em>'],
 [36.92,39.97,'The third kilometre','Three kilometres <em>into my run…</em>'],
 [39.97,42.05,'Voice memo','What if we stopped <em>selling features…</em>'],
 [42.05,44.1,'Voice memo','…and started <em>telling stories?</em>'],
 [44.1,45.98,'Voice memo saved','His idea, saved <em>mid-stride.</em>'],
 [46,49.3,'On the way home','A tune comes to her <em>in traffic.</em>'],
 [49.3,52.94,'Voice memo','Six seconds of humming.'],
 [55,56.85,'Saved · 0:03','Three seconds of <em>song.</em>']
]
// The last line of the lunch memo and the rider's command are already in the picture.
const originals=[
 ['Ma’s voice note','Half a teaspoon of cumin, kanna. Wait till it crackles. Then add the onions.'],
 ['Podcast','You know what makes a beat hit harder? That second of silence, just before it comes back.'],
 ['Voice memo','Blog idea. Roopak and I have a meeting every day. Neither of us has ever put it on the calendar.'],
 ['Voice memo','What if we stopped selling features and started telling stories?'],
 ['Voice memo','The original six-second melody.']
]
const positions=[[0,33],[.44,96],[1.12,59],[2.02,28],[2.48,89],[3.44,55],[4.58,59],[5.28,54],[6.76,50],[7.52,53],[9.32,50],[14,66],[15.65,79],[16.2,50],[19.44,50],[22,43],[23.75,52],[25.5,32],[27.7,50],[34,80],[36,90],[37,57],[37.8,66],[38.7,76],[40,79],[43.55,50],[46,72],[48.74,64],[50.1,79],[51.32,50],[55,70]]
let act='cover',index=0,raf,idle,playingSample=null,wasPlaying=false,activeCue,exp=false,bridging=false
function icon(id,name,title){
 const el=$(id)
 el.querySelector('use').setAttribute('href','#'+name)
 el.setAttribute('aria-label',title);el.title=title
}
function controls(){
 icon('#toggle',film.ended?'replay':film.paused?'play':'pause',film.ended?'Replay':film.paused?'Play':'Pause')
 icon('#volume',film.muted?'mute':'on',film.muted?'Sound on':'Mute')
}
function wake(){
 clearTimeout(idle);player.classList.remove('quiet')
 if(!film.paused&&(exp||act==='product'))idle=setTimeout(()=>player.classList.add('quiet'),2100)
}
function position(){
 const box=(act==='product'?demo:hero).getBoundingClientRect()
 Object.assign(player.style,{top:(box.top+scrollY)+'px',left:box.left+'px',width:box.width+'px',height:box.height+'px'})
}
function expand(on){
 exp=on;player.classList.toggle('wide',exp);body.classList.toggle('expanded',exp)
 icon('#expand',on?'close':'full',on?'Return to page':'Expand the film')
 if(!on)position()
 if(film.paused)sync()
 wake()
}
function resetChapters(){
 for(const [i,el] of chapters.entries()){
  el.style.removeProperty('--pos')
  if(i)el.removeAttribute('aria-current');else el.setAttribute('aria-current','true')
 }
}
function view(next){
 act=next
 const product=act==='product',stories=act==='stories'
 body.classList.toggle('playing-product',product)
 body.classList.toggle('watching',stories)
 if(!stories){
  resetChapters();film.style.removeProperty('height');film.style.removeProperty('top')
 }
 player.hidden=act==='cover';player.classList.toggle('in-demo',product)
 seek.max=product?productDuration:productAt
 seek.setAttribute('aria-label',product?'Seek through the product film':'Seek through stories')
 $('#total').textContent=stamp(+seek.max)
 position();wake()
}
function goTo(node,animate=false){
 node.scrollIntoView({behavior:animate&&!reduce.matches?'smooth':'instant',block:'start'})
}
function markup(cue){
 if(cue===activeCue)return
 activeCue=cue
 words.innerHTML=cue?'<span>'+cue[0]+'</span><strong>'+cue[1]+'</strong>':''
}
const mobileOnly=[

 [19.54,21.92,'Voice command','“Hey Snip” · beep · <em>“Save”</em>'],
 [29.37,33.98,'From voice memo to draft','<em>Lunch with Roopak</em>'],
 [53,55,'Trim','Keep the last three seconds.']
].map(([start,end,role,line])=>({start,end,copy:[role,line]}))
const timed=cues.map(([start,end,role,line])=>({start,end,copy:[role,line]}))
function sync(){
 const t=film.currentTime
 if(act==='cover')return
 if(t>=productAt&&act==='stories'){
  if(exp)expand(false)
  view('product');goTo($('#product'));position()
  if(hero.contains(document.activeElement)&&document.activeElement.matches(':focus-visible'))$('#toggle').focus({preventScroll:true})
 }
 const product=act==='product',at=Math.max(0,t-(product?productAt:0))
 seek.value=at
 seek.style.setProperty('--played',100*clamp(at/+seek.max)+'%')
 seek.setAttribute('aria-valuetext',stamp(at)+' of '+$('#total').textContent)
 $('#time').textContent=stamp(at)
 if(!product){
  index=Math.min(chapters.length-1,cuts.findLastIndex(n=>n<=t))
  chapters.forEach((b,j)=>{
   if(index===j)b.setAttribute('aria-current','true')
   else b.removeAttribute('aria-current')
   b.style.setProperty('--pos',clamp((t-cuts[j])/(cuts[j+1]-cuts[j])))
  })
  film.style.setProperty('--lens',positions.findLast(([a])=>a<=t)[1]+'%')
  // Pull back as the swallows enter, holding the mobile frame on his eyes first.
  if(t>=40&&t<46&&!exp&&!playingSample&&compact.matches){
   const pull=reduce.matches?1:smooth((t-40.58)/1.56)
   const height=Math.min(innerWidth,hero.clientHeight*(innerHeight<=700 ? .4 : .44))
   const box=mix(height,Math.min(height,innerWidth*9/16),pull)
   film.style.height=box+'px'
   film.style.top=(hero.clientHeight*.14+(height-box)/2)+'px'
  }else if(film.style.height){
   film.style.removeProperty('height');film.style.removeProperty('top')
  }
  film.classList.toggle('uncut',t>=19.42&&t<22||t>=27.7&&t<34||t>=43.58&&t<46||t>=53&&t<55)
  if(!playingSample){
   const inRange=c=>c.start<=t&&t<c.end
   const extra=!exp&&matchMedia('(orientation:portrait) and (max-width:900px)').matches
   markup((timed.find(inRange)||(extra&&mobileOnly.find(inRange)))?.copy)
  }
 }
 branding(t)
 const sub=product&&(at>=4.13&&at<6.42?'You know what makes a beat hit harder?':at>=8.11&&at<9.59?'…just before it comes back.':at>=15.85&&at<19.2?'That second of silence, just before it comes back.':'')
 if($('#sub').textContent!==(sub||''))$('#sub').innerHTML=sub?'<span>'+sub+'</span>':''
 if(!film.paused&&!reduce.matches&&t>=productAt-1.65&&t<productAt+.16&&!playingSample&&(act==='stories'||bridging))transition(t-productAt)
 else bridgeOff()
}
function refresh(){
 cancelAnimationFrame(raf);sync()
 if(!film.paused)raf=requestAnimationFrame(refresh)
}
function play(){
 if(film.ended)film.currentTime=act==='product'?productAt:0
 webPlayer.play().then(()=>{wake();refresh()}).catch(e=>{if(e.name!=='AbortError')controls()})
}
function stopSample(resume=false){
 if(!playingSample)return
 playingSample.pause();playingSample=null;body.classList.remove('sample')
 $('#original span').textContent='Hear original'
 icon('#original','wave','Hear original')
 sync()
 if(resume&&wasPlaying)play()
}
function toggle(){
 if(playingSample)stopSample()
 if(film.paused)play();else webPlayer.pause()
}
function start(n){
 if(n<chapters.length){
  if(act==='stories')sweep()
  else {openPortrait(n);feature(-1)}
 }

 stopSample();bridgeOff();clearSplice()
 if(exp)expand(false)
 const product=n===chapters.length
 view(product?'product':'stories')
 goTo(product?$('#product'):hero)
 film.currentTime=cuts[n];sync();play()
 if(keyboard)$('#toggle').focus({preventScroll:true})
}
function home(focus=false){
 stopSample();webPlayer.pause();bridgeOff();if(exp)expand(false)
 clearSplice();view('cover');markup(null)
 if(focus)$('#start').focus({preventScroll:true})
}
function listen(){
 if(playingSample)return stopSample(true)
 wasPlaying=!film.paused;webPlayer.pause()
 body.classList.add("sample");playingSample=samples[index];playingSample.currentTime=0
 markup(originals[index]);bridgeOff();branding(film.currentTime)
 $('#original span').textContent='Back to film'
 icon('#original','pause','Stop sample and return to film')
 playingSample.play().catch(()=>stopSample(true))
}
samples.forEach(s=>s.onended=()=>stopSample(true))
$('#original').onclick=listen
$('#screen img').onclick=()=>start(chapters.length)
$('#start').onclick=()=>start(0)
$('#watch').onclick=()=>start(chapters.length)
chapters.forEach((b,i)=>b.onclick=()=>start(i))
$('#toggle').onclick=toggle
film.onclick=()=>{if(player.classList.contains('quiet'))wake();else toggle()}
$('#dismiss').onclick=()=>home(true)
$('#volume').onclick=()=>{film.muted=!film.muted;controls()}
$('#expand').onclick=()=>expand(!exp)
$('#collapse').onclick=()=>expand(false)
seek.oninput=()=>{
 clearSplice()
 stopSample()
 film.currentTime=(act==='product'?productAt:0)+Math.min(+seek.value,act==='product'?productDuration:productAt-.01)
 sync()
}
film.onplay=film.onpause=()=>{controls();wake();refresh()}
film.onended=()=>{
 controls();wake();sync()
 if(act==='product'&&!document.hidden&&!dialog.open)openLesson(true)
}
film.onseeked=film.onloadedmetadata=sync
player.onpointermove=player.onfocusin=wake
player.ontouchstart=()=>{if(!player.classList.contains('quiet'))wake()}
player.onkeydown=wake
const dialog=$('#info')
function info(){stopSample();webPlayer.pause();dialog.showModal()}
$('#privacy').onclick=info
$('#info>button').onclick=()=>dialog.close()
dialog.onclick=e=>{const b=dialog.getBoundingClientRect()
 if(e.target===dialog&&(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom))dialog.close()}
let keyboard=false
document.addEventListener('pointerdown',()=>keyboard=false)
document.addEventListener('keydown',e=>{
 keyboard=true
 if(dialog.open||$('#inside').open||$('#lesson').open||act==='cover')return
 if(e.key==='Escape'){
  if(playingSample)stopSample(true)
  else if(exp)expand(false)
  else if(act==='stories')home(true)
  else webPlayer.pause()
 }
 if(e.code==='Space'&&!e.target.closest('button,input,a')){e.preventDefault();toggle()}
})
document.addEventListener('visibilitychange',()=>{if(document.hidden){stopSample();webPlayer.pause()}})
window.addEventListener('resize',()=>{position();if(film.paused)sync()})
new ResizeObserver(position).observe(demo)
window.addEventListener('scroll',()=>{
 if(exp||act==='cover'||bridging)return
 const r=(act==='stories'?hero:demo).getBoundingClientRect()
 if(r.bottom<r.height*.23||r.top>innerHeight-r.height*.23){stopSample();webPlayer.pause()}
},{passive:true})
function navigate(hash){
 if($('#lesson').open)$('#lesson').close()
 const n=['#ma','#ride','#lunch','#run','#tune'].indexOf(hash)
 home()
 if(n>=0){view('stories');goTo(hero);film.currentTime=cuts[n];webPlayer.preview(n);sync();return}
 if(hash==='#privacy'||hash==='#how'){info();return}
 goTo(hash==='#product'||hash==='#download'?$('#product'):hero,true)
}
document.querySelectorAll('a[href^="#"]').forEach(link=>link.onclick=e=>{
 e.preventDefault();history.pushState(null,'',link.hash);navigate(link.hash)
})
window.onpopstate=()=>navigate(location.hash)
const peaks=[0.0545, 0.05, 0.0523, 0.0597, 0.06, 0.1645, 0.7596, 0.989, 0.9871, 0.9948, 0.9897, 0.9895, 0.9894, 0.9901, 0.9962, 1.0, 0.9124, 0.4979, 0.0695, 0.6385, 0.8764, 0.8779, 0.8779, 0.8837, 0.8704, 0.8739, 0.8743, 0.6166, 0.2056, 0.043, 0.0716, 0.5947, 0.8089, 0.8115, 0.8093, 0.8088, 0.8084, 0.8086, 0.8094, 0.81, 0.8102, 0.8059, 0.813, 0.8097, 0.5887, 0.229, 0.0515, 0.3541, 0.769, 0.829, 0.8232, 0.8266, 0.8288, 0.828, 0.8248, 0.826, 0.8269, 0.8244, 0.8219, 0.8273, 0.8287, 0.8257, 0.8263, 0.8245, 0.8298, 0.8326, 0.8273, 0.828, 0.7705, 0.4379, 0.0537, 0.0623, 0.0569, 0.0432, 0.0528, 0.056, 0.0514, 0.0522, 0.0493, 0.0444, 0.0501, 0.0512, 0.0543, 0.2309, 0.7191, 0.872, 0.8766, 0.8786, 0.8784, 0.8695, 0.8749, 0.8867, 0.843, 0.4449, 0.2656, 0.7023, 0.8245, 0.8293, 0.8235, 0.8306, 0.8206, 0.5066, 0.1412, 0.4784, 0.8029, 0.8073, 0.8124, 0.8123, 0.8121, 0.8088, 0.8089, 0.8119, 0.8125, 0.6909, 0.3464, 0.0445, 0.4346, 0.7704, 0.7744, 0.7779, 0.7797, 0.7764, 0.7775, 0.7764, 0.7774, 0.7783, 0.7765, 0.7813, 0.7824, 0.7804, 0.7824, 0.7781, 0.4638, 0.141, 0.604, 0.8108, 0.8069, 0.8151, 0.8128, 0.8071, 0.8073, 0.813, 0.825, 0.814, 0.8083, 0.8089, 0.809, 0.8176, 0.8082, 0.8119, 0.819, 0.812, 0.8188, 0.7797, 0.4506, 0.0834, 0.0523, 0.0501, 0.0531, 0.0619]
// Draw the second half of the musician's actual recording out of her phone.
// As the page moves underneath, the remaining strokes match the recorder emblem.
function bridgeOff(){
 if(bridging&&act==='stories'&&body.classList.contains('joining')&&scrollY>0)goTo(hero)
 bridging=false;canvas.hidden=true;body.classList.remove('joining')
}
function transition(relative){
 const t=relative+1.65
 const w=innerWidth,h=innerHeight,r=Math.min(devicePixelRatio,2)
 if(!bridging){bridging=true;canvas.hidden=false}
 if(canvas.width!==Math.round(w*r)||canvas.height!==Math.round(h*r)){
  canvas.width=Math.round(w*r);canvas.height=Math.round(h*r)
 }
 // Keep the previous waveform on screen while the browser moves the page.
 // Finish scrolling and measuring before touching the canvas backing store.
 if(t>=.83){
  body.classList.add('joining')
  if(act==='stories'){
   if(exp)expand(false)
   // Only move while the canvas is opaque. Small steps keep the next
   // viewport rasterized even on large screens.
   const top=$('#product').offsetTop*smooth((t-.83)/.29)
   if(Math.abs(scrollY-top)>.5)window.scrollTo(0,top)
  }
 }
 const c=ctx
 const f=film.getBoundingClientRect(),mobile=matchMedia('(orientation: portrait) and (max-width:900px)').matches&&!exp&&act==='stories'
 const scale=(mobile?Math.max:Math.min)(f.width/640,f.height/360)
 const anchor=mobile ? .7 : .5
 const sx=f.left+f.width*anchor+(307-640*anchor)*scale
 const sy=f.top+f.height/2+24*scale
 const grow=smooth((t)/.7),resolve=smooth((t-.81)/.57)
 const b=demo.getBoundingClientRect(),iw=b.width,ih=b.height
 const dx=b.left+iw*303/640,dy=b.top+b.height*250/360
 const endX=dx,endY=t>=1.65?dy:b.top+scrollY-$('#product').offsetTop+ih*250/360
 const opacity=smooth((t-.23)/.60)*(1-smooth((t-1.16)/.48))
 c.setTransform(r,0,0,r,0,0);c.clearRect(0,0,w,h)
 c.fillStyle='rgba(2,17,17,'+opacity+')';c.fillRect(0,0,w,h)
 if(t>=.87){
  const rect=b
  // The compositor can still be showing the final auto frame while the
  // media clock crosses 58 s. Keep the matched recorder plate over it.
  if(t<1.81){
   c.save();c.globalAlpha=1;c.beginPath();c.roundRect(rect.left,rect.top,iw,ih,parseFloat(getComputedStyle(demo).borderRadius));c.clip()
   if(relative<0){c.fillStyle='#021111';c.fillRect(rect.left,rect.top,iw,ih)}
   c.globalAlpha=smooth((t-1.31)/.32)*(1-smooth((relative-.06)/.08));if($('#target').naturalWidth)c.drawImage($('#target'),rect.left,rect.top,iw,ih);c.restore()
  }
 }
 const x=mix(mix(sx,w*.5,grow),endX,resolve)
 const y=mix(mix(sy,h*.5,grow),endY,resolve)
 const unit=iw/640
 const bars=[[238,267,9],[259,262,48],[279,254,26],[299,246,91],[330,255,29],[352,231,20],[357,205,10]]
 c.lineCap='round'
 for(let i=-39;i<=39;i++){
  const left=Math.abs(i),core=left<=3
  const fade=core?1-smooth((t-1.4)/.19):1-smooth((resolve+left*.012-.48)/.42)
  if(!fade)continue
  const offset=i*w*.0107*grow
  const height=(3+peaks[119+i]*Math.min(h*.109,w*.09)*(.7+.27*Math.cos(i*.18-t*15)))*grow
  const [tx,ty,l]=core?bars[i+3]:[303,250,0]
  const xx=x+mix(offset,(tx-303)*unit,resolve)
  const yy=y+mix(Math.sin(3*i/39+9*t)*(1-grow)*52*grow,(ty-250)*unit,resolve)
  const len=mix(height,l/2*unit,resolve),lean=resolve*len*.215
  c.globalAlpha=fade*clamp(grow*5)
  c.strokeStyle=i===0?'#ff6139':'#92ffdc'
  c.lineWidth=mix(Math.max(2,w*.0045),10*unit,resolve)*clamp(grow*1.55)
  c.beginPath();c.moveTo(xx-lean,yy-len);c.lineTo(xx+lean,yy+len);c.stroke()
 }
 c.globalAlpha=1
}
// The picture and house score share a clock. Four cuts, one gesture.
// The rider and runner already have a wordmark in their last shot.
const signature=$('#signature'),splice=$('#splice'),ink=splice.getContext('2d')
const letters=$('#letters'),blade=$('#blade')
const joins=cuts.slice(1,-1)
let revealing=0
function clearSplice(){
 splice.hidden=true
 signature.style.opacity=''
 words.style.opacity=''
 revealing=0
}
function branding(t){
 const printed=t>=20.88&&t<22||t>=44.16&&t<46||t>=53&&t<55||
  t>=productAt&&t<productAt+.70||t>=productAt+35.91
 const paper=t>=29.38&&t<34&&innerWidth/innerHeight>=1.36&&innerWidth/innerHeight<2.5
 signature.classList.toggle('paper',paper)
 const cut=joins.find(c=>t>=c-.84&&(t<c||c===revealing&&t<c+.20))
 const active=cut&&!reduce.matches&&!playingSample&&letters.naturalWidth&&blade.naturalWidth
 if(!active){
  if(!splice.hidden)clearSplice()
  signature.style.opacity=printed?'0':t>=productAt?smooth((t-productAt-.7)/.16):'1'
  return
 }
 revealing=cut
 const d=t-cut
 const box=player.getBoundingClientRect(),w=box.width,h=box.height,r=Math.min(2,devicePixelRatio)
 const f=film.getBoundingClientRect(),k=Math.min(f.width/1920,f.height/1080)
 const rider=cut===cuts[2],runner=cut===cuts[4],inPicture=rider||runner
 const enter=smooth((d+.84)/.26),hit=smooth((d+.50)/.09)*(1-smooth((d+.41)/.16))
 // On the two title cards, register the stroke to the original 1920x1080 art.
 const width=inPicture?(rider?556:344)*k:Math.min(w*.55,h*.47,w*.29+h*.12)
 const midY=inPicture?f.top-box.top+f.height/2+(rider?-90.5:-339.5)*k:h*(w<h ? .37 : .40)
 const size=width/260
 const x=w/2+69.1933*size,y=midY-4*size
 const angle=13*Math.PI/180,lean=Math.tan(angle)
 signature.style.opacity=printed||d<0?'0':'1'
 words.style.opacity=d<0?1-smooth((d+(inPicture ? .18 : .76))/.16):1
 splice.hidden=false
 if(splice.width!==Math.round(w*r)||splice.height!==Math.round(h*r)){
  splice.width=Math.round(w*r);splice.height=Math.round(h*r)
 }
 const c=ink
 c.setTransform(r,0,0,r,0,0);c.clearRect(0,0,w,h)
 if(d<0){
  if(!inPicture){
   // Carry the corner lettering into the shot. Its orange stroke falls separately.
   const b=signature.getBoundingClientRect()
   const lw=mix(b.width,width,enter),lh=lw*107/260
   const lx=mix(b.left-box.left,(w-width)/2,enter),ly=mix(b.top-box.top,midY-width*107/520,enter)
   const shade=smooth((d+.82)/.20)
   c.fillStyle='rgba(2,26,23,'+shade*(cut===cuts[3]?1:.94)+')';c.fillRect(0,0,w,h)
   if(paper&&shade<.5){
    c.globalAlpha=1-shade*2;c.drawImage(signature.lastElementChild,lx,ly,lw,lh)
    c.globalAlpha=shade*2
   }
   c.drawImage(letters,lx,ly,lw,lh)
   c.globalAlpha=1
   if(enter<1){
    c.globalAlpha=1-smooth(enter*2);c.drawImage(blade,lx,ly,lw,lh);c.globalAlpha=1
   }
  }
  // Lift the original orange stroke off its printed card first. Only one
  // stroke should be visible, even when paused halfway through the drop.
  if(inPicture&&d<-.49){
   c.save();c.translate(x,y);c.rotate(angle);c.scale(size,size)
   const matte=c.createLinearGradient(0,-43,0,43)
   matte.addColorStop(0,rider?'#041c16':'#07322c')
   matte.addColorStop(1,rider?'#041c16':'#083831')
   c.fillStyle=matte
   c.globalAlpha=smooth((d+.84)/.10)
   c.beginPath();c.moveTo(-8.2,-43);c.lineTo(8.2,-43);c.lineTo(4.2,43);c.lineTo(-4.2,43);c.fill()
   c.restore()
  }
  const drop=clamp((d+.74)/.24)
  if(drop>0){
   c.save();c.translate(x,y);c.rotate(angle)
   const dy=-(1-drop**1.65)*(y/Math.cos(angle)+52*size)
   c.translate(0,dy)
   const tail=(1-smooth((d+.5)/.105))*Math.min(h*.42,240*size)
   if(tail>0){
    const glow=c.createLinearGradient(0,-tail,0,0)
    glow.addColorStop(0,'#ff622200');glow.addColorStop(1,'#ff682ee8')
    c.fillStyle=glow;c.fillRect(-5*size,-tail,10*size,tail)
    for(let j of [-15,-9,9,18]){
     c.fillRect(j*size,-tail*(.8+j*.01),Math.max(1,size*.67),tail*.6)
    }
   }
   c.rotate(-angle)
   c.drawImage(blade,-199.1933*size,-49.5*size,width,107*size)
   c.restore()
  }
  if(hit){
   // A short fan of ink, fixed to the tip. No per-frame randomness or flicker.
   c.save();c.translate(x-9*size,y+40*size)
   const pulse=clamp((d+.5)/.25)
   const flare=c.createRadialGradient(0,0,0,0,0,38*size)
   flare.addColorStop(0,'#ffecb9');flare.addColorStop(.15,'#ff7235ab');flare.addColorStop(1,'#ff682200')
   c.globalAlpha=hit;c.fillStyle=flare;c.fillRect(-40*size,-40*size,80*size,80*size)
   for(let i=0;i<23;i++){
    const a=i*2.4,l=(34+50*Math.sin(i*7)**2)*size
    c.save();c.rotate(a);c.translate(l*pulse,0)
    c.fillStyle=['#ff6837','#87ffdb','#ffe4b7'][i%3]
    c.beginPath();c.moveTo(0,-size);c.lineTo(l*(.08+i%5*.08),0);c.lineTo(0,size*.48);c.fill()
    c.restore()
   }
   c.restore()
  }
 }
 // The same 13-degree slash splits the picture. Hide the source cut for two frames.
 if(d>-.21){
  const open=smooth((d+.21)/.18),exit=smooth((d-.035)/.165)
  const extent=Math.max(x+y*lean,w-x+(h-y)*lean)
  c.save();c.translate(x,y);c.transform(1,0,-lean,1,0,0)
  const reach=(extent+48)*smooth((d+.145)/.115)
  const gap=(extent+48)*exit
  const span=h+Math.abs(y)
  c.fillStyle='#031d19'
  c.fillRect(-reach,-span,reach-gap,2*span)
  c.fillRect(gap,-span,reach-gap,2*span)
  const stroke=Math.max(2,Math.min(w,h)*.012)
  for(const sign of [-1,1]){
   c.save();c.scale(sign,1)
   c.translate(d<0?reach:gap,0)
   c.scale(d<0?-1:1,1)
   for(let j=0;j<9;j++){
    const off=[0,1,1.46,2.3,3,4.9,6,8,10][j]*stroke
    const weight=[1,.22,.12,.48,.08,.21,.06,.09,.05][j]*stroke
    c.fillStyle=['#ff6035','#ffdfae','#ff6035','#8affd6','#fcfaf2','#ff6035','#8affd6','#8affd6','#fcfaf2'][j]
    const length=mix(32*size,span,smooth((open-j*.047)*1.5))
    if(j&&open<j*.047)continue
    c.beginPath();c.moveTo(off,-length);c.lineTo(off+weight,-length*.4)
    c.lineTo(off+weight*.6,length);c.lineTo(off,length*(j ? .38 : 1));c.fill()
   }
   c.restore()
  }
  c.restore()
 }
}

// A common registration point through the eyes keeps each portrait intact.
// The panels share the same boundaries while hovering and resizing.
const poster=$('.poster'),slices=[...poster.querySelectorAll('button')],slashes=[...poster.querySelectorAll('i')]
const compact=matchMedia('(orientation:portrait),(max-width:720px) and (min-height:581px)')
const anchors=[.54,.587,.408,.71,.67],sizes=[.91,1.18,1.1,1.18,1.08]
// Eight equal-time RMS levels per original sample, normalized per story.
// At each seam, the end of one recording meets the start of the next.
const envelopes=[
 [.80,.78,1,.87,.80,.61,.83,.70],
 [1,.74,.60,.57,.81,.52,.78,.52],
 [1,.59,.69,.64,.40,.83,.58,.44],
 [.87,.91,.57,.27,.40,1,.86,.16],
 [.80,.94,.96,.70,.83,.88,1,.93]
]
function pairWaves(mark,left,right){
 const key=left+'-'+right
 if(mark.dataset.pair===key)return
 mark.dataset.pair=key
 const group=document.createElement('span')
 group.className='wavelet'
 const signal=envelopes[left].slice(4).concat(envelopes[right].slice(0,4))
 signal.forEach((level,n)=>{
  const bar=document.createElement('b')
  const side=n<4?n-4:n-3,distance=Math.abs(side)-1
  bar.style.setProperty('--side',side)
  bar.style.setProperty('--level',level*[1,.62,.73,.34][distance])
  bar.style.setProperty('--alpha',[1,.9,.8,.62][distance])
  bar.style.setProperty('--phase',(-4+left*.47+n*.085)+'s')
  group.append(bar)
 })
 mark.replaceChildren(group)
}
let selected=-1
function layoutPoster(pick=-1){
 const w=poster.clientWidth,h=poster.clientHeight
 if(!w||!h)return
 selected=pick
 const phone=compact.matches,slope=phone?w*.051:0,band=phone?3.2:5
 const split=h*.456
 let slash=0
 function row(ids,y,height,top,bottom){
  const lean=minLean(height,w,phone)
  const edge=[0]
  const widths=ids.map(i=>i===pick&&!phone?1.32:1)
  const total=widths.reduce((a,b)=>a+b,0)
  widths.forEach(v=>edge.push(edge.at(-1)+v*w/total))
  ids.forEach((i,j)=>{
   const panel=slices[i],img=panel.firstElementChild
   const start=edge[j],end=edge[j+1]
   const left=start-lean,right=end+lean
   const l=j===0?0:band/2,r=j===ids.length-1?0:band/2
   const x1=l?lean*2+l:0,x2=right-left-r,x3=x2-(r?lean*2:0),x4=l
   const toY=x=>top?slope*(1-(x+left)/w)+2:0
   const fromY=x=>height-(bottom?slope*(x+left)/w+2:0)
   const points=[[x1,toY(x1)],[x2,toY(x2)],[x3,fromY(x3)],[x4,fromY(x4)]]
   const poly='polygon('+points.map(([x,y])=>x+'px '+y+'px').join(',')+')'
   Object.assign(panel.style,{left:left+'px',width:(right-left)+'px',height:height+'px',top:y+'px',clipPath:poly})
   panel.style.setProperty('--delay',i*.47+'s')
   const faceSize=phone?(i<2?(i===0?1.08:1.4):[1.07,1.19,1.12][i-2]):sizes[i]
   const size=height*faceSize*(phone&&i===1&&w>560?1.19:1)
   img.style.setProperty('--anchor',(anchors[i]*100)+'% 34%')
   Object.assign(img.style,{left:'50%',top:'0',height:size+'px',transform:'translateX(-'+anchors[i]*100+'%)'})
   if(j<ids.length-1){
    const mark=slashes[slash++]
    const upper=top?toY(x2):0,lower=bottom?fromY(x3)-1:height
    pairWaves(mark,i,ids[j+1])
    mark.classList.remove('across')
    mark.classList.toggle('accent',pick===i||pick===ids[j+1])
    mark.style.setProperty('--taper','polygon(0 '+upper+'px,100% '+upper+'px,64% '+lower+'px,36% '+lower+'px)')
    Object.assign(mark.style,{top:y+'px',left:end+'px',width:band+'px',height:height+'px',transform:'translateX(-50%) skewX('+(-Math.atan(2*lean/height))+'rad)'})
   }
  })
 }
 if(phone){
  row([0,1],0,split+slope/2,false,true)
  row([2,3,4],split-slope/2,h-split+slope/2,true,false)
  const cross=slashes[slash++]
  pairWaves(cross,1,2)
  cross.classList.add('across')
  cross.classList.toggle('accent',pick===1||pick===2)
  cross.style.setProperty('--taper','none')
  Object.assign(cross.style,{top:(split-1)+'px',left:'0',width:'100%',height:'2px',transform:'skewY(-2.92deg)'})
 }else row([0,1,2,3,4],0,h,false,false)
}
function minLean(h,w,phone){return Math.min(h*.115,w*(phone ? .049 : .043))}
function feature(i){
 if(act==='stories')return
 slices.forEach((el,j)=>{
  el.classList.toggle('feature',i===j)
  chapters[j].classList.toggle('feature',i===j)
 })
 if(selected!==i)layoutPoster(i)
}
slices.forEach((el,i)=>{
 el.onclick=()=>start(i)
 for(const item of [el,chapters[i]]){
  item.onpointerenter=e=>{if(e.pointerType==='mouse')feature(i)}
  item.onpointerleave=()=>feature(-1)
  item.onfocus=()=>{if(item.matches(':focus-visible'))feature(i)}
  item.onblur=()=>feature(-1)
 }
})
new ResizeObserver(()=>layoutPoster(selected)).observe(poster)
layoutPoster()
function openPortrait(i){
 if(reduce.matches||act==='stories')return
 const tile=slices[i],img=tile.firstElementChild
 const b=tile.getBoundingClientRect(),photo=img.getBoundingClientRect()
 const overlay=document.createElement('div')
 overlay.className='open-slice';overlay.setAttribute('aria-hidden','true')
 const copy=img.cloneNode()
 copy.style.cssText='object-position:'+anchors[i]*100+'% 34%'
 overlay.append(copy);document.body.append(overlay)
 const x=b.left,y=b.top,w=b.width,h=b.height,k=h*.11
 const from='polygon('+(x+2*k)+'px '+y+'px,'+(x+w)+'px '+y+'px,'+(x+w-2*k)+'px '+(y+h)+'px,'+x+'px '+(y+h)+'px)'
 const end='polygon(-15% 0%,115% 0%,100% 100%,0% 100%)'
 const duration=506
 const scale=photo.height/Math.max(innerHeight,innerWidth*9/16)
 copy.style.transformOrigin=anchors[i]*100+'% 34%'
 const dx=photo.left+photo.width*anchors[i]-innerWidth*anchors[i]
 const dy=photo.top+photo.height*.34-innerHeight*.34
 copy.animate([{transform:'translate('+dx+'px,'+dy+'px) scale('+scale+')'},{transform:'none'}],{duration:370,easing:'cubic-bezier(.28,.62,.2,1)',fill:'both'})
 overlay.animate([{clipPath:from},{clipPath:end,opacity:1,offset:.63},{clipPath:end,opacity:0}],{duration,easing:'ease-in-out',fill:'both'}).onfinish=()=>overlay.remove()
}
function sweep(){
 if(reduce.matches)return
 const shutter=$('.shutter')
 shutter.getAnimations().forEach(a=>a.cancel())
 shutter.animate([{visibility:'visible',transform:'translateX(-110%)'},{visibility:'visible',transform:'translateX(110%)'}],{duration:310,easing:'linear'})
}

home();controls()
if(location.hash)navigate(location.hash)

// Replay on page loads, keeping direct section links and reduced motion immediate.
;(() => {
 const cover = $('#opening'), logo = $('.logo img')
 if (reduce.matches || location.hash || !cover.animate) return
 // A reload can restore the previous scroll position after the animation starts.
 if (performance.getEntriesByType('navigation')[0]?.type === 'reload') {
  const previous = history.scrollRestoration
  history.scrollRestoration = 'manual'
  window.scrollTo(0,0)
  window.addEventListener('pageshow',()=>requestAnimationFrame(()=>{
   history.scrollRestoration = previous
   if (!cover.hidden) window.scrollTo(0,0)
  }),{once:true})
 }
 const signal = cover.firstElementChild
 for(let i=0;i<127;i++){
  const stick=document.createElement('i')
  const level=.12+.76*Math.abs(Math.sin(i*.68)*Math.cos(i*.176))
  stick.style.height=(level*100)+'%'
  signal.append(stick)
 }
 cover.hidden=false
 const mark=cover.lastElementChild
 const start=mark.getBoundingClientRect(), end=logo.getBoundingClientRect()
 const dx=end.left+end.width/2-start.left-start.width/2
 const dy=end.top+end.height/2-start.top-start.height/2
 const timing={duration:2800,fill:'both'}
 const ease='cubic-bezier(.58,0,.14,1)'
 const animations=[
  cover.animate([{backgroundColor:'#041011',offset:.38,easing:ease},{backgroundColor:'transparent',offset:1}],timing),
  signal.animate([{opacity:0,transform:'scale(.2,.01)',offset:.14,easing:'ease-out'},{opacity:.77,transform:'scale(1,.95)',offset:.36,easing:'ease-in-out'},{opacity:0,transform:'scale(1.3,.03)',offset:.59},{opacity:0,transform:'scale(1.3,.03)'}],timing),
  mark.animate([{transform:'scale(1.14)',easing:'ease-out'},{transform:'scale(1)',offset:.35,easing:ease},{transform:'translate('+dx+'px,'+dy+'px) scale('+end.width/start.width+')',offset:1}],timing),
  logo.animate([{opacity:0},{opacity:0}],timing),
  $('.intro').animate([{opacity:0,offset:.58},{opacity:1}],timing),
  $('#chapters').animate([{opacity:0,offset:.7},{opacity:1}],timing)
 ]
 const initialWidth = innerWidth
 const events=['pointerdown','keydown','wheel','touchstart','resize','scroll','pagehide']
 function finish(event){
  // Mobile browsers can emit resize and scroll during initial layout.
  if(event?.type==='resize' && innerWidth===initialWidth) return
  if(event?.type==='scroll' && scrollY===0) return
  events.forEach(name=>window.removeEventListener(name,finish))
  animations.forEach(a=>a.cancel())
  cover.hidden=true
 }
 animations[0].onfinish=finish
 events.forEach(name=>window.addEventListener(name,finish,{passive:true}))
})()

// Act III uses the bundled tutorial. The first two acts keep their media clock.
const lesson=$('#lesson'), guide=$('#guide'), handset=$('.handset')
const guideSeek=$('#scrub'), ending=$('.ending'), download=$('#download .get')
$('#lessonDownload').append(download.cloneNode(true))
let prepared=false,closing=false,fromFilm=false
function prepareLesson(){
 if(prepared)return
 prepared=true
 ending.src='../media/last.jpg'
 guide.poster='../media/sunrise.jpg'
 guide.preload='auto'
}
film.addEventListener('timeupdate',()=>{
 if(film.currentTime>productAt+productDuration-12&&!navigator.connection?.saveData)prepareLesson()
})
function updateLesson(){
 const muted=guide.muted
 icon('#soundGuide',muted?'mute':'on',muted?'Unmute tutorial':'Mute tutorial')
 icon('#pauseGuide',guide.paused?'play':'pause',guide.paused?'Play tutorial':'Pause tutorial')
 $('#resume').hidden=!guide.paused||guide.ended||closing
 guideSeek.value=guide.currentTime
 $('#remaining').textContent=stamp(Math.ceil(76-guide.currentTime))
 guideSeek.setAttribute('aria-valuetext',stamp(guide.currentTime)+' of 1:16')
}
function playGuide(){
 guide.play().catch(()=>{if(lesson.open) updateLesson()})
}
function toggleGuide(){
 if(guide.paused)playGuide()
 else guide.pause()
}
function changeFrame(rect,reverse){
 if(reduce.matches||!handset.animate)return Promise.resolve()
 const target=handset.getBoundingClientRect()
 const start={width:rect.width+'px',height:rect.height+'px',left:rect.left+'px',top:rect.top+'px',borderRadius:'16px'}
 const end={width:target.width+'px',height:target.height+'px',left:target.left+'px',top:target.top+'px',borderRadius:getComputedStyle(handset).borderRadius}
 // Preserve layout while the moving frame changes shape.
 const slot=document.createElement('div')
 slot.style.cssText='grid-area:1/1/4/2;width:'+target.width+'px;height:'+target.height+'px'
 handset.before(slot)
 handset.style.position='fixed'
 const opts={duration:reverse?540:840,easing:'cubic-bezier(.35,0,.18,1)',direction:reverse?'reverse':'normal',fill:'both'}
 const motion=handset.animate([start,end],opts)
 const fades=[...lesson.querySelectorAll('.lesson-head,.lesson-controls,#lessonDownload')].map(el=>el.animate([{opacity:0},{opacity:0,offset:.55},{opacity:1}],opts))
 fades.push($('.shade').animate([{opacity:0},{opacity:1}],opts))
 if(!ending.hidden)fades.push(ending.animate([{opacity:1},{opacity:0,offset:.58},{opacity:0}],opts))
 if(reverse)fades.push(handset.animate([{opacity:0},{opacity:1,offset:.47},{opacity:1}],opts))
 return motion.finished.catch(()=>{}).then(()=>{
  slot.remove()
  handset.style.position=''
  for(const anim of [motion,...fades])anim.cancel()
  ending.hidden=true
 })
}
function openLesson(auto){
 if(lesson.open||closing)return
 fromFilm=auto
 const rect=(auto?player:demo).getBoundingClientRect()
 stopSample();webPlayer.pause()
 if(exp)expand(false)
 prepareLesson()
 guide.muted=film.muted
 if(guide.currentTime)guide.currentTime=0
 ending.hidden=!auto||reduce.matches
 lesson.showModal()
 $('#resume').hidden=true
 playGuide()
 if(auto)changeFrame(rect,false)
 else if(!reduce.matches){
  $('.shade').animate([{opacity:0},{opacity:1}],{duration:340})
  handset.animate([{opacity:0,transform:'translateY(20px) scale(.95)'},{opacity:1,transform:'none'}],{duration:420,easing:'ease-out'})
 }
}
async function leaveLesson(completed=false){
 if(!lesson.open||closing)return
 closing=true
 guide.pause()
 $('#resume').hidden=true
 if(completed){
  home()
  goTo($('#product'))
  await changeFrame(demo.getBoundingClientRect(),true)
 }
 lesson.close()
 if(completed){
  download.scrollIntoView({block:'nearest',behavior:'instant'})
  download.focus({preventScroll:true})
  if(!reduce.matches)download.animate([{boxShadow:'0 0 0 0 #0eb98b00'},{boxShadow:'0 0 26px 7px #0eb98b70'},{boxShadow:'0 0 0 0 #0eb98b00'}],{duration:1300,iterations:2})
 }else if(fromFilm)$('#tutorial').focus({preventScroll:true})
}
lesson.onclose=()=>{
 guide.pause()
 closing=false
 ending.hidden=true
 lesson.getAnimations({subtree:true}).forEach(a=>a.cancel())
}
lesson.oncancel=e=>{e.preventDefault();leaveLesson()}
lesson.onclick=e=>{if(e.target===$('.stage'))leaveLesson()}
lesson.onkeydown=e=>{
 if(e.code==='Space'&&!e.target.closest('button,input,a')){e.preventDefault();toggleGuide()}
}
$('#tutorial').onclick=()=>openLesson(false)
$('#leave').onclick=()=>leaveLesson()
$('#pauseGuide').onclick=$('#resume').onclick=guide.onclick=toggleGuide
$('#soundGuide').onclick=()=>{guide.muted=!guide.muted;film.muted=guide.muted;controls();updateLesson()}
guideSeek.oninput=()=>{guide.currentTime=Number(guideSeek.value)}
guide.onplay=guide.onpause=guide.ontimeupdate=guide.onvolumechange=updateLesson
guide.onended=()=>leaveLesson(true)
document.addEventListener('visibilitychange',()=>{if(document.hidden)guide.pause()})

// The silent teaser has its own clock and never seeks either full film.
;(() => {
 const canvas = $('#tutorial canvas')
 const ctx = canvas.getContext('2d')
 const preview = document.createElement('video')
 const poster = new Image()
 preview.muted = preview.playsInline = preview.loop = true
 let visible = false
 function draw(){
  const source = preview.readyState >= 2 && !reduce.matches ? preview : poster
  if(source === poster && !poster.naturalWidth) return
  const h = 1000 * canvas.height / canvas.width
  ctx.setTransform(canvas.width/1000,0,0,canvas.width/1000,0,0)
  ctx.drawImage(source,0,0,1000,h)
  ctx.fillStyle = '#021624e5'
  ctx.fillRect(0,0,1000,h)
  const size = h * 1.34
  ctx.drawImage(source,145-size*.5525,(h-size)/2,size*1.105,size)
  const fade = ctx.createLinearGradient(0,0,290,0)
  for(const stop of [0,.14,.31,.66,.88,1]){
   fade.addColorStop(stop,stop===.31 || stop===.66 ? '#091d2a00' : '#091d2a')
  }
  ctx.fillStyle = fade
  ctx.fillRect(0,0,290,h)
 }
 if(preview.requestVideoFrameCallback){
  let pending
  const frame = ()=>{
   draw()
   pending = preview.requestVideoFrameCallback(frame)
  }
  preview.onplaying = ()=>{
   if(pending !== undefined) preview.cancelVideoFrameCallback(pending)
   frame()
  }
  preview.onpause = ()=>{
   if(pending !== undefined) preview.cancelVideoFrameCallback(pending)
   pending = undefined
  }
 }else preview.ontimeupdate = draw
 function syncPreview(){
  if(visible && !poster.src) poster.src = '../media/tutorial-preview.jpg?v=47'
  if(!visible || document.hidden || lesson.open || dialog.open || !film.paused ||
     reduce.matches || navigator.connection?.saveData){
   preview.pause()
   if(reduce.matches) draw()
   return
  }
  if(!preview.src) preview.src = '../media/tutorial-preview.mp4?v=47'
  preview.play().catch(draw)
 }
 poster.onload = draw
 new ResizeObserver(([entry])=>{
  const {width,height} = entry.contentRect
  if(!width || !height) return
  const scale = Math.min(devicePixelRatio,2)
  canvas.width = Math.round(width*scale)
  canvas.height = Math.round(height*scale)
  draw()
 }).observe(canvas)
 new IntersectionObserver(([entry])=>{
  visible = entry.isIntersecting
  syncPreview()
 }).observe(canvas)
 const observer = new MutationObserver(syncPreview)
 for(const modal of [lesson,dialog]) observer.observe(modal,{attributes:true,attributeFilter:['open']})
 for(const event of ['play','pause']) film.addEventListener(event,syncPreview)
 document.addEventListener('visibilitychange',syncPreview)
 reduce.addEventListener('change',syncPreview)
})()

// Keep the original product layout above the optional on-device film.
;(()=>{
 const product=$('.product-inner'), footer=$('footer')
 function size(){product.style.minHeight='calc(100svh - '+footer.offsetHeight+'px)'}
 size()
 new ResizeObserver(size).observe(footer)

 const modal=$('#inside'), full=$('#inside video'), loop=$('#panorama video')
 const toggle=$('.pauseLocal')
 let visible=false, stopped=reduce.matches
 function label(){
  toggle.setAttribute('aria-label',loop.paused?'Play animation':'Pause animation')
  toggle.querySelector('use').setAttribute('href',loop.paused?'#play':'#pause')
 }
 function syncLoop(){
  if(visible&&!document.hidden&&!stopped&&!modal.open&&!lesson.open&&!dialog.open&&film.paused)
   loop.play().catch(label)
  else loop.pause()
 }
 loop.onplay=loop.onpause=label
 toggle.onclick=()=>{stopped=!loop.paused;syncLoop()}
 reduce.addEventListener('change',()=>{stopped=reduce.matches;syncLoop()})
 new IntersectionObserver(([entry])=>{
  visible=entry.isIntersecting
  syncLoop()
 }).observe(loop)
 const observer=new MutationObserver(syncLoop)
 for(const panel of [lesson,dialog])observer.observe(panel,{attributes:true,attributeFilter:['open']})
 film.addEventListener('play',syncLoop)
 film.addEventListener('pause',syncLoop)
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden)full.pause()
  syncLoop()
 })

 $('.trustLink').onclick=loop.onclick=()=>{
  stopSample()
  webPlayer.pause()
  modal.showModal()
  syncLoop()
  if(!full.src)full.src=full.dataset.src
  full.currentTime=0
  full.play().catch(()=>{}) // Native controls remain available if playback is blocked.
 }
 $('#inside button').onclick=()=>modal.close()
 modal.onclick=e=>{if(e.target===modal)modal.close()}
 modal.onclose=()=>{full.pause();syncLoop()}
})()
