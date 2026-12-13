import {guns} from './arsenal.js'

const fresh=id=>({id,ammo:guns[id].capacity,reserve:guns[id].reserve})
const boxCost=600
export function loadout(){
  const slots=[fresh(0)]
  // Keep the exact slot object for every paid wall purchase. Ammo usage
  // follows the item even when another prize occupies the second slot.
  const rack=new Map()
  let index=0,remaining=0,prize=-1,spin=0,elapsed=0
  const item=()=>slots[index]
  const model=()=>guns[item().id]
  const ammoFull=()=>item().ammo===model().capacity&&item().reserve===model().reserve
  const ammoEmpty=()=>slots.every(s=>!s.ammo&&!s.reserve)
  const refillCost=()=>item().id?150:100
  const owns=id=>slots[id?1:0]?.id===id
  const drawStatus=()=>spin===0&&prize>=0?{name:guns[prize].name,seconds:Math.ceil(elapsed)}:null
  const equip=(id,slot=fresh(id))=>{
    index=id===0?0:1
    slots[index]=slot
    if(rack.has(id))rack.set(id,slot)
    remaining=0
  }
  function price(shop){
    const id=shop.gunId
    if(id===-1)return spin>0||prize>=0?0:boxCost
    if(item().id===id)return ammoFull()?0:refillCost()
    return owns(id)||rack.has(id)?0:guns[id].price
  }
  function prompt(shop){
    const id=shop.gunId
    if(id===-1){
      if(spin>0)return 'MYSTERY BOX  ·  Drawing…'
      const draw=drawStatus()
      if(!draw)return '[E] Mystery box  ·  '+boxCost+' pts'
      if(owns(prize))return '[E] Refill '+draw.name+'  ·  '+draw.seconds+'s'
      const trade=slots[1]?(rack.has(slots[1].id)?'  ·  Stores ':'  ·  Replaces ')+guns[slots[1].id].name:''
      return '[E] Take '+draw.name+trade+'  ·  '+draw.seconds+'s'
    }
    const same=item().id===id
    const refill=' Refill '+model().name+'  '+refillCost()+' pts'
    const supply=ammoFull()?model().name+' ammo full':(same?'[E/G]':'[G]')+refill
    const gun=guns[id]
    const stored=rack.get(id)
    const action=same?'[E]'+refill:owns(id)?'[E] Equip '+gun.name+'  ·  Free':
      stored?'[E] Reclaim '+gun.name+'  ·  Free  ·  '+stored.ammo+' / '+stored.reserve:
      '[E] '+gun.name+'  '+gun.price+' pts'
    const previous=slots[1]
    const trade=id>0&&!owns(id)&&previous?
      (rack.has(previous.id)?'  ·  Stores ':'  ·  Replaces ')+guns[previous.id].name:''
    if(ammoEmpty())return '[G] Emergency pistol ammo  ·  Free  ·  '+action+trade
    return same?supply:action+trade+'  ·  '+supply
  }
  function buy(shop,points,refill=false){
    const id=shop.gunId
    if(id===-1){
      if(refill||spin>0)return [0,'']
      if(prize>=0){
        equip(prize)
        prize=-1
        return [0,model().name+' equipped  ·  Wheel swaps']
      }
      if(points<boxCost)return [0,'Need '+(boxCost-points)+' more pts']
      const pool=guns.map((_,i)=>i).filter(i=>i>0&&i!==slots[1]?.id)
      prize=pool[Math.floor(Math.random()*pool.length)]
      spin=1.7
      elapsed=12
      return [boxCost,'']
    }
    if(refill&&ammoEmpty()){
      index=0
      remaining=0
      item().ammo=model().capacity
      return [0,'Emergency pistol supply']
    }
    if(refill||item().id===id){
      const cost=refillCost()
      if(ammoFull())return [0,'Ammo already full']
      if(points<cost)return [0,'Need '+(cost-points)+' more pts']
      equip(item().id)
      return [cost,'Ammo refilled']
    }
    if(owns(id)){index=id?1:0;remaining=0;return [0,model().name+' equipped']}
    if(rack.has(id)){
      equip(id,rack.get(id))
      return [0,model().name+' reclaimed  ·  Free']
    }
    if(points<guns[id].price)return [0,'Need '+(guns[id].price-points)+' more pts']
    equip(id)
    rack.set(id,item())
    return [guns[id].price,model().name+' unlocked  ·  Wheel swaps']
  }
  function tick(dt){
    if(spin>0)spin=Math.max(0,spin-dt)
    else if(prize>=0&&(elapsed-=dt)<=0)prize=-1
    if(remaining>0){
      remaining-=dt
      if(remaining<1e-6){
        const n=Math.min(item().reserve,model().capacity-item().ammo)
        item().ammo+=n
        item().reserve-=n
        remaining=0
      }
    }
  }
  return {prompt,price,buy,tick,
    swap(){if(slots.length<2)return false;index=1-index;remaining=0;return true},
    reload(){
      if(remaining>0||!item().reserve||item().ammo===model().capacity)return false
      remaining=model().reload
      return true
    },
    resupply(){for(const s of slots)s.reserve=guns[s.id].reserve;if(!item().ammo)this.reload()},
    get offer(){return spin>0?1+Math.floor(spin*19)%11:prize},
    get drawStatus(){return drawStatus()},
    get item(){return item()},get model(){return model()},get progress(){return 1-remaining/model().reload},
    get busy(){return remaining>0}
  }
}
