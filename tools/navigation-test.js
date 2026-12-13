// Run with node tools/navigation-test.js [seed]. Uses the game's navigation
// footprint and crew steering without a browser, render loop or new dependency.
import {gates, portals, navigation, zone} from '../src/world.js'

const seed = process.argv[2] === undefined ? 0x5a17 : Number(process.argv[2])
if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) {
  throw new Error('Use a seed from 0 through 4294967295.')
}
let randomState = seed
function random() {
  randomState = (Math.imul(randomState, 1664525) + 1013904223) >>> 0
  return randomState / 0x100000000
}

const point = (x, z) => ({x, z})
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const describe = ({x, z}) => '(' + x.toFixed(3) + ', ' + z.toFixed(3) + ')'
const centers = {
  hall: point(0, 24),
  port: point(-11, 5),
  lounge: point(11, -5),
  lab: point(2.2, 39),
  radio: point(-2.2, -18),
  bridge: point(2.8, -37)
}
const rooms = {
  hall: [-1.08, 1.08, 6, 29],
  port: [-13.7, -7.1, -6.3, 18.3],
  lounge: [7, 13.7, -7.3, 19.3],
  lab: [-2.9, 2.9, 32.6, 41.4],
  radio: [-2.9, 2.9, -21.4, -12.6],
  bridge: [-3.8, 3.8, -41.8, -27.85]
}
function sample(room) {
  const [left, right, bottom, top] = rooms[room]
  return point(left + random() * (right - left), bottom + random() * (top - bottom))
}

function pursue(nav, crew, target, route, dt, speed) {
  if (distance(crew, target) <= .86) return
  const hop = route(crew)
  const angle = Math.atan2(hop.x - crew.x, hop.z - crew.z)
  nav.move(crew, Math.sin(angle) * dt * speed, Math.cos(angle) * dt * speed)
}

function separate(nav, pursuer, crew, dt) {
  for (const other of crew) {
    if (other === pursuer) continue
    const gap = distance(pursuer, other)
    if (gap >= .62) continue
    const push = Math.min(dt * 1.3, (.62 - gap) * .5)
    const dx = gap ? push * (pursuer.x - other.x) / gap : push
    const dz = gap ? push * (pursuer.z - other.z) / gap : 0
    nav.move(pursuer, dx, dz)
  }
}

function walkToward(nav, player, target, stride) {
  const gap = distance(player, target)
  if (!gap) return
  const fraction = Math.min(1, stride / gap)
  nav.move(player, (target.x - player.x) * fraction, (target.z - player.z) * fraction)
}

const suites = new Map()
const failures = []
function test(suite, label, run) {
  if (!suites.has(suite)) suites.set(suite, {passed: 0, total: 0})
  const result = suites.get(suite)
  result.total++
  try {
    run()
    result.passed++
  } catch (error) {
    failures.push(suite + ' / ' + label + ' / ' + error.message)
  }
}

function require(condition, message) {
  if (!condition) throw new Error(message)
}

function allOpen(nav) {
  for (const {id} of gates) nav.open.add(id)
}

