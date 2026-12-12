(() => {
  'use strict'
  const {clamp}=Grove
  const loadImage=name=>{
    const img=new Image()
    img.src=window.WalkArt?.[name] || 'art/'+name+'.webp'
    return img
  }
  const ready=img=>img.complete && img.naturalWidth>0
  const pi=Math.PI
  const reduce=matchMedia('(prefers-reduced-motion: reduce)')
  const sprite={
    // Source rectangles in the two 2-by-2 sprite sheets, with foot anchors.
    nori:[[151,0,290,622,173],[756,0,397,620,195],[151,628,323,626,152],[746,628,420,626,195]],
    moss:[[44,8,563,581,219],[653,8,578,581,230],[35,636,571,585,222],[675,636,555,585,226]]
  }
  const sequence=[1,2,3,0]
  class Forest {
    constructor(canvas,deck,trail,found) {
      this.canvas=canvas
      this.ctx=canvas.getContext('2d',{alpha:false})
      this.trail=trail
      this.found=found
      this.deck=deck
      this.images=Object.fromEntries(['river','valley','lake','moss','nori'].map(name=>[name,loadImage(name)]))
      this.scene='river'
      this.time=0
      this.sparks=[]
      this.leaves=Array.from({length:13},()=>[Math.random(), Math.random(), 0.5+Math.random()])
      this.fireflies=Array.from({length:65},()=>[Math.random(), Math.random()*.84, Math.random()*6.28])
      this.resize()
      new ResizeObserver(()=>this.resize()).observe(deck)
      window.addEventListener('resize',()=>this.resize())
    }
    resize() {
      const {width:w,height:h}=this.canvas.getBoundingClientRect()
      const dpi=Math.min(2,devicePixelRatio || 1)
      this.canvas.width=Math.round(w*dpi)
      this.canvas.height=Math.round(h*dpi)
      this.ctx.setTransform(dpi,0,0,dpi,0,0)
      this.w=w;this.h=h
      this.ground=Math.min(h*.663,this.deck.getBoundingClientRect().top-h*.062)
      this.unit=Math.min(h*.195,w*.229,this.ground*.337)
      this.tileWidth=Math.max(w,1.65*h)
      this.render(0)
    }
    switchTo(scene) {
      if (this.scene===scene) return
      this.previous=this.scene
      this.scene=scene
      this.transition=0
    }
    point(x,y) {
      return {x:this.trail.camera+(x-this.w/2)/this.unit, y:clamp((y-this.ground)/this.unit,-.235,.235)}
    }
    x(world) {return this.w*.5+(world-this.trail.camera)*this.unit}
    y(depth) {return this.ground+depth*this.unit}
    // Prepare one repeat of the forest with its tree trunks overlapping.
    // Never mirror a sky or a landmark. All three scenes use the same crop.
    panorama(name) {
      const image=this.images[name]
      if (!ready(image)) return null
      this.tiles??={}
      if (this.tiles[name]) return this.tiles[name]
      const tile=document.createElement('canvas')
      const overlap=Math.round(image.width*.146)
      const edge=Math.floor(overlap/2)
      const period=image.width-overlap
      tile.width=period
      tile.height=image.height
      const g=tile.getContext('2d')
      g.drawImage(image,-edge,0)
      const seam=document.createElement('canvas')
      seam.width=overlap
      seam.height=tile.height
      const ctx=seam.getContext('2d')
      ctx.drawImage(image,0,0)
      const fade=ctx.createLinearGradient(0,0,overlap,0)
      fade.addColorStop(0,'transparent')
      fade.addColorStop(.21,'transparent')
      fade.addColorStop(.79,'black')
      fade.addColorStop(1,'black')
      ctx.globalCompositeOperation='destination-in'
      ctx.fillStyle=fade
      ctx.fillRect(0,0,overlap,tile.height)
      ctx.globalCompositeOperation='destination-over'
      ctx.drawImage(image,-period,0)
      g.drawImage(seam,-edge,0)
      g.drawImage(seam,period-edge,0)
      this.tiles[name]=tile
      return tile
    }
    backdrop(name,opacity) {
      const {ctx:g,w,h,tileWidth:tw,ground,trail,unit}=this
      const image=this.panorama(name)
      if (!image) return
      const offset=trail.camera*unit
      const first=Math.floor((offset-w/2)/tw+.5)
      const band=Math.round(ground+unit*.38)
      const lower=Math.round(image.height*.803)
      g.save()
      g.globalAlpha=opacity
      for (let i=first;i<=first+1;i++) {
        const left=Math.round(w*.5+(i-.5)*tw-offset)
        const width=Math.ceil(tw)+1
        g.save()
        g.translate(left,0)
        g.drawImage(image,0,0,image.width,lower,0,0,width,band)
        g.drawImage(image,0,lower,image.width,image.height-lower,0,band,width,h-band+1)
        g.restore()
      }
      g.restore()
    }
    glow(x,y,r,color) {
      const g=this.ctx
      const grad=g.createRadialGradient(x,y,0,x,y,r)
      grad.addColorStop(0,color)
      grad.addColorStop(1,'rgba(255,211,71,0)')
      g.fillStyle=grad
      g.fillRect(x-r,y-r,2*r,2*r)
    }
    dust() {
      const {ctx:g,time:t,w,h,trail,unit:u}=this
      g.save()
      g.globalCompositeOperation='lighter'
      for (const [x,y,phase] of this.fireflies) {
        const a=phase+t*.75
        const px=((x*w+Math.sin(a)*17-trail.camera*u*.7)%w+w)%w
        const py=y*h+Math.cos(a*1.2)*16
        const fade=.5+.5*Math.sin(phase*9+t*1.34)
        const radius=(1.45+Math.sin(phase*5)*.72)*Math.min(1.6,u/150)
        if (fade<.06) continue
        g.globalAlpha=.68*fade
        this.glow(px,py,radius*5,'rgba(255,215,85,.65)')
        g.beginPath()
        g.arc(px,py,radius,0,pi*2)
        g.fillStyle='#fff4a8';g.fill()
      }
      g.restore()
    }
    foliage() {
      const {ctx:g,time:t,w,h,unit:u,trail}=this
      for (const [x,y,s] of this.leaves) {
        const py=((y+.051*t*s)%1)*h
        const px=((x*w+Math.sin(t*s)*49+t*10-trail.camera*u*1.38)%w+w)%w
        g.save()
        g.translate(px,py)
        g.rotate(Math.sin(t*s)*1.2+x*4)
        g.scale(u/150*s,u/150*s*Math.cos(x+t*1.4))
        g.globalAlpha=.86
        g.fillStyle=this.scene==='lake' ? '#90b4a1' : (s>1 ? '#bec849' : '#719d36')
        g.beginPath();g.moveTo(-8,0);g.quadraticCurveTo(-1,-7,9,0);g.quadraticCurveTo(1,6,-8,0);g.fill()
        g.restore()
      }
    }
    actor(who) {
      const {ctx:g,unit:u,time:t,trail}=this
      const actor=trail[who], isMoss=who==='moss'
      const x=this.x(actor.x), y=this.y(actor.y)
      const img=this.images[isMoss?'moss':'nori']
      if (!ready(img)) return
      const phase=actor.phase
      const frame=actor.moving?sequence[Math.floor(phase)%4] : isMoss && !reduce.matches && t%6.5>6.19 ? 2:0
      const [sx,sy,sw,sh,anchor]=sprite[isMoss?'moss':'nori'][frame]
      const facing=actor.face*(isMoss?-1:1)
      const height=(isMoss?1.81:1.15)*u*(1+actor.y*.12)
      const scale=height/sh
      const bounce=actor.moving && !reduce.matches?Math.abs(Math.sin(phase*pi/2))*.029*u:0
      g.save()
      g.translate(x,y)
      g.scale(facing,1)
      g.save()
      g.scale((isMoss?.86:.40)*u,.09*u)
      const shade=g.createRadialGradient(0,0,0,0,0,1)
      shade.addColorStop(0,'#2617029e')
      shade.addColorStop(.55,'#46251160')
      shade.addColorStop(1,'#47271000')
      g.fillStyle=shade;g.fillRect(-1,-1,2,2)
      g.restore()
      if (this.scene==='lake') this.glow(0,-height*.27,u*.63,'rgba(254,178,51,.24)')
      g.translate(0,-bounce+height*.009)
      if (this.scene==='lake') g.globalAlpha=.97
      g.drawImage(img,sx,sy,sw,sh,-anchor*scale,-height,sw*scale,height)
      g.restore()
    }
    sparkle(x,y,r) {
      const g=this.ctx
      g.beginPath()
      g.moveTo(x,y-r)
      g.quadraticCurveTo(x+r*.07,y-r*.07,x+r*.76,y)
      g.quadraticCurveTo(x+r*.07,y+r*.07,x,y+r)
      g.quadraticCurveTo(x-r*.07,y+r*.07,x-r*.76,y)
      g.quadraticCurveTo(x-r*.07,y-r*.07,x,y-r)
      g.fillStyle='#fffad3';g.fill()
    }
    stars() {
      const {trail,ctx:g,unit:u}=this
      const t=reduce.matches ? 0 : this.time
      for (const s of trail.stars) {
        if (this.found.has(s.id)) continue
        const x=this.x(s.x), y=this.y(s.y)
        if (x<-u*.2 || x>this.w+u*.2) continue
        const r=clamp(u*.097,10,21)
        g.save();g.translate(x,y)
        g.fillStyle='#683c1e45'
        g.beginPath();g.ellipse(0,0,r*.65,r*.18,0,0,pi*2);g.fill()
        g.translate(0,-r*(1.85+.25*Math.sin(t*2+s.phase)))
        this.glow(0,0,r*2.35,'rgba(255,227,77,.98)')
        g.rotate(Math.sin(t*.95+s.phase)*.14)
        g.beginPath()
        for (let i=0;i<10;i++) {
          const a=i*pi/5-pi/2, len=r*(i%2?.53:1)
          g.lineTo(Math.cos(a)*len,Math.sin(a)*len)
        }
        g.closePath()
        const color=g.createLinearGradient(0,-r,0,r)
        color.addColorStop(0,'#fff6a1');color.addColorStop(.5,'#ffd149');color.addColorStop(1,'#f8a324')
        g.fillStyle=color;g.fill();g.lineJoin='round'
        g.strokeStyle='#be7b22';g.lineWidth=3.5;g.stroke()
        g.strokeStyle='#fff4b0';g.lineWidth=2;g.stroke()
        this.sparkle(-r*.24,-r*.22,r*.32)
        this.sparkle(r,-r*.93,r*(.3+.18*Math.sin(t*2)))
        this.sparkle(-r*1.12,-r*.42,r*.21)
        g.restore()
      }
      if (reduce.matches) { this.sparks.length=0;return }
      for (const s of this.sparks) {
        const age=(t-s.t)/.76
        if (age>=1) continue
        for (let i=0;i<9;i++) {
          this.sparkle(this.x(s.x)+Math.sin(i*2.4)*age*u*.42,this.y(s.y)-(.25+age*(i%4+1)*.18)*u,(1-age)*u*.065)
        }
      }
      this.sparks=this.sparks.filter(s=>t-s.t<.76)
    }
    render(dt) {
      if (!this.unit) return
      this.time+=dt
      if (this.previous && this.transition<1 && !reduce.matches) {
        this.backdrop(this.previous,1)
        if (ready(this.images[this.scene])) this.transition=Math.min(1,this.transition+dt*.7)
        this.backdrop(this.scene,this.transition)
      } else this.backdrop(this.scene,1)
      if (!reduce.matches) this.dust()
      this.stars()
      const playerFirst=this.trail.child.y<this.trail.moss.y
      this.actor(playerFirst?'child':'moss')
      this.actor(playerFirst?'moss':'child')
      if (!reduce.matches) this.foliage()
    }
  }
  window.Forest=Forest
})()
