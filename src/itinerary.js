import {gates,flight,inLift} from './world.js'
export const names={
  port:'02  /  Port Lounge',stairs:'ST  /  Stairwell',outside:'EX  /  Exterior',
  lower:'01  /  Machinery',roof:'03  /  Roof walk',
  radio:'02  /  Radio Room',
  lab:'02  /  Research Lab',
  hall:'02  /  Resonance Hall',
  engine:'01  /  Engine Room',
  bridge:'02  /  Command Bridge',
  lounge:'02  /  Observation Lounge'
}
export const rewards={
  engine:'×2 damage, supplies, +250 pts',
  radio:'Flight clearance, +250 pts',
  lab:'Restore health, +50 max HP',
  bridge:'Lounge defense, +250 pts',
  lounge:'Supplies, +1,000 pts'
}
export const stops=[
  ['hall','Collect points to open doors','Port lounge  /  Starboard observation'],
  ['engine','Start engines','Down starboard stairs'],
  ['radio','Tune three signals','Forward gallery'],
  ['lab','Take serum','Aft walk'],
  ['bridge','Set course','Through Radio'],
  ['lounge','Hold one full wave','Starboard via hall or galleries']
]
export function balance(points,cost){
  return points<cost?(cost-points)+' pts short':(points-cost)+' pts left'
}
export function guide(run,el){
  const chart=el('chart')
  const marker=el('chartPosition')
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
    if(!chart.hidden){
      const id=inLift(run.level)?'gallery':['gallery','roof','lower'].includes(run.level)?run.level:'main'
      const plan=el('deckPlan')
      if(plan.dataset.level!==id){
        plan.dataset.level=id
        plan.querySelector('img').src=import.meta.env.BASE_URL+(id==='main'?'deck':id)+'-plan.svg'
      }
      const scale=id==='main'?.96:id==='roof'?.69:id==='gallery'?1.45:1.75
      marker.style.left=(run.position.x*scale+23)/46*100+'%'
      marker.style.top=((run.position.z-(id==='main'?0:6))*scale+47)/92*100+'%'
    }
    const done=[run.opened.size>0,run.enginesRunning,run.clearance,run.serum,run.courseLocked,run.beaconSent]
    const state=run.level+run.deck+done.join()+'|'+run.points+'|'+run.opened.size
    if(state===last)return
    last=state
    const stair=flight(run.level)
    const location=inLift(run.level)?'Cargo elevator':run.level==='gallery'?'Upper gallery':stair?.to==='gallery'?'Gallery stairs':names[run.deck]
    el('location').textContent=location+'  ·  TAB chart'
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
