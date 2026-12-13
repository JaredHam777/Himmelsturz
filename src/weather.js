// Each block contains two independently shuffled rounds. Durations in the
// second round complement the first so all three states get equal airtime.
export const airspeed=24
export function weatherCycle(random=Math.random){
  const queue=[]
  let current,elapsed=0
  function refill(){
    const total=66+random()*36
    const durations=[0,1,2].map(()=>total*(.32+.36*random()))
    let last=current?.kind
    for(let round=0;round<2;round++){
      const bag=['dry','rain','snow'].map((kind,i)=>({kind,seconds:round?total-durations[i]:durations[i]}))
      while(bag.length){
        const choices=bag.filter(item=>item.kind!==last)
        const next=choices[Math.floor(random()*choices.length)]
        queue.push(next)
        bag.splice(bag.indexOf(next),1)
        last=next.kind
      }
    }
  }
  refill()
  current=queue.shift()
  return dt=>{
    elapsed+=dt
    while(elapsed>=current.seconds){
      elapsed-=current.seconds
      if(!queue.length)refill()
      current=queue.shift()
    }
    const fade=Math.min(1,elapsed/3,(current.seconds-elapsed)/3)
    return {kind:current.kind,amount:fade*fade*(3-2*fade),remaining:current.seconds-elapsed}
  }
}

// Integrals of the gust velocities keep the field continuous across frames.
export function windAt(t){
  const x=4*Math.sin(.73*t)+2.4*Math.sin(1.61*t)
  const surge=3*Math.sin(.49*t)+1.7*Math.sin(1.87*t)
  return {x,z:airspeed+surge,force:.5+surge/10,
    across:-4/.73*Math.cos(.73*t)-2.4/1.61*Math.cos(1.61*t),
    aft:airspeed*t-3/.49*Math.cos(.49*t)-1.7/1.87*Math.cos(1.87*t)}
}
