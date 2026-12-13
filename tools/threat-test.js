// Headless threat regression using the real controller, navigation and crew rigs.
import assert from 'node:assert/strict'
import * as T from 'three'
import {game} from '../src/game.js'
import {portals, navigation} from '../src/world.js'

const input = {}, ui = {}
const el = id => ui[id] ??= {style: {}, hidden: true}
globalThis.addEventListener = (id, handler) => input[id] = handler
globalThis.document = {
  addEventListener,
  exitPointerLock() {
    document.pointerLockElement = null
    input.pointerlockchange()
  }
}
const canvas = {
  requestPointerLock() {
    document.pointerLockElement = this
    input.pointerlockchange()
  }
}
const audio = new Proxy({}, {get: () => () => {}})
const scene = new T.Scene(), camera = new T.PerspectiveCamera()
const run = game(scene, camera, canvas, el, {audio})
const pos = camera.position
const nav = navigation()
const actors = () => scene.children.filter(actor => actor.userData.animate)
const range = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const status = () => el('status').textContent ?? ''
const hp = () => Number(status().match(/(\d+) HP/)?.[1])
const points = () => Number(status().match(/(\d+) PTS/)?.[1])
const key = (code, down) => input[down ? 'keydown' : 'keyup']({code})
const tap = code => { key(code, true); key(code, false) }
const fire = down => input[down ? 'mousedown' : 'mouseup']({button: 0})
let hz, dt, frame, strikes, damage, scenario
const time = () => frame * dt
const context = () => scenario + ' at ' + hz + ' Hz, ' + time().toFixed(2) + ' s: ' + status()

function look(target) {
  const yaw = Math.atan2(pos.x - target.x, pos.z - target.z)
  const pitch = Math.atan2((target.y ?? pos.y) - pos.y, range(pos, target))
  input.mousemove({movementX: (camera.rotation.y - yaw) / .002, movementY: (camera.rotation.x - pitch) / .002})
}

function travel(target, sprint = false) {
  if (target) look({x: target.x, z: target.z})
  key('KeyW', !!target)
  key('ShiftLeft', !!target && sprint)
}

function step() {
  const before = hp()
  run.update(dt)
  frame++
  assert(run.active && !run.dying, context())
  assert(nav.walk(pos.x, pos.z), 'Player left walkable deck: ' + context())

  const active = new Map()
  for (const mark of run.threats) {
    assert(Number.isFinite(mark.x) && Number.isFinite(mark.z), context())
    assert(mark.progress >= 0 && mark.progress <= 1, context())
    assert(['hatch', 'strike'].includes(mark.kind), context())
    if (mark.kind !== 'strike') continue
    const actor = actors().find(actor => range(actor.position, mark) < 1e-6)
    assert(actor, 'Strike must identify its crew in world coordinates: ' + context())
    const previous = strikes.get(actor)
    assert(!previous || mark.progress >= previous.progress, 'Strike progress reversed: ' + context())
    active.set(actor, {since: previous?.since ?? time(), progress: mark.progress})
  }
  if (hp() < before) {
    const resolved = [...strikes].filter(([actor]) => !active.has(actor) && range(actor.position, pos) <= 1.15)
    assert(resolved.length, 'Damage without a prior strike warning: ' + context())
    const [actor, warning] = resolved.sort(([a], [b]) => range(a.position, pos) - range(b.position, pos))[0]
    const delay = time() - warning.since
    assert(delay >= .35 && delay <= .5, 'Unexpected strike warning duration ' + delay + ': ' + context())
    damage.push({actor, time: time(), delay})
  }
  strikes = active
}

function until(predicate, seconds, label, advance = step) {
  for (let i = 0; i < Math.ceil(seconds * hz) && !predicate(); i++) advance()
  assert(predicate(), label + ': ' + context())
}

async function fresh(label) {
  scenario = label
  run.reset()
  nav.open.clear()
  frame = 0
  strikes = new Map()
  damage = []
  await el('play').onclick()
  step()
  assert.equal(hp(), 100, context())
}

