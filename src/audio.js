import clips from './clips.json' with {type:'json'}

// One bundled request, shared by every scene. Keep playback behind a user gesture.
let bank, thunderClips, volume=.65
const outputs=new Set()

const thunderProfiles=[
  {delay:.74,pan:-.22,echoes:[.21,.48,1.08]},
  {delay:1.12,pan:.10,echoes:[.31,.65,1.21]},
  {delay:1.43,pan:-.29,echoes:[.36,.78,1.44]},
  {delay:.62,pan:.29,echoes:[.17,.55,.97]},
  {delay:.96,pan:-.14,echoes:[.26,.61,1.27]}
]
const thunderRooms={
  lower:[.17,280],roof:[.56,1850],hall:[.26,470],bridge:[.43,1100],lounge:[.42,1050],
  engine:[.19,310],lab:[.24,435],radio:[.33,680]
}

// Seeded noise bands with successive arrivals from different parts of the channel.
function makeThunder(context,{echoes},variant){
  const rate=24000,duration=5.2
  const buffer=context.createBuffer(1,Math.ceil(duration*rate),rate)
  const samples=buffer.getChannelData(0)
  const lowpass=frequency=>1-Math.exp(-2*Math.PI*frequency/rate)
  const bassCut=lowpass(31),bodyCut=lowpass(112+variant*11),crackCut=lowpass(910)
  let seed=814036+variant*40729,bass=0,body=0,crack=0
  const arrivals=[0,...echoes]
  for(let i=0;i<samples.length;i++){
    const time=i/rate
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    const noise=seed/2147483648-1
    bass+=bassCut*(noise-bass)
    body+=bodyCut*(noise-body)
    crack+=crackCut*(noise-crack)
    let roll=0
    for(let j=0;j<arrivals.length;j++){
      const age=time-arrivals[j]
      if(age<0)break
      roll+=(1-Math.exp(-age/(.038+j*.027)))*Math.exp(-age/(.47+j*.16))/(1+j*.67)
    }
    const attack=(1-Math.exp(-time/.013))*Math.exp(-time/.097)
    const fade=Math.min(1,(duration-time)/.5)
    samples[i]=fade*(roll*(bass*2.8+(body-bass)*1.35)+attack*(crack-body)*.8)
  }
  return buffer
}

export async function loadAudio(){
  const response=await fetch(new URL('./airship.ogg',import.meta.url),{signal:AbortSignal.timeout(12000)})
  if(!response.ok)throw Error('Sound bank '+response.status)
  const context=new OfflineAudioContext(1,1,44100)
  bank=await context.decodeAudioData(await response.arrayBuffer())
  for(const [name,[offset,duration]] of Object.entries(clips)){
    if(offset+duration>bank.duration)throw Error('Incomplete sample '+name)
  }
  thunderClips=thunderProfiles.map((profile,variant)=>makeThunder(context,profile,variant))
  return bank
}
export function setVolume(value){
  if(!Number.isFinite(value))return
  volume=Math.min(1,Math.max(0,value))
  for(const out of outputs)out.gain.setTargetAtTime(volume,out.context.currentTime,.012)
}

