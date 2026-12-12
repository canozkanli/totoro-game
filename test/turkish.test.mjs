import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createContext,runInContext} from 'node:vm'
import book from '../public/book.js'
import core from '../public/core.js'

const english={lang:'en-US',name:'Samantha',localService:true,default:true}
const turkish={lang:'tr_TR',name:'Yelda',localService:true}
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
  const {speaker,tick,calls,timers}=harness([english,{lang:'tr-TR',localService:false},turkish])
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

test('an English-only voice list does not force English pronunciation',()=>{
  const {speaker,tick,calls,warnings}=harness([english])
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
  const {settings,env,calls}=harness([turkish])
  const q=new env.Question({settings,page:0,update(){},complete(){},failed:assert.fail})
  await q.start(false)
  assert.equal(q.recognition.lang,'tr-TR')
  q.recognition.onresult({results:[[{transcript:'Küçük Prens neden bir koyun istedi?'}]]})
  assert.equal(calls[0].lang,'tr-TR')
  assert.match(calls[0].text,/baobab/)
  q.close()
})
