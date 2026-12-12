import test from 'node:test'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {runInContext,createContext} from 'node:vm'
import {build} from '../standalone.mjs'
import core from '../public/core.js'
import form from '../public/mesh.js'
import characters from '../public/characters.js'
import landscape from '../public/landscape.js'
import forest from '../public/forest.js'
import book from '../public/book.js'

globalThis.self=globalThis
const {utils}=createRequire(import.meta.url)('../public/vendor/web3.min.js')
const {Camera,Scene}=forest
const {Trail,centre,elevation}=core

function checkMesh(mesh) {
  assert.equal(mesh.vertices.length%12,0)
  assert.equal(mesh.indices.length%3,0)
  assert.ok(mesh.vertices.every(Number.isFinite))
  assert.ok(mesh.indices.every(i=>i<mesh.vertices.length/12))
}

test('the Web3 grove is repeatable, including behind spawn, with continuous terrain',()=>{
  const a=landscape.buildSection(-1,utils),b=landscape.buildSection(0,utils)
  checkMesh(a)
  checkMesh(b)
  assert.deepEqual(a,landscape.buildSection(-1,utils))
  assert.notDeepEqual(a,b)
  const seam=mesh=>{
    const pts=[]
    for(let i=0;i<mesh.vertices.length;i+=12) {
      if(mesh.vertices[i+9]===1 && mesh.vertices[i+2]===-8)
        pts.push(mesh.vertices.slice(i,i+12))
    }
    return pts
  }
  assert.ok(seam(a).length>10)
  assert.deepEqual(seam(a),seam(b))
  for(let z=-130;z<135;z+=.125) {
    const x=centre(z)
    if(core.onBridge(z)) {
      assert.equal(elevation(x,z),core.bridgeY(z))
    } else {
      assert.ok(Math.abs(landscape.soil(x,z)-elevation(x,z))<1e-8)
    }
  }
})

test('camera movement and pointer rays remain in world space when orbiting',()=>{
  const trail=new Trail(),cam=new Camera()
  const view=cam.frame(trail.child,1/60,1.6,.76)
  const delta=form.sub([trail.child.x,trail.child.y,trail.child.z],view.eye)
  const dot=v=>v.reduce((sum,val,i)=>sum+val*delta[i],0)
  const x=dot(view.right)*view.lens[0]/dot(view.forward)
  const y=dot(view.up)*view.lens[1]/dot(view.forward)
  assert.ok(y>-.53 && y<-.2)
  assert.ok(core.distance(cam.pick(x,y),trail.child)<.05)
  assert.equal(cam.pick(0,.98),null)
  const right=cam.move(1,0)
  cam.drag(-Math.PI/.0106,32)
  const [dx,dz]=cam.move(0,1)
  assert.ok(Math.hypot(dx-right[0],dz-right[1])<1e-8)
  cam.reset()
  for(let i=0;i<165;i++) cam.frame(trail.child,1/60,.52,.66)
  assert.ok(Math.abs(cam.yaw-core.tangent(0))<.001)
})

test('both characters are articulated, three-dimensional and animate when walking',()=>{
  const trail=new Trail()
  for(const [builder,actor] of [[characters.mei,trail.child],[characters.totoro,trail.totoro]]) {
    const rig=builder(),idle=[],walk=[],points=[]
    rig((mesh,model)=>{
      checkMesh(mesh)
      idle.push(model)
      for(let i=0;i<mesh.vertices.length;i+=12) points.push(form.transform(model,mesh.vertices.slice(i,i+3)))
    },actor,1.23,false)
    for(let i=0;i<3;i++) {
      const values=points.map(p=>p[i])
      assert.ok(Math.max(...values)-Math.min(...values)>.35)
    }
    rig((mesh,model)=>walk.push(model),{...actor,stride:1,phase:1.37},1.23,false)
    assert.ok(idle.length>=8)
    assert.ok(walk.filter((model,i)=>model.some((n,j)=>n!==idle[i][j])).length>=6)
  }
})

test('a long forward walk clears several bridges and releases distant geometry',()=>{
  const trail=new Trail(),scene=new Scene(trail,new Set())
  trail.load(0,book.chapters[0].seed,utils)
  let freed=0
  const stage={begin(){},draw(){},dispose(){freed++},glow(){}}
  for(let i=0;i<6300;i++) {
    if(i%300===0) {
      scene.paint(stage,1/60,1.6,.77)
      assert.ok(scene.sections.size<=7)
    } else scene.camera.frame(trail.child,1/60,1.6,.77)
    trail.step(1/60,...scene.camera.move(0,1))
    const z=trail.totoro.z
    assert.ok(Math.abs(trail.totoro.x-centre(z))<=core.edge(z)-.69+1e-9)
    assert.ok(core.distance(trail.child,trail.totoro)<=core.cap)
  }
  assert.ok(trail.child.z>218)
  assert.ok(freed>=9)
})

