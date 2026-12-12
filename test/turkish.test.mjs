import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createContext,runInContext} from 'node:vm'
import book from '../public/book.js'
import core from '../public/core.js'

const english={lang:'en-US',name:'Samantha',localService:true,default:true}
const female={lang:'tr_TR',name:'Yelda',localService:true}
const turkish={lang:'tr_TR',name:'Microsoft Tolga',localService:true}
const daniel={lang:'en-GB',name:'Daniel',localService:true}
function harness(voices) {
  const calls=[],timers=new Set(),listeners=new Set(),warnings=[]
  const env={
    speechSynthesis:{
      getVoices:()=>voices,
      speak:utterance=>calls.push(utterance),
      cancel(){},
      addEventListener(type,cb){listeners.add(cb)},
      removeEventListener(type,cb){listeners.delete(cb)}
    },
    SpeechSynthesisUtterance:class {constructor(text){this.text=text}},
    SpeechRecognition:class {start(){} abort(){}},
    AbortController,Grove:core,
    setTimeout(fn){timers.add(fn);return fn},
    clearTimeout(fn){timers.delete(fn)}
  }
  env.window=env
  const context=createContext(env)
  for(const file of ['sound','voice']) {
    runInContext(readFileSync(new URL('../public/'+file+'.js',import.meta.url),'utf8'),context)
  }
  const settings={spoken:true,muted:false,speed:1}
  const speaker=new env.AudioGarden.Speaker(settings,()=>warnings.push('unavailable'))
  const tick=()=>{
    const [fn]=timers
    assert.ok(fn)
    timers.delete(fn)
    fn()
  }
  return {calls,timers,listeners,warnings,speaker,tick,env,settings}
}

test('all 73 Turkish passages use the Turkish system voice and preserve their reading order',()=>{
  const {speaker,tick,calls,timers}=harness([english,daniel,female,{lang:'tr-TR',localService:false},turkish])
  assert.equal(book.pages.length,73)
  const reader=new core.Reader(book.pages,speaker,()=>{})
  reader.play()
  for (const [i,page] of book.pages.entries()) {
    assert.equal(calls.length,i+1)
    const utterance=calls[i]
    assert.equal(utterance.voice,turkish)
    assert.equal(utterance.lang,'tr-TR')
    assert.equal(utterance.text,page.text)
    assert.match(page.text,/[ÇĞİÖŞÜçğıöşü]/u)
    utterance.onend()
    tick()
  }
  assert.equal(reader.finished,true)
  assert.equal(timers.size,0)
})

test('late voice discovery is cancelled on a question and playback resumes at a Turkish word',()=>{
  const voices=[english]
  const {speaker,calls,listeners,timers}=harness(voices)
  const reader=new core.Reader(book.pages,speaker,()=>{})
  reader.play()
  assert.equal(listeners.size,1)
  reader.hold('panel')
  assert.equal(listeners.size,0)
  assert.equal(timers.size,0)
  reader.release('panel')
  voices.push(turkish)
  for (const notify of listeners) notify()
  assert.equal(calls.length,1)
  assert.equal(listeners.size,0)
  const word=calls[0].text.indexOf('incecik')
  assert.ok(word>0)
  calls[0].onboundary({name:'word',charIndex:word})
  reader.hold('panel')
  calls[0].onend()
  reader.release('panel')
  assert.match(calls[1].text,/^incecik bir sesle/)
  assert.equal(calls[1].lang,'tr-TR')
})

test('unknown or female-only voices leave captions active',()=>{
  const {speaker,tick,calls,warnings}=harness([english,female,{lang:'en-US',name:'Google US English Female'}])
  const reader=new core.Reader(book.pages,speaker,()=>{})
  reader.play()
  tick()
  assert.equal(calls.length,0)
  assert.equal(warnings.length,1)
  tick()
  tick()
  assert.equal(reader.index,1)
})

test('built-in voice questions request Turkish recognition and speak Turkish answers',async()=>{
  const {settings,env,calls,tick}=harness([turkish])
  const q=new env.Question({settings,page:0,update(){},complete(){},failed:assert.fail})
  await q.start(false)
  assert.equal(q.recognition.lang,'tr-TR')
  q.recognition.onresult({results:[[{transcript:'Küçük Prens neden bir koyun istedi?'}]]})
  assert.equal(calls.length,0)
  tick()
  assert.equal(calls[0].lang,'tr-TR')
  assert.match(calls[0].text,/baobab/)
  q.close()
})

test('English fallback uses all 73 matched passages and the same slow male voice for answers',async()=>{
  const {speaker,tick,calls,env,settings}=harness([female,english,daniel])
  const reader=new core.Reader(book.pages,speaker,()=>{})
  reader.play()
  for (const [i,page] of book.pages.entries()) {
    const u=calls[i]
    assert.equal(u.text,page.english)
    assert.notEqual(u.text,page.text)
    assert.equal(u.voice,daniel)
    assert.equal(u.lang,'en-GB')
    assert.ok(u.rate<.85)
    u.onend()
    tick()
  }
  assert.ok(reader.finished)
  const q=new env.Question({settings,speaker,page:0,update(){},complete(){},failed:assert.fail})
  await q.start(false,'Tilki ne söyledi?')
  tick()
  assert.match(calls.at(-1).text,/fox taught/)
  assert.equal(calls.at(-1).voice,daniel)
  for (const c of book.chapters) assert.doesNotMatch(core.answer(c.question,true),/not quite sure/)
  q.close()
})

test('system speech drives the jaw only while playing and does not resume on a late event',()=>{
  const {speaker,calls}=harness([turkish])
  speaker.read('Araba',()=>{},()=>{})
  assert.equal(speaker.level(),0)
  calls[0].onstart()
  assert.ok(speaker.level()>.4)
  calls[0].onboundary({name:'word',charIndex:3})
  assert.equal(speaker.level(),0)
  speaker.stop()
  calls[0].onstart()
  assert.equal(speaker.level(),0)
})

test('the question is visible as Mei and can be cancelled before an offline answer starts',async()=>{
  const {settings,env,calls,timers}=harness([turkish])
  const captions=[]
  const q=new env.Question({settings,page:0,update:(...args)=>captions.push(args),complete:assert.fail,failed:assert.fail})
  await q.start(false)
  q.recognition.onstart()
  q.recognition.onspeechstart()
  assert.deepEqual(captions.at(-1),['listening','…','Mei'])
  q.recognition.onspeechend()
  assert.deepEqual(captions.at(-1),['thinking','…','Mei'])
  q.recognition.onresult({results:[[{transcript:'Küçük Prens kim?'}]]})
  assert.deepEqual(captions.at(-1),['thinking','Küçük Prens kim?','Mei'])
  const [pending]=timers
  q.close()
  assert.equal(timers.size,0)
  pending()
  assert.equal(calls.length,0)
})
