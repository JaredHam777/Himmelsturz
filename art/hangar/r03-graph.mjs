import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';

const upper = 'Upper gallery (+12 m)';
const assembly = 'Assembly floor (0 m)';
const service = 'Service level (−7 m)';

const rooms = new Map();
const edges = [];

function addRooms(level, labels) {
  for (const [id, name] of Object.entries(labels)) {
    assert(!rooms.has(id), `Duplicate room: ${id}`);
    rooms.set(id, { level, name });
  }
}

function addPath(kind, ids) {
  for (let index = 1; index < ids.length; index++) {
    const from = ids[index - 1];
    const to = ids[index];
    assert(rooms.has(from) && rooms.has(to) && from !== to);
    assert(!edges.some(edge => [edge.from, edge.to].includes(from) &&
      [edge.from, edge.to].includes(to)), `Duplicate link: ${from} / ${to}`);
    edges.push({ kind, from, to });
  }
}

addRooms(upper, {
  uWest: 'West stair', dock: 'Dock overlook', booth: 'Bridge booth', uEast: 'East stair',
  westRim: 'West rim', eastRim: 'East rim', locker: 'Locker gallery', test: 'Test gallery',
  bypass: 'Rear bypass', mooring: 'Mooring terrace', rigLock: 'Rigging lock',
  harness: 'Harness room', records: 'Load Records', cableLoft: 'Cable loft',
  testLock: 'Test lock', lab: 'Instrument lab', calibrate: 'Calibration room', archive: 'Test Archive',
});
addRooms(assembly, {
  receiving: 'Receiving', airlock: 'Airlock', dispatch: 'Dispatch', aEast: 'East stair',
  machine: 'Machine shop', bay: 'Assembly court', engine: 'Engine shop', aWest: 'West stair',
  parts: 'Parts store', calibration: 'Calibration', cell: 'Test cell', launch: 'Launch bay',
});
addRooms(service, {
  sWest: 'West stair', cable: 'Cable room', switchgear: 'Switchgear', sEast: 'East stair',
  pump: 'Pump room', trench: 'Service trench', exhaust: 'Exhaust room', drain: 'Drain stair',
  stores: 'Stores', balancer: 'Balancer', lift: 'Lift pit',
});

addPath('Upper fixed', ['uWest', 'dock', 'booth', 'uEast', 'eastRim', 'test', 'bypass', 'locker', 'westRim', 'uWest']);
addPath('Mooring access', ['dock', 'mooring', 'uWest']);
addPath('Rigging annex', ['rigLock', 'harness', 'cableLoft', 'records', 'rigLock']);
addPath('Test annex', ['testLock', 'lab', 'archive', 'calibrate', 'testLock']);

const assemblyFixed = 'Assembly fixed';
addPath(assemblyFixed, ['receiving', 'airlock']);
addPath('Flush pedestrian apron', ['airlock', 'dispatch']);
addPath(assemblyFixed, ['dispatch', 'aEast', 'engine', 'cell', 'calibration', 'parts', 'aWest', 'machine', 'receiving']);
for (const id of ['airlock', 'dispatch', 'engine', 'calibration', 'parts', 'machine']) {
  addPath(assemblyFixed, [id, 'bay']);
}
for (const id of ['receiving', 'machine', 'aWest']) addPath('Launch bay access', [id, 'launch']);

const serviceFixed = 'Service fixed';
addPath(serviceFixed, ['sWest', 'cable', 'switchgear', 'sEast', 'exhaust', 'lift', 'balancer', 'stores', 'drain', 'pump', 'sWest']);
for (const id of ['cable', 'switchgear', 'exhaust', 'balancer', 'stores', 'pump']) {
  addPath(serviceFixed, [id, 'trench']);
}

addPath('W · Stair', ['uWest', 'receiving', 'sWest']);
addPath('E · Stair', ['uEast', 'aEast', 'sEast']);
addPath('S · Stair', ['locker', 'aWest', 'drain']);
addPath('L · Cargo lift and stair', ['test', 'cell', 'lift']);
addPath('H · Maintenance stair', ['bay', 'trench']);

const riggingDoors = 'Rigging staff door';
const testDoors = 'Test staff door';
const bridgeA = 'Bridge at A';
const bridgeB = 'Bridge at B';
addPath(riggingDoors, ['locker', 'records']);
addPath(riggingDoors, ['bypass', 'cableLoft']);
addPath(testDoors, ['test', 'lab']);
addPath(testDoors, ['bypass', 'archive']);
addPath(bridgeA, ['dock', 'rigLock']);
addPath(bridgeB, ['booth', 'testLock']);

