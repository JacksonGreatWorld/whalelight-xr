import * as T from './vendor/three.module.min.js'
import {Passage} from './engine.mjs'
import {createWhale} from './whale.js'
import {createLantern} from './lantern.js'
import {createReef} from './reef.js'
import {createSea} from './sea.js'

const $=id=>document.getElementById(id), canvas=$('sea')
const low=/Android|PICO|Quest|Mobile/i.test(navigator.userAgent)
let best=0, sound=true, context, noise, timer, renderer, xr=null, switching=false, center=true
try{best=Number(localStorage.getItem('whalelight.best'))||0}catch{}
const scene=new T.Scene(), camera=new T.PerspectiveCamera(58,1,.035,85)
const ray=new T.Raycaster(), tmp=new T.Vector3(),rot=new T.Matrix4()
const game=new Passage(Math.random,event)
let last=0,t=0,portrait=false,layout=0,mouse=-1
function note(text){
 clearTimeout(timer);$('note').textContent=text;timer=setTimeout(()=>$('note').textContent='',4300)
}
function audio(){
 if(!sound||!window.AudioContext)return
 try{
  context??=new AudioContext()
  if(context.state==='suspended')context.resume().catch(()=>{})
  if(noise)return
  noise=context.createBuffer(1,Math.floor(context.sampleRate*.6),context.sampleRate)
  const data=noise.getChannelData(0)
  for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
 }catch{}
}
// Non-musical filtered water noise and mechanical switch sounds.
function effect(type){
 if(!sound||!noise||context.state!=='running')return
 const source=context.createBufferSource(),gain=context.createGain(),filter=context.createBiquadFilter(),start=context.currentTime
 const miss=type==='retry'||type==='lost',long=type==='pass'||type==='won'
 const length=miss ? .37 : long ? .53 : type==='cue' ? .16 : .1
 source.buffer=noise
 filter.type='bandpass';filter.Q.value=1.7
 filter.frequency.setValueAtTime(miss?680:long?300:1050,start)
 filter.frequency.exponentialRampToValueAtTime(miss?90:2450,start+length)
 gain.gain.setValueAtTime(.0001,start);gain.gain.exponentialRampToValueAtTime(.13,start+.012)
 gain.gain.exponentialRampToValueAtTime(.0001,start+length)
 source.connect(filter).connect(gain).connect(context.destination)
 source.start();source.stop(start+length)
}
function event(type){
 if(['lost','won'].includes(type)){
  best=Math.max(game.score,best)
  try{localStorage.setItem('whalelight.best',String(best))}catch{}
 }
 if(['hit','pass','retry','lost','won','cue'].includes(type))effect(type)
 sync()
}
function active(){return !game.paused&&!['ready','won','lost'].includes(game.phase)}
function proceed(){
 audio()
 if(game.paused)game.toggle()
 else if(!active())game.start()
}
function pause(){audio();game.toggle()}
function review(){audio();game.review()}
function pick(i){audio();game.pick(i)}
const markers=Array.from({length:5},(_,i)=>{
 const b=document.createElement('button'),n=document.createElement('span')
 b.type='button';b.className='lamp';n.textContent=i+1;b.append(n);b.setAttribute('aria-label','引航灯 '+(i+1))
 b.onclick=()=>pick(i);b.onpointerenter=()=>mouse=i;b.onpointerleave=()=>mouse=-1
 $('markers').append(b);return b
})
function sync(){
 const task=active(),ready=game.phase==='ready'
 $('app').classList.toggle('play',task)
 $('app').classList.toggle('input',game.phase==='input')
 $('panel').hidden=task;$('round').hidden=!task
 $('pause').hidden=!task;$('review').hidden=!task;$('photo').hidden=task
 $('review').disabled=game.phase!=='input'||!game.replay
 $('review').textContent=game.replay?'重看灯序　R':'本段已重看'
 $('restart').hidden=!game.paused
 $('headline').textContent=game.message
 $('best').textContent=best
 $('eyebrow').textContent=ready?'海底记忆挑战　/　05 航段':'第 '+game.level+' 航段　/　'+game.score+' 分'
 $('explain').textContent=ready?'记住金光亮起的顺序，再依次点灯，护送鲸鱼归海。':game.paused?'灯序和进度已保留。继续后从当前进度接着玩。':game.phase==='won'?'五段航程全部完成，座头鲸已回到深蓝。':'差一点就能穿过珊瑚礁。再试一次，每段都可以重看灯序。'
 $('start').textContent=ready?'开始引航':game.paused?'继续引航':'再玩一次'
 $('keys').textContent=task?'按键 1–5 或点灯　·　空格暂停':'鼠标点灯　·　数字键 1–5　·　支持触屏'
 $('leg').textContent='航段 '+game.level+' / 5';$('points').textContent=game.score+' 分'
 $('lives').textContent='●'.repeat(game.hp)+'○'.repeat(3-game.hp)
 $('clue').textContent=game.message
 $('dots').replaceChildren(...game.seq.map((_,i)=>{const n=document.createElement('i');if(i<game.progress)n.className='on';return n}))
 $('markers').hidden=!task||!!xr
 markers.forEach(b=>b.disabled=game.phase!=='input')
 renderHud()
}
$('start').onclick=proceed;$('pause').onclick=pause;$('review').onclick=review
$('restart').onclick=()=>{game.phase='ready';game.start()}
$('sound').onclick=()=>{
 sound=!sound;$('sound').setAttribute('aria-pressed',String(sound));audio()
 if(sound)effect('hit');note(sound?'已开启水下音效':'已关闭音效')
}
window.addEventListener('keydown',e=>{
 if(e.repeat||e.altKey||e.metaKey||e.ctrlKey||xr)return
 if(/^[1-5]$/.test(e.key))pick(Number(e.key)-1)
 else if(e.code==='Space'){e.preventDefault();if(active())pause();else proceed()}
 else if(e.key.toLowerCase()==='r')review()
 else if(e.key==='Escape'&&(active()||game.paused))pause()
})
document.addEventListener('visibilitychange',()=>{if(document.hidden&&active())game.toggle();last=0})
function resize(){
 if(!renderer||xr)return
 const w=innerWidth,h=innerHeight,ratio=w/h
 portrait=ratio<=1
 camera.aspect=ratio;camera.fov=ratio<1.13?Math.min(125,2*Math.atan(.68/ratio)*180/Math.PI):58
 camera.updateProjectionMatrix()
 const budget=low?3000000:8294400
 const dpr=Math.min(low?1.65:2.5,Math.sqrt(budget/(w*h)),Math.max(low?1:1.35,devicePixelRatio))
 renderer.setPixelRatio(dpr);renderer.setSize(w,h,false)
}
window.addEventListener('resize',resize)
const reef=createReef(),whale=createWhale(),lanterns=markers.map((_,i)=>createLantern(i)),sea=createSea(scene)
scene.add(reef.root,whale.root,...lanterns.map(l=>l.root))
const hand=[], targets=[], handHover=new Set(), action=new Map()
function surface(w,h,physical,y,z){
 const c=document.createElement('canvas');c.width=w;c.height=h
 const ctx=c.getContext('2d'), tex=new T.CanvasTexture(c)
 tex.colorSpace=T.SRGBColorSpace;tex.minFilter=T.LinearFilter;tex.generateMipmaps=false
 const m=new T.Mesh(new T.PlaneGeometry(physical,physical*h/w),new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false}))
 m.position.set(0,y,z);scene.add(m)
 const draw=(lines,fill='#032339dd')=>{
  ctx.clearRect(0,0,w,h)
  ctx.fillStyle=fill;ctx.beginPath();ctx.roundRect(1,1,w-2,h-2,Math.min(40,h*.44));ctx.fill()
  ctx.strokeStyle='#b8fbff66';ctx.lineWidth=3;ctx.stroke()
  ctx.textAlign='center';ctx.textBaseline='middle'
  for(const [value,yp,sz,color] of lines){
   ctx.fillStyle=color;ctx.font='bold '+sz+'px "PingFang SC",sans-serif';ctx.fillText(value,w*.5,h*yp,w*.94)
  }
  tex.needsUpdate=true
 }
 return {m,draw}
}
const flag=surface(1440,276,2.26,1.05,-2.85)
const mainButton=surface(640,155,1.05,-1.03,-2.82)
const leftButton=surface(480,158,.77,-1.03,-2.82), rightButton=surface(480,158,.77,-1.03,-2.82)
leftButton.m.position.x=-1.04;rightButton.m.position.x=1.04
const vrParts=[flag,mainButton,leftButton,rightButton]
const numbers=markers.map((_,i)=>{
 const v=surface(144,144,.128,0,0);v.draw([[i+1,.52,86,'#fff']]);return v
})
function target(mesh,fn){
 targets.push(mesh);action.set(mesh,fn)
}
target(mainButton.m,()=>active()?pause():proceed())
target(leftButton.m,()=>active()?review():center=true)
target(rightButton.m,()=>xr?.end().catch(()=>{}))
const hits=lanterns.map((l,i)=>{
 const m=new T.Mesh(new T.SphereGeometry(.29,10,8),new T.MeshBasicMaterial({colorWrite:false,depthWrite:false}))
 m.layers.set(2);scene.add(m);target(m,()=>pick(i));return m
})
ray.layers.enable(2)
function renderHud(){
 const visible=!!xr
 for(const part of [...vrParts,...numbers])part.m.visible=visible
 if(!visible)return
 const sub=active()?'第 '+game.level+' / 5 段    '+game.progress+' / '+game.seq.length+' 盏    '+game.score+' 分    '+'●'.repeat(game.hp):
 game.phase==='ready'?'看清金光顺序，再指向灯按扳机复现':'本局 '+game.score+' 分    最佳 '+best+' 分'
 flag.draw([[game.message,.34,87,'#ffdf92'],[sub,.74,48,'#eaffff']])
 mainButton.draw([[active()?'暂停':$('start').textContent,.51,65,'#082e39']],'#ffda88')
 const can=!active()||game.replay&&game.phase==='input'
 leftButton.draw([[active()?(game.replay?'重看':'已使用'):'居中',.51,60,can?'white':'#73969b']])
 rightButton.draw([['退出 VR',.51,58,'#ffffff']])
}
function aim(h){
 h.getWorldPosition(ray.ray.origin);rot.extractRotation(h.matrixWorld)
 ray.ray.direction.set(0,0,-1).applyMatrix4(rot)
 const hit=ray.intersectObjects(targets,false).find(o=>o.object.visible&&(!hits.includes(o.object)||(active()&&game.phase==='input')))
 return hit
}
function addHands(){
 for(let i=0;i<2;i++){
  const h=renderer.xr.getController(i)
  const g=new T.BufferGeometry().setFromPoints([new T.Vector3(),new T.Vector3(0,0,-1)])
  const beam=new T.Line(g,new T.LineBasicMaterial({color:0x8ff8ff,opacity:.69,transparent:true}))
  const dot=new T.Mesh(new T.SphereGeometry(.014,10,8),new T.MeshBasicMaterial({color:0xffde85}))
  h.add(beam,dot);scene.add(h);hand.push({h,beam,dot})
  h.addEventListener('selectstart',()=>{
    if(!xr||!h.visible||center)return
    const hit=aim(h)
    if(hit)action.get(hit.object)?.()
    else if(!active())proceed()
  })
  h.addEventListener('squeezestart',()=>{if(xr)pause()})
 }
}
function vrAim(){
 handHover.clear()
 for(const {h,beam,dot} of hand){
  if(!h.visible||!xr){beam.visible=dot.visible=false;continue}
  h.updateMatrixWorld(true)
  const hit=aim(h)
  beam.visible=dot.visible=true
  beam.scale.z=hit?hit.distance:3.3;dot.position.z=-beam.scale.z
  dot.material.color.setHex(hit?0xffd785:0xb4efff)
  if(hit)handHover.add(hits.indexOf(hit.object))
 }
}
const resetCamera=()=>{
 camera.position.set(0,0,0);camera.quaternion.identity();camera.updateMatrixWorld()
}
let initialSpace=null
function exitVR(){
 xr=null;switching=false;initialSpace=null;center=true;handHover.clear()
 if(active())game.toggle()
 resetCamera();resize();sync();mouse=-1
 $('vr').disabled=false;last=0
}
$('vr').onclick=async()=>{
 if(xr||switching)return
 if(!navigator.xr?.requestSession)return note('当前浏览器不支持 WebXR。请使用头显浏览器打开此页面。')
 switching=true;$('vr').disabled=true;audio()
 if(active())game.toggle()
 try{
   const session=await navigator.xr.requestSession('immersive-vr',{optionalFeatures:['local-floor']})
   xr=session;center=true;last=0
   session.addEventListener('end',()=>{if(xr===session)queueMicrotask(()=>{if(xr===session)exitVR()})},{once:true})
   session.addEventListener('visibilitychange',()=>{if(session.visibilityState!=='visible'&&active())game.toggle();last=0})
   await renderer.xr.setSession(session)
   if(xr===session){initialSpace=renderer.xr.getReferenceSpace();sync()}
 }catch{
   if(xr)await xr.end().catch(()=>{})
   if(xr||switching)exitVR();note('未能进入 VR，请用支持 WebXR 的头显浏览器重试。')
 }finally{switching=false;$('vr').disabled=false}
}
function align(frame){
 if(center&&frame&&initialSpace){
  const pose=frame.getViewerPose(initialSpace)?.transform
  if(!pose)return
  const p=pose.position, q=pose.orientation
  const yaw=Math.atan2(2*(q.x*q.z+q.w*q.y),1-2*(q.x*q.x+q.y*q.y))
  const offset=new XRRigidTransform({x:p.x,y:p.y,z:p.z},{x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)})
  renderer.xr.setReferenceSpace(initialSpace.getOffsetReferenceSpace(offset));center=false
 }
}
function animate(time,frame){
 if(document.hidden)return
 if(xr)align(frame)
 const dt=last?Math.max(0,Math.min(.08,(time-last)/1000)):0
 last=time
 if(!game.paused)t+=dt
 game.update(dt)
 sea(t);reef.update(t);whale.update(t)
 const home=!active()&&!xr
 const goal=home?0:1
 layout+=Math.sign(goal-layout)*Math.min(Math.abs(goal-layout),dt*2.5)
 const flat=portrait&&!xr
 const drift=Math.sin(.32*t),lift=Math.sin(.62*t)
 const homeX=flat?0:Math.max(1.65,Math.min(camera.aspect,2.2)*1.48), homeY=flat?3.05:1.48
 const passage=active()?Math.max(0,game.level-1)+game.step/game.seq.length:0
 whale.root.position.set((1-layout)*homeX+.45*drift+layout*(.96-.39*passage),
    layout*1.74+(1-layout)*homeY+.19*lift+(game.phase==='pass' ? .34*Math.sin(game.age*1.91):0),-8.8-.48*Math.cos(.33*t))
 whale.root.rotation.set(.09*Math.cos(.55*t),.40+.18*drift,.048*Math.cos(.42*t))
 whale.root.scale.setScalar(flat ? .87 : 1.04-.22*(1-layout)*Math.min(1,Math.max(0,(1.85-camera.aspect)/.75)))
 for(let i=0;i<5;i++){
  const lamp=lanterns[i],u=i-2
  const px=(flat ? .715 : .79)*u+(1-layout)*(flat?0:Math.min(.92,Math.max(0,camera.aspect-1.25)))
  const py=(layout*(-.24)+(1-layout)*(flat ? .56 : -.53))+.10*Math.cos(u*1.8+t*.55)+.027*u*u
  const z=-3.12+.058*u*u
  lamp.root.position.set(px,py,z);lamp.root.rotation.z=.055*Math.sin(t*1.2+i)
  lamp.root.scale.setScalar(flat ? .98 : 1.14)
  hits[i].position.copy(lamp.root.position);hits[i].updateMatrixWorld()
  numbers[i].m.position.set(px,py-.44,z)
  const mode=game.phase==='ready'&&[1,3].includes(i)?'cue':game.mode(i)
  lamp.update(t,mode,xr?handHover.has(i):mouse===i&&game.phase==='input')
  if(!xr&&active()){
    tmp.copy(lamp.root.position).project(camera)
    const button=markers[i],height=innerHeight/(2*Math.tan(T.MathUtils.degToRad(camera.fov*.5))*(-z))
    button.style.left=(tmp.x+1)*50+'%';button.style.top=(1-tmp.y)*innerHeight*.5+height*.085+'px'
    button.style.width=Math.max(44,height*.66)+'px';button.style.height=Math.max(70,height*.90)+'px'
    button.className='lamp '+mode
  }
 }
 if(xr)vrAim()
 renderer.render(scene,camera)
}
$('photo').onclick=()=>{
 if(!renderer||xr)return
 const width=1920,height=1080
 try{
  const poster=document.createElement('canvas');poster.width=width;poster.height=height
  const ctx=poster.getContext('2d'), cam=new T.PerspectiveCamera(58,16/9,.035,85)
  renderer.setPixelRatio(1);renderer.setSize(width,height,false)
  const old=whale.root.position.clone(),scale=whale.root.scale.x
  whale.root.position.set(3.16,1.65,-9.0);whale.root.scale.setScalar(1.02)
  const locations=lanterns.map(l=>l.root.position.clone())
  lanterns.forEach((l,i)=>{l.root.position.set((i-2)*.78+.68,-.60+.075*Math.cos(i*1.8),-3.12+.045*(i-2)**2);l.update(t,i%2?'idle':'cue',false)})
  renderer.render(scene,cam);ctx.drawImage(canvas,0,0,width,height)
  whale.root.position.copy(old);whale.root.scale.setScalar(scale);locations.forEach((p,i)=>lanterns[i].root.position.copy(p))
  const g=ctx.createLinearGradient(0,0,1190,0)
  g.addColorStop(0,'rgba(2,21,37,.78)');g.addColorStop(1,'rgba(2,21,37,0)')
  ctx.fillStyle=g;ctx.fillRect(0,0,width,height)
  ctx.fillStyle='#ffe1a0';ctx.font='600 32px Georgia, serif';ctx.fillText('W H A L E   L I G H T',130,334)
  ctx.fillStyle='#fffdf3';ctx.font='800 137px "Songti SC",serif';ctx.fillText('鲸灯引航',118,510)
  ctx.fillStyle='#d8f5f6';ctx.font='500 34px "PingFang SC",sans-serif';ctx.fillText('循着微光，送鲸鱼回到深蓝。',130,600)
  poster.toBlob(blob=>{
    if(!blob)return note('图片生成失败，请重试。')
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=blob.type==='image/webp'?'Whale-Light.webp':'Whale-Light.png';a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),10000)
  },'image/webp',.95)
 }catch{note('暂时无法生成海报。')}finally{resize()}
}
try{
 renderer=new T.WebGLRenderer({canvas,powerPreference:'high-performance',antialias:!low,alpha:false})
 renderer.xr.enabled=true;renderer.xr.setReferenceSpaceType('local')
 renderer.xr.setFramebufferScaleFactor(low?1:1.15)
 addHands();resetCamera();resize();sync()
 renderer.setAnimationLoop(animate)
 $('start').disabled=false;$('vr').disabled=false
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();if(active())game.toggle();note('图形连接中断，恢复后可继续。')})
 canvas.addEventListener('webglcontextrestored',()=>{resize();last=0})
}catch{
 $('start').textContent='需要 WebGL 2'
 $('explain').textContent='请开启硬件加速，或切换支持 WebGL 2 的浏览器后重试。'
}
