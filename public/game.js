(() => {
  'use strict'
  const $=id=>document.getElementById(id)
  const {chapters,pages}=Book
  const {Trail,Reader,distance}=Grove
  const storageKey='moss:walk:v1'
  let saved={}
  try {saved=JSON.parse(localStorage.getItem(storageKey)) || {}} catch { /* Private browsing. */ }
  const settings={muted:!!saved.muted,ambience:saved.ambience!==false,
    spoken:saved.spoken!==false,english:!!saved.english,online:saved.online!==false,auto:!!saved.auto,speed:[.8,1,1.25].includes(saved.speed) ? saved.speed:1}
  const trail=new Trail()
  const starts=chapters.map((_,i)=>pages.findIndex(p=>p.chapter===i))
  const ids=chapters.map(({seed},index)=>{
    trail.load(index,seed,Web3.utils)
    return trail.stars.map(s=>s.id)
  })
  const found=new Set(ids.flat().filter(id=>Array.isArray(saved.found) && saved.found.includes(id)))
  const forest=new Forest($('forest'),$('deck'),trail,found)
  const woods=new AudioGarden.Woods(settings)
  const keys=new Set()
  const panel=$('panel')
  let grab=null,lastTap=null,pointer=null,current=-1,question=null,stage='',toastTimer
  let lastWarning=-10,live=false,offline=false,hasStarted=false
  let lastAnswer=''
  const online=()=>live && settings.online && !offline
  function fallback(message,disconnected=false) {
    if (disconnected) {
      offline=true
      syncSettings()
    }
    toast(message || 'Erkek sesi bulunamadı. Totoro’nun sözlerini aşağıdan okuyabilirsin.',5500)
  }
  const voice=new Narrator(settings,woods,online,fallback)
  const reader=new Reader(pages,voice,render,Number.isInteger(saved.index)?saved.index:0)
  const save=()=>{
    try {localStorage.setItem(storageKey,JSON.stringify({...settings,found:[...found],index:reader.index}))} catch {}
  }
  function icon(id,symbol,label) {
    const el=$(id)
    el.querySelector('use').setAttribute('href','#'+symbol)
    el.setAttribute('aria-label',label)
    el.title=label
  }
  function toast(message,delay=2350) {
    clearTimeout(toastTimer)
    $('toast').textContent=message
    $('toast').hidden=false
    toastTimer=setTimeout(()=>$('toast').hidden=true,delay)
  }
  function count() {
    $('count').textContent=found.size
    $('score').setAttribute('aria-label',ids.flat().length+' yıldızdan '+found.size+' tanesi toplandı. Bölümleri göster')
  }
  for (const _ of chapters) $('progress').append(document.createElement('span'))
  function render(r) {
    const {chapter,text,line}=r.page
    if (chapter!==current) {
      current=chapter
      $('chapter').textContent=(chapter+1)+'. Bölüm'
      $('chapterName').textContent=chapters[chapter].title
      trail.load(chapter,chapters[chapter].seed,Web3.utils)
      forest.switchTo(chapters[chapter].scene)
    }
    if (!r.waitingForStep) lastAnswer=''
    if (!stage) {
      $('line').textContent=r.finished?'Masalımız burada bitti. Yıldızların altında bir kez daha yürüyelim mi, Mei?':lastAnswer || text
      $('line').scrollTop=0
    }
    $('walkHint').hidden=!!stage || !r.waitingForStep
    $('caption').classList.toggle('waiting',r.waitingForStep)
    icon('toggle',r.finished?'replay':r.playing?'pause':'play',
      (r.finished?'Masalı baştan dinle':r.playing?'Masalı duraklat':'Masalı başlat')+' (Boşluk)')
    $('next').disabled=!!stage || r.finished
    ;[...$('progress').children].forEach((part,i)=>{
      const fraction=i<chapter || r.finished ? 1 : i>chapter?0:(line+1)/chapters[i].lines.length
      part.style.setProperty('--p',fraction*100+'%')
    })
    save()
  }

  function clearMove() {
    keys.clear()
    grab=null
    pointer=null
    document.querySelectorAll('.keys .down').forEach(b=>b.classList.remove('down'))
  }
  function togglePlay() {
    woods.unlock()
    if (stage) return finishQuestion()
    if (reader.waitingForStep) return toast('Masala devam etmek için yürü.')
    if (reader.playing) {hasStarted=true;reader.pause()}
    else reader.play()
  }
  function changeSound() {
    woods.unlock()
    settings.muted=!settings.muted
    syncSettings()
    if (stage) return finishQuestion()
    reader.refresh()
  }
  function syncSettings() {
    for (const key of ['spoken','ambience','auto']) $(key).checked=settings[key]
    $('speed').value=settings.speed
    $('language').value=settings.english?'en':'tr'
    $('liveOption').hidden=!live
    $('online').checked=online()
    $('ai').hidden=!online() || $('speaker').textContent==='Mei'
    $('notice').textContent=online()?
      'Ses yapay zekâyla üretilir. Masal ve sorular OpenAI’a iletilir. Söylediklerin yazıya çevrilir. API kullanımı ücretlidir. Mikrofonu Q ile açarsın. Konuşman bitince kapanır. Kişisel bilgi paylaşma.':
      'Mikrofonu Q ile açabilirsin. Tarayıcının konuşma tanıma hizmeti sesi işleyebilir. İstersen sorunu T ile yazabilirsin.'
    woods.update(panel.open || document.hidden || !!stage)
    icon('sound',settings.muted?'mute':'volume',settings.muted?'Sesi aç (M)':'Sesi kapat (M)')
    save()
  }
  function chaptersPanel() {
    const holder=$('chapterList')
    holder.replaceChildren()
    chapters.forEach(({title},i)=>{
      const entry=document.createElement('button')
      entry.className='row'+(current===i?' current':'')
      // Chapter titles and star identifiers come only from the bundled book.
      entry.innerHTML='<small>'+String(i+1).padStart(2,'0')+'</small><span>'+title+'</span><span class="stars">'+
        ids[i].map(id=>'<svg class="icon '+(found.has(id)?'':'missing')+'"><use href="#star"/></svg>').join('')+'</span>'
      entry.setAttribute('aria-label',title+', '+ids[i].filter(id=>found.has(id)).length+' / 3 yıldız')
      entry.onclick=()=>{reader.jump(starts[i]);dismiss()}
      holder.append(entry)
    })
  }
  function dismiss() {
    if (!panel.open) return
    panel.close()
    woods.update(document.hidden)
    reader.release('panel')
  }
  function show(name) {
    if (panel.open) return
    if (window.navigator?.userActivation?.hasBeenActive!==false) woods.unlock()
    clearMove()
    reader.hold('panel')
    if (stage) finishQuestion()
    woods.update(true)
    const titles={contents:'Küçük Prens',preferences:'Yürüyüş ayarları'}
    for (const id of Object.keys(titles)) $(id).hidden=id!==name
    $('panelTitle').textContent=titles[name]
    if (name==='contents') chaptersPanel()
    panel.showModal()
    panel.scrollTop=0
  }
  // The same caption holds the story, microphone status and reply.
  // No dialog takes focus, and the trail keeps moving under the player's control.
  function display(next,message,speaker='Totoro') {
    stage=next
    const writing=next==='writing', listening=next==='listening'
    const mei=writing || speaker==='Mei'
    $('speaker').textContent=mei?'Mei':'Totoro'
    $('caption').classList.toggle('mei',mei)
    $('ai').hidden=mei || !online()
    $('walkHint').hidden=true
    $('caption').classList.toggle('engaged',!!next)
    $('caption').classList.toggle('writing',writing)
    $('toggle').disabled=!!next
    $('next').disabled=!!next || reader.finished
    $('writing').hidden=!writing
    $('line').hidden=writing
    if (message) {
      $('line').textContent=message
      $('line').scrollTop=mei?$('line').scrollHeight:0
    }
    $('ask').classList.toggle('listening',listening)
    $('ask').setAttribute('aria-pressed',String(!!next))
    $('askLabel').textContent=next?'İptal et':'Totoro’ya sor'
    $('ask').title=next?'Masala dön (Q veya Esc)':'Totoro’ya soru sor (Q)'
    $('ask').setAttribute('aria-label',$('ask').title)
    if (writing) {
      $('suggest').textContent=chapters[current].question
      $('input').value=''
      $('input').focus?.()
    } else {
      $('input').value=''
      $('input').blur?.()
    }
  }
  function finishQuestion(message,answered=false) {
    if (!stage) return
    const task=question
    question=null
    task?.close()
    // A question before the first step can also start the walk. Keep an
    // explicit pause or a finished book intact.
    if (answered && !hasStarted && !reader.finished && !reader.playing) reader.play()
    if (answered && reader.playing) {
      // A held key or an old path target is not a new step after the reply.
      clearMove()
      lastAnswer=stage==='answer' && $('line').textContent!=='…'?$('line').textContent:''
    }
    display('')
    woods.update(panel.open || document.hidden)
    if (message) toast(message,5000)
    reader.endQuestion(answered)
  }
  function beginQuestion(writing=false,text='') {
    woods.unlock()
    woods.update(true)
    reader.hold('question')
    if (writing) return display('writing')
    display('connecting','Totoro hazırlanıyor…')
    const task=question=new Question({
      settings,page:reader.index,context:woods.context,speaker:voice.local,
      update(next,message,speaker) {
        if (task===question) display(next,message,speaker)
      },
      complete() {if (task===question) finishQuestion('',true)},
      failed(message) {if (task===question) finishQuestion(message)}
    })
    task.start(online(),text)
  }
  function ask() {
    if (reader.blockers.has('setup')) return toast('Ses ayarları hazırlanıyor…')
    if (stage) finishQuestion()
    else beginQuestion()
  }
  const typeQuestion=()=>{
    if (reader.blockers.has('setup')) return toast('Ses ayarları hazırlanıyor…')
    if (stage==='writing') return finishQuestion()
    question?.close()
    question=null
    beginQuestion(true)
  }
  $('ask').onclick=ask
  $('type').onclick=typeQuestion
  $('suggest').onclick=()=>beginQuestion(false,$('suggest').textContent)
  $('inquiry').onsubmit=e=>{
    e.preventDefault()
    const text=$('input').value.trim()
    if (stage==='writing' && text) beginQuestion(false,text)
  }
  $('chapters').onclick=$('score').onclick=()=>show('contents')
  $('options').onclick=()=>show('preferences')
  $('close').onclick=dismiss
  panel.oncancel=e=>{e.preventDefault();dismiss()}
  panel.onclick=e=>{
    const {top,left,bottom,right}=panel.getBoundingClientRect()
    if (e.target===panel && (e.clientX<left || e.clientX>right || e.clientY<top || e.clientY>bottom)) dismiss()
  }
  $('restart').onclick=()=>{reader.jump(0);dismiss()}
  $('language').onchange=()=>{
    settings.english=$('language').value==='en'
    reader.word=0
    syncSettings()
    reader.refresh()
  }
  $('online').onchange=()=>{
    offline=false
    settings.online=$('online').checked
    reader.word=0
    syncSettings()
    reader.refresh()
  }
  for (const key of ['ambience','auto','spoken','speed']) $(key).onchange=()=>{
    settings[key]=key==='speed'?Number($(key).value):$(key).checked
    if (key==='spoken' && settings.spoken) settings.muted=false
    syncSettings()
    reader.refresh()
  }
  $('toggle').onclick=togglePlay
  $('next').onclick=()=>{
    woods.unlock()
    reader.advance()
    if (stage) finishQuestion()
  }
  $('sound').onclick=changeSound
  $('screen').hidden=!document.fullscreenEnabled
  $('screen').onclick=async()=>{
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {toast('Tam ekran kullanılamıyor.')}
  }
  document.onfullscreenchange=()=>icon('screen',document.fullscreenElement?'collapse':'expand',
    document.fullscreenElement?'Tam ekrandan çık (F)':'Tam ekran (F)')

  function walk() {
    woods.unlock()
    if (settings.auto) {settings.auto=false;syncSettings()}
    if (!stage && !reader.playing && !reader.finished && !hasStarted) reader.play()
  }
  function direction(key,down) {
    if (down) {walk();keys.add(key)}
    else keys.delete(key)
    document.querySelector('[data-dir="'+key+'"]').classList.toggle('down',down)
  }
  const map={ArrowUp:'w',ArrowDown:'s',ArrowLeft:'a',ArrowRight:'d',KeyW:'w',KeyA:'a',KeyS:'s',KeyD:'d'}
  document.addEventListener('keydown',e=>{
    if (e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return
    if (panel.open) return
    if (stage==='writing' && e.code!=='Escape') return
    if (e.code==='ShiftLeft'||e.code==='ShiftRight') {keys.add(e.code);return}
    const actions={KeyR:()=>forest.camera.reset(),Space:togglePlay,KeyQ:ask,KeyT:typeQuestion,KeyC:()=>show('contents'),
      KeyM:changeSound,KeyN:()=>$('next').click(),KeyF:()=>$('screen').click(),Escape:()=>stage?finishQuestion():show('preferences')}
    if (!map[e.code] && !actions[e.code]) return
    e.preventDefault()
    if (e.repeat) return
    if (map[e.code]) direction(map[e.code],true)
    else actions[e.code]()
  })
  window.addEventListener('keyup',e=>{
    keys.delete(e.code)
    if (map[e.code]) direction(map[e.code],false)
  })
  window.addEventListener('blur',clearMove)
  document.addEventListener('visibilitychange',()=>{
    if (document.hidden) {
      reader.hold('hidden')
      clearMove()
      if (stage) finishQuestion()
    } else reader.release('hidden')
    woods.update(document.hidden||panel.open)
  })
  window.addEventListener('pagehide',()=>{
    reader.hold('pagehide')
    finishQuestion()
    voice.disconnect()
  })
  window.addEventListener('pageshow',()=>reader.release('pagehide'))
  for (const button of document.querySelectorAll('[data-dir]')) {
    button.onpointerdown=e=>{
      button.setPointerCapture(e.pointerId)
      direction(button.dataset.dir,true)
    }
    button.onlostpointercapture=()=>direction(button.dataset.dir,false)
    button.onclick=e=>{
      if (!e.detail) {
        direction(button.dataset.dir,true)
        setTimeout(()=>direction(button.dataset.dir,false),180)
      }
    }
  }
  const canvas=$('forest')
  canvas.onpointerdown=e=>{
    if (!e.isPrimary || e.button!==0) return
    canvas.setPointerCapture(e.pointerId)
    grab={x:e.clientX,y:e.clientY,dragging:false}
  }
  canvas.onpointermove=e=>{
    if (!grab || !canvas.hasPointerCapture(e.pointerId)) return
    const dx=e.clientX-grab.x,dy=e.clientY-grab.y
    if (!grab.dragging && Math.hypot(dx,dy)<5) return
    grab={x:e.clientX,y:e.clientY,dragging:true}
    forest.camera.drag(dx,dy)
  }
  canvas.onpointerup=e=>{
    if (!grab || !e.isPrimary) return
    const tap=!grab.dragging
    grab=null
    if(!tap) return
    if(lastTap && e.timeStamp-lastTap.time<320 && Math.hypot(e.clientX-lastTap.x,e.clientY-lastTap.y)<24) {
      forest.camera.reset()
      lastTap=pointer=null
      return
    }
    lastTap={time:e.timeStamp,x:e.clientX,y:e.clientY}
    pointer=forest.point(e.clientX,e.clientY)
    if(pointer) walk()
  }
  canvas.onpointercancel=()=>{grab=null}
  canvas.addEventListener('wheel',e=>{
    if(e.ctrlKey) return
    e.preventDefault()
    forest.camera.zoom=Grove.clamp(forest.camera.zoom+e.deltaY*(e.deltaMode===1?.09:.003),-.84,2.8)
  },{passive:false})

  let last=performance.now()
  function animate(now) {
    const dt=Math.min(.05,(now-last)/1000)
    last=now
    if (reader.playing) hasStarted=true
    if (!panel.open && !document.hidden) {
      const side=Number(keys.has('d'))-Number(keys.has('a'))
      const ahead=Number(keys.has('w'))-Number(keys.has('s'))
      const jog=keys.has('ShiftLeft')||keys.has('ShiftRight')
      let [dx,dz]=forest.camera.move(side,ahead)
      if (side || ahead) pointer=null
      else if (pointer) {
        const d=distance(pointer,trail.child)
        if (d<.07) pointer=null
        else {
          const size=Math.max(d,dt*(jog?4.8:2.18))
          dx=(pointer.x-trail.child.x)/size
          dz=(pointer.z-trail.child.z)/size
        }
      } else if (settings.auto && reader.active) {
        dx=Grove.centre(trail.child.z+1)-trail.child.x
        dz=1
      }
      trail.step(dt,dx,dz,jog)
      if (reader.waitingForStep && !stage && (dx || dz) && trail.child.moving) reader.release('step')
      const star=trail.collect(found)
      if (star) {
        forest.sparks.push({...star,t:forest.time})
        count()
        save()
        woods.chime()
        if (found.size===ids.length*3) toast('24 yıldızın hepsini topladın!')
        else if (ids[current].every(id=>found.has(id))) toast('Bu bölümün üç yıldızını da topladın!')
      }
      if (trail.limit && !settings.auto && forest.time-lastWarning>14) {
        toast('Totoro’dan çok uzaklaşma')
        lastWarning=forest.time
      }
    }
    if (!document.hidden) {
      const mouth=stage ? (stage==='answer'?question?.level() || 0:0) : voice.level()
      $('caption').classList.toggle('speaking',mouth>.04)
      forest.render(dt,{mouth,engaged:!!stage,listening:stage==='listening'})
      const cue=forest.takeCatbusCue?.()
      if (cue) woods.catbus(cue.pan)
    }
    requestAnimationFrame(animate)
  }
  if (/^https?:$/.test(location.protocol)) {
    reader.hold('setup')
    $('ask').disabled=true
    fetch('/api/status',{signal:window.AbortSignal?.timeout?.(4000)}).then(r=>r.json()).then(status=>{
      live=!!status.live
      if (location.hash==='#voice') history.replaceState(null,'',location.pathname)
    }).catch(()=>{}).finally(()=>{
      syncSettings()
      reader.release('setup')
      $('ask').disabled=false
    })
  }
  syncSettings()
  count()
  render(reader)
  requestAnimationFrame(animate)
})()
