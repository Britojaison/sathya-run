import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

const streetLength = 160
const varieties = ['avenue', 'birch', 'blossom'] as const
const rows: (readonly [number, number] | null)[][] = [
  [
    [1, 10], [0, 15], [2, 8.2], [1, 6.8], [0, 13], [1, 16], [0, 9.6], [2, 11],
    [0, 7.4], [1, 14], [0, 11], [1, 8.3], [2, 12], [0, 9], [0, 15.5], [1, 6.5],
  ],
  [
    [0, 14], [1, 7.5], null, [0, 15.5], [1, 9], [2, 7.8], [0, 13.6], [1, 16.2],
    [0, 11.3], [1, 6.6], [2, 9.4], [1, 13.5], [0, 7], [1, 15], [0, 10.5], [2, 8.6],
  ],
]

interface TreePlacement {
  x: number
  start: number
  angle: number
  height: number
  spread: number
  width: number
  scale: number
}

function shadowMaterial(canopy: T.Mesh): T.MeshBasicMaterial {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const ctx = canvas.getContext('2d')!
  const points = canopy.geometry.getAttribute('position')
  const mat = canopy.material as T.MeshStandardMaterial
  const leaf = mat.map?.image as CanvasImageSource
  ctx.globalAlpha = 0.38
  for (let i = 0; i < points.count; i += 4) {
    const size = 24 + (i % 27)
    ctx.drawImage(
      leaf,
      256 + points.getX(i) * 37 - size / 2,
      256 + points.getZ(i) * 37 - size / 2,
      size,
      size
    )
  }
  const map = new T.CanvasTexture(canvas)
  return new T.MeshBasicMaterial({
    map,
    color: 0x0e1421,
    transparent: true,
    opacity: 0.26,
    depthWrite: false,
  })
}

function createBatch(
  scene: T.Scene,
  geometry: T.BufferGeometry,
  material: T.Material | T.Material[],
  capacity: number
): T.InstancedMesh {
  const batch = new T.InstancedMesh(geometry, material, capacity)
  batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
  batch.count = 0
  batch.frustumCulled = false
  scene.add(batch)
  return batch
}

function treeRow(
  scene: T.Scene,
  tree: T.Object3D,
  placements: TreePlacement[]
): (distance: number) => void {
  const near = tree.getObjectByName('near') as T.Mesh
  const far = tree.getObjectByName('far') as T.Mesh
  const leaves = tree.getObjectByName('canopy') as T.Mesh
  const bounds = leaves.geometry.boundingBox!
  const points = leaves.geometry.getAttribute('position')
  for (const placement of placements) {
    const scale = placement.height / bounds.max.y
    let width = scale * placement.spread
    if (bounds.min.y * scale < 4.2) {
      const cos = Math.cos(placement.angle)
      const sin = Math.sin(placement.angle)
      const inward = -Math.sign(placement.x)
      for (let i = 0; i < points.count; i++) {
        if (points.getY(i) * scale >= 4.2) continue
        const reach = inward * (points.getX(i) * cos + points.getZ(i) * sin)
        if (reach > 0) width = Math.min(width, (Math.abs(placement.x) - 2.2) / reach)
      }
    }
    placement.width = width
    placement.scale = scale
  }
  const capacity = placements.length
  const closeTrunks = createBatch(scene, near.geometry, near.material, capacity)
  const distantTrunks = createBatch(scene, far.geometry, far.material, capacity)
  const crowns = createBatch(scene, leaves.geometry, leaves.material, capacity)
  const shadows = createBatch(scene, new T.PlaneGeometry(14, 14), shadowMaterial(leaves), capacity)
  const batches = [closeTrunks, distantTrunks, crowns, shadows]
  const transform = new T.Object3D()
  return distance => {
    for (const batch of batches) batch.count = 0
    for (const { x, start, angle, scale, width } of placements) {
      const z = T.MathUtils.euclideanModulo(start + distance - 17, streetLength) + 17 - streetLength
      if (z < -88 || z > 16) continue
      transform.position.set(x, 0.15, z)
      transform.rotation.set(0, angle, 0)
      transform.scale.set(width, scale, width)
      transform.updateMatrix()
      const trunks = z > -25 ? closeTrunks : distantTrunks
      trunks.setMatrixAt(trunks.count++, transform.matrix)
      crowns.setMatrixAt(crowns.count++, transform.matrix)
      if (z < -53) continue
      transform.position.set(x + 4.1 * scale, 0.019, z - 2.6 * scale)
      transform.rotation.set(-Math.PI / 2, angle, 0, 'YXZ')
      transform.scale.setScalar(width)
      transform.updateMatrix()
      shadows.setMatrixAt(shadows.count++, transform.matrix)
    }
    for (const batch of batches) batch.instanceMatrix.needsUpdate = true
  }
}

export function loadTrees(scene: T.Scene): (distance: number) => void {
  const loader = new GLTFLoader()
  const updates: ((distance: number) => void)[] = []
  varieties.forEach((name, variety) => {
    const placements: TreePlacement[] = []
    rows.forEach((row, side) => {
      row.forEach((entry, index) => {
        if (!entry || entry[0] !== variety) return
        const sign = side ? 1 : -1
        placements.push({
          x: sign * (4.86 + 0.16 * Math.cos(index * 3)),
          start: 7 - index * 10 + side * 1.4,
          angle: (side ? Math.PI : 0) + 0.66 * Math.sin(index * 1.8 + side),
          height: entry[1],
          spread: 1.04 + 0.12 * Math.sin(index * 2.1 - side),
          width: 1,
          scale: 1,
        })
      })
    })
    loader
      .loadAsync('/assets/' + name + '-tree.glb')
      .then(({ scene: tree }) => {
        updates.push(treeRow(scene, tree, placements))
      })
      .catch(error => console.error('Could not load tree', name, error))
  })
  return distance => {
    for (const update of updates) update(distance)
  }
}
