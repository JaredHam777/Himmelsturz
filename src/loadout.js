import {guns} from './arsenal.js'

const fresh=id=>({id,ammo:guns[id].capacity,reserve:guns[id].reserve})
export function loadout(){
  const slots=[fresh(0)]
  let index=0,remaining=0,prize=-1,spin=0,elapsed=0
  const item=()=>slots[index]
  const model=()=>guns[item().id]
  const equip=id=>{
    index=id===0?0:1
    slots[index]=fresh(id)
    remaining=0
  }
  function prompt(shop){
    if(shop.gunId===-1){
      if(spin>0)return 'MYSTERY BOX  ·  Drawing…'
      return prize<0?'[E] Mystery box  ·  600 pts':'[E] Take '+guns[prize].name+'  ·  '+Math.ceil(elapsed)+'s'
    }
    const gun=guns[shop.gunId]
    if(slots.every(s=>!s.ammo&&!s.reserve))return '[G] Emergency pistol supply  ·  Free'
    const same=item().id===shop.gunId
    return (same?'':shop.gunId===0?'[E] Service pistol  ·  ':'[E] '+gun.name+'  '+gun.price+' pts  ·  ')+
      (same?'[E/G]':'[G]')+' Refill '+model().name+'  '+(item().id?150:100)+' pts'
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
      if(points<600)return [0,'Need '+(600-points)+' more pts']
      const pool=guns.map((_,i)=>i).filter(i=>i>0&&i!==slots[1]?.id)
      prize=pool[Math.floor(Math.random()*pool.length)]
      spin=1.7
      elapsed=12
      return [600,'']
    }
    if(slots.every(s=>!s.ammo&&!s.reserve)&&refill){
      index=0
      remaining=0
      item().ammo=model().capacity
      return [0,'Emergency pistol supply']
    }
    if(refill||item().id===id){
      const cost=item().id?150:100
      if(item().reserve===model().reserve&&item().ammo===model().capacity)return [0,'Ammo already full']
      if(points<cost)return [0,'Need '+(cost-points)+' more pts']
      equip(item().id)
      return [cost,'Ammo refilled']
    }
    if(slots.some(s=>s.id===id)){index=id?1:0;remaining=0;return [0,model().name+' equipped']}
    if(points<guns[id].price)return [0,'Need '+(guns[id].price-points)+' more pts']
    equip(id)
    return [guns[id].price,model().name+' equipped  ·  Wheel swaps']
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
  return {prompt,buy,tick,
    swap(){if(slots.length<2)return false;index=1-index;remaining=0;return true},
    reload(){
      if(remaining>0||!item().reserve||item().ammo===model().capacity)return false
      remaining=model().reload
      return true
    },
    resupply(){for(const s of slots)s.reserve=guns[s.id].reserve;if(!item().ammo)this.reload()},
    get offer(){return spin>0?1+Math.floor(spin*19)%11:prize},
    get item(){return item()},get model(){return model()},get progress(){return 1-remaining/model().reload},
    get busy(){return remaining>0}
  }
}
