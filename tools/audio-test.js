import {chromium} from 'playwright'
import {createServer} from 'vite'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const server=await createServer({server:{hmr:false,watch:null,host:'127.0.0.1'}})
await server.listen()
const browser=await chromium.launch()
try{
  const page=await browser.newPage()
  await page.goto(server.resolvedUrls.local[0]+'src/clips.json?raw')
  const result=await page.evaluate(async()=>{
    const {createAudio,loadAudio,setVolume}=await import('/src/audio.js')
    const bank=await loadAudio()
    const {createStorm}=await import('/src/storm.js')
    const storm=await createStorm({add(){}})
    const calls=[]
    for(const [time,flashes] of [[3.3,true],[3.36,true],[3.54,true],[13.25,false],[13.33,false]]){
      const intensity=storm.update(time,flashes,id=>calls.push(id))
      if(!flashes&&intensity)throw Error('Reduced flashing emitted a flash')
      if(time===3.3&&!intensity)throw Error('Missing first lightning strike')
    }
    if(calls.join()!=='0,1')throw Error('Expected one thunder roll per lightning event, got '+calls)
    const clips=(await import('/src/clips.json')).default
    for(const [name,[offset,length]] of Object.entries(clips)){
      const data=bank.getChannelData(0).subarray(Math.ceil(offset*44100),Math.floor((offset+length)*44100))
      if(!data.some(v=>Math.abs(v)>.1))throw Error(name+' is silent')
    }
    const rate=24000
    async function renderWeather(room,withThunder,gust){
      const context=new OfflineAudioContext(2,rate*6,rate)
      const audio=createAudio(()=>context)
      audio.deck(room)
      audio.start()
      if(withThunder)audio.thunder(0)
      if(gust!==undefined)audio.wind({x:0,force:gust},room)
      return (await context.startRendering()).getChannelData(0)
    }
    function weatherLevel(mix,ambient,start,end){
      let power=0
      for(let i=rate*start;i<rate*end;i++)power+=(mix[i]-ambient[i])**2
      return Math.sqrt(power/(rate*(end-start)))
    }
    const [bridge,bridgeAmbient,engine,engineAmbient]=await Promise.all([
      renderWeather('bridge',true),renderWeather('bridge',false),
      renderWeather('engine',true),renderWeather('engine',false)
    ])
    const [roof,still,calm,inside]=await Promise.all([
      renderWeather('roof',false,1),renderWeather('roof',false),
      renderWeather('roof',false,0),renderWeather('engine',false,1)
    ])
    const wind={
      roof:weatherLevel(roof,still,2,5),
      calm:weatherLevel(calm,still,2,5),
      inside:weatherLevel(inside,engineAmbient,2,5)
    }
    const thunder={
      before:weatherLevel(bridge,bridgeAmbient,.15,.7),
      bridge:weatherLevel(bridge,bridgeAmbient,.9,2),
      engine:weatherLevel(engine,engineAmbient,.9,2),
      roll:weatherLevel(bridge,bridgeAmbient,2.5,3.5)
    }
    const ctx=new OfflineAudioContext(2,rate*10,rate)
    const mix=createAudio(()=>ctx)
    setVolume(.65)
    mix.start()
    mix.wave()
    const cues=[
      [.6,()=>{mix.step(false,false);mix.thunder(0)}],[1,()=>mix.step(false,false)],
      [1.4,()=>mix.crew(-3,2)],[2.7,()=>{mix.pulse();mix.hit()}],
      [3.04,()=>{mix.pulse();mix.hit();mix.defeat()}],
      [3.6,()=>mix.wind({x:-3,force:.3},'stairs')],[4.5,mix.reload],
      [4.7,()=>mix.wind({x:4,force:1},'roof')],[7,()=>mix.wind({x:1,force:.3},'hall')],[6,()=>mix.pulse(true)],[6.27,()=>mix.pulse(true)],[6.54,()=>mix.pulse(true)],
      [7.3,()=>mix.lift(true)],[8.3,mix.shatter],[9.2,mix.arrive],[9.75,()=>setVolume(0)]
    ]
    cues.sort((a,b)=>a[0]-b[0])
    const stops=cues.map(([t])=>ctx.suspend(t))
    const done=ctx.startRendering()
    for(const [i,stop] of stops.entries()){
      await stop
      cues[i][1]()
      await ctx.resume()
    }
    const rendered=await done
    const L=rendered.getChannelData(0),R=rendered.getChannelData(1)
    const samples=new Int16Array(L.length)
    let peak=0,tail=0
    for(let i=0;i<L.length;i++){
      peak=Math.max(peak,Math.abs(L[i]),Math.abs(R[i]))
      if(i>L.length-rate*.05)tail=Math.max(tail,Math.abs(L[i]),Math.abs(R[i]))
      samples[i]=Math.round((L[i]+R[i])*16383)
    }
    return {peak,tail,wind,thunder,count:Object.keys(clips).length,pcm:Array.from(samples)}
  })
  const {peak,tail,wind,thunder,count,pcm}=result
  console.log({peak,tail,count,wind,thunder})
  assert(wind.roof>.01&&wind.roof>1.5*wind.calm&&wind.calm>5*wind.inside&&wind.inside>0)
  assert(peak>.1&&peak<1&&tail<.001)
  assert(thunder.before<.00001&&thunder.bridge>.01&&thunder.bridge>1.5*thunder.engine&&thunder.roll>.001)
  const wav=Buffer.alloc(44+pcm.length*2)
  wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8)
  wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22)
  wav.writeUInt32LE(24000,24);wav.writeUInt32LE(48000,28);wav.writeUInt16LE(2,32)
  wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(wav.length-44,40)
  pcm.forEach((v,i)=>wav.writeInt16LE(v,44+i*2))
  await mkdir('review',{recursive:true})
  await writeFile('review/Mix.wav',wav)
}finally{await browser.close();await server.close()}
