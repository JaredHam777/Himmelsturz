import { mkdirSync, writeFileSync } from 'node:fs'
import { Quaternion, Vector3 } from 'three'
import { createCrew } from '../../src/crew.js'

const destination = new URL('../Content/CrewSource/', import.meta.url)
mkdirSync(destination, { recursive: true })

const fps = 24
const loopSeconds = 12
const transitionSeconds = 1
const fallFrames = fps + 1
const flinchFrames = 7

function vector(x, y, z, scale = 1) {
  // Ship coordinates followed by 180 degrees of heading correction:
  // the ship basis sends source +Z (the sculpted face) to -X.
  return [z * scale, -x * scale, y * scale]
}

function pose(rig, parts) {
  return [rig, ...parts].map(({ position, quaternion }) => {
    const [x, y, z] = vector(quaternion.x, quaternion.y, quaternion.z)
    // Rotations transform as axial vectors in the reflected basis.
    return [...vector(position.x, position.y, position.z, 100),
      -x, -y, -z, quaternion.w]
  })
}

function blendPose(a, b, weight) {
  return a.map((previous, index) => {
    const next = b[index]
    const location = new Vector3().fromArray(previous).lerp(new Vector3().fromArray(next), weight)
    const rotation = new Quaternion().fromArray(previous, 3).slerp(new Quaternion().fromArray(next, 3), weight)
    return [...location.toArray(), ...rotation.toArray()]
  })
}

for (let variant = 0; variant < 3; variant++) {
  const crew = createCrew(variant)
  const rig = crew.children.find(child => child.isGroup)
  const parts = []
  rig.traverse(child => {
    if (child.isMesh) parts.push(child)
  })
  const frames = []
  function sample(time, speed, windup = 0, recovery = 0) {
    crew.userData.animate(time, speed, windup, recovery)
    return pose(rig, parts)
  }

  // Crossfade one second of pre-roll to keep the source's freely varying gait
  // and head movement continuous at the playback loop boundary.
  for (const [speed, windup, recovery] of [[0, 0, 0], [1, 0, 0], [0, .46, 0], [0, 1, 1]]) {
    for (let frame = 0; frame < loopSeconds * fps; frame++) {
      const time = frame / fps
      const current = sample(time + transitionSeconds, speed, windup, recovery)
      if (time < loopSeconds - transitionSeconds) {
        frames.push(current)
        continue
      }
      const weight = (time - loopSeconds + transitionSeconds) / transitionSeconds
      frames.push(blendPose(current, sample(time - loopSeconds + transitionSeconds, speed, windup, recovery),
        weight * weight * (3 - 2 * weight)))
    }
  }

  for (const critical of [false, true]) {
    sample(0, 0)
    for (let frame = 0; frame < fallFrames; frame++) {
      crew.userData.collapse(frame / (fallFrames - 1), { x: 0, z: -1 }, critical)
      frames.push(pose(rig, parts))
    }
  }

  sample(0, 0)
  crew.userData.flinch()
  const recoils = Array.from({ length: flinchFrames }, (_, frame) =>
    sample(.24 * frame / (flinchFrames - 1), 0))
  for (let frame = 0; frame < flinchFrames; frame++) {
    // Save additive rotation so flinch rides over the current live pose.
    const base = sample(.24 * frame / (flinchFrames - 1), 0)
    frames.push(base.map((previous, part) => {
      const delta = new Quaternion().fromArray(recoils[frame][part], 3)
        .multiply(new Quaternion().fromArray(previous, 3).invert())
      return [0, 0, 0, ...delta.toArray()]
    }))
  }

  const chunks = [Buffer.from('CRW1')]
  const geometryHeader = Buffer.alloc(20)
  geometryHeader.writeUInt32LE(parts.length, 0)
  geometryHeader.writeUInt32LE(loopSeconds * fps, 4)
  geometryHeader.writeUInt32LE(fallFrames, 8)
  geometryHeader.writeUInt32LE(flinchFrames, 12)
  geometryHeader.writeFloatLE(crew.scale.y, 16)
  chunks.push(geometryHeader)

  for (const part of parts) {
    const { position, normal, color, uv } = part.geometry.attributes
    const { index } = part.geometry
    const header = Buffer.alloc(16)
    header.writeInt32LE(parts.indexOf(part.parent), 0)
    header.writeUInt32LE(part.name === 'ember' ? 1 : 0, 4)
    header.writeUInt32LE(position.count, 8)
    header.writeUInt32LE(index.count, 12)
    const vertices = Buffer.alloc(position.count * 44)
    for (let i = 0; i < position.count; i++) {
      const values = [
        ...vector(position.getX(i), position.getY(i), position.getZ(i), 100),
        ...vector(normal.getX(i), normal.getY(i), normal.getZ(i)),
        uv.getX(i), uv.getY(i),
        color.getX(i), color.getY(i), color.getZ(i),
      ]
      values.forEach((value, j) => {
        if (!Number.isFinite(value)) throw new Error('Invalid crew vertex')
        vertices.writeFloatLE(value, 44 * i + 4 * j)
      })
    }
    // Three.js and Unreal use opposite front-face winding, and the reflected
    // basis reverses winding as well. Keep the original triangle indices.
    const triangles = Buffer.alloc(index.count * 4)
    for (let i = 0; i < index.count; i++) triangles.writeUInt32LE(index.getX(i), i * 4)
    chunks.push(header, vertices, triangles)
  }
  const animation = Buffer.alloc(frames.length * (parts.length + 1) * 28)
  let offset = 0
  for (const frame of frames) {
    for (const part of frame) {
      for (const value of part) {
        if (!Number.isFinite(value)) throw new Error('Invalid crew pose')
        offset = animation.writeFloatLE(value, offset)
      }
    }
  }
  chunks.push(animation)
  const asset = Buffer.concat(chunks)
  writeFileSync(new URL(`Crew${variant}.bin`, destination), asset)
  console.log(`Crew${variant}: ${parts.length} rigid parts, ${frames.length} frames, ${asset.length} bytes`)
}
