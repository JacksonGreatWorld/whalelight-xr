import test from 'node:test'
import assert from 'node:assert/strict'
import {Passage} from './engine.mjs'
import {readFileSync} from 'node:fs'

function advance(g,phase){
 for(let n=0;n<1400&&g.phase!==phase;n++)g.update(1/90)
 assert.equal(g.phase,phase)
}
test('3–7 distinct consecutive cues and five complete legs',()=>{
 for(const random of [()=>0,()=>.99999,Math.random]){
  const seq=[]
  const g=new Passage(random,e=>{if(e==='cue')seq.push(g.cue)})
  assert.equal(g.pick(1),false)
  assert.equal(g.start(),true)
  for(let i=1;i<=5;i++){
   assert.equal(g.seq.length,i+2)
   assert.equal(g.start(),false)
   assert.equal(g.pick(g.seq[0]),false)
   assert.equal(g.review(),false)
   advance(g,'input')
   assert.deepEqual(seq.splice(0),g.seq)
   assert.ok(g.seq.every((v,i,arr)=>v>=0&&v<5&&v!==arr[i-1]))
   for(const n of g.seq)assert.equal(g.pick(n),true)
   if(i<5)advance(g,'show')
  }
  assert.equal(g.phase,'won')
  assert.equal(g.hp,3)
  assert.equal(g.score,1350)
  assert.equal(g.start(),true)
  assert.equal(g.level,1)
  assert.equal(g.score,0)
 }
})
test('Pause, replay, mistakes, loss and restart neither bypass cues nor farm points',()=>{
 const g=new Passage(()=>0)
 g.start();g.update(.7)
 const now=g.age
 g.toggle();g.update(10)
 assert.equal(g.mode(g.cue),'idle');assert.equal(g.age,now)
 g.toggle();advance(g,'input')
 for(const i of [-1,5,.5,NaN])assert.equal(g.pick(i),false)
 g.pick(0);g.toggle();assert.equal(g.pick(1),false);g.toggle()
 assert.equal(g.score,10)
 assert.equal(g.review(),true);advance(g,'input')
 assert.equal(g.review(),false)
 g.pick(0);assert.equal(g.score,10)
 for(let lives=2;lives>=0;lives--){
  if(g.phase==='retry')advance(g,'input')
  g.pick(4);assert.equal(g.hp,lives)
 }
 assert.equal(g.phase,'lost');assert.equal(g.pick(0),false)
 g.start();assert.equal(g.hp,3);assert.equal(g.score,0)
})
test('Metadata, XR and guide controls are present in the deployable files',()=>{
 const html=readFileSync('index.html','utf8')
 const doc=JSON.parse(readFileSync('webxr-game.json'))
 assert.equal(doc.name,'Whale Light')
 assert.match(html,/<head>[\s\S]*<meta name="webxr" content="immersive-vr">[\s\S]*<\/head>/)
 const js=readFileSync('game.js','utf8')
 for(const text of ['immersive-vr','selectstart','squeezestart','getOffsetReferenceSpace','visibilitychange','setAnimationLoop'])assert.ok(js.includes(text))
})
test('Scene meshes and animation transforms are finite',async()=>{
 const T=await import('./vendor/three.module.min.js')
 const scene=new T.Scene()
 const tick=(await import('./sea.js')).createSea(scene)
 const reef=(await import('./reef.js')).createReef()
 const whale=(await import('./whale.js')).createWhale()
 const {createLantern}=await import('./lantern.js')
 const lamps=Array.from({length:5},(_,i)=>createLantern(i))
 scene.add(reef.root,whale.root,...lamps.map(l=>l.root))
 let count=0
 for(let i=0;i<180;i++){
  const t=i*.114
  tick(t);reef.update(t);whale.update(t)
  lamps.forEach((l,n)=>l.update(t,['cue','idle','hit','miss','won'][(i+n)%5],i%2===0))
  scene.updateMatrixWorld(true)
  scene.traverse(m=>{
    assert.ok(m.matrixWorld.elements.every(Number.isFinite))
    if(!i&&m.geometry){
      for(const a of Object.values(m.geometry.attributes)) assert.ok(a.array.every(Number.isFinite))
      count++
    }
  })
 }
 assert.ok(count>24)
})
