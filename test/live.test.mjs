import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {PassThrough} from 'node:stream'
import {launch,privatePrompt} from '../live.mjs'

test('a credential prompt consumes a single line without displaying it or leaving raw mode enabled',async()=>{
  const input=new PassThrough()
  input.isTTY=true
  input.setRawMode=enabled=>{input.isRaw=enabled}
  const screen=[]
  const request=privatePrompt(input,{write:s=>screen.push(s)})
  input.write('temporary-test-value\r')
  assert.equal(await request,'temporary-test-value')
  assert.equal(input.isRaw,false)
  assert.ok(!screen.join('').includes('temporary-test-value'))
})

test('launcher passes a private key only to the server and opens a loopback URL',async()=>{
  const srv=new EventEmitter()
  const addresses=[]
  srv.listen=(port,host)=>{
    addresses.push([port,host])
    process.nextTick(()=>srv.emit('listening'))
  }
  srv.address=()=>({port:4173})
  const env={OTHER:'private value'}
  const result=await launch(env,async()=>'temporary-test-value',config=>{
    assert.equal(config.OPENAI_API_KEY,'temporary-test-value')
    assert.ok(!('OTHER' in config))
    return srv
  })
  assert.deepEqual(addresses,[[4173,'127.0.0.1']])
  assert.equal(result.url,'http://127.0.0.1:4173/#voice')
  assert.ok(!('OPENAI_API_KEY' in env))
})

test('launcher respects existing configuration and never opens another server on a busy port',async()=>{
  const srv=new EventEmitter()
  const attempts=[]
  srv.listen=(port,host)=>{
    attempts.push([port,host])
    process.nextTick(()=>port===0?srv.emit('listening'):srv.emit('error',{code:'EADDRINUSE'}))
  }
  srv.address=()=>({port:53129})
  const result=await launch({OPENAI_API_KEY:'existing-test-value',PORT:'6123'},
    ()=>assert.fail('unexpected prompt'),()=>srv)
  assert.deepEqual(attempts,[[6123,'127.0.0.1'],[0,'127.0.0.1']])
  assert.equal(result.url,'http://127.0.0.1:53129/#voice')
})
