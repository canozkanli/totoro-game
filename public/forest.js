(() => {
  'use strict'
  const node=typeof module!=='undefined'
  const {Mesh,pose,I,cross,add,mul,TAU}=node?require('./mesh.js'):window.Form
  const {centre,edge,elevation,crossing,width,approach,turn,tangent,clamp}=node?require('./core.js'):window.Grove
  const {buildSection,soil,stream}=node?require('./landscape.js'):window.Landscape
  const actors=node?require('./characters.js'):window.Characters
  const shaders=node?require('./shaders.js'):window.GroveShaders
  const {sin,cos,abs,PI,atan2,hypot}=Math
  const point=p=>[p.x,p.y,p.z]

  class Camera {
    constructor() {
      this.yaw=0
      this.zoom=0
      this.tilt=0
      this.free=false
      this.height=null
      this.pullback=this.pan=0
    }
    reset() {
      this.zoom=this.tilt=0
      this.free=false
    }
    drag(dx,dy) {
      this.yaw-=dx*.0053
      this.tilt=clamp(this.tilt+dy*.0036,-.17,.49)
      this.free=true
    }
    move(strafe,ahead) {
      const s=sin(this.yaw),c=cos(this.yaw)
      return [strafe*c+ahead*s,ahead*c-strafe*s]
    }
    frame(p,dt,aspect,safe,companion) {
      if (!this.free) this.yaw=turn(this.yaw,tangent(p.z),3.35,dt)
      const narrow=clamp((1.25-aspect)/.8,0,1)
      const focal=1.79-.27*narrow
      const extra=clamp(.765-safe,0,.29)
      const base=3.68+1.82*narrow+extra*5+this.zoom
      const shoulder=.54+.17*narrow
      const height=1.59+.27*narrow
      const pitch=.135+this.tilt+extra*.65
      const s=sin(this.yaw),c=cos(this.yaw)
      // When a question catches Totoro beside or behind the camera, keep
      // his raised paws in frame without rotating WASD or changing user zoom.
      let pan=0,pull=0
      if (companion) {
        const dx=companion.x-p.x,dz=companion.z-p.z
        const depth=dx*s+dz*c,side=dx*c-dz*s
        const fit=offset=>(Math.abs(side-offset)+1.18)*focal/aspect
        if (fit(shoulder)>base+depth) pan=side*.5-shoulder
        pull=Math.max(4.8,fit(shoulder+pan))-base-depth
      }
      this.pullback=approach(this.pullback,Math.max(0,pull),6,dt)
      this.pan=approach(this.pan,pan,6,dt)
      const offset=shoulder+this.pan,distance=base+this.pullback
      this.height=approach(this.height??p.y,p.y,10,dt)
      // Raise the view when orbiting beyond the rails or into a bank.
      const x=p.x+offset*c-distance*s,z=p.z-offset*s-distance*c
      const lift=clamp((Math.abs(x-centre(z))-edge(z))*.76,0,2.5)
      const eye=[x,this.height+height+distance*(sin(this.tilt)*.84)+lift,z]
      const a=pitch+Math.atan2(lift,distance)*.85
      const forward=[s*cos(a),-sin(a),c*cos(a)],right=[c,0,-s]
      const up=cross(forward,right)
      this.view={eye,forward,right,up,lens:[focal/aspect,focal,0,0]}
      return this.view
    }
    // Intersect a pointer ray with the same curved surface used for walking.
    pick(x,y) {
      if(!this.view) return null
      const {eye,forward,right,up,lens}=this.view
      const ray=add(forward,add(mul(right,x/lens[0]),mul(up,y/lens[1])))
      for(let t=.08;t<44;t+=.045) {
        const [X,Y,Z]=add(eye,mul(ray,t))
        const c=centre(Z),r=edge(Z)
        const a=clamp(X,c-r,c+r)
        if(Y<=elevation(a,Z)) return {x:a,z:Z}
      }
      return null
    }
  }

  function meshSky() {
    const m=new Mesh(14)
    for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]) m.vertex([u,v,0],[0,1,0],0xffffff)
    m.quad(0,1,2,3)
    return m.seal()
  }
  function meshStar() {
    const m=new Mesh(12)
    for(const sign of [-1,1]) {
      const a=m.vertex([0,0,sign*.104],[0,0,sign],0xfffbb6)
      for(let j=0;j<10;j++) {
        const d=j*TAU/10,r=j%2?.127:.27
        m.vertex([sin(d)*r,cos(d)*r,0],[sin(d),cos(d),sign*.45],j%2?0xff9d0c:0xffd441)
        m.indices.push(a,a+1+j,a+1+(j+1)%10)
      }
    }
    return m.seal()
  }
  function mote(m,x,y,z,r,c) {
    const start=m.vertices.length/12
    for (const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]) m.vertex([x,y,z],[r,0,0],c,13,u,v)
    m.quad(start,start+1,start+2,start+3)
  }
  function pollen() {
    const m=new Mesh(13)
    for (let i=0;i<172;i++) {
      const x=sin(i*814.3)*7.8,y=.4+4.7*((i*.6781)%1),z=24*((i*.73196)%1)-3
      mote(m,x,y,z,.022+.066*((i*.71321)%1),0xffed85)
    }
    return m.seal()
  }
  function fireflies() {
    const m=new Mesh(13)
    for (let i=0;i<56;i++) {
      const x=sin(i*317.7)*9.5,y=.45+2.6*((i*.5137)%1),z=24*((i*.6193)%1)-3
      mote(m,x,y,z,.055+.055*((i*.821)%1),i%2?0xffe875:0xc9ff8a)
    }
    return m.seal()
  }

  class Scene {
    constructor(trail,found) {
      this.trail=trail
      this.found=found
      this.camera=new Camera()
      this.mei=actors.mei()
      this.totoro=actors.totoro()
      this.chu=actors.chuTotoro()
      this.chibi=actors.chibiTotoro()
      this.soot=actors.susuwatari()
      this.family=[actors.satsuki(),actors.tatsuo(),actors.yasuko()]
      this.catbus=actors.catbus()
      this.life=actors.streamLife()
      this.sky=meshSky()
      this.star=meshStar()
      this.pollen=pollen()
      this.fireflies=fireflies()
      this.glint=new Mesh(13)
      mote(this.glint,0,0,0,.5,0xffcf49)
      this.glint.seal()
      this.lanternHalo=new Mesh(13)
      mote(this.lanternHalo,0,0,0,.85,0xffcb66)
      this.lanternHalo.seal()
      this.splashMote=new Mesh(13)
      mote(this.splashMote,0,0,0,.38,0xd9fbff)
      this.splashMote.seal()
      this.sections=new Map()
      this.actorsState=new Map()
      this.time=0
      this.dusk=this.night=0
      this.listen=this.mouth=this.attention=0
      this.sparks=[]
      this.catbusNext=7.5
      this.catbusPass=null
      this.catbusCue=null
    }
    takeCatbusCue() {
      const cue=this.catbusCue
      this.catbusCue=null
      return cue
    }
    switchTo(name) {
      this.mood=name
      if(!this.time) {
        this.night=Number(name==='lake')
        this.dusk=Number(name==='valley')
      }
    }
    updateCatbus(child,dt) {
      if (!this.catbusPass && this.time>=this.catbusNext) {
        const dir=(Math.floor(this.time)%2)?1:-1
        const zBase=child.z+21
        this.catbusPass={start:this.time,duration:9.5,dir,zBase,arc:(dir>0?1:-1)*3.2}
        this.catbusNext=this.time+24
        this.catbusCue={pan:-dir*.58}
      }
      if (!this.catbusPass) return null
      const pass=this.catbusPass
      const u=(this.time-pass.start)/pass.duration
      if (u>=1) {
        this.catbusPass=null
        return null
      }
      const span=26
      const x=centre(pass.zBase)+pass.dir*(u*2-1)*span
      const z=pass.zBase+sin(u*PI)*pass.arc
      const groundY=Math.max(soil(x,z),-.1)
      // Bound gracefully above the distant trees/hillside like in the film.
      const y=groundY+2.0+.75*sin(u*PI*2)
      const dx=pass.dir*2*span
      const dz=cos(u*PI)*PI*pass.arc
      const yaw=atan2(dx,dz)
      return {x,y,z,yaw}
    }
    paint(renderer,dt,aspect,safe,state={}) {
      this.time+=dt
      const {child,totoro,stars,utils}=this.trail
      const view=this.camera.frame(child,dt,aspect,safe,state.engaged?totoro:null)
      view.lens[2]=this.dusk=approach(this.dusk,Number(this.mood==='valley'),1.35,dt)
      view.lens[3]=this.night=approach(this.night,Number(this.mood==='lake'),1.35,dt)
      renderer.begin({...view,clock:this.time,mei:point(child),totoro:point(totoro)})
      const draw=(mesh,matrix=I)=>renderer.draw(mesh,matrix)
      draw(this.sky)
      const target=clamp(state.mouth || 0,0,1)
      this.listen=approach(this.listen,Number(!!state.listening),7,dt)
      this.mouth=approach(this.mouth,target,target>this.mouth?32:21,dt)
      this.attention=approach(this.attention,Number(!!state.engaged),6,dt)
      const toward=atan2(view.eye[0]-totoro.x,view.eye[2]-totoro.z)
      // Rotate only the displayed pose. Walking and collision stay independent.
      const yaw=this.facing=turn(this.facing??totoro.yaw,state.engaged?toward:totoro.yaw,9,dt)
      this.mei(draw,child,this.time,this.attention>.45)
      this.totoro(draw,{...totoro,yaw},this.time,{listen:this.listen,mouth:this.mouth})
      const index=Math.round(child.z/16)
      for(const [i,mesh] of this.sections) if (abs(i-index)>3) {
        renderer.dispose(mesh)
        this.sections.delete(i)
        this.actorsState.delete(i)
      }
      const lanternHalos=[],splashes=[]
      for(const delta of [0,1,-1,2,-2,3,-3]) {
        if (delta*view.forward[2]<-1.26) continue
        const i=index+delta
        if(!this.sections.has(i)) this.sections.set(i,buildSection(i,utils))
        draw(this.sections.get(i))

        // Populate living Miyazaki woodland characters deterministically per section.
        const start=16*i-8
        const ph=(i*1.73)%TAU
        let st=this.actorsState.get(i)
        if (!st) {st={wave:0,yaw:0,shy:0};this.actorsState.set(i,st)}

        // 1. Mei's family (Satsuki, Tatsuo, Yasuko) appearing every 2nd section to greet Mei.
        if (abs(i)%2===0) {
          const zFam=start+11.5
          if (abs(crossing(zFam))>8.4) {
            const side=abs(i)%4===0?1:-1
            const xFam=centre(zFam)+side*(width(zFam)+1.15)
            const yFam=soil(xFam,zFam)
            if (yFam>-.15) {
              const distFam=hypot(child.x-xFam,child.z-zFam)
              const baseYaw=side>0?-PI*.55:PI*.55
              const lookYaw=distFam<14?atan2(child.x-xFam,child.z-zFam):baseYaw
              st.yaw=st.yaw?turn(st.yaw,lookYaw,4.5,dt):lookYaw
              st.wave=approach(st.wave,distFam<10?1:0,5.2,dt)
              const member=((Math.floor(i/2)%3)+3)%3
              this.family[member](draw,{x:xFam,y:yFam,z:zFam,yaw:st.yaw,phase:ph},this.time,st.wave)
            }
          }
        }

        // 2. Fishing Chu-Totoro & Chibi-Totoro along the stream bank!
        const zFish=start+5.6
        if (abs(crossing(zFish))>7.4) {
          const xBank=centre(zFish)+stream(zFish)+2.55
          const yBank=soil(xBank,zFish)
          if (yBank>-.22) {
            this.chu(draw,{x:xBank,y:yBank,z:zFish,yaw:-PI*.52,phase:ph},this.time,'fishing')
            const zMini=zFish+1.35
            const xMini=centre(zMini)+stream(zMini)+2.42
            const yMini=soil(xMini,zMini)
            if (yMini>-.22) {
              this.chibi(draw,{x:xMini,y:yMini,z:zMini,yaw:-PI*.48,phase:ph+1.2},this.time,'fishing')
            }
          }
        }

        // 3. Playful forest Chu-Totoro (with acorn sack) & hopping Chibi-Totoro on the right bank.
        const zSpirit=start+3.2
        if (abs(crossing(zSpirit))>7.6) {
          const xSp=centre(zSpirit)+width(zSpirit)+1.55
          const ySp=soil(xSp,zSpirit)
          if (ySp>-.15) {
            const look=atan2(child.x-xSp,child.z-zSpirit)
            if (abs(i)%2===1) this.chu(draw,{x:xSp,y:ySp,z:zSpirit,yaw:look,phase:ph+.6},this.time,'curious')
            else this.chibi(draw,{x:xSp-.25,y:ySp,z:zSpirit,yaw:look,phase:ph+2.1},this.time,'hopping')
          }
        }

        // 4. Susuwatari (Soot Sprites) near the stone lantern & mossy roots.
        const zLantern=start+10
        if (abs(crossing(zLantern))>10) {
          const xLantern=centre(zLantern)-3.13
          const yLantern=soil(xLantern,zLantern)
          lanternHalos.push(pose(xLantern,yLantern+.94,zLantern))
          const xSoot=xLantern-.65,zSoot=zLantern+.7
          const distSoot=hypot(child.x-xSoot,child.z-zSoot)
          st.shy=approach(st.shy,distSoot<4.5?1:0,4,dt)
          this.soot(draw,{x:xSoot,y:soil(xSoot,zSoot)+.08,z:zSoot,yaw:atan2(child.x-xSoot,child.z-zSoot),phase:ph},this.time,st.shy)
        }

        // 5. Stream wildlife: frogs on lily pads, jumping fish, butterflies & dragonflies!
        for(let f=0;f<2;f++) {
          const zFr=start+2.6+f*6.8
          const xFr=centre(zFr)+stream(zFr)+(f?-.55:.65)
          this.life.frog(draw,{x:xFr,y:-.30,z:zFr,yaw:PI*(.4+f*.8),phase:ph+f*2.1},this.time)
        }
        const zFsh=start+7.8
        const xFsh=centre(zFsh)+stream(zFsh)
        const splash=this.life.fish(draw,{x:xFsh,y:-.34,z:zFsh,yaw:0,phase:ph+1.5},this.time)
        if (splash) splashes.push(pose(splash.x,splash.y,splash.z))

        for(let b=0;b<2;b++) {
          const zB=start+4.5+b*7.5
          const xB=centre(zB)+(b?2.4:-2.2)
          this.life.butterfly(draw,{x:xB,y:elevation(xB,zB)+1.15,z:zB,phase:ph+b*2.7},this.time,abs(i)+b)
        }
        const zDf=start+9.2
        this.life.dragonfly(draw,{x:centre(zDf)+stream(zDf)+.6,y:.18,z:zDf,phase:ph+.9},this.time)
      }

      // 6. Distant Catbus (Nekobasu) bounding through the forest with headlight beams!
      const catPose=this.updateCatbus(child,dt)
      if (catPose) this.catbus.solid(draw,catPose,this.time)

      const glints=[]
      for(const star of stars) if (!this.found.has(star.id)) {
        const {x,y,z,phase}=star
        const h=y+.111*sin(this.time*2.38+phase)
        draw(this.star,pose(x,h,z,.83*sin(phase+this.time*1.45),.06,.16*sin(this.time)))
        glints.push(pose(x,h,z-.09))
      }
      renderer.glow(true)
      if (catPose) this.catbus.glow(draw,catPose,this.time)
      for(const matrix of glints) draw(this.glint,matrix)
      for(const matrix of lanternHalos) {
        const m=[...matrix]
        const pulse=(.55+.35*this.dusk+.65*this.night)*(.92+.08*sin(this.time*3.8+m[11]))
        m[0]=m[5]=m[10]=pulse
        draw(this.lanternHalo,m)
      }
      for(const matrix of splashes) draw(this.splashMote,matrix)
      this.sparks=this.sparks.filter(s=>this.time-s.t<.72)
      for(const {x,y,z,t} of this.sparks) for(let j=0;j<12;j++) {
        const age=this.time-t,a=j*2.4,r=age*1.27
        const mat=pose(x+sin(a)*r,y+(.6+j*.18-age*2.7)*age,z+r*cos(a))
        const scale=(.72-age)*.4
        mat[0]=mat[5]=mat[10]=scale
        draw(this.glint,mat)
      }
      for(const dz of [-1,0,1]) {
        const zOff=24*(Math.floor(child.z/24)+dz)
        draw(this.pollen,pose(sin(this.time*.28),.25*sin(this.time*.82),zOff))
        if (this.dusk>.15 || this.night>.15) {
          draw(this.fireflies,pose(cos(this.time*.42)*.7,.35*sin(this.time*1.3),zOff))
        }
      }
      renderer.glow(false)
    }
  }

  class WebGLStage {
    constructor(gl,problem) {
      this.gl=gl
      this.cache=new Map()
      const program=gl.createProgram()
      for (const [type,source] of [[gl.VERTEX_SHADER,shaders.vertex],[gl.FRAGMENT_SHADER,shaders.fragment]]) {
        const shader=gl.createShader(type)
        gl.shaderSource(shader,source)
        gl.compileShader(shader)
        if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader))
        gl.attachShader(program,shader)
        gl.deleteShader(shader)
      }
      gl.linkProgram(program)
      if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
      gl.useProgram(program)
      this.loc={}
      for(const name of ['model[0]','eye','right','up','forward','lens','clock','mei','totoro'])
        this.loc[name]=gl.getUniformLocation(program,name)
      gl.enable(gl.DEPTH_TEST)
      gl.depthFunc(gl.LEQUAL)
      gl.blendFunc(gl.SRC_ALPHA,gl.ONE)
      for (const [i,name] of ['earth','leaves','sky'].entries()) {
        const tex=gl.createTexture()
        const bind=()=>{
          gl.activeTexture(gl.TEXTURE0+i)
          gl.bindTexture(gl.TEXTURE_2D,tex)
        }
        bind()
        gl.uniform1i(gl.getUniformLocation(program,name),i)
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
        const fill=[[167,172,89,255],[27,79,49,0],[125,200,235,255]][i]
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(fill))
        const image=new Image()
        image.onload=()=>{
          try {
            bind()
            gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image)
            gl.generateMipmap(gl.TEXTURE_2D)
          } catch {problem()}
        }
        image.onerror=problem
        image.src=window.WalkArt?.[name] || 'art/'+name+'.webp'
      }
    }
    begin(uniforms) {
      const gl=this.gl
      gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight)
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
      for (const key of ['eye','right','up','forward','mei','totoro']) gl.uniform3fv(this.loc[key],uniforms[key])
      gl.uniform4fv(this.loc.lens,uniforms.lens)
      gl.uniform1f(this.loc.clock,uniforms.clock)
    }
    draw(mesh,matrix) {
      const gl=this.gl
      if(!this.cache.has(mesh)) {
        const vao=gl.createVertexArray()
        const vbo=gl.createBuffer(),ibo=gl.createBuffer()
        this.cache.set(mesh,{vao,vbo,ibo})
        gl.bindVertexArray(vao)
        gl.bindBuffer(gl.ARRAY_BUFFER,vbo)
        gl.bufferData(gl.ARRAY_BUFFER,mesh.vertices,gl.STATIC_DRAW)
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibo)
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,mesh.indices,gl.STATIC_DRAW)
        for(let i=0;i<4;i++) {
          gl.enableVertexAttribArray(i)
          gl.vertexAttribPointer(i,3,gl.FLOAT,false,48,12*i)
        }
      } else gl.bindVertexArray(this.cache.get(mesh).vao)
      gl.uniform4fv(this.loc['model[0]'],matrix)
      gl.drawElements(gl.TRIANGLES,mesh.indices.length,gl.UNSIGNED_INT,0)
    }
    glow(active) {
      const gl=this.gl
      gl.depthMask(!active)
      if(active) gl.enable(gl.BLEND)
      else gl.disable(gl.BLEND)
    }
    dispose(mesh) {
      const record=this.cache.get(mesh)
      if(!record) return
      this.gl.deleteVertexArray(record.vao)
      this.gl.deleteBuffer(record.vbo)
      this.gl.deleteBuffer(record.ibo)
      this.cache.delete(mesh)
    }
  }
  class Forest extends Scene {
    constructor(canvas,deck,trail,found) {
      super(trail,found)
      this.canvas=canvas
      this.deck=deck
      const setup=()=>{
        const problem=()=>{
          const msg=document.getElementById('graphicsError')
          msg.hidden=false
          msg.textContent='Orman yüklenemedi. Tek dosyalık oyunu aç veya yerel sunucuyu başlat.'
        }
        try {
          const gl=canvas.getContext('webgl2',{alpha:false,antialias:true})
          if (!gl) throw Error('WebGL 2 unavailable')
          this.renderer=new WebGLStage(gl,problem)
          document.getElementById('graphicsError').hidden=true
        } catch(error) {
          console.error(error)
          document.getElementById('graphicsError').hidden=false
        }
      }
      canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();this.renderer=null})
      canvas.addEventListener('webglcontextrestored',setup)
      setup()
    }
    point(x,y) {
      const r=this.canvas.getBoundingClientRect()
      return this.camera.pick((x-r.left)*2/r.width-1,1-(y-r.top)*2/r.height)
    }
    render(dt,state) {
      if(!this.renderer) return
      const c=this.canvas
      const {width:w,height:h}=c.getBoundingClientRect()
      if(!w || !h) return
      const ratio=Math.min(devicePixelRatio||1,2,Math.sqrt(3200000/(w*h)))
      const width=Math.round(w*ratio),height=Math.round(h*ratio)
      if(c.width!==width||c.height!==height) {c.width=width;c.height=height}
      this.paint(this.renderer,dt,w/h,this.deck.getBoundingClientRect().top/h,state)
    }
  }
  if(node) module.exports={Scene,Camera,WebGLStage,Forest}
  else window.Forest=Forest
})()
