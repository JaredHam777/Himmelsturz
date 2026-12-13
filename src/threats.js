import * as T from 'three'

// Screen bearings follow the player's heading even when looking down at the deck.
// Combine overlapping cues so a nearby attack always wins over a distant hatch.
export function bearings(threats,position,yaw){
  const visible=[]
  for(const t of threats){
    const x=t.x-position.x,z=t.z-position.z
    const distance=Math.hypot(x,z)
    if(t.kind==='hatch'&&distance>18)continue
    const angle=Math.atan2(x,-z)+yaw
    visible.push({angle,kind:t.kind,distance,progress:T.MathUtils.clamp(t.progress,0,1)})
  }
  visible.sort((a,b)=>a.kind===b.kind?b.progress-a.progress||a.distance-b.distance:a.kind==='strike'?-1:1)
  const cues=[]
  for(const cue of visible){
    if(!cues.some(c=>Math.cos(c.angle-cue.angle)>.9))cues.push(cue)
  }
  return cues
}

export function threatDisplay(container){
  const pool=[]
  function marker(){
    const node=document.createElement('div')
    node.innerHTML=`<svg viewBox="-32 -22 64 44" fill="none" stroke-linejoin="round" stroke-linecap="round">
      <path class="rail" d="M-28 7 Q0 -4 28 7"/>
      <path class="timer" pathLength="1" d="M-28 7 Q0 -4 28 7"/>
      <path class="tip" d="M-11 -3 L0 -14 L11 -3 L0 -7 Z"/>
      <path class="second" d="M-9 14 L0 8 L9 14"/>
    </svg>`
    container.append(node)
    return {node,timer:node.querySelector('.timer')}
  }
  return (run,camera)=>{
    const cues=run.active?bearings(run.threats,camera.position,camera.rotation.y):[]
    for(let i=0;i<cues.length;i++){
      const {angle,kind,progress}=cues[i]
      const {node,timer}=pool[i]??=marker()
      node.hidden=false
      node.dataset.kind=kind
      node.style.transform='rotate('+angle+'rad)'
      timer.style.strokeDasharray=progress+' 1'
      timer.style.strokeDashoffset=(progress-1)*.5
    }
    for(let i=cues.length;i<pool.length;i++)pool[i].node.hidden=true
  }
}
