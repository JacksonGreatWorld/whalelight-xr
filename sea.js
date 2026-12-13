import * as T from './vendor/three.module.min.js'

export function createSea(scene){
 const clock={value:0},tau=2*Math.PI
 let seed=17995
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const {sin,cos}=Math
 scene.background=new T.Color(0x044264)
 scene.fog=new T.FogExp2(0x084b6b,.063)
 scene.add(new T.HemisphereLight(0xb7f7ff,0x225385,1.8))
 const sun=new T.DirectionalLight(0xfff0cf,2.0)
 sun.position.set(-3,8,4);scene.add(sun)
 const rim=new T.DirectionalLight(0x61eeff,2.8)
 rim.position.set(1,3,-5);scene.add(rim)
 const common=`
 varying vec3 world;
 uniform float tm;
 float h(vec2 p) {
   vec3 r=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
   r+=dot(r,r.yzx+33.33);
   return fract((r.x+r.y)*r.z);
 }
 float n(vec2 v){
   vec2 i=floor(v),f=fract(v);
   f=f*f*(3.-2.*f);
   return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);
 }
 float ripples(vec2 p, float t){
   vec2 r=p+vec2(n(p*.93+t*.21),n(p.yx*.83-t*.23))*.9;
   float w=abs(sin(3.7*r.x+t*.35)+sin(4.3*r.y)+sin(3.1*(r.y-r.x)-t*.32)*.52);
   return .8/(1.+42.*w*w);
 }
 `
 function layer(geo,frag,options={}){
  const material=new T.ShaderMaterial({uniforms:{tm:clock},vertexShader:`
    varying vec3 world;
    void main(){vec4 p=modelMatrix*vec4(position,1.);world=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}
  `,fragmentShader:common+frag,...options})
  const mesh=new T.Mesh(geo,material);scene.add(mesh);return mesh
 }
 layer(new T.SphereGeometry(69,48,24),`
  void main(){
    vec3 v=normalize(world-cameraPosition);
    vec2 uv=v.xz/(.4+max(.0,v.y));
    float y=v.y;
    float angle=atan(v.x,-v.z);
    vec3 s=normalize(vec3(-.56,.76,-1.));
    float facing=max(0.,dot(v,s));
    vec3 col=mix(vec3(.006,.075,.185),vec3(.01,.37,.52),smoothstep(-.39,.55,y));
    col+=vec3(.0,.12,.14)*exp(-pow(abs(y-.05)*3.,2.));
    float plane=smoothstep(.08,.68,y);
    vec2 p=uv*vec2(6.,13.);
    float a=n(p+tm*.13)+.54*n(2.6*p-tm*.16)+.26*n(p*6.+tm*.11);
    float r=ripples(p*.8,tm);
    float lit=pow(facing,4.);
    col+=mix(vec3(.015,.12,.16),vec3(.2,.75,.78),lit)*(a*.48+r*.46)*plane;
    vec2 q=vec2((v.x+.5*v.y)/(1.+.85*v.z*v.z)+.06*sin(angle),v.z*.6);
    float rays=(n(q*vec2(24.,2.2)+tm*.033)*.55+n(q*vec2(56.,6.)-tm*.018)*.26);
    col+=vec3(.05,.55,.5)*rays*(.14+lit)*smoothstep(-.65,.55,y);
    float beam=n(vec2(32.*(v.x+.34)/(1.7-y*1.65)+tm*.04,6.));
    col+=vec3(.15,.46,.41)*pow(beam,3.)*pow(facing,3.)*smoothstep(-.37,.4,y);
    col+=vec3(.86,1.,.85)*pow(facing,70.)+vec3(.21,.46,.39)*pow(facing,12.);
    gl_FragColor=vec4(col,1.);
  }
 `,{side:T.BackSide,depthWrite:false}).renderOrder=-20
 const sand=layer(new T.PlaneGeometry(110,110,84,84),`
  void main(){
   vec2 uv=world.xz;float dist=length(uv-cameraPosition.xz);
   float f=n(uv*.53);
   float dune=sin(13.*uv.y+sin(uv.x*2.1+uv.y)*.85+f*6.)*.04;
   float c=ripples(uv*1.5,tm)*(.35+.65*n(uv*.65+tm*.12));
   vec3 bottom=vec3(.025,.205,.29)+vec3(.18,.36,.37)*(f+dune+c*.62+n(uv*72.)*.046);
   bottom*=.63+.37*smoothstep(1.5,7.,-uv.y);
   gl_FragColor=vec4(mix(bottom,vec3(.02,.205,.33),smoothstep(3.,24.,dist)),1.);
  }`)
 sand.rotation.x=-Math.PI/2;sand.position.y=-2.64
 const plateau=new T.InstancedMesh(new T.DodecahedronGeometry(1,1),new T.MeshStandardMaterial({flatShading:true,roughness:1}),96)
 const dummy=new T.Object3D(),c=new T.Color()
 for(let i=0;i<96;i++){
  const ang=i*tau/96,r=12+rand()*18,x=Math.sin(ang)*r,z=-Math.cos(ang)*r
  const height=(2+rand()*4.15)*(.18+.82*Math.min(1,Math.abs(Math.sin(ang))*2.2))
  dummy.position.set(x,-3.3,z)
  dummy.scale.set(1+rand()*2.8,height,2+rand()*2);dummy.rotation.set(.12*rand(),rand()*Math.PI,rand()*.3-.15)
  dummy.updateMatrix();plateau.setMatrixAt(i,dummy.matrix);plateau.setColorAt(i,c.setHex([0x0a4556,0x04384c,0x043f5a,0x093750][i%4]))
 }
 scene.add(plateau)
 // Dust and bubbles have independent sizes in perspective. No screen-aligned scenery.
 const pos=[],info=[]
 for(let i=0;i<1350;i++){
   const r=1.9+rand()*13,theta=tau*rand()
   pos.push(sin(theta)*r,rand()*10-3,cos(theta)*r);info.push(rand(),rand(),rand())
 }
 const particles=new T.BufferGeometry()
 particles.setAttribute('position',new T.Float32BufferAttribute(pos,3));particles.setAttribute('motion',new T.Float32BufferAttribute(info,3))
 const dust=new T.Points(particles,new T.ShaderMaterial({transparent:true,blending:T.AdditiveBlending,depthWrite:false,uniforms:{tm:clock},
  vertexShader:`attribute vec3 motion;uniform float tm;varying vec3 m;
   void main(){
    m=motion;
    vec3 p=position;
    p.y=mod(p.y+3.+tm*(.04+.12*m.x),10.)-3.;
    p.x+=.22*sin(tm*.43+m.y*38.);
    vec4 v=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;
    gl_PointSize=clamp((m.z>.92?76.:7.+m.z*15.)/max(.1,-v.z),1.,25.);
    m.y*=.35+.65*pow(sin(m.x*4.+tm*.65),2.);
   }`,fragmentShader:`varying vec3 m;void main(){
    vec2 q=gl_PointCoord.xy-.5;float d=length(q)*2.;
    float a=m.z>.92?(1.-smoothstep(.07,.22,abs(d-.76)))*(.20+.6*max(0.,-q.x-q.y))+.5*(1.-smoothstep(.0,.17,length(q+vec2(.2)))):1.-smoothstep(.0,1.,d);
    gl_FragColor=vec4(m.x<.85?vec3(.33,.95,1.):vec3(1.,.85,.46),a*m.y*.79);
   }`}))
 dust.frustumCulled=false;scene.add(dust)
 // Eighteen shoaling fish with forked tails.
 const vertices=[-.77,.0,0,-.25,.24,0,.23,.02,0,-.25,-.19,0, -.21,0,.16, -.21,0,-.16, .63,.25,0,.48,0,0,.63,-.25,0,-.07,.32,0]
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 geo.setIndex([0,1,4,4,1,2,0,4,3,4,2,3,0,5,1,1,5,2,0,3,5,5,3,2,2,6,7,2,7,8,1,9,2]);geo.computeVertexNormals()
 const fish=new T.InstancedMesh(geo,new T.MeshStandardMaterial({side:T.DoubleSide,flatShading:true}),45)
 const paths=Array.from({length:fish.count},(_,i)=>{
   fish.setColorAt(i,c.setHex([0xffb334,0xffdf75,0x4cbdc7,0xff7b24,0x80eddf][i%5]))
   return [7+rand()*6, i<24?-.7+rand()*1.2:2.4+rand()*1.4,rand()*.95+(i<24?-1.22:1.15),.13+.21*rand()]
 })
 fish.frustumCulled=false;scene.add(fish)
 return function animate(t){
  clock.value=t
  paths.forEach(([r,y,p,s],i)=>{
   const a=p-t*(.047+.0045*sin(i*.8)),wave=sin(t*3.3+p*145)
   dummy.position.set(r*sin(a),y+.12*sin(t*1.5+p*32),-r*cos(a))
   dummy.rotation.set(.06*wave,-a+.13*wave,.1*wave);dummy.scale.setScalar(s)
   dummy.updateMatrix();fish.setMatrixAt(i,dummy.matrix)
  })
  fish.instanceMatrix.needsUpdate=true
 }
}