function shoot(actor) {
  look(actor.getObjectByName('skull').localToWorld(new T.Vector3(0, .14, 0)))
  fire(true)
  fire(false)
}

function walk(target) {
  until(() => range(pos, target) < .38, 10, 'Could not reach waypoint', () => {
    travel(nav.routes(target)(pos), true)
    step()
  })
  travel(null)
}

async function firstExploration() {
  await fresh('First exploration')
  const opener = actors()[0]
  travel(opener.position)
  until(() => strikes.has(opener), 3, 'Opening crew did not telegraph')
  travel(null)
  assert.equal(hp(), 100, context())
  until(() => damage.length, 1, 'Opening crew did not land its strike')
  assert.equal(damage[0].actor, opener, context())
  return damage[0]
}

async function dodge() {
  await fresh('Dodge')
  const opener = actors()[0]
  travel(opener.position)
  until(() => strikes.has(opener), 3, 'Opening crew did not telegraph')
  const started = strikes.get(opener).since
  const startZ = pos.z
  travel({x: 0, z: 24}, true)
  until(() => time() - started >= .55, 1, 'Dodge did not finish')
  travel(null)
  assert(pos.z - startZ > 2.5, context())
  assert(!strikes.has(opener), 'Strike persisted after retreat: ' + context())
  assert.equal(hp(), 100, 'Retreating during the strike warning must avoid damage: ' + context())
}

async function interrupt(){
  await fresh('Interrupted strike')
  const opener = actors()[0]
  travel(opener.position)
  until(() => strikes.has(opener), 3, 'No strike to interrupt')
  travel(null)
  const before = run.threats
  tap('Escape')
  assert.deepEqual(run.threats, [], 'Paused HUD must hide threats')
  await el('play').onclick()
  assert.deepEqual(run.threats, before, 'Resume must preserve strike timing')
  look({...opener.position, y:.9})
  fire(true)
  fire(false)
  step()
  assert(!strikes.has(opener), 'Stun failed to interrupt the strike')
  assert.equal(points(), 0, 'Test requires the crew member to survive')
  const interrupted = time()
  until(() => time() - interrupted >= .5, 1, 'No time elapsed after stun')
  assert.equal(hp(), 100, 'Interrupted attack still dealt damage')
  until(() => damage.length, 1, 'Stunned crew never recovered')
}

async function jumpTiming(){
  await fresh('Jump timing')
  const opener = actors()[0]
  travel(opener.position)
  until(() => strikes.has(opener), 3, 'Missing attack')
  travel(null)
  tap('Space')
  const jumped = time()
  until(() => time() - jumped >= .52, 1, 'Jump did not progress')
  assert.equal(hp(), 100, 'A jump timed to clear the strike should dodge it')
  // Repeating jumps in place should not keep resetting an attack forever.
  until(() => hp() < 100, 3, 'Jumping in place prevented all damage', () => {
    if (!run.equipment.airborne) tap('Space')
    step()
  })
}

