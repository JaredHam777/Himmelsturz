import {envelopeBow,envelopeCenterAt,envelopeCenterY,envelopeLength,envelopePoint,envelopeProfile,stations} from './envelope.js'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

export function buildExterior(root) {
  const exterior = new T.Group()
  exterior.name = 'Airship exterior'
  root.add(exterior)
  const envelope = new T.Group(), gondola = new T.Group(), fittings = new T.Group()
  envelope.name = 'Twin gas envelopes and cross-bracing'
  exterior.userData.balloons = envelope
  root.add(envelope)
  gondola.name = 'Keel and observation deck cladding'
  fittings.name = 'Tail and outboard engines'
  exterior.add(gondola, fittings)

  const metal = (color, metalness = .47, roughness = .57) =>
    new T.MeshStandardMaterial({color, metalness, roughness})
  const hull = metal(0x52667e, .23, .75)
  hull.vertexColors = true
  const edging = metal(0x637589)
  const gunmetal = metal(0x2a3744, .42)
  const plating = metal(0x394b5c, .32)
  const brass = metal(0xa48a5d, .56, .45)
  const dark = metal(0x131b24, .20)
  const light = color => new T.MeshStandardMaterial({
    color, emissive: color, emissiveIntensity: 1.65, roughness: .24
  })
  const amber = light(0xffb969), red = light(0xfc5446), green = light(0x6be3ae), white = light(0xe6efff)
  const box = new T.BoxGeometry()
  const sphere = new T.SphereGeometry(1, 16, 10)
  const cylinder = new T.CylinderGeometry(1, 1, 1, 20)
  const ring = new T.TorusGeometry(1, .052, 8, 28)
  const axis = new T.Vector3(0, 1, 0)
  const propAxis = new T.Vector3(0, 0, 1), identity = new T.Quaternion()
  const placement = new T.Object3D()
  const batches = new Map()

  function place(parent, geo, mat, x, y, z, sx, sy, sz, orientation) {
    placement.position.set(x, y, z)
    placement.scale.set(sx, sy, sz)
    placement.quaternion.copy(orientation || identity)
    placement.updateMatrix()
    const key = parent.id + ':' + geo.id + ':' + mat.id
    if (!batches.has(key)) batches.set(key, {parent, geo, mat, matrices: []})
    batches.get(key).matrices.push(placement.matrix.clone())
  }

  function strut(parent, mat, from, to, radius, geometry = cylinder) {
    const delta = to.clone().sub(from)
    const midpoint = from.clone().addScaledVector(delta, .5)
    const length = delta.length()
    const orientation = new T.Quaternion().setFromUnitVectors(axis, delta.normalize())
    place(parent, geometry, mat, midpoint.x, midpoint.y, midpoint.z, radius, length, radius, orientation)
  }

  // Bend each envelope toward the ship's center at the bow and stern.
  function buildEnvelope(side){
    const point=(angle,t,offset=0)=>envelopePoint(angle,t,side,offset)
    const vertices = [], colors = [], indices = []
    const along = stations, across = 64
    for (let j = 0; j <= along; j++) {
      const t = j / along
      const panel = Math.floor(t * 29)
      for (let i = 0; i <= across; i++) {
        const angle = i / across * Math.PI * 2
        const gore = Math.floor(i / 4)
        vertices.push(...point(angle,t).toArray())
        const shade = .91 + .13 * Math.cos(angle) + .028 * Math.sin(gore * 17.3 + panel * 9.2)
        colors.push(shade * .94, shade * .98, shade)
        if (i === across || j === along) continue
        const a = j * (across + 1) + i, b = a + 1, c = a + across + 1
        indices.push(a, c, b, b, c, c + 1)
      }
    }
    const skin = new T.BufferGeometry()
    skin.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
    skin.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    skin.setIndex(indices)
    skin.computeVertexNormals()

    const bindings = []
    function binding(points, radius) {
      bindings.push(new T.TubeGeometry(new T.CatmullRomCurve3(points), points.length + 4, radius, 5))
    }
    for (let k = 1; k < 29; k++) {
      const t = k / 29
      binding(Array.from({length: 65}, (_, i) => point(i / 64 * Math.PI * 2, t, .025)), k % 4 === 0 ? .085 : .042)
    }
    for (let i = 0; i < 12; i++){
      const angle=i*Math.PI/6
      binding(Array.from({length: 49}, (_, k) => point(angle, .006 + .988 * k / 48, .023)), .065)
    }
    const seams=mergeGeometries(bindings)
    bindings.forEach(geometry => geometry.dispose())
    const bladder=new T.Mesh(skin,hull)
    const stitching=new T.Mesh(seams,edging)
    bladder.name=side<0?'Port gas envelope':'Starboard gas envelope'
    envelope.add(bladder,stitching)
  }
  for(const side of [-1,1])buildEnvelope(side)

  const station=z=>(z-envelopeBow)/envelopeLength
  const centerAt=z=>envelopeCenterAt(envelopeProfile(station(z)))

  // Tie the envelopes together at selected load stations between the towers.
  for (const z of [-44,-5,16,43]){
    const t=(z-envelopeBow)/envelopeLength
    const left=envelopePoint(Math.PI*.55,t,-1),right=envelopePoint(-Math.PI*.55,t,1)
    for(const rise of [-.7,.7]){
      strut(envelope,gunmetal,left.clone().setY(left.y+rise),right.clone().setY(right.y+rise),.30,box)
    }
    const cells=8
    for(let i=0;i<cells;i++){
      const tooth=left.clone().lerp(right,i/cells)
      const next=left.clone().lerp(right,(i+1)/cells)
      tooth.y+=i%2===0?-.7:.7
      next.y+=i%2===0?.7:-.7
      strut(envelope,edging,tooth,next,.11)
    }
  }
  for(const side of [-1,1]){
    for(const z of [-8,2,15,20]){
      const top=new T.Vector3(side*7.6,30.65,z)
      const foot=envelopePoint(-side*Math.PI*.24,(z-envelopeBow)/envelopeLength,side)
      strut(envelope,gunmetal,top,foot,.29,box)
      const tie=envelopePoint(-side*Math.PI*.35,(z-envelopeBow-1.5)/envelopeLength,side)
      strut(envelope,edging,top,tie,.12)
    }
  }

  // An octagonal keel below the real windows ties the bridge and both side rooms together.
  // Cabin spine behind the glazed rooms, joined to the envelope fore and aft.
  for (const [z, length, width, height] of [[-34, 20, 6, 10], [-18, 12, 8, 8], [6, 36, 12, 7], [33, 18, 6, 12]]) {
    place(gondola, box, plating, 0, height / 2 - .3, z, width, height, length)
    for (const side of [-1, 1]) {
      place(gondola, box, brass, side * width / 2, 3.6, z, .14, .15, length)
      for (let j = 1; j < length; j += 2)
        place(gondola, box, amber, side * width / 2, 2, z + j - length / 2, .1, .56, .62)
    }
  }
  const sections = [
    [-48, .01, -.24], [-42.7, 4.35, -1.7], [-30, 4.65, -2.55],
    [-24, 4.3, -3.3], [-13, 7.6, -6.4], [-8, 16.55, -6.85],
    [19.7, 16.55, -6.85], [25.5, 8.6, -6.4], [32, 4.45, -3.5],
    [41, 4.25, -2.26], [47, .01, -.24]
  ]
  const keelVertices = [], keelIndices = [], belts = [[], [], [], []]
  for (const [z, w, bottom] of sections) {
    const shoulderY = T.MathUtils.lerp(-.29, bottom, .22)
    const outline = [
      [-w * .84, -.16], [-w, shoulderY], [-w * .69, bottom * .90],
      [-w * .37, bottom], [w * .37, bottom], [w * .69, bottom * .90],
      [w, shoulderY], [w * .84, -.16]
    ]
    outline.forEach(([x, y]) => keelVertices.push(x, y, z))
    for (const [k, knot] of [1, 2, 5, 6].entries()) {
      const [x, y] = outline[knot]
      belts[k].push(new T.Vector3(x + Math.sign(x) * .02, y - .04, z))
    }
  }
  for (let j = 1; j < sections.length; j++) {
    for (let k = 0; k < 8; k++) {
      const a = (j - 1) * 8 + k, b = (j - 1) * 8 + (k + 1) % 8, c = j * 8 + k, d = j * 8 + (k + 1) % 8
      keelIndices.push(a, b, c, b, d, c)
    }
  }
  const keel = new T.BufferGeometry()
  keel.setAttribute('position', new T.Float32BufferAttribute(keelVertices, 3))
  keel.setIndex(keelIndices)
  keel.computeVertexNormals()
  gondola.add(new T.Mesh(keel.toNonIndexed(), plating))
  for (const [k, belt] of belts.entries()) {
    for (let i = 1; i < belt.length; i++) {
      strut(gondola, k === 0 || k === 3 ? brass : edging, belt[i - 1], belt[i], .095)
    }
  }

  for (const side of [-1, 1]) {
    for (let z = -7; z < 20; z += 2.5) {
      place(gondola, box, gunmetal, side * 15.89, -.38, z, 1.24, .56, .14)
      for (const delta of [-.27, .27]) {
        place(gondola, sphere, edging, side * 16.45, -.30, z + delta / 7, .045, .048, .048)
      }
    }
    for (const z of [-7.4, -2.2, 14.8, 19.4]) {
      place(gondola, box, gunmetal, side * 16.48, -1.13, z, .29, .43, .65)
      place(gondola, box, amber, side * 16.64, -1.12, z, .045, .125, .49)
    }
    for (const z of [-26, -9, 21, 38]) {
      const x = Math.abs(z) < 23 ? 13.8 : 3.6
      strut(fittings, gunmetal, new T.Vector3(side * x, 3.65, z),
        envelopePoint(Math.PI,station(z+1.3),side,-.2), .2, box)
      strut(fittings, edging, new T.Vector3(side * x, 3.65, z),
        envelopePoint(Math.PI+side*.15,station(z-1.7),side,-.2), .09)
    }
  }

  function tailFin(side, rotation, vertical = true) {
    // Extrusion lies in the span/fore-aft plane. Rotate its span around the hull axis.
    const hinge = new T.Group()
    hinge.position.set(side*centerAt(56.9),envelopeCenterY,0)
    hinge.rotation.z = rotation
    fittings.add(hinge)
    const outline = vertical
      ? [[-43, 2], [-47, 8], [-57, 12.8], [-64, 11.2], [-63.5, 3], [-66, 1]]
      : [[-43, 3], [-51, 9], [-61, 13], [-67, 11], [-64, 3]]
    const shape = new T.Shape(outline.map(([z, span]) => new T.Vector2(z, span)))
    const rudder = new T.Mesh(new T.ExtrudeGeometry(shape, {
      depth: .26, bevelEnabled: true, bevelThickness: .16, bevelSize: .19, bevelSegments: 1, steps: 1
    }), plating)
    rudder.rotation.y = Math.PI / 2
    hinge.add(rudder)
    for (const x of [-.31, .31]) {
      strut(hinge, edging, new T.Vector3(x, 3.7, 62), new T.Vector3(x, vertical ? 10.9 : 11.4, 61.3), .125, box)
      const edge = outline.slice(1, 4).map(([z, span]) => new T.Vector3(x, span, -z))
      for (let i = 1; i < edge.length; i++) strut(hinge, gunmetal, edge[i - 1], edge[i], .16)
    }
  }
  for(const side of [-1,1]){
    tailFin(side,0)
    tailFin(side,Math.PI)
    tailFin(side,-side*Math.PI/2,false)
    place(fittings,sphere,white,side*centerAt(67.3),envelopeCenterY,67.3,.22,.22,.34)
    place(fittings,sphere,red,side*centerAt(56.9),30.8,56.9,.17,.19,.19)
  }

  const rotors = []
  function nacelle(side, z, y) {
    const x=side*(centerAt(z)+3.5)
    const diameter = 1.5
    place(fittings, sphere, plating, x, y, z, diameter, 1.11, 3.65)
    place(fittings, sphere, dark, x, y, z + 1.8, diameter * .91, 1.02, 2.08)
    for (const offset of [-2, -1.05, 1.42, 2.83]) {
      const radius = Math.sqrt(1 - (offset / 3.65) ** 2)
      place(fittings, ring, offset === -2 ? brass : edging,
        x, y, z + offset, diameter * radius, 1.11 * radius, 1.17)
    }
    for (const offset of [-1.50, -.95, -.40, .15, .70, 1.25]) {
      place(fittings, box, dark, x + side * 1.47, y + .14, z + offset, .18, .31, .18)
    }
    for (const offset of [-1.85, 1.8]) {
      strut(fittings, gunmetal, new T.Vector3(x - side * .58, y + .53, z + offset),
        envelopePoint(Math.PI-side*.3,station(z+offset+.9),side,-.25), .52, box)
      strut(fittings, edging, new T.Vector3(x - side * .61, y + .47, z + offset),
        envelopePoint(Math.PI+side*.18,station(z-offset),side,-.15), .125)
    }
    const rotor = new T.Group()
    rotor.position.set(x, y, z + 4.08)
    fittings.add(rotor)
    rotors.push({rotor, side, phase: z * .25})
    place(rotor, sphere, brass, 0, 0, 0, .40, .40, .49)
    for (let i = 0; i < 3; i++) {
      const angle = i * 2 * Math.PI / 3
      const orientation = new T.Quaternion().setFromAxisAngle(propAxis, angle)
      const blade = new T.Vector3(0, 1.13, 0).applyQuaternion(orientation)
      const tip = new T.Vector3(.015, 2.02, .003).applyQuaternion(orientation)
      place(rotor, sphere, dark, blade.x, blade.y, blade.z, .225, 1.13, .115, orientation)
      place(rotor, sphere, brass, tip.x, tip.y, tip.z, .118, .19, .08, orientation)
    }
    place(fittings, sphere, side < 0 ? red : green,
      x + side * 1.5, y + .25, z - .4, .19, .17, .26)
  }

  for (const side of [-1, 1]) {
    nacelle(side, -17, 5.2)
    nacelle(side, 29.8, 5.4)
  }

  for (const {parent, geo, mat, matrices} of batches.values()) {
    const mesh = new T.InstancedMesh(geo, mat, matrices.length)
    matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix))
    mesh.computeBoundingSphere()
    parent.add(mesh)
  }

  exterior.userData.update = seconds => {
    for (const {rotor, side, phase} of rotors) rotor.rotation.z = phase + side * seconds * 14
  }
  return exterior
}
