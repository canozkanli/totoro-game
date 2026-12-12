(() => {
  'use strict'
  const node=typeof module!=='undefined'
  const {Mesh,pose,I,cross,add,mul,TAU}=node?require('./mesh.js'):window.Form
  const {centre,edge,elevation,approach,turn,tangent,clamp}=node?require('./core.js'):window.Grove
  const {buildSection}=node?require('./landscape.js'):window.Landscape
  const actors=node?require('./characters.js'):window.Characters
  const shaders=node?require('./shaders.js'):window.GroveShaders
  const {sin,cos,PI}=Math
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
  class Scene {
    constructor(trail,found) {
      this.trail=trail
      this.found=found
      this.camera=new Camera()
      this.mei=actors.mei()
      this.totoro=actors.totoro()
      this.sky=meshSky()
      this.star=meshStar()
      this.pollen=pollen()
      this.glint=new Mesh(13)
      mote(this.glint,0,0,0,.5,0xffcf49)
      this.glint.seal()
      this.sections=new Map()
      this.time=0
      this.dusk=this.night=0
      this.listen=this.mouth=this.attention=0
      this.sparks=[]
    }
    switchTo(name) {
      this.mood=name
      if(!this.time) {
        this.night=Number(name==='lake')
        this.dusk=Number(name==='valley')
      }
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
      const toward=Math.atan2(view.eye[0]-totoro.x,view.eye[2]-totoro.z)
      // Rotate only the displayed pose. Walking and collision stay independent.
      const yaw=this.facing=turn(this.facing??totoro.yaw,state.engaged?toward:totoro.yaw,9,dt)
      this.mei(draw,child,this.time,this.attention>.45)
      this.totoro(draw,{...totoro,yaw},this.time,{listen:this.listen,mouth:this.mouth})
      const index=Math.round(child.z/16)
      for(const [i,mesh] of this.sections) if (Math.abs(i-index)>3) {
        renderer.dispose(mesh)
        this.sections.delete(i)
      }
      for(const delta of [0,1,-1,2,-2,3,-3]) {
        if (delta*view.forward[2]<-1.26) continue
        const i=index+delta
        if(!this.sections.has(i)) this.sections.set(i,buildSection(i,utils))
        draw(this.sections.get(i))
      }
      const glints=[]
      for(const star of stars) if (!this.found.has(star.id)) {
        const {x,y,z,phase}=star
        const h=y+.111*sin(this.time*2.38+phase)
        draw(this.star,pose(x,h,z,.83*sin(phase+this.time*1.45),.06,.16*sin(this.time)))
        glints.push(pose(x,h,z-.09))
      }
      renderer.glow(true)
      for(const matrix of glints) draw(this.glint,matrix)
      this.sparks=this.sparks.filter(s=>this.time-s.t<.72)
      for(const {x,y,z,t} of this.sparks) for(let j=0;j<12;j++) {
        const age=this.time-t,a=j*2.4,r=age*1.27
        const mat=pose(x+sin(a)*r,y+(.6+j*.18-age*2.7)*age,z+r*cos(a))
        const scale=(.72-age)*.4
        mat[0]=mat[5]=mat[10]=scale
        draw(this.glint,mat)
      }
      for(const dz of [-1,0,1]) draw(this.pollen,pose(sin(this.time*.28),.25*sin(this.time*.82),24*(Math.floor(child.z/24)+dz)))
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
      const ratio=Math.min(devicePixelRatio||1,1.6,Math.sqrt(2600000/(w*h)))
      const width=Math.round(w*ratio),height=Math.round(h*ratio)
      if(c.width!==width||c.height!==height) {c.width=width;c.height=height}
      this.paint(this.renderer,dt,w/h,this.deck.getBoundingClientRect().top/h,state)
    }
  }
  if(node) module.exports={Scene,Camera,WebGLStage,Forest}
  else window.Forest=Forest
})()
