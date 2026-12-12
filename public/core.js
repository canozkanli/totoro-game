(() => {
  'use strict'
  const clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,hi))
  const mix=(a,b,k)=>a+(b-a)*k
  const approach=(a,b,rate,dt)=>mix(a,b,1-Math.exp(-rate*dt))
  const turn=(a,b,rate,dt)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*(1-Math.exp(-rate*dt))
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
  const cap=3.55
  const {sin,cos}=Math

  // Y is height. The winding footpath runs along world +Z and crosses a brook.
  const centre=z=>1.75*sin(.107*z)-1.38*sin(.192*z)+1.6*sin(.063*z)
  const tangent=z=>Math.atan((centre(z+1.5)-centre(z-.5))*.5)
  const crossing=z=>((z+31)%96+96)%96-48
  const onBridge=z=>Math.abs(crossing(z))<6
  const bridgeY=z=>.08+.66*Math.max(0,1-Math.pow(crossing(z)/6,2))
  const width=z=>2.16+.32*clamp((Math.abs(crossing(z))-6)*.25,0,1)+.11*sin(z*.63)
  const edge=z=>1.91+1.58*clamp((Math.abs(crossing(z))-6.6)/3.1,0,1)
  function elevation(x,z) {
    if (onBridge(z)) return bridgeY(z)
    const dx=x-centre(z), k=clamp((Math.abs(crossing(z))-6)/4,0,1)
    return .08+k*(.18*sin(.27*z)+.13*sin(.53*z+.25*x)+.018*dx*dx)
  }
  const constrain=(a,margin=0)=>{
    const bound=edge(a.z)-margin
    a.x=centre(a.z)+clamp(a.x-centre(a.z),-bound,bound)
    a.y=elevation(a.x,a.z)
  }
  function walker(x,z,yaw) {
    return {x,y:elevation(x,z),z,yaw,phase:0,stride:0,moving:false}
  }
  // A distinct, stable Web3 seed for each 16-metre section, including negative Z.
  function groveRandom(section,utils) {
    const digest=utils.soliditySha3({type:'string',value:'Sunflower grove / v1'},
      {type:'int32',value:section})
    let state=Number.parseInt(digest.slice(2,10),16)
    return ()=>{
      state=(state+0x6D2B79F5)|0
      let n=Math.imul(state^state>>>15,1|state)
      n^=n+Math.imul(n^n>>>7,61|n)
      return ((n^n>>>14)>>>0)/4294967296
    }
  }
  class Trail {
    constructor() {
      this.child=walker(-.61,0,0)
      this.totoro=walker(1.33,1.95,-2.62)
      this.stars=[]
      this.limit=false
      this.side=1
    }
    load(chapter,title,utils) {
      this.utils=utils
      this.stars=Array.from({length:3},(_,i)=>{
        // Retain the original identifiers, so existing collected stars stay collected.
        const id=utils.soliditySha3({type:'string',value:'Forest walk / '+title},
          {type:'uint16',value:chapter},{type:'uint8',value:i})
        const sample=j=>Number.parseInt(id.slice(j,j+2),16)/255
        const z=this.child.z+5.6+10.2*i+sample(2)*2.45
        const x=centre(z)+(sample(4)-.5)*2.7
        return {id,x,y:elevation(x,z)+.73,z,phase:sample(6)*Math.PI*2}
      })
    }
    collect(found) {
      const star=this.stars.find(s=>!found.has(s.id) && distance(this.child,s)<.78)
      if (star) found.add(star.id)
      return star
    }
    step(seconds,dx,dz,jog=false) {
      const dt=clamp(seconds,0,.05)
      if (!dt) return
      const p=this.child,m=this.totoro
      const px=p.x,pz=p.z,mx=m.x,mz=m.z
      const speed=(jog?4.8:2.18)*dt/Math.max(1,Math.hypot(dx,dz))
      p.x+=dx*speed
      p.z+=dz*speed
      constrain(p)
      const walking=distance({x:px,z:pz},p)>.0001
      if (walking) p.yaw=turn(p.yaw,Math.atan2(dx,dz),13,dt)

      // Walk beside Mei. Change sides near a rail and turn to her when she stops.
      const heading=p.yaw
      const targetZ=p.z+1.92*cos(heading)
      const sideRoom=(p.x-centre(p.z))*cos(heading)
      if (sideRoom>1) this.side=-1
      if (sideRoom< -1) this.side=1
      const target={
        x:p.x+1.6*sin(heading)+1.91*this.side*cos(heading),
        z:targetZ-1.91*this.side*sin(heading)
      }
      constrain(target,.69)
      const delta=distance(m,target)
      const travel=Math.min(2.95*dt,delta*(1-Math.exp(-3.5*dt)))
      if (delta>.035) {
        m.x+=(target.x-m.x)*travel/delta
        m.z+=(target.z-m.z)*travel/delta
      }
      constrain(m,.69)

      // Resolve both rail and companion constraints, including on curved approaches.
      const gap=distance(p,m)
      this.limit=gap>cap
      if (this.limit) {
        let lo=0,hi=1
        const project=t=>{
          p.x=m.x+(candidateX-m.x)*t
          p.z=m.z+(candidateZ-m.z)*t
          constrain(p)
        }
        const candidateX=p.x,candidateZ=p.z
        for (let i=0;i<13;i++) {
          const mid=(lo+hi)/2
          project(mid)
          if (distance(p,m)>cap) hi=mid
          else lo=mid
        }
        project(lo)
      } else if (gap<1.12) {
        const a=gap>.001?Math.atan2(m.x-p.x,m.z-p.z):heading
        m.x=p.x+sin(a)*1.12
        m.z=p.z+cos(a)*1.12
        constrain(m,.69)
        if (distance(p,m)<1.01) {
          m.z=p.z+Math.sign(m.z-p.z||1)*1.11
          constrain(m,.69)
        }
      }
      const stride=(a,x,z,cycle)=>{
        const s=Math.hypot(a.x-x,a.z-z)
        a.phase+=s*2*Math.PI/cycle
        a.moving=s>dt*.085
        a.stride=approach(a.stride,a.moving?clamp(s/dt/1.25,.4,1):0,11,dt)
      }
      stride(p,px,pz,jog?1.55:1.12)
      stride(m,mx,mz,1.56)
      const looking=!walking && delta<.45
      const face=looking?Math.atan2((p.x-m.x)*.56,p.z-m.z):
        (m.moving?Math.atan2(m.x-mx,m.z-mz):heading)
      m.yaw=turn(m.yaw,face,looking?3:6,dt)
    }
  }

  // A single cursor survives overlapping interruptions (menu, voice and visibility).
  // A generation counter makes late browser speech events harmless.
  class Reader {
    constructor(pages, speech, changed, position=0) {
      this.pages=pages
      this.speech=speech
      this.changed=changed
      this.index=clamp(position,0,pages.length-1)
      this.word=0
      this.playing=false
      this.finished=false
      this.blockers=new Set()
      this.epoch=0
    }
    get page() { return this.pages[this.index] }
    get active() { return this.playing && !this.blockers.size && !this.finished }
    interrupt() {
      this.epoch++
      this.speech.stop()
    }
    play() {
      if (this.finished) return this.jump(0)
      if (this.playing) return
      this.playing=true
      this.refresh()
    }
    pause() {
      this.playing=false
      this.refresh()
    }
    hold(reason) {
      if (this.blockers.has(reason)) return
      this.blockers.add(reason)
      this.refresh()
    }
    release(reason) {
      if (!this.blockers.delete(reason)) return
      this.refresh()
    }
    jump(index, play=true) {
      this.index=clamp(index,0,this.pages.length-1)
      this.word=0
      this.playing=play
      this.finished=false
      this.refresh()
    }
    advance() {
      if (this.index+1<this.pages.length) return this.jump(this.index+1)
      this.playing=false
      this.finished=true
      this.word=0
      this.refresh()
    }
    refresh() {
      this.interrupt()
      this.changed(this)
      if (!this.active) return
      const epoch=this.epoch, start=this.word
      this.speech.read(this.page.text.slice(start), at=>{
        if (epoch===this.epoch && start+at<this.page.text.length) this.word=start+at
      },()=>{
        if (epoch===this.epoch && this.active) this.advance()
      })
    }
  }

  const facts = [
    [/\b(who (is|was) (the )?(author|writer)|wrote|saint.exup[eé]ry)\b/i, 'Antoine de Saint-Exupéry wrote and illustrated The Little Prince. He was a pilot himself.'],
    [/\b(why|how)\b.*\b(leave|left|travel|wander|ran away|fly away)\b/i, 'He loved the rose but found her proud words hard to understand. Travelling helped him recognise how much she meant to him.'],
    [/\b(sunsets?|sun going down)\b/i, 'His planet was so small that moving his chair let him watch the sunset again. He found the sight comforting when he felt lonely.'],
    [/\b(box|draw|drew|drawing|picture|elephant|hat)\b/i, 'A box with air holes left space for the prince to imagine exactly the sheep he wanted. The pilot had finally found someone who could see beyond the lines on a page.'],
    [/\b(baobabs?|sheep|sprouts?|roots?|muzzle)\b/i, 'A sheep could nibble the young baobabs before their roots cracked his planet. But it might eat his rose too, so the prince asked for a muzzle.'],
    [/\b(businessman|counting|owns?|rich)\b/i, 'The businessman thinks counting the stars makes them his. The prince wonders what care the stars receive in return.'],
    [/\b(lamplighter|lamp|lantern|light(er)?)\b/i, 'The lamplighter works for something beyond himself. The prince likes that each time the lamp is lit, a little light comes into the world.'],
    [/\b(garden|cry|cried|many roses)\b/i, 'He thought his rose was the only one of her kind. Seeing a whole garden like her hurt, until he understood that their shared time made her special.'],
    [/\b(wheat|golden fields?|hair)\b/i, 'The golden wheat reminds the fox of his friend’s hair. Even after they part, a breeze through a field can bring a happy memory.'],
    [/\b(fox|tame|taming|bond|friendship|friends?)\b/i, 'For the fox, taming means slowly becoming dear to one another. Sitting together every day turns a stranger into someone you look forward to seeing.'],
    [/\b(water|well|drink|thirst|pulley)\b/i, 'The pilot and the prince searched through the night together. With each sip they could taste the long walk under the stars and the joy of finding the well.'],
    [/\b(rose|flower|thorn|petals?|love|responsibility|important|heart|lesson|moral|special|message|meaning)\b/i, 'The prince cared for his rose day after day. Their little rituals made her precious to him, even among thousands of flowers that looked the same.'],
    [/\b(snake|end|died?|death|dead|back|return|home|gone|get home|disappear|laugh|stars?)\b/i, 'The pilot never sees the prince arrive home. He hopes his friend is back with the rose, and the stars remind him of the prince’s laughter.'],
    [/\b(pilot|fly|plane|alone|engine|desert|crash|sahara|sand|narrator)\b/i, 'The pilot was flying alone when his engine broke down over the Sahara. He landed safely, but he had to repair the plane himself.'],
    [/\b(who|planet|asteroid|prince|b-?612|from|volcano)\b/i, 'The little prince is a curious traveller from a tiny world called B-612. He tends three volcanoes and one very dear rose.']
  ]
  function answer(question) {
    return facts.find(([pattern])=>pattern.test(question))?.[1] ||
      'I only know a few questions on this walk. Try asking me about the pilot, the rose, the sheep or the fox.'
  }
  const api={Trail,Reader,answer,distance,cap,clamp,mix,approach,turn,centre,tangent,crossing,onBridge,bridgeY,width,edge,elevation,groveRandom}
  if (typeof module !== 'undefined') module.exports=api
  else window.Grove=api
})()
