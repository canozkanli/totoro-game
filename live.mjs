// Local, interactive launch only. Never pass a user's key in a URL or command argument.
import {createInterface} from 'node:readline/promises'
import {Writable} from 'node:stream'
import {spawn} from 'node:child_process'
import {existsSync} from 'node:fs'
import {once} from 'node:events'
import {pathToFileURL} from 'node:url'
import {gameServer} from './server.mjs'

export async function privatePrompt(input=process.stdin, output=process.stdout) {
  if (!input.isTTY) throw new Error('Use an interactive terminal or set OPENAI_API_KEY.')
  output.write('OpenAI API key (hidden, this session only): ')
  // Readline switches the terminal to raw mode. Discard all echo and repaint events.
  const sink=new Writable({write(_data,_encoding,done){done()}})
  const rl=createInterface({input,output:sink,terminal:true,historySize:0})
  const controller=new AbortController()
  rl.once('SIGINT',()=>controller.abort())
  try {
    const key=(await rl.question('',{signal:controller.signal})).trim()
    if (!key || /[\s\x00-\x1f\x7f]/.test(key)) throw new Error('Enter a valid API key on one line.')
    return key
  } finally {
    rl.close()
    sink.end()
    output.write('\n')
  }
}

export async function launch(env, prompt=privatePrompt, startServer=gameServer) {
  const port=Number(env.PORT || 4173)
  if (!Number.isInteger(port) || port<0 || port>65535) throw new Error('Invalid local port.')
  const credentials={OPENAI_API_KEY:env.OPENAI_API_KEY?.trim() || await prompt(),
    REALTIME_MODEL:env.REALTIME_MODEL,REALTIME_FALLBACK_MODEL:env.REALTIME_FALLBACK_MODEL}
  const server=startServer(credentials)
  try {
    server.listen(port,'127.0.0.1')
    await once(server,'listening')
  } catch (error) {
    if (error.code!=='EADDRINUSE') throw error
    // Never open a different process already listening on this port.
    server.listen(0,'127.0.0.1')
    await once(server,'listening')
  }
  return {server,url:'http://127.0.0.1:'+server.address().port+'/#voice'}
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) {
  try {
    const config=new URL('.env',import.meta.url)
    if (existsSync(config)) process.loadEnvFile(config)
    console.log('\nThe Little Prince · Live voice')
    console.log('Use an OpenAI API key from https://platform.openai.com/api-keys')
    console.log('Narration and answers use paid AI audio. Do not share your key in chat.')
    console.log('Çocukların kişisel verilerini göndermeden önce OpenAI veri saklama ayarlarını kontrol et.')
    console.log('https://developers.openai.com/api/docs/guides/safety-checks/under-18-api-guidance')
    const {url}=await launch(process.env)
    console.log('Open '+url+' and allow the microphone when you press Q to ask a question.')
    console.log('Leave this window open while playing. Press Control-C to stop.')
    if (process.platform==='darwin') {
      // Only send the loopback URL to the macOS browser launcher.
      const open=spawn('/usr/bin/open',[url],{stdio:'ignore',env:{HOME:process.env.HOME,PATH:'/usr/bin:/bin'}})
      open.on('error',()=>console.log('Open the address above in your browser.'))
    }
  } catch (error) {
    if (error.name==='AbortError') console.error('Setup cancelled.')
    else if (error.code==='EPERM' || error.code==='EACCES') console.error('This environment does not allow the local server to listen.')
    else console.error('Unable to start live voice. Check your private key entry, Node.js version and port.')
    process.exitCode=1
  }
}
