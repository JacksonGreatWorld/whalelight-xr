import * as T from './vendor/three.module.min.js'

const TAU = 2 * Math.PI
const {sin, cos} = Math
const polar = (a, r, y) => new T.Vector3(sin(a)*r, y, cos(a)*r)

// Build the turned parts, finely bevelled ribs and fittings into one buffer.
// Winding is outward for bottom-to-top profiles, with hard creases between bands.
function batch() {
  const pos = [], normal = [], tint = [], idx = []
  const vertex = (v, n, c) => {
    pos.push(v.x,v.y,v.z)
    normal.push(n.x,n.y,n.z)
    tint.push(c.r,c.g,c.b)
  }
  function strip(first, count) {
    for (let i=0; i<count; ++i) {
      const a=first+2*i, b=first+2*((i+1)%count)
      idx.push(a,b,a+1, b,b+1,a+1)
    }
  }
  function turn(profile, sides, smooth=true) {
    for (let j=1; j<profile.length; ++j) {
      const [r0,y0] = profile[j-1], [r1,y1,color=0xffffff] = profile[j]
      const first=pos.length/3, c=new T.Color(color)
      for (let i=0; i<sides; ++i) {
        const a = TAU*i/sides
        // Smooth glass uses the secant between neighbouring profile points.
        for(let k=j-1; k<=j; ++k){
          const [r,y]=profile[k]
          const [ra,ya] = smooth ? profile[Math.max(0,k-1)] : [r0,y0]
          const [rb,yb] = smooth ? profile[Math.min(profile.length-1,k+1)] : [r1,y1]
          vertex(polar(a,r,y), polar(a,yb-ya,ra-rb).normalize(), c)
        }
      }
      strip(first,sides)
    }
  }
  function tube(points, radius, color, sides=5) {
    const c = new T.Color(color)
    let last = null
    for (let i=0; i<points.length; ++i) {
      const tangent=points[Math.min(points.length-1,i+1)].clone()
        .sub(points[Math.max(i-1,0)]).normalize()
      const up=last || new T.Vector3(0,0,1)
      const right=up.clone().cross(tangent).normalize()
      const across=tangent.clone().cross(right)
      last=across
      const ring=pos.length/3
      for(let k=0;k<sides;k++) {
        const a=TAU*k/sides
        const n=right.clone().multiplyScalar(cos(a)).addScaledVector(across,sin(a))
        vertex(points[i].clone().addScaledVector(n,Array.isArray(radius)?radius[i]:radius),n,c)
      }
      if (i>0) {
        for(let k=0;k<sides;k++) {
          const a=ring-sides+k, b=ring-sides+(k+1)%sides
          idx.push(a,b,a+sides,b,b+sides,a+sides)
        }
      }
    }
  }
  // Eight triangular faces for a cut stone, pin or stud.
  function stud(center, x, y, z, color, angle=0) {
    const c = new T.Color(color)
    const axis=polar(angle,1,0)
    const side=polar(angle+Math.PI/2,1,0)
    const vertical=new T.Vector3(0,1,0)
    for (const sx of [-1,1]) for(const sy of [-1,1]) for(const sz of [-1,1]) {
      const a=center.clone().addScaledVector(side,sx*x)
      const b=center.clone().addScaledVector(vertical,sy*y)
      const d=center.clone().addScaledVector(axis,sz*z)
      const n=side.clone().multiplyScalar(sx/x).addScaledVector(vertical,sy/y)
        .addScaledVector(axis,sz/z).normalize()
      const k=pos.length/3
      vertex(a,n,c); vertex(b,n,c); vertex(d,n,c)
      if(sx*sy*sz>0) idx.push(k,k+1,k+2)
      else idx.push(k,k+2,k+1)
    }
  }
  function finish() {
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('normal',new T.Float32BufferAttribute(normal,3))
    g.setAttribute('color',new T.Float32BufferAttribute(tint,3))
    g.setIndex(idx)
    g.computeBoundingSphere()
    return g
  }
  return {turn,tube,stud,finish}
}

