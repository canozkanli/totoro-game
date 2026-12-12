// Run with Node 22.13+ from the project directory. No build or package installation needed.
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {existsSync} from 'node:fs'
import {fileURLToPath, pathToFileURL} from 'node:url'
import {extname, join} from 'node:path'
import book from './public/book.js'

const root = fileURLToPath(new URL('public/', import.meta.url))
const mime = {'.html':'text/html; charset=utf-8', '.css':'text/css', '.js':'text/javascript',
  '.webp':'image/webp', '.svg':'image/svg+xml', '.txt':'text/plain'}
const endpoint = 'https://api.openai.com/v1/realtime/calls'
export const primary = 'gpt-4o-mini-realtime'
export const fallback = 'gpt-realtime-2.1-mini'

function sessionFor(model, page, options) {
  const {chapter} = book.pages[page]
  const heard = book.pages.slice(Math.max(0, page - 4), page + 1).map(p => p.text).join(' ')
  const {story=false,english=false,speed=1,microphone=false}=options
  const voice=english?
    'Speak in slow, simple English. Use a warm, gentle male storytelling voice, with short pauses for small children.':
    'Yumuşak, sevimli ve tok bir erkek sesiyle, küçük bir çocuğa masal anlatır gibi yavaş konuş. Doğal İstanbul Türkçesi kullan. İngilizce aksan kullanma. Türkçedeki ı, i, ö, ü, ç, ş ve yumuşak g seslerine dikkat et. Mei adını Mey diye söyle.'
  return {
    type:'realtime', model,
    instructions: story?voice:[
      voice,
      'Sen Mei ile ormanda yürüyen, masal anlatan sevecen orman ruhu Totoro’sun.',
      english?'Answer in English about The Little Prince. Use one short, warm sentence. Add a second only if essential. At most 16 words total.':
      'Küçük Prens hakkındaki soruyu sıcak, doğal bir sesle Türkçe yanıtla. Tek kısa cümle kur. Çok gerekirse iki cümle kullan, toplam 16 kelimeyi geçme.',
      'Doğrudan cevap ver. Çocuğun kolayca anlayacağı gündelik sözcükler seç. Soruyu tekrarlama, övgüyle başlama, sona soru ekleme.',
      'Her yanıtta Mei diye seslenmen gerekmez.',
      'Kendi sözcüklerini kullan. Özellikle sorulmadıkça ileride olacakları anlatma. Öyküyü sürdürme.',
      'Küçük bir çocukla konuşuyorsun. Kişisel bilgi isteme veya tekrarlama. Korkutucu ayrıntılara girme.',
      'Konu farklıysa nazikçe masala dön. Soruyu anlamadıysan tekrar etmesini iste.',
      'Mei anlatımı şu bölümde durdurdu. Bölüm ' + (chapter + 1) + ', ' + book.chapters[chapter].title + '.',
      'Son dinlediği kısım şöyleydi. ' + heard
    ].join(' '),
    output_modalities:['audio'],
    audio:{
      input:{
        transcription:microphone && !story ? {
          model:'gpt-4o-mini-transcribe',language:english?'en':'tr'
        }:undefined,
        turn_detection:story?null:{type:'server_vad', silence_duration_ms:1050, prefix_padding_ms:350,
          // For a spoken question the client shows Mei's words before requesting the reply.
          create_response:!microphone,interrupt_response:false}
      },
      output:{voice:'cedar',speed:english?Math.min(.84,.8*speed):.9*speed}
    }
  }
}