// The perpendicular offset covers both jambs as well as the center of each
// shutter. Reuse one instance to exercise incremental door-state changes.
const doors = navigation()
const lowerDoors = navigation('lower')
const doorStates = 1 << gates.length
let longestChase = 0
for (let mask = 0; mask < doorStates; mask++) {
  // Visit states in Gray code order so all but the initial state flip one gate.
  const state = mask ^ (mask >> 1)
  for (const [index, {id,level}] of gates.entries()) {
    const open = (level==='lower'?lowerDoors:doors).open
    if (state & (1 << index)) open.add(id)
    else open.delete(id)
  }
  for (const gate of portals) {
    test('Door-state apertures', state.toString(2).padStart(gates.length, '0') + ' ' + gate.id, () => {
      const paths = gate.level==='lower'?lowerDoors:doors
      const normalX = Math.round(Math.sin(gate.angle))
      const normalZ = Math.round(Math.cos(gate.angle))
      const canCross = paths.open.has(gate.id) && (gate.id !== 'bridge' || paths.open.has('radio'))
      for (const offset of [-.96, 0, .96]) {
        const center = point(gate.x + normalZ * offset, gate.z - normalX * offset)
        const from = point(center.x + normalX, center.z + normalZ)
        const to = point(center.x - normalX, center.z - normalZ)
        require(paths.walk(center.x, center.z) === canCross, 'wrong collision at ' + describe(center))
        require(paths.clear(from, to) === canCross, 'wrong sightline at ' + describe(center))
        if (gate.id === 'bridge' && !paths.open.has('radio') && !canCross) continue
        const player = {...from}
        for (let frame = 0; frame < 12; frame++) walkToward(paths, player, to, 7 * .05)
        if (canCross) {
          require(distance(player, to) < .01, 'open door blocked sprint at ' + describe(player))
          for (let frame = 0; frame < 12; frame++) walkToward(paths, player, from, 7 * .05)
          require(distance(player, from) < .01, 'open door blocked return at ' + describe(player))
        } else {
          const side = (player.x - center.x) * normalX + (player.z - center.z) * normalZ
          require(side >= .4 - 1e-9, 'crossed the locked door at ' + describe(player))
        }
        require(paths.walk(player.x, player.z), 'player ended outside the walkable deck')
      }
    })
  }
  const roomsInReach = gates.filter(({id}) =>
    doors.open.has(id) && (id !== 'bridge' || doors.open.has('radio'))
  ).map(gate => gate.id)
  const target = roomsInReach.at(-1) ?? 'hall'
  const from = roomsInReach.length > 1 ? centers[roomsInReach[0]] : point(0, -10)
  test('Cached pursuit after door changes', state.toString(2).padStart(gates.length, '0') + ' to ' + target, () => {
    checkPursuit(doors, from, centers[target], 60, 3.6)
  })
}

function checkPursuit(nav, from, target, hz, speed) {
  const crew = {...from}
  require(nav.walk(crew.x, crew.z), 'invalid start ' + describe(crew))
  require(nav.walk(target.x, target.z), 'invalid target ' + describe(target))
  const route = nav.routes(target)
  const timeLimit = (distance(from, target) + 35) / speed + 3
  let startOfWindow = {...crew}
  let time = 0
  for (let frame = 1; frame <= Math.ceil(hz * timeLimit); frame++) {
    if (distance(crew, target) <= .86) {
      longestChase = Math.max(longestChase, time)
      return
    }
    pursue(nav, crew, target, route, 1 / hz, speed)
    time = frame / hz
    require(nav.walk(crew.x, crew.z), 'pursuer left the deck at ' + describe(crew))
    if (frame % (2 * hz) === 0) {
      require(distance(crew, startOfWindow) > .25, 'pursuer stalled at ' + describe(crew))
      startOfWindow = {...crew}
    }
  }
  throw new Error('pursuer timed out at ' + describe(crew))
}

const rates = [20, 60, 120]
const nav = navigation()
allOpen(nav)
for (const id of Object.keys(rooms)) {
  for (const destination of Object.keys(rooms)) {
    if (id === destination) continue
    for (const hz of rates) {
      for (let trial = 0; trial < 3; trial++) {
        const from = sample(id)
        const target = sample(destination)
        const speed = 1.48 + (1 + Math.floor(random() * 15)) * .16 + .16 * Math.cos(random() * 2 * Math.PI)
        const label = id + ' to ' + destination + ' at ' + hz + ' Hz ' + describe(from) + ' to ' + describe(target)
        test('Cross-room pursuit', label, () => checkPursuit(nav, from, target, hz, Math.min(3.6, speed)))
      }
    }
  }
}