const rigging = ['rigLock', 'harness', 'records', 'cableLoft'];
const testing = ['testLock', 'lab', 'calibrate', 'archive'];
const permanentMain = [...rooms.keys()].filter(id => !rigging.includes(id) && !testing.includes(id));

function stateLinks({ berth, returnedRigging, returnedTest }) {
  return edges.filter(({ kind }) => ({
    [bridgeA]: berth === 'A',
    [bridgeB]: berth === 'B',
    [riggingDoors]: returnedRigging,
    [testDoors]: returnedTest,
  })[kind] ?? true);
}

function connectedRooms(links, start = 'bay', removed) {
  assert(start !== removed);
  const seen = new Set([start]);
  for (const room of seen) {
    for (const { from, to } of links) {
      if (from === room && to !== removed) seen.add(to);
      if (to === room && from !== removed) seen.add(from);
    }
  }
  return seen;
}

function measure(nodes, links) {
  const liveLinks = links.filter(({ from, to }) => nodes.has(from) && nodes.has(to));
  const degree = new Map([...nodes].map(id => [id, 0]));
  for (const { from, to } of liveLinks) {
    degree.set(from, degree.get(from) + 1);
    degree.set(to, degree.get(to) + 1);
  }
  const unvisited = new Set(nodes);
  let components = 0;
  while (unvisited.size) {
    for (const id of connectedRooms(liveLinks, unvisited.values().next().value)) unvisited.delete(id);
    components++;
  }
  const chokepoints = [...nodes].filter(id => {
    const start = [...nodes].find(candidate => candidate !== id);
    return nodes.size - 1 > connectedRooms(liveLinks, start, id).size;
  });
  return {
    rooms: nodes.size,
    links: liveLinks.length,
    components,
    meanDegree: (2 * liveLinks.length / nodes.size).toFixed(2),
    cycleRank: liveLinks.length - nodes.size + components,
    deadEnds: [...degree].filter(([, count]) => count === 1).map(([id]) => id),
    chokepoints,
  };
}

const states = [
  { name: 'A · arrival and rigging round trip', berth: 'A', returnedRigging: false, returnedTest: false },
  { name: 'A · rigging permit returned', berth: 'A', returnedRigging: true, returnedTest: false },
  { name: 'In transit · rigging released', berth: 'transit', returnedRigging: true, returnedTest: false },
  { name: 'B · test round trip', berth: 'B', returnedRigging: true, returnedTest: false },
  { name: 'B · both permits returned', berth: 'B', returnedRigging: true, returnedTest: true },
  { name: 'In transit · both annexes released', berth: 'transit', returnedRigging: true, returnedTest: true },
  { name: 'A · both permits returned', berth: 'A', returnedRigging: true, returnedTest: true },
];

assert.equal(rooms.size, 41);
assert.equal(edges.length, 69);
const permanentWithoutAnnexes = measure(new Set(permanentMain), stateLinks({ berth: 'transit' }));
assert.equal(permanentWithoutAnnexes.components, 1);
assert.deepEqual(permanentWithoutAnnexes.deadEnds, []);
assert.deepEqual(permanentWithoutAnnexes.chokepoints, []);

for (const annex of [rigging, testing]) {
  const internal = measure(new Set(annex), edges);
  assert.equal(internal.components, 1);
  assert.equal(internal.links, 4);
  assert.equal(internal.cycleRank, 1);
  assert.deepEqual(internal.deadEnds, []);
  assert.deepEqual(internal.chokepoints, []);
}

