(() => {
  'use strict'
  const Recognition=window.SpeechRecognition || window.webkitSpeechRecognition
  const stopMic=stream=>stream?.getTracks().forEach(track=>track.stop())
  const errors=new Map([
    ['missing','Start the game with the live voice launcher to connect to OpenAI.'],
    ['key','OpenAI rejected the API key. Restart the launcher with a valid key.'],
    ['access','Your API project cannot use Realtime. Check its permissions.'],
    ['quota','OpenAI reports no available quota. Check your API project’s billing and limits.'],
    ['busy','Too many requests. Wait a minute and try again.'],
    ['model','The configured Realtime models are unavailable for this project.'],
    ['network','The game server could not reach OpenAI. Check your internet connection.']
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
      if (!Recognition) return this.fail('Voice input is unavailable here. Type your question or choose the suggestion.')
      this.update('listening','I’m listening…')
      let heard=false
      const rec=this.recognition=new Recognition()
      rec.lang='en-US'
      rec.continuous=false
      rec.onresult=e=>{
        if (this.closed || heard) return
        heard=true
        this.local(e.results[0][0].transcript)
      }
      rec.onerror=()=>{ if (!heard) this.fail('I couldn’t hear you. Check microphone access, or type your question.') }
      rec.onend=()=>{ if (!heard) this.fail('I didn’t catch that. Try again, or type a question.') }
      this.watch(22000,()=>this.fail('Listening timed out. Try speaking again.'))
      try {rec.start()} catch {this.fail('Speech recognition is unavailable. You can type a question instead.')}
    }
    async start(live,text='',checkOnly=false) {
      if (!live) return text ? this.local(text) : this.recognize()
      this.checkOnly=checkOnly
      this.update('connecting',checkOnly?'Checking the OpenAI voice connection…':'Totoro is getting ready…')
      this.watch(30000,()=>this.fail('Connection timed out. You can try again or use built-in answers.'))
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
          if (pc.connectionState==='failed') this.fail('The voice connection was lost. Try again.')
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
        dc.onclose=()=>{if (!this.drained) this.fail('The voice session closed. Please try again.')}
        dc.onerror=()=>this.fail('Unable to connect to voice chat. Try again.')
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
            this.update('listening','I’m listening…')
            this.watch(30000,()=>this.fail('Listening timed out. Tap Speak to try again.'))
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
          return this.fail(errors.get(data.error) || 'Live answers are unavailable. Try again or use the built-in answers.')
        }
        const {sdp,model}=await r.json()
        if (this.closed) return
        this.model=model
        await pc.setRemoteDescription({type:'answer',sdp})
      } catch (err) {
        this.fail(['NotAllowedError','NotFoundError','NotReadableError'].includes(err.name) ?
          'Microphone unavailable. Check your permissions or type the question.' :
          'Could not connect to live voice. Try a built-in answer instead.')
      }
    }
    thinking() {
      stopMic(this.stream)
      this.update('thinking','Let me think…')
      this.watch(30000,()=>this.fail('The answer took too long. Please try again.'))
    }
    event(e) {
      if (this.closed) return
      switch (e.type) {
        case 'session.created':
          if (this.checkOnly) this.finish()
          break
        case 'error':
          this.fail('I couldn’t answer that question. Let’s try again.')
          break
        case 'input_audio_buffer.speech_stopped':
        case 'response.created':
          this.thinking()
          break
        case 'response.output_audio_transcript.delta':
          this.transcript=(this.transcript || '')+e.delta
          this.update('answer',this.transcript)
          this.watch(60000,()=>this.fail('Audio was interrupted. You can return to the story.'))
          break
        case 'response.output_audio_transcript.done':
          this.transcript=e.transcript || this.transcript
          if (this.transcript) this.update('answer',this.transcript)
          break
        case 'response.done':
          if (e.response.status!=='completed') return this.fail('The answer was cut short. Please try again.')
          // This signals generation, not playback. Wait for the WebRTC output buffer.
          this.watch(60000,()=>this.fail('The audio connection stalled. Return to the story when ready.'))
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
