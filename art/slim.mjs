/**
 * Makes the finished models smaller to download, by storing everything except
 * positions with fewer digits. Run it after rebuilding any art.
 *
 *   node art/slim.mjs [part of a file or folder name]
 */
import { globSync, statSync } from 'node:fs'
import { NodeIO } from '@gltf-transform/core'
import { KHRMeshQuantization } from '@gltf-transform/extensions'
import { quantize, resample, weld } from '@gltf-transform/functions'

const io = new NodeIO().registerExtensions([KHRMeshQuantization])
const folder = new URL('../public/art/', import.meta.url).pathname
for (const file of globSync(`${folder}*/*.glb`).filter((f) => f.slice(folder.length).includes(process.argv[2] ?? ''))) {
  const before = statSync(file).size
  const doc = await io.read(file)
  await doc.transform(
    weld(),
    resample(),
    quantize({ pattern: /^(NORMAL|TEXCOORD|COLOR|WEIGHTS)/, quantizeNormal: 10, quantizeTexcoord: 14 }),
  )
  await io.write(file, doc)
  console.log(
    `${file.slice(folder.length)}: ${Math.round(before / 1000)} KB, now ${Math.round(statSync(file).size / 1000)} KB`,
  )
}
