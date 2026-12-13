import assert from 'node:assert/strict'
import {guns} from '../src/arsenal.js'
import {shops} from '../src/shops.js'
import {loadout} from '../src/loadout.js'
assert.equal(guns.length,12)
assert.equal(new Set(guns.map(g=>g.name)).size,12)
assert.equal(shops.length,6)
const box=shops.find(s=>s.gunId<0)
for(const shop of shops.filter(s=>s.gunId>0)){
  const kit=loadout(),gun=guns[shop.gunId]
  assert.equal(kit.buy(shop,gun.price-1)[0],0)
  assert.equal(kit.item.id,0)
  assert.equal(kit.buy(shop,gun.price)[0],gun.price)
  assert.equal(kit.item.id,shop.gunId)
  assert.equal(kit.buy(shop,1000,true)[0],0)
  kit.item.ammo--
  assert(kit.reload())
  kit.tick(gun.reload)
  assert.equal(kit.item.reserve,gun.reserve-1)
  assert(kit.swap())
  assert.equal(kit.item.id,0)
  assert(kit.swap())
  assert.equal(kit.item.reserve,gun.reserve-1)
  assert.equal(kit.buy(shop,149,true)[0],0)
  assert.equal(kit.buy(shop,150,true)[0],150)
  assert.equal(kit.item.reserve,gun.reserve)
  assert.equal(kit.buy(box,599)[0],0)
  assert.equal(kit.offer,-1)
  assert.equal(kit.buy(box,600)[0],600)
  assert.equal(kit.buy(box,600)[0],0)
  kit.tick(1.8)
  const prize=kit.offer
  assert(prize>0&&prize!==shop.gunId)
  assert.equal(kit.buy(box,0)[0],0)
  assert.equal(kit.item.id,prize)
  assert.equal(kit.offer,-1)
  kit.buy(box,600)
  kit.tick(2)
  kit.tick(13)
  assert.equal(kit.offer,-1)
  assert.equal(kit.item.id,prize)
}
const kit=loadout()
kit.item.ammo=kit.item.reserve=0
assert(!kit.reload())
assert.equal(kit.buy(shops[0],0,true)[0],0)
assert.equal(kit.item.ammo,8)
console.log('12 models, wall pricing, refills, emergency supply, inventory and mystery claims passed')
