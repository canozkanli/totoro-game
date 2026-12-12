(() => {
  'use strict'
  const clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,hi))
  const mix=(a,b,k)=>a+(b-a)*k
  const approach=(a,b,rate,dt)=>mix(a,b,1-Math.exp(-rate*dt))
  const turn=(a,b,rate,dt)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*(1-Math.exp(-rate*dt))
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
  const cap=3.55
  const {sin,cos}=Math

  // Y is height. The winding footpath runs along world +Z and crosses a brook.
  const centre=z=>1.75*sin(.107*z)-1.38*sin(.192*z)+1.6*sin(.063*z)
  const tangent=z=>Math.atan((centre(z+1.5)-centre(z-.5))*.5)
  const crossing=z=>((z+31)%96+96)%96-48
  const onBridge=z=>Math.abs(crossing(z))<6
  const bridgeY=z=>.08+.66*Math.max(0,1-Math.pow(crossing(z)/6,2))
  const width=z=>2.16+.32*clamp((Math.abs(crossing(z))-6)*.25,0,1)+.11*sin(z*.63)
  const edge=z=>1.91+1.58*clamp((Math.abs(crossing(z))-6.6)/3.1,0,1)
  function elevation(x,z) {
    if (onBridge(z)) return bridgeY(z)
    const dx=x-centre(z), k=clamp((Math.abs(crossing(z))-6)/4,0,1)
    return .08+k*(.18*sin(.27*z)+.13*sin(.53*z+.25*x)+.018*dx*dx)
  }
  const constrain=(a,margin=0)=>{
    const bound=edge(a.z)-margin
    a.x=centre(a.z)+clamp(a.x-centre(a.z),-bound,bound)
    a.y=elevation(a.x,a.z)
  }
  function walker(x,z,yaw) {
    return {x,y:elevation(x,z),z,yaw,phase:0,stride:0,moving:false}
  }
  // A distinct, stable Web3 seed for each 16-metre section, including negative Z.
  function groveRandom(section,utils) {
    const digest=utils.soliditySha3({type:'string',value:'Sunflower grove / v1'},
      {type:'int32',value:section})
    let state=Number.parseInt(digest.slice(2,10),16)
    return ()=>{
      state=(state+0x6D2B79F5)|0
      let n=Math.imul(state^state>>>15,1|state)
      n^=n+Math.imul(n^n>>>7,61|n)
      return ((n^n>>>14)>>>0)/4294967296
    }
  }
  class Trail {
    constructor() {
      this.child=walker(-.61,0,0)
      this.totoro=walker(1.33,1.95,-2.62)
      this.stars=[]
      this.limit=false
      this.side=1
    }
    load(chapter,seed,utils) {
      this.utils=utils
      this.stars=Array.from({length:3},(_,i)=>{
        // Retain the original identifiers, so existing collected stars stay collected.
        const id=utils.soliditySha3({type:'string',value:'Forest walk / '+seed},
          {type:'uint16',value:chapter},{type:'uint8',value:i})
        const sample=j=>Number.parseInt(id.slice(j,j+2),16)/255
        const z=this.child.z+5.6+10.2*i+sample(2)*2.45
        const x=centre(z)+(sample(4)-.5)*2.7
        return {id,x,y:elevation(x,z)+.73,z,phase:sample(6)*Math.PI*2}
      })
    }
    collect(found) {
      const star=this.stars.find(s=>!found.has(s.id) && distance(this.child,s)<.78)
      if (star) found.add(star.id)
      return star
    }
    step(seconds,dx,dz,jog=false) {
      const dt=clamp(seconds,0,.05)
      if (!dt) return
      const p=this.child,m=this.totoro
      const px=p.x,pz=p.z,mx=m.x,mz=m.z
      const speed=(jog?4.8:2.18)*dt/Math.max(1,Math.hypot(dx,dz))
      p.x+=dx*speed
      p.z+=dz*speed
      constrain(p)
      const walking=distance({x:px,z:pz},p)>.0001
      if (walking) p.yaw=turn(p.yaw,Math.atan2(dx,dz),13,dt)

      // Walk beside Mei. Change sides near a rail and turn to her when she stops.
      const heading=p.yaw
      const targetZ=p.z+1.92*cos(heading)
      const sideRoom=(p.x-centre(p.z))*cos(heading)
      if (sideRoom>1) this.side=-1
      if (sideRoom< -1) this.side=1
      const target={
        x:p.x+1.6*sin(heading)+1.91*this.side*cos(heading),
        z:targetZ-1.91*this.side*sin(heading)
      }
      constrain(target,.69)
      const delta=distance(m,target)
      const travel=Math.min(2.95*dt,delta*(1-Math.exp(-3.5*dt)))
      if (delta>.035) {
        m.x+=(target.x-m.x)*travel/delta
        m.z+=(target.z-m.z)*travel/delta
      }
      constrain(m,.69)

      // Resolve both rail and companion constraints, including on curved approaches.
      const gap=distance(p,m)
      this.limit=gap>cap
      if (this.limit) {
        let lo=0,hi=1
        const project=t=>{
          p.x=m.x+(candidateX-m.x)*t
          p.z=m.z+(candidateZ-m.z)*t
          constrain(p)
        }
        const candidateX=p.x,candidateZ=p.z
        for (let i=0;i<13;i++) {
          const mid=(lo+hi)/2
          project(mid)
          if (distance(p,m)>cap) hi=mid
          else lo=mid
        }
        project(lo)
      } else if (gap<1.12) {
        const a=gap>.001?Math.atan2(m.x-p.x,m.z-p.z):heading
        m.x=p.x+sin(a)*1.12
        m.z=p.z+cos(a)*1.12
        constrain(m,.69)
        if (distance(p,m)<1.01) {
          m.z=p.z+Math.sign(m.z-p.z||1)*1.11
          constrain(m,.69)
        }
      }
      const stride=(a,x,z,cycle)=>{
        const s=Math.hypot(a.x-x,a.z-z)
        a.phase+=s*2*Math.PI/cycle
        a.moving=s>dt*.085
        a.stride=approach(a.stride,a.moving?clamp(s/dt/1.25,.4,1):0,11,dt)
      }
      stride(p,px,pz,jog?1.55:1.12)
      stride(m,mx,mz,1.56)
      const looking=!walking && delta<.45
      const face=looking?Math.atan2((p.x-m.x)*.56,p.z-m.z):
        (m.moving?Math.atan2(m.x-mx,m.z-mz):heading)
      m.yaw=turn(m.yaw,face,looking?3:6,dt)
    }
  }

  // A single cursor survives overlapping interruptions (menu, voice and visibility).
  // A generation counter makes late browser speech events harmless.
  class Reader {
    constructor(pages, speech, changed, position=0) {
      this.pages=pages
      this.speech=speech
      this.changed=changed
      this.index=clamp(position,0,pages.length-1)
      this.word=0
      this.playing=false
      this.finished=false
      this.blockers=new Set()
      this.epoch=0
    }
    get page() { return this.pages[this.index] }
    get waitingForStep() { return this.blockers.has('step') }
    get active() { return this.playing && !this.blockers.size && !this.finished }
    interrupt(preserve) {
      this.epoch++
      this.speech.stop(preserve)
    }
    play() {
      if (this.finished) return this.jump(0)
      if (this.playing) return
      this.playing=true
      this.refresh(true)
    }
    pause() {
      this.playing=false
      this.refresh(true)
    }
    hold(reason) {
      if (this.blockers.has(reason)) return
      this.blockers.add(reason)
      this.refresh(true)
    }
    release(reason) {
      if (!this.blockers.delete(reason)) return
      this.refresh(true)
    }
    endQuestion(answered) {
      if (!this.blockers.has('question')) return
      // Exchange the two holds before refreshing. Even a single unblocked
      // refresh would restart the audio while Mei is still standing still.
      if (answered && this.playing && !this.finished) this.blockers.add('step')
      this.release('question')
    }
    jump(index, play=true) {
      this.blockers.delete('step')
      this.index=clamp(index,0,this.pages.length-1)
      this.word=0
      this.playing=play
      this.finished=false
      this.refresh()
    }
    advance() {
      if (this.index+1<this.pages.length) return this.jump(this.index+1)
      this.blockers.delete('step')
      this.playing=false
      this.finished=true
      this.word=0
      this.refresh()
    }
    refresh(preserve=false) {
      this.interrupt(preserve || this.waitingForStep)
      this.changed(this)
      if (!this.active) return
      const epoch=this.epoch, start=this.word
      this.speech.read(this.page.text.slice(start), at=>{
        if (epoch===this.epoch && start+at<this.page.text.length) this.word=start+at
      },()=>{
        if (epoch===this.epoch && this.active) this.advance()
      },this.page,this.index,start)
    }
  }

  // Each topic has a short, matching reply for both device voices.
  const facts = [
    [/\b(yazar|yazdi|kim yaz|kim cizdi|author|writer|wrote|saint.exupery)/,
      'Küçük Prens’i Antoine de Saint-Exupéry yazmış ve resimlemiş.',
      'Antoine de Saint-Exupéry wrote the story and drew the pictures.'],
    [/\b(ayril|birak|terk|neden gitti|niye gitti|yola cik|leave|left|travel|wander|ran away|fly away)/,
      'Gülü çok gururlu konuşuyormuş. Küçük Prens de onun sevgisini anlayamamış.',
      'He couldn’t hear the love behind his rose’s proud words yet.'],
    [/\b(gunes|gun bat|kirk dort|44|sunset|sun going down)/,
      'Gezegeni öyle küçükmüş ki sandalyesini kaydırınca gün batımını yeniden görebiliyormuş.',
      'On his tiny planet, he could see another sunset just by moving his chair.'],
    [/\b(fil(?:i|in|e|ler)?\b|sapka|boa|elephant|hat)/,
      'Büyükler şapka sanmış ama resimde bir fili yutmuş boa yılanı varmış.',
      'It looked like a hat, but it was a snake with an elephant inside.'],
    [/\b(kutu|ciz|resim|box|draw|drew|picture)/,
      'Küçük Prens, kutunun içinde tam istediği koyunu hayal edebilmiş.',
      'Inside the box, he could imagine just the sheep he wanted.'],
    [/\b(agizlik|muzzle)/,
      'Koyun gülünü yemesin diye bir ağızlık istemiş.',
      'He wanted a muzzle to keep the sheep from eating his rose.'],
    [/\b(baobab|koyun|kuzu|filiz|kokler|sheep|sprout|roots)/,
      'Koyun, baobab filizlerini daha küçücükken yesin istemiş.',
      'He wanted the sheep to eat the tiny baobab sprouts.'],
    [/\b(is adam|isadam|sayiyor|saymak|businessman|counting|owns|rich)/,
      'İş adamı, saydığı yıldızların kendisine ait olduğunu sanıyormuş.',
      'The businessman thought the stars belonged to him because he counted them.'],
    [/\b(fener|lamba|isikci|lamplighter|lamp|lantern|light)/,
      'Fenerci, ışığıyla başkalarının da yolunu aydınlatıyormuş.',
      'The lamplighter cared about others and lit their way.'],
    [/\b(gul|cicek|rose|flower).*\b(kac|sayisi)|\b(kac|how many).*\b(gul|rose)/,
      'Bahçede beş bin gül varmış.',
      'There were five thousand roses in the garden.'],
    [/\b(bahce|agla|bes bin|5000|garden|cry|cried|many roses)/,
      'Gülünü dünyada tek sanıyormuş. Bahçede binlerce gül görünce üzülmüş.',
      'He thought his rose was the only one. Then he saw thousands.'],
    [/\b(bugday|basak|saclar|wheat|golden field|hair)/,
      'Altın sarısı başaklar tilkiye Küçük Prens’in saçlarını hatırlatıyormuş.',
      'The golden wheat reminded the fox of his friend’s hair.'],
    [/\b(tilki|evcil|bag kur|dost|arkadas|fox|tam[ei]|bond|friend)/,
      'Tilkiye göre dost olmak için birbirimize zaman ayırmamız gerekirmiş.',
      'The fox taught him that spending time together turns strangers into friends.'],
    [/\b(kuyu|su\b|suyu|suda|susuz|icti|icme|cikrik|kova|water|well|drink|thirst|pulley)/,
      'Kuyuya birlikte yürümüşler. Suyu güzelleştiren de o yolculukmuş.',
      'The long walk they shared made the water taste sweeter.'],
    [/\b(yilan|sonu|oldu mu|olmus mu|olum|don|evine|kaybol|kahkaha|yildiz|snake|end|died|death|dead|back|return|home|gone|disappear|laugh|star)/,
      'Pilot da bilmiyor, Mei. Ama Küçük Prens’in gülüne kavuştuğuna inanıyor.',
      'The pilot isn’t sure, Mei. He believes the prince found his rose again.'],
    [/\b(gul|cicek|diken|sevgi|seviyor|sorumlu|kalp|onem|deger|ozel|essiz|ders|mesaj|rose|flower|thorn|petal|love|responsibility|important|heart|lesson|moral|special|message|meaning)/,
      'Gülünü biricik yapan, ona ayırdığı zamanmış.',
      'His rose was special because of the time he spent caring for her.'],
    [/\b(pilot|ucak|ucag|yalniz|motor|col|sahra|kum|anlatici|fly|plane|alone|engine|desert|crash|sahara|sand|narrator)/,
      'Pilot tek başına uçarken uçağının motoru bozulmuş.',
      'The pilot was flying alone when his engine broke.'],
    [/\b(gezegen|prens|asteroit|yanardag|b.?612|nereden|who|planet|asteroid|prince|from|volcano)/,
      'Küçük Prens, B altı yüz on iki adlı minicik bir gezegenden gelmiş.',
      'The little prince came from a tiny planet called B six twelve.']
  ]
  function answer(question,english=false) {
    const input=question.toLocaleLowerCase('tr-TR').replaceAll('ı','i')
      .normalize('NFD').replace(/[\u0300-\u036f]/g,'')
    const match=facts.find(([pattern])=>pattern.test(input))
    if (match) return match[english?2:1]
    return english?'I’m not quite sure, Mei.':'Bunu henüz bilmiyorum, Mei.'
  }
  const api={Trail,Reader,answer,distance,cap,clamp,mix,approach,turn,centre,tangent,crossing,onBridge,bridgeY,width,edge,elevation,groveRandom}
  if (typeof module !== 'undefined') module.exports=api
  else window.Grove=api
})()
