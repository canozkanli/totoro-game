(() => {
  'use strict'
  const locale='tr-TR'
  const isTurkish=voice=>/^tr(?:[-_]|$)/i.test(voice.lang)
  function storyteller(voices) {
    const available=voices.filter(isTurkish)
    return available.find(v=>v.localService && v.default) ||
      available.find(v=>v.localService) || available.find(v=>v.default) || available[0]
  }

  // Turkish voices may appear after the page loads. Keep any pending request
  // cancellable so opening the question panel always silences the narrator.
  class Speaker {
    constructor(settings,unavailable=()=>{}) {
      this.settings=settings
      this.unavailable=unavailable
      window.speechSynthesis?.getVoices()
    }
    stop() {
      this.token=null
      this.cancelWait?.()
      clearTimeout(this.timer)
      if (this.utterance) window.speechSynthesis?.cancel()
      this.utterance=null
    }
    read(text,word,done) {
      this.stop()
      const {muted,spoken,speed} = this.settings
      const token = this.token = {}
      const length = 900 + Math.max(text.split(/\s+/).length*445,text.length*65)/speed
      const finish = (delay=650) => {
        if (token!==this.token) return
        this.token=null
        this.utterance=null
        clearTimeout(this.timer)
        this.timer=setTimeout(done,delay)
      }
      const captions = (warn=false) => {
        if (token!==this.token) return
        this.utterance=null
        if (warn && !this.warned) {
          this.warned=true
          this.unavailable()
        }
        clearTimeout(this.timer)
        this.timer=setTimeout(()=>finish(0),length)
      }
      const synth=window.speechSynthesis
      if (muted || !spoken) return captions()
      if (!synth || !window.SpeechSynthesisUtterance) return captions(true)
      const speak=chosen=>{
        if (token!==this.token) return
        this.cancelWait?.()
        const voice=new window.SpeechSynthesisUtterance(text)
        this.utterance=voice
        voice.lang=locale
        if (chosen) voice.voice=chosen
        voice.rate=.91*speed
        voice.pitch=.92
        voice.onboundary=e=>{
          if (this.utterance===voice && e.name==='word' && Number.isInteger(e.charIndex)) word(e.charIndex)
        }
        voice.onend=()=>{if(this.utterance===voice) finish()}
        voice.onerror=()=>{if(this.utterance===voice) captions(true)}
        // Some engines accept a request without ever dispatching an event.
        this.timer=setTimeout(()=>{
          if (token!==this.token) return
          finish(0)
          synth.cancel()
        },length*2+2500)
        try { synth.speak(voice) } catch { captions(true) }
      }
      const chosen=storyteller(synth.getVoices())
      if (chosen) return speak(chosen)
      const ready=()=>{
        const voice=storyteller(synth.getVoices())
        if (voice) speak(voice)
      }
      const timeout=setTimeout(()=>{
        if (token!==this.token) return
        this.cancelWait?.()
        const voices=synth.getVoices(), voice=storyteller(voices)
        // Engines that expose no list can still select a voice by language.
        if (voice || !voices.length) speak(voice)
        else captions(true)
      },850)
      this.cancelWait=()=>{
        clearTimeout(timeout)
        synth.removeEventListener?.('voiceschanged',ready)
        this.cancelWait=null
      }
      synth.addEventListener?.('voiceschanged',ready)
    }
  }

  class Woods {
    constructor(settings) { this.settings=settings }
    unlock() {
      if (!window.AudioContext || this.context) {
        if (this.context?.state==='suspended') this.context.resume().catch(()=>{})
        return
      }
      const ctx=this.context=new AudioContext()
      const bus=this.bus=ctx.createGain()
      bus.gain.value=0
      bus.connect(ctx.destination)
      // Filtered, softly modulated air and water. Chimes and birds share this bus.
      const noise=ctx.createBuffer(1,ctx.sampleRate*4,ctx.sampleRate)
      const channel=noise.getChannelData(0)
      for (let i=0;i<channel.length;i++) channel[i]=Math.random()*2-1
      const source=ctx.createBufferSource(), wind=ctx.createBiquadFilter(), volume=ctx.createGain()
      source.buffer=noise
      source.loop=true
      wind.type='lowpass'
      wind.frequency.value=840
      volume.gain.value=.108
      source.connect(wind).connect(volume).connect(bus)
      const lfo=ctx.createOscillator(), amp=ctx.createGain()
      lfo.frequency.value=.12
      amp.gain.value=275
      lfo.connect(amp).connect(wind.frequency)
      source.start()
      lfo.start()
      this.update()
      const bird=()=>{
        if (this.bus.gain.value>0.01 && !document.hidden) {
          const n=1500 + Math.random()*500
          this.tone(n,n*1.45,0,.26,.028)
          this.tone(n*1.2,n*.97,.29,.17,.024)
        }
        this.birdTimer=setTimeout(bird,7400+Math.random()*12500)
      }
      this.birdTimer=setTimeout(bird,1800)
    }
    update(quiet=false) {
      if (this.bus) this.bus.gain.setTargetAtTime(
        this.settings.muted || !this.settings.ambience || quiet ? 0 : .44,
        this.context.currentTime,.11)
    }
    tone(from,to,after,len,peak) {
      if (!this.context) return
      const ctx=this.context, osc=ctx.createOscillator(), gain=ctx.createGain()
      const start=ctx.currentTime+after
      osc.frequency.setValueAtTime(from,start)
      osc.frequency.exponentialRampToValueAtTime(to,start+len)
      gain.gain.setValueAtTime(0,start)
      gain.gain.linearRampToValueAtTime(peak,start+.026)
      gain.gain.exponentialRampToValueAtTime(.0001,start+len)
      osc.connect(gain).connect(this.bus)
      osc.start(start)
      osc.stop(start+len)
    }
    chime() {
      for (const [i,f] of [659.25,987.77,1318.51].entries()) this.tone(f,f,i*.092,.75,.105)
    }
  }
  window.AudioGarden={Speaker,Woods,locale}
})()
