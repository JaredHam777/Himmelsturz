export const names={
  radio:'03  /  Radio Room',
  lab:'06  /  Research Lab',
  hall:'04  /  Resonance Hall',
  engine:'02  /  Engine Room',
  bridge:'09  /  Command Bridge',
  lounge:'07  /  Observation Lounge'
}
export const stops=[
  ['hall','Collect points to open doors','Port → Engine','Starboard → Lounge'],
  ['engine','Start the engines at the fan','Port walk','300 pts'],
  ['radio','Tune three radio signals','Forward walk','250 pts'],
  ['lab','Optional serum · +50 HP','Aft walk','250 pts'],
  ['bridge','Set the course at the helm','Through radio room','400 pts'],
  ['lounge','Hold for one full wave','Starboard walk','350 pts']
]
export function guide(run,el){
  const chart=el('chart')
  const rows=stops.map(([id,task,port,starboard])=>{
    const row=document.createElement('section')
    const heading=document.createElement('b')
    heading.textContent=names[id]
    const label=document.createElement('div')
    label.textContent=task
    const text=document.createElement('span')
    text.textContent=port+'   /   '+starboard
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
    const state=run.deck+done.join()
    if(state===last)return
    last=state
    el('location').textContent=names[run.deck]+'  ·  TAB chart'
    rows.forEach((row,i)=>{
      row.classList.toggle('here',stops[i][0]===run.deck)
      row.classList.toggle('complete',!!done[i])
    })
  }
}