function buildGeometry() {
  const frame=batch(), glass=batch(), core=batch(), trim=batch(), tassel=batch()
  const brass=0xd49547, gold=0xffd47c, copper=0x96522e, ebony=0x4d3530, patina=0x317072
  // Spun brass, oxidised recesses, polished beads and a darkened lip.
  frame.turn([
    [0,.122],[.132,.122,ebony],[.144,.129,copper],[.144,.135,gold],
    [.133,.138,brass],[.133,.15,patina],[.142,.153,ebony],[.14,.159,gold],
    [.113,.166,brass],[.070,.192,copper],[.044,.193,gold],[.039,.206,brass],
    [0,.207,ebony]
  ],20,false)
  frame.turn([
    [0,-.194],[.031,-.19,gold],[.045,-.179,ebony],[.086,-.172,brass],
    [.131,-.151,copper],[.137,-.146,gold],[.13,-.14,patina],
    [.13,-.134,ebony],[.144,-.13,gold],[.144,-.123,brass],[0,-.122,ebony]
  ],20,false)
  const handle=Array.from({length:13},(_,k)=>{
    const a=Math.PI*k/12
    return new T.Vector3(.073*cos(a),.175+.084*sin(a),0)
  })
  frame.tube(handle,.0085,brass)
  for(const side of [-1,1]) {
    frame.stud(new T.Vector3(side*.073,.182,0),.017,.015,.017,gold)
  }
  glass.turn([
    [.112,-.129],[.132,-.108],[.149,-.079],[.161,-.044],[.165,0],
    [.161,.044],[.149,.079],[.132,.108],[.112,.129]
  ],28)
  for(let i=0;i<6;i++) {
    const a=(i+.5)*TAU/6
    const ribs=[[-.13,.13],[-.093,.153],[-.044,.17],[.044,.17],[.093,.153],[.13,.13]]
    frame.tube(ribs.map(([y,r])=>polar(a,r,y)),[.012,.007,.005,.005,.007,.012],brass)
    for (const s of [-1,1]) {
      frame.stud(polar(a,.138,.129*s),.018,.021,.011,gold,a)
    }
    frame.stud(polar(a,.17,0),.014,.035,.009,copper,a)
    trim.stud(polar(a,.176,0),.008,.021,.006,0xffffff,a)
  }
  for (let i=0;i<12;i++) {
    const a=(i+.5)*TAU/12
    trim.stud(polar(a,.133,.144),.012,.005,.004,0xffffff,a)
    frame.stud(polar(a,.093,.18),.009,.008,.007,gold,a)
  }
  // A thin energy seam follows the underside of the base.
  trim.turn([[.137,-.142],[.137,-.138]],20,false)
  core.turn([
    [0,-.123],[.048,-.081],[.076,-.023],[.076,.024],[.048,.081],[0,.123]
  ],8,false)
  // Cut facets, avoiding separate material groups for the facets.
  const stone=core.finish().toNonIndexed()
  stone.computeVertexNormals()
  // The trailing bails and weighted pendant move together, anchored at the cap.
  for(const s of [-1,1]){
    const path=[new T.Vector3(.009*s,0,0),new T.Vector3(.019*s,-.018,0),
      new T.Vector3(.012*s,-.039,.002),new T.Vector3(0,-.05,.004)]
    tassel.tube(path,.0036,gold,4)
  }
  tassel.stud(new T.Vector3(0,-.057,.004),.013,.026,.012,0x4aabaa)
  tassel.stud(new T.Vector3(0,-.041,.004),.016,.009,.014,brass)
  return {frame:frame.finish(), glass:glass.finish(), core:stone, trim:trim.finish(),
          tassel:tassel.finish(), halo:new T.PlaneGeometry(1,1)}
}

// A soft underwater sky and two narrow reflection bands stand in for an
// environment map. The view-space normals follow both eyes independently.
const vertexShader = /* glsl */'varying vec3 vN,vP,vC,vLocal;\n'+
  'void main(){vec4 p=modelViewMatrix*vec4(position,1.0);vP=p.xyz;vLocal=position;'+
  'vN=normalMatrix*normal;vC=color;gl_Position=projectionMatrix*p;}'
const surface = /* glsl */'varying vec3 vN,vP,vC,vLocal;uniform vec3 lightColor;'+
  'uniform float power,clock,hovered;\n'
