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
    const clips=(await import('/src/clips.json')).default
    for(const [name,[offset,length]] of Object.entries(clips)){
      const data=bank.getChannelData(0).subarray(Math.ceil(offset*44100),Math.floor((offset+length)*44100))
      if(!data.some(v=>Math.abs(v)>.1))throw Error(name+' is silent')
    }
    const rate=24000
    const ctx=new OfflineAudioContext(2,rate*10,rate)
    const mix=createAudio(()=>ctx)
    setVolume(.65)
    mix.start()
    mix.wave()
    const cues=[
      [.6,()=>mix.step(false,false)],[1,()=>mix.step(false,false)],
      [1.4,()=>mix.crew(-3,2)],[2.7,()=>{mix.pulse();mix.hit()}],
      [3.04,()=>{mix.pulse();mix.hit();mix.defeat()}],
      [4.5,mix.reload],[6,()=>mix.pulse(true)],[6.27,()=>mix.pulse(true)],[6.54,()=>mix.pulse(true)],
      [7.3,()=>mix.lift(true)],[9.2,mix.arrive],[9.75,()=>setVolume(0)]
    ]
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
    return {peak,tail,count:Object.keys(clips).length,pcm:Array.from(samples)}
  })
  const {peak,tail,count,pcm}=result
  console.log({peak,tail,count})
  assert(peak>.1&&peak<1&&tail<.001)
  const wav=Buffer.alloc(44+pcm.length*2)
  wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8)
  wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22)
  wav.writeUInt32LE(24000,24);wav.writeUInt32LE(48000,28);wav.writeUInt16LE(2,32)
  wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(wav.length-44,40)
  pcm.forEach((v,i)=>wav.writeInt16LE(v,44+i*2))
  await mkdir('review',{recursive:true})
  await writeFile('review/Mix.wav',wav)
}finally{await browser.close();await server.close()}