async function backtrack() {
  await fresh('Hatch on backtrack')
  const opener = actors()[0]
  shoot(opener)
  step()
  assert(points() >= 100, 'The opening crew must be cleared to isolate the hatch: ' + context())

  walk({x: 0, z: 20})
  walk({x: 0, z: 24})
  const firstHatch = () => run.threats.find(mark => mark.kind === 'hatch')
  until(firstHatch, 3, 'No hatch warning')
  const mark = firstHatch(), warned = time()
  const hatch = scene.children.find(o => o.name === 'Pressure hatch' && range(o.position, mark) < 1e-6)
  const actor = actors().find(o => range(o.position, mark) < 1e-6)
  assert(hatch && actor && !actor.visible, 'Hatch warning must precede visible crew: ' + context())

  let visible, emerged, progress = mark.progress
  until(() => damage.length, 16, 'Hatch crew never struck on backtrack', () => {
    const target = hatch.parent ? mark : actor.position
    travel(range(pos, target) > .75 ? nav.routes(target)(pos) : null, true)
    for (const other of actors()) {
      if (other === opener || other === actor || !other.visible || other.position.y !== 0) continue
      if (range(other.position, pos) > 3 || !nav.clear(pos, other.position)) continue
      if (range(other.position, pos) >= range(actor.position, pos) && !strikes.has(other)) continue
      shoot(other)
      break
    }
    step()
    if (visible === undefined && actor.visible) visible = time()
    if (emerged === undefined && !hatch.parent) emerged = time()
    if (hatch.parent) {
      const marker = run.threats.find(next => next.kind === 'hatch' && range(next, mark) < 1e-6)
      assert(marker && marker.progress >= progress, 'Hatch warning lost or reversed: ' + context())
      progress = marker.progress
    }
  })
  travel(null)
  assert.equal(damage[0].actor, actor, 'First backtrack damage must come from the tracked hatch: ' + context())
  assert(visible - warned >= .25, context())
  assert(emerged - warned >= 1.25 && emerged - warned <= 1.45, context())
  assert(damage[0].time - emerged >= .35, context())
  return {visible: visible - warned, emerged: emerged - warned, damage: damage[0].time - warned}
}

async function newlyOpened(id, approach, retreat, crossed) {
  await fresh('Simultaneous pursuit through ' + id)
  const gate = portals.filter(gate => gate.id === id).sort((a,b) =>
    range(a, approach.at(-1)) - range(b, approach.at(-1)))[0]
  until(() => points() >= gate.cost, 30, 'Could not afford the gate', () => {
    const target = actors().filter(actor => actor.visible && actor.position.y === 0 &&
      actor.getObjectByName('ember').visible && nav.clear(pos, actor.position))
      .sort((a, b) => range(a.position, pos) - range(b.position, pos))[0]
    if (target) shoot(target)
    step()
  })
  const pursuers = () => actors().filter(actor => actor.visible && actor.position.y === 0 &&
    actor.getObjectByName('ember').visible && !crossed(actor.position))
  for (const waypoint of approach) walk(waypoint)
  until(() => pursuers().filter(actor => range(actor.position, gate) <= 12).length >= 2,
    25, 'Two live pursuers did not reach the closed door')
  const crew = pursuers().filter(actor => range(actor.position, gate) <= 12)
  assert.equal(run.interaction?.gate?.id, id, context())
  assert(!run.opened.has(id) && crew.every(actor => !crossed(actor.position)), context())
  assert(!nav.clear(pos, retreat), 'Closed gate did not block approach: ' + context())
  tap('KeyE')
  assert(run.opened.has(id), context())
  nav.open.add(id)
  const opened = time()
  walk(retreat)
  until(() => crew.filter(actor => crossed(actor.position)).length >= 2, 15,
    'Simultaneous pursuers could not pass the newly opened gate')
  return time() - opened
}

for (hz of [20, 60, 120]) {
  dt = 1 / hz
  const exploration = await firstExploration()
  await dodge()
  await jumpTiming()
  await interrupt()
  const hatch = await backtrack()
  const lab = await newlyOpened('lab', [{x: 0, z: 28.5}], {x: 0, z: 37}, p => p.z > 32)
  const engine = await newlyOpened('engine',
    [{x: 0, z: 22}, {x: -13, z: 22}, {x: -13, z: 20.3}],
    {x: -13, z: 13}, p => p.x < -11 && p.z < 19)
  console.log([
    hz + ' Hz',
    'exploration first damage ' + exploration.time.toFixed(2) + 's (strike warning ' + exploration.delay.toFixed(2) + 's)',
    'hatch to visible ' + hatch.visible.toFixed(2) + 's, emerged ' + hatch.emerged.toFixed(2) + 's, damage ' + hatch.damage.toFixed(2) + 's',
    'retreat dodge avoided damage',
    'two followers through lab in ' + lab.toFixed(2) + 's and engine in ' + engine.toFixed(2) + 's'
  ].join(' | '))
}
