import * as THREE from 'three'
import { MeshBVH } from 'three-mesh-bvh'

/** Evenly spread directions over a hemisphere, favouring the middle. */
const directions = Array.from({ length: 96 }, (_, i) => {
  const r = Math.sqrt((i + 0.5) / 96)
  const a = i * 2.399963
  return new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, Math.sqrt(1 - r * r))
})

/** Works out how sheltered each vertex is: 1 is open to the sky and 0 is buried. */
export function shelter(position, normal, index, { reach = 1, ground = null } = {}) {
  const g = new THREE.BufferGeometry()
  let points = [...position]
  let triangles = [...index]
  if (ground !== null) {
    const base = points.length / 3
    points.push(-99, ground, -99, 99, ground, -99, 99, ground, 99, -99, ground, 99)
    triangles.push(base, base + 2, base + 1, base, base + 3, base + 2)
  }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(points), 3))
  g.setIndex(triangles)
  const bvh = new MeshBVH(g)
  const ray = new THREE.Ray()
  const n = new THREE.Vector3()
  const q = new THREE.Quaternion()
  const up = new THREE.Vector3(0, 0, 1)
  const cache = new Map()
  const out = []
  for (let i = 0; i < position.length; i += 3) {
    const key = [...position.slice(i, i + 3), ...normal.slice(i, i + 3)].map((v) => v.toFixed(3)).join()
    if (!cache.has(key)) {
      n.fromArray(normal, i).normalize()
      q.setFromUnitVectors(up, n)
      let open = 0
      for (const d of directions) {
        ray.origin.fromArray(position, i).addScaledVector(n, reach * 0.012)
        ray.direction.copy(d).applyQuaternion(q)
        const hit = bvh.raycastFirst(ray, THREE.DoubleSide, 0, reach)
        open += hit ? Math.min(1, hit.distance / reach) ** 0.7 : 1
      }
      cache.set(key, open / directions.length)
    }
    out.push(cache.get(key))
  }
  return out
}