const output = '\n#include <colorspace_fragment>\n}'
const metal = surface + /* glsl */[
  'void main(){',
  'vec3 n=normalize(vN), v=normalize(-vP);',
  'vec3 r=reflect(-v,n);',
  'float rim=pow(1.0-clamp(dot(v,n),0.0,1.0),3.0);',
  'float glint=pow(max(0.0,dot(r,normalize(vec3(-.56,.68,.5)))),18.0);',
  'float stripe=pow(1.0-abs(r.y-.24)*.7,12.0);',
  'float bounce=clamp(1.0-length(vLocal.xy)*4.1,0.0,1.0);',
  'vec3 base=vC*(.35+.55*n.y+.3*max(0.0,n.z)+stripe*.95);',
  'vec3 shine=vec3(1.0,.86,.59)*glint+vec3(.24,.47,.52)*rim;',
  'gl_FragColor=vec4(base+shine+lightColor*(.07+power*.22)*bounce,1.0);'
].join('\n') + output
const jewel = surface + /* glsl */[
  'void main(){',
  'vec3 n=normalize(vN);',
  'float facing=max(0.0,dot(normalize(-vP),n));',
  'float flash=pow(max(0.0,dot(n,normalize(vec3(.43,.27,.87)))),12.0);',
  'float y=abs(vLocal.y)*7.8;',
  'float hot=pow(max(0.0,1.0-y),2.0);',
  'float ray=pow(max(0.0,1.0-abs(vLocal.x)*13.0),3.0);',
  'float wave=.5+.5*sin(clock*2.3+vLocal.y*39.0);',
  'vec3 c=lightColor*(.24+power*(.46+hot*.63+wave*.15)+.36*facing);',
  'c+=vec3(.72,.88,1.0)*((.08+power*.3)*flash+hot*ray*(.14+.38*power));',
  'gl_FragColor=vec4(c,1.0);'
].join('\n') + output
const lens = surface + /* glsl */[
  'void main(){',
  'vec3 n=normalize(vN),v=normalize(-vP);',
  'float f=1.0-max(0.0,dot(v,n));',
  'float fresnel=f*f;',
  'float highlight=pow(max(0.0,dot(n,normalize(vec3(-.45,.64,.7)))),43.0);',
  'float slit=pow(max(0.0,1.0-abs(n.x-.65)),40.0)*smoothstep(-.1,.08,vLocal.y);',
  'vec3 c=vec3(.36,.84,1.0)*(.055+.34*fresnel)+lightColor*(.18+power*.42);',
  'c+=vec3(.83,.96,1.0)*(highlight+.65*slit);',
  'gl_FragColor=vec4(c,.11+.78*fresnel+.5*highlight+.45*slit);'
].join('\n') + output
const spriteVertex = /* glsl */[
  'varying vec2 vDisc;',
  'void main(){',
  'vec4 viewCenter=modelViewMatrix*vec4(0.0,0.0,0.0,1.0);',
  'vDisc=position.xy;',
  'viewCenter.xy+=position.xy*length(modelViewMatrix[0].xyz);',
  'gl_Position=projectionMatrix*viewCenter;','}'
].join('\n')
const glow = /* glsl */[
  'varying vec2 vDisc; uniform vec3 lightColor; uniform float power,clock,hovered;',
  'void main(){',
  'float radius=length(vDisc);',
  'float halo=1.0-smoothstep(.05,.48,radius);',
  // Fold the direction twice to form matching arcs and rays. Avoid evaluating
  // inverse trigonometry across the full transparent quad in each eye.
  'vec2 d=vDisc/max(.0001,radius);',
  'vec2 d2=vec2(d.x*d.x-d.y*d.y,2.0*d.x*d.y);',
  'float spoke=d2.x*d2.x-d2.y*d2.y;',
  'float ray=pow(abs(spoke),12.0);',
  'float arc=1.0-smoothstep(.002,.006,abs(radius-.211));',
  'float ticks=smoothstep(-.35,.05,spoke);',
  'float aura=halo*halo*(.17+.50*power+power*ray*.08);',
  'float target=arc*ticks*hovered;',
  'gl_FragColor=vec4(mix(lightColor,vec3(.78,1.0,1.0),target),min(1.0,aura+target*.92));'
].join('\n') + output

let shared
const settings = {
  idle: [new T.Color(0x137ac5), .27, .05, 2.0],
  cue:  [new T.Color(0xffb624), 1.86, .25, 6.0],
  hit:  [new T.Color(0x15ffd2), 1.31, .14, 4.7],
  miss: [new T.Color(0xff335d), 1.25, .18, 8.0],
  won:  [new T.Color(0xffcf54), 1.56, .21, 3.3]
}

export function createLantern(index=0) {
  shared ??= buildGeometry()
  const root = new T.Group()
  root.name = 'Whalelight '+(index+1)
  const phase=index*2.399963
  const uniforms={
    lightColor:{value:settings.idle[0].clone()}, power:{value:.27},
    clock:{value:0}, hovered:{value:0}
  }
  function material(fragmentShader, extra={}) {
    return new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,vertexColors:true,
      toneMapped:false,...extra})
  }
  function part(name,mat,order=0) {
    const mesh = new T.Mesh(shared[name],mat)
    mesh.name = name
    mesh.renderOrder = order
    root.add(mesh)
    return mesh
  }
  const bronze=material(metal), prism=material(jewel)
  part('frame',bronze)
  const crystal=part('core',prism)
  part('trim',prism)
  const tail=part('tassel',bronze)
  tail.position.y=-.187
  part('glass',material(lens,{transparent:true,depthWrite:false,blending:T.AdditiveBlending}),2)
  const halo=part('halo',material(glow,{vertexShader:spriteVertex,vertexColors:false,
    transparent:true,depthWrite:false,blending:T.AdditiveBlending}),1)
  halo.raycast=()=>{} // The aura should not enlarge the controller hit target.
  function update(t,mode='idle',hover=false){
    const [color,level,amplitude,speed]=settings[mode] || settings.idle
    uniforms.clock.value=t+phase
    uniforms.lightColor.value.copy(color)
    uniforms.power.value=level+amplitude*sin(speed*t+phase)+(hover ? .12 : 0)
    uniforms.hovered.value=hover?1:0
    crystal.rotation.y=.25*t+phase
    tail.rotation.z=.18*sin(1.82*t+phase)+.06*sin(2.77*t)
    tail.rotation.x=.13*cos(1.62*t+phase)
  }
  update(0)
  return {root,update}
}
