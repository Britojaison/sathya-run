import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

// One leg from heel strike through toe-off, recovery and the next landing.
// Angles are relative to the parent joint, in radians.
const thigh = [0.54, 0.27, -0.11, -0.46, -0.52, -0.03, 0.65, 0.94, 0.81]
const knee = [-0.43, -0.62, -0.41, -0.34, -0.99, -1.77, -1.92, -1.39, -0.71]
const ankle = [-0.04, 0.36, 0.36, 0.18, 0.48, 0.68, 0.69, 0.32, -0.16]
const cycle = Math.PI * 2
const mix = T.MathUtils.lerp

function sample(keys, phase) {
  const frame = (phase % cycle) * keys.length / cycle
  const i = Math.floor(frame)
  return mix(keys[i], keys[(i + 1) % keys.length], frame - i)
}

function setupRig(model) {
  const bone = name => model.getObjectByName(name)
  const hips = bone('Hips')
  const spine = bone('Spine')
  const head = bone('Head')
  const limbs = ['L', 'R'].map((side, i) => ({
    thigh: bone('Thigh' + side),
    shin: bone('Shin' + side),
    foot: bone('Foot' + side),
    arm: bone('Arm' + side),
    forearm: bone('Forearm' + side),
    sign: i ? 1 : -1,
    offset: i * Math.PI
  }))
  const sole = new T.Vector3()
  const jersey = bone('Runner')
  jersey.frustumCulled = false
  jersey.material.map.anisotropy = 4
  const standingHeight = 2.12
  model.scale.setScalar(standingHeight)
  let lean = 0
  let crouch = 0
  let previousX = 0
  return (x, height, slide, phase, dt) => {
    if (phase < 0.03) {
      previousX = 0
      crouch = lean = 0
    }
    const lateral = T.MathUtils.clamp((x - previousX) / dt, -12, 12)
    previousX = x
    lean = T.MathUtils.damp(lean, -lateral * 0.021, 13, dt)
    const slidePose = slide ? Math.min(1, slide / 0.12) : 0
    crouch = T.MathUtils.damp(crouch, slidePose, 32, dt)
    const jump = T.MathUtils.smoothstep(height, 0, 1.25)
    const turn = Math.sin(phase + 0.6) * (1 - jump) * (1 - crouch)
    hips.rotation.set(0, -turn * 0.14, lean * (1 - crouch))
    spine.rotation.set(mix(-0.19 - jump * 0.15, 0.89, crouch), turn * 0.29, 0)
    head.rotation.set(mix(0.15, -0.55, crouch), -turn * 0.13, -lean * 0.45)
    for (const leg of limbs) {
      const a = phase + leg.offset
      const raised = leg.sign === 1
      const stride = mix(sample(thigh, a), raised ? 1.28 : 0.03, jump)
      const bend = mix(sample(knee, a), raised ? -1.17 : -1.52, jump)
      leg.thigh.rotation.x = mix(stride, raised ? 1.94 : 1.42, crouch)
      leg.shin.rotation.x = mix(bend, raised ? -1.04 : -0.15, crouch)
      leg.foot.rotation.x = mix(sample(ankle, a), 0.18, jump) * (1 - crouch)
      const swing = mix(-0.25 - Math.cos(a + 0.88) * 0.69, raised ? -0.94 : 0.39, jump)
      leg.arm.rotation.set(mix(swing, -0.46, crouch), leg.sign * 0.14, leg.sign * -0.095)
      leg.forearm.rotation.set(mix(1.37 + 0.16 * Math.cos(a), 0.29, crouch), 0, -leg.sign * 0.16)
    }

    // Anchor the lowest shoe to the street while allowing a short flight each stride.
    model.position.set(0, 0, 0)
    model.updateMatrixWorld(true)
    let lowest = Infinity
    for (const leg of limbs) {
      for (const z of [-0.112, 0.035]) {
        sole.set(0, -0.08, z).applyMatrix4(leg.foot.matrixWorld)
        lowest = Math.min(lowest, sole.y)
      }
    }
    const strideHeight = standingHeight * (0.462 - 0.023 * Math.cos(phase * 2 - 1.65))
    const support = Math.max(-lowest, strideHeight - standingHeight * 0.48)
    model.position.set(x, height + mix(support, -0.70, crouch), 0)
  }
}

export function loadRunner(scene, placeholder, fallback) {
  let animate = fallback
  new GLTFLoader().loadAsync('/assets/runner.glb').then(({ scene: model }) => {
    animate = setupRig(model)
    model.visible = false
    scene.add(model)
    const update = animate
    animate = (...args) => {
      placeholder.visible = false
      model.visible = true
      update(...args)
    }
  }).catch(error => console.error('Runner could not load', error))
  return (...args) => animate(...args)
}