export function createAudio(makeContext=()=>new AudioContext({latencyHint:'interactive'})){
  let ctx,bus,bed,weatherFilter,weather,playing=false,room='hall',nextVoice=0,timer,left=false
  const sources=new Set(),last={}
  let windBuffer,windGain,windTone,windPan
  function initWind(){
    // Filter a seamless stereo noise loop into a gust-driven rush.
    windBuffer=ctx.createBuffer(2,ctx.sampleRate*5,ctx.sampleRate)
    let seed=93172
    for(let channel=0;channel<2;channel++){
      const data=windBuffer.getChannelData(channel)
      for(let i=0;i<data.length;i++)data[i]=(seed=Math.imul(seed,1664525)+1013904223>>>0)/2147483648-1
    }
    windGain=ctx.createGain()
    windPan=ctx.createStereoPanner()
    windGain.connect(windPan).connect(bus)
    windTone=ctx.createBiquadFilter()
    windTone.type='lowpass'
    windTone.Q.value=.55
    windTone.connect(windGain)
  }
  function wind({x,force},id,rope=false,height=0){
    if(!playing)return
    let open=.065
    if(rope)open=.66
    else if(id==='roof')open=1
    else if(id==='stairs')open=.2+.48*Math.min(1,Math.max(0,height/31))
    else if(id==='bridge'||id==='lounge'||id==='port')open=.13
    else if(id==='lower'||id==='engine')open=.025
    const now=ctx.currentTime
    windGain.gain.setTargetAtTime(open*(.17+.16*force),now,.22)
    windTone.frequency.setTargetAtTime(165+open*(430+830*force),now,.16)
    windPan.pan.setTargetAtTime(x*.057,now,.26)
  }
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
    initWind()
    bed=ctx.createGain()
    bed.connect(bus)
    weatherFilter=ctx.createBiquadFilter()
    weatherFilter.type='lowpass'
    weatherFilter.Q.value=.35
    weather=ctx.createGain()
    weatherFilter.connect(weather).connect(bus)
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
    if(!playing)return
    const now=ctx.currentTime
    bed.gain.setTargetAtTime(({roof:.028,lower:.1,hall:.055,bridge:.04,lounge:.031,engine:.13,lab:.04,radio:.036})[id],now,.3)
    const [level,cutoff]=thunderRooms[id]
    weather.gain.setTargetAtTime(level,now,.2)
    weatherFilter.frequency.setTargetAtTime(cutoff,now,.2)
  }
  function thunder(variant){
    const profile=thunderProfiles[variant]
    if(!playing||!profile||!thunderClips)return
    const source=ctx.createBufferSource(),position=ctx.createStereoPanner()
    source.buffer=thunderClips[variant]
    position.pan.value=profile.pan
    source.connect(position).connect(weatherFilter)
    sources.add(source)
    source.onended=()=>sources.delete(source)
    source.start(ctx.currentTime+profile.delay)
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
    weather.gain.cancelScheduledValues(ctx.currentTime)
    weather.gain.setValueAtTime(0,ctx.currentTime)
    windGain.gain.cancelScheduledValues(ctx.currentTime)
    windGain.gain.setValueAtTime(0,ctx.currentTime)
    const rush=ctx.createBufferSource()
    rush.buffer=windBuffer
    rush.loop=true
    rush.connect(windTone)
    rush.start()
    sources.add(rush)
    rush.onended=()=>sources.delete(rush)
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
  function shatter(){
    play('snap',.65,1.15)
    for(let i=0;i<9;i++){
      const pan=Math.random()-.5
      play(i%3?'ring':'drop',.18/(1+i*.24),1.6+Math.random()*1.5,.025+i*i*.009,pan)
    }
  }
  function arrive(){play('slam',.45,.82);play('ring',.19,1.2,.09)}
  function engine(){play('lock',.39);play('motor',.22,1.22,.4)}
  function course(){play('close',.38);play('ring',.24,.83,.22)}
  function beacon(){play('lock',.36);for(const t of [.7,1,1.3])play('ring',.24,1.3,t)}
  function end(){
    if(!playing)return
    play('slam',.54,.56)
    play('voice2',.35,.83,.14)
    bed.gain.setTargetAtTime(0,ctx.currentTime,.22)
    weather.gain.setTargetAtTime(0,ctx.currentTime,.12)
    playing=false
    timer=setTimeout(pause,3200)
  }
  return {swing:()=>play("drop",.19,1.42),breach,deck,thunder,wind,engine,course,start,pause,pulse,hit,hurt,wave,relay,crew,step,beacon,lift,shatter,arrive,end,reload,defeat}
}
