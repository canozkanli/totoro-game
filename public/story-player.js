// Only the receive-only story stream passes through this worklet. While Totoro
// listens, save the rest of this one passage in RAM and output silence. No
// microphone samples or replies ever reach the buffer.
class StoryPlayer extends AudioWorkletProcessor {
  constructor() {
    super()
    this.paused=false
    this.finished=false
    this.buffer=null
    this.read=this.written=0
    this.port.onmessage=({data})=>{
      if (data==='pause') this.paused=true
      if (data==='resume') this.paused=false
      if (data==='end') this.finished=true
      if (data==='close') this.closed=true
    }
  }
  process(inputs,outputs) {
    if (this.closed) return false
    const source=inputs[0]?.[0],out=outputs[0][0]
    if (!this.finished && source) {
      if (!this.paused && this.written===this.read) {
        out.set(source)
        return true
      }
      // Allocate only on interruption. Generation has a 45 second timeout.
      this.buffer ??= new Float32Array(sampleRate*50)
      if (this.written+source.length>this.buffer.length) {
        this.port.postMessage('overflow')
        return false
      }
      this.buffer.set(source,this.written)
      this.written+=source.length
    }
    if (this.paused) return true
    const count=Math.min(out.length,this.written-this.read)
    for (let i=0;i<count;i++) out[i]=this.buffer[this.read++]
    if (this.finished && this.read===this.written) {
      this.finished=false
      this.read=this.written=0
      this.buffer=null
      this.port.postMessage('played')
    }
    return true
  }
}
registerProcessor('story-player',StoryPlayer)
