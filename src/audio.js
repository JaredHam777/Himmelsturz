import clips from './clips.json' with {type:'json'}

// One bundled request, shared by every scene. Keep playback behind a user gesture.
let bank, volume=.65
const outputs=new Set()
export async function loadAudio(){
  const response=await fetch(new URL('./airship.ogg',import.meta.url),{signal:AbortSignal.timeout(12000)})
  if(!response.ok)throw Error('Sound bank '+response.status)
  bank=await new OfflineAudioContext(1,1,44100).decodeAudioData(await response.arrayBuffer())
  for(const [name,[offset,duration]] of Object.entries(clips)){
    if(offset+duration>bank.duration)throw Error('Incomplete sample '+name)
  }
  return bank
}
export function setVolume(value){
  if(!Number.isFinite(value))return
  volume=Math.min(1,Math.max(0,value))
  for(const out of outputs)out.gain.setTargetAtTime(volume,out.context.currentTime,.012)
}

export function createAudio(makeContext=()=>new AudioContext({latencyHint:'interactive'})){
  let ctx,bus,bed,playing=false,room='hall',nextVoice=0,timer,left=false
  const sources=new Set(),last={}
  function choose(group,items){
    const available=items.filter(n=>n!==last[group])
    return last[group]=available[Math.floor(Math.random()*available.length)]
  }
  function init(){
    ctx=makeContext()
    const out=ctx.createGain()
    outputs.add(out)
    ctx.onstatechange=()=>{if(ctx.state==='closed')outputs.delete(out)}
    out.gain.value=volume
    const limiter=ctx.createDynamicsCompressor()
    limiter.threshold.value=-9
    limiter.knee.value=6
    limiter.ratio.value=12
    limiter.attack.value=.002
    limiter.release.value=.13
    bus=ctx.createGain()
    bus.connect(limiter).connect(out).connect(ctx.destination)
    bed=ctx.createGain()
    bed.connect(bus)
  }
  function play(name,level,rate=1,delay=0,pan=0,loop=false){
    if(!playing)return
    const [offset,length]=clips[name]
    const source=ctx.createBufferSource(),amp=ctx.createGain(),position=ctx.createStereoPanner()
    source.buffer=bank
    source.playbackRate.value=rate
    position.pan.value=pan
    amp.gain.value=level
    source.connect(amp).connect(position).connect(loop?bed:bus)
    sources.add(source)
    source.onended=()=>sources.delete(source)
    const when=ctx.currentTime+delay
    if(loop){
      source.loop=true
      source.loopStart=offset
      source.loopEnd=offset+length
      source.start(when,offset)
    }else source.start(when,offset,length)
  }
  function deck(id){
    room=id
    if(playing)bed.gain.setTargetAtTime(({hall:.055,bridge:.04,lounge:.031,engine:.13,lab:.04,radio:.036})[id],ctx.currentTime,.3)
  }
  function start(){
    if(playing||!bank)return
    if(!ctx)try{init()}catch{return}
    clearTimeout(timer)
    for(const source of sources)source.stop()
    sources.clear()
    playing=true
    ctx.resume().catch(()=>{})
    nextVoice=ctx.currentTime+.85
    bus.gain.cancelScheduledValues(ctx.currentTime)
    bus.gain.setValueAtTime(1,ctx.currentTime)
    bed.gain.cancelScheduledValues(ctx.currentTime)
    bed.gain.setValueAtTime(0,ctx.currentTime)
    play('motor',1,.96,0,0,true)
    deck(room)
  }
  function pause(){
    if(!ctx)return
    clearTimeout(timer)
    playing=false
    const t=ctx.currentTime
    bus.gain.setTargetAtTime(0,t,.005)
    for(const source of sources)source.stop(t+.035)
    timer=setTimeout(()=>ctx.suspend().catch(()=>{}),60)
  }
  function breach(x,z){
    const d=Math.hypot(x,z)
    play('open',.25/(1+d*.08),.78,0,.9*x/Math.max(.5,d))
  }
  function pulse(boosted=false,kind='pistol'){
    const n=choose('shot',[1,2,3,4])
    const rate=({compact:1.08,carbine:.9,scatter:.76,long:.83,heavy:.79,pistol:.94}[kind]??.94)+Math.random()*.05
    play('shot'+n,.75,rate)
    play('thump'+n,boosted ? .59 : .47,.8*rate)
    if(boosted)play('ring',.24,1.42,.036)
  }
  function hit(){play('snap',.44,1.12+Math.random()*.14,.071)}
  function defeat(){
    play('clunk',.54,.7,.15)
    play('voice'+choose('defeat',[3,4,6]),.31,1.08,.12)
    if(ctx)nextVoice=Math.max(nextVoice,ctx.currentTime+1.35)
  }
  function reload(){
    play('open',.28,1.24,.055,-.1)
    play('lock',.44,1.12,.49,.15)
    play('close',.31,1.28,1.01)
  }
  function step(soft,sprint){
    left=!left
    const foot=left?'L':'R'
    play(foot+choose(foot,[1,2,3]),(sprint ? .2 : .14)*(soft ? .68 : 1),.92+Math.random()*.11,0,left?-.13:.13)
    if(!soft)play('ring',.045,.78+Math.random()*.16,.021)
  }
  function crew(x,z){
    if(!playing||ctx.currentTime<nextVoice)return
    const distance=Math.hypot(x,z)
    if(distance>16)return
    const name='voice'+choose('crew',[0,1,2,5])
    const rate=.94+Math.random()*.12
    play(name,.43/(1+distance*distance*.023),rate,0,.88*x/Math.max(.5,distance))
    nextVoice=ctx.currentTime+clips[name][1]/rate+1+Math.random()*1.7
  }
  function hurt(){play('thump3',.48,.68);play('drop',.35,.74,.065)}
  function wave(){play('slam',.38,.66);play('door',.26,.71,.18)}
  function relay(complete){play('lock',.48);if(complete)play('close',.45,.8,.64)}
  function lift(up){play('door',.38,up?1:.82);play('open',.3,.58,.29)}
  function arrive(){play('slam',.45,.82);play('ring',.19,1.2,.09)}
  function engine(){play('lock',.39);play('motor',.22,1.22,.4)}
  function course(){play('close',.38);play('ring',.24,.83,.22)}
  function beacon(){play('lock',.36);for(const t of [.7,1,1.3])play('ring',.24,1.3,t)}
  function end(){
    if(!playing)return
    play('slam',.54,.56)
    play('voice2',.35,.83,.14)
    bed.gain.setTargetAtTime(0,ctx.currentTime,.22)
    playing=false
    timer=setTimeout(pause,3200)
  }
  return {swing:()=>play("drop",.19,1.42),breach,deck,engine,course,start,pause,pulse,hit,hurt,wave,relay,crew,step,beacon,lift,arrive,end,reload,defeat}
}
