import * as T from 'three'
import {
  applySimAction,
  computeScore,
  createSim,
  resetSim,
  stepSim,
  type GameAction,
  type GamePhase,
  type SimState,
} from '../sim/engine'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { group, obstacle, runner, street } from '../world/world'
import { loadRunner } from '../world/runner'
import { loadTrees } from '../world/trees'
import { loadShops } from '../world/shops'
import { sound } from '../audio/sound'
import { seededRandom } from '../sim/random'

export interface HudSnapshot {
  distance: number
  coins: number
  score: number
  best: number
}

export interface GameCallbacks {
  onPhaseChange: (phase: GamePhase, hud: HudSnapshot) => void
  onHudUpdate: (distance: number, coins: number, boost: number) => void
}

export class GameEngine {
  private tick = 0
  private accumulator = 0
  private rng = seededRandom(1)
  private inputs: {tick:number; action:GameAction}[] = []
  replay() { return { ticks: this.tick, inputs: this.inputs } }
  private renderer: T.WebGLRenderer
  private scene: T.Scene
  private cam: T.PerspectiveCamera
  private road: T.Group
  private next: T.Group
  private coins: T.Group[]
  private blocks: T.Group[]
  private phoneProp: T.Group
  private sim: SimState
  private phase: GamePhase = 'home'
  private stamp = 0
  private lastHudDist = -1
  private lastHudCoins = -1
  private lastHudBoost = -1
  private callbacks: GameCallbacks
  private resizeHandler: () => void

