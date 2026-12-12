import test from 'node:test'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {createRequire} from 'node:module'
import core from '../public/core.js'
import book from '../public/book.js'
const {Reader,Trail,cap,distance,answer}=core
const {chapters,pages}=book
globalThis.self=globalThis
const Web3=createRequire(import.meta.url)('../public/vendor/web3.min.js')

class Narrator {
  reads=[]
  read(text,word,done) { this.reads.push({text,word,done}) }
  stop() { this.stops=(this.stops || 0)+1 }
}

test('WASD movement stays on the trail and the companion radius holds at variable frame rates',()=>{
  const t=new Trail()
  let reached=false
  for (let frame=0;frame<8000;frame++) {
    const dx=Math.floor(frame/1350)%2 ? 1 : -1
    t.step([.033,.01,1/60,.09][frame%4],dx,Math.round(Math.sin(frame/330)),true)
    assert.ok(distance(t.child,t.totoro)<=cap+1e-10)
    for (const actor of [t.child,t.totoro]) {
      assert.ok(Math.abs(actor.x-core.centre(actor.z))<=core.edge(actor.z)+1e-9)
      assert.equal(actor.y,core.elevation(actor.x,actor.z))
    }
    if (t.limit) reached=true
  }
  assert.ok(reached)
  const x=t.child.x
  for (let i=0;i<350;i++) t.step(.016,0,0)
  assert.equal(t.child.x,x)
  assert.ok(distance(t.child,t.totoro)<3)
})

test('all 24 Web3 stars are distinct, deterministic, reachable and collectible only once',()=>{
  const found=new Set()
  assert.equal(Web3.version,'1.10.4')
  for (const [i,chapter] of chapters.entries()) {
    const trail=new Trail()
    trail.load(i,chapter.seed,Web3.utils)
    const all=trail.stars
    trail.load(i,chapter.seed,Web3.utils)
    assert.deepEqual(trail.stars,all)
    for (const star of all) {
      assert.match(star.id,/^0x[0-9a-f]{64}$/)
      for (let tick=0;tick<500 && distance(trail.child,star)>.15;tick++) {
        trail.step(1/60,Math.sign(star.x-trail.child.x),Math.sign(star.z-trail.child.z))
      }
      assert.equal(trail.collect(found).id,star.id)
      assert.equal(trail.collect(found),undefined)
    }
  }
  assert.equal(found.size,24)
  // Captured from the original English edition, before localizing its titles.
  assert.equal(createHash('sha256').update([...found].join(',')).digest('hex'),
    'a16e9595eaf8f2056dc4d0e11d3964a36ff110213ebc5ee600c17506c555f7b8')
})

test('question suspends playback, holds across tab changes, and resumes at the interrupted word',()=>{
  const speech=new Narrator()
  const r=new Reader(pages,speech,()=>{})
  r.play()
  const first=speech.reads[0]
  const start=first.text.indexOf('Sahra')
  assert.ok(start>0)
  first.word(start)
  r.hold('question')
  r.hold('hidden')
  first.done()
  r.release('question')
  assert.equal(r.active,false)
  assert.equal(r.index,0)
  r.release('hidden')
  assert.equal(speech.reads.at(-1).text,first.text.slice(start))
  first.done()
  assert.equal(r.index,0)
  speech.reads.at(-1).done()
  assert.equal(r.index,1)
  r.pause()
  r.hold('question')
  r.release('question')
  assert.equal(r.playing,false)
})

test('all passages play exactly once, the last one ends cleanly, and replay resets',()=>{
  const speech=new Narrator()
  const r=new Reader(pages,speech,()=>{})
  r.play()
  for (const page of pages) {
    const latest=speech.reads.at(-1)
    assert.equal(latest.text,page.text)
    latest.done()
  }
  assert.equal(speech.reads.length,pages.length)
  assert.equal(r.finished,true)
  assert.equal(r.active,false)
  r.play()
  assert.equal(r.index,0)
  assert.equal(r.active,true)
})

test('jumping mid-question cannot let an old callback skip the next chapter',()=>{
  const speech=new Narrator()
  const r=new Reader(pages,speech,()=>{})
  r.play()
  r.hold('panel')
  r.jump(22)
  speech.reads[0].done()
  r.release('panel')
  assert.equal(r.index,22)
  assert.equal(speech.reads[1].text,pages[22].text)
})

test('each built-in question gets its own relevant answer',()=>{
  const words=['motor','baobab','gururlu','fenerci','bahçede','tilki','kuyu','kavuştuğuna']
  chapters.forEach((c,i)=>assert.match(answer(c.question),new RegExp(words[i],'i')))
  assert.match(answer('Başka ne sorabilirim?'),/henüz bilmiyorum/)
  assert.match(answer('TİLKİ NE ANLATTI?'),/Tilki/)
  assert.match(answer('Pilot nicin colde kaldi?'),/motor/)
  assert.match(answer('What did the fox teach him?'),/Tilki/)
})

function voiceHarness() {
  const events=[]
  const issued=[]
  const window={}
  const context={
    window, AbortController, Grove:core,
    AudioGarden:{Speaker:Narrator},
    setTimeout:(fn,ms)=>{const timer={fn,ms};issued.push(timer);return timer},
    clearTimeout:t=>{if(t)t.cleared=true}
  }
  runInNewContext(readFileSync(new URL('../public/voice.js',import.meta.url),'utf8'),context)
  const q=new window.Question({settings:{},page:0,
    update:(stage,text)=>events.push([stage,text]),
    complete:()=>events.push('completed'), failed:msg=>events.push(['failed',msg])})
  return {q,events,issued,context}
}

