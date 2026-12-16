import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

export function loadShops(scene: T.Scene): (distance: number) => void {
  const loader = new GLTFLoader()
  const placements: { object: T.Object3D; start: number }[] = []
  for (let variety = 1; variety <= 4; variety++) {
    loader
      .loadAsync('/assets/shops/shop' + variety + '.glb')
      .then(({ scene: model }) => {
        for (const side of [-1, 1]) {
          for (let index = variety - 1; index < 16; index += 4) {
            if (side === 1 && index <= 3 && index >= 1) continue
            const shop = model.clone()
            shop.rotation.y = (side * Math.PI) / 2
            const bounds = new T.Box3().setFromObject(shop)
            shop.position.set(
              side * (7.4 + (bounds.max.x - bounds.min.x) / 2),
              0.18 - bounds.min.y,
              0
            )
            scene.add(shop)
            placements.push({ object: shop, start: 7 - index * 10 })
          }
        }
      })
      .catch(error => console.error('Shop failed to load', variety, error))
  }
  return distance => {
    for (const { object, start } of placements) {
      object.position.z = T.MathUtils.euclideanModulo(start + distance - 17, 160) - 143
      object.visible = object.position.z > -100 && object.position.z < 17
    }
  }
}