  constructor(canvas: HTMLCanvasElement, container: HTMLElement, callbacks: GameCallbacks) {
    this.callbacks = callbacks
    this.sim = createSim()
    this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    })
    this.scene = new T.Scene()
    this.cam = new T.PerspectiveCamera(57, 1, 0.1, 140)
    this.road = street(this.scene)
    this.next = this.road.clone()
    this.scene.add(this.next)

    const placeholder = group(this.scene)
    const pose = loadRunner(this.scene, placeholder, runner(placeholder))
    const updateTrees = loadTrees(this.scene)
    const updateShops = loadShops(this.scene)

    const shadow = new T.Mesh(
      new T.CircleGeometry(1, 32),
      new T.MeshBasicMaterial({ color: 0x161325, transparent: true, opacity: 0.42 })
    )
    shadow.rotation.x = -Math.PI / 2
    shadow.scale.set(0.48, 0.68, 1)
    this.scene.add(shadow)

    // Sathya coin template
    const token = group(this.scene)
    const disc = new T.Mesh(
      new T.CylinderGeometry(0.29, 0.29, 0.082, 32),
      new T.MeshStandardMaterial({
        color: 0xe51b27,
        emissive: 0x7a0c12,
        roughness: 0.35,
        metalness: 0.25,
      })
    )
    disc.rotation.x = Math.PI / 2
    token.add(disc)
    const coinCanvas = document.createElement('canvas')
    coinCanvas.width = coinCanvas.height = 256
    const coinCtx = coinCanvas.getContext('2d')!
    coinCtx.fillStyle = '#ffea00'
    coinCtx.beginPath()
    coinCtx.arc(128, 128, 126, 0, Math.PI * 2)
    coinCtx.fill()
    const coinMap = new T.CanvasTexture(coinCanvas)
    coinMap.colorSpace = T.SRGBColorSpace
    const coinImg = new Image()
    coinImg.src = '/assets/logo.png'
    coinImg.onload = () => {
      coinCtx.clearRect(0, 0, 256, 256)
      coinCtx.save()
      coinCtx.beginPath()
      coinCtx.arc(128, 128, 126, 0, Math.PI * 2)
      coinCtx.clip()
      coinCtx.drawImage(coinImg, 485, 0, 530, 530, 0, 0, 256, 256)
      coinCtx.restore()
      coinMap.needsUpdate = true
    }
    const faceMat = new T.MeshBasicMaterial({ map: coinMap })
    for (const s of [1, -1]) {
      const face = new T.Mesh(new T.CircleGeometry(0.285, 32), faceMat)
      face.position.z = s * 0.043
      if (s < 0) face.rotation.y = Math.PI
      token.add(face)
    }
    this.scene.remove(token)

    this.coins = this.sim.coins.map(() => {
      const c = token.clone()
      this.scene.add(c)
      return c
    })
    this.blocks = this.sim.blocks.map(b => obstacle(this.scene, b.kind))

    this.phoneProp = group(this.scene)
    const phoneFallback = new T.Mesh(
      new T.BoxGeometry(0.42, 0.86, 0.08),
      new T.MeshStandardMaterial({ color: 0xe86a24, emissive: 0x5c2205, metalness: 0.7, roughness: 0.25 })
    )
    this.phoneProp.add(phoneFallback)
    const halo = new T.Mesh(
      new T.RingGeometry(0.52, 0.62, 24),
      new T.MeshBasicMaterial({ color: 0xffb020, side: T.DoubleSide, transparent: true, opacity: 0.8 })
    )
    halo.rotation.x = Math.PI / 2
    halo.position.y = -0.58
    this.phoneProp.add(halo)
    new GLTFLoader()
      .loadAsync('/assets/iphone17.glb')
      .then(({ scene: model }) => {
        const center = new T.Box3().setFromObject(model).getCenter(new T.Vector3())
        model.position.sub(center)
        this.phoneProp.remove(phoneFallback)
        this.phoneProp.add(model)
      })
      .catch(err => console.warn('iPhone model unavailable', err))

    this.resizeHandler = () => {
      const w = container.clientWidth
      const h = container.clientHeight
      this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25))
      this.renderer.setSize(w, h)
      this.cam.aspect = w / h
      this.cam.fov = Math.max(57, (2 * Math.atan(0.285 / this.cam.aspect) * 180) / Math.PI)
      this.cam.updateProjectionMatrix()
    }
    this.resizeHandler()
    window.addEventListener('resize', this.resizeHandler)

    this.renderer.setAnimationLoop(now => {
      if (this.phase !== 'run') return
      const frameDt = Math.min(0.1, Math.max(1 / 240, (now - this.stamp) / 1000))
      this.stamp = now
      this.accumulator += frameDt
      let height = 0
      let collected = 0
      let gotBoost = false
      while (this.accumulator >= 1/60 && this.phase === 'run') {
        const res = stepSim(this.sim, 1 / 60, this.rng)
        this.tick++
        height = res.height
        collected += res.collected
        gotBoost = gotBoost || res.gotBoost
        this.accumulator -= 1 / 60
        if (res.crashed) {
          this.stop(false)
          break
        }
      }
      if (collected > 0) sound.playCoin()
      if (gotBoost) sound.playBoost()
      this.syncScene(height, frameDt, pose, shadow, updateTrees, updateShops)
      this.renderer.render(this.scene, this.cam)
    })
  }

  private syncScene(
    height: number,
    frameDt: number,
    pose: (x: number, h: number, s: number, p: number, dt: number) => void,
    shadow: T.Mesh,
    updateTrees: (d: number) => void,
    updateShops: (d: number) => void
  ) {
    this.road.position.z = this.sim.distance % 160
    this.next.position.z = this.road.position.z - 160
    pose(this.sim.x, height, this.sim.slide, this.sim.phase, frameDt)
    shadow.position.set(this.sim.x, 0.03, 0)
    this.cam.position.set(this.sim.x * 0.61, 3.18, 6)
    this.cam.lookAt(this.sim.x * 0.6, 1.48, -4)

    for (let i = 0; i < this.coins.length; i++) {
      const mesh = this.coins[i]
      const state = this.sim.coins[i]
      mesh.position.set(state.x, 0.95, state.z)
      mesh.visible = state.visible
      mesh.rotation.y = 0.6 * Math.sin(this.sim.phase * 0.35 + state.z * 0.4)
    }
    for (let i = 0; i < this.blocks.length; i++) {
      const mesh = this.blocks[i]
      const state = this.sim.blocks[i]
      mesh.position.set(state.x, 0, state.z)
      mesh.visible = state.visible
    }

    this.phoneProp.visible = this.sim.phone.visible
    this.phoneProp.position.set(
      this.sim.phone.x,
      1.12 + 0.12 * Math.sin(this.sim.phase * 0.45),
      this.sim.phone.z
    )
    this.phoneProp.rotation.y += frameDt * 2.2

    const dist = Math.floor(this.sim.distance)
    const boostSec = Math.ceil(this.sim.boost)
    if (dist !== this.lastHudDist || this.sim.count !== this.lastHudCoins || boostSec !== this.lastHudBoost) {
      this.lastHudDist = dist
      this.lastHudCoins = this.sim.count
      this.lastHudBoost = boostSec
      this.callbacks.onHudUpdate(dist, this.sim.count, boostSec)
    }

    updateTrees(this.sim.distance)
    updateShops(this.sim.distance)
  }

  startNewRun(seed = 1): void {
    this.tick = 0
    this.accumulator = 0
    this.inputs = []
    this.rng = seededRandom(seed)
    resetSim(this.sim)
    this.lastHudDist = -1
    this.lastHudCoins = -1
    this.lastHudBoost = -1
    this.resume()
  }

  resume(): void {
    this.phase = 'run'
    this.stamp = performance.now()
    sound.unlockAndPlayBgm()
    this.callbacks.onPhaseChange('run', this.snapshot(false))
  }

  stop(paused: boolean): void {
    if (this.phase !== 'run') return
    this.phase = paused ? 'pause' : 'over'
    sound.unlockAndPlayBgm()
    this.callbacks.onPhaseChange(this.phase, this.snapshot(!paused))
  }

  action(act: GameAction): void {
    if (this.phase !== 'run') return
    if (act === 'Escape') {
      this.stop(true)
      return
    }
    this.inputs.push({tick:this.tick,action:act})
    applySimAction(this.sim, act)
  }

  getPhase(): GamePhase {
    return this.phase
  }

  private snapshot(saveBest: boolean): HudSnapshot {
    const distance = Math.floor(this.sim.distance)
    const coins = this.sim.count
    const score = computeScore(this.sim.distance, coins)
    let best = 0
    try {
      best = Number(localStorage.sathyaBest || 0)
      if (saveBest) {
        best = Math.max(best, score)
        localStorage.sathyaBest = String(best)
      }
    } catch {
      // ignore storage errors
    }
    return { distance, coins, score, best }
  }

  dispose(): void {
    window.removeEventListener('resize', this.resizeHandler)
    this.renderer.setAnimationLoop(null)
    this.renderer.dispose()
    sound.dispose()
  }
}