// Execute the actual HTML export and WebGL buffer setup with a simulated DOM.
// Native shader rendering is a separate visual check.
test('export starts, draws, walks, asks Totoro, resumes the story and changes chapters',()=>{
  const markup=build(),elements=new Map(),listeners={},frames=[],timers=[]
  const stub=()=>({
    classList:{items:new Set(),toggle(c,on){if(on)this.items.add(c);else this.items.delete(c)},remove(c){this.items.delete(c)}},
    style:{setProperty(){}},children:[],
    append(el){this.children.push(el)},addEventListener(){},replaceChildren(){this.children=[]},
    setAttribute(k,v){this[k]=v},getBoundingClientRect(){return {left:0,top:599,width:1280,height:760}},
    querySelector:stub,click(){this.onclick()},showModal(){this.open=true},close(){this.open=false}
  })
  for(const [,id] of markup.matchAll(/\bid="([^"]+)"/g)) elements.set(id,stub())
  const ui=id=>elements.get(id)
  let draws=0,uploads=0,rec
  const gl=new Proxy({
    getShaderParameter:()=>true,getProgramParameter:()=>true,
    createBuffer:()=>({}),createVertexArray:()=>({}),
    bufferData(type,values){assert.ok(ArrayBuffer.isView(values));uploads++},
    drawElements(type,length){assert.ok(length>0);draws++}
  },{get:(g,k)=>g[k]??(/^[A-Z_0-9]+$/.test(k)?1:()=>{})})
  ui('forest').getBoundingClientRect=()=>({left:0,top:0,width:1280,height:760})
  ui('forest').getContext=type=>type==='webgl2'?gl:null
  const listen=(event,handler)=>{listeners[event]=handler}
  const document={getElementById:ui,documentElement:stub(),createElement:stub,
    querySelectorAll:()=>[],querySelector:stub,addEventListener:listen}
  const env={document,addEventListener:listen,SpeechRecognition:class {
    start(){rec=this}
    abort(){this.closed=true}
  },Image:class {set src(url){
    assert.ok(url.startsWith('data:image/webp'))
    this.onload()
  }},requestAnimationFrame:fn=>frames.push(fn),location:{protocol:'file:'},
  setTimeout(fn){timers.push(fn);return fn},clearTimeout(){},clearInterval,setInterval,
  console,TextDecoder,TextEncoder,AbortController,URL,atob,btoa,structuredClone,performance,devicePixelRatio:1}
  env.window=env.self=env
  const context=createContext(env)
  for(const [,script] of markup.matchAll(/<script>([\s\S]*?)<\/script>/g)) runInContext(script,context)
  const start=performance.now()
  const frame=i=>frames.shift()(start+i*16.67)
  const key=code=>listeners.keydown({code,preventDefault(){}})
  frame(0)
  assert.ok(draws>20 && uploads>30)
  assert.match(ui('line').textContent,/Sahra Çölü/)
  assert.equal(ui('progress').children.length,8)
  key('KeyW')
  for(let i=1;i<225;i++) frame(i)
  listeners.keyup({code:'KeyW'})
  assert.equal(ui('count').textContent,1)
  assert.match(ui('toggle').title,/duraklat/)
  key('KeyQ')
  assert.ok(!ui('panel').open)
  assert.match(ui('line').textContent,/hazırlanıyor/)
  rec.onstart()
  assert.match(ui('line').textContent,/dinliyorum/)
  frame(225)
  key('KeyQ')
  assert.ok(rec.closed)
  rec.onstart()
  assert.match(ui('line').textContent,/Sahra/)
  key('KeyQ')
  rec.onstart()
  assert.ok(rec.interimResults)
  const hear=(text,isFinal)=>rec.onresult({results:[Object.assign([{transcript:text}],{isFinal})]})
  hear('Pilot nerede',false)
  assert.equal(ui('speaker').textContent,'Mei')
  assert.ok(ui('caption').classList.items.has('mei'))
  assert.equal(ui('line').textContent,'Pilot nerede')
  assert.ok(ui('ask').classList.items.has('listening'))
  rec.onspeechend()
  assert.ok(!ui('ask').classList.items.has('listening'))
  hear('Pilot neden yalnızdı?',true)
  assert.equal(ui('line').textContent,'Pilot neden yalnızdı?')
  assert.equal(ui('speaker').textContent,'Mei')
  timers.at(-1)()
  assert.match(ui('line').textContent,/motor/)
  assert.equal(ui('speaker').textContent,'Totoro')
  assert.ok(!ui('caption').classList.items.has('mei'))
  key('KeyW')
  frame(226)
  timers.at(-1)()
  timers.at(-1)()
  const reply=ui('line').textContent
  assert.match(reply,/motor/)
  assert.equal(ui('walkHint').hidden,false)
  // No automatic restart for old keys, auto-walk, camera, a menu or a cancelled follow-up.
  ui('auto').checked=true
  ui('auto').onchange()
  key('KeyR')
  for(let i=227;i<240;i++) frame(i)
  key('Escape')
  ui('close').onclick()
  key('KeyQ')
  rec.onstart()
  hear('İkinci soru',false)
  key('Escape')
  assert.equal(ui('line').textContent,reply)
  assert.equal(ui('walkHint').hidden,false)
  listeners.keyup({code:'KeyW'})
  key('ArrowUp')
  assert.equal(ui('line').textContent,reply)
  frame(240)
  listeners.keyup({code:'ArrowUp'})
  assert.equal(ui('walkHint').hidden,true)
  assert.match(ui('line').textContent,/Sahra/)
  key('KeyT')
  assert.equal(ui('writing').hidden,false)
  assert.ok(!ui('panel').open)
  ui('suggest').onclick()
  assert.equal(ui('speaker').textContent,'Mei')
  assert.equal(ui('line').textContent,book.chapters[0].question)
  timers.at(-1)()
  assert.equal(ui('speaker').textContent,'Totoro')
  assert.match(ui('line').textContent,/motor/)
  timers.at(-1)()
  timers.at(-1)()
  assert.ok(!ui('panel').open)
  assert.equal(ui('walkHint').hidden,false)
  const canvas=ui('forest')
  canvas.setPointerCapture=()=>{}
  canvas.onpointerdown({isPrimary:true,button:0,pointerId:1,clientX:640,clientY:475})
  canvas.onpointerup({isPrimary:true,pointerId:1,clientX:640,clientY:475,timeStamp:4000})
  frame(241)
  assert.equal(ui('walkHint').hidden,true)
  assert.match(ui('toggle').title,/duraklat/)
  key('KeyN')
  assert.match(ui('line').textContent,/motoru bozulmuş/)
  key('KeyC')
  ui('chapterList').children[7].onclick()
  assert.equal(ui('chapter').textContent,'8. Bölüm')
  frame(242)
})

