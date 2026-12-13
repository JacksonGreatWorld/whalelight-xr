import * as T from './vendor/three.module.min.js'

const { sin, cos, PI, pow, abs, max, min } = Math
const smooth = (a,b,v) => T.MathUtils.smoothstep(v,a,b)
const vec = (x,y,z) => new T.Vector3(x,y,z)
const color = hex => new T.Color(hex)
const mix = (a,b,t) => color(a).lerp(color(b),t)

// Cubic interpolation through stations along the animal, with flat end tangents.
function profile(knots,x) {
  let i=1
  while(i<knots.length-1 && knots[i][0]<x)i++
  const a=knots[i-1], b=knots[i], l=knots[max(0,i-2)], r=knots[min(knots.length-1,i+1)]
  const t=(x-a[0])/(b[0]-a[0]), u=1-t
  return a.slice(1).map((v,k)=>{
    const j=k+1, w=b[j]
    const left=(w-l[j])*(b[0]-a[0])/(b[0]-l[0]), right=(r[j]-v)*(b[0]-a[0])/(r[0]-a[0])
    return v*u*u*(1+2*t)+w*t*t*(3-2*t)+t*u*(left*u-right*t)
  })
}

export function createWhale() {
  const root=new T.Group()
  root.name='The guide • humpback'
  const body=new T.Bone()
  root.add(body)
  const bones=[body]
  const joint=(parent,x,y,z)=>{
    const b=new T.Bone()
    b.position.set(x,y,z)
    parent.add(b)
    bones.push(b)
    return b
  }
  const spine=[body]
  for(let i=1;i<=7;i++)spine.push(joint(spine[i-1],.55,0,0))
  const fins=[-1,1].map(s=>joint(body,-1.94,-.30,s*.86))
  const skin={p:[],c:[],f:[],j:[],w:[]}, lights={p:[],c:[],f:[],j:[],w:[]}
  function vertex(batch,p,c,fin=0,flex=0){
    const i=batch.p.length/3
    batch.p.push(p.x,p.y,p.z)
    batch.c.push(c.r,c.g,c.b)
    const k=fin ? 0 : min(7,max(0,p.x/.55)), lo=Math.floor(k), f=fin?flex:k-lo
    batch.j.push(lo,fin || min(7,lo+1),0,0)
    batch.w.push(1-f,f,0,0)
    return i
  }
  function grid(batch,n,m,reverse,point) {
    const offset=batch.p.length/3
    for(let i=0;i<=n;i++){
      for(let j=0;j<m;j++)point(i/n,j/m,i,j)
      if(!i)continue
      for(let j=0;j<m;j++){
        const a=offset+(i-1)*m+j,b=offset+(i-1)*m+(j+1)%m
        if(reverse)batch.f.push(a,b,a+m,b,b+m,a+m)
        else batch.f.push(a,a+m,b,b,a+m,b+m)
      }
    }
  }

  // x, crown, lip line, keel, half breadth. A low rostrum rises to the blowholes.
  const stations=[
    [-5,.10,.08,.06,.02],[-4.95,.21,.057,-.10,.32],[-4.71,.32,-.012,-.36,.66],
    [-4.2,.43,-.115,-.65,.91],[-3.55,.575,-.165,-.855,1.02],
    [-2.94,.775,-.148,-1.01,1.095],[-2.48,.952,-.06,-1.10,1.12],
    [-1.78,1.065,-.023,-1.14,1.125],[-.98,1.04,-.015,-1.03,1.03],
    [.02,.91,.02,-.79,.84],[1,.738,.07,-.535,.63],[1.55,.66,.105,-.36,.47],
    [2.38,.455,.10,-.22,.297],[3.25,.296,.035,-.21,.166],
    [3.82,.19,0,-.16,.165],[4.20,.10,0,-.094,.22],[4.48,.002,0,-.002,.025]
  ]
  function flank(x,a,s,r=0) {
    const [top,line,low,w]=profile(stations,x)
    const v=cos(a), f=sin(a), chin=v<0
    const pleat=chin ? pow(.5+.5*cos((a-PI/2)*24),2)*smooth(-5,-4.25,x)*(1-smooth(-1.4,.38,x)) : 0
    const y=line+v*((chin?line-low:top-line)+r-.013*pleat)
    const z=s*pow(max(0,f),x<-2?.83+.17*smooth(-4,-2,x):1)*(w+r-.018*pleat)
    return vec(x,y,z)
  }
  grid(skin,84,64,true,(u,v,i,j)=>{
    const x=-5+9.48*(.5-.5*cos(PI*u)), s=j<32?1:-1, n=min(j,64-j)
    const a=PI*.5*(n<=8?n/8:1+(n-8)/24)
    const p=flank(x,a,s)
    const grain=sin(x*5+6*a+s)*sin(x*14-8*a)+.6*cos(18*a+sin(x*13))
    const c=mix(0x183651,0x398ca1,.23+.48*pow(sin(a),4)+.09*grain)
    c.lerp(color(0x15314a),.72*smooth(1.15,1.57,a))
    const white=smooth(1.55,1.71+.47*smooth(-2.3,.6,x),a)*(1-.70*smooth(-.4,2.5,x))
    const groove=pow(.5+.5*cos((a-PI/2)*24),2)*smooth(-5,-4.4,x)*(1-smooth(-1.7,.24,x))
    c.lerp(mix(0xf4f8ef,0x658ba0,.72*groove+.035*(grain+1.6)),white)
    vertex(skin,p,c)
  })

  // Rounded ridges, eyelids and the little sensory knobs on the rostrum.
  function pebble(batch,p,x,y,z,tint,m=8,n=4){
    grid(batch,n,m,false,(u,v)=>{
      const h=PI*(u-.5), a=PI*2*v
      const q=vec(p.x+x*cos(h)*cos(a),p.y+y*sin(h),p.z+z*cos(h)*sin(a))
      vertex(batch,q,color(tint))
    })
  }
  for(const s of [-1,1]){
    grid(skin,38,8,true,(u,v)=>{
      const t=v*2*PI, x=-5+2.38*u, p=flank(x,PI*.5,s)
      const r=(.012+.015*pow(sin(u*PI),.4))*(1-.90*smooth(.92,1,u))
      p.y+=r*cos(t);p.z+=r*sin(t)+s*.003
      vertex(skin,p,color(0x061828))
    })
    const eye=flank(-2.55,1.465,s,.01)
    for(const [x,y,z,offset,tint] of [
      [.23,.128,.05,0,0x285470],[.173,.091,.055,.024,0x081a30],
      [.079,.078,.044,.063,0x41c9dd],[.056,.059,.044,.073,0x031826]
    ])pebble(skin,eye.clone().add(vec(0,0,s*offset)),x,y,z,tint,14,8)
    pebble(lights,eye.clone().add(vec(-.022,.027,s*.115)),.022,.023,.012,0xe7ffff)
    for(let j=0;j<10;j++){
      const r=.032+.014*sin(j*9.6)
      pebble(skin,flank(-4.92+j*.186,1.10+.08*cos(j*3),s),r*1.38,r,r,0x538799)
    }
    for(let i=0;i<57;i++){
      const x=-4.63+8.3*i/57
      const a=.97+.18*sin(x*1.9)+.10*cos(i*18.4)+.04*sin(i*10)
      const r=.011+.018*(.5+.5*sin(7*i))+(i%7===2?.019:0)
      pebble(lights,flank(x,a,s,.003),r*1.26,r,r, i%7===2?0xafffff:0x48cede,5,3)
    }
  }

  // Each cross section is a cambered hydrofoil. The wing tips sweep back.
  for(const [k,s] of [-1,1].entries()){
    grid(skin,30,14,s<0,(u,v)=>{
      const [front,back,y,z,h]=profile([[0,-2.28,-1.26,-.29,.76,.19],[.21,-2.18,-1.19,-.53,1.39,.146],
        [.50,-1.74,-.84,-.87,1.89,.115],[.79,-1.05,-.47,-1.20,2.31,.072],
        [.94,-.60,-.20,-1.28,2.52,.043],[.985,-.30,-.12,-1.265,2.57,.019],
        [1,-.085,-.085,-1.234,2.58,0]],u)
      const a=v*2*PI,w=.5-.5*cos(a)
      const x=front+(back-front)*(w-.043*pow(1-w,4)*sin(20*PI*u))
      const p=vec(x,y+h*sin(a)+.20*(back-front)*(w-.5),z*s)
      const c=mix(0x265674,0xdaefe8,max(smooth(.36,.81,u),smooth(.75,.97,w),.8*smooth(.05,.3,-sin(a))))
      vertex(skin,p,c,8+k,smooth(0,.24,u))
    })
    grid(skin,25,14,s<0,(u,v)=>{
      const [front,back,y,h]=profile([[0,3.64,4.47,.0,.147],[.15,3.78,4.85,.012,.124],
        [.32,3.86,4.91,.053,.102],[.62,4.09,4.82,.164,.082],[.84,4.46,4.82,.246,.059],
        [.96,4.79,4.92,.25,.027],[1,5,5,.234,0]],u)
      const a=v*2*PI,w=.5-.5*cos(a)
      const p=vec(front+(back-front)*(w+.024*w**5*sin(u*16*PI)),
        y+h*sin(a)-(back-front)*(.22*w*w-.06),u*s*1.87)
      const c=mix(0x225373,0xb2e3ee,max(.80*smooth(.78,1,u),.63*smooth(.69,.98,w),.56*smooth(0,.45,-sin(a))))
      vertex(skin,p,c)
    })
  }
  grid(skin,16,10,true,(u,v)=>{
    const [x,y,r,w]=profile([[0,1.37,.55,.70,.23],[.38,1.56,.76,.38,.11],
      [.8,1.76,.994,.16,.046],[1,1.95,1.063,.002,.002]],u)
    vertex(skin,vec(x+r*cos(v*PI*2),y,w*sin(v*PI*2)),mix(0x244f69,0x4b8599,u))
  })

  root.updateMatrixWorld(true)
  const skeleton=new T.Skeleton(bones)
  function finish(batch,material,name){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(batch.p,3))
    g.setAttribute('color',new T.Float32BufferAttribute(batch.c,3))
    g.setAttribute('skinIndex',new T.Uint16BufferAttribute(batch.j,4))
    g.setAttribute('skinWeight',new T.Float32BufferAttribute(batch.w,4))
    g.setIndex(batch.f)
    g.computeVertexNormals()
    const mesh=new T.SkinnedMesh(g,material)
    mesh.bind(skeleton,new T.Matrix4())
    mesh.boundingSphere=new T.Sphere(vec(0,0,0),6)
    mesh.name=name
    root.add(mesh)
  }
  const pearls=new T.MeshBasicMaterial({vertexColors:true})
  finish(skin,new T.MeshStandardMaterial({vertexColors:true,roughness:.43}),'Indigo skin and ivory ventral folds')
  finish(lights,pearls,'Star trail')
  function update(t){
    const phase=t*1.67
    body.rotation.set(-.08+.046*sin(t*.72),.097+.033*sin(.58*t),.034*sin(phase+.45))
    for(let i=1;i<8;i++){
      spine[i].rotation.z=(.031+.012*i)*sin(phase-i*.52+.75)
      spine[i].rotation.y=.017*cos(t*.81-i*.37)
      // Roll the slender peduncle progressively. The two flukes stay
      // legible in profile as they pass through the horizontal stroke.
      spine[i].rotation.x=smooth(1,6,i)*(-.119+.024*sin(.72*t-.31*i))
    }
    fins.forEach((fin,i)=>{
      const s=i?1:-1
      fin.rotation.x=s*(.025+.14*sin(.92*t+.6*s))
      fin.rotation.y=s*.086*cos(.92*t+.6*s)
    })
    pearls.color.setScalar(1+.21*sin(1.25*t))
  }
  update(0)
  return {root,update}
}
