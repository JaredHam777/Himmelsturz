export const names={
  hall:'04  /  Resonance Hall',
  engine:'02  /  Engine Room',
  bridge:'09  /  Command Bridge',
  lounge:'07  /  Observation Lounge'
}
export const stops=[
  ['hall','Power both lift relays','Port → Engine room','Starboard → Lounge'],
  ['engine','Start the engines at the fan','Port → Hall','Starboard → Bridge'],
  ['bridge','Set the course at the helm','Port → Lounge','Starboard → Engine room'],
  ['lounge','Hold for one full wave','Port → Bridge','Starboard → Hall']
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
    if(!el('lift').hidden)return
    chart.hidden=false
  })
  addEventListener('keyup',e=>{if(e.code==='Tab')close()})
  addEventListener('blur',close)
  let last=''
  return ()=>{
    const visible=run.active&&el('lift').hidden
    el('location').hidden=!visible
    if(!visible){close();return}
    const done=[run.equipment.boosted,run.enginesRunning,run.courseLocked,run.beaconSent]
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
