// All timing is counted in active seconds. No timers survive a restart or a pause.
export class Passage {
  constructor(rand=Math.random, notify=()=>{}){
    this.rand=rand; this.notify=notify
    this.phase='ready';this.level=0;this.seq=[];this.hp=3;this.score=0;this.step=0
    this.paused=false;this.cue=-1;this.flash=-1;this.color='';this.light=0;this.replay=true;this.age=0
  }
  start(){
    if(!['ready','won','lost'].includes(this.phase))return false
    this.hp=3;this.score=0;this.level=0;this.paused=false
    this.next();return true
  }
  next(){
    this.level++
    this.seq=[]
    for(let i=0;i<2+this.level;i++){
      const n=this.seq.at(-1), v=Math.floor(this.rand()*(i?4:5))
      this.seq.push(i&&v>=n?v+1:v)
    }
    this.replay=true;this.scored=0;this.clean=true;this.show()
  }
  show(){
    this.phase='show';this.age=0;this.step=0;this.cue=-1;this.flash=-1;this.light=0
    this.speed=1.03-this.level*.064
    this.notify('show')
  }
  review(){
    if(this.paused||this.phase!=='input'||!this.replay)return false
    this.replay=false;this.clean=false;this.show();return true
  }
  toggle(){
    if(['lost','ready','won'].includes(this.phase))return false
    this.paused=!this.paused;this.notify(this.paused?'pause':'resume');return true
  }
  pick(index){
    if(this.paused||this.phase!=='input'||!Number.isInteger(index)||index<0||index>4)return false
    this.flash=index;this.light=.33
    if(index!==this.seq[this.step]){
      this.color='miss';this.clean=false;this.hp--;this.age=0
      this.phase=this.hp===0?'lost':'retry'
      this.notify(this.phase);return true
    }
    this.color='hit';this.step++
    if(this.step>this.scored){this.score+=10*this.level;this.scored=this.step}
    if(this.step===this.seq.length){
      this.score+=this.clean?100:40
      this.age=0;this.phase=this.level===5?'won':'pass'
      this.notify(this.phase)
    }else this.notify('hit')
    return true
  }
  update(dt){
    if(this.paused||!Number.isFinite(dt)||dt<=0)return
    this.age+=dt;this.light=Math.max(0,this.light-dt)
    if(this.phase==='show'){
      const pos=(this.age-.65)/this.speed
      if(pos>=this.seq.length){
        this.cue=-1;this.phase='input';this.age=0;this.notify('input')
      }else{
        const i=Math.floor(pos),cue=i>=0&&pos-i<.71?this.seq[i]:-1
        if(cue!==this.cue){this.cue=cue;if(cue>=0)this.notify('cue')}
      }
    }else if(this.phase==='pass'&&this.age>1.65)this.next()
    else if(this.phase==='retry'&&this.age>1.35)this.show()
  }
  mode(i){
    if(this.paused)return 'idle'
    if(this.phase==='won'||this.phase==='pass')return 'won'
    if(this.phase==='show'&&i===this.cue)return 'cue'
    if(i===this.flash&&this.light>0)return this.color
    return 'idle'
  }
  get progress(){
    if(this.phase==='show')return Math.max(0,Math.min(this.seq.length,Math.floor((this.age-.65)/this.speed)+1))
    return this.step
  }
  get message(){
    if(this.paused)return '航程已暂停'
    return {ready:'鲸灯引航',show:'记住金光的顺序',input:'按顺序点亮引航灯',pass:'航段完成',retry:'灯序有误，再看一次',lost:'光珠已用尽',won:'引航成功'}[this.phase]
  }
}
