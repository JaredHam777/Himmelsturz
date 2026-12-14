import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('../../', import.meta.url));
const output = new URL('../Intermediate/Rooms/', import.meta.url);
const checkOnly = process.argv.includes('--check');
const server = await createServer({
  root,
  plugins: [{
    name: 'unreal-deck-staging',
    configureServer(vite) {
      vite.middlewares.use('/__deck_staging', (_request, response) => {
        response.setHeader('content-type', 'text/html');
        response.end('<!doctype html><title>Airship geometry staging</title>');
      });
    },
    transform(code, id) {
      if (!id.replaceAll('\\', '/').endsWith('/src/lower.js')) return;
      const engineCall = 'return buildEngine(root,finish)';
      if (!code.includes(engineCall)) throw Error('Lower deck engine boundary changed');
      return code.replace(engineCall, 'return null');
    },
  }],
  server: { host: '127.0.0.1', port: 0, hmr: false, watch: null },
});

await mkdir(output, { recursive: true });
await server.listen();
let browser;
try {
  browser = await chromium.launch();
  const page = await browser.newPage();
  page.on('console', (message) => {
    if (message.type() === 'error') console.error(message.text());
  });
  await page.goto(`${server.resolvedUrls.local[0]}__deck_staging`);
  await page.exposeFunction('writeDeckFile', (name, data) =>
    writeFile(new URL(name, output), Buffer.from(data, 'base64')));
  const lights = await page.evaluate(async (checkOnly) => {
    const [T, { GLTFExporter }, { buildExterior }, { catwalkMaterials },
      { buildLower }, { buildRoof }, { buildStairs }, { buildLifts },
      { buildLounge }, { buildRappel }, { layout, heights, stairs: flights }] = await Promise.all([
      import('/node_modules/three/build/three.module.js'),
      import('/node_modules/three/examples/jsm/exporters/GLTFExporter.js'),
      import('/src/exterior.js'), import('/src/finish.js'),
      import('/src/lower.js'), import('/src/roof.js'), import('/src/stairs.js'),
      import('/src/lift.js'), import('/src/lounge.js'), import('/src/rappel.js'),
      import('/src/world.js'),
    ]);

    const decks = new T.Scene();
    const exterior = new T.Scene();
    const materialNames = new Set();
    const lightPositions = [];

    function group(scene, name, room = 'hall') {
      const result = new T.Group();
      const [x, z, yaw] = layout[room];
      result.name = name;
      result.position.set(x, heights[room] ?? 0, z);
      result.rotation.y = yaw;
      scene.add(result);
      return result;
    }

    function stage(model, label) {
      let index = 0;
      const exclude = [];
      model.updateWorldMatrix(true, true);
      model.traverse((part) => {
        if (part.isPointLight) {
          const { x, y, z } = part.getWorldPosition(new T.Vector3());
          lightPositions.push({ room: label, position: [-z * 100, x * 100, y * 100],
            color: part.color.toArray(), intensity: part.intensity, range: part.distance * 100 });
        }
        if (part.isLight || part.isSprite) exclude.push(part);
        if (!part.isMesh) return;
        for (const material of [part.material].flat()) {
          if (materialNames.has(material)) continue;
          materialNames.add(material);
          material.name = `Deck_${label}_${String(++index).padStart(3, '0')}`;
        }
      });
      for (const part of exclude) part.removeFromParent();
    }

    const lower = group(decks, 'Lower deck', 'lower');
    buildLower(lower);
    stage(lower, 'Lower');

    const roof = group(decks, 'Weather deck', 'roof');
    buildRoof(roof);
    stage(roof, 'Roof');

    const catwalk = catwalkMaterials();
    const stairs = group(decks, 'Stair switchbacks');
    buildStairs(stairs, catwalk);
    stage(stairs, 'Stairs');

    const lifts = group(decks, 'Cargo lift towers');
    buildLifts(lifts, catwalk);
    for (const tower of lifts.children) {
      // Cars, ropes and gate panels are runtime actors. Preserve the towers,
      // landing grating, open frames and their original canvas signs.
      for (const child of tower.children.slice()) {
        if (!child.isInstancedMesh && !child.material?.map) child.removeFromParent();
      }
    }
    stage(lifts, 'Lift');

    const port = group(decks, 'Port observation lounge', 'port');
    port.scale.x = -1;
    await buildLounge(port, {}, true);
    stage(port, 'Port');
    for (const part of port.children.slice()) {
      if (part.isMesh && part.material.transparent) exterior.attach(part);
    }

    const shell = buildExterior(exterior);
    const gondola = shell.children.find((part) => part.name.startsWith('Keel'));
    // The Three.js survey hides these solid cabin stand-ins in interior views.
    // Keep the actual keel skin and fittings without filling the play space.
    const transform = new T.Matrix4();
    const position = new T.Vector3();
    const rotation = new T.Quaternion();
    const scale = new T.Vector3();
    for (const batch of gondola.children.filter((part) => part.isInstancedMesh)) {
      const indices = [];
      for (let index = 0; index < batch.count; ++index) {
        batch.getMatrixAt(index, transform);
        transform.decompose(position, rotation, scale);
        const cabinProxy = Math.abs(position.x) < 0.01 && scale.y >= 7;
        const attachedProxyDetail = position.y >= 2 && Math.abs(position.x) <= 6;
        if (!cabinProxy && !attachedProxyDetail) indices.push(index);
      }
      indices.forEach((source, target) => {
        batch.getMatrixAt(source, transform);
        batch.setMatrixAt(target, transform);
      });
      batch.count = indices.length;
      if (!batch.count) batch.removeFromParent();
    }
    shell.userData.update(0);
    stage(shell, 'Hull');
    stage(shell.userData.balloons, 'Envelope');
    delete shell.userData.update;
    delete shell.userData.balloons;

    const rappel = new T.Group();
    buildRappel(rappel);
    exterior.add(rappel);
    for (const part of rappel.children.slice()) {
      if (part.isInstancedMesh || part.material?.transparent) part.removeFromParent();
    }
    stage(rappel, 'Rappel');

    const ray = new T.Raycaster();
    function trace(model, origin, direction, distance) {
      ray.set(new T.Vector3(...origin), new T.Vector3(...direction));
      ray.far = distance;
      return ray.intersectObject(model, true)[0];
    }

    // Check the original walking surfaces and thresholds before baking their transforms.
    for (const flight of flights) {
      const t = 8.5 / flight.steps;
      const z = flight.z + flight.dir * (flight.start + (flight.end - flight.start) * t);
      const height = (flight.base + flight.high) / 2;
      for (const [x, start] of [[flight.outer, flight.base], [flight.inner, flight.high]]) {
        const y = start + (height - start) * t;
        if (!trace(stairs, [x, y + .1, z], [0, -1, 0], .22)) {
          throw Error(`Missing stair tread at ${x}, ${y}, ${z}`);
        }
      }
    }
    for (const [x, z, dx, dz] of [[4, -2, 1, 0], [-4, -2, 1, 0], [0, -6, 0, 1], [0, 2, 0, 1]]) {
      for (const offset of [-.4, 0, .4]) {
        const origin = [x - dx * .65 + dz * offset, heights.lower + 1.25, z - dz * .65 + dx * offset];
        if (trace(lower, origin, [dx, 0, dz], 1.3)) throw Error(`Closed engine gate at ${x}, ${z}`);
      }
    }
    for (const [z, direction] of [[-11.91, -1], [23.91, 1]]) {
      const origin = [6, heights.roof + .85, z - direction * .5];
      if (trace(roof, origin, [0, 0, direction], 1) || trace(lifts, origin, [0, 0, direction], 1)) {
        throw Error(`Closed roof cargo lift threshold at ${z}`);
      }
    }
    if (checkOnly) return;

    for (const [name, scene] of [['Decks', decks], ['Exterior', exterior]]) {
      const data = await new GLTFExporter().parseAsync(scene, { binary: true });
      const base64 = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = reject;
        reader.onload = () => resolve(reader.result.split(',')[1]);
        reader.readAsDataURL(new Blob([data]));
      });
      await window.writeDeckFile(`${name}.glb`, base64);
    }
    return lightPositions;
  }, checkOnly);
  if (checkOnly) console.log('Stair treads, engine openings and roof lift thresholds passed');
  else await writeFile(new URL('decks_lights.json', output), JSON.stringify(lights, null, 2));
} finally {
  await browser?.close();
  await server.close();
}