test('Realtime turns off the microphone and waits for actual audio playback, not response.done',()=>{
  const {q,events,issued}=voiceHarness()
  let stopped=false
  q.stream={getTracks:()=>[{stop:()=>{stopped=true}}]}
  q.event({type:'input_audio_buffer.speech_stopped'})
  assert.ok(stopped)
  q.event({type:'response.output_audio_transcript.delta',delta:'A tiny '})
  q.event({type:'response.output_audio_transcript.delta',delta:'planet.'})
  assert.deepEqual(events.at(-1),['answer','A tiny planet.'])
  q.event({type:'response.done',response:{status:'completed'}})
  assert.equal(q.closed,false)
  assert.equal(events.includes('completed'),false)
  q.event({type:'output_audio_buffer.stopped'})
  assert.equal(issued.at(-1).ms,700)
  issued.at(-1).fn()
  assert.equal(q.closed,true)
  assert.equal(events.at(-1),'completed')
  q.event({type:'error'})
  assert.equal(events.at(-1),'completed')
})

test('cancelled speech and microphone prompts cannot restart or leak into a new turn',async()=>{
  const {q,events,context}=voiceHarness()
  let resolveMic,stopped=false
  context.RTCPeerConnection=class {close(){}}
  context.document={body:{append(){}},createElement:()=>({pause(){},remove(){}})}
  context.navigator={mediaDevices:{getUserMedia:()=>new Promise(r=>{resolveMic=r})}}
  const pending=q.start(true)
  q.close()
  resolveMic({getTracks:()=>[{stop:()=>{stopped=true}}]})
  await pending
  assert.ok(stopped)
  assert.equal(events.length,1)
  assert.equal(events[0][0],'connecting')
})

test('built-in Q&A finishes only when the spoken answer ends',async()=>{
  const {q,events}=voiceHarness()
  await q.start(false,'Tilki ona ne öğretti?')
  assert.equal(q.speaker.reads.length,1)
  assert.match(q.speaker.reads[0].text,/Tilki/)
  assert.equal(q.closed,false)
  q.speaker.reads[0].done()
  assert.equal(events.at(-1),'completed')
})

function fakeRealtime(h, result={model:'gpt-4o-mini-realtime',sdp:'v=0'}) {
  const channel={sent:[],send(data){this.sent.push(JSON.parse(data))},close(){this.closed=true}}
  const track={enabled:true,stop(){this.stopped=true}}
  const state={channel,track,micRequests:0}
  h.context.document={body:{append(){}},createElement:()=>({pause(){},remove(){}})}
  h.context.navigator={mediaDevices:{getUserMedia:async()=>{
    state.micRequests++
    return {getTracks:()=>[track],getAudioTracks:()=>[track]}
  }}}
  h.context.RTCPeerConnection=class {
    addTransceiver(type,options){state.direction=options.direction}
    addTrack(t){assert.equal(t.enabled,false)}
    createDataChannel(){return channel}
    async createOffer(){return {type:'offer',sdp:'v=0'}}
    async setLocalDescription(sdp){this.localDescription=sdp}
    async setRemoteDescription(sdp){state.answer=sdp}
    close(){state.closed=true}
  }
  h.context.fetch=async(url,options)=>{
    assert.equal(url,'/api/session')
    assert.deepEqual(JSON.parse(options.body),{sdp:'v=0',page:0})
    return Response.json(result,{status:result.error?502:200})
  }
  return state
}

test('connection check waits for session.created and sends no question or microphone audio',async()=>{
  const harness=voiceHarness()
  const state=fakeRealtime(harness)
  await harness.q.start(true,'',true)
  assert.equal(state.direction,'recvonly')
  assert.equal(state.answer.type,'answer')
  state.channel.onopen()
  assert.equal(harness.q.closed,false)
  state.channel.onmessage({data:JSON.stringify({type:'session.created'})})
  assert.equal(state.micRequests,0)
  assert.deepEqual(state.channel.sent,[])
  assert.equal(state.closed,true)
  assert.equal(harness.events.at(-1),'completed')
})

test('live microphone starts on the open channel and stops when the question ends',async()=>{
  const h=voiceHarness()
  const state=fakeRealtime(h)
  await h.q.start(true)
  assert.equal(state.micRequests,1)
  assert.equal(state.track.enabled,false)
  state.channel.onopen()
  assert.equal(state.track.enabled,true)
  h.q.event({type:'input_audio_buffer.speech_stopped'})
  assert.equal(state.track.stopped,true)
  assert.equal(h.events.at(-1)[0],'thinking')
  h.q.close()
})

test('rejected API key is reported privately and never shown as connected',async()=>{
  const h=voiceHarness()
  const state=fakeRealtime(h,{error:'key'})
  await h.q.start(true,'',true)
  assert.equal(state.closed,true)
  assert.equal(h.events.at(-1)[0],'failed')
  assert.match(h.events.at(-1)[1],/API anahtarını kabul etmedi/)
  assert.ok(!h.events.includes('completed'))
})
