import * as THREE from 'three'

export interface Spot {
  x: number
  y: number
  z: number
}

/** The part of the page that's clear of the buttons, in pixels from each edge. */
export interface Clear {
  top: number
  right: number
  bottom: number
  left: number
}

const scratch = new THREE.PerspectiveCamera()
const point = new THREE.Vector3()

/**
 * Where to put the camera so that everything fits between the buttons, as big as it can be,
 * on any shape of screen. `tilt` is how far it looks down, in radians.
 */
export function frame(all: Spot[], view: { fov: number; width: number; height: number }, tilt: number, clear: Clear) {
  const { width, height } = view
  scratch.fov = view.fov
  scratch.aspect = width / height
  scratch.updateProjectionMatrix()
  const [wide, tall] = [width - clear.left - clear.right, height - clear.top - clear.bottom]
  const to = new THREE.Vector3(0, 0, 0)
  let far = 30
  for (let i = 0; i < 24; i++) {
    scratch.position.set(to.x, to.y + Math.sin(tilt) * far, to.z + Math.cos(tilt) * far)
    scratch.lookAt(to)
    scratch.updateMatrixWorld()
    const seen = all.map(({ x, y, z }) => {
      point.set(x, y, z).project(scratch)
      return { x: ((point.x + 1) / 2) * width, y: ((1 - point.y) / 2) * height }
    })
    const [left, right] = [Math.min(...seen.map((p) => p.x)), Math.max(...seen.map((p) => p.x))]
    const [top, bottom] = [Math.min(...seen.map((p) => p.y)), Math.max(...seen.map((p) => p.y))]
    // Roughly how much of the world one pixel shows, half way down.
    const unit = (2 * far * Math.tan((view.fov / 2) * THREE.MathUtils.DEG2RAD)) / height
    to.x += ((left + right) / 2 - (clear.left + wide / 2)) * unit
    to.z += (((top + bottom) / 2 - (clear.top + tall / 2)) * unit) / Math.sin(tilt)
    far *= 1 + (Math.max((right - left) / wide, (bottom - top) / tall) - 1) * 0.7
  }
  return { from: scratch.position.toArray(), to: to.toArray() }
}