test('both paws lift to ear height and the talking mouth opens continuously',()=>{
  const rig=characters.totoro()
  const pose=state=>{
    const matrices=new Map()
    rig((mesh,m)=>{
      assert.ok(m.every(Number.isFinite))
      if (!matrices.has(mesh)) matrices.set(mesh,[])
      matrices.get(mesh).push(m)
    },{x:0,y:0,z:0,stride:0,yaw:0,phase:0},0,state)
    return matrices
  }
  const rest=pose({}),raised=pose({listen:1}),a=pose({mouth:.2}),b=pose({mouth:.9})
  const hands=[...rest.keys()].find(mesh=>rest.get(mesh).length===2 &&
    rest.get(mesh).every(m=>m[7]>1.36 && m[7]<1.4))
  assert.ok(hands)
  for (const m of raised.get(hands)) {
    assert.ok(m[7]>2.48 && Math.abs(m[3])<.75)
    assert.ok(m[11]<.12)
  }
  const mouth=[...a.keys()].find(mesh=>!rest.has(mesh))
  assert.ok(b.get(mouth)[0][5]>a.get(mouth)[0][5]*2)
})

test('question framing keeps raised ears and paws in view when approaching from behind',()=>{
  for (const aspect of [1.7,.55]) for (const [x,z] of [[-2.6,0],[1.5,-2],[-1,-2.4],[1.9,2]]) {
    const p={x:0,y:0,z:0},m={x,y:0,z},cam=new Camera()
    cam.free=true
    const initial=cam.frame(p,1/60,aspect,.74)
    let frame=initial
    for (let i=0;i<90;i++) frame=cam.frame(p,1/60,aspect,.74,m)
    for (const side of [-1,1]) {
      const delta=form.sub([x+side*1.05,2.99,z],frame.eye)
      const dot=v=>v.reduce((sum,val,i)=>sum+val*delta[i],0)
      assert.ok(Math.abs(dot(frame.right)*frame.lens[0]/dot(frame.forward))<1)
      assert.ok(dot(frame.up)*frame.lens[1]/dot(frame.forward)<1)
    }
    assert.deepEqual(cam.move(0,1),[0,1])
    for(let i=0;i<110;i++) frame=cam.frame(p,1/60,aspect,.74)
    assert.ok(Math.hypot(...form.sub(initial.eye,frame.eye))<.001)
  }
})
