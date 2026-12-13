import {gates} from './world.js'
export const names={
  radio:'03  /  Radio Room',
  lab:'06  /  Research Lab',
  hall:'04  /  Resonance Hall',
  engine:'02  /  Engine Room',
  bridge:'09  /  Command Bridge',
  lounge:'07  /  Observation Lounge'
}
export const rewards={
  engine:'×2 damage, supplies, +250 pts',
  radio:'Flight clearance, +250 pts',
  lab:'Restore health, +50 max HP',
  bridge:'Lounge defense, +250 pts',
  lounge:'Supplies, +1,000 pts'
}
export const stops=[
  ['hall','Collect points to open doors','Port → Engine  /  Starboard → Lounge'],
  ['engine','Start engines','Port walk'],
  ['radio','Tune three signals','Forward walk'],
  ['lab','Take serum','Aft walk'],
  ['bridge','Set course','Through Radio'],
  ['lounge','Hold one full wave','Starboard walk']
]
export function balance(points,cost){
  return points<cost?(cost-points)+' pts short':(points-cost)+' pts left'
}
export function guide(run,el){
  const chart=el('chart')
  const rows=stops.map(([id,task,route])=>{
    const row=document.createElement('section')
    const heading=document.createElement('b')
    heading.textContent=names[id]
    const label=document.createElement('div')
    label.textContent=task+(rewards[id]?'  ·  '+rewards[id]:'')
    const text=document.createElement('span')
    text.textContent=route
    row.append(heading,label,text)
    chart.append(row)
    return row
  })
  const close=()=>chart.hidden=true
  addEventListener('keydown',e=>{
    if(e.code!=='Tab'||!run.active)return
    e.preventDefault()
    chart.hidden=false
  })
  addEventListener('keyup',e=>{if(e.code==='Tab')close()})
  addEventListener('blur',close)
  let last=''
  return ()=>{
    const visible=run.active
    el('location').hidden=!visible
    if(!visible){close();return}
    const done=[run.opened.size>0,run.enginesRunning,run.clearance,run.serum,run.courseLocked,run.beaconSent]
    const state=run.deck+done.join()+'|'+run.points+'|'+run.opened.size
    if(state===last)return
    last=state
    el('location').textContent=names[run.deck]+'  ·  TAB chart'
    rows.forEach((row,i)=>{
      row.classList.toggle('here',stops[i][0]===run.deck)
      row.classList.toggle('complete',!!done[i])
      const [id,,route]=stops[i]
      const gate=gates.find(g=>g.id===id)
      if(!gate)return
      const unlocked=run.opened.has(id)
      row.dataset.access=unlocked?'open':run.points>=gate.cost?'ready':'locked'
      row.querySelector('span').textContent=route+'  /  '+(unlocked?'Open':gate.cost+' pts  ·  '+balance(run.points,gate.cost))
    })
  }
}
