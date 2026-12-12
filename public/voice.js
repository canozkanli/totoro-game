(() => {
  'use strict'
  const loadedPlayers=new WeakMap()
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
    constructor({page,settings,update,complete,failed,context,story=false,speaker}) {
      Object.assign(this,{page,settings,update,complete,failed,context,story})
      this.abort=new AbortController()
      this.speaker=speaker || new AudioGarden.Speaker(settings)
    }
    async preparePlayer() {
      const ctx=this.context
      if (!ctx?.audioWorklet || !ctx.createMediaStreamSource || !window.AudioWorkletNode) return
      try {
        if (!loadedPlayers.has(ctx)) loadedPlayers.set(ctx,ctx.audioWorklet.addModule('/story-player.js'))
        await loadedPlayers.get(ctx)
        if (this.closed) return
        this.player=new window.AudioWorkletNode(ctx,'story-player',{outputChannelCount:[1]})
        this.player.port.onmessage=({data})=>{
          if (this.closed) return
          if (data==='played') this.complete()
          if (data==='overflow') this.fail('Masal sesi kesildi.')
        }
        this.player.onprocessorerror=()=>this.fail('Tarayıcı masal sesini oynatamadı.')
      } catch {
        // Older browsers can still play the remote audio element directly.
        this.player=null
      }
    }
    analyse(stream) {
      // Measure just the remote voice, never the microphone or woodland sounds.
      // Only one playback path is audible at a time.
      if (!this.context?.createMediaStreamSource) return
      try {
        const source=this.source=this.context.createMediaStreamSource(stream)
        const analyser=this.analyser=this.context.createAnalyser()
        analyser.fftSize=1024
        this.samples=new Float32Array(analyser.fftSize)
        if (this.player) {
          this.remote.muted=true
          source.connect(this.player).connect(analyser).connect(this.context.destination)
        } else source.connect(analyser)
      } catch {
        this.player?.disconnect()
        this.player=this.analyser=null
        this.remote.muted=this.settings.muted
      }
    }
    level() {
      if (this.closed || this.settings.muted || this.settings.spoken===false || this.captionsOnly) return 0
      if (!this.remote) return this.speaker.level()
      if (!this.player && this.remote.paused) return 0
      if (!this.analyser || this.context.state==='suspended') return this.playing ? .38 : 0
      this.analyser.getFloatTimeDomainData(this.samples)
      let energy=0
      for (const sample of this.samples) energy+=sample*sample
      const rms=Math.sqrt(energy/this.samples.length)
      return Math.max(0,Math.min(1,Math.sqrt(Math.max(0,rms-.007)*8)))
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
      this.player?.port.postMessage('close')
      this.player?.disconnect()
      this.source?.disconnect()
      this.analyser?.disconnect()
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
      if (this.player) return this.player.port.postMessage('end')
      if (!this.story) this.close()
      this.complete()
    }
    local(text) {
      if (this.closed) return
      clearTimeout(this.timeout)
      const reply=Grove.answer(text)
      this.update('answer',reply)
      this.speaker.read(reply,()=>{},()=>this.finish(),{text:reply,english:Grove.answer(text,true)})
    }
    recognize() {
      if (!Recognition) return this.fail('Sesli giriş kullanılamıyor. Sorunu T ile yazabilirsin.')
      this.update('connecting','Totoro hazırlanıyor…')
      let heard=false
      const rec=this.recognition=new Recognition()
      rec.lang=this.settings.english?'en-US':AudioGarden.locale
      rec.onstart=()=>{
        if (!this.closed && !heard) this.update('listening','Seni dinliyorum…')
      }
      rec.continuous=false
      rec.onresult=e=>{
        if (this.closed || heard) return
        heard=true
        rec.stop?.()
        this.local(e.results[0][0].transcript)
      }
      rec.onspeechend=()=>{
        if (!this.closed && !heard) this.update('thinking','Bir düşüneyim…')
      }
      rec.onerror=()=>{ if (!heard) this.fail('Seni duyamadım. Mikrofon iznini kontrol edebilir veya sorunu yazabilirsin.') }
      rec.onend=()=>{ if (!heard) this.fail('Anlayamadım. Tekrar sorabilir veya sorunu yazabilirsin.') }
      this.watch(22000,()=>this.fail('Dinleme süresi doldu. Tekrar konuşmayı dene.'))
      try {rec.start()} catch {this.fail('Konuşma tanıma kullanılamıyor. Sorunu yazabilirsin.')}
    }
    narrate(text) {
      if (this.closed) return
      this.drained=this.generated=this.playing=false
      this.transcript=''
      this.watch(45000,()=>this.fail('Ses gecikti.'))
      const instruction=this.settings.english?
        'You are Totoro. Read the supplied story passage exactly once, slowly in English. No introduction, translations, answers or additions.':
        'Sen Totoro’sun. Verilen masal pasajını Türkçe olarak, sözcüklerini değiştirmeden yalnızca bir kez oku. Soru cümlelerini de masalın parçası olarak oku. Yanıt, giriş veya ekleme yapma.'
      if (this.channel.readyState && this.channel.readyState!=='open')
        return this.fail('Ses bağlantısı koptu.')
      this.channel.send(JSON.stringify({type:'response.create',response:{
        conversation:'none',output_modalities:['audio'],
        instructions:this.delivery+' '+instruction,
        input:[{type:'message',role:'user',content:[{type:'input_text',text}]}]
      }}))
    }
    async start(live,text='',checkOnly=false) {
      if (!live) {
        try {return text ? this.local(text) : this.recognize()}
        catch {return this.fail('Cihazın sesli girişi kullanılamıyor. T ile yazabilirsin.')}
      }
      this.checkOnly=checkOnly
      this.delivery=this.settings.english?
        'Speak gently and slowly in a warm male voice for young children.':
        'Küçük bir çocuğa masal anlatıyorsun. Sevimli, tok ve yumuşak bir erkek sesiyle konuş. Doğal İstanbul Türkçesi kullan. ı, i, ö, ü, ç, ş ve ğ seslerini özenle söyle. Mei adını Mey diye oku. Cümleler arasında nefes al.'
      this.update('connecting',checkOnly?'OpenAI ses bağlantısı denetleniyor…':'Totoro hazırlanıyor…')
      this.watch(30000,()=>this.fail('Bağlantı süresi doldu. Tekrar deneyebilir veya hazır yanıtları kullanabilirsin.'))
      try {
        if (this.story && this.context?.audioWorklet) await this.preparePlayer()
        if (this.closed) return
        const pc=this.connection=new RTCPeerConnection()
        const el=this.remote=document.createElement('audio')
        el.autoplay=true
        el.muted=this.settings.muted || this.settings.spoken===false
        el.hidden=true
        document.body.append(el)
        pc.ontrack=e=>{
          if (this.closed) return
          el.srcObject=e.streams[0] || new MediaStream([e.track])
          this.analyse(el.srcObject)
          el.play().catch(()=>{
            if (this.closed) return
            if (this.player) return
            if (this.story) this.fail('Tarayıcı canlı sesi başlatamadı.')
            else this.captionsOnly=true
          })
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
        dc.onclose=()=>{if (this.story || !this.drained) this.fail('Sesli oturum kapandı. Tekrar dene.')}
        dc.onerror=()=>this.fail('Sesli sohbete bağlanılamadı. Tekrar dene.')
        dc.onopen=()=>{
          if (this.closed || checkOnly) return
          if (this.story) return this.narrate(text)
          if (text) {
            this.thinking()
            dc.send(JSON.stringify({type:'conversation.item.create',item:{
              type:'message',role:'user',content:[{type:'input_text',text}]
            }}))
            dc.send(JSON.stringify({type:'response.create'}))
          } else {
            const track=this.stream.getAudioTracks()[0]
            const ready=()=>{
              if (this.closed || this.thought || track.readyState==='ended') return
              track.onunmute=null
              this.update('listening','Seni dinliyorum…')
              this.watch(30000,()=>this.fail('Dinleme süresi doldu. Q ile tekrar deneyebilirsin.'))
            }
            track.onended=()=>{if (!this.thought) this.fail('Mikrofon bağlantısı kesildi.')}
            track.enabled=true
            if (track.muted) track.onunmute=ready
            else ready()
          }
        }
        dc.onmessage=e=>{
          if (!this.closed) this.event(JSON.parse(e.data))
        }
        const offer=await pc.createOffer()
        await pc.setLocalDescription(offer)
        if (this.closed) return
        const r=await fetch('/api/session',{method:'POST',headers:{'Content-Type':'application/json'},
          signal:this.abort.signal,body:JSON.stringify({sdp:pc.localDescription?.sdp || offer.sdp,page:this.page,
            story:this.story || undefined,english:this.settings.english || undefined,speed:this.settings.speed})})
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
      if (this.thought || this.story) return
      this.thought=true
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
        case 'output_audio_buffer.started':
          this.playing=true
          if (!this.story && !this.transcript) this.update('answer','…')
          break
        case 'response.output_audio_transcript.delta':
          if (this.story) break
          this.transcript=(this.transcript || '')+e.delta
          this.update('answer',this.transcript)
          this.watch(60000,()=>this.fail('Ses kesildi. Masala dönebilirsin.'))
          break
        case 'response.output_audio_transcript.done':
          if (this.story) break
          this.transcript=e.transcript || this.transcript
          if (this.transcript) this.update('answer',this.transcript)
          break
        case 'response.done':
          if (e.response.status!=='completed') return this.fail('Yanıt yarım kaldı. Tekrar dene.')
          this.generated=true
          this.checkDrain()
          break
        case 'output_audio_buffer.stopped':
          this.drained=true
          this.playing=false
          this.checkDrain()
          break
      }
    }
    checkDrain() {
      // Generation and playout notifications can arrive in either order.
      if (this.drained && this.generated)
        this.watch(this.captionsOnly || this.settings.muted || this.settings.spoken===false ? 4200 : this.story?430:700,()=>this.finish())
      else this.watch(60000,()=>this.fail('Ses bağlantısı kesildi.'))
    }
  }

  // One receive-only connection spans successive passages. A question uses a
  // separate, short-lived connection so the story can never open a microphone.
  class Narrator {
    constructor(settings,woods,online,notify) {
      Object.assign(this,{settings,woods,online,notify})
      this.local=new AudioGarden.Speaker(settings,notify)
    }
    level() {return this.session?.level() ?? this.local.level()}
    disconnect() {
      clearTimeout(this.idle)
      this.session?.close()
      this.session=this.pending=null
      this.held=false
    }
    stop(preserve=false) {
      this.local.stop()
      if (!this.pending) return
      if (preserve && this.session?.player) {
        if (this.held) return
        this.held=true
        this.session.player.port.postMessage('pause')
        clearTimeout(this.idle)
        this.idle=setTimeout(()=>this.disconnect(),120000)
      } else this.disconnect()
    }
    advance() {
      const {done}=this.pending
      this.pending=null
      this.idle=setTimeout(()=>this.disconnect(),15000)
      done()
    }
    read(text,word,done,page,index,offset) {
      const {muted,spoken,english,speed}=this.settings
      const local=()=>this.local.read(text,word,done,page,index,offset)
      if (!this.online() || muted || !spoken) {
        this.disconnect()
        return local()
      }
      const passage=english?page.english:text
      const key=[english,speed].join('/')
      clearTimeout(this.idle)
      if (this.held && key===this.key && index===this.pending.index) {
        this.held=false
        this.pending={done,local,index}
        this.session.player.port.postMessage('resume')
        if (this.played) return this.advance()
        return
      }
      if (this.held || this.key!==key) this.disconnect()
      this.key=key
      this.played=false
      this.pending={done,local,index}
      if (this.session) return this.session.narrate(passage)
      const session=this.session=new Question({
        page:index,settings:this.settings,context:this.woods.context,story:true,update(){},
        complete:()=>{
          if (session!==this.session || !this.pending) return
          if (this.held) this.played=true
          else this.advance()
        },
        failed:message=>{
          if (session!==this.session) return
          const interrupted=!this.held && this.pending
          this.pending=null
          this.disconnect()
          if (interrupted) {
            this.notify(message+' Cihaz sesine geçiliyor.',true)
            interrupted.local()
          }
        }
      })
      session.start(true,passage)
    }
  }
  window.Narrator=Narrator
  window.Question=Question
})()
