import * as T from './vendor/three.module.min.js'

// Render each kind of surface as a single batch. World positions in metres,
// rooted on the sand at -2.6 m. Every colony is seeded independently of play.
export function createReef() {
  const root = new T.Group()
  root.name = 'Twilight reef'
  const clock = { value: 0 }
  const pi = Math.PI, tau = pi * 2, { cos, sin, pow } = Math
  let seed = 0x6AA7D9
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const range = (lo,hi) => lo + random()*(hi-lo)
  const mix = (a,b,v) => a.clone().lerp(b,v)
  const rgb = hex => new T.Color(hex)
  const vec = (x,y,z) => new T.Vector3(x,y,z)
  const offset = (p,x,y,z) => vec(p.x+x,p.y+y,p.z+z)
  const radial = (p,a,r,h,zScale=1) => offset(p,cos(a)*r,h,sin(a)*r*zScale)
  const batch = () => ({points:[],colors:[],motion:[],faces:[]})
  const rock=batch(), coral=batch(), growth=batch(), mist=batch(), shadows=batch()
  function vertex(b,p,c,light=0,drift=0){
    const id = b.points.length/3
    b.points.push(p.x,p.y,p.z)
    b.colors.push(c.r,c.g,c.b)
    b.motion.push(light,drift)
    return id
  }
  function quad(b,a,k,j,l){
    b.faces.push(a,k,j,k,l,j)
  }
  function join(b,low,high,count){
    for(let i=0;i<count;i++){
      const j=(i+1)%count
      quad(b,low+i,high+i,low+j,high+j)
    }
  }
  function horizontal(b,p,r,count,color,light=0,drift=0){
    const first=b.points.length/3
    for(let i=0;i<count;i++)vertex(b,radial(p,tau*i/count,r,0),color,light,drift)
    return first
  }
  // Smooth low-poly pearl. Its octahedral shape still reads at a few pixels.
  function pearl(p,r,c,light,drift=0,b=growth){
    const low=vertex(b,offset(p,0,-r,0),c,light,drift)
    const mid=horizontal(b,p,r,4,c,light,drift)
    const top=vertex(b,offset(p,0,r,0),mix(c,rgb(0xffffff),.34),light,drift)
    for(let i=0;i<4;i++){
      const j=(i+1)%4
      b.faces.push(top,mid+j,mid+i,low,mid+i,mid+j)
    }
  }
  // Emit a camera-facing glow with no canvas texture, sprite or real light.
  function halo(p,r,color,strength){
    const first=mist.points.length/3
    const tint=color.clone().multiplyScalar(strength)
    for(const [x,y] of [[-1,-1],[1,-1],[-1,1],[1,1]]){
      vertex(mist,p,tint,x*r,y*r)
    }
    quad(mist,first,first+1,first+2,first+3)
  }
  function contact(p,rx,rz){
    const first=shadows.points.length/3
    for(const [x,z] of [[-1,1],[1,1],[-1,-1],[1,-1]]){
      vertex(shadows,vec(p.x+x*rx,-2.575,p.z+z*rz),rgb(0x062838),x,z)
    }
    quad(shadows,first,first+1,first+2,first+3)
  }

  // Fractured basalt, small ledges, and an aquamarine algal crust facing up.
  function basalt(x,z,rx,rz,height,base=-2.68) {
    const p=vec(x,base,z), sides=height>.47?9:6, phase=tau*random()
    const seam=Array.from({length:sides},()=>range(.82,1.19))
    const toe=rgb(0x061b2a), face=rgb(random()<.5?0x10394a:0x123342)
    const top=rgb(random()<.48?0x20716b:0x1e5960)
    let last
    const rows=height>.47?[[0,.91,toe],[.43,1,face],[.84,.86,face],[.98,.57,top]]:[[0,.88,toe],[.71,1,face],[.98,.56,top]]
    for(const [h,r,col] of rows){
      const id=rock.points.length/3
      for(let i=0;i<sides;i++){
        const a=i*tau/sides+phase+h*.15
        const taper=r*seam[i]*range(.93,1.06)
        const q=offset(p,rx*(taper*cos(a)+.11*h),
          height*(h+range(-.06,.04)),rz*taper*sin(a))
        vertex(rock,q,col.clone().multiplyScalar(range(.69,1.28)))
      }
      if(last!==undefined)join(rock,last,id,sides)
      last=id
    }
    const crown=vertex(rock,offset(p,.08*rx,height,0),top)
    for(let i=0;i<sides;i++)rock.faces.push(crown,last+(i+1)%sides,last+i)
    if(base<-2.6&&height>.36)contact(p,rx*1.7,rz*1.8)
  }

  // Tubes follow a local tangent frame, so angled forks do not flatten.
  function stalk(b,points,radii,colors,glow,drift,count=4){
    let prev
    const axis=vec(0,0,1)
    for(let j=0;j<points.length;j++){
      const p=points[j]
      const tangent=points[Math.min(j+1,points.length-1)].clone().sub(points[Math.max(j-1,0)]).normalize()
      if(Math.abs(tangent.dot(axis))>.975)axis.set(1,0,0)
      const x=tangent.clone().cross(axis).normalize()
      const z=x.clone().cross(tangent)
      const id=b.points.length/3
      for(let k=0;k<count;k++){
        const a=k*tau/count
        const q=p.clone().addScaledVector(x,radii[j]*cos(a)).addScaledVector(z,radii[j]*sin(a))
        vertex(b,q,colors[j],glow[j],drift[j])
      }
      if(prev!==undefined)join(b,prev,id,count)
      prev=id
    }
  }

  // Red staghorn coral. Each fork tends upward but follows its own plane.
  function antlers(p,size,side,levels=3){
    const base=rgb(0x7c1541), warm=rgb(0xff493e), silk=rgb(0xff9871)
    const phase=side*.45
    function fork(start,angle,len,r,level,dir){
      const end=offset(start,len*sin(angle)*cos(dir),len*cos(angle),len*sin(angle)*sin(dir))
      const middle=offset(mix(start,end,.5),len*range(-.12,.12),len*.03,len*range(-.13,.13))
      const color=mix(base,warm,1-level/(levels+1))
      const tip=level?silk.clone().lerp(color,.65):silk
      stalk(coral,[start,middle,end],[r,r*.87,r*(level ? .67 : .4)],
        [color,mix(color,warm,.74),tip],[.13,.25,level ? .19 : .48],[0,0,0],5)
      if(level===0){
        pearl(end,r*.67,tip,.88,0,coral)
        return
      }
      const turn=range(.45,.93), nextDir=dir+range(-.38,.38)
      fork(end,angle*.57+turn,len*range(.64,.89),r*.69,level-1,nextDir)
      fork(end,angle*.51-turn,len*range(.71,.91),r*.71,level-1,nextDir)
      if(level===levels||level>1&&random()<.54){
        fork(middle,range(-1.12,1.12),len*.79,r*.59,level-1,dir+1.28)
      }
    }
    fork(p,side*.19,size*.387,size*.079,levels,phase)
    fork(offset(p,.014,.01,0),-side*.98,size*.36,size*.056,levels-1,phase-.65)
  }

  // Woven fan with small openings, gold radial veins, and a scalloped margin.
  function fan(p,size,side){
    const count=16, steps=7, base=rgb(0xad2353), blush=rgb(0xff5261), edge=rgb(0xffb168)
    const rings=[]
    for(let j=0;j<=steps;j++){
      const row=[],f=j/steps
      for(let i=0;i<=count;i++){
        const a=-1.27+i*2.49/count+.022*sin(i*6+j*3)
        const l=(.09+.92*f)*(1+.068*cos(4*a)+.044*sin(i*5+j*.7))
        const span=sin(a)*l
        const v=offset(p,size*(span*.79+side*.21*f),
          size*(.03+cos(a)*l),size*(.38*side*span+.074*sin(i*1.44+f)*l))
        row.push(v)
        const c=f<.6?mix(base,blush,f/.6):mix(blush,edge,(f-.6)/.4)
        const index=vertex(coral,v,c,.14+.23*f)
        if(i&&j){
          const k=index-count-1
          if(j<3||(i+2*j)%5!==0)coral.faces.push(k-1,k,index)
          if(j<2||(j+i)%3!==0)coral.faces.push(k-1,index,index-1)
        }
      }
      rings.push(row)
    }
    for(let i=0;i<=count;i+=2){
      const outer=rings[steps][i]
      stalk(coral,[p,rings[3][i],rings[5][i],outer],
        [.031,.017,.011,.005].map(r=>r*size),[base,blush,edge,edge],
        [.1,.22,.25,.56],[0,0,0,0],3)
      pearl(outer,size*.016,edge,.66,0,coral)
    }
  }

  // Hollow sponges with an inner wall and shadowed open mouth.
  function chimneys(p,size,cool=false){
    const toe=rgb(cool?0x2b2473:0x971d46), skin=rgb(cool?0x8144cf:0xff702c)
    const rim=rgb(cool?0x5ef6ff:0xffdb66), throat=rgb(cool?0x140e37:0x4f1020)
    for(let i=0;i<7;i++){
      const a=i*2.4, l=i?size*range(.48,.9):size
      const r=size*range(.077,.118)
      const center=radial(p,a,i?size*.213:0,0)
      const lean=i?size*range(.10,.22):0
      let prev
      const profile=[[0,.69,toe,.06],[.47,.84,skin,.14],[.88,.95,skin,.29],
        [.96,1.03,rim,.46],[1,.74,rim,.63],[.90,.64,skin,.25],[.69,.48,throat,0]]
      for(const [h,width,col,light] of profile){
        const v=radial(center,a,h*h*lean,l*h)
        const id=horizontal(coral,v,r*width,8,col,light)
        if(prev!==undefined)join(coral,prev,id,8)
        prev=id
      }
      const floor=vertex(coral,radial(center,a,.48*lean,l*.68),throat)
      for(let k=0;k<8;k++)coral.faces.push(floor,prev+(k+1)%8,prev+k)
    }
    halo(offset(p,0,size*.7,.10),size*.61,rim,.056)
  }

  // Small starbursts with violet roots, luminous turquoise tips and soft spill.
  function anemone(p,size,pink=false){
    const core=rgb(pink?0x901e68:0x36388e), body=rgb(pink?0xee559e:0x00bdbb)
    const glow=rgb(pink?0xffb7dc:0x84fff2)
    for(let i=0;i<18;i++){
      const a=i*2.399, f=Math.sqrt(i/18)
      const l=size*range(.81,1.15), h=l*(1-.49*f)
      const end=radial(p,a,l*f*.69,h)
      const r=size*.048
      const drift=l*range(.065,.125)
      stalk(growth,[radial(p,a,.16*f*l,0),radial(p,a-.24,.30*l*f,h*.38),
        radial(p,a+.11,.55*l*f,h*.71),end],
        [r*1.75,r*1.22,r*.77,r*.57],[core,body,body,glow],
        [.13,.33,.52,.96],[0,drift*.18,drift*.54,drift])
      pearl(end,r*1.2,glow,1.02,drift)
    }
    halo(offset(p,0,size*.64,size*.25),size*.88,glow,.127)
  }

  function kelp(p,size,count=9){
    const bottom=rgb(0x055258), grass=rgb(0x149c7f), tip=rgb(0x60dfa0)
    for(let i=0;i<count;i++){
      const a=i*2.399, phase=random()*tau, lean=range(.08,.39)
      const length=size*range(.53,1.03), width=size*range(.025,.064)
      const color=mix(grass,tip,random()*.52)
      let previous
      for(let j=0;j<=7;j++){
        const f=j/7, wave=f*f, angle=a+1.3*f
        const center=radial(p,a,length*(.12+lean*f),length*f)
        center.x+=sin(phase+f*5.9)*length*f*.124
        center.z+=cos(phase+f*7)*length*f*.097
        const w=width*(.03+.97*pow(Math.max(0,sin(pi*f)),.61))
        const tint=mix(bottom,color,f)
        const start=growth.points.length/3
        for(const edge of [-1,0,1]){
          const v=radial(center,angle,w*edge,edge?0:.007)
          if(!edge)v.z+=w*.42
          vertex(growth,v,tint.clone().multiplyScalar(edge ? .87 : 1.2),
            f*(edge ? .075 : .25),wave*length*.16)
        }
        if(j)for(let k=0;k<2;k++)quad(growth,previous+k,previous+k+1,start+k,start+k+1)
        previous=start
      }
    }
  }

  // Tiered blue-violet shelf corals, each with a luminous wavy lip.
  function plates(p,size,side){
    for(let j=0;j<6;j++){
      const q=offset(p,-side*range(.04,.22)*size,j*.103*size,range(-.12,.12)*size)
      const r=(.51-.037*j)*size
      const phase=random()*tau
      const c=rgb(j%3===0?0x5045aa:0x2e68ae), rim=rgb(j%3===0?0xfc8ddb:0x70faff)
      let prev
      for(const [w,h,col,intensity] of [[.03,-.22,rgb(0x221642),.05],[.53,-.042,c,.22],
        [.95,.061,c,.26],[1,.084,rim,.77]]){
        const id=coral.points.length/3
        for(let i=0;i<15;i++){
          const a=i*tau/15, scallop=sin(5*a+phase)
          const v=radial(q,a,w*r*(1+.093*scallop),r*(h+w*.061*scallop),.71)
          v.y+=side*.21*(v.x-q.x)
          vertex(coral,v,col,intensity)
        }
        if(prev!==undefined)join(coral,prev,id,15)
        prev=id
      }
    }
  }

  // Stagger the terraces. The inner edge is deliberately kept below the
  // lanterns, including the closer side of each colony in the stereo view.
  for(const side of [-1,1]){
    const ledges=[
      // x, depth, half-width, half-depth, exposed height
      [2.23,3.36,.62,.59,.68],
      [3.11,3.95,.97,.93,1.06],
      [3.68,4.93,1.23,1.21,side<0?1.44:1.35],
      [4.57,5.88,1.63,1.23,side<0?1.72:1.66],
      [4.26,7.36,1.21,1.35,1.17],
      [5.67,8.82,1.77,1.54,1.58],
      [7.42,10.48,2.04,1.63,1.94],
      [4.64,1.21,1.64,1.4,1.28],
      [3.66,-2.14,1.06,.92,1.19],
      [2.17,-4.43,1.11,1.25,1.04],
    ]
    for(const [x,d,rx,rz,h] of ledges){
      basalt(side*x,-d,rx,rz,h+.11)
      for(let j=0;j<3;j++){
        const a=j*2.12+range(-.4,.4)
        basalt(side*x+rx*.72*cos(a),-d+rz*.7*sin(a),
          rx*range(.38,.72),rz*range(.42,.74),h*range(.41,.89))
      }
    }
    for(let i=0;i<27;i++){
      const z=range(-9,-3.6), r=range(.071,.36)
      basalt(side*range(1.34,3.63),z,r,r*range(.68,1.35),r*range(.7,1.17)+.08)
    }
    const local=(x,y,depth)=>vec(x*side,y,-depth)
    kelp(local(3.39,-1.69,4.19),1.23)
    kelp(local(4.66,-1.09,5.91),1.14)
    kelp(local(4.33,-1.67,7.28),1.65,11)
    kelp(local(2.65,-2.26,3.71),.92,8)
    kelp(local(1.91,-2.62,4.75),.69,6)
    kelp(local(5.72,-1.19,8.96),1.26,7)
    kelp(local(4.59,-1.61,1.49),1.29,6)
    kelp(local(3.61,-1.59,-2.12),1.17,5)
    kelp(local(2.31,-1.78,-4.27),1.1,7)
    plates(local(3.24,-1.85,4.53),1.09,side)
    plates(local(4.03,-1.39,5.64),.97,side)
    plates(local(2.33,-2.15,3.35),.61,side)
    chimneys(local(2.99,-1.77,3.89),.75,side<0)
    chimneys(local(3.78,-1.73,7.27),.89,side>0)
    anemone(local(2.08,-2.02,3.28),.65,side>0)
    anemone(local(3.59,-1.38,4.74),.78,side<0)
    anemone(local(1.94,-2.62,5.29),.57,side<0)
    anemone(local(2.12,-1.74,-4.61),.71,side>0)
    antlers(local(5.81,-1.12,8.65),1.04,side,2)
    antlers(local(4.27,-1.66,1.11),1.02,side,2)
    antlers(local(2.45,-2.14,3.52),.75,side,2)
    fan(local(3.68,-1.58,-2.03),1.14,side)
    for(let i=0;i<8;i++){
      const p=local(range(1.68,2.92),-2.56,range(4.1,7.64))
      const l=range(.16,.37)
      const c=rgb(i%2?0x48ddff:0xffbf5a)
      for(let j=0;j<7;j++){
        const a=j*2.4
        const top=radial(p,a,l*.42,l*range(.35,1.1))
        stalk(growth,[p,top],[.023,.007],[rgb(0x125457),c],[.07,.65],[0,.022],3)
        pearl(top,.024,c,.82,.022)
      }
    }
  }
  // Asymmetry breaks the silhouette of the key coral gardens.
  antlers(vec(-3.96,-1.14,-5.15),1.16,-1)
  fan(vec(-4.55,-1.08,-6.09),1.06,-1)
  chimneys(vec(-2.23,-2.26,-4.19),.68)
  fan(vec(3.88,-1.43,-5.22),1.35,1)
  antlers(vec(4.57,-1.11,-6.15),1.09,1)
  antlers(vec(2.68,-1.86,-3.78),.88,1,2)
  chimneys(vec(2.11,-2.59,-4.9),.62,true)

  // Near-field lavender ledges and luminous gardens frame the lower corners.
  // Anchor on their own small plinths, independent of the more distant rock.
  for(const side of [-1,1]){
    basalt(side*1.74,-3.55,.46,.56,.68)
    basalt(side*1.46,-3.82,.37,.45,.45)
    basalt(side*1.88,-3.17,.48,.51,.52)
    basalt(side*1.32,-4.34,.46,.41,.39)
    anemone(vec(side*1.78,-2.06,-3.53),.71,side<0)
    plates(vec(side*1.54,-2.33,-3.88),.47,side)
    kelp(vec(side*1.59,-2.39,-4.07),.82,5)
    const p=vec(side*1.24,-2.29,-4.36)
    for(let i=0;i<9;i++){
      const a=i*2.4,tip=radial(p,a,.21,range(.23,.48))
      stalk(growth,[p,radial(p,a,.10,.19),tip],[.028,.024,.006],
        [rgb(0x084049),rgb(0x45bc93),rgb(0xa5ffdf)],[0,.18,.47],[0,.02,.04],3)
      pearl(tip,.03,rgb(0xaaffeb),.81,.04)
    }
  }

  function build(data,material,name){
    const g=new T.BufferGeometry()
    const attr=(key,array,n)=>g.setAttribute(key,new T.Float32BufferAttribute(array,n))
    attr('position',data.points,3)
    attr('color',data.colors,3)
    attr('reefData',data.motion,2)
    g.setIndex(data.faces)
    if(!material.isShaderMaterial)g.computeVertexNormals()
    g.computeBoundingSphere()
    g.boundingSphere.radius+=1
    const mesh=new T.Mesh(g,material)
    mesh.name=name
    root.add(mesh)
    return mesh
  }
  function surface(sway=false,stone=false){
    const mat=new T.MeshPhongMaterial({vertexColors:true,flatShading:stone,
      side:stone?T.FrontSide:T.DoubleSide,specular:stone?0x09151a:0x284951,shininess:stone?9:21})
    mat.customProgramCacheKey=()=> 'tide-'+sway+'-'+stone
    mat.onBeforeCompile=shader=>{
      shader.uniforms.reefTime=clock
      shader.vertexShader=`
        attribute vec2 reefData;
        uniform float reefTime;
        varying float lumens;
      `+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        float phase=position.x*1.25+position.z*1.63;
        lumens=reefData.x*(.88+.12*sin(reefTime*1.37+phase));
        ${sway?`
          float tide=reefTime*0.89+phase*0.55;
          transformed.x+=reefData.y*(sin(tide)+.31*sin(2.2*tide+position.y));
          transformed.z+=reefData.y*.42*cos(tide*1.31);
        `:''}
      `)
      shader.fragmentShader='varying float lumens;\n'+shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',`
          #include <emissivemap_fragment>
          totalEmissiveRadiance+=diffuseColor.rgb*lumens;
        `)
    }
    return mat
  }
  function softPatch(billboard){
    return new T.ShaderMaterial({
      vertexColors:true,transparent:true,depthWrite:false,
      blending:billboard?T.AdditiveBlending:T.NormalBlending,
      uniforms:T.UniformsUtils.clone(T.UniformsLib.fog),fog:true,
      vertexShader:`
        attribute vec2 reefData;
        varying vec2 vDisc;
        varying vec3 tint;
        #include <fog_pars_vertex>
        void main(){
          tint=color;
          vec4 mvPosition=modelViewMatrix*vec4(position,1.);
          ${billboard?`
            mvPosition.xy+=reefData;
            vDisc=sign(reefData);
          `:'vDisc=reefData;'}
          gl_Position=projectionMatrix*mvPosition;
          #include <fog_vertex>
        }
      `,
      fragmentShader:`
        varying vec2 vDisc;
        varying vec3 tint;
        #include <fog_pars_fragment>
        void main(){
          float radial=max(0.0,1.0-dot(vDisc,vDisc));
          gl_FragColor=vec4(tint,radial*radial*${billboard?'.48':'.63'});
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }
      `
    })
  }
  build(rock,surface(false,true),'Basalt terraces')
  build(coral,surface(),'Staghorns, sea fans and sponges')
  build(growth,surface(true),'Anemones and ribbon kelp')
  build(shadows,softPatch(false),'Reef contact shadows')
  build(mist,softPatch(true),'Bioluminescent bloom')
  function update(t){ clock.value=t }
  return {root,update}
}