// The blocker approach and far room are separated by the same door. In the
// closed phase the target marker represents a destination beyond the shutter.
for (const {id, angle, x, z, level} of portals) {
  const doorChase = navigation(level)
  const normalX = Math.round(Math.sin(angle))
  const normalZ = Math.round(Math.cos(angle))
  for (const hz of rates) {
    test('Pursuit across purchase and reset', id + ' ' + describe({x,z}) + ' at ' + hz + ' Hz', () => {
      allOpen(doorChase)
      const from = point(x + 1.7 * normalX, z + 1.7 * normalZ)
      const target = point(x - 5 * normalX, z - 5 * normalZ)
      checkPursuit(doorChase, from, target, hz, 2.4)
      doorChase.open.delete(id)
      const crew = {...from}
      const route = doorChase.routes(target)
      for (let frame = 0; frame < hz * 3; frame++) {
        pursue(doorChase, crew, target, route, 1 / hz, 2.4)
        const side = (crew.x - x) * normalX + (crew.z - z) * normalZ
        require(side >= .4 - 1e-9, 'crossed the locked ' + id + ' gate at ' + describe(crew))
      }
      require(distance(crew, from) > 1, 'closed door did not exercise the approach')
      doorChase.open.add(id)
      checkPursuit(doorChase, crew, target, hz, 2.4)
      doorChase.open.clear()
      require(!doorChase.clear(from, target), 'reset left the doorway open')
    })
  }
}

// A centerline route arranged independently of routes() moves a player through
// every room. A crew of six persists and uses the game's spacing behavior.
const circuit = [
  [-2.4, 38], [0, 38], [0, 22], [-11, 22], [-11, -10], [0, -10],
  [0, -17], [-2.35, -17], [0, -17], [0, -35], [2.4, -35], [0, -35],
  [0, -10], [11, -10], [11, 0], [4.25, 0], [11, 0], [11, 22], [0, 22]
].map(([x, z]) => point(x, z))
const expectedCircuit = ['lab', 'hall', 'port', 'hall', 'radio', 'bridge', 'radio', 'hall', 'lounge', 'hall', 'lounge', 'hall']
for (const hz of rates) {
  test('Moving player circuits', hz + ' Hz', () => {
    const player = {...circuit[0]}
    const crew = Object.keys(rooms).map(id => sample(id))
    const visited = [zone(player.x, player.z)]
    const reached = new Set()
    const dt = 1 / hz
    let next = 1
    for (let frame = 0; frame < 90 * hz; frame++) {
      if (next < circuit.length) {
        walkToward(nav, player, circuit[next], 7 * dt)
        if (distance(player, circuit[next]) < .0001) next++
      }
      const room = zone(player.x, player.z)
      if (visited.at(-1) !== room) visited.push(room)
      const route = nav.routes(player)
      for (const pursuer of crew) {
        if (next === circuit.length && distance(player, pursuer) <= .86) reached.add(pursuer)
        pursue(nav, pursuer, player, route, dt, 3.6)
        separate(nav, pursuer, crew, dt)
        require(nav.walk(pursuer.x, pursuer.z), 'pursuer left the deck at ' + describe(pursuer))
      }
      if (reached.size === crew.length) break
    }
    if (next !== circuit.length) {
      throw new Error('player stalled at ' + describe(player) + ' heading to ' + describe(circuit[next]))
    }
    require(visited.join() === expectedCircuit.join(), 'unexpected room order ' + visited.join(' → '))
    const stragglers = crew.filter(pursuer => !reached.has(pursuer))
    require(!stragglers.length, 'pursuers stalled at ' + stragglers.map(describe).join(', '))
  })
}

for(const level of ['roof','lower']){
  const paths=navigation(level)
  allOpen(paths)
  const targets=level==='roof'?[[0,-18],[0,30],[-6,22],[6,6]]:[[0,-2],[0,14],[6,-10],[-6,22]]
  for(const [x,z] of targets)for(const [u,v] of targets){
    if(x===u&&z===v)continue
    test('Upper and lower pursuit',level+' '+[x,z,u,v],()=>checkPursuit(paths,point(x,z),point(u,v),60,3.6))
  }
}
console.log('Navigation seed ' + seed + ' (' + doorStates + ' door states)')
for (const [suite, {passed, total}] of suites) console.log(suite + ' ' + passed + '/' + total)
console.log('Longest successful stationary pursuit ' + longestChase.toFixed(2) + ' s')
if (failures.length) {
  for (const failure of failures.slice(0, 18)) console.error(failure)
  if (failures.length > 18) console.error((failures.length - 18) + ' further failures')
  process.exitCode = 1
}
