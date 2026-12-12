import test from 'node:test'
import assert from 'node:assert/strict'
import {Readable} from 'node:stream'
import {EventEmitter} from 'node:events'
import {gameServer,primary,fallback} from '../server.mjs'

const host='127.0.0.1:4173'
const env={OPENAI_API_KEY:'test-only-secret'}
const body=JSON.stringify({sdp:'v=0\r\ns=example',page:3})
// Use the real server's request listener in memory so tests never need keys or sockets.
function send(server,url='/api/session',method='POST',data=body,headers={}) {
  return new Promise((resolve,reject)=>{
    const request=Object.assign(Readable.from([data]),{method,url,headers:{
      'content-type':'application/json',host,origin:'http://'+host,...headers
    }})
    const response=Object.assign(new EventEmitter(),{
      writeHead(code,h){this.code=code;this.headers=h},
      end(value){resolve({code:this.code,headers:this.headers,body:String(value)})}
    })
    server.listeners('request')[0](request,response).catch(reject)
  })
}

test('file serving is scoped to the public game and the status route never reveals the key',async()=>{
  const server=gameServer(env)
  const home=await send(server,'/','GET')
  assert.match(home.body,/Küçük Prens/)
  for (const path of ['/.env','/.env.example','/../server.mjs','/test/game.test.mjs','/art/%2e%2e/server.mjs']) {
    assert.equal((await send(server,path,'GET')).code,404)
  }
  assert.equal((await send(server,'/art/portraits.webp','GET')).headers['Content-Type'],'image/webp')
  assert.equal((await send(server,'/api/status','GET')).body,'{"live":true}')
  assert.equal((await send(gameServer({}))).code,503)
})

test('bad origins and invalid or oversized requests are rejected before calling OpenAI',async()=>{
  let calls=0
  const server=gameServer(env,async()=>{calls++})
  const post=(data,headers)=>send(server,'/api/session','POST',data,headers)
  assert.equal((await post(body,{origin:'https://untrusted.example'})).code,403)
  assert.equal((await post(body,{host:'untrusted.example'})).code,403)
  assert.equal((await post('bad')).code,400)
  assert.equal((await post('x'.repeat(70000))).code,413)
  assert.equal((await post('{"page":-1,"sdp":"v=0"}')).code,400)
  assert.equal(calls,0)
})

test('first session uses requested model, audio, actual recent passage and no client API key',async()=>{
  let captured
  const server=gameServer(env,async(url,init)=>{
    captured={url,init,session:JSON.parse(init.body.get('session'))}
    return new Response('v=0\r\ns=answer',{status:201})
  })
  const result=await send(server)
  assert.equal(result.code,200)
  assert.equal(captured.url,'https://api.openai.com/v1/realtime/calls')
  assert.equal(captured.init.headers.Authorization,'Bearer '+env.OPENAI_API_KEY)
  assert.equal(captured.session.model,'gpt-4o-mini-realtime')
  assert.match(captured.session.instructions,/Türkçe yanıtla/)
  assert.match(captured.session.instructions,/Bana bir koyun çizer misin/)
  assert.match(captured.session.instructions,/Kumların Arasından Bir Ses/)
  assert.equal(captured.session.audio.input.turn_detection.create_response,true)
  assert.deepEqual(captured.session.output_modalities,['audio'])
  assert.equal(result.body.includes(env.OPENAI_API_KEY),false)
  assert.equal(JSON.parse(result.body).model,primary)
})

test('model availability errors alone trigger the configurable fallback',async()=>{
  const calls=[]
  const request=async(url,init)=>{
    const {model}=JSON.parse(init.body.get('session'))
    calls.push(model)
    return model===primary ? Response.json({error:{code:'model_not_found'}},{status:404}) : new Response('v=0')
  }
  const result=await send(gameServer(env,request))
  assert.deepEqual(calls,[primary,fallback])
  assert.equal(JSON.parse(result.body).model,fallback)
  const strict=await send(gameServer({...env,REALTIME_FALLBACK_MODEL:'none'},request))
  assert.equal(strict.code,502)
  assert.equal(calls.length,3)
  for (const status of [401,429,500]) {
    let n=0
    const bad=await send(gameServer(env,async()=>{n++;return new Response(env.OPENAI_API_KEY,{status})}))
    assert.equal(bad.code,502)
    assert.ok(!bad.body.includes(env.OPENAI_API_KEY))
    assert.equal(n,1)
  }
})

test('live setup errors convey a safe diagnostic without leaking server or API details',async()=>{
  for (const [status,code,expected] of [
    [401,'invalid_api_key','key'],[403,'permission_denied','access'],[429,'insufficient_quota','quota'],
    [429,'rate_limit','busy'],[400,'model_not_found','model'],[500,'internal_error','upstream']
  ]) {
    const response=await send(gameServer(env,async()=>Response.json(
      {error:{code,message:env.OPENAI_API_KEY}},{status})))
    assert.equal(response.code,502)
    assert.deepEqual(JSON.parse(response.body),{error:expected})
  }
  const failed=await send(gameServer(env,async()=>{throw Error('unreachable')}))
  assert.deepEqual(JSON.parse(failed.body),{error:'network'})
})

test('story and answers share a gentle voice, with no input detection for narration',async()=>{
  const sessions=[]
  const server=gameServer(env,async(url,init)=>{
    sessions.push(JSON.parse(init.body.get('session')))
    return new Response('v=0')
  })
  for (const opts of [{},{story:true},{story:true,english:true,speed:1.25},{english:true,speed:1.25}])
    await send(server,'/api/session','POST',JSON.stringify({...JSON.parse(body),...opts}))
  assert.ok(sessions.every(s=>s.audio.output.voice==='cedar'))
  assert.equal(sessions[0].audio.output.speed,sessions[1].audio.output.speed)
  assert.match(sessions[0].instructions,/İstanbul Türkçesi/)
  assert.match(sessions[1].instructions,/erkek sesi/)
  assert.equal(sessions[1].audio.input.turn_detection,null)
  assert.ok(sessions[2].audio.output.speed<=.84)
  assert.deepEqual(sessions[2].audio.output,sessions[3].audio.output)
  assert.match(sessions[3].instructions,/Answer in English/)
})

test('only spoken questions request transcription, with client-paced, concise responses',async()=>{
  const sessions=[]
  const server=gameServer(env,async(url,init)=>{
    sessions.push(JSON.parse(init.body.get('session')))
    return new Response('v=0')
  })
  for (const options of [{microphone:true},{microphone:true,english:true},{},{story:true,microphone:true}])
    await send(server,'/api/session','POST',JSON.stringify({...JSON.parse(body),...options}))
  assert.deepEqual(sessions.map(s=>s.audio.input.transcription?.language),['tr','en',undefined,undefined])
  assert.equal(sessions[0].audio.input.turn_detection.create_response,false)
  assert.equal(sessions[0].audio.input.transcription.model,'gpt-4o-mini-transcribe')
  assert.match(sessions[0].instructions,/Tek kısa cümle/)
  assert.match(sessions[0].instructions,/16 kelime/)
  assert.match(sessions[1].instructions,/16 words/)
  assert.doesNotMatch(sessions[3].instructions,/16 kelime/)
})