function reviewState(state) {
  const links = stateLinks(state);
  const reachable = connectedRooms(links);
  const metrics = measure(reachable, links);
  const expectedChokepoints = new Set();
  for (const [annex, released, berth, lock, near, crossing] of [
    [rigging, state.returnedRigging, 'A', 'rigLock', 'dock', bridgeA],
    [testing, state.returnedTest, 'B', 'testLock', 'booth', bridgeB],
  ]) {
    assert(annex.every(id => reachable.has(id) === (released || state.berth === berth)));
    const withoutCrossing = connectedRooms(links.filter(edge => edge.kind !== crossing));
    assert(annex.every(id => withoutCrossing.has(id) === released));
    if (!released && state.berth === berth) {
      expectedChokepoints.add(near).add(lock);
    }
  }
  assert(permanentMain.every(id => reachable.has(id)));
  assert.deepEqual(new Set(metrics.chokepoints), expectedChokepoints);
  assert.deepEqual(metrics.deadEnds, []);
  assert.equal(metrics.components, 1);
  const allComponents = 1 + Number(!reachable.has('rigLock')) + Number(!reachable.has('testLock'));
  assert.equal(links.length - metrics.links, 4 * (allComponents - 1));
  const unreachable = [[rigging, 'Rigging'], [testing, 'Test']]
    .filter(([annex]) => !reachable.has(annex[0]))
    .map(([annex, name]) => `${name} (${annex.length} rooms)`).join(', ') || 'None';
  return { state, metrics, allComponents, allLinks: links.length, unreachable };
}

const results = states.map(reviewState);
const displayName = id => `${rooms.get(id).name} (${rooms.get(id).level.match(/\(([^)]+)\)/)[1]})`;
const names = ids => ids.length ? ids.map(displayName).join(', ') : 'None';
const lines = [
  '# Mountain hangar r03 · room graph',
  '',
  'Run `node art/hangar/r03-graph.mjs` to regenerate this report and `node art/hangar/r03-graph.mjs --check` to verify it.',
  '',
  'The undirected graph uses the marked openings in the [r02 upper gallery](upper-gallery-r02.svg) and the two lower [central-cavern slices](central-cavern.svg). Revision 03 extends the Mooring terrace west to the West stair and adds a Launch bay linked to Receiving, Machine shop and the assembly-level West stair. The Airlock–Dispatch link crosses a flush pedestrian apron. W, E, S and L connect consecutive levels. H connects the Assembly court to the Service trench. The L cargo lift and adjacent stair share landings and count as a single room-to-room link per level pair. The graph ends at the hangar circulation spaces.',
  '',
  '## Progression states',
  '',
  'Metrics cover the component reachable from the Assembly court. Sealed annexes still have their four internal passages and are visible in the full-layout counts. Mean degree is 2E/V, cycle rank is E−V+1 for the reachable component, a dead end has one walkable exit, and removing a chokepoint room disconnects the remaining reachable graph. Picking up a permit leaves the associated doors closed until it is returned to the booth.',
  '',
  '| State | Reachable rooms | Walkable links within reach | Mean degree | Cycle rank | Dead ends | Chokepoints | Unreachable annex | Full-layout links / components |',
  '| --- | ---: | ---: | ---: | ---: | --- | --- | --- | ---: |',
  ...results.map(({ state, metrics, allLinks, allComponents, unreachable }) =>
    `| ${state.name} | ${metrics.rooms} | ${metrics.links} | ${metrics.meanDegree} | ${metrics.cycleRank} | ${names(metrics.deadEnds)} | ${names(metrics.chokepoints)} | ${unreachable} | ${allLinks} / ${allComponents} |`),
  '',
  'Dock overlook and Rigging lock form the sole first-entry gate at berth A. During the test round trip, Bridge booth and Test lock form the equivalent berth-B gate. Returning a permit opens both fixed entries to that annex. Each annex stays reachable with its own bridge link removed after release. The fixed main hangar and both released annexes remain connected in bridge transit. The checks found no other single-room chokepoints.',
  '',
  '## Walkable link inventory',
  '',
  '| Type | From | To | Availability |',
  '| --- | --- | --- | --- |',
];

const availability = {
  [bridgeA]: 'Berth A, aligned and walkable',
  [bridgeB]: 'Berth B, aligned and walkable',
  [riggingDoors]: 'Rigging permit returned to booth',
  [testDoors]: 'Test permit returned to booth',
};
for (const { kind, from, to } of edges) {
  lines.push(`| ${kind} | ${displayName(from)} | ${displayName(to)} | ${availability[kind] ?? 'Fixed'} |`);
}
lines.push('');

const report = lines.join('\n');
const destination = new URL('./r03-graph.md', import.meta.url);
if (process.argv.includes('--check')) {
  assert.equal(readFileSync(destination, 'utf8').replaceAll('\r\n', '\n'), report, 'Regenerate the graph report');
} else {
  writeFileSync(destination, report);
}
console.log(`Verified ${states.length} states across ${rooms.size} rooms and ${edges.length} links.`);
