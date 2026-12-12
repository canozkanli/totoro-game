(() => {
  'use strict'
  const locale='tr-TR'
  // SpeechSynthesisVoice usually has no gender field. Never send Turkish
  // spelling to the browser default or choose an unknown voice by accident.
  const names={
    tr:/\b(Tolga|Ahmet|Mehmet|Murat|Emre|Kerem|Cem|Deniz erkek|Onur|Burak|Cenk|Ali|Sinan|Osman|Ismail|İsmail)\b/iu,
    en:/\b(Daniel|Alex|Aaron|Arthur|Eddy|Oliver|Gordon|Reed|Rocko|David|Guy|Ryan|Mark|George|James|Tom|Fred|Lee|Rishi|Nathan|Jamie|Evan|Liam|Noah|Christopher|Andrew|Brian|Matthew)\b/i
  }
  function choose(voices,english) {
    for(const lang of english?['en']:['tr','en']) {
      const options=voices.filter(v=>{
        if (v.lang?.split(/[-_]/)[0].toLowerCase()!==lang) return false
        const label=[v.gender,v.name].join(' ')
        if (/\b(female|woman|kadın)\b/iu.test(label)) return false
        return /\b(male|man|erkek)\b/iu.test(label) || names[lang].test(label)
      })
      if (options.length) return options.find(v=>v.localService && /\b(Daniel|Tolga)\b/i.test(v.name)) ||
        options.find(v=>v.localService) || options[0]
    }
  }
  const now=()=>window.performance?.now()??Date.now()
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
      this.utterance=this.spelling=null
    }
    // System speech is outside the Web Audio graph. Re-anchor the estimated
    // vowel shapes at each word boundary; silence or cancellation closes the mouth.
    level() {
      const mark=this.spelling
      if (!mark || this.settings.muted || !this.utterance) return 0
      const t=(now()-mark.time)*this.utterance.rate/72
      const ch=this.utterance.text[mark.index+Math.floor(t)]
      if (!ch || /[\s.,;:!?…bmp]/i.test(ch)) return 0
      const wide=/[aeıioöuüAEIİOÖUÜ]/.test(ch)
      return (wide?.85:.28)*(.68+.32*Math.sin(Math.PI*(t%1)))
    }
    read(text,word,done,page,index,offset=0) {
      this.stop()
      const {muted,spoken,speed,english}=this.settings
      const token=this.token={}
      const finish=(delay=520)=>{
        if (token!==this.token) return
        this.token=this.utterance=this.spelling=null
        clearTimeout(this.timer)
        this.timer=setTimeout(done,delay)
      }
      const captions=(warn=false)=>{
        if (token!==this.token) return
        this.utterance=this.spelling=null
        if (warn && !this.warned) {
          this.warned=true
          this.unavailable()
        }
        clearTimeout(this.timer)
        this.timer=setTimeout(()=>finish(0),900+Math.max(text.split(/\s+/).length*445,text.length*65)/speed)
      }
      const synth=window.speechSynthesis
      if (muted || !spoken) return captions()
      if (!synth || !window.SpeechSynthesisUtterance) return captions(true)
      const speak=chosen=>{
        if (token!==this.token) return
        this.cancelWait?.()
        const isEnglish=/^en/i.test(chosen.lang)
        if (isEnglish && !page?.english) return captions(true)
        const source=page?.text || text
        const full=isEnglish?page.english:source
        // A translated word can start at a different offset. Preserve its
        // exact position for the next read of the same passage and language.
        const resume=this.resume
        const start=!isEnglish ? offset : !offset ? 0 :
          resume?.source===source && resume.offset===offset ? resume.at :
          full.lastIndexOf(' ',Math.floor(offset*full.length/source.length))+1
        const voice=new window.SpeechSynthesisUtterance(full.slice(start))
        this.utterance=voice
        voice.lang=isEnglish?chosen.lang.replace('_','-'):locale
        voice.voice=chosen
        voice.rate=isEnglish?Math.min(.82,.76*speed):.89*speed
        voice.pitch=.96
        if (isEnglish && !english && !this.notified) {
          this.notified=true
          this.unavailable('Türkçe erkek sesi bulunamadı. Totoro yavaş İngilizce konuşacak.')
        }
        const mark=index=>{
          if (this.utterance===voice) this.spelling={index,time:now()}
        }
        voice.onstart=()=>mark(0)
        voice.onpause=()=>{if (this.utterance===voice) this.spelling=null}
        voice.onresume=e=>mark(e.charIndex || 0)
        voice.onboundary=e=>{
          if (this.utterance!==voice || e.name!=='word' || !Number.isInteger(e.charIndex)) return
          mark(e.charIndex)
          const at=start+e.charIndex
          const position=isEnglish?Math.floor(at*source.length/full.length):at
          if (isEnglish) this.resume={source,at,offset:position}
          word(position-offset)
        }
        voice.onend=()=>{if (this.utterance===voice) finish()}
        voice.onerror=()=>{if (this.utterance===voice) captions(true)}
        this.timer=setTimeout(()=>{
          if (token!==this.token) return
          finish(0)
          synth.cancel()
        },4000+voice.text.length*170/voice.rate)
        try {synth.speak(voice)} catch {captions(true)}
      }
      const ready=()=>{
        const chosen=choose(synth.getVoices(),english)
        if (chosen) speak(chosen)
        return !!chosen
      }
      if (ready()) return
      const timeout=setTimeout(()=>{
        if (token!==this.token) return
        this.cancelWait?.()
        if (!ready()) captions(true)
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
    // Distant Catbus sound: soft passing purr-rumble, airy whoosh and gentle feline call.
    catbus(pan=0) {
      if (!this.context || !this.bus || this.settings.muted || !this.settings.ambience) return
      const ctx=this.context,start=ctx.currentTime+.05,dur=5.6
      const dest=ctx.createStereoPanner?ctx.createStereoPanner():null
      if (dest) {
        dest.pan.setValueAtTime(Math.max(-1,Math.min(1,pan)),start)
        dest.pan.linearRampToValueAtTime(Math.max(-1,Math.min(1,-pan)),start+dur)
        dest.connect(this.bus)
      }
      const out=dest || this.bus
      // Soft distant purr-rumble (low triangle modulated at ~23 Hz).
      const purr=ctx.createOscillator(),purrLfo=ctx.createOscillator(),purrDepth=ctx.createGain()
      const purrFilter=ctx.createBiquadFilter(),purrGain=ctx.createGain()
      purr.type='triangle'
      purr.frequency.setValueAtTime(72,start)
      purr.frequency.linearRampToValueAtTime(92,start+dur*.45)
      purr.frequency.linearRampToValueAtTime(64,start+dur)
      purrLfo.frequency.value=23
      purrDepth.gain.value=.032
      purrFilter.type='lowpass'
      purrFilter.frequency.value=220
      purrGain.gain.setValueAtTime(.0001,start)
      purrGain.gain.linearRampToValueAtTime(.065,start+dur*.42)
      purrGain.gain.exponentialRampToValueAtTime(.0001,start+dur)
      purrLfo.connect(purrDepth).connect(purrGain.gain)
      purr.connect(purrFilter).connect(purrGain).connect(out)
      purr.start(start);purrLfo.start(start)
      purr.stop(start+dur);purrLfo.stop(start+dur)
      // Gentle distant airy whoosh as Catbus bounds over the treetops.
      const buf=ctx.createBuffer(1,Math.floor(ctx.sampleRate*dur),ctx.sampleRate)
      const ch=buf.getChannelData(0)
      for(let i=0;i<ch.length;i++) ch[i]=Math.random()*2-1
      const wind=ctx.createBufferSource(),bp=ctx.createBiquadFilter(),wg=ctx.createGain()
      wind.buffer=buf
      bp.type='bandpass'
      bp.Q.value=2.4
      bp.frequency.setValueAtTime(240,start)
      bp.frequency.exponentialRampToValueAtTime(580,start+dur*.48)
      bp.frequency.exponentialRampToValueAtTime(210,start+dur)
      wg.gain.setValueAtTime(.0001,start)
      wg.gain.linearRampToValueAtTime(.085,start+dur*.46)
      wg.gain.exponentialRampToValueAtTime(.0001,start+dur)
      wind.connect(bp).connect(wg).connect(out)
      wind.start(start)
      // Playful distant feline "mrrrow" harmonic glide mid-pass.
      const meow=ctx.createOscillator(),mg=ctx.createGain(),mf=ctx.createBiquadFilter()
      const mStart=start+1.55,mLen=1.15
      meow.type='sine'
      meow.frequency.setValueAtTime(340,mStart)
      meow.frequency.exponentialRampToValueAtTime(560,mStart+.34)
      meow.frequency.exponentialRampToValueAtTime(410,mStart+mLen)
      mf.type='lowpass'
      mf.frequency.value=920
      mg.gain.setValueAtTime(.0001,mStart)
      mg.gain.linearRampToValueAtTime(.042,mStart+.24)
      mg.gain.exponentialRampToValueAtTime(.0001,mStart+mLen)
      meow.connect(mf).connect(mg).connect(out)
      meow.start(mStart)
      meow.stop(mStart+mLen)
    }
  }
  window.AudioGarden={Speaker,Woods,locale}
})()
