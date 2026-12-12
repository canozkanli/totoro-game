(() => {
  'use strict'
  const Recognition=window.SpeechRecognition || window.webkitSpeechRecognition
  const stopMic=stream=>stream?.getTracks().forEach(track=>track.stop())
  const errors=new Map([
    ['missing','OpenAI’a bağlanmak için oyunu canlı ses başlatıcısıyla aç.'],
    ['key','OpenAI, API anahtarını kabul etmedi. Geçerli bir anahtarla yeniden başlat.'],
    ['access','API projenin Realtime izinlerini kontrol et.'],
    ['quota','OpenAI kotan dolmuş. API projenin ödeme ayarlarını ve sınırlarını kontrol et.'],
    ['busy','Çok fazla istek gönderildi. Bir dakika bekleyip tekrar dene.'],
    ['model','Seçilen Realtime modelleri kullanılamıyor. Projenin model erişimini kontrol et.'],
    ['network','OpenAI’a ulaşılamadı. İnternet bağlantını kontrol et.']
  ])

  class Question {
    constructor({page,settings,update,complete,failed}) {
      Object.assign(this,{page,settings,update,complete,failed})
      this.abort=new AbortController()
      this.speaker=new AudioGarden.Speaker(settings)
    }
    get closed() {return this.abort.signal.aborted}
    watch(ms,callback) {
      clearTimeout(this.timeout)
      this.timeout=setTimeout(()=>{ if (!this.closed) callback() },ms)
    }
    close() {
      if (this.closed) return
      clearTimeout(this.timeout)
      this.abort.abort()
      this.recognition?.abort()
      this.speaker.stop()
      stopMic(this.stream)
      this.channel?.close()
      this.connection?.close()
      if (this.remote) {
        this.remote.pause()
        this.remote.srcObject=null
        this.remote.remove()
      }
    }
    fail(message) {
      if (this.closed) return
      this.close()
      this.failed(message)
    }
    finish() {
      if (this.closed) return
      this.close()
      this.complete()
    }
    local(text) {
      if (this.closed) return
      clearTimeout(this.timeout)
      const reply=Grove.answer(text)
      this.update('answer',reply)
      this.speaker.read(reply,()=>{},()=>this.finish())
    }
    recognize() {
      if (!Recognition) return this.fail('Sesli giriş kullanılamıyor. Sorunu yazabilir veya önerilen soruyu seçebilirsin.')
      this.update('listening','Seni dinliyorum…')
      let heard=false
      const rec=this.recognition=new Recognition()
      rec.lang=AudioGarden.locale
      rec.continuous=false
      rec.onresult=e=>{
        if (this.closed || heard) return
        heard=true
        this.local(e.results[0][0].transcript)
      }
      rec.onerror=()=>{ if (!heard) this.fail('Seni duyamadım. Mikrofon iznini kontrol edebilir veya sorunu yazabilirsin.') }
      rec.onend=()=>{ if (!heard) this.fail('Anlayamadım. Tekrar sorabilir veya sorunu yazabilirsin.') }
      this.watch(22000,()=>this.fail('Dinleme süresi doldu. Tekrar konuşmayı dene.'))
      try {rec.start()} catch {this.fail('Konuşma tanıma kullanılamıyor. Sorunu yazabilirsin.')}
    }
    async start(live,text='',checkOnly=false) {
      if (!live) return text ? this.local(text) : this.recognize()
      this.checkOnly=checkOnly
      this.update('connecting',checkOnly?'OpenAI ses bağlantısı denetleniyor…':'Totoro hazırlanıyor…')
      this.watch(30000,()=>this.fail('Bağlantı süresi doldu. Tekrar deneyebilir veya hazır yanıtları kullanabilirsin.'))
      try {
        const pc=this.connection=new RTCPeerConnection()
        const el=this.remote=document.createElement('audio')
        el.autoplay=true
        el.muted=this.settings.muted
        el.hidden=true
        document.body.append(el)
        pc.ontrack=e=>{
          if (this.closed) return
          el.srcObject=e.streams[0] || new MediaStream([e.track])
          el.play().catch(()=>{if (!this.closed) this.captionsOnly=true})
        }
        pc.onconnectionstatechange=()=>{
          if (pc.connectionState==='failed') this.fail('Ses bağlantısı koptu. Tekrar dene.')
        }
        if (text || checkOnly) pc.addTransceiver('audio',{direction:'recvonly'})
        else {
          const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true},video:false})
          if (this.closed) return stopMic(stream)
          this.stream=stream
          const track=stream.getAudioTracks()[0]
          track.enabled=false
          pc.addTrack(track,stream)
        }
        const dc=this.channel=pc.createDataChannel('oai-events')
        dc.onclose=()=>{if (!this.drained) this.fail('Sesli oturum kapandı. Tekrar dene.')}
        dc.onerror=()=>this.fail('Sesli sohbete bağlanılamadı. Tekrar dene.')
        dc.onopen=()=>{
          if (this.closed || checkOnly) return
          if (text) {
            this.thinking()
            dc.send(JSON.stringify({type:'conversation.item.create',item:{
              type:'message',role:'user',content:[{type:'input_text',text}]
            }}))
            dc.send(JSON.stringify({type:'response.create'}))
          } else {
            this.stream.getAudioTracks()[0].enabled=true
            this.update('listening','Seni dinliyorum…')
            this.watch(30000,()=>this.fail('Dinleme süresi doldu. Tekrar denemek için Konuş’a bas.'))
          }
        }
        dc.onmessage=e=>{
          if (!this.closed) this.event(JSON.parse(e.data))
        }
        const offer=await pc.createOffer()
        await pc.setLocalDescription(offer)
        if (this.closed) return
        const r=await fetch('/api/session',{method:'POST',headers:{'Content-Type':'application/json'},
          signal:this.abort.signal,body:JSON.stringify({sdp:pc.localDescription?.sdp || offer.sdp,page:this.page})})
        if (!r.ok) {
          const data=await r.json().catch(()=>({}))
          return this.fail(errors.get(data.error) || 'Canlı yanıtlar kullanılamıyor. Tekrar deneyebilir veya hazır yanıtları kullanabilirsin.')
        }
        const {sdp,model}=await r.json()
        if (this.closed) return
        this.model=model
        await pc.setRemoteDescription({type:'answer',sdp})
      } catch (err) {
        this.fail(['NotAllowedError','NotFoundError','NotReadableError'].includes(err.name) ?
          'Mikrofon kullanılamıyor. İzinlerini kontrol et veya sorunu yaz.' :
          'Sesli sohbete bağlanılamadı. Hazır yanıtları deneyebilirsin.')
      }
    }
    thinking() {
      stopMic(this.stream)
      this.update('thinking','Bir düşüneyim…')
      this.watch(30000,()=>this.fail('Yanıt gecikti. Tekrar dene.'))
    }
    event(e) {
      if (this.closed) return
      switch (e.type) {
        case 'session.created':
          if (this.checkOnly) this.finish()
          break
        case 'error':
          this.fail('Bu soruyu yanıtlayamadım. Tekrar deneyelim.')
          break
        case 'input_audio_buffer.speech_stopped':
        case 'response.created':
          this.thinking()
          break
        case 'response.output_audio_transcript.delta':
          this.transcript=(this.transcript || '')+e.delta
          this.update('answer',this.transcript)
          this.watch(60000,()=>this.fail('Ses kesildi. Masala dönebilirsin.'))
          break
        case 'response.output_audio_transcript.done':
          this.transcript=e.transcript || this.transcript
          if (this.transcript) this.update('answer',this.transcript)
          break
        case 'response.done':
          if (e.response.status!=='completed') return this.fail('Yanıt yarım kaldı. Tekrar dene.')
          // This signals generation, not playback. Wait for the WebRTC output buffer.
          this.watch(60000,()=>this.fail('Ses bağlantısı kesildi. Hazır olduğunda masala dönebilirsin.'))
          break
        case 'output_audio_buffer.stopped':
          this.drained=true
          this.watch(this.captionsOnly || this.settings.muted ? 2600 : 700,()=>this.finish())
          break
      }
    }
  }
  window.Question=Question
})()