// A retry is only appropriate on a model availability error. Never retry a rate limit or a bad key.
async function exchange(offer, page, env, request, signal, options) {
  const model = env.REALTIME_MODEL || primary
  const next = env.REALTIME_FALLBACK_MODEL || fallback
  const models = next === 'none' || model === next ? [model] : [model, next]
  for (const id of models) {
    const form = new FormData()
    form.set('sdp',offer)
    form.set('session', JSON.stringify(sessionFor(id,page,options)))
    const result = await request(endpoint, {
      method:'POST', headers:{Authorization:'Bearer ' + env.OPENAI_API_KEY, Accept:'application/sdp'},
      body:form, redirect:'error', signal
    })
    const body = await result.text()
    if (result.ok && body.startsWith('v=0')) return {sdp:body, model:id}
    let error
    try { error = JSON.parse(body).error } catch { /* Never forward upstream error bodies. */ }
    const unavailable = [400,403,404,410,422].includes(result.status) &&
      (['model_not_found','unsupported_model','model_deprecated','invalid_model'].includes(error?.code)
        || error?.param === 'model' || /model.+(unavailable|not found|not exist|not supported|deprecated|invalid|access)|invalid model/i.test(error?.message || ''))
    if (unavailable) continue
    if (result.status===401) return {error:'key'}
    if (result.status===403) return {error:'access'}
    if (error?.code==='insufficient_quota') return {error:'quota'}
    if (result.status===429) return {error:'busy'}
    return {error:'upstream'}
  }
  return {error:'model'}
}

export function gameServer(env = process.env, request = fetch) {
  let active = 0
  const attempts = []
  return createServer(async (req,res) => {
    const reply = (code, data, type='text/plain') => {
      res.writeHead(code, {'Content-Type':type, 'X-Content-Type-Options':'nosniff',
        'Referrer-Policy':'no-referrer', 'Cache-Control':'no-store',
        'Permissions-Policy':'camera=(), microphone=(self)',
        'Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"})
      res.end(data)
    }
    const json = (status,value) => reply(status, JSON.stringify(value), 'application/json')
    const host = req.headers.host || ''
    if (!/^(127\.0\.0\.1|localhost)(:\d{1,5})?$/.test(host)) return reply(403,'Local requests only')
    if (req.method === 'GET' && req.url === '/api/status') {
      return json(200, {live:!!env.OPENAI_API_KEY?.trim()})
    }
    if (req.method === 'POST' && req.url === '/api/session') {
      if (req.headers.origin !== 'http://' + host ||
          req.headers['content-type']?.split(';')[0] !== 'application/json') return reply(403,'Origin denied')
      if (!env.OPENAI_API_KEY?.trim()) return json(503,{error:'missing'})
      while (attempts.length && Date.now()-attempts[0] > 60000) attempts.shift()
      if (active >= 3 || attempts.length >= 12) return json(429,{error:'busy'})
      let data
      try {
        let body = ''
        req.setEncoding('utf8')
        for await (const chunk of req) {
          body += chunk
          if (body.length > 65536) return reply(413,'Offer too large')
        }
        data = JSON.parse(body)
      } catch { return reply(400,'Invalid JSON') }
      if (typeof data?.sdp !== 'string' || !data.sdp.startsWith('v=0') ||
        !Number.isInteger(data.page) || !book.pages[data.page]) return reply(400,'Invalid offer or page')
      attempts.push(Date.now())
      active++
      const control = new AbortController()
      res.on('close',()=>control.abort())
      try {
        const result = await exchange(data.sdp,data.page,env,request,
          AbortSignal.any([control.signal,AbortSignal.timeout(23000)]),{
            story:data.story===true,english:data.english===true,microphone:data.microphone===true,
            speed:[.8,1,1.25].includes(data.speed)?data.speed:1
          })
        return json(result.error?502:200,result)
      } catch { return json(502,{error:'network'}) }
      finally { active-- }
    }
    if (req.method !== 'GET') return reply(405,'Method not allowed')
    const name = req.url === '/' ? 'index.html' : req.url.slice(1).split('?')[0]
    const type = mime[extname(name)]
    if (!type || !/^(?:(?:art|vendor)\/)?[a-zA-Z0-9_.-]+$/.test(name)) return reply(404,'Not found')
    try { reply(200,await readFile(join(root,name)),type) }
    catch { reply(404,'Not found') }
  })
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const config = new URL('.env',import.meta.url)
  if (existsSync(config)) process.loadEnvFile(config)
  const port = Number(process.env.PORT || 4173)
  const server = gameServer()
  server.listen(port,'127.0.0.1',() => {
    console.log('Open http://127.0.0.1:' + server.address().port)
    console.log(process.env.OPENAI_API_KEY ? 'OpenAI Realtime enabled.' : 'Local story answers enabled.')
  })
}
