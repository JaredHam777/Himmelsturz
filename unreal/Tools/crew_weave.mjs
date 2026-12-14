import { mkdirSync, writeFileSync } from 'node:fs'
import { deflateSync, crc32 } from 'node:zlib'
import { createCrew } from '../../src/crew.js'

const { data, width, height } = createCrew().getObjectByName('coat').material.map.image
const intermediate = new URL('../Intermediate/', import.meta.url)
mkdirSync(intermediate, { recursive: true })

function chunk(name, data) {
  const header = Buffer.alloc(8)
  header.writeUInt32BE(data.length)
  header.write(name, 4)
  const checksum = Buffer.alloc(4)
  checksum.writeUInt32BE(crc32(Buffer.concat([header.subarray(4), data])))
  return Buffer.concat([header, data, checksum])
}

const header = Buffer.alloc(13)
header.writeUInt32BE(width)
header.writeUInt32BE(height, 4)
header.set([8, 6], 8)
const stride = width * 4
const pixels = Buffer.alloc((stride + 1) * height)
for (let y = 0; y < height; y++) {
  pixels.set(data.subarray(y * stride, (y + 1) * stride), y * (stride + 1) + 1)
}
writeFileSync(new URL('Weave.png', intermediate), Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk('IHDR', header),
  chunk('IDAT', deflateSync(pixels)),
  chunk('IEND', Buffer.alloc(0)),
]))
