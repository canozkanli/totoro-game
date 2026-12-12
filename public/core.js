(() => {
  'use strict'
  const clamp = (n,min,max) => Math.min(max,Math.max(min,n))
  const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y)
  const cap = 2.1

  // Distances are in trail units, independent of the canvas size or device pixel ratio.
  class Trail {
    constructor() {
      this.child = {x:-0.62,y:0.035,face:1,phase:0,moving:false}
      this.moss = {x:0.39,y:-0.035,face:-1,phase:0,moving:false}
      this.camera = 0
      this.stars = []
      this.limit = false
    }

    load(chapter, title, utils) {
      // Three distinct stars in each chapter. The Web3.js typed hashes identify
      // collected stars and seed their side, distance and depth on the trail.
      this.stars = Array.from({length:3},(_,i) => {
        const id = utils.soliditySha3({type:'string',value:'Forest walk / ' + title},
          {type:'uint16',value:chapter}, {type:'uint8',value:i})
        const sample = offset => Number.parseInt(id.slice(offset,offset+2),16) / 255
        return {id,x:this.child.x + (i===0 ? -1 : 1) * (1.1 + 1.65*i + sample(2)*0.48),
          y:(sample(4)-0.5)*0.46, phase:sample(6)*Math.PI*2}
      })
    }

    step(seconds,dx,dy) {
      const p=this.child, m=this.moss
      const dt=clamp(seconds,0,0.05)
      const norm = Math.max(1,Math.hypot(dx,dy))
      const oldX=p.x, oldY=p.y
      p.x += dx/norm*dt*1.55
      p.y = clamp(p.y + dy/norm*dt*0.83,-0.235,0.235)
      if (dx) p.face = Math.sign(dx)

      const gap = distance(p,m)
      const follow = gap > 1.09 && dt>0
      if (follow) {
        const travel = Math.min(1.36*dt, (gap-1.05)*3.6*dt)
        m.x += (p.x-m.x)*travel/gap
        m.y += (p.y-m.y)*travel/gap
        m.face = p.x > m.x ? 1 : -1
        m.phase += travel*4.4
      } else if (gap<.96 && !dx) {
        // Make room if the player stops just as the two walkers cross.
        const side=m.x>=p.x?1:-1
        const step=Math.min(.95*dt,1-gap)
        m.x+=side*step
        m.phase+=step*4.4
        m.face=-side
      } else if (Math.abs(p.x-m.x)>0.15) m.face = Math.sign(p.x-m.x)
      // Project the player onto the companion's circle after both actors move.
      const separation = distance(p,m)
      this.limit = separation>cap
      if (this.limit) {
        p.x = m.x + (p.x-m.x)*cap/separation
        p.y = m.y + (p.y-m.y)*cap/separation
      }
      const stride = Math.hypot(p.x-oldX,p.y-oldY)
      p.moving = stride>0.0001
      m.moving = (follow && gap>1.13) || (gap<.96 && !dx)
      if (!p.moving && Math.abs(p.x-m.x)>.45) p.face=Math.sign(m.x-p.x)
      p.phase += stride*6.2
      const mid = (p.x + m.x)/2
      this.camera += (mid - this.camera) * (1-Math.exp(-4*dt))
    }

    collect(found) {
      const star = this.stars.find(s => !found.has(s.id) && distance(s,this.child)<0.265)
      if (star) found.add(star.id)
      return star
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
  const api={Trail,Reader,answer,distance,cap,clamp}
  if (typeof module !== 'undefined') module.exports=api
  else window.Grove=api
})()
